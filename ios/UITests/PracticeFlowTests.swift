import XCTest

final class PracticeFlowTests: XCTestCase {
    func testWrongAnswerRequiresFreshEntry() {
        let app = XCUIApplication()
        app.launchArguments = ["--use-temporary-practice-data"]
        app.launch()

        app.buttons["operation-multiplication"].tap()
        app.buttons["table-1"].tap()
        let answer = app.textFields["answer"]
        XCTAssertTrue(answer.waitForExistence(timeout: 5))
        answer.tap()
        answer.typeText("99")
        app.buttons["submit"].tap()

        let acknowledge = app.buttons["acknowledge-correction"]
        XCTAssertTrue(acknowledge.waitForExistence(timeout: 5))
        XCTAssertTrue(app.staticTexts.matching(identifier: "equation").allElementsBoundByIndex
            .contains { $0.label.contains(" = ") })
        acknowledge.tap()
        let retry = app.textFields["retry-answer"]
        XCTAssertTrue(retry.waitForExistence(timeout: 5))
        XCTAssertNotEqual(retry.value as? String, "99")
    }
}
