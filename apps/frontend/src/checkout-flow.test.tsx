import {act, cleanup, fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {Provider} from 'react-redux';
import App from './App';
import {actions, makeStore} from './store';
import * as commerce from './commerce';
import {api, ApiError, loadSession, saveSession, type Checkout, type Config, type Customer, type Payment, type Product} from './commerce';

const product: Product = {id:'p',sku:'BUDS',name:'NOVA Buds Air',description:'Earbuds',imageUrl:'/products/buds-air.webp',priceCents:18990000,currency:'COP',availableStock:15};
const amounts = {subtotalCents:18990000,baseFeeCents:500000,deliveryFeeCents:1200000,totalCents:20690000,currency:'COP'};
const customer: Customer = {name:'Demo Buyer',email:'buyer@example.com',phone:'3000000000',address:'Calle 100 # 15-20',city:'Bogota',department:'Bogota DC'};
const draft: Checkout = {id:'checkout-test',status:'DRAFT',productId:product.id,quantity:1,expiresAt:'2099-01-01',customer:null,address:null,city:null,department:null,amounts};
const reviewed: Checkout = {...draft,customer:{name:customer.name,email:customer.email,phone:customer.phone},address:customer.address,city:customer.city,department:customer.department};
const session={id:draft.id,token:'a'.repeat(64)};
const config:Config={baseUrl:'https://api-sandbox.co.uat.wompi.dev/v1',publicKey:'pub_stagtest_fake',acceptance:{token:'fake-accept',permalink:'https://example.com/terms'},personalData:{token:'fake-personal',permalink:'https://example.com/privacy'}};
const payment=(status:Payment['status'],providerId:string|null='provider-test'):Payment=>({...amounts,reference:'NOVA-test',status,providerId,submissionStatus:'ACKNOWLEDGED',deliveryCreated:status==='APPROVED'});
const approved=payment('APPROVED');
const declined=payment('DECLINED');
const pending=payment('PENDING');

beforeAll(()=>{
  HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','')};
  HTMLDialogElement.prototype.close=function(){this.removeAttribute('open')};
  if (!globalThis.crypto.randomUUID) Object.defineProperty(globalThis.crypto,'randomUUID',{configurable:true,value:()=> '12345678-1234-4234-8234-123456789012'});
});
beforeEach(()=>{
  sessionStorage.clear();
  jest.spyOn(api,'products').mockResolvedValue([product]);
  jest.spyOn(api,'create').mockResolvedValue({checkout:draft,token:session.token});
  jest.spyOn(api,'summary').mockResolvedValue(reviewed);
  jest.spyOn(api,'config').mockResolvedValue(config);
  jest.spyOn(api,'pay').mockResolvedValue(approved);
  jest.spyOn(api,'get').mockResolvedValue(reviewed);
  jest.spyOn(api,'reconcile').mockResolvedValue(approved);
  jest.spyOn(commerce,'tokenize').mockResolvedValue('fake-card-token');
});
afterEach(()=>{cleanup();jest.restoreAllMocks();sessionStorage.clear();jest.useRealTimers()});
function mount(){const store=makeStore();const view=render(<Provider store={store}><App/></Provider>);return {store,...view};}
const change=(label:string,value:string)=>fireEvent.change(screen.getByLabelText(label),{target:{value}});
async function openCheckout(){await screen.findByText(product.name);fireEvent.click(screen.getByRole('button',{name:/Pay with credit card/}));await screen.findByRole('heading',{name:'Payment & delivery'});}
function fillCard(number='4242424242424242'){
  change('Cardholder','Demo Buyer');change('Card number',number);change('Month (MM)','12');change('Year (YY)','99');change('CVC','123');change('Installments','2');
  change('Full name',customer.name);change('Email',customer.email);change('Phone',customer.phone);change('Address',customer.address);change('City',customer.city);change('Department',customer.department);
}
async function review(){await openCheckout();fillCard();fireEvent.click(screen.getByRole('button',{name:'Review order'}));await screen.findByRole('heading',{name:'Review your order'});}
function confirm(){fireEvent.click(screen.getByLabelText(/I accept the/));fireEvent.click(screen.getByLabelText(/I authorize/));return within(screen.getByRole('dialog')).getByRole('button',{name:/^Pay \$/});}
function recover(p:Payment){saveSession(session);jest.mocked(api.get).mockResolvedValue({...reviewed,transaction:p});return mount();}

test('approved checkout: validates inputs, consents, submits once and reloads stock',async()=>{
  const {store}=mount();await review();expect(api.summary).toHaveBeenCalledWith(session,customer);expect(api.config).toHaveBeenCalledTimes(1);
  expect(screen.getAllByText(/206\.900/).length).toBeGreaterThan(0);
  expect(within(screen.getByRole('dialog')).getByRole('button',{name:/^Pay \$/})).toBeDisabled();
  fireEvent.click(screen.getByLabelText(/I accept the/));expect(within(screen.getByRole('dialog')).getByRole('button',{name:/^Pay \$/})).toBeDisabled();
  fireEvent.click(screen.getByLabelText(/I authorize/));const payButton=within(screen.getByRole('dialog')).getByRole('button',{name:/^Pay \$/});
  let resolvePayment!:(p:Payment)=>void;
  jest.mocked(api.pay).mockImplementation(()=>new Promise(resolve=>{resolvePayment=resolve}));
  fireEvent.click(payButton);fireEvent.click(payButton);
  await screen.findByRole('heading',{name:'Verifying your payment'});
  expect(api.pay).toHaveBeenCalledTimes(1);
  expect(api.pay).toHaveBeenCalledWith(session,expect.objectContaining({cardToken:'fake-card-token',installments:2,expectedTotalCents:amounts.totalCents,acceptedTerms:true,acceptedPersonalData:true,acceptanceToken:config.acceptance.token,personalAuthToken:config.personalData.token,idempotencyKey:expect.any(String)}));
  expect(JSON.stringify(jest.mocked(api.pay).mock.calls)).not.toContain('4242424242424242');
  expect(sessionStorage.getItem('nova.checkout.v1')).not.toContain('4242');
  expect(screen.getByRole('button',{name:'Close checkout'})).toBeDisabled();
  jest.mocked(api.products).mockResolvedValue([{...product,availableStock:14}]);
  await act(async()=>resolvePayment(approved));
  await screen.findByRole('heading',{name:'Payment approved'});expect(screen.getByText('Created')).toBeInTheDocument();
  expect(store.getState().checkout.payment?.status).toBe('APPROVED');
  fireEvent.click(screen.getByRole('button',{name:'Return to products'}));await screen.findByText('14 available');expect(loadSession()).toBeNull();
});

test('invalid card prevents summary; edit returns to details',async()=>{
  mount();await openCheckout();fillCard('1234567890123456');fireEvent.click(screen.getByRole('button',{name:'Review order'}));await screen.findByRole('alert');expect(api.summary).not.toHaveBeenCalled();
  change('Card number','4242424242424242');fireEvent.click(screen.getByRole('button',{name:'Review order'}));await screen.findByRole('heading',{name:'Review your order'});fireEvent.click(screen.getByRole('button',{name:'Edit details'}));expect(screen.getByRole('heading',{name:'Payment & delivery'})).toBeInTheDocument();
});

test('declined checkout reports no delivery and retains stock',async()=>{
  jest.mocked(api.pay).mockResolvedValue(declined);mount();await review();fireEvent.click(confirm());await screen.findByRole('heading',{name:'Payment not completed'});expect(screen.getByText('Not created')).toBeInTheDocument();fireEvent.click(screen.getByRole('button',{name:'Return to products'}));await screen.findByText('15 available');expect(api.pay).toHaveBeenCalledTimes(1);
});

test('tokenization failure does not send a transaction and permits editing',async()=>{
  jest.mocked(commerce.tokenize).mockRejectedValue(new Error('Card tokenization failed (HTTP 422).'));mount();await review();fireEvent.click(confirm());expect(await screen.findByRole('alert')).toHaveTextContent('422');expect(api.pay).not.toHaveBeenCalled();fireEvent.click(screen.getByRole('button',{name:'Edit details'}));expect(screen.getByLabelText('Card number')).toBeInTheDocument();
});

test('summary error leaves form recoverable',async()=>{
  jest.mocked(api.summary).mockRejectedValue(new ApiError(409,'OUT_OF_STOCK'));mount();await openCheckout();fillCard();fireEvent.click(screen.getByRole('button',{name:'Review order'}));expect(await screen.findByRole('alert')).toHaveTextContent('no longer available');expect(api.config).not.toHaveBeenCalled();expect(api.pay).not.toHaveBeenCalled();
});

test('uncertain submit recovers recorded transaction without paying twice',async()=>{
  jest.mocked(api.pay).mockRejectedValue(new Error('Network error'));jest.mocked(api.get).mockResolvedValue({...reviewed,transaction:approved});mount();await review();fireEvent.click(confirm());await screen.findByRole('heading',{name:'Payment approved'});expect(api.get).toHaveBeenCalledWith(session);expect(api.pay).toHaveBeenCalledTimes(1);
});

test('uncertain submit remains locked when no transaction can be located',async()=>{
  jest.mocked(api.pay).mockRejectedValue(new ApiError(503,'PROVIDER_UNAVAILABLE'));mount();await review();fireEvent.click(confirm());await screen.findByRole('button',{name:'Check payment status'});expect(screen.getByRole('button',{name:'Close checkout'})).toBeDisabled();await waitFor(()=>expect(screen.getByRole('alert')).toHaveTextContent('Check status before another payment'));
  fireEvent.click(screen.getByRole('button',{name:'Check payment status'}));await waitFor(()=>expect(screen.getByRole('alert')).toHaveTextContent('No transaction found'));expect(api.pay).toHaveBeenCalledTimes(1);
});

test('uncertain submit when recovery itself fails remains locked',async()=>{
  jest.mocked(api.pay).mockRejectedValue(new Error('Offline'));jest.mocked(api.get).mockRejectedValue(new Error('Offline'));mount();await review();fireEvent.click(confirm());expect(await screen.findByRole('alert')).toHaveTextContent('Payment status could not be confirmed');expect(screen.getByRole('button',{name:'Close checkout'})).toBeDisabled();expect(api.pay).toHaveBeenCalledTimes(1);
});

test('refreshes pending payment to approved without new payment',async()=>{
  recover(pending);await screen.findByRole('heading',{name:'Payment pending'});expect(screen.getByRole('button',{name:'Close checkout'})).toBeDisabled();fireEvent.click(screen.getByRole('button',{name:'Check payment status'}));await screen.findByRole('heading',{name:'Payment approved'});expect(api.reconcile).toHaveBeenCalledWith(session,pending);expect(api.pay).not.toHaveBeenCalled();
});

test('pending status polling reconciles and refreshes catalog',async()=>{
  jest.useFakeTimers();recover(pending);await screen.findByRole('heading',{name:'Payment pending'});await act(async()=>{jest.advanceTimersByTime(5000)});await screen.findByRole('heading',{name:'Payment approved'});expect(api.reconcile).toHaveBeenCalledTimes(1);expect(api.pay).not.toHaveBeenCalled();
});

test('pending polling error leaves the payment pending',async()=>{
  jest.useFakeTimers();jest.mocked(api.reconcile).mockRejectedValue(new Error('Offline'));recover(pending);await screen.findByRole('heading',{name:'Payment pending'});await act(async()=>{jest.advanceTimersByTime(5000)});expect(await screen.findByRole('alert')).toHaveTextContent('Still verifying payment');expect(screen.getByRole('heading',{name:'Payment pending'})).toBeInTheDocument();
});

test('expired recovery clears local session and allows a new checkout',async()=>{
  saveSession(session);jest.mocked(api.get).mockRejectedValue(new ApiError(410,'EXPIRED'));mount();await waitFor(()=>expect(loadSession()).toBeNull());await openCheckout();expect(api.create).toHaveBeenCalledTimes(1);
});

test('network failure during recovery preserves session and disables purchases',async()=>{
  saveSession(session);jest.mocked(api.get).mockRejectedValue(new Error('Offline'));mount();expect(await screen.findByRole('alert')).toHaveTextContent('Could not recover');expect(loadSession()).toEqual(session);expect(screen.getByRole('button',{name:/Pay with credit card/})).toBeDisabled();
});

test('recovers draft customer without recovering card details',async()=>{
  saveSession(session);mount();await screen.findByRole('heading',{name:'Payment & delivery'});expect(screen.getByLabelText('Full name')).toHaveValue(customer.name);expect(screen.getByLabelText('Card number')).toHaveValue('');expect(screen.getByLabelText('CVC')).toHaveValue('');expect(api.pay).not.toHaveBeenCalled();
});

test('catalog handles empty results, reload and sold-out inventory',async()=>{
  jest.mocked(api.products).mockResolvedValueOnce([]).mockResolvedValue([{...product,availableStock:0}]);mount();fireEvent.click(await screen.findByRole('button',{name:'Reload products'}));await screen.findByText('Sold out');expect(screen.getByRole('button',{name:/Pay with credit card/})).toBeDisabled();expect(api.create).not.toHaveBeenCalled();
});

test('catalog network failure is reported and retry works',async()=>{
  jest.mocked(api.products).mockRejectedValueOnce(new Error('Catalog offline'));mount();expect(await screen.findByRole('alert')).toHaveTextContent('Catalog offline');fireEvent.click(screen.getByRole('button',{name:'Reload products'}));await screen.findByText(product.name);expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('checkout creation conflict does not enter payment form',async()=>{
  jest.mocked(api.create).mockRejectedValue(new ApiError(409,'OUT_OF_STOCK'));mount();await screen.findByText(product.name);fireEvent.click(screen.getByRole('button',{name:/Pay with credit card/}));expect(await screen.findByRole('alert')).toHaveTextContent('no longer available');expect(loadSession()).toBeNull();
});

test('pending payment without provider ID never submits another charge',async()=>{
  jest.useFakeTimers();recover(payment('PENDING',null));await screen.findByRole('heading',{name:'Payment pending'});await act(async()=>{jest.advanceTimersByTime(10000)});expect(api.reconcile).not.toHaveBeenCalled();expect(api.pay).not.toHaveBeenCalled();expect(screen.getByRole('button',{name:'Close checkout'})).toBeDisabled();
});

test('catalog failure with saved checkout blocks new payments and preserves session',async()=>{
  saveSession(session);jest.mocked(api.products).mockRejectedValueOnce(new Error('Offline'));mount();expect(await screen.findByRole('alert')).toHaveTextContent('Offline');expect(loadSession()).toEqual(session);fireEvent.click(screen.getByRole('button',{name:'Reload products'}));await screen.findByText(product.name);expect(screen.getByRole('button',{name:/Pay with credit card/})).toBeDisabled();
});

test('Redux accepts result and clears it on reset',()=>{
  const store=makeStore();store.dispatch(actions.opened({session,checkout:draft}));store.dispatch(actions.result(approved));expect(store.getState().checkout.step).toBe('result');expect(store.getState().checkout.payment).toEqual(approved);store.dispatch(actions.reset());expect(store.getState().checkout.payment).toBeNull();
});

// UX regression: the same real form used in the payment flow.
test('invalid delivery fields are described, focused and do not call summary',async()=>{
  mount();await openCheckout();fillCard();change('Email','not-an-email');change('Phone','123');
  fireEvent.click(screen.getByRole('button',{name:'Review order'}));
  expect(await screen.findByRole('alert')).toHaveTextContent('highlighted fields');
  expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Enter a valid email address.');
  expect(screen.getByLabelText('Email')).toHaveFocus();
  expect(screen.getByLabelText('Phone')).toHaveAttribute('aria-invalid','true');
  expect(api.summary).not.toHaveBeenCalled();
  change('Email',customer.email);change('Phone',customer.phone);
  expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid','false');
  fireEvent.click(screen.getByRole('button',{name:'Review order'}));
  await screen.findByRole('heading',{name:'Review your order'});
  expect(api.summary).toHaveBeenCalledWith(session,customer);
});

test('card field validation appears on blur without submitting',async()=>{
  mount();await openCheckout();const input=screen.getByLabelText('Card number');
  expect(input).toHaveAttribute('aria-invalid','false');fireEvent.blur(input);
  expect(input).toHaveAttribute('aria-invalid','true');expect(input).toHaveAccessibleDescription('Enter a valid 16-digit card number.');
  change('Card number','4242424242424242');expect(input).toHaveAttribute('aria-invalid','false');expect(api.summary).not.toHaveBeenCalled();
});


test('short cardholder is blocked before summary and tokenization',async()=>{
  mount();await openCheckout();fillCard();change('Cardholder','ABCD');
  fireEvent.click(screen.getByRole('button',{name:'Review order'}));
  expect(screen.getByLabelText('Cardholder')).toHaveAccessibleDescription('Enter a cardholder name (5–100 characters).');
  expect(api.summary).not.toHaveBeenCalled();expect(commerce.tokenize).not.toHaveBeenCalled();
});
test('provider field error returns to details and can be corrected without creating a payment',async()=>{
  jest.mocked(commerce.tokenize).mockRejectedValueOnce(new commerce.TokenizationError(422,{holder:'Enter a cardholder name (5–100 characters).'}));
  mount();await review();fireEvent.click(confirm());
  await screen.findByRole('heading',{name:'Payment & delivery'});
  const holder=screen.getByLabelText('Cardholder');
  expect(holder).toHaveAccessibleDescription('Enter a cardholder name (5–100 characters).');expect(holder).toHaveFocus();
  expect(api.pay).not.toHaveBeenCalled();expect(screen.getByLabelText('Email')).toHaveValue(customer.email);
  change('Cardholder','Demo Customer');expect(holder).toHaveAttribute('aria-invalid','false');
  fireEvent.click(screen.getByRole('button',{name:'Review order'}));await screen.findByRole('heading',{name:'Review your order'});
  fireEvent.click(confirm());await screen.findByRole('heading',{name:'Payment approved'});expect(api.pay).toHaveBeenCalledTimes(1);
});
