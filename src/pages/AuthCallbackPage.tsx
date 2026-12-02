import { useEffect, useState } from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2, KeyRound, Loader2 } from 'lucide-react';
import { exchangeOAuthCode } from '../services/calligrApi';
import type { PageRoute } from '../types/publishing';

interface AuthCallbackPageProps {
  onAuthSuccess: () => void;
  onNavigate: (route: PageRoute) => void;
}

type CallbackState =
  | { status: 'processing'; providerLabel: string }
  | { status: 'forwarded'; providerLabel: string }
  | { status: 'success'; providerLabel: string }
  | { status: 'static-host'; providerLabel: string; message: string }
  | { status: 'error'; providerLabel: string; message: string }
  | { status: 'idle' };

function detectProviderLabel(iss: string | null): string {
  const lower = (iss || '').toLowerCase();
  if (lower.includes('github')) return 'GitHub';
  if (lower.includes('google')) return 'Google';
  return 'OAuth';
}

export function AuthCallbackPage({ onAuthSuccess, onNavigate }: AuthCallbackPageProps) {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');
  const state = params.get('state') || undefined;
  const iss = params.get('iss');
  const oauthError = params.get('error_description') || params.get('error');
  const providerLabel = detectProviderLabel(iss);

  const [viewState, setViewState] = useState<CallbackState>(() => {
    if (oauthError) {
      return {
        status: 'error',
        providerLabel,
        message: oauthError,
      };
    }
    if (code) {
      return {
        status: 'processing',
        providerLabel,
      };
    }
    return { status: 'idle' };
  });

  useEffect(() => {
    if (oauthError || !code) return;

    let cancelled = false;
    let settled = false;

    const handleOpenerReply = (event: MessageEvent) => {
      if (event.data?.type !== 'CALLIGR_OAUTH_EXCHANGE_DONE') return;
      settled = true;
      if (cancelled) return;

      if (event.data.ok) {
        setViewState({ status: 'success', providerLabel });
        setTimeout(() => {
          window.close();
        }, 400);
      } else {
        setViewState({
          status: 'error',
          providerLabel,
          message: event.data.error || 'Could not complete sign-in.',
        });
      }
    };

    const hasOpener = Boolean(window.opener && window.opener !== window);

    if (hasOpener) {
      window.addEventListener('message', handleOpenerReply);
      try {
        window.opener.postMessage(
          {
            type: 'CALLIGR_OAUTH_CODE',
            code,
            state,
            iss,
          },
          '*'
        );
      } catch {
        // Ignore cross-window postMessage errors and fall back to same-origin exchange
      }

      const fallbackTimer = setTimeout(async () => {
        if (cancelled || settled) return;
        const result = await exchangeOAuthCode({ code, state, iss: iss || undefined });
        if (cancelled || settled) return;
        if (result.ok) {
          onAuthSuccess();
          setViewState({ status: 'success', providerLabel });
          setTimeout(() => window.close(), 400);
        } else if (result.staticHost) {
          setViewState({ status: 'forwarded', providerLabel });
        } else {
          setViewState({
            status: 'error',
            providerLabel,
            message: result.error || 'Could not verify OAuth session.',
          });
        }
      }, 1400);

      return () => {
        cancelled = true;
        clearTimeout(fallbackTimer);
        window.removeEventListener('message', handleOpenerReply);
      };
    }

    exchangeOAuthCode({ code, state, iss: iss || undefined }).then((result) => {
      if (cancelled) return;
      if (result.ok) {
        onAuthSuccess();
        setViewState({ status: 'success', providerLabel });
        setTimeout(() => {
          onNavigate('account');
        }, 600);
        return;
      }

      if (result.staticHost) {
        setViewState({
          status: 'static-host',
          providerLabel,
          message:
            result.error ||
            'This domain is currently hosted as static GitHub Pages without the Calligr Node.js server.',
        });
        return;
      }

      setViewState({
        status: 'error',
        providerLabel,
        message: result.error || 'Authentication could not be completed.',
      });
    });

    return () => {
      cancelled = true;
    };
  }, [code, state, iss, oauthError, providerLabel, onAuthSuccess, onNavigate]);

  return (
    <div className="max-w-lg mx-auto px-4 sm:px-6 py-16">
      <div className="bg-white border border-stone-200 rounded-2xl p-8 sm:p-10 text-center space-y-6">
        <img
          src="/assets/aistudio/calligr-logo_0276d80d.png"
          alt="Calligr"
          referrerPolicy="no-referrer"
          className="w-11 h-11 mx-auto object-contain"
        />

        {viewState.status === 'processing' && (
          <div className="space-y-3">
            <Loader2 className="w-8 h-8 text-violet-800 animate-spin mx-auto" />
            <h1 className="text-2xl font-semibold text-zinc-950">
              Completing {viewState.providerLabel} Sign-In
            </h1>
            <p className="text-sm text-zinc-600">
              Verifying your authorization with Calligr...
            </p>
          </div>
        )}

        {viewState.status === 'success' && (
          <div className="space-y-4">
            <CheckCircle2 className="w-9 h-9 text-emerald-700 mx-auto" />
            <h1 className="text-2xl font-semibold text-zinc-950">
              Signed in with {viewState.providerLabel}
            </h1>
            <p className="text-sm text-zinc-600">
              Your Calligr session is ready. Returning to your account...
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('account')}
                className="px-4 py-2 text-sm font-medium text-white bg-violet-800 hover:bg-violet-900 rounded-lg cursor-pointer"
              >
                Open Account
              </button>
              <button
                type="button"
                onClick={() => window.close()}
                className="px-4 py-2 text-sm font-medium text-zinc-700 bg-stone-100 hover:bg-stone-200 rounded-lg cursor-pointer"
              >
                Close Window
              </button>
            </div>
          </div>
        )}

        {viewState.status === 'forwarded' && (
          <div className="space-y-4">
            <CheckCircle2 className="w-9 h-9 text-violet-800 mx-auto" />
            <h1 className="text-2xl font-semibold text-zinc-950">
              {viewState.providerLabel} Authorization Received
            </h1>
            <p className="text-sm text-zinc-600">
              Your authorization was sent back to your open Calligr window. You can close this window or return to your account.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => window.close()}
                className="px-4 py-2 text-sm font-medium text-white bg-violet-800 hover:bg-violet-900 rounded-lg cursor-pointer"
              >
                Close Window
              </button>
              <button
                type="button"
                onClick={() => onNavigate('account')}
                className="px-4 py-2 text-sm font-medium text-zinc-700 bg-stone-100 hover:bg-stone-200 rounded-lg cursor-pointer"
              >
                Open Account
              </button>
            </div>
          </div>
        )}

        {viewState.status === 'static-host' && (
          <div className="space-y-4">
            <KeyRound className="w-9 h-9 text-amber-700 mx-auto" />
            <h1 className="text-2xl font-semibold text-zinc-950">
              OAuth Callback Reached Static Host
            </h1>
            <p className="text-sm text-zinc-600 leading-relaxed">
              {viewState.providerLabel} redirected to{' '}
              <code className="font-mono text-xs bg-stone-100 px-1.5 py-0.5 rounded">
                /auth/callback
              </code>{' '}
              with an authorization code, but{' '}
              <strong className="text-zinc-900">calligr.cc.cd</strong> is currently served from static GitHub Pages without the Calligr Node.js backend (<code className="font-mono text-xs">server.ts</code>).
            </p>
            <p className="text-xs text-zinc-500 leading-relaxed">
              Sign in from your running Calligr Node.js server window (which opens this callback in a popup and exchanges the secret securely), or deploy <code className="font-mono">server.ts</code> behind <code className="font-mono">calligr.cc.cd</code>.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('account')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-violet-800 hover:bg-violet-900 rounded-lg cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Login Account</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('home')}
                className="px-4 py-2 text-sm font-medium text-zinc-700 bg-stone-100 hover:bg-stone-200 rounded-lg cursor-pointer"
              >
                Browse Library
              </button>
            </div>
          </div>
        )}

        {viewState.status === 'error' && (
          <div className="space-y-4">
            <AlertCircle className="w-9 h-9 text-red-700 mx-auto" />
            <h1 className="text-2xl font-semibold text-zinc-950">
              Sign-In Could Not Be Completed
            </h1>
            <p className="text-sm text-red-800 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
              {viewState.message}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('account')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-violet-800 hover:bg-violet-900 rounded-lg cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Try Again on Login Account</span>
              </button>
            </div>
          </div>
        )}

        {viewState.status === 'idle' && (
          <div className="space-y-4">
            <KeyRound className="w-9 h-9 text-violet-800 mx-auto" />
            <h1 className="text-2xl font-semibold text-zinc-950">
              Calligr OAuth Callback
            </h1>
            <p className="text-sm text-zinc-600 leading-relaxed">
              This endpoint (<code className="font-mono text-xs">/auth/callback</code>) handles Google and GitHub OAuth sign-in redirects for Calligr.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('account')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-violet-800 hover:bg-violet-900 rounded-lg cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Go to Login Account</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
