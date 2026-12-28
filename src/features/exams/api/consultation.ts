import { api, ApiError } from '@/core/api';
import { sections, serialize, type Values } from '../clinical/sections';

export async function readScores(name: string, examId: number, signal: AbortSignal) {
  try {
    return await api.get<Record<string, unknown>>(sections[name].path, {
      query: { exam_id: examId },
      signal,
    });
  } catch (error) {
    if (error instanceof ApiError && error.httpStatus === 404) return {};
    throw error;
  }
}

export function saveSection(
  name: string,
  examId: number,
  recordId: number,
  values: Values,
  source?: Record<string, unknown> | null,
) {
  const section = sections[name];
  const body = serialize(section, values);
  // Preserve read-only values on replacement PUTs.
  if (name === 'proms' && source?.act_legacy_score != null) body.act_legacy_score = source.act_legacy_score;
  if (name === 'labs' && source?.performed_at) body.performed_at = source.performed_at;
  if (name === 'labs') return api.put(section.path, { record_id: recordId, exam_id: examId, ...body });
  if (name === 'visit') return api.put(section.path + examId, body);
  if (name === 'record') return api.put(section.path + recordId, body);
  const id =
    name === 'history' ||
    name === 'episodes' ||
    name === 'diagnosis' ||
    name === 'acute_diagnosis' ||
    name === 'allergy' ||
    name === 'infection'
      ? { record_id: recordId }
      : { exam_id: name === 'findings' || name === 'acute_findings' ? String(examId) : examId };
  return api.put(section.path, { ...id, ...body });
}
