import { FlaskConical, Pencil, Pill, Plus, Save, Sparkles, Trash2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { TextField } from '@/shared/form';
import { useClientPagination } from '@/shared/hooks';
import {
  Badge,
  Button,
  ConfirmDialog,
  Icon,
  Text,
  WebDataTable,
  WebFilterBar,
  WebFilterPill,
  WebModal,
  WebPageHeader,
  WebStatusPill,
  type WebTableColumn,
} from '@/shared/ui';
import { cn, removeDiacritics } from '@/shared/utils';

import {
  MEDICINE_TREATMENT_GROUPS,
  treatmentGroupLabel,
  type MedicineItem,
  type TestTypeItem,
  type WhealCharacteristicItem,
} from '../../types';

export type CatalogTab = 'medicines' | 'test-types' | 'wheals';

export type CatalogDeleteTarget =
  | { kind: 'medicine'; id: string; label: string }
  | { kind: 'test-type'; id: number; label: string }
  | { kind: 'wheal'; id: number; label: string }
  | null;

type QueryView<T> = {
  data?: T[];
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => unknown;
};

export type CatalogsWebViewProps = {
  tab: CatalogTab;
  onTabChange: (tab: CatalogTab) => void;
  medicines: QueryView<MedicineItem>;
  testTypes: QueryView<TestTypeItem>;
  wheals: QueryView<WhealCharacteristicItem>;
  modalOpen: boolean;
  onCloseModal: () => void;
  onOpenCreate: () => void;
  onEditMedicine: (item: MedicineItem) => void;
  onEditTestType: (item: TestTypeItem) => void;
  onEditWheal: (item: WhealCharacteristicItem) => void;
  editingMed: MedicineItem | null;
  editingTest: TestTypeItem | null;
  editingWheal: WhealCharacteristicItem | null;
  code: string;
  onChangeCode: (value: string) => void;
  name: string;
  onChangeName: (value: string) => void;
  extra1: string;
  onChangeExtra1: (value: string) => void;
  extra2: string;
  onChangeExtra2: (value: string) => void;
  saving: boolean;
  onSave: () => void;
  deleteTarget: CatalogDeleteTarget;
  onRequestDelete: (target: NonNullable<CatalogDeleteTarget>) => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
  deleting: boolean;
  onNavigateHome: () => void;
};

const TAB_CONFIG = [
  { key: 'medicines' as const, label: 'Thuốc', icon: Pill, addLabel: 'Thêm thuốc' },
  {
    key: 'test-types' as const,
    label: 'Loại xét nghiệm',
    icon: FlaskConical,
    addLabel: 'Thêm loại xét nghiệm',
  },
  {
    key: 'wheals' as const,
    label: 'Đặc điểm sẩn phù',
    icon: Sparkles,
    addLabel: 'Thêm đặc điểm sẩn phù',
  },
];

const NON_EMPTY_GROUPS = MEDICINE_TREATMENT_GROUPS.filter((g) => g.value !== '');

/** Giao diện Danh mục y khoa Desktop Web: Tab ngang 3 danh mục + WebFilterBar + WebDataTable + WebModal. */
export function CatalogsWebView({
  tab,
  onTabChange,
  medicines,
  testTypes,
  wheals,
  modalOpen,
  onCloseModal,
  onOpenCreate,
  onEditMedicine,
  onEditTestType,
  onEditWheal,
  editingMed,
  editingTest,
  editingWheal,
  code,
  onChangeCode,
  name,
  onChangeName,
  extra1,
  onChangeExtra1,
  extra2,
  onChangeExtra2,
  saving,
  onSave,
  deleteTarget,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
  deleting,
  onNavigateHome,
}: CatalogsWebViewProps) {
  const [search, setSearch] = useState('');
  const [treatmentGroupFilter, setTreatmentGroupFilter] = useState<string>('all');

  const medicineList = useMemo(() => medicines.data ?? [], [medicines.data]);
  const testTypeList = useMemo(() => testTypes.data ?? [], [testTypes.data]);
  const whealList = useMemo(() => wheals.data ?? [], [wheals.data]);

  const handleSwitchTab = (next: CatalogTab) => {
    setSearch('');
    setTreatmentGroupFilter('all');
    onTabChange(next);
  };

  const filteredMedicines = useMemo(() => {
    const key = removeDiacritics(search.trim());
    return medicineList.filter((item) => {
      if (treatmentGroupFilter !== 'all' && (item.treatment_group ?? '') !== treatmentGroupFilter) {
        return false;
      }
      if (!key) return true;
      return removeDiacritics(
        [
          item.medicine_name,
          item.medicine_id,
          item.active_ingredient,
          treatmentGroupLabel(item.treatment_group),
        ]
          .filter(Boolean)
          .join(' '),
      ).includes(key);
    });
  }, [medicineList, search, treatmentGroupFilter]);

  const filteredTestTypes = useMemo(() => {
    const key = removeDiacritics(search.trim());
    if (!key) return testTypeList;
    return testTypeList.filter((item) =>
      removeDiacritics([item.test_type_name, item.procedure_method].filter(Boolean).join(' ')).includes(
        key,
      ),
    );
  }, [testTypeList, search]);

  const filteredWheals = useMemo(() => {
    const key = removeDiacritics(search.trim());
    if (!key) return whealList;
    return whealList.filter((item) =>
      removeDiacritics([item.characteristic_name, item.description].filter(Boolean).join(' ')).includes(
        key,
      ),
    );
  }, [whealList, search]);

  const medPagination = useClientPagination(filteredMedicines, 10);
  const testPagination = useClientPagination(filteredTestTypes, 10);
  const whealPagination = useClientPagination(filteredWheals, 10);

  const resetPages = () => {
    medPagination.setPage(1);
    testPagination.setPage(1);
    whealPagination.setPage(1);
  };

  const medicineColumns = useMemo<readonly WebTableColumn<MedicineItem>[]>(
    () => [
      {
        key: 'name',
        header: 'Tên thuốc',
        flex: 1.35,
        minWidth: 165,
        render: (item) => (
          <View className="w-full min-w-0 flex-row items-center gap-2.5">
            <View className="h-9 w-9 shrink-0 items-center justify-center rounded-tile bg-primary-soft">
              <Icon as={Pill} size={17} color="primary-strong" />
            </View>
            <Text variant="caption" weight="semibold" numberOfLines={2} className="min-w-0 flex-1">
              {item.medicine_name}
            </Text>
          </View>
        ),
      },
      {
        key: 'code',
        header: 'Mã thuốc',
        width: 135,
        render: (item) => (
          <View className="max-w-full self-start rounded-md bg-surface-2 px-2 py-1">
            <Text variant="tiny" weight="semibold" tone="muted" numberOfLines={1}>
              {item.medicine_id}
            </Text>
          </View>
        ),
      },
      {
        key: 'active_ingredient',
        header: 'Hoạt chất',
        flex: 1.15,
        minWidth: 140,
        render: (item) => (
          <Text variant="caption" tone={item.active_ingredient ? 'default' : 'subtle'} numberOfLines={2}>
            {item.active_ingredient || '—'}
          </Text>
        ),
      },
      {
        key: 'treatment_group',
        header: 'Nhóm điều trị',
        width: 150,
        render: (item) => {
          const label = treatmentGroupLabel(item.treatment_group);
          return label ? (
            <WebStatusPill label={label} tone="info" />
          ) : (
            <WebStatusPill label="Chưa phân nhóm" tone="neutral" />
          );
        },
      },
      {
        key: 'actions',
        header: 'Thao tác',
        width: 152,
        align: 'right',
        render: (item) => (
          <View className="flex-row items-center justify-end gap-1.5">
            <Button
              title="Sửa"
              size="sm"
              variant="outline"
              leftIcon={Pencil}
              onPress={(e) => {
                e.stopPropagation();
                onEditMedicine(item);
              }}
              className="min-h-[32px] px-2.5"
            />
            <Button
              title="Xóa"
              size="sm"
              variant="danger-soft"
              leftIcon={Trash2}
              onPress={(e) => {
                e.stopPropagation();
                onRequestDelete({
                  kind: 'medicine',
                  id: item.medicine_id,
                  label: item.medicine_name,
                });
              }}
              className="min-h-[32px] px-2.5"
            />
          </View>
        ),
      },
    ],
    [onEditMedicine, onRequestDelete],
  );

  const testTypeColumns = useMemo<readonly WebTableColumn<TestTypeItem>[]>(
    () => [
      {
        key: 'name',
        header: 'Tên loại xét nghiệm',
        flex: 1.3,
        minWidth: 175,
        render: (item) => (
          <View className="w-full min-w-0 flex-row items-center gap-2.5">
            <View className="h-9 w-9 shrink-0 items-center justify-center rounded-tile bg-info-soft">
              <Icon as={FlaskConical} size={17} color="info" />
            </View>
            <Text variant="caption" weight="semibold" numberOfLines={2} className="min-w-0 flex-1">
              {item.test_type_name}
            </Text>
          </View>
        ),
      },
      {
        key: 'procedure',
        header: 'Quy trình thực hiện',
        flex: 1.5,
        minWidth: 175,
        render: (item) => (
          <Text variant="caption" tone={item.procedure_method ? 'default' : 'subtle'} numberOfLines={2}>
            {item.procedure_method || '—'}
          </Text>
        ),
      },
      {
        key: 'duration',
        header: 'Thời gian chuẩn',
        width: 132,
        render: (item) =>
          item.standard_duration != null ? (
            <WebStatusPill label={`${item.standard_duration} phút`} tone="primary" />
          ) : (
            <Text variant="caption" tone="subtle">
              —
            </Text>
          ),
      },
      {
        key: 'actions',
        header: 'Thao tác',
        width: 152,
        align: 'right',
        render: (item) => (
          <View className="flex-row items-center justify-end gap-1.5">
            <Button
              title="Sửa"
              size="sm"
              variant="outline"
              leftIcon={Pencil}
              onPress={(e) => {
                e.stopPropagation();
                onEditTestType(item);
              }}
              className="min-h-[32px] px-2.5"
            />
            <Button
              title="Xóa"
              size="sm"
              variant="danger-soft"
              leftIcon={Trash2}
              onPress={(e) => {
                e.stopPropagation();
                onRequestDelete({
                  kind: 'test-type',
                  id: item.test_type_id,
                  label: item.test_type_name,
                });
              }}
              className="min-h-[32px] px-2.5"
            />
          </View>
        ),
      },
    ],
    [onEditTestType, onRequestDelete],
  );

  const whealColumns = useMemo<readonly WebTableColumn<WhealCharacteristicItem>[]>(
    () => [
      {
        key: 'name',
        header: 'Tên đặc điểm',
        flex: 1.25,
        minWidth: 175,
        render: (item) => (
          <View className="w-full min-w-0 flex-row items-center gap-2.5">
            <View className="h-9 w-9 shrink-0 items-center justify-center rounded-tile bg-warning-soft">
              <Icon as={Sparkles} size={17} color="warning" />
            </View>
            <Text variant="caption" weight="semibold" numberOfLines={2} className="min-w-0 flex-1">
              {item.characteristic_name}
            </Text>
          </View>
        ),
      },
      {
        key: 'description',
        header: 'Mô tả chi tiết',
        flex: 1.75,
        minWidth: 200,
        render: (item) => (
          <Text variant="caption" tone={item.description ? 'default' : 'subtle'} numberOfLines={2}>
            {item.description || '—'}
          </Text>
        ),
      },
      {
        key: 'actions',
        header: 'Thao tác',
        width: 152,
        align: 'right',
        render: (item) => (
          <View className="flex-row items-center justify-end gap-1.5">
            <Button
              title="Sửa"
              size="sm"
              variant="outline"
              leftIcon={Pencil}
              onPress={(e) => {
                e.stopPropagation();
                onEditWheal(item);
              }}
              className="min-h-[32px] px-2.5"
            />
            <Button
              title="Xóa"
              size="sm"
              variant="danger-soft"
              leftIcon={Trash2}
              onPress={(e) => {
                e.stopPropagation();
                onRequestDelete({
                  kind: 'wheal',
                  id: item.wheal_characteristic_id,
                  label: item.characteristic_name,
                });
              }}
              className="min-h-[32px] px-2.5"
            />
          </View>
        ),
      },
    ],
    [onEditWheal, onRequestDelete],
  );

  const activeTabConfig = TAB_CONFIG.find((item) => item.key === tab) ?? TAB_CONFIG[0];
  const hasFilter =
    Boolean(search.trim()) || (tab === 'medicines' && treatmentGroupFilter !== 'all');

  const modalTitle =
    tab === 'medicines'
      ? editingMed
        ? 'Sửa thông tin thuốc'
        : 'Thêm thuốc mới'
      : tab === 'test-types'
        ? editingTest
          ? 'Sửa loại xét nghiệm'
          : 'Thêm loại xét nghiệm'
        : editingWheal
          ? 'Sửa đặc điểm sẩn phù'
          : 'Thêm đặc điểm sẩn phù';

  return (
    <View className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-8 py-7 xl:px-10"
        showsVerticalScrollIndicator={false}
      >
        <View className="mx-auto w-full max-w-[1360px]">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Tổng quan', onPress: onNavigateHome },
              { label: 'Danh mục y khoa' },
            ]}
            title="Danh mục y khoa"
            actions={
              <Button
                title={activeTabConfig.addLabel}
                size="sm"
                leftIcon={Plus}
                onPress={onOpenCreate}
              />
            }
          />

          {/* Tab ngang 3 danh mục */}
          <View className="mb-5 flex-row flex-wrap items-center gap-6 border-b border-border">
            {TAB_CONFIG.map((item) => {
              const active = tab === item.key;
              const count =
                item.key === 'medicines'
                  ? medicineList.length
                  : item.key === 'test-types'
                    ? testTypeList.length
                    : whealList.length;

              return (
                <Pressable
                  key={item.key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  onPress={() => handleSwitchTab(item.key)}
                  className={cn(
                    '-mb-[1px] flex-row items-center gap-2 border-b-2 px-1 pb-3 pt-1',
                    active ? 'border-primary' : 'border-transparent hover:border-border',
                  )}
                >
                  <Icon as={item.icon} size={16} color={active ? 'primary' : 'muted'} />
                  <Text
                    variant="label"
                    className={cn('text-sm', active ? 'text-primary-strong' : 'text-muted')}
                  >
                    {item.label}
                  </Text>
                  <Badge label={String(count)} tone={active ? 'primary' : 'neutral'} />
                </Pressable>
              );
            })}
          </View>

          <WebFilterBar
            searchValue={search}
            onSearchChange={(v) => {
              setSearch(v);
              resetPages();
            }}
            searchPlaceholder={
              tab === 'medicines'
                ? 'Tìm theo tên thuốc, mã thuốc hoặc hoạt chất…'
                : tab === 'test-types'
                  ? 'Tìm theo tên loại xét nghiệm hoặc quy trình…'
                  : 'Tìm theo tên đặc điểm hoặc mô tả…'
            }
            showReset={hasFilter}
            onReset={() => {
              setSearch('');
              setTreatmentGroupFilter('all');
              resetPages();
            }}
          >
            {tab === 'medicines' ? (
              <>
                <WebFilterPill
                  label="Tất cả nhóm"
                  active={treatmentGroupFilter === 'all'}
                  onPress={() => {
                    setTreatmentGroupFilter('all');
                    medPagination.setPage(1);
                  }}
                />
                {NON_EMPTY_GROUPS.map((grp) => (
                  <WebFilterPill
                    key={grp.value}
                    label={grp.label}
                    active={treatmentGroupFilter === grp.value}
                    onPress={() => {
                      setTreatmentGroupFilter(grp.value);
                      medPagination.setPage(1);
                    }}
                  />
                ))}
              </>
            ) : null}
          </WebFilterBar>

          {tab === 'medicines' ? (
            <WebDataTable
              columns={medicineColumns}
              data={medPagination.pageItems}
              keyExtractor={(item) => item.medicine_id}
              onRowPress={onEditMedicine}
              loading={medicines.isLoading}
              error={medicines.isError && medicineList.length === 0}
              errorDescription={medicines.error ? getErrorMessage(medicines.error) : undefined}
              onRetry={() => void medicines.refetch()}
              emptyIcon={Pill}
              emptyTitle={hasFilter ? 'Không tìm thấy thuốc phù hợp' : 'Danh mục thuốc trống'}
              emptyActionLabel={hasFilter ? 'Xóa bộ lọc' : 'Thêm thuốc'}
              onEmptyAction={
                hasFilter
                  ? () => {
                      setSearch('');
                      setTreatmentGroupFilter('all');
                      resetPages();
                    }
                  : onOpenCreate
              }
              pagination={medPagination.pagination}
              totalCount={medPagination.totalCount}
              minTableWidth={760}
            />
          ) : tab === 'test-types' ? (
            <WebDataTable
              columns={testTypeColumns}
              data={testPagination.pageItems}
              keyExtractor={(item) => String(item.test_type_id)}
              onRowPress={onEditTestType}
              loading={testTypes.isLoading}
              error={testTypes.isError && testTypeList.length === 0}
              errorDescription={testTypes.error ? getErrorMessage(testTypes.error) : undefined}
              onRetry={() => void testTypes.refetch()}
              emptyIcon={FlaskConical}
              emptyTitle={hasFilter ? 'Không tìm thấy loại xét nghiệm' : 'Chưa có loại xét nghiệm'}
              emptyActionLabel={hasFilter ? 'Xóa bộ lọc' : 'Thêm loại xét nghiệm'}
              onEmptyAction={hasFilter ? () => { setSearch(''); resetPages(); } : onOpenCreate}
              pagination={testPagination.pagination}
              totalCount={testPagination.totalCount}
              minTableWidth={680}
            />
          ) : (
            <WebDataTable
              columns={whealColumns}
              data={whealPagination.pageItems}
              keyExtractor={(item) => String(item.wheal_characteristic_id)}
              onRowPress={onEditWheal}
              loading={wheals.isLoading}
              error={wheals.isError && whealList.length === 0}
              errorDescription={wheals.error ? getErrorMessage(wheals.error) : undefined}
              onRetry={() => void wheals.refetch()}
              emptyIcon={Sparkles}
              emptyTitle={hasFilter ? 'Không tìm thấy đặc điểm sẩn phù' : 'Chưa có đặc điểm sẩn phù'}
              emptyActionLabel={hasFilter ? 'Xóa bộ lọc' : 'Thêm đặc điểm sẩn phù'}
              onEmptyAction={hasFilter ? () => { setSearch(''); resetPages(); } : onOpenCreate}
              pagination={whealPagination.pagination}
              totalCount={whealPagination.totalCount}
              minTableWidth={620}
            />
          )}
        </View>
      </ScrollView>

      <WebModal
        visible={modalOpen}
        onClose={() => {
          if (!saving) onCloseModal();
        }}
        title={modalTitle}
        size="md"
        closeOnEsc={!saving}
        closeOnBackdrop={!saving}
        footer={
          <>
            <Button
              title="Hủy"
              size="sm"
              variant="ghost"
              disabled={saving}
              onPress={onCloseModal}
            />
            <Button
              title="Lưu thông tin"
              size="sm"
              leftIcon={Save}
              disabled={!name.trim()}
              loading={saving}
              onPress={onSave}
            />
          </>
        }
      >
        <View className="gap-4">
          {tab === 'medicines' && !editingMed && (
            <TextField
              label="Mã thuốc (tùy chọn)"
              placeholder="VD: MED_CETI"
              value={code}
              onChange={onChangeCode}
            />
          )}

          <TextField
            label={
              tab === 'medicines'
                ? 'Tên thuốc'
                : tab === 'test-types'
                  ? 'Tên loại xét nghiệm'
                  : 'Tên đặc điểm'
            }
            required
            value={name}
            onChange={onChangeName}
          />

          <TextField
            label={
              tab === 'medicines'
                ? 'Hoạt chất'
                : tab === 'test-types'
                  ? 'Quy trình thực hiện'
                  : 'Mô tả'
            }
            multiline={tab === 'wheals'}
            value={extra1}
            onChange={onChangeExtra1}
          />

          {tab === 'medicines' && (
            <View className="gap-2">
              <Text variant="label" tone="muted">
                Nhóm điều trị
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {MEDICINE_TREATMENT_GROUPS.map((grp) => {
                  const selected = extra2 === grp.value;
                  return (
                    <Pressable
                      key={grp.value || 'none'}
                      accessibilityRole="button"
                      onPress={() => onChangeExtra2(grp.value)}
                      className={cn(
                        'rounded-full border px-3.5 py-1.5',
                        selected
                          ? 'border-primary bg-primary-soft'
                          : 'border-border bg-bg hover:border-primary/40',
                      )}
                    >
                      <Text
                        variant="caption"
                        weight={selected ? 'semibold' : 'medium'}
                        tone={selected ? 'primary' : 'default'}
                      >
                        {grp.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          {tab === 'test-types' && (
            <TextField
              label="Thời gian chuẩn (phút)"
              keyboardType="decimal-pad"
              placeholder="VD: 15"
              value={extra2}
              onChange={onChangeExtra2}
            />
          )}
        </View>
      </WebModal>

      <ConfirmDialog
        visible={deleteTarget !== null}
        title="Xóa mục danh mục?"
        description={deleteTarget ? `Bạn chắc chắn muốn xóa "${deleteTarget.label}"?` : ''}
        destructive
        loading={deleting}
        onCancel={onCancelDelete}
        onConfirm={onConfirmDelete}
      />
    </View>
  );
}
