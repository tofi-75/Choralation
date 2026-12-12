/**
 * One query owns authenticated identity. Session expiry clears private query data
 * before redirecting, while permission failures stay visible on their own screen.
 * Login/logout failures never pretend a server session changed successfully.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';

import { currentUser } from '../../api/auth';
import type { User } from '../../api/auth';
import { ApiError, clearCsrfToken } from '../../api/client';
import { acceptLocaleIdentity } from '../../i18n/core';

const sessionKey = ['session'] as const;
// Account capabilities are public; removing their active query can strand signup/reset.
const privateQuery = (entry: { queryKey: readonly unknown[] }) =>
  entry.queryKey[0] !== 'session' && entry.queryKey[0] !== 'auth-config';
type Session = {
  user: User | null;
  pending: boolean;
  signedOut: boolean;
  error: Error | null;
  retry: () => void;
  acceptUser: (user: User) => void;
  clearSession: () => void;
};
const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const [signedOut, setSignedOut] = useState(false);
  const query = useQuery({
    queryKey: sessionKey,
    queryFn: async ({ signal }) => {
      try {
        const user = await currentUser(signal);
        // Cancellation must also stop locale side effects from a late response.
        if (!signal.aborted) acceptLocaleIdentity(user.id, user.ui_language ?? 'auto');
        return user;
      } catch (error) {
        if (error instanceof ApiError && error.code === 'not_authenticated') {
          if (!signal.aborted) acceptLocaleIdentity(null);
          return null;
        }
        throw error;
      }
    },
    retry: false,
    staleTime: 60_000,
  });

  useEffect(() => {
    const refresh = () => {
      void query.refetch();
    };
    const expired = () => {
      void client.cancelQueries({ queryKey: sessionKey });
      client.setQueryData(sessionKey, null);
    };
    window.addEventListener('choralation:session-refresh', refresh);
    window.addEventListener('choralation:session-expired', expired);
    return () => {
      window.removeEventListener('choralation:session-refresh', refresh);
      window.removeEventListener('choralation:session-expired', expired);
    };
  }, [query.refetch, client]);

  useEffect(() => {
    if (query.data === null) {
      acceptLocaleIdentity(null);
      clearCsrfToken();
      client.removeQueries({ predicate: privateQuery });
    }
  }, [client, query.data]);

  useEffect(() => {
    return client.getQueryCache().subscribe((event) => {
      const error = event.query.state.error;
      if (
        event.query.queryKey[0] !== 'auth-config' &&
        error instanceof ApiError &&
        error.code === 'not_authenticated'
      ) {
        client.removeQueries({ predicate: privateQuery });
        client.setQueryData(sessionKey, null);
      }
    });
  }, [client]);

  return (
    <SessionContext.Provider
      value={{
        user: query.data ?? null,
        pending: query.isPending,
        signedOut,
        error: query.error,
        retry: () => void query.refetch(),
        acceptUser: (user) => {
          acceptLocaleIdentity(user.id, user.ui_language ?? 'auto', true);
          setSignedOut(false);
          // Cancel an older /me refetch before publishing the newly signed-in user.
          void client.cancelQueries({ queryKey: sessionKey });
          client.removeQueries({ predicate: privateQuery });
          client.setQueryData(sessionKey, user);
        },
        clearSession: () => {
          acceptLocaleIdentity(null);
          setSignedOut(true);
          // An in-flight identity response must not restore the signed-out shell.
          void client.cancelQueries({ queryKey: sessionKey });
          client.removeQueries({ predicate: privateQuery });
          client.setQueryData(sessionKey, null);
        },
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

/** Read identity through the provider, avoiding duplicate ad-hoc /me requests. */
export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession requires SessionProvider');
  return session;
}
