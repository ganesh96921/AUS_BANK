import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, TOKEN_KEY, USER_KEY } from '../services/api';

const AuthContext = createContext(null);

/**
 * Holds the authenticated session plus the small amount of state that has to be
 * carried between steps of a multi-step flow (sign-in, one-time code, reset).
 * The role is never chosen by the client — it always comes back from the API,
 * which reads the assigned role from the database.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  // Carried between the credential step and the OTP step, or the reset flow.
  const [pending, setPending] = useState(null);

  useEffect(() => {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  }, [token]);

  useEffect(() => {
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    else localStorage.removeItem(USER_KEY);
  }, [user]);

  /** Step 1 of sign-in: verify credentials and trigger an emailed code. */
  const beginLogin = useCallback(async ({ identifier, password, accountType }) => {
    const res = await api.login({ identifier, password, accountType });
    setPending({
      mode: 'login',
      identifier: res.identifier || identifier,
      maskedEmail: res.maskedEmail,
      accountType: res.accountType || accountType,
      purpose: res.purpose || 'LOGIN',
      resendCooldownSeconds: res.resendCooldownSeconds ?? 60,
      devCode: res.devCode,
    });
    return res;
  }, []);

  /** Step 1 of account registration: create the account and email a code. */
  const beginRegister = useCallback(async (payload) => {
    const res = await api.register(payload);
    setPending({
      mode: 'register',
      identifier: res.identifier || payload.email,
      maskedEmail: res.maskedEmail,
      accountType: res.accountType || 'CUSTOMER',
      purpose: res.purpose || 'REGISTER',
      resendCooldownSeconds: res.resendCooldownSeconds ?? 60,
      devCode: res.devCode,
    });
    return res;
  }, []);

  /** Step 1 of password reset: request a reset code (never leaks account existence). */
  const beginReset = useCallback(async (identifier) => {
    const res = await api.forgotPassword({ identifier });
    setPending({
      mode: 'reset',
      identifier: res.identifier || identifier,
      purpose: res.purpose || 'PASSWORD_RESET',
      resendCooldownSeconds: res.resendCooldownSeconds ?? 60,
      devCode: res.devCode,
    });
    return res;
  }, []);

  /** Step 2 of sign-in: verify the emailed code and open a session. */
  const completeLogin = useCallback(
    async ({ code }) => {
      if (!pending) throw new Error('Your session expired. Please sign in again.');
      const res = await api.verifyOtp({
        identifier: pending.identifier,
        code,
        purpose: pending.purpose,
        accountType: pending.accountType,
      });
      setToken(res.token);
      setUser(res.user);
      setPending(null);
      return res.user;
    },
    [pending],
  );

  /** Request a fresh one-time code for the current pending flow. */
  const resendCode = useCallback(async () => {
    if (!pending) throw new Error('Your session expired. Please sign in again.');
    const res = await api.resendOtp({ identifier: pending.identifier, purpose: pending.purpose });
    setPending((prev) => (prev ? { ...prev, devCode: res.devCode } : prev));
    return res;
  }, [pending]);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setPending(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      pending,
      setPending,
      setUser,
      isAuthenticated: Boolean(token && user),
      role: user?.role || null,
      accountType: user?.role || null,
      customerId: user?.customerId || null,
      beginLogin,
      beginRegister,
      beginReset,
      completeLogin,
      resendCode,
      logout,
    }),
    [user, token, pending, beginLogin, beginRegister, beginReset, completeLogin, resendCode, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider.');
  return ctx;
}

export default AuthContext;
