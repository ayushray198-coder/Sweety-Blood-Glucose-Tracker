import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { LoadingState } from '../components/feedback/LoadingState.jsx';
import AuthLayout from '../layouts/AuthLayout.jsx';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import DoctorLayout from '../layouts/DoctorLayout.jsx';
import { GuestRoute } from './GuestRoute.jsx';
import { ProtectedRoute } from './ProtectedRoute.jsx';
import RouteErrorPage from './RouteErrorPage.jsx';

const LandingPage = lazy(() => import('../pages/public/LandingPage.jsx'));
const LoginPage = lazy(() => import('../pages/public/LoginPage.jsx'));
const RegisterPage = lazy(() => import('../pages/public/RegisterPage.jsx'));
const DashboardPage = lazy(() => import('../pages/patient/DashboardPage.jsx'));
const ReadingsPage = lazy(() => import('../pages/patient/ReadingsPage.jsx'));
const ReportsPage = lazy(() => import('../pages/patient/ReportsPage.jsx'));
const DoctorDashboardPage = lazy(() => import('../pages/doctor/DoctorDashboardPage.jsx'));
const AIAssistantPage = lazy(() => import('../pages/ai/AIAssistantPage.jsx'));
const NotFound = lazy(() => import('../pages/NotFound.jsx'));

const lazyElement = (Page) => <Suspense fallback={<LoadingState label="Opening page…" />}><Page /></Suspense>;

export const router = createBrowserRouter([
  { path: '/', element: lazyElement(LandingPage), errorElement: <RouteErrorPage /> },
  {
    element: <GuestRoute><AuthLayout /></GuestRoute>,
    errorElement: <RouteErrorPage />,
    children: [
      { path: '/login', element: lazyElement(LoginPage) },
      { path: '/register', element: lazyElement(RegisterPage) },
    ],
  },
  {
    element: <ProtectedRoute allowedRoles={['PATIENT']}><DashboardLayout /></ProtectedRoute>,
    errorElement: <RouteErrorPage />,
    children: [
      { path: '/dashboard', element: lazyElement(DashboardPage) },
      { path: '/readings', element: lazyElement(ReadingsPage) },
      { path: '/reports', element: lazyElement(ReportsPage) },
      { path: '/assistant', element: lazyElement(AIAssistantPage) },
    ],
  },
  {
    element: <ProtectedRoute allowedRoles={['DOCTOR']}><DoctorLayout /></ProtectedRoute>,
    errorElement: <RouteErrorPage />,
    children: [
      { path: '/doctor', element: lazyElement(DoctorDashboardPage) },
      { path: '/doctor/assistant', element: lazyElement(AIAssistantPage) },
    ],
  },
  { path: '/app', element: <Navigate to="/dashboard" replace /> },
  { path: '*', element: lazyElement(NotFound), errorElement: <RouteErrorPage /> },
]);
