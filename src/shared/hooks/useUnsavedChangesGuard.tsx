import { usePreventRemove } from 'expo-router';
import { useCallback, useState } from 'react';

import { ConfirmDialog } from '../ui/dialog/Dialog';

/**
 * Bảo vệ màn hình/modal đang soạn thảo khỏi việc thoát nhầm (vuốt Back iOS, Back Android, nút Back header).
 * Gọi `allowExit()` ngay trước khi điều hướng sau khi lưu thành công.
 * Dùng `guardAction(fn)` cho các thao tác đóng nội bộ (ContentModal, chuyển bước, Hủy sửa).
 */
export function useUnsavedChangesGuard(dirty: boolean) {
  const [bypass, setBypass] = useState(false);
  const [prevDirty, setPrevDirty] = useState(dirty);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

  if (prevDirty !== dirty) {
    setPrevDirty(dirty);
    if (!dirty && bypass) setBypass(false);
  }

  const active = dirty && !bypass;

  const disablePrevention = usePreventRemove(active, ({ repeat }) => {
    setPendingAction(() => repeat);
  });

  const allowExit = useCallback(() => {
    setBypass(true);
    disablePrevention();
    setPendingAction(null);
  }, [disablePrevention]);

  const guardAction = useCallback(
    (action: () => void) => {
      if (!active) {
        action();
        return;
      }
      setPendingAction(() => action);
    },
    [active],
  );

  const confirmDialog = (
    <ConfirmDialog
      visible={pendingAction !== null}
      title="Chưa lưu thay đổi?"
      description="Dữ liệu bạn đang soạn sẽ bị mất nếu thoát lúc này."
      confirmLabel="Thoát không lưu"
      cancelLabel="Tiếp tục soạn"
      destructive
      onCancel={() => setPendingAction(null)}
      onConfirm={() => {
        const action = pendingAction;
        setBypass(true);
        setPendingAction(null);
        disablePrevention();
        action?.();
      }}
    />
  );

  return { confirmDialog, allowExit, guardAction };
}
