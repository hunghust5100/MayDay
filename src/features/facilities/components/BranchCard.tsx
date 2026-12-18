import {
  Building2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  MapPin,
  Phone,
  Plus,
  Stethoscope,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Badge, Button, Card, Icon, Text } from '@/shared/ui';
import { formatPhone } from '@/shared/utils';

import { useClinics } from '../hooks/useFacilities';
import type { Branch, Clinic } from '../types';

export type BranchCardProps = {
  branch: Branch;
  onPressBranch: () => void;
  onAddClinic: () => void;
  onPressClinic: (clinic: Clinic) => void;
};

/** Thẻ chi nhánh kèm khung danh sách phòng khám trực thuộc. */
export function BranchCard({ branch, onPressBranch, onAddClinic, onPressClinic }: BranchCardProps) {
  const clinicsQuery = useClinics(branch.id);
  const clinics = clinicsQuery.data ?? [];
  const [expanded, setExpanded] = useState(false);

  return (
    <Card padding="md" className="gap-3.5">
      <Pressable
        accessibilityRole="button"
        onPress={onPressBranch}
        className="flex-row items-start gap-3 active:opacity-80">
        <View className="h-11 w-11 shrink-0 items-center justify-center rounded-tile bg-primary-soft">
          <Icon as={Building2} size={20} color="primary-strong" />
        </View>
        <View className="min-w-0 flex-1 gap-1.5">
          <Text variant="h3">{branch.name}</Text>
          <Badge
            label={branch.is_active ? 'Hoạt động' : 'Ngừng hoạt động'}
            tone={branch.is_active ? 'success' : 'neutral'}
          />
          <View className="flex-row items-center justify-between gap-2">
            <View className="min-w-0 flex-1 gap-1">
              {Boolean(branch.address) && (
                <View className="flex-row items-start gap-1.5">
                  <View className="mt-0.5 shrink-0">
                    <Icon as={MapPin} size={14} color="muted" />
                  </View>
                  <Text variant="caption" tone="muted" className="flex-1">
                    {branch.address}
                  </Text>
                </View>
              )}
              {Boolean(branch.phone) && (
                <View className="flex-row items-center gap-1.5">
                  <Icon as={Phone} size={14} color="muted" />
                  <Text variant="caption" tone="muted">
                    {formatPhone(branch.phone)}
                  </Text>
                </View>
              )}
            </View>
            <Icon as={ChevronRight} size={18} color="subtle" />
          </View>
        </View>
      </Pressable>

      <View className="gap-2.5 rounded-xl border border-border bg-bg/60 p-3">
        <View className="flex-row items-center justify-between gap-2">
          <View className="min-w-0 flex-1 flex-row items-center gap-1.5">
            <Icon as={Stethoscope} size={15} color="primary" />
            <Text variant="caption" weight="semibold" tone="muted" className="min-w-0 flex-1">
              {clinicsQuery.isLoading ? 'Phòng khám…' : `Phòng khám (${clinics.length})`}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={onAddClinic}
            className="shrink-0 flex-row items-center gap-1 rounded-lg border border-primary/40 bg-surface px-2.5 py-1 active:opacity-75">
            <Icon as={Plus} size={13} color="primary-strong" />
            <Text className="font-sans-semibold text-xs text-primary-strong">Thêm phòng</Text>
          </Pressable>
        </View>

        {clinicsQuery.isLoading ? (
          <Text variant="caption" tone="subtle">
            Đang tải danh sách phòng khám…
          </Text>
        ) : clinicsQuery.error ? (
          <View className="flex-row items-center justify-between gap-2">
            <Text variant="caption" tone="danger" className="flex-1">
              Chưa tải được phòng khám.
            </Text>
            <Button title="Thử lại" size="sm" variant="ghost" onPress={() => void clinicsQuery.refetch()} />
          </View>
        ) : clinics.length === 0 ? (
          <Text variant="caption" tone="subtle">
            Chưa có phòng khám.
          </Text>
        ) : (
          <>
            {!expanded ? (
              <View className="flex-row flex-wrap gap-2">
                {clinics.slice(0, 4).map((clinic) => (
                  <Pressable
                    key={clinic.id}
                    accessibilityRole="button"
                    onPress={() => onPressClinic(clinic)}
                    className="flex-row items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 active:opacity-75">
                    <Icon as={Stethoscope} size={13} color="primary" />
                    <Text variant="caption" weight="medium">
                      {clinic.name}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : (
              <View className="gap-1.5">
                {clinics.map((clinic) => (
                  <Pressable
                    key={clinic.id}
                    accessibilityRole="button"
                    onPress={() => onPressClinic(clinic)}
                    className="flex-row items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2 active:opacity-75">
                    <View className="min-w-0 flex-1 flex-row items-center gap-2">
                      <Icon as={Stethoscope} size={14} color="primary" />
                      <Text variant="caption" weight="medium" numberOfLines={1} className="flex-1">
                        {clinic.name}
                      </Text>
                    </View>
                    <Icon as={ChevronRight} size={15} color="subtle" />
                  </Pressable>
                ))}
              </View>
            )}

            <View className="border-t border-border pt-2">
              <Pressable
                accessibilityRole="button"
                onPress={() => setExpanded((prev) => !prev)}
                className="flex-row items-center justify-center gap-1.5 py-0.5 active:opacity-75">
                <Text variant="caption" weight="semibold" tone="primary">
                  {expanded ? 'Thu gọn danh sách' : `Xem danh sách ${clinics.length} phòng khám`}
                </Text>
                <Icon as={expanded ? ChevronUp : ChevronDown} size={15} color="primary" />
              </Pressable>
            </View>
          </>
        )}
      </View>
    </Card>
  );
}
