function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

/**
 * Loại bỏ `description` khi nội dung gần như lặp lại hoàn toàn `label`
 * (BE hiện trả cặp label/description giống nhau > 80% trên màn Kiểm tra nhanh).
 */
export function cleanQuestionDescription(label: string, description?: string | null): string | undefined {
  const trimmed = description?.trim();
  if (!trimmed) return undefined;

  const labelTokens = tokenize(label);
  const descTokens = tokenize(trimmed);
  if (!descTokens.length) return undefined;

  const labelSet = new Set(labelTokens);
  const overlap = descTokens.filter((token) => labelSet.has(token)).length;
  if (overlap / descTokens.length >= 0.72) return undefined;

  return trimmed;
}
