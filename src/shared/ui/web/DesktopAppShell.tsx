import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import {
  ChevronDown,
  HeartPulse,
  PanelLeftClose,
  PanelLeftOpen,
  type LucideIcon,
} from 'lucide-react-native';
import { useContext, useMemo, useState, type ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, View } from 'react-native';

import { resolveMediaUrl } from '@/core/api';
import { APP_NAME } from '@/shared/constants';
import { colors, shadowStyle } from '@/shared/theme';
import { cn, getInitials } from '@/shared/utils';

import { Divider } from '../divider/Divider';
import { Icon } from '../icon/Icon';
import { ScreenNoticeContext } from '../screen/Screen';
import { Text } from '../text/Text';
import {
  DESKTOP_SIDEBAR_COLLAPSED_WIDTH,
  DESKTOP_SIDEBAR_WIDTH,
  DESKTOP_TOPBAR_HEIGHT,
  DesktopShellContext,
} from './desktop-shell-context';
import { useWebEscape } from './useWebEscape';

export type DesktopNavItem = {
  key: string;
  label: string;
  href: string;
  icon: LucideIcon;
  /** Số lượng (VD: thông báo chưa đọc) hoặc nhãn ngắn (VD: "Nháp"). */
  badge?: number | string;
  /** Sắc thái mục menu (VD: `danger` cho Sàng lọc khẩn cấp). */
  tone?: 'default' | 'danger';
  /** Chỉ active khi khớp chính xác pathname (dùng cho trang chủ `/admin`, `/patient`). */
  exact?: boolean;
  /** Danh sách prefix pathname được tính là active cho mục này (hỗ trợ sub-route). */
  matchPrefixes?: readonly string[];
  /** Ghi đè hành vi mặc định khi bấm mục menu. */
  onPress?: () => void;
};

export type DesktopNavGroup = {
  key: string;
  label?: string;
  items: readonly DesktopNavItem[];
};

export type DesktopUserMenuItem = {
  key: string;
  label: string;
  icon: LucideIcon;
  tone?: 'default' | 'danger';
  onPress: () => void;
};

export type DesktopShellUser = {
  name: string;
  roleLabel: string;
  subtitle?: string;
  avatarUrl?: string | null;
};

export type DesktopAppShellProps = {
  /** Nhãn phân hệ cạnh logo (tùy chọn — VD: "Cổng bệnh nhân"). */
  portalLabel?: string;
  /** Pathname hiện tại (từ `usePathname()`) để đánh dấu mục đang chọn kể cả sub-route. */
  pathname: string;
  /** Danh sách nhóm điều hướng trên Sidebar trái. */
  groups: readonly DesktopNavGroup[];
  /** Callback điều hướng mặc định khi bấm mục Sidebar. */
  onNavigate: (href: string) => void;
  /** Callback khi bấm logo MayDay trên Topbar. */
  onBrandPress?: () => void;
  /** Thông tin tài khoản hiển thị góc phải Topbar. */
  user: DesktopShellUser;
  /** Các mục trong menu nhanh của tài khoản (Đổi mật khẩu, Đăng xuất...). */
  userMenuItems: readonly DesktopUserMenuItem[];
  /** Các nút tiện ích đặt cạnh chip tài khoản trên Topbar (VD: chuông thông báo nhanh). */
  topbarRight?: ReactNode;
  /** Nội dung chân Sidebar (tùy chọn). */
  sidebarFooter?: ReactNode;
  /** Khóa lưu trạng thái thu gọn Sidebar trong `localStorage` (tùy chọn). */
  storageKey?: string;
  children: ReactNode;
};

function normalizePath(path: string): string {
  if (!path) return '/';
  const cleaned = path.split('?')[0]?.split('#')[0] ?? '/';
  if (cleaned.length > 1) return cleaned.replace(/\/+$/, '');
  return cleaned;
}

/** Kiểm tra mục Sidebar có đang active với `pathname` hiện tại hay không (hỗ trợ sub-route). */
export function isDesktopNavItemActive(pathname: string, item: DesktopNavItem): boolean {
  const current = normalizePath(pathname);
  const target = normalizePath(item.href);

  if (item.exact) {
    return current === target;
  }

  const prefixes = item.matchPrefixes && item.matchPrefixes.length > 0 ? item.matchPrefixes : [item.href];
  return prefixes.some((prefix) => {
    const normalizedPrefix = normalizePath(prefix);
    return current === normalizedPrefix || current.startsWith(`${normalizedPrefix}/`);
  });
}

function readCollapsedState(storageKey?: string): boolean {
  if (!storageKey || Platform.OS !== 'web' || typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(storageKey) === '1';
  } catch {
    return false;
  }
}

function persistCollapsedState(storageKey: string | undefined, collapsed: boolean) {
  if (!storageKey || Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey, collapsed ? '1' : '0');
  } catch {
    // Bỏ qua khi trình duyệt chặn localStorage
  }
}

function TopbarAvatar({ name, uri }: { name: string; uri?: string | null }) {
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const resolvedUri = resolveMediaUrl(uri);
  const showImage = Boolean(resolvedUri) && failedUri !== resolvedUri;

  return (
    <View className="h-[30px] w-[30px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-soft">
      {showImage && resolvedUri ? (
        <Image
          source={{ uri: resolvedUri }}
          style={{ width: 30, height: 30 }}
          contentFit="cover"
          transition={120}
          onError={() => setFailedUri(resolvedUri)}
        />
      ) : (
        <Text className="font-sans-bold text-xs text-primary">
          {getInitials(name)}
        </Text>
      )}
    </View>
  );
}

/**
 * Khung điều hướng Desktop Web dùng chung:
 * - Topbar cố định 58px nền `bg-primary` (logo MayDay, nút thu gọn sidebar, tiện ích phải, chip user + menu nhanh)
 * - Sidebar trái 260px (thu gọn 72px) hỗ trợ nhóm menu, active state kể cả sub-route và badge số lượng
 * - Vùng nội dung chính nền `bg-bg` cung cấp `DesktopShellContext` cho các màn con
 */
export function DesktopAppShell({
  portalLabel,
  pathname,
  groups,
  onNavigate,
  onBrandPress,
  user,
  userMenuItems,
  topbarRight,
  sidebarFooter,
  storageKey,
  children,
}: DesktopAppShellProps) {
  const notice = useContext(ScreenNoticeContext);
  const [collapsed, setCollapsed] = useState(() => readCollapsedState(storageKey));
  const [menuOpen, setMenuOpen] = useState(false);

  useWebEscape(menuOpen, () => setMenuOpen(false));

  const sidebarWidth = collapsed ? DESKTOP_SIDEBAR_COLLAPSED_WIDTH : DESKTOP_SIDEBAR_WIDTH;

  const toggleSidebar = () => {
    setCollapsed((prev) => {
      const next = !prev;
      persistCollapsedState(storageKey, next);
      return next;
    });
  };

  const shellContextValue = useMemo(
    () => ({
      isInDesktopShell: true,
      sidebarCollapsed: collapsed,
      sidebarWidth,
      topbarHeight: DESKTOP_TOPBAR_HEIGHT,
    }),
    [collapsed, sidebarWidth],
  );

  return (
    <DesktopShellContext.Provider value={shellContextValue}>
      <View className="flex-1 bg-bg">
        <StatusBar style="light" />

        {/* Topbar cố định 58px */}
        <View
          accessibilityRole="header"
          className="z-30 h-[58px] shrink-0 flex-row items-center gap-3.5 bg-primary px-5"
          style={shadowStyle.primary}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={collapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'}
            onPress={toggleSidebar}
            className="h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-white/20 bg-white/10 hover:bg-white/20 active:opacity-80"
          >
            <Icon
              as={collapsed ? PanelLeftOpen : PanelLeftClose}
              size={18}
              color="on-primary"
            />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={portalLabel ? `${APP_NAME} · ${portalLabel}` : APP_NAME}
            onPress={onBrandPress}
            disabled={!onBrandPress}
            className="flex-row items-center gap-2.5 rounded-btn py-1 pr-2 hover:opacity-95 active:opacity-80"
          >
            <View className="h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-surface">
              <Icon as={HeartPulse} size={18} color="primary" strokeWidth={2.4} />
            </View>
            <View className="flex-row items-center gap-2">
              <Text className="font-sans-bold text-[15.5px] tracking-[-0.2px] text-on-primary">
                {APP_NAME}
              </Text>
              {portalLabel ? (
                <>
                  <View className="h-1 w-1 rounded-full bg-white/45" />
                  <Text className="font-sans-medium text-sm text-on-primary/90">
                    {portalLabel}
                  </Text>
                </>
              ) : null}
            </View>
          </Pressable>

          <View className="flex-1" />

          {/* Tiện ích góc phải Topbar + Chip tài khoản */}
          <View className="flex-row items-center gap-2.5">
            {topbarRight}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Tài khoản ${user.name}`}
              accessibilityState={{ expanded: menuOpen }}
              onPress={() => setMenuOpen((open) => !open)}
              className="flex-row items-center gap-2.5 rounded-full border border-white/15 bg-white/10 py-1 pl-1.5 pr-3 hover:bg-white/20 active:opacity-85"
            >
              <TopbarAvatar name={user.name} uri={user.avatarUrl} />
              <View className="max-w-[200px] flex-row items-center gap-1.5">
                <Text
                  numberOfLines={1}
                  className="shrink font-sans-semibold text-[13.5px] leading-[18px] text-on-primary"
                >
                  {user.name}
                </Text>
                <Text
                  numberOfLines={1}
                  className="font-sans-medium text-xs text-on-primary/80"
                >
                  · {user.roleLabel}
                </Text>
              </View>
              <Icon as={ChevronDown} size={15} color="on-primary" />
            </Pressable>
          </View>
        </View>

        {/* Thông báo ngoại tuyến (nếu có) — chỉ hiện 1 lần ngay dưới Topbar */}
        {notice}

        {/* Thân layout: Sidebar trái + Vùng nội dung chính */}
        <View className="min-h-0 flex-1 flex-row bg-bg">
          <View
            accessibilityRole="menu"
            className="shrink-0 border-r border-border bg-surface"
            style={{ width: sidebarWidth }}
          >
            <ScrollView
              className="flex-1"
              contentContainerClassName={cn('py-3', collapsed ? 'px-2' : 'px-3')}
              showsVerticalScrollIndicator={false}
            >
              {groups.map((group, groupIndex) => (
                <View key={group.key} className={cn(groupIndex > 0 && (collapsed ? 'mt-2' : 'mt-4'))}>
                  {group.label && !collapsed ? (
                    <Text className="mb-1.5 px-3 font-sans-bold text-[11px] uppercase tracking-[0.6px] text-subtle">
                      {group.label}
                    </Text>
                  ) : null}
                  {collapsed && groupIndex > 0 ? (
                    <Divider className="mx-2 mb-2.5" />
                  ) : null}

                  <View className="gap-1">
                    {group.items.map((item) => {
                      const active = isDesktopNavItemActive(pathname, item);
                      const isDanger = item.tone === 'danger';
                      const numericBadge =
                        typeof item.badge === 'number' && item.badge > 0 ? item.badge : null;
                      const textBadge =
                        typeof item.badge === 'string' && item.badge.trim().length > 0
                          ? item.badge
                          : null;

                      const iconColor = active
                        ? isDanger
                          ? colors.danger.DEFAULT
                          : colors.primary.DEFAULT
                        : isDanger
                          ? colors.danger.DEFAULT
                          : colors.muted;

                      return (
                        <Pressable
                          key={item.key}
                          accessibilityRole="menuitem"
                          accessibilityLabel={item.label}
                          accessibilityState={{ selected: active }}
                          onPress={() => {
                            if (item.onPress) {
                              item.onPress();
                            } else {
                              onNavigate(item.href);
                            }
                          }}
                          className={cn(
                            'relative flex-row items-center rounded-[12px] py-2.5',
                            collapsed ? 'justify-center px-0' : 'gap-3 px-3',
                            active
                              ? isDanger
                                ? 'bg-danger-soft'
                                : 'bg-primary-soft'
                              : isDanger
                                ? 'hover:bg-danger-soft/60'
                                : 'hover:bg-surface-2/75',
                          )}
                        >
                          {/* Vạch nhấn bên trái khi đang chọn */}
                          {active && !collapsed && (
                            <View
                              className={cn(
                                'absolute bottom-2 left-0 top-2 w-[3.5px] rounded-r-full',
                                isDanger ? 'bg-danger' : 'bg-primary',
                              )}
                            />
                          )}

                          <View className="relative shrink-0 items-center justify-center">
                            <Icon
                              as={item.icon}
                              size={19}
                              color={iconColor}
                              strokeWidth={active ? 2.2 : 1.9}
                            />
                            {collapsed && numericBadge !== null ? (
                              <View className="absolute -right-2.5 -top-2 h-4 min-w-[16px] items-center justify-center rounded-full border border-surface bg-danger px-1">
                                <Text className="font-sans-bold text-[9px] leading-3 text-on-primary">
                                  {numericBadge > 99 ? '99+' : numericBadge}
                                </Text>
                              </View>
                            ) : collapsed && textBadge ? (
                              <View className="absolute -right-1 -top-1 h-2 w-2 rounded-full border border-surface bg-primary" />
                            ) : null}
                          </View>

                          {!collapsed && (
                            <>
                              <Text
                                numberOfLines={1}
                                className={cn(
                                  'min-w-0 flex-1 text-[13.5px] leading-[19px]',
                                  active
                                    ? isDanger
                                      ? 'font-sans-bold text-danger-strong'
                                      : 'font-sans-bold text-primary-strong'
                                    : isDanger
                                      ? 'font-sans-semibold text-danger-strong'
                                      : 'font-sans-medium text-text',
                                )}
                              >
                                {item.label}
                              </Text>

                              {numericBadge !== null ? (
                                <View className="h-[20px] min-w-[20px] shrink-0 items-center justify-center rounded-full bg-danger px-1.5">
                                  <Text className="font-sans-bold text-[11px] leading-[14px] text-on-primary">
                                    {numericBadge > 99 ? '99+' : numericBadge}
                                  </Text>
                                </View>
                              ) : textBadge ? (
                                <View
                                  className={cn(
                                    'shrink-0 rounded-full px-2 py-0.5',
                                    active ? 'bg-primary text-on-primary' : 'bg-primary-soft',
                                  )}
                                >
                                  <Text
                                    className={cn(
                                      'font-sans-semibold text-[11px] leading-[14px]',
                                      active ? 'text-on-primary' : 'text-primary-strong',
                                    )}
                                  >
                                    {textBadge}
                                  </Text>
                                </View>
                              ) : null}
                            </>
                          )}
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ))}
            </ScrollView>

            {sidebarFooter && !collapsed ? (
              <View className="border-t border-border p-3">{sidebarFooter}</View>
            ) : null}
          </View>

          {/* Vùng nội dung chính — ngăn Screen con render lặp offline notice */}
          <ScreenNoticeContext.Provider value={null}>
            <View className="min-h-0 min-w-0 flex-1 bg-bg">{children}</View>
          </ScreenNoticeContext.Provider>
        </View>

        {/* Menu nhanh góc phải Topbar */}
        <Modal
          visible={menuOpen}
          transparent
          animationType="none"
          onRequestClose={() => setMenuOpen(false)}
        >
          <View className="flex-1">
            <Pressable
              accessible={false}
              onPress={() => setMenuOpen(false)}
              className="absolute inset-0"
            />
            <View
              accessibilityRole="menu"
              className="absolute right-5 top-[64px] w-[264px] overflow-hidden rounded-card border border-border bg-surface"
              style={shadowStyle.overlay}
            >
              <View className="flex-row items-center gap-3 bg-bg/70 px-4 py-3.5">
                <TopbarAvatar name={user.name} uri={user.avatarUrl} />
                <View className="min-w-0 flex-1">
                  <Text variant="label" numberOfLines={1} className="text-sm">
                    {user.name}
                  </Text>
                  <Text variant="tiny" tone="muted" numberOfLines={1}>
                    {user.subtitle ? `${user.roleLabel} · ${user.subtitle}` : user.roleLabel}
                  </Text>
                </View>
              </View>

              <Divider />

              <View className="p-1.5">
                {userMenuItems.map((item) => {
                  const isDanger = item.tone === 'danger';
                  return (
                    <Pressable
                      key={item.key}
                      accessibilityRole="menuitem"
                      onPress={() => {
                        setMenuOpen(false);
                        item.onPress();
                      }}
                      className={cn(
                        'flex-row items-center gap-2.5 rounded-[10px] px-3 py-2.5 active:opacity-80',
                        isDanger ? 'hover:bg-danger-soft/70' : 'hover:bg-surface-2/80',
                      )}
                    >
                      <Icon
                        as={item.icon}
                        size={16}
                        color={isDanger ? 'danger' : 'muted'}
                      />
                      <Text
                        variant="caption"
                        weight="semibold"
                        className={isDanger ? 'text-danger-strong' : 'text-text'}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>
        </Modal>
      </View>
    </DesktopShellContext.Provider>
  );
}
