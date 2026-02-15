import { create } from 'zustand';

export const useAuthStore = create((set) => ({
  usuario: null,
  token: null,
  rol: null,

  setAuth: (usuario, token, rol) => set({ usuario, token, rol }),

  logout: () => set({ usuario: null, token: null, rol: null }),

  isAuthenticated: (state) => state.token !== null,
}));

export default useAuthStore;