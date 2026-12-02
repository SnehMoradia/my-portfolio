import { useEffect, useState } from 'react';
import {
  fetchAdminSession,
  logoutAdmin,
  type AdminSession,
  type StorageStatusInfo,
} from '../data/adminAuth';
import {
  CONTACT_EMAIL,
  type BlogPostItem,
  type NavItem,
  type PageId,
  type ProjectItem,
} from '../data/portfolio';
import {
  apiDeleteMessage,
  apiFetchMessages,
  apiMarkMessageRead,
  UnauthorizedApiError,
  type ContactMessageItem,
} from '../data/portfolioStore';
import Navbar from './Navbar';
import Footer from './Footer';
import { handlePortfolioNav } from './navigation';
import AdminLoginView from './admin/AdminLoginView';
import BlogAdminSection from './admin/BlogAdminSection';
import ProjectAdminSection from './admin/ProjectAdminSection';
import MessagesAdminSection from './admin/MessagesAdminSection';
import SecurityAdminSection from './admin/SecurityAdminSection';
import { ADMIN_CARD_CLASS, ADMIN_SECONDARY_BTN_CLASS } from './admin/adminClasses';
import {
  PAGE_SHELL_CLASS,
  PORTFOLIO_CONTAINER_CLASS,
  SUBPAGE_HEADER_CLASS,
  SUBPAGE_TITLE_CLASS,
} from './uiClasses';

export interface AdminPageProps {
  className?: string;
  projects: ProjectItem[];
  blogPosts: BlogPostItem[];
  onAddBlogPost: (post: BlogPostItem) => Promise<void>;
  onUpdateBlogPost: (originalId: string, post: BlogPostItem) => Promise<void>;
  onDeleteBlogPost: (postId: string) => Promise<void>;
  onAddProject: (project: ProjectItem) => Promise<void>;
  onUpdateProject: (originalId: string, project: ProjectItem) => Promise<void>;
  onMoveProjectUp: (projectId: string) => Promise<void>;
  onDeleteProject: (projectId: string) => Promise<void>;
  onResetAll: () => Promise<void>;
  onNavigatePage?: (
    page: PageId,
    sectionId?: string,
    itemId?: string,
  ) => void;
}

type AdminTab = 'blogs' | 'projects' | 'messages' | 'security';

export default function AdminPage({
  className,
  projects,
  blogPosts,
  onAddBlogPost,
  onUpdateBlogPost,
  onDeleteBlogPost,
  onAddProject,
  onUpdateProject,
  onMoveProjectUp,
  onDeleteProject,
  onResetAll,
  onNavigatePage,
}: AdminPageProps) {
  const [checkingSession, setCheckingSession] = useState(true);
  const [session, setSession] = useState<AdminSession | null>(null);
  const [customCredentials, setCustomCredentials] = useState(false);
  const [storageInfo, setStorageInfo] = useState<StorageStatusInfo | null>(
    null,
  );
  const [panelError, setPanelError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('blogs');
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [resetVersion, setResetVersion] = useState(0);
  const [messages, setMessages] = useState<ContactMessageItem[]>([]);
  const [smtpConfigured, setSmtpConfigured] = useState(false);
  const [recipientEmail, setRecipientEmail] = useState(CONTACT_EMAIL);
  const [messagesLoading, setMessagesLoading] = useState(false);

  const loadMessages = async () => {
    setMessagesLoading(true);
    try {
      const data = await apiFetchMessages();
      setMessages(data.messages);
      setSmtpConfigured(data.smtpConfigured);
      setRecipientEmail(data.recipientEmail);
    } catch (err) {
      if (err instanceof UnauthorizedApiError) {
        setSession(null);
      }
      throw err;
    } finally {
      setMessagesLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    void fetchAdminSession().then((status) => {
      if (!active) return;
      const nextSession =
        status.authenticated && status.session ? status.session : null;
      setSession(nextSession);
      setCustomCredentials(status.customCredentials);
      setStorageInfo(status.storageInfo ?? null);
      setCheckingSession(false);
      if (nextSession) {
        void apiFetchMessages()
          .then((data) => {
            if (!active) return;
            setMessages(data.messages);
            setSmtpConfigured(data.smtpConfigured);
            setRecipientEmail(data.recipientEmail);
          })
          .catch(() => {
            // Handled via Refresh Inbox if needed
          });
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!session) return;
    const remainingMs = Math.max(0, session.expiresAt - Date.now());
    const timer = window.setTimeout(() => {
      void logoutAdmin();
      setSession(null);
    }, remainingMs);
    return () => window.clearTimeout(timer);
  }, [session]);

  const handleSelectNav = (item: NavItem) => {
    handlePortfolioNav(item, {
      currentPage: 'admin',
      onNavigatePage,
    });
  };

  if (checkingSession) {
    return (
      <div className={className ? `${PAGE_SHELL_CLASS} ${className}` : PAGE_SHELL_CLASS}>
        <Navbar activeNav="home" onSelectNav={handleSelectNav} />
        <main className={`${PORTFOLIO_CONTAINER_CLASS} flex flex-col items-center gap-[30px]`}>
          <div className={SUBPAGE_HEADER_CLASS}>
            <h1 className={SUBPAGE_TITLE_CLASS}>ADMIN PANEL</h1>
          </div>
          <div className={`${ADMIN_CARD_CLASS} max-w-[480px] text-center font-ui text-[16px] text-grey`}>
            Verifying admin session...
          </div>
          <Footer onNavigatePage={onNavigatePage} />
        </main>
      </div>
    );
  }

  if (!session) {
    return (
      <AdminLoginView
        className={className}
        onAuthenticated={(nextSession, hasCustom, nextStorageInfo) => {
          setSession(nextSession);
          setCustomCredentials(hasCustom);
          setStorageInfo(nextStorageInfo ?? null);
          setPanelError(null);
          void loadMessages().catch(() => {});
        }}
        onNavigatePage={onNavigatePage}
      />
    );
  }

  const guardMutation = async (fn: () => Promise<void>) => {
    try {
      await fn();
    } catch (err) {
      if (err instanceof UnauthorizedApiError) {
        setSession(null);
      }
      throw err;
    }
  };

  const handleLogout = () => {
    void logoutAdmin().then(() => {
      setSession(null);
    });
  };

  const handleExportJson = () => {
    const payload = JSON.stringify({ projects, blogPosts }, null, 2);
    const blob = new Blob([payload], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'sneh-portfolio-data.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className={className ? `${PAGE_SHELL_CLASS} ${className}` : PAGE_SHELL_CLASS}>
      <Navbar activeNav="home" onSelectNav={handleSelectNav} />

      <main className={`${PORTFOLIO_CONTAINER_CLASS} flex flex-col items-center gap-[30px]`}>
        <section
          className="w-full flex flex-col items-center gap-6"
          aria-labelledby="admin-page-title"
        >
          <div className={SUBPAGE_HEADER_CLASS}>
            <h1 className={SUBPAGE_TITLE_CLASS} id="admin-page-title">
              ADMIN PANEL
            </h1>
          </div>

          <div className="w-full bg-black-blue rounded-[12px] border border-white/10 px-6 py-4 flex flex-wrap items-center justify-between gap-4 max-[640px]:px-4">
            <div
              className="flex flex-wrap items-center gap-3"
              role="tablist"
              aria-label="Admin content tabs"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'blogs'}
                onClick={() => setActiveTab('blogs')}
                className={`rounded-full px-5 py-2 font-ui font-bold text-[15px] font-opsz-14 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-neon-green focus-visible:outline-offset-4 ${
                  activeTab === 'blogs'
                    ? 'bg-neon-green text-black-blue'
                    : 'bg-dark-blue text-white hover:text-neon-green'
                }`}
              >
                Blogs ({blogPosts.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'projects'}
                onClick={() => setActiveTab('projects')}
                className={`rounded-full px-5 py-2 font-ui font-bold text-[15px] font-opsz-14 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-neon-green focus-visible:outline-offset-4 ${
                  activeTab === 'projects'
                    ? 'bg-neon-green text-black-blue'
                    : 'bg-dark-blue text-white hover:text-neon-green'
                }`}
              >
                Projects ({projects.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'messages'}
                onClick={() => setActiveTab('messages')}
                className={`rounded-full px-5 py-2 font-ui font-bold text-[15px] font-opsz-14 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-neon-green focus-visible:outline-offset-4 ${
                  activeTab === 'messages'
                    ? 'bg-neon-green text-black-blue'
                    : 'bg-dark-blue text-white hover:text-neon-green'
                }`}
              >
                Messages ({messages.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'security'}
                onClick={() => setActiveTab('security')}
                className={`rounded-full px-5 py-2 font-ui font-bold text-[15px] font-opsz-14 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-neon-green focus-visible:outline-offset-4 ${
                  activeTab === 'security'
                    ? 'bg-neon-green text-black-blue'
                    : 'bg-dark-blue text-white hover:text-neon-green'
                }`}
              >
                Password &amp; Security
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-ui text-[13px] font-bold text-grey pr-1">
                Signed in as{' '}
                <span className="text-neon-green">{session.username}</span>
              </span>

              <button
                type="button"
                onClick={handleExportJson}
                className={ADMIN_SECONDARY_BTN_CLASS}
              >
                Export JSON
              </button>

              {confirmingReset ? (
                <div className="inline-flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPanelError(null);
                      void guardMutation(onResetAll)
                        .then(() => {
                          setResetVersion((v) => v + 1);
                          setConfirmingReset(false);
                        })
                        .catch((err) => {
                          setPanelError(
                            err instanceof Error
                              ? err.message
                              : 'Failed to reset portfolio data.',
                          );
                          setConfirmingReset(false);
                        });
                    }}
                    className="bg-[#ff7b72] text-black-blue font-ui font-bold text-[14px] px-4 py-2 rounded-[8px]"
                  >
                    Confirm Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingReset(false)}
                    className={ADMIN_SECONDARY_BTN_CLASS}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmingReset(true)}
                  className={ADMIN_SECONDARY_BTN_CLASS}
                >
                  Reset Defaults
                </button>
              )}

              <button
                type="button"
                onClick={handleLogout}
                className="bg-[#ff7b72]/15 text-[#ff7b72] border border-[#ff7b72]/40 font-ui font-bold text-[14px] px-4 py-2 rounded-[8px] hover:bg-[#ff7b72]/25 transition-colors focus-visible:outline-2 focus-visible:outline-neon-green focus-visible:outline-offset-4"
              >
                Logout
              </button>
            </div>
          </div>

          {storageInfo && storageInfo.mode === 'readonly' && (
            <div
              role="status"
              className="w-full rounded-[12px] bg-[#f0c674]/12 border border-[#f0c674]/40 px-5 py-3.5 font-body text-[14px] text-[#f0c674] text-left"
            >
              <strong>Read-only serverless mode:</strong> Add{' '}
              <code className="font-mono text-white">GITHUB_TOKEN</code> (with
              repo Contents read/write permission) and{' '}
              <code className="font-mono text-white">ADMIN_SESSION_SECRET</code>{' '}
              in Vercel Environment Variables so blog posts, projects, inbox
              messages, and credential changes persist to your GitHub
              repository.
            </div>
          )}

          {storageInfo &&
            storageInfo.mode === 'github' &&
            !storageInfo.privatePersistenceReady && (
              <div
                role="status"
                className="w-full rounded-[12px] bg-[#f0c674]/12 border border-[#f0c674]/40 px-5 py-3.5 font-body text-[14px] text-[#f0c674] text-left"
              >
                <strong>GitHub CMS connected ({storageInfo.label}):</strong>{' '}
                Blogs and projects persist to GitHub. Add{' '}
                <code className="font-mono text-white">
                  ADMIN_SESSION_SECRET
                </code>{' '}
                in Vercel Environment Variables to also encrypt and persist
                Contact Inbox messages and custom admin credentials.
              </div>
            )}

          {panelError && (
            <div
              role="alert"
              className="w-full rounded-[12px] bg-[#ff7b72]/12 border border-[#ff7b72]/40 px-5 py-3.5 font-body text-[14px] text-[#ff7b72] text-left"
            >
              {panelError}
            </div>
          )}

          {activeTab === 'blogs' && (
            <BlogAdminSection
              key={`blogs-${resetVersion}`}
              posts={blogPosts}
              onAddPost={(post) => guardMutation(() => onAddBlogPost(post))}
              onUpdatePost={(id, post) =>
                guardMutation(() => onUpdateBlogPost(id, post))
              }
              onDeletePost={(id) => guardMutation(() => onDeleteBlogPost(id))}
              onViewPost={(postId) =>
                onNavigatePage?.('blog-detail', undefined, postId)
              }
            />
          )}

          {activeTab === 'projects' && (
            <ProjectAdminSection
              key={`projects-${resetVersion}`}
              projects={projects}
              onAddProject={(project) =>
                guardMutation(() => onAddProject(project))
              }
              onUpdateProject={(id, project) =>
                guardMutation(() => onUpdateProject(id, project))
              }
              onMoveProjectUp={(id) =>
                guardMutation(() => onMoveProjectUp(id))
              }
              onDeleteProject={(id) =>
                guardMutation(() => onDeleteProject(id))
              }
              onViewProject={(projectId) =>
                onNavigatePage?.('project-detail', undefined, projectId)
              }
            />
          )}

          {activeTab === 'messages' && (
            <MessagesAdminSection
              messages={messages}
              smtpConfigured={smtpConfigured}
              recipientEmail={recipientEmail}
              loading={messagesLoading}
              onRefresh={loadMessages}
              onMarkRead={(id) =>
                guardMutation(async () => {
                  const next = await apiMarkMessageRead(id);
                  setMessages(next);
                })
              }
              onDelete={(id) =>
                guardMutation(async () => {
                  const next = await apiDeleteMessage(id);
                  setMessages(next);
                })
              }
            />
          )}

          {activeTab === 'security' && (
            <SecurityAdminSection
              session={session}
              customCredentials={customCredentials}
              storageInfo={storageInfo}
              onSessionUpdated={(nextSession, hasCustom, nextStorageInfo) => {
                setSession(nextSession);
                setCustomCredentials(hasCustom);
                if (nextStorageInfo) {
                  setStorageInfo(nextStorageInfo);
                }
              }}
            />
          )}
        </section>

        <Footer onNavigatePage={onNavigatePage} />
      </main>
    </div>
  );
}
