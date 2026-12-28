import { secureStorage, STORAGE_KEYS } from './secure-storage';

let completed = false;

/**
 * Theo dõi cờ "đã qua màn Kiểm tra nhanh lần đầu mở app" trên thiết bị.
 * Được nạp trong lúc giữ SplashScreen để `app/index.tsx` đọc đồng bộ không chớp màn hình.
 */
export const initialTriage = {
  hasCompleted: () => completed,

  async hydrate(): Promise<boolean> {
    const [seen, loggedIn] = await Promise.all([
      secureStorage.get(STORAGE_KEYS.hasSeenInitialTriage).catch(() => null),
      secureStorage.get(STORAGE_KEYS.deviceHasLoggedIn).catch(() => null),
    ]);
    completed = seen === '1' || loggedIn === '1';
    return completed;
  },

  async markSeen(): Promise<void> {
    completed = true;
    await secureStorage.set(STORAGE_KEYS.hasSeenInitialTriage, '1').catch(() => {});
  },
};
