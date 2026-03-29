import SwiftUI

struct RootView: View {
    @EnvironmentObject private var security: SecurityStore

    var body: some View {
        Group {
            if security.unlocked {
                CaseListView()
            } else {
                UnlockView()
            }
        }
    }
}

struct UnlockView: View {
    @EnvironmentObject private var security: SecurityStore
    @State private var pin = ""
    @State private var confirmPin = ""
    @State private var errorText = ""

    var body: some View {
        NavigationStack {
            Form {
                Section("个人资料夹") {
                    SecureField("输入4-8位口令", text: $pin)
                    if !security.hasPin {
                        SecureField("再次输入口令", text: $confirmPin)
                    }
                }
                if !errorText.isEmpty {
                    Text(errorText).foregroundColor(.red)
                }
                Button(security.hasPin ? "解锁" : "设置并进入") {
                    submit()
                }
            }
            .navigationTitle(security.hasPin ? "安全验证" : "初始化口令")
        }
    }

    private func submit() {
        errorText = ""
        if security.hasPin {
            guard security.verifyPin(pin) else {
                errorText = "口令错误"
                return
            }
            return
        }

        guard pin == confirmPin else {
            errorText = "两次口令不一致"
            return
        }

        do {
            try security.setupPin(pin)
        } catch let setupError {
            errorText = setupError.localizedDescription
        }
    }
}

struct CaseListView: View {
    @EnvironmentObject private var store: CaseStore
    @EnvironmentObject private var security: SecurityStore

    @State private var keyword = ""
    @State private var selectedCategory = "全部"
    @State private var selectedRecord: CaseRecord?
    @State private var showingEditor = false
    @State private var showingExport = false

    var filtered: [CaseRecord] {
        store.filtered(keyword: keyword, category: selectedCategory == "全部" ? nil : selectedCategory)
    }

    var body: some View {
        NavigationStack {
            List {
                Section {
                    TextField("搜索患者/标题/处方/备注", text: $keyword)
                    Picker("分类", selection: $selectedCategory) {
                        Text("全部").tag("全部")
                        ForEach(store.categories, id: \.self) { category in
                            Text(category).tag(category)
                        }
                    }
                }

                Section("病例") {
                    ForEach(filtered) { record in
                        Button {
                            selectedRecord = record
                            showingEditor = true
                        } label: {
                            VStack(alignment: .leading, spacing: 4) {
                                Text(record.title).font(.headline)
                                Text("\(record.caseDate) · \(record.patient) · \(record.category)")
                                    .font(.subheadline)
                                    .foregroundColor(.secondary)
                            }
                        }
                    }
                    .onDelete { indexSet in
                        let targets = indexSet.compactMap { filtered.indices.contains($0) ? filtered[$0] : nil }
                        targets.forEach(store.remove)
                    }
                }
            }
            .navigationTitle("个人资料夹")
            .toolbar {
                ToolbarItemGroup(placement: .topBarTrailing) {
                    Button("导出") { showingExport = true }
                    Button("新增") {
                        selectedRecord = nil
                        showingEditor = true
                    }
                }
                ToolbarItem(placement: .topBarLeading) {
                    Button("锁定") { security.lock() }
                }
            }
            .sheet(isPresented: $showingEditor) {
                CaseEditorView(editing: selectedRecord)
            }
            .sheet(isPresented: $showingExport) {
                ExportView(records: filtered)
            }
        }
    }
}

struct CaseEditorView: View {
    @EnvironmentObject private var store: CaseStore
    @Environment(\.dismiss) private var dismiss

    let editing: CaseRecord?

    @State private var caseDate = ""
    @State private var patient = ""
    @State private var title = ""
    @State private var examResult = ""
    @State private var treatmentAdvice = ""
    @State private var aiInterpretation = ""
    @State private var notes = ""
    @State private var category = "未分类"
    @State private var errorText = ""

    var body: some View {
        NavigationStack {
            Form {
                Section("基础信息") {
                    TextField("日期 YYYY-MM-DD", text: $caseDate)
                    TextField("患者姓名", text: $patient)
                    TextField("标题", text: $title)
                    Picker("分类", selection: $category) {
                        ForEach(store.categories, id: \.self) { item in
                            Text(item).tag(item)
                        }
                    }
                }

                Section("检查结果") {
                    TextEditor(text: $examResult)
                        .frame(minHeight: 120)
                }

                Section("药方/处置意见") {
                    TextEditor(text: $treatmentAdvice)
                        .frame(minHeight: 160)
                    HStack {
                        Button("一键清空") { treatmentAdvice = "" }
                        Spacer()
                        Button("AI专业解读") {
                            aiInterpretation = AIInterpreter.buildInterpretation(exam: examResult, treatment: treatmentAdvice)
                        }
                    }
                }

                Section("AI解读") {
                    TextEditor(text: $aiInterpretation)
                        .frame(minHeight: 140)
                }

                Section("备注") {
                    TextEditor(text: $notes)
                        .frame(minHeight: 120)
                }

                if !errorText.isEmpty {
                    Text(errorText).foregroundColor(.red)
                }
            }
            .navigationTitle(editing == nil ? "新增病例" : "编辑病例")
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Button("取消") { dismiss() }
                }
                ToolbarItem(placement: .topBarTrailing) {
                    Button("保存") { save() }
                }
            }
            .onAppear(perform: fillFromRecord)
        }
    }

    private func fillFromRecord() {
        let source = editing
        caseDate = source?.caseDate ?? isoDate(Date())
        patient = source?.patient ?? ""
        title = source?.title ?? ""
        examResult = source?.examResult ?? ""
        treatmentAdvice = source?.treatmentAdvice ?? ""
        aiInterpretation = source?.aiInterpretation ?? ""
        notes = source?.notes ?? ""
        category = source?.category ?? "未分类"
    }

    private func save() {
        errorText = ""
        guard !patient.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
            errorText = "患者姓名必填"
            return
        }

        let finalTitle = title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            ? "\(patient)-\(caseDate)-就诊记录"
            : title

        let record = CaseRecord(
            id: editing?.id ?? "case_\(UUID().uuidString)",
            caseDate: caseDate,
            patient: patient,
            title: finalTitle,
            examResult: examResult,
            treatmentAdvice: treatmentAdvice,
            aiInterpretation: aiInterpretation,
            notes: notes,
            category: category,
            imagePaths: editing?.imagePaths ?? [],
            createdAt: editing?.createdAt ?? Date(),
            updatedAt: Date()
        )

        do {
            try store.upsert(record)
            dismiss()
        } catch let saveError {
            self.errorText = saveError.localizedDescription
        }
    }

    private func isoDate(_ date: Date) -> String {
        let formatter = DateFormatter()
        formatter.dateFormat = "yyyy-MM-dd"
        return formatter.string(from: date)
    }
}

struct ExportView: View {
    @EnvironmentObject private var store: CaseStore
    @Environment(\.dismiss) private var dismiss

    let records: [CaseRecord]
    @State private var markdown = ""

    var body: some View {
        NavigationStack {
            VStack(spacing: 12) {
                TextEditor(text: .constant(markdown))
                    .font(.system(.footnote, design: .monospaced))
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .padding(8)
                    .background(Color(white: 0.95))
                    .clipShape(RoundedRectangle(cornerRadius: 12))

                ShareLink(item: markdown) {
                    Text("分享/复制 Markdown")
                        .frame(maxWidth: .infinity)
                }
                .buttonStyle(.borderedProminent)
            }
            .padding()
            .navigationTitle("导出")
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("关闭") { dismiss() }
                }
            }
            .onAppear {
                markdown = store.exportMarkdown(records).markdown
            }
        }
    }
}
