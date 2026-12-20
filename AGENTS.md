# Repository Rules

## Dual-Repo Sync (`tsukie-v4` + `src/markdown`)

`src/markdown/` is a separate git repository (`minhnh94/tsukie-posts`, branch `main`) that holds site copy and blog posts. It is listed in `.gitignore` and cloned during production builds, so `git status` and default `rg` in the root repo skip it.

- **Searching content/copy**: include `src/markdown` explicitly (`rg ... src/markdown`), since `.gitignore` hides it from root searches.
- **Committing, pushing, or deploying**:
  1. Check both repos: `git status` and `git -C src/markdown status`.
  2. Commit and push `src/markdown` to `origin main` **first** whenever it has uncommitted or unpushed changes, so production builds clone the updated content.
  3. Commit and push the root repo to `origin main` (if only `src/markdown` changed and a production rebuild is requested, push an empty commit on the root repo to trigger deployment).
  4. Done only when both the root repo and `src/markdown` have clean working trees and are up to date with `origin/main`.
