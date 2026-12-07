# 001 Plan the static web project and feature parity

Build a client-side Times Tables app in `web/` using TypeScript, semantic HTML, CSS and Vite. Use the Android app as the behavior reference. Publish a static build that runs on a stable HTTPS origin. A first visit loads the app, and subsequent visits can work offline after its assets are cached. Version 1 creates one local learner profile automatically and stores their data in browser `localStorage`. [Vite static deployment](https://vite.dev/guide/static-deploy.html)

## Feature parity and task order

| Android feature | Web task |
| --- | --- |
| Five arithmetic modes, fixed tables 1–12, wildcard, ordered practice, review and hints | [002 Arithmetic engine](002-port-arithmetic-engine.md) |
| Saved setup, educator settings, PIN verifier, latest table scores and trophies, active clock and completed history | [003 Local profile storage](003-design-local-profile-storage.md) |
| Operation chooser, mode setup, answer entry, auto-enter, required retry, leave confirmation and results | [004 Practice screens](004-build-responsive-practice-screens.md) |
| Active timer and stopwatch, pause and resume, completion, replacement and shared history | [005 Practice clock](005-port-clock-and-history.md) |
| PIN-gated educator controls, custom signs and all eight locales | [006 Settings and localization](006-port-educator-settings-and-localization.md) |
| Static hosting and offline reloads | [007 Static build and offline use](007-package-static-build-and-offline-assets.md) |
| Browser, device, persistence and parity checks | [008 Verification](008-verify-web-parity.md) |

Start with this project task. Tasks 002 and 003 can proceed independently. Task 004 integrates the engine and profile. Tasks 005 and 006 plug into the practice flow. Task 007 packages the integrated app and task 008 verifies it.

## Proposed project structure

```text
web/
  index.html                    Static application shell
  package.json                  Build, typecheck, test and preview scripts
  vite.config.ts                Static output and deployment base
  src/
    app/                        Bootstrap, navigation and session state
    domain/                     Calculations, validation, hints, clocks and scoring
    features/                   Home, setup, practice, results, settings and history
    storage/                    localStorage adapter, schema, migrations and profile repository
    i18n/                       Message catalogs and formatters
    styles/                     Layout, theme and accessibility styles
  public/                       App icon and other static assets
  tests/
    unit/                       Engine, clock, state and repository tests
    e2e/                        Browser and mobile interaction tests
  tasks/
```

Build to `web/dist/`. Keep browser-specific operations behind adapters for persistence, time and navigation. Inject a random source and clock into the domain tests. Keep the current route, question, answer draft and dialog state in memory. Start a fresh page load at home and restore the saved local profile and parked clock.

## Platform API replacements

| Android layer | Web replacement |
| --- | --- |
| AppCompat activity, Compose UI and BackHandler | TypeScript state and DOM rendering, semantic HTML, responsive CSS, native `dialog` and History API for in-app Back. [HTML dialog](https://html.spec.whatwg.org/multipage/interactive-elements.html#the-dialog-element) |
| ViewModel and coroutines | A session controller with explicit actions, prompt IDs and cancellable scheduled work. |
| SQLiteOpenHelper and schema migrations | One versioned JSON document in `localStorage`, a profile-scoped repository and Web Locks for cross-tab coordination. [Web Storage](https://html.spec.whatwg.org/multipage/webstorage.html) · [Web Locks](https://www.w3.org/TR/web-locks/) |
| SystemClock and Activity.onStop | `performance.now()` for live durations, `Date.now()` for history and page lifecycle events for checkpoints. [High Resolution Time](https://www.w3.org/TR/hr-time-3/) · [Page visibility](https://html.spec.whatwg.org/multipage/interaction.html#page-visibility) |
| Numeric keyboard and focus actions | Native form submit, labeled text inputs with `inputmode="numeric"` and explicit focus handling. |
| Android string resources and locale override | Bundled message catalogs, document language, and `Intl` formatting and plural rules. [ECMA-402](https://tc39.es/ecma402/) |

## Acceptance criteria

- [ ] A clean checkout can type-check, build and preview the app. Production output is a directory of static files.
- [ ] The app works without a backend, sign-in, ads or remote runtime dependencies. One browser profile and origin hold the local learner data.
- [ ] All learner and educator routes appear in the project and can be verified from the browser checklist.

## Android references

[MainActivity.kt](../../android/app/src/main/java/com/danielhoop/timestables/MainActivity.kt) · [PracticeViewModel.kt](../../android/app/src/main/java/com/danielhoop/timestables/PracticeViewModel.kt) · [PracticeEngine.kt](../../android/app/src/main/java/com/danielhoop/timestables/PracticeEngine.kt) · [ConfigurationDatabase.kt](../../android/app/src/main/java/com/danielhoop/timestables/ConfigurationDatabase.kt)
