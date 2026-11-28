import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import CreateAssessmentModal from '@/features/teacher/assessments/CreateAssessmentModal.vue';

function attachPdfToWrapper(wrapper: ReturnType<typeof mount>, fileName = 'test-exam.pdf') {
  const file = new File(['%PDF-1.4 sample binary content'], fileName, { type: 'application/pdf' });
  const input = wrapper.find('input[type="file"]');
  Object.defineProperty(input.element, 'files', {
    value: [file],
    configurable: true,
  });
  return { file, input };
}

describe('CreateAssessmentModal Original PDF Mode', () => {
  it('requires a PDF file when submitting in Asl PDF mode', async () => {
    const wrapper = mount(CreateAssessmentModal, {
      props: { isOpen: true },
    });

    await wrapper.find('input[placeholder*="Masalan"]').setValue('Informatika 9-sinf 1-CHSB');
    await wrapper.find('form').trigger('submit');

    expect(wrapper.emitted('create')).toBeUndefined();
    expect(wrapper.text()).toContain('Asl PDF rejimida imtihon PDF fayli yuklanishi shart');
  });

  it('emits CHSB assessment payload with answerKey and pdfFile without extracting questions', async () => {
    const wrapper = mount(CreateAssessmentModal, {
      props: { isOpen: true },
    });

    await wrapper.find('input[placeholder*="Masalan"]').setValue('Matematika 9-sinf 1-CHSB');
    const { file, input } = attachPdfToWrapper(wrapper, 'math-chsb.pdf');
    await input.trigger('change');

    expect(wrapper.text()).toContain('math-chsb.pdf');

    const keyInput = wrapper.find('input[aria-label="CHSB javoblar kaliti matni"]');
    await keyInput.setValue('1-B, 2-C, 3-D');

    await wrapper.find('form').trigger('submit');
    const emitted = wrapper.emitted('create');
    expect(emitted).toBeTruthy();
    const payload = emitted![0]![0] as Record<string, unknown>;
    expect(payload.assessmentType).toBe('CHSB');
    expect(payload.pdfFile).toBe(file);
    expect(payload.questions).toBeUndefined();
    expect(String(payload.answerKey)).toContain('1-B, 2-C, 3-D');
  });

  it('emits BSB assessment payload with written/subquestion answer sheet and pdfFile', async () => {
    const wrapper = mount(CreateAssessmentModal, {
      props: { isOpen: true },
    });

    await wrapper.find('input[placeholder*="Masalan"]').setValue('Informatika 7-sinf 1-BSB');
    const typeSelect = wrapper.findAll('select')[2]!;
    await typeSelect.setValue('BSB');

    const { file, input } = attachPdfToWrapper(wrapper, '7-sinf-bsb.pdf');
    await input.trigger('change');

    // Set task 1 to 3 sub-parts (a, b, c)
    const firstBandSelect = wrapper.find('select[aria-label="1-topshiriq bandlari"]');
    await firstBandSelect.setValue('3');

    await wrapper.find('form').trigger('submit');
    const emitted = wrapper.emitted('create');
    expect(emitted).toBeTruthy();
    const payload = emitted![0]![0] as {
      assessmentType: string;
      pdfFile: File;
      questions: Array<{ taskType?: string; options?: unknown[]; subQuestions?: Array<{ label: string }> }>;
    };
    expect(payload.assessmentType).toBe('BSB');
    expect(payload.pdfFile).toBe(file);
    expect(payload.questions.length).toBeGreaterThan(0);
    expect(payload.questions[0]!.options).toEqual([]);
    expect(payload.questions[0]!.taskType).toBe('subquestions');
    expect(payload.questions[0]!.subQuestions?.map((s) => s.label)).toEqual(['a)', 'b)', 'c)']);
  });

  it('does not include fake Standart Shablon auto generator and supports editAssessment mode', async () => {
    const wrapper = mount(CreateAssessmentModal, {
      props: {
        isOpen: true,
        editAssessment: {
          id: 'asm-1',
          tenantId: 'tenant-al-xorazmiy',
          title: 'Eski nom',
          subject: 'Matematika',
          assessmentType: 'CHSB',
          grade: 10,
          quarter: 1,
          assessmentNumber: 1,
          durationMinutes: 40,
          durationSeconds: 2400,
          questionCount: 15,
          maxScore: 40,
          targetGroup: 'all',
          hasPdf: true,
          sourcePdfName: '10-sinf.pdf',
          status: 'available',
        },
      },
    });

    expect(wrapper.find('input[value="auto"]').exists()).toBe(false);
    expect(wrapper.text()).toContain('Imtihonni Tahrirlash');

    const titleInput = wrapper.find('input[placeholder*="Masalan"]');
    await titleInput.setValue('Yangilangan nom');
    await wrapper.find('form').trigger('submit');

    const emittedUpdate = wrapper.emitted('update');
    expect(emittedUpdate).toBeTruthy();
    expect((emittedUpdate![0]![0] as { id: string; input: { title: string } }).id).toBe('asm-1');
    expect((emittedUpdate![0]![0] as { id: string; input: { title: string } }).input.title).toBe('Yangilangan nom');
  });

  it('supports 25-ball Algebra/Math BSB preset with descriptors and specific class targeting', async () => {
    const { createPinia, setActivePinia } = await import('pinia');
    const pinia = createPinia();
    setActivePinia(pinia);
    const { useTeacherStore } = await import('@/features/teacher/teacherStore');
    const teacherStore = useTeacherStore();
    teacherStore.addClass({
      id: 'cls-10-a',
      schoolId: 'sch-1',
      tenantId: 'tenant-1',
      name: '10-A sinf',
      grade: 10,
      academicYear: '2026-2027',
      studentCount: 25,
    });
    teacherStore.addClass({
      id: 'cls-10-b',
      schoolId: 'sch-1',
      tenantId: 'tenant-1',
      name: '10-B sinf',
      grade: 10,
      academicYear: '2026-2027',
      studentCount: 24,
    });

    const wrapper = mount(CreateAssessmentModal, {
      props: { isOpen: true },
      global: { plugins: [pinia] },
    });

    // Select Grade 10 and BSB
    const gradeSelect = wrapper.findAll('select')[1]!;
    await gradeSelect.setValue('10');
    const typeSelect = wrapper.findAll('select')[2]!;
    await typeSelect.setValue('BSB');

    // Pick ONLY 10-A sinf
    const btn10A = wrapper.findAll('button').find((b) => b.text().includes('10-A sinf'));
    expect(btn10A).toBeDefined();
    await btn10A!.trigger('click');

    // Switch to 25-ball Algebra/Mat preset
    const btn25 = wrapper.findAll('button').find((b) => b.text().includes('25 ball (Algebra/Mat)'));
    expect(btn25).toBeDefined();
    await btn25!.trigger('click');

    const { input } = attachPdfToWrapper(wrapper, '8-9-algebra-3bsb.pdf');
    await input.trigger('change');
    await wrapper.find('form').trigger('submit');

    const emitted = wrapper.emitted('create');
    expect(emitted).toBeTruthy();
    const payload = emitted![0]![0] as {
      maxScore: number;
      targetClassIds: string[];
      questions: Array<{ points: number; rubric?: unknown[] }>;
    };
    expect(payload.maxScore).toBe(25);
    expect(payload.targetClassIds).toEqual(['cls-10-a']);
    expect(payload.questions.length).toBe(5);
    expect(payload.questions.reduce((s, q) => s + q.points, 0)).toBe(25);
    expect(Array.isArray(payload.questions[0]!.rubric)).toBe(true);
  });
});
