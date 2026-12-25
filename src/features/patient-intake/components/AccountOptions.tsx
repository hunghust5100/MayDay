import { Contact, UserCheck, UserPlus } from 'lucide-react-native';
import { View } from 'react-native';

import { TextField } from '@/shared/form';
import { Card, Icon } from '@/shared/ui';

import { usePatientIntake } from '../store/PatientIntakeContext';
import { SelectableOptionCard } from './SelectableOptionCard';

const options = [
  { mode: 'returning', title: 'Đã có tài khoản', description: 'Đăng nhập để tiếp tục', icon: UserCheck },
  { mode: 'first_time', title: 'Lần đầu khám', description: 'Đăng ký không cần mã HIS', icon: UserPlus },
  { mode: 'with_his', title: 'Đã khám tại viện', description: 'Đăng ký với mã bệnh nhân HIS', icon: Contact },
] as const;

export function AccountOptions() {
  const { draft: { identity }, patchIdentity } = usePatientIntake();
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
          onPress={() => patchIdentity({
            visitMode: mode,
            hisPatientCode: mode === 'with_his' ? identity.hisPatientCode : '',
          })}
        />
      ))}
      {identity.visitMode === 'with_his' && (
        <Card padding="lg" className="gap-2">
          <TextField
            label="Mã bệnh nhân HIS"
            required
            placeholder="VD: DL-2026-01234"
            autoCapitalize="characters"
            hint="Mã in trên sổ khám hoặc phiếu thu của bạn."
            value={identity.hisPatientCode}
            onChange={(hisPatientCode) => patchIdentity({ hisPatientCode })}
          />
        </Card>
      )}
    </View>
  );
}
