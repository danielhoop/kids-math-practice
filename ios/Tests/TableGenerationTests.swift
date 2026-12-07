import XCTest
@testable import TimesTables

final class TableGenerationTests: XCTestCase {
    func testOrderedDivisionUsesEligibleNumbers() {
        var random = SystemRandomNumberGenerator()
        let configuration = TableConfiguration(highestNumber: 10, ordered: true)
        let questions = TableGeneration.firstHalf(
            mode: .division, base: 7, configuration: configuration, using: &random
        )
        XCTAssertEqual(questions.map(\.secondNumber), Array(2...9))
        XCTAssertTrue(questions.allSatisfy { $0.answer == $0.secondNumber && !$0.swapRoles })
    }

    func testMixedQuestionsUseDistinctOperationAndOperandPairs() {
        var random = SystemRandomNumberGenerator()
        let questions = TableGeneration.firstHalf(
            mode: .mixed, base: 3, configuration: TableConfiguration(), using: &random
        )
        XCTAssertEqual(questions.count, 10)
        let pairs = questions.map { "\($0.operation.rawValue)-\($0.secondNumber)" }
        XCTAssertEqual(Set(pairs).count, questions.count)
    }

    func testInvalidAndEmptyInputsDoNotGenerateQuestions() {
        var random = SystemRandomNumberGenerator()
        let configuration = TableConfiguration(highestNumber: 1, excludeOneAndTen: true)
        XCTAssertTrue(TableGeneration.firstHalf(mode: .multiplication, base: 1, configuration: configuration, using: &random).isEmpty)
        XCTAssertTrue(TableGeneration.firstHalf(mode: .addition, base: 1, configuration: TableConfiguration(), using: &random).isEmpty)
    }

    func testReviewAvoidsAdjacentNumbersAndPreviousBoundary() {
        var random = SystemRandomNumberGenerator()
        let numbers = TableGeneration.reviewNumbers(
            configuration: TableConfiguration(), wrongNumbers: [4],
            previous: 4, repetitions: 3, using: &random
        )
        XCTAssertEqual(numbers.count, 10)
        XCTAssertNotEqual(numbers.first, 4)
        XCTAssertTrue(zip(numbers, numbers.dropFirst()).allSatisfy { pair in pair.0 != pair.1 })
    }

    func testReviewAllowsSingleton() {
        var random = SystemRandomNumberGenerator()
        let configuration = TableConfiguration(highestNumber: 1, excludeOneAndTen: false)
        XCTAssertEqual(TableGeneration.reviewNumbers(
            configuration: configuration, wrongNumbers: [1], previous: 1, using: &random
        ), [1])
    }
}
