import { Building2, ExternalLink, MapPin, PhoneCall } from 'lucide-react-native';
import { Linking, Platform, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { useBranches, type Branch } from '@/features/facilities';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  Spinner,
  Text,
  WebModal,
  toast,
} from '@/shared/ui';

export type NearestClinicsWebModalProps = {
  visible: boolean;
  onClose: () => void;
};

function openGoogleMapsByAddress(branchName: string, address?: string | null) {
  const query = encodeURIComponent([branchName, address].filter(Boolean).join(', '));
  const url = `https://www.google.com/maps/search/?api=1&query=${query}`;
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }
  void Linking.openURL(url).catch(() => {
    toast.error('Không mở được Google Maps.');
  });
}

function pairBranches(list: readonly Branch[]): Branch[][] {
  const rows: Branch[][] = [];
  for (let i = 0; i < list.length; i += 2) {
    rows.push(list.slice(i, i + 2));
  }
  return rows;
}

/** Modal Desktop Web liệt kê các chi nhánh/CSYT từ GET /api/v1/branches kèm nút mở Google Maps theo địa chỉ. */
export function NearestClinicsWebModal({ visible, onClose }: NearestClinicsWebModalProps) {
  const branchesQuery = useBranches(visible);
  const branches = (branchesQuery.data ?? []).filter((b) => b.is_active !== false);
  const rows = pairBranches(branches);

  return (
    <WebModal
      visible={visible}
      onClose={onClose}
      size="lg"
      title="Cơ sở y tế gần nhất"
      subtitle="Liên hệ hoặc mở chỉ đường Google Maps đến chi nhánh chuyên khoa để được bác sĩ đánh giá kịp thời."
      footer={<Button title="Đóng" variant="outline" size="sm" onPress={onClose} />}
    >
      <View className="gap-4">
        <Button
          title="Tìm bệnh viện gần tôi trên bản đồ"
          leftIcon={MapPin}
          onPress={() => openGoogleMapsByAddress('Bệnh viện gần tôi')}
        />
        {branchesQuery.isLoading ? (
          <View className="items-center py-8">
            <Spinner />
          </View>
        ) : branchesQuery.isError ? (
          <ErrorState
            description={getErrorMessage(branchesQuery.error)}
            onRetry={() => void branchesQuery.refetch()}
          />
        ) : branches.length === 0 ? (
          <EmptyState
            icon={Building2}
            title="Chưa tải được danh sách cơ sở"
            description="Nếu có dấu hiệu khó thở hoặc sưng môi lưỡi, hãy gọi 115 hoặc đến bệnh viện gần nhất."
          />
        ) : (
          <View className="gap-4">
            {rows.map((row, rowIdx) => (
              <View key={`row-${rowIdx}`} className="flex-row gap-4">
                {row.map((branch) => (
                  <Card
                    key={branch.branch_id}
                    padding="md"
                    className="min-w-0 flex-1 justify-between gap-3 border-border bg-bg/40"
                  >
                    <View className="flex-row items-start gap-3">
                      <View className="mt-0.5 h-10 w-10 shrink-0 items-center justify-center rounded-input bg-primary-soft">
                        <Icon as={Building2} size={19} color="primary" />
                      </View>
                      <View className="min-w-0 flex-1 gap-1.5">
                        <Text variant="h3" className="text-[16px] leading-[22px]">
                          {branch.branch_name}
                        </Text>
                        {branch.address ? (
                          <View className="flex-row items-start gap-1.5">
                            <View className="mt-0.5 shrink-0">
                              <Icon as={MapPin} size={15} color="muted" />
                            </View>
                            <Text className="min-w-0 flex-1 text-[14.5px] leading-[21px] text-muted">
                              {branch.address}
                            </Text>
                          </View>
                        ) : null}
                        {branch.phone_number ? (
                          <Text weight="semibold" tone="primary" className="text-[14.5px]">
                            Hotline: {branch.phone_number}
                          </Text>
                        ) : null}
                      </View>
                    </View>

                    <View className="flex-row flex-wrap gap-2 pt-1">
                      {branch.phone_number ? (
                        <Button
                          title="Gọi cơ sở"
                          size="sm"
                          variant="soft"
                          leftIcon={PhoneCall}
                          className="flex-1"
                          onPress={() => {
                            void Linking.openURL(`tel:${branch.phone_number}`).catch(() => {
                              toast.info(`Số điện thoại: ${branch.phone_number}`);
                            });
                          }}
                        />
                      ) : null}
                      {branch.address ? (
                        <Button
                          title="Mở Google Maps"
                          size="sm"
                          leftIcon={ExternalLink}
                          className="flex-1"
                          onPress={() =>
                            openGoogleMapsByAddress(branch.branch_name, branch.address)
                          }
                        />
                      ) : null}
                    </View>
                  </Card>
                ))}
                {row.length === 1 ? <View className="min-w-0 flex-1" /> : null}
              </View>
            ))}
          </View>
        )}
      </View>
    </WebModal>
  );
}
