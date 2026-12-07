# Times Tables web app

The browser app is bundled with Vite and runs on a static HTTPS host. There are no runtime APIs or remote asset requests. One learner is saved in local storage per browser profile and origin. Private browsing and clearing site data can remove saved data. The first visit needs a connection. The page shows when the service worker has cached the build for offline use.

Run these commands from `web/` with Node.js 22:

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

`dist/` contains the deployable files. The default relative base supports project sites. For an explicit base use `BASE_PATH=/repository-name/ npm run build`. The [GitHub Pages workflow](../.github/workflows/web-pages.yml) publishes to the separate `1x1` repository; see the [deployment setup](../DEPLOYMENT.md). GitHub Pages manages its own response headers. On another host, configure revalidation for the HTML and service worker and long-lived caching for hashed assets.

The worker scopes its cache to the deployment path. A waiting update activates after the old worker’s tabs close. Local profile data is independent of the build and shared by all deployments on the same browser origin, so use separate origins or localhost ports for previews.

```sh
npx playwright install --with-deps
npm run test:e2e
STATIC_BASE=/times-tables/ npm run test:e2e
```

Playwright serves the production build and exercises Chromium, Firefox, WebKit, and a mobile Chromium viewport. See [the parity checklist](tasks/008-verify-web-parity.md) for physical device verification. Refresh shared translations after changing Android resources with `python3 scripts/import-android-locales.py`.

Run `CAPTURE_PARITY=1 npm run test:e2e -- --project=phone --grep 'captures the parity'` to save screenshots in `test-results/`. The emulated viewport exercises layout and touch targets. The actual software keyboard, assistive technology, and device lifecycle checks require physical browsers.
