package com.danielhoop.timestables

import android.os.Handler
import android.os.Looper
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.waitForUpOrCancellation
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.InputTransformation
import androidx.compose.foundation.text.input.TextFieldBuffer
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.placeCursorAtEnd
import androidx.compose.foundation.text.input.selectAll
import androidx.compose.material3.Text
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp

// A null edit only changes selection or contains unsupported characters. Empty text means deletion.
@OptIn(ExperimentalFoundationApi::class)
internal fun TextFieldBuffer.worksheetDigitEdit(): String? {
    if (changes.changeCount == 0) return null
    val text = asCharSequence()
    if (text.isEmpty()) return ""
    val inserted = buildString {
        for (index in 0 until changes.changeCount) {
            val range = changes.getRange(index)
            append(text, range.min, range.max)
        }
    }
    return inserted.takeIf { it.isNotEmpty() && it.all(Char::isDigit) }
}

@Composable
internal fun DetailedDigitField(
    value: TextFieldValue,
    onValueChange: (TextFieldValue) -> Unit,
    expected: Int,
    earlyErrorDetection: Boolean,
    backgroundColor: Color,
    enabled: Boolean,
    modifier: Modifier,
    focusRequester: FocusRequester,
    fontSize: TextUnit,
    imeAction: ImeAction,
    onFocused: () -> Unit,
    onDigitEntered: (Char) -> Unit,
    onActivity: () -> Unit,
    onImeAction: () -> Unit,
    hint: String = "",
    highlighted: Boolean = false,
) {
    val editor = remember(focusRequester) { TextFieldState(value.text) }
    val focused = remember(editor) { mutableStateOf(false) }
    val inputHandler = remember { Handler(Looper.getMainLooper()) }
    val enterDigit = rememberUpdatedState(onDigitEntered)
    val clearDigit = rememberUpdatedState(onValueChange)
    val activity = rememberUpdatedState(onActivity)
    val canEdit = rememberUpdatedState(enabled)
    val inputTransformation = remember {
        InputTransformation {
            val edit = worksheetDigitEdit()
            if (edit == null && asCharSequence().contentEquals(originalText)) return@InputTransformation
            revertAllChanges()
            // Route the edit after Compose finishes the IME transaction so focus can move safely.
            if (edit != null) {
                inputHandler.post {
                    if (!canEdit.value) return@post
                    if (edit.isEmpty()) { activity.value(); clearDigit.value(TextFieldValue("")) }
                    else edit.forEach(enterDigit.value)
                }
            }
        }
    }
    SideEffect {
        if (!editor.text.contentEquals(value.text)) {
            editor.edit {
                replace(0, length, value.text)
                placeCursorAtEnd()
            }
        }
    }
    val color = when {
        !earlyErrorDetection || value.text.isEmpty() -> backgroundColor
        value.text.toIntOrNull() == expected -> MildGreen
        else -> MildRed
    }
    BasicTextField(
        state = editor,
        inputTransformation = inputTransformation,
        modifier = modifier.background(color).border(1.dp, Color.Gray).focusRequester(focusRequester)
            .onFocusChanged {
                focused.value = it.isFocused
                if (it.isFocused) {
                    onFocused()
                } else if (!editor.selection.collapsed) {
                    editor.edit { placeCursorAtEnd() }
                }
            }
            .pointerInput(editor, enabled) {
                if (!enabled) return@pointerInput
                awaitEachGesture {
                    awaitFirstDown(requireUnconsumed = false, pass = PointerEventPass.Initial)
                    if (waitForUpOrCancellation(PointerEventPass.Initial) != null) {
                        // Let the text field focus and place its cursor before selecting the digit.
                        inputHandler.post {
                            if (canEdit.value && focused.value && editor.text.isNotEmpty()) {
                                editor.edit { selectAll() }
                            }
                        }
                    }
                }
            },
        enabled = enabled,
        lineLimits = TextFieldLineLimits.SingleLine,
        textStyle = TextStyle(
            fontSize = fontSize,
            textAlign = TextAlign.Center,
            color = if (highlighted) MaterialTheme.colorScheme.primary else Color.Unspecified,
            fontWeight = if (highlighted) FontWeight.Bold else FontWeight.Normal,
            textDecoration = if (highlighted) TextDecoration.Underline else TextDecoration.None,
        ),
        decorator = { innerTextField ->
            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                if (hint.isNotEmpty() && value.text.isEmpty()) {
                    Text(hint, fontSize = fontSize, color = Color.Gray)
                }
                innerTextField()
            }
        },
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number, imeAction = imeAction),
        onKeyboardAction = { onActivity(); onImeAction() },
    )
}
