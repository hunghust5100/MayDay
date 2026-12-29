// Public API: Desktop Web UI Kit dùng chung (không đụng nhánh Mobile)
export {
  DesktopAppShell,
  isDesktopNavItemActive,
  type DesktopAppShellProps,
  type DesktopNavGroup,
  type DesktopNavItem,
  type DesktopShellUser,
  type DesktopUserMenuItem,
} from './DesktopAppShell';
export {
  DESKTOP_SIDEBAR_COLLAPSED_WIDTH,
  DESKTOP_SIDEBAR_WIDTH,
  DESKTOP_TOPBAR_HEIGHT,
  DesktopShellContext,
  useDesktopShell,
  type DesktopShellContextValue,
} from './desktop-shell-context';
export { WEB_PAGE_PADDING } from './layout';
export {
  WebDataTable,
  type WebDataTableProps,
  type WebTableAlign,
  type WebTableColumn,
  type WebTablePagination,
} from './WebDataTable';
export { WebDetailLayout, type WebDetailLayoutProps } from './WebDetailLayout';
export {
  WebFilterBar,
  WebFilterPill,
  type WebFilterBarProps,
  type WebFilterPillProps,
} from './WebFilterBar';
export { WebModal, type WebModalProps, type WebModalSize } from './WebModal';
export {
  WebPageHeader,
  type WebBreadcrumbItem,
  type WebPageHeaderProps,
} from './WebPageHeader';
export {
  WebSideDrawer,
  type WebSideDrawerProps,
  type WebSideDrawerSize,
} from './WebSideDrawer';
export {
  WebRecordStatusPill,
  WebStatusPill,
  type WebStatusPillProps,
} from './WebStatusPill';
export {
  WebStickyActionBar,
  type WebActionBarStatusTone,
  type WebStickyActionBarProps,
} from './WebStickyActionBar';
