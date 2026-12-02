import { useEffect, useState } from 'react';
import {
  changePasswordWithCurrent,
  fetchRecoveryStatus,
  loginAdmin,
  requestPasswordResetCode,
  resetPasswordWithRecovery,
  type AdminSession,
  type AuthActionResult,
  type RecoveryStatusResponse,
  type StorageStatusInfo,
} from '../../data/adminAuth';
import type { NavItem, PageId } from '../../data/portfolio';
import Navbar from '../Navbar';
import Footer from '../Footer';
import { handlePortfolioNav } from '../navigation';
import {
  PAGE_SHELL_CLASS,
  PORTFOLIO_CONTAINER_CLASS,
  SUBPAGE_HEADER_CLASS,
  SUBPAGE_TITLE_CLASS,
} from '../uiClasses';
import {
  ADMIN_CARD_CLASS,
  ADMIN_INPUT_CLASS,
  ADMIN_LABEL_CLASS,
  ADMIN_PRIMARY_BTN_CLASS,
  ADMIN_SECONDARY_BTN_CLASS,
  getPasswordStrength,
} from './adminClasses';

export interface AdminLoginViewProps {
  className?: string;
  onAuthenticated: (
    session: AdminSession,
    customCredentials: boolean,
    storageInfo?: StorageStatusInfo,
  ) => void;
  onNavigatePage?: (
    page: PageId,
    sectionId?: string,
    itemId?: string,
  ) => void;
}

type AuthViewMode = 'login' | 'change' | 'forgot';
type RecoveryMethod = 'email' | 'recovery_key';

interface PasswordInputFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  autoComplete: string;
  disabled?: boolean;
  minLength?: number;
  required?: boolean;
  showStrength?: boolean;
}

function PasswordInputField({
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
  disabled,
  minLength,
  required = true,
  showStrength = false,
}: PasswordInputFieldProps) {
  const [visible, setVisible] = useState(false);
  const strength = showStrength ? getPasswordStrength(value) : null;

  return (
    <label className={ADMIN_LABEL_CLASS}>
      <div className="flex items-center justify-between gap-2">
        <span>{label}</span>
        {strength?.label && (
          <span className={`text-[12px] font-bold ${strength.colorClass}`}>
            Strength: {strength.label}
          </span>
        )}
      </div>
      <div className="relative flex items-center">
        <input
          type={visible ? 'text' : 'password'}
          required={required}
          minLength={minLength}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          className={`${ADMIN_INPUT_CLASS} pr-20`}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? `Hide ${label}` : `Show ${label}`}
          className="absolute right-2.5 px-2.5 py-1 rounded-md bg-dark-blue font-ui text-[12px] font-bold text-neon-green hover:brightness-110"
        >
          {visible ? 'Hide' : 'Show'}
        </button>
      </div>
    </label>
  );
}

const MODE_HEADER: Record<
  AuthViewMode,
  { pageTitle: string; badge: string; heading: string; subtitle: string }
> = {
  login: {
    pageTitle: 'ADMIN LOGIN',
    badge: 'Protected Backend Panel',
    heading: 'Sign in to continue',
    subtitle:
      'Enter your admin username and password to add blog posts or update portfolio projects across all browsers and sessions.',
  },
  change: {
    pageTitle: 'CHANGE PASSWORD',
    badge: 'Update Credentials',
    heading: 'Change admin password',
    subtitle:
      'Verify your current username and password to set a new admin password and sign straight into the panel.',
  },
  forgot: {
    pageTitle: 'FORGOT PASSWORD',
    badge: 'Account Recovery',
    heading: 'Reset your password',
    subtitle:
      'Verify ownership using a 6-digit email reset code or your server Recovery Key to set a new admin password.',
  },
};

export default function AdminLoginView({
  className,
  onAuthenticated,
  onNavigatePage,
}: AdminLoginViewProps) {
  const [mode, setMode] = useState<AuthViewMode>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [recoveryStatus, setRecoveryStatus] =
    useState<RecoveryStatusResponse | null>(null);
  const [loadingRecovery, setLoadingRecovery] = useState(false);
  const [recoveryMethod, setRecoveryMethod] = useState<RecoveryMethod>('email');
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [resetCode, setResetCode] = useState('');
  const [recoveryKey, setRecoveryKey] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [isSendingCode, setIsSendingCode] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lockSeconds, setLockSeconds] = useState<number>(0);

  useEffect(() => {
    if (lockSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setLockSeconds((prev) => {
        if (prev <= 1) {
          setError(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockSeconds]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const switchMode = (nextMode: AuthViewMode) => {
    setMode(nextMode);
    setError(null);
    setStatusMessage(null);
    setPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setResetCode('');
    setRecoveryKey('');

    if (nextMode === 'forgot') {
      setLoadingRecovery(true);
      void fetchRecoveryStatus()
        .then((status) => {
          setRecoveryStatus(status);
          if (status) {
            if (!status.emailResetAvailable && status.recoveryKeyAvailable) {
              setRecoveryMethod('recovery_key');
            } else {
              setRecoveryMethod('email');
            }
          }
        })
        .finally(() => setLoadingRecovery(false));
    }
  };

  const handleAuthSuccess = (result: AuthActionResult, fallbackError: string) => {
    if (!result.ok || !result.session) {
      if (result.lockedSeconds) {
        setLockSeconds(result.lockedSeconds);
      }
      setError(result.error ?? fallbackError);
      return;
    }
    onAuthenticated(
      result.session,
      Boolean(result.customCredentials),
      result.storageInfo,
    );
  };

  const handleSelectNav = (item: NavItem) => {
    handlePortfolioNav(item, {
      currentPage: 'admin',
      onNavigatePage,
    });
  };

  const handleLoginSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (lockSeconds > 0 || isSubmitting) return;

    setIsSubmitting(true);
    setError(null);
    setStatusMessage(null);

    try {
      const result = await loginAdmin(username, password, rememberMe);
      handleAuthSuccess(result, 'Authentication failed.');
    } catch {
      setError('Unable to reach backend authentication server.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChangePasswordSubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (lockSeconds > 0 || isSubmitting) return;

    setError(null);
    setStatusMessage(null);

    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await changePasswordWithCurrent({
        username,
        currentPassword: password,
        newUsername: newUsername.trim() || undefined,
        newPassword,
        remember: rememberMe,
      });
      handleAuthSuccess(result, 'Failed to update password.');
    } catch {
      setError('Unable to reach backend authentication server.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendResetCode = async () => {
    if (isSendingCode || resendCooldown > 0) return;
    setError(null);
    setStatusMessage(null);
    setIsSendingCode(true);

    try {
      const res = await requestPasswordResetCode();
      if (!res.ok || !res.challengeToken) {
        setError(res.error ?? 'Unable to send reset verification code.');
        return;
      }
      setChallengeToken(res.challengeToken);
      setResendCooldown(30);
      setStatusMessage(
        `Sent a 6-digit verification code to ${res.maskedEmail || 'your admin email'} (valid for ${res.expiresInMinutes ?? 15} minutes).`,
      );
    } catch {
      setError('Unable to reach backend authentication server.');
    } finally {
      setIsSendingCode(false);
    }
  };

  const handleForgotSubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (lockSeconds > 0 || isSubmitting) return;

    setError(null);
    setStatusMessage(null);

    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    if (recoveryMethod === 'email' && !challengeToken) {
      setError('Request a 6-digit reset code first.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await resetPasswordWithRecovery({
        method: recoveryMethod,
        challengeToken: challengeToken ?? undefined,
        code: resetCode,
        recoveryKey,
        newUsername: newUsername.trim() || undefined,
        newPassword,
        remember: rememberMe,
      });
      handleAuthSuccess(result, 'Unable to reset password.');
    } catch {
      setError('Unable to reach backend authentication server.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const header = MODE_HEADER[mode];

  return (
    <div className={className ? `${PAGE_SHELL_CLASS} ${className}` : PAGE_SHELL_CLASS}>
      <Navbar activeNav="home" onSelectNav={handleSelectNav} />

      <main className={`${PORTFOLIO_CONTAINER_CLASS} flex flex-col items-center gap-[30px]`}>
        <section
          className="w-full flex flex-col items-center gap-[30px]"
          aria-labelledby="admin-login-title"
        >
          <div className={SUBPAGE_HEADER_CLASS}>
            <h1 className={SUBPAGE_TITLE_CLASS} id="admin-login-title">
              {header.pageTitle}
            </h1>
          </div>

          <div className="w-full flex justify-center">
            {mode === 'login' && (
              <form
                onSubmit={handleLoginSubmit}
                className={`${ADMIN_CARD_CLASS} max-w-[480px] flex flex-col gap-5 p-8 max-[640px]:p-6`}
              >
                <div className="flex flex-col gap-2 text-left">
                  <span className="self-start bg-dark-blue text-neon-green border border-neon-green/30 rounded-full px-3 py-1 font-ui text-[12px] font-bold uppercase tracking-wider">
                    {header.badge}
                  </span>
                  <h2 className="font-ui font-bold text-[28px] font-opsz-14 text-white">
                    {header.heading}
                  </h2>
                  <p className="font-body text-[15px] text-grey leading-relaxed">
                    {header.subtitle}
                  </p>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="rounded-[10px] bg-[#ff7b72]/12 border border-[#ff7b72]/40 px-4 py-3 font-body text-[14px] text-[#ff7b72] text-left"
                  >
                    {lockSeconds > 0
                      ? `Too many failed attempts. Please wait ${lockSeconds}s before retrying.`
                      : error}
                  </div>
                )}

                <label className={ADMIN_LABEL_CLASS}>
                  <span>Username</span>
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter admin username"
                    disabled={lockSeconds > 0}
                    className={ADMIN_INPUT_CLASS}
                  />
                </label>

                <PasswordInputField
                  label="Password"
                  value={password}
                  onChange={setPassword}
                  placeholder="Enter admin password"
                  autoComplete="current-password"
                  disabled={lockSeconds > 0}
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2.5 font-body text-[14px] text-[#d0d7de] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 accent-[#d5ff3f] rounded cursor-pointer"
                    />
                    <span>Keep me signed in for 7 days</span>
                  </label>
                </div>

                <div className="flex flex-col gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={isSubmitting || lockSeconds > 0}
                    className={`${ADMIN_PRIMARY_BTN_CLASS} w-full py-3 text-[16px] disabled:opacity-50 disabled:cursor-not-allowed`}
                  >
                    {lockSeconds > 0
                      ? `Locked (${lockSeconds}s)`
                      : isSubmitting
                        ? 'Verifying...'
                        : 'Sign In to Admin Panel'}
                  </button>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => switchMode('change')}
                      className="font-ui text-[13px] font-bold text-white hover:text-neon-green transition-colors py-1"
                    >
                      Change password
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="font-ui text-[13px] font-bold text-neon-green hover:underline py-1"
                    >
                      Forgot password?
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onNavigatePage?.('home')}
                    className="font-ui text-[14px] font-bold text-grey hover:text-neon-green transition-colors py-1"
                  >
                    ← Back to Portfolio
                  </button>
                </div>
              </form>
            )}

            {mode === 'change' && (
              <form
                onSubmit={handleChangePasswordSubmit}
                className={`${ADMIN_CARD_CLASS} max-w-[480px] flex flex-col gap-5 p-8 max-[640px]:p-6`}
              >
                <div className="flex flex-col gap-2 text-left">
                  <span className="self-start bg-dark-blue text-neon-green border border-neon-green/30 rounded-full px-3 py-1 font-ui text-[12px] font-bold uppercase tracking-wider">
                    {header.badge}
                  </span>
                  <h2 className="font-ui font-bold text-[28px] font-opsz-14 text-white">
                    {header.heading}
                  </h2>
                  <p className="font-body text-[15px] text-grey leading-relaxed">
                    {header.subtitle}
                  </p>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="rounded-[10px] bg-[#ff7b72]/12 border border-[#ff7b72]/40 px-4 py-3 font-body text-[14px] text-[#ff7b72] text-left"
                  >
                    {lockSeconds > 0
                      ? `Too many failed attempts. Please wait ${lockSeconds}s before retrying.`
                      : error}
                  </div>
                )}

                <label className={ADMIN_LABEL_CLASS}>
                  <span>Current Username *</span>
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="sneh"
                    disabled={lockSeconds > 0}
                    className={ADMIN_INPUT_CLASS}
                  />
                </label>

                <PasswordInputField
                  label="Current Password *"
                  value={password}
                  onChange={setPassword}
                  placeholder="Enter current password"
                  autoComplete="current-password"
                  disabled={lockSeconds > 0}
                />

                <label className={ADMIN_LABEL_CLASS}>
                  <span>New Username (Optional)</span>
                  <input
                    type="text"
                    minLength={2}
                    autoComplete="username"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="Leave blank to keep current username"
                    disabled={lockSeconds > 0}
                    className={ADMIN_INPUT_CLASS}
                  />
                </label>

                <PasswordInputField
                  label="New Password *"
                  value={newPassword}
                  onChange={setNewPassword}
                  placeholder="At least 6 characters"
                  autoComplete="new-password"
                  minLength={6}
                  showStrength
                  disabled={lockSeconds > 0}
                />

                <PasswordInputField
                  label="Confirm New Password *"
                  value={confirmPassword}
                  onChange={setConfirmPassword}
                  placeholder="Re-enter new password"
                  autoComplete="new-password"
                  minLength={6}
                  disabled={lockSeconds > 0}
                />

                <label className="inline-flex items-center gap-2.5 font-body text-[14px] text-[#d0d7de] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 accent-[#d5ff3f] rounded cursor-pointer"
                  />
                  <span>Keep me signed in for 7 days</span>
                </label>

                <div className="flex flex-col gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={isSubmitting || lockSeconds > 0}
                    className={`${ADMIN_PRIMARY_BTN_CLASS} w-full py-3 text-[16px] disabled:opacity-50 disabled:cursor-not-allowed`}
                  >
                    {lockSeconds > 0
                      ? `Locked (${lockSeconds}s)`
                      : isSubmitting
                        ? 'Updating...'
                        : 'Update Password & Sign In'}
                  </button>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="font-ui text-[14px] font-bold text-grey hover:text-neon-green transition-colors py-1"
                    >
                      ← Back to Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="font-ui text-[13px] font-bold text-neon-green hover:underline py-1"
                    >
                      Forgot current password?
                    </button>
                  </div>
                </div>
              </form>
            )}

            {mode === 'forgot' && (
              <form
                onSubmit={handleForgotSubmit}
                className={`${ADMIN_CARD_CLASS} max-w-[520px] flex flex-col gap-5 p-8 max-[640px]:p-6`}
              >
                <div className="flex flex-col gap-2 text-left">
                  <span className="self-start bg-dark-blue text-neon-green border border-neon-green/30 rounded-full px-3 py-1 font-ui text-[12px] font-bold uppercase tracking-wider">
                    {header.badge}
                  </span>
                  <h2 className="font-ui font-bold text-[28px] font-opsz-14 text-white">
                    {header.heading}
                  </h2>
                  <p className="font-body text-[15px] text-grey leading-relaxed">
                    {header.subtitle}
                  </p>
                </div>

                <div
                  className="grid grid-cols-2 gap-2"
                  role="tablist"
                  aria-label="Password recovery methods"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={recoveryMethod === 'email'}
                    onClick={() => {
                      setRecoveryMethod('email');
                      setError(null);
                    }}
                    className={`rounded-[10px] px-3 py-2 font-ui text-[13px] font-bold transition-colors ${
                      recoveryMethod === 'email'
                        ? 'bg-neon-green text-black-blue'
                        : 'bg-dark-blue text-white border border-white/10 hover:text-neon-green'
                    }`}
                  >
                    Email Reset Code
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={recoveryMethod === 'recovery_key'}
                    onClick={() => {
                      setRecoveryMethod('recovery_key');
                      setError(null);
                    }}
                    className={`rounded-[10px] px-3 py-2 font-ui text-[13px] font-bold transition-colors ${
                      recoveryMethod === 'recovery_key'
                        ? 'bg-neon-green text-black-blue'
                        : 'bg-dark-blue text-white border border-white/10 hover:text-neon-green'
                    }`}
                  >
                    Recovery Key
                  </button>
                </div>

                {!loadingRecovery &&
                  recoveryStatus &&
                  !recoveryStatus.persistenceReady && (
                    <div
                      role="status"
                      className="rounded-[10px] bg-[#f0c674]/12 border border-[#f0c674]/40 px-4 py-3 font-body text-[13px] text-[#f0c674] text-left"
                    >
                      Saving a new password on Vercel requires{' '}
                      <code className="font-mono text-white">GITHUB_TOKEN</code>{' '}
                      and{' '}
                      <code className="font-mono text-white">
                        ADMIN_SESSION_SECRET
                      </code>{' '}
                      in Vercel Environment Variables (or set{' '}
                      <code className="font-mono text-white">
                        VITE_ADMIN_PASSWORD
                      </code>{' '}
                      directly and redeploy).
                    </div>
                  )}

                {statusMessage && (
                  <div className="rounded-[10px] bg-neon-green/12 border border-neon-green/40 px-4 py-3 font-body text-[14px] text-neon-green font-semibold text-left">
                    {statusMessage}
                  </div>
                )}

                {error && (
                  <div
                    role="alert"
                    className="rounded-[10px] bg-[#ff7b72]/12 border border-[#ff7b72]/40 px-4 py-3 font-body text-[14px] text-[#ff7b72] text-left"
                  >
                    {lockSeconds > 0
                      ? `Too many failed attempts. Please wait ${lockSeconds}s before retrying.`
                      : error}
                  </div>
                )}

                {recoveryMethod === 'email' ? (
                  <div className="flex flex-col gap-4">
                    <div className="rounded-[10px] bg-canvas border border-white/10 p-4 flex flex-col gap-3 text-left">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-body text-[14px] text-grey">
                          Admin Recovery Email:{' '}
                          <strong className="text-white">
                            {recoveryStatus?.maskedEmail ?? 'sn***@gmail.com'}
                          </strong>
                        </span>
                        <button
                          type="button"
                          disabled={
                            isSendingCode ||
                            resendCooldown > 0 ||
                            loadingRecovery
                          }
                          onClick={() => void handleSendResetCode()}
                          className={`${ADMIN_SECONDARY_BTN_CLASS} text-[13px] disabled:opacity-50`}
                        >
                          {isSendingCode
                            ? 'Sending...'
                            : resendCooldown > 0
                              ? `Resend (${resendCooldown}s)`
                              : challengeToken
                                ? 'Resend Reset Code'
                                : 'Send 6-Digit Reset Code'}
                        </button>
                      </div>

                      {!loadingRecovery &&
                        recoveryStatus &&
                        !recoveryStatus.emailResetAvailable && (
                          <p className="font-body text-[13px] text-[#f0c674] m-0">
                            Gmail SMTP (
                            <code className="font-mono text-white">
                              SMTP_USER
                            </code>{' '}
                            &amp;{' '}
                            <code className="font-mono text-white">
                              SMTP_PASS
                            </code>
                            ) is not configured yet. Add those in Vercel /{' '}
                            <code className="font-mono text-white">
                              .env.local
                            </code>{' '}
                            or switch to the <strong>Recovery Key</strong> tab.
                          </p>
                        )}
                    </div>

                    <label className={ADMIN_LABEL_CLASS}>
                      <span>6-Digit Verification Code *</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        value={resetCode}
                        onChange={(e) => setResetCode(e.target.value)}
                        placeholder="Enter 6-digit code from email"
                        disabled={lockSeconds > 0}
                        className={`${ADMIN_INPUT_CLASS} tracking-[0.25em] font-mono`}
                      />
                    </label>
                  </div>
                ) : (
                  <div className="flex flex-col gap-4">
                    {!loadingRecovery &&
                      recoveryStatus &&
                      !recoveryStatus.recoveryKeyAvailable && (
                        <div className="rounded-[10px] bg-canvas border border-white/10 p-4 font-body text-[13px] text-[#f0c674] text-left">
                          Set{' '}
                          <code className="font-mono text-white">
                            ADMIN_RECOVERY_KEY
                          </code>{' '}
                          in Vercel Environment Variables (or{' '}
                          <code className="font-mono text-white">
                            .env.local
                          </code>
                          ) to reset your password without SMTP email.
                        </div>
                      )}

                    <PasswordInputField
                      label="Server Recovery Key *"
                      value={recoveryKey}
                      onChange={setRecoveryKey}
                      placeholder="Enter ADMIN_RECOVERY_KEY value"
                      autoComplete="off"
                      disabled={lockSeconds > 0}
                    />
                  </div>
                )}

                <label className={ADMIN_LABEL_CLASS}>
                  <span>New Username (Optional)</span>
                  <input
                    type="text"
                    minLength={2}
                    autoComplete="username"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="Leave blank to keep existing username"
                    disabled={lockSeconds > 0}
                    className={ADMIN_INPUT_CLASS}
                  />
                </label>

                <PasswordInputField
                  label="New Password *"
                  value={newPassword}
                  onChange={setNewPassword}
                  placeholder="At least 6 characters"
                  autoComplete="new-password"
                  minLength={6}
                  showStrength
                  disabled={lockSeconds > 0}
                />

                <PasswordInputField
                  label="Confirm New Password *"
                  value={confirmPassword}
                  onChange={setConfirmPassword}
                  placeholder="Re-enter new password"
                  autoComplete="new-password"
                  minLength={6}
                  disabled={lockSeconds > 0}
                />

                <label className="inline-flex items-center gap-2.5 font-body text-[14px] text-[#d0d7de] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 accent-[#d5ff3f] rounded cursor-pointer"
                  />
                  <span>Keep me signed in for 7 days</span>
                </label>

                <div className="flex flex-col gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={isSubmitting || lockSeconds > 0}
                    className={`${ADMIN_PRIMARY_BTN_CLASS} w-full py-3 text-[16px] disabled:opacity-50 disabled:cursor-not-allowed`}
                  >
                    {lockSeconds > 0
                      ? `Locked (${lockSeconds}s)`
                      : isSubmitting
                        ? 'Resetting Password...'
                        : 'Reset Password & Sign In'}
                  </button>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="font-ui text-[14px] font-bold text-grey hover:text-neon-green transition-colors py-1"
                    >
                      ← Back to Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMode('change')}
                      className="font-ui text-[13px] font-bold text-white hover:text-neon-green transition-colors py-1"
                    >
                      Know current password? Change it
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </section>

        <Footer onNavigatePage={onNavigatePage} />
      </main>
    </div>
  );
}
