Run the following two commands and read their output:
1. `git log main..HEAD --oneline`
2. `git diff main...HEAD`

Using that output, write a pull request summary in this format:

## Summary
- [2-4 bullet points describing what changed and why]

## Files changed
- [list key files modified with a one-line description of what changed in each]

## Tests
- [describe any new or updated tests and what they cover]

## Notes for reviewer
- [any breaking changes, gotchas, env vars needed, or things to look out for — omit this section if nothing to flag]
