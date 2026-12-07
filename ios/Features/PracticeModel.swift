import Foundation
import Observation

@MainActor
@Observable
final class PracticeModel {
    enum Route { case home, setup, practice, results, educator }
    enum Modal: Equatable {
        case hint, leave, correction, retry, timeUp
        case pin(create: Bool), changePIN
        case clock(ClockKind), replacement(ClockKind, Int), history

        var dismissible: Bool {
            switch self {
            case .correction, .retry, .timeUp: return false
            default: return true
            }
        }
    }

    struct AutoSubmission: Equatable {
        let prompt: Int
        let answer: String
    }

    private(set) var route: Route = .home
    private(set) var mode: MathOperation = .multiplication
    private(set) var separate = false
    private(set) var profile: LearnerProfile
    private(set) var clock: PracticeClock
    private(set) var session: PracticeSession?
    private(set) var active = false
    private(set) var answer = ""
    private(set) var prompt = 0
    private(set) var leadingHintUsed = false
    private(set) var feedback = 0
    private(set) var storageError = false
    private(set) var modal: Modal?
    private var worksheetRetry = false
    private var historyRequested = false
    private let pinStore: PINStore
    private let store: LearnerStore
    private let now: () -> TimeInterval
    private let wallTime: () -> Date
    private var random = SystemRandomNumberGenerator()
    private var lastSavedElapsed: TimeInterval = 0

    init(store: LearnerStore, now: (() -> TimeInterval)? = nil, wallTime: @escaping () -> Date = Date.init) {
        self.store = store
        profile = store.initialProfile
        pinStore = PINStore(profileID: store.initialProfile.id)
        clock = PracticeClock(checkpoint: store.initialProfile.clock)
        lastSavedElapsed = store.initialProfile.clock?.elapsed ?? 0
        self.wallTime = wallTime
        if let now {
            self.now = now
        } else {
            let clock = ContinuousClock()
            let origin = clock.now
            self.now = {
                let elapsed = origin.duration(to: clock.now).components
                return Double(elapsed.seconds) + Double(elapsed.attoseconds) / 1e18
            }
        }
    }

    var language: String { profile.settings.language ?? AppLanguage.preferred() }
    var locale: Locale { AppLanguage.locale(for: language) }
    var question: Calculation? { session?.question }
    var setup: PracticeSetup {
        if !separate { return profile.setups[mode] ?? PracticeSetup() }
        if let saved = profile.separateSetups?[mode] { return saved }
        var defaults = PracticeSetup()
        if mode == .division {
            defaults.highestInput = 999
            defaults.resultLimit = 9
            defaults.detailed = true
        } else {
            defaults.minimumFactor = 1
        }
        return defaults
    }

    var usesTables: Bool { !separate && mode != .addition && mode != .subtraction }
    var usesWorksheet: Bool { setup.detailed == true || (separate && mode == .division && setup.remainders == true) }
    var worksheetAutoEnter: Bool { session?.autoEnter == true && mode != .subtraction }
    var worksheetEnabled: Bool { active && !storageError && route == .practice && shownModal == nil }
    var allowsSignedAnswer: Bool { mode == .subtraction && (setup.resultLimit ?? 0) < 0 }

    var worksheet: Worksheet? {
        guard usesWorksheet, let question else { return nil }
        let maximum: Int
        switch mode {
        case .addition: maximum = setup.resultLimit ?? (setup.highestInput ?? 1) * (setup.operandCount ?? 2)
        case .subtraction: maximum = setup.highestInput ?? 1
        case .multiplication:
            let inputSquare = setup.highestInput.map { $0 * $0 }
            if separate {
                maximum = min(setup.resultLimit ?? Int.max, inputSquare ?? Int.max)
            } else {
                let base = session?.selection.scoreKey ?? 0
                maximum = setup.table.highestNumber * (base > 0 ? base : 12)
            }
        default: maximum = 0
        }
        return Worksheet(question: question, signs: profile.settings.signs, resultColumns: String(maximum).count,
                         automatic: worksheetAutoEnter, simpleDivision: mode == .division && setup.detailed != true,
                         carryFirst: setup.carryFirst ?? true)
    }
    var shownModal: Modal? {
        profile.timeUpPending && (route == .practice || route == .results) ? .timeUp : modal
    }
    var history: [ClockHistoryEntry] {
        profile.history.sorted {
            $0.finished == $1.finished ? $0.id.uuidString < $1.id.uuidString : $0.finished > $1.finished
        }
    }

    func text(_ key: String) -> String {
        AppLanguage.bundle(for: language).localizedString(forKey: key, value: nil, table: nil)
    }

    func operationName(_ operation: MathOperation) -> String {
        text(operation == .mixed ? "mixed_setup_title" : operation.rawValue)
    }

    var strategyHint: String? {
        guard !(separate && mode == .division), let question,
              !profile.settings.disabledStrategyHints.contains(question.operation) else { return nil }
        return question.strategyHint(signs: profile.settings.signs)
    }

    var leadingHint: String {
        guard let question, !leadingHintUsed,
              !profile.settings.disabledLeadingHints.contains(question.operation) else { return "" }
        return question.leadingDigitsHint
    }

    var autoSubmission: AutoSubmission? {
        guard !usesWorksheet, active, !storageError, route == .practice, shownModal == nil || shownModal == .retry,
              let question, session?.autoEnter == true, Int32(answer) != nil,
              answer.decimalDigits.count == String(abs(question.answer)).count else { return nil }
        return AutoSubmission(prompt: prompt, answer: answer)
    }

    func choose(_ operation: MathOperation, separate: Bool = false) {
        mode = operation
        self.separate = separate
        route = .setup
    }

    func back() {
        guard shownModal == nil else { return }
        switch route {
        case .setup, .educator: route = .home
        case .practice: modal = .leave
        case .results: route = .setup
        case .home: break
        }
    }

    func trophies(for table: Int) -> Int {
        PracticeSession.trophies(for: profile.scores[mode]?[table])
    }

    /// Returns a localized message key when the setup cannot be used.
    func start(_ selection: PracticeSelection, setup: PracticeSetup) -> String? {
        let settings = profile.settings
        let available = settings.availableTables(for: mode)
        var setup = setup
        if mode == .division { setup.table.swapMultiplication = false }
        let questions: [Calculation]
        if selection == .arithmetic {
            switch mode {
            case .addition:
                if setup.highestInput == nil && setup.resultLimit == nil { return "addition_missing_limit" }
                if setup.highestInput != nil && setup.resultLimit != nil { return "addition_both_limits" }
                let count = setup.operandCount ?? 2
                if let input = setup.highestInput, !(1...1000).contains(input) { return "input_range_error" }
                if let result = setup.resultLimit {
                    if !(1...Int(Int32.max)).contains(result) { return "addition_result_error" }
                    if result < count { return "addition_result_too_small" }
                    if result < settings.minimumAdditionResult { return "addition_result_below_minimum" }
                }
                if let input = setup.highestInput, input * count < settings.minimumAdditionResult {
                    return "addition_minimum_exceeds_sum"
                }
                questions = ArithmeticGeneration.addition(
                    highestInput: setup.highestInput, highestResult: setup.resultLimit,
                    minimumResult: settings.minimumAdditionResult, operandCount: count, using: &random
                )
            case .subtraction:
                guard let input = setup.highestInput, (1...1000).contains(input) else { return "input_range_error" }
                guard let result = setup.resultLimit, result >= Int(Int32.min), result <= Int(Int32.max) else {
                    return "subtraction_invalid_lowest_result"
                }
                guard result < input else { return "subtraction_lowest_above_input" }
                guard input >= (settings.minimumSubtractionInput ?? 0) else { return "subtraction_input_error" }
                guard result <= (settings.maximumSubtractionResult ?? 1000) else { return "subtraction_result_error" }
                questions = ArithmeticGeneration.subtraction(highestInput: input, lowestResult: result, using: &random)
            case .multiplication where separate:
                guard let minimum = setup.minimumFactor, (0...Int(Int32.max)).contains(minimum) else {
                    return "multiplication_invalid_minimum"
                }
                if let limit = setup.highestInput, !(1...1000).contains(limit) { return "multiplication_invalid_maximum_input" }
                if let limit = setup.resultLimit, !(0...Int(Int32.max)).contains(limit) { return "multiplication_invalid_maximum_result" }
                if setup.highestInput == nil && setup.resultLimit == nil { return "multiplication_missing_maximum" }
                if let limit = setup.highestInput, minimum > limit { return "multiplication_minimum_above_maximum" }
                if let limit = setup.resultLimit, minimum * minimum > limit { return "multiplication_product_above_result" }
                questions = ArithmeticGeneration.limitedMultiplication(
                    minimum: minimum, highestInput: setup.highestInput, highestResult: setup.resultLimit, using: &random)
            case .division where separate:
                guard let dividend = setup.highestInput, (1...999_999).contains(dividend) else {
                    return "division_invalid_max_dividend"
                }
                guard let divisor = setup.resultLimit, (1...999_999).contains(divisor) else {
                    return "division_invalid_max_divisor"
                }
                questions = ArithmeticGeneration.limitedDivision(
                    maxDividend: dividend, maxDivisor: divisor, remainders: setup.remainders == true,
                    detailed: setup.detailed == true, using: &random)
            default: return "no_questions"
            }
        } else {
            guard (1...1000).contains(setup.table.highestNumber) else { return "input_range_error" }
            guard !setup.table.excludeOneAndTen || setup.table.highestNumber >= 3 else { return "exclusion_error" }
            switch selection {
            case .table(let base):
                guard available.contains(base) else { return "no_questions" }
                questions = TableGeneration.firstHalf(mode: mode, base: base, configuration: setup.table, using: &random)
            case .wildcard:
                questions = TableGeneration.wildcard(mode: mode, availableBases: available,
                                                     configuration: setup.table, using: &random)
            case .arithmetic: return "no_questions"
            }
        }
        guard !questions.isEmpty else { return "no_questions" }
        var updated = profile
        if separate { updated.separateSetups = (updated.separateSetups ?? [:]).merging([mode: setup]) { _, new in new } }
        else { updated.setups[mode] = setup }
        commit(updated)
        session = PracticeSession(mode: mode, selection: selection, configuration: setup.table,
                                  availableBases: available, repetitions: settings.repetitions, mixCorrectReview: settings.mixCorrectReview ?? true,
                                  autoEnter: setup.autoEnter, questions: questions)
        worksheetRetry = false
        newPrompt()
        route = .practice
        return nil
    }

    func editAnswer(_ input: String) {
        guard active, route == .practice, shownModal == nil || shownModal == .retry else { return }
        let digits = String(input.decimalDigits.prefix(32))
        clock.recordInput(at: now(), submitted: false)
        finishExpiredClock()
        answer = allowsSignedAnswer && input.hasPrefix("-") ? "-" + digits : digits
    }

    func submit(prompt expectedPrompt: Int) {
        guard let question, let submitted = Int32(answer) else { return }
        grade(Int(submitted) == question.answer, prompt: expectedPrompt)
    }

    func worksheetDigitEntered() {
        guard worksheetEnabled else { return }
        clock.recordInput(at: now(), submitted: false)
        finishExpiredClock()
    }

    func submitWorksheet(correct: Bool, prompt expectedPrompt: Int) {
        guard usesWorksheet, worksheetEnabled else { return }
        grade(correct, prompt: expectedPrompt)
    }

    private func grade(_ correct: Bool, prompt expectedPrompt: Int) {
        guard active, !storageError, route == .practice, expectedPrompt == prompt,
              shownModal == nil || shownModal == .retry,
              question != nil else { return }
        let retry = modal == .retry || worksheetRetry
        clock.recordInput(at: now(), submitted: true, correct: retry ? nil : correct)
        finishExpiredClock()
        if correct {
            worksheetRetry = false
            feedback += 1
            modal = nil
            session?.advance(using: &random)
            if session?.question == nil { finishPractice() }
        } else {
            if !retry { session?.recordMistake() }
            modal = .correction
        }
        newPrompt()
    }

    func useLeadingHint() {
        guard shownModal == nil, !leadingHint.isEmpty else { return }
        answer = leadingHint
        leadingHintUsed = true
    }

    func showHint() {
        if shownModal == nil, strategyHint != nil { modal = .hint }
    }

    func retryQuestion() {
        guard shownModal == .correction else { return }
        newPrompt()
        if usesWorksheet {
            worksheetRetry = true
            modal = nil
        } else {
            modal = .retry
        }
    }

    func leave() {
        guard shownModal == .leave else { return }
        pauseClock()
        // Expiry may have taken precedence while the confirmation was open.
        guard shownModal != .timeUp else { return }
        modal = nil
        session = nil
        route = .setup
    }

    func dismiss() {
        if shownModal?.dismissible == true { modal = nil }
    }

    private func newPrompt() {
        prompt += 1
        answer = ""
        leadingHintUsed = false
    }

    private func finishPractice() {
        if let session, let key = session.selection.scoreKey {
            profile.scores[session.mode, default: [:]][key] = session.mistakes
        }
        route = .results
        pauseClock()
    }

    func openEducator() -> String? {
        do {
            modal = .pin(create: try pinStore.read() == nil)
            return nil
        } catch {
            return "pin_store_error"
        }
    }

    func unlock(pin: String, confirmation: String, create: Bool) -> String? {
        guard shownModal == .pin(create: create) else { return "pin_store_error" }
        do {
            if let current = try pinStore.read() {
                guard !create, pin == current else { return "incorrect_pin" }
            } else {
                guard create else { return "pin_store_error" }
                if let error = savePIN(pin, confirmation: confirmation) { return error }
            }
            modal = nil
            route = .educator
            return nil
        } catch {
            return "pin_store_error"
        }
    }

    func showChangePIN() {
        if route == .educator, shownModal == nil { modal = .changePIN }
    }

    func changePIN(_ pin: String, confirmation: String) -> String? {
        guard route == .educator, shownModal == .changePIN else { return "pin_store_error" }
        let error = savePIN(pin, confirmation: confirmation)
        if error == nil { modal = nil }
        return error
    }

    private func savePIN(_ pin: String, confirmation: String) -> String? {
        guard !pin.isEmpty, pin == pin.decimalDigits else { return "enter_pin_error" }
        guard pin == confirmation else { return "pins_do_not_match" }
        do {
            try pinStore.write(pin)
            return nil
        } catch {
            return "pin_store_error"
        }
    }

    func updateSettings(_ change: (inout EducatorSettings) -> Void) {
        guard route == .educator else { return }
        var updated = profile
        change(&updated.settings)
        commit(updated)
    }

    func showClock(_ kind: ClockKind) { modal = .clock(kind) }
    func showHistory() {
        guard case .clock = modal else { return }
        historyRequested = true
        modal = nil
    }

    func mainSheetDidDismiss() {
        guard historyRequested else { return }
        historyRequested = false
        if route == .home, modal == nil { modal = .history }
    }

    func requestClock(_ kind: ClockKind, minutes: Int) {
        if clock.checkpoint != nil {
            modal = .replacement(kind, minutes)
        } else {
            startClock(kind, minutes: minutes)
        }
    }

    func startClock(_ kind: ClockKind, minutes: Int) {
        guard kind == .stopwatch || (1...1440).contains(minutes) else { return }
        var updated = profile
        var candidate = clock
        candidate.pause(at: now())
        if let previous = candidate.takeCheckpoint() { settle(previous, into: &updated) }
        let checkpoint = ClockCheckpoint(kind: kind, limit: kind == .timer ? Double(minutes) * 60 : 0)
        if kind == .timer { updated.timerMinutes = minutes }
        updated.clock = checkpoint
        clock = PracticeClock(checkpoint: checkpoint)
        lastSavedElapsed = 0
        modal = nil
        commit(updated)
    }

    func stopStopwatch() {
        guard clock.checkpoint?.kind == .stopwatch else { return }
        var updated = profile
        var candidate = clock
        candidate.pause(at: now())
        if let previous = candidate.takeCheckpoint() { settle(previous, into: &updated) }
        updated.clock = nil
        clock = candidate
        modal = nil
        commit(updated)
    }

    func acknowledgeTimeUp() {
        if profile.timeUpPending {
            var updated = profile
            updated.timeUpPending = false
            if modal == .hint { modal = nil }
            commit(updated)
        }
    }

    func setActive(_ active: Bool) {
        guard self.active != active else { return }
        self.active = active
        if !active { pauseClock() }
    }

    func tick() {
        guard active, clock.isTracking else { return }
        clock.tick(at: now())
        finishExpiredClock()
        if let elapsed = clock.checkpoint?.elapsed, elapsed != lastSavedElapsed,
           elapsed - lastSavedElapsed >= 10 || !clock.isTracking {
            checkpoint()
        }
    }

    private func pauseClock() {
        clock.pause(at: now())
        finishExpiredClock()
        checkpoint()
    }

    private func finishExpiredClock() {
        guard clock.checkpoint?.expired == true, let finished = clock.takeCheckpoint() else { return }
        settle(finished, into: &profile)
        checkpoint()
    }

    private func settle(_ finished: ClockCheckpoint, into profile: inout LearnerProfile) {
        if finished.expired { profile.timeUpPending = true }
        if (finished.expired || finished.elapsed > 1),
           !profile.history.contains(where: { $0.id == finished.id }) {
            profile.history.append(ClockHistoryEntry(finished, finished: wallTime()))
        }
    }

    func retrySaving() { checkpoint() }

    private func checkpoint() {
        profile.clock = clock.checkpoint
        if commit(profile) { lastSavedElapsed = clock.checkpoint?.elapsed ?? 0 }
    }

    @discardableResult
    private func commit(_ updated: LearnerProfile) -> Bool {
        // Keep a failed write available for retry as part of the latest profile.
        profile = updated
        do {
            try store.save(updated)
            storageError = false
            return true
        } catch {
            storageError = true
            return false
        }
    }
}
