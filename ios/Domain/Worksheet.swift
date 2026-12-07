import Foundation

struct Worksheet {
    enum Kind: String {
        case digit, carry, borrow, quotient, product, remainder, sign

        var isCarry: Bool { self == .carry || self == .borrow }
        var label: String {
            switch self {
            case .digit: return "answer"
            case .carry: return "worksheet_carry"
            case .borrow: return "worksheet_borrow"
            case .sign: return "worksheet_sign"
            default: return "division_" + rawValue
            }
        }
    }

    struct Field: Identifiable {
        let id: Int
        let row: Int
        let column: Int
        let expected: String
        let kind: Kind
        let stage: Int
        let optional: Bool
    }

    struct Mark: Identifiable {
        let id: Int
        let row: Int
        let column: Int
        let text: String
        let span: Int
        let stage: Int
        let activeStage: Int?
        let divisionStage: Int?
        let divisionDivisor: Bool
    }

    private(set) var columns = 1
    private(set) var rowCount = 1
    private(set) var fields: [Field] = []
    private(set) var marks: [Mark] = []
    private(set) var revealsSteps = false
    private(set) var simpleDivision = false
    private let gradeCarries: Bool

    init(question: Calculation, signs: DisplaySigns, resultColumns: Int, automatic: Bool,
         simpleDivision: Bool = false, carryFirst: Bool = true) {
        gradeCarries = question.operation == .multiplication
        if question.operation == .division {
            buildDivision(question, simple: simpleDivision)
        } else {
            buildColumns(question, signs: signs, resultColumns: resultColumns, automatic: automatic, carryFirst: carryFirst)
        }
    }

    var digits: [Field] { fields.filter { $0.kind != .sign } }
    func complete(_ entries: [Int: String]) -> Bool {
        digits.allSatisfy { $0.optional || !(entries[$0.id] ?? "").isEmpty }
    }
    func correct(_ entries: [Int: String]) -> Bool {
        fields.allSatisfy { field in
            if field.kind.isCarry && !gradeCarries { return true }
            let value = entries[field.id] ?? (field.kind == .sign ? "+" : "")
            return field.optional && value.isEmpty || value == field.expected
        }
    }

    private mutating func field(_ row: Int, _ column: Int, _ value: String, _ kind: Kind,
                                stage: Int = 0, optional: Bool = false) {
        fields.append(Field(id: fields.count, row: row, column: column, expected: value,
                            kind: kind, stage: stage, optional: optional))
        rowCount = max(rowCount, row + 1)
    }

    private mutating func mark(_ row: Int, _ column: Int, _ text: String = "", span: Int = 1,
                               stage: Int = 0, activeStage: Int? = nil,
                               divisionStage: Int? = nil, divisionDivisor: Bool = false) {
        marks.append(Mark(id: marks.count, row: row, column: column, text: text, span: span,
                          stage: stage, activeStage: activeStage,
                          divisionStage: divisionStage, divisionDivisor: divisionDivisor))
        rowCount = max(rowCount, row + 1)
    }

    private mutating func number(_ value: Int, row: Int, ending: Int, activeMultiplier: Bool = false) {
        let digits = Array(String(value))
        for (index, digit) in digits.enumerated() {
            mark(row, ending - digits.count + index + 1, String(digit),
                 activeStage: activeMultiplier ? digits.count - index - 1 : nil)
        }
    }

    private func width(_ value: Int) -> Int { String(abs(value)).count }
    private static func digitAt(_ value: Int, _ place: Int) -> Int {
        let digits = Array(String(abs(value)).reversed())
        return digits.indices.contains(place) ? digits[place].wholeNumberValue ?? 0 : 0
    }

    private mutating func buildDivision(_ question: Calculation, simple: Bool) {
        let dividend = question.dividend
        let divisor = question.firstNumber
        simpleDivision = simple
        if simple {
            columns = max(width(question.answer), width(question.remainder))
            for (index, digit) in String(question.answer).enumerated() {
                field(0, index, String(digit), .quotient)
            }
            for (index, digit) in String(question.remainder).enumerated() {
                field(1, index, String(digit), .remainder)
            }
            return
        }
        revealsSteps = true
        let offset = width(divisor) + 1
        columns = offset + width(dividend)
        for (index, digit) in String(divisor).enumerated() {
            mark(2, index, String(digit), divisionDivisor: true)
        }
        let original = Array(String(dividend))
        let firstColumn = original.indices.first { index in
            Int(String(original[...index]))! >= divisor || index == original.count - 1
        }!
        for (index, digit) in original.enumerated() {
            mark(2, offset + index, String(digit), divisionStage: index <= firstColumn ? 0 : nil)
        }
        mark(1, offset, span: width(dividend))
        mark(2, offset - 1, "│")
        var partial = 0, stage = 0
        for (index, digit) in original.enumerated() {
            partial = partial * 10 + (digit.wholeNumberValue ?? 0)
            if stage == 0 && partial < divisor && index < original.count - 1 { continue }
            let col = offset + index
            let row = 3 + stage * 3
            let quotient = partial / divisor, product = quotient * divisor
            field(0, col, String(quotient), .quotient, stage: stage)
            mark(row, col - width(partial), "−", stage: stage)
            for (position, d) in String(product).enumerated() {
                field(row, col - width(product) + position + 1, String(d), .product, stage: stage)
            }
            mark(row + 1, col - width(partial) + 1, span: width(partial), stage: stage)
            partial -= product
            for (position, d) in String(partial).enumerated() {
                field(row + 2, col - width(partial) + position + 1, String(d), .remainder, stage: stage)
            }
            if index < original.count - 1 {
                mark(row + 2, col + 1, String(original[index + 1]), stage: stage + 1, divisionStage: stage + 1)
            }
            stage += 1
        }
    }

    private mutating func digitRow(
        row: Int, carryRow: Int, value: Int, digits: Int, carryWidth: Int, stage: Int,
        shift: Int = 0, kind: Kind = .carry, carryFirst: Bool, nextCarry: (Int, Int) -> Int
    ) {
        let valueWidth = width(value)
        // An overflow from the leftmost operand digit is written directly in the result row.
        let leadingCarryPlace = carryFirst && valueWidth == carryWidth + 1 ? carryWidth : nil
        var carry = 0
        for place in 0..<digits {
            let nextPlace = place + 1
            if !carryFirst {
                field(row, columns - shift - place - 1, String(Self.digitAt(value, place)), .digit, stage: stage,
                      optional: place >= valueWidth)
            }
            carry = nextCarry(place, carry)
            if nextPlace < min(digits, carryWidth) {
                field(carryRow, columns - shift - nextPlace - 1, String(carry), kind, stage: stage, optional: true)
            } else if nextPlace == leadingCarryPlace {
                field(row, columns - shift - nextPlace - 1, String(carry), .digit, stage: stage)
            }
            if carryFirst && place != leadingCarryPlace {
                field(row, columns - shift - place - 1, String(Self.digitAt(value, place)), .digit, stage: stage,
                      optional: place >= valueWidth)
            }
        }
    }

    private mutating func buildColumns(
        _ q: Calculation, signs: DisplaySigns, resultColumns: Int, automatic: Bool, carryFirst: Bool
    ) {
        let multiply = q.operation == .multiplication
        let subtract = q.operation == .subtraction
        let operands = multiply && !q.swapRoles ? [q.secondNumber, q.firstNumber] : q.operands
        let largestWidth = operands.map { width($0) }.max() ?? 1
        columns = 1 + max(largestWidth, width(q.answer), resultColumns)
        for (row, operand) in operands.enumerated() {
            number(operand, row: row, ending: columns - 1, activeMultiplier: multiply && row == 1)
        }
        mark(operands.count - 1, 0, signs.symbol(for: q.operation))
        let rule = operands.count
        mark(rule, 1, span: columns - 1)
        let finalDigits = automatic ? width(q.answer) : max(width(q.answer), resultColumns)
        let placeDigit = Self.digitAt
        func carryFrom(_ values: [Int], place: Int, carry: Int) -> Int {
            values.reduce(carry) { $0 + placeDigit($1, place) } / 10
        }

        if multiply {
            let top = operands[0]
            let parts = String(operands[1]).reversed().compactMap(\.wholeNumberValue).map { top * $0 }
            let multipliers = Array(String(operands[1]).reversed()).compactMap(\.wholeNumberValue)
            var shifted: [Int] = []
            var scale = 1
            for (index, part) in parts.enumerated() {
                let row = rule + 1 + index
                digitRow(row: row, carryRow: row - 1, value: part, digits: parts.count == 1 ? finalDigits : width(part),
                         carryWidth: width(top), stage: index, shift: index, carryFirst: carryFirst) { place, carry in
                    (placeDigit(top, place) * multipliers[index] + carry) / 10
                }
                for place in 0..<index { mark(row, columns - place - 1, "0") }
                shifted.append(part * scale)
                scale *= 10
            }
            if parts.count > 1 {
                let sumRule = rule + parts.count + 1
                mark(sumRule - 1, 0, "+")
                mark(sumRule, 1, span: columns - 1)
                let shiftedWidth = shifted.map { width($0) }.max() ?? 1
                digitRow(row: sumRule + 1, carryRow: sumRule, value: q.answer, digits: finalDigits,
                         carryWidth: shiftedWidth, stage: parts.count, carryFirst: carryFirst) { place, carry in
                    carryFrom(shifted, place: place, carry: carry)
                }
            }
        } else {
            if subtract { field(rule + 1, 0, q.answer < 0 ? "-" : "+", .sign) }
            digitRow(row: rule + 1, carryRow: rule, value: q.answer, digits: finalDigits,
                     carryWidth: largestWidth, stage: 0, kind: subtract ? .borrow : .carry, carryFirst: carryFirst) { place, carry in
                if !subtract { return carryFrom(operands, place: place, carry: carry) }
                let high = placeDigit(max(q.firstNumber, q.secondNumber), place)
                let low = placeDigit(min(q.firstNumber, q.secondNumber), place)
                return high - carry < low ? 1 : 0
            }
        }
    }
}
