# Project rules

## Git: do not auto-commit

- **Never** run `git add`, `git commit`, or `git push` unless the user explicitly asks for a commit/push.
- Read-only git commands (`git status`, `git diff`, `git log`, `git show`) are fine.
- After changes, leave them uncommitted in the working tree and summarize what changed.
- If the user asks to commit and push, include only relevant tracked/code files and never commit `.data/`, `out/`, API keys, or `.env`.
