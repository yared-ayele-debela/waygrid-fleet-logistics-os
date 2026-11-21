import { useEffect } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/lib/queryClient';
import { useRealtimeSubscriptions } from '@/lib/realtime';
import { AppRouter } from '@/router/AppRouter';
import { useAuthStore } from '@/stores/useAuthStore';

function RealtimeBridge() {
  useRealtimeSubscriptions();
  return null;
}

export function App() {
  const bootstrapSession = useAuthStore((s) => s.bootstrapSession);

  useEffect(() => {
    void bootstrapSession();
  }, [bootstrapSession]);

  return (
    <QueryClientProvider client={queryClient}>
      <RealtimeBridge />
      <AppRouter />
    </QueryClientProvider>
  );
}

export default App;
