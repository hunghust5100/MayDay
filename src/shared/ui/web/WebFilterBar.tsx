import { RotateCcw, Search, X } from 'lucide-react-native';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, TextInput, View, type TextStyle } from 'react-native';

import { useDebounce } from '@/shared/hooks';
import { colors, shadowStyle } from '@/shared/theme';
import { cn } from '@/shared/utils';

import { Icon } from '../icon/Icon';
import { Text } from '../text/Text';

export type WebFilterPillProps = {
  label: string;
  active?: boolean;
  count?: number;
  onPress: () => void;
  className?: string;
};

/** Nút lọc dạng pill nhỏ gọn đặt inline trong `WebFilterBar`. */
export function WebFilterPill({ label, active = false, count, onPress, className }: WebFilterPillProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      className={cn(
        'h-[36px] flex-row items-center gap-1.5 rounded-full border px-3.5',
        active
          ? 'border-primary bg-primary'
          : 'border-border bg-surface hover:border-primary/40 hover:bg-bg',
        className,
      )}
    >
      <Text
        variant="caption"
        weight="semibold"
        className={active ? 'text-on-primary' : 'text-muted'}
      >
        {label}
      </Text>
      {count !== undefined && (
        <View
          className={cn(
            'min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5',
            active ? 'bg-white/20' : 'bg-surface-2',
          )}
        >
          <Text
            className={cn(
              'font-sans-bold text-[11px] leading-[14px]',
              active ? 'text-on-primary' : 'text-muted',
            )}
          >
            {count}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

export type WebFilterBarProps = {
  /** Giá trị ô tìm kiếm (bỏ trống nếu thanh lọc không cần ô tìm kiếm). */
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  /** Callback nhận từ khóa đã trim sau khi người dùng dừng gõ `debounceMs` ms. */
  onSearch?: (term: string) => void;
  searchPlaceholder?: string;
  debounceMs?: number;
  searchClassName?: string;
  /** Các bộ lọc inline (pill, select, segmented control) đặt cùng 1 hàng. */
  children?: ReactNode;
  /** Nội dung gắn cuối bên phải (VD: nút đặt lại, bộ đếm hoặc nút phụ). */
  right?: ReactNode;
  showReset?: boolean;
  onReset?: () => void;
  resetLabel?: string;
  className?: string;
};

const WEB_OUTLINE_NONE =
  Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : undefined;

/** Thanh tìm kiếm + lọc inline trên 1 hàng chuẩn Desktop Web. */
export function WebFilterBar({
  searchValue,
  onSearchChange,
  onSearch,
  searchPlaceholder = 'Tìm kiếm...',
  debounceMs = 350,
  searchClassName,
  children,
  right,
  showReset = false,
  onReset,
  resetLabel = 'Xóa bộ lọc',
  className,
}: WebFilterBarProps) {
  const [focused, setFocused] = useState(false);
  const hasSearch = searchValue !== undefined && Boolean(onSearchChange);
  const trimmed = (searchValue ?? '').trim();
  const debounced = useDebounce(trimmed, debounceMs);
  const onSearchRef = useRef(onSearch);
  const lastTermRef = useRef(trimmed);

  useEffect(() => {
    onSearchRef.current = onSearch;
  }, [onSearch]);

  useEffect(() => {
    if (!hasSearch || lastTermRef.current === debounced) return;
    lastTermRef.current = debounced;
    onSearchRef.current?.(debounced);
  }, [debounced, hasSearch]);

  const flushSearch = (nextTerm: string) => {
    if (lastTermRef.current === nextTerm) return;
    lastTermRef.current = nextTerm;
    onSearch?.(nextTerm);
  };

  return (
    <View
      className={cn(
        'mb-5 flex-row flex-wrap items-center gap-3 rounded-card border border-border bg-surface p-3.5',
        className,
      )}
      style={shadowStyle.card}
    >
      {hasSearch && (
        <View
          className={cn(
            'h-[40px] min-w-[240px] max-w-[380px] flex-1 flex-row items-center gap-2 rounded-[10px] border px-3',
            focused ? 'border-primary bg-surface' : 'border-border bg-bg',
            searchClassName,
          )}
        >
          <Icon as={Search} size={16} color={focused ? 'primary' : 'subtle'} />
          <TextInput
            value={searchValue}
            onChangeText={onSearchChange}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onSubmitEditing={() => flushSearch((searchValue ?? '').trim())}
            placeholder={searchPlaceholder}
            placeholderTextColor={colors.subtle}
            accessibilityLabel={searchPlaceholder}
            autoCorrect={false}
            returnKeyType="search"
            className="min-w-0 flex-1 font-sans text-sm text-text"
            style={WEB_OUTLINE_NONE}
          />
          {Boolean(searchValue) && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Xóa từ khóa tìm kiếm"
              onPress={() => {
                onSearchChange?.('');
                flushSearch('');
              }}
              className="h-6 w-6 items-center justify-center rounded-full hover:bg-surface-2"
            >
              <Icon as={X} size={14} color="muted" />
            </Pressable>
          )}
        </View>
      )}

      {children ? (
        <View className="flex-row flex-wrap items-center gap-2">{children}</View>
      ) : null}

      {(showReset && onReset) || right ? (
        <View className="ml-auto flex-row flex-wrap items-center gap-2">
          {showReset && onReset ? (
            <Pressable
              accessibilityRole="button"
              onPress={onReset}
              className="h-[36px] flex-row items-center gap-1.5 rounded-[10px] px-2.5 hover:bg-surface-2 active:opacity-75"
            >
              <Icon as={RotateCcw} size={14} color="muted" />
              <Text variant="caption" weight="semibold" tone="muted">
                {resetLabel}
              </Text>
            </Pressable>
          ) : null}
          {right}
        </View>
      ) : null}
    </View>
  );
}
