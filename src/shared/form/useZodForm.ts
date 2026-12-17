import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type FieldValues, type Resolver, type UseFormProps } from 'react-hook-form';
import type { z } from 'zod';

/**
 * `useForm` gắn sẵn zod schema; kiểm tra khi gửi biểu mẫu (`onSubmit`) và tự cập nhật lại khi sửa (`onChange`)
 * để tránh nhảy bố cục do báo lỗi sớm khi chuyển giữa các ô.
 *
 * ```ts
 * const form = useZodForm(loginSchema, { defaultValues: { phone: '', password: '' } });
 * ```
 */
export function useZodForm<TSchema extends z.ZodType<FieldValues, FieldValues>>(
  schema: TSchema,
  options?: Omit<UseFormProps<z.input<TSchema>, unknown, z.output<TSchema>>, 'resolver'>,
) {
  return useForm<z.input<TSchema>, unknown, z.output<TSchema>>({
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    ...options,
    // zodResolver suy kiểu theo schema cụ thể; với schema generic phải ép về đúng cặp input/output.
    resolver: zodResolver(schema) as unknown as Resolver<z.input<TSchema>, unknown, z.output<TSchema>>,
  });
}
