import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import BsbTaskRenderer from '@/features/assessment/components/BsbTaskRenderer.vue';
import type { Question } from '@/entities/assessment/model';

describe('BSB Math Symbol Keypad & Rubric Hints Renderer', () => {
  const algebraQuestion: Question = {
    id: 'q-alg-1',
    order: 1,
    cognitiveLevel: '(Q)',
    points: 4,
    blocks: [{ type: 'paragraph', text: '1-topshiriq' }],
    options: [],
    taskType: 'open_text',
    rubricCriteria: [
      {
        id: 'rub-1',
        criterion: "Javob: 1) -372; 2) 25,8",
        fullScore: 4,
        partialScore: 2,
        zeroScore: 0,
        guideline: "Har bir to'g'ri javob uchun 2 balldan jami 4 ball",
      },
    ],
  };

  it('toggles math keypad and inserts math symbol into answer payload', async () => {
    const wrapper = mount(BsbTaskRenderer, {
      props: {
        question: algebraQuestion,
        modelValue: '',
        compact: true,
      },
    });

    expect(wrapper.text()).toContain('Baholash mezoni (Deskriptor)');
    expect(wrapper.text()).toContain("Har bir to'g'ri javob uchun 2 balldan");

    const toggleMath = wrapper.findAll('button').find((b) => b.text().includes('Matematik belgilar'));
    expect(toggleMath).toBeDefined();
    await toggleMath!.trigger('click');

    const rootBtn = wrapper.findAll('button').find((b) => b.text().trim() === '∛');
    expect(rootBtn).toBeDefined();
    await rootBtn!.trigger('mousedown');

    const emitted = wrapper.emitted('update:modelValue');
    expect(emitted).toBeTruthy();
    const lastVal = emitted![emitted!.length - 1]![0] as string;
    expect(JSON.parse(lastVal).general).toContain('∛');
  });
});
