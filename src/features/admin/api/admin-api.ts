import { api, ApiError } from '@/core/api';
import { getRoleGroup } from '@/core/auth';
import { normalizeGender } from '@/shared/constants';
import type { PatientProfile } from '@/features/profile';

import type {
  AdminStaffSummary,
  AssignPermissionsResult,
  AssignWorkplaceRequest,
  CreatedUser,
  CreateRoleRequest,
  CreateStaffRequest,
  CreateUserRequest,
  EditUserRequest,
  Permission,
  PermissionRequest,
  Role,
  Staff,
  UpdateRoleRequest,
  UserDetail,
  UserListItem,
  UserListQuery,
} from '../types';

function toActiveInt(raw: unknown): number {
  if (typeof raw === 'boolean') return raw ? 1 : 0;
  return Number(raw) === 1 ? 1 : 0;
}

function normalizeUserItem(raw: Record<string, unknown>): UserListItem {
  return {
    user_id: Number(raw.user_id ?? 0),
    person_id: raw.person_id === undefined ? undefined : Number(raw.person_id),
    username: raw.username ? String(raw.username) : undefined,
    full_name: String(raw.full_name ?? ''),
    phone: String(raw.phone_number ?? raw.phone ?? ''),
    role_id: Number(raw.role_id ?? 0),
    role_name: raw.role_name ? String(raw.role_name) : undefined,
    avatar_url: raw.avatar_url ? String(raw.avatar_url) : null,
    is_active: toActiveInt(raw.is_active),
    created_at: String(raw.created_at ?? ''),
    updated_at: raw.updated_at ? String(raw.updated_at) : undefined,
  };
}

function normalizeRole(raw: Record<string, unknown>): Role {
  const roleId = Number(raw.role_id ?? raw.id ?? 0);
  const roleName = String(raw.role_name ?? raw.name ?? '');
  const displayName = String(raw.display_name ?? raw.role_description ?? raw.description ?? roleName);
  const roleDescription = raw.role_description ?? raw.description ?? null;
  return {
    id: roleId,
    role_id: roleId,
    name: roleName,
    role_name: roleName,
    display_name: displayName,
    description: displayName || (roleDescription ? String(roleDescription) : null),
    role_description: roleDescription ? String(roleDescription) : null,
    parent_role_id: raw.parent_role_id === undefined || raw.parent_role_id === null ? null : Number(raw.parent_role_id),
  };
}

function normalizePermission(raw: Record<string, unknown>): Permission {
  const permissionId = Number(raw.permission_id ?? raw.id ?? 0);
  const permissionName = String(raw.permission_name ?? raw.name ?? '');
  return {
    id: permissionId,
    permission_id: permissionId,
    name: permissionName,
    permission_name: permissionName,
    description: raw.description ? String(raw.description) : null,
    permission_group: raw.permission_group ? String(raw.permission_group) : null,
  };
}

function normalizeStaffSummary(raw: Record<string, unknown>): AdminStaffSummary {
  return {
    person_id: Number(raw.person_id ?? 0),
    full_name: String(raw.full_name ?? ''),
    phone: String(raw.phone_number ?? raw.phone ?? ''),
    branch_id: raw.branch_id === undefined || raw.branch_id === null ? null : Number(raw.branch_id),
    branch_name: raw.branch_name ? String(raw.branch_name) : null,
  };
}

function isServerNullKeywordBug(err: unknown) {
  return err instanceof ApiError && (err.httpStatus === 500 || err.code === '1012');
}

export const adminApi = {
  users: async ({ page, limit, ...filters }: UserListQuery, signal?: AbortSignal) => {
    const query = {
      keyword: filters.keyword,
      role_id: filters.role_id,
      is_active: filters.is_active,
      page,
      page_size: limit,
    };
    try {
      const res = await api.getPage<Record<string, unknown>>('/admin/users', { query, signal });
      return { ...res, items: res.items.map(normalizeUserItem) };
    } catch (err) {
      if (!filters.keyword?.trim() && isServerNullKeywordBug(err)) {
        const res = await api.getPage<Record<string, unknown>>('/admin/users', {
          query: { ...query, keyword: '%' },
          signal,
        });
        return { ...res, items: res.items.map(normalizeUserItem) };
      }
      throw err;
    }
  },

  user: async (id: number, signal?: AbortSignal): Promise<UserDetail> => {
    const raw = await api.get<Record<string, unknown>>(`/admin/users/${id}`, { signal });
    const base = normalizeUserItem(raw);
    const personId = base.person_id ?? base.user_id;
    const rawGender = normalizeGender(raw.gender ? String(raw.gender) : null) ?? null;

    let profile: Staff | PatientProfile | null = null;
    let personRaw: Record<string, unknown> | null = null;
    const personFetch =
      personId > 0
        ? api.get<Record<string, unknown>>(`/admin/persons/${personId}`, { signal }).catch(() => null)
        : Promise.resolve(null);

    const roleGroup = getRoleGroup(base.role_id, base.role_name);

    if (personId > 0) {
      if (roleGroup === 'patient') {
        const [pat, fetchedPerson] = await Promise.all([
          api.get<Record<string, unknown>>(`/admin/patients/${personId}`, { signal }).catch(() => null),
          personFetch,
        ]);
        personRaw = fetchedPerson;
        const resolvedAvatarUrl =
          base.avatar_url ?? (personRaw?.avatar_url ? String(personRaw.avatar_url) : null);
        const resolvedGender =
          normalizeGender(pat?.gender ? String(pat.gender) : null) ??
          normalizeGender(personRaw?.gender ? String(personRaw.gender) : null) ??
          rawGender;
        const rawDob = pat?.date_of_birth ?? personRaw?.date_of_birth ?? raw.date_of_birth;
        const resolvedDob = rawDob === undefined || rawDob === null ? null : Number(rawDob);
        const street = pat?.street_address ?? personRaw?.street_address;
        const ward = pat?.ward_commune ?? personRaw?.ward_commune;
        const province = pat?.province_city ?? personRaw?.province_city;

        profile = {
          user_id: base.user_id,
          person_id: personId,
          full_name: String(pat?.full_name ?? personRaw?.full_name ?? base.full_name),
          phone: String(pat?.phone_number ?? personRaw?.phone_number ?? base.phone),
          role_id: base.role_id,
          avatar_url: resolvedAvatarUrl,
          is_active: base.is_active,
          gender: resolvedGender,
          year_of_birth: Number.isFinite(resolvedDob) ? resolvedDob : null,
          career: pat?.occupation ? String(pat.occupation) : null,
          ethnic: pat?.ethnicity ? String(pat.ethnicity) : null,
          hamlet_address: street ? String(street) : null,
          commune_address: ward ? String(ward) : null,
          city_address: province ? String(province) : null,
          work_place: null,
          health_insurance_number: pat?.health_insurance_number ? String(pat.health_insurance_number) : null,
          health_insurance_validate: pat?.health_insurance_valid_until ? String(pat.health_insurance_valid_until) : null,
          next_of_kin_name: pat?.emergency_contact_name_and_address ? String(pat.emergency_contact_name_and_address) : null,
          next_of_kin_phone: pat?.emergency_contact_phone_number ? String(pat.emergency_contact_phone_number) : null,
          first_visit: null,
          created_at: base.created_at,
        };
      } else {
        const [st, fetchedPerson] = await Promise.all([
          roleGroup === 'staff'
            ? api.get<Record<string, unknown>>(`/admin/staff/${personId}`, { signal }).catch(() => null)
            : Promise.resolve(null),
          personFetch,
        ]);
        personRaw = fetchedPerson;
        const resolvedGender =
          normalizeGender(personRaw?.gender ? String(personRaw.gender) : null) ?? rawGender;
        if (st) {
          profile = {
            user_id: base.user_id,
            person_id: personId,
            full_name: String(st.full_name ?? personRaw?.full_name ?? base.full_name),
            gender: resolvedGender,
            branch_id: st.branch_id === undefined || st.branch_id === null ? null : Number(st.branch_id),
            branch_name: st.branch_name ? String(st.branch_name) : null,
            created_at: base.created_at,
          };
        }
      }
    }

    const avatarUrl = base.avatar_url ?? (personRaw?.avatar_url ? String(personRaw.avatar_url) : null);
    const resolvedGender =
      normalizeGender(personRaw?.gender ? String(personRaw.gender) : null) ?? rawGender;
    const rawDob = personRaw?.date_of_birth ?? raw.date_of_birth;
    const resolvedDob = rawDob === undefined || rawDob === null ? null : Number(rawDob);

    return {
      ...base,
      avatar_url: avatarUrl,
      date_of_birth: Number.isFinite(resolvedDob) ? resolvedDob : null,
      gender: resolvedGender,
      street_address: personRaw?.street_address ? String(personRaw.street_address) : null,
      ward_commune: personRaw?.ward_commune ? String(personRaw.ward_commune) : null,
      province_city: personRaw?.province_city ? String(personRaw.province_city) : null,
      profile,
    };
  },

  createUser: async (body: CreateUserRequest): Promise<CreatedUser> => {
    const person = await api.post<Record<string, unknown>>('/admin/persons', {
      full_name: body.full_name,
      phone_number: body.phone,
      gender: normalizeGender(body.gender),
    });
    const personId = Number(person.person_id);
    const created = await api.post<Record<string, unknown>>('/admin/users', {
      person_id: personId,
      role_id: body.role_id,
      username: body.username?.trim() || body.phone,
      password: body.password,
      is_active: Boolean(body.is_active),
    });
    if (body.branch_id && personId) {
      await api.post<Record<string, unknown>>('/admin/staff', {
        person_id: personId,
        branch_id: body.branch_id,
      });
    }
    return {
      user_id: Number(created.user_id),
      person_id: personId,
      username: String(created.username ?? body.phone),
      full_name: body.full_name,
      phone: body.phone,
      role_id: Number(created.role_id ?? body.role_id),
      is_active: toActiveInt(created.is_active),
      created_at: String(created.created_at ?? ''),
    };
  },

  createStaff: async (body: CreateStaffRequest): Promise<CreatedUser> => {
    const created = await adminApi.createUser({
      full_name: body.full_name,
      phone: body.phone,
      password: body.password,
      gender: body.gender,
      role_id: body.role_id,
      is_active: true,
    });
    if (created.person_id) {
      await api.post<Record<string, unknown>>('/admin/staff', {
        person_id: created.person_id,
        branch_id: body.branch_id,
      });
    }
    return created;
  },

  editUser: async (id: number, body: EditUserRequest): Promise<UserListItem> => {
    let latestRaw: Record<string, unknown> | null = null;
    if (body.is_active !== undefined || body.username !== undefined) {
      latestRaw = await api.put<Record<string, unknown>>(`/admin/users/${id}`, {
        username: body.username,
        is_active: body.is_active === undefined ? undefined : Boolean(body.is_active),
      });
    }
    if (body.role_id !== undefined && body.role_id !== body.current_role_id) {
      await api.put<Record<string, unknown>>(`/admin/users/${id}/role`, {
        role_id: body.role_id,
      });
    }
    const personId = body.person_id ?? (latestRaw?.person_id ? Number(latestRaw.person_id) : undefined);
    const updatedPerson = Boolean(personId && (body.full_name !== undefined || body.gender !== undefined));
    if (updatedPerson) {
      await api.put<Record<string, unknown>>(`/admin/persons/${personId}`, {
        full_name: body.full_name,
        gender: normalizeGender(body.gender),
      });
    }
    return latestRaw && !updatedPerson ? normalizeUserItem(latestRaw) : await adminApi.user(id);
  },

  deleteUser: (id: number) => api.delete<Record<string, never>>(`/admin/users/${id}`),

  assignUser: async (id: number, body: AssignWorkplaceRequest) => {
    const personId = body.person_id ?? id;
    try {
      return await api.put<{ person_id: number; branch_id: number; branch_name?: string }>(
        `/admin/staff/${personId}`,
        { branch_id: body.branch_id },
      );
    } catch {
      return api.post<{ person_id: number; branch_id: number }>(
        '/admin/staff',
        { person_id: personId, branch_id: body.branch_id },
      );
    }
  },

  staffList: async (signal?: AbortSignal): Promise<AdminStaffSummary[]> => {
    const query = { page: 1, page_size: 200 };
    try {
      const page = await api.getPage<Record<string, unknown>>('/admin/staff', { query, signal });
      return page.items.map(normalizeStaffSummary);
    } catch (err) {
      if (isServerNullKeywordBug(err)) {
        const page = await api.getPage<Record<string, unknown>>('/admin/staff', {
          query: { ...query, keyword: '%' },
          signal,
        });
        return page.items.map(normalizeStaffSummary);
      }
      throw err;
    }
  },

  roles: async (signal?: AbortSignal): Promise<Role[]> => {
    try {
      const page = await api.getPage<Record<string, unknown>>('/roles', {
        query: { page: 1, page_size: 100 },
        signal,
      });
      return page.items.map(normalizeRole);
    } catch (err) {
      if (isServerNullKeywordBug(err)) {
        const page = await api.getPage<Record<string, unknown>>('/roles', {
          query: { keyword: '%', page: 1, page_size: 100 },
          signal,
        });
        return page.items.map(normalizeRole);
      }
      throw err;
    }
  },

  createRole: async (body: CreateRoleRequest): Promise<Role> => {
    const raw = await api.post<Record<string, unknown>>('/roles', {
      role_name: body.name,
      display_name: body.display_name || body.name,
      role_description: body.description || undefined,
    });
    return normalizeRole(raw);
  },

  updateRole: async (id: number, body: UpdateRoleRequest): Promise<Role> => {
    const raw = await api.put<Record<string, unknown>>(`/roles/${id}`, {
      role_name: body.name,
      display_name: body.display_name,
      role_description: body.description,
    });
    return normalizeRole(raw);
  },

  deleteRole: (id: number) => api.delete<Record<string, never>>(`/roles/${id}`),

  permissions: async (signal?: AbortSignal): Promise<Permission[]> => {
    const query = { page: 1, page_size: 200 };
    try {
      const page = await api.getPage<Record<string, unknown>>('/permissions', { query, signal });
      return page.items.map(normalizePermission);
    } catch (err) {
      if (isServerNullKeywordBug(err)) {
        try {
          const page = await api.getPage<Record<string, unknown>>('/permissions', {
            query: { ...query, keyword: '%' },
            signal,
          });
          return page.items.map(normalizePermission);
        } catch (err2) {
          if (isServerNullKeywordBug(err2)) {
            const page = await api.getPage<Record<string, unknown>>('/permissions', {
              query: { ...query, keyword: '%', permission_group: '%' },
              signal,
            });
            return page.items.map(normalizePermission);
          }
          throw err2;
        }
      }
      throw err;
    }
  },

  editPermission: async (id: number, body: PermissionRequest): Promise<Permission> => {
    const raw = await api.put<Record<string, unknown>>(`/permissions/${id}`, {
      permission_group: body.permission_group || undefined,
      description: body.description || undefined,
    });
    return normalizePermission(raw);
  },

  rolePermissions: async (roleId: number, signal?: AbortSignal) => {
    const data = await api.get<{ role_id: number; permissions?: Record<string, unknown>[] }>(
      `/roles/${roleId}/permissions`,
      { signal },
    );
    return (data.permissions ?? []).map((raw) => ({
      ...normalizePermission(raw),
      role_permission_id: Number(raw.role_permission_id ?? raw.permission_id ?? 0),
      assigned_at: raw.assigned_at ? String(raw.assigned_at) : null,
    }));
  },

  assignPermissions: async (
    roleId: number,
    permissionIds: number[],
  ): Promise<AssignPermissionsResult> => {
    const res = await api.put<{ role_id: number; permission_ids?: number[] }>(
      `/roles/${roleId}/permissions`,
      { permission_ids: permissionIds },
    );
    return {
      role_id: res.role_id ?? roleId,
      added_count: res.permission_ids?.length ?? permissionIds.length,
      skipped_count: 0,
    };
  },

  revokePermission: (roleId: number, permissionId: number) =>
    api.delete<Record<string, never>>(`/roles/${roleId}/permissions/${permissionId}`),
};
