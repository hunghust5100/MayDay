import { useLocalSearchParams, useRouter } from 'expo-router';
import { FlaskConical, Plus, SlidersHorizontal } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { RefreshControl, View } from 'react-native';

import { canEditClinicalRecord, isPatientUser, useSession } from '@/core/auth';
import { RecordSelector } from '@/features/medical-records';
import { useLayoutMode } from '@/shared/hooks';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorState,
  Screen,
  SectionHeader,
  SegmentedControl,
  Spinner,
  Text,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils';

import { CreateLabRequestSheet, LabPanelSheet } from '../components/LabSheets';
import { DoctorLabsWebView } from '../components/web/DoctorLabsWebView';
import { PatientLabsWebView } from '../components/web/PatientLabsWebView';
import { useLabResults } from '../hooks/useLabs';

type LabStatusFilter = 'all' | 'completed' | 'pending';

function parseRecordId(raw: string | undefined): number | null {
  if (!raw || !/^[1-9]\d*$/.test(raw)) return null;
  return Number(raw);
}

/** Cận lâm sàng — chỉ định xét nghiệm (bác sĩ) và xem kết quả theo bệnh án (bác sĩ & bệnh nhân). */
export function LabsScreen() {
  const { isDesktopWeb } = useLayoutMode();
  const router = useRouter();
  const { recordId: paramRecordId } = useLocalSearchParams<{ recordId?: string }>();
  const auth = useSession();
  const user = auth.status === 'signedIn' ? auth.user : null;
  const canRequestLabs = user ? canEditClinicalRecord(user.role_id, user.role_name) : false;

  const [recordId, setRecordId] = useState<number | null>(() => parseRecordId(paramRecordId));
  const [statusFilter, setStatusFilter] = useState<LabStatusFilter>('all');
  const [requestOpen, setRequestOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);

  const resultsQuery = useLabResults(recordId);
  const allLabs = useMemo(() => resultsQuery.data ?? [], [resultsQuery.data]);
  const filteredLabs = useMemo(() => {
    if (statusFilter === 'all') return allLabs;
    return allLabs.filter((lab) =>
      statusFilter === 'completed' ? Boolean(lab.result_value) : !lab.result_value,
    );
  }, [allLabs, statusFilter]);

  const onBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (isDesktopWeb && !isPatientUser(user)) {
    return (
      <DoctorLabsWebView
        recordId={recordId}
        initialRecordId={parseRecordId(paramRecordId)}
        onSelectRecord={setRecordId}
        canRequestLabs={canRequestLabs}
        onNavigateHome={() => router.navigate('/doctor')}
      />
    );
  }

  if (isDesktopWeb && isPatientUser(user)) {
    return (
      <PatientLabsWebView
        recordId={recordId}
        initialRecordId={parseRecordId(paramRecordId)}
        onSelectRecord={setRecordId}
        labs={allLabs}
        isLoading={resultsQuery.isLoading}
        isError={resultsQuery.isError}
        onRetry={() => void resultsQuery.refetch()}
        onNavigateHome={() => router.navigate('/patient')}
        onNavigateFollowUp={(id) =>
          router.push(
            id
              ? ({
                  pathname: '/patient/follow-up' as '/patient/follow-up',
                  params: { recordId: String(id) },
                } as never)
              : ('/patient/follow-up' as never),
          )
        }
      />
    );
  }

  return (
    <Screen
      header={
        <AppHeader
          title="Cận lâm sàng"
          onBack={onBack}
          right={
            recordId !== null && canRequestLabs ? (
              <Button
                title="Chỉ định"
                size="sm"
                leftIcon={Plus}
                onPress={() => setRequestOpen(true)}
              />
            ) : undefined
          }
        />
      }
      refreshControl={
        <RefreshControl
          refreshing={resultsQuery.isRefetching}
          onRefresh={() => {
            void resultsQuery.refetch();
          }}
        />
      }
    >
      <View className="gap-3.5 pb-8">
        <RecordSelector
          value={recordId}
          onChange={setRecordId}
          initialRecordId={parseRecordId(paramRecordId)}
        />

        {recordId !== null && canRequestLabs ? (
          <View className="flex-row gap-2">
            <Button
              title="Chỉ số 5.1 – 5.2"
              size="sm"
              variant="soft"
              leftIcon={SlidersHorizontal}
              className="flex-1"
              onPress={() => setPanelOpen(true)}
            />
            <Button
              title="Chỉ định thêm"
              size="sm"
              variant="outline"
              leftIcon={Plus}
              className="flex-1"
              onPress={() => setRequestOpen(true)}
            />
          </View>
        ) : null}

        {recordId !== null ? (
          <Card padding="lg" className="gap-3">
            <SectionHeader title={`Kết quả xét nghiệm (${filteredLabs.length})`} className="mb-0 mt-0" />
            <SegmentedControl
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'all', label: 'Tất cả' },
                { value: 'completed', label: 'Có kết quả' },
                { value: 'pending', label: 'Đang chờ' },
              ]}
            />
            {resultsQuery.isLoading ? (
              <Spinner />
            ) : resultsQuery.isError ? (
              <ErrorState onRetry={() => void resultsQuery.refetch()} />
            ) : filteredLabs.length === 0 ? (
              <EmptyState
                icon={FlaskConical}
                title={allLabs.length === 0 ? 'Chưa có dữ liệu xét nghiệm' : 'Không có mục phù hợp'}
                actionLabel={canRequestLabs && allLabs.length === 0 ? 'Nhập chỉ số 5.1 – 5.2' : undefined}
                onAction={canRequestLabs && allLabs.length === 0 ? () => setPanelOpen(true) : undefined}
              />
            ) : (
              <View className="gap-3">
                {filteredLabs.map((lab, index) => {
                  const hasResult = Boolean(lab.result_value);
                  return (
                    <View key={lab.id}>
                      {index > 0 ? <Divider className="mb-3" /> : null}
                      <View className="gap-1">
                        <View className="flex-row items-center justify-between gap-2">
                          <Text weight="bold" className="min-w-0 flex-1">
                            {lab.test_name}
                          </Text>
                          <Badge
                            label={hasResult ? 'Có kết quả' : 'Đang chờ'}
                            tone={hasResult ? 'success' : 'warning'}
                            dot={false}
                          />
                        </View>
                        {lab.description ? (
                          <Text variant="caption" tone="muted">
                            {lab.description}
                          </Text>
                        ) : null}
                        <Text variant="caption" tone={hasResult ? 'default' : 'muted'}>
                          Kết quả: {lab.result_value || 'Chưa có kết quả'}
                          {lab.reference_range ? ` (Tham chiếu: ${lab.reference_range})` : ''}
                        </Text>
                        {lab.note ? (
                          <Text variant="caption" tone="muted">
                            Ghi chú: {lab.note}
                          </Text>
                        ) : null}
                        {lab.created_at ? (
                          <Text variant="tiny" tone="subtle">
                            {formatDateTime(lab.created_at)}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </Card>
        ) : (
          <EmptyState icon={FlaskConical} title="Chọn bệnh án để xem xét nghiệm" />
        )}
      </View>

      <CreateLabRequestSheet
        visible={requestOpen}
        recordId={recordId}
        onClose={() => setRequestOpen(false)}
      />

      <LabPanelSheet
        visible={panelOpen}
        recordId={recordId}
        onClose={() => setPanelOpen(false)}
      />
    </Screen>
  );
}
