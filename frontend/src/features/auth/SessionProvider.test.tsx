import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { currentUser } from '../../api/auth';
import type { User } from '../../api/auth';
import { ApiError } from '../../api/client';
import { acceptLocaleIdentity, getLocale, getPreference, selectLanguage } from '../../i18n/core';
import { SessionProvider, useSession } from './SessionProvider';

vi.mock('../../api/auth', () => ({ currentUser: vi.fn() }));

const previousUser: User = { id: 1, username: 'previous', role: 'User', ui_language: 'ar' };
const nextUser: User = { id: 2, username: 'next', role: 'User', ui_language: 'en' };
const clients: QueryClient[] = [];

function session() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  const hook = renderHook(() => useSession(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>
        <SessionProvider>{children}</SessionProvider>
      </QueryClientProvider>
    ),
  });
  return { client, ...hook };
}

beforeEach(() => {
  vi.mocked(currentUser).mockReset();
  acceptLocaleIdentity(null);
  selectLanguage('en', true);
});

afterEach(() => {
  cleanup();
  clients.splice(0).forEach((client) => client.clear());
  acceptLocaleIdentity(null);
  selectLanguage('en', true);
});

it.each(['success', 'not_authenticated'] as const)(
  'keeps a new account language after a cancelled identity request returns %s',
  async (outcome) => {
    vi.mocked(currentUser).mockResolvedValueOnce(previousUser);
    const { client, result } = session();
    await waitFor(() => expect(result.current.user?.id).toBe(previousUser.id));
    expect(getLocale()).toBe('ar');

    let resolve!: (user: User) => void;
    let reject!: (error: Error) => void;
    // Deliberately ignore abort to cover an already-completing response as well.
    const response = new Promise<User>((yes, no) => {
      resolve = yes;
      reject = no;
    });
    vi.mocked(currentUser).mockReturnValueOnce(response);
    let refresh!: Promise<void>;
    act(() => {
      refresh = client.refetchQueries({ queryKey: ['session'] });
    });
    const signal = vi.mocked(currentUser).mock.calls.at(-1)![0]!;
    act(() => result.current.acceptUser(nextUser));
    expect(signal.aborted).toBe(true);
    await waitFor(() => expect(result.current.user?.id).toBe(nextUser.id));

    await act(async () => {
      if (outcome === 'success') resolve(previousUser);
      else reject(new ApiError('Signed out', 'not_authenticated', 403));
      await response.catch(() => undefined);
      await refresh;
    });
    expect(result.current.user).toEqual(nextUser);
    expect(getLocale()).toBe('en');
    expect(getPreference()).toBe('en');
    expect(document.documentElement).toHaveAttribute('dir', 'ltr');
  },
);

it('keeps the anonymous language after signing out during an identity refetch', async () => {
  vi.mocked(currentUser).mockResolvedValueOnce(previousUser);
  const { client, result } = session();
  await waitFor(() => expect(result.current.user?.id).toBe(previousUser.id));
  let resolve!: (user: User) => void;
  const response = new Promise<User>((yes) => {
    resolve = yes;
  });
  vi.mocked(currentUser).mockReturnValueOnce(response);
  let refresh!: Promise<void>;
  act(() => {
    refresh = client.refetchQueries({ queryKey: ['session'] });
  });
  act(() => result.current.clearSession());
  await waitFor(() => expect(result.current.user).toBeNull());
  await act(async () => {
    resolve(previousUser);
    await response;
    await refresh;
  });
  expect(result.current.user).toBeNull();
  expect(getLocale()).toBe('en');
  expect(getPreference()).toBe('en');
  expect(document.documentElement).toHaveAttribute('dir', 'ltr');
});

it('applies the anonymous language when the active identity request expires', async () => {
  vi.mocked(currentUser).mockResolvedValueOnce(previousUser);
  const { client, result } = session();
  await waitFor(() => expect(result.current.user?.id).toBe(previousUser.id));
  vi.mocked(currentUser).mockRejectedValueOnce(
    new ApiError('Signed out', 'not_authenticated', 403),
  );
  await act(async () => {
    await client.refetchQueries({ queryKey: ['session'] });
  });
  await waitFor(() => expect(result.current.user).toBeNull());
  expect(getLocale()).toBe('en');
});
