import React, { useEffect, useState } from 'react';
import { KeyRound, ShieldCheck, X } from 'lucide-react';
import {
  claimAdminCredentials,
  fetchAdminAuthStatus,
  loginAdminCredentials,
} from '../services/billingApi';
import type { AdminAuthStatus, AdminSessionState } from '../types/volleymind';

interface AdminQuickLoginModalProps {
  onClose: () => void;
  onSuccess: (session: AdminSessionState) => void;
}

export const AdminQuickLoginModal: React.FC<AdminQuickLoginModalProps> = ({
  onClose,
  onSuccess,
}) => {
  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchAdminAuthStatus()
      .then((status) => {
        if (!active) return;
        setAuthStatus(status);
        if (status.usernameHint) {
          setUsername(status.usernameHint);
        }
      })
      .catch(() => {
        if (!active) return;
        setErrorMsg('No se pudo verificar el estado de Administración.');
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const isFirstTimeClaim = authStatus !== null && !authStatus.claimed;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmedUser = username.trim();
    if (trimmedUser.length < 3) {
      setErrorMsg('Ingresa el usuario administrativo.');
      return;
    }
    if (password.length < 4) {
      setErrorMsg('La contraseña debe tener al menos 4 caracteres.');
      return;
    }
    if (isFirstTimeClaim && password !== passwordConfirm) {
      setErrorMsg('Las contraseñas no coinciden.');
      return;
    }

    setLoading(true);
    try {
      const session = isFirstTimeClaim
        ? await claimAdminCredentials(trimmedUser, password)
        : await loginAdminCredentials(trimmedUser, password);
      onSuccess(session);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo abrir Administración.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-quick-login-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal-900/60 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-charcoal-900 text-white shrink-0">
              <ShieldCheck className="h-5 w-5 text-crimson-500" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="admin-quick-login-title"
                className="font-display text-xl font-bold text-charcoal-900"
              >
                Abrir Administración
              </h2>
              <p className="text-xs text-slate-500">
                Tu sesión de Entrenador seguirá conectada para sincronizar el plantel en vivo.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-charcoal-900 transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {statusLoading ? (
          <div className="py-8 text-center text-xs text-slate-500">
            Verificando acceso administrativo...
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="quick-admin-user"
                className="block text-xs font-semibold text-slate-700"
              >
                Usuario
              </label>
              <input
                id="quick-admin-user"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-charcoal-900 focus:border-crimson-600 focus:outline-none focus:ring-2 focus:ring-crimson-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="quick-admin-pass"
                className="block text-xs font-semibold text-slate-700"
              >
                Contraseña
              </label>
              <input
                id="quick-admin-pass"
                type="password"
                autoComplete={isFirstTimeClaim ? 'new-password' : 'current-password'}
                required
                autoFocus
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-charcoal-900 focus:border-crimson-600 focus:outline-none focus:ring-2 focus:ring-crimson-600/20"
              />
            </div>

            {isFirstTimeClaim && (
              <div>
                <label
                  htmlFor="quick-admin-pass-confirm"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Confirmar contraseña
                </label>
                <input
                  id="quick-admin-pass-confirm"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={passwordConfirm}
                  onChange={(e) => setPasswordConfirm(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-charcoal-900 focus:border-crimson-600 focus:outline-none focus:ring-2 focus:ring-crimson-600/20"
                />
              </div>
            )}

            {errorMsg && (
              <p
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800"
              >
                {errorMsg}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-charcoal-900 px-4 py-2 text-xs font-bold text-white hover:bg-charcoal-800 transition-colors disabled:opacity-60"
              >
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                <span>
                  {loading
                    ? 'Verificando...'
                    : isFirstTimeClaim
                      ? 'Activar y entrar'
                      : 'Entrar a Administración'}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
