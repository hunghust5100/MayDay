import type { MediaAttachment } from '@/features/media';

const lesionCategories = new Set(['lesion', 'lesion_intake', 'follow_up_progress']);

export function latestLesionPhoto(items: readonly MediaAttachment[]) {
  return items.filter((item) =>
    item.file_url?.trim() && lesionCategories.has(item.category?.toLowerCase() ?? '') &&
    /^(?:image\/)?(?:jpeg|jpg|png|webp|heic|heif)$/i.test(item.file_type)
  ).sort((a, b) => (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0))[0] ?? null;
}
