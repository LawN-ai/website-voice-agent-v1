@AGENTS.md

## Project Overview

## Tech Stack
 - NextJs
 - UI component - use shadcn/ui
 - styling - use tailwind CSS
 - TypeScript

## Coding Conventions
- avoid using complex inline type destructuring. Example: const { data }: { data: User[] } = await res.json(); Use readable code instead. Example interface UserResponse { data: User[] }
const { data } = await res.json() as UserResponse;
- every component should have an unique data attribute to identify what this component is and trace back to the component file. Example: data-component="webChat" traces back to /components/webChat.ts
- avoid inline logic inside components, use functions instead
- avoid large function and logic - use helper functions instead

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

## Bash Permissions & Behaviour

### Allowed Without Asking
Claude has permission to run the following without confirmation:
- `ls`, `cat`, `find`, `grep` — file inspection
- `npm run dev / build / lint / typecheck` — standard scripts
- `git status`, `git log`, `git diff` — read-only git commands
- `git add`, `git commit` — staging and committing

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