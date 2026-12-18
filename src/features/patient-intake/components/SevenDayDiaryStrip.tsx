import { Pressable, View } from 'react-native';

import { Text } from '@/shared/ui';
import { cn } from '@/shared/utils';

export type DiaryDayItem = {
  dateKey: string;
  weekday: string;
  score: number | null;
  isToday: boolean;
  /** Có thể chọn để chấm hoặc điền bù (hôm nay và ngày hôm trước). */
  selectable: boolean;
};

export type SevenDayDiaryStripProps = {
  days: readonly DiaryDayItem[];
  selectedDateKey: string;
  onSelectDate: (dateKey: string) => void;
};

export function SevenDayDiaryStrip({
  days,
  selectedDateKey,
  onSelectDate,
}: SevenDayDiaryStripProps) {
  return (
    <View className="flex-row gap-1.5">
      {days.map((day) => {
        const filled = day.score !== null;
        const selected = day.dateKey === selectedDateKey;

        return (
          <Pressable
            key={day.dateKey}
            disabled={!day.selectable}
            accessibilityRole="button"
            accessibilityLabel={`${day.weekday}${filled ? ` đã ghi ${day.score} điểm` : ' chưa ghi'}`}
            onPress={() => onSelectDate(day.dateKey)}
            className={cn(
              'min-w-0 flex-1 items-center justify-center rounded-input border-[1.5px] py-2',
              filled
                ? 'border-primary bg-primary'
                : selected
                  ? 'border-primary bg-primary-soft/60'
                  : 'border-border bg-surface',
              selected && filled && 'border-primary-strong ring-2 ring-primary/30',
              !day.selectable && !filled && 'opacity-50',
            )}
          >
            <Text
              variant="tiny"
              weight="bold"
              tone={filled ? 'inverse' : selected ? 'primary' : 'muted'}
            >
              {day.weekday}
            </Text>
            <Text
              variant="body"
              weight="bold"
              tone={filled ? 'inverse' : selected ? 'primary' : 'muted'}
              className="mt-0.5 text-[15px]"
            >
              {filled ? String(day.score) : '·'}
            </Text>
            {day.isToday && (
              <View
                className={cn(
                  'mt-0.5 h-1.5 w-1.5 rounded-full',
                  filled ? 'bg-on-primary' : 'bg-primary',
                )}
              />
            )}
          </Pressable>
        );
      })}
    </View>
  );
}
