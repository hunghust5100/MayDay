import { FlaskConical, Plus, SlidersHorizontal, Trash2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import {
  ClinicalRadioChips,
  LAB_REFERENCE_RANGES,
  UnitNumberInput,
} from '@/features/exams';
import { RecordSelector } from '@/features/medical-records';
import { SelectField, TextField } from '@/shared/form';
import { useClientPagination } from '@/shared/hooks';
import {
  Button,
  Card,
  Divider,
  EmptyState,
  Spinner,
  Text,
  WebDataTable,
  WebFilterBar,
  WebFilterPill,
  WebModal,
  WebPageHeader,
  WebStatusPill,
  toast,
  type WebTableColumn,
} from '@/shared/ui';
import { formatDate, formatDateTime, removeDiacritics } from '@/shared/utils';

import {
  useCreateLabRequest,
  useExamLabPanel,
  useLabResults,
  useRecordExams,
  useUpsertLabPanel,
} from '../../hooks/useLabs';
import type { LabResult } from '../../types';

type LabStatusFilter = '' | 'completed' | 'pending';

const LAB_3 = [
  { value: 'Duong tinh', label: 'Dương tính' },
  { value: 'Am tinh', label: 'Âm tính' },
  { value: 'Chua lam', label: 'Chưa làm' },
];
const LAB_2 = [
  { value: 'Duong tinh', label: 'Dương tính' },
  { value: 'Am tinh', label: 'Âm tính' },
];

const PANEL_NUMERIC_KEYS = [
  ['wbc', 'WBC', 'G/L'],
  ['eosinophils', 'EO', 'G/L'],
  ['basophils', 'BA', 'G/L'],
  ['crp', 'CRP', 'mg/L'],
  ['esr_1h', 'Máu lắng 1h', 'mm'],
  ['esr_2h', 'Máu lắng 2h', 'mm'],
  ['ft3', 'FT3', 'pmol/L'],
  ['ft4', 'FT4', 'pmol/L'],
  ['tsh', 'TSH', 'mIU/L'],
  ['total_ige', 'IgE toàn phần', 'IU/mL'],
  ['anti_tpo', 'Anti-TPO', 'IU/mL'],
  ['neutrophils', 'NEU', '%'],
  ['lymphocytes', 'LYM', '%'],
  ['platelets', 'Tiểu cầu', 'G/L'],
  ['acute_tryptase', 'Tryptase cấp', 'µg/L'],
  ['baseline_tryptase', 'Tryptase nền', 'µg/L'],
] as const;

export type DoctorLabsWebViewProps = {
  recordId: number | null;
  initialRecordId?: number | null;
  onSelectRecord: (id: number) => void;
  canRequestLabs: boolean;
  onNavigateHome: () => void;
};

/**
 * Màn Cận lâm sàng Desktop Web cho Bác sĩ:
 * - RecordSelector dialog + WebDataTable 10 dòng/trang + lọc trạng thái.
 * - WebModal Chỉ định xét nghiệm & WebModal Nhập chỉ số 5.1/5.2 có pre-fill dữ liệu thật từ GET /lab-results?exam_id=...
 */
export function DoctorLabsWebView({
  recordId,
  initialRecordId,
  onSelectRecord,
  canRequestLabs,
  onNavigateHome,
}: DoctorLabsWebViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<LabStatusFilter>('');

  const resultsQuery = useLabResults(recordId);
  const examsQuery = useRecordExams(recordId);
  const createMutation = useCreateLabRequest(recordId);
  const upsertPanel = useUpsertLabPanel(recordId);

  // Request modal
  const [requestOpen, setRequestOpen] = useState(false);
  const [reqItems, setReqItems] = useState([{ key: 'r1', test_name: '', description: '' }]);
  const [reqSeq, setReqSeq] = useState(2);
  const [reqNote, setReqNote] = useState('');

  // Panel modal (with pre-fill from real backend GET /lab-results?exam_id=...)
  const [panelOpen, setPanelOpen] = useState(false);
  const [pickedExamId, setPickedExamId] = useState<number | null>(null);
  const effectiveExamId = pickedExamId ?? (examsQuery.data?.[0]?.exam_id ?? null);
  const panelQuery = useExamLabPanel(panelOpen ? effectiveExamId : null);
  const [panelEditsByExam, setPanelEditsByExam] = useState<Record<string, Record<string, string>>>({});
  const examDraftKey = String(effectiveExamId ?? 'default');

  const panelFields = useMemo(() => {
    const base: Record<string, string> = {};
    if (panelQuery.data) {
      for (const [k, v] of Object.entries(panelQuery.data)) {
        if (v !== null && v !== undefined && v !== '') {
          base[k] = String(v);
        }
      }
    }
    return { ...base, ...(panelEditsByExam[examDraftKey] ?? {}) };
  }, [examDraftKey, panelEditsByExam, panelQuery.data]);

  const setPanelField = (key: string, value: string) => {
    setPanelEditsByExam((prev) => ({
      ...prev,
      [examDraftKey]: { ...(prev[examDraftKey] ?? {}), [key]: value },
    }));
  };

  const labs = useMemo(() => resultsQuery.data ?? [], [resultsQuery.data]);
  const filteredLabs = useMemo(() => {
    const key = removeDiacritics(search.trim());
    return labs.filter((item) => {
      const hasResult = Boolean(item.result_value);
      if (statusFilter === 'completed' && !hasResult) return false;
      if (statusFilter === 'pending' && hasResult) return false;
      if (!key) return true;
      return removeDiacritics(
        [item.test_name, item.description, item.result_value, item.note].filter(Boolean).join(' '),
      ).includes(key);
    });
  }, [labs, search, statusFilter]);

  const { pageItems, pagination, totalCount, setPage } = useClientPagination(filteredLabs, 10);
  const hasFilters = Boolean(search.trim()) || Boolean(statusFilter);

  const handleCreateRequest = () => {
    if (!recordId) return;
    const valid = reqItems.filter((i) => i.test_name.trim());
    if (valid.length === 0) {
      toast.error('Nhập ít nhất một tên xét nghiệm.');
      return;
    }
    createMutation.mutate(
      {
        medical_record_id: recordId,
        exam_id: effectiveExamId ?? undefined,
        note: reqNote.trim() || undefined,
        items: valid.map((i) => ({
          test_name: i.test_name.trim(),
          description: i.description.trim() || undefined,
        })),
      },
      {
        onSuccess: () => {
          setRequestOpen(false);
          setReqItems([{ key: `r${reqSeq}`, test_name: '', description: '' }]);
          setReqSeq((n) => n + 1);
          setReqNote('');
        },
      },
    );
  };

  const handleSavePanel = () => {
    if (!recordId) return;
    const toNum = (k: string) => {
      const raw = panelFields[k]?.trim().replace(',', '.');
      if (!raw) return undefined;
      const n = Number(raw);
      return Number.isFinite(n) ? n : undefined;
    };
    const toStr = (k: string) => panelFields[k]?.trim() || undefined;

    upsertPanel.mutate(
      {
        record_id: recordId,
        exam_id: effectiveExamId ?? undefined,
        autologous_serum_skin_test_result: toStr('autologous_serum_skin_test_result'),
        asst_wheal_diameter_mm:
          panelFields.autologous_serum_skin_test_result === 'Duong tinh'
            ? toNum('asst_wheal_diameter_mm')
            : undefined,
        basophil_activation_test_result: toStr('basophil_activation_test_result'),
        anti_tpo_ige_result: toStr('anti_tpo_ige_result'),
        anti_il24_ige_result: toStr('anti_il24_ige_result'),
        ana_hep2_result: toStr('ana_hep2_result'),
        wbc: toNum('wbc'),
        eosinophils: toNum('eosinophils'),
        basophils: toNum('basophils'),
        neutrophils: toNum('neutrophils'),
        lymphocytes: toNum('lymphocytes'),
        platelets: toNum('platelets'),
        crp: toNum('crp'),
        esr_1h: toNum('esr_1h'),
        esr_2h: toNum('esr_2h'),
        ft3: toNum('ft3'),
        ft4: toNum('ft4'),
        tsh: toNum('tsh'),
        total_ige: toNum('total_ige'),
        anti_tpo: toNum('anti_tpo'),
        acute_tryptase: toNum('acute_tryptase'),
        baseline_tryptase: toNum('baseline_tryptase'),
        thyroid_ultrasound: toStr('thyroid_ultrasound'),
        other_tests: toStr('other_tests'),
        other_lab_notes: toStr('other_lab_notes'),
      },
      {
        onSuccess: () => {
          setPanelEditsByExam((prev) => {
            const next = { ...prev };
            delete next[examDraftKey];
            return next;
          });
          setPanelOpen(false);
        },
      },
    );
  };

  const columns = useMemo<readonly WebTableColumn<LabResult>[]>(
    () => [
      {
        key: 'name',
        header: 'Xét nghiệm',
        flex: 1.5,
        minWidth: 180,
        render: (item) => (
          <View className="w-full min-w-0">
            <Text variant="caption" weight="semibold" numberOfLines={2}>
              {item.test_name}
            </Text>
            {item.description ? (
              <Text variant="tiny" tone="muted" numberOfLines={1}>
                {item.description}
              </Text>
            ) : null}
          </View>
        ),
      },
      {
        key: 'result',
        header: 'Kết quả',
        flex: 1.1,
        minWidth: 130,
        render: (item) => (
          <Text
            variant="caption"
            weight={item.result_value ? 'bold' : 'regular'}
            tone={item.result_value ? 'default' : 'muted'}
            numberOfLines={2}
          >
            {item.result_value || 'Chưa có kết quả'}
          </Text>
        ),
      },
      {
        key: 'status',
        header: 'Trạng thái',
        width: 126,
        render: (item) => (
          <WebStatusPill
            label={item.result_value ? 'Đã có kết quả' : 'Đang chờ'}
            tone={item.result_value ? 'success' : 'warning'}
          />
        ),
      },
      {
        key: 'note',
        header: 'Ghi chú',
        flex: 1,
        minWidth: 130,
        render: (item) => (
          <Text variant="caption" tone="muted" numberOfLines={2}>
            {item.note || '—'}
          </Text>
        ),
      },
      {
        key: 'updated',
        header: 'Cập nhật',
        width: 132,
        render: (item) => (
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {item.created_at ? formatDateTime(item.created_at) : '—'}
          </Text>
        ),
      },
    ],
    [],
  );

  return (
    <View className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-8 py-7 xl:px-10"
        showsVerticalScrollIndicator={false}
      >
        <View className="mx-auto w-full max-w-[1360px] gap-5">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Tổng quan', onPress: onNavigateHome },
              { label: 'Xét nghiệm' },
            ]}
            title="Cận lâm sàng & Xét nghiệm"
            actions={
              canRequestLabs && recordId ? (
                <>
                  <Button
                    title="Nhập chỉ số (5.1 & 5.2)"
                    size="sm"
                    variant="outline"
                    leftIcon={SlidersHorizontal}
                    onPress={() => {
                      setPickedExamId(examsQuery.data?.[0]?.exam_id ?? null);
                      setPanelOpen(true);
                    }}
                  />
                  <Button
                    title="Chỉ định xét nghiệm"
                    size="sm"
                    leftIcon={Plus}
                    onPress={() => setRequestOpen(true)}
                  />
                </>
              ) : undefined
            }
          />

          <Card padding="md">
            <RecordSelector
              presentation="dialog"
              value={recordId}
              onChange={(id) => {
                onSelectRecord(id);
                setPickedExamId(null);
                setPage(1);
              }}
              initialRecordId={initialRecordId}
            />
          </Card>

          {!recordId ? (
            <Card padding="lg">
              <EmptyState icon={FlaskConical} title="Chọn hồ sơ bệnh án để xem xét nghiệm" />
            </Card>
          ) : (
            <>
              <WebFilterBar
                searchValue={search}
                onSearchChange={(v) => {
                  setSearch(v);
                  setPage(1);
                }}
                searchPlaceholder="Tìm theo tên xét nghiệm, kết quả, ghi chú…"
                showReset={hasFilters}
                onReset={() => {
                  setSearch('');
                  setStatusFilter('');
                  setPage(1);
                }}
              >
                <WebFilterPill
                  label="Tất cả"
                  active={statusFilter === ''}
                  onPress={() => {
                    setStatusFilter('');
                    setPage(1);
                  }}
                />
                <WebFilterPill
                  label="Đã có kết quả"
                  active={statusFilter === 'completed'}
                  onPress={() => {
                    setStatusFilter('completed');
                    setPage(1);
                  }}
                />
                <WebFilterPill
                  label="Đang chờ"
                  active={statusFilter === 'pending'}
                  onPress={() => {
                    setStatusFilter('pending');
                    setPage(1);
                  }}
                />
              </WebFilterBar>

              <WebDataTable
                columns={columns}
                data={pageItems}
                keyExtractor={(item) => String(item.id)}
                loading={resultsQuery.isLoading}
                error={resultsQuery.isError}
                onRetry={() => void resultsQuery.refetch()}
                emptyIcon={FlaskConical}
                emptyTitle={
                  hasFilters ? 'Không tìm thấy xét nghiệm phù hợp' : 'Chưa có kết quả xét nghiệm'
                }
                emptyActionLabel={
                  hasFilters
                    ? 'Xóa bộ lọc'
                    : canRequestLabs
                      ? 'Nhập chỉ số (5.1 & 5.2)'
                      : undefined
                }
                onEmptyAction={
                  hasFilters
                    ? () => {
                        setSearch('');
                        setStatusFilter('');
                        setPage(1);
                      }
                    : canRequestLabs
                      ? () => {
                          setPickedExamId(examsQuery.data?.[0]?.exam_id ?? null);
                          setPanelOpen(true);
                        }
                      : undefined
                }
                pagination={pagination}
                totalCount={totalCount}
                minTableWidth={760}
              />
            </>
          )}
        </View>
      </ScrollView>

      {/* Modal Chỉ định xét nghiệm */}
      <WebModal
        visible={requestOpen}
        title="Chỉ định xét nghiệm mới"
        size="md"
        onClose={() => setRequestOpen(false)}
        footer={
          <>
            <Button
              title="Hủy"
              size="sm"
              variant="ghost"
              disabled={createMutation.isPending}
              onPress={() => setRequestOpen(false)}
            />
            <Button
              title="Lưu chỉ định"
              size="sm"
              loading={createMutation.isPending}
              onPress={handleCreateRequest}
            />
          </>
        }
      >
        <View className="gap-4">
          {reqItems.map((it, idx) => (
            <View key={it.key} className="gap-3 rounded-card border border-border bg-bg/60 p-3.5">
              <View className="flex-row items-center justify-between">
                <Text variant="caption" weight="bold">
                  Xét nghiệm #{idx + 1}
                </Text>
                {reqItems.length > 1 ? (
                  <Button
                    title="Xóa"
                    size="sm"
                    variant="danger-soft"
                    leftIcon={Trash2}
                    onPress={() => setReqItems((prev) => prev.filter((x) => x.key !== it.key))}
                    className="min-h-[28px] px-2"
                  />
                ) : null}
              </View>
              <TextField
                label="Tên xét nghiệm"
                required
                placeholder="VD: Định lượng IgE toàn phần"
                value={it.test_name}
                onChange={(v) =>
                  setReqItems((prev) =>
                    prev.map((x) => (x.key === it.key ? { ...x, test_name: v } : x)),
                  )
                }
              />
              <TextField
                label="Chi tiết chỉ định"
                value={it.description}
                onChange={(v) =>
                  setReqItems((prev) =>
                    prev.map((x) => (x.key === it.key ? { ...x, description: v } : x)),
                  )
                }
              />
            </View>
          ))}
          <Button
            title="Thêm dòng xét nghiệm"
            size="sm"
            variant="soft"
            leftIcon={Plus}
            onPress={() => {
              setReqItems((prev) => [...prev, { key: `r${reqSeq}`, test_name: '', description: '' }]);
              setReqSeq((n) => n + 1);
            }}
            className="self-start"
          />
          <TextField
            label="Ghi chú chung"
            multiline
            value={reqNote}
            onChange={setReqNote}
          />
        </View>
      </WebModal>

      {/* Modal Nhập chỉ số cận lâm sàng (5.1 & 5.2) có pre-fill */}
      <WebModal
        visible={panelOpen}
        title="Cập nhật chỉ số cận lâm sàng (5.1 & 5.2)"
        size="xl"
        onClose={() => {
          setPanelEditsByExam({});
          setPanelOpen(false);
        }}
        footer={
          <>
            <Button
              title="Hủy"
              size="sm"
              variant="ghost"
              disabled={upsertPanel.isPending}
              onPress={() => {
                setPanelEditsByExam({});
                setPanelOpen(false);
              }}
            />
            <Button
              title="Lưu kết quả"
              size="sm"
              loading={upsertPanel.isPending}
              onPress={handleSavePanel}
            />
          </>
        }
      >
        <View className="gap-4">
          {(examsQuery.data?.length ?? 0) > 0 ? (
            <SelectField
              presentation="dialog"
              label="Lần khám áp dụng"
              value={effectiveExamId}
              onChange={setPickedExamId}
              options={(examsQuery.data ?? []).map((e) => ({
                value: Number(e.exam_id),
                label: `Lần ${e.visit_number ?? e.exam_id}${e.exam_date ? ` · ${formatDate(e.exam_date)}` : ''}`,
              }))}
            />
          ) : null}

          {panelQuery.isLoading ? (
            <Spinner className="my-6" />
          ) : (
            <View className="gap-4">
              <Text variant="label" weight="bold">
                5.1 Xét nghiệm tự miễn & đặc biệt
              </Text>
              <View className="gap-3 rounded-card border border-border bg-bg/50 p-4">
                <ClinicalRadioChips
                  compact
                  label="Test huyết thanh tự thân (ASST)"
                  value={panelFields.autologous_serum_skin_test_result ?? ''}
                  onChange={(v) => setPanelField('autologous_serum_skin_test_result', v)}
                  options={LAB_3}
                />
                {panelFields.autologous_serum_skin_test_result === 'Duong tinh' ? (
                  <View className="w-[200px]">
                    <UnitNumberInput
                      label="Đường kính sẩn ASST"
                      unit="mm"
                      decimal
                      min={0}
                      value={panelFields.asst_wheal_diameter_mm ?? ''}
                      onChange={(v) => setPanelField('asst_wheal_diameter_mm', v)}
                    />
                  </View>
                ) : null}
                <View className="flex-row flex-wrap gap-4">
                  <ClinicalRadioChips
                    compact
                    label="BAT"
                    value={panelFields.basophil_activation_test_result ?? ''}
                    onChange={(v) => setPanelField('basophil_activation_test_result', v)}
                    options={LAB_3}
                  />
                  <ClinicalRadioChips
                    compact
                    label="IgE kháng TPO"
                    value={panelFields.anti_tpo_ige_result ?? ''}
                    onChange={(v) => setPanelField('anti_tpo_ige_result', v)}
                    options={LAB_3}
                  />
                  <ClinicalRadioChips
                    compact
                    label="IgE kháng IL-24"
                    value={panelFields.anti_il24_ige_result ?? ''}
                    onChange={(v) => setPanelField('anti_il24_ige_result', v)}
                    options={LAB_3}
                  />
                  <ClinicalRadioChips
                    compact
                    label="ANA HEp-2"
                    value={panelFields.ana_hep2_result ?? ''}
                    onChange={(v) => setPanelField('ana_hep2_result', v)}
                    options={LAB_2}
                  />
                </View>
              </View>

              <Divider />
              <Text variant="label" weight="bold">
                5.2 Chỉ số cận lâm sàng thường quy
              </Text>
              <View className="-mx-2 flex-row flex-wrap">
                {PANEL_NUMERIC_KEYS.map(([k, lbl, unit]) => (
                  <View key={k} className="mb-3 w-1/3 px-2">
                    <UnitNumberInput
                      label={lbl}
                      unit={unit}
                      decimal
                      min={0}
                      refRange={LAB_REFERENCE_RANGES[k]}
                      value={panelFields[k] ?? ''}
                      onChange={(v) => setPanelField(k, v)}
                    />
                  </View>
                ))}
              </View>

              <View className="flex-row gap-3">
                <View className="min-w-0 flex-1">
                  <TextField
                    label="Siêu âm tuyến giáp"
                    value={panelFields.thyroid_ultrasound ?? ''}
                    onChange={(v) => setPanelField('thyroid_ultrasound', v)}
                  />
                </View>
                <View className="min-w-0 flex-1">
                  <TextField
                    label="Xét nghiệm khác"
                    value={panelFields.other_tests ?? ''}
                    onChange={(v) => setPanelField('other_tests', v)}
                  />
                </View>
              </View>
              <TextField
                label="Ghi chú"
                multiline
                value={panelFields.other_lab_notes ?? ''}
                onChange={(v) => setPanelField('other_lab_notes', v)}
              />
            </View>
          )}
        </View>
      </WebModal>
    </View>
  );
}
