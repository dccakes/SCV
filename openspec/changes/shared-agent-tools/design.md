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
`get_vendor`, `get_budget`.

Write: `add_household`, `add_guest_to_household`, `update_guest`, `update_household`, `set_rsvps`,
`mark_invitations_sent`, `add_household_note`, `create_event`, `update_event`, `create_task`,
`update_task`, `update_vendor`, `add_vendor_note`, `add_vendor_quote`, `update_vendor_quote`,
`set_milestone_complete`.

Etta only: `memory_read`, `memory_write`, `web_search`, `read_pdf`, `get_pending_suggestions`,
`send_whatsapp_blast`, `draft_vendor_email`, and for now `add_vendor` and `upsert_budget_item`.

## Waiting for a decision
1. Adding vendors and changing the budget: save directly, or require approval? Etta's current versions
   create a suggestion, but no screen shows suggestions and approving one does not apply it.
2. Reading guests' answers to RSVP questions, such as meals and allergies: v1 or later?
3. `send_whatsapp_blast` and `draft_vendor_email` never send anything: remove, or present as drafts?

## Not in v1
Deletes, seating, website content and settings, members, imports, sending messages.
