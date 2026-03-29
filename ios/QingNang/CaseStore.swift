import Foundation

@MainActor
final class CaseStore: ObservableObject {
    @Published private(set) var records: [CaseRecord] = []
    @Published var categories: [String] = ["未分类", "中医", "内科", "呼吸"]

    private let storageURL: URL
    private let encoder = JSONEncoder()
    private let decoder = JSONDecoder()

    init() {
        let base = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        self.storageURL = base.appendingPathComponent("qingnang_cases.json")
        load()
    }

    func load() {
        guard let data = try? Data(contentsOf: storageURL) else { return }
        guard let decoded = try? decoder.decode([CaseRecord].self, from: data) else { return }
        self.records = decoded.sorted(by: sortRule)
    }

    func save() {
        guard let data = try? encoder.encode(records) else { return }
        try? data.write(to: storageURL, options: .atomic)
    }

    func upsert(_ record: CaseRecord) throws {
        if let dup = findDuplicate(patient: record.patient, date: record.caseDate, title: record.title, excluding: record.id) {
            throw NSError(domain: "QingNang", code: 1, userInfo: [NSLocalizedDescriptionKey: "疑似重复病例：\(dup.title)"])
        }

        if let idx = records.firstIndex(where: { $0.id == record.id }) {
            var next = record
            next.updatedAt = Date()
            records[idx] = next
        } else {
            records.append(record)
        }
        records.sort(by: sortRule)
        save()
    }

    func remove(_ record: CaseRecord) {
        records.removeAll { $0.id == record.id }
        save()
    }

    func findDuplicate(patient: String, date: String, title: String, excluding id: String?) -> CaseRecord? {
        let key = CaseRecord(caseDate: date, patient: patient, title: title).dedupeKey
        return records.first {
            if let id, $0.id == id { return false }
            return $0.dedupeKey == key
        }
    }

    func filtered(keyword: String, category: String?) -> [CaseRecord] {
        let q = keyword.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        return records.filter { item in
            if let category, !category.isEmpty, category != "全部", item.category != category { return false }
            if q.isEmpty { return true }
            let text = [item.patient, item.title, item.examResult, item.treatmentAdvice, item.aiInterpretation, item.notes]
                .joined(separator: "\n")
                .lowercased()
            return text.contains(q)
        }
    }

    func exportMarkdown(_ selected: [CaseRecord]) -> ExportPayload {
        let list = selected.isEmpty ? records : selected
        let lines = [
            "# QingNang Export",
            "",
            "Generated At: \(ISO8601DateFormatter().string(from: Date()))",
            "Total: \(list.count)",
            ""
        ]
        let sections = list.map { item in
            [
                "## \(item.title) (\(item.caseDate))",
                "- Patient: \(item.patient)",
                "- Category: \(item.category)",
                "- Updated: \(ISO8601DateFormatter().string(from: item.updatedAt))",
                "",
                item.examResult.isEmpty ? "" : "### Exam Result\n\(item.examResult)\n",
                item.treatmentAdvice.isEmpty ? "" : "### Treatment Advice\n\(item.treatmentAdvice)\n",
                item.aiInterpretation.isEmpty ? "" : "### AI Interpretation\n\(item.aiInterpretation)\n",
                item.notes.isEmpty ? "" : "### Notes\n\(item.notes)\n",
                "---"
            ].filter { !$0.isEmpty }.joined(separator: "\n")
        }
        return ExportPayload(markdown: (lines + sections).joined(separator: "\n"), generatedAt: Date())
    }

    private func sortRule(_ lhs: CaseRecord, _ rhs: CaseRecord) -> Bool {
        if lhs.caseDate != rhs.caseDate { return lhs.caseDate > rhs.caseDate }
        return lhs.updatedAt > rhs.updatedAt
    }
}
