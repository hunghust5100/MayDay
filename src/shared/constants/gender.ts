import type { Gender } from '@/shared/types';

/** Giới tính theo enum của Backend (`Nam` | `Nu`). */
export const GENDER_OPTIONS: { value: 'Nam' | 'Nu'; label: string }[] = [
  { value: 'Nam', label: 'Nam' },
  { value: 'Nu', label: 'Nữ' },
];

export function normalizeGender(gender: string | null | undefined): 'Nam' | 'Nu' | null {
  if (!gender) return null;
  const g = gender.trim().toLowerCase();
  if (g === 'nam' || g === 'male') return 'Nam';
  if (g === 'nu' || g === 'nữ' || g === 'female') return 'Nu';
  return null;
}

export function genderLabel(gender: Gender | string | null | undefined): string | undefined {
  const norm = normalizeGender(gender);
  if (norm) return GENDER_OPTIONS.find((option) => option.value === norm)?.label;
  if (gender?.toLowerCase() === 'other') return 'Khác';
  return gender || undefined;
}
