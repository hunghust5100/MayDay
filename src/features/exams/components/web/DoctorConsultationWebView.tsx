import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Save,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, View, type ScrollViewInstance } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { useSession } from '@/core/auth';
import type { MedicalRecord } from '@/features/medical-records';
import { usePatientDetail } from '@/features/patients';
import { usePrescriptions, useStopInstructions } from '@/features/prescriptions';
import { genderLabel } from '@/shared/constants';
import { useUnsavedChangesGuard } from '@/shared/hooks';
import {
  Avatar,
  Button,
  ConfirmDialog,
  Text,
  WebModal,
  WebPageHeader,
  WebStickyActionBar,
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
} from './ClinicalWebPrimitives';
import { ConsultationTabAdmin } from './ConsultationTabAdmin';
import {
  ConsultationTabClinical,
  type ClinicalStepId,
  type ClinicalStepMeta,
} from './ConsultationTabClinical';
import { ConsultationTabFollowUp } from './ConsultationTabFollowUp';
import { ConsultationTabMedia } from './ConsultationTabMedia';

export type ConsultationDraft = Record<string, Values>;
type MainTab = 'A' | 'B' | 'C' | 'D';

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

export type DoctorConsultationWebViewProps = {
  exam: ExamItem;
  record: MedicalRecord;
  initial: ConsultationDraft;
  storageKey: string;
  editable: boolean;
  onWriteDraft: (key: string, draft: ConsultationDraft) => Promise<void>;
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigatePatients: () => void;
  onNavigateExams: () => void;
  onOpenPatient: (patientId: number) => void;
  onOpenRecord: (recordId: number) => void;
  onOpenExam: (examId: number) => void;
};

/**
 * Trạm khám lâm sàng Desktop Web cho Bác sĩ:
 * - Patient Header + Live Clinical Pills (Mã HS, Phân loại sống, UAS7, UCT, AAS7)
 * - 4 Tab chuẩn EMR: A. Hành chính & Tự khai · B. Chuyên môn (Stepper dọc) · C. Tái khám · D. Ảnh
 * - Sticky Action Bar: Lưu nháp (sessionStorage), Bước trước / Bước tiếp, Lưu mục hiện tại, Hoàn tất khám.
 */
export function DoctorConsultationWebView({
  exam,
  record,
  initial,
  storageKey,
  editable,
  onWriteDraft,
  onBack,
  onNavigateHome,
  onNavigatePatients,
  onNavigateExams,
  onOpenPatient,
  onOpenRecord,
  onOpenExam,
}: DoctorConsultationWebViewProps) {
  const client = useQueryClient();
  const { user } = useSession();
  const scrollRef = useRef<ScrollViewInstance>(null);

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
  const [draft, setDraft] = useState<ConsultationDraft>(initial);
  const [dirty, setDirty] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmAutoSum, setConfirmAutoSum] = useState(false);
  const [finishModal, setFinishModal] = useState<{
    warnings: { label: string; step: ClinicalStepId }[];
  } | null>(null);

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

  // Save draft or save one or multiple sections to server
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
      const now = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
      setSavedAt(now);
      setDirty(false);
      setErrorMsg('');
      toast.success(
        res.kind === 'local'
          ? `Đã lưu nháp cục bộ lúc ${now}.`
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

  // Manifestation controls skip state for 2.2 / 2.3 on MAN records
  const manifestation = diagVals.bieu_hien_qua_trinh_benh;
  const skipWheal = isChronic && manifestation === 'Chi phu mach';
  const skipAngio = isChronic && manifestation === 'Chi san phu';

  // Count filled vs total helper for stepper dots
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
          {
            id: 's21',
            no: '2.1',
            title: 'Diễn biến & biểu hiện',
            group: '2. Định hướng chẩn đoán',
            primarySection: 'diagnosis',
          },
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
          {
            id: 's25',
            no: '2.5',
            title: 'Điểm thang đo (PROMs)',
            indented: true,
            primarySection: 'proms',
          },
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
          ? {
              filled: stimQuery.data?.results?.length ?? 0,
              total: stimQuery.data?.results?.length ?? 0,
            }
          : s.id === 's7'
            ? {
                filled: rxQuery.data?.length ?? 0,
                total: rxQuery.data?.length ?? 0,
              }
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

  const { overallFilled, overallTotal, overallPercent } = useMemo(() => {
    let f = 0;
    let t = 0;
    for (const s of steps) {
      if (s.skipped || !s.total) continue;
      f += s.filled ?? 0;
      t += s.total;
    }
    return {
      overallFilled: f,
      overallTotal: t,
      overallPercent: t > 0 ? Math.round((f / t) * 100) : 0,
    };
  }, [steps]);

  const selectStep = useCallback((step: ClinicalStepId) => {
    setActiveStep(step);
    setActiveTab('B');
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, []);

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

  // Keyboard shortcuts on Desktop Web: Ctrl/Cmd+S -> Save Draft, Alt+ArrowLeft/Right -> Step Nav
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (editable && !saveMutation.isPending) {
          saveMutation.mutate({ kind: 'local' });
        }
        return;
      }
      if (e.altKey && activeTab === 'B' && e.key === 'ArrowRight' && nextStepMeta) {
        e.preventDefault();
        selectStep(nextStepMeta.id);
      } else if (e.altKey && activeTab === 'B' && e.key === 'ArrowLeft' && prevStepMeta) {
        e.preventDefault();
        selectStep(prevStepMeta.id);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [activeTab, editable, nextStepMeta, prevStepMeta, saveMutation, selectStep]);

  // Derived live header pills
  const p = patientQuery.data;
  const patientName = p?.full_name || record.patient_name || `Bệnh nhân #${record.patient_id}`;
  const age = calcAge(p?.birth_date, p?.year_of_birth);
  const doctorName =
    exam.doctor?.doctor_name || exam.doctor?.full_name || user?.full_name || 'Bác sĩ';

  const classificationLabel = useMemo(() => {
    if (!isChronic) {
      const tags = [
        acuteDiagVals.cd_soc_phan_ve === 'true' ? 'Sốc phản vệ' : null,
        acuteDiagVals.cd_phan_ve === 'true' ? 'Phản vệ' : null,
        acuteDiagVals.cd_may_day_cap_nang === 'true' ? 'Mày đay cấp nặng' : null,
        acuteDiagVals.cd_may_day_cap_thong_thuong === 'true' ? 'Mày đay cấp thông thường' : null,
      ].filter(Boolean);
      return tags.length > 0 ? tags.join(' · ') : null;
    }
    const primary = diagVals.chan_doan_chinh;
    if (!primary) return null;
    const base = diagnosisLabels[primary] ?? primary;
    if (primary.includes('CSU') && diagVals.phan_nhom_csu) {
      return `${base} · ${diagVals.phan_nhom_csu}`;
    }
    return base;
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

  const liveUct = promsVals.uct_score && /^\d+$/.test(promsVals.uct_score)
    ? Number(promsVals.uct_score)
    : null;
  const liveAas7 = findingsVals.diem_aas7 && /^\d+$/.test(findingsVals.diem_aas7)
    ? Number(findingsVals.diem_aas7)
    : null;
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
    (stopQuery.data?.instructions?.length ?? 0) > 0 ||
      latestRx?.medications_to_stop_before_follow_up,
  );

  // Auto-summary from 100% real data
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

    if (positiveStimTests.length) {
      parts.push(`Test kích thích dương tính: ${positiveStimTests.join(', ')}.`);
    }

    const labHighlights: string[] = [];
    if (labsVals.autologous_serum_skin_test_result) {
      labHighlights.push(
        `ASST ${labsVals.autologous_serum_skin_test_result === 'Duong tinh' ? 'dương tính' : labsVals.autologous_serum_skin_test_result === 'Am tinh' ? 'âm tính' : 'chưa làm'}${
          labsVals.asst_wheal_diameter_mm ? ` (${labsVals.asst_wheal_diameter_mm} mm)` : ''
        }`,
      );
    }
    for (const [k, range] of Object.entries(LAB_REFERENCE_RANGES)) {
      const raw = labsVals[k]?.trim().replace(',', '.');
      const v = raw ? Number(raw) : NaN;
      if (Number.isFinite(v) && (v < range.lo || v > range.hi)) {
        labHighlights.push(`${k.toUpperCase()} ${v} ${range.unit} (${v > range.hi ? '↑' : '↓'})`);
      }
    }
    if (labHighlights.length) parts.push(`Cận lâm sàng nổi bật: ${labHighlights.join(', ')}.`);

    if (classificationLabel) parts.push(`Chẩn đoán: ${classificationLabel}.`);

    if (latestRx && latestRx.items.length > 0) {
      parts.push(
        `Điều trị: ${latestRx.items.map((it) => `${it.medicine_name}${it.dosage ? ` (${it.dosage})` : ''}`).join('; ')}.`,
      );
    }

    if (visitVals.follow_up_date) {
      parts.push(
        `Hẹn tái khám ${formatDate(visitVals.follow_up_date)}${hasStopInstructions ? ' (có hướng dẫn ngừng thuốc trước tái khám)' : ''}.`,
      );
    }

    return parts.join(' ');
  };

  const handleRequestAutoSummary = () => {
    if (visitVals.visit_summary?.trim()) {
      setConfirmAutoSum(true);
    } else {
      changeField('visit', 'visit_summary', buildAutoSummary());
    }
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
  const pendingDraftCount = Object.keys(draft).filter((k) => Object.keys(draft[k] ?? {}).length > 0).length;

  const handleOpenFinish = () => {
    const warnings: { label: string; step: ClinicalStepId }[] = [];
    if (isChronic && !diagVals.chan_doan_chinh) {
      warnings.push({ label: 'Chưa chọn Chẩn đoán xác định (Mục 6)', step: 's6' });
    }
    if (!visitVals.follow_up_date) {
      warnings.push({ label: 'Chưa đặt ngày hẹn tái khám (Mục 8)', step: 's8' });
    }
    setFinishModal({ warnings });
  };

  const handleConfirmFinish = () => {
    const allDirtySections = Object.keys(draft).filter(
      (k) => Object.keys(draft[k] ?? {}).length > 0,
    );
    const toSave = Array.from(new Set([...allDirtySections, 'visit']));
    setFinishModal(null);
    saveMutation.mutate({ kind: 'sections', names: toSave, markCompleted: true });
  };

  const busy = saveMutation.isPending;

  return (
    <View className="flex-1 bg-bg">
      {/* Header cố định phía trên: Breadcrumbs + Patient Header + 4 Tab A/B/C/D */}
      <View className="border-b border-border bg-surface px-8 pt-4 xl:px-10">
        <View className="mx-auto w-full max-w-[1360px]">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Tổng quan', onPress: () => guardAction(onNavigateHome) },
              { label: 'Bệnh nhân', onPress: () => guardAction(onNavigatePatients) },
              { label: patientName, onPress: () => guardAction(() => onOpenPatient(record.patient_id)) },
              { label: `Lần khám #${exam.visit_number ?? id}` },
            ]}
            title=""
            actions={
              <Button
                title="Quay lại"
                size="sm"
                variant="outline"
                leftIcon={ArrowLeft}
                onPress={() => guardAction(onBack)}
              />
            }
            className="mb-2"
          />

          {/* Patient Summary Row + Live Clinical Pills */}
          <View className="flex-row flex-wrap items-center gap-3.5 pb-3">
            <Avatar name={patientName} size="md" />
            <View className="min-w-0">
              <Text variant="h2" numberOfLines={1}>
                {patientName}
              </Text>
              <Text variant="caption" tone="muted" numberOfLines={1}>
                {[
                  genderLabel(p?.gender),
                  age != null ? `${age} tuổi` : null,
                  p?.his_code ? `HIS ${p.his_code}` : `BN #${record.patient_id}`,
                  `Lần khám #${exam.visit_number ?? id}`,
                  exam.exam_date ? formatDate(exam.exam_date) : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </View>

            {/* Live Clinical Pills */}
            <View className="ml-auto flex-row flex-wrap items-center gap-2">
              <View className="flex-row items-center gap-1.5 rounded-full border border-border bg-bg px-3 py-1">
                <Text variant="tiny" tone="muted">
                  Mã HS
                </Text>
                <Text variant="caption" weight="bold">
                  #{rid}
                </Text>
              </View>

              <View
                className={cn(
                  'rounded-full border px-3 py-1',
                  classificationLabel
                    ? 'border-primary/35 bg-primary-soft'
                    : 'border-dashed border-border bg-bg',
                )}
              >
                <Text
                  variant="caption"
                  weight={classificationLabel ? 'bold' : 'medium'}
                  tone={classificationLabel ? 'primary' : 'muted'}
                >
                  {classificationLabel ?? 'Chưa phân loại'}
                </Text>
              </View>

              {liveUas7 != null ? (
                <View className="flex-row items-center gap-1.5 rounded-full border border-border bg-bg px-3 py-1">
                  <Text variant="tiny" tone="muted">
                    UAS7
                  </Text>
                  <Text variant="caption" weight="bold">
                    {liveUas7}/42
                  </Text>
                  {uasInterp ? (
                    <ClinicalSeverityPill label={uasInterp.label} tone={uasInterp.tone} />
                  ) : null}
                </View>
              ) : null}

              {liveUct != null ? (
                <View className="flex-row items-center gap-1.5 rounded-full border border-border bg-bg px-3 py-1">
                  <Text variant="tiny" tone="muted">
                    UCT
                  </Text>
                  <Text variant="caption" weight="bold">
                    {liveUct}/16
                  </Text>
                  {uctInterp ? (
                    <ClinicalSeverityPill label={uctInterp.label} tone={uctInterp.tone} />
                  ) : null}
                </View>
              ) : null}

              {liveAas7 != null ? (
                <View className="flex-row items-center gap-1.5 rounded-full border border-border bg-bg px-3 py-1">
                  <Text variant="tiny" tone="muted">
                    AAS7
                  </Text>
                  <Text variant="caption" weight="bold">
                    {liveAas7}/105
                  </Text>
                </View>
              ) : null}
            </View>
          </View>

          {/* 4 Tab ngang chính A / B / C / D */}
          <View className="flex-row items-center gap-1">
            {(
              [
                { key: 'A', label: 'A. Hành chính & Tự khai' },
                { key: 'B', label: 'B. Chuyên môn', badge: `${overallPercent}%` },
                {
                  key: 'C',
                  label: 'C. Tái khám',
                  badge: visitsQuery.data?.length ? String(visitsQuery.data.length) : undefined,
                },
                { key: 'D', label: 'D. Ảnh' },
              ] as const
            ).map((t) => {
              const active = activeTab === t.key;
              return (
                <Pressable
                  key={t.key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    setActiveTab(t.key);
                    scrollRef.current?.scrollTo({ y: 0, animated: false });
                  }}
                  className={cn(
                    '-mb-[1px] flex-row items-center gap-2 border-b-[2.5px] px-4 py-2.5',
                    active ? 'border-primary' : 'border-transparent hover:border-border',
                  )}
                >
                  <Text
                    variant="caption"
                    weight={active ? 'bold' : 'semibold'}
                    tone={active ? 'primary' : 'muted'}
                  >
                    {t.label}
                  </Text>
                  {'badge' in t && t.badge ? (
                    <View
                      className={cn(
                        'rounded-full px-2 py-0.5',
                        active ? 'bg-primary-soft' : 'bg-surface-2',
                      )}
                    >
                      <Text
                        className={cn(
                          'font-sans-semibold text-[11px]',
                          active ? 'text-primary-strong' : 'text-muted',
                        )}
                      >
                        {t.badge}
                      </Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      {/* Nội dung cuộn của Tab đang mở */}
      <ScrollView
        ref={scrollRef}
        className="flex-1"
        contentContainerClassName="px-8 py-6 xl:px-10"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="mx-auto w-full max-w-[1360px] gap-4">
          {errorMsg ? (
            <View className="rounded-input border border-danger/45 bg-danger-soft px-4 py-3">
              <Text variant="caption" weight="semibold" tone="danger">
                {errorMsg}
              </Text>
            </View>
          ) : null}

          {activeTab === 'A' ? (
            <ConsultationTabAdmin
              record={record}
              exam={exam}
              visits={visitsQuery.data ?? []}
              patient={p}
              patientLoading={patientQuery.isLoading}
              patientError={patientQuery.error}
              onRetryPatient={() => void patientQuery.refetch()}
              editable={editable}
              recordValues={recVals}
              findingsValues={findingsVals}
              onChangeRecord={(k, v) => changeField('record', k, v)}
              onChangeFindings={(k, v) => changeField('findings', k, v)}
              recordDirty={isSectionDirty('record')}
              findingsDirty={isSectionDirty('findings')}
              saving={busy}
              onSaveRecord={() => saveMutation.mutate({ kind: 'sections', names: ['record'] })}
              onSaveFindings={() => saveMutation.mutate({ kind: 'sections', names: ['findings'] })}
              onOpenRecordDetail={() => guardAction(() => onOpenRecord(rid))}
            />
          ) : null}

          {activeTab === 'B' ? (
            <ConsultationTabClinical
              record={record}
              exam={exam}
              doctorName={doctorName}
              isChronic={isChronic}
              editable={editable}
              saving={busy}
              activeStep={activeStep}
              steps={steps}
              overallPercent={overallPercent}
              overallFilled={overallFilled}
              overallTotal={overallTotal}
              onSelectStep={selectStep}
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
              onRequestAutoSummary={handleRequestAutoSummary}
              onOpenRecordDetail={() => guardAction(() => onOpenRecord(rid))}
            />
          ) : null}

          {activeTab === 'C' ? (
            <ConsultationTabFollowUp
              recordId={rid}
              currentExam={exam}
              isChronic={isChronic}
              editable={editable}
              followUpDate={visitVals.follow_up_date ?? ''}
              visits={visitsQuery.data ?? []}
              visitsLoading={visitsQuery.isLoading}
              visitsError={visitsQuery.error}
              onRetryVisits={() => void visitsQuery.refetch()}
              onOpenExam={(nextExamId) => guardAction(() => onOpenExam(nextExamId))}
              onGoToScheduleStep={() => selectStep('s8')}
            />
          ) : null}

          {activeTab === 'D' ? (
            <ConsultationTabMedia recordId={rid} recordStatus={record.status} />
          ) : null}
        </View>
      </ScrollView>

      {/* Action Bar cố định dưới đáy */}
      <WebStickyActionBar
        mode="static"
        maxWidth={1360}
        statusText={
          !editable
            ? 'Bệnh án chỉ xem'
            : dirty
              ? `Có thay đổi chưa lưu (${pendingDraftCount} mục)`
              : pendingDraftCount > 0
                ? `${pendingDraftCount} mục đang lưu nháp${savedAt ? ` · ${savedAt}` : ''}`
                : savedAt
                  ? `Đã đồng bộ lúc ${savedAt}`
                  : 'Đã đồng bộ'
        }
        statusTone={
          !editable
            ? 'neutral'
            : dirty || pendingDraftCount > 0
              ? 'warning'
              : 'success'
        }
      >
        {activeTab === 'B' ? (
          <>
            <Button
              title="Bước trước"
              size="sm"
              variant="ghost"
              leftIcon={ChevronLeft}
              disabled={!prevStepMeta || busy}
              onPress={() => {
                if (prevStepMeta) selectStep(prevStepMeta.id);
              }}
            />
            <Button
              title={nextStepMeta ? `Tiếp: ${nextStepMeta.no} ${nextStepMeta.title}` : 'Về bước đầu'}
              size="sm"
              variant="soft"
              rightIcon={ChevronRight}
              disabled={busy}
              onPress={() => selectStep(nextStepMeta ? nextStepMeta.id : steps[0].id)}
            />
          </>
        ) : null}

        {editable ? (
          <>
            <Button
              title="Lưu nháp"
              size="sm"
              variant="outline"
              disabled={!dirty || busy}
              onPress={() => saveMutation.mutate({ kind: 'local' })}
            />
            {dirtyActiveSections.length > 0 ? (
              <Button
                title="Lưu mục này"
                size="sm"
                variant="soft"
                leftIcon={Save}
                loading={busy}
                onPress={() =>
                  saveMutation.mutate({ kind: 'sections', names: dirtyActiveSections })
                }
              />
            ) : null}
            <Button
              title="Hoàn tất khám"
              size="sm"
              leftIcon={Check}
              loading={busy}
              onPress={handleOpenFinish}
            />
          </>
        ) : (
          <Button
            title="Danh sách lần khám"
            size="sm"
            variant="outline"
            onPress={onNavigateExams}
          />
        )}
      </WebStickyActionBar>

      {/* Xác nhận ghi đè tóm tắt tự động */}
      <ConfirmDialog
        visible={confirmAutoSum}
        title="Ghi đè tóm tắt buổi khám?"
        description="Nội dung tóm tắt hiện tại sẽ được thay bằng bản tổng hợp từ dữ liệu đã nhập."
        confirmLabel="Ghi đè"
        onCancel={() => setConfirmAutoSum(false)}
        onConfirm={() => {
          changeField('visit', 'visit_summary', buildAutoSummary());
          setConfirmAutoSum(false);
        }}
      />

      {/* Modal kiểm tra trước khi hoàn tất phiên khám */}
      <WebModal
        visible={finishModal !== null}
        title={finishModal?.warnings.length ? 'Xác nhận hoàn tất phiên khám?' : 'Hoàn tất phiên khám?'}
        size="sm"
        onClose={() => setFinishModal(null)}
        footer={
          <>
            <Button
              title="Quay lại"
              size="sm"
              variant="outline"
              disabled={busy}
              onPress={() => setFinishModal(null)}
            />
            <Button
              title="Hoàn tất"
              size="sm"
              leftIcon={Check}
              loading={busy}
              onPress={handleConfirmFinish}
            />
          </>
        }
      >
        <View className="gap-3">
          {finishModal?.warnings.length ? (
            <View className="gap-2">
              {finishModal.warnings.map((w) => (
                <Pressable
                  key={w.step}
                  onPress={() => {
                    setFinishModal(null);
                    selectStep(w.step);
                  }}
                  className="rounded-input border border-warning/45 bg-warning-soft/50 px-3 py-2.5 hover:bg-warning-soft"
                >
                  <Text variant="caption" weight="semibold" className="text-warning-strong">
                    • {w.label} (nhấn để đi tới)
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : (
            <Text variant="caption" tone="muted">
              Toàn bộ các mục đang soạn nháp sẽ được lưu lên hồ sơ và chuyển phiên khám sang trạng thái Đã hoàn tất.
            </Text>
          )}
        </View>
      </WebModal>

      {confirmDialog}
    </View>
  );
}
