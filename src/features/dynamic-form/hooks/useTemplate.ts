import { useQuery } from '@tanstack/react-query';

import { api } from '@/core/api';
import type { ClinicalTemplate } from '@/shared/types/clinical-form';

function normalizeClinicalTemplate(raw: ClinicalTemplate): ClinicalTemplate {
  return {
    ...raw,
    sections: Array.isArray(raw?.sections)
      ? raw.sections.map((section) => ({
          ...section,
          questions: Array.isArray(section?.questions)
            ? section.questions.map((question) => ({
                ...question,
                options: Array.isArray(question?.options) ? question.options : [],
              }))
            : [],
        }))
      : [],
  };
}

export function useTemplate(id?: string | null) {
  return useQuery({
    queryKey: ['templates', 'detail', id],
    queryFn: async ({ signal }) => {
      const raw = await api.get<ClinicalTemplate>(`/templates/${encodeURIComponent(id!)}`, { signal });
      return normalizeClinicalTemplate(raw);
    },
    enabled: Boolean(id),
  });
}
