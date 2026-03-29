import Foundation

enum AIInterpreter {
    static func buildInterpretation(exam: String, treatment: String) -> String {
        let examPart = exam.trimmingCharacters(in: .whitespacesAndNewlines)
        let treatmentPart = treatment.trimmingCharacters(in: .whitespacesAndNewlines)

        let lines = [
            "### AI解读（草稿）",
            examPart.isEmpty ? "" : "- 关键信息：\(examPart)",
            "- 用药建议：请按医嘱服用处方，避免擅自增减剂量。",
            treatmentPart.isEmpty ? "" : "- 处置要点：\(treatmentPart)",
            "- 复诊提醒：若症状持续或加重，请及时复诊。"
        ].filter { !$0.isEmpty }

        return lines.joined(separator: "\n")
    }
}
