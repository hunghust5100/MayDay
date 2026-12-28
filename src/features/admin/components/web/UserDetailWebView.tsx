import {
  ArrowLeft,
  Building2,
  CircleUserRound,
  Hospital,
  Lock,
  LockOpen,
  MapPin,
  Pencil,
  Phone,
  Shield,
  Trash2,
} from 'lucide-react-native';
import { ScrollView, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import type { RoleGroup } from '@/core/auth';
import {
  Avatar,
  Button,
  Card,
  ConfirmDialog,
  Divider,
  ErrorState,
  Icon,
  InfoGrid,
  Spinner,
  Text,
  WebDetailLayout,
  WebPageHeader,
  WebStatusPill,
} from '@/shared/ui';
import { genderLabel } from '@/shared/constants';
import { cn, formatDate, formatDateTime, formatPhone } from '@/shared/utils';

import { isPatientDetail, type Staff, type UserDetail } from '../../types';
import { AssignWorkplaceSheet } from '../AssignWorkplaceSheet';
import { useWorkplaceText } from '../WorkplaceText';

export type UserDetailWebViewProps = {
  user?: UserDetail;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
  isSelf: boolean;
  locked: boolean;
  avatarUrl?: string | null;
  userGroup: RoleGroup | null;
  staffProfile: Staff | null;
  roleName: string;
  dialog: 'lock' | 'delete' | null;
  onOpenDialog: (dialog: 'lock' | 'delete') => void;
  onCloseDialog: () => void;
  onConfirmLock: () => void;
  lockPending: boolean;
  onConfirmDelete: () => void;
  deletePending: boolean;
  assignOpen: boolean;
  onOpenAssign: () => void;
  onCloseAssign: () => void;
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateUsers: () => void;
  onEdit: () => void;
};

function StaffWorkplaceCard({
  staff,
  onAssign,
}: {
  staff: Staff;
  onAssign: () => void;
}) {
  const workplace = useWorkplaceText(staff.branch_id);
  const branchText = staff.branch_name || workplace?.branch;

  return (
    <Card padding="lg" className="gap-4">
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-row items-center gap-2">
          <Icon as={Building2} size={18} color="primary" />
          <Text variant="h3">Vị trí công tác</Text>
        </View>
        <Button
          title="Phân công công tác"
          variant="soft"
          size="sm"
          leftIcon={MapPin}
          onPress={onAssign}
        />
      </View>

      <View className="flex-row items-center gap-3.5 rounded-input border border-border bg-bg p-4">
        <View className="h-11 w-11 shrink-0 items-center justify-center rounded-tile bg-primary-soft">
          <Icon as={Hospital} size={20} color="primary-strong" />
        </View>
        <View className="min-w-0 flex-1 gap-0.5">
          <Text variant="tiny" tone="muted">
            Chi nhánh trực thuộc
          </Text>
          {branchText ? (
            <Text weight="semibold">{branchText}</Text>
          ) : (
            <Text tone="muted">Chưa được phân công vị trí công tác.</Text>
          )}
        </View>
      </View>
    </Card>
  );
}

/** Giao diện Chi tiết Người dùng Desktop Web (2 cột `WebDetailLayout` + `WebModal` phân công). */
export function UserDetailWebView({
  user,
  isLoading,
  error,
  onRetry,
  isSelf,
  locked,
  avatarUrl,
  userGroup,
  staffProfile,
  roleName,
  dialog,
  onOpenDialog,
  onCloseDialog,
  onConfirmLock,
  lockPending,
  onConfirmDelete,
  deletePending,
  assignOpen,
  onOpenAssign,
  onCloseAssign,
  onBack,
  onNavigateHome,
  onNavigateUsers,
  onEdit,
}: UserDetailWebViewProps) {
  const patientProfile = user && isPatientDetail(user) ? user.profile : null;
  const patientAddress = patientProfile
    ? [patientProfile.hamlet_address, patientProfile.commune_address, patientProfile.city_address]
        .filter(Boolean)
        .join(', ')
    : '';
  const personAddress = user
    ? [user.street_address, user.ward_commune, user.province_city].filter(Boolean).join(', ')
    : '';
  const nextOfKinText =
    patientProfile && (patientProfile.next_of_kin_name || patientProfile.next_of_kin_phone)
      ? [
          patientProfile.next_of_kin_name,
          patientProfile.next_of_kin_phone ? formatPhone(patientProfile.next_of_kin_phone) : null,
        ]
          .filter(Boolean)
          .join(' · ')
      : null;

  return (
    <View className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-8 py-7 xl:px-10"
        showsVerticalScrollIndicator={false}
      >
        <View className="mx-auto w-full max-w-[1200px]">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Tổng quan', onPress: onNavigateHome },
              { label: 'Người dùng', onPress: onNavigateUsers },
              { label: user?.full_name || 'Chi tiết người dùng' },
            ]}
            title={user?.full_name || 'Chi tiết người dùng'}
            badge={
              user ? (
                <WebStatusPill
                  label={locked ? 'Đã khóa' : 'Đang hoạt động'}
                  tone={locked ? 'danger' : 'success'}
                />
              ) : undefined
            }
            actions={
              <Button
                title="Quay lại"
                variant="outline"
                size="sm"
                leftIcon={ArrowLeft}
                onPress={onBack}
              />
            }
          />

          {isLoading ? (
            <Card padding="lg" className="items-center py-14">
              <Spinner />
            </Card>
          ) : error && !user ? (
            <Card padding="lg">
              <ErrorState description={getErrorMessage(error)} onRetry={onRetry} />
            </Card>
          ) : user ? (
            <WebDetailLayout
              asideWidth={340}
              asidePosition="right"
              main={
                <>
                  <Card padding="lg" className="gap-4">
                    <View className="flex-row items-center gap-2">
                      <Icon as={CircleUserRound} size={18} color="primary" />
                      <Text variant="h3">Thông tin tài khoản & cá nhân</Text>
                    </View>
                    <Divider />
                    <InfoGrid
                      columns={2}
                      items={[
                        { label: 'Họ và tên', value: user.full_name },
                        { label: 'Tên đăng nhập', value: user.username || formatPhone(user.phone) },
                        { label: 'Vai trò', value: roleName },
                        {
                          label: 'Giới tính',
                          value: genderLabel(patientProfile?.gender ?? user.gender) ?? '—',
                        },
                        ...(userGroup !== 'patient'
                          ? [
                              { label: 'Năm sinh', value: user.date_of_birth ?? null },
                              { label: 'Địa chỉ', value: personAddress || null },
                            ]
                          : []),
                        { label: 'Ngày tạo tài khoản', value: formatDate(user.created_at) },
                      ]}
                    />
                  </Card>

                  {userGroup === 'patient' && (
                    <Card padding="lg" className="gap-4">
                      <View className="flex-row items-center gap-2">
                        <Icon as={CircleUserRound} size={18} color="primary" />
                        <Text variant="h3">Hồ sơ bệnh nhân</Text>
                      </View>
                      <Divider />
                      {patientProfile ? (
                        <InfoGrid
                          columns={2}
                          items={[
                            { label: 'Năm sinh', value: patientProfile.year_of_birth },
                            { label: 'Nghề nghiệp', value: patientProfile.career },
                            { label: 'Dân tộc', value: patientProfile.ethnic },
                            { label: 'Địa chỉ', value: patientAddress || null },
                            { label: 'Số thẻ BHYT', value: patientProfile.health_insurance_number },
                            {
                              label: 'Hiệu lực BHYT',
                              value: patientProfile.health_insurance_validate
                                ? formatDate(patientProfile.health_insurance_validate)
                                : null,
                            },
                            { label: 'Người nhà liên hệ', value: nextOfKinText },
                            {
                              label: 'Khám lần đầu',
                              value: patientProfile.first_visit
                                ? formatDateTime(patientProfile.first_visit)
                                : null,
                            },
                          ]}
                        />
                      ) : (
                        <InfoGrid
                          columns={2}
                          items={[
                            { label: 'Giới tính', value: genderLabel(user.gender) },
                            { label: 'Năm sinh', value: user.date_of_birth ?? null },
                          ]}
                        />
                      )}
                    </Card>
                  )}

                  {userGroup === 'staff' && staffProfile ? (
                    <StaffWorkplaceCard staff={staffProfile} onAssign={onOpenAssign} />
                  ) : null}
                </>
              }
              aside={
                <>
                  <Card padding="lg" className="items-center gap-3">
                    <View className="relative">
                      <Avatar uri={avatarUrl} name={user.full_name} size="xl" />
                      <View
                        className={cn(
                          'absolute bottom-0.5 right-0.5 h-4 w-4 rounded-full border-2 border-surface',
                          locked ? 'bg-danger' : 'bg-success',
                        )}
                      />
                    </View>
                    <View className="items-center gap-1">
                      <Text variant="h2" align="center">
                        {user.full_name}
                      </Text>
                      <View className="flex-row items-center gap-1.5">
                        <Icon as={Phone} size={14} color="primary" />
                        <Text variant="caption" tone="muted">
                          {formatPhone(user.phone)}
                        </Text>
                      </View>
                    </View>
                    <View className="flex-row flex-wrap items-center justify-center gap-2">
                      <View className="rounded-full bg-primary-soft px-2.5 py-1">
                        <Text className="font-sans-semibold text-xs text-primary-strong">
                          {roleName}
                        </Text>
                      </View>
                      <WebStatusPill
                        label={locked ? 'Đã khóa' : 'Đang hoạt động'}
                        tone={locked ? 'danger' : 'success'}
                      />
                    </View>
                    <Text variant="tiny" tone="muted">
                      Tạo ngày: {formatDate(user.created_at)}
                    </Text>
                  </Card>

                  <Card padding="lg" className="gap-3">
                    <Text variant="h3">Thao tác</Text>

                    <Button
                      title="Chỉnh sửa thông tin"
                      variant="outline"
                      size="sm"
                      leftIcon={Pencil}
                      fullWidth
                      onPress={onEdit}
                    />

                    {staffProfile ? (
                      <Button
                        title="Phân công công tác"
                        variant="soft"
                        size="sm"
                        leftIcon={MapPin}
                        fullWidth
                        onPress={onOpenAssign}
                      />
                    ) : null}

                    <Divider className="my-1" />

                    {isSelf ? (
                      <View className="flex-row items-start gap-2.5 rounded-input border border-primary/20 bg-primary-soft/50 p-3">
                        <Icon as={Shield} size={18} color="primary" />
                        <Text variant="caption" className="flex-1 leading-[19px]">
                          Đây là tài khoản của bạn – không thể tự khóa hoặc xóa.
                        </Text>
                      </View>
                    ) : (
                      <View className="gap-2.5">
                        <Button
                          title={locked ? 'Mở khóa tài khoản' : 'Khóa tài khoản'}
                          variant="outline"
                          size="sm"
                          leftIcon={locked ? LockOpen : Lock}
                          fullWidth
                          onPress={() => onOpenDialog('lock')}
                        />
                        <Button
                          title="Xóa người dùng"
                          variant="danger-soft"
                          size="sm"
                          leftIcon={Trash2}
                          fullWidth
                          onPress={() => onOpenDialog('delete')}
                        />
                      </View>
                    )}
                  </Card>
                </>
              }
            />
          ) : null}
        </View>
      </ScrollView>

      {user && (
        <>
          <ConfirmDialog
            visible={dialog === 'lock'}
            icon={locked ? LockOpen : Lock}
            destructive={!locked}
            title={locked ? 'Mở khóa tài khoản?' : 'Khóa tài khoản?'}
            description={
              locked
                ? `${user.full_name} sẽ đăng nhập lại được.`
                : `${user.full_name} sẽ không đăng nhập được cho đến khi được mở khóa.`
            }
            confirmLabel={locked ? 'Mở khóa' : 'Khóa'}
            loading={lockPending}
            onCancel={onCloseDialog}
            onConfirm={onConfirmLock}
          />
          <ConfirmDialog
            visible={dialog === 'delete'}
            icon={Trash2}
            destructive
            title="Xóa người dùng?"
            description={`Xóa vĩnh viễn tài khoản ${user.full_name}. Các bệnh án liên quan vẫn được giữ lại.`}
            confirmLabel="Xóa"
            loading={deletePending}
            onCancel={onCloseDialog}
            onConfirm={onConfirmDelete}
          />
          {staffProfile && (
            <AssignWorkplaceSheet
              visible={assignOpen}
              staff={staffProfile}
              onClose={onCloseAssign}
            />
          )}
        </>
      )}
    </View>
  );
}
