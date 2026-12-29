import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Platform } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { useSession } from '@/core/auth';
import { secureStorage } from '@/core/storage';
import { useLayoutMode } from '@/shared/hooks';
import { AppHeader, ErrorState, Screen, Spinner } from '@/shared/ui';

import { useVisitAccess } from '../clinical/access';
import type { Values } from '../clinical/sections';
import { ConsultationMobileView } from '../components/mobile/ConsultationMobileView';
import { DoctorConsultationWebView } from '../components/web/DoctorConsultationWebView';
import { useExamDetail } from '../hooks/useExams';

type Draft = Record<string, Values>;

async function readDraft(key: string): Promise<Draft> {
  if (Platform.OS === 'web') {
    try {
      const raw = sessionStorage.getItem(key);
      if (!raw) return {};
      const parsed: unknown = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Draft) : {};
    } catch {
      return {};
    }
  }
  return (await secureStorage.getJSON<Draft>(key)) ?? {};
}

async function writeDraft(key: string, draft: Draft) {
  const empty = !Object.keys(draft).length;
  if (Platform.OS === 'web') {
    try {
      if (empty) sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, JSON.stringify(draft));
    } catch {
      // Bỏ qua khi trình duyệt chặn sessionStorage (chế độ ẩn danh / đầy bộ nhớ).
    }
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
    queryFn: () => readDraft(key),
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

  const recordData = record.data;
  return (
    <ConsultationMobileView
      key={key}
      storageKey={key}
      exam={exam.data}
      record={recordData}
      editable={editable}
      initial={editable ? draft.data : {}}
      onWriteDraft={writeDraft}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/doctor/exams'))}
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
      onOpenFullMedia={() =>
        router.push({
          pathname: '/doctor/media',
          params: {
            recordId: String(recordData.medical_record_id),
            recordStatus: recordData.status,
          },
        })
      }
    />
  );
}
