import { useEffect, useState } from 'react';
import {
  loginAdmin,
  type AdminSession,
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

export default function AdminLoginView({
  className,
  onAuthenticated,
  onNavigatePage,
}: AdminLoginViewProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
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

  const handleSelectNav = (item: NavItem) => {
    handlePortfolioNav(item, {
      currentPage: 'admin',
      onNavigatePage,
    });
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (lockSeconds > 0 || isSubmitting) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const result = await loginAdmin(username, password, rememberMe);
      if (!result.ok || !result.session) {
        if (result.lockedSeconds) {
          setLockSeconds(result.lockedSeconds);
        }
        setError(result.error ?? 'Authentication failed.');
        return;
      }
      onAuthenticated(
        result.session,
        Boolean(result.customCredentials),
        result.storageInfo,
      );
    } catch {
      setError('Unable to reach backend authentication server.');
    } finally {
      setIsSubmitting(false);
    }
  };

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
              ADMIN LOGIN
            </h1>
          </div>

          <div className="w-full flex justify-center">
            <form
              onSubmit={handleSubmit}
              className={`${ADMIN_CARD_CLASS} max-w-[480px] flex flex-col gap-5 p-8 max-[640px]:p-6`}
            >
              <div className="flex flex-col gap-2 text-left">
                <span className="self-start bg-dark-blue text-neon-green border border-neon-green/30 rounded-full px-3 py-1 font-ui text-[12px] font-bold uppercase tracking-wider">
                  Protected Backend Panel
                </span>
                <h2 className="font-ui font-bold text-[28px] font-opsz-14 text-white">
                  Sign in to continue
                </h2>
                <p className="font-body text-[15px] text-grey leading-relaxed">
                  Enter your admin username and password to add blog posts or
                  update portfolio projects across all browsers and sessions.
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

              <label className={ADMIN_LABEL_CLASS}>
                <span>Password</span>
                <div className="relative flex items-center">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter admin password"
                    disabled={lockSeconds > 0}
                    className={`${ADMIN_INPUT_CLASS} pr-20`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 px-2.5 py-1 rounded-md bg-dark-blue font-ui text-[12px] font-bold text-neon-green hover:brightness-110"
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </label>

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
                      ? 'Verifying...'
                      : 'Sign In to Admin Panel'}
                </button>

                <button
                  type="button"
                  onClick={() => onNavigatePage?.('home')}
                  className="font-ui text-[14px] font-bold text-grey hover:text-neon-green transition-colors py-1"
                >
                  ← Back to Portfolio
                </button>
              </div>
            </form>
          </div>
        </section>

        <Footer onNavigatePage={onNavigatePage} />
      </main>
    </div>
  );
}
