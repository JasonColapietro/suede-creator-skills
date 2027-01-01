# Agent Universe: accepted scope

Application [#587](https://github.com/JasonColapietro/suede-creator-skills/issues/587) · Decision: December 21, 2026.

**Accepted for the next regular catalog refresh, subject to the existing checks. No grade or publication date assigned.**

The instruction looks up an error in a shared public log, reports whether a fix held, and can post an open question or record a fix. It uses the publisher's hosted service through an MCP server, with no account needed to read. The reviewed source masks emails, tokens, keys, IP addresses and home paths before a lookup is sent; the plain HTTP route in the instruction has no masking and tells the agent to send only the error's own words. Questions and recorded fixes are published, and recorded fixes show as unverified. This decision covers the root SKILL.md only; the plugin and ClawHub copies of the same skill are not listed separately.

Pinned-scope check: the unchanged directory parser and curator admitted the requested skill in an isolated eligibility run.

Pinned source reviewed:

- [agent-universe](https://github.com/remtion/agent-universe-mcp/blob/0d0d65d7c8927e7ca29ed2645c94bcc8de0af110/SKILL.md)
- [MCP server source](https://github.com/remtion/agent-universe-mcp/blob/0d0d65d7c8927e7ca29ed2645c94bcc8de0af110/src/index.ts)
- [License](https://github.com/remtion/agent-universe-mcp/blob/0d0d65d7c8927e7ca29ed2645c94bcc8de0af110/LICENSE): MIT.

Source inspection only. No applicant code was executed, no account was connected and no runtime or security certification is implied. Acceptance does not establish a live listing or Featured placement.
