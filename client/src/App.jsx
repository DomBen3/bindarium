import { useState, useEffect, useCallback } from 'react';
import { GoogleOAuthProvider } from '@react-oauth/google';
import BinderList from './components/BinderList';
import BinderView from './components/BinderView';
import ColorThemer from './components/ColorThemer';
import ProfileMenu from './components/ProfileMenu';
import { useAuth } from './hooks/useAuth';
import * as api from './api';
import './App.css';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

function toSlug(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function useBinderRouter() {
  const [selectedBinderId, setSelectedBinderId] = useState(null);
  const [loading, setLoading] = useState(true);

  // On mount, check URL for a binder slug
  useEffect(() => {
    const path = window.location.pathname.replace(/^\//, '');
    if (path) {
      api.getBinderBySlug(path).then(binder => {
        if (binder && binder.id) setSelectedBinderId(binder.id);
        setLoading(false);
      }).catch(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  // Listen for browser back/forward
  useEffect(() => {
    const onPopState = () => {
      const path = window.location.pathname.replace(/^\//, '');
      if (!path) {
        setSelectedBinderId(null);
      } else {
        api.getBinderBySlug(path).then(binder => {
          if (binder && binder.id) setSelectedBinderId(binder.id);
          else setSelectedBinderId(null);
        }).catch(() => setSelectedBinderId(null));
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const selectBinder = useCallback((id, name) => {
    setSelectedBinderId(id);
    const slug = toSlug(name);
    window.history.pushState({}, '', `/${slug}`);
  }, []);

  const goHome = useCallback(() => {
    setSelectedBinderId(null);
    window.history.pushState({}, '', '/');
  }, []);

  return { selectedBinderId, selectBinder, goHome, loading };
}

function AppContent() {
  const { selectedBinderId, selectBinder, goHome, loading } = useBinderRouter();
  const { user, login, logout } = useAuth();

  if (loading) return <div className="app"><div className="loading">Loading...</div></div>;

  return (
    <div className="app">
      <div className="top-right-controls">
        <ColorThemer />
        <ProfileMenu user={user} onLogin={login} onLogout={logout} />
      </div>
      {selectedBinderId ? (
        <BinderView
          binderId={selectedBinderId}
          onBack={goHome}
          user={user}
        />
      ) : (
        <BinderList onSelectBinder={selectBinder} user={user} />
      )}
    </div>
  );
}

export default function App() {
  if (!GOOGLE_CLIENT_ID) {
    return <AppContentNoAuth />;
  }
  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <AppContent />
    </GoogleOAuthProvider>
  );
}

function AppContentNoAuth() {
  const { selectedBinderId, selectBinder, goHome, loading } = useBinderRouter();

  if (loading) return <div className="app"><div className="loading">Loading...</div></div>;

  return (
    <div className="app">
      <div className="top-right-controls">
        <ColorThemer />
      </div>
      {selectedBinderId ? (
        <BinderView
          binderId={selectedBinderId}
          onBack={goHome}
        />
      ) : (
        <BinderList onSelectBinder={selectBinder} />
      )}
    </div>
  );
}
