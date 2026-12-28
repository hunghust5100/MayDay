import {
  AlertTriangle,
  Calendar,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  FileText,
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
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button, Card, EmptyState, Icon, IconButton, Text, type IconColor } from '@/shared/ui';
import { cn } from '@/shared/utils';

import type { TemplateDetail, TemplateQuestion, TemplateSection } from '../types';
import { describeRule } from '../utils/rule-editor';
import {
  byOrder,
  extractShowIfOptionValues,
  getFilledByLabel,
  getQuestionLabel,
  questionTree,
} from '../utils/tree';

const QUESTION_ICONS: Record<TemplateQuestion['type_question'], LucideIcon> = {
  text: PenLine,
  number: Hash,
  date: Calendar,
  radio: Check,
  checkbox: CheckSquare,
  image_upload: Image,
  label: Info,
};

function MetaPill({
  icon,
  label,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  tone: 'info' | 'warning' | 'primary';
}) {
  const styles: Record<'info' | 'warning' | 'primary', { bg: string; text: string; color: IconColor }> = {
    info: { bg: 'bg-info-soft', text: 'text-info-strong', color: 'info' },
    warning: { bg: 'bg-warning-soft', text: 'text-warning-strong', color: 'warning' },
    primary: { bg: 'bg-primary-soft', text: 'text-primary-strong', color: 'primary-strong' },
  };
  const s = styles[tone];
  return (
    <View className={cn('flex-row items-center gap-1.5 rounded-full px-2.5 py-1', s.bg)}>
      <Icon as={icon} size={12} color={s.color} />
      <Text className={cn('font-sans-semibold text-xs', s.text)}>{label}</Text>
    </View>
  );
}

export function TemplateTree({
  template,
  onSection,
  onQuestion,
  onDeleteSection,
  onDeleteQuestion,
}: {
  template: TemplateDetail;
  onSection: (section?: TemplateSection) => void;
  onQuestion: (section: TemplateSection, question?: TemplateQuestion) => void;
  onDeleteSection: (section: TemplateSection) => void;
  onDeleteQuestion: (section: TemplateSection, question: TemplateQuestion) => void;
}) {
  const orderedSections = byOrder(template.sections);
  const questions = template.sections.flatMap((section) => section.questions);
  // Với mẫu nhiều phần (>2 phần), mặc định chỉ mở phần đầu để tránh danh sách quá dài trên điện thoại.
  const [collapsedIds, setCollapsedIds] = useState<number[]>(() =>
    orderedSections.length > 2 ? orderedSections.slice(1).map((s) => s.section_id) : [],
  );

  const isCollapsed = (sectionId: number) => collapsedIds.includes(sectionId);
  const toggleSection = (sectionId: number) => {
    setCollapsedIds((prev) =>
      prev.includes(sectionId) ? prev.filter((id) => id !== sectionId) : [...prev, sectionId],
    );
  };
  const allCollapsed =
    orderedSections.length > 0 && orderedSections.every((s) => collapsedIds.includes(s.section_id));
  const toggleAll = () => {
    if (allCollapsed) setCollapsedIds([]);
    else setCollapsedIds(orderedSections.map((s) => s.section_id));
  };

  return (
    <View className="mt-3.5 gap-3">
      <View className="flex-row items-center justify-between gap-2">
        <View className="min-w-0 flex-1">
          <Text variant="h3">
            Nội dung mẫu phiếu{orderedSections.length > 0 ? ` (${orderedSections.length} phần)` : ''}
          </Text>
          <Text variant="tiny" tone="subtle">
            Chạm vào phần để thu gọn/mở rộng, chạm biểu tượng bút để sửa
          </Text>
        </View>
        <Button title="Thêm phần" size="sm" leftIcon={Plus} onPress={() => onSection()} />
      </View>

      {orderedSections.length > 1 && (
        <View className="flex-row justify-end">
          <Pressable
            accessibilityRole="button"
            onPress={toggleAll}
            className="flex-row items-center gap-1 rounded-lg px-2 py-1 active:opacity-70">
            <Icon as={allCollapsed ? ChevronDown : ChevronUp} size={15} color="primary" />
            <Text variant="caption" weight="semibold" tone="primary">
              {allCollapsed ? 'Mở tất cả các phần' : 'Thu gọn tất cả'}
            </Text>
          </Pressable>
        </View>
      )}

      {!orderedSections.length && (
        <Card>
          <EmptyState
            icon={Layers}
            title="Chưa có phần nội dung"
            actionLabel="Thêm phần"
            onAction={() => onSection()}
          />
        </Card>
      )}

      {orderedSections.map((section, sectionIndex) => {
        const treeItems = questionTree(section.questions);
        const collapsed = isCollapsed(section.section_id);
        return (
          <Card key={section.section_id} className="gap-3">
            <View className="flex-row items-center justify-between gap-1">
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: !collapsed }}
                accessibilityLabel={`${collapsed ? 'Mở rộng' : 'Thu gọn'} phần ${section.title}`}
                onPress={() => toggleSection(section.section_id)}
                className="-ml-1.5 min-w-0 flex-1 flex-row items-center gap-2 rounded-xl px-1.5 py-1 active:bg-primary-soft/40">
                <View className="h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface-2">
                  <Icon as={collapsed ? ChevronDown : ChevronUp} size={16} color="muted" />
                </View>
                <View className="min-w-0 flex-1 gap-0.5">
                  <Text variant="h3">
                    {sectionIndex + 1}. {section.title}
                  </Text>
                  <Text variant="caption" tone="muted">
                    {getFilledByLabel(section.filled_by)} ·{' '}
                    {section.is_required === 1 ? 'Bắt buộc' : 'Không bắt buộc'} · {section.questions.length} câu hỏi
                  </Text>
                </View>
              </Pressable>
              <View className="flex-row items-center">
                <IconButton
                  icon={Pencil}
                  variant="ghost"
                  accessibilityLabel={`Sửa phần ${section.title}`}
                  onPress={() => onSection(section)}
                />
                <IconButton
                  icon={Trash2}
                  variant="ghost"
                  accessibilityLabel={`Xóa phần ${section.title}`}
                  onPress={() => onDeleteSection(section)}
                />
              </View>
            </View>

            {!collapsed && (
              <>
                {treeItems.length > 0 && (
                  <View className="mt-0.5">
                    {treeItems.map(({ question: q, depth }, questionIndex) => {
                      const isLast = questionIndex === treeItems.length - 1;
                      const parent = section.questions.find((item) => item.question_id === q.parent_question_id);
                      const showIfValues = extractShowIfOptionValues(q.show_if_answer);
                      const answers = showIfValues?.map(
                        (value) =>
                          parent?.options.find((o) => o.option_value === value)?.option_text ??
                          'Lựa chọn không còn tồn tại',
                      );
                      const QuestionIcon = QUESTION_ICONS[q.type_question] ?? FileText;
                      const conditionRules = Array.isArray(q.condition_rules?.rules)
                        ? q.condition_rules.rules
                        : null;

                      return (
                        <View
                          key={q.question_id}
                          className="relative pl-5"
                          style={{ marginLeft: Math.min(depth, 2) * 8 }}>
                          <View
                            pointerEvents="none"
                            className={cn(
                              'absolute left-1.5 top-0 w-[1px] bg-border',
                              isLast ? 'h-5' : 'bottom-0',
                            )}
                          />
                          <View pointerEvents="none" className="absolute left-1.5 top-5 h-[1px] w-3 bg-border" />

                          <View className={cn('flex-row items-center gap-1.5', !isLast && 'pb-2.5')}>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={`Sửa câu ${q.question_text}`}
                              onPress={() => onQuestion(section, q)}
                              className="min-w-0 flex-1 flex-row items-center gap-2 rounded-xl border border-border bg-bg/50 px-3 py-2.5 active:border-primary/40 active:bg-primary-soft/40">
                              <View className="min-w-0 flex-1 gap-2">
                                <Text weight="semibold">
                                  {sectionIndex + 1}.{questionIndex + 1}. {q.question_text}
                                </Text>

                                <View className="flex-row flex-wrap items-center gap-2">
                                  <MetaPill
                                    icon={QuestionIcon}
                                    label={getQuestionLabel(q.type_question)}
                                    tone="info"
                                  />
                                  {q.is_required === 1 && (
                                    <MetaPill icon={AlertTriangle} label="Bắt buộc" tone="warning" />
                                  )}
                                  {q.allow_image === 1 && (
                                    <MetaPill icon={Image} label="Cho phép ảnh" tone="primary" />
                                  )}
                                </View>

                                {Boolean(q.parent_question_id) && (
                                  <Text variant="caption" tone="muted">
                                    Theo câu hỏi: {parent?.question_text ?? 'Câu hỏi không còn tồn tại'}
                                  </Text>
                                )}
                                {answers && (
                                  <Text variant="caption">
                                    Hiện khi chọn: {answers.join(', ') || 'Chưa chọn đáp án'}
                                  </Text>
                                )}
                                {conditionRules && conditionRules.length > 0 && (
                                  <View className="gap-1">
                                    <Text variant="caption" weight="semibold">
                                      {q.condition_rules?.logic === 'AND'
                                        ? 'Khi đủ các điều kiện:'
                                        : 'Khi có một điều kiện đúng:'}
                                    </Text>
                                    {conditionRules.map((rule, i) => (
                                      <Text key={i} variant="caption">
                                        {describeRule(rule, questions)}
                                      </Text>
                                    ))}
                                  </View>
                                )}
                                {byOrder(q.options).map((option, optionIndex) => (
                                  <Text key={option.id ?? optionIndex} variant="caption" tone="muted">
                                    {optionIndex + 1}. {option.option_text}
                                    {option.trigger_image_upload === 1 ? ' · Yêu cầu ảnh khi chọn' : ''}
                                  </Text>
                                ))}
                              </View>
                              <Icon as={ChevronRight} size={17} color="subtle" />
                            </Pressable>

                            <IconButton
                              icon={Trash2}
                              variant="ghost"
                              accessibilityLabel={`Xóa câu ${q.question_text}`}
                              onPress={() => onDeleteQuestion(section, q)}
                            />
                          </View>
                        </View>
                      );
                    })}
                  </View>
                )}

                <Button
                  title="Thêm câu hỏi"
                  leftIcon={Plus}
                  variant="soft"
                  accessibilityLabel={`Thêm câu hỏi vào ${section.title}`}
                  fullWidth
                  onPress={() => onQuestion(section)}
                />
              </>
            )}
          </Card>
        );
      })}
    </View>
  );
}
