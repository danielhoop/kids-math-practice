import SwiftUI

@MainActor
struct PracticeDialog: View {
    let model: PracticeModel
    var maximumHeight: CGFloat? = nil

    var body: some View {
        PracticePage(centered: true) {
            if model.storageError { StorageNotice(model: model) }
            switch model.shownModal {
            case .hint:
                if let hint = model.strategyHint {
                    ScrollViewReader { scroll in
                        ScrollView(.horizontal) {
                            Text(hint)
                                .font(.system(.body, design: .monospaced))
                                .multilineTextAlignment(.trailing)
                                .fixedSize(horizontal: true, vertical: false)
                                .accessibilityIdentifier("hint-lines")
                                .id("hint")
                        }
                        .onAppear { scroll.scrollTo("hint", anchor: .trailing) }
                    }
                }
                primary("ok", action: model.dismiss)
                    .keyboardShortcut(.escape, modifiers: [])
            case .leave:
                heading("leave_set")
                Text(model.text("leave_progress_warning"))
                DialogActions {
                    Button(action: model.leave) {
                        actionLabel("leave", icon: .exit)
                    }
                    .buttonStyle(.bordered)
                    .accessibilityIdentifier("leave-set")
                    Button(action: model.dismiss) {
                        actionLabel("continue_label", icon: .calculator)
                    }
                    .buttonStyle(.borderedProminent)
                    .keyboardShortcut(.escape, modifiers: [])
                    .accessibilityIdentifier("continue-set")
                }
            case .correction:
                if let question = model.question {
                    if let worksheet = model.worksheet, !worksheet.simpleDivision {
                        WorksheetGrid(worksheet: worksheet, width: 260) { field, _ in
                            Text(field.expected == "-" ? "−" : field.expected)
                        }
                    } else {
                        EquationView(equation: question.expression(signs: model.profile.settings.signs)
                                     + " = " + String(question.answer))
                        if model.worksheet?.simpleDivision == true {
                            Text("\(model.text("division_remainder")) \(question.remainder)")
                        }
                    }
                    primary("ok_smile", action: model.retryQuestion)
                        .accessibilityIdentifier("acknowledge-correction")
                }
            case .retry:
                if let question = model.question {
                    EquationView(equation: question.practiceExpression(signs: model.profile.settings.signs))
                    AnswerEntry(model: model, retry: true).id(model.prompt)
                }
            case .timeUp:
                VStack(spacing: 14) {
                    Text("⏱").font(.largeTitle)
                    Text("🥳").font(.largeTitle)
                }
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(model.text("time_up"))
                primary("yay", action: model.acknowledgeTimeUp)
            case .pin(let create):
                PINDialog(model: model, mode: create ? .create : .unlock)
            case .changePIN:
                PINDialog(model: model, mode: .change)
            case .clock(let kind):
                ClockDialog(model: model, kind: kind).id(kind.rawValue)
            case .replacement(let kind, let minutes):
                heading("active_clock_title")
                Text(model.text("start_new_question"))
                DialogActions {
                    Button(model.text(kind == .timer ? "start_new_timer" : "start_new_stopwatch")) {
                        model.startClock(kind, minutes: minutes)
                    }
                    .buttonStyle(.bordered)
                    primary("keep_current", action: model.dismiss)
                        .keyboardShortcut(.escape, modifiers: [])
                }
            case .history:
                HistoryView(model: model)
            case nil:
                EmptyView()
            }
        }
        .frame(idealWidth: maximumHeight == nil ? nil : 420, maxHeight: maximumHeight)
        .accessibilityIdentifier("practice-dialog")
        .multilineTextAlignment(.center)
        .background(PracticeColors.page.ignoresSafeArea())
    }

    private func heading(_ key: String) -> some View {
        Text(model.text(key)).font(.title2.bold()).accessibilityAddTraits(.isHeader)
    }

    private func primary(_ key: String, action: @escaping () -> Void) -> some View {
        Button(model.text(key), action: action).buttonStyle(.borderedProminent)
    }

    private func actionLabel(_ key: String, icon: PracticeActionIcon.Kind) -> some View {
        HStack(spacing: 8) {
            Text(model.text(key))
            PracticeActionIcon(kind: icon)
                .stroke(style: StrokeStyle(lineWidth: 1.5, lineCap: .round, lineJoin: .round))
                .frame(width: 19, height: 19)
                .accessibilityHidden(true)
        }
    }
}

struct DialogActions<Content: View>: View {
    @ViewBuilder let content: () -> Content

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: 12, content: content).fixedSize(horizontal: true, vertical: false)
            VStack(spacing: 8, content: content)
        }
    }
}

struct PracticeActionIcon: Shape {
    enum Kind { case calculator, exit }
    let kind: Kind

    func path(in rect: CGRect) -> Path {
        var path = Path()
        func point(_ x: CGFloat, _ y: CGFloat) -> CGPoint {
            CGPoint(x: rect.minX + rect.width * x / 20, y: rect.minY + rect.height * y / 20)
        }
        func line(_ x: CGFloat, _ y: CGFloat, _ toX: CGFloat, _ toY: CGFloat) {
            path.move(to: point(x, y))
            path.addLine(to: point(toX, toY))
        }
        switch kind {
        case .calculator:
            let size = CGSize(width: rect.width * 0.8, height: rect.height * 0.9)
            path.addRoundedRect(in: CGRect(origin: point(2, 1), size: size),
                                cornerSize: CGSize(width: 2, height: 2))
            line(5, 6, 15, 6)
            for x in [CGFloat(6), CGFloat(13)] {
                line(x, 10, x + 1, 10)
                line(x, 15, x + 1, 15)
            }
        case .exit:
            path.move(to: point(2, 18))
            path.addLines([point(2, 18), point(2, 2), point(11, 2), point(11, 18), point(2, 18)])
            path.addEllipse(in: CGRect(origin: point(5, 5), size: CGSize(width: 2, height: 2)))
            line(6, 8, 7, 12)
            line(6, 9, 4, 11)
            line(6, 9, 9, 10)
            line(7, 12, 5, 16)
            line(7, 12, 9, 15)
            line(12, 10, 19, 10)
            line(16, 7, 19, 10)
            line(16, 13, 19, 10)
        }
        return path
    }
}

@MainActor
private struct PINDialog: View {
    enum Mode { case unlock, create, change }
    private enum Field: Hashable { case pin, confirmation }

    let model: PracticeModel
    let mode: Mode
    @State private var pin = ""
    @State private var confirmation = ""
    @State private var error: String?
    @FocusState private var field: Field?

    var body: some View {
        Text(model.text(mode == .change ? "change_pin" : mode == .create ? "create_settings_pin" : "settings_pin"))
            .font(.title2.bold())
            .accessibilityAddTraits(.isHeader)
        SecureField(model.text(mode == .unlock ? "enter_pin" : "pin"), text: digitBinding($pin))
            .textFieldStyle(.roundedBorder)
            .keyboardType(.numberPad)
            .focused($field, equals: .pin)
            .accessibilityIdentifier("pin")
            .onSubmit {
                if mode == .unlock { submit() }
                else { field = .confirmation }
            }
        if mode != .unlock {
            SecureField(model.text("repeat_pin"), text: digitBinding($confirmation))
                .textFieldStyle(.roundedBorder)
                .keyboardType(.numberPad)
                .focused($field, equals: .confirmation)
                .accessibilityIdentifier("confirm-pin")
                .onSubmit(submit)
        }
        if let error { Text(model.text(error)).foregroundStyle(.red) }
        DialogActions {
            Button(model.text("cancel"), action: model.dismiss)
                .buttonStyle(.bordered)
                .keyboardShortcut(.escape, modifiers: [])
            Button(model.text("continue_label"), action: submit)
                .buttonStyle(.borderedProminent)
                .keyboardShortcut(.defaultAction)
                .accessibilityIdentifier("submit-pin")
        }
        .task {
            try? await Task.sleep(for: .milliseconds(300))
            if !Task.isCancelled { field = .pin }
        }
        .onChange(of: pin) { _, pin in
            error = nil
            if mode == .unlock, !pin.isEmpty { _ = model.unlock(pin: pin, confirmation: "", create: false) }
        }
        .onChange(of: confirmation) { error = nil }
    }

    private func digitBinding(_ value: Binding<String>) -> Binding<String> {
        Binding(get: { value.wrappedValue }, set: { value.wrappedValue = $0.decimalDigits })
    }

    private func submit() {
        if pin.isEmpty {
            error = "enter_pin_error"
        } else if mode == .change {
            error = model.changePIN(pin, confirmation: confirmation)
        } else {
            error = model.unlock(pin: pin, confirmation: confirmation, create: mode == .create)
        }
    }
}

@MainActor
private struct ClockDialog: View {
    let model: PracticeModel
    let kind: ClockKind
    @State private var minutes: String
    @State private var invalid = false

    init(model: PracticeModel, kind: ClockKind) {
        self.model = model
        self.kind = kind
        _minutes = State(initialValue: String(model.profile.timerMinutes))
    }

    var body: some View {
        DialogActions {
            Text(model.text(kind == .timer ? "practice_timer" : "stopwatch_button"))
                .font(.title2.bold())
                .accessibilityAddTraits(.isHeader)
            Button(model.text("history"), action: model.showHistory)
                .buttonStyle(.bordered)
                .accessibilityIdentifier("history")
        }
        if kind == .timer {
            NumericField(title: model.text("minutes"), digits: $minutes, identifier: "timer-minutes")
                .onChange(of: minutes) { invalid = false }
            if invalid { Text(model.text("timer_minutes_error")).foregroundStyle(.red) }
        } else {
            let elapsed = model.clock.checkpoint?.kind == .stopwatch ? model.clock.checkpoint?.seconds ?? 0 : 0
            Text(PracticeClock.durationLabel(elapsed)).font(.title.monospacedDigit())
        }
        DialogActions {
            if kind == .stopwatch, model.clock.checkpoint?.kind == .stopwatch {
                Button(model.text("stop_stopwatch"), action: model.stopStopwatch)
                    .buttonStyle(.bordered)
            } else {
                Button(model.text("cancel"), action: model.dismiss)
                    .buttonStyle(.bordered)
                    .keyboardShortcut(.escape, modifiers: [])
            }
            Button(model.text(kind == .timer ? "start_timer" : "start_new_stopwatch")) {
                if kind == .stopwatch {
                    model.requestClock(kind, minutes: 0)
                } else if let minutes = Int(minutes), (1...1440).contains(minutes) {
                    model.requestClock(kind, minutes: minutes)
                } else {
                    invalid = true
                }
            }
            .buttonStyle(.borderedProminent)
            .accessibilityIdentifier("start-clock")
        }
    }
}

@MainActor
private struct HistoryView: View {
    let model: PracticeModel

    var body: some View {
        Text(model.text("timer_history")).font(.title2.bold()).accessibilityAddTraits(.isHeader)
        let history = model.history
        if history.isEmpty {
            Text(model.text("no_finished_timers"))
        } else {
            LazyVStack(spacing: 12) {
                ForEach(history) { entry in
                    DialogActions {
                        Text(entry.finished.formatted(
                            .dateTime.weekday(.abbreviated).day().month().year().hour().minute().locale(model.locale)
                        ))
                        Text(PracticeClock.durationLabel(Int(entry.elapsed.rounded(.up)))).monospacedDigit()
                        Text("\(entry.correct)/\(entry.total)").monospacedDigit()
                        if entry.trophies > 0 {
                            Text(String(repeating: "🏆", count: entry.trophies))
                                .accessibilityLabel("\(entry.trophies) \(model.text("trophies"))")
                        }
                    }
                    .accessibilityElement(children: .combine)
                }
            }
            .accessibilityIdentifier("history-entries")
        }
        Button(model.text("close"), action: model.dismiss)
            .buttonStyle(.borderedProminent)
            .keyboardShortcut(.escape, modifiers: [])
    }
}
