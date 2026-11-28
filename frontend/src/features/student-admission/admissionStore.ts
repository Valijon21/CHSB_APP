import { defineStore } from 'pinia';
import { ref } from 'vue';
import type { RosterMatch } from '../../entities/roster/model';
import { api } from '../../shared/api';

export type AdmissionState = 'idle' | 'looking_up' | 'match_found' | 'admitted' | 'error';

export const useStudentAdmissionStore = defineStore('studentAdmission', () => {
  const currentMatch = ref<RosterMatch | null>(null);
  const status = ref<AdmissionState>('idle');
  const errorMessage = ref<string | null>(null);
  const confirmedStudent = ref<RosterMatch | null>(null);
  const activeAssessmentId = ref<string | null>(null);

  async function lookup(tenantSlug: string, rosterCode: string): Promise<boolean> {
    const trimmed = rosterCode.trim().toUpperCase();
    if (!trimmed) {
      errorMessage.value = "Iltimos, o'quvchi kodingizni kiriting.";
      status.value = 'error';
      return false;
    }

    status.value = 'looking_up';
    errorMessage.value = null;
    currentMatch.value = null;

    try {
      const result = await api.roster.lookup({
        tenantSlug,
        rosterCode: trimmed,
      });

      if (result.status === 'success') {
        currentMatch.value = result.match;
        status.value = 'match_found';
        return true;
      }

      errorMessage.value = result.message;
      status.value = 'error';
      return false;
    } catch {
      errorMessage.value = "Kutilmagan xatolik yuz berdi. Qaytadan urinib ko'ring.";
      status.value = 'error';
      return false;
    }
  }

  function confirmIdentity(selectedAssessmentId?: string): boolean {
    if (!currentMatch.value) {
      errorMessage.value = "Tasdiqlash uchun o'quvchi ma'lumoti topilmadi.";
      status.value = 'error';
      return false;
    }

    const available = currentMatch.value.availableAssessmentIds || [];
    const chosenId =
      (selectedAssessmentId && available.includes(selectedAssessmentId) ? selectedAssessmentId : null) ??
      available[0] ??
      null;

    if (!chosenId) {
      errorMessage.value = "Sizning sinfingiz yoki guruhingiz uchun hozircha faol imtihon biriktirilmagan.";
      activeAssessmentId.value = null;
      return false;
    }

    confirmedStudent.value = currentMatch.value;
    activeAssessmentId.value = chosenId;
    status.value = 'admitted';
    return true;
  }

  function reset() {
    currentMatch.value = null;
    status.value = 'idle';
    errorMessage.value = null;
    confirmedStudent.value = null;
    activeAssessmentId.value = null;
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem('chsb_student_session_token');
    }
  }

  return {
    currentMatch,
    status,
    errorMessage,
    confirmedStudent,
    activeAssessmentId,
    lookup,
    confirmIdentity,
    reset,
  };
});

