package com.danielhoop.timestables

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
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
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay

private enum class DivisionLine(val label: Int) {
    QUOTIENT(R.string.division_quotient),
    PRODUCT(R.string.division_product),
    REMAINDER(R.string.division_remainder),
}

private data class DivisionCell(val step: Int, val line: DivisionLine, val index: Int)

@Composable
internal fun WrittenDivisionInput(
    work: WrittenDivision,
    sign: String,
    showWork: Boolean,
    autoEnter: Boolean,
    earlyErrorDetection: Boolean,
    enabled: Boolean,
    backgroundColor: Color,
    resultHint: String,
    onDigitEntered: () -> Unit,
    onSubmit: (String, Boolean) -> Unit,
    modifier: Modifier = Modifier,
) {
    val order = remember(work.dividend, work.divisor, showWork) {
        buildList {
            work.steps.forEachIndexed { index, step ->
                add(DivisionCell(index, DivisionLine.QUOTIENT, 0))
                if (showWork) {
                    step.product.toString().indices.forEach { add(DivisionCell(index, DivisionLine.PRODUCT, it)) }
                    step.remainder.toString().indices.forEach { add(DivisionCell(index, DivisionLine.REMAINDER, it)) }
                }
            }
            if (!showWork) work.remainder.toString().indices.forEach {
                add(DivisionCell(work.steps.lastIndex, DivisionLine.REMAINDER, it))
            }
        }
    }
    val requesters = remember(order) { order.associateWith { FocusRequester() } }
    val entries = remember(order) { mutableStateMapOf<DivisionCell, TextFieldValue>() }
    var focusCell by remember(order) { mutableStateOf(order.first()) }
    var focusRequest by remember(order) { mutableIntStateOf(0) }
    var nextEntry by remember(order) { mutableIntStateOf(0) }
    var submitted by remember(order) { mutableStateOf(false) }
    var autoReady by remember(order) { mutableStateOf(false) }
    val displayedNextEntry = nextEntry
    val keyboard = LocalSoftwareKeyboardController.current

    fun expected(cell: DivisionCell): Int {
        val step = work.steps[cell.step]
        return when (cell.line) {
            DivisionLine.QUOTIENT -> step.quotientDigit
            DivisionLine.PRODUCT -> step.product.toString()[cell.index].digitToInt()
            DivisionLine.REMAINDER -> step.remainder.toString()[cell.index].digitToInt()
        }
    }

    fun focus(cell: DivisionCell, immediate: Boolean = false) {
        focusCell = cell
        if (immediate) requesters.getValue(cell).requestFocus() else focusRequest++
    }

    fun submit() {
        if (!enabled || submitted) return
        order.firstOrNull { entries[it]?.text.isNullOrEmpty() }?.let {
            focus(it)
            return
        }
        val quotient = order.filter { it.line == DivisionLine.QUOTIENT }.joinToString("") { entries.getValue(it).text }
        val correct = order.all { entries.getValue(it).text.toIntOrNull() == expected(it) }
        submitted = true
        keyboard?.hide()
        onSubmit(quotient, correct)
    }

    fun advance(cell: DivisionCell) {
        if (entries[cell]?.text.isNullOrEmpty()) return
        val index = order.indexOf(cell)
        val nextAlreadyAvailable = !showWork || index + 1 <= displayedNextEntry
        nextEntry = maxOf(nextEntry, index + 1)
        order.getOrNull(index + 1)?.let { next ->
            focus(next, immediate = nextAlreadyAvailable)
        }
    }

    LaunchedEffect(focusRequest, enabled) {
        if (enabled && !submitted) {
            requesters.getValue(focusCell).requestFocus()
            keyboard?.show()
        }
    }
    val complete = order.all { !entries[it]?.text.isNullOrEmpty() }
    LaunchedEffect(autoEnter, complete, enabled, autoReady) {
        if (autoEnter && complete && enabled && autoReady) {
            delay(AUTO_ENTER_VISIBILITY_MILLIS)
            submit()
        }
    }

    @Composable
    fun Entry(cell: DivisionCell, width: Dp) {
        val value = entries[cell] ?: TextFieldValue("")
        val label = stringResource(cell.line.label)
        DetailedDigitField(
            value = value,
            onValueChange = { entries[cell] = it },
            expected = expected(cell),
            earlyErrorDetection = earlyErrorDetection,
            backgroundColor = backgroundColor,
            enabled = enabled && !submitted && (!showWork || order.indexOf(cell) <= nextEntry),
            modifier = Modifier.width(width).height(42.dp).padding(1.dp)
                .then(if (showWork && cell.line == DivisionLine.REMAINDER && cell.step == focusCell.step - 1) {
                    Modifier.border(2.dp, androidx.compose.material3.MaterialTheme.colorScheme.primary)
                } else Modifier)
                .semantics { contentDescription = label },
            focusRequester = requesters.getValue(cell),
            fontSize = 24.sp,
            imeAction = if (cell == order.last()) ImeAction.Done else ImeAction.Next,
            onFocused = {
                if (order.indexOf(cell) < order.indexOf(focusCell)) autoReady = false
                focusCell = cell
            },
            onActivity = onDigitEntered,
            onDigitEntered = { digit ->
                val target = focusCell
                val fillsBlank = entries[target]?.text.isNullOrEmpty()
                entries[target] = TextFieldValue(digit.toString())
                onDigitEntered()
                autoReady = fillsBlank || target == order.last()
                advance(target)
            },
            onImeAction = { if (cell == order.last()) submit() else advance(cell) },
            hint = if (cell.line == DivisionLine.QUOTIENT) resultHint.getOrNull(cell.step)?.toString().orEmpty() else "",
            highlighted = showWork && cell.line == DivisionLine.REMAINDER && cell.step == focusCell.step - 1,
        )
    }

    Column(
        modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(vertical = 8.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        if (showWork) {
            val visibleStep = order[minOf(nextEntry, order.lastIndex)].step
            LongDivisionWorksheet(work, visibleStep, { step ->
                work.steps[step].remainder.toString().indices.all {
                    !entries[DivisionCell(step, DivisionLine.REMAINDER, it)]?.text.isNullOrEmpty()
                }
            }, activeStep = focusCell.step, digit = { cell, width -> Entry(cell, width) })
        } else {
            Text("${work.dividend} $sign ${work.divisor}", fontSize = 36.sp, fontWeight = FontWeight.Bold)
            Text(stringResource(R.string.division_quotient), fontWeight = FontWeight.SemiBold)
            Row {
                work.steps.indices.forEach { Entry(DivisionCell(it, DivisionLine.QUOTIENT, 0), 38.dp) }
            }
            Text(stringResource(R.string.division_remainder), fontWeight = FontWeight.SemiBold)
            Row {
                work.remainder.toString().indices.forEach {
                    Entry(DivisionCell(work.steps.lastIndex, DivisionLine.REMAINDER, it), 38.dp)
                }
            }
        }
        if (!autoEnter) {
            Button(onClick = ::submit, enabled = enabled && complete && !submitted) {
                Text(stringResource(R.string.division_check_answer))
            }
        }
    }
}

@Composable
internal fun WrittenDivisionSolution(work: WrittenDivision, sign: String, showWork: Boolean) {
    if (showWork) {
        Box(Modifier.verticalScroll(rememberScrollState())) {
            LongDivisionWorksheet(work, work.steps.lastIndex, { true }, digit = { cell, width ->
                val step = work.steps[cell.step]
                val text = when (cell.line) {
                    DivisionLine.QUOTIENT -> step.quotientDigit.toString()
                    DivisionLine.PRODUCT -> step.product.toString()[cell.index].toString()
                    DivisionLine.REMAINDER -> step.remainder.toString()[cell.index].toString()
                }
                PrintedDivisionDigit(text, width)
            })
        }
    } else {
        Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
            Text("${work.dividend} $sign ${work.divisor} = ${work.quotient}", fontSize = 26.sp)
            Text("${stringResource(R.string.division_remainder)} ${work.remainder}", fontSize = 22.sp)
        }
    }
}

@Composable
private fun LongDivisionWorksheet(
    work: WrittenDivision,
    lastVisibleStep: Int,
    showNextDigit: (Int) -> Boolean,
    activeStep: Int? = null,
    digit: @Composable (DivisionCell, Dp) -> Unit,
) {
    BoxWithConstraints(Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
        val divisor = work.divisor.toString()
        val width = minOf(38.dp, maxWidth / (divisor.length + work.dividendText.length + 1))
        val prefix = width * divisor.length + width / 2
        val bracketWidth = 2.dp
        Column {
            Row {
                Spacer(Modifier.width(prefix + bracketWidth))
                repeat(work.steps.first().column) { Spacer(Modifier.width(width)) }
                work.steps.indices.forEach { digit(DivisionCell(it, DivisionLine.QUOTIENT, 0), width) }
            }
            Row {
                Spacer(Modifier.width(prefix))
                Box(Modifier.width(width * work.dividendText.length + bracketWidth).height(2.dp).background(Color.Black))
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                divisor.forEach { PrintedDivisionDigit(it.toString(), width, activeStep != null) }
                Spacer(Modifier.width(width / 2))
                Box(Modifier.width(bracketWidth).height(33.dp).background(Color.Black))
                work.dividendText.forEachIndexed { index, character ->
                    val highlighted = activeStep == 0 && index <= work.steps.first().column
                    PrintedDivisionDigit(character.toString(), width, highlighted)
                }
            }
            work.steps.take(lastVisibleStep + 1).forEachIndexed { index, step ->
                val productDigits = step.product.toString()
                val subtractionWidth = step.partialDividend.toString().length
                val subtractionStart = prefix + bracketWidth + width * (step.column + 1 - subtractionWidth)
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Spacer(Modifier.width(subtractionStart - width))
                    PrintedDivisionDigit("−", width)
                    Spacer(Modifier.width(width * (subtractionWidth - productDigits.length)))
                    productDigits.indices.forEach { digit(DivisionCell(index, DivisionLine.PRODUCT, it), width) }
                }
                Row {
                    Spacer(Modifier.width(subtractionStart))
                    Box(Modifier.width(width * subtractionWidth).height(2.dp).background(Color.Black))
                }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    val remainderDigits = step.remainder.toString().length
                    Spacer(Modifier.width(prefix + bracketWidth + width * (step.column + 1 - remainderDigits)))
                    repeat(remainderDigits) { digit(DivisionCell(index, DivisionLine.REMAINDER, it), width) }
                    if (index < work.steps.lastIndex && showNextDigit(index)) {
                        PrintedDivisionDigit(work.dividendText[step.column + 1].toString(), width, activeStep == index + 1)
                    }
                }
            }
        }
    }
}

@Composable
private fun PrintedDivisionDigit(text: String, width: Dp, highlighted: Boolean = false) {
    Box(Modifier.width(width).height(33.dp), contentAlignment = Alignment.Center) {
        Text(
            text, fontFamily = FontFamily.Monospace, fontSize = 22.sp,
            color = if (highlighted) MaterialTheme.colorScheme.primary else Color.Unspecified,
            fontWeight = if (highlighted) FontWeight.Bold else FontWeight.Normal,
            textDecoration = if (highlighted) TextDecoration.Underline else TextDecoration.None,
        )
    }
}
