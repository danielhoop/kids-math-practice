import SwiftUI

@main
@MainActor
struct TimesTablesApp: App {
    var body: some Scene {
        WindowGroup {
            LaunchView()
                .preferredColorScheme(.light)
                .tint(PracticeColors.accent)
        }
    }
}

@MainActor
private struct LaunchView: View {
    @State private var model: PracticeModel?
    @State private var failed = false

    var body: some View {
        Group {
            if let model {
                PracticeRoot(model: model)
            } else if failed {
                PracticePage(centered: true) {
                    Text(label("store_open_error"))
                        .multilineTextAlignment(.center)
                    Button(label("try_again"), action: load)
                        .buttonStyle(.borderedProminent)
                }
            } else {
                ProgressView()
                    .task { load() }
            }
        }
        .background(PracticeColors.page.ignoresSafeArea())
    }

    private func label(_ key: String) -> String {
        AppLanguage.bundle(for: AppLanguage.preferred()).localizedString(forKey: key, value: nil, table: nil)
    }

    private func load() {
        do {
            #if DEBUG
            let inMemory = ProcessInfo.processInfo.arguments.contains("--use-temporary-practice-data")
            #else
            let inMemory = false
            #endif
            model = PracticeModel(store: try LearnerStore(inMemory: inMemory))
            failed = false
        } catch {
            failed = true
        }
    }
}
