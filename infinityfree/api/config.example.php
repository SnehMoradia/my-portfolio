<?php
/**
 * Optional InfinityFree configuration override.
 * Copy this file to "api/config.php" in your InfinityFree htdocs/api/ folder
 * and fill in your credentials and SMTP settings.
 * Direct HTTP access to config.php is blocked by .htaccess.
 */
return [
    // Admin login overrides (default username is "sneh")
    'VITE_ADMIN_USERNAME' => 'sneh',
    // Set either a plaintext password or a SHA-256 hex hash:
    // 'VITE_ADMIN_PASSWORD' => 'your-strong-password',
    // 'VITE_ADMIN_PASSWORD_HASH' => '68b8cc2d0d9c3b11644a68e3fc1c0fd15affb7d484c49168cda1d0499043506c',

    // Optional recovery passphrase for "Forgot password?" without SMTP email
    // 'ADMIN_RECOVERY_KEY' => 'your-secret-recovery-passphrase',

    // Optional override for session cookie HMAC secret (auto-generated in api/data/.session-secret if omitted)
    // 'ADMIN_SESSION_SECRET' => 'replace-with-64-char-hex-secret',

    // Contact & password-reset recipient email
    'CONTACT_TO_EMAIL' => 'snehmoradia123@gmail.com',
    // 'ADMIN_RECOVERY_EMAIL' => 'snehmoradia123@gmail.com',

    // Gmail SMTP settings for InfinityFree (port 587 STARTTLS is required on InfinityFree; port 465 is blocked)
    // Use a Google App Password: https://myaccount.google.com/apppasswords
    'SMTP_HOST' => 'smtp.gmail.com',
    'SMTP_PORT' => '587',
    // 'SMTP_USER' => 'snehmoradia123@gmail.com',
    // 'SMTP_PASS' => 'your-16-char-gmail-app-password',

    // Google Analytics 4 (Sneh Moradia Portfolio — Property ID 553385716)
    // Set GA_MEASUREMENT_ID (from analytics.google.com -> Admin -> Data Streams -> Web) for gtag.js tracking:
    // 'GA_MEASUREMENT_ID' => 'G-XXXXXXXXXX',
    // Option A (No Google Cloud Console): deploy a Google Apps Script Web App with AnalyticsData service:
    // 'GA_APPS_SCRIPT_URL' => 'https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec',
    // Option B (Direct GA4 Data API via Service Account):
    'GA_PROPERTY_ID' => '553385716',
    'GA_METRIC' => 'totalUsers',
    'GA_START_DATE' => '2020-01-01',
    'GA_CACHE_TTL_SECONDS' => '60',
    // 'GA_SERVICE_ACCOUNT_EMAIL' => 'analytics-reader@your-gcp-project.iam.gserviceaccount.com',
    // 'GA_PRIVATE_KEY' => "-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n",

    // Optional AI Chatbot LLM backend (works out-of-the-box without a key using the built-in portfolio assistant)
    // 'GEMINI_API_KEY' => '',
    // 'OPENAI_API_KEY' => '',
    // 'AI_CHAT_MODEL' => 'gemini-2.5-flash',
];
