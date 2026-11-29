import { configureStore, createSlice } from '@reduxjs/toolkit';
const checkout = createSlice({ name: 'checkout', initialState: { step: 'catalog' }, reducers: {} });
export const store = configureStore({ reducer: { checkout: checkout.reducer } });
export type RootState = ReturnType<typeof store.getState>;
