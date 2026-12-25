import { Provider } from 'react-redux';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './queryClient.js';
import { store } from './store.js';
import { SessionInitializer } from './SessionInitializer.jsx';
import { AuthExpiryListener } from './AuthExpiryListener.jsx';
import { ToastProvider } from '../components/feedback/ToastProvider.jsx';

export function Providers({ children }) {
  return (
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <SessionInitializer />
        <AuthExpiryListener />
        <ToastProvider>{children}</ToastProvider>
      </QueryClientProvider>
    </Provider>
  );
}
