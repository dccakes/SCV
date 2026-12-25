# Shared agent tools: design

Two reviewers (safety and usability) challenged the first draft. This is the version both accept.

## How it fits together

```
src/server/agent-tools/
  define-tool.ts      runs every tool: validate, check permission, run, audit, map errors
  tools/*.ts          one file per area; tools call services only
  registry.ts         the list both surfaces load
  guidance.ts         instructions both surfaces give the model
  adapters/ai-sdk.ts  Etta
  adapters/mcp.ts     MCP
```

To add a tool to both surfaces, add it to a file in `tools/`. The integration test keeps a snapshot of
the names, so adding or removing one is always a visible change.

## Rules
- A tool acts as the signed-in user, inside one wedding. Every ID is checked against that wedding.
- Input is strict: unknown fields are refused. Leaving a field out keeps it; `null` clears it.
- Creating something that looks like a duplicate is refused unless `allowDuplicate` is set. Two identical
  calls at the same moment can still both succeed.
- `set_rsvps` keeps replies already given unless `overwriteReplies` is set.
- Every call is audited, reads included, with IDs, field names and outcome but not names or contact details.
- Expected errors keep their message. Anything else becomes a generic message.
- Never returned: invite codes, website passwords, who rated a vendor. Quote file links go to Etta only.
- Never load this list for the guest concierge.

## Tools
Read: `get_wedding_overview`, `find_guests`, `get_household`, `list_events`, `list_tasks`, `list_vendors`,
`get_vendor`, `get_budget`, `get_rsvp_answers`.

Write: `add_household`, `add_guest_to_household`, `update_guest`, `update_household`, `set_rsvps`,
`mark_invitations_sent`, `add_household_note`, `create_event`, `update_event`, `create_task`,
`update_task`, `update_vendor`, `add_vendor_note`, `add_vendor_quote`, `update_vendor_quote`,
`set_milestone_complete`, `add_vendor`, `update_budget`, `add_budget_category`,
`update_budget_category`, `add_budget_expense`, `update_budget_expense`.

Etta only: `memory_read`, `memory_write`, `web_search`, `read_pdf`, `get_pending_suggestions`,
`draft_whatsapp_message`, `draft_vendor_email`.

## Decided by Diego
1. Adding vendors and changing the budget save directly, with no approval step.
2. Reading guests' answers to RSVP questions is in v1, read only.
3. The WhatsApp and vendor email tools stay for Etta, labelled as drafts that are never sent.

## Signing in over MCP

Address: `/api/mcp`. Better Auth's `mcp()`, `cimd()` and `jwt()` plugins provide the OAuth login.
Settings are in `src/lib/mcp`; the approval page is `/auth/connect`.

1. The app calls `/api/mcp`, gets a 401, and finds the login through `/.well-known`.
2. The person signs in as usual, then picks one wedding and approves.
3. The token carries that wedding's organization. To use another wedding, connect again.

- The person is asked to pick every time, even when reconnecting.
- The choice travels in an `AsyncLocalStorage` during approval, not in the session, because changing the
  session's active organization would switch the wedding open in their other tabs.
- Membership and role are read from the database on every call. Removing someone, or changing their role,
  applies at once and not when the token expires.
- Only apps whose identity is published on `claude.ai` can connect. Others are added in `config.ts`.
  Apps cannot register themselves.
- `src/lib/mcp/oauth-list-fields.ts` translates between Better Auth's null lists and Prisma's empty
  lists. A unit test compares the Prisma models with Better Auth's own schema, so an upgrade that adds a
  field fails in CI.
- OAuth needs HTTPS, so on plain HTTP other than localhost the login is off and the rest still works.

There is no screen yet to list or disconnect apps.

## Not in v1
Deletes, seating, website content and settings, members, imports, sending messages.
