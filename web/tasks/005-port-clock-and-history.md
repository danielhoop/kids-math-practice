# 005 Port the practice clock and history

Depends on [003 Local profile storage](003-design-local-profile-storage.md) and [004 Practice screens](004-build-responsive-practice-screens.md). Keep one clock controller for the active profile. Use injected `performance.now()` for live elapsed intervals and wall-clock time for completed history timestamps. Scheduled ticks update display and checkpoints. Compute actual elapsed time from timestamps so callback delays do not accumulate drift. [High Resolution Time](https://www.w3.org/TR/hr-time-3/)

## Active time

- Timer defaults to 30 minutes and accepts 1–1440. Starting a timer or stopwatch arms it. Each calculation input interaction starts or renews a 30-second window. A submitted answer or retry renews the window. Count only valid initial submissions while the clock is armed, with one total increment and a correct increment if appropriate. Settle elapsed time before processing a submission at the expiry boundary.
- Pause at the 30-second idle deadline, completion of a set, confirmed leave or loss of document visibility or tab ownership. Checkpoint progress periodically at roughly 10-second intervals and at lifecycle transitions. On `visibilitychange` to hidden, settle and synchronously save while the tab owns the lock. Use `pagehide` as a fallback and make repeated events harmless. Reload and `pageshow` restore or reconcile the saved checkpoint. Resume only on new qualifying input. [Page visibility](https://html.spec.whatwg.org/multipage/interaction.html#page-visibility)
- Persist duration and counts, plus the clock and profile IDs. Restore a saved armed clock paused on reload. Round timer display seconds up and stopwatch display seconds down. Keep timer and stopwatch mutually exclusive, and allow an armed clock to carry over to the next set.

## Finish and render history

- Let Timer and Stopwatch each open the same history. Offer Stop for an armed stopwatch. When starting another clock while one is armed, ask whether to keep it or replace it. Keeping it preserves progress. Confirmed replacement settles the previous clock and arms the new one with fresh counters. An explicitly stopped or superseded clock gets a history record when its active duration is more than one second.
- On expiry show the time-up acknowledgement once and save the full configured duration with the recorded scores. Preserve the acknowledgement when it overlaps a correction or the results screen. Write the finished record and clear or replace the armed clock in one profile mutation. Deduplicate on session ID and allow a failed settlement to retry without changing the ID.
- Show newest-first history with a deterministic tie-break, localized finish date, actual active duration and correct/total. Show three trophies at 98% or above, two at 95% or above, one at 90% or above, and zero below 90% or with no submissions. Make an empty history state available from both controls.

## Acceptance criteria

- [ ] A fake clock covers start on the first digit, idle at exactly 30 seconds, renew on submit or retry, boundary expiry, wall-clock jumps, early stop threshold and visual rounding.
- [ ] Browser lifecycle tests cover switching tabs, reopening, returning from browser history and taking ownership from another tab. Hidden time adds zero and a saved clock resumes only on input.
- [ ] Stop, expiry, replacement and lifecycle events can overlap without duplicate history or double-counted answers. Both history entry points show the same completed records and trophies.

## Android references

[PracticeViewModel.kt](../../android/app/src/main/java/com/danielhoop/timestables/PracticeViewModel.kt) · [MainActivity.kt](../../android/app/src/main/java/com/danielhoop/timestables/MainActivity.kt)
