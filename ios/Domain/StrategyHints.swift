extension Calculation {
    func strategyHint(signs: DisplaySigns) -> String? {
        let separator = ["", "----------------", ""]
        if operation == .division {
            let anchor = [4: 5, 6: 5, 7: 5, 8: 10, 9: 10][secondNumber]
            let dividend = firstNumber * secondNumber
            let width = String(max(dividend, anchor ?? 0)).count
            let blank = String(repeating: "_", count: width)
            func number(_ value: Int) -> String { aligned(value, width: width) }
            let inverse = "\(number(firstNumber)) \(signs.multiplication) \(blank) = \(number(dividend))"
            guard let anchor else { return inverse }
            let difference = secondNumber - anchor
            let step = difference > 0 ? " + \(number(1))" : " - \(number(1))"
            return ([inverse] + separator + [
                "\(number(anchor * firstNumber)) \(signs.division) \(number(firstNumber)) = \(number(anchor))",
                "\(number(anchor))\(String(repeating: step, count: abs(difference))) = \(blank)"
            ]).joined(separator: "\n")
        }
        guard operation == .multiplication else { return nil }
        let factors = [firstNumber, secondNumber]
        let priority = [2, 6, 4, 9, 7, 3, 8]
        let suppressed = factors.contains(5) ? [4, 6, 7, 8] : []
        var approaches = priority.filter { factors.contains($0) && !suppressed.contains($0) }
            .map { target in
                multiplicationHint(target: target, other: factors.first { $0 != target } ?? target, signs: signs)
            }
        if factors.contains(5) {
            let other = factors.first { $0 != 5 } ?? 5
            if [3, 5, 7, 9].contains(other) {
                let product = (other - 1) * 5
                let width = String(product + 5).count
                func number(_ value: Int) -> String { aligned(value, width: width) }
                approaches.append([
                    "\(number(other - 1)) \(signs.multiplication) \(number(5)) = \(number(product))",
                    "\(number(product)) + \(number(5)) = \(number(product + 5))"
                ])
            }
        }
        guard !approaches.isEmpty else { return nil }
        return approaches.joined(separator: separator).joined(separator: "\n")
    }

    private func multiplicationHint(target: Int, other: Int, signs: DisplaySigns) -> [String] {
        let anchor = target < 8 ? 5 : 10
        let width = String(max(target * other, target <= 3 ? 0 : anchor * other)).count
        let blank = String(repeating: "_", count: width)
        func number(_ value: Int) -> String { aligned(value, width: width) }
        if target <= 3 {
            let terms = Array(repeating: number(other), count: target).joined(separator: " + ")
            return ["\(terms) = \(blank)"]
        }
        let step = target > anchor ? " + \(number(other))" : " - \(number(other))"
        return [
            "\(anchor) \(signs.multiplication) \(number(other)) = \(number(anchor * other))",
            "\(number(anchor * other))\(String(repeating: step, count: abs(target - anchor))) = \(blank)"
        ]
    }

    private func aligned(_ value: Int, width: Int) -> String {
        let digits = String(value)
        return String(repeating: " ", count: max(0, width - digits.count)) + digits
    }
}
