import { Contact, UserCheck, UserPlus } from 'lucide-react-native';
import { View } from 'react-native';

import { TextField } from '@/shared/form';
import { Card, Icon } from '@/shared/ui';

import { usePatientIntake } from '../store/PatientIntakeContext';
import { SelectableOptionCard } from './SelectableOptionCard';

const options = [
  {
    mode: 'with_his',
    title: 'Đã khám — tôi có mã bệnh nhân HIS',
    description: 'Đối chiếu hồ sơ cũ và tạo tài khoản mới',
    icon: Contact,
  },
  {
    mode: 'first_time',
    title: 'Lần đầu — tạo hồ sơ mới',
    description: 'Đăng ký tài khoản mới và khai báo thông tin định danh',
    icon: UserPlus,
  },
  {
    mode: 'returning',
    title: 'Tôi đã có tài khoản',
    description: 'Đăng nhập bằng tài khoản đã đăng ký trước đây',
    icon: UserCheck,
  },
] as const;

export function AccountOptions() {
  const {
    draft: { identity },
    patchIdentity,
  } = usePatientIntake();

  const showHisField = identity.visitMode === 'with_his' || identity.visitMode === 'first_time';

  return (
    <View className="gap-3">
      {options.map(({ mode, title, description, icon }) => (
        <SelectableOptionCard
          key={mode}
          mode="single"
          title={title}
          description={description}
          selected={identity.visitMode === mode}
          leading={
            <View className="h-9 w-9 items-center justify-center rounded-input bg-primary-soft">
              <Icon as={icon} size={18} color="primary" />
            </View>
          }
          onPress={() =>
            patchIdentity({
              visitMode: mode,
              hisPatientCode: mode === 'returning' ? '' : identity.hisPatientCode,
            })
          }
        />
      ))}

      {showHisField && (
        <Card padding="lg" className="gap-2">
          <TextField
            label="Mã bệnh nhân HIS"
            required={identity.visitMode === 'with_his'}
            placeholder="VD: DL-2026-01234"
            autoCapitalize="characters"
            hint={
              identity.visitMode === 'with_his'
                ? 'Mã in trên sổ khám hoặc phiếu thu của bạn.'
                : 'Nhập nếu đã có mã trên phiếu khám, hoặc để trống nếu chưa có.'
            }
            value={identity.hisPatientCode}
            onChange={(hisPatientCode) => patchIdentity({ hisPatientCode })}
          />
        </Card>
      )}
    </View>
  );
}
