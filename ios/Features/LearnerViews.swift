import SwiftUI

@MainActor
struct SetupView: View {
    let model: PracticeModel
    @State private var setup: PracticeSetup
    @State private var highest: String
    @State private var result: String
    @State private var minimum: String
    @State private var error: String?

    init(model: PracticeModel) {
        self.model = model
        let saved = model.setup
        let table = model.usesTables
        _setup = State(initialValue: saved)
        _highest = State(initialValue: table ? String(saved.table.highestNumber) : saved.highestInput.map(String.init) ?? "")
        _result = State(initialValue: saved.resultLimit.map(String.init) ?? "")
        _minimum = State(initialValue: saved.minimumFactor.map(String.init) ?? "")
    }

    private var usesTables: Bool { model.usesTables }
    private var isLimitedDivision: Bool { model.separate && model.mode == .division }
    private var resultLabel: String {
        if isLimitedDivision { return "division_max_divisor" }
        return model.mode == .subtraction ? "lowest_result" : "highest_result"
    }

    var body: some View {
        PracticePage {
            Text(model.separate ? model.text(model.mode.rawValue + "_practice") : model.operationName(model.mode))
                .font(.title.bold())
                .multilineTextAlignment(.center)
                .accessibilityAddTraits(.isHeader)
            if usesTables {
                tableGrid
                NumericField(title: model.text("highest_number"), digits: $highest, identifier: "highest-number")
                errorMessage
                Toggle(model.text("ordered_numbers"), isOn: $setup.table.ordered)
                    .accessibilityIdentifier("ordered")
                if model.mode != .division {
                    let sign = model.profile.settings.signs.multiplication
                    Toggle(isOn: $setup.table.swapMultiplication) {
                        VStack(alignment: .leading) {
                            Text("3 \(sign) 6 ↔ 6 \(sign) 3").fontWeight(.semibold)
                            Text(model.text("swap_positions")).font(.subheadline)
                        }
                    }
                    .accessibilityIdentifier("swap")
                }
                Toggle(model.text("without_one_and_ten"), isOn: $setup.table.excludeOneAndTen)
                    .accessibilityIdentifier("exclude")
            } else {
                if model.separate && model.mode == .multiplication {
                    NumericField(title: model.text("multiplication_minimum_input"), digits: $minimum,
                                 identifier: "minimum-factor")
                }
                NumericField(title: model.text(isLimitedDivision ? "division_max_dividend" : "highest_input"),
                             digits: $highest, identifier: "highest-input")
                if error == "input_range_error" || error == "subtraction_input_error" { errorMessage }
                NumericField(title: model.text(resultLabel), digits: $result, identifier: "result-limit",
                             signed: model.mode == .subtraction)
                if error != "input_range_error", error != "subtraction_input_error" { errorMessage }
                if model.mode == .addition {
                    Stepper(value: Binding(get: { setup.operandCount ?? 2 }, set: { setup.operandCount = $0 }),
                            in: 2...5) {
                        HStack {
                            Text(model.text("number_of_addends"))
                            Spacer()
                            Text(String(setup.operandCount ?? 2)).monospacedDigit()
                        }
                    }
                    .accessibilityIdentifier("addend-count")
                }
                if isLimitedDivision {
                    Toggle(model.text("division_include_remainders"),
                           isOn: Binding(get: { setup.remainders ?? false }, set: { setup.remainders = $0 }))
                        .accessibilityIdentifier("allow-remainders")
                }
            }
            Toggle(model.text("auto_enter"), isOn: $setup.autoEnter)
                .accessibilityIdentifier("auto-enter")
            if !usesTables || model.mode == .multiplication {
                Toggle(model.text("detailed_mode"),
                       isOn: Binding(get: { setup.detailed ?? false }, set: { setup.detailed = $0 }))
                    .accessibilityIdentifier("detailed-mode")
                if setup.detailed == true {
                    Toggle(model.text("early_error_detection"),
                           isOn: Binding(get: { setup.earlyErrors ?? true }, set: { setup.earlyErrors = $0 }))
                        .accessibilityIdentifier("early-errors")
                    Toggle(model.text("carry_first"),
                           isOn: Binding(get: { setup.carryFirst ?? true }, set: { setup.carryFirst = $0 }))
                        .accessibilityIdentifier("carry-first")
                }
            }
            if !usesTables {
                Button(model.text("start")) { start(.arithmetic) }
                    .buttonStyle(.borderedProminent)
                    .accessibilityIdentifier("start")
            }
        }
        .onChange(of: highest) { error = nil }
        .onChange(of: result) { error = nil }
        .onChange(of: minimum) { error = nil }
        .onChange(of: setup.operandCount) { error = nil }
        .onChange(of: setup.table.excludeOneAndTen) { error = nil }
    }

    private var tableGrid: some View {
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 10), count: 3), spacing: 10) {
            ForEach(1...12, id: \.self) { number in
                tableButton(label: String(number), selection: .table(number), key: number)
                    .disabled(!model.profile.settings.availableTables(for: model.mode).contains(number))
            }
            Color.clear.accessibilityHidden(true)
            tableButton(label: "?", selection: .wildcard, key: 0)
            Color.clear.accessibilityHidden(true)
        }
    }

    private func tableButton(label: String, selection: PracticeSelection, key: Int) -> some View {
        let trophies = model.trophies(for: key)
        return Button { start(selection) } label: {
            Text(label)
                .font(.title2)
                .minimumScaleFactor(0.7)
                .frame(maxWidth: .infinity, minHeight: 54)
                .overlay(alignment: .topTrailing) {
                    if trophies > 0 {
                        Text(String(repeating: "🏆", count: trophies))
                            .font(.system(size: 10))
                            .accessibilityHidden(true)
                    }
                }
        }
        .buttonStyle(.borderedProminent)
        .accessibilityLabel(key == 0 ? model.text("wildcard") : label)
        .accessibilityValue(trophies > 0 ? "\(trophies) \(model.text("trophies"))" : "")
        .accessibilityIdentifier(key == 0 ? "wildcard" : "table-\(key)")
    }

    @ViewBuilder private var errorMessage: some View {
        if let error {
            Text(setupError(error))
                .foregroundStyle(.red)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private func setupError(_ key: String) -> String {
        let value: Int
        switch key {
        case "division_invalid_max_dividend", "division_invalid_max_divisor": value = 999_999
        case "addition_result_too_small": value = setup.operandCount ?? 2
        case "addition_result_below_minimum": value = model.profile.settings.minimumAdditionResult
        default: return model.text(key)
        }
        return String(format: model.text(key), locale: model.locale, Int32(clamping: value))
    }

    private func start(_ selection: PracticeSelection) {
        if usesTables {
            setup.table.highestNumber = Int(highest) ?? 0
        } else {
            setup.highestInput = highest.isEmpty ? nil : (Int(highest) ?? Int.max)
            setup.resultLimit = result.isEmpty ? nil : (Int(result) ?? Int.max)
            if model.separate && model.mode == .multiplication {
                setup.minimumFactor = Int(minimum)
            }
        }
        error = model.start(selection, setup: setup)
    }
}

@MainActor
struct NumericField: View {
    let title: String
    @Binding var digits: String
    let identifier: String
    var signed = false

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title).font(.headline).accessibilityHidden(true)
            TextField(title, text: Binding(
                get: { digits },
                set: {
                    let negative = signed && $0.hasPrefix("-")
                    digits = (negative ? "-" : "") + String($0.decimalDigits.prefix(24))
                }
            ))
            .textFieldStyle(.roundedBorder)
            .keyboardType(signed ? .numbersAndPunctuation : .numberPad)
            .accessibilityIdentifier(identifier)
        }
    }
}

@MainActor
struct PracticeView: View {
    let model: PracticeModel
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        GeometryReader { window in
            if let question = model.question, let session = model.session {
                PracticePage {
                    status(session, stacked: window.size.width < 360 || typeSize.isAccessibilitySize)
                    if let worksheet = model.worksheet {
                        if worksheet.simpleDivision {
                            EquationView(equation: question.expression(signs: model.profile.settings.signs))
                        }
                        WorksheetEntry(model: model, worksheet: worksheet, width: min(500, window.size.width - 40))
                            .id(model.prompt)
                    } else {
                        EquationView(equation: question.practiceExpression(signs: model.profile.settings.signs))
                        AnswerEntry(model: model, retry: false)
                            .disabled(model.shownModal != nil)
                    }
                }
            }
        }
    }

    private func status(_ session: PracticeSession, stacked: Bool) -> some View {
        let layout = stacked ? AnyLayout(VStackLayout(alignment: .leading, spacing: 4))
            : AnyLayout(HStackLayout(spacing: 12))
        return layout {
            Text("\(session.index + 1) / \(session.total)")
                .monospacedDigit()
                .accessibilityLabel(String(format: model.text("question_progress"), locale: model.locale,
                                           Int32(clamping: session.index + 1), Int32(clamping: session.total)))
                .accessibilityIdentifier("progress")
            if !stacked { Spacer(minLength: 0) }
            if let clock = model.clock.checkpoint {
                let time = PracticeClock.durationLabel(clock.seconds)
                let name = model.text(clock.kind == .timer ? "timer_accessible" : "stopwatch_accessible")
                Text("\(clock.kind.glyph) \(time)")
                    .monospacedDigit()
                    .accessibilityLabel("\(name) \(time)")
                    .accessibilityIdentifier("active-clock")
            }
            if !stacked { Spacer(minLength: 0) }
            HStack(spacing: 4) {
                if !model.leadingHint.isEmpty {
                    hintButton("%", key: "leading_digits", identifier: "leading-hint", action: model.useLeadingHint)
                }
                if model.strategyHint != nil {
                    hintButton("?", key: "strategy_hint", identifier: "strategy-hint", action: model.showHint)
                        .popover(isPresented: Binding(
                            get: { model.modal == .hint },
                            set: { if !$0, model.modal == .hint { model.dismiss() } }
                        ), arrowEdge: .top) {
                            PracticeDialog(model: model, maximumHeight: 400)
                                .interactiveDismissDisabled(model.shownModal?.dismissible == false)
                                .presentationCompactAdaptation(.sheet)
                        }
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func hintButton(_ symbol: String, key: String, identifier: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(symbol)
                .font(.title2.bold())
                .frame(minWidth: 44, minHeight: 44)
        }
        .accessibilityLabel(model.text(key))
        .accessibilityIdentifier(identifier)
    }
}

struct EquationView: View {
    let equation: String
    @ScaledMetric(relativeTo: .largeTitle) private var size = 52.0

    var body: some View {
        Text(equation)
            .font(.system(size: size, weight: .bold, design: .monospaced))
            .minimumScaleFactor(0.46)
            .multilineTextAlignment(equation.contains("\n") ? .trailing : .center)
            .accessibilityIdentifier("equation")
    }
}

@MainActor
struct AnswerEntry: View {
    let model: PracticeModel
    let retry: Bool
    @FocusState private var focused: Bool

    private var canFocus: Bool { retry ? model.shownModal == .retry : model.shownModal == nil }

    var body: some View {
        let prompt = model.prompt
        VStack(spacing: 12) {
            TextField(model.text("answer"), text: Binding(get: { model.answer }, set: model.editAnswer))
                .font(.largeTitle.bold().monospacedDigit())
                .multilineTextAlignment(.center)
                .textFieldStyle(.roundedBorder)
                .keyboardType(model.allowsSignedAnswer ? .numbersAndPunctuation : .numberPad)
                .focused($focused)
                .onSubmit { model.submit(prompt: prompt) }
                .onKeyPress(.return, phases: .down) { _ in
                    model.submit(prompt: prompt)
                    return .handled
                }
                .accessibilityIdentifier(retry ? "retry-answer" : "answer")
            if !model.answer.isEmpty, Int32(model.answer) == nil {
                Text(String(format: model.text("number_range"), locale: model.locale,
                            model.allowsSignedAnswer ? Int32.min : Int32(0), Int32.max))
                    .foregroundStyle(.red)
            }
            Button(model.text("submit")) { model.submit(prompt: prompt) }
                .buttonStyle(.borderedProminent)
                .keyboardShortcut(.defaultAction)
                .disabled(Int32(model.answer) == nil || model.storageError)
                .accessibilityIdentifier(retry ? "retry-submit" : "submit")
        }
        .task(id: canFocus) {
            guard canFocus else { return }
            // The previous sheet needs time to release its first responder.
            try? await Task.sleep(for: .milliseconds(retry ? 130 : 350))
            if !Task.isCancelled { focused = true }
        }
        .onChange(of: model.leadingHintUsed) { _, used in
            if used && canFocus { focused = true }
        }
    }
}
