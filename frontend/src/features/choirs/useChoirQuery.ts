import { useQuery } from '@tanstack/react-query';
import type { UseQueryOptions } from '@tanstack/react-query';
import { useChoir } from './ChoirProvider';
import { useLocale } from '../../i18n/useLocale';

/** Request context and cache identity come from the same render, including in-flight reads. */
export function useChoirQuery<T>(
  options: Omit<UseQueryOptions<T>, 'queryFn'> & {
    queryFn: (choirId: number | null) => Promise<T>;
  },
) {
  const { active } = useChoir();
  const locale = useLocale();
  const id = active?.id ?? null;
  return useQuery({
    ...options,
    queryKey: [...options.queryKey, id, ...(options.queryKey[0] === 'hymns' ? [locale] : [])],
    queryFn: () => options.queryFn(id),
  });
}
