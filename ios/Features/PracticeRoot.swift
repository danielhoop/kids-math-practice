import SwiftUI
import UIKit

enum PracticeColors {
    static let page = Color(red: 212 / 255, green: 212 / 255, blue: 212 / 255)
    static let accent = Color(red: 99 / 255, green: 82 / 255, blue: 199 / 255)
    static let correct = Color(red: 184 / 255, green: 230 / 255, blue: 192 / 255)
    static let wrong = Color(red: 242 / 255, green: 184 / 255, blue: 181 / 255)
}

@MainActor
struct PracticeRoot: View {
    let model: PracticeModel
    @Environment(\.scenePhase) private var scenePhase
    @State private var showSuccess = false
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var usesMainSheet: Bool {
        model.shownModal != nil && model.modal != .hint && model.modal != .history
    }

    private var isPresenting: Binding<Bool> {
        Binding(get: { usesMainSheet }, set: { if !$0, usesMainSheet { model.dismiss() } })
    }

    private var background: Color {
        if model.shownModal == .correction { return PracticeColors.wrong }
        return showSuccess && model.route == .practice ? PracticeColors.correct : PracticeColors.page
    }

    var body: some View {
        VStack(spacing: 0) {
            if model.route != .home, model.route != .results {
                HStack {
                    Button(model.text("back"), action: model.back)
                        .accessibilityIdentifier("back")
                        .frame(minHeight: 44)
                        .keyboardShortcut(.escape, modifiers: [])
                    Spacer()
                }
                .padding(.horizontal, 20)
            }
            if model.storageError && model.shownModal == nil {
                StorageNotice(model: model)
            }
            switch model.route {
            case .home: HomeView(model: model)
            case .setup: SetupView(model: model).id("\(model.mode.rawValue)-\(model.separate)")
            case .practice: PracticeView(model: model)
            case .results: ResultsView(model: model)
            case .educator: EducatorView(model: model)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(background.ignoresSafeArea())
        .animation(reduceMotion ? nil : .easeInOut(duration: 0.2), value: showSuccess)
        .environment(\.locale, model.locale)
        .sheet(isPresented: isPresenting, onDismiss: model.mainSheetDidDismiss) {
            PracticeDialog(model: model)
                .interactiveDismissDisabled(model.shownModal?.dismissible == false)
        }
        .onChange(of: scenePhase, initial: true) { _, phase in
            model.setActive(phase == .active)
        }
        .task(id: scenePhase) {
            guard scenePhase == .active else { return }
            while !Task.isCancelled {
                try? await Task.sleep(for: .milliseconds(250))
                if !Task.isCancelled { model.tick() }
            }
        }
        .task(id: model.autoSubmission) {
            guard let submission = model.autoSubmission else { return }
            try? await Task.sleep(for: .milliseconds(80))
            guard !Task.isCancelled, model.autoSubmission == submission else { return }
            model.submit(prompt: submission.prompt)
        }
        .task(id: model.feedback) {
            guard model.feedback > 0 else { return }
            showSuccess = true
            if UIAccessibility.isVoiceOverRunning {
                UIAccessibility.post(notification: .announcement, argument: model.text("correct_feedback"))
            }
            try? await Task.sleep(for: .milliseconds(550))
            if !Task.isCancelled { showSuccess = false }
        }
    }
}

@MainActor
struct StorageNotice: View {
    let model: PracticeModel

    var body: some View {
        VStack(spacing: 6) {
            Text(model.text("store_save_error"))
            Button(model.text("retry_saving"), action: model.retrySaving)
        }
        .multilineTextAlignment(.center)
        .foregroundStyle(.red)
        .padding(.horizontal)
    }
}

@MainActor
private struct HomeView: View {
    let model: PracticeModel
    @State private var error: String?
    @ScaledMetric(relativeTo: .largeTitle) private var operationSize = 50.0

    var body: some View {
        PracticePage(width: 480, centered: true) {
            Text(model.text("operator_prompt"))
                .font(.title2.bold())
                .multilineTextAlignment(.center)
                .accessibilityAddTraits(.isHeader)
            Grid(horizontalSpacing: 10, verticalSpacing: 10) {
                GridRow {
                    operation(.addition)
                    operation(.subtraction)
                }
                GridRow {
                    operation(.multiplication)
                    operation(.division)
                }
                GridRow {
                    operation(.multiplication, separate: true)
                    operation(.division, separate: true)
                }
            }
            operation(.mixed)
                .frame(maxWidth: 190)
            DialogActions {
                clockButtons
            }
            .popover(
                isPresented: Binding(
                    get: { model.modal == .history },
                    set: { if !$0, model.modal == .history { model.dismiss() } }
                ),
                arrowEdge: .top
            ) {
                PracticeDialog(model: model, maximumHeight: 480)
                    .presentationCompactAdaptation(.sheet)
            }
            Button(model.text("settings_button")) { error = model.openEducator() }
                .buttonStyle(.borderedProminent)
                .accessibilityIdentifier("educator")
            if let error { Text(model.text(error)).foregroundStyle(.red) }
        }
    }

    private func operation(_ mode: MathOperation, separate: Bool = false) -> some View {
        Button { model.choose(mode, separate: separate) } label: {
            HStack(spacing: 4) {
                Text(model.profile.settings.signs.symbol(for: mode))
                if separate {
                    PracticeActionIcon(kind: .calculator)
                        .stroke(style: StrokeStyle(lineWidth: 1.5, lineCap: .round, lineJoin: .round))
                        .frame(width: 19, height: 19)
                        .accessibilityHidden(true)
                }
            }
                .font(.system(size: operationSize, weight: .heavy))
                .lineLimit(1)
                .minimumScaleFactor(0.5)
                .frame(maxWidth: .infinity, minHeight: 68)
        }
        .buttonStyle(.borderedProminent)
        .accessibilityLabel(separate ? model.text(mode.rawValue + "_practice") : model.operationName(mode))
        .accessibilityIdentifier(separate ? "operation-calculator-\(mode.rawValue)" : "operation-\(mode.rawValue)")
    }

    @ViewBuilder private var clockButtons: some View {
        Button(model.text("timer_button")) { model.showClock(.timer) }
            .buttonStyle(.borderedProminent)
            .accessibilityIdentifier("timer")
        Button(model.text("stopwatch_button")) { model.showClock(.stopwatch) }
            .buttonStyle(.borderedProminent)
            .accessibilityIdentifier("stopwatch")
    }
}

@MainActor
private struct ResultsView: View {
    let model: PracticeModel

    var body: some View {
        let mistakes = model.session?.mistakes ?? 0
        let trophies = PracticeSession.trophies(for: mistakes)
        PracticePage(centered: true) {
            Text(model.text("great_work")).font(.largeTitle.bold())
                .accessibilityAddTraits(.isHeader)
            Text(trophies == 0 ? "😊" : String(repeating: "🏆", count: trophies))
                .font(.largeTitle)
                .accessibilityLabel(trophies == 0 ? model.text("great_work") : "\(trophies) \(model.text("trophies"))")
            Text(mistakes == 0 ? model.text("perfect_round") : mistakeMessage(mistakes))
                .font(.title3)
            Button(model.text("choose_another_table"), action: model.back)
                .buttonStyle(.borderedProminent)
        }
        .multilineTextAlignment(.center)
    }

    private func mistakeMessage(_ count: Int) -> String {
        String(format: model.text("mistakes_format"), locale: model.locale,
               Int32(clamping: count), model.text(count == 1 ? "mistake" : "mistakes"))
    }
}
