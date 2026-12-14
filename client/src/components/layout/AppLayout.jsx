import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar.jsx';
import Topbar from './Topbar.jsx';
import SectionTabs from './SectionTabs.jsx';
import { TaskProvider } from '../../context/TaskContext.jsx';
import ErrorBoundary from '../ErrorBoundary.jsx';
import { useAppConfig } from '../../context/ConfigContext.jsx';
import { NotificationsProvider } from '../../context/NotificationsContext.jsx';

export default function AppLayout() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [search, setSearch] = useState('');
  const { pathname } = useLocation();
  const { demo } = useAppConfig();
  const showSections = !['/trash', '/settings', '/notifications'].includes(pathname);

  // close the mobile drawer on navigation
  useEffect(() => { setDrawerOpen(false); }, [pathname]);

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setDrawerOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  return (
    <TaskProvider>
    <NotificationsProvider>
    <div className="min-h-screen bg-app">
      <a href="#main" className="sr-only z-[70] rounded-xl bg-brand px-4 py-2 font-semibold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to main content</a>
      {demo && (
        <div role="note" data-testid="demo-banner" className="border-b border-line bg-surface-2 px-4 py-2 text-center text-xs font-medium text-muted lg:pl-64">
          Live demo: sample data, reset when the server restarts. Email and password changes are turned off.
        </div>
      )}
      <Sidebar open={drawerOpen} onClose={() => setDrawerOpen(false)} />
      <div className="lg:pl-64">
        <Topbar onMenu={() => setDrawerOpen(true)} search={search} setSearch={setSearch} />
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-7xl p-4 !outline-none sm:p-6 lg:p-8">
          <div key={pathname} className="animate-fade-in">
            {showSections && <SectionTabs />}
            <ErrorBoundary key={pathname} compact>
              <Outlet context={{ search, setSearch }} />
            </ErrorBoundary>
          </div>
        </main>
      </div>
    </div>
    </NotificationsProvider>
    </TaskProvider>
  );
}
