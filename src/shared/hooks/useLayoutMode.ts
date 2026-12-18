import { useEffect, useState } from 'react';
import { Platform, useWindowDimensions } from 'react-native';

const DESKTOP_MIN_WIDTH = 1024;
const DESKTOP_MIN_HEIGHT = 600;
const FINE_POINTER_QUERY = '(hover: hover) and (pointer: fine)';

function getHasFinePointer(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(FINE_POINTER_QUERY).matches;
}

/**
 * Xác định chế độ hiển thị Desktop Web so với Mobile UI.
 * Chặn điện thoại xoay ngang trên cả app native (Platform.OS !== 'web')
 * và trình duyệt di động (height < 600 hoặc không có chuột/trackpad chính xác).
 */
export function useLayoutMode() {
  const { width, height } = useWindowDimensions();
  const [hasFinePointer, setHasFinePointer] = useState(getHasFinePointer);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mediaQuery = window.matchMedia(FINE_POINTER_QUERY);
    const handleChange = (event: MediaQueryListEvent) => {
      setHasFinePointer(event.matches);
    };
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }
    mediaQuery.addListener(handleChange);
    return () => mediaQuery.removeListener(handleChange);
  }, []);

  const isDesktopWeb =
    Platform.OS === 'web' &&
    width >= DESKTOP_MIN_WIDTH &&
    height >= DESKTOP_MIN_HEIGHT &&
    hasFinePointer;

  return {
    isDesktopWeb,
    isMobileUI: !isDesktopWeb,
    width,
    height,
  };
}
