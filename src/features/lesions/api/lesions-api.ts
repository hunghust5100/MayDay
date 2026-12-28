import { api, resolveMediaUrl } from '@/core/api';

import type {
  EpisodeInput,
  LesionEpisode,
  LesionLocation,
  LesionPhoto,
  LocationInput,
  Milestone,
  PhotoInput,
} from '../types';

function parseTags(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((v): v is string => typeof v === 'string');
  if (typeof value !== 'string' || !value.trim()) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.filter((v): v is string => typeof v === 'string');
  } catch {
    // Fallback comma-separated list from backend occurrence_context
  }
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function toNumOrNull(val: unknown): number | null {
  if (val === undefined || val === null || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

function normalizeEpisode(raw: Record<string, unknown>): LesionEpisode {
  return {
    episode_id: String(raw.episode_id ?? ''),
    medical_record_id: Number(raw.chronic_record_id ?? raw.medical_record_id ?? 0),
    patient_id: Number(raw.patient_id ?? 0),
    name: String(raw.lesion_episode_name ?? raw.name ?? ''),
    occurred_at: (raw.onset_at ?? raw.occurred_at ?? null) as string | null,
    context_tags: parseTags(raw.occurrence_context ?? raw.context_tags),
    context_other: (raw.other_occurrence_context ?? raw.context_other ?? null) as string | null,
    medication_name: (raw.medication_used_near_onset ?? raw.medication_name ?? null) as string | null,
    medication_taken_ago: (raw.medication_duration_before_onset ?? raw.medication_taken_ago ?? null) as string | null,
    medication_unit: (raw.time_unit ?? raw.medication_unit ?? null) as string | null,
    description: (raw.episode_details ?? raw.description ?? null) as string | null,
    created_at: String(raw.created_at ?? ''),
    updated_at: String(raw.updated_at ?? raw.created_at ?? ''),
  };
}

function normalizeLocation(raw: Record<string, unknown>): LesionLocation {
  return {
    lesion_location_id: String(raw.location_id ?? raw.lesion_location_id ?? ''),
    episode_id: String(raw.episode_id ?? ''),
    body_part: String(raw.body_location ?? raw.body_part ?? ''),
    occurred_at: (raw.onset_at ?? raw.occurred_at ?? null) as string | null,
    context_tags: parseTags(raw.occurrence_context ?? raw.context_tags),
    context_other: (raw.other_occurrence_context ?? raw.context_other ?? null) as string | null,
    medication_name: (raw.related_medicine_name ?? raw.medication_name ?? null) as string | null,
    medication_take: (raw.medication_duration_before_onset ?? raw.medication_take ?? null) as string | null,
    medication_unit: (raw.time_unit ?? raw.medication_unit ?? null) as string | null,
    created_at: String(raw.created_at ?? ''),
    updated_at: String(raw.updated_at ?? raw.created_at ?? ''),
  };
}

function normalizePhoto(raw: Record<string, unknown>): LesionPhoto {
  const attRaw = (raw.attachment as Record<string, unknown> | undefined) ?? undefined;
  const attachmentId = String(raw.attachment_id ?? attRaw?.attachment_id ?? '');
  const rawFileUrl = String(attRaw?.file_url ?? raw.photo_url ?? raw.annotated_url ?? '');
  const fileUrl = resolveMediaUrl(rawFileUrl) ?? rawFileUrl;
  const rawAnnotatedUrl = (raw.photo_url ?? raw.annotated_url ?? null) as string | null;
  const annotatedUrl = resolveMediaUrl(rawAnnotatedUrl) ?? rawAnnotatedUrl;
  return {
    photo_id: String(raw.photo_id ?? ''),
    episode_id: String(raw.episode_id ?? ''),
    location_id: raw.location_id == null ? null : String(raw.location_id),
    attachment_id: attachmentId,
    taken_at: (raw.captured_at ?? raw.taken_at ?? null) as string | null,
    milestone: String(raw.progression_stage ?? raw.milestone ?? 'normal') as Milestone,
    itch_score: toNumOrNull(raw.diem_ngua_nrs ?? raw.itch_score),
    pain_score: toNumOrNull(raw.diem_dau_nrs ?? raw.pain_score),
    burn_score: toNumOrNull(raw.diem_bong_rat_nrs ?? raw.burn_score),
    hives_count: toNumOrNull(raw.wheal_count ?? raw.hives_count),
    local_auas: toNumOrNull(raw.local_auas_index ?? raw.local_auas),
    annotated_url: annotatedUrl,
    created_at: String(raw.created_at ?? ''),
    updated_at: String(raw.updated_at ?? raw.created_at ?? ''),
    attachment: {
      attachment_id: attachmentId,
      file_url: fileUrl,
      file_name: attRaw?.file_name ? String(attRaw.file_name) : undefined,
    },
  };
}

const segment = encodeURIComponent;

function serializeEpisodePayload(body: Omit<EpisodeInput, 'medical_record_id'> & { medical_record_id?: number }) {
  return {
    ...(body.medical_record_id ? { chronic_record_id: String(body.medical_record_id) } : {}),
    lesion_episode_name: body.name,
    onset_at: body.occurred_at || undefined,
    occurrence_context: body.context_tags.length ? body.context_tags.join(', ') : undefined,
    other_occurrence_context: body.context_other || undefined,
    medication_used_near_onset: body.medication_name || undefined,
    medication_duration_before_onset: body.medication_taken_ago || undefined,
    time_unit: body.medication_unit || undefined,
    episode_details: body.description || undefined,
  };
}

function serializeLocationPayload(body: Omit<LocationInput, 'episode_id'> & { episode_id?: string }) {
  return {
    ...(body.episode_id ? { episode_id: body.episode_id } : {}),
    body_location: body.body_part,
    onset_at: body.occurred_at || undefined,
    related_medicine_name: body.medication_name || undefined,
    medication_duration_before_onset: body.medication_take || undefined,
    occurrence_context: body.context_tags.length ? body.context_tags.join(', ') : undefined,
    other_occurrence_context: body.context_other || undefined,
    time_unit: body.medication_unit || undefined,
  };
}

function serializePhotoPayload(body: Partial<PhotoInput>) {
  return {
    attachment_id: body.attachment_id,
    episode_id: body.episode_id,
    location_id: body.location_id ?? undefined,
    captured_at: body.taken_at || undefined,
    progression_stage: body.milestone,
    diem_ngua_nrs: body.itch_score ?? undefined,
    diem_dau_nrs: body.pain_score ?? undefined,
    diem_bong_rat_nrs: body.burn_score ?? undefined,
    wheal_count: body.hives_count ?? undefined,
    local_auas_index: body.local_auas ?? undefined,
    photo_url: body.annotated_url || undefined,
  };
}

export const lesionsApi = {
  episodes: async (recordId?: number, signal?: AbortSignal) => {
    const rows = await api.get<Record<string, unknown>[]>('/lesion-episodes', {
      query: { chronic_record_id: recordId },
      signal,
    });
    return (Array.isArray(rows) ? rows : []).map(normalizeEpisode);
  },

  episode: async (id: string, signal?: AbortSignal) =>
    normalizeEpisode(await api.get<Record<string, unknown>>(`/lesion-episodes/${segment(id)}`, { signal })),

  createEpisode: async (body: EpisodeInput) =>
    normalizeEpisode(
      await api.post<Record<string, unknown>>('/lesion-episodes', serializeEpisodePayload(body)),
    ),

  editEpisode: async (id: string, body: Omit<EpisodeInput, 'medical_record_id'>) =>
    normalizeEpisode(
      await api.put<Record<string, unknown>>(
        `/lesion-episodes/${segment(id)}`,
        serializeEpisodePayload(body),
      ),
    ),

  deleteEpisode: (id: string) => api.delete(`/lesion-episodes/${segment(id)}`),

  locations: async (episodeId: string, signal?: AbortSignal) => {
    const rows = await api.get<Record<string, unknown>[]>('/lesion-locations', {
      query: { episode_id: episodeId },
      signal,
    });
    return (Array.isArray(rows) ? rows : []).map(normalizeLocation);
  },

  createLocation: async (body: LocationInput) =>
    normalizeLocation(
      await api.post<Record<string, unknown>>('/lesion-locations', serializeLocationPayload(body)),
    ),

  editLocation: async (id: string, body: Omit<LocationInput, 'episode_id'>) =>
    normalizeLocation(
      await api.put<Record<string, unknown>>(
        `/lesion-locations/${segment(id)}`,
        serializeLocationPayload(body),
      ),
    ),

  deleteLocation: (id: string) => api.delete(`/lesion-locations/${segment(id)}`),

  photos: async (locationId: string, signal?: AbortSignal) => {
    const rows = await api.get<Record<string, unknown>[]>('/lesion-photos', {
      query: { location_id: locationId },
      signal,
    });
    return (Array.isArray(rows) ? rows : []).map(normalizePhoto);
  },

  photosByEpisode: async (episodeId: string, signal?: AbortSignal) => {
    const rows = await api.get<Record<string, unknown>[]>('/lesion-photos', {
      query: { episode_id: episodeId },
      signal,
    });
    return (Array.isArray(rows) ? rows : []).map(normalizePhoto);
  },

  createPhoto: async (body: PhotoInput) =>
    normalizePhoto(
      await api.post<Record<string, unknown>>('/lesion-photos', serializePhotoPayload(body)),
    ),

  editPhoto: async (id: string, body: Omit<PhotoInput, 'episode_id' | 'location_id' | 'attachment_id'>) =>
    normalizePhoto(
      await api.put<Record<string, unknown>>(
        `/lesion-photos/${segment(id)}`,
        serializePhotoPayload(body),
      ),
    ),

  deletePhoto: (id: string) => api.delete(`/lesion-photos/${segment(id)}`),
};
