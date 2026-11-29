import {cloneElement,type ReactElement,type InputHTMLAttributes} from 'react';
import {brand,digits,isTestCard,luhn,type Card,type Customer} from './commerce';
import type {Step} from './store';

export type FieldKey=keyof Customer|Exclude<keyof Card,'installments'>;
export type FieldErrors=Partial<Record<FieldKey,string>>;
export const cleanCustomer=(c:Customer):Customer=>({name:c.name.trim(),email:c.email.trim(),phone:c.phone.trim(),address:c.address.trim(),city:c.city.trim(),department:c.department.trim()});

// Mirror the server's DTO limits without replacing server-side validation.
export function validateDetails(card:Card,customer:Customer,now=new Date()):FieldErrors {
  const e:FieldErrors={};
  const c=cleanCustomer(customer);
  if(card.holder.trim().length<2||card.holder.trim().length>100)e.holder='Enter a cardholder name (2–100 characters).';
  if(!luhn(card.number))e.number='Enter a valid 16-digit card number.';
  else if(!isTestCard(card.number))e.number='Only supported fictional Sandbox cards are accepted.';
  const month=Number(card.month),year=2000+Number(card.year);
  if(!/^\d{2}$/.test(card.month)||month<1||month>12)e.month='Use a month from 01 to 12.';
  if(!/^\d{2}$/.test(card.year)||year<now.getFullYear())e.year='Enter a valid future expiry year (YY).';
  else if(!e.month&&year===now.getFullYear()&&month<now.getMonth()+1)e.month='This card has expired.';
  if(!/^\d{3}$/.test(card.cvc))e.cvc='Enter exactly 3 digits.';
  if(c.name.length<2||c.name.length>100)e.name='Enter a full name (2–100 characters).';
  if(c.email.length>160||!/^\S+@[^\s@]+\.[^\s@]+$/.test(c.email)||c.email.split('@').length!==2)e.email='Enter a valid email address.';
  if(!/^\+?[0-9]{7,15}$/.test(c.phone))e.phone='Use 7–15 digits, with an optional + prefix.';
  if(c.address.length<5||c.address.length>200)e.address='Enter a complete address (5–200 characters).';
  if(c.city.length<2||c.city.length>80)e.city='Enter a city (2–80 characters).';
  if(c.department.length<2||c.department.length>80)e.department='Enter a department (2–80 characters).';
  return e;
}

export function CheckoutField({field,label,error,onBlur,children}:{field:FieldKey;label:string;error?:string;onBlur:()=>void;children:ReactElement<InputHTMLAttributes<HTMLInputElement>>}){
  const id='field-'+field;
  return <div className="checkout-field"><label htmlFor={id}>{label}</label>{cloneElement(children,{id,onBlur,'aria-invalid':!!error,'aria-describedby':error?id+'-error':undefined})}{error&&<small className="field-error" id={id+'-error'}>{error}</small>}</div>;
}

export function CardPreview({card}:{card:Card}){
  const network=brand(card.number),number=digits(card.number);
  const ending=number.length===16?number.slice(-4):'••••';
  return <div className="card-preview" aria-hidden="true"><div className="card-preview-top"><span>NOVA <small>DEMO CARD</small></span><span className="card-network" data-network={network}>{network==='Mastercard'?<><i/><i/><small>mastercard</small></>:network}</span></div><div className="card-chip"><i/><i/><i/></div><div className="card-preview-number">•••• &nbsp; •••• &nbsp; •••• &nbsp; {ending}</div><div className="card-preview-bottom"><span><small>CARDHOLDER</small>{card.holder.trim()||'DEMO BUYER'}</span><span><small>VALID THRU</small>{card.month||'MM'}/{card.year||'YY'}</span></div></div>;
}

export function CheckoutProgress({step}:{step:Step}){
  const active=step==='details'?0:step==='summary'?1:2;
  return <ol className="checkout-progress" aria-label="Checkout progress">{['Details','Review','Result'].map((label,i)=><li key={label} aria-current={i===active?'step':undefined} data-state={i<active?'done':i===active?'active':'next'}><span aria-hidden="true">{i<active?'✓':i+1}</span><b>{label}</b></li>)}</ol>;
}
