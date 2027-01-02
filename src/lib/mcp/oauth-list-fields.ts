import type { PrismaClient } from '@prisma/client'

/**
 * Better Auth's OAuth tables have optional lists where null means "not set" and an empty
 * list means "nothing allowed". Prisma lists cannot be null, so writes fail and unset
 * limits read back as "nothing allowed". This stores null as an empty list and reads an
 * empty list as null, for those tables only.
 *
 * The cost: a deliberate "nothing allowed" list cannot be stored. We never write one. To
 * switch off an app or resource, set `disabled` instead.
 */
export const OPTIONAL_LIST_FIELDS: Readonly<Record<string, readonly string[]>> = {
  OauthClient: [
    'scopes',
    'clientCredentialsScopes',
    'contacts',
    'postLogoutRedirectUris',
    'grantTypes',
    'responseTypes',
  ],
  OauthResource: ['allowedScopes'],
  OauthRefreshToken: ['resources', 'requestedUserInfoClaims'],
  OauthAccessToken: ['resources', 'requestedUserInfoClaims'],
  OauthConsent: ['resources', 'requestedUserInfoClaims'],
}

type Row = Record<string, unknown>

const isRow = (value: unknown): value is Row =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const replaceLists = (
  row: Row,
  fields: readonly string[],
  replace: (value: unknown) => unknown
): Row => ({
  ...row,
  ...Object.fromEntries(
    fields.filter((field) => field in row).map((field) => [field, replace(row[field])])
  ),
})

export const nullToEmptyList = (model: string, row: Row): Row =>
  replaceLists(row, OPTIONAL_LIST_FIELDS[model] ?? [], (value) => value ?? [])

export const emptyListToNull = (model: string, row: Row): Row =>
  replaceLists(row, OPTIONAL_LIST_FIELDS[model] ?? [], (value) =>
    Array.isArray(value) && value.length === 0 ? null : value
  )

export const withOauthListFields = (db: PrismaClient) =>
  db.$extends({
    name: 'oauth-list-fields',
    query: {
      $allModels: {
        async $allOperations({ model, args, query }) {
          if (!OPTIONAL_LIST_FIELDS[model]) return query(args)

          const input: Row = { ...args }
          if (isRow(input.data)) input.data = nullToEmptyList(model, input.data)

          const read = (value: unknown): unknown =>
            isRow(value) ? emptyListToNull(model, value) : value
          const result: unknown = await query(input as typeof args)
          return Array.isArray(result) ? result.map(read) : read(result)
        },
      },
    },
  })
