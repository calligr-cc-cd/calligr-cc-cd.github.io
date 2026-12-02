import crypto from 'crypto';
import type { Express, Request, Response } from 'express';
import type { AuthenticatedUser } from './types.ts';

const SESSION_COOKIE_NAME = 'calligr_session';
const SESSION_SECRET =
  process.env.SESSION_SECRET || 'calligr-dev-session-secret-change-in-production';

const APP_NAME = 'Calligr';
const HOMEPAGE_URL = 'https://calligr.cc.cd';
const APP_DESCRIPTION = 'Write it. Publish it. Own it. Trade it.';
const DEFAULT_OAUTH_CALLBACK_BASE = 'https://calligr.cc.cd';
const DEFAULT_OAUTH_CALLBACK_PATH = '/auth/callback';

function getOAuthCallbackUrl(): string {
  const explicitFull = process.env.OAUTH_REDIRECT_URI?.trim();
  if (explicitFull) return explicitFull.replace(/\/+$/, '');
  const rawBase = (process.env.OAUTH_CALLBACK_BASE_URL?.trim() || DEFAULT_OAUTH_CALLBACK_BASE).replace(
    /\/+$/,
    ''
  );
  const pathPart = process.env.OAUTH_CALLBACK_PATH?.trim() || DEFAULT_OAUTH_CALLBACK_PATH;
  const normalizedPath = (pathPart.startsWith('/') ? pathPart : `/${pathPart}`).replace(
    /\/+$/,
    ''
  );

  // Deduplicate if OAUTH_CALLBACK_BASE_URL already ends with the callback path
  if (
    rawBase.toLowerCase().endsWith(normalizedPath.toLowerCase()) ||
    /\/auth\/(google\/|github\/)?callback$/i.test(rawBase)
  ) {
    return rawBase;
  }
  return `${rawBase}${normalizedPath}`;
}

function signPayload(payload: object): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken<T>(token?: string): T | null {
  if (!token || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as T;
  } catch {
    return null;
  }
}

export function getAuthenticatedUser(req: Request): AuthenticatedUser | null {
  const authHeader = req.header('authorization');
  const bearerToken =
    authHeader && authHeader.toLowerCase().startsWith('bearer ')
      ? authHeader.slice(7).trim()
      : undefined;
  const rawToken =
    (req.cookies?.[SESSION_COOKIE_NAME] as string | undefined) ||
    req.header('x-calligr-session') ||
    bearerToken ||
    undefined;
  const parsed = verifyToken<{ user: AuthenticatedUser; exp: number }>(rawToken);
  if (!parsed || !parsed.user || Date.now() > parsed.exp) return null;
  if ((parsed.user.provider as string) === 'calligr' || parsed.user.id === 'user-temp-calligr') {
    return {
      id: 'user-temp-user',
      provider: 'temp',
      name: 'Temp User (@temp-user)',
      email: 'temp-user@calligr.cc.cd',
      avatarUrl: '',
    };
  }
  return parsed.user;
}

function setSessionCookie(res: Response, user: AuthenticatedUser): string {
  const token = signPayload({
    user,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  });
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
  return token;
}

interface OAuthStatePayload {
  provider: 'google' | 'github';
  redirectUri: string;
  nonce: string;
  exp: number;
}

function createOAuthState(provider: 'google' | 'github', redirectUri: string): string {
  const payload: OAuthStatePayload = {
    provider,
    redirectUri,
    nonce: crypto.randomBytes(12).toString('hex'),
    exp: Date.now() + 10 * 60 * 1000,
  };
  return signPayload(payload);
}

function verifyOAuthState(
  state: string | undefined,
  expectedProvider?: 'google' | 'github'
): OAuthStatePayload | null {
  const parsed = verifyToken<OAuthStatePayload>(state);
  if (!parsed || Date.now() > parsed.exp) return null;
  if (expectedProvider && parsed.provider !== expectedProvider) return null;
  if (parsed.provider !== 'google' && parsed.provider !== 'github') return null;
  return parsed;
}

function renderPopupSuccessHtml(provider: 'google' | 'github', sessionToken: string): string {
  const safeToken = JSON.stringify(sessionToken);
  return `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>Calligr Sign-In</title></head>
  <body style="font-family: system-ui, sans-serif; padding: 2rem; text-align: center; color: #18181b;">
    <p>Authentication with ${provider === 'google' ? 'Google' : 'GitHub'} completed. Returning to Calligr...</p>
    <script>
      if (window.opener) {
        window.opener.postMessage({ type: 'OAUTH_AUTH_SUCCESS', provider: '${provider}', sessionToken: ${safeToken} }, '*');
        window.close();
      } else {
        window.location.href = '/account';
      }
    </script>
  </body>
</html>`;
}

function renderPopupErrorHtml(message: string): string {
  const safeMsg = message.replace(/[<>&"]/g, '');
  return `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>Calligr Sign-In Error</title></head>
  <body style="font-family: system-ui, sans-serif; padding: 2rem; text-align: center; color: #991b1b;">
    <h2>Sign-in could not be completed</h2>
    <p>${safeMsg}</p>
    <script>
      if (window.opener) {
        window.opener.postMessage({ type: 'OAUTH_AUTH_ERROR', error: '${safeMsg}' }, '*');
      }
    </script>
  </body>
</html>`;
}

export function registerAuthRoutes(app: Express): void {
  app.get('/api/auth/providers', (_req, res) => {
    const callbackUrl = getOAuthCallbackUrl();
    res.json({
      appName: APP_NAME,
      domain: 'calligr.cc.cd',
      homepageUrl: HOMEPAGE_URL,
      description: APP_DESCRIPTION,
      appUrl: HOMEPAGE_URL,
      googleConfigured: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
      githubConfigured: Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
      oauthCallbackUrl: callbackUrl,
      googleCallbackUrl: callbackUrl,
      githubCallbackUrl: callbackUrl,
    });
  });

  app.get('/api/auth/me', (req, res) => {
    const user = getAuthenticatedUser(req);
    res.json({ user });
  });

  app.post(['/api/auth/temp-user', '/api/auth/temp-calligr'], (_req, res) => {
    const tempUser: AuthenticatedUser = {
      id: 'user-temp-user',
      provider: 'temp',
      name: 'Temp User (@temp-user)',
      email: 'temp-user@calligr.cc.cd',
      avatarUrl: '',
    };
    const sessionToken = setSessionCookie(res, tempUser);
    res.json({ user: tempUser, sessionToken });
  });

  app.post('/api/auth/logout', (_req, res) => {
    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/',
    });
    res.json({ ok: true });
  });

  // Google OAuth URL
  app.get('/api/auth/google/url', (_req, res) => {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const redirectUri = getOAuthCallbackUrl();

    if (!clientId || !clientSecret) {
      res.status(200).json({
        configured: false,
        error: 'Google OAuth credentials are not configured in this environment yet.',
        missingVars: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
        callbackUrl: redirectUri,
      });
      return;
    }

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      access_type: 'offline',
      prompt: 'select_account',
      state: createOAuthState('google', redirectUri),
    });

    res.json({ url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}` });
  });

  async function completeGoogleOAuth(
    code: string,
    redirectUri: string
  ): Promise<{ user?: AuthenticatedUser; error?: string; status?: number }> {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      return { error: 'Google OAuth credentials are not configured.', status: 400 };
    }

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });
    const tokenJson = (await tokenRes.json()) as { access_token?: string; error?: string };
    if (!tokenJson.access_token) {
      return { error: tokenJson.error || 'Token exchange failed.', status: 400 };
    }

    const profileRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    const profile = (await profileRes.json()) as {
      id: string;
      name?: string;
      email?: string;
      picture?: string;
    };

    return {
      user: {
        id: `google_${profile.id}`,
        provider: 'google',
        name: profile.name || profile.email || 'Google Author',
        email: profile.email || '',
        avatarUrl: profile.picture || '',
      },
    };
  }

  // Google OAuth Callback handler
  const handleGoogleCallback = async (req: Request, res: Response) => {
    const code = req.query.code as string | undefined;
    const stateRaw = req.query.state as string | undefined;
    const verifiedState = verifyOAuthState(stateRaw, 'google');

    if (!code || !verifiedState) {
      res.status(400).send(renderPopupErrorHtml('Invalid or expired Google OAuth session state.'));
      return;
    }

    try {
      const redirectUri = verifiedState.redirectUri || getOAuthCallbackUrl();
      const result = await completeGoogleOAuth(code, redirectUri);
      if (!result.user) {
        res
          .status(result.status || 400)
          .send(renderPopupErrorHtml(result.error || 'Google OAuth failed.'));
        return;
      }

      const sessionToken = setSessionCookie(res, result.user);
      res.send(renderPopupSuccessHtml('google', sessionToken));
    } catch {
      res.status(500).send(renderPopupErrorHtml('Failed to verify Google profile.'));
    }
  };

  // GitHub OAuth URL
  app.get('/api/auth/github/url', (_req, res) => {
    const clientId = process.env.GITHUB_CLIENT_ID;
    const clientSecret = process.env.GITHUB_CLIENT_SECRET;
    const redirectUri = getOAuthCallbackUrl();

    if (!clientId || !clientSecret) {
      res.status(200).json({
        configured: false,
        error: 'GitHub OAuth credentials are not configured in this environment yet.',
        missingVars: ['GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET'],
        callbackUrl: redirectUri,
      });
      return;
    }

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      scope: 'read:user user:email',
      state: createOAuthState('github', redirectUri),
    });

    res.json({ url: `https://github.com/login/oauth/authorize?${params.toString()}` });
  });

  async function completeGithubOAuth(
    code: string,
    redirectUri: string
  ): Promise<{ user?: AuthenticatedUser; error?: string; status?: number }> {
    const clientId = process.env.GITHUB_CLIENT_ID;
    const clientSecret = process.env.GITHUB_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      return { error: 'GitHub OAuth credentials are not configured.', status: 400 };
    }

    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: redirectUri,
      }),
    });
    const tokenJson = (await tokenRes.json()) as {
      access_token?: string;
      error?: string;
      error_description?: string;
    };
    if (!tokenJson.access_token) {
      return {
        error: tokenJson.error_description || tokenJson.error || 'GitHub token exchange failed.',
        status: 400,
      };
    }

    const profileRes = await fetch('https://api.github.com/user', {
      headers: {
        Authorization: `Bearer ${tokenJson.access_token}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'Calligr-App',
      },
    });
    const profile = (await profileRes.json()) as {
      id: number;
      login: string;
      name?: string;
      email?: string;
      avatar_url?: string;
      html_url?: string;
    };

    let email = profile.email || '';
    if (!email) {
      const emailRes = await fetch('https://api.github.com/user/emails', {
        headers: {
          Authorization: `Bearer ${tokenJson.access_token}`,
          Accept: 'application/vnd.github+json',
          'User-Agent': 'Calligr-App',
        },
      });
      if (emailRes.ok) {
        const emails = (await emailRes.json()) as Array<{
          email: string;
          primary: boolean;
          verified: boolean;
        }>;
        const primary = emails.find((e) => e.primary) || emails[0];
        email = primary?.email || '';
      }
    }

    return {
      user: {
        id: `github_${profile.id}`,
        provider: 'github',
        name: profile.name || profile.login || 'GitHub Author',
        email,
        avatarUrl: profile.avatar_url || '',
        profileUrl: profile.html_url,
      },
    };
  }

  // GitHub OAuth Callback handler
  const handleGithubCallback = async (req: Request, res: Response) => {
    const code = req.query.code as string | undefined;
    const stateRaw = req.query.state as string | undefined;
    const verifiedState = verifyOAuthState(stateRaw, 'github');

    if (!code || !verifiedState) {
      res.status(400).send(renderPopupErrorHtml('Invalid or expired GitHub OAuth session state.'));
      return;
    }

    try {
      const redirectUri = verifiedState.redirectUri || getOAuthCallbackUrl();
      const result = await completeGithubOAuth(code, redirectUri);
      if (!result.user) {
        res
          .status(result.status || 400)
          .send(renderPopupErrorHtml(result.error || 'GitHub OAuth failed.'));
        return;
      }

      const sessionToken = setSessionCookie(res, result.user);
      res.send(renderPopupSuccessHtml('github', sessionToken));
    } catch {
      res.status(500).send(renderPopupErrorHtml('Failed to verify GitHub profile.'));
    }
  };

  // Client-bridge OAuth exchange endpoint (used when /auth/callback is served by static host / SPA)
  app.post('/api/auth/oauth/exchange', async (req, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    const stateRaw = typeof req.body?.state === 'string' ? req.body.state.trim() : '';

    const verified = verifyOAuthState(stateRaw);
    if (!code || !verified) {
      res.status(400).json({ error: 'Invalid or expired OAuth session state.' });
      return;
    }

    try {
      const redirectUri = verified.redirectUri || getOAuthCallbackUrl();
      const result =
        verified.provider === 'google'
          ? await completeGoogleOAuth(code, redirectUri)
          : await completeGithubOAuth(code, redirectUri);

      if (!result.user) {
        res.status(result.status || 400).json({ error: result.error || 'OAuth exchange failed.' });
        return;
      }

      const sessionToken = setSessionCookie(res, result.user);
      res.json({ ok: true, user: result.user, sessionToken });
    } catch {
      res.status(500).json({ error: 'Failed to complete OAuth sign-in.' });
    }
  });

  // Unified OAuth callback route (/auth/callback) for both GitHub and Google
  app.get(
    ['/auth/callback', '/auth/callback/', '/auth/callback/auth/callback', '/auth/callback/auth/callback/'],
    async (req, res) => {
      const oauthError = req.query.error_description || req.query.error;
      if (oauthError) {
        res.status(400).send(renderPopupErrorHtml(String(oauthError)));
        return;
      }

      const stateRaw = req.query.state as string | undefined;
      const verified = verifyOAuthState(stateRaw);
      if (!verified) {
        res
          .status(400)
          .send(renderPopupErrorHtml('Invalid or expired OAuth state at /auth/callback.'));
        return;
      }

      if (verified.provider === 'google') {
        await handleGoogleCallback(req, res);
        return;
      }

      await handleGithubCallback(req, res);
    }
  );

  // Provider-specific legacy callback routes also supported
  app.get(['/auth/google/callback', '/auth/google/callback/'], handleGoogleCallback);
  app.get(['/auth/github/callback', '/auth/github/callback/'], handleGithubCallback);
}
