import React, { useEffect, useState } from 'react';
import { getSiteSettings, listEvents } from './firebase';
import { AdminPage } from './pages/AdminPage';
import { CountsPage } from './pages/CountsPage';
import { EventFormPage } from './pages/EventFormPage';
import { RespondPage } from './pages/RespondPage';
import { ResponsesPage } from './pages/ResponsesPage';
import type { AppRoute } from './types';
import { parseHash } from './utils';

const HomeResolver: React.FC = () => {
  const [resolvedId, setResolvedId] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    async function resolve() {
      try {
        const settings = await getSiteSettings();
        if (cancelled) return;
        if (settings.defaultEventId) {
          setResolvedId(settings.defaultEventId);
          return;
        }
        const events = await listEvents();
        if (cancelled) return;
        if (events.length > 0) {
          setResolvedId(events[0].id);
        } else {
          setResolvedId(null);
        }
      } catch {
        if (!cancelled) setResolvedId(null);
      }
    }
    resolve();
    return () => {
      cancelled = true;
    };
  }, []);

  if (resolvedId === undefined) {
    return (
      <div className="container narrow">
        <div className="card loading-card">
          <div className="spinner" />
          <p>読み込み中...</p>
        </div>
      </div>
    );
  }

  if (resolvedId === null) {
    return <AdminPage />;
  }

  return <RespondPage eventId={resolvedId} />;
};

export const App: React.FC = () => {
  const [route, setRoute] = useState<AppRoute>(() => parseHash(window.location.hash));

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHash(window.location.hash));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  return (
    <main className="app-shell">
      {route.page === 'home' && <HomeResolver />}
      {route.page === 'admin' && <AdminPage />}
      {route.page === 'new' && <EventFormPage mode="new" copyFrom={route.copyFrom} />}
      {route.page === 'edit' && <EventFormPage mode="edit" eventId={route.eventId} />}
      {route.page === 'respond' && <RespondPage eventId={route.eventId} />}
      {route.page === 'counts' && <CountsPage eventId={route.eventId} />}
      {route.page === 'responses' && <ResponsesPage eventId={route.eventId} />}
    </main>
  );
};
