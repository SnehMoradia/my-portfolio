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
const SECRET_PATH = path.join(DATA_DIR, '.session-secret');

const GITHUB_DB_PATH = 'server/data/portfolio-db.json';
const GITHUB_AUTH_PATH = 'server/data/admin-auth.enc.json';
const GITHUB_MESSAGES_PATH = 'server/data/messages.enc.json';

const DEFAULT_CONTACT_EMAIL = 'snehmoradia123@gmail.com';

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

export async function handlePortfolioApi(req, res) {
  const urlObj = new URL(req.url || '/', 'http://localhost');
  const pathname = urlObj.pathname;
  const method = (req.method || 'GET').toUpperCase();

  try {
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
