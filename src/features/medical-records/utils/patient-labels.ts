import { formatDateTime } from '@/shared/utils';

import type { MedicalRecord } from '../types';

/** Tên hiển thị thân thiện cho hồ sơ bệnh án trên giao diện Bệnh nhân (không chứa #ID kỹ thuật). */
export function getPatientRecordTitle(record: Pick<MedicalRecord, 'record_type'>): string {
  if (record.record_type === 'CAP') return 'Hồ sơ mày đay cấp';
  if (record.record_type === 'MAN') return 'Hồ sơ mày đay mạn';
  return 'Hồ sơ bệnh án';
}

/** Mô tả phụ thân thiện cho thẻ bệnh án trên giao diện Bệnh nhân (không chứa #ID hay dấu "–"). */
export function getPatientRecordDescription(
  record: Pick<
    MedicalRecord,
    | 'record_type'
    | 'status'
    | 'created_at'
    | 'first_examination_at'
    | 'initial_clinic_diagnosis'
    | 'referral_diagnosis'
    | 'assigned_doctor_name'
    | 'template_id'
  >,
): string {
  const dateRaw = record.first_examination_at || record.created_at;
  const formattedDate = dateRaw ? formatDateTime(dateRaw, '') : '';
  const summary =
    record.initial_clinic_diagnosis?.trim() ||
    record.referral_diagnosis?.trim() ||
    (record.assigned_doctor_name ? `BS. ${record.assigned_doctor_name}` : '');

  const parts = [formattedDate || null, summary || null].filter(Boolean);
  if (parts.length > 0) return parts.join(' · ');

  if (record.status === 'pending' || record.status === 'draft') {
    return 'Hồ sơ tự khai · Chờ bác sĩ tiếp nhận';
  }
  if (record.status === 'in_progress') {
    return 'Đang được bác sĩ theo dõi khám';
  }
  if (record.status === 'completed') {
    return 'Đã hoàn tất thăm khám';
  }
  if (record.status === 'cancelled') {
    return 'Hồ sơ đã hủy';
  }
  return record.template_id ? 'Theo biểu mẫu khai báo' : 'Hồ sơ khám bệnh';
}
