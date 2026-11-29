import { configureStore, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type {Checkout,Payment,Product,Session} from './commerce';
export type Step='catalog'|'details'|'summary'|'processing'|'result';
interface CommerceState {products:Product[];session:Session|null;checkout:Checkout|null;payment:Payment|null;step:Step}
const initialState:CommerceState={products:[],session:null,checkout:null,payment:null,step:'catalog'};
const slice=createSlice({name:'checkout',initialState,reducers:{products(s,a:PayloadAction<Product[]>){s.products=a.payload},opened(s,a:PayloadAction<{session:Session;checkout:Checkout}>){s.session=a.payload.session;s.checkout=a.payload.checkout;s.payment=a.payload.checkout.transaction??null;s.step=s.payment?'result':'details'},review(s,a:PayloadAction<Checkout>){s.checkout=a.payload;s.step='summary'},step(s,a:PayloadAction<Step>){s.step=a.payload},result(s,a:PayloadAction<Payment>){s.payment=a.payload;s.step='result'},reset(s){s.checkout=null;s.session=null;s.payment=null;s.step='catalog'}}});
export const actions=slice.actions;
export const makeStore=()=>configureStore({reducer:{checkout:slice.reducer}});
export const store=makeStore();
export type RootState=ReturnType<typeof store.getState>;
export type AppDispatch=typeof store.dispatch;
