import Foundation

enum PracticeSelection: Equatable {
    case arithmetic, table(Int), wildcard

    var scoreKey: Int? {
        switch self {
        case .arithmetic: return nil
        case .table(let number): return number
        case .wildcard: return 0
        }
    }
}

struct PracticeSession {
    let mode: MathOperation
    let selection: PracticeSelection
    let configuration: TableConfiguration
    let availableBases: Set<Int>
    let repetitions: Int
    let mixCorrectReview: Bool
    let autoEnter: Bool
    private(set) var questions: [Calculation]
    private(set) var index = 0
    private(set) var mistakes = 0
    private(set) var hasReview = false
    private var wrongCalculations: [Calculation] = []
    private var wrongNumbers: Set<Int> = []
    private var wrongKeys: Set<TableGeneration.Key> = []

    init(mode: MathOperation, selection: PracticeSelection, configuration: TableConfiguration,
         availableBases: Set<Int>, repetitions: Int, mixCorrectReview: Bool = true, autoEnter: Bool, questions: [Calculation]) {
        self.mode = mode
        self.selection = selection
        self.configuration = configuration
        self.availableBases = availableBases
        self.repetitions = repetitions
        self.mixCorrectReview = mixCorrectReview
        self.autoEnter = autoEnter
        self.questions = questions
    }

    var question: Calculation? { questions.indices.contains(index) ? questions[index] : nil }
    var total: Int {
        selection == .arithmetic || hasReview ? questions.count : (mixCorrectReview ? questions.count * 2 : questions.count + wrongCalculations.count * repetitions)
    }

    mutating func recordMistake() {
        guard let question else { return }
        mistakes += 1
        if !hasReview { wrongCalculations.append(question) }
        wrongNumbers.insert(question.secondNumber)
        wrongKeys.insert(TableGeneration.Key(question))
    }

    mutating func advance<R: RandomNumberGenerator>(using random: inout R) {
        guard let question else { return }
        if index + 1 == questions.count, !hasReview, selection != .arithmetic {
            let numbers = TableGeneration.reviewNumbers(
                configuration: configuration, wrongNumbers: wrongNumbers,
                previous: question.secondNumber, repetitions: repetitions,
                count: mode == .mixed || selection == .wildcard ? questions.count : nil,
                using: &random
            )
            let review: [Calculation]
            if !mixCorrectReview {
                review = wrongCalculations.flatMap { calculation in Array(repeating: calculation, count: repetitions) }.shuffled(using: &random)
            } else if case .table(let base) = selection {
                review = numbers.map { number in
                    let operation = mode == .mixed
                        ? (Bool.random(using: &random) ? MathOperation.multiplication : .division)
                        : mode
                    let swap = operation == .multiplication && configuration.swapMultiplication
                        && Bool.random(using: &random)
                    return Calculation(operation: operation, firstNumber: base,
                                       secondNumber: number, swapRoles: swap)
                }
            } else {
                let excluded = Set(questions.map(TableGeneration.Key.init)).subtracting(wrongKeys)
                review = TableGeneration.wildcard(
                    mode: mode, availableBases: availableBases, configuration: configuration,
                    secondNumbers: wrongNumbers.isEmpty ? nil : numbers, excluding: excluded,
                    count: questions.count, using: &random
                )
            }
            questions.append(contentsOf: review)
            hasReview = true
        }
        index += 1
    }

    static func trophies(for mistakes: Int?) -> Int {
        guard let mistakes else { return 0 }
        return max(0, 3 - mistakes)
    }
}
