import { RouterProvider } from 'react-router-dom';
import { Providers } from './app/Providers.jsx';
import { router } from './routes/AppRoutes.jsx';

export default function App() {
  return (
    <Providers>
      <RouterProvider router={router} />
    </Providers>
  );
}
