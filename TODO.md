# Cross-platform follow-up

- The web README documents its GitHub Pages deployment. Equivalent deployment documentation has not been added for Android, iOS, or iPadOS.
- iOS and iPadOS ignore their local `tasks/` directories; Android and web do not have this rule.

## Android parity follow-up

- [ ] **iOS/iPadOS and web:** Match Android's subtraction setup: place the optional minimum input and maximum result fields in the practice setup, save them with that configuration, and validate the chosen bounds against them. The other platforms currently keep these limits in educator settings instead.
- [ ] **iOS/iPadOS and web:** Match Android's localized subtraction validation messages, including the actual minimum input or maximum result. The web currently shows English-only messages for these two cases; the Apple string catalog lacks the corresponding Android strings.
- [ ] **iOS/iPadOS:** Review the new Android accessibility labels for the large-number multiplication and division modes and the written-division check-answer control. The Apple string catalog does not contain `multiplication_large_numbers`, `division_large_numbers`, or `division_check_answer`.
- [ ] **iOS/iPadOS and web:** Verify detailed arithmetic, multi-addend addition, large-number multiplication and division with remainders, carry-entry order, early error detection, and review options against the current Android behavior and tests. These features have implementations on the other platforms, but complete behavioral and device parity has not been established by this source review.
