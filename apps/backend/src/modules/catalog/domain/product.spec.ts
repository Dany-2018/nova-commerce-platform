import { availableStock } from './product';
test('subtracts reservations without modifying physical stock', () => {
  expect(availableStock(5, 2)).toBe(3);
  expect(availableStock(1, 1)).toBe(0);
  expect(availableStock(0, 0)).toBe(0);
});
test.each([[-1, 0], [2, -1], [1, 2], [1.5, 0], [1, NaN]])('rejects invalid quantities (%s, %s)', (stock, reserved) => {
  expect(() => availableStock(stock, reserved)).toThrow('Invalid inventory state');
});
