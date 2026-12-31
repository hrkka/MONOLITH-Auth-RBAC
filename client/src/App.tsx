import { useCallback, useEffect, useState } from 'react';
import { api, getStoredToken, setStoredToken } from './api';
import { useColorScheme } from './hooks/useColorScheme';
import type { User } from './types';
import { AuthPage } from './components/AuthPage';
import { DashboardPage } from './components/DashboardPage';

export default function App() {
  const { scheme, toggleScheme } = useColorScheme();
  const [user, setUser] = useState<User | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  const handleLogout = useCallback(() => {
    setStoredToken(null);
    setUser(null);
  }, []);

  const refreshMe = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setCheckingSession(false);
      return;
    }
    try {
      const { user: fresh } = await api.me();
      setUser(fresh);
    } catch {
      handleLogout();
    } finally {
      setCheckingSession(false);
    }
  }, [handleLogout]);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  function handleAuthenticated(token: string, authenticatedUser: User) {
    setStoredToken(token);
    setUser(authenticatedUser);
  }

  if (checkingSession) {
    return (
      <main className="auth-viewport">
        <p style={{ color: 'var(--ink-secondary)', fontSize: '0.9rem' }}>
          Verifying session...
        </p>
      </main>
    );
  }

  if (!user) {
    return (
      <AuthPage
        scheme={scheme}
        onToggleScheme={toggleScheme}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  return (
    <DashboardPage
      currentUser={user}
      scheme={scheme}
      onToggleScheme={toggleScheme}
      onRefreshMe={refreshMe}
      onLogout={handleLogout}
    />
  );
}
