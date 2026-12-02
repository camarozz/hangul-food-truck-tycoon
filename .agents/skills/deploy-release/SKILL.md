---
name: deploy-release
description: Automates committing code and pushing a new GitHub release.
---
## How to deploy
1. Run `npm run ci` and `npm run build` in `05_Digital_Prototype` (or root) and verify 0 errors and a clean `git status` (no build/target artifacts).
2. Review all uncommitted changes and draft a semantic commit message.
3. Push the changes to the origin repository (`dev` / `main`).
4. Run `gh release create <tag> --generate-notes` to deploy the new version.
