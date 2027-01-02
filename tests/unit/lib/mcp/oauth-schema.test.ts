/** @jest-environment node */
import { readFileSync } from 'node:fs'

import { mcp } from '@better-auth/mcp'
import type { BetterAuthPlugin } from 'better-auth'
import { getAuthTables } from 'better-auth/db'
import { jwt } from 'better-auth/plugins'

import { emptyListToNull, nullToEmptyList, OPTIONAL_LIST_FIELDS } from '~/lib/mcp/oauth-list-fields'

// Fails after a Better Auth upgrade that adds or changes a field, before it fails in production.
const tables = Object.entries(
  getAuthTables({
    plugins: [
      jwt(),
      mcp({ loginPage: '/a', consentPage: '/a', resource: 'https://example.com/api/mcp' }),
    ] as unknown as BetterAuthPlugin[],
  })
).filter(([name]) => name === 'jwks' || name.startsWith('oauth'))

const prismaModel = (name: string) => `${name[0]?.toUpperCase()}${name.slice(1)}`
const schema = readFileSync('prisma/schema.prisma', 'utf8')

const prismaFields = (name: string) => {
  const body = new RegExp(`^model ${prismaModel(name)} \\{\\n([\\s\\S]*?)^\\}`, 'm').exec(
    schema
  )?.[1]
  return new Map([...(body ?? '').matchAll(/^ {2}(\w+)\s+(\S+)/gm)].map((m) => [m[1], m[2]]))
}

const PRISMA_TYPES: Record<string, string> = {
  string: 'String',
  boolean: 'Boolean',
  number: 'Int',
  date: 'DateTime',
  json: 'Json',
}

describe('OAuth tables', () => {
  it('covers every table', () => {
    expect(tables).toHaveLength(8)
  })

  it.each(tables)('%s matches the Better Auth schema', (name, table) => {
    const actual = prismaFields(name)
    for (const [field, { type, required }] of Object.entries(table.fields)) {
      const expected =
        type === 'string[]'
          ? 'String[]'
          : `${PRISMA_TYPES[String(type)]}${required === false ? '?' : ''}`
      expect([field, actual.get(field)]).toEqual([field, expected])
    }
  })

  it.each(tables)('%s lists its optional list fields', (name, table) => {
    const optionalLists = Object.entries(table.fields)
      .filter(([, { type, required }]) => type === 'string[]' && required === false)
      .map(([field]) => field)
    expect([...(OPTIONAL_LIST_FIELDS[prismaModel(name)] ?? [])].sort()).toEqual(
      optionalLists.sort()
    )
  })
})

describe('optional lists', () => {
  it('stores "not set" as an empty list and reads it back as null', () => {
    const stored = nullToEmptyList('OauthResource', { name: 'x', allowedScopes: null })
    expect(stored).toEqual({ name: 'x', allowedScopes: [] })
    expect(emptyListToNull('OauthResource', stored)).toEqual({ name: 'x', allowedScopes: null })
  })

  it('leaves filled lists, missing fields and other tables alone', () => {
    expect(emptyListToNull('OauthResource', { allowedScopes: ['a'] })).toEqual({
      allowedScopes: ['a'],
    })
    expect(nullToEmptyList('OauthResource', { name: 'x' })).toEqual({ name: 'x' })
    expect(nullToEmptyList('User', { allowedScopes: null })).toEqual({ allowedScopes: null })
  })
})
