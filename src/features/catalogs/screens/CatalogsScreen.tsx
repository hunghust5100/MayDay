import { useRouter } from 'expo-router';
import { AlertCircle, FlaskConical, Pill, Plus, Save, Sparkles, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { TextField } from '@/shared/form';
import { useLayoutMode } from '@/shared/hooks';
import {
  AppHeader,
  BottomSheet,
  Button,
  Card,
  ConfirmDialog,
  Divider,
  EmptyState,
  ErrorState,
  Icon,
  ListItem,
  Screen,
  SegmentedControl,
  Spinner,
  Text,
  toast,
} from '@/shared/ui';
import { cn } from '@/shared/utils';

import { CatalogsWebView, type CatalogTab } from '../components/web/CatalogsWebView';
import { useCatalogs } from '../hooks/useCatalogs';
import {
  MEDICINE_TREATMENT_GROUPS,
  treatmentGroupLabel,
  type MedicineItem,
  type TestTypeItem,
  type WhealCharacteristicItem,
} from '../types';

export function CatalogsScreen() {
  const { isDesktopWeb } = useLayoutMode();
  const router = useRouter();
  const [tab, setTab] = useState<CatalogTab>('medicines');
  const [modalOpen, setModalOpen] = useState(false);

  const [editingMed, setEditingMed] = useState<MedicineItem | null>(null);
  const [editingTest, setEditingTest] = useState<TestTypeItem | null>(null);
  const [editingWheal, setEditingWheal] = useState<WhealCharacteristicItem | null>(null);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [extra1, setExtra1] = useState('');
  const [extra2, setExtra2] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<
    | { kind: 'medicine'; id: string; label: string }
    | { kind: 'test-type'; id: number; label: string }
    | { kind: 'wheal'; id: number; label: string }
    | null
  >(null);

  const {
    medicines,
    testTypes,
    wheals,
    saveMedicine,
    deleteMedicine,
    saveTestType,
    deleteTestType,
    saveWheal,
    deleteWheal,
  } = useCatalogs();

  const activeQuery = tab === 'medicines' ? medicines : tab === 'test-types' ? testTypes : wheals;

  const openCreate = () => {
    setEditingMed(null);
    setEditingTest(null);
    setEditingWheal(null);
    setCode('');
    setName('');
    setExtra1('');
    setExtra2('');
    setSubmitError(null);
    setConfirmDiscard(false);
    setModalOpen(true);
  };

  const isSheetDirty = (() => {
    if (!modalOpen) return false;
    if (tab === 'medicines') {
      if (editingMed) {
        return (
          name !== editingMed.medicine_name ||
          extra1 !== (editingMed.active_ingredient ?? '') ||
          extra2 !== (editingMed.treatment_group ?? '')
        );
      }
      return Boolean(code.trim() || name.trim() || extra1.trim() || extra2.trim());
    }
    if (tab === 'test-types') {
      if (editingTest) {
        return (
          name !== editingTest.test_type_name ||
          extra1 !== (editingTest.procedure_method ?? '') ||
          extra2 !== (editingTest.standard_duration != null ? String(editingTest.standard_duration) : '')
        );
      }
      return Boolean(name.trim() || extra1.trim() || extra2.trim());
    }
    if (editingWheal) {
      return name !== editingWheal.characteristic_name || extra1 !== (editingWheal.description ?? '');
    }
    return Boolean(name.trim() || extra1.trim());
  })();

  const handleSave = () => {
    if (!name.trim()) return;
    setSubmitError(null);
    if (tab === 'medicines') {
      const medId = editingMed?.medicine_id ?? (code.trim() || `MED_${Date.now()}`);
      saveMedicine.mutate(
        {
          isEdit: Boolean(editingMed),
          data: {
            medicine_id: medId,
            medicine_name: name.trim(),
            active_ingredient: extra1.trim() || undefined,
            treatment_group: extra2.trim() || undefined,
          },
        },
        {
          onSuccess: () => {
            toast.success('Đã lưu thuốc.');
            setModalOpen(false);
          },
          onError: (e) => {
            const msg = getErrorMessage(e);
            setSubmitError(msg);
            if (isDesktopWeb) toast.error(msg);
          },
        },
      );
    } else if (tab === 'test-types') {
      const dur = extra2.trim() && Number.isFinite(Number(extra2)) ? Number(extra2) : undefined;
      saveTestType.mutate(
        {
          id: editingTest?.test_type_id,
          data: {
            test_type_name: name.trim(),
            procedure_method: extra1.trim() || undefined,
            standard_duration: dur,
          },
        },
        {
          onSuccess: () => {
            toast.success('Đã lưu loại test.');
            setModalOpen(false);
          },
          onError: (e) => {
            const msg = getErrorMessage(e);
            setSubmitError(msg);
            if (isDesktopWeb) toast.error(msg);
          },
        },
      );
    } else {
      saveWheal.mutate(
        {
          id: editingWheal?.wheal_characteristic_id,
          data: {
            characteristic_name: name.trim(),
            description: extra1.trim() || undefined,
          },
        },
        {
          onSuccess: () => {
            toast.success('Đã lưu đặc điểm sẩn phù.');
            setModalOpen(false);
          },
          onError: (e) => {
            const msg = getErrorMessage(e);
            setSubmitError(msg);
            if (isDesktopWeb) toast.error(msg);
          },
        },
      );
    }
  };

  const saving = saveMedicine.isPending || saveTestType.isPending || saveWheal.isPending;
  const deleting = deleteMedicine.isPending || deleteTestType.isPending || deleteWheal.isPending;

  const requestCloseSheet = () => {
    if (saving) return;
    if (isSheetDirty) {
      setConfirmDiscard(true);
      return;
    }
    setSubmitError(null);
    setModalOpen(false);
  };

  const openEditMedicine = (item: MedicineItem) => {
    setEditingMed(item);
    setEditingTest(null);
    setEditingWheal(null);
    setCode(item.medicine_id);
    setName(item.medicine_name);
    setExtra1(item.active_ingredient ?? '');
    setExtra2(item.treatment_group ?? '');
    setSubmitError(null);
    setConfirmDiscard(false);
    setModalOpen(true);
  };

  const openEditTestType = (item: TestTypeItem) => {
    setEditingMed(null);
    setEditingTest(item);
    setEditingWheal(null);
    setName(item.test_type_name);
    setExtra1(item.procedure_method ?? '');
    setExtra2(item.standard_duration != null ? String(item.standard_duration) : '');
    setSubmitError(null);
    setConfirmDiscard(false);
    setModalOpen(true);
  };

  const openEditWheal = (item: WhealCharacteristicItem) => {
    setEditingMed(null);
    setEditingTest(null);
    setEditingWheal(item);
    setName(item.characteristic_name);
    setExtra1(item.description ?? '');
    setSubmitError(null);
    setConfirmDiscard(false);
    setModalOpen(true);
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    const callbacks = {
      onSuccess: () => {
        toast.success('Đã xóa khỏi danh mục.');
        setDeleteTarget(null);
      },
      onError: (e: unknown) => toast.error(getErrorMessage(e)),
    };
    if (deleteTarget.kind === 'medicine') {
      deleteMedicine.mutate(deleteTarget.id, callbacks);
    } else if (deleteTarget.kind === 'test-type') {
      deleteTestType.mutate(deleteTarget.id, callbacks);
    } else {
      deleteWheal.mutate(deleteTarget.id, callbacks);
    }
  };

  if (isDesktopWeb) {
    return (
      <CatalogsWebView
        tab={tab}
        onTabChange={setTab}
        medicines={medicines}
        testTypes={testTypes}
        wheals={wheals}
        modalOpen={modalOpen}
        onCloseModal={() => setModalOpen(false)}
        onOpenCreate={openCreate}
        onEditMedicine={openEditMedicine}
        onEditTestType={openEditTestType}
        onEditWheal={openEditWheal}
        editingMed={editingMed}
        editingTest={editingTest}
        editingWheal={editingWheal}
        code={code}
        onChangeCode={setCode}
        name={name}
        onChangeName={setName}
        extra1={extra1}
        onChangeExtra1={setExtra1}
        extra2={extra2}
        onChangeExtra2={setExtra2}
        saving={saving}
        onSave={handleSave}
        deleteTarget={deleteTarget}
        onRequestDelete={(target) => setDeleteTarget(target)}
        onCancelDelete={() => setDeleteTarget(null)}
        onConfirmDelete={handleConfirmDelete}
        deleting={deleting}
        onNavigateHome={() => router.navigate('/admin')}
      />
    );
  }

  return (
    <Screen
      header={
        <AppHeader
          title="Danh mục y khoa"
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/admin'))}
          right={
            <Button
              title="Thêm"
              size="sm"
              leftIcon={Plus}
              onPress={openCreate}
            />
          }
        />
      }
      refreshControl={
        <RefreshControl
          refreshing={activeQuery.isRefetching}
          onRefresh={() => {
            void activeQuery.refetch();
          }}
        />
      }
    >
      <View className="gap-4 pb-8">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: 'medicines', label: 'Thuốc' },
            { value: 'test-types', label: 'Loại test' },
            { value: 'wheals', label: 'Sẩn phù' },
          ]}
        />

        {activeQuery.isLoading ? (
          <Spinner className="mt-8" />
        ) : activeQuery.isError ? (
          <ErrorState
            description={getErrorMessage(activeQuery.error)}
            onRetry={() => void activeQuery.refetch()}
          />
        ) : (activeQuery.data?.length ?? 0) === 0 ? (
          <EmptyState
            icon={tab === 'medicines' ? Pill : tab === 'test-types' ? FlaskConical : Sparkles}
            title="Danh mục trống"
            description="Nhấn Thêm ở góc trên để khai báo mục mới."
          />
        ) : (
          <Card padding="none" className="px-4">
            {tab === 'medicines' &&
              (medicines.data ?? []).map((item, idx) => (
                <View key={item.medicine_id}>
                  {idx > 0 && <Divider />}
                  <ListItem
                    title={item.medicine_name}
                    description={
                      [item.active_ingredient, treatmentGroupLabel(item.treatment_group)]
                        .filter(Boolean)
                        .join(' · ') || item.medicine_id
                    }
                    leading={<Icon as={Pill} size={18} color="primary" />}
                    trailing={
                      <Button
                        title="Xóa"
                        size="sm"
                        variant="danger-soft"
                        leftIcon={Trash2}
                        onPress={() =>
                          setDeleteTarget({ kind: 'medicine', id: item.medicine_id, label: item.medicine_name })
                        }
                      />
                    }
                    chevron={false}
                    onPress={() => openEditMedicine(item)}
                  />
                </View>
              ))}

            {tab === 'test-types' &&
              (testTypes.data ?? []).map((item, idx) => (
                <View key={item.test_type_id}>
                  {idx > 0 && <Divider />}
                  <ListItem
                    title={item.test_type_name}
                    description={
                      [
                        item.procedure_method,
                        item.standard_duration != null ? `${item.standard_duration} phút` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ') || undefined
                    }
                    leading={<Icon as={FlaskConical} size={18} color="primary" />}
                    trailing={
                      <Button
                        title="Xóa"
                        size="sm"
                        variant="danger-soft"
                        leftIcon={Trash2}
                        onPress={() =>
                          setDeleteTarget({
                            kind: 'test-type',
                            id: item.test_type_id,
                            label: item.test_type_name,
                          })
                        }
                      />
                    }
                    chevron={false}
                    onPress={() => openEditTestType(item)}
                  />
                </View>
              ))}

            {tab === 'wheals' &&
              (wheals.data ?? []).map((item, idx) => (
                <View key={item.wheal_characteristic_id}>
                  {idx > 0 && <Divider />}
                  <ListItem
                    title={item.characteristic_name}
                    description={item.description ?? undefined}
                    leading={<Icon as={Sparkles} size={18} color="primary" />}
                    trailing={
                      <Button
                        title="Xóa"
                        size="sm"
                        variant="danger-soft"
                        leftIcon={Trash2}
                        onPress={() =>
                          setDeleteTarget({
                            kind: 'wheal',
                            id: item.wheal_characteristic_id,
                            label: item.characteristic_name,
                          })
                        }
                      />
                    }
                    chevron={false}
                    onPress={() => openEditWheal(item)}
                  />
                </View>
              ))}
          </Card>
        )}
      </View>

      <BottomSheet
        visible={modalOpen}
        title={
          tab === 'medicines'
            ? editingMed
              ? 'Sửa thuốc'
              : 'Thêm thuốc'
            : tab === 'test-types'
              ? editingTest
                ? 'Sửa loại test'
                : 'Thêm loại test'
              : editingWheal
                ? 'Sửa đặc điểm sẩn phù'
                : 'Thêm đặc điểm sẩn phù'
        }
        onClose={requestCloseSheet}
        footer={
          <View className="flex-row items-stretch gap-2">
            <Button
              title="Hủy"
              size="sm"
              variant="ghost"
              className="min-w-0 flex-1 self-stretch"
              disabled={saving}
              onPress={requestCloseSheet}
            />
            <Button
              title="Lưu"
              size="sm"
              leftIcon={Save}
              className="min-w-0 flex-1 self-stretch"
              disabled={!name.trim() || saving}
              loading={saving}
              onPress={handleSave}
            />
          </View>
        }
      >
        <ScrollView className="min-h-0" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View className="gap-3 pb-2">
            {submitError && (
              <View className="flex-row items-start gap-2 rounded-input border border-danger/30 bg-danger-soft px-3 py-2">
                <Icon as={AlertCircle} size={16} color="danger" />
                <Text variant="caption" tone="danger" className="flex-1">
                  {submitError}
                </Text>
              </View>
            )}
            {tab === 'medicines' && !editingMed && (
              <TextField
                label="Mã thuốc (tùy chọn)"
                placeholder="VD: MED_CETI"
                value={code}
                onChange={(v) => {
                  setCode(v);
                  setSubmitError(null);
                }}
              />
            )}
            <TextField
              label={
                tab === 'medicines'
                  ? 'Tên thuốc'
                  : tab === 'test-types'
                    ? 'Tên loại test'
                    : 'Tên đặc điểm'
              }
              required
              value={name}
              onChange={(v) => {
                setName(v);
                setSubmitError(null);
              }}
            />
            <TextField
              label={
                tab === 'medicines'
                  ? 'Hoạt chất'
                  : tab === 'test-types'
                    ? 'Quy trình thực hiện'
                    : 'Mô tả'
              }
              multiline={tab !== 'medicines'}
              value={extra1}
              onChange={(v) => {
                setExtra1(v);
                setSubmitError(null);
              }}
            />
            {tab === 'medicines' && (
              <View className="gap-1.5">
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
                        onPress={() => setExtra2(grp.value)}
                        className={cn(
                          'rounded-full border px-3 py-1.5',
                          selected ? 'border-primary bg-primary-soft' : 'border-border bg-bg',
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
                value={extra2}
                onChange={(v) => {
                  setExtra2(v);
                  setSubmitError(null);
                }}
              />
            )}
          </View>
        </ScrollView>
      </BottomSheet>

      <ConfirmDialog
        visible={confirmDiscard}
        title="Chưa lưu thay đổi?"
        description="Thông tin bạn đang nhập sẽ bị mất nếu đóng lúc này."
        confirmLabel="Đóng không lưu"
        cancelLabel="Tiếp tục nhập"
        destructive
        onCancel={() => setConfirmDiscard(false)}
        onConfirm={() => {
          setConfirmDiscard(false);
          setSubmitError(null);
          setModalOpen(false);
        }}
      />

      <ConfirmDialog
        visible={deleteTarget !== null}
        title="Xóa mục danh mục?"
        description={deleteTarget ? `Bạn chắc chắn muốn xóa "${deleteTarget.label}"?` : ''}
        destructive
        loading={deleteMedicine.isPending || deleteTestType.isPending || deleteWheal.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          const callbacks = {
            onSuccess: () => {
              toast.success('Đã xóa khỏi danh mục.');
              setDeleteTarget(null);
            },
            onError: (e: unknown) => toast.error(getErrorMessage(e)),
          };
          if (deleteTarget.kind === 'medicine') {
            deleteMedicine.mutate(deleteTarget.id, callbacks);
          } else if (deleteTarget.kind === 'test-type') {
            deleteTestType.mutate(deleteTarget.id, callbacks);
          } else {
            deleteWheal.mutate(deleteTarget.id, callbacks);
          }
        }}
      />
    </Screen>
  );
}
