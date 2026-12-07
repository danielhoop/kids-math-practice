# 004 Build responsive practice screens

Depends on [002 Arithmetic engine](002-port-arithmetic-engine.md) and [003 Local profile storage](003-design-local-profile-storage.md). Build a single-page flow with semantic HTML and responsive CSS. Use the Android light gray and purple palette, large readable equations, and native controls. Keep the interaction usable on narrow phones, tablets, desktop and with browser zoom.

## Screen flow

1. Home presents the five arithmetic operations with the configured signs, Timer, Stopwatch and educator Settings. Read the active profile before routing to a setup.
2. Table setup shows tiles 1–12 and the wildcard option, disabled educator-restricted tables, and the latest trophies on each selection. Include highest number, ordered numbers, exclude 1 and 10, auto-enter and the multiplication swap control in applicable modes. Addition and subtraction use dedicated forms and a Start action. Keep invalid input visible with a localized error by the appropriate field.
3. Practice shows the expression, question position and realized total, armed clock, enabled hint controls and a visible Submit action. Show brief correct feedback and clear wrong feedback with a text or accessible equivalent. Keep strategy hint arithmetic monospaced and legible. The leading-digit action replaces the draft, moves the cursor to the end, and is available once when it can help.
4. A wrong answer shows the correct equation. Acknowledge it to retry the same question with a fresh draft. Wrong retries repeat the correction and the learner advances only after a correct retry. Count the initial mistake once. Use one active dialog at a time, with time-up before leave confirmation, then correction or retry when they are pending.
5. Back from practice opens a continue-or-leave confirmation. Continue keeps the question and draft. Leave discards the set, pauses the armed clock and returns to setup. Completion shows the perfect-round or localized mistake message and three, two, one or zero trophies for zero, one, two or at least three mistakes. Save the last completed score under that table or wildcard key. The results action returns to that mode’s setup.

## Browser interaction

- Use a labeled text field with `inputmode="numeric"` so the value stays a string until validation. Allow valid pasted digits and reject blank, signed, fractional, nonnumeric or out-of-range entries without advancing. Route keyboard Enter and the visible button through the same form submit action. Use a prompt ID and cancellation so auto-enter, rapid taps and key repeat cannot submit a prompt twice.
- Auto-enter fires when the expected digit count is reached, including a wrong value with that length. Allow the final digit to render with Android’s short 80 ms delay as the reference. Cancel scheduled submits on draft changes, blur due to a blocking dialog, navigation or a different prompt. Focus the new question or retry predictably. Keep touch Submit reachable even when a mobile browser declines automatic keyboard opening.
- Use a modal `dialog` with accessible labels, explicit action buttons and deliberate focus restoration. Intercept cancellation on mandatory correction, retry and time-up. Return focus to answer entry after optional hints. Announce useful changes to question, outcome and time-up without announcing every clock tick. [HTML dialog](https://html.spec.whatwg.org/multipage/interactive-elements.html#the-dialog-element)
- Use only same-document entries for in-app navigation so static hosting needs one entry point. Route in-app Back and browser Back between app states through the same leave guard. Keep educator access gated even if navigation state is stale. Allow normal browser exit at the app boundary and checkpoint through the lifecycle adapter.
- Use layout wrapping, scrolling and responsive spacing for small screens, large text and the software keyboard. Preserve drafts and focus when the layout changes. Respect reduced motion, maintain visible focus and provide keyboard traversal through all learner and educator actions.

## Acceptance criteria

- [ ] All five modes and wildcard can be opened, played, corrected and completed with touch or keyboard. Blocked tables and invalid setups cannot start a set.
- [ ] Required retries survive Escape and backdrop taps. In-app Back prompts during practice. Continue preserves the draft and confirmed leave discards it.
- [ ] Manual and automatic submission cannot duplicate a score or advance twice. Layout and focus work in compact, wide and zoomed views.

## Android references

[MainActivity.kt](../../android/app/src/main/java/com/danielhoop/timestables/MainActivity.kt) · [Home screenshot](../../android/doc/img/home-screen-de.png) · [Setup screenshot](../../android/doc/img/multiplication-setup-screen-de.png) · [Hint screenshot](../../android/doc/img/multiplication-hint-dialog-example-1-de.png)
