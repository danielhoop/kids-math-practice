package com.danielhoop.timestables

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.zIndex
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay

private data class MultiplicationCell(val rowIndex: Int, val digit: WrittenDigit)

private val SignColumnWidth = 26.dp

@Composable
internal fun WrittenMultiplicationInput(
    work: WrittenMultiplication,
    sign: String,
    resultColumns: Int,
    autoEnter: Boolean,
    enabled: Boolean,
    earlyErrorDetection: Boolean,
    carryFirst: Boolean,
    backgroundColor: Color,
    resultHint: String,
    onDigitEntered: () -> Unit,
    onSubmit: (String, Boolean) -> Unit,
    modifier: Modifier = Modifier,
) {
    val rows = remember(work, resultColumns, autoEnter, carryFirst) {
        work.entryRows(resultColumns, autoEnter, carryFirst)
    }
    val columns = maxOf(
        resultColumns, work.multiplicand.toString().length, work.multiplierDigits.size,
        rows.maxOf { it.width + it.shift },
    )
    val hasSum = rows.size > 1
    val lastRow = rows.lastIndex
    val fields = remember(rows) {
        rows.flatMapIndexed { index, row -> row.entryOrder.map { MultiplicationCell(index, it) } }
            .associateWith { FocusRequester() }
    }
    val entries = remember { mutableStateMapOf<MultiplicationCell, TextFieldValue>() }
    var activeRow by remember { mutableIntStateOf(0) }
    var unlockedRow by remember { mutableIntStateOf(0) }
    var focusedCell by remember { mutableStateOf(fields.keys.first()) }
    var focusRequest by remember { mutableIntStateOf(0) }
    var submitted by remember { mutableStateOf(false) }
    var autoReady by remember { mutableStateOf(false) }
    val displayedCarryRow = activeRow
    val displayedUnlockedRow = unlockedRow
    val keyboard = LocalSoftwareKeyboardController.current
    val hintDigits = resultHint.reversed().padStart(rows.last().digitCount)

    fun digit(row: Int, field: WrittenDigit): Int? =
        entries[MultiplicationCell(row, field)]?.text?.singleOrNull()?.digitToIntOrNull()

    fun firstMissing(throughRow: Int): MultiplicationCell? {
        for (index in 0..throughRow) {
            rows[index].firstMissingDigit { digit(index, it) }?.let {
                return MultiplicationCell(index, it)
            }
        }
        return null
    }

    fun moveTo(cell: MultiplicationCell, immediate: Boolean = false) {
        activeRow = cell.rowIndex
        focusedCell = cell
        if (immediate) fields.getValue(cell).requestFocus() else focusRequest++
    }

    fun submit() {
        if (!enabled || submitted || unlockedRow < lastRow) return
        firstMissing(lastRow)?.let {
            moveTo(it)
            return
        }
        val resultRow = rows.last()
        val answer = (resultRow.width - 1 downTo 0).joinToString("") { place ->
            (digit(lastRow, WrittenDigit(place)) ?: 0).toString()
        }
        val stepsCorrect = rows.indices.all { index ->
            rows[index].isCorrect { digit(index, it) }
        }
        submitted = true
        onSubmit(answer, stepsCorrect)
    }

    fun advance(cell: MultiplicationCell, fromKeyboard: Boolean) {
        val index = cell.rowIndex
        val row = rows[index]
        if (index == lastRow && fromKeyboard && !cell.digit.carry && !autoEnter) {
            submit()
            return
        }
        val next = row.entryOrder.getOrNull(row.entryOrder.indexOf(cell.digit) + 1)
        if (next != null) {
            moveTo(
                MultiplicationCell(index, next),
                immediate = index <= displayedUnlockedRow && (!next.carry || index == displayedCarryRow),
            )
        } else if (index < lastRow) {
            if (index >= unlockedRow) {
                firstMissing(index)?.let {
                    moveTo(it)
                    return
                }
            }
            unlockedRow = maxOf(unlockedRow, index + 1)
            // Every multiplication row has its own carries. The shared boxes show
            // the new row's entries as soon as it becomes active.
            moveTo(MultiplicationCell(index + 1, rows[index + 1].entryOrder.first()))
        }
    }

    LaunchedEffect(focusRequest, enabled) {
        if (enabled && !submitted) {
            fields.getValue(focusedCell).requestFocus()
            keyboard?.show()
        }
    }
    val complete = unlockedRow == lastRow && firstMissing(lastRow) == null
    LaunchedEffect(complete, autoEnter, enabled, autoReady) {
        if (complete && autoEnter && enabled && autoReady) {
            delay(AUTO_ENTER_VISIBILITY_MILLIS)
            submit()
        }
    }

    @Composable
    fun Entry(index: Int, field: WrittenDigit, fieldModifier: Modifier) {
        val cell = MultiplicationCell(index, field)
        val value = entries[cell] ?: TextFieldValue("")
        val isManualResult = index == lastRow && !field.carry && !autoEnter
        val hint = if (index == lastRow && !field.carry) {
            hintDigits.getOrNull(field.place)?.takeIf(Char::isDigit)?.toString().orEmpty()
        } else ""
        DetailedDigitField(
            value = value,
            onValueChange = { entries[cell] = it },
            expected = rows[index].expectedDigit(field),
            earlyErrorDetection = earlyErrorDetection,
            backgroundColor = backgroundColor,
            enabled = enabled && !submitted && index <= unlockedRow,
            modifier = fieldModifier,
            focusRequester = fields.getValue(cell),
            fontSize = if (field.carry) 19.sp else 30.sp,
            imeAction = if (isManualResult) ImeAction.Done else ImeAction.Next,
            hint = hint,
            onFocused = {
                if (fields.keys.toList().indexOf(cell) < fields.keys.toList().indexOf(focusedCell)) autoReady = false
                activeRow = index
                focusedCell = cell
            },
            onActivity = onDigitEntered,
            onDigitEntered = { digit ->
                val target = focusedCell
                val fillsBlank = !target.digit.carry && entries[target]?.text.isNullOrEmpty()
                entries[target] = TextFieldValue(digit.toString())
                onDigitEntered()
                val row = rows[target.rowIndex]
                val lastRequired = row.entryOrder.indexOfLast { !it.carry && it.place < row.digitCount }
                autoReady = fillsBlank ||
                    (target.rowIndex == lastRow && row.entryOrder.indexOf(target.digit) >= lastRequired)
                advance(target, fromKeyboard = false)
            },
            onImeAction = {
                if (field.carry || isManualResult || value.text.isNotEmpty()) {
                    advance(cell, fromKeyboard = true)
                }
            },
        )
    }

    @Composable
    fun CarryLine(index: Int, showRule: Boolean) {
        val row = rows[index]
        if (row.carryDigits.size <= 1) {
            if (showRule) MultiplicationRule()
            return
        }
        Box(Modifier.fillMaxWidth().height(28.dp).zIndex(1f), contentAlignment = Alignment.Center) {
            if (showRule) MultiplicationRule(Modifier.align(Alignment.BottomCenter).padding(bottom = 5.dp))
            if (activeRow == index) {
                DigitColumns(columns) { place ->
                    val relative = place - row.shift
                    if (relative in 1 until row.carryDigits.size) {
                        Entry(
                            index, WrittenDigit(relative, carry = true),
                            Modifier.width(26.dp).height(28.dp).offset(y = 4.dp),
                        )
                    }
                }
            }
        }
    }

    Column(
        modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(top = 6.dp, bottom = 14.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        val focusedDigit = focusedCell.digit
        val leadingCarry = focusedDigit.place == rows[focusedCell.rowIndex].leadingCarryPlace
        FactorRow(
            columns, work.multiplicand.toString(), "",
            highlightedPlace = work.multiplicandPlace(focusedCell.rowIndex, focusedDigit.copy(
                carry = focusedDigit.carry || leadingCarry,
            )),
        )
        FactorRow(
            columns, work.multiplier.toString(), sign,
            highlightedPlace = if (!hasSum || activeRow < lastRow) activeRow else null,
        )
        rows.forEachIndexed { index, row ->
            CarryLine(index, showRule = index == 0 || index == lastRow)
            val rowSign = if (hasSum && index == lastRow - 1) "+" else ""
            val shownWidth = if (index == lastRow) maxOf(row.width, resultColumns) else row.width
            DigitColumns(columns, rowSign) { place ->
                val relative = place - row.shift
                when {
                    relative in 0 until row.width -> Entry(
                        index, WrittenDigit(relative),
                        Modifier.fillMaxWidth().height(44.dp).padding(1.dp),
                    )
                    relative < 0 -> Text("0", fontSize = 26.sp, color = Color.DarkGray)
                    relative < shownWidth -> Box(
                        Modifier.fillMaxWidth().height(44.dp).padding(1.dp).border(1.dp, Color.Gray),
                    )
                }
            }
        }
    }
}

@Composable
internal fun WrittenMultiplicationSolution(work: WrittenMultiplication, sign: String) {
    val rows = work.entryRows(resultColumns = 0, autoEnter = true)
    val columns = maxOf(work.multiplicand.toString().length, work.multiplierDigits.size, rows.last().digitCount)
    Column(Modifier.fillMaxWidth()) {
        FactorRow(columns, work.multiplicand.toString(), "")
        FactorRow(columns, work.multiplier.toString(), sign)
        MultiplicationRule()
        rows.forEachIndexed { index, row ->
            if (rows.size > 1 && index == rows.lastIndex) MultiplicationRule()
            val rowSign = if (rows.size > 1 && index == rows.lastIndex - 1) "+" else ""
            FactorRow(columns, row.value.toString() + "0".repeat(row.shift), rowSign)
        }
    }
}

@Composable
private fun MultiplicationRule(modifier: Modifier = Modifier) {
    Box(modifier.fillMaxWidth().padding(start = SignColumnWidth).height(3.dp).background(Color.Black))
}

@Composable
private fun FactorRow(columns: Int, number: String, sign: String, highlightedPlace: Int? = null) {
    DigitColumns(columns, sign) { place ->
        number.getOrNull(number.lastIndex - place)?.let {
            Text(
                it.toString(),
                fontSize = 30.sp,
                lineHeight = 34.sp,
                fontFamily = FontFamily.Monospace,
                color = if (place == highlightedPlace) MaterialTheme.colorScheme.primary else Color.Unspecified,
                fontWeight = if (place == highlightedPlace) FontWeight.Bold else FontWeight.Normal,
                textDecoration = if (place == highlightedPlace) TextDecoration.Underline else TextDecoration.None,
            )
        }
    }
}

@Composable
private fun DigitColumns(columns: Int, sign: String = "", content: @Composable (Int) -> Unit) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        if (sign.isEmpty()) Spacer(Modifier.width(SignColumnWidth)) else {
            Text(sign, modifier = Modifier.width(SignColumnWidth), fontSize = 26.sp, textAlign = TextAlign.Center)
        }
        for (place in columns - 1 downTo 0) {
            Box(Modifier.weight(1f), contentAlignment = Alignment.Center) { content(place) }
        }
    }
}
