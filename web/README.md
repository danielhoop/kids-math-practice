# Times Tables web app

The browser app is bundled with Vite and runs on a static HTTPS host. There are no runtime APIs or remote asset requests. One learner is saved in local storage per browser profile and origin. Private browsing and clearing site data can remove saved data. The first visit needs a connection. The page shows when the service worker has cached the build for offline use.

## Development and build

From `web/`, install dependencies with Node.js 22 and start the development server:

```sh
npm ci
npm run dev
```

To run unit tests, build the static site, or preview the build using Vite:

```sh
npm test
npm run build
npm run preview
```

`dist/` contains the deployable files. The default relative base supports project sites. On a POSIX shell, use `BASE_PATH=/repository-name/ npm run build` for an explicit base. In PowerShell, use `$env:BASE_PATH='/repository-name/'; npm run build`, then remove the variable with `Remove-Item Env:BASE_PATH` when it is no longer needed. GitHub Pages manages its own response headers. On another host, configure revalidation for the HTML and service worker and long-lived caching for hashed assets.

### Windows local preview

Run [serve.bat](serve.bat) from Explorer or execute `.\serve.bat` from `web/`. It requires Node.js and Python 3, installs dependencies when needed, builds the app, serves `dist/` at [http://localhost:18765](http://localhost:18765), and opens it in the browser. Close the local server window to stop it.

This is a local preview; it does not publish to GitHub. Its `local-preview` build does not register the service worker, so use a normal production build when checking offline caching or updates.

## GitHub Pages deployment

The [GitHub Pages workflow](../.github/workflows/web-pages.yml) publishes to the separate `1x1` repository; see the [deployment setup](../DEPLOYMENT.md).

```text
Source repository                 Publishing repository          Website
─────────────────                 ─────────────────────          ───────

kids-math-practice                1x1
│                                 │
├── web/ source code              └── github-pages branch
│                                     finished files ──────────► danielhoop.github.io/1x1/
├── .github/workflows/                 ▲
│   web-pages.yml                      │
│   build and publish recipe           │
│          │                           │
│          ▼                           │
│   GitHub Actions builds              │
│          │                           │
│          └── commits finished files ─┘
│
└── Actions secret: PAGES_DEPLOY_KEY       1x1 deploy key settings
    contains the private key ────────────► public key with write access
    used by the workflow                   verifies the private key
```

Pushing changes to `web/` or the workflow on `main` starts the build. The workflow uses the private key to authenticate with the public deploy key configured on `1x1`, then commits the generated files to its `github-pages` branch. GitHub Pages serves that branch as the public website. Keep the private key secret and out of Git.

## Offline use and updates

The worker scopes its cache to the deployment path. A waiting update activates after the old worker’s tabs close. Local profile data is independent of the build and shared by all deployments on the same browser origin, so use separate origins or localhost ports for previews.

## Browser tests

```sh
npx playwright install
npm run test:e2e
STATIC_BASE=/times-tables/ npm run test:e2e
```

Playwright serves the production build and exercises Chromium, Firefox, WebKit, and a mobile Chromium viewport. On Linux, `npx playwright install --with-deps` also installs system dependencies. The `STATIC_BASE` and `CAPTURE_PARITY` examples use POSIX shell syntax; in PowerShell, set them with `$env:STATIC_BASE` and `$env:CAPTURE_PARITY` instead. See [the parity checklist](tasks/008-verify-web-parity.md) for physical device verification.

Run `CAPTURE_PARITY=1 npm run test:e2e -- --project=phone --grep 'captures the parity'` to save screenshots in `test-results/`. The emulated viewport exercises layout and touch targets. The actual software keyboard, assistive technology, and device lifecycle checks require physical browsers.

## Translations

Refresh shared translations after changing Android resources with `python3 scripts/import-android-locales.py`.
