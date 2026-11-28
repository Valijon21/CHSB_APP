# CHSB Platform — XLS Eksport/Import, BSB Algebra Formati, Overflow va Aniq Sinf Biriktirish Rejasi

## Maqsad
1. **Layout & Overflow tuzatish:** `StaffLayout` va asosiy sahifalarda konteyner chetidagi ortiqcha scrollbar va gorizontal overflowni yo'qotish.
2. **Butun loyihada `.xls` formati:** eMaktab sinxronizatsiyasi, o'quvchilar import/shabloni, natijalar, sinf natijalari va hisobot eksportlarini haqiqiy `.xls` (BIFF8 Excel) ga o'tkazish (yuklashda `.xlsx`/`.csv`/`.txt` bilan ham mos).
3. **Aniq sinflarni biriktirish (`10-A`, `10-B`, ...):** Imtihon yaratish/tahrirlashda maktabdagi mavjud aniq sinflarni tanlash (`targetClassIds`) va o'quvchi Roster kodini kiritganda faqat o'z sinfiga biriktirilgan imtihonlarni ko'rishi/topshirishini ta'minlash.
4. **3 ta BSB PDF asosida Algebra/Matematika formati:** BSB da `25 ball` / `50 ball` erkin tanlovi, topshiriq turi/kutilayotgan javob/deskriptor bosqichlari, o'quvchi uchun matematik belgilar paneli + rasm yuklash, o'qituvchi tekshiruvida deskriptor bo'yicha qisman ball qo'yish.

---

## Task 1 — Overflow va Scrollbar Tuzatish
- **Fayllar:** `frontend/src/app/layouts/StaffLayout.vue`, `frontend/src/features/emaktab/views/EmaktabSyncView.vue`, `frontend/src/features/emaktab/components/ReconciliationGrid.vue`
- **Ishlar:**
  - `StaffLayout.vue` dagi `<main>` da `max-w-7xl mx-auto` ni ichki o'rab turuvchi `<div>` ga ko'chirish, `<main>` da `overflow-y-auto overflow-x-hidden` qoldirish (scrollbar viewport chetiga o'tadi).
  - `EmaktabSyncView.vue` va ichki jadvallarda ortiqcha padding/width overflowni bartaraf etish.
- **Tekshiruv:** Typecheck + mavjud UI testlar.

## Task 2 — Butun Loyihada `.xls` Yuklash va Eksport
- **Fayllar:**
  - `frontend/src/shared/utils/xlsExport.ts` (yangi umumiy BIFF8 `.xls` generatsiya va yuklab olish yordamchisi)
  - `frontend/src/features/emaktab/components/RosterUploadCard.vue` (`parseExcelFileClientSide` orqali `.xls` o'qish, `accept=".xls,.xlsx,.csv,.txt"`, namuna `.xls`)
  - `frontend/src/features/emaktab/components/SyncActionsBar.vue`, `EmaktabSyncView.vue`, `emaktabSyncStore.ts`, `emaktabExportService.ts`
  - `frontend/src/features/organization/components/BulkStudentImportModal.vue` (`oquvchilar_shablon.xls`)
  - `frontend/src/features/teacher/results/TeacherResultsView.vue`, `TeacherClassDetailView.vue`, `TeacherReportsView.vue`, `TeacherStudentsView.vue`
- **Tekshiruv:** Vitest unit testlar (`xlsExport` va `emaktab-export` testlari).

## Task 3 — Aniq Sinflarga Biriktirish (`targetClassIds`) va Roster Kod Filtrlash
- **Fayllar:**
  - `prisma/schema.prisma` + `backend/app/db/schema_sync.py` (`assessments.target_class_ids`)
  - `backend/app/api/v1/endpoints/assessments.py`, `auth.py`, `students.py`, `classes.py`
  - `frontend/src/entities/assessment/model.ts`, `RealAssessmentRepository.ts`
  - `frontend/src/features/teacher/assessments/CreateAssessmentModal.vue`, `TeacherAssessmentsView.vue`, `StudentVerifyView.vue`
- **Ishlar:**
  - `Assessment` da `targetClassIds: string[]` saqlash; bo'sh bo'lsa butun `gradeLevel` ga tegishli bo'ladi.
  - O'quvchi Roster kodi kiritilganda va `POST /attempts` da sinf mosligi tekshiriladi (`classGroupId in targetClassIds`), mos kelmasa aniq xabar beriladi.
  - Modalda `gradeLevel` bo'yicha mavjud sinflarni (`10-A sinf`, `10-B sinf`, ...) checkboxlar orqali tanlash.
- **Tekshiruv:** Pytest integratsion test (`test_class_targeted_assessment_roster_admission`) + Vitest test.

## Task 4 — BSB Algebra/Matematika Formati (25/50 ball, Deskriptor, Math Klaviatura, Rasm)
- **Fayllar:**
  - `frontend/src/entities/assessment/model.ts` (rubric/deskriptor, `expectedAnswer`, `taskType`)
  - `frontend/src/features/teacher/assessments/CreateAssessmentModal.vue` (`25`/`50` ball tugmalari, topshiriq deskriptor bosqichlari va kutilayotgan javob kiritish, 8-9-sinf Algebra 25-ball shabloni)
  - `frontend/src/features/assessment/components/BsbTaskRenderer.vue` (matematik belgilar klaviaturasi + rasm/chizma yuklash preview)
  - `frontend/src/features/teacher/results/TeacherResultsView.vue` (javob rasmi ko'rinishi + deskriptor bosqichlari bo'yicha qisman ball belgilash)
  - `backend/app/api/v1/endpoints/assessments.py` (rubricJson / answersJson to'liq uzatilishi)
- **Tekshiruv:** BSB algebra/math unit testlari va rubric grading pytest.

## Task 5 — Yakuniy Tekshiruv va Lokal Git Commit
- `pytest backend/tests -q`, `npm --prefix frontend run typecheck`, `lint`, `test`, `build`.
- Lokal serverlarni (`8000`, `5174`) ish holatida tekshirish va faqat lokal `git commit` qilish.
