import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { getErrorMessage, isApiError } from '@/core/api';
import { useLayoutMode, useUnsavedChangesGuard } from '@/shared/hooks';
import { AppHeader, ErrorState, Screen, Spinner, toast } from '@/shared/ui';

import { TemplateForm, type TemplateFormValues } from '../components/TemplateForm';
import { TemplateFormWebFallback, TemplateFormWebView } from '../components/web/TemplateFormWebView';
import { useBuilderTemplate, useCreateTemplate, useUpdateTemplate } from '../hooks/useTemplates';

function readCode(value: string | string[] | undefined) {
  const raw = Array.isArray(value) ? value[0] : value;
  // Expo Router đã decode URL parameters; API client tự encode lại path segment.
  return raw || undefined;
}

export function TemplateFormScreen({ mode }: { mode: 'create' | 'edit' }) {
  const { isDesktopWeb } = useLayoutMode();
  const router = useRouter();
  const code = readCode(useLocalSearchParams<{ id?: string | string[] }>().id);
  const detail = useBuilderTemplate(mode === 'edit' ? code : undefined);
  const create = useCreateTemplate();
  const update = useUpdateTemplate(code ?? '');
  const mutation = mode === 'create' ? create : update;
  const back = () => router.canGoBack() ? router.back() : router.replace('/admin/templates');
  const [errorMessage, setErrorMessage] = useState<string>();
  const [duplicateCode, setDuplicateCode] = useState(false);
  const [dirty, setDirty] = useState(false);
  const { confirmDialog, allowExit, guardAction } = useUnsavedChangesGuard(dirty);
  const guardedBack = () => guardAction(back);

  const submit = (values: TemplateFormValues) => {
    setErrorMessage(undefined);
    setDuplicateCode(false);
    if (mode === 'create') {
      create.mutate({ ...values, description: values.description || undefined }, {
        onSuccess: (template) => {
          allowExit();
          toast.success('Đã tạo mẫu phiếu.', undefined, 'fade');
          router.replace(`/admin/templates/${encodeURIComponent(template.code_template)}`);
        },
        onError: (error) => { setDuplicateCode(isApiError(error) && error.code === '4102'); setErrorMessage(getErrorMessage(error)); },
      });
    } else {
      const { code_template: _code, ...body } = values;
      update.mutate(body, {
        onSuccess: () => {
          allowExit();
          toast.success('Đã cập nhật mẫu phiếu.', undefined, 'fade');
          if (router.canGoBack()) router.back();
          else router.replace({ pathname: '/admin/templates/[id]', params: { id: code ?? '' } });
        },
        onError: (error) => setErrorMessage(getErrorMessage(error)),
      });
    }
  };

  if (mode === 'edit' && !code) {
    if (isDesktopWeb) {
      return (
        <TemplateFormWebFallback
          title="Mã mẫu không hợp lệ"
          onBack={back}
          onNavigateHome={() => router.navigate('/admin')}
          onNavigateTemplates={() => router.navigate('/admin/templates')}
        />
      );
    }
    return <Screen header={<AppHeader title="Sửa mẫu phiếu" onBack={back} />}><ErrorState fill title="Mã mẫu không hợp lệ" /></Screen>;
  }
  if (mode === 'edit' && detail.isPending) {
    if (isDesktopWeb) {
      return (
        <TemplateFormWebFallback
          title="Sửa mẫu phiếu"
          isLoading
          onBack={back}
          onNavigateHome={() => router.navigate('/admin')}
          onNavigateTemplates={() => router.navigate('/admin/templates')}
        />
      );
    }
    return <Screen header={<AppHeader title="Sửa mẫu phiếu" onBack={back} />}><Spinner fill /></Screen>;
  }
  if (mode === 'edit' && !detail.data) {
    if (isDesktopWeb) {
      return (
        <TemplateFormWebFallback
          title="Sửa mẫu phiếu"
          errorMessage={getErrorMessage(detail.error)}
          onRetry={() => detail.refetch()}
          onBack={back}
          onNavigateHome={() => router.navigate('/admin')}
          onNavigateTemplates={() => router.navigate('/admin/templates')}
        />
      );
    }
    return <Screen header={<AppHeader title="Sửa mẫu phiếu" onBack={back} />}><ErrorState fill description={getErrorMessage(detail.error)} onRetry={() => detail.refetch()} /></Screen>;
  }

  if (isDesktopWeb) {
    return (
      <TemplateFormWebView
        key={mode === 'edit' ? code : 'new'}
        mode={mode}
        initial={mode === 'edit' ? detail.data : undefined}
        loading={mutation.isPending}
        errorMessage={errorMessage}
        duplicateCode={duplicateCode}
        onDirtyChange={setDirty}
        onSubmit={submit}
        onBack={guardedBack}
        onNavigateHome={() => guardAction(() => router.navigate('/admin'))}
        onNavigateTemplates={() => guardAction(() => router.navigate('/admin/templates'))}
        onNavigateDetail={
          mode === 'edit' && code
            ? () => guardAction(() => router.push({ pathname: '/admin/templates/[id]', params: { id: code } }))
            : undefined
        }
        confirmDialog={confirmDialog}
      />
    );
  }

  return (
    <Screen header={<AppHeader title={mode === 'create' ? 'Tạo mẫu phiếu' : 'Sửa mẫu phiếu'} onBack={guardedBack} />}>
      <TemplateForm key={mode === 'edit' ? code : 'new'} initial={mode === 'edit' ? detail.data : undefined} loading={mutation.isPending} errorMessage={errorMessage} duplicateCode={duplicateCode} onDirtyChange={setDirty} onSubmit={submit} />
      {confirmDialog}
    </Screen>
  );
}
