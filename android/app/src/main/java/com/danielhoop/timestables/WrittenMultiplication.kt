package com.danielhoop.timestables

/** Arithmetic for written multiplication, using decimal places counted from the right. */
data class WrittenMultiplication(val multiplicand: Int, val multiplier: Int) {
    init {
        require(multiplicand >= 0 && multiplier >= 0)
        require(multiplicand.toLong() * multiplier <= Int.MAX_VALUE)
    }

    val multiplierDigits: List<Int> = multiplier.toString().reversed().map(Char::digitToInt)
    val partialProducts: List<Int> = multiplierDigits.map { multiplicand * it }
    val result: Int = multiplicand * multiplier

    /** The carry box refers to the digit just multiplied, before moving left. */
    fun multiplicandPlace(row: Int, digit: WrittenDigit): Int? {
        if (row !in multiplierDigits.indices) return null
        val place = if (digit.carry) digit.place - 1 else digit.place
        return place.takeIf { it in 0 until multiplicand.toString().length }
    }

    /**
     * A single-digit multiplier uses its partial product as the final answer.
     * Otherwise the shifted partial products are followed by a separate sum row.
     */
    fun entryRows(resultColumns: Int, autoEnter: Boolean, carryFirst: Boolean = false): List<WrittenMultiplicationRow> {
        val multiplicandWidth = multiplicand.toString().length
        val partialRows = partialProducts.mapIndexed { row, product ->
            WrittenMultiplicationRow(
                value = product,
                shift = row,
                carryDigits = List(minOf(multiplicandWidth, product.toString().length)) { place ->
                    multiplicationCarry(row, place)
                },
                carryFirst = carryFirst,
                sourceWidth = multiplicandWidth,
            )
        }
        val rows = if (partialRows.size == 1) partialRows else {
            val partialWidth = partialRows.maxOf { it.shift + it.digitCount }
            partialRows + WrittenMultiplicationRow(
                value = result,
                shift = 0,
                carryDigits = List(minOf(partialWidth, result.toString().length), ::additionCarry),
                carryFirst = carryFirst,
                sourceWidth = partialWidth,
            )
        }
        return if (autoEnter) rows else rows.dropLast(1) + rows.last().copy(minimumWidth = resultColumns)
    }

    /** The carry entering [place] while multiplying by one digit. */
    fun multiplicationCarry(row: Int, place: Int): Int {
        require(row in multiplierDigits.indices && place >= 0)
        val digits = multiplicand.toString().reversed()
        var carry = 0
        for (position in 0 until place) {
            val digit = digits.getOrNull(position)?.digitToInt() ?: 0
            carry = (digit * multiplierDigits[row] + carry) / 10
        }
        return carry
    }

    /** The carry entering [place] when adding the shifted partial products. */
    fun additionCarry(place: Int): Int {
        require(place >= 0)
        val rows = partialProducts.map { it.toString().reversed() }
        var carry = 0
        for (position in 0 until place) {
            val column = rows.indices.sumOf { row ->
                if (position < row) 0 else rows[row].getOrNull(position - row)?.digitToInt() ?: 0
            }
            carry = (column + carry) / 10
        }
        return carry
    }
}

data class WrittenMultiplicationRow(
    val value: Int,
    val shift: Int,
    val carryDigits: List<Int>,
    val minimumWidth: Int = 0,
    val carryFirst: Boolean = false,
    val sourceWidth: Int = carryDigits.size,
) {
    private val digits = value.toString().reversed()
    val digitCount: Int get() = digits.length
    val width: Int get() = maxOf(digitCount, minimumWidth)

    // The carry from the leftmost operand digit is written directly in the result row.
    val leadingCarryPlace: Int? = sourceWidth.takeIf { carryFirst && digitCount == it + 1 }
    val entryOrder: List<WrittenDigit> = writtenColumnOrder(width, carryDigits.size, carryFirst, leadingCarryPlace)

    fun expectedDigit(field: WrittenDigit): Int = if (field.carry) {
        carryDigits[field.place]
    } else {
        digits.getOrNull(field.place)?.digitToInt() ?: 0
    }

    fun firstMissingDigit(enteredDigit: (WrittenDigit) -> Int?): WrittenDigit? =
        (0 until digitCount).firstOrNull { enteredDigit(WrittenDigit(it)) == null }?.let { WrittenDigit(it) }

    /** Empty carry and leading boxes are optional. Any supplied digit is checked. */
    fun isCorrect(enteredDigit: (WrittenDigit) -> Int?): Boolean =
        firstMissingDigit(enteredDigit) == null && entryOrder.all { field ->
            enteredDigit(field)?.let { it == expectedDigit(field) } ?: true
        }
}

data class WrittenDigit(val place: Int, val carry: Boolean = false)

internal fun writtenColumnOrder(
    width: Int,
    carryColumns: Int,
    carryFirst: Boolean,
    leadingCarryPlace: Int?,
): List<WrittenDigit> = buildList {
    for (place in 0 until width) {
        val nextPlace = place + 1
        val carry = when {
            nextPlace < minOf(width, carryColumns) -> WrittenDigit(nextPlace, carry = true)
            carryFirst && nextPlace == leadingCarryPlace -> WrittenDigit(nextPlace)
            else -> null
        }
        if (carryFirst && carry != null) add(carry)
        if (place != leadingCarryPlace) add(WrittenDigit(place))
        if (!carryFirst && carry != null) add(carry)
    }
}

fun Calculation.writtenMultiplication(): WrittenMultiplication =
    if (swapRoles) WrittenMultiplication(firstNumber, secondNumber)
    else WrittenMultiplication(secondNumber, firstNumber)
