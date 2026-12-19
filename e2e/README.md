# End-to-end (e2e) tests

Written for both people and AI agents. Read this before adding, changing or deleting a test here.

## What these tests are

These are [Playwright](https://playwright.dev) tests. They open the real app in a real browser
and check behaviour a user would see: what is on screen, where it is, what happens on a click.
They are different from the Jest unit tests (`*.test.ts(x)` files next to the code in `src/`), which test components in
isolation in a simulated browser (JSDOM, which has no real layout, so it cannot measure where
something lands on screen).

## When they run

| Where | How | Against |
|---|---|---|
| Every pull request into `main` | Automatically, by `.github/workflows/pr-staging.yml` | The staging app on Azure, after the PR is deployed there |
| Your machine | `npm run test:e2e` | `http://localhost:3000` by default, or set `STAGING_URL` |

To run them locally against a production build:

```bash
npm run build
node --env-file=.env.local .next/standalone/server.js   # in one terminal
npm run test:e2e                                         # in another
```

Every test runs on every PR, not only the PR that added it. That is on purpose: a test added
with a bugfix keeps that bug from quietly coming back in a later, unrelated change.

## Folder layout

One folder per feature area. Put a new test in the folder for the feature it covers; create a
folder if none fits.

```
e2e/
  README.md                       ← this file
  carousel/
    scroll-to-product.spec.ts     ← scrollToProduct lands the requested card fully in view
```

Shared helpers: there are none yet. Each test keeps its helpers in its own file. When a second
test needs the same helper, move it into `e2e/helpers/` then, not before.

## Conventions

- **File names:** `<behaviour>.spec.ts`, describing what is checked, e.g. `scroll-to-product.spec.ts`.
- **Header comment (required):** every spec file starts with a comment that says:
  1. **What it protects**: the user-visible behaviour.
  2. **Why it exists**: the bug or requirement behind it, with a date.
  3. **What it checks**: and why those particular values (widths, pages) were chosen.
  4. **If it fails**: what a failure usually means and where to look first.
  5. **Evidence output**: if the test writes files that other scripts read.

  See `carousel/scroll-to-product.spec.ts` for an example.
- **Test behaviour, not details.** Assert what a user would notice ("the card is fully
  visible"), not exact pixel positions or class names, so ordinary redesigns don't break tests.
- **Find elements the way the app labels them:** `data-component` attributes (every component
  has one, see `CLAUDE.md`) and accessible labels.
- **Failure messages must explain themselves:** include the inputs and the measured values,
  e.g. `"Bronze Basic" from start: leftGap=-315px`.

## When a test fails

1. Read the failure message and look at the screenshot in the PR evidence comment (or in
   `e2e-evidence/` locally).
2. Read the test's header comment: it says what a failure usually means.
3. Decide which case it is:
   - **The change broke something by accident** → fix the code, not the test.
   - **The change altered this behaviour on purpose** (e.g. the carousel became a grid) → update
     or delete the test **in the same PR**, and say why in the PR description, so the reviewer
     sees it.

Never weaken a test (loosen a tolerance, drop a width, skip a case) just to make it pass,
unless the PR description explains why the old expectation was wrong.

## Evidence for pull requests

On a PR, the workflow turns the test output into a comment with a results table and
screenshots, so the reviewer can see what was checked without running anything.

- A test can write files to `e2e-evidence/` (git-ignored). The workflow uploads that folder.
- `carousel/scroll-to-product.spec.ts` writes `results-<page>-<width>.json` and screenshots;
  `.github/scripts/build-evidence-comment.mjs` reads them. If you change the shape of those
  files, update that script in the same PR.
- Tests that write no evidence files still run and still pass or fail the PR's check; they just
  don't add a table to the comment.

## Relationship to the verification agent

After deployment, a Claude agent also checks staging live in a browser, following
`.github/agent/verify-on-staging.md`. The two are complementary:

| | e2e tests (this folder) | Verification agent |
|---|---|---|
| What it checks | Fixed, scripted checks, the same every run | What this PR's description says it changes |
| Good at | Catching old bugs coming back | Judging new changes nobody has written a test for yet |
| Lives on | Permanently, for every future PR | Each PR only |

When an agent fixes a bug, it should also add or update a test here, so the fix stays
protected after the agent's own check is gone.
