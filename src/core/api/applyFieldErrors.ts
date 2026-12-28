import type { FieldPath, FieldValues, UseFormSetError } from 'react-hook-form';

import { getErrorMessage, isApiError } from './errors';
import { toast } from '@/shared/ui';

function toSnakeCase(value: string) {
  return value.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
}

/**
 * Hiện lỗi API ngay dưới ô nhập tương ứng (ưu tiên `data.field_errors[]` / `data.errors[]` từ BE,
 * sau đó map mã lỗi → `[tên field, thông báo]`); không khớp → toast.
 */
export function applyFieldErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: Partial<Record<string, [FieldPath<T>, string]>>,
  fieldAliases?: Record<string, FieldPath<T>>,
) {
  if (isApiError(error) && error.fieldErrors) {
    let applied = false;
    for (const [serverField, reason] of Object.entries(error.fieldErrors)) {
      const snake = toSnakeCase(serverField);
      const targetField =
        fieldAliases?.[serverField] ??
        fieldAliases?.[snake] ??
        (serverField as FieldPath<T>);
      setError(targetField, { type: 'server', message: reason }, { shouldFocus: !applied });
      applied = true;
    }
    if (applied) return;
  }
  const target = isApiError(error) ? fields[error.code] : undefined;
  if (target) {
    const message =
      isApiError(error) && error.serverMessage && error.message !== target[1] && !/^[A-Za-z0-9 ,.'-]+$/.test(error.message)
        ? error.message
        : target[1];
    setError(target[0], { type: 'server', message }, { shouldFocus: true });
    return;
  }
  toast.error(getErrorMessage(error));
}
