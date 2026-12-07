import Foundation
import Security
import SwiftData

struct PracticeSetup: Codable, Equatable {
    var table = TableConfiguration()
    var highestInput: Int?
    var resultLimit: Int?
    var autoEnter = false
    var detailed: Bool?
    var earlyErrors: Bool?
    var carryFirst: Bool?
    var operandCount: Int?
    var minimumFactor: Int?
    var remainders: Bool?
}

struct EducatorSettings: Codable, Equatable {
    var language: String?
    var repetitions = 3
    var mixCorrectReview: Bool?
    var signs = DisplaySigns()
    var minimumAdditionResult = 0
    var minimumSubtractionInput: Int?
    var maximumSubtractionResult: Int?
    var disabledTables: [MathOperation: Set<Int>] = [:]
    var disabledLeadingHints: Set<MathOperation> = []
    var disabledStrategyHints: Set<MathOperation> = []

    func availableTables(for mode: MathOperation) -> Set<Int> {
        Set(1...12).subtracting(disabledTables[mode] ?? [])
    }
}

struct LearnerProfile: Codable {
    var id = UUID()
    var settings = EducatorSettings()
    var setups: [MathOperation: PracticeSetup] = [:]
    var separateSetups: [MathOperation: PracticeSetup]?
    var scores: [MathOperation: [Int: Int]] = [:]
    var timerMinutes = 30
    var clock: ClockCheckpoint?
    var history: [ClockHistoryEntry] = []
    var timeUpPending = false
}

enum LearnerSchemaV1: VersionedSchema {
    static let versionIdentifier = Schema.Version(1, 0, 0)
    static var models: [any PersistentModel.Type] { [ProfileRecord.self] }

    @Model
    final class ProfileRecord {
        @Attribute(.unique) var key: String
        var payload: Data

        init(key: String, payload: Data) {
            self.key = key
            self.payload = payload
        }
    }
}

enum LearnerMigrationPlan: SchemaMigrationPlan {
    static var schemas: [any VersionedSchema.Type] { [LearnerSchemaV1.self] }
    static var stages: [MigrationStage] { [] }
}

@MainActor
final class LearnerStore {
    private typealias ProfileRecord = LearnerSchemaV1.ProfileRecord
    private let container: ModelContainer
    private let context: ModelContext
    let initialProfile: LearnerProfile

    init(inMemory: Bool = false) throws {
        let schema = Schema(versionedSchema: LearnerSchemaV1.self)
        let configuration = ModelConfiguration(schema: schema, isStoredInMemoryOnly: inMemory,
                                               cloudKitDatabase: .none)
        let container = try ModelContainer(for: schema, migrationPlan: LearnerMigrationPlan.self,
                                           configurations: [configuration])
        let context = ModelContext(container)
        context.autosaveEnabled = false
        let rows = try context.fetch(FetchDescriptor<ProfileRecord>())
        if let record = rows.first {
            initialProfile = try JSONDecoder().decode(LearnerProfile.self, from: record.payload)
        } else {
            let profile = LearnerProfile()
            let payload = try JSONEncoder().encode(profile)
            context.insert(ProfileRecord(key: "learner", payload: payload))
            try context.save()
            initialProfile = profile
        }
        self.container = container
        self.context = context
    }

    func save(_ profile: LearnerProfile) throws {
        do {
            let payload = try JSONEncoder().encode(profile)
            let rows = try context.fetch(FetchDescriptor<ProfileRecord>())
            if let record = rows.first {
                record.payload = payload
            } else {
                context.insert(ProfileRecord(key: "learner", payload: payload))
            }
            try context.save()
        } catch {
            context.rollback()
            throw error
        }
    }
}

struct PINStore {
    private struct KeychainError: Error { let status: OSStatus }
    private let account: String

    init(profileID: UUID) { account = profileID.uuidString }

    private var query: [String: Any] {
        [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: "com.danielhoop.timestables.educator-pin",
            kSecAttrAccount as String: account,
            kSecAttrSynchronizable as String: false
        ]
    }

    func read() throws -> String? {
        var request = query
        request[kSecReturnData as String] = true
        request[kSecMatchLimit as String] = kSecMatchLimitOne
        var item: CFTypeRef?
        let status = SecItemCopyMatching(request as CFDictionary, &item)
        if status == errSecItemNotFound { return nil }
        guard status == errSecSuccess, let data = item as? Data,
              let pin = String(data: data, encoding: .utf8), !pin.isEmpty else {
            throw KeychainError(status: status)
        }
        return pin
    }

    func write(_ pin: String) throws {
        let values = [kSecValueData as String: Data(pin.utf8)]
        var status = SecItemUpdate(query as CFDictionary, values as CFDictionary)
        if status == errSecItemNotFound {
            var item = query
            item[kSecValueData as String] = Data(pin.utf8)
            item[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
            status = SecItemAdd(item as CFDictionary, nil)
        }
        guard status == errSecSuccess else { throw KeychainError(status: status) }
    }
}
