import { useEffect, useState } from 'react';
import { Dimensions, Keyboard, Platform } from 'react-native';

/**
 * Theo dõi chiều cao và vị trí đỉnh của bàn phím ảo (iOS/Android).
 * Trên Android edge-to-edge (API 35/36), `endCoordinates.height` đôi khi thiếu phần thanh điều hướng
 * nên tính thêm `screenHeight - endCoordinates.screenY` để tránh bàn phím che nút dưới cùng.
 * Trên Web luôn trả về `0` / `false`.
 */
export function useKeyboardHeight() {
  const [metrics, setMetrics] = useState({ height: 0, screenY: 0 });

  useEffect(() => {
    if (Platform.OS === 'web') return;

    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (event) => {
      const rawHeight = event.endCoordinates?.height ?? 0;
      const screenY = event.endCoordinates?.screenY ?? 0;
      let resolvedHeight = rawHeight;
      if (Platform.OS === 'android' && screenY > 0) {
        const screenHeight = Dimensions.get('screen').height;
        if (screenHeight > screenY) {
          resolvedHeight = Math.max(rawHeight, Math.round(screenHeight - screenY));
        }
      }
      setMetrics({ height: resolvedHeight, screenY });
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setMetrics({ height: 0, screenY: 0 });
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  return {
    keyboardHeight: metrics.height,
    keyboardScreenY: metrics.screenY,
    keyboardVisible: metrics.height > 0,
  };
}
