package com.danielhoop.timestables

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.toTextFieldBuffer
import androidx.compose.ui.text.TextRange
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

@OptIn(ExperimentalFoundationApi::class)
class DetailedDigitFieldTest {
    @Test
    fun selectingAnExistingDigitDoesNotAdvanceButRetypingItDoes() {
        val editor = TextFieldState("7").toTextFieldBuffer()
        editor.selection = TextRange(0, 1)
        assertNull(editor.worksheetDigitEdit())

        editor.replace(0, 1, "7")
        assertEquals("7", editor.worksheetDigitEdit())
    }

    @Test
    fun overwritingADigitAndAppendingRapidDigitsOnlyReturnsTheNewInput() {
        val editor = TextFieldState("7").toTextFieldBuffer()
        editor.replace(0, 1, "1")
        assertEquals("1", editor.worksheetDigitEdit())

        val nextEdit = TextFieldState("1").toTextFieldBuffer()
        nextEdit.replace(1, 1, "55")
        assertEquals("55", nextEdit.worksheetDigitEdit())
    }
}
