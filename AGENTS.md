# Shipwise development contract

## Before implementation

Read this file, DESIGN.md for UI tasks, relevant docs/architecture pages, the feature requirements and available API contracts. No backend contract is supplied yet. User instructions and approved Shipwise design take precedence over installed skill defaults.

## Roles and ownership

Specs live in the backend repository at ../Shipwise/docs/specs and decisions at ../Shipwise/docs/adr; the API contract will be ../Shipwise/contracts/openapi/shipwise.v1.json. The process (lanes, gates, who decides, changing a spec) is in ../Shipwise/docs/workflow.md. Every task comes from a spec's task table, which names its owner, repository, paths and verification commands; work only on paths your task owns. The one exception is the small change lane: a change that touches no API contract, permission rule or approved screen behavior, and stays inside one role's paths, needs no spec, only a focused test, a commit under the commit rule and a review.

Two agents (ADR 0007 in ../Shipwise/docs/adr):

- Claude Code (planner, BA, solution architect, decision support for the owner): writes specs, including the screens in their "UI and states" section, ADRs, task tables and decision requests, and does the conformance review of every change before it is pushed. Does not write product code.
- Codex (fullstack developer): implements every task, in the backend and here: the data layer (src/lib/api/\*\*, src/features/\*/api, feature schemas and query/mutation hooks, route registration in src/app/router) and presentation (src/features/\*/components and pages, src/components/\*\*, layouts, end-to-end tests). Proposes DESIGN.md and src/styles/globals.css token changes as a decision request; a human approves them before they are committed.
- Order within a feature (ADR 0008 in ../Shipwise/docs/adr): the challenge brief, which the owner approves; the spec, which the planner writes and marks approved; the migration if any and the contract skeleton in the backend; then this repository's frontend task in parallel with the backend implementation, generating types from the local ../Shipwise/contracts/openapi document; then the integration test; then one final conformance review by Claude with the review-change skill before anything is pushed. Work only on the paths your task owns; ask the planner to reassign instead.

## Commit rule

No pull requests or feature branches in this phase: commit directly to main. The full rule is in ../Shipwise/docs/workflow.md.

- Run git status before editing. If the working tree has changes you did not make, stop and ask; never discard, reset, stash or overwrite them.
- Commit only when npm run check passes (and npm run test:e2e for UI changes); main is never left red. One logical change per commit; stage explicit paths, never git add -A.
- Message: `<type>(<scope>): <summary>` in at most 72 characters (types: feat, fix, refactor, perf, test, docs, build, ci, chore), a body saying what and why, then the trailers `Spec: NNNN task N`, `Covers: AC-n, ...` and `Verified: <command> PASSED|FAILED; ...`. A small change writes `Spec: none (small change)` and a planner's spec or design proposal commit writes `Spec: NNNN (<what>)`; both omit `Covers:` except a design proposal that maps criteria to screens (../Shipwise/docs/workflow.md). Add `Not-run:` and `Deviations:` lines when they apply. Never write PASSED for a command you did not run.
- Never amend, rebase or force-push pushed commits, and never use --no-verify; fix forward with a new commit.
- Do not push. Report the commit hashes, the results and, for UI changes, where the screenshots are; the human pushes after the review has no open blocker.

## Stop and ask

Stop the affected task and write a decision request (context, options, recommendation, impact, safe default) instead of guessing when: a requirement is missing or contradicts another; the spec, the API contract and DESIGN.md disagree; a screen needs a field or endpoint the contract lacks; you find a cross-organization access or data-loss risk; the task needs paths it does not own; or the scope or dependencies grow beyond the spec. The safe default is not to implement the contested behavior. Never change approved screen behavior or work around a contract gap silently.

## Boundaries

app composes router/providers/layouts, never business logic. Features own business capabilities; shared components/lib/config must not import features. Use feature public index exports across features. Reuse shared components. No circular dependencies, unrelated refactoring, generic repositories, DI containers or speculative abstractions. Use @/ imports for internal code (colocated tests may use relative imports). Keep changes small and explicit.

## React and TypeScript

Strict TypeScript; no unexplained any or unsafe casts. Generated contracts describe compile-time shapes, not runtime trust. Follow Hooks rules; prefer declarative UI, local state and explicit props. Avoid effects for derived values, premature memoization and global stores without concrete need. TanStack Query owns server state; URL search parameters own bookmarkable state.

## Design

Read DESIGN.md. Reuse shadcn and semantic tokens. Preserve white surfaces, navy #17324D and limited Light Blue #DDF4FF. Never introduce gradients or Light Blue card fills. Maintain visible focus, labels, keyboard access, reduced motion and responsive behavior at 375/768/1440px. Do not present fictional data or nonfunctional business actions.

## Integration and security

Never invent endpoints, authentication or DTOs. Generate OpenAPI contracts; never edit generated files. Use the shared fetch client with cancellation and feature-local TanStack Query hooks. Do not duplicate server data in Zustand. No secrets in browser code/environment variables. No credentials in localStorage. Route restrictions do not authorize backend access. Validate untrusted data at appropriate runtime boundaries.

## Quality gates

Run npm run check (typecheck, ESLint, formatting, unit tests, design lint, build). Run npm run test:e2e for UI changes and inspect screenshots. Add meaningful behavior tests, not implementation mirrors. Report actual commands/results and any limitations; do not claim unexecuted tests passed. npm ci must remain reproducible. Update architecture/convention docs when decisions change; avoid duplication.

## Skills

Project skills are agent guidance, never runtime dependencies: impeccable (design critique and detector) and ui-ux-pro-max (UX, React, shadcn and Tailwind rule lookup). They live under .agents/skills, which Codex loads directly; Claude Code uses the entry points under .claude/skills. Shipwise DESIGN.md overrides their aesthetic suggestions. Hooks are approved by a human in each agent's own hook settings; never approve, add or change hooks yourself, and never overwrite global agent config. See docs/guides/ai-tooling.md.

## Definition of done

A change is done only when: npm run check passes (and npm run test:e2e for UI changes); behavior changes have tests; generated contracts are regenerated from the backend spec when it changed, never hand-edited; impeccable detect is clean or each finding is triaged for UI changes; a different agent than the author has reviewed the commits before they are pushed; and the commit messages follow the commit rule, with the acceptance criteria covered and the actual commands run and their results, and the handoff report lists anything skipped.
