# Pull request checks

Open a PR against the intended base. Pushing a commit, reopening the PR, changing its base or adding or removing `coverage:e2e` reruns the suite. Editing the title or description and changing unrelated labels leave the current run alone. After a stacked PR merges, retarget its successor and check the new run before merging.

Pushes to `main` and `development` and a weekly run on the default branch also run static checks, unit tests, browser tests and CodeQL. The weekly run has its own concurrency group. Dependency comparison and changed-line coverage apply only to PRs.

## Read the results

On a PR, the **All PR Checks** job runs even if another job fails. It requires success from each of the following jobs.

| Job | What to inspect |
| --- | --- |
| Lint, format and type check | Biome diagnostics, application types, browser test types and unit test type regressions |
| Unit Tests | Jest failures, coverage summary, uncovered lines and the downloadable coverage report |
| Browser workflow | Production build, migration and seed, SQL rate limiter tests, Playwright reports from both shards |
| Dependency review | Newly introduced high or critical npm advisories when the root manifests change |
| CodeQL workflow | JavaScript/TypeScript and GitHub Actions analysis completion |

A successful CodeQL analysis can still report alerts. Review the Security tab and the PR's code scanning findings. Title validation runs separately so editing the title does not restart the test suite. Vercel preview authorization is also separate.

## Review a change

- Check the latest diff and test evidence. For changes to data access, verify allowed access, denial, and cross-workspace isolation. Inspect logs and error responses for sensitive values.
- For migrations, review compatibility with both application versions, the rollout order, a smoke check and the recovery plan. Release Please publishes release metadata. It does not verify production migrations or deployment health.
- For forks awaiting approval, inspect workflow files, package scripts, tests and other executable changes before authorizing the run. Keep test jobs read-only with disposable data. Never expose production secrets to a fork.
- Release Please uses the repository token. Check for a workflow approval banner on generated PRs, approve safe runs and confirm the checks appear for the latest commit. A Vercel preview alone is insufficient.

## Reproduce locally

Use Node 22 and run `npm ci`, `npm run lint`, `npm run format`, `npx tsc --noEmit`, `node scripts/ci/test-types.mjs` and `npm run test:unit -- --coverage --ci`. The database integration suite is intentionally separate. Run `node --test scripts/ci/*.test.mjs` for the check scripts.

The test type check requires zero diagnostics in Playwright and new test files. Existing unit test diagnostics have a per-file limit in `scripts/ci/unit-type-errors.json`. Lower the corresponding counts as fixes land. Run `npx tsc -p tsconfig.test.json` to inspect the full backlog. A different error in the same file can replace a fixed one without increasing the count.

### Changed-line coverage

Run `node scripts/ci/coverage.mjs BASE_SHA` against a local merge commit using the full SHA of its base parent. For a feature branch use its merge base with the target. Jest uses Babel/Istanbul. The check requires 80% coverage across changed lines in `src` where an instrumented statement starts. It counts a line once when any statement on it runs. Comments, blank lines, type declarations, mocks and JSX continuation lines without a statement do not affect the score. For an omitted module, the check verifies that TypeScript emits no runtime code. Missing executable files and empty reports fail. The first ten gaps appear as annotations. The Unit Tests summary and artifact contain the full results.

For a UI interaction that only Playwright can exercise, add an explanation next to the assertion in a changed `tests/e2e/**/*.spec.ts` file. Use one added line for each affected component, for example

```ts
// Browser coverage for src/components/Card.tsx — Tab moves focus to the new card after submission
```

Link the spec in the PR evidence. A maintainer can apply the optional `coverage:e2e` label after verifying the assertions. The exception applies only if **every** uncovered line is in a named JSX or TSX file under `src/components/` or `src/app/_components/`. The check verifies the comment and label. Reviewers verify that the test exercises the behavior. All PR Checks still requires the browser job. Recheck the justification on new commits and remove the label to revoke it.

### Dependencies and browser tests

Run `node scripts/ci/dependencies.mjs BASE_SHA` for the npm comparison. On manifest changes it audits both locked trees, including dev dependencies, against the npm public registry. It compares advisory identities per package. Existing findings need separate remediation.

For browser tests use a **disposable** PostgreSQL database with pgvector. Check DATABASE_URL and unset DIRECT_URL before seeding. Apply migrations, run `node prisma/seed.mjs`, then set RATE_LIMIT_TEST_DATABASE_URL to the same test database for the integration suite. Install Chromium with `npx playwright install --only-shell chromium`. Build with `npm run build:ci`, copy `public` into `.next/standalone` and run `npm run test:e2e`. For CI, the workflow provisions a fresh cluster, clones the seeded database before starting the servers and keeps each spec file together. Local auth and invitation links use the serving port (3000 or 3001). Each shard has a separate session and report. A flaky result fails the job. Download both HTML reports and inspect the first retry trace.

## Manual setup on GitHub

These changes do not edit repository settings. After merging the stack in order, check the following before enforcing anything.

1. First verify a real Release Please PR. Follow the release job summary, review any [pending workflow approvals](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow) and confirm **All PR Checks** runs on the latest commit. If no run appears, defer enforcement until the release automation can trigger checks. Verify same-repo, fork and dependency PRs too. Prove that a failing browser test, missing coverage file or failed security job blocks the aggregate. Do not enable a merge queue until the workflows handle merge groups.
2. In the main ruleset, require **All PR Checks** from GitHub Actions and resolved review threads. Keep the existing deletion and force-push protections. Review bypass actors. Require code scanning results for CodeQL with a high or higher security threshold. Use the advanced CodeQL workflow in this repository, leaving default setup off.
3. Once another reviewer has write access, require one independent approval and dismiss stale reviews on new commits. Assign owners for authentication, data access, migrations and workflows when reviewers are available.
4. In code security settings enable dependency graph, Dependabot alerts and security updates. The checked-in update groups do not enable those settings. Keep secret scanning and push protection enabled.
5. Track time to approve runs, p95 time to a green aggregate and first-attempt failures separately. Investigate slow or flaky suites before raising timeouts.
