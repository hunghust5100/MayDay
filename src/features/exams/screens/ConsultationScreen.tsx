import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { useSession } from '@/core/auth';
import { secureStorage } from '@/core/storage';
import { type MedicalRecord } from '@/features/medical-records';
import { usePatientDetail } from '@/features/patients';
import { occupationLabel } from '@/features/profile';
import { genderLabel } from '@/shared/constants';
import { DateField, SelectField, TextField } from '@/shared/form';
import { useLayoutMode, useUnsavedChangesGuard } from '@/shared/hooks';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  ErrorState,
  InfoRow,
  Screen,
  Spinner,
  Text,
  toast,
} from '@/shared/ui';
import { formatDate, parseApiDate } from '@/shared/utils';

import { useVisitAccess } from '../clinical/access';
import { readScores, saveSection } from '../api/consultation';
import { diagnosisLabels, regimens, sections, visibleValues, type Values } from '../clinical/sections';
import { PatientDiary } from '../components/PatientDiary';
import { PreVisitReportCard } from '../components/PreVisitReportCard';
import { DoctorConsultationWebView } from '../components/web/DoctorConsultationWebView';
import { useExamDetail, useExamsList } from '../hooks/useExams';
import type { ExamItem } from '../types';

type Draft = Record<string, Values>;
const tabs = ['Hành chính', 'Chuyên môn', 'Tái khám', 'Ảnh'];
const choices = { true: 'Có', false: 'Không' };
const menu = ['activity', 'proms', 'episodes', 'history', 'findings', 'labs', 'diagnosis', 'visit'];
async function writeDraft(key: string, draft: Draft) {
  const empty = !Object.keys(draft).length;
  if (Platform.OS === 'web') {
    if (empty) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify(draft));
  } else if (empty) await secureStorage.remove(key);
  else await secureStorage.setJSON(key, draft);
}

export function ConsultationScreen() {
  const { isDesktopWeb } = useLayoutMode();
  const { examId } = useLocalSearchParams<{ examId: string }>();
  const id = Number(examId);
  const exam = useExamDetail(id);
  const { record, editable } = useVisitAccess(exam.data?.record_id);
  const { user } = useSession();
  const router = useRouter();
  const key = 'visit.v1.' + user?.user_id + '.' + id;
  const draft = useQuery<Draft>({
    queryKey: ['visit-draft', key],
    gcTime: 0,
    staleTime: Infinity,
    queryFn: async () =>
      Platform.OS === 'web'
        ? JSON.parse(sessionStorage.getItem(key) ?? '{}')
        : ((await secureStorage.getJSON<Draft>(key)) ?? {}),
  });
  if (!user || !exam.data || !record.data || !draft.data) {
    const error = exam.error ?? record.error ?? draft.error;
    return (
      <Screen
        header={
          <AppHeader
            title="Hồ sơ khám"
            onBack={() => (router.canGoBack() ? router.back() : router.replace('/doctor'))}
          />
        }
      >
        {error || !Number.isSafeInteger(id) || id <= 0 ? (
          <ErrorState
            description={error ? getErrorMessage(error) : 'Lần khám không hợp lệ'}
            onRetry={() => {
              void exam.refetch();
              if (record.error) void record.refetch();
              if (draft.error) void draft.refetch();
            }}
          />
        ) : (
          <Spinner />
        )}
      </Screen>
    );
  }

  if (isDesktopWeb) {
    return (
      <DoctorConsultationWebView
        key={key}
        storageKey={key}
        exam={exam.data}
        record={record.data}
        editable={editable}
        initial={editable ? draft.data : {}}
        onWriteDraft={writeDraft}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/doctor/exams'))}
        onNavigateHome={() => router.navigate('/doctor')}
        onNavigatePatients={() => router.navigate('/doctor/patients')}
        onNavigateExams={() => router.navigate('/doctor/exams')}
        onOpenPatient={(patientId) => router.push(`/doctor/patients/${patientId}`)}
        onOpenRecord={(recordId) =>
          router.push({ pathname: '/doctor/records/[id]', params: { id: String(recordId) } })
        }
        onOpenExam={(nextExamId) =>
          router.push({
            pathname: '/doctor/exams/consultation',
            params: { examId: String(nextExamId) },
          })
        }
      />
    );
  }

  return (
    <Workspace
      key={key}
      storageKey={key}
      exam={exam.data}
      record={record.data}
      editable={editable}
      initial={editable ? draft.data : {}}
    />
  );
}

function Workspace({
  exam,
  record,
  initial,
  storageKey,
  editable,
}: {
  exam: ExamItem;
  record: MedicalRecord;
  initial: Draft;
  storageKey: string;
  editable: boolean;
}) {
  const router = useRouter();
  const client = useQueryClient();
  const id = exam.exam_id;
  const rid = exam.record_id;
  const chronic = record.record_type === 'MAN';
  const patient = usePatientDetail(record.patient_id);
  const p = patient.data;
  const visits = useExamsList(rid);
  const [tab, setTab] = useState(1);
  const [name, setName] = useState(chronic ? 'activity' : 'visit');
  const [draft, setDraft] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState('');
  const { confirmDialog } = useUnsavedChangesGuard(dirty);
  const remote = ['activity', 'proms', 'labs'].includes(name);
  const query = useQuery({
    queryKey: ['exams', 'clinical', id, name],
    enabled: remote,
    queryFn: ({ signal }) => readScores(name, id, signal),
  });
  const sources: Record<string, Record<string, unknown> | undefined | null> = {
    record,
    visit: exam,
    history: record.self_history,
    episodes: record.previous_episodes,
    diagnosis: record.diagnosis,
    findings: exam.clinical_findings,
  };
  const source = remote ? query.data : sources[name];
  const section = sections[name];
  const base: Values = {};
  for (const f of section.fields) {
    const value = source?.[f.source ?? f.key];
    if (value != null) base[f.key] = String(value);
  }
  const values = visibleValues(section, { ...base, ...draft[name] });
  const primary = String(draft.diagnosis?.chan_doan_chinh ?? record.diagnosis?.primary_diagnosis ?? '');
  const back = () => (router.canGoBack() ? router.back() : router.replace('/doctor/exams'));
  const save = useMutation({
    mutationFn: async (local: boolean) => {
      if (local) {
        await writeDraft(storageKey, draft);
        client.setQueryData(['visit-draft', storageKey], draft);
        return;
      }
      if (!editable) throw new Error('Bệnh án chỉ cho phép xem.');
      await saveSection(name, id, rid, values, source);
      const remaining = { ...draft };
      delete remaining[name];
      await Promise.all([
        client.invalidateQueries({ queryKey: ['exams'] }),
        client.invalidateQueries({ queryKey: ['medical-records'] }),
        client.invalidateQueries({ queryKey: ['patients', 'detail', record.patient_id] }),
        client.invalidateQueries({ queryKey: ['labs'] }),
      ]);
      setDraft(remaining);
      try {
        await writeDraft(storageKey, remaining);
        client.setQueryData(['visit-draft', storageKey], remaining);
      } catch {
        throw new Error('Đã gửi mục này lên máy chủ nhưng chưa cập nhật được bản nháp. Hãy lưu nháp lại.');
      }
    },
    onSuccess: (_, local) => {
      setDirty(false);
      setError('');
      toast.success(
        local ? 'Đã lưu nháp trên thiết bị.' : 'Đã cập nhật hồ sơ. Các mục còn lại được giữ nháp.',
      );
    },
    onError: (e) => setError(e instanceof Error ? e.message : getErrorMessage(e)),
    meta: { silent: true },
  });
  const busy = save.isPending;
  const change = (key: string, value: string) => {
    setDraft((prev) => ({ ...prev, [name]: { ...prev[name], [key]: value } }));
    setDirty(true);
    setError('');
  };
  const open = (next: string) => {
    setName(next);
    setTab(1);
    setError('');
  };
  const navigateExam = (part: string) =>
    router.push({ pathname: '/doctor/exams/[examId]', params: { examId: String(id), part } });
  const link = (title: string, onPress: () => void) => (
    <Button key={title} title={title} size="sm" variant="soft" onPress={onPress} />
  );
  const pending = Object.keys(draft).length;
  return (
    <Screen
      header={
        <AppHeader
          title={'Lần khám ' + (exam.visit_number ?? id)}
          onBack={back}
          right={
            editable ? (
              <Button
                title="Lưu nháp"
                variant="soft"
                size="sm"
                disabled={!dirty || busy}
                onPress={() => save.mutate(true)}
              />
            ) : undefined
          }
        />
      }
    >
      <View className="gap-3 pb-6">
        <Card className="gap-2">
          <View className="flex-row flex-wrap items-center justify-between gap-2">
            <Text variant="h3">
              {p?.full_name || record.patient_name || 'Bệnh nhân #' + record.patient_id}
            </Text>
            <Badge
              label={primary ? (diagnosisLabels[primary] ?? primary) : chronic ? 'Mạn tính' : 'Cấp tính'}
              tone="info"
            />
          </View>
          <View className="flex-row flex-wrap items-center gap-2">
            <Badge
              label={exam.status === 'completed' ? 'Đã hoàn tất' : 'Đang khám'}
              tone={exam.status === 'completed' ? 'success' : 'warning'}
              dot={false}
            />
            {exam.follow_up_date ? (
              <Text variant="caption" tone="muted">
                Hẹn tái khám: {formatDate(exam.follow_up_date)}
              </Text>
            ) : null}
          </View>
          {exam.doctor?.doctor_name && <Text tone="muted">Bác sĩ {exam.doctor.doctor_name}</Text>}
          <Text tone="muted">
            Hồ sơ #{rid} · {exam.exam_date ? formatDate(exam.exam_date) : 'Chưa có ngày khám'} ·{' '}
            {editable
              ? pending
                ? pending + ' mục ' + (dirty ? 'chưa lưu' : 'lưu nháp')
                : 'Đã đồng bộ'
              : 'Chỉ xem'}
          </Text>
        </Card>
        <View className="flex-row flex-wrap gap-2">
          {tabs.map((t, i) => (
            <Button
              key={t}
              className="w-[48%] sm:w-auto"
              size="sm"
              title={t}
              disabled={busy}
              variant={tab === i ? 'primary' : 'outline'}
              onPress={() => {
                setTab(i);
                setError('');
              }}
            />
          ))}
        </View>
        {!!error && tab !== 1 && (
          <Text tone="danger" accessibilityLiveRegion="polite">
            {error}
          </Text>
        )}
        {tab === 0 && (
          <Card className="gap-2">
            <Text variant="h3">Thông tin hành chính</Text>
            {patient.isError ? (
              <ErrorState
                description={getErrorMessage(patient.error)}
                onRetry={() => void patient.refetch()}
              />
            ) : !p ? (
              <Spinner />
            ) : (
              <>
                {Object.entries({
                  'Mã HIS': p.his_code,
                  'Ngày sinh': p.birth_date ? formatDate(p.birth_date) : p.year_of_birth,
                  'Số điện thoại': p.phone,
                  'Địa chỉ': [p.hamlet_address, p.commune_address, p.city_address].filter(Boolean).join(', '),
                  'Nghề nghiệp': occupationLabel(p.career) ?? p.career,
                  'Giới tính': genderLabel(p.gender),
                  'Khám lần đầu': record.first_examination_at && formatDate(record.first_examination_at),
                  'Dân tộc': p.ethnic,
                  'Số thẻ BHYT': p.health_insurance_number,
                  'Hạn BHYT': p.health_insurance_validate && formatDate(p.health_insurance_validate),
                  'Liên hệ khẩn cấp': p.next_of_kin_name,
                  'Điện thoại người nhà': p.next_of_kin_phone,
                  'Chẩn đoán tuyến trước': record.referral_diagnosis,
                  'Chẩn đoán ban đầu': record.initial_clinic_diagnosis,
                  'Chẩn đoán tái khám': String(exam.clinical_findings?.follow_up_diagnosis ?? ''),
                }).map(([label, value]) => (
                  <InfoRow key={label} label={label} value={value || '—'} />
                ))}
              </>
            )}
            {link('Xem dữ liệu tự khai', () =>
              router.push({ pathname: '/doctor/records/[id]', params: { id: String(rid) } }),
            )}
            {link('Bệnh sử và gia đình', () => open('record'))}
          </Card>
        )}
        {tab === 1 && (
          <View className="gap-3 lg:flex-row lg:items-start">
            <View className="gap-2 lg:w-64">
              <SelectField
                label="Nội dung khám"
                disabled={busy}
                value={name}
                onChange={open}
                options={['record', ...(chronic ? menu : ['history', 'visit'])].map((k) => ({
                  value: k,
                  label: sections[k].title + (draft[k] ? ' •' : ''),
                }))}
              />
              <View className="flex-row flex-wrap gap-2 lg:flex-col">
                {link('Sinh hiệu', () => navigateExam('overview'))}
                {link('Tổn thương', () => navigateExam('lesions'))}
                {chronic
                  ? link('Test CIndU', () => navigateExam('stimulation'))
                  : link('Khám cấp tính', () => navigateExam('findings'))}
                {link('Điều trị và ngừng thuốc', () =>
                  router.push({
                    pathname: '/doctor/prescriptions',
                    params: { recordId: String(rid), examId: String(id) },
                  }),
                )}
              </View>
            </View>
            <Card className="min-w-0 gap-3 lg:flex-1">
              <Text variant="h3">{section.title}</Text>
              {name === 'activity' && <PatientDiary patientId={record.patient_id} recordId={rid} />}
              {remote && query.isLoading ? (
                <Spinner />
              ) : remote && query.isError ? (
                <ErrorState description={getErrorMessage(query.error)} onRetry={() => void query.refetch()} />
              ) : (
                <>
                  {name === 'proms' && source?.act_legacy_score != null && (
                    <InfoRow label="ACT (lịch sử)" value={String(source.act_legacy_score)} />
                  )}
                  <View className="gap-3 lg:flex-row lg:flex-wrap">
                    {section.fields.map((f) => {
                      if (f.when && !f.when(values)) return null;
                      const options = f.kind === 'boolean' ? choices : f.options;
                      const value = values[f.key] ?? '';
                      const onChange = (v: string) => change(f.key, v);
                      const suffix = f.key.startsWith('iss7_itch_') ? f.key.slice(10) : '';
                      const h = values['hss7_wheal_' + suffix];
                      return (
                        <View
                          key={name + f.key}
                          className={
                            f.kind === 'memo' || f.key === 'has_seven_days_data'
                              ? 'w-full gap-2'
                              : 'gap-2 lg:w-[48%]'
                          }
                        >
                          {options ? (
                            <SelectField
                              label={f.label}
                              disabled={!editable || busy}
                              value={value || null}
                              onChange={onChange}
                              options={Object.entries(options).map(([v, label]) => ({ value: v, label }))}
                            />
                          ) : f.kind === 'date' ? (
                            <DateField
                              label={f.label}
                              disabled={!editable || busy}
                              value={value || null}
                              onChange={onChange}
                              minDate={
                                f.key === 'follow_up_date'
                                  ? (parseApiDate(values.exam_date) ?? undefined)
                                  : undefined
                              }
                            />
                          ) : (
                            <TextField
                              label={f.label}
                              disabled={!editable || busy}
                              value={value}
                              onChange={onChange}
                              multiline={f.kind === 'memo'}
                              keyboardType={
                                f.kind === 'number' ? (f.decimal ? 'decimal-pad' : 'number-pad') : 'default'
                              }
                            />
                          )}
                          {suffix && suffix in regimens && (
                            <InfoRow
                              label="UAS7"
                              value={
                                h && value && [h, value].every((x) => /^\d+$/.test(x) && Number(x) <= 21)
                                  ? Number(h) + Number(value) + ' / 42'
                                  : '—'
                              }
                            />
                          )}
                        </View>
                      );
                    })}
                  </View>
                  {!!error && <Text tone="danger">{error}</Text>}
                  {editable && (
                    <Button
                      title="Lưu mục này vào hồ sơ"
                      disabled={!draft[name]}
                      loading={busy}
                      onPress={() => save.mutate(false)}
                    />
                  )}
                  {name === 'visit' &&
                    link('Xem bệnh án và chốt khám', () =>
                      router.push({ pathname: '/doctor/records/[id]', params: { id: String(rid) } }),
                    )}
                </>
              )}
            </Card>
          </View>
        )}
        {tab === 2 && (
          <View className="gap-3">
            {chronic && <PreVisitReportCard examId={id} />}
            <Card className="gap-3">
              <Text variant="h3">Lịch sử khám</Text>
              {link('Hẹn khám, tóm tắt và dặn dò', () => open('visit'))}
              {visits.isError ? (
                <ErrorState description={getErrorMessage(visits.error)} onRetry={() => void visits.refetch()} />
              ) : visits.isLoading ? (
                <Spinner />
              ) : (
                visits.data?.map((v) => (
                  <View key={v.exam_id} className="gap-1">
                    <Text weight="semibold">
                      Lần {v.visit_number} · {v.exam_date && formatDate(v.exam_date)}
                      {v.status === 'completed' ? ' (Đã hoàn tất)' : ' (Đang khám)'}
                    </Text>
                    {!!v.visit_summary && <Text>{v.visit_summary}</Text>}
                    {!!v.follow_up_date && <Text>Hẹn lại {formatDate(v.follow_up_date)}</Text>}
                    {v.exam_id !== id &&
                      link('Xem lần ' + v.visit_number, () =>
                        router.push({
                          pathname: '/doctor/exams/consultation',
                          params: { examId: String(v.exam_id) },
                        }),
                      )}
                  </View>
                ))
              )}
            </Card>
          </View>
        )}
        {tab === 3 && (
          <Card className="gap-3">
            <Text variant="h3">Ảnh và tài liệu của hồ sơ #{rid}</Text>
            {link('Mở kho ảnh bệnh án', () =>
              router.push({
                pathname: '/doctor/media',
                params: { recordId: String(rid), recordStatus: record.status },
              }),
            )}
            {link('Xem ảnh trong phiếu tự khai', () =>
              router.push({ pathname: '/doctor/records/[id]', params: { id: String(rid) } }),
            )}
          </Card>
        )}
      </View>
      {confirmDialog}
    </Screen>
  );
}
