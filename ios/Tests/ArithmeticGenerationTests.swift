import XCTest
@testable import TimesTables

final class ArithmeticGenerationTests: XCTestCase {
    func testWorksheetCanEnterCarryBeforeMainDigit() {
        let signs = DisplaySigns()
        let multiplication = Calculation(operation: .multiplication, firstNumber: 4, secondNumber: 6)
        let forward = Worksheet(question: multiplication, signs: signs, resultColumns: 2, automatic: true)
        let reverse = Worksheet(question: multiplication, signs: signs, resultColumns: 2, automatic: true,
                                carryFirst: false)
        XCTAssertEqual(forward.digits.map(\.expected), ["2", "4"])
        XCTAssertEqual(reverse.digits.map(\.expected), ["4", "2"])

        let addition = Calculation(operation: .addition, firstNumber: 234, secondNumber: 289)
        let sum = Worksheet(question: addition, signs: signs, resultColumns: 4, automatic: false)
        XCTAssertEqual(sum.digits.map(\.kind), [.carry, .digit, .carry, .digit, .digit, .digit])
        XCTAssertEqual(sum.digits.map(\.expected), ["1", "3", "1", "2", "5", "0"])
        XCTAssertTrue(sum.digits.last?.optional == true)
    }

    func testDetailedArithmeticUsesTheConfiguredBounds() {
        var random = SystemRandomNumberGenerator()
        let addition = ArithmeticGeneration.addition(highestInput: 1, highestResult: nil,
                                                       operandCount: 5, using: &random)
        XCTAssertEqual(addition.map(\.operands), [[1, 1, 1, 1, 1]])
        let subtraction = ArithmeticGeneration.subtraction(highestInput: 2, lowestResult: -1, using: &random)
        XCTAssertEqual(Set(subtraction.map(\.answer)), [-1, 0, 1])
        let product = ArithmeticGeneration.limitedMultiplication(
            minimum: 89, highestInput: 89, highestResult: 7_921, using: &random)
        XCTAssertEqual(product.map(\.answer), [7_921])
        let quotients = ArithmeticGeneration.limitedDivision(
            maxDividend: 4, maxDivisor: 3, remainders: true, using: &random)
        XCTAssertEqual(quotients.count, 6)
        XCTAssertTrue(quotients.contains { $0.dividend == 4 && $0.firstNumber == 3 && $0.remainder == 1 })
    }

    func testWorksheetUsesDistinctMultiplicationCarriesAndARealRemainder() {
        let multiplication = Calculation(operation: .multiplication, firstNumber: 89, secondNumber: 89)
        let product = Worksheet(question: multiplication, signs: DisplaySigns(), resultColumns: 4, automatic: false)
        XCTAssertEqual(product.fields.filter { $0.kind == .carry && $0.stage < 2 }.map(\.expected), ["8", "7"])
        let division = Calculation(operation: .division, firstNumber: 5, secondNumber: 16, remainder: 3)
        let quotient = Worksheet(question: division, signs: DisplaySigns(), resultColumns: 0, automatic: false)
        XCTAssertEqual(quotient.digits.map(\.expected), ["1", "5", "3", "6", "3", "0", "3"])
        XCTAssertEqual(quotient.marks.filter { $0.stage == 1 }.first?.text, "3")
        var entries = Dictionary(uniqueKeysWithValues: quotient.digits.map { ($0.id, $0.expected) })
        XCTAssertTrue(quotient.complete(entries))
        XCTAssertTrue(quotient.correct(entries))
        entries[quotient.digits.last!.id] = "2"
        XCTAssertFalse(quotient.correct(entries))
    }

    func testArithmeticSessionsFinishAfterTheFirstRoundEvenWithMistakes() {
        var random = SystemRandomNumberGenerator()
        let examples = [
            Calculation(operation: .addition, firstNumber: 7, secondNumber: 2),
            Calculation(operation: .subtraction, firstNumber: 2, secondNumber: 7),
            Calculation(operation: .multiplication, firstNumber: 7, secondNumber: 2),
            Calculation(operation: .division, firstNumber: 7, secondNumber: 2, remainder: 1),
        ]
        for question in examples {
            var session = PracticeSession(mode: question.operation, selection: .arithmetic,
                                          configuration: TableConfiguration(), availableBases: Set(1...12),
                                          repetitions: 3, autoEnter: false, questions: [question])
            session.recordMistake()
            session.advance(using: &random)
            XCTAssertEqual(session.mistakes, 1)
            XCTAssertFalse(session.hasReview)
            XCTAssertNil(session.question)
        }
    }

    func testErrorsOnlyReviewAndZeroRepetitions() {
        var random = SystemRandomNumberGenerator()
        let wrong = Calculation(operation: .multiplication, firstNumber: 3, secondNumber: 2)
        let correct = Calculation(operation: .multiplication, firstNumber: 3, secondNumber: 4)
        for repetitions in [0, 2] {
            var session = PracticeSession(mode: .multiplication, selection: .table(3),
                                          configuration: TableConfiguration(), availableBases: Set(1...12),
                                          repetitions: repetitions, mixCorrectReview: false,
                                          autoEnter: false, questions: [wrong, correct])
            session.recordMistake()
            session.advance(using: &random)
            session.advance(using: &random)
            XCTAssertEqual(session.total, 2 + repetitions)
            XCTAssertEqual(Array(session.questions.dropFirst(2)), Array(repeating: wrong, count: repetitions))
            if repetitions == 0 { XCTAssertNil(session.question) }
        }
    }

    func testSmallAdditionPoolIsComplete() {
        var random = SystemRandomNumberGenerator()
        let questions = ArithmeticGeneration.addition(
            highestInput: 2, highestResult: nil, minimumResult: 3, using: &random
        )
        XCTAssertEqual(Set(questions.map(\.answer)), Set([3, 4]))
        XCTAssertEqual(questions.count, 3)
    }

    func testLargeResultLimitUsesValidBounds() {
        var random = SystemRandomNumberGenerator()
        let questions = ArithmeticGeneration.addition(
            highestInput: nil, highestResult: Int(Int32.max),
            minimumResult: Int(Int32.max) - 1, using: &random
        )
        XCTAssertEqual(questions.count, 20)
        XCTAssertTrue(questions.allSatisfy {
            $0.firstNumber > 0 && $0.secondNumber > 0 && $0.answer >= Int(Int32.max) - 1
        })
    }

    func testSubtractionReachesExactBoundary() {
        var random = SystemRandomNumberGenerator()
        let questions = ArithmeticGeneration.subtraction(highestInput: 3, lowestResult: 2, using: &random)
        XCTAssertEqual(questions.count, 1)
        XCTAssertEqual(questions.first?.firstNumber, 3)
        XCTAssertEqual(questions.first?.secondNumber, 1)
        XCTAssertEqual(questions.first?.answer, 2)
    }

    func testWildcardTreatsReversedMultiplicationAsSameQuestion() {
        var random = SystemRandomNumberGenerator()
        let configuration = TableConfiguration(highestNumber: 3, excludeOneAndTen: false)
        let questions = TableGeneration.wildcard(
            mode: .multiplication, availableBases: Set(1...3),
            configuration: configuration, count: 20, using: &random
        )
        XCTAssertEqual(questions.count, 6)
        XCTAssertEqual(Set(questions.map(TableGeneration.Key.init)).count, questions.count)
    }
}
