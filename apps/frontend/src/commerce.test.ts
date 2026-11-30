import {api,blankCard,brand,digits,friendly,ApiError,isTestCard,loadSession,saveSession,luhn,money,validCard,fromCheckout,tokenize,type Checkout,type Config} from './commerce';
const card={...blankCard,number:'4242 4242 4242 4242',holder:'Demo Buyer',month:'12',year:'99',cvc:'123'};
const config:Config={baseUrl:'https://api-sandbox.co.uat.wompi.dev/v1',publicKey:'pub_stagtest_fake',acceptance:{token:'test',permalink:'https://example.com'},personalData:{token:'test',permalink:'https://example.com'}};
const session={id:'id',token:'a'.repeat(64)};
afterEach(()=>{jest.restoreAllMocks();sessionStorage.clear()});
test('validates card format, brand, test number and expiry',()=>{expect(digits(card.number)).toBe('4242424242424242');expect(brand(card.number)).toBe('VISA');expect(brand('5555')).toBe('Mastercard');expect(brand('')).toBe('Card');expect(luhn(card.number)).toBe(true);expect(luhn('123')).toBe(false);expect(isTestCard(card.number)).toBe(true);expect(isTestCard('5555')).toBe(false);expect(validCard(card)).toBe(true);for(const change of [{number:'123'},{holder:''},{month:'00'},{month:'13'},{year:'00'},{cvc:'1'},{installments:0},{installments:37}])expect(validCard({...card,...change})).toBe(false);expect(money(123000)).toContain('1.230')});
test('stores session only and tolerates corrupt storage',()=>{expect(loadSession()).toBeNull();saveSession(session);expect(loadSession()).toEqual(session);saveSession(null);expect(loadSession()).toBeNull();sessionStorage.setItem('nova.checkout.v1','bad');expect(loadSession()).toBeNull()});
test('maps safe errors and customer',()=>{expect(friendly(new ApiError(409,'OUT_OF_STOCK'))).toMatch(/available/);expect(friendly(new ApiError(500,'X'))).toMatch(/request/);expect(friendly(new Error('x'))).toBe('x');expect(friendly(null)).toMatch(/wrong/);expect(fromCheckout({customer:null,address:null,city:null,department:null} as Checkout).name).toBe('')});
test('uses documented API paths and session header',async()=>{const f=jest.fn().mockResolvedValue({ok:true,json:async()=>({})});global.fetch=f;await api.products();await api.config();await api.create('p');await api.get(session);await api.summary(session,{name:'n',email:'e',phone:'p',address:'a',city:'c',department:'d'});await api.pay(session,{});await api.reconcile(session,{reference:'ref'} as never);expect(f).toHaveBeenCalledTimes(7);expect(f.mock.calls[3][1].headers['x-checkout-token']).toBe(session.token);f.mockResolvedValue({ok:false,status:409,json:async()=>({code:'CONFLICT'})});await expect(api.get(session)).rejects.toMatchObject({status:409,code:'CONFLICT'})});
test('tokenizes only test cards on UAT',async()=>{const f=jest.fn().mockResolvedValue({ok:true,json:async()=>({data:{id:'token'}})});global.fetch=f;if(!AbortSignal.timeout)Object.defineProperty(AbortSignal,'timeout',{configurable:true,value:()=>new AbortController().signal});expect(await tokenize(card,config)).toBe('token');expect(f.mock.calls[0][0]).toContain('/tokens/cards');await expect(tokenize(card,{...config,baseUrl:'https://example.com'})).rejects.toThrow();f.mockResolvedValue({ok:false,status:422});await expect(tokenize(card,config)).rejects.toThrow('could not validate your card');f.mockResolvedValue({ok:true,json:async()=>({})});await expect(tokenize(card,config)).rejects.toThrow('Invalid token')});


test('holder must meet sandbox length before a token request',async()=>{
  const f=jest.fn();global.fetch=f;
  for(const holder of ['AB','ABCD','  ABC  ','x'.repeat(101)]){
    expect(validCard({...card,holder})).toBe(false);
    await expect(tokenize({...card,holder},config)).rejects.toThrow('fictional Sandbox card');
  }
  expect(validCard({...card,holder:'ABCDE'})).toBe(true);expect(f).not.toHaveBeenCalled();
});
test('maps provider field errors without leaking raw responses',async()=>{
  global.fetch=jest.fn().mockResolvedValue({ok:false,status:422,json:async()=>({error:{messages:{card_holder:['private provider text'],number:['bad'],exp_month:['bad'],exp_year:['bad'],cvc:['bad'],unexpected:['secret']}}})});
  await expect(tokenize(card,config)).rejects.toMatchObject({name:'TokenizationError',status:422,fields:{holder:expect.stringContaining('5–100'),number:expect.any(String),month:expect.any(String),year:expect.any(String),cvc:expect.any(String)}});
  await expect(tokenize(card,config)).rejects.not.toThrow('private provider text');
});
test.each([422,429,503])('safe fallback for unknown provider error %s',async(status)=>{
  global.fetch=jest.fn().mockResolvedValue({ok:false,status,json:async()=>({error:{messages:{unrecognized:['do not expose']}}})});
  await expect(tokenize(card,config)).rejects.toMatchObject({status,fields:{}});
});
