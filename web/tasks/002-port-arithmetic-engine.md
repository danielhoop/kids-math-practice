# 002 Port the arithmetic engine

Depends on [001 Project and parity](001-plan-static-web-project-and-parity.md). Implement a pure TypeScript engine with an injectable random source. Represent the chosen practice mode and concrete calculation operation independently. Keep base operand, second operand and display order separate. Division displays the product divided by the base operand and expects the second operand.

## Fixed tables and wildcard

- Fixed table modes let learners choose educator-enabled bases 1–12. Highest number applies to the second operand and accepts 1–1000, with a minimum of 3 when excluding 1 and 10. Wildcard also filters its available bases against the highest number and excludes 1 and 10 from both pools when configured.
- Fixed multiplication and division start with each allowed second operand, ascending when ordered or shuffled otherwise. Multiplication can swap the displayed factors. Division keeps the chosen base as divisor. A fixed mixed first half samples up to 10 distinct concrete operation and second-operand combinations. Mixed review chooses the concrete operation per question.
- For review, track distinct wrong second operands. The profile controls error prioritization from 0–5, default 3. Zero removes deliberate prioritization. Fill available slots, avoid consecutive repeats and avoid reusing the last operand of the first half at the randomized review boundary when the allowed pool permits it. When ordered review has no prioritized operands, keep it ascending. Plain fixed review length follows the filtered pool or the configured highest number when eligible errors expand it. Mixed and wildcard request the first half’s actual length.
- In wildcard, sample up to 10 unique questions per half. Canonicalize reversed multiplication factors and keep division operand roles and operation identity in the key. Review excludes first-half questions already answered correctly and allows first-half mistakes to reappear. With no errors use the full eligible second-operand pool, otherwise use the review number plan. Support short or empty review and report the realized total. For a fixed table with only one possible question, allow that question in both halves so the set can complete.

## Addition, subtraction and hints

- Addition uses exactly one of highest input or highest result. Highest input caps both positive addends and accepts 1–1000. Highest result caps their sum and accepts a positive signed 32-bit integer. Respect the educator’s minimum result, default 0. Subtraction uses highest minuend 1–1000, lowest result from 0 up to but excluding the highest minuend, and positive subtrahends. Apply the optional educator minimum minuend and maximum result to the setup values as Android does.
- Draw up to 20 distinct ordered input pairs for either mode, in a single round. Return fewer when the pool is small and a validation outcome when the pool is empty. For large result caps, use exact intermediate pair counts, such as `BigInt`, and bounded sampling of pair ranks with unranking into valid pairs. Avoid building the entire candidate pool.
- Port multiplication hint priorities `2, 6, 4, 9, 7, 3, 8`, five-based suppression, five-complement hints and separators. Division opens with inverse multiplication and offers adjustments for quotients 4, 6, 7, 8 and 9. Generate expressions and hints with the educator’s configured signs. The leading-digit action fills all but the last digit and is absent for single-digit answers. Mixed questions use the hint policy for the concrete operation.

## Acceptance criteria

- [ ] Deterministic fixtures cover all five modes, wildcard exclusions, mixed combinations, review repeat values 0/1/3/5, adjacency, singleton fallback and shortened review.
- [ ] Test empty and small pools, subtraction at its exact lower result and addition with a large cap and a tight minimum. Verify the generated answers and bounds.
- [ ] Match the Android hints and arithmetic invariants with test cases for sign changes and reversed multiplication factors.

## Android references

[PracticeEngine.kt](../../android/app/src/main/java/com/danielhoop/timestables/PracticeEngine.kt) · [PracticeViewModel.kt](../../android/app/src/main/java/com/danielhoop/timestables/PracticeViewModel.kt) · [PracticeEngineTest.kt](../../android/app/src/test/java/com/danielhoop/timestables/PracticeEngineTest.kt)
