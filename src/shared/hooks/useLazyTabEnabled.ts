import { useIsFocused } from 'expo-router';
import { useState } from 'react';

/**
 * Lazy fetch cho màn hình trong tab: trả về `false` cho đến lần đầu người dùng
 * thực sự mở/vuốt tới tab đó, sau đó giữ `true` để giữ cache và refetch bình thường.
 */
export function useLazyTabEnabled(enabled = true): boolean {
  const focused = useIsFocused();
  const [hasFocused, setHasFocused] = useState(focused);
  if (focused && !hasFocused) {
    setHasFocused(true);
  }
  return enabled && (focused || hasFocused);
}
