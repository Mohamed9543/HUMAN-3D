import { create } from 'zustand';
import { assistant } from '@/lib/assistant';

/** The conversation with HUMAN AI. It lives in memory only: closing the tab forgets it, and nothing is sent anywhere. */
export const useAsk = create((set, get) => ({
  turns: [], // { id, question, answer | error }
  async ask(catalog, question, about) {
    const { turns } = get();
    if (turns.some((t) => !t.answer && !t.error)) return;
    const id = (turns.at(-1)?.id ?? 0) + 1;
    set({ turns: [...turns, { id, question }] });
    const settle = (result) => set((s) => ({ turns: s.turns.map((t) => (t.id === id ? { ...t, ...result } : t)) }));
    try {
      settle({ answer: await assistant.ask({ question, about: about ?? turns.findLast((t) => t.answer)?.answer.about, catalog }) });
    } catch (error) {
      console.error(error);
      settle({ error: true });
    }
  },
  clear: () => set({ turns: [] }),
}));
