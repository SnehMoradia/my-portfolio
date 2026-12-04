<?php
declare(strict_types=1);

/**
 * InfinityFree PHP 8 / 7.4+ API backend for Sneh Moradia's portfolio, blog,
 * contact inbox, and admin authentication (compatible with GET + POST method overrides).
 */

const DATA_DIR = __DIR__ . '/data';
const DEFAULT_DB_PATH = DATA_DIR . '/default-portfolio.json';
const DB_PATH = DATA_DIR . '/portfolio-db.json';
const AUTH_PATH = DATA_DIR . '/admin-auth.json';
const MESSAGES_PATH = DATA_DIR . '/messages.json';
const VISITORS_PATH = DATA_DIR . '/visitors.json';
const GA_CACHE_PATH = DATA_DIR . '/.ga-visitors-cache.json';
const SECRET_PATH = DATA_DIR . '/.session-secret';
const DEFAULT_GA_PROPERTY_ID = '553385716';
const DEFAULT_GA_METRIC = 'totalUsers';
const DEFAULT_GA_START_DATE = '2020-01-01';
const GA_ANALYTICS_SCOPE = 'https://www.googleapis.com/auth/analytics.readonly';
const GA_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GA_DATA_API_BASE = 'https://analyticsdata.googleapis.com/v1beta';
const ATTEMPTS_PATH = DATA_DIR . '/.auth-attempts.json';
const RESET_THROTTLE_PATH = DATA_DIR . '/.reset-throttle.json';

const DEFAULT_CONTACT_EMAIL = 'snehmoradia123@gmail.com';
const SESSION_COOKIE_NAME = 'sneh_admin_session';
const DEFAULT_USERNAME = 'sneh';
const DEFAULT_PASSWORD_SHA256 =
    '68b8cc2d0d9c3b11644a68e3fc1c0fd15affb7d484c49168cda1d0499043506c';

const MAX_BODY_BYTES = 10 * 1024 * 1024;
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 30000;
const SHORT_SESSION_MS = 8 * 60 * 60 * 1000;
const REMEMBER_SESSION_MS = 7 * 24 * 60 * 60 * 1000;
const PASSWORD_RESET_TTL_MS = 15 * 60 * 1000;
const RESET_EMAIL_COOLDOWN_MS = 30000;

/**
 * Loads optional configuration from api/config.php, .env files, and getenv().
 */
function loadConfigMap(): array
{
    static $cached = null;
    if ($cached !== null) {
        return $cached;
    }

    $config = [];
    $rootDir = dirname(__DIR__);
    foreach (['.env', '.env.local'] as $envFile) {
        $path = $rootDir . '/' . $envFile;
        if (!is_file($path)) {
            continue;
        }
        $lines = @file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        if (!is_array($lines)) {
            continue;
        }
        foreach ($lines as $line) {
            $trimmed = trim($line);
            if ($trimmed === '' || $trimmed[0] === '#') {
                continue;
            }
            $eqPos = strpos($trimmed, '=');
            if ($eqPos === false) {
                continue;
            }
            $key = trim(substr($trimmed, 0, $eqPos));
            $val = trim(substr($trimmed, $eqPos + 1));
            if (
                strlen($val) >= 2 &&
                (($val[0] === '"' && $val[strlen($val) - 1] === '"') ||
                    ($val[0] === "'" && $val[strlen($val) - 1] === "'"))
            ) {
                $val = substr($val, 1, -1);
            }
            if ($key !== '') {
                $config[$key] = $val;
            }
        }
    }

    $phpConfigPath = __DIR__ . '/config.php';
    if (is_file($phpConfigPath)) {
        $loaded = include $phpConfigPath;
        if (is_array($loaded)) {
            foreach ($loaded as $k => $v) {
                if (is_string($k) && (is_string($v) || is_int($v) || is_float($v))) {
                    $config[$k] = (string) $v;
                }
            }
        }
    }

    $cached = $config;
    return $cached;
}

function getConfigValue(string $key, string $default = ''): string
{
    $envVal = getenv($key);
    if (is_string($envVal) && trim($envVal) !== '') {
        return trim($envVal);
    }
    $map = loadConfigMap();
    if (isset($map[$key]) && trim($map[$key]) !== '') {
        return trim($map[$key]);
    }
    return $default;
}

function nowMs(): int
{
    return (int) floor(microtime(true) * 1000);
}

function ensureDataDir(): void
{
    if (!is_dir(DATA_DIR)) {
        @mkdir(DATA_DIR, 0755, true);
    }
}

function readJsonIfExists(string $filePath)
{
    if (!is_file($filePath)) {
        return null;
    }
    $raw = @file_get_contents($filePath);
    if (!is_string($raw) || $raw === '') {
        return null;
    }
    $decoded = json_decode($raw, true);
    return json_last_error() === JSON_ERROR_NONE ? $decoded : null;
}

function writeJsonLocked(string $filePath, $data): void
{
    ensureDataDir();
    $json = json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    if ($json === false) {
        throw new RuntimeException('Failed to encode JSON.');
    }

    $fp = @fopen($filePath, 'c+');
    if ($fp === false) {
        throw new RuntimeException('Unable to write storage file: ' . basename($filePath));
    }
    try {
        if (!flock($fp, LOCK_EX)) {
            throw new RuntimeException('Unable to acquire file lock.');
        }
        ftruncate($fp, 0);
        rewind($fp);
        fwrite($fp, $json . "\n");
        fflush($fp);
        flock($fp, LOCK_UN);
    } finally {
        fclose($fp);
    }
}

function withJsonFileMutation(string $filePath, callable $initialLoader, callable $mutator)
{
    ensureDataDir();
    $fp = @fopen($filePath, 'c+');
    if ($fp === false) {
        throw new RuntimeException('Unable to open storage file: ' . basename($filePath));
    }
    try {
        if (!flock($fp, LOCK_EX)) {
            throw new RuntimeException('Unable to acquire file lock.');
        }
        $stat = fstat($fp);
        $size = is_array($stat) ? (int) $stat['size'] : 0;
        $raw = $size > 0 ? stream_get_contents($fp) : '';
        $current = is_string($raw) && $raw !== '' ? json_decode($raw, true) : null;
        if (!is_array($current) || json_last_error() !== JSON_ERROR_NONE) {
            $current = $initialLoader();
        }

        $result = $mutator($current);
        if (empty($result['abort'])) {
            $encoded = json_encode(
                $result['nextData'],
                JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE
            );
            if ($encoded === false) {
                throw new RuntimeException('Failed to encode JSON.');
            }
            ftruncate($fp, 0);
            rewind($fp);
            fwrite($fp, $encoded . "\n");
            fflush($fp);
        }
        flock($fp, LOCK_UN);
        return $result;
    } finally {
        fclose($fp);
    }
}

function base64UrlEncode(string $data): string
{
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}

function base64UrlDecode(string $data): string
{
    $remainder = strlen($data) % 4;
    if ($remainder > 0) {
        $data .= str_repeat('=', 4 - $remainder);
    }
    $decoded = base64_decode(strtr($data, '-_', '+/'), true);
    return $decoded === false ? '' : $decoded;
}

function getSessionSecret(): string
{
    $envSecret = getConfigValue('ADMIN_SESSION_SECRET');
    if ($envSecret !== '') {
        return $envSecret;
    }

    if (is_file(SECRET_PATH)) {
        $existing = trim((string) @file_get_contents(SECRET_PATH));
        if (strlen($existing) >= 32) {
            return $existing;
        }
    }

    ensureDataDir();
    $created = bin2hex(random_bytes(32));
    @file_put_contents(SECRET_PATH, $created, LOCK_EX);
    return $created;
}

function signHmacPayload(array $payloadObj): string
{
    $secret = getSessionSecret();
    $json = json_encode($payloadObj, JSON_UNESCAPED_SLASHES);
    if ($json === false) {
        throw new RuntimeException('Unable to serialize token.');
    }
    $payload = base64UrlEncode($json);
    $sig = base64UrlEncode(hash_hmac('sha256', $payload, $secret, true));
    return $payload . '.' . $sig;
}

function verifyHmacPayload(?string $token): ?array
{
    if (!is_string($token) || strpos($token, '.') === false) {
        return null;
    }
    $parts = explode('.', $token, 2);
    if (count($parts) !== 2 || $parts[0] === '' || $parts[1] === '') {
        return null;
    }
    [$payload, $sig] = $parts;

    $secret = getSessionSecret();
    $expectedSig = base64UrlEncode(hash_hmac('sha256', $payload, $secret, true));
    if (!hash_equals($expectedSig, $sig)) {
        return null;
    }

    $decodedJson = base64UrlDecode($payload);
    if ($decodedJson === '') {
        return null;
    }
    $parsed = json_decode($decodedJson, true);
    return is_array($parsed) ? $parsed : null;
}

function getStorageInfo(): array
{
    return [
        'mode' => 'local',
        'label' => 'PHP JSON Storage (InfinityFree api/data)',
        'privatePersistenceReady' => true,
        'sessionSecretConfigured' => true,
    ];
}

function getDefaultCredentialsConfig(): array
{
    $username = getConfigValue('VITE_ADMIN_USERNAME', DEFAULT_USERNAME);
    $envHash = strtolower(getConfigValue('VITE_ADMIN_PASSWORD_HASH'));
    if ($envHash !== '') {
        return ['username' => $username, 'sha256' => $envHash];
    }
    $envPlain = getConfigValue('VITE_ADMIN_PASSWORD');
    if ($envPlain !== '') {
        return ['username' => $username, 'sha256' => hash('sha256', $envPlain)];
    }
    return ['username' => $username, 'sha256' => DEFAULT_PASSWORD_SHA256];
}

function loadAuthRecord(): ?array
{
    $stored = readJsonIfExists(AUTH_PATH);
    if (
        is_array($stored) &&
        !empty($stored['username']) &&
        !empty($stored['passwordHash'])
    ) {
        return $stored;
    }
    return null;
}

function saveAuthRecord(string $username, string $password): void
{
    $hash = password_hash($password, PASSWORD_DEFAULT);
    if (!is_string($hash) || $hash === '') {
        throw new RuntimeException('Failed to hash password.');
    }
    writeJsonLocked(AUTH_PATH, [
        'username' => $username,
        'passwordHash' => $hash,
        'updatedAt' => gmdate('c'),
    ]);
}

function deleteAuthRecord(): void
{
    if (is_file(AUTH_PATH)) {
        @unlink(AUTH_PATH);
    }
}

function verifyConfiguredCredentials(string $usernameInput, string $passwordInput): array
{
    $stored = loadAuthRecord();
    if ($stored !== null) {
        $userOk = strtolower(trim($usernameInput)) === strtolower((string) $stored['username']);
        $passOk = password_verify($passwordInput, (string) $stored['passwordHash']);
        return [
            'ok' => $userOk && $passOk,
            'username' => (string) $stored['username'],
            'isCustom' => true,
        ];
    }

    $defaults = getDefaultCredentialsConfig();
    $userOk = strtolower(trim($usernameInput)) === strtolower($defaults['username']);
    $inputSha = hash('sha256', $passwordInput);
    return [
        'ok' => $userOk && hash_equals($defaults['sha256'], $inputSha),
        'username' => $defaults['username'],
        'isCustom' => false,
    ];
}

function getCurrentAuthFingerprint(): string
{
    $stored = loadAuthRecord();
    if ($stored !== null) {
        return hash('sha256', 'custom:' . $stored['username'] . ':' . $stored['passwordHash']);
    }
    $defaults = getDefaultCredentialsConfig();
    return hash('sha256', 'default:' . $defaults['username'] . ':' . $defaults['sha256']);
}

function getCurrentConfiguredUsername(): string
{
    $stored = loadAuthRecord();
    if ($stored !== null) {
        return (string) $stored['username'];
    }
    $defaults = getDefaultCredentialsConfig();
    return $defaults['username'];
}

function getSessionFromRequest(): ?array
{
    $token = $_COOKIE[SESSION_COOKIE_NAME] ?? null;
    if (!is_string($token) || $token === '') {
        return null;
    }
    $parsed = verifyHmacPayload($token);
    if (
        is_array($parsed) &&
        !empty($parsed['username']) &&
        isset($parsed['expiresAt']) &&
        is_numeric($parsed['expiresAt']) &&
        (int) $parsed['expiresAt'] > nowMs()
    ) {
        return [
            'username' => (string) $parsed['username'],
            'expiresAt' => (int) $parsed['expiresAt'],
            'remember' => !empty($parsed['remember']),
        ];
    }
    return null;
}

function isHttpsRequest(): bool
{
    if (!empty($_SERVER['HTTP_X_FORWARDED_PROTO'])) {
        $proto = strtolower(trim(explode(',', (string) $_SERVER['HTTP_X_FORWARDED_PROTO'])[0]));
        return $proto === 'https';
    }
    $https = strtolower((string) ($_SERVER['HTTPS'] ?? ''));
    return $https !== '' && $https !== 'off';
}

function setSessionCookie(string $value, ?int $maxAgeSeconds): void
{
    $expires = '';
    if ($maxAgeSeconds !== null) {
        $expireTs = $maxAgeSeconds === 0 ? 1 : time() + $maxAgeSeconds;
        $expires = '; Expires=' . gmdate('D, d M Y H:i:s \G\M\T', $expireTs) . '; Max-Age=' . $maxAgeSeconds;
    }
    $secure = isHttpsRequest() ? '; Secure' : '';
    header(
        'Set-Cookie: ' .
            SESSION_COOKIE_NAME .
            '=' .
            rawurlencode($value) .
            '; Path=/' .
            $expires .
            '; HttpOnly; SameSite=Lax' .
            $secure,
        false
    );
}

function sendJson(int $statusCode, array $payload): void
{
    http_response_code($statusCode);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
}

function readJsonBody(): array
{
    $contentLength = isset($_SERVER['CONTENT_LENGTH']) ? (int) $_SERVER['CONTENT_LENGTH'] : 0;
    if ($contentLength > MAX_BODY_BYTES) {
        throw new RuntimeException('PAYLOAD_TOO_LARGE');
    }

    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    if (strlen($raw) > MAX_BODY_BYTES) {
        throw new RuntimeException('PAYLOAD_TOO_LARGE');
    }

    $decoded = json_decode($raw, true);
    if (!is_array($decoded) && json_last_error() !== JSON_ERROR_NONE) {
        throw new RuntimeException('INVALID_JSON');
    }
    return is_array($decoded) ? $decoded : [];
}

function requireAuth(): ?array
{
    $session = getSessionFromRequest();
    if ($session === null) {
        sendJson(401, ['error' => 'Authentication required. Please sign in.']);
        return null;
    }
    return $session;
}

function loadAttemptsState(): array
{
    $state = readJsonIfExists(ATTEMPTS_PATH);
    if (is_array($state)) {
        return [
            'count' => (int) ($state['count'] ?? 0),
            'lockedUntil' => (int) ($state['lockedUntil'] ?? 0),
        ];
    }
    return ['count' => 0, 'lockedUntil' => 0];
}

function checkAuthLockout(): bool
{
    $state = loadAttemptsState();
    $remainingMs = $state['lockedUntil'] - nowMs();
    if ($remainingMs > 0) {
        $secs = (int) ceil($remainingMs / 1000);
        sendJson(429, [
            'ok' => false,
            'lockedSeconds' => $secs,
            'error' => "Too many failed attempts. Try again in {$secs}s.",
        ]);
        return true;
    }
    return false;
}

function recordFailedAuthAttempt(string $failurePrefix): void
{
    $result = withJsonFileMutation(
        ATTEMPTS_PATH,
        static fn(): array => ['count' => 0, 'lockedUntil' => 0],
        static function (array $state): array {
            $count = (int) ($state['count'] ?? 0) + 1;
            if ($count >= MAX_FAILED_ATTEMPTS) {
                $lockedUntil = nowMs() + LOCKOUT_MS;
                return [
                    'nextData' => ['count' => 0, 'lockedUntil' => $lockedUntil],
                    'locked' => true,
                ];
            }
            return [
                'nextData' => ['count' => $count, 'lockedUntil' => 0],
                'locked' => false,
                'left' => MAX_FAILED_ATTEMPTS - $count,
            ];
        }
    );

    if (!empty($result['locked'])) {
        $secs = (int) ceil(LOCKOUT_MS / 1000);
        sendJson(429, [
            'ok' => false,
            'lockedSeconds' => $secs,
            'error' => "Too many failed attempts. Try again in {$secs}s.",
        ]);
        return;
    }

    $left = (int) $result['left'];
    $word = $left === 1 ? 'attempt' : 'attempts';
    sendJson(401, [
        'ok' => false,
        'error' => "{$failurePrefix} ({$left} {$word} remaining).",
    ]);
}

function clearAuthAttempts(): void
{
    writeJsonLocked(ATTEMPTS_PATH, ['count' => 0, 'lockedUntil' => 0]);
}

function issueAuthenticatedSession(string $username, bool $remember, bool $customCredentials): void
{
    $ttlMs = $remember ? REMEMBER_SESSION_MS : SHORT_SESSION_MS;
    $session = [
        'username' => $username,
        'expiresAt' => nowMs() + $ttlMs,
        'remember' => $remember,
    ];
    $token = signHmacPayload($session);
    setSessionCookie($token, $remember ? (int) floor($ttlMs / 1000) : null);
    sendJson(200, [
        'ok' => true,
        'customCredentials' => $customCredentials,
        'session' => [
            'username' => $session['username'],
            'expiresAt' => $session['expiresAt'],
        ],
        'storageInfo' => getStorageInfo(),
    ]);
}

function loadDefaultPortfolio(): array
{
    $defaults = readJsonIfExists(DEFAULT_DB_PATH);
    if (
        is_array($defaults) &&
        isset($defaults['projects']) &&
        is_array($defaults['projects']) &&
        isset($defaults['blogPosts']) &&
        is_array($defaults['blogPosts'])
    ) {
        return $defaults;
    }
    return ['projects' => [], 'blogPosts' => []];
}

function loadDb(): array
{
    $existing = readJsonIfExists(DB_PATH);
    if (
        is_array($existing) &&
        isset($existing['projects']) &&
        is_array($existing['projects']) &&
        isset($existing['blogPosts']) &&
        is_array($existing['blogPosts'])
    ) {
        return $existing;
    }
    $defaults = loadDefaultPortfolio();
    writeJsonLocked(DB_PATH, $defaults);
    return $defaults;
}

function mutateDb(callable $mutator): array
{
    return withJsonFileMutation(
        DB_PATH,
        static fn(): array => loadDefaultPortfolio(),
        static function (array $db) use ($mutator): array {
            if (!isset($db['projects']) || !is_array($db['projects']) || !isset($db['blogPosts']) || !is_array($db['blogPosts'])) {
                $db = loadDefaultPortfolio();
            }
            return $mutator($db);
        }
    );
}

function loadMessages(): array
{
    $existing = readJsonIfExists(MESSAGES_PATH);
    return is_array($existing) ? $existing : [];
}

function normalizeVisitorsState($raw): array
{
    $count = 0;
    $updatedAt = null;
    if (is_array($raw)) {
        $rawCount = $raw['count'] ?? 0;
        if (is_numeric($rawCount)) {
            $count = max(0, (int) floor((float) $rawCount));
        }
        if (isset($raw['updatedAt']) && is_string($raw['updatedAt']) && $raw['updatedAt'] !== '') {
            $updatedAt = $raw['updatedAt'];
        }
    }
    return [
        'count' => $count,
        'updatedAt' => $updatedAt,
    ];
}

function loadVisitors(): array
{
    return normalizeVisitorsState(readJsonIfExists(VISITORS_PATH));
}

function incrementVisitors(): array
{
    $res = withJsonFileMutation(
        VISITORS_PATH,
        static fn(): array => ['count' => 0, 'updatedAt' => null],
        static function (array $current): array {
            $normalized = normalizeVisitorsState($current);
            return [
                'nextData' => [
                    'count' => $normalized['count'] + 1,
                    'updatedAt' => gmdate('c'),
                ],
            ];
        }
    );
    return $res['nextData'];
}

function getContactRecipientEmail(): string
{
    return getConfigValue('CONTACT_TO_EMAIL', DEFAULT_CONTACT_EMAIL);
}

function getRecoveryEmail(): string
{
    return getConfigValue('ADMIN_RECOVERY_EMAIL', getContactRecipientEmail());
}

function getRecoveryKey(): string
{
    return getConfigValue('ADMIN_RECOVERY_KEY');
}

function maskEmailAddress(string $email): string
{
    $atPos = strpos($email, '@');
    if ($atPos === false || $atPos <= 0) {
        return '***';
    }
    $local = substr($email, 0, $atPos);
    $domain = substr($email, $atPos + 1);
    $visible = substr($local, 0, min(2, strlen($local)));
    return $visible . '***@' . $domain;
}

function getSmtpConfig(): ?array
{
    $user = getConfigValue('SMTP_USER', getConfigValue('GMAIL_USER'));
    $pass = getConfigValue('SMTP_PASS', getConfigValue('GMAIL_APP_PASSWORD'));
    if ($user === '' || $pass === '') {
        return null;
    }
    $host = getConfigValue('SMTP_HOST', 'smtp.gmail.com');
    $port = (int) getConfigValue('SMTP_PORT', '587');
    return [
        'host' => $host,
        'port' => $port,
        'user' => $user,
        'pass' => $pass,
    ];
}

function readSmtpResponse($fp): array
{
    $lines = [];
    $code = 0;
    while (!feof($fp)) {
        $line = fgets($fp, 2048);
        if ($line === false) {
            break;
        }
        $lines[] = rtrim($line, "\r\n");
        if (strlen($line) >= 3 && is_numeric(substr($line, 0, 3))) {
            $code = (int) substr($line, 0, 3);
            if (!isset($line[3]) || $line[3] === ' ') {
                break;
            }
        }
    }
    return ['code' => $code, 'text' => implode("\n", $lines)];
}

function sendSmtpCommand($fp, string $command, array $expectedCodes): array
{
    fwrite($fp, $command . "\r\n");
    $resp = readSmtpResponse($fp);
    if (!in_array($resp['code'], $expectedCodes, true)) {
        throw new RuntimeException('SMTP error (' . $resp['code'] . '): ' . $resp['text']);
    }
    return $resp;
}

function sanitizeHeaderValue(string $value): string
{
    return trim(str_replace(["\r", "\n"], ' ', $value));
}

function sendSmtpMail(array $smtp, array $mail): void
{
    $host = $smtp['host'];
    $port = (int) $smtp['port'];
    $transport = $port === 465 ? 'ssl://' : 'tcp://';
    $errno = 0;
    $errstr = '';

    $context = stream_context_create([
        'ssl' => [
            'verify_peer' => true,
            'verify_peer_name' => true,
            'allow_self_signed' => false,
        ],
    ]);

    $fp = @stream_socket_client(
        $transport . $host . ':' . $port,
        $errno,
        $errstr,
        15,
        STREAM_CLIENT_CONNECT,
        $context
    );
    if ($fp === false) {
        throw new RuntimeException("SMTP connection failed ({$errno}): {$errstr}");
    }

    stream_set_timeout($fp, 15);
    try {
        $greeting = readSmtpResponse($fp);
        if ($greeting['code'] !== 220) {
            throw new RuntimeException('Unexpected SMTP greeting: ' . $greeting['text']);
        }

        $ehloHost = sanitizeHeaderValue((string) ($_SERVER['HTTP_HOST'] ?? 'localhost')) ?: 'localhost';
        $ehloResp = sendSmtpCommand($fp, 'EHLO ' . $ehloHost, [250]);

        if ($port !== 465 && stripos($ehloResp['text'], 'STARTTLS') !== false) {
            sendSmtpCommand($fp, 'STARTTLS', [220]);
            $cryptoMethod = defined('STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT')
                ? (STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT)
                : STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT;
            if (!@stream_socket_enable_crypto($fp, true, $cryptoMethod)) {
                throw new RuntimeException('Failed to upgrade SMTP connection with STARTTLS.');
            }
            sendSmtpCommand($fp, 'EHLO ' . $ehloHost, [250]);
        }

        sendSmtpCommand($fp, 'AUTH LOGIN', [334]);
        sendSmtpCommand($fp, base64_encode($smtp['user']), [334]);
        sendSmtpCommand($fp, base64_encode($smtp['pass']), [235]);

        sendSmtpCommand($fp, 'MAIL FROM:<' . sanitizeHeaderValue($smtp['user']) . '>', [250]);
        sendSmtpCommand($fp, 'RCPT TO:<' . sanitizeHeaderValue($mail['to']) . '>', [250, 251]);
        sendSmtpCommand($fp, 'DATA', [354]);

        $boundary = 'b_' . bin2hex(random_bytes(12));
        $fromName = sanitizeHeaderValue((string) ($mail['fromName'] ?? 'Portfolio'));
        $subject = sanitizeHeaderValue((string) $mail['subject']);
        $headers = [
            'Date: ' . date('r'),
            'From: "' . addslashes($fromName) . '" <' . sanitizeHeaderValue($smtp['user']) . '>',
            'To: <' . sanitizeHeaderValue($mail['to']) . '>',
            'Subject: =?UTF-8?B?' . base64_encode($subject) . '?=',
            'MIME-Version: 1.0',
            'Content-Type: multipart/alternative; boundary="' . $boundary . '"',
        ];
        if (!empty($mail['replyToEmail'])) {
            $replyName = sanitizeHeaderValue((string) ($mail['replyToName'] ?? $mail['replyToEmail']));
            $headers[] = 'Reply-To: "' . addslashes($replyName) . '" <' . sanitizeHeaderValue((string) $mail['replyToEmail']) . '>';
        }

        $body = implode("\r\n", [
            '--' . $boundary,
            'Content-Type: text/plain; charset=UTF-8',
            'Content-Transfer-Encoding: base64',
            '',
            chunk_split(base64_encode((string) $mail['text'])),
            '--' . $boundary,
            'Content-Type: text/html; charset=UTF-8',
            'Content-Transfer-Encoding: base64',
            '',
            chunk_split(base64_encode((string) $mail['html'])),
            '--' . $boundary . '--',
        ]);

        $rawMessage = implode("\r\n", $headers) . "\r\n\r\n" . $body;
        // Dot-stuff leading dots per RFC 5321
        $stuffed = preg_replace('/^\./m', '..', $rawMessage);
        fwrite($fp, $stuffed . "\r\n.\r\n");

        $dataResp = readSmtpResponse($fp);
        if ($dataResp['code'] !== 250) {
            throw new RuntimeException('SMTP DATA rejected: ' . $dataResp['text']);
        }
        @fwrite($fp, "QUIT\r\n");
        @readSmtpResponse($fp);
    } finally {
        fclose($fp);
    }
}

function httpPostRequest(string $url, array $headers, string $body): array
{
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        if ($ch !== false) {
            curl_setopt_array($ch, [
                CURLOPT_POST => true,
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT => 12,
                CURLOPT_HTTPHEADER => $headers,
                CURLOPT_POSTFIELDS => $body,
            ]);
            $resBody = curl_exec($ch);
            $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
            if (is_resource($ch)) {
                curl_close($ch);
            }
            $ch = null;
            $decoded = is_string($resBody) ? json_decode($resBody, true) : null;
            return [
                'status' => $status,
                'data' => is_array($decoded) ? $decoded : null,
                'raw' => is_string($resBody) ? $resBody : '',
            ];
        }
    }

    $ctx = stream_context_create([
        'http' => [
            'method' => 'POST',
            'timeout' => 12,
            'header' => implode("\r\n", $headers) . "\r\n",
            'content' => $body,
            'ignore_errors' => true,
        ],
    ]);
    $fp = @fopen($url, 'rb', false, $ctx);
    if ($fp === false) {
        return ['status' => 0, 'data' => null, 'raw' => ''];
    }
    $meta = stream_get_meta_data($fp);
    $resBody = stream_get_contents($fp);
    fclose($fp);

    $status = 0;
    $wrapperData = $meta['wrapper_data'] ?? [];
    if (is_array($wrapperData)) {
        foreach ($wrapperData as $headerLine) {
            if (is_string($headerLine) && preg_match('/^HTTP\/\S+\s+(\d{3})/', $headerLine, $matches)) {
                $status = (int) $matches[1];
            }
        }
    }
    $decoded = is_string($resBody) ? json_decode($resBody, true) : null;
    return [
        'status' => $status,
        'data' => is_array($decoded) ? $decoded : null,
        'raw' => is_string($resBody) ? $resBody : '',
    ];
}

function postJsonHttp(string $url, array $payload, string $referer): ?array
{
    $jsonBody = json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    if ($jsonBody === false) {
        return null;
    }

    $resp = httpPostRequest(
        $url,
        [
            'Content-Type: application/json',
            'Accept: application/json',
            'Referer: ' . $referer,
        ],
        $jsonBody
    );
    if ($resp['status'] >= 200 && $resp['status'] < 300) {
        return $resp['data'];
    }
    return null;
}

function normalizePemKey(string $rawKey): string
{
    return trim(str_replace('\\n', "\n", $rawKey));
}

function parseServiceAccountCredentials(): array
{
    $rawJson = getConfigValue('GA_SERVICE_ACCOUNT_JSON');
    if ($rawJson !== '') {
        $jsonText = strpos($rawJson, '{') === 0 ? $rawJson : (string) base64_decode($rawJson, true);
        $parsed = $jsonText !== '' ? json_decode($jsonText, true) : null;
        if (is_array($parsed)) {
            $email = trim((string) ($parsed['client_email'] ?? ''));
            $key = normalizePemKey((string) ($parsed['private_key'] ?? ''));
            if ($email !== '' && $key !== '') {
                return ['clientEmail' => $email, 'privateKey' => $key];
            }
        }
    }

    $email = getConfigValue('GA_SERVICE_ACCOUNT_EMAIL', getConfigValue('GOOGLE_CLIENT_EMAIL'));
    $key = normalizePemKey(getConfigValue('GA_PRIVATE_KEY', getConfigValue('GOOGLE_PRIVATE_KEY')));
    return ['clientEmail' => $email, 'privateKey' => $key];
}

function httpGetJsonFollowRedirects(string $url, int $maxRedirects = 5): array
{
    $currentUrl = $url;
    for ($i = 0; $i <= $maxRedirects; $i++) {
        if (function_exists('curl_init')) {
            $ch = curl_init($currentUrl);
            if ($ch !== false) {
                curl_setopt_array($ch, [
                    CURLOPT_RETURNTRANSFER => true,
                    CURLOPT_HEADER => true,
                    CURLOPT_TIMEOUT => 12,
                    CURLOPT_HTTPHEADER => ['Accept: application/json'],
                ]);
                $rawResp = curl_exec($ch);
                $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
                $headerSize = (int) curl_getinfo($ch, CURLINFO_HEADER_SIZE);
                if (is_resource($ch)) {
                    curl_close($ch);
                }
                $ch = null;

                if (is_string($rawResp)) {
                    $rawHeaders = substr($rawResp, 0, $headerSize);
                    $resBody = substr($rawResp, $headerSize);
                    if ($status >= 300 && $status < 400 && preg_match('/^Location:\s*(.+)$/im', $rawHeaders, $m)) {
                        $nextUrl = trim($m[1]);
                        if ($nextUrl !== '') {
                            $currentUrl = $nextUrl;
                            continue;
                        }
                    }
                    $decoded = json_decode($resBody, true);
                    return [
                        'status' => $status,
                        'data' => is_array($decoded) ? $decoded : null,
                    ];
                }
                return ['status' => 0, 'data' => null];
            }
        }

        $ctx = stream_context_create([
            'http' => [
                'method' => 'GET',
                'timeout' => 12,
                'header' => "Accept: application/json\r\n",
                'ignore_errors' => true,
            ],
        ]);
        $fp = @fopen($currentUrl, 'rb', false, $ctx);
        if ($fp === false) {
            return ['status' => 0, 'data' => null];
        }
        $meta = stream_get_meta_data($fp);
        $resBody = stream_get_contents($fp);
        fclose($fp);

        $status = 0;
        $wrapperData = $meta['wrapper_data'] ?? [];
        if (is_array($wrapperData)) {
            foreach ($wrapperData as $headerLine) {
                if (is_string($headerLine) && preg_match('/^HTTP\/\S+\s+(\d{3})/', $headerLine, $matches)) {
                    $status = (int) $matches[1];
                }
            }
        }
        $decoded = is_string($resBody) ? json_decode($resBody, true) : null;
        return [
            'status' => $status,
            'data' => is_array($decoded) ? $decoded : null,
        ];
    }

    return ['status' => 0, 'data' => null];
}

function getGaConfig(): array
{
    $creds = parseServiceAccountCredentials();
    $appsScriptUrl = getConfigValue('GA_APPS_SCRIPT_URL');
    $propertyId = getConfigValue('GA_PROPERTY_ID', DEFAULT_GA_PROPERTY_ID);
    $metric = getConfigValue('GA_METRIC', DEFAULT_GA_METRIC);
    $startDate = getConfigValue('GA_START_DATE', DEFAULT_GA_START_DATE);
    $measurementId = getConfigValue('GA_MEASUREMENT_ID', getConfigValue('VITE_GA_MEASUREMENT_ID'));
    $rawTtl = (int) getConfigValue('GA_CACHE_TTL_SECONDS', '60');
    $cacheTtlSec = $rawTtl >= 5 ? $rawTtl : 60;
    $rawOffset = (int) getConfigValue('GA_BASELINE_OFFSET', '0');
    $baselineOffset = $rawOffset >= 0 ? $rawOffset : 0;

    return [
        'configured' => $appsScriptUrl !== '' || ($propertyId !== '' && $creds['clientEmail'] !== '' && $creds['privateKey'] !== ''),
        'appsScriptUrl' => $appsScriptUrl,
        'propertyId' => $propertyId,
        'metric' => $metric,
        'startDate' => $startDate,
        'measurementId' => $measurementId !== '' ? $measurementId : null,
        'cacheTtlSec' => $cacheTtlSec,
        'baselineOffset' => $baselineOffset,
        'clientEmail' => $creds['clientEmail'],
        'privateKey' => $creds['privateKey'],
    ];
}

function buildServiceAccountJwt(string $clientEmail, string $privateKey): string
{
    if (!function_exists('openssl_sign')) {
        throw new RuntimeException('OpenSSL extension is required for GA4 authentication.');
    }

    $now = time();
    $header = base64UrlEncode((string) json_encode(['alg' => 'RS256', 'typ' => 'JWT']));
    $claim = base64UrlEncode((string) json_encode([
        'iss' => $clientEmail,
        'scope' => GA_ANALYTICS_SCOPE,
        'aud' => GA_TOKEN_URL,
        'iat' => $now,
        'exp' => $now + 3600,
    ], JSON_UNESCAPED_SLASHES));

    $signingInput = $header . '.' . $claim;
    $pkey = @openssl_pkey_get_private($privateKey);
    if ($pkey === false) {
        throw new RuntimeException('Invalid GA_PRIVATE_KEY.');
    }

    $signature = '';
    if (!@openssl_sign($signingInput, $signature, $pkey, OPENSSL_ALGO_SHA256)) {
        throw new RuntimeException('Failed to sign Google OAuth JWT.');
    }
    return $signingInput . '.' . base64UrlEncode($signature);
}

function fetchGa4AccessToken(array $ga, array &$cache): string
{
    $tokenKey = $ga['propertyId'] . ':' . $ga['clientEmail'];
    $now = time();
    if (
        isset($cache['token'], $cache['tokenExpiresAt'], $cache['tokenKey']) &&
        $cache['tokenKey'] === $tokenKey &&
        (int) $cache['tokenExpiresAt'] > $now + 30
    ) {
        return (string) $cache['token'];
    }

    $assertion = buildServiceAccountJwt($ga['clientEmail'], $ga['privateKey']);
    $body = http_build_query([
        'grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        'assertion' => $assertion,
    ]);
    $resp = httpPostRequest(
        GA_TOKEN_URL,
        ['Content-Type: application/x-www-form-urlencoded', 'Accept: application/json'],
        $body
    );

    if ($resp['status'] < 200 || $resp['status'] >= 300 || empty($resp['data']['access_token'])) {
        $detail = (string) ($resp['data']['error_description'] ?? $resp['data']['error'] ?? ('HTTP ' . $resp['status']));
        throw new RuntimeException('Google OAuth error: ' . $detail);
    }

    $expiresIn = isset($resp['data']['expires_in']) ? (int) $resp['data']['expires_in'] : 3600;
    $cache['tokenKey'] = $tokenKey;
    $cache['token'] = (string) $resp['data']['access_token'];
    $cache['tokenExpiresAt'] = $now + ($expiresIn > 60 ? $expiresIn : 3600);
    return (string) $cache['token'];
}

function fetchGa4VisitorReport(array $ga, array &$cache): array
{
    if (!empty($ga['appsScriptUrl'])) {
        $resp = httpGetJsonFollowRedirects((string) $ga['appsScriptUrl']);
        if (
            $resp['status'] < 200 ||
            $resp['status'] >= 300 ||
            !isset($resp['data']['count']) ||
            !is_numeric($resp['data']['count'])
        ) {
            throw new RuntimeException('GA4 Apps Script error: HTTP ' . $resp['status']);
        }
        $parsed = max(0, (int) floor((float) $resp['data']['count']));
        $updatedAt = isset($resp['data']['updatedAt']) && is_string($resp['data']['updatedAt']) && $resp['data']['updatedAt'] !== ''
            ? $resp['data']['updatedAt']
            : gmdate('c');
        return [
            'count' => $parsed + $ga['baselineOffset'],
            'updatedAt' => $updatedAt,
        ];
    }

    $token = fetchGa4AccessToken($ga, $cache);
    $url = GA_DATA_API_BASE . '/properties/' . rawurlencode($ga['propertyId']) . ':runReport';
    $payload = json_encode([
        'dateRanges' => [['startDate' => $ga['startDate'], 'endDate' => 'today']],
        'metrics' => [['name' => $ga['metric']]],
    ]);
    if ($payload === false) {
        throw new RuntimeException('Failed to encode GA4 report query.');
    }

    $resp = httpPostRequest(
        $url,
        [
            'Authorization: Bearer ' . $token,
            'Content-Type: application/json',
            'Accept: application/json',
        ],
        $payload
    );

    if ($resp['status'] < 200 || $resp['status'] >= 300) {
        $detail = (string) ($resp['data']['error']['message'] ?? ('HTTP ' . $resp['status']));
        throw new RuntimeException('GA4 Data API error: ' . $detail);
    }

    $rawVal = $resp['data']['rows'][0]['metricValues'][0]['value']
        ?? $resp['data']['totals'][0]['metricValues'][0]['value']
        ?? '0';
    $parsed = is_numeric($rawVal) ? max(0, (int) floor((float) $rawVal)) : 0;

    return [
        'count' => $parsed + $ga['baselineOffset'],
        'updatedAt' => gmdate('c'),
    ];
}

function getGa4VisitorsCached(array $ga): ?array
{
    $reportKey = ($ga['appsScriptUrl'] ?? '') . '|' . $ga['propertyId'] . ':' . $ga['metric'] . ':' . $ga['startDate'] . ':' . $ga['baselineOffset'];
    $existing = readJsonIfExists(GA_CACHE_PATH);
    $now = time();

    if (
        is_array($existing) &&
        ($existing['reportKey'] ?? '') === $reportKey &&
        isset($existing['fetchedAt'], $existing['count']) &&
        ($now - (int) $existing['fetchedAt']) < $ga['cacheTtlSec']
    ) {
        return [
            'count' => max(0, (int) $existing['count']),
            'updatedAt' => isset($existing['updatedAt']) && is_string($existing['updatedAt']) ? $existing['updatedAt'] : null,
        ];
    }

    $res = withJsonFileMutation(
        GA_CACHE_PATH,
        static fn(): array => [],
        static function (array $cache) use ($ga, $reportKey): array {
            $nowInner = time();
            if (
                ($cache['reportKey'] ?? '') === $reportKey &&
                isset($cache['fetchedAt'], $cache['count']) &&
                ($nowInner - (int) $cache['fetchedAt']) < $ga['cacheTtlSec']
            ) {
                return [
                    'abort' => true,
                    'report' => [
                        'count' => max(0, (int) $cache['count']),
                        'updatedAt' => isset($cache['updatedAt']) && is_string($cache['updatedAt']) ? $cache['updatedAt'] : null,
                    ],
                ];
            }

            try {
                $report = fetchGa4VisitorReport($ga, $cache);
                $cache['reportKey'] = $reportKey;
                $cache['fetchedAt'] = $nowInner;
                $cache['count'] = $report['count'];
                $cache['updatedAt'] = $report['updatedAt'];
                return ['nextData' => $cache, 'report' => $report];
            } catch (Throwable $err) {
                if (isset($cache['count']) && ($cache['reportKey'] ?? '') === $reportKey) {
                    return [
                        'abort' => true,
                        'report' => [
                            'count' => max(0, (int) $cache['count']),
                            'updatedAt' => isset($cache['updatedAt']) && is_string($cache['updatedAt']) ? $cache['updatedAt'] : null,
                        ],
                    ];
                }
                return ['abort' => true, 'report' => null];
            }
        }
    );

    return $res['report'] ?? null;
}

function resolveVisitorsPayload(bool $shouldIncrement): array
{
    $ga = getGaConfig();
    if ($ga['configured']) {
        $report = getGa4VisitorsCached($ga);
        if (is_array($report)) {
            return [
                'count' => $report['count'],
                'updatedAt' => $report['updatedAt'],
                'source' => 'ga4',
                'measurementId' => $ga['measurementId'],
            ];
        }
    }

    $local = $shouldIncrement ? incrementVisitors() : loadVisitors();
    return [
        'count' => $local['count'],
        'updatedAt' => $local['updatedAt'],
        'source' => 'local',
        'measurementId' => $ga['measurementId'],
    ];
}

function deliverContactEmail(string $name, string $email, string $message, string $origin): array
{
    $recipient = getContactRecipientEmail();
    $smtp = getSmtpConfig();

    if ($smtp !== null) {
        $escapedName = htmlspecialchars($name, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
        $escapedEmail = htmlspecialchars($email, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
        $escapedMsg = htmlspecialchars($message, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');

        sendSmtpMail($smtp, [
            'fromName' => "{$name} via Portfolio",
            'to' => $recipient,
            'replyToName' => $name,
            'replyToEmail' => $email,
            'subject' => "Portfolio Contact from {$name}",
            'text' => "Name: {$name}\nEmail: {$email}\n\nMessage:\n{$message}",
            'html' => "<div style=\"font-family:sans-serif;line-height:1.6;color:#161b22;\">" .
                "<h2>New Portfolio Contact Message</h2>" .
                "<p><strong>Name:</strong> {$escapedName}</p>" .
                "<p><strong>Email:</strong> <a href=\"mailto:{$escapedEmail}\">{$escapedEmail}</a></p>" .
                "<hr style=\"border:none;border-top:1px solid #d0d7de;margin:16px 0;\" />" .
                "<p style=\"white-space:pre-wrap;\">{$escapedMsg}</p>" .
                "</div>",
        ]);

        return [
            'delivered' => true,
            'method' => 'smtp',
            'status' => 'sent',
            'note' => "Email delivered to {$recipient}.",
        ];
    }

    $relayData = postJsonHttp(
        'https://formsubmit.co/ajax/' . rawurlencode($recipient),
        [
            'name' => $name,
            'email' => $email,
            'message' => $message,
            '_replyto' => $email,
            '_subject' => "Portfolio Contact from {$name}",
            '_template' => 'table',
        ],
        $origin
    );
    if (is_array($relayData)) {
        $isOk = ($relayData['success'] ?? false) === true || ($relayData['success'] ?? '') === 'true';
        if ($isOk) {
            return [
                'delivered' => true,
                'method' => 'formsubmit',
                'status' => 'sent',
                'note' => "Email forwarded to {$recipient}.",
            ];
        }
        $relayMsg = strtolower((string) ($relayData['message'] ?? ''));
        if (strpos($relayMsg, 'activat') !== false) {
            return [
                'delivered' => false,
                'method' => 'formsubmit',
                'status' => 'pending_activation',
                'note' => "Message saved to your Admin Inbox. Check {$recipient} for FormSubmit's one-time activation email (or add SMTP_USER & SMTP_PASS in api/config.php).",
            ];
        }
    }

    return [
        'delivered' => false,
        'method' => 'inbox',
        'status' => 'saved_only',
        'note' => "Message saved to your Admin Inbox. Configure SMTP_USER & SMTP_PASS (port 587) in api/config.php for direct email delivery to {$recipient}.",
    ];
}

function getAiChatConfig(): ?array
{
    $geminiKey = getConfigValue('GEMINI_API_KEY');
    $openAiKey = getConfigValue('OPENAI_API_KEY');
    $model = getConfigValue('AI_CHAT_MODEL');
    if ($geminiKey !== '') {
        return [
            'provider' => 'gemini',
            'apiKey' => $geminiKey,
            'model' => $model !== '' ? $model : 'gemini-2.5-flash',
        ];
    }
    if ($openAiKey !== '') {
        return [
            'provider' => 'openai',
            'apiKey' => $openAiKey,
            'model' => $model !== '' ? $model : 'gpt-4o-mini',
        ];
    }
    return null;
}

function buildPortfolioChatSystemPrompt(array $db, $context): string
{
    $projects = isset($db['projects']) && is_array($db['projects']) ? array_slice($db['projects'], 0, 20) : [];
    $blogPosts = isset($db['blogPosts']) && is_array($db['blogPosts']) ? array_slice($db['blogPosts'], 0, 15) : [];

    $projectLines = [];
    foreach ($projects as $p) {
        if (!is_array($p)) {
            continue;
        }
        $tech = isset($p['technologies']) && is_array($p['technologies']) ? implode(', ', $p['technologies']) : '';
        $demo = !empty($p['demoUrl']) ? ' | Demo: ' . $p['demoUrl'] : '';
        $projectLines[] = '- ' . ($p['title'] ?? '') . ' (' . ($p['category'] ?? '') . ') [' . $tech . ']: ' . ($p['description'] ?? '') . ' (GitHub: ' . ($p['githubUrl'] ?? '') . $demo . ')';
    }

    $blogLines = [];
    foreach ($blogPosts as $b) {
        if (!is_array($b)) {
            continue;
        }
        $tags = isset($b['tags']) && is_array($b['tags']) ? implode(', ', $b['tags']) : '';
        $blogLines[] = '- ' . ($b['title'] ?? '') . ' (' . ($b['category'] ?? '') . ', ' . ($b['publishedAt'] ?? '') . '): ' . ($b['excerpt'] ?? '') . ' [' . $tags . ']';
    }

    $pageNote = '';
    if (is_array($context) && !empty($context['page']) && is_string($context['page'])) {
        $pageNote = 'Visitor is currently viewing page "' . $context['page'] . '"' .
            (!empty($context['itemId']) && is_string($context['itemId']) ? ' (item "' . $context['itemId'] . '")' : '') . '.';
    }

    $parts = [
        'You are the friendly portfolio assistant for Sneh Moradia.',
        'Sneh Moradia is a Frontend Developer & UI Architect (Software Engineer) at Acquaint Softtech in Ahmedabad, Gujarat, India.',
        'Core skills: React, TypeScript, Tailwind CSS, JavaScript, HTML5, CSS3, GSAP, Node.js, Express, PHP, WordPress, Material UI, Python, C++, Qt/QML, Figma, UI Architecture.',
        'Public contact email: ' . getContactRecipientEmail() . ' | GitHub: https://github.com/SnehMoradia | LinkedIn: https://www.linkedin.com/in/sneh-moradia-40a962268/',
        'Indicative project estimation benchmarks (always note estimates are indicative and confirmed after discovery): Landing Page $400-$850 (1-2 wks), Multi-page Portfolio/Business Site $800-$1,800 (2-4 wks), WordPress/PHP CMS $700-$1,600 (2-4 wks), React/SaaS Web App $1,800-$4,200 (4-8 wks), Full-Stack/E-Commerce $2,500-$6,000+ (6-10 wks), UI System/Tailwind Plugin $600-$1,500 (1.5-3 wks). Add-ons: Figma UI +$250-$550, GSAP motion +$200-$450, Auth/CMS +$350-$800, Backend API/DB +$450-$1,100, Payments +$300-$700, AI Chatbot +$350-$750.',
        '',
        'Portfolio Projects:',
        count($projectLines) > 0 ? implode("\n", $projectLines) : '(None)',
        '',
        'Blog Articles:',
        count($blogLines) > 0 ? implode("\n", $blogLines) : '(None)',
    ];
    if ($pageNote !== '') {
        $parts[] = '';
        $parts[] = $pageNote;
    }
    $parts[] = 'Guidelines: Answer concisely and clearly using **bold** sparingly for names. Only state facts grounded in the portfolio info above—never invent projects, employers, or private info. Keep replies under 140 words.';
    return implode("\n", $parts);
}

function requestAiChatReply(array $ai, string $message, $history, $context, array $db): ?array
{
    $systemPrompt = buildPortfolioChatSystemPrompt($db, $context);
    $safeHistory = [];
    if (is_array($history)) {
        foreach (array_slice($history, -8) as $item) {
            if (!is_array($item)) {
                continue;
            }
            $role = $item['role'] ?? '';
            $text = isset($item['text']) && is_string($item['text']) ? trim($item['text']) : '';
            if (($role === 'user' || $role === 'assistant') && $text !== '') {
                $safeHistory[] = ['role' => $role, 'text' => substr($text, 0, 1000)];
            }
        }
    }

    if ($ai['provider'] === 'gemini') {
        $url = 'https://generativelanguage.googleapis.com/v1beta/models/' . rawurlencode($ai['model']) . ':generateContent?key=' . rawurlencode($ai['apiKey']);
        $contents = [];
        foreach ($safeHistory as $h) {
            $contents[] = [
                'role' => $h['role'] === 'assistant' ? 'model' : 'user',
                'parts' => [['text' => $h['text']]],
            ];
        }
        $contents[] = ['role' => 'user', 'parts' => [['text' => $message]]];

        $payload = json_encode([
            'systemInstruction' => ['parts' => [['text' => $systemPrompt]]],
            'contents' => $contents,
            'generationConfig' => ['temperature' => 0.4, 'maxOutputTokens' => 450],
        ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        if ($payload === false) {
            return null;
        }
        $resp = httpPostRequest($url, ['Content-Type: application/json', 'Accept: application/json'], $payload);
        $text = $resp['data']['candidates'][0]['content']['parts'][0]['text'] ?? null;
        if ($resp['status'] >= 200 && $resp['status'] < 300 && is_string($text) && trim($text) !== '') {
            return ['provider' => 'gemini', 'reply' => trim($text)];
        }
        return null;
    }

    $openAiMessages = [['role' => 'system', 'content' => $systemPrompt]];
    foreach ($safeHistory as $h) {
        $openAiMessages[] = ['role' => $h['role'], 'content' => $h['text']];
    }
    $openAiMessages[] = ['role' => 'user', 'content' => $message];

    $payload = json_encode([
        'model' => $ai['model'],
        'temperature' => 0.4,
        'max_tokens' => 450,
        'messages' => $openAiMessages,
    ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    if ($payload === false) {
        return null;
    }
    $resp = httpPostRequest(
        'https://api.openai.com/v1/chat/completions',
        [
            'Authorization: Bearer ' . $ai['apiKey'],
            'Content-Type: application/json',
            'Accept: application/json',
        ],
        $payload
    );
    $text = $resp['data']['choices'][0]['message']['content'] ?? null;
    if ($resp['status'] >= 200 && $resp['status'] < 300 && is_string($text) && trim($text) !== '') {
        return ['provider' => 'openai', 'reply' => trim($text)];
    }
    return null;
}

function generateUuidV4(): string
{
    $bytes = random_bytes(16);
    $bytes[6] = chr((ord($bytes[6]) & 0x0f) | 0x40);
    $bytes[8] = chr((ord($bytes[8]) & 0x3f) | 0x80);
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($bytes), 4));
}

function resolveRequestMethod(): string
{
    $rawMethod = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
    if ($rawMethod === 'POST') {
        $override = $_GET['_method'] ?? ($_SERVER['HTTP_X_HTTP_METHOD_OVERRIDE'] ?? '');
        $upper = strtoupper(trim((string) $override));
        if ($upper === 'PUT' || $upper === 'DELETE') {
            return $upper;
        }
    }
    return $rawMethod;
}

function resolveApiPathname(): string
{
    $rawPath = (string) parse_url((string) ($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH);
    $apiPos = strpos($rawPath, '/api/');
    if ($apiPos !== false) {
        return substr($rawPath, $apiPos);
    }
    return $rawPath === '' ? '/' : $rawPath;
}

try {
    $pathname = resolveApiPathname();
    $method = resolveRequestMethod();

    if ($pathname === '/api/chat' && $method === 'POST') {
        $body = readJsonBody();
        $message = isset($body['message']) && is_string($body['message']) ? trim($body['message']) : '';
        if ($message === '') {
            sendJson(400, ['error' => 'Chat message is required.']);
            exit;
        }
        if (strlen($message) > 1500) {
            sendJson(400, ['error' => 'Chat message must be 1500 characters or less.']);
            exit;
        }

        $ai = getAiChatConfig();
        if ($ai === null) {
            sendJson(200, ['configured' => false]);
            exit;
        }

        $result = requestAiChatReply($ai, $message, $body['history'] ?? [], $body['context'] ?? [], loadDb());
        if ($result === null) {
            sendJson(200, ['configured' => false, 'fallback' => true]);
            exit;
        }

        sendJson(200, [
            'configured' => true,
            'provider' => $result['provider'],
            'reply' => $result['reply'],
        ]);
        exit;
    }

    if ($pathname === '/api/contact' && $method === 'POST') {
        $body = readJsonBody();
        $name = isset($body['name']) && is_string($body['name']) ? trim($body['name']) : '';
        $email = isset($body['email']) && is_string($body['email']) ? trim($body['email']) : '';
        $message = isset($body['message']) && is_string($body['message']) ? trim($body['message']) : '';

        if ($name === '' || $email === '' || $message === '') {
            sendJson(400, ['error' => 'Name, email, and message are all required.']);
            exit;
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            sendJson(400, ['error' => 'Please enter a valid email address.']);
            exit;
        }

        $recipient = getContactRecipientEmail();
        $proto = isHttpsRequest() ? 'https' : 'http';
        $origin = isset($_SERVER['HTTP_ORIGIN']) && is_string($_SERVER['HTTP_ORIGIN'])
            ? $_SERVER['HTTP_ORIGIN']
            : ($proto . '://' . ($_SERVER['HTTP_HOST'] ?? 'localhost') . '/');

        $delivery = deliverContactEmail($name, $email, $message, $origin);
        $entry = [
            'id' => generateUuidV4(),
            'name' => $name,
            'email' => $email,
            'message' => $message,
            'recipient' => $recipient,
            'createdAt' => gmdate('c'),
            'read' => false,
            'deliveryMethod' => $delivery['method'],
            'deliveryStatus' => $delivery['status'],
            'deliveryNote' => $delivery['note'],
        ];

        withJsonFileMutation(
            MESSAGES_PATH,
            static fn(): array => [],
            static function (array $existing) use ($entry): array {
                array_unshift($existing, $entry);
                return ['nextData' => $existing];
            }
        );

        sendJson(201, [
            'ok' => true,
            'id' => $entry['id'],
            'recipient' => $recipient,
            'delivered' => $delivery['delivered'],
            'deliveryMethod' => $delivery['method'],
            'deliveryStatus' => $delivery['status'],
            'note' => $delivery['note'],
        ]);
        exit;
    }

    if ($pathname === '/api/messages' && $method === 'GET') {
        if (requireAuth() === null) {
            exit;
        }
        sendJson(200, [
            'messages' => loadMessages(),
            'smtpConfigured' => getSmtpConfig() !== null,
            'recipientEmail' => getContactRecipientEmail(),
        ]);
        exit;
    }

    if (strpos($pathname, '/api/messages/') === 0) {
        $rest = substr($pathname, strlen('/api/messages/'));

        if (substr($rest, -5) === '/read' && $method === 'POST') {
            if (requireAuth() === null) {
                exit;
            }
            $targetId = rawurldecode(substr($rest, 0, -5));
            $res = withJsonFileMutation(
                MESSAGES_PATH,
                static fn(): array => [],
                static function (array $existing) use ($targetId): array {
                    $next = array_map(
                        static fn(array $m): array => ($m['id'] ?? '') === $targetId
                            ? array_merge($m, ['read' => true])
                            : $m,
                        $existing
                    );
                    return ['nextData' => $next];
                }
            );
            sendJson(200, ['messages' => $res['nextData']]);
            exit;
        }

        if ($method === 'DELETE') {
            if (requireAuth() === null) {
                exit;
            }
            $targetId = rawurldecode($rest);
            $res = withJsonFileMutation(
                MESSAGES_PATH,
                static fn(): array => [],
                static function (array $existing) use ($targetId): array {
                    $next = array_values(
                        array_filter(
                            $existing,
                            static fn(array $m): bool => ($m['id'] ?? '') !== $targetId
                        )
                    );
                    return ['nextData' => $next];
                }
            );
            sendJson(200, ['messages' => $res['nextData']]);
            exit;
        }
    }

    if ($pathname === '/api/portfolio' && $method === 'GET') {
        sendJson(200, loadDb());
        exit;
    }

    if ($pathname === '/api/visitors' && $method === 'GET') {
        sendJson(200, resolveVisitorsPayload(false));
        exit;
    }

    if ($pathname === '/api/visitors' && $method === 'POST') {
        $next = resolveVisitorsPayload(true);
        sendJson(200, array_merge($next, ['counted' => true]));
        exit;
    }

    if ($pathname === '/api/portfolio/reset' && $method === 'POST') {
        if (requireAuth() === null) {
            exit;
        }
        $res = mutateDb(static fn(): array => ['nextData' => loadDefaultPortfolio()]);
        sendJson(200, $res['nextData']);
        exit;
    }

    if ($pathname === '/api/auth/session' && $method === 'GET') {
        $session = getSessionFromRequest();
        $customCreds = loadAuthRecord() !== null;
        if ($session === null) {
            sendJson(200, [
                'authenticated' => false,
                'customCredentials' => $customCreds,
            ]);
            exit;
        }
        sendJson(200, [
            'authenticated' => true,
            'customCredentials' => $customCreds,
            'session' => [
                'username' => $session['username'],
                'expiresAt' => $session['expiresAt'],
            ],
            'storageInfo' => getStorageInfo(),
        ]);
        exit;
    }

    if ($pathname === '/api/auth/recovery-status' && $method === 'GET') {
        sendJson(200, [
            'emailResetAvailable' => getSmtpConfig() !== null,
            'recoveryKeyAvailable' => getRecoveryKey() !== '',
            'persistenceReady' => true,
            'maskedEmail' => maskEmailAddress(getRecoveryEmail()),
        ]);
        exit;
    }

    if ($pathname === '/api/auth/login' && $method === 'POST') {
        if (checkAuthLockout()) {
            exit;
        }
        $body = readJsonBody();
        $username = isset($body['username']) && is_string($body['username']) ? $body['username'] : '';
        $password = isset($body['password']) && is_string($body['password']) ? $body['password'] : '';
        $remember = !empty($body['remember']);

        $check = verifyConfiguredCredentials($username, $password);
        if (!$check['ok']) {
            recordFailedAuthAttempt('Invalid username or password');
            exit;
        }

        clearAuthAttempts();
        issueAuthenticatedSession($check['username'], $remember, (bool) $check['isCustom']);
        exit;
    }

    if ($pathname === '/api/auth/logout' && $method === 'POST') {
        setSessionCookie('', 0);
        sendJson(200, ['ok' => true]);
        exit;
    }

    if ($pathname === '/api/auth/change-password' && $method === 'POST') {
        if (checkAuthLockout()) {
            exit;
        }
        $body = readJsonBody();
        $username = isset($body['username']) && is_string($body['username']) ? trim($body['username']) : '';
        $currentPassword = isset($body['currentPassword']) && is_string($body['currentPassword']) ? $body['currentPassword'] : '';
        $newUsernameInput = isset($body['newUsername']) && is_string($body['newUsername']) ? trim($body['newUsername']) : '';
        $newPassword = isset($body['newPassword']) && is_string($body['newPassword']) ? $body['newPassword'] : '';
        $remember = !empty($body['remember']);

        if ($username === '' || $currentPassword === '') {
            sendJson(400, ['ok' => false, 'error' => 'Current username and password are required.']);
            exit;
        }

        $verify = verifyConfiguredCredentials($username, $currentPassword);
        if (!$verify['ok']) {
            recordFailedAuthAttempt('Current username or password is incorrect');
            exit;
        }

        $resolvedUsername = $newUsernameInput !== '' ? $newUsernameInput : $verify['username'];
        if (strlen($resolvedUsername) < 2) {
            sendJson(400, ['ok' => false, 'error' => 'Username must be at least 2 characters long.']);
            exit;
        }
        if (strlen($newPassword) < 6) {
            sendJson(400, ['ok' => false, 'error' => 'New password must be at least 6 characters long.']);
            exit;
        }

        clearAuthAttempts();
        saveAuthRecord($resolvedUsername, $newPassword);
        issueAuthenticatedSession($resolvedUsername, $remember, true);
        exit;
    }

    if ($pathname === '/api/auth/forgot-password/request' && $method === 'POST') {
        $smtp = getSmtpConfig();
        if ($smtp === null) {
            sendJson(503, [
                'ok' => false,
                'error' => 'Gmail SMTP is not configured. Add SMTP_USER and SMTP_PASS (port 587) in api/config.php, or reset using a Recovery Key.',
            ]);
            exit;
        }

        $now = nowMs();
        $throttle = readJsonIfExists(RESET_THROTTLE_PATH);
        $lastSent = is_array($throttle) ? (int) ($throttle['lastSentAt'] ?? 0) : 0;
        $remainingMs = $lastSent + RESET_EMAIL_COOLDOWN_MS - $now;
        if ($remainingMs > 0) {
            $waitSeconds = (int) ceil($remainingMs / 1000);
            sendJson(429, [
                'ok' => false,
                'error' => "Please wait {$waitSeconds}s before requesting another reset code.",
            ]);
            exit;
        }

        $code = (string) random_int(100000, 999999);
        $salt = bin2hex(random_bytes(16));
        $challengeToken = signHmacPayload([
            'purpose' => 'password-reset',
            'salt' => $salt,
            'codeHash' => hash('sha256', $code . ':' . $salt),
            'authFingerprint' => getCurrentAuthFingerprint(),
            'expiresAt' => $now + PASSWORD_RESET_TTL_MS,
        ]);

        $recipient = getRecoveryEmail();
        $expiresMinutes = (int) round(PASSWORD_RESET_TTL_MS / 60000);
        $escapedCode = htmlspecialchars($code, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');

        sendSmtpMail($smtp, [
            'fromName' => 'Portfolio Admin Security',
            'to' => $recipient,
            'subject' => 'Admin Panel Password Reset Code',
            'text' => "Your Portfolio Admin password reset code is: {$code}\n\nThis code expires in {$expiresMinutes} minutes and can only be used once.",
            'html' => "<div style=\"font-family:sans-serif;line-height:1.6;color:#161b22;\">" .
                "<h2>Admin Password Reset Code</h2>" .
                "<p>Use the verification code below to reset your Portfolio Admin password:</p>" .
                "<p style=\"font-size:28px;font-weight:700;letter-spacing:6px;background:#0d1117;color:#d5ff3f;display:inline-block;padding:12px 20px;border-radius:8px;margin:8px 0;\">{$escapedCode}</p>" .
                "<p>This code expires in <strong>{$expiresMinutes} minutes</strong> and becomes invalid as soon as your password is updated.</p>" .
                "</div>",
        ]);

        writeJsonLocked(RESET_THROTTLE_PATH, ['lastSentAt' => nowMs()]);
        sendJson(200, [
            'ok' => true,
            'challengeToken' => $challengeToken,
            'expiresInMinutes' => $expiresMinutes,
            'maskedEmail' => maskEmailAddress($recipient),
        ]);
        exit;
    }

    if ($pathname === '/api/auth/forgot-password/verify' && $method === 'POST') {
        if (checkAuthLockout()) {
            exit;
        }
        $body = readJsonBody();
        $methodType = ($body['method'] ?? '') === 'recovery_key' ? 'recovery_key' : 'email';
        $newUsernameInput = isset($body['newUsername']) && is_string($body['newUsername']) ? trim($body['newUsername']) : '';
        $newPassword = isset($body['newPassword']) && is_string($body['newPassword']) ? $body['newPassword'] : '';
        $remember = !empty($body['remember']);

        if ($newUsernameInput !== '' && strlen($newUsernameInput) < 2) {
            sendJson(400, ['ok' => false, 'error' => 'Username must be at least 2 characters long.']);
            exit;
        }
        if (strlen($newPassword) < 6) {
            sendJson(400, ['ok' => false, 'error' => 'New password must be at least 6 characters long.']);
            exit;
        }

        if ($methodType === 'recovery_key') {
            $configuredKey = getRecoveryKey();
            if ($configuredKey === '') {
                sendJson(503, [
                    'ok' => false,
                    'error' => 'ADMIN_RECOVERY_KEY is not configured. Add it in api/config.php.',
                ]);
                exit;
            }
            $providedKey = isset($body['recoveryKey']) && is_string($body['recoveryKey']) ? trim($body['recoveryKey']) : '';
            if (
                $providedKey === '' ||
                !hash_equals(hash('sha256', $configuredKey), hash('sha256', $providedKey))
            ) {
                recordFailedAuthAttempt('Invalid recovery key');
                exit;
            }
        } else {
            $challengeToken = isset($body['challengeToken']) && is_string($body['challengeToken']) ? $body['challengeToken'] : '';
            $code = isset($body['code']) && is_string($body['code']) ? trim($body['code']) : '';
            $challenge = verifyHmacPayload($challengeToken);

            if (
                !is_array($challenge) ||
                ($challenge['purpose'] ?? '') !== 'password-reset' ||
                !isset($challenge['expiresAt'], $challenge['salt'], $challenge['codeHash'], $challenge['authFingerprint'])
            ) {
                sendJson(400, ['ok' => false, 'error' => 'Reset session is missing or invalid. Request a new code.']);
                exit;
            }
            if ((int) $challenge['expiresAt'] <= nowMs()) {
                sendJson(400, ['ok' => false, 'error' => 'Verification code has expired. Request a new code.']);
                exit;
            }
            if ((string) $challenge['authFingerprint'] !== getCurrentAuthFingerprint()) {
                sendJson(400, ['ok' => false, 'error' => 'This reset code has already been used or invalidated. Request a new code.']);
                exit;
            }
            $candidateHash = hash('sha256', $code . ':' . (string) $challenge['salt']);
            if ($code === '' || !hash_equals((string) $challenge['codeHash'], $candidateHash)) {
                recordFailedAuthAttempt('Invalid verification code');
                exit;
            }
        }

        clearAuthAttempts();
        $targetUsername = $newUsernameInput !== '' ? $newUsernameInput : getCurrentConfiguredUsername();
        saveAuthRecord($targetUsername, $newPassword);
        issueAuthenticatedSession($targetUsername, $remember, true);
        exit;
    }

    if ($pathname === '/api/auth/change-credentials' && $method === 'POST') {
        $session = requireAuth();
        if ($session === null) {
            exit;
        }
        $body = readJsonBody();
        $currentPassword = isset($body['currentPassword']) && is_string($body['currentPassword']) ? $body['currentPassword'] : '';
        $newUsername = isset($body['newUsername']) && is_string($body['newUsername']) ? trim($body['newUsername']) : '';
        $newPassword = isset($body['newPassword']) && is_string($body['newPassword']) ? $body['newPassword'] : '';

        $verifyCurrent = verifyConfiguredCredentials($session['username'], $currentPassword);
        if (!$verifyCurrent['ok']) {
            sendJson(401, ['ok' => false, 'error' => 'Current password is incorrect.']);
            exit;
        }
        if (strlen($newUsername) < 2) {
            sendJson(400, ['ok' => false, 'error' => 'Username must be at least 2 characters long.']);
            exit;
        }
        if (strlen($newPassword) < 6) {
            sendJson(400, ['ok' => false, 'error' => 'New password must be at least 6 characters long.']);
            exit;
        }

        saveAuthRecord($newUsername, $newPassword);
        issueAuthenticatedSession($newUsername, (bool) $session['remember'], true);
        exit;
    }

    if ($pathname === '/api/auth/restore-defaults' && $method === 'POST') {
        $session = requireAuth();
        if ($session === null) {
            exit;
        }
        deleteAuthRecord();
        $defaults = getDefaultCredentialsConfig();
        issueAuthenticatedSession($defaults['username'], (bool) $session['remember'], false);
        exit;
    }

    if ($pathname === '/api/blogs' && $method === 'POST') {
        if (requireAuth() === null) {
            exit;
        }
        $post = readJsonBody();
        if (empty($post['id']) || empty($post['title'])) {
            sendJson(400, ['error' => 'Blog post id and title are required.']);
            exit;
        }

        $res = mutateDb(static function (array $db) use ($post): array {
            foreach ($db['blogPosts'] as $item) {
                if (($item['id'] ?? '') === $post['id']) {
                    return ['abort' => true, 'conflict' => true];
                }
            }
            array_unshift($db['blogPosts'], $post);
            return ['nextData' => $db];
        });

        if (!empty($res['conflict'])) {
            sendJson(409, ['error' => 'A blog post with slug "' . $post['id'] . '" already exists.']);
            exit;
        }
        sendJson(201, $res['nextData']);
        exit;
    }

    if (strpos($pathname, '/api/blogs/') === 0) {
        $targetId = rawurldecode(substr($pathname, strlen('/api/blogs/')));

        if ($method === 'PUT') {
            if (requireAuth() === null) {
                exit;
            }
            $updatedPost = readJsonBody();
            $res = mutateDb(static function (array $db) use ($targetId, $updatedPost): array {
                foreach ($db['blogPosts'] as $item) {
                    if (($item['id'] ?? '') === ($updatedPost['id'] ?? '') && ($item['id'] ?? '') !== $targetId) {
                        return ['abort' => true, 'conflict' => true];
                    }
                }
                $db['blogPosts'] = array_map(
                    static fn(array $item): array => ($item['id'] ?? '') === $targetId ? $updatedPost : $item,
                    $db['blogPosts']
                );
                return ['nextData' => $db];
            });

            if (!empty($res['conflict'])) {
                sendJson(409, ['error' => 'A blog post with slug "' . ($updatedPost['id'] ?? '') . '" already exists.']);
                exit;
            }
            sendJson(200, $res['nextData']);
            exit;
        }

        if ($method === 'DELETE') {
            if (requireAuth() === null) {
                exit;
            }
            $res = mutateDb(static function (array $db) use ($targetId): array {
                $db['blogPosts'] = array_values(
                    array_filter(
                        $db['blogPosts'],
                        static fn(array $item): bool => ($item['id'] ?? '') !== $targetId
                    )
                );
                return ['nextData' => $db];
            });
            sendJson(200, $res['nextData']);
            exit;
        }
    }

    if ($pathname === '/api/projects' && $method === 'POST') {
        if (requireAuth() === null) {
            exit;
        }
        $project = readJsonBody();
        if (empty($project['id']) || empty($project['title'])) {
            sendJson(400, ['error' => 'Project id and title are required.']);
            exit;
        }

        $res = mutateDb(static function (array $db) use ($project): array {
            foreach ($db['projects'] as $item) {
                if (($item['id'] ?? '') === $project['id']) {
                    return ['abort' => true, 'conflict' => true];
                }
            }
            $db['projects'][] = $project;
            return ['nextData' => $db];
        });

        if (!empty($res['conflict'])) {
            sendJson(409, ['error' => 'A project with slug "' . $project['id'] . '" already exists.']);
            exit;
        }
        sendJson(201, $res['nextData']);
        exit;
    }

    if (strpos($pathname, '/api/projects/') === 0) {
        $rest = substr($pathname, strlen('/api/projects/'));

        if (substr($rest, -8) === '/move-up' && $method === 'POST') {
            if (requireAuth() === null) {
                exit;
            }
            $targetId = rawurldecode(substr($rest, 0, -8));
            $res = mutateDb(static function (array $db) use ($targetId): array {
                $projects = array_values($db['projects']);
                $idx = -1;
                foreach ($projects as $i => $item) {
                    if (($item['id'] ?? '') === $targetId) {
                        $idx = $i;
                        break;
                    }
                }
                if ($idx <= 0) {
                    return ['abort' => true, 'nextData' => $db];
                }
                [$projects[$idx - 1], $projects[$idx]] = [$projects[$idx], $projects[$idx - 1]];
                $db['projects'] = $projects;
                return ['nextData' => $db];
            });
            sendJson(200, $res['nextData']);
            exit;
        }

        $targetId = rawurldecode($rest);

        if ($method === 'PUT') {
            if (requireAuth() === null) {
                exit;
            }
            $updatedProject = readJsonBody();
            $res = mutateDb(static function (array $db) use ($targetId, $updatedProject): array {
                foreach ($db['projects'] as $item) {
                    if (($item['id'] ?? '') === ($updatedProject['id'] ?? '') && ($item['id'] ?? '') !== $targetId) {
                        return ['abort' => true, 'conflict' => true];
                    }
                }
                $db['projects'] = array_map(
                    static fn(array $item): array => ($item['id'] ?? '') === $targetId ? $updatedProject : $item,
                    $db['projects']
                );
                return ['nextData' => $db];
            });

            if (!empty($res['conflict'])) {
                sendJson(409, ['error' => 'A project with slug "' . ($updatedProject['id'] ?? '') . '" already exists.']);
                exit;
            }
            sendJson(200, $res['nextData']);
            exit;
        }

        if ($method === 'DELETE') {
            if (requireAuth() === null) {
                exit;
            }
            $res = mutateDb(static function (array $db) use ($targetId): array {
                if (count($db['projects']) <= 1) {
                    return ['abort' => true, 'nextData' => $db];
                }
                $db['projects'] = array_values(
                    array_filter(
                        $db['projects'],
                        static fn(array $item): bool => ($item['id'] ?? '') !== $targetId
                    )
                );
                return ['nextData' => $db];
            });
            sendJson(200, $res['nextData']);
            exit;
        }
    }

    if (strpos($pathname, '/api/') === 0) {
        sendJson(404, ['error' => 'API route not found.']);
        exit;
    }

    sendJson(404, ['error' => 'Not found.']);
} catch (RuntimeException $err) {
    if ($err->getMessage() === 'PAYLOAD_TOO_LARGE') {
        sendJson(413, ['error' => 'Uploaded payload exceeds 10 MB limit.']);
        exit;
    }
    if ($err->getMessage() === 'INVALID_JSON') {
        sendJson(400, ['error' => 'Invalid JSON request body.']);
        exit;
    }
    sendJson(500, ['error' => $err->getMessage() !== '' ? $err->getMessage() : 'Internal server error.']);
} catch (Throwable $err) {
    sendJson(500, ['error' => 'Internal server error.']);
}
