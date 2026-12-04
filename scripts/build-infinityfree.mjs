import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const INFINITYFREE_SRC_DIR = path.join(ROOT_DIR, 'infinityfree');
const DEFAULT_PORTFOLIO_PATH = path.join(
  ROOT_DIR,
  'server',
  'data',
  'default-portfolio.json',
);
const OUT_DIR = path.join(ROOT_DIR, 'dist-infinityfree');
const ZIP_PATH = path.join(ROOT_DIR, 'dist-infinityfree.zip');

const MAX_GENERAL_FILE_BYTES = 10 * 1024 * 1024;
const MAX_SOURCE_FILE_BYTES = 1 * 1024 * 1024;
const MAX_HTACCESS_BYTES = 10 * 1024;

async function copyTextNormalizedLf(srcPath, destPath) {
  const raw = await fs.readFile(srcPath, 'utf8');
  const normalized = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  await fs.mkdir(path.dirname(destPath), { recursive: true });
  await fs.writeFile(destPath, normalized, 'utf8');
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

async function main() {
  const distExists = await fs
    .stat(path.join(DIST_DIR, 'index.html'))
    .then(() => true)
    .catch(() => false);
  if (!distExists) {
    throw new Error('dist/index.html not found. Run "npm run build" first.');
  }

  await fs.rm(OUT_DIR, { recursive: true, force: true });
  await fs.cp(DIST_DIR, OUT_DIR, { recursive: true });

  await fs.mkdir(path.join(OUT_DIR, 'api', 'data'), { recursive: true });
  await fs.copyFile(
    path.join(INFINITYFREE_SRC_DIR, 'api', 'index.php'),
    path.join(OUT_DIR, 'api', 'index.php'),
  );
  await fs.copyFile(
    path.join(INFINITYFREE_SRC_DIR, 'api', 'config.example.php'),
    path.join(OUT_DIR, 'api', 'config.example.php'),
  );
  await fs.copyFile(
    DEFAULT_PORTFOLIO_PATH,
    path.join(OUT_DIR, 'api', 'data', 'default-portfolio.json'),
  );

  await copyTextNormalizedLf(
    path.join(INFINITYFREE_SRC_DIR, '.htaccess'),
    path.join(OUT_DIR, '.htaccess'),
  );
  await copyTextNormalizedLf(
    path.join(INFINITYFREE_SRC_DIR, 'api', 'data', '.htaccess'),
    path.join(OUT_DIR, 'api', 'data', '.htaccess'),
  );

  const files = await collectFiles(OUT_DIR);
  let largest = { file: '', bytes: 0 };

  for (const filePath of files) {
    const stat = await fs.stat(filePath);
    const rel = path.relative(OUT_DIR, filePath);
    const ext = path.extname(filePath).toLowerCase();
    const base = path.basename(filePath);

    if (stat.size > largest.bytes) {
      largest = { file: rel, bytes: stat.size };
    }
    if (stat.size > MAX_GENERAL_FILE_BYTES) {
      throw new Error(
        `InfinityFree 10 MB limit exceeded: ${rel} (${stat.size} bytes)`,
      );
    }
    if ((ext === '.html' || ext === '.php') && stat.size > MAX_SOURCE_FILE_BYTES) {
      throw new Error(
        `InfinityFree 1 MB HTML/PHP limit exceeded: ${rel} (${stat.size} bytes)`,
      );
    }
    if (base === '.htaccess' && stat.size > MAX_HTACCESS_BYTES) {
      throw new Error(
        `InfinityFree 10 KB .htaccess limit exceeded: ${rel} (${stat.size} bytes)`,
      );
    }
  }

  console.log(
    `Built InfinityFree bundle in dist-infinityfree/ (${files.length} files, largest: ${largest.file} = ${(largest.bytes / 1024).toFixed(1)} KB)`,
  );

  await fs.rm(ZIP_PATH, { force: true });
  const topEntries = await fs.readdir(OUT_DIR);
  if (process.platform === 'win32') {
    await execFileAsync('tar', ['-a', '-c', '-C', OUT_DIR, '-f', ZIP_PATH, ...topEntries]);
  } else {
    try {
      await execFileAsync('zip', ['-rq', ZIP_PATH, ...topEntries], { cwd: OUT_DIR });
    } catch {
      await execFileAsync('tar', ['-a', '-c', '-C', OUT_DIR, '-f', ZIP_PATH, ...topEntries]);
    }
  }
  const zipStat = await fs.stat(ZIP_PATH);
  console.log(
    `Created upload-ready archive dist-infinityfree.zip (${(zipStat.size / 1024).toFixed(1)} KB)`,
  );
}

await main();
