---
name: Hosting context
description: User-stated production hosting and distribution constraints for First Principles.
---

The user states that production runs at `usd21.app` on an AlmaLinux server in shared cPanel hosting. The app is also registered in the Apple App Store and Google Play. The app does not need a login.

**Why:** These are the user's production environment and distribution requirements, not a Replit-hosted deployment.

**How to apply:** Investigate external Apache/cPanel routing and legacy browser caches when diagnosing production entry URLs. Preserve store identities and do not add authentication to remember a language.

Retain a migration-only worker at the legacy root worker URL; the application worker must remain scoped to `/fp/`. Do not remove the migration endpoint just because current clients no longer register a root worker.

**Why:** Dormant installations can retain an old root-scoped worker that intercepts the entry page before new page logic runs. Revalidation headers on current HTML do not bypass that worker, and a broken legacy worker endpoint prevents its replacement. The user confirmed that restoring the migration endpoint through the refreshed server pull script resolved the stale entry behavior after closing and reopening the browser; no hard refresh was needed.

**How to apply:** Keep migration responses reachable as JavaScript, preserve user storage, and include root migration assets in the external server pull process without overwriting its server-specific Apache configuration.

The server's dist pull must explicitly update the remote-tracking reference if the checkout uses `origin/dist`; do not assume `git fetch origin dist` updates that reference.

**Why:** Server output confirmed that repeated successful fetches updated `FETCH_HEAD` while `origin/dist` stayed stale, so checkout repeatedly restored old content despite a successful GitHub workflow. The distribution branch is also force-replaced rather than fast-forwarded.

**How to apply:** Fetch with `git fetch origin +refs/heads/dist:refs/remotes/origin/dist` before checking out `origin/dist`, or deliberately check out the freshly fetched `FETCH_HEAD`. Verify the installed build marker, not merely the script's success message.
