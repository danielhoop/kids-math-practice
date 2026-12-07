# 008 Verify web parity

Run after tasks [001](001-plan-static-web-project-and-parity.md) through [007](007-package-static-build-and-offline-assets.md) meet their acceptance criteria. Use the Android source and [existing engine tests](../../android/app/src/test/java/com/danielhoop/timestables/PracticeEngineTest.kt) as the behavior reference. Build the static app and exercise it with browser tests on Chromium, Firefox and WebKit. Verify the software keyboard and page lifecycle on actual iPhone Safari and Android Chrome. [Playwright browsers](https://playwright.dev/docs/browsers)

## Engine and learner flow

- [ ] Use deterministic fixtures for five modes, wildcard, ordered rounds, repeat counts 0/1/3/5, swapping, unique pairs, empty or singleton pools and large addition bounds.
- [ ] Exercise all modes, validation, disabled tables, both hint types, wrong answers and repeated correction. Compare scoring, result trophies and latest table or wildcard trophies. Verify that addition and subtraction display session results without creating table score keys.
- [ ] Exercise touch, Enter, auto-enter, copy and paste, repeated keypresses and in-app or browser Back. Check focus restoration, modal priority, invalid drafts and confirmed leave.
- [ ] Check larger text, phone and tablet layouts, zoom, contrast, screen-reader announcements and reduced motion. Exercise a mobile keyboard with the answer, Submit and correction in view.

## Persistence, profile and clock

- [ ] Start from an empty origin. Verify exactly one stable profile ID across reloads. Compare persisted setup, settings, PIN verifier, language, score/trophies, timer preference, paused clock and completed history. Confirm every durable user record belongs to that profile.
- [ ] Run a seeded two-profile repository test that mutates only the selected ID. Verify prior data stays isolated and remains accessible under the original ID. Confirm the version 1 UI automatically opens the active learner.
- [ ] Test concurrent first launch, second-tab ownership, stale tabs, latest revision on takeover, storage disabled, quota errors, corrupted or unsupported documents, and a version migration. Verify failed writes leave the last committed document intact.
- [ ] Exercise timer expiry and Stopwatch stop or replacement while the page hides, the clock idles, the page reloads or the browser restores it. Confirm no hidden time is counted, one completed row appears per finished clock, and history counts, ordering and trophy thresholds match.
- [ ] Create, change and use a PIN with a leading zero. Verify educator setting isolation, mixed hint inheritance, custom signs and all eight locales, including errors, mistake plurals and history date formatting.

## Deployment and evidence

- [ ] Test a fresh origin, repeat visit, offline reload after caching, subpath deployment and an update over a populated profile. Inspect browser requests and browser storage to confirm the app serves static assets and stores user data in `localStorage`.
- [ ] Capture browser and OS, viewport or device, build version, expected behavior and actual outcome for each failure. Include screenshots of home, setup, practice with keyboard, correction, results, educator settings and history.

## Automated verification evidence

The production build was exercised on Ubuntu 26.04 in WSL with Node.js 22. The Playwright projects use Chromium 159, Firefox 159 and WebKit 27.2, plus Chromium with a Pixel 7 viewport and touch emulation. A separate 320 × 568 CSS-pixel fixture checks the compact layout. The same suite serves the build at the origin root and at `/kids-math-practice-android/`. The final run passed 21 unit tests, 61 root browser tests and 60 subpath browser tests. The worker-update test runs once at the root on Chromium. The capture test ran separately in the emulated phone viewport.

- Unit fixtures cover arithmetic pools, review and hints, exact active-time boundaries, schema migration and write failures.
- Browser fixtures cover all six practice selections, mandatory retries, input and navigation, PIN persistence, educator restrictions, all eight locales, cross-tab ownership, quota recovery, timer expiry and the visibility checkpoint.
- The offline test completes a round from precached assets. The update fixture confirms an installed worker waits for the active client, then preserves the learner on the updated shell.
- The Chromium offline check initially loaded the cached HTML without its JavaScript and CSS because the static preview varied responses by request origin. The worker now matches these same-origin immutable assets without comparing request headers, and the offline check passes. A later WSL run hit an `ENOMEM` file read in the preview server. Playwright now serves the generated production files directly from memory with the static caching policy and no route rewriting.

Run the screenshot command in the [web README](../README.md) to collect the home, setup, focused practice, correction, results, settings and history screens. Headless Linux cannot verify the physical iPhone Safari or Android Chrome keyboard, assistive technology announcements, or device lifecycle. Those manual checks remain open.
