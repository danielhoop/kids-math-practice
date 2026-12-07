import Foundation

enum ClockKind: String, Codable {
    case timer, stopwatch

    var glyph: String { self == .timer ? "⏱" : "⏲" }
}

struct ClockCheckpoint: Codable, Identifiable {
    var id = UUID()
    let kind: ClockKind
    let limit: TimeInterval
    var elapsed: TimeInterval = 0
    var correct = 0
    var total = 0

    var expired: Bool { kind == .timer && elapsed >= limit }
    var seconds: Int {
        if kind == .timer {
            return Int(max(0, limit - elapsed).rounded(.up))
        }
        return Int(elapsed.rounded(.down))
    }
}

struct ClockHistoryEntry: Codable, Identifiable {
    let id: UUID
    let finished: Date
    let elapsed: TimeInterval
    let correct: Int
    let total: Int

    init(_ checkpoint: ClockCheckpoint, finished: Date) {
        id = checkpoint.id
        self.finished = finished
        elapsed = checkpoint.elapsed
        correct = checkpoint.correct
        total = checkpoint.total
    }

    var trophies: Int {
        guard total > 0 else { return 0 }
        let accuracy = Double(correct) / Double(total)
        if accuracy >= 0.98 { return 3 }
        if accuracy >= 0.95 { return 2 }
        return accuracy >= 0.90 ? 1 : 0
    }
}

struct PracticeClock {
    var checkpoint: ClockCheckpoint?
    private var lastTick: TimeInterval?
    private var deadline: TimeInterval?
    private static let activityWindow: TimeInterval = 30

    init(checkpoint: ClockCheckpoint?) {
        self.checkpoint = checkpoint
    }

    var isTracking: Bool { deadline != nil }

    mutating func tick(at now: TimeInterval) {
        guard let lastTick, let deadline, let checkpoint else { return }
        let active = max(0, min(now, deadline) - lastTick)
        let remaining = checkpoint.kind == .timer ? checkpoint.limit - checkpoint.elapsed : active
        self.checkpoint?.elapsed += min(active, max(0, remaining))
        if now >= deadline || self.checkpoint?.expired == true {
            self.lastTick = nil
            self.deadline = nil
        } else {
            self.lastTick = now
        }
    }

    mutating func recordInput(at now: TimeInterval, submitted: Bool, correct: Bool? = nil) {
        tick(at: now)
        guard let checkpoint, !checkpoint.expired else { return }
        if let correct {
            self.checkpoint?.total += 1
            if correct { self.checkpoint?.correct += 1 }
        }
        lastTick = now
        deadline = now + Self.activityWindow
    }

    mutating func pause(at now: TimeInterval) {
        tick(at: now)
        lastTick = nil
        deadline = nil
    }

    mutating func takeCheckpoint() -> ClockCheckpoint? {
        defer {
            checkpoint = nil
            lastTick = nil
            deadline = nil
        }
        return checkpoint
    }

    static func durationLabel(_ seconds: Int) -> String {
        String(format: "%d:%02d", seconds / 60, seconds % 60)
    }
}
