import { useCallback, useEffect, useState } from 'react';
import { auth, errorMessage } from '../services/api.js';
import { AuthContext } from './authContext.js';

export function AuthProvider({ children }) {
  const [session, setSession] = useState({ loading: true, user: null, error: '' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const clear = () => setSession({ loading: false, user: null, error: '' });
    window.addEventListener('attendflow:session-expired', clear);
    auth.me(controller.signal)
      .then((data) => setSession({ loading: false, error: '', ...data }))
      .catch((error) => {
        if (!controller.signal.aborted) {
          setSession({
            loading: false, user: null,
            error: error.response?.status === 401 ? '' : errorMessage(error),
          });
        }
      });
    return () => {
      controller.abort();
      window.removeEventListener('attendflow:session-expired', clear);
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setSession({ loading: true, user: null, error: '' });
    setAttempt((count) => count + 1);
  }, []);

  async function login(body) {
    const data = await auth.login(body);
    setSession({ loading: false, error: '', ...data });
  }

  async function logout() {
    await auth.logout();
    setSession({ loading: false, user: null, error: '' });
  }

  return <AuthContext.Provider value={{ ...session, retry, login, logout }}>{children}</AuthContext.Provider>;
}
