import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { catalogsApi } from '@/features/catalogs';
import { DateField, SelectField, SwitchField, TextField } from '@/shared/form';
import { BottomSheet, Button, ErrorState, Text, toast } from '@/shared/ui';
import { toApiDate } from '@/shared/utils';

import { useCreateExam, useExamMutations } from '../../hooks/useExams';
import type { ExamItem } from '../../types';
import { ClinicalRadioChips, UnitNumberInput } from '../web/ClinicalWebPrimitives';

const toNum = (v: string) => {
  const n = Number(v.trim().replace(',', '.'));
  return v.trim() && Number.isFinite(n) ? n : undefined;
};

/** Sheet tạo lần khám mới / tái khám cho Mobile Android. */
export function CreateExamSheet({
  visible,
  recordId,
  title = 'Tạo lần khám mới',
  onClose,
  onCreated,
}: {
  visible: boolean;
  recordId: number | null;
  title?: string;
  onClose: () => void;
  onCreated?: (exam: ExamItem) => void;
}) {
  const createMutation = useCreateExam(recordId);
  const [examDate, setExamDate] = useState(() => toApiDate(new Date()));
  const [hasFever, setHasFever] = useState(false);
  const [temperature, setTemperature] = useState('');
  const [visitSummary, setVisitSummary] = useState('');
  const [instructions, setInstructions] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const tempNum = Number(temperature.replace(',', '.'));
  const validTemperature =
    !hasFever || (/^\d{2}([.,]\d)?$/.test(temperature) && tempNum >= 30 && tempNum <= 45);

  const handleClose = () => {
    setFormError(null);
    onClose();
  };

  const handleSubmit = () => {
    if (!recordId || !examDate || !validTemperature || createMutation.isPending) return;
    setFormError(null);
    createMutation.mutate(
      {
        record_id: recordId,
        exam_date: examDate.trim() || toApiDate(new Date()),
        has_fever: hasFever,
        fever_temperature_c: hasFever ? tempNum : undefined,
        visit_summary: visitSummary.trim() || undefined,
        instructions: instructions.trim() || undefined,
      },
      {
        onSuccess: (created) => {
          toast.success('Đã tạo lần khám mới.');
          setVisitSummary('');
          setInstructions('');
          setHasFever(false);
          setTemperature('');
          setFormError(null);
          onClose();
          onCreated?.(created);
        },
        onError: (e) => {
          const msg = getErrorMessage(e);
          setFormError(msg);
          toast.error(msg);
        },
      },
    );
  };

  return (
    <BottomSheet
      visible={visible}
      title={title}
      onClose={handleClose}
      footer={
        <View className="flex-row items-stretch gap-2">
          <Button
            title="Hủy"
            size="sm"
            variant="outline"
            className="min-w-0 flex-1 self-stretch"
            onPress={handleClose}
          />
          <Button
            title="Tạo lần khám"
            size="sm"
            className="min-w-0 flex-1 self-stretch"
            disabled={!recordId || !examDate || !validTemperature}
            loading={createMutation.isPending}
            onPress={handleSubmit}
          />
        </View>
      }
    >
      <ScrollView
        className="shrink"
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-3 pb-3"
      >
        {formError ? (
          <View className="rounded-input border border-danger/30 bg-danger-soft px-3 py-2">
            <Text variant="caption" tone="danger">
              {formError}
            </Text>
          </View>
        ) : null}
        <DateField maxDate={new Date()} label="Ngày khám" value={examDate} onChange={setExamDate} />
        <SwitchField label="Có sốt khi khám" value={hasFever} onChange={setHasFever} />
        {hasFever ? (
          <TextField
            label="Nhiệt độ (°C)"
            keyboardType="decimal-pad"
            value={temperature}
            onChange={setTemperature}
            error={temperature && !validTemperature ? 'Nhập nhiệt độ từ 30 đến 45 °C.' : undefined}
          />
        ) : null}
        <TextField
          label="Tóm tắt lần khám"
          multiline
          placeholder="Triệu chứng, diễn tiến..."
          value={visitSummary}
          onChange={setVisitSummary}
        />
        <TextField
          label="Dặn dò bệnh nhân"
          multiline
          placeholder="Hướng dẫn theo dõi tại nhà..."
          value={instructions}
          onChange={setInstructions}
        />
      </ScrollView>
    </BottomSheet>
  );
}

/** Sheet ghi nhận dấu hiệu sinh tồn (Android edge-to-edge). */
export function AddVitalsSheet({
  visible,
  examId,
  recordId,
  onClose,
}: {
  visible: boolean;
  examId: number;
  recordId?: number;
  onClose: () => void;
}) {
  const mutations = useExamMutations(examId, recordId);
  const [hr, setHr] = useState('');
  const [temp, setTemp] = useState('');
  const [sbp, setSbp] = useState('');
  const [dbp, setDbp] = useState('');
  const [rr, setRr] = useState('');
  const [spo2, setSpo2] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const hasAnyValue = [hr, temp, sbp, dbp, rr, spo2].some((v) => v.trim().length > 0);

  const handleClose = () => {
    setFormError(null);
    onClose();
  };

  const handleSave = () => {
    if (!hasAnyValue || mutations.addVitals.isPending) {
      setFormError('Vui lòng nhập ít nhất một chỉ số sinh hiệu.');
      return;
    }
    setFormError(null);
    mutations.addVitals.mutate(
      {
        exam_id: String(examId),
        thoi_diem_do: new Date().toISOString(),
        mach_lan_phut: toNum(hr),
        huyet_ap_tam_thu: toNum(sbp),
        huyet_ap_tam_truong: toNum(dbp),
        nhip_tho_lan_phut: toNum(rr),
        spo2_phan_tram: toNum(spo2),
        temperature: toNum(temp),
      },
      {
        onSuccess: () => {
          toast.success('Đã ghi nhận sinh hiệu.');
          setHr('');
          setTemp('');
          setSbp('');
          setDbp('');
          setRr('');
          setSpo2('');
          handleClose();
        },
        onError: (e) => {
          const msg = getErrorMessage(e);
          setFormError(msg);
          toast.error(msg);
        },
      },
    );
  };

  return (
    <BottomSheet
      visible={visible}
      title="Ghi nhận sinh hiệu"
      onClose={handleClose}
      footer={
        <View className="flex-row items-stretch gap-2">
          <Button
            title="Hủy"
            size="sm"
            variant="outline"
            className="min-w-0 flex-1 self-stretch"
            onPress={handleClose}
          />
          <Button
            title="Lưu sinh hiệu"
            size="sm"
            className="min-w-0 flex-1 self-stretch"
            disabled={!hasAnyValue}
            loading={mutations.addVitals.isPending}
            onPress={handleSave}
          />
        </View>
      }
    >
      <ScrollView
        className="shrink"
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-3 pb-3"
      >
        {formError ? (
          <View className="rounded-input border border-danger/30 bg-danger-soft px-3 py-2">
            <Text variant="caption" tone="danger">
              {formError}
            </Text>
          </View>
        ) : null}
        <View className="flex-row gap-2.5">
          <View className="min-w-0 flex-1">
            <UnitNumberInput label="Mạch" unit="l/p" min={20} max={250} value={hr} onChange={setHr} />
          </View>
          <View className="min-w-0 flex-1">
            <UnitNumberInput
              label="Nhiệt độ"
              unit="°C"
              min={30}
              max={45}
              decimal
              value={temp}
              onChange={setTemp}
            />
          </View>
        </View>
        <View className="flex-row gap-2.5">
          <View className="min-w-0 flex-1">
            <UnitNumberInput label="HA tâm thu" unit="mmHg" min={40} max={300} value={sbp} onChange={setSbp} />
          </View>
          <View className="min-w-0 flex-1">
            <UnitNumberInput label="HA tâm trương" unit="mmHg" min={20} max={200} value={dbp} onChange={setDbp} />
          </View>
        </View>
        <View className="flex-row gap-2.5">
          <View className="min-w-0 flex-1">
            <UnitNumberInput label="Nhịp thở" unit="l/p" min={5} max={80} value={rr} onChange={setRr} />
          </View>
          <View className="min-w-0 flex-1">
            <UnitNumberInput
              label="SpO2"
              unit="%"
              min={50}
              max={100}
              decimal
              value={spo2}
              onChange={setSpo2}
            />
          </View>
        </View>
      </ScrollView>
    </BottomSheet>
  );
}

/** Sheet thêm chi tiết sẩn phù — danh mục GET /wheal-characteristics tải động 100%. */
export function AddLesionSheet({
  visible,
  examId,
  recordId,
  isAcute,
  defaultMedicationStatus = 'Không dùng thuốc',
  onClose,
}: {
  visible: boolean;
  examId: number;
  recordId?: number;
  isAcute: boolean;
  defaultMedicationStatus?: string;
  onClose: () => void;
}) {
  const mutations = useExamMutations(examId, recordId);
  const whealCatalogQuery = useQuery({
    queryKey: ['catalogs', 'wheal-characteristics'],
    queryFn: ({ signal }) => catalogsApi.whealCharacteristics(signal),
    enabled: visible,
    staleTime: 60_000,
  });

  const [characteristicId, setCharacteristicId] = useState<string | null>(null);
  const [location, setLocation] = useState('');
  const [lesionType, setLesionType] = useState('');
  const [medicationStatus, setMedicationStatus] = useState(defaultMedicationStatus);
  const [sizeType, setSizeType] = useState<'dong_deu' | 'khong_deu'>('dong_deu');
  const [uniformSizeMm, setUniformSizeMm] = useState('');
  const [minSizeMm, setMinSizeMm] = useState('');
  const [maxSizeMm, setMaxSizeMm] = useState('');
  const [duration, setDuration] = useState('');
  const [quantity, setQuantity] = useState('');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const whealOptions = useMemo(
    () =>
      (whealCatalogQuery.data ?? []).map((w) => ({
        value: String(w.wheal_characteristic_id),
        label: w.characteristic_name,
        description: w.description || undefined,
      })),
    [whealCatalogQuery.data],
  );

  const reset = () => {
    setCharacteristicId(null);
    setLocation('');
    setLesionType('');
    setMedicationStatus(defaultMedicationStatus);
    setSizeType('dong_deu');
    setUniformSizeMm('');
    setMinSizeMm('');
    setMaxSizeMm('');
    setDuration('');
    setQuantity('');
    setNote('');
    setFormError(null);
  };

  const handleClose = () => {
    setFormError(null);
    onClose();
  };

  const handleSave = () => {
    if (!location.trim() || mutations.addLesionDetail.isPending) {
      setFormError('Vui lòng nhập vị trí tổn thương.');
      return;
    }
    const numFields = sizeType === 'dong_deu' ? [uniformSizeMm, duration] : [minSizeMm, maxSizeMm, duration];
    if (
      numFields.some((v) => v.trim() && !/^\d+([.,]\d+)?$/.test(v.trim())) ||
      (quantity.trim() && !/^\d+$/.test(quantity.trim()))
    ) {
      setFormError('Kiểm tra lại kích thước, thời gian tồn tại và số lượng sẩn phù.');
      return;
    }
    setFormError(null);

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
        reset();
        onClose();
      },
      onError: (e) => {
        const msg = getErrorMessage(e);
        setFormError(msg);
        toast.error(msg);
      },
    });
  };

  return (
    <BottomSheet
      visible={visible}
      fixedHeight
      title="Thêm chi tiết sẩn phù"
      onClose={handleClose}
      footer={
        <View className="flex-row items-stretch gap-2">
          <Button
            title="Hủy"
            size="sm"
            variant="outline"
            className="min-w-0 flex-1 self-stretch"
            onPress={handleClose}
          />
          <Button
            title="Thêm sẩn phù"
            size="sm"
            className="min-w-0 flex-1 self-stretch"
            disabled={!location.trim()}
            loading={mutations.addLesionDetail.isPending}
            onPress={handleSave}
          />
        </View>
      }
    >
      <ScrollView
        className="flex-1"
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-3 pb-4"
      >
        {formError ? (
          <View className="rounded-input border border-danger/30 bg-danger-soft px-3 py-2">
            <Text variant="caption" tone="danger">
              {formError}
            </Text>
          </View>
        ) : null}

        <TextField
          label="Vị trí tổn thương"
          required
          placeholder="VD: Cánh tay, thân mình, đùi..."
          value={location}
          onChange={setLocation}
        />

        {!isAcute ? (
          <ClinicalRadioChips
            label="Tình trạng dùng thuốc"
            value={medicationStatus}
            onChange={(v) => setMedicationStatus(v || 'Không dùng thuốc')}
            allowDeselect={false}
            options={[
              { value: 'Không dùng thuốc', label: 'Không dùng thuốc' },
              { value: 'Có dùng thuốc', label: 'Có dùng thuốc' },
            ]}
          />
        ) : null}

        {whealOptions.length > 0 ? (
          <SelectField
            label="Đặc điểm sẩn phù (danh mục)"
            placeholder="Chọn đặc điểm sẩn phù"
            options={whealOptions}
            value={characteristicId}
            onChange={setCharacteristicId}
          />
        ) : null}

        <TextField
          label="Loại tổn thương (tùy chọn)"
          placeholder="VD: Sẩn phù đỏ, có viền trắng..."
          value={lesionType}
          onChange={setLesionType}
        />

        <ClinicalRadioChips
          label="Kiểu kích thước"
          value={sizeType}
          allowDeselect={false}
          onChange={(v) => setSizeType(v === 'khong_deu' ? 'khong_deu' : 'dong_deu')}
          options={[
            { value: 'dong_deu', label: 'Đồng đều' },
            { value: 'khong_deu', label: 'Không đều (Min–Max)' },
          ]}
        />

        {sizeType === 'dong_deu' ? (
          <UnitNumberInput
            label="Kích thước trung bình"
            unit="mm"
            decimal
            min={0}
            max={500}
            value={uniformSizeMm}
            onChange={setUniformSizeMm}
          />
        ) : (
          <View className="flex-row gap-2.5">
            <View className="min-w-0 flex-1">
              <UnitNumberInput
                label="Nhỏ nhất"
                unit="mm"
                decimal
                min={0}
                max={500}
                value={minSizeMm}
                onChange={setMinSizeMm}
              />
            </View>
            <View className="min-w-0 flex-1">
              <UnitNumberInput
                label="Lớn nhất"
                unit="mm"
                decimal
                min={0}
                max={500}
                value={maxSizeMm}
                onChange={setMaxSizeMm}
              />
            </View>
          </View>
        )}

        <View className="flex-row gap-2.5">
          <View className="min-w-0 flex-1">
            <UnitNumberInput
              label="Số lượng"
              min={0}
              max={9999}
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
                max={168}
                value={duration}
                onChange={setDuration}
              />
            </View>
          ) : null}
        </View>

        <TextField
          label="Ghi chú"
          multiline
          placeholder="Ghi chú thêm về tổn thương..."
          value={note}
          onChange={setNote}
        />
      </ScrollView>
    </BottomSheet>
  );
}

/** Sheet thêm kết quả test kích thích CIndU — danh mục GET /test-types tải động 100%. */
export function AddStimResultSheet({
  visible,
  examId,
  recordId,
  onClose,
}: {
  visible: boolean;
  examId: number;
  recordId?: number;
  onClose: () => void;
}) {
  const mutations = useExamMutations(examId, recordId);
  const testTypesQuery = useQuery({
    queryKey: ['catalogs', 'test-types'],
    queryFn: ({ signal }) => catalogsApi.testTypes(signal),
    enabled: visible,
    staleTime: 60_000,
  });

  const [testTypeId, setTestTypeId] = useState<number | null>(null);
  const [result, setResult] = useState('');
  const [otherTrigger, setOtherTrigger] = useState('');
  const [threshold, setThreshold] = useState('');
  const [unit, setUnit] = useState('');
  const [itchNrs, setItchNrs] = useState('');
  const [painNrs, setPainNrs] = useState('');
  const [burnNrs, setBurnNrs] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const testTypes = useMemo(() => testTypesQuery.data ?? [], [testTypesQuery.data]);
  const selectedType = testTypes.find((t) => t.test_type_id === testTypeId);
  const isOtherCause = Boolean(selectedType && /khác|other/i.test(selectedType.test_type_name));

  const reset = () => {
    setTestTypeId(null);
    setResult('');
    setOtherTrigger('');
    setThreshold('');
    setUnit('');
    setItchNrs('');
    setPainNrs('');
    setBurnNrs('');
    setFormError(null);
  };

  const handleClose = () => {
    setFormError(null);
    onClose();
  };

  const handleSave = () => {
    if (!testTypeId || !result || (isOtherCause && !otherTrigger.trim()) || mutations.addStimResult.isPending) {
      setFormError('Vui lòng chọn loại test và kết quả.');
      return;
    }
    if ([itchNrs, painNrs, burnNrs].some((s) => s.trim() && !/^(\d|10)$/.test(s.trim()))) {
      setFormError('Điểm NRS Ngứa / Đau / Rát phải từ 0 đến 10.');
      return;
    }
    if (threshold.trim() && !unit.trim()) {
      setFormError('Vui lòng nhập đơn vị đo của ngưỡng.');
      return;
    }
    setFormError(null);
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
          reset();
          onClose();
        },
        onError: (e) => {
          const msg = getErrorMessage(e);
          setFormError(msg);
          toast.error(msg);
        },
      },
    );
  };

  return (
    <BottomSheet
      visible={visible}
      fixedHeight
      title="Thêm kết quả test kích thích"
      onClose={handleClose}
      footer={
        <View className="flex-row items-stretch gap-2">
          <Button
            title="Hủy"
            size="sm"
            variant="outline"
            className="min-w-0 flex-1 self-stretch"
            onPress={handleClose}
          />
          <Button
            title="Lưu kết quả"
            size="sm"
            className="min-w-0 flex-1 self-stretch"
            disabled={!testTypeId || !result || (isOtherCause && !otherTrigger.trim())}
            loading={mutations.addStimResult.isPending}
            onPress={handleSave}
          />
        </View>
      }
    >
      <ScrollView
        className="flex-1"
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-3 pb-4"
      >
        {formError ? (
          <View className="rounded-input border border-danger/30 bg-danger-soft px-3 py-2">
            <Text variant="caption" tone="danger">
              {formError}
            </Text>
          </View>
        ) : null}

        <SelectField
          label="Loại test kích thích"
          required
          placeholder="Chọn loại test"
          options={testTypes.map((t) => ({
            value: t.test_type_id,
            label: t.test_type_name,
            description:
              [t.procedure_method, t.standard_duration].filter(Boolean).join(' · ') || undefined,
          }))}
          value={testTypeId}
          onChange={(value) => {
            setTestTypeId(value);
            setOtherTrigger('');
            setThreshold('');
            setUnit('');
          }}
        />
        {testTypesQuery.isError ? <ErrorState onRetry={() => void testTypesQuery.refetch()} /> : null}

        {selectedType && (selectedType.procedure_method || selectedType.standard_duration) ? (
          <View className="gap-1 rounded-input border border-border bg-bg p-3">
            {selectedType.procedure_method ? (
              <Text variant="caption" tone="muted">
                Phương pháp: {selectedType.procedure_method}
              </Text>
            ) : null}
            {selectedType.standard_duration ? (
              <Text variant="caption" tone="muted">
                Thời gian chuẩn: {selectedType.standard_duration}
              </Text>
            ) : null}
          </View>
        ) : null}

        {isOtherCause ? (
          <TextField
            required
            label="Tác nhân khác"
            placeholder="Nhập tác nhân nghi ngờ..."
            value={otherTrigger}
            onChange={setOtherTrigger}
          />
        ) : null}

        <ClinicalRadioChips
          label="Kết quả *"
          value={result}
          allowDeselect={false}
          onChange={setResult}
          options={[
            { value: 'Duong tinh', label: 'Dương tính (+)' },
            { value: 'Am tinh', label: 'Âm tính (−)' },
          ]}
        />

        <View className="flex-row gap-2.5">
          <View className="min-w-0 flex-1">
            <TextField
              label="Ngưỡng / khoảng"
              placeholder="VD: 16, 4–27"
              value={threshold}
              onChange={setThreshold}
            />
          </View>
          <View className="min-w-0 flex-1">
            <TextField
              label="Đơn vị"
              placeholder="°C, mm, g..."
              value={unit}
              onChange={setUnit}
            />
          </View>
        </View>

        <View className="flex-row gap-2">
          <View className="min-w-0 flex-1">
            <UnitNumberInput label="Ngứa (0–10)" min={0} max={10} value={itchNrs} onChange={setItchNrs} />
          </View>
          <View className="min-w-0 flex-1">
            <UnitNumberInput label="Đau (0–10)" min={0} max={10} value={painNrs} onChange={setPainNrs} />
          </View>
          <View className="min-w-0 flex-1">
            <UnitNumberInput label="Rát (0–10)" min={0} max={10} value={burnNrs} onChange={setBurnNrs} />
          </View>
        </View>
      </ScrollView>
    </BottomSheet>
  );
}
