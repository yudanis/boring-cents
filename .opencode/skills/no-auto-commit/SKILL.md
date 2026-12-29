---
name: no-auto-commit
description: Use for any work in this repository when preparing changes — enforces the user's rule to never commit or push automatically; only commit/push when explicitly asked.
---

# No auto-commit rule

- Do **not** run `git add`, `git commit`, or `git push` automatically after completing work.
- Only commit or push when the user explicitly asks (for example: "commit this", "push it", "commit and push").
- Read-only git commands (`git status`, `git diff`, `git log`) are allowed.
- Leave completed work uncommitted and report the changed files and a short summary.
- When explicitly asked to commit, do not include `.data/`, `out/`, API keys, or `.env`.
