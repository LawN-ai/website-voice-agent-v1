# PR Staging Deploy + Agent Verification — Design & Setup Plan

**Date:** 19-DEC-2026
**Status:** Draft — awaiting approval before any configuration

## Goal

Fix bugs on a branch created in the cloud, deploy that branch to a live staging app, have
automated tests **and** a Claude agent verify the fix against the live app, attach evidence
(screenshots + findings) to the PR, then a human reviews and merges into `main`.

First use case: the `scroll_to_product` carousel bug (target card lands off-screen / half-visible
on wide viewports because `offsetLeft` is measured from `<body>`, not the scroll container).

## Decisions (confirmed with user)

| Topic | Decision |
|---|---|
| Staging host | Second web app `website-voice-agent-v1-staging` on the **existing B1 plan** (no slots on Basic; no extra plan cost; shares CPU/RAM) |
| Merge gate | **Both**: deterministic Playwright test + Claude agent exploratory verification |
| Merge | **Human** reviews PR evidence and clicks merge. No auto-merge |
| Evidence | Screenshots + pass/fail summary posted as a PR comment |

## End-to-end flow

```
Claude Code on the web (cloud session)
  └─ creates bugfix/* branch, commits fix, opens PR → main
        │
GitHub Actions: pr-staging.yml (on pull_request)
  ├─ job build      : npm ci, jest, next build (standalone)
  ├─ job deploy     : deploy to website-voice-agent-v1-staging   (environment: staging)
  ├─ job e2e        : Playwright vs staging URL, several viewport widths → screenshots
  ├─ job agent      : claude-code-action + Playwright MCP explores staging, writes report
  └─ job evidence   : posts PR comment with results + embedded screenshots
        │
You review evidence → merge
        │
GitHub Actions: main_website-voice-agent-v1.yml (existing, unchanged) → Production
```

## Setup phases — who does what

### Phase 0 — Prerequisites
| Step | Who |
|---|---|
| Run `az login` in a terminal (interactive browser sign-in) | **You** |
| Look up resource group, plan name, tier, runtime, current App Settings names | Claude (Azure CLI) |
| Install GitHub CLI: `winget install GitHub.cli`, then `gh auth login` | **You** |
| Confirm repo visibility (private/public) and the `LawN-ai` org's GitHub plan | Claude (via `gh`) |

> Note: branch protection / required checks on a **private** repo need GitHub Team (or Pro for
> personal repos). On GitHub Free + private they're unavailable. Since you review manually, the
> pipeline still works without them — checks just won't *block* the merge button.

### Phase 1 — Azure (staging app)
| Step | Who |
|---|---|
| `az webapp create` staging app on the same B1 plan, Node 24 runtime | Claude (CLI), after your OK |
| Set startup command `node .next/standalone/server.js` | Claude |
| Copy App Settings to staging (`ENABLE_*`, model names, API keys, Langfuse with `LANGFUSE_ENV=staging`) | Claude copies names; **you** confirm which secrets to reuse |
| Add an OIDC **federated credential** on the existing deploy identity for subject `repo:LawN-ai/website-voice-agent-v1:environment:staging` | Claude (CLI) or you in Portal |
| Grant that identity **Website Contributor** on the staging app | Claude (CLI) |

Why the federated credential: the existing one is scoped to pushes on `main`. A job running in
the `staging` GitHub environment presents a different OIDC subject, so Azure will reject it
without this extra credential.

### Phase 2 — GitHub
| Step | Who |
|---|---|
| Create GitHub environment `staging` (Settings → Environments) | **You** (or Claude via `gh api`) |
| Add secret `ANTHROPIC_API_KEY` (API key from console.anthropic.com) **or** `CLAUDE_CODE_OAUTH_TOKEN` (from `claude setup-token`, uses your Claude subscription) | **You** — Claude never handles key values |
| Install the Claude GitHub App on the repo (needed by claude-code-action) | **You** (github.com/apps/claude) |
| Add `pr-staging.yml` workflow | Claude |
| (Optional) Branch protection on `main` requiring e2e + agent checks | **You** in Settings, if plan allows |

### Phase 3 — Repo code
| Step | Who |
|---|---|
| Add `@playwright/test`, `playwright.config.ts` (`baseURL` from `STAGING_URL`), exclude `e2e/` from Jest | Claude |
| `e2e/carousel/scroll-to-product.spec.ts`: on `/hospital-cover` and `/extras-cover`, at 1024 / 1440 / 1707 / 2048 / 2560 widths, call `window.scrollToProduct(name)` for every product from both ends, plus the card-to-card move from the 16-Dec Gemini report (Gold Comprehensive → Bronze Basic), and assert the card is fully inside the carousel; screenshot each | Claude |
| Agent prompt: open staging, exercise scroll_to_product the way the voice agent would, judge visually, write `agent-report.md` + screenshots, exit non-zero on failure | Claude |
| Evidence job: push screenshots to an orphan `pr-evidence` branch under `pr-<number>/`, post/update one PR comment embedding them; also upload as workflow artifact | Claude |

Evidence hosting trade-off: GitHub has no API to attach images to a comment. Pushing them to a
`pr-evidence` branch lets them render inline in the comment; the artifact zip is the fallback.

### Phase 4 — Claude Code on the web
| Step | Who |
|---|---|
| At claude.ai/code connect GitHub and select `LawN-ai/website-voice-agent-v1` | **You** |
| Start a cloud session with the bug description; it creates `bugfix/carousel-scroll-offset`, fixes, opens PR | **You** start it (Claude can write the prompt) |

### Phase 5 — Dry run (proves the gate works)
1. Open a PR containing **only** the Playwright test + workflow → expect e2e to **fail** at wide
   viewports (reproduces the bug on staging).
2. Cloud session pushes the fix to a bugfix branch → pipeline goes **green**, evidence comment shows
   cards fully in view.
3. You review the evidence and merge.

## Constraints & risks
- **One staging app**: concurrent PRs overwrite each other. Workflow uses
  `concurrency: staging` so runs queue.
- **Shared B1 plan**: staging load slows production slightly during runs. Acceptable for a prototype.
- **No real voice sessions in CI**: tests call `window.scrollToProduct` directly — no OpenAI/Gemini/xAI
  spend, deterministic. The agent uses the same entry point plus visual judgement.
- **Agent cost**: each PR run uses Claude API tokens (or subscription quota with OAuth token).
- **Staging is public**: anyone with the URL can use the voice agents (and your API keys' quota).
  Option: set `ENABLE_*` voice flags to `false` on staging, since verification doesn't need them.

## Open questions
1. Staging voice flags — keep `true` (full replica) or `false` (cheaper, safer)?
2. API key or subscription OAuth token for the agent job?
3. ~~Repo private or public / GitHub plan?~~ **Resolved 19-DEC-2026:** `LawN-ai` is a personal
   account on GitHub Free; repo is private → branch protection unavailable (API 403). Proceed without
   required checks; human review is the gate. Options later: GitHub Pro, or make the repo public.

## Phase 0 findings (19-DEC-2026)
- Subscription "Azure subscription 1", tenant needs MFA → login with `az login --tenant <id>`
- Prod app `website-voice-agent-v1` (RG `website-voice-agent-v1_group`) — **Stopped** at time of check
- Plan `ASP-voicev3group-968e` (RG `voice-v3_group`), B1 Basic, Linux, Australia Southeast, 3 apps
- Deploy identity: managed identity `website-voice-ag-id-8815`; federated subject `ref:refs/heads/main`
  only; Website Contributor scoped to prod app only → both need extending for staging

## Phase 1 progress (19-DEC-2026)
- ✅ Created `website-voice-agent-v1-staging` (RG `website-voice-agent-v1_group`) on plan
  `ASP-voicev3group-968e`, Node 24, startup `node .next/standalone/server.js`, HTTPS only
- ✅ URL: https://website-voice-agent-v1-staging-era2bmh3h8gra5ax.australiasoutheast-01.azurewebsites.net
- ✅ App Settings: all four `ENABLE_*` = `false`; no API keys copied (decision: voice agents off on staging)
- ⏳ Returns 503 until the first deploy (no code yet) — expected
- ✅ Federated credential `github-staging-environment` on `website-voice-ag-id-8815`, subject
  `repo:LawN-ai/website-voice-agent-v1:environment:staging` (decision: shared identity, not a separate one)
- ✅ Website Contributor for that identity, scoped to the staging app only
- ✅ GitHub environment `staging` created on the repo (no protection rules)

## Phase 2 progress (19-DEC-2026)
- ✅ Repo secret `CLAUDE_CODE_OAUTH_TOKEN` (Claude subscription token via `claude setup-token`)
- ✅ Claude GitHub App installed on `LawN-ai`, "Only select repositories" → `website-voice-agent-v1`
- ✅ `pr-staging.yml` workflow (written in Phase 3)

## Phase 3 progress (19-DEC-2026) — branch `feature/pr-staging-verification`
- ✅ `@playwright/test` 1.66, `playwright.config.ts`, `npm run test:e2e`; Jest ignores `e2e/`
- ✅ `e2e/carousel/scroll-to-product.spec.ts` — verified locally against current code: **fails at 2560 px** on
  both pages (card 241–315 px past the left edge), passes at 1024/1440/1920 → it catches the bug
- ✅ Agent instructions `.github/agent/verify-on-staging.md`, Playwright MCP 0.0.88 config `mcp.json`
- ✅ Evidence: `build-evidence-comment.mjs` (tested locally), `push-evidence.sh`, `wait-for-url.sh`
- Deviation: staging zip contains only `.next/standalone` (production zips the whole repo) — smaller, faster
- ⏳ Not yet run in GitHub Actions — first real run is the Phase 5 dry run

## Revision (20-DEC-2026): bug steps 2–4 run in the cloud
The user's process is: 1) a person reports a bug, 2) an agent confirms it, 3) an agent fixes it,
4) an agent verifies the fix, all but step 1 in the cloud. The first dry run (PR #11) had the
bug-specific test written locally (step 2 done here), so:
- The carousel test moved to branch `reference/carousel-scroll-test-local` (never merged), kept
  to compare with what the cloud agents produce. Findings: Langfuse session 16-Dec (Gemini,
  Gold Comprehensive → Bronze Basic hidden); breaks from ~2040 px page width.
- PR #11 now holds only the machinery: `e2e/` starts empty (`--pass-with-no-tests`), and the
  evidence comment reads Playwright's JSON report so any agent-written test shows up.
- New step 2: `issue-reproduction.yml` + `.github/agent/reproduce-issue.md` — on issue opened
  (or `reproduce` label), Claude reproduces the bug on production and replies with a verdict
  and screenshots. Requires the production app to be running.
- Step 3 (fix) is a cloud Claude Code session working from the issue; step 4 is `pr-staging.yml`.
