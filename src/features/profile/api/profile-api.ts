import { api } from '@/core/api';
import type { SessionUser } from '@/core/auth';

import type { PatientProfile, UpdateProfileRequest } from '../types';

export const profileApi = {
  /** profile01 */
  get: (signal?: AbortSignal) => api.get<PatientProfile>('/profile', { signal }),
  /** profile02 */
  update: (body: UpdateProfileRequest) => api.put<PatientProfile>('/profile', body),
  /** Cập nhật ảnh đại diện (dùng chung mọi vai trò). */
  updateAvatar: (avatarUrl: string | null) =>
    api.put<SessionUser>('/auth/avatar', { avatar_url: avatarUrl }),
};
