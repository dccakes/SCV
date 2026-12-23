<!--
Keep the summary short. Remove sections that don't apply.
Summary, Evidence and Merge Danger draw on Dex Horthy's show-me guide.
https://github.com/humanlayer/skills/blob/main/plugins/show-me/skills/show-me/SKILL.md
-->

## Summary

<!-- What changes, for whom, and why? Link the issue here.
For a complex change, add a small diagram, diff or call tree beside the point it explains. -->

**Depends on** — <!-- For stacked changes, link the preceding PR and give the merge order. Delete for standalone PRs. -->

## Evidence

<!-- Show the smallest useful proof. Use screenshots for UI changes, a failing and passing test for a fix, or command output for tooling. For a browser-only coverage exception, link the Playwright assertion and explain the gap. Ask for a fresh review after each push. Redact guest data and secrets. -->

- **Before** —
- **After** —

## Merge danger

- **Who or what is affected** — <!-- Name the user roles, wedding data, public pages or workflows at risk. -->
- **Can we revert safely?** <!-- Say what a revert undoes. Call out data changes, sent messages or migrations that need separate recovery. -->

## How to test

<!-- Give a starting URL or command, a test account or role if needed, and the expected result for each step. Include a denied case when permissions change. -->

## Ready for review

Use the [PR checks guide](https://github.com/dccakes/SCV/blob/main/docs/pull-request-checks.md) to find the reports. For an item that does not apply, write N/A and give a brief reason.

- [ ] I reviewed the changed-line and branch coverage report and explained any gaps.
- [ ] I reviewed the security findings.
- [ ] I tested allowed and denied access, including isolation between weddings.

<details>
<summary>Rollout, dependencies and documentation</summary>

<!-- Keep the items that apply. List environment variable names only. -->

- [ ] I described Prisma migrations, configuration changes, deployment order and recovery steps.
- [ ] I identified a post-deploy check or metric that would reveal a regression.
- [ ] I reviewed new dependencies for security, licensing and maintenance.
- [ ] I updated the affected user or developer documentation.

</details>
