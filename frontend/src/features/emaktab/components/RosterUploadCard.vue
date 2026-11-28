<script setup lang="ts">
import { ref } from 'vue';
import { parseExcelFileClientSide } from '../services/clientExcelParser';
import { downloadXlsWorkbook } from '../../../shared/utils/xlsExport';

const emit = defineEmits<{
  (e: 'import-roster', content: string): void;
}>();

const activeTab = ref<'file' | 'text'>('file');
const pastedText = ref<string>('');
const isDragging = ref<boolean>(false);
const fileName = ref<string | null>(null);
const fileError = ref<string | null>(null);

function handleFileSelect(event: Event) {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  if (file) {
    void processFile(file);
  }
}

function handleDrop(event: DragEvent) {
  isDragging.value = false;
  const file = event.dataTransfer?.files?.[0];
  if (file) {
    void processFile(file);
  }
}

async function processFile(file: File) {
  fileName.value = file.name;
  fileError.value = null;
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.xls') || lower.endsWith('.xlsx')) {
    try {
      const parsed = await parseExcelFileClientSide(file);
      if (!parsed.success || parsed.students.length === 0) {
        fileError.value = parsed.error || "Excel (.xls) fayldan o'quvchilar ro'yxati topilmadi.";
        return;
      }
      const lines = ["T/r,eMaktab ID,O'quvchi F.I.SH,Jinsi"];
      parsed.students.forEach((s, idx) => {
        const emk = s.emaktabId || `EMK-${1001 + idx}`;
        const gender = s.gender === 'F' ? 'F' : 'M';
        lines.push(`${idx + 1},${emk},"${s.fullName.replace(/"/g, '""')}",${gender}`);
      });
      emit('import-roster', lines.join('\n'));
      return;
    } catch {
      fileError.value = "XLS faylni o'qishda xatolik yuz berdi.";
      return;
    }
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    const text = e.target?.result as string;
    if (text) {
      emit('import-roster', text);
    }
  };
  reader.readAsText(file, 'UTF-8');
}

function handleTextSubmit() {
  if (pastedText.value.trim()) {
    emit('import-roster', pastedText.value);
  }
}

function downloadSample() {
  downloadXlsWorkbook(
    'eMaktab_sinf_namuna.xls',
    [
      ['T/r', 'eMaktab ID', "O'quvchi F.I.SH", 'Jinsi'],
      [1, '1000001990090', 'Abduraximova Zuxra Farxod qizi', 'F'],
      [2, '1000001990102', 'Abdusattorova Xayrixon', 'F'],
      [3, '1000001990115', "Olimov Jasurbek Anvarovich", 'M'],
    ],
    'eMaktab Namuna'
  );
}
</script>

<template>
  <div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-2xs">
    <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
      <div>
        <h3 class="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <svg class="w-5 h-5 text-teal-600 dark:text-teal-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          eMaktab Sinf Ro'yxatini Yuklash
        </h3>
        <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          eMaktab jurnalidan eksport qilingan XLS (Excel) fayl yoki o'quvchilar ro'yxati matnini yuklang
        </p>
      </div>

      <div class="flex items-center gap-2">
        <button
          type="button"
          @click="downloadSample"
          class="text-xs font-medium text-teal-600 dark:text-teal-400 hover:text-teal-700 dark:hover:text-teal-300 flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-teal-200 dark:border-teal-800/60 hover:bg-teal-50 dark:hover:bg-teal-900/20 transition-colors cursor-pointer"
        >
          <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
          Namuna XLS yuklash
        </button>

        <!-- Tab almashtirish -->
        <div class="flex rounded-lg bg-slate-100 dark:bg-slate-700/60 p-0.5 text-xs font-semibold">
          <button
            type="button"
            :class="[
              'px-3 py-1 rounded-md transition-all',
              activeTab === 'file'
                ? 'bg-white dark:bg-slate-800 text-teal-600 dark:text-teal-400 shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white',
            ]"
            @click="activeTab = 'file'"
          >
            Fayl
          </button>
          <button
            type="button"
            :class="[
              'px-3 py-1 rounded-md transition-all',
              activeTab === 'text'
                ? 'bg-white dark:bg-slate-800 text-teal-600 dark:text-teal-400 shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white',
            ]"
            @click="activeTab = 'text'"
          >
            Matn nusxasi
          </button>
        </div>
      </div>
    </div>

    <div v-if="fileError" class="mb-3 p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs">
      {{ fileError }}
    </div>

    <!-- 1. Fayl yuklash (Dropzone) -->
    <div
      v-if="activeTab === 'file'"
      class="border-2 border-dashed rounded-xl p-6 text-center transition-colors"
      :class="[
        isDragging
          ? 'border-teal-500 bg-teal-50/50 dark:bg-teal-950/20'
          : 'border-slate-300 dark:border-slate-600 hover:border-teal-400 dark:hover:border-teal-500',
      ]"
      @dragover.prevent="isDragging = true"
      @dragleave.prevent="isDragging = false"
      @drop.prevent="handleDrop"
    >
      <input
        type="file"
        id="roster-file-input"
        accept=".xls,.xlsx,.csv,.txt"
        class="hidden"
        @change="handleFileSelect"
      />
      <label for="roster-file-input" class="cursor-pointer flex flex-col items-center">
        <div class="w-12 h-12 rounded-full bg-teal-50 dark:bg-teal-900/40 text-teal-600 dark:text-teal-400 flex items-center justify-center mb-3">
          <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
          </svg>
        </div>
        <span class="text-sm font-bold text-slate-800 dark:text-white">
          {{ fileName ? fileName : "eMaktab XLS (yoki XLSX / CSV) faylini bu yerga tashlang" }}
        </span>
        <span class="text-xs text-slate-500 dark:text-slate-400 mt-1">
          yoki kompyuterdan tanlash uchun bosing
        </span>
      </label>
    </div>

    <!-- 2. Matn kiritish (Textarea) -->
    <div v-else class="space-y-3">
      <textarea
        v-model="pastedText"
        rows="4"
        placeholder="Masalan:&#10;1. O'ktamov Jasur&#10;2. Aliyeva Madina&#10;3. Boboyev Sardor"
        class="w-full text-xs font-mono p-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900/50 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
      ></textarea>
      <div class="flex justify-end">
        <button
          type="button"
          @click="handleTextSubmit"
          :disabled="!pastedText.trim()"
          class="px-4 py-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold transition-colors shadow-2xs"
        >
          Ro'yxatni Tahlil Qilish
        </button>
      </div>
    </div>
  </div>
</template>
