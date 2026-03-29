import SwiftUI

@main
struct QingNangApp: App {
    @StateObject private var store = CaseStore()
    @StateObject private var security = SecurityStore()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(store)
                .environmentObject(security)
        }
    }
}
