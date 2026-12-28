import { useQuery } from '@tanstack/react-query';
import { FlaskConical, Plus, Save, Trash2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { ApiError, getErrorMessage } from '@/core/api';
import { catalogsApi } from '@/features/catalogs';
import { SelectField, TextField } from '@/shared/form';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Spinner,
  Text,
  WebModal,
  toast,
} from '@/shared/ui';
import { cn } from '@/shared/utils';

import { useExamMutations, useStimulationSession } from '../../hooks/useExams';
import {
  ClinicalRadioChips,
  ClinicalSeverityPill,
  CollapsibleSectionCard,
  ConditionalSubBox,
  UnitNumberInput,
} from './ClinicalWebPrimitives';

export type ConsultationCinduStepProps = {
  recordId: number;
  examId: number;
  editable: boolean;
  onPositiveTestsChange?: (positiveNames: string[]) => void;
};

/**
 * Mục 2.4 Test kích thích CIndU:
 * - Danh mục loại test, phương pháp & thời gian chuẩn tải động 100% từ GET /test-types (zero hardcode).
 * - Quản lý phiên ngừng thuốc (PUT /stimulation-test-session) & kết quả test (POST /results, DELETE /stimulation-test-results/{id}).
 */
export function ConsultationCinduStep({
  recordId,
  examId,
  editable,
}: ConsultationCinduStepProps) {
  const stimQuery = useStimulationSession(recordId, examId);
  const testTypesQuery = useQuery({
    queryKey: ['catalogs', 'test-types'],
    queryFn: ({ signal }) => catalogsApi.testTypes(signal),
    staleTime: 60_000,
  });
  const mutations = useExamMutations(examId, recordId);

  const session = stimQuery.data;
  const missingSession = stimQuery.error instanceof ApiError && stimQuery.error.httpStatus === 404;

  // Preparation form (hydrated from session or empty)
  const [prepDraft, setPrepDraft] = useState<{
    ahDisc?: string;
    ahDays?: string;
    csDisc?: string;
    csDays?: string;
  }>({});

  const ahDisc =
    prepDraft.ahDisc ??
    (session?.antihistamine_discontinued != null
      ? session.antihistamine_discontinued
        ? 'true'
        : 'false'
      : '');
  const ahDays =
    prepDraft.ahDays ??
    (session?.antihistamine_discontinuation_days != null
      ? String(session.antihistamine_discontinuation_days)
      : '');
  const csDisc =
    prepDraft.csDisc ??
    (session?.corticosteroid_discontinued != null
      ? session.corticosteroid_discontinued
        ? 'true'
        : 'false'
      : '');
  const csDays =
    prepDraft.csDays ??
    (session?.corticosteroid_discontinuation_days != null
      ? String(session.corticosteroid_discontinuation_days)
      : '');

  // Add result modal
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [testTypeId, setTestTypeId] = useState<number | null>(null);
  const [result, setResult] = useState('');
  const [otherTrigger, setOtherTrigger] = useState('');
  const [threshold, setThreshold] = useState('');
  const [unit, setUnit] = useState('');
  const [itchNrs, setItchNrs] = useState('');
  const [painNrs, setPainNrs] = useState('');
  const [burnNrs, setBurnNrs] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; label: string } | null>(null);

  const testTypes = useMemo(() => testTypesQuery.data ?? [], [testTypesQuery.data]);
  const selectedType = testTypes.find((t) => t.test_type_id === testTypeId);
  const isOtherCause = Boolean(selectedType && /khác|other/i.test(selectedType.test_type_name));

  const typeById = useMemo(
    () => new Map(testTypes.map((t) => [t.test_type_id, t])),
    [testTypes],
  );

  const saveSession = () => {
    if (!editable) return;
    const ahNum = ahDisc === 'true' ? Number(ahDays) : 0;
    const csNum = csDisc === 'true' ? Number(csDays) : 0;
    if (ahDisc === 'true' && (!/^\d{1,3}$/.test(ahDays) || ahNum < 1)) {
      toast.error('Nhập số ngày ngừng kháng histamine hợp lệ.');
      return;
    }
    if (csDisc === 'true' && (!/^\d{1,3}$/.test(csDays) || csNum < 1)) {
      toast.error('Nhập số ngày ngừng corticoid hợp lệ.');
      return;
    }
    mutations.upsertStimSession.mutate(
      {
        antihistamine_discontinued: ahDisc === 'true',
        antihistamine_discontinuation_days: ahDisc === 'true' ? ahNum : undefined,
        corticosteroid_discontinued: csDisc === 'true',
        corticosteroid_discontinuation_days: csDisc === 'true' ? csNum : undefined,
      },
      {
        onSuccess: () => {
          toast.success('Đã lưu thông tin chuẩn bị phiên test.');
          setPrepDraft({});
        },
        onError: (e) => toast.error(getErrorMessage(e)),
      },
    );
  };

  const resetModal = () => {
    setTestTypeId(null);
    setResult('');
    setOtherTrigger('');
    setThreshold('');
    setUnit('');
    setItchNrs('');
    setPainNrs('');
    setBurnNrs('');
  };

  const toNum = (v: string) => {
    const n = Number(v.trim().replace(',', '.'));
    return v.trim() && Number.isFinite(n) ? n : undefined;
  };

  const handleAddResult = () => {
    if (!editable || !testTypeId || !result || (isOtherCause && !otherTrigger.trim())) return;
    if ([itchNrs, painNrs, burnNrs].some((s) => s.trim() && !/^(\d|10)$/.test(s.trim()))) {
      toast.error('Điểm NRS Ngứa / Đau / Bỏng rát phải từ 0 đến 10.');
      return;
    }
    if (threshold.trim() && !unit.trim()) {
      toast.error('Nhập đơn vị đo cho ngưỡng test.');
      return;
    }
    const numThreshold = toNum(threshold);
    mutations.addStimResult.mutate(
      {
        test_type_id: testTypeId,
        result,
        other_trigger_name: isOtherCause ? otherTrigger.trim() : undefined,
        numeric_threshold: numThreshold,
        text_threshold: numThreshold == null ? threshold.trim() || undefined : undefined,
        unit: unit.trim() || undefined,
        itch_nrs_score: toNum(itchNrs),
        pain_nrs_score: toNum(painNrs),
        burning_nrs_score: toNum(burnNrs),
      },
      {
        onSuccess: () => {
          toast.success('Đã thêm kết quả test kích thích.');
          setAddModalOpen(false);
          resetModal();
        },
        onError: (e) => toast.error(getErrorMessage(e)),
      },
    );
  };

  const results = session?.results ?? [];

  return (
    <View className="gap-4">
      <CollapsibleSectionCard
        no="2.4a"
        title="Chuẩn bị trước test kích thích"
        right={
          editable ? (
            <Button
              title={missingSession ? 'Tạo phiên test' : 'Lưu chuẩn bị'}
              size="sm"
              variant="soft"
              leftIcon={Save}
              loading={mutations.upsertStimSession.isPending}
              onPress={saveSession}
            />
          ) : undefined
        }
      >
        {stimQuery.isLoading ? (
          <Spinner className="my-4" />
        ) : stimQuery.isError && !missingSession ? (
          <ErrorState
            description={getErrorMessage(stimQuery.error)}
            onRetry={() => void stimQuery.refetch()}
          />
        ) : (
          <View className="flex-row flex-wrap gap-5">
            <View className="min-w-[240px] flex-1">
              <ClinicalRadioChips
                label="Ngừng kháng histamine trước test"
                value={ahDisc}
                disabled={!editable}
                onChange={(v) => setPrepDraft((prev) => ({ ...prev, ahDisc: v }))}
                options={[
                  { value: 'true', label: 'Có' },
                  { value: 'false', label: 'Không' },
                ]}
              />
              {ahDisc === 'true' ? (
                <ConditionalSubBox>
                  <UnitNumberInput
                    label="Thời gian ngừng"
                    unit="ngày"
                    min={1}
                    max={365}
                    disabled={!editable}
                    value={ahDays}
                    onChange={(v) => setPrepDraft((prev) => ({ ...prev, ahDays: v }))}
                  />
                </ConditionalSubBox>
              ) : null}
            </View>

            <View className="min-w-[240px] flex-1">
              <ClinicalRadioChips
                label="Ngừng corticoid trước test"
                value={csDisc}
                disabled={!editable}
                onChange={(v) => setPrepDraft((prev) => ({ ...prev, csDisc: v }))}
                options={[
                  { value: 'true', label: 'Có' },
                  { value: 'false', label: 'Không' },
                ]}
              />
              {csDisc === 'true' ? (
                <ConditionalSubBox>
                  <UnitNumberInput
                    label="Thời gian ngừng"
                    unit="ngày"
                    min={1}
                    max={365}
                    disabled={!editable}
                    value={csDays}
                    onChange={(v) => setPrepDraft((prev) => ({ ...prev, csDays: v }))}
                  />
                </ConditionalSubBox>
              ) : null}
            </View>
          </View>
        )}
      </CollapsibleSectionCard>

      <CollapsibleSectionCard
        no="2.4b"
        title="Kết quả test kích thích đặc hiệu"
        filled={results.length > 0 ? results.length : undefined}
        total={results.length > 0 ? results.length : undefined}
        right={
          editable && session ? (
            <Button
              title="Thêm test"
              size="sm"
              leftIcon={Plus}
              onPress={() => {
                resetModal();
                setAddModalOpen(true);
              }}
            />
          ) : undefined
        }
      >
        {missingSession ? (
          <EmptyState
            icon={FlaskConical}
            title="Chưa khởi tạo phiên test kích thích"
            description="Lưu thông tin chuẩn bị ngừng thuốc ở mục trên để bắt đầu ghi nhận kết quả test."
          />
        ) : stimQuery.isLoading ? (
          <Spinner className="my-4" />
        ) : results.length === 0 ? (
          <EmptyState
            icon={FlaskConical}
            title="Chưa có kết quả test nào"
            actionLabel={editable ? 'Thêm test' : undefined}
            onAction={
              editable
                ? () => {
                    resetModal();
                    setAddModalOpen(true);
                  }
                : undefined
            }
          />
        ) : (
          <View className="gap-3">
            {results.map((r) => {
              const isPos = r.result === 'Duong tinh';
              const isNeg = r.result === 'Am tinh';
              const catalogMeta = typeById.get(r.test_type_id);
              return (
                <View
                  key={r.stimulation_test_result_id}
                  className={cn(
                    'gap-2.5 rounded-card border p-4',
                    isPos
                      ? 'border-danger/45 bg-danger-soft/20'
                      : isNeg
                        ? 'border-success/45 bg-surface'
                        : 'border-border bg-surface',
                  )}
                >
                  <View className="flex-row items-start justify-between gap-3">
                    <View className="min-w-0 flex-1 gap-0.5">
                      <Text variant="label" weight="bold">
                        {r.test_type_name || r.other_trigger_name || `Test #${r.test_type_id}`}
                      </Text>
                      {catalogMeta?.procedure_method || catalogMeta?.standard_duration ? (
                        <Text variant="tiny" tone="muted">
                          {[
                            catalogMeta.procedure_method,
                            catalogMeta.standard_duration
                              ? `${catalogMeta.standard_duration} phút`
                              : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </Text>
                      ) : null}
                    </View>

                    <View className="flex-row items-center gap-2">
                      <ClinicalSeverityPill
                        label={isPos ? '(+) Dương tính' : isNeg ? '(−) Âm tính' : (r.result || '—')}
                        tone={isPos ? 'danger' : isNeg ? 'success' : 'neutral'}
                      />
                      {editable ? (
                        <Button
                          title="Xóa"
                          size="sm"
                          variant="danger-soft"
                          leftIcon={Trash2}
                          onPress={() =>
                            setDeleteTarget({
                              id: r.stimulation_test_result_id,
                              label:
                                r.test_type_name ||
                                r.other_trigger_name ||
                                `test #${r.stimulation_test_result_id}`,
                            })
                          }
                          className="min-h-[30px] px-2.5"
                        />
                      ) : null}
                    </View>
                  </View>

                  <View className="flex-row flex-wrap items-center gap-4">
                    {r.other_trigger_name ? (
                      <Text variant="caption" tone="muted">
                        Tác nhân: <Text variant="caption" weight="semibold">{r.other_trigger_name}</Text>
                      </Text>
                    ) : null}
                    {r.numeric_threshold != null || r.text_threshold ? (
                      <Text variant="caption" tone="muted">
                        Ngưỡng:{' '}
                        <Text variant="caption" weight="semibold">
                          {r.numeric_threshold ?? r.text_threshold} {r.unit ?? ''}
                        </Text>
                      </Text>
                    ) : null}
                    <Text variant="caption" tone="muted">
                      NRS (0–10): Ngứa{' '}
                      <Text variant="caption" weight="semibold">
                        {r.itch_nrs_score ?? '—'}
                      </Text>{' '}
                      · Đau{' '}
                      <Text variant="caption" weight="semibold">
                        {r.pain_nrs_score ?? '—'}
                      </Text>{' '}
                      · Bỏng rát{' '}
                      <Text variant="caption" weight="semibold">
                        {r.burning_nrs_score ?? '—'}
                      </Text>
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </CollapsibleSectionCard>

      <WebModal
        visible={addModalOpen}
        title="Thêm kết quả test kích thích"
        size="md"
        onClose={() => setAddModalOpen(false)}
        footer={
          <>
            <Button
              title="Hủy"
              size="sm"
              variant="ghost"
              disabled={mutations.addStimResult.isPending}
              onPress={() => setAddModalOpen(false)}
            />
            <Button
              title="Lưu kết quả"
              size="sm"
              disabled={!testTypeId || !result || (isOtherCause && !otherTrigger.trim())}
              loading={mutations.addStimResult.isPending}
              onPress={handleAddResult}
            />
          </>
        }
      >
        <View className="gap-4">
          {testTypesQuery.isError ? (
            <ErrorState onRetry={() => void testTypesQuery.refetch()} />
          ) : (
            <SelectField
              presentation="dialog"
              label="Loại test kích thích (danh mục hệ thống)"
              required
              placeholder={testTypesQuery.isLoading ? 'Đang tải danh mục...' : 'Chọn loại test'}
              options={testTypes.map((t) => ({
                value: t.test_type_id,
                label: t.test_type_name,
                description:
                  [
                    t.procedure_method,
                    t.standard_duration ? `${t.standard_duration} phút` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ') || undefined,
              }))}
              value={testTypeId}
              onChange={(v) => {
                setTestTypeId(v);
                setOtherTrigger('');
              }}
            />
          )}

          {isOtherCause ? (
            <TextField
              label="Tên tác nhân khác"
              required
              value={otherTrigger}
              onChange={setOtherTrigger}
            />
          ) : null}

          <ClinicalRadioChips
            label="Kết quả"
            value={result}
            allowDeselect={false}
            onChange={setResult}
            options={[
              { value: 'Duong tinh', label: '(+) Dương tính' },
              { value: 'Am tinh', label: '(−) Âm tính' },
            ]}
          />

          <View className="flex-row gap-3">
            <View className="min-w-0 flex-1">
              <TextField
                label="Ngưỡng / Khoảng"
                placeholder="VD: 18, 3..."
                value={threshold}
                onChange={setThreshold}
              />
            </View>
            <View className="min-w-0 flex-1">
              <TextField
                label="Đơn vị"
                placeholder="°C, phút, kg, mm..."
                value={unit}
                onChange={setUnit}
              />
            </View>
          </View>

          <View className="flex-row gap-3">
            <View className="min-w-0 flex-1">
              <UnitNumberInput
                label="NRS Ngứa"
                unit="/10"
                min={0}
                max={10}
                value={itchNrs}
                onChange={setItchNrs}
              />
            </View>
            <View className="min-w-0 flex-1">
              <UnitNumberInput
                label="NRS Đau"
                unit="/10"
                min={0}
                max={10}
                value={painNrs}
                onChange={setPainNrs}
              />
            </View>
            <View className="min-w-0 flex-1">
              <UnitNumberInput
                label="NRS Bỏng rát"
                unit="/10"
                min={0}
                max={10}
                value={burnNrs}
                onChange={setBurnNrs}
              />
            </View>
          </View>
        </View>
      </WebModal>

      <ConfirmDialog
        visible={deleteTarget !== null}
        title="Xóa kết quả test?"
        description={deleteTarget ? `Xác nhận xóa ${deleteTarget.label}?` : ''}
        destructive
        loading={mutations.deleteStimResult.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          mutations.deleteStimResult.mutate(deleteTarget.id, {
            onSuccess: () => {
              toast.success('Đã xóa kết quả test kích thích.');
              setDeleteTarget(null);
            },
            onError: (e) => toast.error(getErrorMessage(e)),
          });
        }}
      />
    </View>
  );
}
