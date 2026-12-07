# 006 Port educator settings and localization

Depends on [003 Local profile storage](003-design-local-profile-storage.md) and [004 Practice screens](004-build-responsive-practice-screens.md). Attach educator settings to the current local learner. Use a labeled password field with a numeric input hint and explicit Continue and Cancel.

## Educator controls

- On first use create a nonempty numeric PIN with confirmation. For an existing PIN, support exact-match immediate unlock and explicit submit with localized error feedback. Preserve leading zeroes. Let an unlocked educator change the PIN with confirmation. Clear field drafts on dismissal and gate reentry after leaving settings.
- Derive a per-profile PIN verifier using Web Crypto PBKDF2 with a random salt. Save the verifier and parameters with the profile. Keep the PIN itself and unlock state out of persistent storage and logs. Ignore stale verification results after the dialog closes or the value changes. Treat the gate as a local deterrent because someone with access to browser settings or developer tools can clear or alter local data. [Web Cryptography API](https://www.w3.org/TR/webcrypto/)
- Expose repeat count 0–5, default 3, and keep the previous value while the field is temporarily empty. Support addition minimum result, optional subtraction minimum minuend and optional maximum result. When both subtraction controls are set, require maximum result below minimum minuend.
- Expose independent arrays of available tables for multiplication, division and mixed. Allow multiplication × or · and division ÷, : or /. Enable or disable strategy hints independently for multiplication and division, and leading-digit hints independently for all four concrete operations. Mixed uses the current question’s concrete operation for both hint settings. Apply sign changes to home, setups, expressions, corrections and hints.

## Localized resources

- Bundle catalogs for `en-US`, `de-CH`, `de-DE`, `de-AT`, `es-ES`, `fr-FR`, `it-IT` and `nl-NL`. Use the existing Android translations and add web-specific messages, validation, accessibility labels and storage status. Use `Intl.PluralRules` for mistake counts and `Intl.DateTimeFormat` for the selected language and local time zone. [ECMA-402](https://tc39.es/ecma402/)
- When no override is saved, derive the default from the browser language. German selects CH or AT when those regions match and DE otherwise. Spanish, French, Italian and Dutch map to their supported regional tag, with US English as fallback. Persist the selected language inside the profile, update `document.documentElement.lang`, and retain the current route when the language changes.

## Acceptance criteria

- [ ] Create, unlock, cancel, change and reload with a PIN that starts with zero. Verify error variants, masked entry, per-profile storage and that the lock cannot be skipped through in-app navigation.
- [ ] Each educator setting persists and changes the next relevant practice behavior. Verify independent hints in mixed mode and all-disabled availability after reload.
- [ ] All eight locale catalogs cover the active keys, regional German wording and mistake plurals. Dates, errors and accessible labels follow the selected language.

## Android references

[MainActivity.kt](../../android/app/src/main/java/com/danielhoop/timestables/MainActivity.kt) · [Default strings](../../android/app/src/main/res/values/strings.xml) · [Supported locales](../../android/app/src/main/res/xml/locales_config.xml)
