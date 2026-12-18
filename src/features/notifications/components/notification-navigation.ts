import type { RoleGroup } from '@/core/auth';

import type { Notification } from '../types';

type NotificationRoute =
  | '/patient/prescriptions'
  | '/doctor/prescriptions'
  | '/patient/labs'
  | '/doctor/labs'
  | '/patient/follow-up';

/** Route cấp module đã tồn tại hoặc màn dặn dò/tái khám của bệnh nhân. */
export function getNotificationRoute(notification: Notification, roleGroup: RoleGroup): NotificationRoute | null {
  const refNum =
    typeof notification.reference_id === 'number'
      ? notification.reference_id
      : Number(notification.reference_id);
  if (roleGroup === 'admin') return null;

  const notificationType: string = notification.type;
  if (
    roleGroup === 'patient' &&
    (notificationType === 'appointment' ||
      notificationType === 'follow_up' ||
      notificationType === 'doctor_advice' ||
      notificationType === 'instructions')
  ) {
    return '/patient/follow-up';
  }

  if (!Number.isInteger(refNum) || refNum <= 0) return null;
  if (notification.type === 'prescription') {
    return roleGroup === 'patient' ? '/patient/prescriptions' : '/doctor/prescriptions';
  }
  if (notification.type === 'lab_result') {
    return roleGroup === 'patient' ? '/patient/labs' : '/doctor/labs';
  }
  return null;
}
