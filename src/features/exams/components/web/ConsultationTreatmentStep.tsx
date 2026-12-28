import { AlertTriangle, Pill, Plus, Trash2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import {
  useCreatePrescription,
  useMedicinesCatalog,
  usePrescriptions,
  useStopInstructions,
  useUpsertStopInstructions,
  type Prescription,
  type StopInstruction,
} from '@/features/prescriptions';
import { DateField, SelectField, TextField } from '@/shared/form';
import {
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorState,
  Icon,
  Spinner,
  Text,
  WebModal,
  WebStatusPill,
  toast,
} from '@/shared/ui';
import { cn, formatDate, formatDateTime, toApiDate } from '@/shared/utils';

import { useExamsList } from '../../hooks/useExams';
import { CollapsibleSectionCard } from './ClinicalWebPrimitives';

const TREATMENT_GROUP_LABELS: Record<string, string> = {
  'Khang histamine H1 TH2': 'Bậc 1–2 · Kháng histamine H1 thế hệ 2',
  'Sinh hoc/dich': 'Bậc 3 · Sinh học / điều trị đích',
  'Uc che mien dich': 'Bậc 4 · Ức chế miễn dịch',
  'Corticosteroid toan than': 'Đợt cấp · Corticosteroid toàn thân',
  Khac: 'Điều trị khác',
};

const STOP_PURPOSE_OPTIONS = [
  { value: 'Test huyet thanh tu than', label: 'Test huyết thanh tự thân (ASST)' },
  { value: 'Test kich thich', label: 'Test kích thích CIndU' },
  { value: 'Khac', label: 'Khác' },
];

type DraftItem = {
  key: string;
  treatment_group: string;
  medicine_id: string;
  medicine_name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instruction: string;
};

function makeEmptyLine(seq: number): DraftItem {
  return {
    key: `line-${seq}`,
    treatment_group: 'all',
    medicine_id: '',
    medicine_name: '',
    dosage: '',
    frequency: '',
    duration: '',
    instruction: '',
  };
}

export type ConsultationTreatmentStepProps = {
  recordId: number;
  examId?: number | null;
  editable: boolean;
  onStopInstructionsPresence?: (hasStop: boolean) => void;
};

/**
 * Mục 7: Điều trị theo bậc thang & Ngừng thuốc trước lần khám sau
 * (dùng chung trong Trạm Khám lâm sàng & màn Đơn thuốc độc lập):
 * - Danh mục thuốc & 5 nhóm điều trị tải động 100% từ GET /medicines (zero hardcode).
 * - Lưu đơn thuốc thật qua POST /prescriptions; lưu ngừng thuốc qua GET/PUT /stop-instructions.
 */
export function ConsultationTreatmentStep({
  recordId,
  examId,
  editable,
}: ConsultationTreatmentStepProps) {
  const rxQuery = usePrescriptions(recordId);
  const medicinesQuery = useMedicinesCatalog(editable);
  const visitsQuery = useExamsList(editable ? recordId : null);
  const createRx = useCreatePrescription(recordId);
  const upsertStop = useUpsertStopInstructions(recordId);

  const prescriptions = useMemo(() => rxQuery.data ?? [], [rxQuery.data]);
  const [selectedRxId, setSelectedRxId] = useState<number | null>(null);
  const activeRx: Prescription | null =
    prescriptions.find((rx) => rx.id === selectedRxId) ??
    (examId ? prescriptions.find((rx) => rx.exam_id === examId) : undefined) ??
    prescriptions[0] ??
    null;

  const stopQuery = useStopInstructions(activeRx?.id ?? null);

  // Create prescription modal
  const [rxModalOpen, setRxModalOpen] = useState(false);
  const [pickedExamId, setPickedExamId] = useState<number | null>(examId ?? null);
  const [lineSeq, setLineSeq] = useState(2);
  const [lines, setLines] = useState<DraftItem[]>([makeEmptyLine(1)]);
  const [note, setNote] = useState('');

  // Stop instruction modal
  const [stopModalOpen, setStopModalOpen] = useState(false);
  const [stopMedName, setStopMedName] = useState('');
  const [stopDate, setStopDate] = useState(toApiDate(new Date()));
  const [stopDays, setStopDays] = useState('5');
  const [stopPurpose, setStopPurpose] = useState('');
  const [otherPurpose, setOtherPurpose] = useState('');

  const medicines = useMemo(() => medicinesQuery.data ?? [], [medicinesQuery.data]);
  const dynamicGroups = useMemo(
    () =>
      Array.from(
        new Set(medicines.flatMap((m) => (m.treatment_group ? [m.treatment_group] : []))),
      ),
    [medicines],
  );

  const effectiveExamId =
    examId ??
    pickedExamId ??
    (visitsQuery.data?.length === 1 ? visitsQuery.data[0].exam_id : null);

  const openNewRxModal = () => {
    setPickedExamId(examId ?? visitsQuery.data?.[0]?.exam_id ?? null);
    setLines([makeEmptyLine(lineSeq)]);
    setLineSeq((n) => n + 1);
    setNote('');
    setRxModalOpen(true);
  };

  const updateLine = (key: string, patch: Partial<DraftItem>) => {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  };

  const handleSavePrescription = () => {
    if (!editable || !effectiveExamId) {
      toast.error('Cần chọn lần khám trước khi kê đơn.');
      return;
    }
    const invalid = lines.find(
      (l) => !l.medicine_name.trim() || !l.dosage.trim() || !l.duration.trim(),
    );
    if (invalid) {
      toast.error('Vui lòng nhập đủ tên thuốc, liều dùng và thời gian dùng cho mỗi dòng.');
      return;
    }

    createRx.mutate(
      {
        medical_record_id: recordId,
        exam_id: effectiveExamId,
        note: note.trim() || undefined,
        items: lines.map((l) => ({
          medicine_id: l.medicine_id || undefined,
          medicine_name: l.medicine_name.trim(),
          dosage: l.dosage.trim(),
          frequency: l.frequency.trim() || undefined,
          duration: l.duration.trim(),
          instruction: l.instruction.trim() || undefined,
        })),
      },
      {
        onSuccess: (created) => {
          setSelectedRxId(created.id);
          setRxModalOpen(false);
        },
      },
    );
  };

  const stopItems = stopQuery.data?.instructions ?? [];

  const handleAddStopItem = () => {
    if (!activeRx || !stopMedName.trim() || !stopDate || !/^[1-9]\d*$/.test(stopDays)) return;
    if (stopPurpose === 'Khac' && !otherPurpose.trim()) return;
    const nextItem: StopInstruction = {
      medication_to_stop: stopMedName.trim(),
      stop_from_date: stopDate,
      duration_off_days: Number(stopDays),
      purpose: stopPurpose || undefined,
      other_purpose_details: stopPurpose === 'Khac' ? otherPurpose.trim() : undefined,
    };
    const existing: StopInstruction[] = stopItems.map((it) => ({
      medication_to_stop: it.medication_to_stop,
      stop_from_date: it.stop_from_date ?? toApiDate(new Date()),
      duration_off_days: it.duration_off_days ?? undefined,
      purpose: it.purpose ?? undefined,
      other_purpose_details: it.other_purpose_details ?? undefined,
    }));
    const merged = existing.filter(
      (it) => it.medication_to_stop.toLowerCase() !== nextItem.medication_to_stop.toLowerCase(),
    );
    merged.push(nextItem);
    upsertStop.mutate(
      { prescriptionId: activeRx.id, instructions: merged },
      {
        onSuccess: () => {
          setStopMedName('');
          setStopPurpose('');
          setOtherPurpose('');
          setStopModalOpen(false);
        },
      },
    );
  };

  const handleRemoveStopItem = (idx: number) => {
    if (!activeRx) return;
    const remaining: StopInstruction[] = stopItems
      .filter((_, i) => i !== idx)
      .map((it) => ({
        medication_to_stop: it.medication_to_stop,
        stop_from_date: it.stop_from_date ?? toApiDate(new Date()),
        duration_off_days: it.duration_off_days ?? undefined,
        purpose: it.purpose ?? undefined,
        other_purpose_details: it.other_purpose_details ?? undefined,
      }));
    upsertStop.mutate({ prescriptionId: activeRx.id, instructions: remaining });
  };

  return (
    <View className="gap-4">
      <CollapsibleSectionCard
        no="7.1"
        title="Điều trị theo bậc thang & Đơn thuốc"
        filled={prescriptions.length > 0 ? prescriptions.length : undefined}
        total={prescriptions.length > 0 ? prescriptions.length : undefined}
        right={
          editable ? (
            <Button
              title="Kê đơn thuốc mới"
              size="sm"
              leftIcon={Plus}
              onPress={openNewRxModal}
            />
          ) : undefined
        }
      >
        {rxQuery.isLoading ? (
          <Spinner className="my-6" />
        ) : rxQuery.isError ? (
          <ErrorState onRetry={() => void rxQuery.refetch()} />
        ) : prescriptions.length === 0 ? (
          <EmptyState
            icon={Pill}
            title="Chưa có đơn thuốc nào"
            actionLabel={editable ? 'Kê đơn thuốc mới' : undefined}
            onAction={editable ? openNewRxModal : undefined}
          />
        ) : (
          <View className="flex-row items-start gap-4">
            {/* Danh sách đơn bên trái */}
            <View className="w-[240px] shrink-0 gap-2">
              {prescriptions.map((rx) => {
                const isSelected = activeRx?.id === rx.id;
                return (
                  <Pressable
                    key={rx.id}
                    accessibilityRole="button"
                    onPress={() => setSelectedRxId(rx.id)}
                    className={cn(
                      'gap-1 rounded-card border p-3',
                      isSelected
                        ? 'border-primary bg-primary-soft/50'
                        : 'border-border bg-surface hover:border-primary/40',
                    )}
                  >
                    <View className="flex-row items-center justify-between gap-2">
                      <Text
                        variant="caption"
                        weight="bold"
                        tone={isSelected ? 'primary' : 'default'}
                      >
                        Đơn #{rx.id}
                      </Text>
                      <WebStatusPill
                        label={`${rx.items.length} thuốc`}
                        tone={isSelected ? 'primary' : 'neutral'}
                      />
                    </View>
                    <Text variant="tiny" tone="muted">
                      {rx.exam_id ? `Lần khám #${rx.exam_id} · ` : ''}
                      {rx.prescribed_date
                        ? formatDate(rx.prescribed_date)
                        : formatDateTime(rx.created_at)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Chi tiết đơn bên phải */}
            {activeRx ? (
              <Card padding="md" className="min-w-0 flex-1 gap-3 bg-bg/40">
                <View className="flex-row flex-wrap items-center justify-between gap-2">
                  <View className="gap-0.5">
                    <Text variant="h3">Đơn thuốc #{activeRx.id}</Text>
                    <Text variant="tiny" tone="muted">
                      {[
                        activeRx.exam_id ? `Lần khám #${activeRx.exam_id}` : null,
                        activeRx.doctor_name ? `BS. ${activeRx.doctor_name}` : null,
                        formatDateTime(activeRx.created_at),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  </View>
                  {activeRx.prescription_status ? (
                    <WebStatusPill label={activeRx.prescription_status} tone="info" />
                  ) : null}
                </View>

                <Divider />

                <View className="gap-2">
                  {activeRx.items.map((item, idx) => (
                    <View
                      key={item.id ?? `${activeRx.id}-${idx}`}
                      className="rounded-input border border-border bg-surface p-3"
                    >
                      <View className="flex-row items-center justify-between gap-2">
                        <Text variant="caption" weight="bold">
                          {idx + 1}. {item.medicine_name}
                        </Text>
                        {item.duration ? (
                          <WebStatusPill label={item.duration} tone="neutral" />
                        ) : null}
                      </View>
                      <Text variant="caption" tone="muted" className="mt-1">
                        {[item.dosage, item.frequency].filter(Boolean).join(' · ') ||
                          'Chưa ghi liều dùng'}
                      </Text>
                      {item.instruction ? (
                        <Text variant="tiny" tone="muted" className="mt-0.5">
                          Hướng dẫn: {item.instruction}
                        </Text>
                      ) : null}
                    </View>
                  ))}
                </View>

                {activeRx.note ? (
                  <View className="rounded-input bg-surface-2/70 px-3 py-2">
                    <Text variant="caption" tone="muted">
                      Ghi chú: {activeRx.note}
                    </Text>
                  </View>
                ) : null}
              </Card>
            ) : null}
          </View>
        )}
      </CollapsibleSectionCard>

      <CollapsibleSectionCard
        no="7.2"
        title="Ngừng thuốc trước lần khám sau"
        filled={stopItems.length > 0 ? stopItems.length : undefined}
        total={stopItems.length > 0 ? stopItems.length : undefined}
        right={
          editable && activeRx ? (
            <Button
              title="Thêm thuốc cần ngừng"
              size="sm"
              variant="soft"
              leftIcon={Plus}
              onPress={() => {
                setStopMedName('');
                setStopDays('5');
                setStopDate(toApiDate(new Date()));
                setStopPurpose('');
                setOtherPurpose('');
                setStopModalOpen(true);
              }}
            />
          ) : undefined
        }
      >
        {!activeRx ? (
          <Text variant="caption" tone="muted">
            Cần có ít nhất một đơn thuốc ở mục 7.1 để gắn hướng dẫn ngừng thuốc.
          </Text>
        ) : stopQuery.isLoading ? (
          <Spinner className="my-4" />
        ) : stopQuery.isError ? (
          <ErrorState onRetry={() => void stopQuery.refetch()} />
        ) : stopItems.length === 0 ? (
          <View className="gap-2">
            {activeRx.medications_to_stop_before_follow_up ? (
              <View className="flex-row items-center gap-2 rounded-input border border-warning/40 bg-warning-soft/50 p-3">
                <Icon as={AlertTriangle} size={16} color="warning" />
                <Text variant="caption" tone="warning" className="flex-1">
                  {activeRx.medications_to_stop_before_follow_up}
                </Text>
              </View>
            ) : (
              <Text variant="caption" tone="muted">
                Chưa có hướng dẫn ngừng thuốc cho Đơn #{activeRx.id}.
              </Text>
            )}
          </View>
        ) : (
          <View className="gap-2">
            {stopItems.map((ins, idx) => (
              <View
                key={ins.stop_instruction_id ?? `${ins.medication_to_stop}-${idx}`}
                className="flex-row items-center justify-between gap-3 rounded-input border border-warning/35 bg-warning-soft/35 p-3"
              >
                <View className="min-w-0 flex-1 gap-0.5">
                  <Text variant="caption" weight="bold">
                    {ins.medication_to_stop}
                  </Text>
                  <Text variant="tiny" tone="muted">
                    {[
                      ins.stop_from_date ? `Từ ${formatDate(ins.stop_from_date)}` : null,
                      ins.duration_off_days != null ? `Ngừng ${ins.duration_off_days} ngày` : null,
                      STOP_PURPOSE_OPTIONS.find((p) => p.value === ins.purpose)?.label ?? ins.purpose,
                      ins.other_purpose_details,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </View>
                {editable ? (
                  <Button
                    title="Xóa"
                    size="sm"
                    variant="danger-soft"
                    leftIcon={Trash2}
                    disabled={upsertStop.isPending}
                    onPress={() => handleRemoveStopItem(idx)}
                    className="min-h-[30px] px-2.5"
                  />
                ) : null}
              </View>
            ))}
          </View>
        )}
      </CollapsibleSectionCard>

      {/* Modal Kê đơn thuốc mới */}
      <WebModal
        visible={rxModalOpen}
        title="Kê đơn thuốc theo bậc điều trị"
        size="lg"
        onClose={() => setRxModalOpen(false)}
        footer={
          <>
            <Button
              title="Hủy"
              size="sm"
              variant="ghost"
              disabled={createRx.isPending}
              onPress={() => setRxModalOpen(false)}
            />
            <Button
              title="Lưu đơn thuốc"
              size="sm"
              disabled={!effectiveExamId}
              loading={createRx.isPending}
              onPress={handleSavePrescription}
            />
          </>
        }
      >
        <View className="gap-4">
          {!examId ? (
            visitsQuery.isLoading ? (
              <Spinner />
            ) : (
              <SelectField
                presentation="dialog"
                required
                label="Lần khám áp dụng"
                placeholder="Chọn lần khám"
                value={effectiveExamId}
                onChange={setPickedExamId}
                options={(visitsQuery.data ?? []).map((v) => ({
                  value: v.exam_id,
                  label: `Lần ${v.visit_number ?? v.exam_id}${v.exam_date ? ` · ${formatDate(v.exam_date)}` : ''}`,
                }))}
              />
            )
          ) : null}

          {lines.map((line, idx) => {
            const filteredMeds = medicines.filter(
              (m) => line.treatment_group === 'all' || m.treatment_group === line.treatment_group,
            );
            return (
              <View
                key={line.key}
                className="gap-3 rounded-card border border-border bg-bg/60 p-4"
              >
                <View className="flex-row items-center justify-between gap-2">
                  <Text variant="label" weight="bold">
                    Thuốc #{idx + 1}
                  </Text>
                  {lines.length > 1 ? (
                    <Button
                      title="Xóa dòng"
                      size="sm"
                      variant="danger-soft"
                      leftIcon={Trash2}
                      onPress={() => setLines((prev) => prev.filter((l) => l.key !== line.key))}
                      className="min-h-[28px] px-2"
                    />
                  ) : null}
                </View>

                {medicines.length > 0 ? (
                  <View className="flex-row gap-3">
                    <View className="min-w-0 flex-1">
                      <SelectField
                        presentation="dialog"
                        label="Nhóm / Bậc điều trị"
                        value={line.treatment_group}
                        onChange={(group) => {
                          const keepMed =
                            group === 'all' ||
                            medicines.some(
                              (m) =>
                                m.medicine_id === line.medicine_id && m.treatment_group === group,
                            );
                          updateLine(line.key, {
                            treatment_group: group,
                            ...(keepMed ? {} : { medicine_id: '', medicine_name: '' }),
                          });
                        }}
                        options={[
                          { value: 'all', label: 'Tất cả nhóm điều trị' },
                          ...dynamicGroups.map((g) => ({
                            value: g,
                            label: TREATMENT_GROUP_LABELS[g] ?? g,
                          })),
                        ]}
                      />
                    </View>
                    <View className="min-w-0 flex-1">
                      <SelectField
                        presentation="dialog"
                        label="Chọn từ danh mục thuốc"
                        placeholder="Chọn thuốc hoặc tự nhập bên dưới"
                        value={line.medicine_id || null}
                        onChange={(medId) => {
                          const picked = medicines.find((m) => m.medicine_id === medId);
                          updateLine(line.key, {
                            medicine_id: medId,
                            medicine_name: picked ? picked.medicine_name : line.medicine_name,
                          });
                        }}
                        options={filteredMeds.map((m) => ({
                          value: m.medicine_id,
                          label: m.medicine_name,
                          description:
                            [m.active_ingredient, m.treatment_group].filter(Boolean).join(' · ') ||
                            undefined,
                        }))}
                      />
                    </View>
                  </View>
                ) : null}

                <View className="flex-row gap-3">
                  <View className="min-w-0 flex-[1.4]">
                    <TextField
                      label="Tên thuốc"
                      required
                      placeholder="VD: Bilastine 20mg"
                      value={line.medicine_name}
                      onChange={(nextName) => {
                        const picked = medicines.find((m) => m.medicine_id === line.medicine_id);
                        updateLine(line.key, {
                          medicine_name: nextName,
                          medicine_id:
                            picked && picked.medicine_name === nextName.trim()
                              ? line.medicine_id
                              : '',
                        });
                      }}
                    />
                  </View>
                  <View className="min-w-0 flex-1">
                    <TextField
                      label="Liều dùng"
                      required
                      placeholder="VD: 1 viên/ngày"
                      value={line.dosage}
                      onChange={(v) => updateLine(line.key, { dosage: v })}
                    />
                  </View>
                  <View className="min-w-0 flex-1">
                    <TextField
                      label="Thời gian dùng"
                      required
                      placeholder="VD: 4 tuần"
                      value={line.duration}
                      onChange={(v) => updateLine(line.key, { duration: v })}
                    />
                  </View>
                </View>

                <View className="flex-row gap-3">
                  <View className="min-w-0 flex-1">
                    <TextField
                      label="Tần suất"
                      placeholder="VD: Sáng 1 viên, tối 1 viên"
                      value={line.frequency}
                      onChange={(v) => updateLine(line.key, { frequency: v })}
                    />
                  </View>
                  <View className="min-w-0 flex-1">
                    <TextField
                      label="Hướng dẫn sử dụng"
                      placeholder="VD: Uống trước ăn 1 giờ"
                      value={line.instruction}
                      onChange={(v) => updateLine(line.key, { instruction: v })}
                    />
                  </View>
                </View>
              </View>
            );
          })}

          <Button
            title="Thêm dòng thuốc"
            variant="soft"
            size="sm"
            leftIcon={Plus}
            onPress={() => {
              setLines((prev) => [...prev, makeEmptyLine(lineSeq)]);
              setLineSeq((n) => n + 1);
            }}
            className="self-start"
          />

          <TextField
            label="Ghi chú đơn thuốc"
            multiline
            placeholder="Ghi chú thêm cho bệnh nhân..."
            value={note}
            onChange={setNote}
          />
        </View>
      </WebModal>

      {/* Modal Thêm thuốc cần ngừng */}
      <WebModal
        visible={stopModalOpen}
        title="Thêm thuốc cần ngừng trước tái khám"
        size="md"
        onClose={() => setStopModalOpen(false)}
        footer={
          <>
            <Button
              title="Hủy"
              size="sm"
              variant="ghost"
              disabled={upsertStop.isPending}
              onPress={() => setStopModalOpen(false)}
            />
            <Button
              title="Lưu hướng dẫn"
              size="sm"
              loading={upsertStop.isPending}
              disabled={
                !stopMedName.trim() ||
                !stopDate ||
                !/^[1-9]\d*$/.test(stopDays) ||
                (stopPurpose === 'Khac' && !otherPurpose.trim())
              }
              onPress={handleAddStopItem}
            />
          </>
        }
      >
        <View className="gap-4">
          <TextField
            label="Tên thuốc cần ngừng"
            required
            placeholder="VD: Kháng histamine H1"
            value={stopMedName}
            onChange={setStopMedName}
          />
          <View className="flex-row gap-3">
            <View className="min-w-0 flex-1">
              <DateField label="Ngừng từ ngày" value={stopDate} onChange={setStopDate} />
            </View>
            <View className="min-w-0 flex-1">
              <TextField
                label="Số ngày ngừng"
                required
                keyboardType="number-pad"
                value={stopDays}
                onChange={setStopDays}
                error={
                  stopDays && !/^[1-9]\d*$/.test(stopDays)
                    ? 'Số ngày phải là số nguyên dương'
                    : undefined
                }
              />
            </View>
          </View>
          <SelectField
            presentation="dialog"
            label="Mục đích ngừng thuốc"
            placeholder="Chọn mục đích"
            options={STOP_PURPOSE_OPTIONS}
            value={stopPurpose || null}
            onChange={(v) => setStopPurpose(v ?? '')}
          />
          {stopPurpose === 'Khac' ? (
            <TextField
              label="Ghi rõ mục đích"
              required
              value={otherPurpose}
              onChange={setOtherPurpose}
            />
          ) : null}
        </View>
      </WebModal>
    </View>
  );
}
