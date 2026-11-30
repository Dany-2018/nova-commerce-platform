export interface Product { id:string; sku:string; name:string; description:string; imageUrl:string; priceCents:number; currency:string; availableStock:number }
export interface Customer {name:string; email:string; phone:string; address:string; city:string; department:string}
export interface Amounts {subtotalCents:number; baseFeeCents:number; deliveryFeeCents:number; totalCents:number; currency:string}
export interface Payment extends Amounts {reference:string;status:'PENDING'|'APPROVED'|'DECLINED'|'VOIDED'|'ERROR';submissionStatus:string;providerId:string|null;deliveryCreated:boolean}
export interface Checkout {id:string;status:string;productId:string;quantity:number;expiresAt:string;customer:Pick<Customer,'name'|'email'|'phone'>|null;address:string|null;city:string|null;department:string|null;amounts:Amounts;transaction?:Payment|null}
export interface Session {id:string;token:string}
export interface Config {baseUrl:string;publicKey:string;acceptance:{token:string;permalink:string};personalData:{token:string;permalink:string}}
export interface Card {number:string;holder:string;month:string;year:string;cvc:string;installments:number}
export const blankCustomer:Customer={name:'',email:'',phone:'',address:'',city:'',department:''};
export const blankCard:Card={number:'',holder:'',month:'',year:'',cvc:'',installments:1};
export const money=(cents:number)=>new Intl.NumberFormat('es-CO',{style:'currency',currency:'COP',maximumFractionDigits:0}).format(cents/100);
export const digits=(v:string)=>v.replace(/\D/g,'');
export const brand=(v:string)=>/^4/.test(digits(v))?'VISA':/^(5[1-5]|2[2-7])/.test(digits(v))?'Mastercard':'Card';
export function luhn(v:string){const n=digits(v);return n.length===16 && [...n].reverse().reduce((s,c,i)=>{let x=Number(c)*(i%2?2:1);return s+(x>9?x-9:x)},0)%10===0;}
export function validCard(c:Card,now=new Date()) {const n=digits(c.number),m=Number(c.month),y=2000+Number(c.year);return luhn(n)&&c.holder.trim().length>=5&&c.holder.trim().length<=100&&/^\d{2}$/.test(c.month)&&m>=1&&m<=12&&/^\d{2}$/.test(c.year)&&(y>now.getFullYear()||(y===now.getFullYear()&&m>=now.getMonth()+1))&&/^\d{3}$/.test(c.cvc)&&Number.isInteger(c.installments)&&c.installments>=1&&c.installments<=36;}
export const isTestCard=(n:string)=>['4242424242424242','4111111111111111'].includes(digits(n));
export function fromCheckout(c:Checkout):Customer {return {...blankCustomer,...c.customer,address:c.address??'',city:c.city??'',department:c.department??''};}
export class ApiError extends Error {constructor(readonly status:number,readonly code:string){super(code)}}
async function request<T>(path:string,method='GET',session?:Session,body?:unknown):Promise<T>{const response=await fetch('/api/v1'+path,{method,cache:'no-store',headers:{...(session?{'x-checkout-token':session.token}:{}),...(body!==undefined?{'Content-Type':'application/json'}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})}); const data=await response.json();if(!response.ok)throw new ApiError(response.status,typeof data.code==='string'?data.code:'REQUEST_FAILED');return data as T;}
export const api={products:()=>request<Product[]>('/products'),config:()=>request<Config>('/checkouts/payment-config'),create:(productId:string)=>request<{checkout:Checkout;token:string}>('/checkouts','POST',undefined,{productId}),get:(s:Session)=>request<Checkout>('/checkouts/'+s.id,'GET',s),summary:(s:Session,c:Customer)=>request<Checkout>('/checkouts/'+s.id+'/summary','POST',s,c),pay:(s:Session,body:unknown)=>request<Payment>('/checkouts/'+s.id+'/pay','POST',s,body),reconcile:(s:Session,p:Payment)=>request<Payment>('/checkouts/'+s.id+'/transactions/'+encodeURIComponent(p.reference)+'/reconcile','POST',s)};
export type CardField = Exclude<keyof Card,'installments'>;
export class TokenizationError extends Error {
  constructor(readonly status:number,readonly fields:Partial<Record<CardField,string>>={}) {
    super(Object.keys(fields).length?'Please correct the highlighted card details. No payment was submitted.':status===422?'The payment provider could not validate your card. Check the test card details and try again.':status===429?'Too many requests. Please wait before trying again.':'Card verification is temporarily unavailable. No payment was submitted.');
    this.name='TokenizationError';
  }
}
// Translate known field names into safe UI copy. Never render raw provider messages or card data.
export function tokenizationError(status:number,payload:unknown):TokenizationError {
  const fields:Partial<Record<CardField,string>>={};
  const messages=(payload as {error?:{messages?:unknown}}|null)?.error?.messages;
  if(status===422&&messages&&typeof messages==='object') {
    const map:Record<string,[CardField,string]>={
      card_holder:['holder','Enter a cardholder name (5–100 characters).'],
      number:['number','Check the fictional card number.'],
      exp_month:['month','Check the expiration month (01–12).'],
      exp_year:['year','Check the expiration year (YY).'],
      cvc:['cvc','Check the 3-digit security code.']
    };
    for(const [key,[field,message]] of Object.entries(map)) {
      if(Object.prototype.hasOwnProperty.call(messages,key))fields[field]=message;
    }
  }
  return new TokenizationError(status,fields);
}
export async function tokenize(c:Card,config:Config):Promise<string>{if(config.baseUrl!=='https://api-sandbox.co.uat.wompi.dev/v1'||!config.publicKey.startsWith('pub_stagtest_')||!validCard(c)||!isTestCard(c.number))throw new Error('Use a supported fictional Sandbox card.');const response=await fetch(config.baseUrl+'/tokens/cards',{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+config.publicKey,'Content-Type':'application/json'},body:JSON.stringify({number:digits(c.number),card_holder:c.holder.trim(),exp_month:c.month,exp_year:c.year,cvc:c.cvc}),signal:AbortSignal.timeout(15000)});if(!response.ok){let body:unknown;try{body=await response.json();}catch{body=null;}throw tokenizationError(response.status,body);}const json=await response.json();if(typeof json.data?.id!=='string'||!json.data.id)throw new Error('Invalid token response.');return json.data.id;}
const storageKey='nova.checkout.v1';
export function loadSession():Session|null {try {const v=JSON.parse(sessionStorage.getItem(storageKey)||'null');return v&&typeof v.id==='string'&&typeof v.token==='string'&&/^[a-f0-9]{64}$/.test(v.token)?{id:v.id,token:v.token}:null;}catch{return null;}}
export function saveSession(s:Session|null){try{if(s)sessionStorage.setItem(storageKey,JSON.stringify(s));else sessionStorage.removeItem(storageKey);}catch{/* Storage may be disabled; in-memory flow remains usable. */}}
export function friendly(e:unknown){if(e instanceof ApiError){const messages:Record<string,string>={OUT_OF_STOCK:'This product is no longer available.',PRICE_CHANGED:'The price changed. Review the latest total before paying.',EXPIRED:'Your checkout expired. Start a new purchase.',CONFLICT:'This checkout cannot be changed. Check its status.',PROVIDER_UNAVAILABLE:'Payment service is temporarily unavailable.',NOT_FOUND:'Checkout not found.'};return messages[e.code]||'We could not complete that request.';}return e instanceof Error?e.message:'Something went wrong. Try again.';}
