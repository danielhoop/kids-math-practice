package com.danielhoop.timestables

internal const val MAX_DIVISION_OPERAND = 999_999

internal data class WrittenDivisionStep(
    val column: Int,
    val partialDividend: Int,
    val quotientDigit: Int,
    val product: Int,
    val remainder: Int,
)

internal class WrittenDivision(val dividend: Int, val divisor: Int) {
    init {
        require(dividend >= 0 && divisor > 0)
    }

    val dividendText = dividend.toString()
    val quotient = dividend / divisor
    val remainder = dividend % divisor
    val steps = buildList {
        var partial = 0L
        dividendText.forEachIndexed { column, digit ->
            partial = partial * 10 + digit.digitToInt()
            // Skip leading zero quotient digits, but retain zeros inside the quotient.
            if (isNotEmpty() || partial >= divisor || column == dividendText.lastIndex) {
                val quotientDigit = (partial / divisor).toInt()
                val product = quotientDigit * divisor
                val remainder = (partial - product).toInt()
                add(WrittenDivisionStep(column, partial.toInt(), quotientDigit, product, remainder))
                partial = remainder.toLong()
            }
        }
    }
}
