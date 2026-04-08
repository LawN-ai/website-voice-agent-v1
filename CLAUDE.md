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