import { create } from 'zustand';
import { api } from '@/lib/api';
import { useStudy } from './useStudy';

export const ROLES = { SUPER_ADMIN: 'Administrator', EDUCATOR: 'Educator', STUDENT: 'Student', USER: 'Reader' };
export const seesResults = (user) => ['SUPER_ADMIN', 'EDUCATOR'].includes(user?.role);

export const useAccount = create((set, get) => {
  const enter = ({ user }) => {
    set({ user, ready: true, offline: false, unsaved: false });
    if (user) { useStudy.getState().claim(user.id); get().sync(); }
  };
  const leave = () => {
    set({ user: null, unsaved: false });
    useStudy.getState().release();
  };

  let running = null;
  async function send(keepalive) {
    do {
      const { user } = get();
      const { owner, outbox, settle } = useStudy.getState();
      if (!user || owner !== user.id) return;
      const ops = outbox.slice(0, 200);
      settle(user.id, ops, await api('/users/progress/sync', { method: 'POST', body: { user: user.id, ops }, keepalive }));
    } while (useStudy.getState().outbox.length);
    set({ unsaved: false });
  }

  return {
    user: null,
    ready: false, // false until the server has said who is signed in, or could not be reached
    offline: false, // the server did not answer
    unsaved: false, // the last attempt to save failed. The outbox keeps the changes

    refresh: () => api('/auth/me').then(enter, () => set({ ready: true, offline: true })),
    /** Sends what waits and fetches what other devices did. Never throws: see `unsaved`. */
    sync: ({ keepalive = false } = {}) => {
      running ??= send(keepalive).catch((e) => {
        set({ unsaved: true });
        if (e.status === 401) set({ user: null });
        if (e.code === 'other_account') get().refresh();
      }).finally(() => { running = null; });
      return running;
    },

    register: async (values) => enter(await api('/auth/register', { method: 'POST', body: values })),
    signIn: async (values) => enter(await api('/auth/login', { method: 'POST', body: values })),
    /** Sends the last changes first, because signing out removes them from this browser. */
    signOut: async ({ force = false } = {}) => {
      if (!force) {
        await get().sync();
        if (get().unsaved) throw new Error('Your latest activity could not be saved to your account. If you sign out now, it is lost.');
      }
      await api('/auth/logout', { method: 'POST' });
      leave();
    },
    rename: async (name) => set(await api('/users/me', { method: 'PATCH', body: { name } })),
    changePassword: (body) => api('/users/me/password', { method: 'PUT', body }),
    deleteAccount: async (password) => { await api('/users/me', { method: 'DELETE', body: { password } }); leave(); },
  };
});
