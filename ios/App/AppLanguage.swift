import Foundation

enum AppLanguage {
    static let choices: [(tag: String, label: String)] = [
        ("en", "language_english_us"), ("de-CH", "language_german_ch"),
        ("de", "language_german_de"), ("de-AT", "language_german_at"),
        ("es", "language_spanish"), ("fr", "language_french"),
        ("it", "language_italian"), ("nl", "language_dutch")
    ]

    static func preferred(for preference: String = Locale.preferredLanguages.first ?? "en") -> String {
        let parts = preference.replacingOccurrences(of: "_", with: "-").split(separator: "-")
        switch parts.first?.lowercased() {
        case "de":
            if parts.contains("CH") { return "de-CH" }
            if parts.contains("AT") { return "de-AT" }
            return "de"
        case "es": return "es"
        case "fr": return "fr"
        case "it": return "it"
        case "nl": return "nl"
        default: return "en"
        }
    }

    static func bundle(for tag: String) -> Bundle {
        if let path = Bundle.main.path(forResource: tag, ofType: "lproj"),
           let bundle = Bundle(path: path) {
            return bundle
        }
        return .main
    }

    static func locale(for tag: String) -> Locale {
        let regions = ["en": "en-US", "de": "de-DE", "es": "es-ES",
                       "fr": "fr-FR", "it": "it-IT", "nl": "nl-NL"]
        return Locale(identifier: regions[tag] ?? tag)
    }
}

extension String {
    /// Accepts decimal digits from system keyboards and normalizes pasted digits.
    var decimalDigits: String {
        compactMap { character -> String? in
            guard character.unicodeScalars.first?.properties.numericType == .decimal,
                  let digit = character.wholeNumberValue else { return nil }
            return String(digit)
        }.joined()
    }
}
