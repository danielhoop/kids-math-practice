import Foundation

struct TableConfiguration: Codable, Equatable {
    var highestNumber = 10
    var ordered = false
    var excludeOneAndTen = true
    var swapMultiplication = true

    var eligibleNumbers: [Int] {
        guard (1...1000).contains(highestNumber),
              !excludeOneAndTen || highestNumber >= 3 else { return [] }
        return (1...highestNumber).filter { !excludeOneAndTen || ($0 != 1 && $0 != 10) }
    }
}

enum TableGeneration {
    struct Key: Hashable {
        let operation: MathOperation
        let first: Int
        let second: Int

        init(_ calculation: Calculation) {
            operation = calculation.operation
            if operation == .multiplication {
                first = min(calculation.firstNumber, calculation.secondNumber)
                second = max(calculation.firstNumber, calculation.secondNumber)
            } else {
                first = calculation.firstNumber
                second = calculation.secondNumber
            }
        }
    }

    /// Generates the first half for a fixed table. Mixed mode samples distinct
    /// operation/operand pairs, while the other modes use every eligible operand.
    static func firstHalf<R: RandomNumberGenerator>(
        mode: MathOperation,
        base: Int,
        configuration: TableConfiguration,
        using random: inout R
    ) -> [Calculation] {
        guard (1...12).contains(base),
              mode == .multiplication || mode == .division || mode == .mixed else {
            return []
        }

        let numbers = configuration.eligibleNumbers
        guard !numbers.isEmpty else { return [] }
        var pairs: [(MathOperation, Int)]
        if mode == .mixed {
            pairs = numbers.flatMap { [(.multiplication, $0), (.division, $0)] }
            pairs.shuffle(using: &random)
            pairs = Array(pairs.prefix(10))
        } else {
            pairs = numbers.map { (mode, $0) }
            if !configuration.ordered {
                pairs.shuffle(using: &random)
            }
        }
        return pairs.map { pair in
            let (operation, number) = pair
            let swap = operation == .multiplication
                && configuration.swapMultiplication
                && Bool.random(using: &random)
            return Calculation(operation: operation, firstNumber: base, secondNumber: number, swapRoles: swap)
        }
    }

    static func wildcard<R: RandomNumberGenerator>(
        mode: MathOperation,
        availableBases: Set<Int>,
        configuration: TableConfiguration,
        secondNumbers: [Int]? = nil,
        excluding: Set<Key> = [],
        count: Int = 10,
        using random: inout R
    ) -> [Calculation] {
        guard mode == .multiplication || mode == .division || mode == .mixed,
              count > 0 else { return [] }
        let numbers = configuration.eligibleNumbers
        let bases = numbers.filter { $0 <= 12 && availableBases.contains($0) }
        let operations: [MathOperation] = mode == .mixed ? [.multiplication, .division] : [mode]
        var candidates: [Calculation] = []
        for base in bases {
            for number in secondNumbers ?? numbers {
                for operation in operations {
                    candidates.append(Calculation(operation: operation, firstNumber: base, secondNumber: number))
                }
            }
        }
        candidates.shuffle(using: &random)
        var seen = excluding
        var result: [Calculation] = []
        for calculation in candidates where seen.insert(Key(calculation)).inserted {
            let swap = calculation.operation == .multiplication
                && configuration.swapMultiplication
                && Bool.random(using: &random)
            result.append(Calculation(operation: calculation.operation, firstNumber: calculation.firstNumber,
                                      secondNumber: calculation.secondNumber, swapRoles: swap))
            if result.count == count { break }
        }
        return result
    }

    /// Builds the review operand plan. A singleton pool can repeat its only value.
    static func reviewNumbers<R: RandomNumberGenerator>(
        configuration: TableConfiguration,
        wrongNumbers: Set<Int>,
        previous: Int?,
        repetitions: Int = 3,
        count: Int? = nil,
        using random: inout R
    ) -> [Int] {
        let allowed = configuration.eligibleNumbers
        guard !allowed.isEmpty, (0...5).contains(repetitions) else { return [] }
        let wrong = allowed.filter { wrongNumbers.contains($0) }
        let size = count ?? (wrong.isEmpty ? allowed.count : configuration.highestNumber)
        guard size > 0 else { return [] }
        if allowed.count == 1 { return Array(repeating: allowed[0], count: size) }
        let safeRepeat = min(repetitions, (size + 1) / 2)
        if configuration.ordered && (safeRepeat == 0 || wrong.isEmpty) {
            return (0..<size).map { allowed[$0 % allowed.count] }
        }

        let prioritized = Array((configuration.ordered ? wrong : wrong.shuffled(using: &random))
            .prefix(safeRepeat == 0 ? 0 : size / safeRepeat))
        var pool = prioritized.flatMap { Array(repeating: $0, count: safeRepeat) }
        let others = allowed.filter { !prioritized.contains($0) }
        let fillers = others.isEmpty ? allowed : others
        while pool.count < size {
            let batch = configuration.ordered ? fillers : fillers.shuffled(using: &random)
            pool.append(contentsOf: batch.prefix(size - pool.count))
        }

        var counts: [Int: Int] = [:]
        for number in pool { counts[number, default: 0] += 1 }
        var result: [Int] = []
        var last = previous
        while result.count < size {
            let candidates = counts.keys.filter { $0 != last && counts[$0, default: 0] > 0 }.sorted()
            guard let highest = candidates.map({ counts[$0, default: 0] }).max() else {
                // Use the available numbers when the requested counts cannot
                // satisfy the cross-round and adjacency constraints.
                let first = allowed.filter { $0 != previous }.randomElement(using: &random)!
                let cycle = [first] + allowed.filter { $0 != first }.shuffled(using: &random)
                return (0..<size).map { cycle[$0 % cycle.count] }
            }
            let choices = candidates.filter { counts[$0] == highest }
            let next = configuration.ordered ? choices[0] : choices.randomElement(using: &random)!
            result.append(next)
            counts[next, default: 0] -= 1
            last = next
        }
        return result
    }
}
