import UIKit
import XCTest

final class TabletLayoutTests: XCTestCase {
    func testGridPrecedesOptionsInBothOrientations() throws {
        let app = XCUIApplication()
        app.launchArguments = ["--use-temporary-practice-data"]
        app.launch()
        guard app.frame.width >= 700 else { throw XCTSkip("Run this check on an iPad in full screen.") }
        defer { XCUIDevice.shared.orientation = .portrait }

        app.buttons["operation-multiplication"].tap()
        for orientation in [UIDeviceOrientation.landscapeLeft, .portrait] {
            XCUIDevice.shared.orientation = orientation
            let first = app.buttons["table-1"]
            let second = app.buttons["table-2"]
            let third = app.buttons["table-3"]
            let wildcard = app.buttons["wildcard"]
            let highest = app.textFields["highest-number"]
            XCTAssertTrue(wildcard.waitForExistence(timeout: 5))
            XCTAssertTrue(highest.exists)
            XCTAssertLessThan(first.frame.midX, second.frame.midX)
            XCTAssertLessThan(second.frame.midX, third.frame.midX)
            XCTAssertEqual(wildcard.frame.midX, second.frame.midX, accuracy: 1)
            XCTAssertLessThan(wildcard.frame.maxY, highest.frame.minY)
        }
    }
}
