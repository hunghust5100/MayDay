import { createContext, useContext } from 'react';

export type DesktopShellContextValue = {
  isInDesktopShell: boolean;
  sidebarCollapsed: boolean;
  sidebarWidth: number;
  topbarHeight: number;
};

export const DESKTOP_TOPBAR_HEIGHT = 58;
export const DESKTOP_SIDEBAR_WIDTH = 260;
export const DESKTOP_SIDEBAR_COLLAPSED_WIDTH = 72;

export const DesktopShellContext = createContext<DesktopShellContextValue>({
  isInDesktopShell: false,
  sidebarCollapsed: false,
  sidebarWidth: 0,
  topbarHeight: 0,
});

export function useDesktopShell() {
  return useContext(DesktopShellContext);
}
