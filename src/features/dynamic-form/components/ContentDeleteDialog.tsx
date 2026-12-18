import { Trash2 } from 'lucide-react-native';

import { getErrorMessage, isApiError } from '@/core/api';
import { Button, Dialog, Text, toast } from '@/shared/ui';

import { useDeleteQuestion, useDeleteSection } from '../hooks/useTemplates';
import type { TemplateQuestion, TemplateSection } from '../types';
import { descendantIds } from '../utils/tree';

export type DeleteTarget = { section: TemplateSection; question?: TemplateQuestion };

export function ContentDeleteDialog({
  target,
  onClose,
  onEditStatus,
}: {
  target: DeleteTarget | null;
  onClose: () => void;
  onEditStatus: () => void;
}) {
  const sectionMutation = useDeleteSection();
  const questionMutation = useDeleteQuestion();
  const mutation = target?.question ? questionMutation : sectionMutation;
  const inUse = isApiError(mutation.error) && mutation.error.code === '4105';

  const close = () => {
    if (mutation.isPending) return;
    sectionMutation.reset();
    questionMutation.reset();
    onClose();
  };

  let description = '';
  if (inUse) {
    description =
      'Mẫu này đã được dùng trong bệnh án nên không thể xóa nội dung. Hãy tạo mẫu mới nếu cần thay đổi. Ngừng hoạt động chỉ dừng sử dụng cho bệnh án mới, không cho phép xóa dữ liệu cũ.';
  } else if (target?.question) {
    const descendantCount = descendantIds(target.section.questions, target.question.question_id).size;
    description =
      descendantCount > 1
        ? `Xóa vĩnh viễn câu hỏi này cùng ${descendantCount - 1} câu con/cháu và mọi lựa chọn liên quan. Các điều kiện tham chiếu từ câu khác cần được rà soát lại.`
        : 'Xóa vĩnh viễn câu hỏi này và mọi lựa chọn liên quan.';
  } else if (target) {
    const qCount = target.section.questions.length;
    description =
      qCount === 0
        ? 'Phần này sẽ bị xóa vĩnh viễn.'
        : `Xóa vĩnh viễn phần này cùng ${qCount} câu hỏi và mọi lựa chọn bên trong.`;
  }

  return (
    <Dialog
      visible={target !== null}
      onClose={close}
      title={inUse ? 'Mẫu đã được sử dụng' : target?.question ? 'Xóa câu hỏi?' : 'Xóa phần?'}
      icon={Trash2}
      destructive
      description={description}
      actions={
        <>
          {inUse ? (
            <Button
              title="Chuyển sang sửa trạng thái"
              fullWidth
              onPress={() => {
                sectionMutation.reset();
                questionMutation.reset();
                onEditStatus();
              }}
            />
          ) : (
            <Button
              title={target?.question ? 'Xóa câu hỏi' : 'Xóa phần'}
              variant="danger"
              fullWidth
              loading={mutation.isPending}
              onPress={() => {
                if (!target || mutation.isPending) return;
                const options = {
                  onSuccess: () => {
                    sectionMutation.reset();
                    questionMutation.reset();
                    toast.success('Đã xóa nội dung.', undefined, 'fade');
                    onClose();
                  },
                };
                if (target.question) questionMutation.mutate(target.question.question_id, options);
                else sectionMutation.mutate(target.section.section_id, options);
              }}
            />
          )}
          <Button title={inUse ? 'Đóng' : 'Hủy'} variant="ghost" fullWidth disabled={mutation.isPending} onPress={close} />
        </>
      }>
      {target && (
        <Text weight="semibold" align="center" numberOfLines={2}>
          {target.question?.question_text ?? target.section.title}
        </Text>
      )}
      {mutation.error && !inUse && (
        <Text tone="danger" align="center" className="mt-2" accessibilityRole="alert">
          {getErrorMessage(mutation.error)}
        </Text>
      )}
    </Dialog>
  );
}
