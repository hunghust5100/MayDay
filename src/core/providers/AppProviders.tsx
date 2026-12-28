import {
  BeVietnamPro_400Regular,
  BeVietnamPro_500Medium,
  BeVietnamPro_600SemiBold,
  BeVietnamPro_700Bold,
  BeVietnamPro_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/be-vietnam-pro';
import { focusManager, QueryClientProvider } from '@tanstack/react-query';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { api, queryClient } from '@/core/api';
import { session, useSession } from '@/core/auth';
import { initialTriage } from '@/core/storage';
import { AppLoadingScreen, ScreenNoticeContext, Text, ToastHost } from '@/shared/ui';

import { startConnectivity, syncConnectivity, useOnline } from './connectivity';
import { restoreOfflineCache, startOfflineCache } from './offline-cache';

SplashScreen.preventAutoHideAsync().catch(() => {});

/** react-query: đồng bộ lại trạng thái mạng rồi mới báo foreground để tránh refetch bị chặn nhầm ngoại tuyến. */
function useAppFocusRefetch() {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let active = true;
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') {
        void syncConnectivity({ scheduleRetries: true }).finally(() => {
          if (active) focusManager.setFocused(true);
        });
      } else {
        focusManager.setFocused(false);
      }
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);
}

/** Gộp các Provider gốc: cử chỉ, vùng an toàn, react-query, font, phiên đăng nhập, toast. */
export function AppProviders({ children }: { children: ReactNode }) {
  const [fontsLoaded, fontError] = useFonts({
    BeVietnamPro_400Regular,
    BeVietnamPro_500Medium,
    BeVietnamPro_600SemiBold,
    BeVietnamPro_700Bold,
    BeVietnamPro_800ExtraBold,
  });
  const [sessionReady, setSessionReady] = useState(false);
  const avatarSyncedUserRef = useRef<number | null>(null);
  const online = useOnline();
  const auth = useSession();
  const signedInUserId = auth.status === 'signedIn' ? auth.user.user_id : null;
  // Lỗi font thì vẫn chạy bằng font hệ thống.
  const ready = (fontsLoaded || Boolean(fontError)) && sessionReady;

  useEffect(() => {
    let active = true;
    let stopCache: (() => void) | undefined;
    let stopConnectivity: (() => void) | undefined;
    const restoreSession = session.restore().catch(() => session.signOut().catch(() => {}));
    // Initialize retention defaults before reloading inactive queries.
    Promise.all([
      startConnectivity().then((stop) => {
        if (active) stopConnectivity = stop;
        else stop();
      }),
      initialTriage.hydrate(),
      restoreSession.then(async () => {
        if (!active) return;
        stopCache = startOfflineCache();
        await restoreOfflineCache();
      }),
    ]).catch(() => {}).finally(() => {
      if (active) setSessionReady(true);
    });
    return () => {
      active = false;
      stopCache?.();
      stopConnectivity?.();
    };
  }, []);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  useEffect(() => {
    if (!sessionReady || signedInUserId === null) {
      avatarSyncedUserRef.current = null;
      return;
    }
    if (!online || avatarSyncedUserRef.current === signedInUserId) return;

    let active = true;
    avatarSyncedUserRef.current = signedInUserId;
    void api
      .get<{ avatar_url?: string | null }>('/profile/person')
      .then((person) => {
        if (active && person && person.avatar_url !== undefined) {
          return session.updateUser({ avatar_url: person.avatar_url ?? null });
        }
      })
      .catch(() => {
        if (active) avatarSyncedUserRef.current = null;
      });
    return () => {
      active = false;
    };
  }, [sessionReady, online, signedInUserId]);

  useAppFocusRefetch();

  // Giữ native splash trên Mobile; trên Web hiển thị màn hình loading MayDay liền mạch.
  if (!ready) {
    return Platform.OS === 'web' ? <AppLoadingScreen /> : null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <StatusBar style="dark" />
          <ScreenNoticeContext.Provider value={online ? null : (
            <View className="bg-warning-soft px-3 py-1.5">
              <Text variant="caption" tone="warning" align="center" accessibilityLiveRegion="polite">
                {auth.status === 'signedIn' ? 'Ngoại tuyến · Có thể xem dữ liệu đã tải' : 'Ngoại tuyến · Kết nối mạng để tiếp tục'}
              </Text>
            </View>
          )}>
            {children}
          </ScreenNoticeContext.Provider>
          <ToastHost />
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
