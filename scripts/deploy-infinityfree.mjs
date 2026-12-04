import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const BUNDLE_DIR = path.join(ROOT_DIR, 'dist-infinityfree');

for (const envName of ['.env', '.env.local']) {
  try {
    process.loadEnvFile?.(path.join(ROOT_DIR, envName));
  } catch {
    // Env file is optional
  }
}

async function collectFiles(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectFiles(fullPath)));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }
  return files;
}

function uploadWithCurl(localFile, remoteUrl, user, pass, useTls) {
  return new Promise((resolve, reject) => {
    const args = [
      '--silent',
      '--show-error',
      '--fail',
      '--ftp-create-dirs',
      ...(useTls ? ['--ftp-ssl'] : []),
      '--upload-file',
      localFile,
      '--config',
      '-',
      remoteUrl,
    ];

    const child = spawn('curl', args, { stdio: ['pipe', 'inherit', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', (chunk) => {
      stderr += String(chunk);
    });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(stderr.trim() || `curl exited with code ${code}`));
      }
    });

    const escapedUser = `${user}:${pass}`.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    child.stdin.write(`user = "${escapedUser}"\n`);
    child.stdin.end();
  });
}

async function main() {
  const host = process.env.INFINITYFREE_FTP_HOST?.trim() || 'ftpupload.net';
  const user = process.env.INFINITYFREE_FTP_USER?.trim() || '';
  const pass = process.env.INFINITYFREE_FTP_PASS?.trim() || '';
  const remoteDir = (process.env.INFINITYFREE_REMOTE_DIR?.trim() || '/htdocs').replace(/\/+$/, '');
  const useTls = process.env.INFINITYFREE_FTP_TLS?.trim() !== 'false';

  if (!user || !pass) {
    console.error(
      [
        'InfinityFree FTP credentials are not set.',
        'Add INFINITYFREE_FTP_USER and INFINITYFREE_FTP_PASS in .env.local (optional: INFINITYFREE_FTP_HOST=ftpupload.net, INFINITYFREE_REMOTE_DIR=/htdocs),',
        'or upload dist-infinityfree.zip directly via InfinityFree File Manager -> htdocs/ -> Upload and Unzip.',
      ].join('\n'),
    );
    process.exit(1);
  }

  const indexExists = await fs
    .stat(path.join(BUNDLE_DIR, 'index.html'))
    .then(() => true)
    .catch(() => false);
  if (!indexExists) {
    throw new Error('dist-infinityfree/index.html not found. Run "npm run build:infinityfree" first.');
  }

  const files = await collectFiles(BUNDLE_DIR);
  console.log(`Uploading ${files.length} files to ftp://${host}${remoteDir}/ ...`);

  for (let i = 0; i < files.length; i += 1) {
    const filePath = files[i];
    const relPosix = path.relative(BUNDLE_DIR, filePath).split(path.sep).join('/');
    const remoteUrl = `ftp://${host}${remoteDir}/${relPosix}`;
    await uploadWithCurl(filePath, remoteUrl, user, pass, useTls);
    console.log(`[${i + 1}/${files.length}] Uploaded ${relPosix}`);
  }

  console.log('InfinityFree upload complete.');
}

await main();
