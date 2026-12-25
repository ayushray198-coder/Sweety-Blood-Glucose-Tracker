import { createSlice } from '@reduxjs/toolkit';

const authSlice = createSlice({
  name: 'auth',
  initialState: { user: null, status: 'loading' },
  reducers: {
    sessionRestored(state, action) {
      state.user = action.payload ?? null;
      state.status = action.payload ? 'authenticated' : 'unauthenticated';
    },
    sessionLoading(state) {
      state.status = 'loading';
    },
    clearSession(state) {
      state.user = null;
      state.status = 'unauthenticated';
    },
  },
});

export const { clearSession, sessionLoading, sessionRestored } = authSlice.actions;
export default authSlice.reducer;
