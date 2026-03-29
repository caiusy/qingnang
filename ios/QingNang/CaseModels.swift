import Foundation

struct CaseRecord: Identifiable, Codable, Equatable {
    var id: String
    var caseDate: String
    var patient: String
    var title: String
    var examResult: String
    var treatmentAdvice: String
    var aiInterpretation: String
    var notes: String
    var category: String
    var imagePaths: [String]
    var createdAt: Date
    var updatedAt: Date

    init(
        id: String = "case_\(UUID().uuidString)",
        caseDate: String,
        patient: String,
        title: String,
        examResult: String = "",
        treatmentAdvice: String = "",
        aiInterpretation: String = "",
        notes: String = "",
        category: String = "未分类",
        imagePaths: [String] = [],
        createdAt: Date = Date(),
        updatedAt: Date = Date()
    ) {
        self.id = id
        self.caseDate = caseDate
        self.patient = patient
        self.title = title
        self.examResult = examResult
        self.treatmentAdvice = treatmentAdvice
        self.aiInterpretation = aiInterpretation
        self.notes = notes
        self.category = category
        self.imagePaths = imagePaths
        self.createdAt = createdAt
        self.updatedAt = updatedAt
    }

    var dedupeKey: String {
        "\(patient.trimmingCharacters(in: .whitespacesAndNewlines).lowercased())::\(caseDate)::\(title.trimmingCharacters(in: .whitespacesAndNewlines).lowercased())"
    }
}

struct ExportPayload {
    let markdown: String
    let generatedAt: Date
}
