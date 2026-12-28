import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronRight, Eye, FileText, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { useLayoutMode } from '@/shared/hooks';
import { AppHeader, Badge, Card, ErrorState, Icon, IconButton, Screen, Spinner, Text } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils';

import { ContentDeleteDialog, type DeleteTarget } from '../components/ContentDeleteDialog';
import { TemplateContentEditor, type EditTarget } from '../components/TemplateContentEditor';
import { TemplateDeleteDialog } from '../components/TemplateDeleteDialog';
import { TemplatePreview } from '../components/TemplatePreview';
import { TemplateTree } from '../components/TemplateTree';
import { TemplateDetailWebFallback, TemplateDetailWebView } from '../components/web/TemplateDetailWebView';
import { useBuilderTemplate } from '../hooks/useTemplates';

function readId(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value) || undefined;
}

export function TemplateDetailScreen() {
  const { isDesktopWeb } = useLayoutMode();
  const router = useRouter();
  const code = readId(useLocalSearchParams<{ id?: string | string[] }>().id);
  const query = useBuilderTemplate(code);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editing, setEditing] = useState<EditTarget | null>(null);
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);
  const [preview, setPreview] = useState(false);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/admin/templates'));
  const header = <AppHeader title="Chi tiết mẫu phiếu" onBack={back} />;
  if (!code) {
    if (isDesktopWeb) {
      return (
        <TemplateDetailWebFallback
          title="Mã mẫu không hợp lệ"
          onBack={back}
          onNavigateHome={() => router.navigate('/admin')}
          onNavigateTemplates={() => router.navigate('/admin/templates')}
        />
      );
    }
    return <Screen header={header}><ErrorState fill title="Mã mẫu không hợp lệ" /></Screen>;
  }
  if (query.isPending) {
    if (isDesktopWeb) {
      return (
        <TemplateDetailWebFallback
          title="Thiết kế mẫu phiếu"
          isLoading
          onBack={back}
          onNavigateHome={() => router.navigate('/admin')}
          onNavigateTemplates={() => router.navigate('/admin/templates')}
        />
      );
    }
    return <Screen header={header}><Spinner fill /></Screen>;
  }
  if (!query.data) {
    if (isDesktopWeb) {
      return (
        <TemplateDetailWebFallback
          title="Thiết kế mẫu phiếu"
          errorMessage={query.error ? getErrorMessage(query.error) : undefined}
          onRetry={() => query.refetch()}
          onBack={back}
          onNavigateHome={() => router.navigate('/admin')}
          onNavigateTemplates={() => router.navigate('/admin/templates')}
        />
      );
    }
    return (
      <Screen header={header}>
        <ErrorState fill description={query.error ? getErrorMessage(query.error) : undefined} onRetry={() => query.refetch()} />
      </Screen>
    );
  }

  const template = query.data;
  const editStatus = () => router.push({ pathname: '/admin/templates/[id]/edit', params: { id: template.code_template } });

  if (isDesktopWeb) {
    return (
      <TemplateDetailWebView
        template={template}
        queryError={query.error}
        onRetry={() => void query.refetch()}
        onBack={back}
        onNavigateHome={() => router.navigate('/admin')}
        onNavigateTemplates={() => router.navigate('/admin/templates')}
        onEditInfo={editStatus}
        onDeleted={() => router.replace('/admin/templates')}
      />
    );
  }

  if (editing) return <TemplateContentEditor template={template} target={editing} onClose={() => setEditing(null)} />;
  if (preview) return <TemplatePreview template={template} onClose={() => setPreview(false)} />;

  return (
    <Screen
      header={
        <AppHeader
          title="Chi tiết mẫu phiếu"
          onBack={back}
          right={
            <IconButton
              icon={Trash2}
              variant="surface"
              accessibilityLabel="Xóa mẫu phiếu"
              onPress={() => setDeleteOpen(true)}
              className="rounded-full"
            />
          }
        />
      }>
      {query.error && (
        <ErrorState title="Chưa làm mới được mẫu phiếu" description={getErrorMessage(query.error)} onRetry={() => query.refetch()} />
      )}

      <Card padding="md" className="gap-2.5">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Sửa thông tin ${template.name}`}
          onPress={editStatus}
          className="flex-row items-center gap-3 active:opacity-75">
          <View className="h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft">
            <Icon as={FileText} size={20} color="primary-strong" />
          </View>
          <View className="min-w-0 flex-1">
            <Text variant="h3" numberOfLines={2}>
              {template.name}
            </Text>
          </View>
          <Icon as={ChevronRight} size={20} color="subtle" />
        </Pressable>

        <View className="flex-row items-center justify-between gap-2">
          <View className="min-w-0 flex-1 flex-row flex-wrap items-center gap-2">
            <Badge
              label={template.is_active === 1 ? 'Đang hoạt động' : 'Ngừng hoạt động'}
              tone={template.is_active === 1 ? 'success' : 'neutral'}
            />
            <Text variant="caption" tone="subtle">
              {formatDateTime(template.updated_at)}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Xem thử mẫu phiếu"
            onPress={() => setPreview(true)}
            className="shrink-0 flex-row items-center gap-1.5 rounded-lg bg-primary-soft px-2.5 py-1.5 active:opacity-75">
            <Icon as={Eye} size={14} color="primary-strong" />
            <Text className="font-sans-semibold text-xs text-primary-strong">Xem thử</Text>
          </Pressable>
        </View>

        {Boolean(template.description) && (
          <View className="border-t border-border pt-2">
            <Text variant="caption" tone="muted" numberOfLines={3}>
              {template.description}
            </Text>
          </View>
        )}
      </Card>

      <TemplateTree
        key={template.code_template}
        template={template}
        onSection={(section) => setEditing({ kind: 'section', section })}
        onQuestion={(section, question) => setEditing({ kind: 'question', section, question })}
        onDeleteSection={(section) => setDeleting({ section })}
        onDeleteQuestion={(section, question) => setDeleting({ section, question })}
      />
      <ContentDeleteDialog
        target={deleting}
        onClose={() => setDeleting(null)}
        onEditStatus={() => {
          setDeleting(null);
          editStatus();
        }}
      />
      <TemplateDeleteDialog
        template={deleteOpen ? template : null}
        onClose={() => setDeleteOpen(false)}
        onDeleted={() => router.replace('/admin/templates')}
      />
    </Screen>
  );
}
