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

export interface LoginResult {
  ok: boolean;
  error?: string;
  lockedSeconds?: number;
  customCredentials?: boolean;
  session?: AdminSession;
  storageInfo?: StorageStatusInfo;
}

export interface CredentialsUpdateResult {
  ok: boolean;
  error?: string;
  customCredentials?: boolean;
  session?: AdminSession;
  storageInfo?: StorageStatusInfo;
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

export async function loginAdmin(
  username: string,
  password: string,
  remember: boolean,
): Promise<LoginResult> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password, remember }),
  });
  return (await res.json().catch(() => ({
    ok: false,
    error: 'Unable to reach authentication server.',
  }))) as LoginResult;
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
  const res = await fetch('/api/auth/change-credentials', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ currentPassword, newUsername, newPassword }),
  });
  return (await res.json().catch(() => ({
    ok: false,
    error: 'Unable to update credentials.',
  }))) as CredentialsUpdateResult;
}

export async function resetAdminCredentials(): Promise<CredentialsUpdateResult> {
  const res = await fetch('/api/auth/restore-defaults', {
    method: 'POST',
    credentials: 'same-origin',
  });
  return (await res.json().catch(() => ({
    ok: false,
    error: 'Unable to restore default credentials.',
  }))) as CredentialsUpdateResult;
}
