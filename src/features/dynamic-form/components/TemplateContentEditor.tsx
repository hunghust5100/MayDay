import { useCallback, useEffect, useState } from 'react';
import { BackHandler, Platform } from 'react-native';

import { getErrorMessage, isApiError } from '@/core/api';
import { useUnsavedChangesGuard } from '@/shared/hooks';
import { AppHeader, Screen, toast } from '@/shared/ui';

import { useCreateQuestion, useCreateSection, useUpdateQuestion, useUpdateSection } from '../hooks/useTemplates';
import type { TemplateDetail, TemplateQuestion, TemplateSection } from '../types';
import { QuestionForm } from './QuestionForm';
import { SectionForm } from './SectionForm';

export type EditTarget = { kind: 'section'; section?: TemplateSection } | { kind: 'question'; section: TemplateSection; question?: TemplateQuestion };
export const contentErrorMessage = (error: unknown) => isApiError(error) && error.code === '4105'
  ? 'Mẫu đã được dùng trong bệnh án: không thể đổi loại hoặc xóa lựa chọn. Hãy tạo mẫu mới nếu cần thay đổi. Ngừng hoạt động mẫu cũ không cho phép xóa dữ liệu đã được sử dụng.'
  : error ? getErrorMessage(error) : undefined;

export function TemplateContentEditor({ template, target, onClose }: { template: TemplateDetail; target: EditTarget; onClose: () => void }) {
  const createSection = useCreateSection(template.code_template);
  const updateSection = useUpdateSection();
  const createQuestion = useCreateQuestion();
  const updateQuestion = useUpdateQuestion();
  const [dirty, setDirty] = useState(false);
  const { confirmDialog, allowExit, guardAction } = useUnsavedChangesGuard(dirty);
  const mutation = target.kind === 'section' ? (target.section ? updateSection : createSection) : (target.question ? updateQuestion : createQuestion);
  const success = () => {
    allowExit();
    toast.success('Đã lưu nội dung mẫu phiếu.', undefined, 'fade');
    onClose();
  };
  const close = useCallback(() => {
    if (mutation.isPending) return;
    guardAction(onClose);
  }, [guardAction, mutation.isPending, onClose]);

  // Chặn nút Back phần cứng/cử chỉ Android để đóng trình soạn thảo nội bộ (kèm cảnh báo khi chưa lưu)
  // thay vì văng thẳng ra ngoài màn Chi tiết mẫu phiếu.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => sub.remove();
  }, [close]);

  const headerTitle =
    target.kind === 'section'
      ? target.section
        ? 'Sửa phần'
        : 'Thêm phần'
      : target.question
        ? 'Sửa câu hỏi'
        : 'Thêm câu hỏi';

  return (
    <Screen header={<AppHeader title={headerTitle} onBack={mutation.isPending ? undefined : close} />}>
      {target.kind === 'section' ? (
        <SectionForm
          initial={target.section}
          nextOrder={Math.max(0, ...template.sections.map((s) => s.order)) + 1}
          loading={mutation.isPending}
          errorMessage={contentErrorMessage(mutation.error)}
          onDirtyChange={setDirty}
          onCancel={close}
          onSubmit={(body) => {
            if (mutation.isPending) return;
            if (target.section) updateSection.mutate({ id: target.section.section_id, body }, { onSuccess: success });
            else createSection.mutate(body, { onSuccess: success });
          }}
        />
      ) : (
        <QuestionForm
          template={template}
          section={target.section}
          initial={target.question}
          loading={mutation.isPending}
          errorMessage={contentErrorMessage(mutation.error)}
          onDirtyChange={setDirty}
          onCancel={close}
          onSubmit={(values) => {
            if (mutation.isPending) return;
            const { question_id, ...body } = values;
            if (target.question) updateQuestion.mutate({ id: target.question.question_id, body }, { onSuccess: success });
            else createQuestion.mutate({ sectionId: target.section.section_id, body: { ...body, question_id, options: body.options.map(({ id: _id, ...o }) => o) } }, { onSuccess: success });
          }}
        />
      )}
      {confirmDialog}
    </Screen>
  );
}
