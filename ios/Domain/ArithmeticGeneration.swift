import Foundation

enum ArithmeticGeneration {
    /// Generates distinct positive addend pairs. The input limit is exclusive
    /// with the result limit, matching the learner setup.
    static func addition<R: RandomNumberGenerator>(
        highestInput: Int?,
        highestResult: Int?,
        minimumResult: Int = 0,
        operandCount: Int = 2,
        count: Int = 20,
        using random: inout R
    ) -> [Calculation] {
        guard (highestInput == nil) != (highestResult == nil), count > 0, (2...5).contains(operandCount) else { return [] }
        if operandCount > 2 {
            return multiAddition(highestInput: highestInput, highestResult: highestResult, minimumResult: minimumResult,
                                 operandCount: operandCount, count: count, using: &random)
        }
        let minimumSum = max(2, minimumResult)
        if let limit = highestInput {
            guard (1...1000).contains(limit), minimumSum <= 2 * limit else { return [] }
            let firstMinimum = max(1, minimumSum - limit)
            var rows: [(first: Int, minimumSecond: Int, start: Int64, end: Int64)] = []
            var total: Int64 = 0
            for first in firstMinimum...limit {
                let second = max(1, minimumSum - first)
                let end = total + Int64(limit - second + 1)
                rows.append((first, second, total, end))
                total = end
            }
            return sampleRanks(total: total, count: count, using: &random).compactMap { rank in
                guard let row = rows.first(where: { rank < $0.end }) else { return nil }
                return Calculation(operation: .addition, firstNumber: row.first,
                                   secondNumber: row.minimumSecond + Int(rank - row.start))
            }
        }
        guard let limit = highestResult, limit >= minimumSum, limit <= Int(Int32.max) else { return [] }
        let offset = pairCount(maximumSum: minimumSum - 1)
        let total = pairCount(maximumSum: limit) - offset
        return sampleRanks(total: total, count: count, using: &random).map { rank in
            let pair = positivePair(rank: rank + offset, maximumSum: limit)
            return Calculation(operation: .addition, firstNumber: pair.first, secondNumber: pair.second)
        }
    }

    static func subtraction<R: RandomNumberGenerator>(
        highestInput: Int,
        lowestResult: Int,
        count: Int = 20,
        using random: inout R
    ) -> [Calculation] {
        guard (1...1000).contains(highestInput),
              lowestResult >= Int(Int32.min), lowestResult < highestInput, count > 0 else { return [] }
        let start = max(1, lowestResult + 1)
        let lengths = (start...highestInput).map { min(highestInput, $0 - lowestResult) }
        return sampleRanks(total: Int64(lengths.reduce(0, +)), count: count, using: &random).map { rank in
            var row = 0
            var offset = Int(rank)
            while offset >= lengths[row] {
                offset -= lengths[row]
                row += 1
            }
            return Calculation(operation: .subtraction, firstNumber: start + row, secondNumber: offset + 1)
        }
    }

    private static func multiAddition<R: RandomNumberGenerator>(
        highestInput: Int?, highestResult: Int?, minimumResult: Int, operandCount: Int, count: Int,
        using random: inout R
    ) -> [Calculation] {
        guard highestInput.map({ (1...1000).contains($0) }) ?? true,
              highestResult.map({ (1...Int(Int32.max)).contains($0) }) ?? true else { return [] }
        let maxInput = highestInput ?? highestResult ?? 0
        let maxResult = highestResult ?? maxInput * operandCount
        let minimum = max(minimumResult, operandCount)
        guard maxInput >= 1, minimum <= maxResult else { return [] }

        func limits(sum: Int, remaining: Int) -> ClosedRange<Int>? {
            let low = max(1, minimum - sum - remaining * maxInput)
            let high = min(maxInput, maxResult - sum - remaining)
            return low <= high ? low...high : nil
        }
        var rows = Set<[Int]>()
        for _ in 0..<400 where rows.count < count {
            var addends: [Int] = []
            var sum = 0
            for remaining in (0..<operandCount).reversed() {
                guard let range = limits(sum: sum, remaining: remaining) else { break }
                let n = Int.random(in: range, using: &random)
                addends.append(n)
                sum += n
            }
            if addends.count == operandCount { rows.insert(addends) }
        }
        func fill(_ prefix: [Int], sum: Int) {
            guard rows.count < count else { return }
            if prefix.count == operandCount { rows.insert(prefix); return }
            guard let range = limits(sum: sum, remaining: operandCount - prefix.count - 1) else { return }
            for n in range {
                fill(prefix + [n], sum: sum + n)
                if rows.count >= count { break }
            }
        }
        fill([], sum: 0)
        return rows.sorted(by: { $0.lexicographicallyPrecedes($1) }).shuffled(using: &random).map {
            Calculation(operation: .addition, firstNumber: $0[0], secondNumber: $0[1], addends: $0)
        }
    }

    static func limitedMultiplication<R: RandomNumberGenerator>(
        minimum: Int, highestInput: Int?, highestResult: Int?, count: Int = 20, using random: inout R
    ) -> [Calculation] {
        guard highestInput != nil || highestResult != nil,
              highestInput.map({ (1...1000).contains($0) }) ?? true,
              highestResult.map({ (0...Int(Int32.max)).contains($0) }) ?? true else { return [] }
        let maxFactor = highestInput ?? highestResult ?? 0
        let maxProduct = highestResult ?? maxFactor * maxFactor
        guard count > 0, (0...Int(Int32.max)).contains(minimum), maxFactor >= minimum,
              maxProduct >= minimum * minimum else { return [] }
        let firstLimit = min(maxFactor, Int(Double(maxProduct).squareRoot()))
        func upper(_ number: Int) -> Int { number == 0 ? maxFactor : min(maxFactor, maxProduct / number) }
        var rows = Set<[Int]>()
        for _ in 0..<400 where rows.count < count {
            let a = Int.random(in: minimum...firstLimit, using: &random)
            let b = Int.random(in: minimum...upper(a), using: &random)
            rows.insert(Bool.random(using: &random) ? [a, b] : [b, a])
        }
        if rows.count < count {
            outer: for a in minimum...firstLimit {
                for b in minimum...upper(a) {
                    rows.insert([a, b])
                    if rows.count == count { break outer }
                    rows.insert([b, a])
                    if rows.count == count { break outer }
                }
            }
        }
        return rows.sorted(by: { $0.lexicographicallyPrecedes($1) }).shuffled(using: &random).map {
            Calculation(operation: .multiplication, firstNumber: $0[0], secondNumber: $0[1])
        }
    }

    static func limitedDivision<R: RandomNumberGenerator>(
        maxDividend: Int, maxDivisor: Int, remainders: Bool, count: Int = 20,
        detailed: Bool = false, using random: inout R
    ) -> [Calculation] {
        guard count > 0, (1...999_999).contains(maxDividend), (1...999_999).contains(maxDivisor) else { return [] }
        let divisorLimit = min(maxDividend, maxDivisor)
        let skipEqual = maxDividend > 1 && !(detailed && maxDivisor > 1 && maxDividend < (remainders ? 3 : 4))
        let minimumDivisor = detailed && maxDivisor > 1 ? 2 : 1
        var valid = [Bool](repeating: false, count: maxDividend + 1)
        if minimumDivisor <= divisorLimit {
            for divisor in minimumDivisor...divisorLimit {
                let first = divisor + (skipEqual ? (remainders ? 1 : divisor) : 0)
                if !remainders || divisor == minimumDivisor {
                    for dividend in stride(from: first, through: maxDividend, by: remainders ? 1 : divisor) {
                        valid[dividend] = true
                    }
                }
            }
        }
        let dividends = (1...maxDividend).filter { valid[$0] }
        guard !dividends.isEmpty else { return [] }
        var rows = Set<[Int]>()
        for _ in 0..<400 where rows.count < count {
            let dividend = dividends.randomElement(using: &random)!
            let limit = min(maxDivisor, dividend - (skipEqual ? 1 : 0))
            let divisor: Int
            if remainders {
                divisor = Int.random(in: minimumDivisor...limit, using: &random)
            } else {
                var divisors: [Int] = []
                var candidate = 1
                while candidate <= dividend / candidate {
                    if dividend % candidate == 0 {
                        if candidate >= minimumDivisor && candidate <= limit { divisors.append(candidate) }
                        let paired = dividend / candidate
                        if paired != candidate && paired >= minimumDivisor && paired <= limit { divisors.append(paired) }
                    }
                    candidate += 1
                }
                divisor = divisors.randomElement(using: &random)!
            }
            rows.insert([divisor, dividend])
        }
        if rows.count < count {
            outer: for divisor in minimumDivisor...divisorLimit {
                let first = divisor + (skipEqual ? (remainders ? 1 : divisor) : 0)
                for dividend in stride(from: first, through: maxDividend, by: remainders ? 1 : divisor) {
                    rows.insert([divisor, dividend])
                    if rows.count == count { break outer }
                }
            }
        }
        return rows.sorted(by: { $0.lexicographicallyPrecedes($1) }).shuffled(using: &random).map {
            Calculation(operation: .division, firstNumber: $0[0], secondNumber: $0[1] / $0[0],
                        remainder: $0[1] % $0[0])
        }
    }

    private static func pairCount(maximumSum: Int) -> Int64 {
        guard maximumSum >= 2 else { return 0 }
        let n = Int64(maximumSum) - 1
        return n * (n + 1) / 2
    }

    private static func positivePair(rank: Int64, maximumSum: Int) -> (first: Int, second: Int) {
        var low = 2
        var high = maximumSum
        while low < high {
            let mid = low + (high - low) / 2
            if pairCount(maximumSum: mid) > rank {
                high = mid
            } else {
                low = mid + 1
            }
        }
        let first = Int(rank - pairCount(maximumSum: low - 1)) + 1
        return (first, low - first)
    }

    /// Selects unique ranks in a fixed number of draws without constructing the pool.
    private static func sampleRanks<R: RandomNumberGenerator>(
        total: Int64, count: Int, using random: inout R
    ) -> [Int64] {
        let size = min(total, Int64(count))
        var ranks: [Int64] = []
        var selected: Set<Int64> = []
        for last in (total - size)..<total {
            let candidate = Int64.random(in: 0...last, using: &random)
            let rank = selected.contains(candidate) ? last : candidate
            selected.insert(rank)
            ranks.append(rank)
        }
        return ranks.shuffled(using: &random)
    }
}
