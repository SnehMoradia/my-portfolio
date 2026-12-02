import crypto from 'node:crypto';

const GITHUB_API_BASE = 'https://api.github.com';
const GITHUB_API_VERSION = '2022-11-28';
const MAX_WRITE_RETRIES = 3;

export class StorageError extends Error {
  /**
   * Represents a storage or persistence failure with an HTTP status code.
   */
  constructor(statusCode, message) {
    super(message);
    this.name = 'StorageError';
    this.statusCode = statusCode;
  }
}

export function isServerlessEnvironment() {
  return Boolean(
    process.env.VERCEL ||
      process.env.AWS_LAMBDA_FUNCTION_NAME ||
      process.env.NETLIFY,
  );
}

export function getEncryptionSecret() {
  return (
    process.env.GITHUB_DATA_ENCRYPTION_KEY?.trim() ||
    process.env.ADMIN_SESSION_SECRET?.trim() ||
    ''
  );
}

export function getGitHubConfig() {
  const token =
    process.env.GITHUB_TOKEN?.trim() || process.env.GH_TOKEN?.trim() || '';
  if (!token) return null;

  const rawRepo = process.env.GITHUB_REPO?.trim() || '';
  let ownerFromRepo = '';
  let repoFromSlash = '';
  if (rawRepo.includes('/')) {
    const parts = rawRepo.split('/').map((part) => part.trim());
    ownerFromRepo = parts[0] || '';
    repoFromSlash = parts[1] || '';
  }

  const owner =
    ownerFromRepo ||
    process.env.GITHUB_OWNER?.trim() ||
    process.env.VERCEL_GIT_REPO_OWNER?.trim() ||
    (process.env.VERCEL ? 'SnehMoradia' : '');

  const repo =
    repoFromSlash ||
    (!rawRepo.includes('/') ? rawRepo : '') ||
    process.env.VERCEL_GIT_REPO_SLUG?.trim() ||
    (process.env.VERCEL ? 'my-portfolio' : '');

  if (!owner || !repo) return null;

  const branch =
    process.env.GITHUB_BRANCH?.trim() ||
    process.env.GITHUB_DATA_BRANCH?.trim() ||
    'cms-data';

  const baseBranch =
    process.env.GITHUB_BASE_BRANCH?.trim() ||
    process.env.VERCEL_GIT_COMMIT_REF?.trim() ||
    'main';

  const skipCi = process.env.GITHUB_SKIP_CI !== 'false';

  return { token, owner, repo, branch, baseBranch, skipCi };
}

function githubHeaders(token, hasBody = false) {
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': GITHUB_API_VERSION,
    'User-Agent': 'sneh-portfolio-cms',
  };
  if (hasBody) {
    headers['Content-Type'] = 'application/json';
  }
  return headers;
}

function encodeRepoPath(repoPath) {
  return repoPath
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

async function parseGitHubErrorMessage(res) {
  const data = await res.json().catch(() => null);
  if (data && typeof data.message === 'string' && data.message.trim()) {
    return data.message.trim();
  }
  return `GitHub API returned HTTP ${res.status}.`;
}

function throwMappedGitHubError(status, detail) {
  if (status === 401 || status === 403) {
    throw new StorageError(
      502,
      `GitHub authentication or permission error (${status}): ${detail}. Ensure GITHUB_TOKEN has Contents read/write access.`,
    );
  }
  throw new StorageError(502, `GitHub storage error (${status}): ${detail}`);
}

async function fetchRepoBlobContent(config, sha) {
  const url = `${GITHUB_API_BASE}/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}/git/blobs/${encodeURIComponent(sha)}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: githubHeaders(config.token),
    cache: 'no-store',
  });
  if (!res.ok) {
    throwMappedGitHubError(res.status, await parseGitHubErrorMessage(res));
  }
  const blob = await res.json();
  if (typeof blob?.content !== 'string') {
    throw new StorageError(502, 'GitHub blob response was missing content.');
  }
  return Buffer.from(blob.content.replace(/\n/g, ''), 'base64').toString(
    'utf8',
  );
}

export async function readGitHubJson(config, repoPath, ref = config.branch) {
  const url = `${GITHUB_API_BASE}/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}/contents/${encodeRepoPath(repoPath)}?ref=${encodeURIComponent(ref)}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: githubHeaders(config.token),
    cache: 'no-store',
  });

  if (res.status === 404) {
    return null;
  }
  if (!res.ok) {
    throwMappedGitHubError(res.status, await parseGitHubErrorMessage(res));
  }

  const payload = await res.json();
  if (Array.isArray(payload) || !payload || typeof payload !== 'object') {
    throw new StorageError(
      502,
      `Expected file at "${repoPath}" in GitHub repository.`,
    );
  }

  let rawText = '';
  if (typeof payload.content === 'string' && payload.content.length > 0) {
    rawText = Buffer.from(
      payload.content.replace(/\n/g, ''),
      'base64',
    ).toString('utf8');
  } else if (typeof payload.sha === 'string' && payload.sha.length > 0) {
    rawText = await fetchRepoBlobContent(config, payload.sha);
  }

  try {
    return {
      sha: String(payload.sha || ''),
      data: JSON.parse(rawText),
    };
  } catch {
    throw new StorageError(
      502,
      `Stored file "${repoPath}" on GitHub contains invalid JSON.`,
    );
  }
}

async function getBranchHeadSha(config, branchName) {
  const url = `${GITHUB_API_BASE}/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}/git/ref/heads/${encodeRepoPath(branchName)}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: githubHeaders(config.token),
    cache: 'no-store',
  });
  if (res.status === 404) {
    return null;
  }
  if (!res.ok) {
    throwMappedGitHubError(res.status, await parseGitHubErrorMessage(res));
  }
  const refData = await res.json();
  return typeof refData?.object?.sha === 'string' ? refData.object.sha : null;
}

async function getDefaultRepoBranch(config) {
  const url = `${GITHUB_API_BASE}/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: githubHeaders(config.token),
    cache: 'no-store',
  });
  if (!res.ok) {
    throwMappedGitHubError(res.status, await parseGitHubErrorMessage(res));
  }
  const repoMeta = await res.json();
  return typeof repoMeta?.default_branch === 'string'
    ? repoMeta.default_branch
    : 'main';
}

async function ensureTargetBranch(config) {
  const existingSha = await getBranchHeadSha(config, config.branch);
  if (existingSha) return;

  let sourceSha = await getBranchHeadSha(config, config.baseBranch);
  if (!sourceSha) {
    const repoDefaultBranch = await getDefaultRepoBranch(config);
    sourceSha = await getBranchHeadSha(config, repoDefaultBranch);
  }
  if (!sourceSha) {
    throw new StorageError(
      502,
      `Unable to find base branch "${config.baseBranch}" to initialize "${config.branch}".`,
    );
  }

  const createRefUrl = `${GITHUB_API_BASE}/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}/git/refs`;
  const createRes = await fetch(createRefUrl, {
    method: 'POST',
    headers: githubHeaders(config.token, true),
    body: JSON.stringify({
      ref: `refs/heads/${config.branch}`,
      sha: sourceSha,
    }),
  });

  if (createRes.ok || createRes.status === 422) {
    return;
  }
  throwMappedGitHubError(
    createRes.status,
    await parseGitHubErrorMessage(createRes),
  );
}

function formatCommitMessage(config, message) {
  if (config.skipCi && !message.includes('[skip ci]')) {
    return `${message} [skip ci]`;
  }
  return message;
}

export async function writeGitHubJson(
  config,
  repoPath,
  data,
  commitMessage,
  expectedSha,
) {
  await ensureTargetBranch(config);

  const url = `${GITHUB_API_BASE}/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}/contents/${encodeRepoPath(repoPath)}`;
  const encodedContent = Buffer.from(
    `${JSON.stringify(data, null, 2)}\n`,
    'utf8',
  ).toString('base64');

  const body = {
    message: formatCommitMessage(config, commitMessage),
    content: encodedContent,
    branch: config.branch,
  };
  if (expectedSha) {
    body.sha = expectedSha;
  }

  const res = await fetch(url, {
    method: 'PUT',
    headers: githubHeaders(config.token, true),
    body: JSON.stringify(body),
  });

  if (res.status === 409 || res.status === 422) {
    return {
      conflict: true,
      status: res.status,
      detail: await parseGitHubErrorMessage(res),
    };
  }
  if (!res.ok) {
    throwMappedGitHubError(res.status, await parseGitHubErrorMessage(res));
  }

  return { conflict: false };
}

export async function mutateGitHubJson(
  config,
  repoPath,
  { initialValue, mutator, commitMessage },
) {
  let lastConflict = null;
  for (let attempt = 0; attempt < MAX_WRITE_RETRIES; attempt += 1) {
    const existing = await readGitHubJson(config, repoPath, config.branch);
    const currentData = existing
      ? existing.data
      : typeof initialValue === 'function'
        ? await initialValue()
        : initialValue;

    const mutation = await mutator(currentData);
    if (mutation?.abort) {
      return mutation;
    }

    const writeRes = await writeGitHubJson(
      config,
      repoPath,
      mutation.nextData,
      commitMessage,
      existing?.sha,
    );
    if (!writeRes.conflict) {
      return mutation;
    }
    lastConflict = writeRes;
  }

  if (lastConflict?.status === 422) {
    throw new StorageError(
      502,
      `GitHub storage rejected update (${lastConflict.detail}).`,
    );
  }
  throw new StorageError(
    409,
    'Concurrent update conflict while saving to GitHub. Please retry.',
  );
}

export async function deleteGitHubFile(config, repoPath, commitMessage) {
  for (let attempt = 0; attempt < MAX_WRITE_RETRIES; attempt += 1) {
    const existing = await readGitHubJson(config, repoPath, config.branch);
    if (!existing) return;

    const url = `${GITHUB_API_BASE}/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}/contents/${encodeRepoPath(repoPath)}`;
    const res = await fetch(url, {
      method: 'DELETE',
      headers: githubHeaders(config.token, true),
      body: JSON.stringify({
        message: formatCommitMessage(config, commitMessage),
        sha: existing.sha,
        branch: config.branch,
      }),
    });

    if (res.status === 404) return;
    if (res.status === 409 || res.status === 422) continue;
    if (!res.ok) {
      throwMappedGitHubError(res.status, await parseGitHubErrorMessage(res));
    }
    return;
  }

  throw new StorageError(
    409,
    'Concurrent update conflict while removing file on GitHub. Please retry.',
  );
}

function deriveEncryptionKey(secret, purpose) {
  return crypto
    .createHmac('sha256', secret)
    .update(`sneh-portfolio-github-v1:${purpose}`)
    .digest();
}

export function encryptJsonEnvelope(payload, secret, purpose) {
  const iv = crypto.randomBytes(12);
  const key = deriveEncryptionKey(secret, purpose);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(payload), 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return {
    v: 1,
    alg: 'aes-256-gcm',
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    data: encrypted.toString('base64'),
  };
}

export function decryptJsonEnvelope(envelope, secret, purpose) {
  if (
    !envelope ||
    typeof envelope !== 'object' ||
    envelope.v !== 1 ||
    envelope.alg !== 'aes-256-gcm' ||
    typeof envelope.iv !== 'string' ||
    typeof envelope.tag !== 'string' ||
    typeof envelope.data !== 'string'
  ) {
    throw new StorageError(
      500,
      `Encrypted GitHub data for "${purpose}" has an invalid format.`,
    );
  }

  try {
    const key = deriveEncryptionKey(secret, purpose);
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      key,
      Buffer.from(envelope.iv, 'base64'),
    );
    decipher.setAuthTag(Buffer.from(envelope.tag, 'base64'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(envelope.data, 'base64')),
      decipher.final(),
    ]).toString('utf8');
    return JSON.parse(decrypted);
  } catch {
    throw new StorageError(
      500,
      `Unable to decrypt "${purpose}" from GitHub. Verify ADMIN_SESSION_SECRET matches the secret used when it was saved.`,
    );
  }
}
