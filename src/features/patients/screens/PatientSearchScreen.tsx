import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Plus, SlidersHorizontal, UsersRound } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { canCreatePatient, useSession } from '@/core/auth';
import { GENDER_OPTIONS, genderLabel } from '@/shared/constants';
import { NumberField, SearchBar } from '@/shared/form';
import { useLayoutMode, useLazyTabEnabled } from '@/shared/hooks';
import {
  Avatar,
  BottomSheet,
  Button,
  Card,
  Chip,
  ListItem,
  PaginatedList,
  Screen,
  ScreenTitle,
  SegmentedControl,
  Text,
} from '@/shared/ui';
import { formatPhone } from '@/shared/utils';

import { VisitQueue } from '../components/VisitQueue';
import { DoctorPatientsWebView } from '../components/web/DoctorPatientsWebView';
import { usePatients } from '../hooks/usePatients';
import { patientFilterSchema } from '../schemas';
import type { PatientFilters } from '../types';

type MobilePatientsTab = 'queue' | 'search';

export function PatientSearchScreen() {
  const { isDesktopWeb } = useLayoutMode();
  const lazyEnabled = useLazyTabEnabled();
  const router = useRouter();
  const client = useQueryClient();
  const { user } = useSession();
  const [mode, setMode] = useState<MobilePatientsTab>('queue');
  const [search, setSearch] = useState('');
  const [keyword, setKeyword] = useState('');
  const [filters, setFilters] = useState<PatientFilters>({});
  const [open, setOpen] = useState(false);
  const [gender, setGender] = useState('');
  const [min, setMin] = useState<number | null>(null);
  const [max, setMax] = useState<number | null>(null);
  const [error, setError] = useState('');

  const query = usePatients(
    { ...filters, keyword: keyword.trim() || undefined },
    !isDesktopWeb && lazyEnabled && mode === 'search',
  );

  if (isDesktopWeb) {
    return (
      <DoctorPatientsWebView
        canCreatePatient={Boolean(user && canCreatePatient(user.role_id, user.role_name))}
        onNavigateHome={() => router.navigate('/doctor')}
        onCreatePatient={() => router.push('/doctor/patients/new')}
        onOpenPatient={(patient) => {
          client.setQueryData(['patients', 'selected', patient.user_id], patient);
          router.push(`/doctor/patients/${patient.user_id}`);
        }}
        onOpenPatientById={(patientId) => router.push(`/doctor/patients/${patientId}`)}
        onOpenRecord={(recordId) => router.push(`/doctor/records/${recordId}`)}
        onOpenExams={(recordId) =>
          router.push({ pathname: '/doctor/exams', params: { recordId: String(recordId) } })
        }
        onOpenConsultation={(examId) =>
          router.push({
            pathname: '/doctor/exams/consultation',
            params: { examId: String(examId) },
          })
        }
      />
    );
  }

  const activeFilters =
    Number(Boolean(filters.gender)) + Number(filters.min_year != null || filters.max_year != null);
  const yearChipLabel =
    filters.min_year != null && filters.max_year != null
      ? filters.min_year === filters.max_year
        ? `Năm sinh ${filters.min_year}`
        : `Năm sinh ${filters.min_year}–${filters.max_year}`
      : filters.min_year != null
        ? `Từ năm ${filters.min_year}`
        : filters.max_year != null
          ? `Đến năm ${filters.max_year}`
          : null;
  const filterChips = [
    filters.gender
      ? {
          key: 'gender',
          label: `Giới tính: ${genderLabel(filters.gender) ?? filters.gender}`,
          onRemove: () => setFilters((prev) => ({ ...prev, gender: undefined })),
        }
      : null,
    yearChipLabel
      ? {
          key: 'year',
          label: yearChipLabel,
          onRemove: () => setFilters((prev) => ({ ...prev, min_year: undefined, max_year: undefined })),
        }
      : null,
  ].filter((chip): chip is { key: string; label: string; onRemove: () => void } => chip !== null);

  const openFilters = () => {
    setGender(filters.gender ?? '');
    setMin(filters.min_year ?? null);
    setMax(filters.max_year ?? null);
    setError('');
    setOpen(true);
  };

  const applyFilters = () => {
    const parsed = patientFilterSchema.safeParse({ min_year: min, max_year: max });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    setFilters({
      gender: gender ? (gender as PatientFilters['gender']) : undefined,
      min_year: min ?? undefined,
      max_year: max ?? undefined,
    });
    setOpen(false);
  };

  return (
    <Screen
      scroll={false}
      header={
        <ScreenTitle
          title="Bệnh nhân"
          right={
            user &&
            canCreatePatient(user.role_id, user.role_name) && (
              <Button
                title="Thêm"
                size="sm"
                leftIcon={Plus}
                onPress={() => router.push('/doctor/patients/new')}
              />
            )
          }
        />
      }
    >
      <View className="gap-2.5 pb-2.5">
        <SegmentedControl
          value={mode}
          onChange={setMode}
          options={[
            { value: 'queue', label: 'Hàng chờ khám' },
            { value: 'search', label: 'Tra cứu BN' },
          ]}
        />

        {mode === 'search' ? (
          <>
            <SearchBar
              value={search}
              onChange={setSearch}
              onSearch={setKeyword}
              placeholder="Tên hoặc số điện thoại"
            />
            <View className="flex-row flex-wrap items-center justify-between gap-2">
              <Button
                title={activeFilters ? `Bộ lọc (${activeFilters})` : 'Bộ lọc'}
                size="sm"
                leftIcon={SlidersHorizontal}
                variant="soft"
                onPress={openFilters}
              />
              {query.data ? (
                <Text variant="caption" tone="muted" accessibilityLiveRegion="polite">
                  {query.total} bệnh nhân
                </Text>
              ) : null}
            </View>
            {filterChips.length > 0 ? (
              <View className="flex-row flex-wrap items-center gap-2">
                {filterChips.map((chip) => (
                  <Chip key={chip.key} variant="soft" label={chip.label} onRemove={chip.onRemove} />
                ))}
                {filterChips.length > 1 ? (
                  <Button
                    title="Xóa tất cả"
                    size="sm"
                    variant="ghost"
                    onPress={() => setFilters({})}
                  />
                ) : null}
              </View>
            ) : null}
          </>
        ) : null}
      </View>

      {mode === 'queue' ? (
        <VisitQueue enabled={lazyEnabled} />
      ) : (
        <PaginatedList
          {...query.listProps}
          padded={false}
          keyExtractor={(p) => String(p.user_id)}
          emptyIcon={UsersRound}
          emptyTitle="Không tìm thấy bệnh nhân"
          renderItem={({ item }) => (
            <Card padding="none" className="px-3">
              <ListItem
                leading={<Avatar name={item.full_name} size="sm" />}
                title={item.full_name}
                description={[
                  formatPhone(item.phone) || item.phone,
                  genderLabel(item.gender),
                  item.year_of_birth ? String(item.year_of_birth) : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
                onPress={() => {
                  client.setQueryData(['patients', 'selected', item.user_id], item);
                  router.push(`/doctor/patients/${item.user_id}`);
                }}
              />
            </Card>
          )}
        />
      )}

      <BottomSheet
        visible={open}
        onClose={() => setOpen(false)}
        title="Lọc bệnh nhân"
        fixedHeight
        footer={
          <View className="flex-row items-stretch gap-2">
            <Button
              title="Xóa bộ lọc"
              size="sm"
              variant="ghost"
              className="min-w-0 flex-1 self-stretch"
              onPress={() => {
                setFilters({});
                setOpen(false);
              }}
            />
            <Button
              title="Áp dụng"
              size="sm"
              className="min-w-0 flex-1 self-stretch"
              onPress={applyFilters}
            />
          </View>
        }
      >
        <ScrollView
          className="min-h-0 flex-1"
          keyboardShouldPersistTaps="handled"
          contentContainerClassName="gap-3 pb-2"
        >
          <Text variant="label">Giới tính</Text>
          <SegmentedControl
            wrap
            value={gender}
            onChange={setGender}
            options={[{ value: '', label: 'Tất cả' }, ...GENDER_OPTIONS]}
          />
          <NumberField
            label="Năm sinh từ"
            value={min}
            onChange={(value) => {
              setMin(value);
              setError('');
            }}
            maxLength={4}
          />
          <NumberField
            label="Đến năm"
            value={max}
            onChange={(value) => {
              setMax(value);
              setError('');
            }}
            maxLength={4}
          />
          {error ? (
            <Text tone="danger" accessibilityRole="alert">
              {error}
            </Text>
          ) : null}
        </ScrollView>
      </BottomSheet>
    </Screen>
  );
}
