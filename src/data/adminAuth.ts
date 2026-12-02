export interface StorageStatusInfo {
  mode: 'local' | 'github' | 'readonly';
  label: string;
  privatePersistenceReady: boolean;
  sessionSecretConfigured: boolean;
}

export interface AdminSession {
  username: string;
  expiresAt: number;
}

export interface SessionStatusResponse {
  authenticated: boolean;
  customCredentials: boolean;
  session?: AdminSession;
  storageInfo?: StorageStatusInfo;
}

export interface AuthActionResult {
  ok: boolean;
  error?: string;
  lockedSeconds?: number;
  customCredentials?: boolean;
  session?: AdminSession;
  storageInfo?: StorageStatusInfo;
}

export type LoginResult = AuthActionResult;
export type CredentialsUpdateResult = AuthActionResult;

export interface RecoveryStatusResponse {
  emailResetAvailable: boolean;
  recoveryKeyAvailable: boolean;
  persistenceReady: boolean;
  maskedEmail: string;
}

export interface PasswordResetRequestResult {
  ok: boolean;
  error?: string;
  challengeToken?: string;
  expiresInMinutes?: number;
  maskedEmail?: string;
}

async function postAuthJson<T>(
  url: string,
  payload: Record<string, unknown> | undefined,
  fallbackError: string,
): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    credentials: 'same-origin',
    headers: payload ? { 'Content-Type': 'application/json' } : undefined,
    body: payload ? JSON.stringify(payload) : undefined,
  });
  return (await res.json().catch(() => ({
    ok: false,
    error: fallbackError,
  }))) as T;
}

export async function fetchAdminSession(): Promise<SessionStatusResponse> {
  try {
    const res = await fetch('/api/auth/session', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (!res.ok) {
      return { authenticated: false, customCredentials: false };
    }
    return (await res.json()) as SessionStatusResponse;
  } catch {
    return { authenticated: false, customCredentials: false };
  }
}

export async function fetchRecoveryStatus(): Promise<RecoveryStatusResponse | null> {
  try {
    const res = await fetch('/api/auth/recovery-status', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return (await res.json()) as RecoveryStatusResponse;
  } catch {
    return null;
  }
}

export async function loginAdmin(
  username: string,
  password: string,
  remember: boolean,
): Promise<LoginResult> {
  return postAuthJson<LoginResult>(
    '/api/auth/login',
    { username, password, remember },
    'Unable to reach authentication server.',
  );
}

export async function logoutAdmin(): Promise<void> {
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'same-origin',
    });
  } catch {
    // Ignore network errors on logout
  }
}

export async function updateAdminCredentials(
  currentPassword: string,
  newUsername: string,
  newPassword: string,
): Promise<CredentialsUpdateResult> {
  return postAuthJson<CredentialsUpdateResult>(
    '/api/auth/change-credentials',
    { currentPassword, newUsername, newPassword },
    'Unable to update credentials.',
  );
}

export async function changePasswordWithCurrent(payload: {
  username: string;
  currentPassword: string;
  newUsername?: string;
  newPassword: string;
  remember: boolean;
}): Promise<AuthActionResult> {
  return postAuthJson<AuthActionResult>(
    '/api/auth/change-password',
    payload,
    'Unable to reach authentication server.',
  );
}

export async function requestPasswordResetCode(): Promise<PasswordResetRequestResult> {
  return postAuthJson<PasswordResetRequestResult>(
    '/api/auth/forgot-password/request',
    undefined,
    'Unable to reach authentication server.',
  );
}

export async function resetPasswordWithRecovery(payload: {
  method: 'email' | 'recovery_key';
  challengeToken?: string;
  code?: string;
  recoveryKey?: string;
  newUsername?: string;
  newPassword: string;
  remember: boolean;
}): Promise<AuthActionResult> {
  return postAuthJson<AuthActionResult>(
    '/api/auth/forgot-password/verify',
    payload,
    'Unable to reach authentication server.',
  );
}

export async function resetAdminCredentials(): Promise<CredentialsUpdateResult> {
  return postAuthJson<CredentialsUpdateResult>(
    '/api/auth/restore-defaults',
    undefined,
    'Unable to restore default credentials.',
  );
}
