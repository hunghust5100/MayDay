import { useQuery } from '@tanstack/react-query';
import { Activity, Plus, Trash2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { catalogsApi } from '@/features/catalogs';
import { SelectField, TextField } from '@/shared/form';
import {
  Button,
  ConfirmDialog,
  ErrorState,
  Spinner,
  Text,
  WebDataTable,
  WebFilterPill,
  WebModal,
  WebStatusPill,
  toast,
  type WebTableColumn,
} from '@/shared/ui';

import { useExamLesionDetails, useExamMutations } from '../../hooks/useExams';
import type { LesionDetailItem } from '../../types';
import { ClinicalRadioChips, CollapsibleSectionCard, UnitNumberInput } from './ClinicalWebPrimitives';

type MedicationTab = 'all' | 'Không dùng thuốc' | 'Có dùng thuốc';

export type ConsultationLesionStepProps = {
  examId: number;
  recordId: number;
  isAcute: boolean;
  editable: boolean;
  sectionNo?: string;
};

/**
 * Chi tiết sẩn phù theo vị trí & đặc điểm tổn thương:
 * - Danh mục đặc điểm sẩn phù tải động 100% từ GET /wheal-characteristics (không hardcode).
 * - Tách lọc Không dùng thuốc / Có dùng thuốc theo medication_status của BE.
 */
export function ConsultationLesionStep({
  examId,
  recordId,
  isAcute,
  editable,
  sectionNo,
}: ConsultationLesionStepProps) {
  const [medTab, setMedTab] = useState<MedicationTab>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{
    recordType: string;
    detailId: number;
    label: string;
  } | null>(null);

  // Form modal
  const [characteristicId, setCharacteristicId] = useState<string | null>(null);
  const [location, setLocation] = useState('');
  const [lesionType, setLesionType] = useState('');
  const [medicationStatus, setMedicationStatus] = useState('Không dùng thuốc');
  const [sizeType, setSizeType] = useState<'dong_deu' | 'khong_deu'>('dong_deu');
  const [uniformSizeMm, setUniformSizeMm] = useState('');
  const [minSizeMm, setMinSizeMm] = useState('');
  const [maxSizeMm, setMaxSizeMm] = useState('');
  const [duration, setDuration] = useState('');
  const [quantity, setQuantity] = useState('');
  const [note, setNote] = useState('');

  const lesionsQuery = useExamLesionDetails(examId);
  const whealCatalogQuery = useQuery({
    queryKey: ['catalogs', 'wheal-characteristics'],
    queryFn: ({ signal }) => catalogsApi.whealCharacteristics(signal),
    staleTime: 60_000,
  });
  const mutations = useExamMutations(examId, recordId);

  const items = useMemo(() => lesionsQuery.data ?? [], [lesionsQuery.data]);
  const filteredItems = useMemo(() => {
    if (medTab === 'all') return items;
    return items.filter((item) => item.medication_status === medTab);
  }, [items, medTab]);

  const whealOptions = useMemo(
    () =>
      (whealCatalogQuery.data ?? []).map((w) => ({
        value: String(w.wheal_characteristic_id),
        label: w.characteristic_name,
        description: w.description || undefined,
      })),
    [whealCatalogQuery.data],
  );

  const resetForm = () => {
    setCharacteristicId(null);
    setLocation('');
    setLesionType('');
    setMedicationStatus(medTab === 'Có dùng thuốc' ? 'Có dùng thuốc' : 'Không dùng thuốc');
    setSizeType('dong_deu');
    setUniformSizeMm('');
    setMinSizeMm('');
    setMaxSizeMm('');
    setDuration('');
    setQuantity('');
    setNote('');
  };

  const toNum = (v: string) => {
    const n = Number(v.trim().replace(',', '.'));
    return v.trim() && Number.isFinite(n) ? n : undefined;
  };

  const handleSave = () => {
    if (!editable || !location.trim()) return;
    const pickedChar = whealCatalogQuery.data?.find(
      (w) => String(w.wheal_characteristic_id) === characteristicId,
    );
    const uniformNum = toNum(uniformSizeMm);
    const minNum = toNum(minSizeMm);
    const maxNum = toNum(maxSizeMm);
    const durNum = toNum(duration);
    const qtyNum = toNum(quantity);

    const payload: Record<string, unknown> = {
      vi_tri_ton_thuong: location.trim(),
      vi_tri: location.trim(),
      loai_ton_thuong: lesionType.trim() || pickedChar?.characteristic_name || undefined,
      ma_dac_diem_san_phu: characteristicId || undefined,
      size_type: sizeType,
      uniform_size_mm: sizeType === 'dong_deu' ? uniformNum : undefined,
      minimum_size_mm: sizeType === 'khong_deu' ? minNum : undefined,
      maximum_size_mm: sizeType === 'khong_deu' ? maxNum : uniformNum,
      ghi_chu: note.trim() || undefined,
      ...(isAcute
        ? { wheal_count: qtyNum }
        : {
            size: sizeType === 'dong_deu' ? uniformNum : maxNum,
            quantity: qtyNum,
            duration: durNum,
            medication_status: medicationStatus || undefined,
          }),
    };

    mutations.addLesionDetail.mutate(payload, {
      onSuccess: () => {
        toast.success('Đã thêm chi tiết sẩn phù.');
        setModalOpen(false);
        resetForm();
      },
      onError: (e) => toast.error(getErrorMessage(e)),
    });
  };

  const columns = useMemo<readonly WebTableColumn<LesionDetailItem>[]>(
    () => [
      {
        key: 'location',
        header: 'Vị trí & Dạng tổn thương',
        flex: 1.5,
        minWidth: 160,
        render: (item) => (
          <View className="w-full min-w-0">
            <Text variant="caption" weight="semibold" numberOfLines={1}>
              {item.location || 'Chưa ghi vị trí'}
            </Text>
            <Text variant="tiny" tone="muted" numberOfLines={1}>
              {[item.wheal_characteristic_name, item.lesion_type].filter(Boolean).join(' · ') || '—'}
            </Text>
          </View>
        ),
      },
      {
        key: 'med',
        header: 'Dùng thuốc',
        width: 132,
        render: (item) =>
          item.medication_status ? (
            <WebStatusPill
              label={item.medication_status}
              tone={item.medication_status === 'Có dùng thuốc' ? 'info' : 'neutral'}
            />
          ) : (
            <Text variant="caption" tone="muted">
              —
            </Text>
          ),
      },
      {
        key: 'metrics',
        header: 'Kích thước / SL / Thời gian',
        flex: 1.3,
        minWidth: 150,
        render: (item) => (
          <Text variant="caption" tone="muted" numberOfLines={2}>
            {[
              item.size != null ? `${item.size} mm` : null,
              item.maximum_size_mm != null && item.size == null ? `Max ${item.maximum_size_mm} mm` : null,
              item.quantity != null ? `SL: ${item.quantity}` : null,
              item.wheal_count != null && item.quantity == null ? `SL: ${item.wheal_count}` : null,
              item.duration != null ? `${item.duration} giờ` : null,
            ]
              .filter(Boolean)
              .join(' · ') || '—'}
          </Text>
        ),
      },
      {
        key: 'actions',
        header: 'Thao tác',
        width: 84,
        align: 'right',
        render: (item) =>
          editable ? (
            <Button
              title="Xóa"
              size="sm"
              variant="danger-soft"
              leftIcon={Trash2}
              onPress={() =>
                setDeleteTarget({
                  recordType: item.record_type || (isAcute ? 'CAP' : 'MAN'),
                  detailId: item.lesion_detail_id,
                  label: item.location || `tổn thương #${item.lesion_detail_id}`,
                })
              }
              className="min-h-[30px] px-2.5"
            />
          ) : null,
      },
    ],
    [editable, isAcute],
  );

  return (
    <>
      <CollapsibleSectionCard
        no={sectionNo}
        title="Chi tiết sẩn phù theo vị trí"
        filled={items.length > 0 ? items.length : undefined}
        total={items.length > 0 ? items.length : undefined}
        right={
          editable ? (
            <Button
              title="Thêm sẩn phù"
              size="sm"
              leftIcon={Plus}
              onPress={() => {
                resetForm();
                setModalOpen(true);
              }}
            />
          ) : undefined
        }
      >
        {!isAcute ? (
          <View className="flex-row flex-wrap items-center gap-2">
            {(
              [
                ['all', `Tất cả (${items.length})`],
                [
                  'Không dùng thuốc',
                  `Không dùng thuốc (${items.filter((i) => i.medication_status === 'Không dùng thuốc').length})`,
                ],
                [
                  'Có dùng thuốc',
                  `Có dùng thuốc (${items.filter((i) => i.medication_status === 'Có dùng thuốc').length})`,
                ],
              ] as const
            ).map(([key, label]) => (
              <WebFilterPill
                key={key}
                label={label}
                active={medTab === key}
                onPress={() => setMedTab(key)}
              />
            ))}
          </View>
        ) : null}

        {lesionsQuery.isLoading ? (
          <Spinner className="my-6" />
        ) : lesionsQuery.isError ? (
          <ErrorState
            description={getErrorMessage(lesionsQuery.error)}
            onRetry={() => void lesionsQuery.refetch()}
          />
        ) : (
          <WebDataTable
            columns={columns}
            data={filteredItems}
            keyExtractor={(item) => String(item.lesion_detail_id)}
            emptyIcon={Activity}
            emptyTitle="Chưa ghi nhận chi tiết sẩn phù"
            emptyActionLabel={editable ? 'Thêm sẩn phù' : undefined}
            onEmptyAction={
              editable
                ? () => {
                    resetForm();
                    setModalOpen(true);
                  }
                : undefined
            }
            minTableWidth={540}
          />
        )}
      </CollapsibleSectionCard>

      <WebModal
        visible={modalOpen}
        title="Thêm chi tiết sẩn phù"
        size="md"
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button
              title="Hủy"
              size="sm"
              variant="ghost"
              disabled={mutations.addLesionDetail.isPending}
              onPress={() => setModalOpen(false)}
            />
            <Button
              title="Lưu sẩn phù"
              size="sm"
              disabled={!location.trim()}
              loading={mutations.addLesionDetail.isPending}
              onPress={handleSave}
            />
          </>
        }
      >
        <View className="gap-4">
          <TextField
            label="Vị trí tổn thương"
            required
            placeholder="VD: Cẳng tay, lưng, đùi..."
            value={location}
            onChange={setLocation}
          />

          {whealOptions.length > 0 ? (
            <SelectField
              presentation="dialog"
              label="Đặc điểm sẩn phù (danh mục)"
              placeholder="Chọn từ danh mục hệ thống"
              options={whealOptions}
              value={characteristicId}
              onChange={(v) => setCharacteristicId(v)}
            />
          ) : null}

          <TextField
            label="Loại tổn thương (bổ sung)"
            placeholder="VD: Sẩn phù bờ rõ, dát sẩn..."
            value={lesionType}
            onChange={setLesionType}
          />

          {!isAcute ? (
            <ClinicalRadioChips
              label="Tình trạng dùng thuốc"
              value={medicationStatus}
              allowDeselect={false}
              onChange={setMedicationStatus}
              options={[
                { value: 'Không dùng thuốc', label: 'Không dùng thuốc' },
                { value: 'Có dùng thuốc', label: 'Có dùng thuốc' },
              ]}
            />
          ) : null}

          <ClinicalRadioChips
            label="Kích thước"
            value={sizeType}
            allowDeselect={false}
            onChange={(v) => setSizeType(v === 'khong_deu' ? 'khong_deu' : 'dong_deu')}
            options={[
              { value: 'dong_deu', label: 'Đồng đều' },
              { value: 'khong_deu', label: 'Không đều (từ–đến)' },
            ]}
          />

          {sizeType === 'dong_deu' ? (
            <UnitNumberInput
              label="Kích thước trung bình"
              unit="mm"
              decimal
              min={0}
              value={uniformSizeMm}
              onChange={setUniformSizeMm}
            />
          ) : (
            <View className="flex-row gap-3">
              <View className="min-w-0 flex-1">
                <UnitNumberInput
                  label="Từ"
                  unit="mm"
                  decimal
                  min={0}
                  value={minSizeMm}
                  onChange={setMinSizeMm}
                />
              </View>
              <View className="min-w-0 flex-1">
                <UnitNumberInput
                  label="Đến"
                  unit="mm"
                  decimal
                  min={0}
                  value={maxSizeMm}
                  onChange={setMaxSizeMm}
                />
              </View>
            </View>
          )}

          <View className="flex-row gap-3">
            <View className="min-w-0 flex-1">
              <UnitNumberInput
                label="Số lượng"
                unit="nốt"
                min={0}
                value={quantity}
                onChange={setQuantity}
              />
            </View>
            {!isAcute ? (
              <View className="min-w-0 flex-1">
                <UnitNumberInput
                  label="Thời gian tồn tại"
                  unit="giờ"
                  decimal
                  min={0}
                  value={duration}
                  onChange={setDuration}
                />
              </View>
            ) : null}
          </View>

          <TextField label="Ghi chú" value={note} onChange={setNote} />
        </View>
      </WebModal>

      <ConfirmDialog
        visible={deleteTarget !== null}
        title="Xóa chi tiết sẩn phù?"
        description={deleteTarget ? `Xác nhận xóa ${deleteTarget.label}?` : ''}
        destructive
        loading={mutations.deleteLesionDetail.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          mutations.deleteLesionDetail.mutate(
            { recordType: deleteTarget.recordType, detailId: deleteTarget.detailId },
            {
              onSuccess: () => {
                toast.success('Đã xóa chi tiết tổn thương.');
                setDeleteTarget(null);
              },
              onError: (e) => toast.error(getErrorMessage(e)),
            },
          );
        }}
      />
    </>
  );
}
