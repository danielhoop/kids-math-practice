import SwiftUI

@MainActor
struct EducatorView: View {
    let model: PracticeModel
    @State private var subtractionError = false

    var body: some View {
        PracticePage {
            Text(model.text("educator_settings"))
                .font(.title.bold())
                .accessibilityAddTraits(.isHeader)
            languageMenu
            EducatorLimitField(model: model, key: "repeat_erroneous_result_times",
                               value: model.profile.settings.repetitions, range: 0...5, optional: false) { value in
                model.updateSettings { $0.repetitions = value ?? 3 }
            }
            Toggle(model.text("mix_correct_review"), isOn: Binding(
                get: { model.profile.settings.mixCorrectReview ?? true },
                set: { value in model.updateSettings { $0.mixCorrectReview = value } }
            ))
            Button(model.text("change_pin"), action: model.showChangePIN)
                .buttonStyle(.borderedProminent)

            heading("addition")
            EducatorLimitField(model: model, key: "minimum_result", value: model.profile.settings.minimumAdditionResult,
                               range: 0...Int(Int32.max), optional: true) { value in
                model.updateSettings { $0.minimumAdditionResult = value ?? 0 }
            }
            leadingToggle(.addition)

            heading("subtraction")
            EducatorLimitField(model: model, key: "minimum_input", value: model.profile.settings.minimumSubtractionInput,
                               range: 0...Int(Int32.max), optional: true) { value in
                updateSubtraction(minimum: value, maximum: model.profile.settings.maximumSubtractionResult)
            }
            EducatorLimitField(model: model, key: "maximum_result", value: model.profile.settings.maximumSubtractionResult,
                               range: 0...Int(Int32.max), optional: true) { value in
                updateSubtraction(minimum: model.profile.settings.minimumSubtractionInput, maximum: value)
            }
            if subtractionError {
                Text(model.text("maximum_result_less_than_minimum_input"))
                    .foregroundStyle(.red)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
            leadingToggle(.subtraction)

            heading("multiplication")
            signPicker(.multiplication, signs: ["×", "·"])
            strategyToggle(.multiplication)
            tableOptions(.multiplication)
            leadingToggle(.multiplication)

            heading("division")
            signPicker(.division, signs: ["÷", ":", "/"])
            strategyToggle(.division)
            tableOptions(.division)
            leadingToggle(.division)

            heading("mixed_multiplication_division")
            Text(model.text("mixed_hints_information"))
                .frame(maxWidth: .infinity, alignment: .leading)
            tableOptions(.mixed)
        }
    }

    private var languageMenu: some View {
        let selected = AppLanguage.choices.first { $0.tag == model.language }
        return VStack(alignment: .leading, spacing: 4) {
            Text(model.text("language")).font(.headline)
                .accessibilityHidden(true)
            Menu {
                ForEach(AppLanguage.choices.indices, id: \.self) { index in
                    let choice = AppLanguage.choices[index]
                    Button {
                        model.updateSettings { $0.language = choice.tag }
                    } label: {
                        if choice.tag == model.language {
                            Label(model.text(choice.label), systemImage: "checkmark")
                        } else {
                            Text(model.text(choice.label))
                        }
                    }
                }
            } label: {
                HStack {
                    Text(model.text(selected?.label ?? "language_english_us"))
                    Spacer()
                    Image(systemName: "chevron.down").accessibilityHidden(true)
                }
                .padding(8)
                .background(.white, in: RoundedRectangle(cornerRadius: 8))
            }
            .accessibilityLabel(model.text("language"))
            .accessibilityValue(model.text(selected?.label ?? "language_english_us"))
            .accessibilityIdentifier("language")
        }
    }

    private func heading(_ key: String) -> some View {
        Text(model.text(key))
            .font(.title2.bold())
            .accessibilityAddTraits(.isHeader)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.top, 4)
    }

    private func signPicker(_ mode: MathOperation, signs: [String]) -> some View {
        let keyPath: WritableKeyPath<DisplaySigns, String> = mode == .multiplication ? \.multiplication : \.division
        let selection = Binding(
            get: { model.profile.settings.signs[keyPath: keyPath] },
            set: { sign in model.updateSettings { $0.signs[keyPath: keyPath] = sign } }
        )
        return VStack(alignment: .leading, spacing: 6) {
            Text(model.text("sign")).font(.headline).accessibilityHidden(true)
            Picker(model.text("sign"), selection: selection) {
                ForEach(signs, id: \.self) { sign in Text(sign).tag(sign) }
            }
            .pickerStyle(.segmented)
        }
    }

    private func leadingToggle(_ mode: MathOperation) -> some View {
        hintToggle("highest_digits_hint_allowed", mode: mode, keyPath: \.disabledLeadingHints)
    }

    private func strategyToggle(_ mode: MathOperation) -> some View {
        hintToggle("show_hints", mode: mode, keyPath: \.disabledStrategyHints)
    }

    private func hintToggle(_ key: String, mode: MathOperation,
                            keyPath: WritableKeyPath<EducatorSettings, Set<MathOperation>>) -> some View {
        Toggle(model.text(key), isOn: Binding(
            get: { !model.profile.settings[keyPath: keyPath].contains(mode) },
            set: { enabled in
                model.updateSettings { settings in
                    if enabled {
                        settings[keyPath: keyPath].remove(mode)
                    } else {
                        settings[keyPath: keyPath].insert(mode)
                    }
                }
            }
        ))
        .accessibilityIdentifier("\(key)-\(mode.rawValue)")
    }

    private func tableOptions(_ mode: MathOperation) -> some View {
        VStack(spacing: 8) {
            ForEach(1...12, id: \.self) { number in
                Toggle(String(number), isOn: Binding(
                    get: { model.profile.settings.availableTables(for: mode).contains(number) },
                    set: { enabled in
                        model.updateSettings { settings in
                            if enabled {
                                settings.disabledTables[mode, default: []].remove(number)
                            } else {
                                settings.disabledTables[mode, default: []].insert(number)
                            }
                        }
                    }
                ))
                .accessibilityLabel("\(model.operationName(mode)) \(number)")
                .accessibilityIdentifier("\(mode.rawValue)-available-\(number)")
            }
        }
    }

    private func updateSubtraction(minimum: Int?, maximum: Int?) {
        if let minimum, let maximum, maximum >= minimum {
            subtractionError = true
            return
        }
        subtractionError = false
        model.updateSettings {
            $0.minimumSubtractionInput = minimum
            $0.maximumSubtractionResult = maximum
        }
    }
}

@MainActor
private struct EducatorLimitField: View {
    let model: PracticeModel
    let key: String
    let range: ClosedRange<Int>
    let optional: Bool
    let save: (Int?) -> Void
    @State private var draft: String
    @State private var invalid = false

    init(model: PracticeModel, key: String, value: Int?, range: ClosedRange<Int>, optional: Bool,
         save: @escaping (Int?) -> Void) {
        self.model = model
        self.key = key
        self.range = range
        self.optional = optional
        self.save = save
        _draft = State(initialValue: value.map(String.init) ?? "")
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            NumericField(title: model.text(key), digits: $draft, identifier: key)
            if invalid {
                Text(String(format: model.text("number_range"), locale: model.locale,
                            Int32(clamping: range.lowerBound), Int32(clamping: range.upperBound)))
                    .foregroundStyle(.red)
            }
        }
        .onChange(of: draft) { _, updated in
            invalid = false
            if updated.isEmpty {
                if optional { save(nil) }
            } else if let input = Int(updated), range.contains(input) {
                save(input)
            } else {
                invalid = true
            }
        }
    }
}
