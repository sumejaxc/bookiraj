import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Keyboard, Text, TextInput } from 'react-native';

import { DismissKeyboard } from '../src/components/DismissKeyboard';

const field = {} as never;
const touch = (pageY: number, target?: unknown) => ({ target, nativeEvent: { pageX: 10, pageY } });

// Touches the screen while `focused` is being typed in, and reports whether the keyboard closed.
async function gesture(from: number, to: number, opts: { target?: unknown; next?: unknown } = {}) {
  jest.useFakeTimers();
  const focused = jest.spyOn(TextInput.State, 'currentlyFocusedInput').mockReturnValue(field);
  const dismiss = jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => {});
  dismiss.mockClear();
  await render(
    <DismissKeyboard>
      <Text>page</Text>
    </DismissKeyboard>,
  );
  const view = screen.getByTestId('dismiss-keyboard');
  await fireEvent(view, 'touchStart', touch(from));
  await fireEvent(view, 'touchEnd', touch(to, opts.target));
  if (opts.next) focused.mockReturnValue(opts.next as never);
  await act(async () => jest.runAllTimers());
  jest.useRealTimers();
  return dismiss.mock.calls.length > 0;
}

test('a tap on empty space closes the keyboard', async () => {
  expect(await gesture(100, 102)).toBe(true);
});

test('scrolling, tapping the same field or moving to another one does not', async () => {
  expect(await gesture(300, 100)).toBe(false);
  expect(await gesture(100, 100, { target: field })).toBe(false);
  expect(await gesture(100, 100, { next: {} })).toBe(false);
});
