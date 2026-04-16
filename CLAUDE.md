@AGENTS.md

## Project Overview

## Tech Stack
 - NextJs
 - UI component - use shadcn/ui
 - styling - use tailwind CSS
 - TypeScript

## Coding Conventions
- Avoid complex inline type destructuring; extract types into interfaces instead
- Every component and sub-components must have a unique `data-component` attribute matching its filename (e.g. `data-component="webChat"` → `/components/webChat.ts`)
- No inline logic in components; use named functions
- Keep functions small; extract helpers for large logic blocks
- Reuse components and functions across pages wherever possible

## Workflow Control

### Checkpoint Behaviour — Follow Strictly
1. **Stop after each major task.** Do not chain tasks together autonomously.  
   A "major task" is defined as: completing a feature, finishing a skill/subagent run, or any unit of work that produces a testable/reviewable output.

2. **After each major task, always:**
   - Summarise what was just completed (2–5 bullet points max)
   - List what the next planned task is
   - **Wait for explicit approval before continuing**

3. **Do not assume "yes, continue" unless the user types it.** Silence or no response is not approval.

4. **Warn about context length.** If you estimate the context window is becoming large (e.g. after 3+ major tasks in one session), proactively say so and recommend starting a new conversation.

## Changelog
- After every feature completion or git commit, update `changelog.md` in the project root
- If `changelog.md` does not exist, create it first in the same location as the README.md file
- Add a date header in the format `DD-MMM-YYYY` (e.g. `10-APR-2026`) if it doesn't already exist for today
- Under the date header, add a concise 1-2 line summary of the changes made
- Do not duplicate entries — check if the date header already exists before adding it
- This rule applies to all agents, including subagents

### Format
```
10-APR-2026
- Updated the readme.md with the folder structures

09-APR-2026
- Added login page with JWT authentication
```

## Context Handoff Protocol

### When to Trigger a Handoff
Proactively generate a handoff prompt when ANY of the following occur:
- You estimate the context window is more than ~60% full
- More than 3–4 major tasks have been completed in one session
- A complex subagent/skill run has just finished
- The user types `handoff` at any point

### Handoff Prompt Format
When triggered, generate the following block exactly, ready to copy-paste into a new conversation:

---
🔁 **HANDOFF PROMPT — copy everything below into a new chat**

---

## Project Context
- **Project:** [project name]
- **Stack:** [e.g. Next.js, React, TypeScript, Tailwind]
- **CLAUDE.md:** Located at project root — read it before starting

## Completed Tasks
- [x] [Task 1 — brief description and outcome]
- [x] [Task 2 — brief description and outcome]
- [x] [Task 3 — brief description and outcome]

## Current Status
[2–3 sentences describing the current state of the codebase.
e.g. "The auth flow is complete. The dashboard page is scaffolded but the data fetching logic is not yet wired up."]

## Outstanding Issues / Decisions
- [Any bugs found but not fixed]
- [Any design decisions left open]
- [Any TODOs left in code]

## Next Task
[Clear, specific description of exactly what to do next, written as an instruction.]

## Relevant Files
- `src/[path]` — [why it's relevant]
- `src/[path]` — [why it's relevant]

---
🔁 **End of handoff prompt**

### Bash Rules — Follow Strictly
1. **No compound commands.** Never chain commands with `&&`, `||`, or `;`.  
   ❌ `cd src && grep -r "foo" .`  
   ✅ Run each command as a separate step.

2. **Do not `cd` repeatedly.** The working directory is already correct. Do not issue `cd` to the project folder at the start of every action.  
   ❌ `cd /my/project && npm run build`  
   ✅ `npm run build`

3. If navigating into a subfolder is genuinely needed, do it once and state why.

## Git Commands
- Never use `cd <path> && git <command>` to run git in another directory
- Always use `git -C <path> <command>` instead
- Example: use `git -C "C:\path\to\repo" log --oneline -5` not `cd "C:\path\to\repo" && git log --oneline -5`

## Working Directory
- You are already running in the correct working directory
- Never use `cd` to navigate to the project folder
- Never prefix commands with `cd <project-path> &&`
- Just run commands directly, e.g. `git log --oneline -5` not `cd <path> && git log --oneline -5`

## README.md and Completion of Feature
- when a feature or major change is completed, update the README.md and keep it in sync with the latest changes

## Andrej Karpathy Guideline
### 1. Think Before Coding
**Don't assume. Don't hide confusion. Surface tradeoffs.**
Before implementing:
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

### 2. Simplicity First
**Minimum code that solves the problem. Nothing speculative.**
- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

### 3. Surgical Changes
**Touch only what you must. Clean up only your own mess.**
When editing existing code:
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:
- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request. 