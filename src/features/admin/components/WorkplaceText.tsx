import { useBranches } from '@/features/facilities';

/** Tên chi nhánh công tác từ `branch_id`. */
export function useWorkplaceText(branchId: number | null) {
  const { data: branches } = useBranches();
  if (branchId === null) return null;
  return {
    branch: branches?.find((b) => b.id === branchId)?.name ?? `Chi nhánh #${branchId}`,
  };
}
