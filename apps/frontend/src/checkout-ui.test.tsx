import {fireEvent,render,screen} from '@testing-library/react';
import {CardPreview,CheckoutField,CheckoutProgress,cleanCustomer,validateDetails} from './checkout-ui';
import {blankCard,blankCustomer,type Card,type Customer} from './commerce';
const now=new Date(2026,10,15);
const card:Card={number:'4242 4242 4242 4242',holder:'Demo Buyer',month:'11',year:'26',cvc:'123',installments:1};
const customer:Customer={name:'Demo Buyer',email:'buyer@example.com',phone:'+573000000000',address:'Calle 100 # 15-20',city:'Bogotá',department:'Bogotá DC'};
test('valid details and expiry in current month',()=>expect(validateDetails(card,customer,now)).toEqual({}));
test('all empty inputs produce actionable field errors',()=>expect(Object.keys(validateDetails(blankCard,blankCustomer,now))).toEqual(['holder','number','month','year','cvc','name','email','phone','address','city','department']));
test('rejects expired month and accepts a later year',()=>{expect(validateDetails({...card,month:'10'},customer,now).month).toMatch(/expired/);expect(validateDetails({...card,month:'01',year:'27'},customer,now)).toEqual({});});
test('validates month range, year, card checksum, CVC and holder limit',()=>{expect(validateDetails({...card,month:'13',year:'25',number:'1234',cvc:'12',holder:'x'.repeat(101)},customer,now)).toMatchObject({holder:expect.any(String),number:expect.any(String),month:expect.any(String),year:expect.any(String),cvc:expect.any(String)});expect(validateDetails({...card,month:'00'},customer,now).month).toBeDefined();});
test('rejects a Luhn-valid card outside the configured test allowlist',()=>expect(validateDetails({...card,number:'5555555555554444'},customer,now).number).toMatch(/Sandbox/));
test('checks delivery field limits and accepts accented names',()=>{expect(validateDetails(card,{name:'x'.repeat(101),email:'x'.repeat(161),phone:'abc',address:'x'.repeat(201),city:'x'.repeat(81),department:'x'.repeat(81)},now)).toMatchObject({name:expect.any(String),email:expect.any(String),phone:expect.any(String),address:expect.any(String),city:expect.any(String),department:expect.any(String)});expect(validateDetails(card,{...customer,email:'buyer@@example.com'},now).email).toBeDefined();expect(validateDetails(card,{...customer,name:'María José'},now)).toEqual({});});
test('normalizes only surrounding whitespace in delivery details',()=>expect(cleanCustomer({...customer,name:'  Demo Buyer ',email:' buyer@example.com ',phone:' +573000000000 ',address:' Calle 100 # 15-20 ',city:' Bogotá ',department:' Bogotá DC '})).toEqual(customer));
test('field has associated error and blur behavior',()=>{const blur=jest.fn();const {rerender}=render(<CheckoutField field="email" label="Email" error="Enter a valid email" onBlur={blur}><input/></CheckoutField>);const input=screen.getByLabelText('Email');expect(input).toHaveAttribute('aria-invalid','true');expect(input).toHaveAccessibleDescription('Enter a valid email');fireEvent.blur(input);expect(blur).toHaveBeenCalledTimes(1);rerender(<CheckoutField field="email" label="Email" onBlur={blur}><input/></CheckoutField>);expect(input).toHaveAttribute('aria-invalid','false');expect(screen.queryByText('Enter a valid email')).not.toBeInTheDocument();});
test('card preview masks number and never renders CVC',()=>{const {container,rerender}=render(<CardPreview card={blankCard}/>);expect(container).toHaveTextContent('MM/YY');rerender(<CardPreview card={card}/>);expect(container).toHaveTextContent('VISA');expect(container).not.toHaveTextContent('4242 4242 4242 4242');expect(container).not.toHaveTextContent('123');rerender(<CardPreview card={{...card,number:'5555555555554444'}}/>);expect(container).toHaveTextContent('mastercard');});
test.each(['details','summary','processing','result'] as const)('progress identifies current step: %s',step=>{const {container}=render(<CheckoutProgress step={step}/>);expect(container.querySelector('[aria-current="step"]')).toHaveTextContent(step==='details'?'Details':step==='summary'?'Review':'Result');});


test('sandbox cardholder requires five trimmed characters',()=>{
  for(const holder of ['AB','ABCD','  ABC  '])expect(validateDetails({...card,holder},customer,now).holder).toContain('5–100');
  expect(validateDetails({...card,holder:'ABCDE'},customer,now).holder).toBeUndefined();
});
