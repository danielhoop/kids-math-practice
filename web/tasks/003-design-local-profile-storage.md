# 003 Design local profile storage

Depends on [001 Project and parity](001-plan-static-web-project-and-parity.md). On the first successful write to a fresh store, create one learner with a generated, stable opaque profile ID. Open that learner automatically on later visits. Version 1 has no profile picker, sign-in or profile setup form. All user data belongs to the profile from day one, so a later release can add local profiles and a picker while preserving the existing learner and their history.

## Version 1 storage document

Use one app-specific key such as `times-tables:store` and store a JSON document containing `schemaVersion`, `revision`, `activeProfileId` and `profilesById`. Put the default learner under their ID in `profilesById`. The top-level fields are storage metadata and profile selection. Each profile owns the records below. [HTML Web Storage](https://html.spec.whatwg.org/multipage/webstorage.html)

| Profile data | Stored values and defaults |
| --- | --- |
| Table setup by mode | Highest number 10, random swap on for multiplication and mixed, exclude 1 and 10 on, ordered numbers and auto-enter off. Division has swap off. |
| Addition and subtraction setup | Addition has optional highest input or highest result, minimum result 0 and auto-enter off. Subtraction has optional highest input and lowest result, optional educator minimum minuend and maximum result, and auto-enter off. Use null for unset limits. |
| Educator settings | Selected language, distinct available tables 1–12 in each table mode, repeat count 3, strategy hints on for multiplication and division, leading-digit hints on for each concrete operation, and default signs × and ÷. Preserve an explicitly empty available-table set. |
| Educator PIN verifier | Optional per-profile verifier, salt and algorithm version or parameters. Keep PIN drafts and unlock state in memory. |
| Latest table result | Map by mode and table key 1–12 or `wildcard`, holding the last completed error count. Derive trophy badges from that count. Addition and subtraction display their immediate result in the session. |
| Practice clock | Preferred timer minutes (default 30) and optional armed clock with session ID, kind, configured duration if applicable, remaining or elapsed milliseconds, and correct/total counts. |
| Completed timer and stopwatch records | A shared list with one record per session ID and fields for kind, finish timestamp, active duration and correct/total counts. Derive history trophies from the recorded ratio. |

## Reads, writes and migrations

- Keep raw `localStorage` access in a single adapter. Expose profile-scoped reads and mutations that take a profile ID. Validate parsed data at runtime, including referential integrity of `activeProfileId`, counts, table ranges, locale and enum values. Treat a missing key as a fresh install. Run forward-only schema migrations and replace the document only after validating the migrated data. Preserve the original value on read, validation, unsupported version or migration failure.
- Persist accepted settings changes, practice setup, last completed table results and clock checkpoints. Use one document write to settle an active clock and add its completed record. Reuse the session ID on retry. Publish a save as durable only after `setItem` succeeds. Apply pending writes to the last confirmed revision and keep unrelated profile fields intact.
- Use an origin-scoped exclusive Web Lock with a stable app-specific name to give one visible tab write and clock ownership. A second tab can view last-saved data and retry ownership when available. Checkpoint synchronously on visibility loss before releasing the lock. On acquisition reload and validate the latest revision before enabling mutations or resuming the clock. Invalidate delayed actions from a prior ownership period and reconcile any pending writes with the loaded revision and session ID. Use `storage` events to refresh other tabs. If coordination is unavailable, offer clearly labeled temporary practice with durable writes disabled. [W3C Web Locks](https://www.w3.org/TR/web-locks/)
- Surface disabled storage, quota errors and unreadable documents. Keep the last successful document and a recoverable pending change for the active page where possible. Preserve existing history and avoid silent pruning or reset. Explain that persistence belongs to this origin in this browser profile and that clearing site data or using temporary browser storage can remove it.
- Keep current questions, draft answers and dialog state transient. Cold startup resumes the clock from its saved duration and counts in a paused state. Pin any pending mutation to the profile ID at the time of the action so later profile selection could never redirect a save.

## Acceptance criteria

- [ ] A fresh origin creates one ID and normal reload keeps it. Saved setup, educator preferences, clock progress, completed history and trophy badges all resolve through that ID.
- [ ] A repository test with two seeded profiles proves settings, scores, PIN verifiers and clock changes affect only the targeted profile. The version 1 UI opens the active profile automatically.
- [ ] Browser and unit tests cover concurrent first launch, tab handoff, duplicate clock settlement, write failure, malformed data, unsupported versions, migration and quota failure. A failed write preserves the previous document.

## Android reference

[ConfigurationDatabase.kt](../../android/app/src/main/java/com/danielhoop/timestables/ConfigurationDatabase.kt)
