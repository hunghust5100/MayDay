import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  CheckSquare,
  Eye,
  FileText,
  GitBranch,
  Hash,
  Image,
  Info,
  Layers,
  Pencil,
  PenLine,
  Plus,
  Trash2,
  type LucideIcon,
} from 'lucide-react-native';
import { Fragment, useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, View, type ScrollViewInstance } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { useUnsavedChangesGuard } from '@/shared/hooks';
import {
  Badge,
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorState,
  Icon,
  Spinner,
  Text,
  WebPageHeader,
  WebStatusPill,
  toast,
} from '@/shared/ui';
import { cn, formatDate } from '@/shared/utils';

import {
  useCreateQuestion,
  useCreateSection,
  useUpdateQuestion,
  useUpdateSection,
} from '../../hooks/useTemplates';
import type { TemplateDetail, TemplateQuestion, TemplateSection } from '../../types';
import { byOrder, getFilledByLabel, getQuestionLabel, questionTree } from '../../utils/tree';
import { ContentDeleteDialog, type DeleteTarget } from '../ContentDeleteDialog';
import { QuestionForm } from '../QuestionForm';
import { SectionForm } from '../SectionForm';
import { contentErrorMessage } from '../TemplateContentEditor';
import { TemplateDeleteDialog } from '../TemplateDeleteDialog';
import { TemplatePreviewWebModal } from './TemplatePreviewWebModal';

const QUESTION_ICONS: Record<TemplateQuestion['type_question'], LucideIcon> = {
  text: PenLine,
  number: Hash,
  date: Calendar,
  radio: Check,
  checkbox: CheckSquare,
  image_upload: Image,
  label: Info,
};

type BuilderSelection =
  | { kind: 'section'; sectionId?: number }
  | { kind: 'question'; sectionId: number; questionId?: string }
  | null;

type ResolvedTarget =
  | { kind: 'section'; section?: TemplateSection; sectionIndex?: number }
  | {
      kind: 'question';
      section: TemplateSection;
      sectionIndex: number;
      question?: TemplateQuestion;
      questionIndex?: number;
    }
  | null;

export type TemplateDetailWebViewProps = {
  template: TemplateDetail;
  queryError: unknown;
  onRetry: () => void;
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateTemplates: () => void;
  onEditInfo: () => void;
  onDeleted: () => void;
};

/**
 * Giao diện Template Builder 2 cột tối ưu cho Desktop Web:
 * - Header tóm tắt gọn + nút Xem thử (mở WebModal rộng), Sửa thông tin, Xóa mẫu
 * - Cột trái: Cây Phần & Câu hỏi (1.1, 1.2…) kèm nút thêm/xóa nhanh
 * - Cột phải (Inspector): Chỉnh sửa trực tiếp SectionForm / QuestionForm (nội dung, cài đặt, rẽ nhánh, lựa chọn Enter thêm nhanh, bật/tắt ảnh, lên/xuống)
 */
export function TemplateDetailWebView({
  template,
  queryError,
  onRetry,
  onBack,
  onNavigateHome,
  onNavigateTemplates,
  onEditInfo,
  onDeleted,
}: TemplateDetailWebViewProps) {
  const [selection, setSelection] = useState<BuilderSelection>(null);
  const [editorRevision, setEditorRevision] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [draftSectionTitle, setDraftSectionTitle] = useState('');
  const [draftQuestion, setDraftQuestion] = useState<{
    text: string;
    type: TemplateQuestion['type_question'];
  }>({ text: '', type: 'text' });
  const [previewOpen, setPreviewOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingTarget, setDeletingTarget] = useState<DeleteTarget | null>(null);

  const treeScrollRef = useRef<ScrollViewInstance>(null);
  const inspectorScrollRef = useRef<ScrollViewInstance>(null);
  const sectionYRef = useRef<Record<number, number>>({});

  const createSection = useCreateSection(template.code_template);
  const updateSection = useUpdateSection();
  const createQuestion = useCreateQuestion();
  const updateQuestion = useUpdateQuestion();

  const orderedSections = useMemo(() => byOrder(template.sections), [template.sections]);
  const totalQuestions = useMemo(
    () => template.sections.reduce((sum, s) => sum + s.questions.length, 0),
    [template.sections],
  );
  const branchingCount = useMemo(
    () =>
      template.sections.reduce(
        (sum, s) =>
          sum +
          s.questions.filter(
            (q) => Boolean(q.parent_question_id || q.show_if_answer || q.condition_rules),
          ).length,
        0,
      ),
    [template.sections],
  );

  const resolvedTarget: ResolvedTarget = useMemo(() => {
    if (!selection) return null;
    if (selection.kind === 'section') {
      if (selection.sectionId === undefined) return { kind: 'section' };
      const secIdx = orderedSections.findIndex((s) => s.section_id === selection.sectionId);
      if (secIdx === -1) return null;
      return { kind: 'section', section: orderedSections[secIdx], sectionIndex: secIdx };
    }
    const secIdx = orderedSections.findIndex((s) => s.section_id === selection.sectionId);
    if (secIdx === -1) return null;
    const section = orderedSections[secIdx];
    if (selection.questionId === undefined) {
      return { kind: 'question', section, sectionIndex: secIdx };
    }
    const tree = questionTree(section.questions);
    const qIdx = tree.findIndex((item) => item.question.question_id === selection.questionId);
    if (qIdx === -1) return null;
    return {
      kind: 'question',
      section,
      sectionIndex: secIdx,
      question: tree[qIdx].question,
      questionIndex: qIdx,
    };
  }, [orderedSections, selection]);

  const { confirmDialog, allowExit, guardAction } = useUnsavedChangesGuard(
    dirty && resolvedTarget !== null,
  );

  const selectNode = (next: BuilderSelection) => {
    const isSame =
      selection?.kind === next?.kind &&
      (selection?.kind === 'section' && next?.kind === 'section'
        ? selection.sectionId === next.sectionId
        : selection?.kind === 'question' && next?.kind === 'question'
          ? selection.sectionId === next.sectionId && selection.questionId === next.questionId
          : selection === next);
    if (isSame) return;

    guardAction(() => {
      createSection.reset();
      updateSection.reset();
      createQuestion.reset();
      updateQuestion.reset();
      setDirty(false);
      setDraftSectionTitle('');
      setDraftQuestion({ text: '', type: 'text' });
      setSelection(next);
      setEditorRevision((v) => v + 1);
      inspectorScrollRef.current?.scrollTo({ y: 0, animated: false });
      if (next?.kind === 'section' && next.sectionId === undefined) {
        setTimeout(() => treeScrollRef.current?.scrollToEnd({ animated: true }), 60);
      } else if (next?.kind === 'question' && next.questionId === undefined) {
        const y = sectionYRef.current[next.sectionId];
        if (y !== undefined) {
          setTimeout(() => treeScrollRef.current?.scrollTo({ y: Math.max(0, y - 16), animated: true }), 60);
        }
      }
    });
  };

  const handleDraftQuestionChange = useCallback(
    (draft: { text: string; type: TemplateQuestion['type_question'] }) => {
      setDraftQuestion(draft);
    },
    [],
  );

  const isAddingSection = resolvedTarget?.kind === 'section' && !resolvedTarget.section;
  const addingQuestionSectionId =
    resolvedTarget?.kind === 'question' && !resolvedTarget.question
      ? resolvedTarget.section.section_id
      : null;

  const activeMutation =
    resolvedTarget?.kind === 'section'
      ? resolvedTarget.section
        ? updateSection
        : createSection
      : resolvedTarget?.kind === 'question'
        ? resolvedTarget.question
          ? updateQuestion
          : createQuestion
        : null;

  const editorKey =
    resolvedTarget?.kind === 'section'
      ? `sec-${resolvedTarget.section?.section_id ?? 'new'}-${editorRevision}`
      : resolvedTarget?.kind === 'question'
        ? `q-${resolvedTarget.section.section_id}-${resolvedTarget.question?.question_id ?? 'new'}-${editorRevision}`
        : 'overview';

  return (
    <View className="flex-1 bg-bg">
      {/* Header tóm tắt gọn */}
      <View className="border-b border-border bg-surface px-7 py-4">
        <View className="mb-2 flex-row flex-wrap items-center gap-1.5">
          <Pressable
            accessibilityRole="link"
            onPress={() => guardAction(onNavigateHome)}
            className="rounded px-1 py-0.5 hover:bg-primary-soft/60"
          >
            <Text variant="caption" weight="medium" tone="muted" className="hover:text-primary">
              Tổng quan
            </Text>
          </Pressable>
          <Text variant="caption" tone="subtle">
            /
          </Text>
          <Pressable
            accessibilityRole="link"
            onPress={() => guardAction(onNavigateTemplates)}
            className="rounded px-1 py-0.5 hover:bg-primary-soft/60"
          >
            <Text variant="caption" weight="medium" tone="muted" className="hover:text-primary">
              Mẫu phiếu khám
            </Text>
          </Pressable>
          <Text variant="caption" tone="subtle">
            /
          </Text>
          <Text variant="caption" weight="semibold" numberOfLines={1}>
            {template.name}
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center justify-between gap-4">
          <View className="min-w-0 flex-1 gap-1">
            <View className="flex-row flex-wrap items-center gap-2.5">
              <Text className="font-sans-extrabold text-[21px] leading-[28px] tracking-[-0.3px] text-text">
                {template.name}
              </Text>
              <WebStatusPill
                label={template.is_active === 1 ? 'Đang hoạt động' : 'Ngừng hoạt động'}
                tone={template.is_active === 1 ? 'success' : 'neutral'}
              />
            </View>
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {orderedSections.length} phần · {totalQuestions} câu hỏi · Cập nhật{' '}
              {formatDate(template.updated_at)}
              {template.description ? ` · ${template.description}` : ''}
            </Text>
          </View>

          <View className="shrink-0 flex-row flex-wrap items-center gap-2">
            <Button
              title="Quay lại"
              size="sm"
              variant="ghost"
              leftIcon={ArrowLeft}
              onPress={() => guardAction(onBack)}
            />
            <Button
              title="Sửa thông tin"
              size="sm"
              variant="outline"
              leftIcon={Pencil}
              onPress={() => guardAction(onEditInfo)}
            />
            <Button
              title="Xem thử"
              size="sm"
              variant="soft"
              leftIcon={Eye}
              onPress={() => setPreviewOpen(true)}
            />
            <Button
              title="Xóa mẫu"
              size="sm"
              variant="danger-soft"
              leftIcon={Trash2}
              onPress={() => setDeleteOpen(true)}
            />
          </View>
        </View>

        {queryError ? (
          <View className="mt-3">
            <ErrorState
              title="Chưa làm mới được mẫu phiếu"
              description={getErrorMessage(queryError)}
              onRetry={onRetry}
            />
          </View>
        ) : null}
      </View>

      {/* Builder 2 cột: Cây Phần & Câu hỏi (trái) + Inspector chỉnh sửa trực tiếp (phải) */}
      <View className="min-h-0 flex-1 flex-row">
        {/* Cột trái: Outline Tree */}
        <View className="w-[360px] shrink-0 border-r border-border bg-surface">
          <View className="flex-row items-center justify-between gap-2 border-b border-border px-4 py-3">
            <Text variant="h3" className="min-w-0 flex-1" numberOfLines={1}>
              Cấu trúc mẫu phiếu
            </Text>
            <Button
              title="Thêm phần"
              size="sm"
              leftIcon={Plus}
              onPress={() => selectNode({ kind: 'section' })}
            />
          </View>

          <ScrollView
            ref={treeScrollRef}
            className="flex-1"
            contentContainerClassName="gap-3 p-4"
            showsVerticalScrollIndicator={false}
          >
            {orderedSections.length === 0 && !isAddingSection ? (
              <EmptyState
                icon={Layers}
                title="Chưa có phần nội dung"
                actionLabel="Thêm phần"
                onAction={() => selectNode({ kind: 'section' })}
                className="py-10"
              />
            ) : (
              <>
                {orderedSections.map((section, sectionIndex) => {
                  const sectionSelected =
                    resolvedTarget?.kind === 'section' &&
                    resolvedTarget.section?.section_id === section.section_id;
                  const treeItems = questionTree(section.questions);
                  const addingQuestionHere = addingQuestionSectionId === section.section_id;
                  const DraftQuestionIcon = QUESTION_ICONS[draftQuestion.type] ?? FileText;

                  return (
                    <View
                      key={section.section_id}
                      onLayout={(e) => {
                        sectionYRef.current[section.section_id] = e.nativeEvent.layout.y;
                      }}
                      className={cn(
                        'overflow-hidden rounded-card border',
                        sectionSelected ? 'border-primary bg-primary-soft/20' : 'border-border bg-bg/40',
                      )}
                    >
                    {/* Header Phần */}
                    <View
                      className={cn(
                        'flex-row items-center gap-2 border-b border-border/70 px-3 py-2.5',
                        sectionSelected ? 'bg-primary-soft/50' : 'bg-surface-2/60',
                      )}
                    >
                      <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ selected: sectionSelected }}
                        onPress={() =>
                          selectNode({ kind: 'section', sectionId: section.section_id })
                        }
                        className="min-w-0 flex-1 gap-0.5"
                      >
                        <Text
                          variant="label"
                          numberOfLines={1}
                          className={cn('text-sm', sectionSelected && 'text-primary-strong')}
                        >
                          {sectionIndex + 1}. {section.title}
                        </Text>
                        <Text variant="tiny" tone="muted" numberOfLines={1}>
                          {getFilledByLabel(section.filled_by)} ·{' '}
                          {section.is_required === 1 ? 'Bắt buộc' : 'Tùy chọn'} ·{' '}
                          {section.questions.length} câu
                        </Text>
                      </Pressable>

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Thêm câu hỏi vào ${section.title}`}
                        onPress={() =>
                          selectNode({ kind: 'question', sectionId: section.section_id })
                        }
                        className="h-7 w-7 items-center justify-center rounded-lg hover:bg-primary-soft"
                      >
                        <Icon as={Plus} size={15} color="primary-strong" />
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Xóa phần ${section.title}`}
                        onPress={() => setDeletingTarget({ section })}
                        className="h-7 w-7 items-center justify-center rounded-lg hover:bg-danger-soft"
                      >
                        <Icon as={Trash2} size={14} color="danger" />
                      </Pressable>
                    </View>

                    {/* Danh sách câu hỏi 1.1, 1.2… */}
                    <View className="gap-1.5 p-2.5">
                      {treeItems.map(({ question: q, depth }, questionIndex) => {
                        const qSelected =
                          resolvedTarget?.kind === 'question' &&
                          resolvedTarget.question?.question_id === q.question_id;
                        const hasBranching = Boolean(
                          q.parent_question_id || q.show_if_answer || q.condition_rules,
                        );
                        const TypeIcon = QUESTION_ICONS[q.type_question] ?? FileText;

                        return (
                          <View
                            key={q.question_id}
                            className="flex-row items-center gap-1"
                            style={{ marginLeft: Math.min(depth, 2) * 14 }}
                          >
                            {depth > 0 ? (
                              <View className="h-4 w-2.5 shrink-0 border-b border-l border-border" />
                            ) : null}
                            <Pressable
                              accessibilityRole="button"
                              accessibilityState={{ selected: qSelected }}
                              onPress={() =>
                                selectNode({
                                  kind: 'question',
                                  sectionId: section.section_id,
                                  questionId: q.question_id,
                                })
                              }
                              className={cn(
                                'min-w-0 flex-1 flex-row items-start gap-2.5 rounded-input border px-2.5 py-2',
                                qSelected
                                  ? 'border-primary bg-primary-soft/55'
                                  : 'border-border bg-surface hover:border-primary/40',
                              )}
                            >
                              <View className="mt-0.5 h-6 w-6 shrink-0 items-center justify-center rounded-md bg-surface-2">
                                <Icon
                                  as={TypeIcon}
                                  size={13}
                                  color={qSelected ? 'primary-strong' : 'muted'}
                                />
                              </View>
                              <View className="min-w-0 flex-1 gap-1">
                                <Text
                                  variant="caption"
                                  weight={qSelected ? 'bold' : 'semibold'}
                                  numberOfLines={2}
                                  className={qSelected ? 'text-primary-strong' : 'text-text'}
                                >
                                  {sectionIndex + 1}.{questionIndex + 1}. {q.question_text}
                                </Text>
                                <View className="flex-row flex-wrap items-center gap-1.5">
                                  <View className="rounded bg-info-soft px-1.5 py-0.5">
                                    <Text className="font-sans-semibold text-[10px] text-info-strong">
                                      {getQuestionLabel(q.type_question)}
                                    </Text>
                                  </View>
                                  {q.is_required === 1 && (
                                    <View className="flex-row items-center gap-0.5 rounded bg-warning-soft px-1.5 py-0.5">
                                      <Icon as={AlertTriangle} size={10} color="warning" />
                                      <Text className="font-sans-semibold text-[10px] text-warning-strong">
                                        Bắt buộc
                                      </Text>
                                    </View>
                                  )}
                                  {q.allow_image === 1 && (
                                    <View className="rounded bg-primary-soft px-1.5 py-0.5">
                                      <Text className="font-sans-semibold text-[10px] text-primary-strong">
                                        Ảnh
                                      </Text>
                                    </View>
                                  )}
                                  {hasBranching && (
                                    <View className="flex-row items-center gap-0.5 rounded bg-surface-2 px-1.5 py-0.5">
                                      <Icon as={GitBranch} size={10} color="muted" />
                                      <Text className="font-sans-semibold text-[10px] text-muted">
                                        Rẽ nhánh
                                      </Text>
                                    </View>
                                  )}
                                </View>
                              </View>
                            </Pressable>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={`Xóa câu ${q.question_text}`}
                              onPress={() => setDeletingTarget({ section, question: q })}
                              className="h-7 w-7 shrink-0 items-center justify-center rounded-lg hover:bg-danger-soft"
                            >
                              <Icon as={Trash2} size={13} color="danger" />
                            </Pressable>
                          </View>
                        );
                      })}

                      {addingQuestionHere ? (
                        <View className="flex-row items-start gap-2.5 rounded-input border border-dashed border-primary bg-primary-soft/55 px-2.5 py-2">
                          <View className="mt-0.5 h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary/15">
                            <Icon as={DraftQuestionIcon} size={13} color="primary-strong" />
                          </View>
                          <View className="min-w-0 flex-1 gap-1">
                            <Text
                              variant="caption"
                              weight="bold"
                              numberOfLines={2}
                              className="text-primary-strong"
                            >
                              {sectionIndex + 1}.{treeItems.length + 1}.{' '}
                              {draftQuestion.text.trim() || 'Câu hỏi mới'}
                            </Text>
                            <View className="flex-row flex-wrap items-center gap-1.5">
                              <View className="rounded bg-info-soft px-1.5 py-0.5">
                                <Text className="font-sans-semibold text-[10px] text-info-strong">
                                  {getQuestionLabel(draftQuestion.type)}
                                </Text>
                              </View>
                              <Badge label="Mới" tone="primary" dot={false} />
                            </View>
                          </View>
                        </View>
                      ) : null}

                      <Pressable
                        accessibilityRole="button"
                        onPress={() =>
                          selectNode({ kind: 'question', sectionId: section.section_id })
                        }
                        className="mt-0.5 flex-row items-center justify-center gap-1.5 rounded-input border border-dashed border-primary/40 bg-surface py-1.5 hover:bg-primary-soft/40"
                      >
                        <Icon as={Plus} size={13} color="primary-strong" />
                        <Text variant="tiny" weight="semibold" tone="primary">
                          Thêm câu hỏi
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}

                {isAddingSection ? (
                  <View className="overflow-hidden rounded-card border border-dashed border-primary bg-primary-soft/35">
                    <View className="flex-row items-center justify-between gap-2 bg-primary-soft/60 px-3 py-2.5">
                      <View className="min-w-0 flex-1 gap-0.5">
                        <Text
                          variant="label"
                          numberOfLines={1}
                          className="text-sm text-primary-strong"
                        >
                          {orderedSections.length + 1}. {draftSectionTitle.trim() || 'Phần mới'}
                        </Text>
                        <Text variant="tiny" tone="primary">
                          Đang tạo · chưa lưu
                        </Text>
                      </View>
                      <Badge label="Mới" tone="primary" dot={false} />
                    </View>
                  </View>
                ) : null}
              </>
            )}
          </ScrollView>
        </View>

        {/* Cột phải: Inspector chỉnh sửa trực tiếp */}
        <View className="min-w-0 flex-1 bg-bg">
          <ScrollView
            ref={inspectorScrollRef}
            className="flex-1"
            contentContainerClassName="px-7 py-6"
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View className="mx-auto w-full max-w-[860px] gap-4">
              {resolvedTarget === null ? (
                <Card padding="lg" className="gap-5">
                  <View className="flex-row items-center gap-3.5">
                    <View className="h-11 w-11 shrink-0 items-center justify-center rounded-tile bg-primary-soft">
                      <Icon as={FileText} size={20} color="primary-strong" />
                    </View>
                    <Text variant="h2">Trình thiết kế mẫu phiếu</Text>
                  </View>

                  <Divider />

                  <View className="flex-row gap-4">
                    <View className="flex-1 rounded-input border border-border bg-bg p-4">
                      <Text variant="tiny" tone="muted">
                        Số phần nội dung
                      </Text>
                      <Text className="mt-1 font-sans-extrabold text-xl text-text">
                        {orderedSections.length}
                      </Text>
                    </View>
                    <View className="flex-1 rounded-input border border-border bg-bg p-4">
                      <Text variant="tiny" tone="muted">
                        Tổng số câu hỏi
                      </Text>
                      <Text className="mt-1 font-sans-extrabold text-xl text-text">
                        {totalQuestions}
                      </Text>
                    </View>
                    <View className="flex-1 rounded-input border border-border bg-bg p-4">
                      <Text variant="tiny" tone="muted">
                        Câu hỏi có rẽ nhánh
                      </Text>
                      <Text className="mt-1 font-sans-extrabold text-xl text-text">
                        {branchingCount}
                      </Text>
                    </View>
                  </View>

                  <View className="flex-row flex-wrap items-center gap-2.5">
                    <Button
                      title="Thêm phần mới"
                      size="sm"
                      leftIcon={Plus}
                      onPress={() => selectNode({ kind: 'section' })}
                    />
                    {orderedSections[0] ? (
                      <Button
                        title={`Chỉnh sửa phần 1: ${orderedSections[0].title}`}
                        size="sm"
                        variant="outline"
                        onPress={() =>
                          selectNode({
                            kind: 'section',
                            sectionId: orderedSections[0].section_id,
                          })
                        }
                      />
                    ) : null}
                    <Button
                      title="Xem thử biểu mẫu"
                      size="sm"
                      variant="soft"
                      leftIcon={Eye}
                      onPress={() => setPreviewOpen(true)}
                    />
                  </View>
                </Card>
              ) : resolvedTarget.kind === 'section' ? (
                <Fragment key={editorKey}>
                  <View className="flex-row flex-wrap items-center justify-between gap-3 rounded-card border border-border bg-surface px-5 py-3.5">
                    <View className="min-w-0 flex-1">
                      <Text variant="h3">
                        {resolvedTarget.section
                          ? `Chỉnh sửa phần ${(resolvedTarget.sectionIndex ?? 0) + 1}: ${resolvedTarget.section.title}`
                          : 'Thêm phần mới'}
                      </Text>
                    </View>
                    {resolvedTarget.section ? (
                      <Button
                        title="Xóa phần"
                        size="sm"
                        variant="danger-soft"
                        leftIcon={Trash2}
                        disabled={activeMutation?.isPending}
                        onPress={() => setDeletingTarget({ section: resolvedTarget.section! })}
                      />
                    ) : null}
                  </View>

                  <SectionForm
                    initial={resolvedTarget.section}
                    nextOrder={Math.max(0, ...template.sections.map((s) => s.order)) + 1}
                    loading={Boolean(activeMutation?.isPending)}
                    errorMessage={contentErrorMessage(activeMutation?.error)}
                    onDirtyChange={setDirty}
                    onDraftTitleChange={resolvedTarget.section ? undefined : setDraftSectionTitle}
                    onCancel={() => selectNode(null)}
                    onSubmit={(body) => {
                      if (activeMutation?.isPending) return;
                      if (resolvedTarget.section) {
                        updateSection.mutate(
                          { id: resolvedTarget.section.section_id, body },
                          {
                            onSuccess: () => {
                              allowExit();
                              setDirty(false);
                              setEditorRevision((v) => v + 1);
                              toast.success('Đã lưu thông tin phần.', undefined, 'fade');
                            },
                          },
                        );
                      } else {
                        createSection.mutate(body, {
                          onSuccess: (created) => {
                            allowExit();
                            setDirty(false);
                            setSelection({ kind: 'section', sectionId: created.section_id });
                            setEditorRevision((v) => v + 1);
                            toast.success('Đã thêm phần mới.', undefined, 'fade');
                          },
                        });
                      }
                    }}
                  />
                </Fragment>
              ) : (
                <Fragment key={editorKey}>
                  <View className="flex-row flex-wrap items-center justify-between gap-3 rounded-card border border-border bg-surface px-5 py-3.5">
                    <View className="min-w-0 flex-1">
                      <Text variant="h3">
                        {resolvedTarget.question
                          ? `Câu hỏi ${resolvedTarget.sectionIndex + 1}.${(resolvedTarget.questionIndex ?? 0) + 1}`
                          : 'Thêm câu hỏi mới'}
                      </Text>
                    </View>
                    {resolvedTarget.question ? (
                      <Button
                        title="Xóa câu hỏi"
                        size="sm"
                        variant="danger-soft"
                        leftIcon={Trash2}
                        disabled={activeMutation?.isPending}
                        onPress={() =>
                          setDeletingTarget({
                            section: resolvedTarget.section,
                            question: resolvedTarget.question,
                          })
                        }
                      />
                    ) : null}
                  </View>

                  <QuestionForm
                    template={template}
                    section={resolvedTarget.section}
                    initial={resolvedTarget.question}
                    loading={Boolean(activeMutation?.isPending)}
                    errorMessage={contentErrorMessage(activeMutation?.error)}
                    onDirtyChange={setDirty}
                    onDraftChange={resolvedTarget.question ? undefined : handleDraftQuestionChange}
                    onCancel={() => selectNode(null)}
                    onSubmit={(values) => {
                      if (activeMutation?.isPending) return;
                      const { question_id, ...body } = values;
                      if (resolvedTarget.question) {
                        updateQuestion.mutate(
                          { id: resolvedTarget.question.question_id, body },
                          {
                            onSuccess: () => {
                              allowExit();
                              setDirty(false);
                              setEditorRevision((v) => v + 1);
                              toast.success('Đã lưu câu hỏi.', undefined, 'fade');
                            },
                          },
                        );
                      } else {
                        createQuestion.mutate(
                          {
                            sectionId: resolvedTarget.section.section_id,
                            body: {
                              ...body,
                              question_id,
                              options: body.options.map(({ id: _id, ...o }) => o),
                            },
                          },
                          {
                            onSuccess: (created) => {
                              allowExit();
                              setDirty(false);
                              setSelection({
                                kind: 'question',
                                sectionId: resolvedTarget.section.section_id,
                                questionId: created.question_id,
                              });
                              setEditorRevision((v) => v + 1);
                              toast.success('Đã thêm câu hỏi mới.', undefined, 'fade');
                            },
                          },
                        );
                      }
                    }}
                  />
                </Fragment>
              )}
            </View>
          </ScrollView>
        </View>
      </View>

      <TemplatePreviewWebModal
        visible={previewOpen}
        template={template}
        onClose={() => setPreviewOpen(false)}
      />

      <ContentDeleteDialog
        target={deletingTarget}
        onClose={() => setDeletingTarget(null)}
        onEditStatus={() => {
          setDeletingTarget(null);
          onEditInfo();
        }}
      />

      <TemplateDeleteDialog
        template={deleteOpen ? template : null}
        onClose={() => setDeleteOpen(false)}
        onDeleted={onDeleted}
      />

      {confirmDialog}
    </View>
  );
}

export function TemplateDetailWebFallback({
  title,
  isLoading = false,
  errorMessage,
  onRetry,
  onBack,
  onNavigateHome,
  onNavigateTemplates,
}: {
  title: string;
  isLoading?: boolean;
  errorMessage?: string;
  onRetry?: () => void;
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateTemplates: () => void;
}) {
  return (
    <View className="flex-1 bg-bg">
      <ScrollView className="flex-1" contentContainerClassName="px-8 py-7 xl:px-10">
        <View className="mx-auto w-full max-w-[1200px]">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Tổng quan', onPress: onNavigateHome },
              { label: 'Mẫu phiếu khám', onPress: onNavigateTemplates },
              { label: title },
            ]}
            title={title}
            actions={
              <Button
                title="Quay lại"
                variant="outline"
                size="sm"
                leftIcon={ArrowLeft}
                onPress={onBack}
              />
            }
          />
          <Card padding="lg" className="items-center py-12">
            {isLoading ? (
              <Spinner />
            ) : (
              <ErrorState
                title={errorMessage ? undefined : title}
                description={errorMessage}
                onRetry={onRetry}
              />
            )}
          </Card>
        </View>
      </ScrollView>
    </View>
  );
}
