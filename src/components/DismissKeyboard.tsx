import { useRef } from 'react';
import { Keyboard, TextInput, View, type GestureResponderEvent } from 'react-native';

// Closes the keyboard on a tap outside the text field being typed in. It only
// watches touches and never claims them, so it cannot get in the way of scrolling.
export function DismissKeyboard({ children }: { children: React.ReactNode }) {
  const start = useRef({ x: 0, y: 0, field: undefined as unknown });

  function end(e: GestureResponderEvent) {
    const { x, y, field } = start.current;
    const { pageX, pageY } = e.nativeEvent;
    // Nothing is being typed in, or the finger moved: that was scrolling.
    if (!field || Math.abs(pageX - x) > 10 || Math.abs(pageY - y) > 10) return;
    if ((e.target as unknown) === field) return;
    // Give another field the chance to take over before closing.
    setTimeout(() => {
      if (TextInput.State.currentlyFocusedInput() === field) Keyboard.dismiss();
    }, 100);
  }

  return (
    <View
      testID="dismiss-keyboard"
      style={{ flex: 1 }}
      onTouchStart={(e) => {
        start.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY, field: TextInput.State.currentlyFocusedInput() };
      }}
      onTouchEnd={end}
    >
      {children}
    </View>
  );
}
