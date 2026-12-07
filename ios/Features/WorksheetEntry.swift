import Combine
import SwiftUI
import UIKit

@MainActor
struct WorksheetEntry: View {
    let model: PracticeModel
    let worksheet: Worksheet
    let width: CGFloat
    @State private var entries: [Int: String] = [:]
    @State private var unlocked = 0
    @State private var stage = 0
    @State private var signEdited = false
    @State private var requestedFocus: Int?
    @FocusState private var focused: Int?

    private var digits: [Worksheet.Field] { worksheet.digits }
    private var complete: Bool { worksheet.complete(entries) }
    private var visibleStage: Int { digits[unlocked].stage }
    private var optionalField: Worksheet.Field? {
        digits.first { $0.id == focused && $0.optional }
    }

    var body: some View {
        let prompt = model.prompt
        VStack(spacing: 12) {
            if worksheet.simpleDivision {
                VStack(spacing: 8) {
                    Text(model.text("division_quotient")).font(.headline)
                    HStack(spacing: 4) {
                        ForEach(digits.filter { $0.kind == .quotient }) { field in
                            entry(field, size: 40)
                        }
                    }
                    Text(model.text("division_remainder")).font(.headline)
                    HStack(spacing: 4) {
                        ForEach(digits.filter { $0.kind == .remainder }) { field in
                            entry(field, size: 40)
                        }
                    }
                }
            } else {
                WorksheetGrid(worksheet: worksheet, width: width, stage: stage, visibleStage: visibleStage) { field, size in
                    entry(field, size: size)
                }
            }
            if let field = optionalField {
                Button(model.text("worksheet_skip")) { model.worksheetDigitEntered(); advance(from: field) }
                    .buttonStyle(.bordered)
                    .accessibilityIdentifier("skip-worksheet-box")
            }
            if !model.worksheetAutoEnter {
                Button(model.text("submit")) { submit(prompt: prompt) }
                    .buttonStyle(.borderedProminent)
                    .disabled(!complete || !model.worksheetEnabled)
                    .accessibilityIdentifier("worksheet-submit")
            }
        }
        .disabled(!model.worksheetEnabled)
        .task(id: model.worksheetEnabled) {
            guard model.worksheetEnabled else { return }
            try? await Task.sleep(for: .milliseconds(180))
            if !Task.isCancelled, focused == nil { request(digits[unlocked]) }
        }
        .task(id: requestedFocus) {
            guard let requestedFocus else { return }
            await Task.yield()
            guard !Task.isCancelled, model.worksheetEnabled else { return }
            focused = requestedFocus
            self.requestedFocus = nil
        }
        .task(id: complete && model.worksheetAutoEnter && model.worksheetEnabled) {
            guard complete, model.worksheetAutoEnter, model.worksheetEnabled else { return }
            try? await Task.sleep(for: .milliseconds(80))
            if !Task.isCancelled { submit(prompt: prompt) }
        }
        .onChange(of: focused) { _, id in
            if let field = digits.first(where: { $0.id == id }) { stage = field.stage }
        }
        .onReceive(NotificationCenter.default.publisher(for: UITextField.textDidBeginEditingNotification)) { notification in
            guard model.worksheetEnabled, let field = notification.object as? UITextField else { return }
            DispatchQueue.main.async { field.selectAll(nil) }
        }
    }

    private func request(_ field: Worksheet.Field) {
        stage = field.stage
        requestedFocus = field.id
    }

    private func advance(from field: Worksheet.Field) {
        guard let index = digits.firstIndex(where: { $0.id == field.id }), index + 1 < digits.count else { return }
        unlocked = max(unlocked, index + 1)
        request(digits[index + 1])
    }

    private func submit(prompt: Int) {
        guard model.worksheetEnabled, complete else { return }
        focused = nil
        model.submitWorksheet(correct: worksheet.correct(entries), prompt: prompt)
    }

    private func value(_ field: Worksheet.Field) -> String {
        entries[field.id] ?? (field.kind == .sign ? "+" : "")
    }

    private func color(_ field: Worksheet.Field) -> Color {
        guard model.setup.detailed == true, model.setup.earlyErrors ?? true,
              !value(field).isEmpty, field.kind != .sign || signEdited else { return PracticeColors.page }
        return value(field) == field.expected ? PracticeColors.correct : PracticeColors.wrong
    }

    private func hint(_ field: Worksheet.Field) -> String {
        guard model.leadingHintUsed else { return "" }
        let finalRow = digits.map(\.row).max()
        let final = digits.filter {
            $0.kind == .quotient || ($0.kind == .digit && $0.row == finalRow && !$0.optional)
        }.sorted { $0.column < $1.column }
        guard let index = final.firstIndex(where: { $0.id == field.id }) else { return "" }
        let prefix = Array(model.answer.decimalDigits)
        return prefix.indices.contains(index) ? String(prefix[index]) : ""
    }

    @ViewBuilder
    private func entry(_ field: Worksheet.Field, size: CGFloat) -> some View {
        let height: CGFloat = field.kind.isCarry ? 24 : 42
        let boxWidth = field.kind.isCarry ? size * 0.65 : size - 2
        let background = color(field)
        Group {
            if field.kind == .sign {
                Button {
                    model.worksheetDigitEntered()
                    entries[field.id] = value(field) == "+" ? "-" : "+"
                    signEdited = true
                } label: {
                    Text(value(field) == "-" ? "−" : "+").frame(maxWidth: .infinity, maxHeight: .infinity)
                }
                .buttonStyle(.plain)
                .accessibilityLabel(model.text(field.kind.label))
                .accessibilityValue(value(field))
            } else {
                TextField(model.text(field.kind.label), text: Binding(
                    get: { value(field) },
                    set: { input in
                        let digit = input.decimalDigits.last.map(String.init) ?? ""
                        entries[field.id] = digit
                        model.worksheetDigitEntered()
                        if !digit.isEmpty {
                            advance(from: field)
                        }
                    }
                ), prompt: Text(hint(field)).foregroundColor(.secondary))
                .textFieldStyle(.plain)
                .multilineTextAlignment(.center)
                .keyboardType(.numberPad)
                .submitLabel(field.id == digits.last?.id ? .done : .next)
                .focused($focused, equals: field.id)
                .onSubmit { enter(field) }
                .onKeyPress(.return, phases: .down) { _ in model.worksheetDigitEntered(); enter(field); return .handled }
                .disabled((digits.firstIndex(where: { $0.id == field.id }) ?? 0) > unlocked)
                .accessibilityIdentifier("worksheet-\(field.kind.rawValue)-\(field.id)")
            }
        }
        .font(.system(size: min(field.kind.isCarry ? 16 : 27, max(12, boxWidth - 4)), design: .monospaced))
        .foregroundStyle(worksheet.revealsSteps && field.kind == .remainder && field.stage == stage - 1
                         ? Color.accentColor : Color.black)
        .fontWeight(worksheet.revealsSteps && field.kind == .remainder && field.stage == stage - 1 ? .bold : .regular)
        .frame(width: boxWidth, height: height)
        .background(background)
        .border(focused == field.id || (worksheet.revealsSteps && field.kind == .remainder && field.stage == stage - 1)
                ? Color.accentColor : .gray,
                width: focused == field.id || (worksheet.revealsSteps && field.kind == .remainder && field.stage == stage - 1) ? 2 : 1)
        .overlay(alignment: .leading) {
            if field.kind == .borrow { Text("−").offset(x: -10).accessibilityHidden(true) }
        }
        .overlay(alignment: .bottom) {
            if worksheet.revealsSteps && field.kind == .remainder && field.stage == stage - 1 {
                Rectangle().fill(Color.accentColor).frame(width: min(18, boxWidth - 4), height: 1)
                    .padding(.bottom, 6)
                    .accessibilityHidden(true)
            }
        }
        .frame(width: size)
    }

    private func enter(_ field: Worksheet.Field) {
        if complete { submit(prompt: model.prompt) }
        else if field.optional || !value(field).isEmpty { advance(from: field) }
    }
}

@MainActor
struct WorksheetGrid<Content: View>: View {
    let worksheet: Worksheet
    let width: CGFloat
    var stage: Int? = nil
    var visibleStage: Int? = nil
    @ViewBuilder let content: (Worksheet.Field, CGFloat) -> Content

    var body: some View {
        let cell = min(48, max(16, width / CGFloat(worksheet.columns)))
        VStack(spacing: 0) {
            ForEach(0..<worksheet.rowCount, id: \.self) { row in
                let marks = worksheet.marks.filter { $0.row == row && $0.stage <= (visibleStage ?? Int.max) }
                let fields = worksheet.fields.filter { $0.row == row }
                let visible = fields.filter { shows($0, among: fields) }
                if !marks.isEmpty || !visible.isEmpty {
                    let rule = marks.contains { $0.text.isEmpty }
                    let overlayCarry = fields.contains { $0.kind.isCarry } && fields.contains { $0.kind == .digit }
                    let carry = fields.contains { $0.kind.isCarry } && !overlayCarry
                    ZStack(alignment: .topLeading) {
                        ForEach(marks) { mark in
                            let highlighted = stage != nil &&
                                (mark.activeStage == stage || mark.divisionStage == stage || mark.divisionDivisor)
                            if mark.text.isEmpty {
                                Rectangle().fill(Color.primary)
                                    .frame(width: CGFloat(mark.span) * cell, height: 2)
                                    .offset(x: CGFloat(mark.column) * cell, y: carry ? 20 : 3)
                            } else if mark.text == "│" {
                                Rectangle().fill(Color.primary)
                                    .frame(width: 2, height: 47)
                                    .offset(x: CGFloat(mark.column + 1) * cell - 1, y: -4)
                            } else {
                                let highlighted = stage != nil &&
                                    (mark.activeStage == stage && mark.activeStage != nil ||
                                     mark.divisionStage == stage && mark.divisionStage != nil || mark.divisionDivisor)
                                Text(mark.text)
                                    .font(.system(size: min(28, cell - 2), design: .monospaced))
                                    .foregroundStyle(highlighted ? Color.accentColor : Color.primary)
                                    .fontWeight(highlighted ? .bold : .regular)
                                    .underline(highlighted)
                                    .frame(width: cell, height: 42)
                                    .offset(x: CGFloat(mark.column) * cell)
                            }
                        }
                        ForEach(visible) { field in
                            content(field, cell).frame(width: cell, height: field.kind.isCarry ? 26 : 43)
                                .offset(x: CGFloat(field.column) * cell, y: overlayCarry && field.kind.isCarry ? 30 : 0)
                                .zIndex(field.kind.isCarry ? 1 : 0)
                        }
                    }
                    .frame(width: CGFloat(worksheet.columns) * cell, height: carry ? 27 : rule ? 8 : 43,
                           alignment: .topLeading)
                }
            }
        }
        .frame(maxWidth: .infinity)
    }

    private func shows(_ field: Worksheet.Field, among fields: [Worksheet.Field]) -> Bool {
        if field.kind.isCarry {
            if let stage { return field.stage == stage }
            return !(field.optional && field.expected == "0") && !fields.contains {
                $0.kind.isCarry && $0.column == field.column && $0.stage < field.stage
            }
        }
        return !worksheet.revealsSteps || field.kind == .quotient || field.stage <= (visibleStage ?? Int.max)
    }
}
