import React, { useEffect } from 'react';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { CreateGroupOrderPage } from './pages/CreateGroupOrderPage';
import { CustomerHomePage } from './pages/CustomerHomePage';
import { DeliveryBoyPage } from './pages/DeliveryBoyPage';
import { LiveGroupOrderPage } from './pages/LiveGroupOrderPage';
import { LoginPage } from './pages/LoginPage';
import { OrderHistoryPage } from './pages/OrderHistoryPage';
import { ProfileFollowingPage } from './pages/ProfileFollowingPage';
import { RegisterPage } from './pages/RegisterPage';
import { RestaurantManagerPage } from './pages/RestaurantManagerPage';
import { ROLE_HOME_ROUTE, ROUTE_ALLOWED_ROLES, RitualsProvider, useRituals } from './store/RitualsContext';
import { AppRoute, UserRole } from './types';

const ROUTE_TITLES: Record<AppRoute, string> = {
  'customer-home': 'Rituals — Campus Catalogue & Open Group Orders',
  'group-detail': 'Rituals — Live Group Order',
  'group-create': 'Rituals — Create Group Order',
  'order-history': 'Rituals — Order History',
  following: 'Rituals — Profile, Following & Notifications',
  login: 'Rituals — Sign In',
  register: 'Rituals — Customer Registration & Email OTP',
  restaurant: 'Rituals — Restaurant Manager Panel',
  delivery: 'Rituals — Delivery Boy Panel',
  admin: 'Rituals — Admin Dashboard',
  'not-found': 'Rituals — Page Not Found',
};

const PARTNER_ROUTES: AppRoute[] = ['restaurant', 'delivery', 'admin'];

function NotFoundView() {
  const { session, navigate } = useRituals();
  const homeRoute = session.authenticated ? ROLE_HOME_ROUTE[session.role] : 'customer-home';

  return (
    <div className="min-h-screen flex items-center justify-center p-gutter-md bg-light-surface text-light-on-surface">
      <div className="max-w-md w-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-md text-center">
        <div className="w-12 h-12 rounded-full bg-light-surface-container text-light-primary flex items-center justify-center mx-auto">
          <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
            explore_off
          </span>
        </div>
        <h1 className="font-headline text-headline-md text-light-on-surface">Page Not Found</h1>
        <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
          The route you requested does not exist. Return to your home view to continue.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-gutter-sm pt-gutter-xs">
          <button
            type="button"
            onClick={() => navigate(homeRoute)}
            className="px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container cursor-pointer"
          >
            {session.authenticated ? 'Go to my panel' : 'Browse Campus Stores'}
          </button>
          {!session.authenticated && (
            <button
              type="button"
              onClick={() => navigate('login')}
              className="px-5 py-2.5 rounded-full border border-light-outline-variant font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low cursor-pointer"
            >
              Sign in
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function UnauthorizedView({ requiredRoles, currentRole }: { requiredRoles: UserRole[]; currentRole: UserRole }) {
  const { navigate } = useRituals();
  const homeRoute = ROLE_HOME_ROUTE[currentRole];

  return (
    <div className="min-h-screen flex items-center justify-center p-gutter-md bg-light-surface text-light-on-surface">
      <div className="max-w-md w-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-md text-center">
        <div className="w-12 h-12 rounded-full bg-light-error-container text-light-on-error-container flex items-center justify-center mx-auto">
          <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
            gpp_maybe
          </span>
        </div>
        <h1 className="font-headline text-headline-md text-light-on-surface">Unauthorized Panel Access</h1>
        <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
          Your current session role (<span className="font-mono text-mono-sm">{currentRole}</span>) cannot access this
          route. Required role: <span className="font-mono text-mono-sm">{requiredRoles.join(', ')}</span>.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-gutter-sm pt-gutter-xs">
          <button
            type="button"
            onClick={() => navigate(homeRoute)}
            className="px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container cursor-pointer"
          >
            Go to my panel
          </button>
          <button
            type="button"
            onClick={() => navigate('login')}
            className="px-5 py-2.5 rounded-full border border-light-outline-variant font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low cursor-pointer"
          >
            Sign in with another role
          </button>
        </div>
      </div>
    </div>
  );
}

function SessionReconnectView({ route, errorMessage }: { route: AppRoute; errorMessage: string | null }) {
  const { refreshAllData, redirectToLogin, loadingData } = useRituals();

  return (
    <div className="min-h-screen flex items-center justify-center p-gutter-md bg-light-surface text-light-on-surface">
      <div className="max-w-md w-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-md text-center">
        <div className="w-12 h-12 rounded-full bg-light-surface-container text-light-primary flex items-center justify-center mx-auto">
          <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
            cloud_off
          </span>
        </div>
        <h1 className="font-headline text-headline-md text-light-on-surface">Reconnecting to Rituals</h1>
        <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
          {errorMessage || 'Unable to verify your active session with the backend server right now.'}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-gutter-sm pt-gutter-xs">
          <button
            type="button"
            disabled={loadingData}
            onClick={() => refreshAllData()}
            className="px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container disabled:opacity-60 cursor-pointer"
          >
            {loadingData ? 'Retrying...' : 'Retry connection'}
          </button>
          <button
            type="button"
            onClick={() => redirectToLogin(route)}
            className="px-5 py-2.5 rounded-full border border-light-outline-variant font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low cursor-pointer"
          >
            Sign in again
          </button>
        </div>
      </div>
    </div>
  );
}

function AppRouter() {
  const { route, session, authReady, sessionVerifyFailed, apiError, redirectToLogin } = useRituals();

  const sessionReconnectNeeded =
    authReady && PARTNER_ROUTES.includes(route) && !session.authenticated && sessionVerifyFailed;
  const protectedUnauthenticated =
    authReady && PARTNER_ROUTES.includes(route) && !session.authenticated && !sessionVerifyFailed;
  const allowedRoles = ROUTE_ALLOWED_ROLES[route];
  const unauthorized = Boolean(allowedRoles && session.authenticated && !allowedRoles.includes(session.role));

  useEffect(() => {
    if (protectedUnauthenticated) {
      redirectToLogin(route);
    }
  }, [protectedUnauthenticated, route, redirectToLogin]);

  useEffect(() => {
    if (sessionReconnectNeeded) {
      document.title = 'Rituals — Reconnecting';
    } else if (protectedUnauthenticated) {
      document.title = ROUTE_TITLES.login;
    } else if (unauthorized) {
      document.title = 'Rituals — Unauthorized Panel Access';
    } else {
      document.title = ROUTE_TITLES[route] ?? 'Rituals';
    }
  }, [route, sessionReconnectNeeded, protectedUnauthenticated, unauthorized]);

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-light-surface text-light-on-surface-variant font-body text-body-md">
        Loading Rituals...
      </div>
    );
  }

  if (route === 'not-found') {
    return <NotFoundView />;
  }

  if (sessionReconnectNeeded) {
    return <SessionReconnectView route={route} errorMessage={apiError} />;
  }

  if (protectedUnauthenticated) {
    return <LoginPage />;
  }

  if (unauthorized && allowedRoles) {
    return <UnauthorizedView requiredRoles={allowedRoles} currentRole={session.role} />;
  }

  switch (route) {
    case 'login':
      return <LoginPage />;
    case 'register':
      return <RegisterPage />;
    case 'customer-home':
      return <CustomerHomePage />;
    case 'group-detail':
      return <LiveGroupOrderPage />;
    case 'group-create':
      return <CreateGroupOrderPage />;
    case 'order-history':
      return <OrderHistoryPage />;
    case 'following':
      return <ProfileFollowingPage />;
    case 'restaurant':
      return <RestaurantManagerPage />;
    case 'delivery':
      return <DeliveryBoyPage />;
    case 'admin':
      return <AdminDashboardPage />;
    default:
      return <NotFoundView />;
  }
}

export default function App() {
  return (
    <RitualsProvider>
      <AppRouter />
    </RitualsProvider>
  );
}
