import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import {
  Activity,
  CalendarClock,
  Camera,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ClipboardCheck,
  CreditCard,
  FilePlus2,
  FlaskConical,
  Pill,
  Search,
  Stethoscope,
  UserRound,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { canEditClinicalRecord, isPatientUser, useSession } from '@/core/auth';
import {
  ClinicalForm,
  type ClinicalTemplate,
  type FormValues,
  useTemplate,
  validateForm,
} from '@/features/dynamic-form';
import { QuestionImageField, useRecordImages } from '@/features/media';
import { usePatientDetail } from '@/features/patients';
import { useOnline } from '@/core/providers';
import { SelectField, SwitchField, TextField } from '@/shared/form';
import { useLayoutMode, useUnsavedChangesGuard } from '@/shared/hooks';
import { colors } from '@/shared/theme';
import {
  AppHeader,
  Badge,
  BottomSheet,
  Button,
  Card,
  ConfirmDialog,
  Divider,
  ErrorState,
  Icon,
  InfoRow,
  ListItem,
  Screen,
  Spinner,
  StatusBadge,
  Text,
  toast,
} from '@/shared/ui';
import { canFill, serializeAnswers } from '@/shared/utils/clinical-form';
import { formatDate, formatDateTime, formatPhone, removeDiacritics, toApiDate } from '@/shared/utils';

import { saveRecordImages, visibleRecordImages } from '../api/record-media';
import { AdminRecordDetailWebFallback, AdminRecordDetailWebView } from '../components/web/AdminRecordDetailWebView';
import { PatientRecordDetailWebFallback, PatientRecordDetailWebView } from '../components/web/PatientRecordDetailWebView';
import { useRecord, useRecordMutations } from '../hooks/useRecords';
import { recordUpdateSchema } from '../schemas';
import type { MedicalRecord, RecordAnswer, RecordSummary } from '../types';

function toValues(answers: RecordAnswer[], template: ClinicalTemplate): FormValues {
  const values: FormValues = {};
  const allQuestions = template.sections.flatMap((s) => s.questions);
  for (const answer of answers) {
    const q = allQuestions.find((item) => item.question_id === answer.question_id);
    if (!q) continue;
    const raw = answer.answer_value ?? answer.answer_text ?? null;
    values[answer.question_id] = (
      typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? null : raw
    ) as FormValues[string];
  }
  return values;
}

function ActionLink({
  icon: LinkIcon,
  title,
  subtitle,
  onPress,
}: {
  icon: typeof Activity;
  title: string;
  subtitle?: string;
  onPress: () => void;
}) {
  return (
    <ListItem
      title={title}
      description={subtitle}
      leading={<Icon as={LinkIcon} size={18} color="primary" />}
      trailing={<Icon as={ChevronRight} size={18} color="subtle" />}
      chevron={false}
      onPress={onPress}
    />
  );
}

const CONTEXT_LABELS: Record<string, string> = {
  record_type: 'Loại bệnh án',
  primary_diagnosis: 'Chẩn đoán chính',
  csu_subtype: 'Phân nhóm CSU',
  disease_course_manifestation: 'Diễn tiến bệnh',
  suspected_trigger_group: 'Nhóm yếu tố nghi ngờ',
  suspected_trigger_name: 'Yếu tố nghi ngờ',
  atopic_history: 'Tiền sử cơ địa',
  atopic_dermatitis: 'Viêm da cơ địa',
  asthma: 'Hen phế quản',
  allergic_rhinitis: 'Viêm mũi dị ứng',
  allergy_history: 'Tiền sử dị ứng',
  drug_allergy: 'Dị ứng thuốc',
  food_allergy: 'Dị ứng thức ăn',
  anaphylaxis_history: 'Tiền sử phản vệ',
  suspected_food: 'Thức ăn nghi ngờ',
  food_history_details: 'Chi tiết dị ứng thức ăn',
  suspected_medication: 'Thuốc nghi ngờ',
  medication_history_details: 'Chi tiết dị ứng thuốc',
  suspected_insect: 'Côn trùng nghi ngờ',
  other_suspected_trigger: 'Yếu tố nghi ngờ khác',
  cough: 'Ho',
  sore_throat: 'Đau họng',
  sneezing: 'Hắt hơi',
  runny_nose: 'Chảy nước mũi',
  painful_urination: 'Tiểu buốt',
  burning_urination: 'Tiểu rắt',
  acne: 'Mụn nhọt',
  skin_abscess: 'Áp xe da',
  other_infection_details: 'Chi tiết nhiễm trùng khác',
  had_similar_previous_episodes: 'Đã từng bị đợt tương tự',
  age_at_onset: 'Tuổi khởi phát',
  previous_episode_count: 'Số đợt bệnh trước',
  episode_course: 'Diễn tiến đợt bệnh',
  wheal_manifestation: 'Biểu hiện sẩn phù',
  angioedema_manifestation: 'Biểu hiện phù mạch',
  other_manifestation_details: 'Biểu hiện khác',
  previous_hospitalization: 'Tiền sử nhập viện',
  hospitalization_count: 'Số lần nhập viện',
  previous_episode_course: 'Diễn tiến các đợt trước',
  hospitalized: 'Nhập viện',
  diagnosed_anaphylaxis: 'Phản vệ',
  diagnosed_anaphylactic_shock: 'Sốc phản vệ',
  diagnosed_severe_acute_urticaria: 'Mày đay cấp nặng',
  diagnosed_common_acute_urticaria: 'Mày đay cấp thông thường',
  dermographism: 'Chứng da vẽ nổi',
  cholinergic_urticaria: 'Mày đay cholinergic',
  cold_urticaria: 'Mày đay do lạnh',
};

const BHYT_OUTCOME_OPTIONS = [
  { value: 'Khoi benh', label: 'Khỏi bệnh' },
  { value: 'Do', label: 'Đỡ' },
  { value: 'Khong do', label: 'Không đỡ' },
  { value: 'Nang hon', label: 'Nặng hơn' },
  { value: 'Bien chung', label: 'Biến chứng' },
  { value: 'Chet', label: 'Tử vong' },
];

function ContextSummaryCard({
  title,
  data,
  onEdit,
  defaultOpen = false,
}: {
  title: string;
  data?: Record<string, unknown> | null;
  onEdit?: () => void;
  defaultOpen?: boolean;
}) {
  const entries = useMemo(() => {
    if (!data) return [];
    return Object.entries(data).filter(
      ([k, v]) =>
        k !== 'record_id' &&
        !k.endsWith('_id') &&
        v !== null &&
        v !== undefined &&
        v !== '',
    );
  }, [data]);
  const [open, setOpen] = useState(defaultOpen || (entries.length > 0 && entries.length <= 4));

  if (entries.length === 0 && !onEdit) return null;

  return (
    <Card className="gap-2">
      <View className="flex-row items-center justify-between gap-2">
        <Pressable
          onPress={() => setOpen((v) => !v)}
          className="min-w-0 flex-1 flex-row items-center gap-2 py-0.5"
        >
          <Text variant="h3" numberOfLines={1} className="shrink">
            {title}
          </Text>
          {entries.length > 0 ? (
            <Badge label={`${entries.length}`} tone="info" dot={false} />
          ) : null}
          <Icon as={open ? ChevronUp : ChevronDown} size={16} color="muted" />
        </Pressable>
        {onEdit ? (
          <Pressable onPress={onEdit} hitSlop={8}>
            <Text variant="caption" weight="semibold" tone="primary">
              Cập nhật
            </Text>
          </Pressable>
        ) : null}
      </View>
      {open ? (
        entries.length === 0 ? (
          <Text variant="caption" tone="muted">
            Chưa có dữ liệu.
          </Text>
        ) : (
          <View className="gap-1">
            {entries.map(([key, val], idx) => (
              <View key={key}>
                {idx > 0 && <Divider />}
                <InfoRow
                  label={CONTEXT_LABELS[key] ?? key}
                  value={typeof val === 'boolean' ? (val ? 'Có' : 'Không') : String(val)}
                  layout={String(val).length > 36 ? 'stacked' : 'inline'}
                />
              </View>
            ))}
          </View>
        )
      ) : null}
    </Card>
  );
}

function DetailBody({
  record,
  summary,
  answers,
  template,
}: {
  record: MedicalRecord;
  summary?: RecordSummary;
  answers: RecordAnswer[];
  template?: ClinicalTemplate;
}) {
  const { isDesktopWeb } = useLayoutMode();
  const router = useRouter();
  const online = useOnline();
  const { user } = useSession();
  const patient = isPatientUser(user);
  const doctor = !!(
    user &&
    canEditClinicalRecord(user.role_id, user.role_name) &&
    !['completed', 'cancelled'].includes(record.status) &&
    (!record.assigned_doctor_id || record.assigned_doctor_id === (user.person_id ?? user.user_id))
  );
  const actor = patient ? 'patient' : 'doctor';
  const mutations = useRecordMutations(record.medical_record_id);

  const initialValues = useMemo(
    () => (template ? toValues(answers, template) : {}),
    [answers, template],
  );
  const linkedImages = useRecordImages(answers);
  const [values, setValues] = useState<FormValues>(initialValues);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [images, setImages] = useState(linkedImages.images);
  const [insuranceOutcome, setInsuranceOutcome] = useState(record.insurance_treatment_outcome ?? '');
  const [confirm, setConfirm] = useState<'completed' | 'cancelled' | 'delete' | null>(null);
  const [templateSearch, setTemplateSearch] = useState('');
  const [bhytOpen, setBhytOpen] = useState(false);
  const [contextError, setContextError] = useState<string | null>(null);
  const patientDetailQuery = usePatientDetail(!patient ? record.patient_id : undefined);

  // Modals cập nhật bối cảnh & chẩn đoán (dành cho bác sĩ)
  const [editModal, setEditModal] = useState<
    'diagnosis' | 'self_history' | 'allergy' | 'infection' | 'previous_episodes' | null
  >(null);
  const [primaryDiag, setPrimaryDiag] = useState('');
  const [csuSubtype, setCsuSubtype] = useState('');
  const [suspectedTrigger, setSuspectedTrigger] = useState('');
  const [hospitalized, setHospitalized] = useState(false);
  const [atopicHistory, setAtopicHistory] = useState('');
  const [allergyHistory, setAllergyHistory] = useState('');

  // Allergy context state
  const [suspectedFood, setSuspectedFood] = useState('');
  const [suspectedMedication, setSuspectedMedication] = useState('');
  const [suspectedInsect, setSuspectedInsect] = useState('');
  const [otherTrigger, setOtherTrigger] = useState('');

  // Infection status state
  const [cough, setCough] = useState(false);
  const [soreThroat, setSoreThroat] = useState(false);
  const [sneezing, setSneezing] = useState(false);
  const [runnyNose, setRunnyNose] = useState(false);
  const [painfulUrination, setPainfulUrination] = useState(false);
  const [burningUrination, setBurningUrination] = useState(false);
  const [acne, setAcne] = useState(false);
  const [skinAbscess, setSkinAbscess] = useState(false);
  const [otherInfectionDetails, setOtherInfectionDetails] = useState('');

  // Previous episodes state
  const [hadSimilarEpisodes, setHadSimilarEpisodes] = useState(false);
  const [previousEpisodeCount, setPreviousEpisodeCount] = useState('');
  const [whealManifestation, setWhealManifestation] = useState(false);
  const [angioedemaManifestation, setAngioedemaManifestation] = useState(false);
  const [episodeCourse, setEpisodeCourse] = useState('');

  const openEditModal = (
    kind: 'diagnosis' | 'self_history' | 'allergy' | 'infection' | 'previous_episodes',
  ) => {
    if (kind === 'diagnosis') {
      setPrimaryDiag(String(record.diagnosis?.primary_diagnosis ?? record.initial_clinic_diagnosis ?? ''));
      setCsuSubtype(String(record.diagnosis?.csu_subtype ?? ''));
      setSuspectedTrigger(String(record.diagnosis?.suspected_trigger_name ?? ''));
      setHospitalized(Boolean(record.diagnosis?.hospitalized));
    } else if (kind === 'self_history') {
      setAtopicHistory(String(record.self_history?.atopic_history ?? ''));
      setAllergyHistory(String(record.self_history?.allergy_history ?? ''));
    } else if (kind === 'allergy') {
      setSuspectedFood(String(record.allergy_context?.suspected_food ?? ''));
      setSuspectedMedication(String(record.allergy_context?.suspected_medication ?? ''));
      setSuspectedInsect(String(record.allergy_context?.suspected_insect ?? ''));
      setOtherTrigger(String(record.allergy_context?.other_suspected_trigger ?? ''));
    } else if (kind === 'infection') {
      setCough(Boolean(record.infection_status?.cough));
      setSoreThroat(Boolean(record.infection_status?.sore_throat));
      setSneezing(Boolean(record.infection_status?.sneezing));
      setRunnyNose(Boolean(record.infection_status?.runny_nose));
      setPainfulUrination(Boolean(record.infection_status?.painful_urination));
      setBurningUrination(Boolean(record.infection_status?.burning_urination));
      setAcne(Boolean(record.infection_status?.acne));
      setSkinAbscess(Boolean(record.infection_status?.skin_abscess));
      setOtherInfectionDetails(String(record.infection_status?.other_infection_details ?? ''));
    } else if (kind === 'previous_episodes') {
      setHadSimilarEpisodes(Boolean(record.previous_episodes?.had_similar_previous_episodes));
      setPreviousEpisodeCount(
        record.previous_episodes?.previous_episode_count != null
          ? String(record.previous_episodes.previous_episode_count)
          : '',
      );
      setWhealManifestation(Boolean(record.previous_episodes?.wheal_manifestation));
      setAngioedemaManifestation(Boolean(record.previous_episodes?.angioedema_manifestation));
      setEpisodeCourse(String(record.previous_episodes?.episode_course ?? ''));
    }
    setContextError(null);
    setEditModal(kind);
  };

  const editable = template
    ? (patient || doctor) && template.sections.some((s) => canFill(s.filled_by, actor)) &&
      record.status !== 'completed' &&
      record.status !== 'cancelled'
    : false;
  const formDirty =
    JSON.stringify(values) !== JSON.stringify(initialValues) ||
    JSON.stringify(images) !== JSON.stringify(linkedImages.images);
  const { confirmDialog, allowExit, guardAction } = useUnsavedChangesGuard(
    formDirty && !mutations.remove.isPending && !mutations.update.isPending,
  );

  const filteredTemplate = useMemo(() => {
    if (!template) return undefined;
    const key = removeDiacritics(templateSearch.trim());
    if (!key) return template;
    const sections = template.sections
      .map((sec) => {
        if (removeDiacritics(sec.title).includes(key)) return sec;
        const matchedQuestions = sec.questions.filter((q) =>
          removeDiacritics(`${q.question_text} ${q.question_id}`).includes(key),
        );
        return matchedQuestions.length > 0 ? { ...sec, questions: matchedQuestions } : null;
      })
      .filter((s): s is ClinicalTemplate['sections'][number] => s !== null);
    return { ...template, sections };
  }, [template, templateSearch]);

  const saveAnswers = async () => {
    if (!template) return true;
    const desired = visibleRecordImages(template, values, images);
    const validation = validateForm(template, values, actor, { images: desired });
    setErrors(validation);
    if (Object.keys(validation).length) return false;
    const payload = serializeAnswers(template, values, actor, desired);
    await mutations.saveAnswers.mutateAsync(payload);
    await saveRecordImages(record.medical_record_id, template, values, desired, actor, linkedImages.images);
    return true;
  };

  const runConfirm = async () => {
    if (!confirm) return;
    try {
      if (confirm === 'delete') {
        await mutations.remove.mutateAsync();
        toast.success('Đã xóa bệnh án.');
        allowExit();
        if (router.canGoBack()) router.back();
        else router.replace(patient ? '/patient/records' : '/doctor/records');
        return;
      }
      const parsed = recordUpdateSchema.parse({
        status: confirm,
        insurance_treatment_outcome: insuranceOutcome || undefined,
      });
      if (confirm === 'completed' && !(await saveAnswers())) {
        setConfirm(null);
        return;
      }
      await mutations.update.mutateAsync(parsed);
      toast.success(confirm === 'completed' ? 'Đã chốt bệnh án.' : 'Đã hủy bệnh án.');
      setConfirm(null);
      allowExit();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const saveContextModal = async () => {
    setContextError(null);
    try {
      if (editModal === 'diagnosis') {
        if (record.record_type === 'CAP') {
          await mutations.upsertAcuteDiagnosis.mutateAsync({
            nhap_vien: hospitalized,
            ten_yeu_to_nghi_ngo: suspectedTrigger.trim() || undefined,
            co_nghi_ngo_dot_nay: Boolean(suspectedTrigger.trim()),
          });
        } else {
          await mutations.upsertChronicDiagnosis.mutateAsync({
            chan_doan_chinh: primaryDiag.trim() || undefined,
            phan_nhom_csu: csuSubtype.trim() || undefined,
          });
        }
      } else if (editModal === 'self_history') {
        await mutations.upsertSelfHistory.mutateAsync({
          tien_su_co_dia: atopicHistory.trim() || undefined,
          tien_su_di_ung: allergyHistory.trim() || undefined,
        });
      } else if (editModal === 'allergy') {
        await mutations.upsertAllergyContext.mutateAsync({
          suspected_food: suspectedFood.trim() || undefined,
          suspected_medication: suspectedMedication.trim() || undefined,
          suspected_insect: suspectedInsect.trim() || undefined,
          other_suspected_trigger: otherTrigger.trim() || undefined,
        });
      } else if (editModal === 'infection') {
        await mutations.upsertInfectionStatus.mutateAsync({
          cough,
          sore_throat: soreThroat,
          sneezing,
          runny_nose: runnyNose,
          painful_urination: painfulUrination,
          burning_urination: burningUrination,
          acne,
          skin_abscess: skinAbscess,
          other_infection_details: otherInfectionDetails.trim() || undefined,
        });
      } else if (editModal === 'previous_episodes') {
        const parsedCount = Number(previousEpisodeCount);
        await mutations.upsertPreviousEpisodes.mutateAsync({
          had_similar_previous_episodes: hadSimilarEpisodes,
          previous_episode_count:
            previousEpisodeCount.trim() && Number.isFinite(parsedCount) ? parsedCount : undefined,
          wheal_manifestation: whealManifestation,
          angioedema_manifestation: angioedemaManifestation,
          episode_course: episodeCourse.trim() || undefined,
        });
      }
      toast.success('Đã cập nhật thông tin lâm sàng.');
      setEditModal(null);
    } catch (error) {
      const msg = getErrorMessage(error);
      setContextError(msg);
      toast.error(msg);
    }
  };

  const busy =
    mutations.saveAnswers.isPending ||
    mutations.update.isPending ||
    mutations.remove.isPending ||
    mutations.upsertAcuteDiagnosis.isPending ||
    mutations.upsertChronicDiagnosis.isPending ||
    mutations.upsertSelfHistory.isPending ||
    mutations.upsertAllergyContext.isPending ||
    mutations.upsertInfectionStatus.isPending ||
    mutations.upsertPreviousEpisodes.isPending;

  if (isDesktopWeb && !patient) {
    return (
      <AdminRecordDetailWebView
        record={record}
        summary={summary}
        template={template}
        contextLabels={CONTEXT_LABELS}
        actor={actor}
        editable={editable}
        online={online}
        doctor={doctor}
        isAdmin={false}
        busy={busy}
        values={values}
        onChangeValues={setValues}
        errors={errors}
        linkedImagesLoading={linkedImages.loading}
        images={images}
        onChangeImage={(questionId, next) =>
          setImages((prev) => ({ ...prev, [questionId]: next }))
        }
        saveAnswersPending={mutations.saveAnswers.isPending}
        onSaveAnswers={() => {
          void (async () => {
            try {
              if (await saveAnswers()) toast.success('Đã lưu câu trả lời.');
            } catch (e) {
              toast.error(getErrorMessage(e));
            }
          })();
        }}
        insuranceOutcome={insuranceOutcome}
        onChangeInsuranceOutcome={setInsuranceOutcome}
        patientDetail={patientDetailQuery.data}
        doctorActions={{
          onOpenPatient: () => router.push(`/doctor/patients/${record.patient_id}`),
          onOpenExams: () =>
            router.push({
              pathname: '/doctor/exams',
              params: { recordId: String(record.medical_record_id) },
            }),
          onOpenPrescriptions: () =>
            router.push({
              pathname: '/doctor/prescriptions',
              params: { recordId: String(record.medical_record_id) },
            }),
          onOpenLabs: () =>
            router.push({
              pathname: '/doctor/labs',
              params: { recordId: String(record.medical_record_id) },
            }),
          onOpenMedia: () =>
            router.push({
              pathname: '/doctor/media',
              params: {
                recordId: String(record.medical_record_id),
                recordStatus: record.status,
              },
            }),
        }}
        confirm={confirm}
        onOpenConfirm={setConfirm}
        onCloseConfirm={() => setConfirm(null)}
        onRunConfirm={() => void runConfirm()}
        editModal={editModal}
        onOpenEditModal={openEditModal}
        onCloseEditModal={() => setEditModal(null)}
        onSaveContextModal={() => void saveContextModal()}
        contextModalState={{
          primaryDiag,
          setPrimaryDiag,
          csuSubtype,
          setCsuSubtype,
          suspectedTrigger,
          setSuspectedTrigger,
          hospitalized,
          setHospitalized,
          atopicHistory,
          setAtopicHistory,
          allergyHistory,
          setAllergyHistory,
          suspectedFood,
          setSuspectedFood,
          suspectedMedication,
          setSuspectedMedication,
          suspectedInsect,
          setSuspectedInsect,
          otherTrigger,
          setOtherTrigger,
          cough,
          setCough,
          soreThroat,
          setSoreThroat,
          sneezing,
          setSneezing,
          runnyNose,
          setRunnyNose,
          painfulUrination,
          setPainfulUrination,
          burningUrination,
          setBurningUrination,
          acne,
          setAcne,
          skinAbscess,
          setSkinAbscess,
          otherInfectionDetails,
          setOtherInfectionDetails,
          hadSimilarEpisodes,
          setHadSimilarEpisodes,
          previousEpisodeCount,
          setPreviousEpisodeCount,
          whealManifestation,
          setWhealManifestation,
          angioedemaManifestation,
          setAngioedemaManifestation,
          episodeCourse,
          setEpisodeCourse,
        }}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/doctor/records'))}
        onNavigateHome={() => router.navigate('/doctor')}
        onNavigateRecords={() => router.navigate('/doctor/records')}
        confirmDialog={confirmDialog}
      />
    );
  }

  if (isDesktopWeb && patient) {
    return (
      <PatientRecordDetailWebView
        record={record}
        summary={summary}
        template={template}
        contextLabels={CONTEXT_LABELS}
        actor={actor}
        editable={editable}
        online={online}
        userId={user?.person_id ?? user?.user_id}
        values={values}
        onChangeValues={setValues}
        errors={errors}
        linkedImagesLoading={linkedImages.loading}
        images={images}
        onChangeImage={(questionId, next) =>
          setImages((prev) => ({ ...prev, [questionId]: next }))
        }
        saveAnswersPending={mutations.saveAnswers.isPending}
        onSaveAnswers={() => {
          void (async () => {
            try {
              if (await saveAnswers()) toast.success('Đã lưu câu trả lời.');
            } catch (e) {
              toast.error(getErrorMessage(e));
            }
          })();
        }}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/patient/records'))}
        onNavigateHome={() => router.navigate('/patient')}
        onNavigateRecords={() => router.navigate('/patient/records')}
        onNavigateFollowUp={() =>
          router.push({
            pathname: '/patient/follow-up' as '/patient/follow-up',
            params: { recordId: String(record.medical_record_id) },
          } as Href)
        }
        onNavigatePreVisit={() =>
          router.push({
            pathname: '/patient/intake/pre-visit' as '/patient/intake/pre-visit',
            params: { recordId: String(record.medical_record_id) },
          } as Href)
        }
        onNavigatePrescriptions={() =>
          router.push({
            pathname: '/patient/prescriptions',
            params: { recordId: String(record.medical_record_id) },
          })
        }
        onNavigateLabs={() =>
          router.push({
            pathname: '/patient/labs',
            params: { recordId: String(record.medical_record_id) },
          })
        }
        onNavigateLesions={() =>
          router.push({
            pathname: '/patient/lesions',
            params: { recordId: String(record.medical_record_id) },
          })
        }
        confirmDialog={confirmDialog}
      />
    );
  }

  const patientDetail = patientDetailQuery.data;
  const bhytValidUntil = patientDetail?.health_insurance_validate ?? null;
  const bhytExpired = bhytValidUntil ? bhytValidUntil.slice(0, 10) < toApiDate(new Date()) : false;

  return (
    <Screen
      header={
        <AppHeader
          title={`Bệnh án #${record.medical_record_id}`}
          onBack={() =>
            guardAction(() =>
              router.canGoBack()
                ? router.back()
                : router.replace(patient ? '/patient/records' : '/doctor/records'),
            )
          }
        />
      }
    >
      <View className="gap-4 pb-8">
        <Card className="gap-2">
          <View className="flex-row items-center justify-between gap-2">
            <View className="flex-row items-center gap-2">
              <StatusBadge status={record.status} />
              {record.record_type && (
                <Badge
                  label={record.record_type === 'CAP' ? 'Mày đay cấp' : 'Mày đay mạn'}
                  tone="info"
                  dot={false}
                />
              )}
            </View>
            {record.created_at ? (
              <Text variant="caption" tone="muted">
                {formatDateTime(record.created_at)}
              </Text>
            ) : null}
          </View>
          <Text variant="h3">
            {patientDetail?.full_name ?? summary?.patient_name ?? `Bệnh nhân #${record.patient_id}`}
          </Text>
          {record.initial_clinic_diagnosis && (
            <InfoRow label="Chẩn đoán ban đầu" value={record.initial_clinic_diagnosis} layout="stacked" />
          )}
          {record.referral_diagnosis && (
            <InfoRow label="Chẩn đoán tuyến trước" value={record.referral_diagnosis} layout="stacked" />
          )}
          {record.onset_duration_weeks != null && (
            <InfoRow label="Thời gian khởi phát" value={`${record.onset_duration_weeks} tuần`} />
          )}
          {record.family_history && <InfoRow label="Tiền sử gia đình" value={record.family_history} />}
          {record.outpatient_treatment_start_date && (
            <InfoRow
              label="Điều trị ngoại trú"
              value={`${formatDate(record.outpatient_treatment_start_date)}${record.outpatient_treatment_end_date ? ` → ${formatDate(record.outpatient_treatment_end_date)}` : ''}`}
            />
          )}
          {record.insurance_treatment_outcome ? (
            <InfoRow label="Kết quả BHYT" value={record.insurance_treatment_outcome} />
          ) : null}
        </Card>

        {!patient && patientDetail ? (
          <Card className="gap-2.5">
            <Pressable
              onPress={() => setBhytOpen((v) => !v)}
              className="flex-row items-center justify-between gap-2 py-0.5"
            >
              <View className="flex-row items-center gap-2">
                <Icon as={CreditCard} size={17} color="primary" />
                <Text variant="h3">Hành chính & BHYT</Text>
              </View>
              <View className="flex-row items-center gap-2">
                {bhytValidUntil ? (
                  <Badge
                    label={bhytExpired ? 'BHYT hết hạn' : 'BHYT còn hạn'}
                    tone={bhytExpired ? 'danger' : 'success'}
                    dot={false}
                  />
                ) : null}
                <Icon as={bhytOpen ? ChevronUp : ChevronDown} size={16} color="muted" />
              </View>
            </Pressable>
            {bhytOpen ? (
              <View className="gap-1.5">
                <Divider />
                {patientDetail.his_code ? (
                  <InfoRow label="Mã HIS" value={patientDetail.his_code} />
                ) : null}
                {patientDetail.phone ? (
                  <InfoRow label="Điện thoại" value={formatPhone(patientDetail.phone)} />
                ) : null}
                <InfoRow
                  label="Số thẻ BHYT"
                  value={patientDetail.health_insurance_number || 'Chưa cập nhật'}
                />
                <InfoRow
                  label="Hạn BHYT"
                  value={bhytValidUntil ? formatDate(bhytValidUntil) : 'Chưa cập nhật'}
                />
                <View className="pt-1.5">
                  <Button
                    title="Xem hồ sơ bệnh nhân"
                    size="sm"
                    variant="outline"
                    leftIcon={UserRound}
                    onPress={() => router.push(`/doctor/patients/${record.patient_id}`)}
                  />
                </View>
              </View>
            ) : null}
          </Card>
        ) : null}

        {template ? (
          <Card className="gap-4">
            <View className="gap-2.5">
              <Text variant="h3">{template.name}</Text>
              <View className="flex-row items-center gap-2 rounded-input border border-border bg-bg px-3 py-2">
                <Icon as={Search} size={15} color="muted" />
                <TextInput
                  value={templateSearch}
                  onChangeText={setTemplateSearch}
                  placeholder="Tìm câu hỏi tự khai…"
                  placeholderTextColor={colors.subtle}
                  className="min-w-0 flex-1 font-sans text-sm text-text"
                />
              </View>
            </View>
            {filteredTemplate && filteredTemplate.sections.length === 0 ? (
              <Text variant="caption" tone="muted" className="py-4 text-center">
                Không tìm thấy câu hỏi phù hợp từ khóa.
              </Text>
            ) : (
              <ClinicalForm
                readOnly={!editable}
                template={filteredTemplate ?? template}
                actor={actor}
                values={values}
                onChange={editable ? setValues : () => {}}
                errors={errors}
                renderAttachments={
                  linkedImages.loading
                    ? undefined
                    : (question, canEdit) => (
                        <QuestionImageField
                          question={question}
                          answer={values[question.question_id]}
                          images={images[question.question_id]}
                          onChange={(next) =>
                            setImages((prev) => ({ ...prev, [question.question_id]: next }))
                          }
                          editable={editable && canEdit}
                          context={{
                            medical_record_id: record.medical_record_id,
                            question_id: question.question_id,
                          }}
                        />
                      )
                }
              />
            )}
            {editable && online && (
              <Button
                title="Lưu câu trả lời"
                loading={mutations.saveAnswers.isPending}
                onPress={async () => {
                  try {
                    if (await saveAnswers()) toast.success('Đã lưu câu trả lời.');
                  } catch (e) {
                    toast.error(getErrorMessage(e));
                  }
                }}
              />
            )}
          </Card>
        ) : (
          <View className="gap-3">
            <ContextSummaryCard
              title="Chẩn đoán chuyên khoa"
              data={record.diagnosis}
              defaultOpen
              onEdit={doctor && online ? () => openEditModal('diagnosis') : undefined}
            />
            <ContextSummaryCard
              title="Tiền sử bản thân"
              data={record.self_history}
              onEdit={doctor && online ? () => openEditModal('self_history') : undefined}
            />
            <ContextSummaryCard
              title="Bối cảnh dị ứng"
              data={record.allergy_context}
              onEdit={doctor && online ? () => openEditModal('allergy') : undefined}
            />
            <ContextSummaryCard
              title="Tình trạng nhiễm trùng"
              data={record.infection_status}
              onEdit={doctor && online ? () => openEditModal('infection') : undefined}
            />
            <ContextSummaryCard
              title="Các đợt bệnh trước"
              data={record.previous_episodes}
              onEdit={doctor && online ? () => openEditModal('previous_episodes') : undefined}
            />
          </View>
        )}

        {!patient && (
          <Card padding="none" className="px-4">
            <ActionLink
              icon={Stethoscope}
              title="Khám mới và tái khám"
              subtitle="Đánh giá, chẩn đoán, điều trị và hẹn khám"
              onPress={() =>
                router.push({
                  pathname: '/doctor/exams',
                  params: { recordId: String(record.medical_record_id) },
                })
              }
            />
            <Divider />
            <ActionLink
              icon={Camera}
              title="Tài liệu & ảnh đính kèm"
              onPress={() =>
                router.push({
                  pathname: '/doctor/media',
                  params: {
                    recordId: String(record.medical_record_id),
                    recordStatus: record.status,
                  },
                })
              }
            />
            <Divider />
            <ActionLink
              icon={Pill}
              title="Đơn thuốc & hướng dẫn ngưng thuốc"
              onPress={() =>
                router.push({
                  pathname: '/doctor/prescriptions',
                  params: { recordId: String(record.medical_record_id) },
                })
              }
            />
            <Divider />
            <ActionLink
              icon={FlaskConical}
              title="Kết quả xét nghiệm cận lâm sàng"
              onPress={() =>
                router.push({
                  pathname: '/doctor/labs',
                  params: { recordId: String(record.medical_record_id) },
                })
              }
            />
          </Card>
        )}

        {patient && (
          <Card padding="none" className="px-4">
            {record.record_type !== 'CAP' && (
              <>
                <ActionLink
                  icon={Activity}
                  title="Tổn thương & vùng da (mạn tính)"
                  onPress={() =>
                    router.push({
                      pathname: '/patient/lesions',
                      params: { recordId: String(record.medical_record_id) },
                    })
                  }
                />
                <Divider />
              </>
            )}
            <ActionLink
              icon={CalendarClock}
              title="Dặn dò của bác sĩ & Lịch tái khám"
              onPress={() =>
                router.push({
                  pathname: '/patient/follow-up' as '/patient/follow-up',
                  params: { recordId: String(record.medical_record_id) },
                } as Href)
              }
            />
            <Divider />
            <ActionLink
              icon={Pill}
              title="Đơn thuốc của bệnh án"
              onPress={() =>
                router.push({
                  pathname: '/patient/prescriptions',
                  params: { recordId: String(record.medical_record_id) },
                })
              }
            />
            <Divider />
            <ActionLink
              icon={FlaskConical}
              title="Kết quả xét nghiệm"
              onPress={() =>
                router.push({
                  pathname: '/patient/labs',
                  params: { recordId: String(record.medical_record_id) },
                })
              }
            />
          </Card>
        )}

        {doctor && online && (
          <Card className="gap-3">
            <Text variant="h3">Kết luận & chốt bệnh án</Text>
            <SelectField
              label="Kết quả điều trị BHYT"
              placeholder="Chọn kết quả điều trị"
              value={insuranceOutcome || null}
              onChange={(next) => setInsuranceOutcome(next ?? '')}
              options={BHYT_OUTCOME_OPTIONS}
            />
            <View className="flex-row gap-3">
              <Button
                title="Hủy bệnh án"
                variant="outline"
                className="flex-1"
                disabled={busy}
                onPress={() => setConfirm('cancelled')}
              />
              <Button
                title="Chốt bệnh án"
                leftIcon={ClipboardCheck}
                className="flex-1"
                disabled={busy}
                onPress={() => setConfirm('completed')}
              />
            </View>
          </Card>
        )}
      </View>

      <BottomSheet
        visible={editModal !== null}
        title={
          editModal === 'diagnosis'
            ? 'Cập nhật chẩn đoán'
            : editModal === 'self_history'
              ? 'Cập nhật tiền sử bản thân'
              : editModal === 'allergy'
                ? 'Cập nhật bối cảnh dị ứng'
                : editModal === 'infection'
                  ? 'Cập nhật tình trạng nhiễm trùng'
                  : 'Cập nhật các đợt bệnh trước'
        }
        onClose={() => setEditModal(null)}
        footer={
          <View className="flex-row items-stretch gap-2">
            <Button
              title="Hủy"
              size="sm"
              variant="outline"
              className="min-w-0 flex-1 self-stretch"
              onPress={() => setEditModal(null)}
            />
            <Button
              title="Lưu thông tin"
              size="sm"
              leftIcon={FilePlus2}
              className="min-w-0 flex-1 self-stretch"
              loading={busy}
              onPress={() => void saveContextModal()}
            />
          </View>
        }
      >
        <ScrollView className="shrink" keyboardShouldPersistTaps="handled" contentContainerClassName="gap-4 pb-3">
          {contextError ? (
            <View className="rounded-input border border-danger/30 bg-danger-soft px-3 py-2">
              <Text variant="caption" tone="danger">
                {contextError}
              </Text>
            </View>
          ) : null}
          {editModal === 'diagnosis' && record.record_type === 'CAP' && (
            <>
              <SwitchField label="Cần nhập viện" value={hospitalized} onChange={setHospitalized} />
              <TextField
                label="Yếu tố nghi ngờ"
                placeholder="VD: Hải sản, thuốc kháng sinh..."
                multiline
                value={suspectedTrigger}
                onChange={setSuspectedTrigger}
              />
            </>
          )}
          {editModal === 'diagnosis' && record.record_type !== 'CAP' && (
            <>
              <TextField
                label="Chẩn đoán chính"
                placeholder="VD: Mày đay mạn tính tự phát (CSU)"
                multiline
                value={primaryDiag}
                onChange={setPrimaryDiag}
              />
              <TextField
                label="Phân nhóm CSU"
                placeholder="VD: Tự phát / Cảm ứng"
                value={csuSubtype}
                onChange={setCsuSubtype}
              />
            </>
          )}
          {editModal === 'self_history' && (
            <>
              <SelectField
                label="Tiền sử cơ địa"
                placeholder="Chọn trạng thái"
                value={atopicHistory || null}
                onChange={(v) => setAtopicHistory(v ?? '')}
                options={[
                  { value: 'CO', label: 'Có' },
                  { value: 'KHONG', label: 'Không' },
                  { value: 'KHONG_RO', label: 'Không rõ' },
                ]}
              />
              <SelectField
                label="Tiền sử dị ứng"
                placeholder="Chọn trạng thái"
                value={allergyHistory || null}
                onChange={(v) => setAllergyHistory(v ?? '')}
                options={[
                  { value: 'CO', label: 'Có' },
                  { value: 'KHONG', label: 'Không' },
                  { value: 'KHONG_RO', label: 'Không rõ' },
                ]}
              />
            </>
          )}
          {editModal === 'allergy' && (
            <>
              <TextField
                label="Thức ăn nghi ngờ"
                placeholder="VD: Hải sản, đậu phộng..."
                multiline
                value={suspectedFood}
                onChange={setSuspectedFood}
              />
              <TextField
                label="Thuốc nghi ngờ"
                placeholder="VD: NSAIDs, kháng sinh..."
                multiline
                value={suspectedMedication}
                onChange={setSuspectedMedication}
              />
              <TextField
                label="Côn trùng nghi ngờ"
                placeholder="VD: Ong đốt, kiến..."
                multiline
                value={suspectedInsect}
                onChange={setSuspectedInsect}
              />
              <TextField
                label="Yếu tố nghi ngờ khác"
                multiline
                value={otherTrigger}
                onChange={setOtherTrigger}
              />
            </>
          )}
          {editModal === 'infection' && (
            <>
              <SwitchField label="Ho" value={cough} onChange={setCough} />
              <SwitchField label="Đau họng" value={soreThroat} onChange={setSoreThroat} />
              <SwitchField label="Hắt hơi" value={sneezing} onChange={setSneezing} />
              <SwitchField label="Chảy nước mũi" value={runnyNose} onChange={setRunnyNose} />
              <SwitchField label="Tiểu buốt" value={painfulUrination} onChange={setPainfulUrination} />
              <SwitchField label="Tiểu rắt" value={burningUrination} onChange={setBurningUrination} />
              <SwitchField label="Mụn nhọt" value={acne} onChange={setAcne} />
              <SwitchField label="Áp xe da" value={skinAbscess} onChange={setSkinAbscess} />
              <TextField
                label="Chi tiết nhiễm trùng khác"
                multiline
                value={otherInfectionDetails}
                onChange={setOtherInfectionDetails}
              />
            </>
          )}
          {editModal === 'previous_episodes' && (
            <>
              <SwitchField
                label="Đã từng bị đợt tương tự"
                value={hadSimilarEpisodes}
                onChange={setHadSimilarEpisodes}
              />
              <TextField
                label="Số đợt bệnh trước"
                keyboardType="number-pad"
                value={previousEpisodeCount}
                onChange={setPreviousEpisodeCount}
              />
              <SwitchField
                label="Biểu hiện sẩn phù"
                value={whealManifestation}
                onChange={setWhealManifestation}
              />
              <SwitchField
                label="Biểu hiện phù mạch"
                value={angioedemaManifestation}
                onChange={setAngioedemaManifestation}
              />
              <TextField
                label="Diễn tiến đợt bệnh"
                multiline
                value={episodeCourse}
                onChange={setEpisodeCourse}
              />
            </>
          )}
        </ScrollView>
      </BottomSheet>

      <ConfirmDialog
        visible={confirm !== null}
        title={
          confirm === 'delete'
            ? 'Xóa bệnh án?'
            : confirm === 'cancelled'
              ? 'Hủy bệnh án?'
              : 'Chốt bệnh án?'
        }
        description={
          confirm === 'delete'
            ? 'Thao tác này sẽ xóa bệnh án khỏi hệ thống.'
            : confirm === 'cancelled'
              ? 'Bệnh án sẽ chuyển sang trạng thái đã hủy.'
              : 'Sau khi chốt, biểu mẫu sẽ không thể chỉnh sửa.'
        }
        destructive={confirm === 'delete' || confirm === 'cancelled'}
        loading={busy}
        onCancel={() => setConfirm(null)}
        onConfirm={() => void runConfirm()}
      />
      {confirmDialog}
    </Screen>
  );
}

function RecordDetail({ id }: { id: number }) {
  const { isDesktopWeb } = useLayoutMode();
  const { user } = useSession();
  const isPatient = isPatientUser(user);
  const router = useRouter();
  const { detail, summary, answers } = useRecord(id);
  const templateId = detail.data?.template_id;
  const template = useTemplate(templateId);

  const needsTemplate = Boolean(templateId);
  const loading =
    detail.isLoading ||
    (needsTemplate && (answers.isLoading || template.isLoading));

  if (!detail.data || (needsTemplate && (!answers.data || !template.data))) {
    if (isDesktopWeb && !isPatient) {
      return (
        <AdminRecordDetailWebFallback
          title={`Bệnh án #${id}`}
          isLoading={loading}
          errorMessage={
            detail.error
              ? getErrorMessage(detail.error)
              : template.error
                ? getErrorMessage(template.error)
                : 'Không tải được chi tiết bệnh án.'
          }
          onRetry={() => {
            void detail.refetch();
            if (needsTemplate) {
              void answers.refetch();
              void template.refetch();
            }
          }}
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/doctor/records'))}
          onNavigateHome={() => router.navigate('/doctor')}
          onNavigateRecords={() => router.navigate('/doctor/records')}
        />
      );
    }
    if (isDesktopWeb && isPatient) {
      return (
        <PatientRecordDetailWebFallback
          title={`Bệnh án #${id}`}
          isLoading={loading}
          errorMessage={
            detail.error
              ? getErrorMessage(detail.error)
              : template.error
                ? getErrorMessage(template.error)
                : 'Không tải được chi tiết bệnh án.'
          }
          onRetry={() => {
            void detail.refetch();
            if (needsTemplate) {
              void answers.refetch();
              void template.refetch();
            }
          }}
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/patient/records'))}
          onNavigateHome={() => router.navigate('/patient')}
          onNavigateRecords={() => router.navigate('/patient/records')}
        />
      );
    }
    return (
      <Screen
        header={
          <AppHeader
            title="Chi tiết bệnh án"
            onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          />
        }
      >
        {loading ? (
          <Spinner />
        ) : (
          <ErrorState
            description={
              detail.error
                ? getErrorMessage(detail.error)
                : template.error
                  ? getErrorMessage(template.error)
                  : 'Không tải được chi tiết bệnh án.'
            }
            onRetry={() => {
              void detail.refetch();
              if (needsTemplate) {
                void answers.refetch();
                void template.refetch();
              }
            }}
          />
        )}
      </Screen>
    );
  }

  return (
    <DetailBody
      key={`${id}-${detail.data.status}-${templateId ?? 'clinical'}`}
      record={detail.data}
      summary={summary.data}
      answers={answers.data ?? []}
      template={template.data}
    />
  );
}

export function MedicalRecordDetailScreen() {
  const { isDesktopWeb } = useLayoutMode();
  const { user } = useSession();
  const isPatient = isPatientUser(user);
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  if (!/^[1-9]\d*$/.test(id ?? '')) {
    if (isDesktopWeb && !isPatient) {
      return (
        <AdminRecordDetailWebFallback
          title="Chi tiết bệnh án"
          errorMessage="Mã bệnh án không hợp lệ."
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/doctor/records'))}
          onNavigateHome={() => router.navigate('/doctor')}
          onNavigateRecords={() => router.navigate('/doctor/records')}
        />
      );
    }
    if (isDesktopWeb && isPatient) {
      return (
        <PatientRecordDetailWebFallback
          title="Chi tiết bệnh án"
          errorMessage="Mã bệnh án không hợp lệ."
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/patient/records'))}
          onNavigateHome={() => router.navigate('/patient')}
          onNavigateRecords={() => router.navigate('/patient/records')}
        />
      );
    }
    return (
      <Screen
        header={
          <AppHeader
            title="Chi tiết bệnh án"
            onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          />
        }
      >
        <ErrorState description="Mã bệnh án không hợp lệ." />
      </Screen>
    );
  }
  return <RecordDetail id={Number(id)} />;
}
