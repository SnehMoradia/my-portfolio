import { useState } from 'react';
import {
  resetAdminCredentials,
  updateAdminCredentials,
  type AdminSession,
  type StorageStatusInfo,
} from '../../data/adminAuth';
import {
  ADMIN_CARD_CLASS,
  ADMIN_INPUT_CLASS,
  ADMIN_LABEL_CLASS,
  ADMIN_PRIMARY_BTN_CLASS,
  ADMIN_SECONDARY_BTN_CLASS,
} from './adminClasses';

export interface SecurityAdminSectionProps {
  session: AdminSession;
  customCredentials: boolean;
  storageInfo?: StorageStatusInfo | null;
  onSessionUpdated: (
    session: AdminSession,
    customCredentials: boolean,
    storageInfo?: StorageStatusInfo,
  ) => void;
}

function getPasswordStrength(password: string): {
  label: string;
  colorClass: string;
} {
  if (!password) {
    return { label: '', colorClass: '' };
  }
  const score = [
    password.length >= 8,
    /[A-Z]/.test(password) && /[a-z]/.test(password),
    /\d/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ].filter(Boolean).length;

  if (password.length < 6 || score <= 1) {
    return { label: 'Weak', colorClass: 'text-[#ff7b72]' };
  }
  if (score <= 2) {
    return { label: 'Moderate', colorClass: 'text-[#f0c674]' };
  }
  return { label: 'Strong', colorClass: 'text-neon-green' };
}

export default function SecurityAdminSection({
  session,
  customCredentials,
  storageInfo,
  onSessionUpdated,
}: SecurityAdminSectionProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newUsername, setNewUsername] = useState(session.username);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const strength = getPasswordStrength(newPassword);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    if (newPassword !== confirmPassword) {
      setErrorMessage('New password and confirmation do not match.');
      return;
    }

    setIsSaving(true);
    try {
      const result = await updateAdminCredentials(
        currentPassword,
        newUsername,
        newPassword,
      );
      if (!result.ok || !result.session) {
        setErrorMessage(result.error ?? 'Failed to update credentials.');
        return;
      }
      onSessionUpdated(
        result.session,
        Boolean(result.customCredentials),
        result.storageInfo,
      );
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setStatusMessage(
        `Updated admin credentials for "${result.session.username}".`,
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleRestoreDefaults = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setIsSaving(true);
    try {
      const result = await resetAdminCredentials();
      if (!result.ok || !result.session) {
        setErrorMessage(result.error ?? 'Failed to restore defaults.');
        return;
      }
      onSessionUpdated(result.session, false, result.storageInfo);
      setNewUsername(result.session.username);
      setStatusMessage(
        `Restored configured default credentials (${result.session.username}).`,
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="w-full grid grid-cols-[1.2fr_1fr] gap-6 items-start max-[1080px]:grid-cols-1">
      <form
        onSubmit={handleSubmit}
        className={`${ADMIN_CARD_CLASS} flex flex-col gap-5`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <p className="font-ui text-[12px] font-bold uppercase tracking-wider text-neon-green">
              Access Control
            </p>
            <h2 className="font-ui font-bold text-[24px] font-opsz-14 text-white">
              Change Username &amp; Password
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setShowPasswords((prev) => !prev)}
            className={ADMIN_SECONDARY_BTN_CLASS}
          >
            {showPasswords ? 'Hide Passwords' : 'Show Passwords'}
          </button>
        </div>

        {statusMessage && (
          <div className="rounded-[10px] bg-neon-green/12 border border-neon-green/40 px-4 py-3 font-body text-[15px] text-neon-green font-semibold">
            {statusMessage}
          </div>
        )}

        {errorMessage && (
          <div className="rounded-[10px] bg-[#ff7b72]/12 border border-[#ff7b72]/40 px-4 py-3 font-body text-[15px] text-[#ff7b72]">
            {errorMessage}
          </div>
        )}

        <label className={ADMIN_LABEL_CLASS}>
          <span>Current Password *</span>
          <input
            type={showPasswords ? 'text' : 'password'}
            required
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Enter current password to confirm"
            className={ADMIN_INPUT_CLASS}
          />
        </label>

        <label className={ADMIN_LABEL_CLASS}>
          <span>Admin Username *</span>
          <input
            type="text"
            required
            autoComplete="username"
            value={newUsername}
            onChange={(e) => setNewUsername(e.target.value)}
            placeholder="sneh"
            className={ADMIN_INPUT_CLASS}
          />
        </label>

        <label className={ADMIN_LABEL_CLASS}>
          <div className="flex items-center justify-between gap-2">
            <span>New Password *</span>
            {strength.label && (
              <span className={`text-[12px] font-bold ${strength.colorClass}`}>
                Strength: {strength.label}
              </span>
            )}
          </div>
          <input
            type={showPasswords ? 'text' : 'password'}
            required
            minLength={6}
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="At least 6 characters"
            className={ADMIN_INPUT_CLASS}
          />
        </label>

        <label className={ADMIN_LABEL_CLASS}>
          <span>Confirm New Password *</span>
          <input
            type={showPasswords ? 'text' : 'password'}
            required
            minLength={6}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter new password"
            className={ADMIN_INPUT_CLASS}
          />
        </label>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-white/10">
          {customCredentials && (
            <button
              type="button"
              disabled={isSaving}
              onClick={handleRestoreDefaults}
              className={ADMIN_SECONDARY_BTN_CLASS}
            >
              Restore Default Login
            </button>
          )}
          <button
            type="submit"
            disabled={isSaving}
            className={ADMIN_PRIMARY_BTN_CLASS}
          >
            {isSaving ? 'Saving...' : 'Update Credentials'}
          </button>
        </div>
      </form>

      <div className={`${ADMIN_CARD_CLASS} flex flex-col gap-4 text-left`}>
        <h3 className="font-ui font-bold text-[20px] font-opsz-14 text-white">
          Backend Session Info
        </h3>

        <div className="rounded-[10px] bg-canvas border border-white/10 p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-ui text-[13px] font-bold text-grey">
              Signed In User
            </span>
            <span className="font-ui text-[14px] font-bold text-neon-green">
              {session.username}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="font-ui text-[13px] font-bold text-grey">
              Session Expires
            </span>
            <span className="font-body text-[14px] text-white">
              {new Date(session.expiresAt).toLocaleString()}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="font-ui text-[13px] font-bold text-grey">
              Credential Source
            </span>
            <span className="font-body text-[14px] text-white">
              {customCredentials
                ? storageInfo?.mode === 'github'
                  ? 'Encrypted GitHub Auth (scrypt)'
                  : 'Server Auth File (scrypt)'
                : 'Server Env / Default'}
            </span>
          </div>
          {storageInfo && (
            <div className="flex items-center justify-between gap-2">
              <span className="font-ui text-[13px] font-bold text-grey">
                Storage Backend
              </span>
              <span className="font-body text-[14px] text-white text-right">
                {storageInfo.label}
              </span>
            </div>
          )}
        </div>

        <p className="font-body text-[14px] leading-relaxed text-grey">
          Authentication runs on the Node/serverless backend using signed
          HttpOnly session cookies, salted `scrypt` password storage, and a
          30-second cooldown after 5 failed attempts. On Vercel, CMS edits and
          AES-256-GCM encrypted inbox/auth state persist via GitHub when
          configured.
        </p>

        <div className="rounded-[10px] bg-canvas border border-white/10 p-4 flex flex-col gap-2">
          <p className="font-ui text-[13px] font-bold text-white">
            Environment Variables
          </p>
          <pre className="font-mono text-[12px] text-neon-green whitespace-pre-wrap break-all m-0">
            {`VITE_ADMIN_USERNAME=sneh\nVITE_ADMIN_PASSWORD=your-password\nADMIN_SESSION_SECRET=random-64-char-hex\nGITHUB_TOKEN=github_pat_...\nGITHUB_BRANCH=cms-data`}
          </pre>
        </div>
      </div>
    </div>
  );
}
