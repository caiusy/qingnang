import Foundation
import CryptoKit

@MainActor
final class SecurityStore: ObservableObject {
    @Published var unlocked = false

    private let pinHashKey = "qingnang.pin.hash"

    var hasPin: Bool {
        UserDefaults.standard.string(forKey: pinHashKey)?.isEmpty == false
    }

    func setupPin(_ pin: String) throws {
        let clean = pin.trimmingCharacters(in: .whitespacesAndNewlines)
        guard clean.count >= 4 && clean.count <= 8 else {
            throw NSError(domain: "QingNang", code: 10, userInfo: [NSLocalizedDescriptionKey: "PIN长度需为4-8位"])
        }
        UserDefaults.standard.set(hash(clean), forKey: pinHashKey)
        unlocked = true
    }

    func verifyPin(_ pin: String) -> Bool {
        guard let target = UserDefaults.standard.string(forKey: pinHashKey) else { return false }
        let ok = hash(pin) == target
        unlocked = ok
        return ok
    }

    func lock() {
        unlocked = false
    }

    private func hash(_ text: String) -> String {
        let data = Data(text.utf8)
        let digest = SHA256.hash(data: data)
        return digest.map { String(format: "%02x", $0) }.joined()
    }
}
