# 007 Package the static build and offline assets

Depends on [004 Practice screens](004-build-responsive-practice-screens.md), [005 Practice clock](005-port-clock-and-history.md) and [006 Settings and localization](006-port-educator-settings-and-localization.md). Produce a deployable `web/dist/` directory. Defer the choice of host until implementation. Use a stable HTTPS origin so returning browsers can open the same profile. Serve development and previews on separate origins because different paths on the same origin share the same `localStorage` area. [Vite static deployment](https://vite.dev/guide/static-deploy.html) · [Web Storage](https://html.spec.whatwg.org/multipage/webstorage.html)

## Build and hosting

- Bundle scripts, styles, icons and all message catalogs with the app. Support an explicit base path, then test the build at the origin root and at a static subpath. Keep navigation inside the entry document so a static host needs no route rewriting.
- Pin the build dependencies with a lockfile and document the build, preview and static output. Serve content over HTTPS in production. Use localhost for local browser verification. Keep the runtime free of external APIs, analytics and remote asset requests.
- Serve the entry HTML and service worker script with revalidation, and serve content-hashed assets with long-lived caching. Scope the worker to the deployment base path. Verify response content types for the entry page, scripts and styles.

## Offline behavior

- Generate a service-worker precache list from the build so the entry page and its matching asset versions, including locale bundles, are available after a successful first load and cache install. Use versioned caches for app files. Keep learner data exclusively in `localStorage`. [W3C Service Workers](https://www.w3.org/TR/service-workers/)
- Use a cached app shell when a same-app navigation cannot reach the host. Handle a pending worker update without interrupting a live round. Keep each served shell paired with its own hashed assets. Switch versions at a safe route or on a fresh load, then release obsolete app caches when they are no longer needed.
- Show an offline-ready status only after all required assets are cached. An uncached browser needs its first load over the network. A missing or disabled worker leaves the online static app functional, with profile persistence still governed by the storage policy.

## Acceptance criteria

- [ ] The same build runs on an ordinary static host with no server-side application code. A subpath build loads all assets and localizations with the proper scope.
- [ ] After a successful online cache install, reload offline, complete a round, change a setting and read saved trophies and clock history. Restore connectivity and verify the same profile ID.
- [ ] Deploy a new build over a seeded profile and verify safe asset update, schema validation and retention of saved data. Confirm no requests for remote runtime dependencies.
