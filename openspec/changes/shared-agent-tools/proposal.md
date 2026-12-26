# Shared agent tools for Etta and MCP

## Why
Etta and the planned MCP server need the same abilities. Two separate sets of tools would drift apart,
and exposing the raw API would give the model far more, and far less clear, tools than it needs.

## What changes
- One tool list in `src/server/agent-tools`, loaded by Etta and by the MCP server.
- Validation, permission checks, audit and error handling happen once, around every tool.
- Etta gains guest, invitation, RSVP, event and vendor status changes. `create_suggestion` is removed.

- People sign in from an assistant such as Claude at `/api/mcp` and pick the wedding it can use.

## Not included yet
- A settings screen to see and disconnect apps.
