package com.danielhoop.timestables

import kotlin.random.Random
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class PracticeEngineTest {
    @Test
    fun carryFirstEntersTheLeadingDigitBeforeTheMainDigit() {
        val work = WrittenMultiplication(6, 4)
        val forward = work.entryRows(resultColumns = 2, autoEnter = true, carryFirst = true).single()
        val reverse = work.entryRows(resultColumns = 2, autoEnter = true, carryFirst = false).single()
        assertEquals(listOf(2, 4), forward.entryOrder.map(forward::expectedDigit))
        assertEquals(listOf(4, 2), reverse.entryOrder.map(reverse::expectedDigit))

        val row = WrittenMultiplication(89, 9).entryRows(4, autoEnter = false, carryFirst = true).single()
        assertEquals(
            listOf(WrittenDigit(1, carry = true), WrittenDigit(0), WrittenDigit(2), WrittenDigit(1), WrittenDigit(3)),
            row.entryOrder,
        )
        assertEquals(listOf(8, 1, 8, 0, 0), row.entryOrder.map(row::expectedDigit))
    }

    @Test
    fun multiplicationHighlightsTheDigitBeingUsed() {
        val work = WrittenMultiplication(89, 89)
        assertEquals(0, work.multiplicandPlace(0, WrittenDigit(0)))
        assertEquals(0, work.multiplicandPlace(0, WrittenDigit(1, carry = true)))
        assertEquals(1, work.multiplicandPlace(0, WrittenDigit(1)))
        assertEquals(null, work.multiplicandPlace(0, WrittenDigit(2)))
        assertEquals(0, work.multiplicandPlace(1, WrittenDigit(0)))
        assertEquals(null, work.multiplicandPlace(2, WrittenDigit(0)))
    }
    @Test
    fun writtenDivisionBringsDownDigitsAndKeepsZeroInsideTheQuotient() {
        val work = WrittenDivision(1005, 5)
        assertEquals(201, work.quotient)
        assertEquals(
            listOf(
                WrittenDivisionStep(1, 10, 2, 10, 0),
                WrittenDivisionStep(2, 0, 0, 0, 0),
                WrittenDivisionStep(3, 5, 1, 5, 0),
            ),
            work.steps,
        )
        val remainder = WrittenDivision(945, 23)
        assertEquals(41, remainder.quotient)
        assertEquals(2, remainder.remainder)
        assertEquals(WrittenDivisionStep(2, 25, 1, 23, 2), remainder.steps.last())
    }

    @Test
    fun separateDivisionUsesLimitsAndCanGenerateRemainders() {
        val exact = PracticeEngine.limitedDivisionCalculations(100, 12, false, random = Random(3))
        val mixed = PracticeEngine.limitedDivisionCalculations(100, 12, true, random = Random(3))
        for (round in listOf(exact, mixed)) {
            assertEquals(20, round.size)
            assertEquals(round.size, round.map { it.divisionDividend to it.firstNumber }.distinct().size)
            assertTrue(round.all { it.divisionDividend in 1..100 && it.firstNumber in 1..12 })
        }
        assertTrue(exact.all { it.divisionRemainder == 0 })
        assertTrue(mixed.any { it.divisionRemainder > 0 })
        assertTrue(mixed.all { it.divisionRemainder in 0 until it.firstNumber })
        assertEquals(1, PracticeEngine.limitedDivisionCalculations(1, 99, true).size)
        for (remainders in listOf(false, true)) {
            val detailed = PracticeEngine.limitedDivisionCalculations(1000, 1000, remainders, random = Random(9), detailed = true)
            assertEquals(20, detailed.size)
            assertTrue(detailed.all { it.firstNumber > 1 })
            assertTrue(PracticeEngine.limitedDivisionCalculations(10, 1, remainders, detailed = true)
                .all { it.firstNumber == 1 })
            assertTrue(PracticeEngine.limitedDivisionCalculations(2, 2, remainders, detailed = true)
                .single().let { it.divisionDividend == 2 && it.firstNumber == 2 })
        }
        val large = PracticeEngine.limitedDivisionCalculations(999, 999, false, random = Random(3))
        assertTrue(large.all { it.divisionDividend != it.firstNumber })
        assertTrue(PracticeEngine.limitedDivisionCalculations(1000, 1000, false, random = Random(7))
            .all { it.divisionDividend != it.firstNumber })
        assertEquals("17 ÷ 5", Calculation(MathOperator.DIVIDE, 5, 3, false, divisionRemainder = 2).expression)
        assertTrue(!hasReviewRound(MathOperator.DIVIDE, true))
        assertTrue(hasReviewRound(MathOperator.DIVIDE, false))
    }

    @Test
    fun multiplicationLimitsReportTheSpecificConflict() {
        assertEquals(MultiplicationLimitError.INVALID_MINIMUM, validateMultiplicationLimits("", "10", ""))
        assertEquals(MultiplicationLimitError.INVALID_MINIMUM, validateMultiplicationLimits("2147483648", "10", ""))
        assertEquals(MultiplicationLimitError.INVALID_MAXIMUM_INPUT, validateMultiplicationLimits("1", "1001", ""))
        assertEquals(MultiplicationLimitError.INVALID_MAXIMUM_RESULT, validateMultiplicationLimits("1", "", "2147483648"))
        assertEquals(MultiplicationLimitError.MISSING_MAXIMUM, validateMultiplicationLimits("1", "", ""))
        assertEquals(MultiplicationLimitError.MINIMUM_ABOVE_MAXIMUM_INPUT, validateMultiplicationLimits("6", "5", ""))
        assertEquals(MultiplicationLimitError.MINIMUM_PRODUCT_ABOVE_MAXIMUM_RESULT, validateMultiplicationLimits("6", "10", "35"))
        assertEquals(null, validateMultiplicationLimits("6", "10", "36"))
        assertEquals(null, validateMultiplicationLimits("0", "", "0"))
    }
    @Test
    fun multiplicationHonoursMinimumAndBothMaximums() {
        val questions = PracticeEngine.limitedMultiplicationCalculations(
            highestInput = 20, highestResult = 80, minimumInput = 4, random = Random(13),
        )
        assertEquals(20, questions.size)
        assertTrue(questions.all { it.operands.all { factor -> factor in 4..20 } && it.expectedAnswer <= 80 })
        assertTrue(PracticeEngine.limitedMultiplicationCalculations(5, 24, minimumInput = 5).isEmpty())
        assertTrue(PracticeEngine.limitedMultiplicationCalculations(4, null, minimumInput = 5).isEmpty())
        assertEquals(0, PracticeEngine.limitedMultiplicationCalculations(2, 0, minimumInput = 0).first().expectedAnswer)
        assertEquals(25, PracticeEngine.limitedMultiplicationCalculations(5, 25, minimumInput = 5).single().expectedAnswer)
    }
    @Test
    fun limitedMultiplicationRespectsLimitsAndDoesNotUseReviewRound() {
        val inputLimited = PracticeEngine.limitedMultiplicationCalculations(30, null, random = Random(23))
        assertEquals(20, inputLimited.size)
        assertTrue(inputLimited.all { it.firstNumber in 1..30 && it.secondNumber in 1..30 })
        assertEquals(20, inputLimited.map { it.operands }.distinct().size)
        val resultLimited = PracticeEngine.limitedMultiplicationCalculations(null, 100, random = Random(24))
        assertEquals(20, resultLimited.size)
        assertTrue(resultLimited.all { it.expectedAnswer <= 100 })
        val largeResult = PracticeEngine.limitedMultiplicationCalculations(null, 1_000_000, random = Random(25))
        assertEquals(20, largeResult.size)
        assertTrue(largeResult.all { it.expectedAnswer <= 1_000_000 })
        assertTrue(largeResult.count { it.firstNumber > 1 && it.secondNumber > 1 } >= 15)
        assertTrue(largeResult.map { it.firstNumber }.distinct().size > 1)
        assertTrue(largeResult.map { it.secondNumber }.distinct().size > 1)
        assertEquals(1, PracticeEngine.limitedMultiplicationCalculations(1, null).size)
        assertTrue(!hasReviewRound(MathOperator.MULTIPLY, true))
        assertTrue(!hasReviewRound(MathOperator.ADDITION, false))
        assertTrue(!hasReviewRound(MathOperator.SUBTRACTION, false))
        assertTrue(hasReviewRound(MathOperator.MULTIPLY, false))
    }
    @Test
    fun writtenMultiplicationComputesRowsAndCarries() {
        val written = WrittenMultiplication(234, 12)
        assertEquals(listOf(2, 1), written.multiplierDigits)
        assertEquals(listOf(468, 234), written.partialProducts)
        assertEquals(2808, written.result)
        assertEquals(1, written.additionCarry(2))
        assertEquals(2, WrittenMultiplication(89, 3).multiplicationCarry(0, 1))
        assertEquals(listOf(0, 468, 234), WrittenMultiplication(234, 120).partialProducts)
    }

    @Test
    fun writtenMultiplicationEntriesKeepPartialProductsShiftedAndCarriesSeparate() {
        val work = WrittenMultiplication(89, 43)
        val rows = work.entryRows(resultColumns = 5, autoEnter = false)
        assertEquals(listOf(267, 356, 3827), rows.map { it.value })
        assertEquals(listOf(0, 1, 0), rows.map { it.shift })
        assertEquals(
            listOf(WrittenDigit(0), WrittenDigit(1, carry = true), WrittenDigit(1), WrittenDigit(2)),
            rows.first().entryOrder,
        )
        val carry = WrittenDigit(1, carry = true)
        assertEquals(2, rows[0].expectedDigit(carry))
        assertEquals(3, rows[1].expectedDigit(carry))
        assertEquals(5, rows.last().width)
        assertEquals(4, work.entryRows(resultColumns = 5, autoEnter = true).last().width)

        val entered = mapOf(WrittenDigit(0) to 7, WrittenDigit(1) to 6, WrittenDigit(2) to 2)
        assertTrue(rows[0].isCorrect(entered::get))
        assertTrue(!rows[0].isCorrect((entered + (carry to 3))::get))
        assertTrue(!rows[0].isCorrect((entered - WrittenDigit(2))::get))
    }

    @Test
    fun writtenMultiplicationUsesDisplayedFactorOrderAndIncludesZeroRows() {
        val calculation = Calculation(MathOperator.MULTIPLY, 12, 305, swapRoles = true)
        val rows = calculation.writtenMultiplication().entryRows(resultColumns = 4, autoEnter = true)
        assertEquals(listOf(60, 0, 36, 3660), rows.map { it.value })
        assertEquals(listOf(0, 1, 2, 0), rows.map { it.shift })
        assertEquals(listOf(610, 305, 3660), calculation.copy(swapRoles = false)
            .writtenMultiplication().entryRows(resultColumns = 4, autoEnter = true).map { it.value })
        assertEquals(267, WrittenMultiplication(89, 3)
            .entryRows(resultColumns = 3, autoEnter = true).single().value)
    }
    @Test
    fun detailedCarryTracksAdditionAndSubtractionAcrossColumns() {
        val addition = Calculation(MathOperator.ADDITION, 234, 289, false)
        assertEquals(1, addition.detailedCarryAt(1))
        assertEquals(1, addition.detailedCarryAt(2))
        val manyAddends = Calculation(MathOperator.ADDITION, 9, 9, false, additionalNumbers = listOf(9, 9, 9))
        assertEquals(4, manyAddends.detailedCarryAt(1))
        val subtraction = Calculation(MathOperator.SUBTRACTION, 100, 99, false)
        assertEquals(1, subtraction.detailedCarryAt(1))
        assertEquals(1, subtraction.detailedCarryAt(2))
        val negative = Calculation(MathOperator.SUBTRACTION, 99, 100, false)
        assertEquals(1, negative.detailedCarryAt(2))
    }
    @Test
    fun subtractionSupportsNegativeResultsWithinOperandLimits() {
        val questions = PracticeEngine.subtractionCalculations(10, -8, count = 100, random = Random(91))
        assertEquals(questions.size, questions.map { it.firstNumber to it.secondNumber }.distinct().size)
        assertTrue(questions.any { it.expectedAnswer < 0 })
        assertTrue(questions.all { it.firstNumber in 1..10 && it.secondNumber in 1..10 && it.expectedAnswer >= -8 })
        val extreme = PracticeEngine.subtractionCalculations(3, Int.MIN_VALUE, count = 20, random = Random(2))
        assertEquals(9, extreme.size)
    }
    @Test
    fun additionSupportsMultipleAddendsAndInputLimits() {
        for (operandCount in 3..5) {
            val questions = PracticeEngine.additionCalculations(
                highestInput = 20, highestResult = null, minimumResult = 50,
                operandCount = operandCount, random = Random(operandCount),
            )
            assertEquals(20, questions.size)
            assertEquals(questions.size, questions.map { it.operands }.distinct().size)
            assertTrue(questions.all { it.operands.size == operandCount && it.operands.all { n -> n in 1..20 } })
            assertTrue(questions.all { it.expectedAnswer == it.operands.sum() && it.expectedAnswer >= 50 })
        }
    }

    @Test
    fun multipleAddendsRespectResultLimitAndSmallPools() {
        val questions = PracticeEngine.additionCalculations(
            highestInput = null, highestResult = 8, minimumResult = 7,
            operandCount = 5, random = Random(3),
        )
        assertEquals(20, questions.size)
        assertTrue(questions.all { it.operands.size == 5 && it.expectedAnswer in 7..8 })
        val onlyOne = PracticeEngine.additionCalculations(
            highestInput = 1, highestResult = null, operandCount = 5, random = Random(4),
        )
        assertEquals(listOf(1, 1, 1, 1, 1), onlyOne.single().operands)
        assertEquals(5, onlyOne.single().expectedAnswer)
    }

    @Test
    fun firstRoundContainsEveryNumberExactlyOnce() {
        val numbers = PracticeEngine.firstRoundNumbers(10, random = Random(1))

        assertEquals(10, numbers.size)
        assertEquals((1..10).toSet(), numbers.toSet())
    }

    @Test
    fun reviewRoundRepeatsWrongNumbersThreeTimes() {
        val numbers = PracticeEngine.reviewRoundNumbers(
            highestNumber = 10,
            wrongSecondNumbers = setOf(4, 7),
            random = Random(2),
        )

        assertEquals(10, numbers.size)
        assertEquals(3, numbers.count { it == 4 })
        assertEquals(3, numbers.count { it == 7 })
        assertTrue(
            numbers.groupingBy { it }.eachCount()
                .filterKeys { it !in setOf(4, 7) }
                .values.all { it == 1 },
        )
    }

    @Test
    fun reviewRoundLimitsImportantNumbersToAvailableSlots() {
        val numbers = PracticeEngine.reviewRoundNumbers(
            highestNumber = 10,
            wrongSecondNumbers = setOf(4, 5, 6, 7),
            random = Random(3),
        )

        assertEquals(10, numbers.size)
        assertEquals(3, numbers.groupingBy { it }.eachCount().count { it.value == 3 })
        assertTrue(numbers.all { it in 1..10 })
    }

    @Test
    fun noMistakesProducesAnotherCompleteShuffledRound() {
        val numbers = PracticeEngine.reviewRoundNumbers(6, emptySet(), random = Random(4))

        assertEquals((1..6).toSet(), numbers.toSet())
        assertEquals(6, numbers.size)
    }

    @Test
    fun forcedSetLengthExcludesOneAndTenAndRecyclesOtherNumbers() {
        val numbers = PracticeEngine.firstRoundNumbers(
            highestNumber = 12,
            withoutOneAndTen = true,
            keepSetLength = true,
            random = Random(6),
        )

        assertEquals(12, numbers.size)
        assertTrue(1 !in numbers)
        assertTrue(10 !in numbers)
        assertTrue((2..9).all { it in numbers })
        assertTrue(11 in numbers)
        assertTrue(12 in numbers)
        assertNoAdjacentDuplicates(numbers)
    }

    @Test
    fun flexibleSetLengthDoesNotRecycleExcludedNumbers() {
        val numbers = PracticeEngine.firstRoundNumbers(
            highestNumber = 12,
            withoutOneAndTen = true,
            keepSetLength = false,
            random = Random(8),
        )

        assertEquals(10, numbers.size)
        assertEquals((2..9).toSet() + setOf(11, 12), numbers.toSet())
        assertTrue(numbers.groupingBy { it }.eachCount().values.all { it == 1 })
    }

    @Test
    fun flexibleErrorFreeReviewHasSameShortLengthAsFirstRound() {
        val numbers = PracticeEngine.reviewRoundNumbers(
            highestNumber = 10,
            wrongSecondNumbers = emptySet(),
            withoutOneAndTen = true,
            keepSetLength = false,
            random = Random(9),
        )

        assertEquals(8, numbers.size)
        assertEquals((2..9).toSet(), numbers.toSet())
    }

    @Test
    fun orderedFirstRoundUsesIncreasingAllowedNumbers() {
        val numbers = PracticeEngine.firstRoundNumbers(
            highestNumber = 12,
            withoutOneAndTen = true,
            orderedNumbers = true,
            random = Random(10),
        )

        assertEquals(listOf(2, 3, 4, 5, 6, 7, 8, 9, 11, 12), numbers)
    }

    @Test
    fun orderedErrorFreeReviewUsesIncreasingAllowedNumbers() {
        val numbers = PracticeEngine.reviewRoundNumbers(
            highestNumber = 10,
            wrongSecondNumbers = emptySet(),
            withoutOneAndTen = true,
            orderedNumbers = true,
            random = Random(11),
        )

        assertEquals(listOf(2, 3, 4, 5, 6, 7, 8, 9), numbers)
    }

    @Test
    fun reviewRoundAlsoExcludesOneAndTen() {
        val numbers = PracticeEngine.reviewRoundNumbers(
            highestNumber = 10,
            wrongSecondNumbers = setOf(1, 2, 10),
            withoutOneAndTen = true,
            random = Random(7),
        )

        assertEquals(10, numbers.size)
        assertTrue(1 !in numbers)
        assertTrue(10 !in numbers)
        assertEquals(3, numbers.count { it == 2 })
        assertNoAdjacentDuplicates(numbers)
    }

    @Test
    fun divisionAlwaysKeepsChosenNumberAsDivisor() {
        val normal = Calculation(MathOperator.DIVIDE, 3, 7, swapRoles = false)
        val generated = PracticeEngine.calculations(
            operator = MathOperator.DIVIDE,
            firstNumber = 3,
            secondNumbers = listOf(7),
            randomFirstSecond = true,
            random = Random(5),
        ).single()

        assertEquals("21 ÷ 3", normal.expression)
        assertEquals(7, normal.expectedAnswer)
        assertEquals("21 ÷ 3", generated.expression)
        assertEquals(7, generated.expectedAnswer)
        assertEquals(false, generated.swapRoles)
    }

    @Test
    fun customizedDisplaySignsAreUsedInQuestionsAndHints() {
        val signs = DisplaySigns(multiplication = "·", division = "/")

        assertEquals(
            "6 · 4",
            Calculation(MathOperator.MULTIPLY, 4, 6, swapRoles = false).expression(signs),
        )
        assertEquals(
            "21 / 3",
            Calculation(MathOperator.DIVIDE, 3, 7, swapRoles = false).expression(signs),
        )
        assertEquals(
            "3 · _ = 6",
            Calculation(MathOperator.DIVIDE, 3, 2, swapRoles = false).hintLines(signs)?.first(),
        )
    }

    @Test
    fun hintsAreAvailableForMultiplicationAndDivision() {
        assertTrue(Calculation(MathOperator.MULTIPLY, 2, 6, false).hintLines() != null)
        assertTrue(Calculation(MathOperator.MULTIPLY, 9, 6, false).hintLines() != null)
        assertEquals(null, Calculation(MathOperator.MULTIPLY, 1, 10, false).hintLines())
        assertTrue(Calculation(MathOperator.DIVIDE, 3, 6, false).hintLines() != null)
    }

    @Test
    fun highestDigitsHintLeavesOnlyTheFinalDigitToEnter() {
        assertEquals("", 5.highestDigitsHint())
        assertEquals("1", 15.highestDigitsHint())
        assertEquals("10", 108.highestDigitsHint())
    }

    @Test
    fun fourTableHintUsesFiveTimesThenSubtracts() {
        val lines = Calculation(MathOperator.MULTIPLY, 4, 10, false).hintLines()

        assertEquals(listOf("5 × 10 = 50", "50 - 10 = __"), lines?.take(2))
    }

    @Test
    fun eitherMultiplicationFactorCanQualifyForAHint() {
        val lines = Calculation(MathOperator.MULTIPLY, 5, 4, false).hintLines()

        assertEquals(null, lines)
    }

    @Test
    fun fiveSuppressesHintsThatAlreadyStartWithFiveTimes() {
        assertEquals(null, Calculation(MathOperator.MULTIPLY, 5, 6, false).hintLines())
        assertEquals(null, Calculation(MathOperator.MULTIPLY, 8, 5, false).hintLines())
        assertTrue(Calculation(MathOperator.MULTIPLY, 5, 2, false).hintLines() != null)
        assertTrue(Calculation(MathOperator.MULTIPLY, 5, 9, false).hintLines() != null)
    }

    @Test
    fun fiveComplementHintsAreAppendedAsLastPriority() {
        assertEquals(
            listOf(
                " 5 +  5 +  5 = __",
                "",
                "----------------",
                "",
                " 2 ×  5 = 10",
                "10 +  5 = 15",
            ),
            Calculation(MathOperator.MULTIPLY, 5, 3, false).hintLines(),
        )
        assertEquals(
            listOf(" 4 ×  5 = 20", "20 +  5 = 25"),
            Calculation(MathOperator.MULTIPLY, 5, 5, false).hintLines(),
        )
        assertEquals(
            listOf(" 6 ×  5 = 30", "30 +  5 = 35"),
            Calculation(MathOperator.MULTIPLY, 7, 5, false).hintLines(),
        )
        assertEquals(
            listOf(
                "10 ×  5 = 50",
                "50 -  5 = __",
                "",
                "----------------",
                "",
                " 8 ×  5 = 40",
                "40 +  5 = 45",
            ),
            Calculation(MathOperator.MULTIPLY, 9, 5, false).hintLines(),
        )
    }

    @Test
    fun multipleHintsUseTheRequestedPriorityAndSeparator() {
        val lines = Calculation(MathOperator.MULTIPLY, 2, 6, false).hintLines()

        assertEquals(" 6 +  6 = __", lines?.first())
        assertEquals("", lines?.get(1))
        assertEquals("----------------", lines?.get(2))
        assertEquals("", lines?.get(3))
        assertEquals("5 ×  2 = 10", lines?.get(4))
    }

    @Test
    fun divisionHintsAlwaysStartWithInverseMultiplication() {
        assertEquals(
            listOf("3 × _ = 6"),
            Calculation(MathOperator.DIVIDE, 3, 2, false).hintLines(),
        )
        assertEquals(
            listOf("3 × _ = 9"),
            Calculation(MathOperator.DIVIDE, 3, 3, false).hintLines(),
        )
    }

    @Test
    fun divisionAdjustmentHintsApplyOnlyToResultsFourThroughNineExceptFive() {
        val expected = mapOf(
            4 to listOf(" 3 × __ = 12", "", "----------------", "", "15 ÷  3 =  5", " 5 -  1 = __"),
            6 to listOf(" 3 × __ = 18", "", "----------------", "", "15 ÷  3 =  5", " 5 +  1 = __"),
            7 to listOf(" 3 × __ = 21", "", "----------------", "", "15 ÷  3 =  5", " 5 +  1 +  1 = __"),
            8 to listOf(" 3 × __ = 24", "", "----------------", "", "30 ÷  3 = 10", "10 -  1 -  1 = __"),
            9 to listOf(" 3 × __ = 27", "", "----------------", "", "30 ÷  3 = 10", "10 -  1 = __"),
        )
        expected.forEach { (result, lines) ->
            assertEquals(lines, Calculation(MathOperator.DIVIDE, 3, result, false).hintLines())
        }
    }

    @Test
    fun mixedFirstRoundUsesUniqueOperatorAndNumberPairs() {
        val calculations = PracticeEngine.mixedFirstRoundCalculations(
            firstNumber = 3,
            highestNumber = 10,
            withoutOneAndTen = true,
            randomFirstSecond = true,
            random = Random(11),
        )

        assertEquals(10, calculations.size)
        assertEquals(
            10,
            calculations.map { it.calculationOperator to it.secondNumber }.toSet().size,
        )
        assertTrue(calculations.all { it.operator == MathOperator.MIXED })
    }

    @Test
    fun wildcardFirstRoundSamplesUniqueCalculationsAndHandlesEmptyPools() {
        val calculations = PracticeEngine.wildcardFirstRoundCalculations(
            operator = MathOperator.MIXED,
            baseNumbers = (2..9).toList(),
            secondNumbers = (2..9).toList(),
            randomFirstSecond = true,
            random = Random(12),
        )

        assertEquals(10, calculations.size)
        assertEquals(
            10,
            calculations.map { Triple(it.calculationOperator, it.firstNumber, it.secondNumber) }.toSet().size,
        )
        assertTrue(
            PracticeEngine.wildcardFirstRoundCalculations(
                operator = MathOperator.MULTIPLY,
                baseNumbers = emptyList(),
                secondNumbers = (1..10).toList(),
                randomFirstSecond = false,
            ).isEmpty(),
        )
    }

    @Test
    fun additionSamplesUseEitherInputLimitOrResultLimit() {
        val inputLimited = PracticeEngine.additionCalculations(
            highestInput = 6,
            highestResult = null,
            random = Random(13),
        )
        assertEquals(20, inputLimited.size)
        assertTrue(inputLimited.all { it.calculationOperator == MathOperator.ADDITION })
        assertTrue(inputLimited.map { it.expression }.toSet().size == inputLimited.size)

        val resultLimited = PracticeEngine.additionCalculations(
            highestInput = null,
            highestResult = 10,
            random = Random(14),
        )
        assertEquals(20, resultLimited.size)
        assertTrue(resultLimited.all { it.expectedAnswer <= 10 })

        val minimumResult = PracticeEngine.additionCalculations(
            highestInput = 6,
            highestResult = null,
            minimumResult = 8,
            random = Random(15),
        )
        assertTrue(minimumResult.all { it.expectedAnswer >= 8 })
    }

    @Test
    fun subtractionSamplesRespectLowestResult() {
        val calculations = PracticeEngine.subtractionCalculations(
            highestInput = 10,
            lowestResult = 3,
            random = Random(16),
        )

        assertEquals(20, calculations.size)
        assertTrue(calculations.all { it.expectedAnswer >= 3 })
        assertTrue(calculations.all { it.firstNumber <= 10 && it.secondNumber <= 10 })
    }

    @Test
    fun largeAdditionResultLimitSamplesOnlyTheRequestedDistinctPairs() {
        val calculations = PracticeEngine.additionCalculations(
            highestInput = null,
            highestResult = 100_000,
            random = Random(17),
        )

        assertEquals(20, calculations.size)
        assertEquals(20, calculations.map { it.firstNumber to it.secondNumber }.toSet().size)
        assertTrue(calculations.all { it.expectedAnswer <= 100_000 })
    }

    @Test
    fun largeSubtractionInputLimitSamplesOnlyTheRequestedDistinctPairs() {
        val calculations = PracticeEngine.subtractionCalculations(
            highestInput = 1_000,
            lowestResult = 0,
            random = Random(18),
        )

        assertEquals(20, calculations.size)
        assertEquals(20, calculations.map { it.firstNumber to it.secondNumber }.toSet().size)
        assertTrue(calculations.all { it.expectedAnswer >= 0 })
    }

    @Test
    fun recycledNumbersNeverAppearNextToThemselves() {
        repeat(50) { seed ->
            val firstRound = PracticeEngine.firstRoundNumbers(
                highestNumber = 10,
                withoutOneAndTen = true,
                keepSetLength = true,
                random = Random(seed),
            )
            val reviewRound = PracticeEngine.reviewRoundNumbers(
                highestNumber = 10,
                wrongSecondNumbers = setOf(2, 3, 4),
                withoutOneAndTen = true,
                random = Random(seed),
            )

            assertNoAdjacentDuplicates(firstRound)
            assertNoAdjacentDuplicates(reviewRound)
        }
    }

    @Test
    fun secondRoundDoesNotRepeatTheLastNumberFromFirstRound() {
        repeat(50) { seed ->
            val firstRound = PracticeEngine.firstRoundNumbers(
                highestNumber = 10,
                withoutOneAndTen = true,
                random = Random(seed),
            )
            val reviewRound = PracticeEngine.reviewRoundNumbers(
                highestNumber = 10,
                wrongSecondNumbers = setOf(2, 3, 4),
                withoutOneAndTen = true,
                previousSecondNumber = firstRound.last(),
                random = Random(seed + 100),
            )

            assertTrue(firstRound.last() != reviewRound.first())
            assertNoAdjacentDuplicates(reviewRound)
        }
    }

    @Test
    fun boundaryRuleIsKeptWhenAShortReviewPlanMustBeRebalanced() {
        val reviewRound = PracticeEngine.reviewRoundNumbers(
            highestNumber = 3,
            wrongSecondNumbers = setOf(2),
            withoutOneAndTen = true,
            previousSecondNumber = 2,
            random = Random(101),
        )

        assertTrue(reviewRound.first() != 2)
        assertNoAdjacentDuplicates(reviewRound)
    }

    @Test
    fun reviewRoundAllowsZeroWrongAnswerRepeats() {
        val reviewRound = PracticeEngine.reviewRoundNumbers(
            highestNumber = 6,
            wrongSecondNumbers = setOf(2, 3),
            repeat = 0,
            random = Random(102),
        )

        assertEquals(6, reviewRound.size)
        assertNoAdjacentDuplicates(reviewRound)
    }

    private fun assertNoAdjacentDuplicates(numbers: List<Int>) {
        assertTrue(numbers.zipWithNext().all { (first, second) -> first != second })
    }
}
