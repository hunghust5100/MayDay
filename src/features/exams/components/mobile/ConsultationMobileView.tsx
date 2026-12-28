import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  ListChecks,
  Save,
} from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { useSession } from '@/core/auth';
import type { MedicalRecord } from '@/features/medical-records';
import { usePatientDetail } from '@/features/patients';
import { usePrescriptions, useStopInstructions } from '@/features/prescriptions';
import { genderLabel } from '@/shared/constants';
import { useUnsavedChangesGuard } from '@/shared/hooks';
import {
  AppHeader,
  Avatar,
  Badge,
  BottomSheet,
  Button,
  ConfirmDialog,
  Icon,
  Screen,
  Text,
  toast,
} from '@/shared/ui';
import { cn, formatDate } from '@/shared/utils';

import { readScores, saveSection } from '../../api/consultation';
import { diagnosisLabels, sections, visibleValues, type Values } from '../../clinical/sections';
import { useExamsList, useStimulationSession } from '../../hooks/useExams';
import type { ExamItem } from '../../types';
import {
  ClinicalSeverityPill,
  interpretUas7,
  interpretUct,
  LAB_REFERENCE_RANGES,
} from '../web/ClinicalWebPrimitives';
import type { ClinicalStepId, ClinicalStepMeta } from '../web/ConsultationTabClinical';
import type { ConsultationDraft } from '../web/DoctorConsultationWebView';
import { ConsultationMobileClinicalTab } from './ConsultationMobileClinicalTab';
import {
  ConsultationMobileAdminTab,
  ConsultationMobileFollowUpTab,
  ConsultationMobileMediaTab,
} from './ConsultationMobileTabs';

type MainTab = 'A' | 'B' | 'C' | 'D';

const MAIN_TABS: { id: MainTab; label: string }[] = [
  { id: 'A', label: 'Hành chính' },
  { id: 'B', label: 'Chuyên môn' },
  { id: 'C', label: 'Tái khám' },
  { id: 'D', label: 'Ảnh' },
];

function calcAge(birthDate?: string | null, yearOfBirth?: number | null): number | null {
  const now = new Date();
  if (birthDate) {
    const d = new Date(birthDate);
    if (!Number.isNaN(d.getTime())) {
      let a = now.getFullYear() - d.getFullYear();
      const m = now.getMonth() - d.getMonth();
      if (m < 0 || (m === 0 && now.getDate() < d.getDate())) a -= 1;
      return a;
    }
  }
  if (yearOfBirth != null) return now.getFullYear() - yearOfBirth;
  return null;
}

function buildStepSections(step: ClinicalStepId, isChronic: boolean): string[] {
  switch (step) {
    case 's1':
      return ['visit'];
    case 's21':
      return ['record', 'diagnosis'];
    case 's22':
      return ['findings', 'activity'];
    case 's23':
      return ['findings'];
    case 's25':
      return ['proms'];
    case 's3':
      return isChronic ? ['episodes', 'history', 'record'] : ['allergy', 'infection', 'history', 'record'];
    case 's4':
      return isChronic ? ['visit', 'findings'] : ['visit', 'acute_findings'];
    case 's5':
      return ['labs'];
    case 's6':
      return isChronic ? ['diagnosis'] : ['acute_diagnosis'];
    case 's8':
    case 's9':
      return ['visit'];
    default:
      return [];
  }
}

/** Giao diện Khám lâm sàng chuyên khoa tối ưu cho Mobile Android (đồng bộ 100% logic Web). */
export function ConsultationMobileView({
  exam,
  record,
  initial,
  storageKey,
  editable,
  onWriteDraft,
  onBack,
  onOpenPatient,
  onOpenRecord,
  onOpenExam,
  onOpenFullMedia,
}: {
  exam: ExamItem;
  record: MedicalRecord;
  initial: ConsultationDraft;
  storageKey: string;
  editable: boolean;
  onWriteDraft: (key: string, draft: ConsultationDraft) => Promise<void>;
  onBack: () => void;
  onOpenPatient: (patientId: number) => void;
  onOpenRecord: (recordId: number) => void;
  onOpenExam: (examId: number) => void;
  onOpenFullMedia: () => void;
}) {
  const client = useQueryClient();
  const { user } = useSession();

  const id = exam.exam_id;
  const rid = exam.record_id;
  const isChronic = record.record_type === 'MAN';

  const patientQuery = usePatientDetail(record.patient_id);
  const visitsQuery = useExamsList(rid);
  const activityQuery = useQuery({
    queryKey: ['exams', 'clinical', id, 'activity'],
    enabled: isChronic,
    queryFn: ({ signal }) => readScores('activity', id, signal),
  });
  const promsQuery = useQuery({
    queryKey: ['exams', 'clinical', id, 'proms'],
    enabled: isChronic,
    queryFn: ({ signal }) => readScores('proms', id, signal),
  });
  const labsQuery = useQuery({
    queryKey: ['exams', 'clinical', id, 'labs'],
    queryFn: ({ signal }) => readScores('labs', id, signal),
  });
  const stimQuery = useStimulationSession(isChronic ? rid : undefined, id);
  const rxQuery = usePrescriptions(rid);
  const latestRx = rxQuery.data?.[0] ?? null;
  const stopQuery = useStopInstructions(latestRx?.id ?? null);

  const [activeTab, setActiveTab] = useState<MainTab>('B');
  const [activeStep, setActiveStep] = useState<ClinicalStepId>('s1');
  const [stepSheetOpen, setStepSheetOpen] = useState(false);
  const [draft, setDraft] = useState<ConsultationDraft>(initial);
  const [dirty, setDirty] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmAutoSum, setConfirmAutoSum] = useState(false);
  const [finishWarnings, setFinishWarnings] = useState<{ label: string; step: ClinicalStepId }[] | null>(
    null,
  );

  const { confirmDialog, guardAction } = useUnsavedChangesGuard(dirty);

  const sources = useMemo<Record<string, Record<string, unknown> | null | undefined>>(
    () => ({
      record,
      visit: exam,
      history: record.self_history,
      episodes: record.previous_episodes,
      diagnosis: record.diagnosis,
      acute_diagnosis: record.diagnosis,
      allergy: record.allergy_context,
      infection: record.infection_status,
      findings: exam.clinical_findings,
      acute_findings: exam.clinical_findings,
      activity: activityQuery.data,
      proms: promsQuery.data,
      labs: labsQuery.data,
    }),
    [activityQuery.data, exam, labsQuery.data, promsQuery.data, record],
  );

  const getValues = useCallback(
    (sectionName: string): Values => {
      const section = sections[sectionName];
      if (!section) return {};
      const src = sources[sectionName];
      const base: Values = {};
      for (const f of section.fields) {
        const value = src?.[f.source ?? f.key];
        if (value != null) base[f.key] = String(value);
      }
      return visibleValues(section, { ...base, ...draft[sectionName] });
    },
    [draft, sources],
  );

  const isSectionDirty = useCallback(
    (sectionName: string) => Boolean(draft[sectionName] && Object.keys(draft[sectionName]).length > 0),
    [draft],
  );

  const changeField = useCallback((sectionName: string, key: string, value: string) => {
    setDraft((prev) => ({
      ...prev,
      [sectionName]: { ...prev[sectionName], [key]: value },
    }));
    setDirty(true);
    setErrorMsg('');
  }, []);

  const saveMutation = useMutation({
    mutationFn: async (
      mode: { kind: 'local' } | { kind: 'sections'; names: string[]; markCompleted?: boolean },
    ) => {
      if (mode.kind === 'local') {
        await onWriteDraft(storageKey, draft);
        client.setQueryData(['visit-draft', storageKey], draft);
        return { kind: 'local' as const };
      }
      if (!editable) throw new Error('Bệnh án hiện chỉ cho phép xem.');
      const nextDraft = { ...draft };
      for (const secName of mode.names) {
        let vals = getValues(secName);
        if (mode.markCompleted && secName === 'visit') {
          vals = { ...vals, status: 'completed' };
        }
        await saveSection(secName, id, rid, vals, sources[secName]);
        delete nextDraft[secName];
      }
      await Promise.all([
        client.invalidateQueries({ queryKey: ['exams'] }),
        client.invalidateQueries({ queryKey: ['medical-records'] }),
        client.invalidateQueries({ queryKey: ['patients', 'detail', record.patient_id] }),
        client.invalidateQueries({ queryKey: ['labs'] }),
      ]);
      setDraft(nextDraft);
      await onWriteDraft(storageKey, nextDraft);
      client.setQueryData(['visit-draft', storageKey], nextDraft);
      return { kind: 'server' as const, markCompleted: mode.markCompleted };
    },
    onSuccess: (res) => {
      setDirty(false);
      setErrorMsg('');
      toast.success(
        res.kind === 'local'
          ? 'Đã lưu nháp trên thiết bị.'
          : res.markCompleted
            ? 'Đã lưu và hoàn tất phiên khám.'
            : 'Đã lưu dữ liệu vào hồ sơ.',
      );
    },
    onError: (e) => {
      const msg = e instanceof Error ? e.message : getErrorMessage(e);
      setErrorMsg(msg);
      toast.error(msg);
    },
    meta: { silent: true },
  });

  const diagVals = getValues('diagnosis');
  const acuteDiagVals = getValues('acute_diagnosis');
  const activityVals = getValues('activity');
  const promsVals = getValues('proms');
  const findingsVals = getValues('findings');
  const visitVals = getValues('visit');
  const recVals = getValues('record');
  const labsVals = getValues('labs');

  const manifestation = diagVals.bieu_hien_qua_trinh_benh;
  const skipWheal = isChronic && manifestation === 'Chi phu mach';
  const skipAngio = isChronic && manifestation === 'Chi san phu';

  const countSectionFill = useCallback(
    (secNames: string[]) => {
      let filled = 0;
      let total = 0;
      for (const sn of secNames) {
        const sec = sections[sn];
        if (!sec) continue;
        const vals = getValues(sn);
        for (const f of sec.fields) {
          if (f.when && !f.when(vals)) continue;
          total += 1;
          if (vals[f.key]?.trim()) filled += 1;
        }
      }
      return { filled, total };
    },
    [getValues],
  );

  const steps = useMemo<readonly ClinicalStepMeta[]>(() => {
    const raw: Omit<ClinicalStepMeta, 'dirty' | 'filled' | 'total'>[] = isChronic
      ? [
          { id: 's1', no: '1', title: 'Phần lưu trữ', primarySection: 'visit' },
          { id: 's21', no: '2.1', title: 'Diễn biến & biểu hiện', primarySection: 'diagnosis' },
          {
            id: 's22',
            no: '2.2',
            title: 'Sẩn phù & UAS7',
            indented: true,
            primarySection: 'activity',
            skipped: skipWheal,
            skipReason: 'Bệnh nhân chỉ có biểu hiện phù mạch ở Mục 2.1.',
          },
          {
            id: 's23',
            no: '2.3',
            title: 'Phù mạch & AAS7',
            indented: true,
            primarySection: 'findings',
            skipped: skipAngio,
            skipReason: 'Bệnh nhân chỉ có biểu hiện sẩn phù ở Mục 2.1.',
          },
          { id: 's24', no: '2.4', title: 'Test kích thích CIndU', indented: true },
          { id: 's25', no: '2.5', title: 'Điểm thang đo (PROMs)', indented: true, primarySection: 'proms' },
          { id: 's3', no: '3', title: 'Bệnh sử & tiền sử', primarySection: 'history' },
          { id: 's4', no: '4', title: 'Khám thực thể & Sinh hiệu', primarySection: 'findings' },
          { id: 's5', no: '5', title: 'Cận lâm sàng (5.1 & 5.2)', primarySection: 'labs' },
          { id: 's6', no: '6', title: 'Chẩn đoán xác định', primarySection: 'diagnosis' },
          { id: 's7', no: '7', title: 'Điều trị & Ngừng thuốc' },
          { id: 's8', no: '8', title: 'Hẹn khám lại', primarySection: 'visit' },
          { id: 's9', no: '9', title: 'Tóm tắt & Kết thúc', primarySection: 'visit' },
        ]
      : [
          { id: 's1', no: '1', title: 'Phần lưu trữ', primarySection: 'visit' },
          { id: 's3', no: '2', title: 'Bệnh sử, Dị ứng & Nhiễm trùng', primarySection: 'history' },
          { id: 's4', no: '3', title: 'Khám thực thể cấp & Sinh hiệu', primarySection: 'acute_findings' },
          { id: 's5', no: '4', title: 'Cận lâm sàng', primarySection: 'labs' },
          { id: 's6', no: '5', title: 'Chẩn đoán cấp tính', primarySection: 'acute_diagnosis' },
          { id: 's7', no: '6', title: 'Điều trị & Ngừng thuốc' },
          { id: 's8', no: '7', title: 'Hẹn khám lại', primarySection: 'visit' },
          { id: 's9', no: '8', title: 'Tóm tắt & Kết thúc', primarySection: 'visit' },
        ];

    return raw.map((s) => {
      const secNames = buildStepSections(s.id, isChronic);
      const anyDirty = secNames.some((sn) => isSectionDirty(sn));
      const { filled, total } =
        s.id === 's24'
          ? { filled: stimQuery.data?.results?.length ?? 0, total: stimQuery.data?.results?.length ?? 0 }
          : s.id === 's7'
            ? { filled: rxQuery.data?.length ?? 0, total: rxQuery.data?.length ?? 0 }
            : countSectionFill(secNames);
      return { ...s, dirty: anyDirty, filled, total };
    });
  }, [
    countSectionFill,
    isChronic,
    isSectionDirty,
    rxQuery.data?.length,
    skipAngio,
    skipWheal,
    stimQuery.data?.results?.length,
  ]);

  const currentMeta = steps.find((s) => s.id === activeStep) ?? steps[0];

  const overallPercent = useMemo(() => {
    let f = 0;
    let t = 0;
    for (const s of steps) {
      if (s.skipped || !s.total) continue;
      f += s.filled ?? 0;
      t += s.total;
    }
    return t > 0 ? Math.round((f / t) * 100) : 0;
  }, [steps]);

  const stepTarget = useCallback(
    (dir: -1 | 1): ClinicalStepMeta | null => {
      const idx = steps.findIndex((s) => s.id === activeStep);
      let next = idx + dir;
      while (next >= 0 && next < steps.length && steps[next].skipped) {
        next += dir;
      }
      return steps[next] ?? null;
    },
    [activeStep, steps],
  );
  const prevStepMeta = stepTarget(-1);
  const nextStepMeta = stepTarget(1);

  const p = patientQuery.data;
  const patientName = p?.full_name || record.patient_name || `Bệnh nhân #${record.patient_id}`;
  const age = calcAge(p?.birth_date, p?.year_of_birth);
  const doctorName = exam.doctor?.doctor_name || exam.doctor?.full_name || user?.full_name || 'Bác sĩ';

  const classificationLabel = useMemo(() => {
    if (!isChronic) {
      const tags = [
        acuteDiagVals.cd_soc_phan_ve === 'true' ? 'Sốc phản vệ' : null,
        acuteDiagVals.cd_phan_ve === 'true' ? 'Phản vệ' : null,
        acuteDiagVals.cd_may_day_cap_nang === 'true' ? 'Cấp nặng' : null,
        acuteDiagVals.cd_may_day_cap_thong_thuong === 'true' ? 'Cấp thông thường' : null,
      ].filter(Boolean);
      return tags.length > 0 ? tags.join(' · ') : 'Mày đay cấp';
    }
    const primary = diagVals.chan_doan_chinh;
    if (!primary) return 'Mày đay mạn';
    const base = diagnosisLabels[primary] ?? primary;
    return primary.includes('CSU') && diagVals.phan_nhom_csu ? `${base} · ${diagVals.phan_nhom_csu}` : base;
  }, [acuteDiagVals, diagVals, isChronic]);

  const liveUas7 = useMemo(() => {
    for (const k of ['without_medication', 'with_regular_medication', 'with_irregular_medication']) {
      const h = activityVals[`hss7_wheal_${k}`];
      const i = activityVals[`iss7_itch_${k}`];
      if (h && i && /^\d+$/.test(h) && /^\d+$/.test(i)) {
        const sum = Number(h) + Number(i);
        if (sum <= 42) return sum;
      }
    }
    return null;
  }, [activityVals]);

  const liveUct = promsVals.uct_score && /^\d+$/.test(promsVals.uct_score) ? Number(promsVals.uct_score) : null;
  const liveAas7 =
    findingsVals.diem_aas7 && /^\d+$/.test(findingsVals.diem_aas7) ? Number(findingsVals.diem_aas7) : null;
  const uasInterp = interpretUas7(liveUas7);
  const uctInterp = interpretUct(liveUct);

  const positiveStimTests = useMemo(
    () =>
      (stimQuery.data?.results ?? [])
        .filter((r) => r.result === 'Duong tinh')
        .map((r) => r.test_type_name || r.other_trigger_name || `Test #${r.test_type_id}`),
    [stimQuery.data?.results],
  );

  const hasStopInstructions = Boolean(
    (stopQuery.data?.instructions?.length ?? 0) > 0 || latestRx?.medications_to_stop_before_follow_up,
  );

  const buildAutoSummary = () => {
    const parts: string[] = [];
    const genderTxt = genderLabel(p?.gender)?.toLowerCase() ?? '';
    const head = [
      `BN${genderTxt ? ` ${genderTxt}` : ''}${age != null ? ` ${age} tuổi` : ''}`,
      recVals.thoi_gian_khoi_phat_tuan ? `khởi phát ${recVals.thoi_gian_khoi_phat_tuan} tuần` : null,
      isChronic && diagVals.bieu_hien_qua_trinh_benh
        ? `biểu hiện ${
            diagVals.bieu_hien_qua_trinh_benh === 'Chi san phu'
              ? 'chỉ sẩn phù'
              : diagVals.bieu_hien_qua_trinh_benh === 'Chi phu mach'
                ? 'chỉ phù mạch'
                : 'sẩn phù + phù mạch'
          }`
        : null,
    ]
      .filter(Boolean)
      .join(', ');
    if (head) parts.push(`${head}.`);

    const scoreParts = [
      liveUas7 != null ? `UAS7 ${liveUas7}/42` : null,
      liveUct != null ? `UCT ${liveUct}/16` : null,
      liveAas7 != null ? `AAS7 ${liveAas7}/105` : null,
      promsVals.aect_score ? `AECT ${promsVals.aect_score}/16` : null,
      promsVals.dlqi_score ? `DLQI ${promsVals.dlqi_score}/30` : null,
    ].filter(Boolean);
    if (scoreParts.length) parts.push(`Điểm thang đo: ${scoreParts.join('; ')}.`);
    if (positiveStimTests.length) parts.push(`Test kích thích dương tính: ${positiveStimTests.join(', ')}.`);

    const labHighlights: string[] = [];
    if (labsVals.autologous_serum_skin_test_result) {
      labHighlights.push(
        `ASST ${labsVals.autologous_serum_skin_test_result === 'Duong tinh' ? 'dương tính' : labsVals.autologous_serum_skin_test_result === 'Am tinh' ? 'âm tính' : 'chưa làm'}`,
      );
    }
    for (const [k, range] of Object.entries(LAB_REFERENCE_RANGES)) {
      const raw = labsVals[k]?.trim().replace(',', '.');
      const v = raw ? Number(raw) : NaN;
      if (Number.isFinite(v) && (v < range.lo || v > range.hi)) {
        labHighlights.push(`${k.toUpperCase()} ${v} ${range.unit} (${v > range.hi ? '↑' : '↓'})`);
      }
    }
    if (labHighlights.length) parts.push(`CLS nổi bật: ${labHighlights.join(', ')}.`);
    if (classificationLabel) parts.push(`Chẩn đoán: ${classificationLabel}.`);
    if (latestRx && latestRx.items.length > 0) {
      parts.push(
        `Điều trị: ${latestRx.items.map((it) => `${it.medicine_name}${it.dosage ? ` (${it.dosage})` : ''}`).join('; ')}.`,
      );
    }
    if (visitVals.follow_up_date) {
      parts.push(`Hẹn tái khám ${formatDate(visitVals.follow_up_date)}.`);
    }
    return parts.join(' ');
  };

  const activeStepSections = useMemo(
    () =>
      activeTab === 'A'
        ? ['record', ...(isChronic ? ['findings'] : [])]
        : activeTab === 'B'
          ? buildStepSections(activeStep, isChronic)
          : [],
    [activeStep, activeTab, isChronic],
  );
  const dirtyActiveSections = activeStepSections.filter((s) => isSectionDirty(s));
  const busy = saveMutation.isPending;

  const openFinishSheet = () => {
    const warnings: { label: string; step: ClinicalStepId }[] = [];
    if (isChronic && !diagVals.chan_doan_chinh) {
      warnings.push({ label: 'Chưa chọn Chẩn đoán xác định (Mục 6)', step: 's6' });
    }
    if (!visitVals.follow_up_date) {
      warnings.push({ label: 'Chưa đặt ngày hẹn tái khám (Mục 8)', step: 's8' });
    }
    setFinishWarnings(warnings);
  };

  const confirmFinish = () => {
    const allDirty = Object.keys(draft).filter((k) => Object.keys(draft[k] ?? {}).length > 0);
    const toSave = Array.from(new Set([...allDirty, 'visit']));
    setFinishWarnings(null);
    saveMutation.mutate({ kind: 'sections', names: toSave, markCompleted: true });
  };

  const footer = editable ? (
    activeTab === 'B' ? (
      <View className="flex-row items-center gap-1.5">
        <Button
          title=""
          accessibilityLabel="Bước trước"
          size="sm"
          variant="outline"
          leftIcon={ChevronLeft}
          disabled={!prevStepMeta || busy}
          onPress={() => prevStepMeta && setActiveStep(prevStepMeta.id)}
          className="px-2.5"
        />
        <Button
          title="Nháp"
          size="sm"
          variant="soft"
          leftIcon={Save}
          disabled={!dirty || busy}
          loading={busy}
          onPress={() => saveMutation.mutate({ kind: 'local' })}
        />
        <View className="min-w-0 flex-1">
          {activeStep === 's9' ? (
            <Button
              title="Hoàn tất khám"
              size="sm"
              leftIcon={Check}
              fullWidth
              disabled={busy}
              loading={busy}
              onPress={openFinishSheet}
            />
          ) : dirtyActiveSections.length > 0 ? (
            <Button
              title={`Lưu mục ${currentMeta.no}`}
              size="sm"
              leftIcon={Save}
              fullWidth
              disabled={busy}
              loading={busy}
              onPress={() => saveMutation.mutate({ kind: 'sections', names: dirtyActiveSections })}
            />
          ) : (
            <Button
              title="Hoàn tất"
              size="sm"
              variant="soft"
              leftIcon={Check}
              fullWidth
              disabled={busy}
              onPress={openFinishSheet}
            />
          )}
        </View>
        <Button
          title=""
          accessibilityLabel="Bước tiếp"
          size="sm"
          variant="outline"
          leftIcon={ChevronRight}
          disabled={!nextStepMeta || busy}
          onPress={() => nextStepMeta && setActiveStep(nextStepMeta.id)}
          className="px-2.5"
        />
      </View>
    ) : activeTab === 'A' ? (
      <View className="flex-row items-stretch gap-2">
        <Button
          title="Lưu nháp"
          size="sm"
          variant="soft"
          className="min-w-0 flex-1 self-stretch"
          disabled={!dirty || busy}
          onPress={() => saveMutation.mutate({ kind: 'local' })}
        />
        <Button
          title="Lưu hành chính"
          size="sm"
          className="min-w-0 flex-1 self-stretch"
          disabled={dirtyActiveSections.length === 0 || busy}
          loading={busy}
          onPress={() => saveMutation.mutate({ kind: 'sections', names: dirtyActiveSections })}
        />
      </View>
    ) : undefined
  ) : undefined;

  return (
    <Screen
      header={
        <AppHeader
          title={`Lần khám #${exam.visit_number ?? id}`}
          onBack={() => guardAction(onBack)}
          right={
            <Badge
              label={exam.status === 'completed' ? 'Hoàn tất' : 'Đang khám'}
              tone={exam.status === 'completed' ? 'success' : 'warning'}
              dot={false}
            />
          }
        />
      }
      footer={footer}
    >
      <View className="gap-3 pb-4">
        {/* Patient Banner + Live Clinical Pills */}
        <View className="gap-2.5 rounded-card border border-border bg-surface p-3.5">
          <View className="flex-row items-center gap-3">
            <Avatar name={patientName} size="md" />
            <View className="min-w-0 flex-1">
              <Text variant="h3" numberOfLines={1}>
                {patientName}
              </Text>
              <Text variant="caption" tone="muted" numberOfLines={1}>
                {[
                  `HS #${rid}`,
                  genderLabel(p?.gender),
                  age != null ? `${age} tuổi` : null,
                  exam.exam_date ? formatDate(exam.exam_date) : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </View>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="flex-row items-center gap-1.5"
          >
            <ClinicalSeverityPill label={classificationLabel} tone="primary" />
            {liveUas7 != null ? (
              <ClinicalSeverityPill
                label={`UAS7 ${liveUas7}/42`}
                tone={uasInterp?.tone ?? 'info'}
              />
            ) : null}
            {liveUct != null ? (
              <ClinicalSeverityPill
                label={`UCT ${liveUct}/16`}
                tone={uctInterp?.tone ?? 'info'}
              />
            ) : null}
            {liveAas7 != null ? (
              <ClinicalSeverityPill label={`AAS7 ${liveAas7}/105`} tone="info" />
            ) : null}
            {dirty ? <ClinicalSeverityPill label="Chưa lưu" tone="warning" /> : null}
          </ScrollView>
        </View>

        {/* 1-row 4-Tab Bar */}
        <View className="flex-row rounded-input border border-border bg-surface p-1">
          {MAIN_TABS.map((t) => {
            const active = activeTab === t.id;
            return (
              <Pressable
                key={t.id}
                onPress={() => {
                  setActiveTab(t.id);
                  setErrorMsg('');
                }}
                className={cn(
                  'min-w-0 flex-1 items-center justify-center rounded-[9px] py-2',
                  active ? 'bg-primary' : 'bg-transparent',
                )}
              >
                <Text
                  variant="caption"
                  weight="semibold"
                  numberOfLines={1}
                  className={active ? 'text-on-primary' : 'text-muted'}
                >
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {errorMsg ? (
          <View className="rounded-input border border-danger/30 bg-danger-soft px-3 py-2">
            <Text variant="caption" tone="danger">
              {errorMsg}
            </Text>
          </View>
        ) : null}

        {/* Step selector bar for Tab B */}
        {activeTab === 'B' ? (
          <Pressable
            onPress={() => setStepSheetOpen(true)}
            className="flex-row items-center justify-between gap-2 rounded-card border border-primary/25 bg-primary-soft/50 px-3.5 py-2.5"
          >
            <View className="min-w-0 flex-1 flex-row items-center gap-2">
              <View className="rounded-lg bg-primary px-2 py-0.5">
                <Text className="font-sans-bold text-xs text-on-primary">{currentMeta.no}</Text>
              </View>
              <Text variant="label" weight="semibold" numberOfLines={1} className="min-w-0 flex-1">
                {currentMeta.title}
              </Text>
            </View>
            <View className="flex-row items-center gap-1.5">
              <Badge label={`${overallPercent}%`} tone="primary" dot={false} />
              <Icon as={ListChecks} size={17} color="primary" />
            </View>
          </Pressable>
        ) : null}

        {activeTab === 'A' ? (
          <ConsultationMobileAdminTab
            record={record}
            exam={exam}
            patient={p}
            patientLoading={patientQuery.isLoading}
            patientError={patientQuery.error}
            onRetryPatient={() => void patientQuery.refetch()}
            editable={editable}
            isChronic={isChronic}
            recordValues={recVals}
            findingsValues={findingsVals}
            onChangeRecord={(k, v) => changeField('record', k, v)}
            onChangeFindings={(k, v) => changeField('findings', k, v)}
            recordDirty={isSectionDirty('record')}
            findingsDirty={isSectionDirty('findings')}
            saving={busy}
            onSaveRecord={() => saveMutation.mutate({ kind: 'sections', names: ['record'] })}
            onSaveFindings={() => saveMutation.mutate({ kind: 'sections', names: ['findings'] })}
            onOpenPatient={() => guardAction(() => onOpenPatient(record.patient_id))}
            onOpenRecordDetail={() => guardAction(() => onOpenRecord(rid))}
          />
        ) : activeTab === 'B' ? (
          <ConsultationMobileClinicalTab
            record={record}
            exam={exam}
            doctorName={doctorName}
            isChronic={isChronic}
            editable={editable}
            saving={busy}
            activeStep={activeStep}
            currentMeta={currentMeta}
            onSelectStep={(s) => setActiveStep(s)}
            getValues={getValues}
            isSectionDirty={isSectionDirty}
            onChangeField={changeField}
            onSaveSection={(sec) => saveMutation.mutate({ kind: 'sections', names: [sec] })}
            remoteState={{
              activity: {
                isLoading: activityQuery.isLoading,
                isError: activityQuery.isError,
                error: activityQuery.error,
                refetch: () => void activityQuery.refetch(),
              },
              proms: {
                isLoading: promsQuery.isLoading,
                isError: promsQuery.isError,
                error: promsQuery.error,
                refetch: () => void promsQuery.refetch(),
                actLegacyScore: promsQuery.data?.act_legacy_score,
              },
              labs: {
                isLoading: labsQuery.isLoading,
                isError: labsQuery.isError,
                error: labsQuery.error,
                refetch: () => void labsQuery.refetch(),
              },
            }}
            positiveStimTests={positiveStimTests}
            hasStopInstructions={hasStopInstructions}
            onRequestAutoSummary={() => {
              if (visitVals.visit_summary?.trim()) setConfirmAutoSum(true);
              else changeField('visit', 'visit_summary', buildAutoSummary());
            }}
            onOpenRecordDetail={() => guardAction(() => onOpenRecord(rid))}
          />
        ) : activeTab === 'C' ? (
          <ConsultationMobileFollowUpTab
            exam={exam}
            record={record}
            isChronic={isChronic}
            editable={editable}
            visits={visitsQuery.data ?? []}
            visitsLoading={visitsQuery.isLoading}
            visitsError={visitsQuery.error}
            onRetryVisits={() => void visitsQuery.refetch()}
            followUpDate={visitVals.follow_up_date}
            hasStopInstructions={hasStopInstructions}
            onJumpStep={(step) => {
              setActiveStep(step);
              setActiveTab('B');
            }}
            onOpenExam={(nextId) => guardAction(() => onOpenExam(nextId))}
          />
        ) : (
          <ConsultationMobileMediaTab
            record={record}
            editable={editable}
            onOpenFullMedia={() => guardAction(onOpenFullMedia)}
          />
        )}
      </View>

      {/* BottomSheet chọn mục chuyên môn */}
      <BottomSheet
        visible={stepSheetOpen}
        fixedHeight
        title={`Chọn mục khám (${overallPercent}%)`}
        onClose={() => setStepSheetOpen(false)}
      >
        <ScrollView className="flex-1" contentContainerClassName="gap-1.5 pb-4">
          <View className="mb-2 h-2 w-full overflow-hidden rounded-full bg-surface-2">
            <View className="h-full rounded-full bg-primary" style={{ width: `${overallPercent}%` }} />
          </View>
          {steps.map((step) => {
            const active = step.id === activeStep;
            return (
              <Pressable
                key={step.id}
                onPress={() => {
                  setActiveStep(step.id);
                  setStepSheetOpen(false);
                }}
                className={cn(
                  'flex-row items-center justify-between gap-2 rounded-input border px-3 py-2.5',
                  step.indented && 'ml-3',
                  active
                    ? 'border-primary bg-primary-soft'
                    : 'border-border bg-surface',
                  step.skipped && 'opacity-50',
                )}
              >
                <View className="min-w-0 flex-1 flex-row items-center gap-2">
                  <View
                    className={cn(
                      'min-w-[28px] items-center rounded-md px-1.5 py-0.5',
                      active ? 'bg-primary' : 'bg-surface-2',
                    )}
                  >
                    <Text
                      className={cn(
                        'font-sans-bold text-xs',
                        active ? 'text-on-primary' : 'text-muted',
                      )}
                    >
                      {step.no}
                    </Text>
                  </View>
                  <Text
                    variant="caption"
                    weight={active ? 'bold' : 'medium'}
                    numberOfLines={1}
                    className="min-w-0 flex-1"
                  >
                    {step.title}
                  </Text>
                </View>
                <View className="flex-row items-center gap-1.5">
                  {step.dirty ? <View className="h-2 w-2 rounded-full bg-warning" /> : null}
                  {step.skipped ? (
                    <Text variant="tiny" tone="muted">
                      Bỏ qua
                    </Text>
                  ) : step.total ? (
                    <Text variant="tiny" tone="muted">
                      {step.filled}/{step.total}
                    </Text>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      </BottomSheet>

      {/* BottomSheet kiểm tra trước khi hoàn tất */}
      <BottomSheet
        visible={finishWarnings !== null}
        title="Xác nhận hoàn tất phiên khám"
        onClose={() => setFinishWarnings(null)}
        footer={
          <View className="flex-row items-stretch gap-2">
            <Button
              title="Quay lại"
              size="sm"
              variant="outline"
              className="min-w-0 flex-1 self-stretch"
              onPress={() => setFinishWarnings(null)}
            />
            <Button
              title="Hoàn tất khám"
              size="sm"
              leftIcon={Check}
              className="min-w-0 flex-1 self-stretch"
              loading={busy}
              onPress={confirmFinish}
            />
          </View>
        }
      >
        <View className="gap-3 pb-2">
          {finishWarnings && finishWarnings.length > 0 ? (
            <View className="gap-2">
              {finishWarnings.map((w) => (
                <Pressable
                  key={w.step}
                  onPress={() => {
                    setFinishWarnings(null);
                    setActiveStep(w.step);
                    setActiveTab('B');
                  }}
                  className="flex-row items-center gap-2 rounded-input border border-warning/30 bg-warning-soft px-3 py-2.5"
                >
                  <Icon as={AlertTriangle} size={16} color="warning" />
                  <Text variant="caption" className="min-w-0 flex-1 text-warning-strong">
                    {w.label}
                  </Text>
                  <Text variant="tiny" weight="semibold" tone="primary">
                    Điền ngay
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : (
            <Text variant="caption" tone="muted">
              Các mục chính đã đầy đủ. Toàn bộ thay đổi đang soạn sẽ được lưu lên máy chủ và đánh dấu phiên khám hoàn tất.
            </Text>
          )}
        </View>
      </BottomSheet>

      <ConfirmDialog
        visible={confirmAutoSum}
        title="Ghi đè tóm tắt buổi khám?"
        description="Nội dung tóm tắt hiện có sẽ được thay thế bằng bản tổng hợp tự động từ dữ liệu đã nhập."
        confirmLabel="Thay thế"
        cancelLabel="Giữ nguyên"
        onCancel={() => setConfirmAutoSum(false)}
        onConfirm={() => {
          setConfirmAutoSum(false);
          changeField('visit', 'visit_summary', buildAutoSummary());
        }}
      />

      {confirmDialog}
    </Screen>
  );
}
