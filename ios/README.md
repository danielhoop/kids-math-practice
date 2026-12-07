# Times Tables for iPhone and iPad

Open [TimesTables.xcodeproj](TimesTables.xcodeproj) on macOS in Xcode 15 or later. Select the shared **TimesTables** scheme and an iPhone or iPad simulator running iOS or iPadOS 17 or later. For installation on a physical device, select your signing team for the app target.

The universal target includes the adaptive layout in [ipados/Presentation](../ipados/Presentation). Both devices use the same SwiftUI views, arithmetic engine, localized resources, local SwiftData store, and Keychain PIN. The app runs offline.

The shared scheme also includes unit and UI tests. The visual and device checks are listed in the [iPhone parity checklist](tasks/007-verify-iphone-parity.md) and the [iPad parity checklist](../ipados/tasks/005-verify-ipad-parity.md).
