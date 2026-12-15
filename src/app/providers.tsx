import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { ToastProvider } from '@/shared/ui/toast/ToastProvider';
import { createQueryClient } from './query-client';

type AppProvidersProps = {
  children: ReactNode;
  /** Permite a las pruebas inyectar su propio cliente. */
  queryClient?: QueryClient;
};

export function AppProviders({ children, queryClient }: AppProvidersProps) {
  const [defaultClient] = useState(() => createQueryClient());
  return (
    <QueryClientProvider client={queryClient ?? defaultClient}>
      <ToastProvider>{children}</ToastProvider>
    </QueryClientProvider>
  );
}
