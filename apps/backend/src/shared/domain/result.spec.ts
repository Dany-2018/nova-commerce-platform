import { success, failure, map, flatMap, flatMapAsync } from './result';
test('maps successes and preserves errors', () => {
  const fn = jest.fn((n: number) => n * 2);
  expect(map(success(4), fn)).toEqual(success(8));
  expect(map(failure('invalid'), fn)).toEqual(failure('invalid'));
  expect(fn).toHaveBeenCalledTimes(1);
});
test('composes operations without invoking subsequent steps on failure', async () => {
  const fn = jest.fn((n: number) => n > 0 ? success(n + 1) : failure('negative'));
  expect(flatMap(success(1), fn)).toEqual(success(2));
  expect(flatMap(success(-1), fn)).toEqual(failure('negative'));
  expect(flatMap(failure('stop'), fn)).toEqual(failure('stop'));
  expect(fn).toHaveBeenCalledTimes(2);
  const asyncFn = jest.fn(async (n: number) => success(n + 1));
  expect(await flatMapAsync(success(5), asyncFn)).toEqual(success(6));
  expect(await flatMapAsync(failure('stop'), asyncFn)).toEqual(failure('stop'));
  expect(asyncFn).toHaveBeenCalledTimes(1);
});
