import { Building2 } from 'lucide-react-native';
import { View } from 'react-native';

import { useBranches } from '@/features/facilities';
import { SelectField } from '@/shared/form';

export type WorkplaceValue = { branch_id: number | null };

type WorkplaceFieldsProps = {
  value: WorkplaceValue;
  onChange: (next: WorkplaceValue) => void;
  errors?: Partial<Record<keyof WorkplaceValue, string>>;
  presentation?: 'sheet' | 'dialog';
};

/** Chọn Chi nhánh công tác (backend 2 cấp: Chi nhánh & Phòng khám trực thuộc). */
export function WorkplaceFields({ value, onChange, errors, presentation = 'sheet' }: WorkplaceFieldsProps) {
  const branches = useBranches();

  return (
    <View className="gap-[18px]">
      <SelectField
        label="Chi nhánh"
        required
        presentation={presentation}
        leftIcon={Building2}
        placeholder={branches.isLoading ? 'Đang tải…' : 'Chọn chi nhánh'}
        options={(branches.data ?? []).map((b) => ({
          value: b.id,
          label: b.name,
          description: b.address,
        }))}
        value={value.branch_id}
        onChange={(branchId) => onChange({ branch_id: branchId })}
        error={errors?.branch_id}
      />
    </View>
  );
}
