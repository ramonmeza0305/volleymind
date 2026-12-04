import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  KeyRound,
  Lock,
  ReceiptText,
  ShieldCheck,
  Target,
  TrendingUp,
} from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';
import { signInWithGoogle } from '../firebase';
import {
  claimAdminCredentials,
  fetchAdminAuthStatus,
  loginAdminCredentials,
} from '../services/billingApi';
import type { AdminAuthStatus, AdminSessionState } from '../types/volleymind';
import { ClubLogo } from './ClubLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface LoginScreenProps {
  onBackToCover?: () => void;
  onAdminLoginSuccess?: (session: AdminSessionState) => void;
}

type LoginMode = 'google' | 'admin';

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onBackToCover,
  onAdminLoginSuccess,
}) => {
  const [loginMode, setLoginMode] = useState<LoginMode>('google');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Admin auth state
  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [adminUser, setAdminUser] = useState('admin');
  const [adminPass, setAdminPass] = useState('');
  const [adminPassConfirm, setAdminPassConfirm] = useState('');

  useEffect(() => {
    if (loginMode !== 'admin' || authStatus !== null) return;
    let active = true;
    setStatusLoading(true);
    fetchAdminAuthStatus()
      .then((status) => {
        if (!active) return;
        setAuthStatus(status);
        if (status.usernameHint) {
          setAdminUser(status.usernameHint);
        }
      })
      .catch(() => {
        if (!active) return;
        setErrorMsg(
          'No se pudo verificar el estado de la cuenta administrativa.'
        );
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loginMode, authStatus]);

  const handleGoogleLogin = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: string }).code)
          : '';
      if (code === 'auth/popup-closed-by-user') {
        setErrorMsg('Cerraste la ventana antes de completar el acceso.');
      } else if (code === 'auth/popup-blocked') {
        setErrorMsg(
          'Tu navegador bloqueó la ventana de Google. Permite ventanas emergentes e intenta de nuevo.'
        );
      } else {
        setErrorMsg(
          'No se pudo iniciar sesión con Google. Verifica tu conexión e intenta nuevamente.'
        );
      }
      setLoading(false);
    }
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmedUser = adminUser.trim();
    if (trimmedUser.length < 3) {
      setErrorMsg('Ingresa el usuario administrativo.');
      return;
    }
    if (adminPass.length < 4) {
      setErrorMsg('La contraseña debe tener al menos 4 caracteres.');
      return;
    }

    const isFirstTimeSetup = authStatus && !authStatus.claimed;
    if (isFirstTimeSetup && adminPass !== adminPassConfirm) {
      setErrorMsg('Las contraseñas no coinciden.');
      return;
    }

    setLoading(true);
    try {
      const session = isFirstTimeSetup
        ? await claimAdminCredentials(trimmedUser, adminPass)
        : await loginAdminCredentials(trimmedUser, adminPass);
      setAdminPass('');
      setAdminPassConfirm('');
      onAdminLoginSuccess?.(session);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo iniciar sesión en Administración.'
      );
    } finally {
      setLoading(false);
    }
  };

  const isFirstTimeClaim = authStatus !== null && !authStatus.claimed;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Minimal Brand Header */}
      <header className="h-14 bg-charcoal-900 text-white border-b border-white/10">
        <div className="mx-auto flex h-full max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <ClubLogo size="sm" />
            <span className="font-display text-lg sm:text-xl font-bold tracking-tight">
              {APP_CONFIG.appName}{' '}
              <span className="text-crimson-500">
                · {APP_CONFIG.platformName}
              </span>
            </span>
          </div>
          <PWAInstallButton />
        </div>
      </header>

      {/* Main Centered Auth Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:px-6">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          {/* Left Club Identity Panel */}
          <div className="lg:col-span-6 bg-charcoal-900 p-7 sm:p-9 text-white flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-4">
                <ClubLogo size="lg" className="border-2 border-crimson-600" />
                <div>
                  <p className="text-xs font-semibold tracking-wide text-red-300">
                    Plataforma Formativa Oficial
                  </p>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                    {APP_CONFIG.appName}
                  </h1>
                </div>
              </div>

              <p className="mt-6 text-sm sm:text-base leading-relaxed text-slate-200">
                Diario post-entrenamiento de 45 segundos, seguimiento de metas
                técnicas y control administrativo de recibos del club.
              </p>

              <ul className="mt-6 space-y-3 text-xs sm:text-sm text-slate-300">
                <li className="flex items-start gap-2.5">
                  <Target
                    className="h-4 w-4 text-crimson-500 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>
                    Metas técnicas y actitudinales validadas directamente por el
                    Entrenador en Jefe.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <TrendingUp
                    className="h-4 w-4 text-crimson-500 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>
                    Monitoreo diario de fatiga, dolor físico y esfuerzo (RPE)
                    para prevenir lesiones.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <ReceiptText
                    className="h-4 w-4 text-crimson-500 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>
                    Recibos digitales con folio único para mensualidades y
                    uniformes descargables al confirmar pago.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Lock
                    className="h-4 w-4 text-crimson-500 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>
                    Entorno 100% privado: ningún compañero puede ver tus
                    registros, evaluaciones ni recibos.
                  </span>
                </li>
              </ul>
            </div>

            <p className="mt-8 border-t border-white/10 pt-4 text-xs text-slate-400">
              Dirección Técnica: {APP_CONFIG.headCoachEmail}
            </p>
          </div>

          {/* Right Auth Panel with Google & Admin Tabs */}
          <div className="lg:col-span-6 p-7 sm:p-9 flex flex-col justify-center">
            <div className="max-w-sm mx-auto w-full">
              {/* Segmented Access Switch */}
              <div
                role="tablist"
                aria-label="Tipo de acceso"
                className="mb-6 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={loginMode === 'google'}
                  onClick={() => {
                    setLoginMode('google');
                    setErrorMsg(null);
                  }}
                  className={`min-h-[40px] rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    loginMode === 'google'
                      ? 'bg-white text-charcoal-900 shadow-xs'
                      : 'text-slate-600 hover:text-charcoal-900'
                  }`}
                >
                  Atletas y Coach
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={loginMode === 'admin'}
                  onClick={() => {
                    setLoginMode('admin');
                    setErrorMsg(null);
                  }}
                  className={`min-h-[40px] rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    loginMode === 'admin'
                      ? 'bg-white text-charcoal-900 shadow-xs'
                      : 'text-slate-600 hover:text-charcoal-900'
                  }`}
                >
                  Administración
                </button>
              </div>

              {loginMode === 'google' ? (
                <>
                  <p className="text-xs font-semibold text-crimson-600">
                    Acceso personalizado por cuenta
                  </p>
                  <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-charcoal-900">
                    Inicia sesión con Google
                  </h2>
                  <p className="mt-2 text-sm text-slate-600">
                    Usa tu cuenta de Google para mantener tu historial y recibos
                    guardados en cualquier dispositivo.
                  </p>

                  <button
                    type="button"
                    onClick={handleGoogleLogin}
                    disabled={loading}
                    className="mt-6 flex w-full min-h-[52px] items-center justify-center gap-3 rounded-xl bg-charcoal-900 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-charcoal-800 disabled:opacity-60"
                  >
                    <svg
                      className="h-5 w-5 shrink-0"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path
                        fill="#EA4335"
                        d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
                      />
                      <path
                        fill="#34A853"
                        d="M3.5 7.5l3.2 2.3C7.6 7.9 9.6 6.4 12 6.4c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4c-3.7 0-6.9 2.1-8.5 5.1z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M12 21.6c2.6 0 4.8-.9 6.4-2.4l-3-2.5c-.8.6-1.9 1-3.4 1-2.6 0-4.8-1.7-5.6-4.1l-3.2 2.5c1.6 3.2 4.9 5.5 8.8 5.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M21.2 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.5c-.3 1.3-1 2.4-2.1 3.1l3 2.5c1.8-1.6 2.8-4.1 2.8-7.9z"
                      />
                    </svg>
                    <span>
                      {loading ? 'Conectando con Google...' : 'Continuar con Google'}
                    </span>
                  </button>
                </>
              ) : (
                <>
                  <p className="text-xs font-semibold text-crimson-600">
                    Tesorería y Recibos del Club
                  </p>
                  <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-charcoal-900">
                    {isFirstTimeClaim
                      ? 'Activar cuenta administrativa'
                      : 'Acceso Administrativo'}
                  </h2>
                  <p className="mt-2 text-sm text-slate-600">
                    {isFirstTimeClaim
                      ? 'Configura por única vez la contraseña para la cuenta administrativa (por ejemplo, Admin).'
                      : 'Ingresa con tu usuario administrativo y contraseña para emitir recibos y confirmar pagos.'}
                  </p>

                  {statusLoading ? (
                    <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs text-slate-500">
                      Verificando acceso administrativo...
                    </div>
                  ) : (
                    <form onSubmit={handleAdminSubmit} className="mt-5 space-y-3.5">
                      <div>
                        <label
                          htmlFor="admin-username"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          Usuario
                        </label>
                        <input
                          id="admin-username"
                          type="text"
                          autoComplete="username"
                          value={adminUser}
                          onChange={(e) => setAdminUser(e.target.value)}
                          placeholder="admin"
                          required
                          className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-charcoal-900 focus:border-crimson-600 focus:outline-none focus:ring-2 focus:ring-crimson-600/20"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="admin-password"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          {isFirstTimeClaim ? 'Contraseña inicial' : 'Contraseña'}
                        </label>
                        <input
                          id="admin-password"
                          type="password"
                          autoComplete={
                            isFirstTimeClaim ? 'new-password' : 'current-password'
                          }
                          value={adminPass}
                          onChange={(e) => setAdminPass(e.target.value)}
                          placeholder="••••••••"
                          required
                          className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-charcoal-900 focus:border-crimson-600 focus:outline-none focus:ring-2 focus:ring-crimson-600/20"
                        />
                      </div>

                      {isFirstTimeClaim && (
                        <div>
                          <label
                            htmlFor="admin-password-confirm"
                            className="block text-xs font-semibold text-slate-700"
                          >
                            Confirmar contraseña
                          </label>
                          <input
                            id="admin-password-confirm"
                            type="password"
                            autoComplete="new-password"
                            value={adminPassConfirm}
                            onChange={(e) => setAdminPassConfirm(e.target.value)}
                            placeholder="••••••••"
                            required
                            className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-charcoal-900 focus:border-crimson-600 focus:outline-none focus:ring-2 focus:ring-crimson-600/20"
                          />
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={loading}
                        className="mt-2 flex w-full min-h-[50px] items-center justify-center gap-2 rounded-xl bg-crimson-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-crimson-700 disabled:opacity-60"
                      >
                        <KeyRound className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {loading
                            ? 'Verificando...'
                            : isFirstTimeClaim
                              ? 'Guardar contraseña y entrar'
                              : 'Entrar a Administración'}
                        </span>
                      </button>
                    </form>
                  )}
                </>
              )}

              {errorMsg && (
                <p
                  role="alert"
                  className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
                >
                  {errorMsg}
                </p>
              )}

              <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
                <ShieldCheck
                  className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>
                  Sesión segura con verificación en servidor y aislamiento
                  estricto de datos personales y recibos.
                </span>
              </div>

              {onBackToCover && (
                <button
                  type="button"
                  onClick={onBackToCover}
                  className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-charcoal-900 hover:underline underline-offset-4 transition-colors"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Volver a la portada</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

