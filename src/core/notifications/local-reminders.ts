import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { secureStorage, STORAGE_KEYS } from '@/core/storage';
import { parseApiDate } from '@/shared/utils';

export type DiaryReminderSettings = {
  enabled: boolean;
  hour: number;
  minute: number;
};

const DEFAULT_REMINDER: DiaryReminderSettings = {
  enabled: false,
  hour: 20,
  minute: 30,
};

const DIARY_REMINDER_ID = 'mayday.daily_diary_reminder';
const FOLLOW_UP_REMINDER_ID = 'mayday.follow_up_reminder';

async function ensurePermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const existing = await Notifications.getPermissionsAsync();
    if (existing.granted) return true;
    const req = await Notifications.requestPermissionsAsync();
    return req.granted;
  } catch {
    return false;
  }
}

export async function getDiaryReminderSettings(): Promise<DiaryReminderSettings> {
  const saved = await secureStorage.getJSON<DiaryReminderSettings>(STORAGE_KEYS.diaryReminderSettings);
  return saved ?? DEFAULT_REMINDER;
}

export async function setDailyDiaryReminder(
  settings: DiaryReminderSettings,
): Promise<{ scheduled: boolean }> {
  await secureStorage.setJSON(STORAGE_KEYS.diaryReminderSettings, settings).catch(() => {});
  if (Platform.OS === 'web') {
    return { scheduled: false };
  }
  try {
    await Notifications.cancelScheduledNotificationAsync(DIARY_REMINDER_ID).catch(() => {});
    if (!settings.enabled) return { scheduled: true };
    const granted = await ensurePermission();
    if (!granted) return { scheduled: false };

    await Notifications.scheduleNotificationAsync({
      identifier: DIARY_REMINDER_ID,
      content: {
        title: 'Nhắc ghi nhật ký hằng tối (DrMayDay)',
        body: 'Đã đến giờ chấm điểm sẩn phù & ngứa (UAS7 / AAS7) hôm nay.',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: settings.hour,
        minute: settings.minute,
      },
    });
    return { scheduled: true };
  } catch {
    return { scheduled: false };
  }
}

export async function scheduleFollowUpReminder(
  followUpDate: string | null | undefined,
  clinicName?: string | null,
): Promise<boolean> {
  if (Platform.OS === 'web' || !followUpDate) return false;
  const parsed = parseApiDate(followUpDate);
  if (!parsed) return false;

  // Nhắc lúc 08:30 sáng trước ngày tái khám 1 ngày.
  const remindAt = new Date(parsed);
  remindAt.setDate(remindAt.getDate() - 1);
  remindAt.setHours(8, 30, 0, 0);
  if (remindAt.getTime() <= Date.now()) {
    remindAt.setTime(Date.now() + 60_000);
  }

  try {
    const granted = await ensurePermission();
    if (!granted) return false;
    await Notifications.cancelScheduledNotificationAsync(FOLLOW_UP_REMINDER_ID).catch(() => {});
    await Notifications.scheduleNotificationAsync({
      identifier: FOLLOW_UP_REMINDER_ID,
      content: {
        title: 'Nhắc lịch tái khám ngày mai',
        body: clinicName
          ? `Bạn có lịch tái khám tại ${clinicName}. Hãy điền mục B.9–B.10 và kiểm tra thuốc cần ngưng.`
          : 'Bạn có lịch tái khám ngày mai. Hãy chuẩn bị B.9–B.10 và xem dặn dò bác sĩ.',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: remindAt,
      },
    });
    return true;
  } catch {
    return false;
  }
}
