import Foundation

enum MathOperation: String, Codable, CaseIterable {
    case addition, subtraction, multiplication, division, mixed
}

struct DisplaySigns: Codable, Equatable {
    var multiplication = "×"
    var division = "÷"

    func symbol(for operation: MathOperation) -> String {
        switch operation {
        case .addition: return "+"
        case .subtraction: return "-"
        case .multiplication: return multiplication
        case .division: return division
        case .mixed: return "\(multiplication) \(division)"
        }
    }
}

/// The base and second operand retain their meaning when multiplication is displayed in reverse.
struct Calculation: Equatable, Hashable {
    let operation: MathOperation
    let firstNumber: Int
    let secondNumber: Int
    let swapRoles: Bool
    let addends: [Int]?
    let remainder: Int

    init(operation: MathOperation, firstNumber: Int, secondNumber: Int, swapRoles: Bool = false,
         addends: [Int]? = nil, remainder: Int = 0) {
        precondition(operation != .mixed)
        self.operation = operation
        self.firstNumber = firstNumber
        self.secondNumber = secondNumber
        self.swapRoles = swapRoles
        self.addends = addends
        self.remainder = remainder
    }

    var operands: [Int] { addends ?? [firstNumber, secondNumber] }
    var dividend: Int { firstNumber * secondNumber + remainder }

    var answer: Int {
        switch operation {
        case .addition: return operands.reduce(0, +)
        case .subtraction: return firstNumber - secondNumber
        case .multiplication: return firstNumber * secondNumber
        case .division: return secondNumber
        case .mixed: preconditionFailure("A calculation requires a concrete operation")
        }
    }

    func expression(signs: DisplaySigns = DisplaySigns()) -> String {
        if operation == .addition { return operands.map { String($0) }.joined(separator: " + ") }
        let left: Int
        let right: Int
        switch operation {
        case .addition, .subtraction:
            left = firstNumber
            right = secondNumber
        case .multiplication:
            left = swapRoles ? firstNumber : secondNumber
            right = swapRoles ? secondNumber : firstNumber
        case .division:
            left = dividend
            right = firstNumber
        case .mixed:
            preconditionFailure("A calculation requires a concrete operation")
        }
        return "\(left) \(signs.symbol(for: operation)) \(right)"
    }

    var leadingDigitsHint: String {
        String(String(answer).dropLast())
    }

    func practiceExpression(signs: DisplaySigns) -> String {
        guard operation == .addition, operands.count > 2 else { return expression(signs: signs) }
        return operands.dropLast().map { String($0) }.joined(separator: "\n") + "\n+ \(operands.last!)"
    }
}
