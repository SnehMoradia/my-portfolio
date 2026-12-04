import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';
import {
  decryptJsonEnvelope,
  deleteGitHubFile,
  encryptJsonEnvelope,
  getEncryptionSecret,
  getGitHubConfig,
  isServerlessEnvironment,
  mutateGitHubJson,
  readGitHubJson,
  StorageError,
} from './githubStore.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

for (const envName of ['.env', '.env.local']) {
  try {
    process.loadEnvFile?.(path.join(ROOT_DIR, envName));
  } catch {
    // Env file is optional
  }
}

const DATA_DIR = path.join(__dirname, 'data');
const DEFAULT_DB_PATH = path.join(DATA_DIR, 'default-portfolio.json');
const DB_PATH = path.join(DATA_DIR, 'portfolio-db.json');
const AUTH_PATH = path.join(DATA_DIR, 'admin-auth.json');
const MESSAGES_PATH = path.join(DATA_DIR, 'messages.json');
const VISITORS_PATH = path.join(DATA_DIR, 'visitors.json');
const SECRET_PATH = path.join(DATA_DIR, '.session-secret');

const GITHUB_DB_PATH = 'server/data/portfolio-db.json';
const GITHUB_AUTH_PATH = 'server/data/admin-auth.enc.json';
const GITHUB_MESSAGES_PATH = 'server/data/messages.enc.json';
const GITHUB_VISITORS_PATH = 'server/data/visitors.json';

const DEFAULT_CONTACT_EMAIL = 'snehmoradia123@gmail.com';
const DEFAULT_GA_PROPERTY_ID = '553385716';
const DEFAULT_GA_METRIC = 'totalUsers';
const DEFAULT_GA_START_DATE = '2020-01-01';
const GA_ANALYTICS_SCOPE = 'https://www.googleapis.com/auth/analytics.readonly';
const GA_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GA_DATA_API_BASE = 'https://analyticsdata.googleapis.com/v1beta';

const SESSION_COOKIE_NAME = 'sneh_admin_session';
const DEFAULT_USERNAME = 'sneh';
const DEFAULT_PASSWORD_SHA256 =
  '68b8cc2d0d9c3b11644a68e3fc1c0fd15affb7d484c49168cda1d0499043506c';

const MAX_BODY_BYTES = 10 * 1024 * 1024;
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 30_000;
const SHORT_SESSION_MS = 8 * 60 * 60 * 1000;
const REMEMBER_SESSION_MS = 7 * 24 * 60 * 60 * 1000;
const PASSWORD_RESET_TTL_MS = 15 * 60 * 1000;
const RESET_EMAIL_COOLDOWN_MS = 30_000;

let writeQueue = Promise.resolve();
const attemptState = { count: 0, lockedUntil: 0 };
let lastResetEmailSentAt = 0;
let memoryVisitorState = { count: 0, updatedAt: null };
let gaTokenCache = null;
let gaReportCache = null;
let inflightGaReportPromise = null;

function withWriteLock(task) {
  const next = writeQueue.then(task, task);
  writeQueue = next.catch(() => {});
  return next;
}

function isReadOnlyFsError(err) {
  return (
    err instanceof Error &&
    'code' in err &&
    (err.code === 'EROFS' || err.code === 'EACCES' || err.code === 'EPERM')
  );
}

function createMissingStorageError(detail) {
  return new StorageError(
    503,
    detail ||
      'Serverless persistence is not configured. Add GITHUB_TOKEN (with Contents read/write access) and ADMIN_SESSION_SECRET in Vercel Environment Variables.',
  );
}

export function getStorageInfo() {
  const gh = getGitHubConfig();
  const sessionSecretConfigured = Boolean(
    process.env.ADMIN_SESSION_SECRET?.trim(),
  );
  if (gh) {
    return {
      mode: 'github',
      label: `GitHub (${gh.owner}/${gh.repo} @ ${gh.branch})`,
      privatePersistenceReady: Boolean(getEncryptionSecret()),
      sessionSecretConfigured,
    };
  }
  if (isServerlessEnvironment()) {
    return {
      mode: 'readonly',
      label: 'Read-only Serverless (GITHUB_TOKEN not set)',
      privatePersistenceReady: false,
      sessionSecretConfigured,
    };
  }
  return {
    mode: 'local',
    label: 'Local JSON Files (server/data)',
    privatePersistenceReady: true,
    sessionSecretConfigured: true,
  };
}

async function readJsonIfExists(filePath) {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function writeJsonAtomic(filePath, data) {
  try {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    await fs.rename(tmpPath, filePath);
  } catch (err) {
    if (isReadOnlyFsError(err)) {
      throw createMissingStorageError();
    }
    throw err;
  }
}

async function loadDefaultPortfolio() {
  const candidates = [
    DEFAULT_DB_PATH,
    path.join(process.cwd(), 'server', 'data', 'default-portfolio.json'),
  ];
  for (const filePath of candidates) {
    const data = await readJsonIfExists(filePath);
    if (
      data &&
      Array.isArray(data.projects) &&
      Array.isArray(data.blogPosts)
    ) {
      return data;
    }
  }
  return { projects: [], blogPosts: [] };
}

async function getSessionSecret() {
  const envSecret = process.env.ADMIN_SESSION_SECRET?.trim();
  if (envSecret) return envSecret;

  if (!isServerlessEnvironment()) {
    try {
      const existing = (await fs.readFile(SECRET_PATH, 'utf8')).trim();
      if (existing.length >= 32) return existing;
    } catch {
      // Generate once below on writable filesystems
    }

    try {
      const created = crypto.randomBytes(32).toString('hex');
      await fs.mkdir(DATA_DIR, { recursive: true });
      await fs.writeFile(SECRET_PATH, created, 'utf8');
      return created;
    } catch (err) {
      if (!isReadOnlyFsError(err)) {
        throw err;
      }
    }
  }

  // Deterministic fallback for stateless/read-only deployments when
  // ADMIN_SESSION_SECRET has not been configured yet.
  const seed = [
    process.env.GITHUB_TOKEN?.trim() || '',
    process.env.GH_TOKEN?.trim() || '',
    process.env.VITE_ADMIN_PASSWORD_HASH?.trim() || '',
    process.env.VITE_ADMIN_PASSWORD || '',
    process.env.SMTP_PASS?.trim() || '',
    process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim() || '',
    DEFAULT_PASSWORD_SHA256,
  ].join(':');
  return crypto
    .createHmac('sha256', seed)
    .update('sneh-portfolio-session-fallback-v1')
    .digest('hex');
}

function sha256Hex(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function scryptHash(password, saltHex) {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function timingSafeEqualHex(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}

async function getDefaultCredentialsConfig() {
  const username = process.env.VITE_ADMIN_USERNAME?.trim() || DEFAULT_USERNAME;
  const envHash = process.env.VITE_ADMIN_PASSWORD_HASH?.trim().toLowerCase();
  if (envHash) {
    return { kind: 'sha256', username, sha256: envHash };
  }
  const envPlain = process.env.VITE_ADMIN_PASSWORD;
  if (envPlain) {
    return { kind: 'sha256', username, sha256: sha256Hex(envPlain) };
  }
  return { kind: 'sha256', username, sha256: DEFAULT_PASSWORD_SHA256 };
}

async function hasCustomAuthRecord() {
  const gh = getGitHubConfig();
  if (gh) {
    try {
      const existing = await readGitHubJson(gh, GITHUB_AUTH_PATH, gh.branch);
      return Boolean(existing);
    } catch {
      return false;
    }
  }
  const stored = await readJsonIfExists(AUTH_PATH);
  return Boolean(stored?.username && stored?.salt && stored?.hash);
}

async function loadAuthRecord() {
  const gh = getGitHubConfig();
  if (gh) {
    const existing = await readGitHubJson(gh, GITHUB_AUTH_PATH, gh.branch);
    if (!existing) return null;
    const secret = getEncryptionSecret();
    if (!secret) {
      throw new StorageError(
        503,
        'ADMIN_SESSION_SECRET is required in Vercel Environment Variables to decrypt stored admin credentials.',
      );
    }
    const stored = decryptJsonEnvelope(existing.data, secret, 'admin-auth');
    return stored?.username && stored?.salt && stored?.hash ? stored : null;
  }

  const stored = await readJsonIfExists(AUTH_PATH);
  return stored?.username && stored?.salt && stored?.hash ? stored : null;
}

async function saveAuthRecord(record) {
  const gh = getGitHubConfig();
  if (gh) {
    const secret = getEncryptionSecret();
    if (!secret) {
      throw new StorageError(
        503,
        'Set ADMIN_SESSION_SECRET in Vercel Environment Variables so admin credentials can be encrypted before saving to GitHub.',
      );
    }
    const envelope = encryptJsonEnvelope(record, secret, 'admin-auth');
    await mutateGitHubJson(gh, GITHUB_AUTH_PATH, {
      initialValue: null,
      mutator: () => ({ nextData: envelope }),
      commitMessage: 'chore(auth): update encrypted admin credentials',
    });
    return;
  }

  if (isServerlessEnvironment()) {
    throw createMissingStorageError();
  }

  await writeJsonAtomic(AUTH_PATH, record);
}

async function deleteAuthRecord() {
  const gh = getGitHubConfig();
  if (gh) {
    await deleteGitHubFile(
      gh,
      GITHUB_AUTH_PATH,
      'chore(auth): restore default admin credentials',
    );
    return;
  }

  if (isServerlessEnvironment()) {
    throw createMissingStorageError();
  }

  try {
    await fs.unlink(AUTH_PATH);
  } catch {
    // Ignore if not present
  }
}

async function verifyConfiguredCredentials(usernameInput, passwordInput) {
  const stored = await loadAuthRecord();
  if (stored?.username && stored?.salt && stored?.hash) {
    const userOk =
      usernameInput.trim().toLowerCase() === stored.username.toLowerCase();
    const { hash } = scryptHash(passwordInput, stored.salt);
    return {
      ok: userOk && timingSafeEqualHex(hash, stored.hash),
      username: stored.username,
      isCustom: true,
    };
  }

  const defaults = await getDefaultCredentialsConfig();
  const userOk =
    usernameInput.trim().toLowerCase() === defaults.username.toLowerCase();
  const inputSha = sha256Hex(passwordInput);
  return {
    ok: userOk && timingSafeEqualHex(inputSha, defaults.sha256),
    username: defaults.username,
    isCustom: false,
  };
}

function parseCookies(req) {
  const header = req.headers.cookie;
  if (!header) return {};
  const result = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

async function signHmacPayload(payloadObj) {
  const secret = await getSessionSecret();
  const payload = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString(
    'base64url',
  );
  const sig = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

async function verifyHmacPayload(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;

  const secret = await getSessionSecret();
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

async function signSessionToken(session) {
  return signHmacPayload(session);
}

async function verifySessionToken(token) {
  const parsed = await verifyHmacPayload(token);
  if (
    parsed?.username &&
    typeof parsed.expiresAt === 'number' &&
    parsed.expiresAt > Date.now()
  ) {
    return {
      username: parsed.username,
      expiresAt: parsed.expiresAt,
      remember: Boolean(parsed.remember),
    };
  }
  return null;
}

function getRecoveryKey() {
  return process.env.ADMIN_RECOVERY_KEY?.trim() || '';
}

function getRecoveryEmail() {
  return (
    process.env.ADMIN_RECOVERY_EMAIL?.trim() || getContactRecipientEmail()
  );
}

function maskEmailAddress(email) {
  const atIndex = email.indexOf('@');
  if (atIndex <= 0) return '***';
  const local = email.slice(0, atIndex);
  const domain = email.slice(atIndex + 1);
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

function canPersistCredentials() {
  const gh = getGitHubConfig();
  if (gh) {
    return Boolean(getEncryptionSecret());
  }
  return !isServerlessEnvironment();
}

async function getCurrentAuthFingerprint() {
  const stored = await loadAuthRecord();
  if (stored?.username && stored?.hash) {
    return sha256Hex(`custom:${stored.username}:${stored.hash}`);
  }
  const defaults = await getDefaultCredentialsConfig();
  return sha256Hex(`default:${defaults.username}:${defaults.sha256}`);
}

async function getCurrentConfiguredUsername() {
  const stored = await loadAuthRecord();
  if (stored?.username) return stored.username;
  const defaults = await getDefaultCredentialsConfig();
  return defaults.username;
}

function checkAuthLockout(res) {
  const remainingLockMs = attemptState.lockedUntil - Date.now();
  if (remainingLockMs > 0) {
    const lockedSeconds = Math.ceil(remainingLockMs / 1000);
    sendJson(res, 429, {
      ok: false,
      lockedSeconds,
      error: `Too many failed attempts. Try again in ${lockedSeconds}s.`,
    });
    return true;
  }
  return false;
}

function recordFailedAuthAttempt(res, failurePrefix) {
  attemptState.count += 1;
  if (attemptState.count >= MAX_FAILED_ATTEMPTS) {
    attemptState.count = 0;
    attemptState.lockedUntil = Date.now() + LOCKOUT_MS;
    const secs = Math.ceil(LOCKOUT_MS / 1000);
    sendJson(res, 429, {
      ok: false,
      lockedSeconds: secs,
      error: `Too many failed attempts. Try again in ${secs}s.`,
    });
    return;
  }
  const left = MAX_FAILED_ATTEMPTS - attemptState.count;
  sendJson(res, 401, {
    ok: false,
    error: `${failurePrefix} (${left} ${
      left === 1 ? 'attempt' : 'attempts'
    } remaining).`,
  });
}

function clearAuthAttempts() {
  attemptState.count = 0;
  attemptState.lockedUntil = 0;
}

async function issueAuthenticatedSession(
  res,
  req,
  { username, remember, customCredentials },
) {
  const ttlMs = remember ? REMEMBER_SESSION_MS : SHORT_SESSION_MS;
  const session = {
    username,
    expiresAt: Date.now() + ttlMs,
    remember,
  };
  const token = await signSessionToken(session);
  const cookieHeader = buildCookieHeader(
    token,
    remember ? Math.floor(ttlMs / 1000) : undefined,
    req,
  );
  sendJson(
    res,
    200,
    {
      ok: true,
      customCredentials,
      session: { username: session.username, expiresAt: session.expiresAt },
      storageInfo: getStorageInfo(),
    },
    { 'Set-Cookie': cookieHeader },
  );
}

async function deliverPasswordResetEmail({ code, recipient, expiresMinutes }) {
  const smtp = getSmtpConfig();
  if (!smtp) {
    throw new StorageError(
      503,
      'Gmail SMTP is not configured. Set SMTP_USER and SMTP_PASS in environment variables, or use a Recovery Key.',
    );
  }
  const transporter = nodemailer.createTransport(smtp);
  await transporter.sendMail({
    from: `"Portfolio Admin Security" <${smtp.auth.user}>`,
    to: recipient,
    subject: 'Admin Panel Password Reset Code',
    text: `Your Portfolio Admin password reset code is: ${code}\n\nThis code expires in ${expiresMinutes} minutes and can only be used once. If you did not request this, you can safely ignore this email.`,
    html: `<div style="font-family:sans-serif;line-height:1.6;color:#161b22;">
      <h2>Admin Password Reset Code</h2>
      <p>Use the verification code below to reset your Portfolio Admin password:</p>
      <p style="font-size:28px;font-weight:700;letter-spacing:6px;background:#0d1117;color:#d5ff3f;display:inline-block;padding:12px 20px;border-radius:8px;margin:8px 0;">${escapeHtml(code)}</p>
      <p>This code expires in <strong>${expiresMinutes} minutes</strong> and becomes invalid as soon as your password is updated.</p>
    </div>`,
  });
}

async function getSessionFromRequest(req) {
  const cookies = parseCookies(req);
  return verifySessionToken(cookies[SESSION_COOKIE_NAME]);
}

function isHttpsRequest(req) {
  const forwardedProto = req.headers['x-forwarded-proto'];
  if (typeof forwardedProto === 'string') {
    return forwardedProto.split(',')[0].trim() === 'https';
  }
  return Boolean(req.socket?.encrypted);
}

function buildCookieHeader(value, maxAgeSeconds, req) {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
  ];
  if (req && isHttpsRequest(req)) {
    parts.push('Secure');
  }
  if (typeof maxAgeSeconds === 'number') {
    parts.push(`Max-Age=${maxAgeSeconds}`);
  }
  return parts.join('; ');
}

function normalizePortfolioPayload(data) {
  if (data && Array.isArray(data.projects) && Array.isArray(data.blogPosts)) {
    return data;
  }
  return null;
}

async function loadDb() {
  const gh = getGitHubConfig();
  if (gh) {
    const fromDataBranch = await readGitHubJson(gh, GITHUB_DB_PATH, gh.branch);
    const parsedBranch = normalizePortfolioPayload(fromDataBranch?.data);
    if (parsedBranch) return parsedBranch;

    if (gh.branch !== gh.baseBranch) {
      const fromBaseBranch = await readGitHubJson(
        gh,
        GITHUB_DB_PATH,
        gh.baseBranch,
      );
      const parsedBase = normalizePortfolioPayload(fromBaseBranch?.data);
      if (parsedBase) return parsedBase;
    }

    return loadDefaultPortfolio();
  }

  const existing = normalizePortfolioPayload(await readJsonIfExists(DB_PATH));
  if (existing) {
    return existing;
  }

  const defaults = await loadDefaultPortfolio();
  if (!isServerlessEnvironment()) {
    try {
      await writeJsonAtomic(DB_PATH, defaults);
    } catch {
      // Ignore write failures in read-only environments when reading defaults
    }
  }
  return defaults;
}

async function mutateDb(mutator, commitMessage) {
  const gh = getGitHubConfig();
  if (gh) {
    return withWriteLock(() =>
      mutateGitHubJson(gh, GITHUB_DB_PATH, {
        initialValue: async () => {
          if (gh.branch !== gh.baseBranch) {
            const fromBase = await readGitHubJson(
              gh,
              GITHUB_DB_PATH,
              gh.baseBranch,
            );
            const parsedBase = normalizePortfolioPayload(fromBase?.data);
            if (parsedBase) return parsedBase;
          }
          return loadDefaultPortfolio();
        },
        mutator: async (rawDb) => {
          const db =
            normalizePortfolioPayload(rawDb) || (await loadDefaultPortfolio());
          return mutator(db);
        },
        commitMessage,
      }),
    );
  }

  if (isServerlessEnvironment()) {
    throw createMissingStorageError();
  }

  return withWriteLock(async () => {
    const db = await loadDb();
    const result = await mutator(db);
    if (!result?.abort && !result?.unchanged) {
      await writeJsonAtomic(DB_PATH, result.nextData);
    }
    return result;
  });
}

function normalizeVisitorsState(raw) {
  const rawCount = Number(raw?.count);
  const count =
    Number.isFinite(rawCount) && rawCount >= 0 ? Math.floor(rawCount) : 0;
  const updatedAt =
    typeof raw?.updatedAt === 'string' && raw.updatedAt.trim()
      ? raw.updatedAt
      : null;
  return { count, updatedAt };
}

function nextVisitorsState(raw) {
  const current = normalizeVisitorsState(raw);
  return {
    count: current.count + 1,
    updatedAt: new Date().toISOString(),
  };
}

function bumpMemoryVisitorState() {
  memoryVisitorState = nextVisitorsState(memoryVisitorState);
  return { ...memoryVisitorState };
}

async function readGitHubVisitors(gh, branches) {
  for (const branch of branches) {
    if (!branch) continue;
    const found = await readGitHubJson(gh, GITHUB_VISITORS_PATH, branch);
    if (found) {
      return normalizeVisitorsState(found.data);
    }
  }
  return null;
}

async function loadVisitors() {
  const gh = getGitHubConfig();
  if (gh) {
    try {
      const branches =
        gh.branch !== gh.baseBranch ? [gh.branch, gh.baseBranch] : [gh.branch];
      const existing = await readGitHubVisitors(gh, branches);
      if (existing) {
        memoryVisitorState = existing;
        return existing;
      }
    } catch {
      // Fallback to cached count if GitHub storage is temporarily unreachable
    }
    return { ...memoryVisitorState };
  }

  if (isServerlessEnvironment()) {
    return { ...memoryVisitorState };
  }

  return normalizeVisitorsState(await readJsonIfExists(VISITORS_PATH));
}

async function incrementVisitors() {
  const gh = getGitHubConfig();
  if (gh) {
    return withWriteLock(async () => {
      try {
        const result = await mutateGitHubJson(gh, GITHUB_VISITORS_PATH, {
          initialValue: async () => {
            if (gh.branch !== gh.baseBranch) {
              const fromBase = await readGitHubVisitors(gh, [gh.baseBranch]);
              if (fromBase) return fromBase;
            }
            return { count: 0, updatedAt: null };
          },
          mutator: async (raw) => ({ nextData: nextVisitorsState(raw) }),
          commitMessage: 'chore(metrics): increment visitor count',
        });
        memoryVisitorState = result.nextData;
        return result.nextData;
      } catch {
        return bumpMemoryVisitorState();
      }
    });
  }

  if (isServerlessEnvironment()) {
    return bumpMemoryVisitorState();
  }

  return withWriteLock(async () => {
    const next = nextVisitorsState(await readJsonIfExists(VISITORS_PATH));
    await writeJsonAtomic(VISITORS_PATH, next);
    return next;
  });
}

function normalizePemKey(rawKey) {
  return String(rawKey || '')
    .replace(/\\n/g, '\n')
    .trim();
}

function parseServiceAccountCredentials() {
  const rawJson = process.env.GA_SERVICE_ACCOUNT_JSON?.trim() || '';
  if (rawJson) {
    try {
      const jsonText = rawJson.startsWith('{')
        ? rawJson
        : Buffer.from(rawJson, 'base64').toString('utf8');
      const parsed = JSON.parse(jsonText);
      const clientEmail =
        typeof parsed?.client_email === 'string'
          ? parsed.client_email.trim()
          : '';
      const privateKey =
        typeof parsed?.private_key === 'string'
          ? normalizePemKey(parsed.private_key)
          : '';
      if (clientEmail && privateKey) {
        return { clientEmail, privateKey };
      }
    } catch {
      // Ignore malformed JSON and check individual env vars below
    }
  }

  const clientEmail =
    process.env.GA_SERVICE_ACCOUNT_EMAIL?.trim() ||
    process.env.GOOGLE_CLIENT_EMAIL?.trim() ||
    '';
  const privateKey = normalizePemKey(
    process.env.GA_PRIVATE_KEY || process.env.GOOGLE_PRIVATE_KEY || '',
  );
  return { clientEmail, privateKey };
}

function getGaConfig() {
  const { clientEmail, privateKey } = parseServiceAccountCredentials();
  const appsScriptUrl = process.env.GA_APPS_SCRIPT_URL?.trim() || '';
  const propertyId =
    process.env.GA_PROPERTY_ID?.trim() || DEFAULT_GA_PROPERTY_ID;
  const metric = process.env.GA_METRIC?.trim() || DEFAULT_GA_METRIC;
  const startDate = process.env.GA_START_DATE?.trim() || DEFAULT_GA_START_DATE;
  const measurementId =
    process.env.GA_MEASUREMENT_ID?.trim() ||
    process.env.VITE_GA_MEASUREMENT_ID?.trim() ||
    null;
  const rawTtlSec = Number(process.env.GA_CACHE_TTL_SECONDS || 60);
  const cacheTtlMs =
    Number.isFinite(rawTtlSec) && rawTtlSec >= 5
      ? Math.floor(rawTtlSec) * 1000
      : 60_000;
  const rawOffset = Number(process.env.GA_BASELINE_OFFSET || 0);
  const baselineOffset =
    Number.isFinite(rawOffset) && rawOffset >= 0 ? Math.floor(rawOffset) : 0;

  return {
    configured: Boolean(
      appsScriptUrl || (propertyId && clientEmail && privateKey),
    ),
    appsScriptUrl,
    propertyId,
    metric,
    startDate,
    measurementId,
    cacheTtlMs,
    baselineOffset,
    clientEmail,
    privateKey,
  };
}

function buildServiceAccountJwt(clientEmail, privateKey) {
  const nowSec = Math.floor(Date.now() / 1000);
  const encode = (obj) =>
    Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
  const header = encode({ alg: 'RS256', typ: 'JWT' });
  const claim = encode({
    iss: clientEmail,
    scope: GA_ANALYTICS_SCOPE,
    aud: GA_TOKEN_URL,
    iat: nowSec,
    exp: nowSec + 3600,
  });
  const signingInput = `${header}.${claim}`;
  const signature = crypto
    .sign('RSA-SHA256', Buffer.from(signingInput, 'utf8'), privateKey)
    .toString('base64url');
  return `${signingInput}.${signature}`;
}

async function fetchGa4AccessToken(ga) {
  if (
    gaTokenCache &&
    gaTokenCache.cacheKey === `${ga.propertyId}:${ga.clientEmail}` &&
    gaTokenCache.expiresAt > Date.now() + 30_000
  ) {
    return gaTokenCache.token;
  }

  const assertion = buildServiceAccountJwt(ga.clientEmail, ga.privateKey);
  const res = await fetch(GA_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }).toString(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || typeof data?.access_token !== 'string') {
    throw new Error(
      data?.error_description ||
        data?.error ||
        `Google OAuth error (${res.status})`,
    );
  }

  const expiresInSec = Number(data.expires_in || 3600);
  gaTokenCache = {
    cacheKey: `${ga.propertyId}:${ga.clientEmail}`,
    token: data.access_token,
    expiresAt:
      Date.now() + (Number.isFinite(expiresInSec) ? expiresInSec : 3600) * 1000,
  };
  return gaTokenCache.token;
}

async function fetchGa4VisitorReport(ga) {
  if (ga.appsScriptUrl) {
    const res = await fetch(ga.appsScriptUrl, {
      method: 'GET',
      redirect: 'follow',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    const data = await res.json().catch(() => ({}));
    const rawCount = Number(data?.count);
    if (!res.ok || !Number.isFinite(rawCount) || rawCount < 0) {
      throw new Error(`GA4 Apps Script error (${res.status})`);
    }
    return {
      count: Math.floor(rawCount) + ga.baselineOffset,
      updatedAt:
        typeof data?.updatedAt === 'string' && data.updatedAt.trim()
          ? data.updatedAt
          : new Date().toISOString(),
    };
  }

  const token = await fetchGa4AccessToken(ga);
  const url = `${GA_DATA_API_BASE}/properties/${encodeURIComponent(ga.propertyId)}:runReport`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      dateRanges: [{ startDate: ga.startDate, endDate: 'today' }],
      metrics: [{ name: ga.metric }],
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      data?.error?.message || `GA4 Data API error (${res.status})`,
    );
  }

  const rawMetricValue =
    data?.rows?.[0]?.metricValues?.[0]?.value ??
    data?.totals?.[0]?.metricValues?.[0]?.value ??
    '0';
  const parsed = Number(rawMetricValue);
  const count =
    Number.isFinite(parsed) && parsed >= 0
      ? Math.floor(parsed) + ga.baselineOffset
      : ga.baselineOffset;

  return {
    count,
    updatedAt: new Date().toISOString(),
  };
}

async function getGa4VisitorsCached(ga) {
  const cacheKey = `${ga.appsScriptUrl}|${ga.propertyId}:${ga.metric}:${ga.startDate}:${ga.baselineOffset}`;
  if (
    gaReportCache &&
    gaReportCache.cacheKey === cacheKey &&
    Date.now() - gaReportCache.fetchedAt < ga.cacheTtlMs
  ) {
    return gaReportCache.state;
  }

  if (!inflightGaReportPromise) {
    inflightGaReportPromise = fetchGa4VisitorReport(ga)
      .then((state) => {
        gaReportCache = { cacheKey, fetchedAt: Date.now(), state };
        return state;
      })
      .finally(() => {
        inflightGaReportPromise = null;
      });
  }
  return inflightGaReportPromise;
}

async function resolveVisitorsPayload({ shouldIncrement }) {
  const ga = getGaConfig();
  if (ga.configured) {
    try {
      const report = await getGa4VisitorsCached(ga);
      return {
        ...report,
        source: 'ga4',
        measurementId: ga.measurementId,
      };
    } catch {
      if (gaReportCache?.state) {
        return {
          ...gaReportCache.state,
          source: 'ga4',
          measurementId: ga.measurementId,
        };
      }
    }
  }

  const localState = shouldIncrement
    ? await incrementVisitors()
    : await loadVisitors();
  return {
    ...localState,
    source: 'local',
    measurementId: ga.measurementId,
  };
}

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(body);
}

async function readJsonBody(req) {
  if ('body' in req) {
    let preParsed;
    try {
      preParsed = req.body;
    } catch {
      throw new Error('INVALID_JSON');
    }
    if (preParsed !== undefined) {
      if (Buffer.isBuffer(preParsed)) {
        const text = preParsed.toString('utf8').trim();
        if (!text) return {};
        try {
          return JSON.parse(text);
        } catch {
          throw new Error('INVALID_JSON');
        }
      }
      if (typeof preParsed === 'string') {
        const text = preParsed.trim();
        if (!text) return {};
        try {
          return JSON.parse(text);
        } catch {
          throw new Error('INVALID_JSON');
        }
      }
      if (typeof preParsed === 'object' && preParsed !== null) {
        return preParsed;
      }
    }
  }

  if (req.readableEnded) {
    return {};
  }

  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

async function requireAuth(req, res) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    sendJson(res, 401, { error: 'Authentication required. Please sign in.' });
    return null;
  }
  return session;
}

function getContactRecipientEmail() {
  return process.env.CONTACT_TO_EMAIL?.trim() || DEFAULT_CONTACT_EMAIL;
}

function getSmtpConfig() {
  const user =
    process.env.SMTP_USER?.trim() || process.env.GMAIL_USER?.trim() || '';
  const pass =
    process.env.SMTP_PASS?.trim() ||
    process.env.GMAIL_APP_PASSWORD?.trim() ||
    '';
  if (!user || !pass) return null;

  const host = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
  const port = Number(process.env.SMTP_PORT || 465);
  return {
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  };
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function loadMessages() {
  const gh = getGitHubConfig();
  if (gh) {
    const existing = await readGitHubJson(gh, GITHUB_MESSAGES_PATH, gh.branch);
    if (!existing) return [];
    const secret = getEncryptionSecret();
    if (!secret) {
      throw new StorageError(
        503,
        'ADMIN_SESSION_SECRET is required in Vercel Environment Variables to decrypt saved contact messages.',
      );
    }
    const decrypted = decryptJsonEnvelope(existing.data, secret, 'messages');
    return Array.isArray(decrypted) ? decrypted : [];
  }

  const existing = await readJsonIfExists(MESSAGES_PATH);
  return Array.isArray(existing) ? existing : [];
}

async function mutateMessages(mutator, commitMessage) {
  const gh = getGitHubConfig();
  if (gh) {
    const secret = getEncryptionSecret();
    if (!secret) {
      throw new StorageError(
        503,
        'Set ADMIN_SESSION_SECRET in Vercel Environment Variables so contact messages can be encrypted before saving to GitHub.',
      );
    }
    return withWriteLock(async () => {
      let updatedMessages = [];
      await mutateGitHubJson(gh, GITHUB_MESSAGES_PATH, {
        initialValue: null,
        mutator: async (envelope) => {
          let current = [];
          if (envelope) {
            const decrypted = decryptJsonEnvelope(envelope, secret, 'messages');
            if (Array.isArray(decrypted)) {
              current = decrypted;
            }
          }
          updatedMessages = await mutator(current);
          return {
            nextData: encryptJsonEnvelope(updatedMessages, secret, 'messages'),
          };
        },
        commitMessage,
      });
      return updatedMessages;
    });
  }

  if (isServerlessEnvironment()) {
    throw createMissingStorageError();
  }

  return withWriteLock(async () => {
    const existing = await loadMessages();
    const next = await mutator(existing);
    await writeJsonAtomic(MESSAGES_PATH, next);
    return next;
  });
}

async function tryAppendContactMessage(entry) {
  const gh = getGitHubConfig();
  if (gh && !getEncryptionSecret()) {
    return {
      saved: false,
      noteSuffix:
        ' (Set ADMIN_SESSION_SECRET in Vercel to also archive messages in Admin Inbox.)',
    };
  }
  if (!gh && isServerlessEnvironment()) {
    return {
      saved: false,
      noteSuffix: '',
    };
  }

  try {
    await mutateMessages(
      (existing) => [entry, ...existing],
      `chore(inbox): record contact message from ${entry.name}`,
    );
    return { saved: true, noteSuffix: '' };
  } catch {
    return { saved: false, noteSuffix: '' };
  }
}

async function deliverContactEmail({ name, email, message, origin }) {
  const recipient = getContactRecipientEmail();
  const smtp = getSmtpConfig();

  if (smtp) {
    const transporter = nodemailer.createTransport(smtp);
    await transporter.sendMail({
      from: `"${name} via Portfolio" <${smtp.auth.user}>`,
      to: recipient,
      replyTo: `"${name}" <${email}>`,
      subject: `Portfolio Contact from ${name}`,
      text: `Name: ${name}\nEmail: ${email}\n\nMessage:\n${message}`,
      html: `<div style="font-family:sans-serif;line-height:1.6;color:#161b22;">
        <h2>New Portfolio Contact Message</h2>
        <p><strong>Name:</strong> ${escapeHtml(name)}</p>
        <p><strong>Email:</strong> <a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></p>
        <hr style="border:none;border-top:1px solid #d0d7de;margin:16px 0;" />
        <p style="white-space:pre-wrap;">${escapeHtml(message)}</p>
      </div>`,
    });
    return {
      delivered: true,
      method: 'smtp',
      status: 'sent',
      note: `Email delivered to ${recipient}.`,
    };
  }

  try {
    const relayRes = await fetch(
      `https://formsubmit.co/ajax/${encodeURIComponent(recipient)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Referer: origin || 'http://localhost:5173/',
        },
        body: JSON.stringify({
          name,
          email,
          message,
          _replyto: email,
          _subject: `Portfolio Contact from ${name}`,
          _template: 'table',
        }),
      },
    );
    const relayData = await relayRes.json().catch(() => ({}));
    const relayMsg = String(relayData.message || '');
    const isOk =
      relayRes.ok &&
      (relayData.success === true || relayData.success === 'true');

    if (isOk) {
      return {
        delivered: true,
        method: 'formsubmit',
        status: 'sent',
        note: `Email forwarded to ${recipient}.`,
      };
    }

    if (relayMsg.toLowerCase().includes('activat')) {
      return {
        delivered: false,
        method: 'formsubmit',
        status: 'pending_activation',
        note: `Message saved to your Admin Inbox. Check ${recipient} for FormSubmit's one-time activation email (or add SMTP_USER & SMTP_PASS in .env.local).`,
      };
    }
  } catch {
    // Fallback to inbox storage below
  }

  return {
    delivered: false,
    method: 'inbox',
    status: 'saved_only',
    note: `Message saved to your Admin Inbox. Configure SMTP_USER & SMTP_PASS in .env.local for direct email delivery to ${recipient}.`,
  };
}

function getAiChatConfig() {
  const geminiKey = process.env.GEMINI_API_KEY?.trim() || '';
  const openAiKey = process.env.OPENAI_API_KEY?.trim() || '';
  const model = process.env.AI_CHAT_MODEL?.trim() || '';
  if (geminiKey) {
    return {
      provider: 'gemini',
      apiKey: geminiKey,
      model: model || 'gemini-2.5-flash',
    };
  }
  if (openAiKey) {
    return {
      provider: 'openai',
      apiKey: openAiKey,
      model: model || 'gpt-4o-mini',
    };
  }
  return null;
}

function buildPortfolioChatSystemPrompt(db, context) {
  const projects = Array.isArray(db?.projects) ? db.projects : [];
  const blogPosts = Array.isArray(db?.blogPosts) ? db.blogPosts : [];

  const projectLines = projects
    .slice(0, 20)
    .map((p) => {
      const tech = Array.isArray(p.technologies)
        ? p.technologies.join(', ')
        : '';
      const demo = p.demoUrl ? ` | Demo: ${p.demoUrl}` : '';
      return `- ${p.title} (${p.category}) [${tech}]: ${p.description} (GitHub: ${p.githubUrl}${demo})`;
    })
    .join('\n');

  const blogLines = blogPosts
    .slice(0, 15)
    .map((b) => {
      const tags = Array.isArray(b.tags) ? b.tags.join(', ') : '';
      return `- ${b.title} (${b.category}, ${b.publishedAt}): ${b.excerpt} [${tags}]`;
    })
    .join('\n');

  const pageNote = context?.page
    ? `Visitor is currently viewing page "${context.page}"${
        context.itemId ? ` (item "${context.itemId}")` : ''
      }.`
    : '';

  return [
    'You are the friendly portfolio assistant for Sneh Moradia.',
    'Sneh Moradia is a Frontend Developer & UI Architect (Software Engineer) at Acquaint Softtech in Ahmedabad, Gujarat, India.',
    'Core skills: React, TypeScript, Tailwind CSS, JavaScript, HTML5, CSS3, GSAP, Node.js, Express, PHP, WordPress, Material UI, Python, C++, Qt/QML, Figma, UI Architecture.',
    `Public contact email: ${getContactRecipientEmail()} | GitHub: https://github.com/SnehMoradia | LinkedIn: https://www.linkedin.com/in/sneh-moradia-40a962268/`,
    'Indicative project estimation benchmarks (always note estimates are indicative and confirmed after discovery): Landing Page $400-$850 (1-2 wks), Multi-page Portfolio/Business Site $800-$1,800 (2-4 wks), WordPress/PHP CMS $700-$1,600 (2-4 wks), React/SaaS Web App $1,800-$4,200 (4-8 wks), Full-Stack/E-Commerce $2,500-$6,000+ (6-10 wks), UI System/Tailwind Plugin $600-$1,500 (1.5-3 wks). Add-ons: Figma UI +$250-$550, GSAP motion +$200-$450, Auth/CMS +$350-$800, Backend API/DB +$450-$1,100, Payments +$300-$700, AI Chatbot +$350-$750.',
    '',
    'Portfolio Projects:',
    projectLines || '(None)',
    '',
    'Blog Articles:',
    blogLines || '(None)',
    '',
    pageNote,
    'Guidelines: Answer concisely and clearly using **bold** sparingly for names. Only state facts grounded in the portfolio info above—never invent projects, employers, or private info. Keep replies under 140 words.',
  ]
    .filter(Boolean)
    .join('\n');
}

async function requestAiChatReply({ message, history, context, db }) {
  const ai = getAiChatConfig();
  if (!ai) return null;

  const systemPrompt = buildPortfolioChatSystemPrompt(db, context);
  const safeHistory = Array.isArray(history)
    ? history
        .filter(
          (item) =>
            item &&
            (item.role === 'user' || item.role === 'assistant') &&
            typeof item.text === 'string' &&
            item.text.trim(),
        )
        .slice(-8)
        .map((item) => ({
          role: item.role,
          text: item.text.trim().slice(0, 1000),
        }))
    : [];

  if (ai.provider === 'gemini') {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      ai.model,
    )}:generateContent?key=${encodeURIComponent(ai.apiKey)}`;
    const contents = [
      ...safeHistory.map((h) => ({
        role: h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: h.text }],
      })),
      { role: 'user', parts: [{ text: message }] },
    ];
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(12_000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: { temperature: 0.4, maxOutputTokens: 450 },
      }),
    });
    const data = await res.json().catch(() => ({}));
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!res.ok || typeof text !== 'string' || !text.trim()) {
      return null;
    }
    return { provider: 'gemini', reply: text.trim() };
  }

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${ai.apiKey}`,
      'Content-Type': 'application/json',
    },
    signal: AbortSignal.timeout(12_000),
    body: JSON.stringify({
      model: ai.model,
      temperature: 0.4,
      max_tokens: 450,
      messages: [
        { role: 'system', content: systemPrompt },
        ...safeHistory.map((h) => ({ role: h.role, content: h.text })),
        { role: 'user', content: message },
      ],
    }),
  });
  const data = await res.json().catch(() => ({}));
  const text = data?.choices?.[0]?.message?.content;
  if (!res.ok || typeof text !== 'string' || !text.trim()) {
    return null;
  }
  return { provider: 'openai', reply: text.trim() };
}

export async function handlePortfolioApi(req, res) {
  const urlObj = new URL(req.url || '/', 'http://localhost');
  const pathname = urlObj.pathname;
  const rawMethod = (req.method || 'GET').toUpperCase();
  const overrideMethod =
    rawMethod === 'POST'
      ? String(
          urlObj.searchParams.get('_method') ||
            req.headers['x-http-method-override'] ||
            '',
        ).toUpperCase()
      : '';
  const method =
    overrideMethod === 'PUT' || overrideMethod === 'DELETE'
      ? overrideMethod
      : rawMethod;

  try {
    if (pathname === '/api/chat' && method === 'POST') {
      const body = await readJsonBody(req);
      const message =
        typeof body.message === 'string' ? body.message.trim() : '';
      if (!message) {
        sendJson(res, 400, { error: 'Chat message is required.' });
        return true;
      }
      if (message.length > 1500) {
        sendJson(res, 400, {
          error: 'Chat message must be 1500 characters or less.',
        });
        return true;
      }

      if (!getAiChatConfig()) {
        sendJson(res, 200, { configured: false });
        return true;
      }

      try {
        const db = await loadDb();
        const result = await requestAiChatReply({
          message,
          history: body.history,
          context: body.context,
          db,
        });
        if (!result) {
          sendJson(res, 200, { configured: false, fallback: true });
          return true;
        }
        sendJson(res, 200, {
          configured: true,
          provider: result.provider,
          reply: result.reply,
        });
      } catch {
        sendJson(res, 200, { configured: false, fallback: true });
      }
      return true;
    }

    if (pathname === '/api/contact' && method === 'POST') {
      const body = await readJsonBody(req);
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const email = typeof body.email === 'string' ? body.email.trim() : '';
      const message =
        typeof body.message === 'string' ? body.message.trim() : '';

      if (!name || !email || !message) {
        sendJson(res, 400, {
          error: 'Name, email, and message are all required.',
        });
        return true;
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        sendJson(res, 400, { error: 'Please enter a valid email address.' });
        return true;
      }

      const recipient = getContactRecipientEmail();
      const proto = isHttpsRequest(req) ? 'https' : 'http';
      const origin =
        typeof req.headers.origin === 'string'
          ? req.headers.origin
          : `${proto}://${req.headers.host || 'localhost:5173'}`;

      const delivery = await deliverContactEmail({
        name,
        email,
        message,
        origin,
      });

      const entry = {
        id: crypto.randomUUID(),
        name,
        email,
        message,
        recipient,
        createdAt: new Date().toISOString(),
        read: false,
        deliveryMethod: delivery.method,
        deliveryStatus: delivery.status,
        deliveryNote: delivery.note,
      };

      const savedStatus = await tryAppendContactMessage(entry);
      const finalNote = `${delivery.note}${savedStatus.noteSuffix}`;

      sendJson(res, 201, {
        ok: true,
        id: entry.id,
        recipient,
        delivered: delivery.delivered,
        deliveryMethod: delivery.method,
        deliveryStatus: delivery.status,
        note: finalNote,
      });
      return true;
    }

    if (pathname === '/api/messages' && method === 'GET') {
      const session = await requireAuth(req, res);
      if (!session) return true;

      const messages = await loadMessages();
      sendJson(res, 200, {
        messages,
        smtpConfigured: Boolean(getSmtpConfig()),
        recipientEmail: getContactRecipientEmail(),
      });
      return true;
    }

    if (pathname.startsWith('/api/messages/')) {
      const rest = pathname.slice('/api/messages/'.length);

      if (rest.endsWith('/read') && method === 'POST') {
        const session = await requireAuth(req, res);
        if (!session) return true;

        const targetId = decodeURIComponent(rest.slice(0, -'/read'.length));
        const messages = await mutateMessages(
          (existing) =>
            existing.map((m) => (m.id === targetId ? { ...m, read: true } : m)),
          'chore(inbox): mark message as read',
        );

        sendJson(res, 200, { messages });
        return true;
      }

      if (method === 'DELETE') {
        const session = await requireAuth(req, res);
        if (!session) return true;

        const targetId = decodeURIComponent(rest);
        const messages = await mutateMessages(
          (existing) => existing.filter((m) => m.id !== targetId),
          'chore(inbox): delete message',
        );

        sendJson(res, 200, { messages });
        return true;
      }
    }

    if (pathname === '/api/portfolio' && method === 'GET') {
      const db = await loadDb();
      sendJson(res, 200, db);
      return true;
    }

    if (pathname === '/api/visitors' && method === 'GET') {
      const visitors = await resolveVisitorsPayload({ shouldIncrement: false });
      sendJson(res, 200, visitors);
      return true;
    }

    if (pathname === '/api/visitors' && method === 'POST') {
      const visitors = await resolveVisitorsPayload({ shouldIncrement: true });
      sendJson(res, 200, { ...visitors, counted: true });
      return true;
    }

    if (pathname === '/api/portfolio/reset' && method === 'POST') {
      const session = await requireAuth(req, res);
      if (!session) return true;

      const result = await mutateDb(
        async () => ({ nextData: await loadDefaultPortfolio() }),
        'chore(cms): reset portfolio data to defaults',
      );
      sendJson(res, 200, result.nextData);
      return true;
    }

    if (pathname === '/api/auth/session' && method === 'GET') {
      const session = await getSessionFromRequest(req);
      const customCreds = await hasCustomAuthRecord();
      if (!session) {
        sendJson(res, 200, { authenticated: false, customCredentials: customCreds });
        return true;
      }
      sendJson(res, 200, {
        authenticated: true,
        customCredentials: customCreds,
        session: {
          username: session.username,
          expiresAt: session.expiresAt,
        },
        storageInfo: getStorageInfo(),
      });
      return true;
    }

    if (pathname === '/api/auth/recovery-status' && method === 'GET') {
      sendJson(res, 200, {
        emailResetAvailable: Boolean(getSmtpConfig()),
        recoveryKeyAvailable: Boolean(getRecoveryKey()),
        persistenceReady: canPersistCredentials(),
        maskedEmail: maskEmailAddress(getRecoveryEmail()),
      });
      return true;
    }

    if (pathname === '/api/auth/login' && method === 'POST') {
      if (checkAuthLockout(res)) return true;

      const body = await readJsonBody(req);
      const username = typeof body.username === 'string' ? body.username : '';
      const password = typeof body.password === 'string' ? body.password : '';
      const remember = Boolean(body.remember);

      const check = await verifyConfiguredCredentials(username, password);
      if (!check.ok) {
        recordFailedAuthAttempt(res, 'Invalid username or password');
        return true;
      }

      clearAuthAttempts();
      await issueAuthenticatedSession(res, req, {
        username: check.username,
        remember,
        customCredentials: check.isCustom,
      });
      return true;
    }

    if (pathname === '/api/auth/logout' && method === 'POST') {
      sendJson(
        res,
        200,
        { ok: true },
        { 'Set-Cookie': buildCookieHeader('', 0, req) },
      );
      return true;
    }

    if (pathname === '/api/auth/change-password' && method === 'POST') {
      if (checkAuthLockout(res)) return true;

      const body = await readJsonBody(req);
      const username =
        typeof body.username === 'string' ? body.username.trim() : '';
      const currentPassword =
        typeof body.currentPassword === 'string' ? body.currentPassword : '';
      const newUsernameInput =
        typeof body.newUsername === 'string' ? body.newUsername.trim() : '';
      const newPassword =
        typeof body.newPassword === 'string' ? body.newPassword : '';
      const remember = Boolean(body.remember);

      if (!username || !currentPassword) {
        sendJson(res, 400, {
          ok: false,
          error: 'Current username and password are required.',
        });
        return true;
      }

      const verifyCurrent = await verifyConfiguredCredentials(
        username,
        currentPassword,
      );
      if (!verifyCurrent.ok) {
        recordFailedAuthAttempt(res, 'Current username or password is incorrect');
        return true;
      }

      const resolvedUsername = newUsernameInput || verifyCurrent.username;
      if (resolvedUsername.length < 2) {
        sendJson(res, 400, {
          ok: false,
          error: 'Username must be at least 2 characters long.',
        });
        return true;
      }

      if (newPassword.length < 6) {
        sendJson(res, 400, {
          ok: false,
          error: 'New password must be at least 6 characters long.',
        });
        return true;
      }

      clearAuthAttempts();
      const { salt, hash } = scryptHash(newPassword);
      await saveAuthRecord({
        username: resolvedUsername,
        salt,
        hash,
      });

      await issueAuthenticatedSession(res, req, {
        username: resolvedUsername,
        remember,
        customCredentials: true,
      });
      return true;
    }

    if (pathname === '/api/auth/forgot-password/request' && method === 'POST') {
      if (!getSmtpConfig()) {
        sendJson(res, 503, {
          ok: false,
          error:
            'Gmail SMTP is not configured. Add SMTP_USER and SMTP_PASS in environment variables, or reset using a Recovery Key.',
        });
        return true;
      }

      if (!canPersistCredentials()) {
        throw createMissingStorageError(
          'Cannot save reset password because persistent storage is not configured. Set GITHUB_TOKEN and ADMIN_SESSION_SECRET in Vercel Environment Variables.',
        );
      }

      const now = Date.now();
      const remainingCooldownMs =
        lastResetEmailSentAt + RESET_EMAIL_COOLDOWN_MS - now;
      if (remainingCooldownMs > 0) {
        const waitSeconds = Math.ceil(remainingCooldownMs / 1000);
        sendJson(res, 429, {
          ok: false,
          error: `Please wait ${waitSeconds}s before requesting another reset code.`,
        });
        return true;
      }

      const code = String(crypto.randomInt(100000, 1000000));
      const salt = crypto.randomBytes(16).toString('hex');
      const authFingerprint = await getCurrentAuthFingerprint();
      const challengeToken = await signHmacPayload({
        purpose: 'password-reset',
        salt,
        codeHash: sha256Hex(`${code}:${salt}`),
        authFingerprint,
        expiresAt: now + PASSWORD_RESET_TTL_MS,
      });

      const recipient = getRecoveryEmail();
      await deliverPasswordResetEmail({
        code,
        recipient,
        expiresMinutes: Math.round(PASSWORD_RESET_TTL_MS / 60_000),
      });
      lastResetEmailSentAt = Date.now();

      sendJson(res, 200, {
        ok: true,
        challengeToken,
        expiresInMinutes: Math.round(PASSWORD_RESET_TTL_MS / 60_000),
        maskedEmail: maskEmailAddress(recipient),
      });
      return true;
    }

    if (pathname === '/api/auth/forgot-password/verify' && method === 'POST') {
      if (checkAuthLockout(res)) return true;

      const body = await readJsonBody(req);
      const methodType =
        body.method === 'recovery_key' ? 'recovery_key' : 'email';
      const newUsernameInput =
        typeof body.newUsername === 'string' ? body.newUsername.trim() : '';
      const newPassword =
        typeof body.newPassword === 'string' ? body.newPassword : '';
      const remember = Boolean(body.remember);

      if (newUsernameInput && newUsernameInput.length < 2) {
        sendJson(res, 400, {
          ok: false,
          error: 'Username must be at least 2 characters long.',
        });
        return true;
      }

      if (newPassword.length < 6) {
        sendJson(res, 400, {
          ok: false,
          error: 'New password must be at least 6 characters long.',
        });
        return true;
      }

      if (!canPersistCredentials()) {
        throw createMissingStorageError(
          'Cannot save reset password because persistent storage is not configured. Set GITHUB_TOKEN and ADMIN_SESSION_SECRET in Vercel Environment Variables.',
        );
      }

      if (methodType === 'recovery_key') {
        const configuredKey = getRecoveryKey();
        if (!configuredKey) {
          sendJson(res, 503, {
            ok: false,
            error:
              'ADMIN_RECOVERY_KEY is not configured on the server. Add it in Vercel Environment Variables or .env.local.',
          });
          return true;
        }
        const providedKey =
          typeof body.recoveryKey === 'string' ? body.recoveryKey.trim() : '';
        if (
          !providedKey ||
          !timingSafeEqualHex(
            sha256Hex(providedKey),
            sha256Hex(configuredKey),
          )
        ) {
          recordFailedAuthAttempt(res, 'Invalid recovery key');
          return true;
        }
      } else {
        const challengeToken =
          typeof body.challengeToken === 'string' ? body.challengeToken : '';
        const code = typeof body.code === 'string' ? body.code.trim() : '';
        const challenge = await verifyHmacPayload(challengeToken);

        if (
          !challenge ||
          challenge.purpose !== 'password-reset' ||
          typeof challenge.expiresAt !== 'number' ||
          typeof challenge.salt !== 'string' ||
          typeof challenge.codeHash !== 'string' ||
          typeof challenge.authFingerprint !== 'string'
        ) {
          sendJson(res, 400, {
            ok: false,
            error: 'Reset session is missing or invalid. Request a new code.',
          });
          return true;
        }

        if (challenge.expiresAt <= Date.now()) {
          sendJson(res, 400, {
            ok: false,
            error: 'Verification code has expired. Request a new code.',
          });
          return true;
        }

        const currentFingerprint = await getCurrentAuthFingerprint();
        if (challenge.authFingerprint !== currentFingerprint) {
          sendJson(res, 400, {
            ok: false,
            error:
              'This reset code has already been used or invalidated. Request a new code.',
          });
          return true;
        }

        const candidateHash = sha256Hex(`${code}:${challenge.salt}`);
        if (!code || !timingSafeEqualHex(candidateHash, challenge.codeHash)) {
          recordFailedAuthAttempt(res, 'Invalid verification code');
          return true;
        }
      }

      clearAuthAttempts();
      const targetUsername =
        newUsernameInput || (await getCurrentConfiguredUsername());
      const { salt, hash } = scryptHash(newPassword);
      await saveAuthRecord({
        username: targetUsername,
        salt,
        hash,
      });

      await issueAuthenticatedSession(res, req, {
        username: targetUsername,
        remember,
        customCredentials: true,
      });
      return true;
    }

    if (pathname === '/api/auth/change-credentials' && method === 'POST') {
      const session = await requireAuth(req, res);
      if (!session) return true;

      const body = await readJsonBody(req);
      const currentPassword =
        typeof body.currentPassword === 'string' ? body.currentPassword : '';
      const newUsername =
        typeof body.newUsername === 'string' ? body.newUsername.trim() : '';
      const newPassword =
        typeof body.newPassword === 'string' ? body.newPassword : '';

      const verifyCurrent = await verifyConfiguredCredentials(
        session.username,
        currentPassword,
      );
      if (!verifyCurrent.ok) {
        sendJson(res, 401, {
          ok: false,
          error: 'Current password is incorrect.',
        });
        return true;
      }

      if (newUsername.length < 2) {
        sendJson(res, 400, {
          ok: false,
          error: 'Username must be at least 2 characters long.',
        });
        return true;
      }

      if (newPassword.length < 6) {
        sendJson(res, 400, {
          ok: false,
          error: 'New password must be at least 6 characters long.',
        });
        return true;
      }

      const { salt, hash } = scryptHash(newPassword);
      await saveAuthRecord({
        username: newUsername,
        salt,
        hash,
      });

      await issueAuthenticatedSession(res, req, {
        username: newUsername,
        remember: session.remember,
        customCredentials: true,
      });
      return true;
    }

    if (pathname === '/api/auth/restore-defaults' && method === 'POST') {
      const session = await requireAuth(req, res);
      if (!session) return true;

      await deleteAuthRecord();

      const defaults = await getDefaultCredentialsConfig();
      await issueAuthenticatedSession(res, req, {
        username: defaults.username,
        remember: session.remember,
        customCredentials: false,
      });
      return true;
    }

    if (pathname === '/api/blogs' && method === 'POST') {
      const session = await requireAuth(req, res);
      if (!session) return true;

      const post = await readJsonBody(req);
      if (!post?.id || !post?.title) {
        sendJson(res, 400, { error: 'Blog post id and title are required.' });
        return true;
      }

      const result = await mutateDb(
        (db) => {
          if (db.blogPosts.some((item) => item.id === post.id)) {
            return { abort: true, conflict: true };
          }
          return {
            nextData: {
              ...db,
              blogPosts: [post, ...db.blogPosts],
            },
          };
        },
        `chore(cms): add blog post "${post.title}"`,
      );

      if (result.conflict) {
        sendJson(res, 409, {
          error: `A blog post with slug "${post.id}" already exists.`,
        });
        return true;
      }

      sendJson(res, 201, result.nextData);
      return true;
    }

    if (pathname.startsWith('/api/blogs/')) {
      const targetId = decodeURIComponent(pathname.slice('/api/blogs/'.length));

      if (method === 'PUT') {
        const session = await requireAuth(req, res);
        if (!session) return true;

        const updatedPost = await readJsonBody(req);
        const result = await mutateDb(
          (db) => {
            if (
              db.blogPosts.some(
                (item) => item.id === updatedPost.id && item.id !== targetId,
              )
            ) {
              return { abort: true, conflict: true };
            }
            return {
              nextData: {
                ...db,
                blogPosts: db.blogPosts.map((item) =>
                  item.id === targetId ? updatedPost : item,
                ),
              },
            };
          },
          `chore(cms): update blog post "${updatedPost.title || targetId}"`,
        );

        if (result.conflict) {
          sendJson(res, 409, {
            error: `A blog post with slug "${updatedPost.id}" already exists.`,
          });
          return true;
        }

        sendJson(res, 200, result.nextData);
        return true;
      }

      if (method === 'DELETE') {
        const session = await requireAuth(req, res);
        if (!session) return true;

        const result = await mutateDb(
          (db) => ({
            nextData: {
              ...db,
              blogPosts: db.blogPosts.filter((item) => item.id !== targetId),
            },
          }),
          `chore(cms): delete blog post "${targetId}"`,
        );

        sendJson(res, 200, result.nextData);
        return true;
      }
    }

    if (pathname === '/api/projects' && method === 'POST') {
      const session = await requireAuth(req, res);
      if (!session) return true;

      const project = await readJsonBody(req);
      if (!project?.id || !project?.title) {
        sendJson(res, 400, { error: 'Project id and title are required.' });
        return true;
      }

      const result = await mutateDb(
        (db) => {
          if (db.projects.some((item) => item.id === project.id)) {
            return { abort: true, conflict: true };
          }
          return {
            nextData: {
              ...db,
              projects: [...db.projects, project],
            },
          };
        },
        `chore(cms): add project "${project.title}"`,
      );

      if (result.conflict) {
        sendJson(res, 409, {
          error: `A project with slug "${project.id}" already exists.`,
        });
        return true;
      }

      sendJson(res, 201, result.nextData);
      return true;
    }

    if (pathname.startsWith('/api/projects/')) {
      const rest = pathname.slice('/api/projects/'.length);

      if (rest.endsWith('/move-up') && method === 'POST') {
        const session = await requireAuth(req, res);
        if (!session) return true;

        const targetId = decodeURIComponent(
          rest.slice(0, -'/move-up'.length),
        );
        const result = await mutateDb(
          (db) => {
            const idx = db.projects.findIndex((item) => item.id === targetId);
            if (idx <= 0) {
              return { abort: true, nextData: db };
            }
            const nextProjects = [...db.projects];
            [nextProjects[idx - 1], nextProjects[idx]] = [
              nextProjects[idx],
              nextProjects[idx - 1],
            ];
            return { nextData: { ...db, projects: nextProjects } };
          },
          `chore(cms): reorder project "${targetId}"`,
        );

        sendJson(res, 200, result.nextData);
        return true;
      }

      const targetId = decodeURIComponent(rest);

      if (method === 'PUT') {
        const session = await requireAuth(req, res);
        if (!session) return true;

        const updatedProject = await readJsonBody(req);
        const result = await mutateDb(
          (db) => {
            if (
              db.projects.some(
                (item) => item.id === updatedProject.id && item.id !== targetId,
              )
            ) {
              return { abort: true, conflict: true };
            }
            return {
              nextData: {
                ...db,
                projects: db.projects.map((item) =>
                  item.id === targetId ? updatedProject : item,
                ),
              },
            };
          },
          `chore(cms): update project "${updatedProject.title || targetId}"`,
        );

        if (result.conflict) {
          sendJson(res, 409, {
            error: `A project with slug "${updatedProject.id}" already exists.`,
          });
          return true;
        }

        sendJson(res, 200, result.nextData);
        return true;
      }

      if (method === 'DELETE') {
        const session = await requireAuth(req, res);
        if (!session) return true;

        const result = await mutateDb(
          (db) => {
            if (db.projects.length <= 1) {
              return { abort: true, nextData: db };
            }
            return {
              nextData: {
                ...db,
                projects: db.projects.filter((item) => item.id !== targetId),
              },
            };
          },
          `chore(cms): delete project "${targetId}"`,
        );

        sendJson(res, 200, result.nextData);
        return true;
      }
    }

    if (pathname.startsWith('/api/')) {
      sendJson(res, 404, { error: 'API route not found.' });
      return true;
    }

    return false;
  } catch (err) {
    if (err instanceof StorageError) {
      sendJson(res, err.statusCode, { ok: false, error: err.message });
      return true;
    }
    if (err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE') {
      sendJson(res, 413, { error: 'Uploaded payload exceeds 10 MB limit.' });
      return true;
    }
    if (err instanceof Error && err.message === 'INVALID_JSON') {
      sendJson(res, 400, { error: 'Invalid JSON request body.' });
      return true;
    }
    sendJson(res, 500, { error: 'Internal server error.' });
    return true;
  }
}
