import XCTest
@testable import TimesTables

final class CalculationTests: XCTestCase {
    func testDivisionUsesProductAndBase() {
        let calculation = Calculation(operation: .division, firstNumber: 7, secondNumber: 8)
        XCTAssertEqual(calculation.expression(), "56 ÷ 7")
        XCTAssertEqual(calculation.answer, 8)
    }

    func testSwappedMultiplicationAndCustomSign() {
        let calculation = Calculation(operation: .multiplication, firstNumber: 7, secondNumber: 8, swapRoles: true)
        XCTAssertEqual(calculation.expression(signs: DisplaySigns(multiplication: "·")), "7 · 8")
        XCTAssertEqual(calculation.answer, 56)
        XCTAssertEqual(calculation.leadingDigitsHint, "5")
    }

    func testSingleDigitAnswerHasNoLeadingHint() {
        let calculation = Calculation(operation: .subtraction, firstNumber: 10, secondNumber: 3)
        XCTAssertEqual(calculation.answer, 7)
        XCTAssertEqual(calculation.leadingDigitsHint, "")
    }
}
