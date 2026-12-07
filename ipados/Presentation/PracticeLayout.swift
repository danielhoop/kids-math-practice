import SwiftUI

/// Uses the current window width, including when an iPad runs in a narrow window.
struct PracticePage<Content: View>: View {
    var width: CGFloat = 540
    var centered = false
    @ViewBuilder let content: () -> Content

    var body: some View {
        GeometryReader { window in
            ScrollView {
                VStack(spacing: 20, content: content)
                    .frame(maxWidth: width)
                    .padding(.horizontal, 20)
                    .padding(.vertical, 20)
                    .frame(maxWidth: .infinity, minHeight: centered ? window.size.height : 0)
            }
            .scrollDismissesKeyboard(.interactively)
        }
    }
}
