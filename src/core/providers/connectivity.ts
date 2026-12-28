import { onlineManager } from '@tanstack/react-query';
import * as Network from 'expo-network';
import { useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';

const OFFLINE_DEBOUNCE_MS = 1200;
const RESUME_RETRY_DELAYS_MS = [600, 1500] as const;

let offlineTimer: ReturnType<typeof setTimeout> | null = null;
const resumeTimers = new Set<ReturnType<typeof setTimeout>>();

function isOnline() {
  return onlineManager.isOnline();
}

export function useOnline() {
  return useSyncExternalStore(onlineManager.subscribe, isOnline, () => true);
}

function isNetworkStateOnline(state: Network.NetworkState): boolean {
  return state.isConnected !== false && state.isInternetReachable !== false;
}

function clearOfflineTimer() {
  if (offlineTimer) {
    clearTimeout(offlineTimer);
    offlineTimer = null;
  }
}

function clearResumeTimers() {
  resumeTimers.forEach((timer) => clearTimeout(timer));
  resumeTimers.clear();
}

/** Đánh dấu kết nối đã phục hồi ngay lập tức (VD khi một HTTP request nhận được phản hồi từ server). */
export function markOnline() {
  clearOfflineTimer();
  clearResumeTimers();
  if (!onlineManager.isOnline()) {
    onlineManager.setOnline(true);
  }
}

function applyNetworkState(state: Network.NetworkState, { immediateOffline = false } = {}) {
  if (isNetworkStateOnline(state)) {
    markOnline();
    return;
  }

  // Android Doze/background thường tạm treo NET_CAPABILITY_NOT_SUSPENDED khi tắt màn hình.
  // Bỏ qua sự kiện offline ảo khi app không ở foreground để tránh kẹt "Ngoại tuyến" lúc quay lại.
  if (AppState.currentState !== 'active') {
    clearOfflineTimer();
    return;
  }

  if (immediateOffline) {
    clearOfflineTimer();
    if (onlineManager.isOnline()) onlineManager.setOnline(false);
    return;
  }

  if (offlineTimer || !onlineManager.isOnline()) return;
  offlineTimer = setTimeout(() => {
    offlineTimer = null;
    if (AppState.currentState !== 'active') return;
    void Network.getNetworkStateAsync()
      .then((fresh) => {
        if (AppState.currentState !== 'active') return;
        if (isNetworkStateOnline(fresh)) {
          markOnline();
        } else {
          onlineManager.setOnline(false);
        }
      })
      .catch(() => {
        if (AppState.currentState === 'active') onlineManager.setOnline(false);
      });
  }, OFFLINE_DEBOUNCE_MS);
}

/**
 * Đồng bộ ngay trạng thái kết nối từ hệ điều hành.
 * Khi quay lại từ nền/mở khóa màn hình, gọi trước `focusManager.setFocused(true)` để tránh refetch bị chặn nhầm.
 */
export async function syncConnectivity({ scheduleRetries = false } = {}): Promise<boolean> {
  if (Platform.OS === 'web') return onlineManager.isOnline();
  clearResumeTimers();
  try {
    const state = await Network.getNetworkStateAsync();
    if (isNetworkStateOnline(state)) {
      markOnline();
      return true;
    }
    applyNetworkState(state);
    if (scheduleRetries && AppState.currentState === 'active') {
      for (const delay of RESUME_RETRY_DELAYS_MS) {
        const timer = setTimeout(() => {
          resumeTimers.delete(timer);
          if (AppState.currentState !== 'active' || onlineManager.isOnline()) return;
          void Network.getNetworkStateAsync()
            .then((fresh) => {
              if (isNetworkStateOnline(fresh)) markOnline();
            })
            .catch(() => {});
        }, delay);
        resumeTimers.add(timer);
      }
    }
    return onlineManager.isOnline();
  } catch {
    return onlineManager.isOnline();
  }
}

/**
 * Kiểm tra tức thì trước khi chặn một request ở tầng HTTP client:
 * - Nếu OS xác nhận đang có mạng lại → tự hồi phục `onlineManager` và cho phép gọi `fetch`.
 * - Nếu OS còn giao diện mạng (`isConnected === true`) nhưng `isInternetReachable` chậm cập nhật
 *   (VD Wi-Fi nội bộ / mới bật màn hình), vẫn cho phép thử `fetch` thay vì chặn cứng.
 * - Chỉ chặn ngay khi thực sự không có kết nối (`isConnected === false`).
 */
export async function canAttemptNetworkRequest(): Promise<boolean> {
  if (onlineManager.isOnline()) return true;
  if (Platform.OS === 'web') return false;
  try {
    const state = await Network.getNetworkStateAsync();
    if (isNetworkStateOnline(state)) {
      markOnline();
      return true;
    }
    return state.isConnected === true;
  } catch {
    return true;
  }
}

export async function startConnectivity(): Promise<() => void> {
  // React Query already subscribes to browser online/offline events.
  if (Platform.OS === 'web') return () => {};

  onlineManager.setEventListener(() => {
    const subscription = Network.addNetworkStateListener((state) => {
      applyNetworkState(state);
    });
    return () => {
      clearOfflineTimer();
      clearResumeTimers();
      subscription.remove();
    };
  });

  const appStateSub = AppState.addEventListener('change', (nextState) => {
    if (nextState === 'active') {
      void syncConnectivity({ scheduleRetries: true });
    } else {
      clearOfflineTimer();
      clearResumeTimers();
    }
  });

  await syncConnectivity();

  return () => {
    clearOfflineTimer();
    clearResumeTimers();
    appStateSub.remove();
  };
}
