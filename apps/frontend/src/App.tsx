import { useSelector } from 'react-redux';
import type { RootState } from './store';
export default function App() {
  const step = useSelector((state: RootState) => state.checkout.step);
  return <main><h1>NOVA Commerce</h1><p>Sandbox storefront</p><p>Current step: {step}</p></main>;
}
