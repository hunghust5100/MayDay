import { Building2, MapPin, Navigation, PhoneCall } from 'lucide-react-native';
import { Linking, Platform, ScrollView, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { useBranches } from '@/features/facilities';
import { BottomSheet, Button, Card, EmptyState, ErrorState, Icon, Spinner, Text, toast } from '@/shared/ui';

export type NearestClinicsSheetProps = {
  visible: boolean;
  onClose: () => void;
};

function openMapsForAddress(name: string, address?: string | null) {
  const query = encodeURIComponent([name, address].filter(Boolean).join(', '));
  const url =
    Platform.OS === 'ios'
      ? `https://maps.apple.com/?q=${query}`
      : `https://www.google.com/maps/search/?api=1&query=${query}`;
  void Linking.openURL(url).catch(() => {
    toast.error('Không mở được bản đồ chỉ đường.');
  });
}

export function NearestClinicsSheet({ visible, onClose }: NearestClinicsSheetProps) {
  const branchesQuery = useBranches(visible);
  const branches = (branchesQuery.data ?? []).filter((b) => b.is_active !== false);

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Cơ sở y tế gần nhất">
      <ScrollView className="max-h-[420px]" contentContainerClassName="gap-3 pb-3">
        <Text variant="caption" tone="muted" className="text-[14px]">
          Tìm theo vị trí của bạn trên bản đồ hoặc chọn chi nhánh bên dưới.
        </Text>

        <Button
          title="Tìm bệnh viện gần tôi trên bản đồ"
          leftIcon={MapPin}
          onPress={() => openMapsForAddress('Bệnh viện gần tôi')}
        />
        {branchesQuery.isLoading ? (
          <Spinner className="my-6" />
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
          branches.map((branch) => (
            <Card key={branch.branch_id} padding="md" className="gap-2.5">
              <View className="flex-row items-start gap-2.5">
                <View className="mt-0.5 h-9 w-9 shrink-0 items-center justify-center rounded-input bg-primary-soft">
                  <Icon as={Building2} size={18} color="primary" />
                </View>
                <View className="min-w-0 flex-1 gap-1">
                  <Text variant="h3" className="text-[16px]">
                    {branch.branch_name}
                  </Text>
                  {branch.address ? (
                    <View className="flex-row items-start gap-1.5">
                      <View className="mt-0.5 shrink-0">
                        <Icon as={MapPin} size={14} color="muted" />
                      </View>
                      <Text variant="caption" tone="muted" className="flex-1 text-[14px]">
                        {branch.address}
                      </Text>
                    </View>
                  ) : null}
                  {branch.phone_number ? (
                    <Text variant="caption" weight="semibold" tone="primary">
                      Hotline: {branch.phone_number}
                    </Text>
                  ) : null}
                </View>
              </View>

              <View className="flex-row gap-2">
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
                    title="Chỉ đường"
                    size="sm"
                    leftIcon={Navigation}
                    className="flex-1"
                    onPress={() => openMapsForAddress(branch.branch_name, branch.address)}
                  />
                ) : null}
              </View>
            </Card>
          ))
        )}
      </ScrollView>
    </BottomSheet>
  );
}
