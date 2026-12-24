# Shared agent tools for Etta and MCP

## Why
Etta and the planned MCP server need the same abilities. Two separate sets of tools would drift apart,
and exposing the raw API would give the model far more, and far less clear, tools than it needs.

## What changes
- One tool list in `src/server/agent-tools`, loaded by Etta and by the MCP server.
- Validation, permission checks, audit and error handling happen once, around every tool.
- Etta gains guest, invitation, RSVP, event and vendor status changes. `create_suggestion` is removed.

## Not included yet
- Logging in over MCP and the `/api/mcp` address. The MCP adapter exists and is tested with a real client,
  but nothing public serves it.
- The tools listed under "Waiting for a decision" in `design.md`.
