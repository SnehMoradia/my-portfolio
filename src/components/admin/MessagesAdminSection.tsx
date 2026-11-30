import { useState } from 'react';
import type { ContactMessageItem } from '../../data/portfolioStore';
import {
  ADMIN_CARD_CLASS,
  ADMIN_SECONDARY_BTN_CLASS,
} from './adminClasses';

export interface MessagesAdminSectionProps {
  messages: ContactMessageItem[];
  smtpConfigured: boolean;
  recipientEmail: string;
  loading: boolean;
  onRefresh: () => Promise<void>;
  onMarkRead: (id: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const STATUS_BADGE_MAP: Record<
  ContactMessageItem['deliveryStatus'],
  { label: string; className: string }
> = {
  sent: {
    label: 'Email Sent',
    className: 'bg-neon-green/15 text-neon-green border border-neon-green/35',
  },
  pending_activation: {
    label: 'Needs Relay Activation',
    className: 'bg-[#f0c674]/15 text-[#f0c674] border border-[#f0c674]/35',
  },
  saved_only: {
    label: 'Saved in Inbox',
    className: 'bg-dark-blue text-grey border border-white/15',
  },
};

export default function MessagesAdminSection({
  messages,
  smtpConfigured,
  recipientEmail,
  loading,
  onRefresh,
  onMarkRead,
  onDelete,
}: MessagesAdminSectionProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const unreadCount = messages.filter((m) => !m.read).length;

  return (
    <div className="w-full flex flex-col gap-6">
      <div className={`${ADMIN_CARD_CLASS} flex flex-wrap items-center justify-between gap-4 text-left`}>
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-ui font-bold text-[22px] font-opsz-14 text-white">
              Contact Messages ({messages.length})
            </h2>
            {unreadCount > 0 && (
              <span className="bg-neon-green text-black-blue rounded-full px-2.5 py-0.5 font-ui text-[12px] font-bold">
                {unreadCount} unread
              </span>
            )}
          </div>
          <p className="font-body text-[14px] text-grey">
            Target Email: <strong className="text-white">{recipientEmail}</strong>{' '}
            ·{' '}
            {smtpConfigured ? (
              <span className="text-neon-green font-semibold">
                Direct Gmail SMTP Configured
              </span>
            ) : (
              <span>
                Using FormSubmit relay + Inbox backup (add{' '}
                <code className="text-neon-green">SMTP_USER</code> &amp;{' '}
                <code className="text-neon-green">SMTP_PASS</code> in{' '}
                <code className="text-white">.env.local</code> for direct SMTP)
              </span>
            )}
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => {
            setErrorMessage(null);
            void onRefresh().catch((err) => {
              setErrorMessage(
                err instanceof Error ? err.message : 'Failed to refresh inbox.',
              );
            });
          }}
          className={ADMIN_SECONDARY_BTN_CLASS}
        >
          {loading ? 'Refreshing...' : 'Refresh Inbox'}
        </button>
      </div>

      {errorMessage && (
        <div className="rounded-[10px] bg-[#ff7b72]/12 border border-[#ff7b72]/40 px-4 py-3 font-body text-[15px] text-[#ff7b72] text-left">
          {errorMessage}
        </div>
      )}

      {messages.length === 0 ? (
        <div className={`${ADMIN_CARD_CLASS} py-12 text-center font-body text-[16px] text-grey`}>
          No messages submitted from the Contact form yet.
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {messages.map((msg) => {
            const badge = STATUS_BADGE_MAP[msg.deliveryStatus];
            const isBusy = busyId === msg.id;

            return (
              <article
                key={msg.id}
                className={`${ADMIN_CARD_CLASS} flex flex-col gap-3 text-left ${
                  !msg.read ? 'border-neon-green/55' : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="font-ui font-bold text-[19px] text-white">
                      {msg.name}
                    </h3>
                    <a
                      href={`mailto:${msg.email}`}
                      className="font-ui text-[14px] font-semibold text-neon-green underline underline-offset-4"
                    >
                      {msg.email}
                    </a>
                    {!msg.read && (
                      <span className="bg-neon-green text-black-blue rounded-full px-2.5 py-0.5 font-ui text-[11px] font-bold">
                        New
                      </span>
                    )}
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-ui text-[11px] font-bold ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  <span className="font-ui text-[12px] text-grey">
                    {new Date(msg.createdAt).toLocaleString()}
                  </span>
                </div>

                <p className="font-body text-[16px] leading-relaxed text-[#d0d7de] whitespace-pre-wrap bg-canvas rounded-[10px] p-4 border border-white/8">
                  {msg.message}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="font-body text-[13px] text-grey">
                    {msg.deliveryNote}
                  </span>

                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={`mailto:${msg.email}?subject=${encodeURIComponent(
                        `Re: Portfolio Message`,
                      )}`}
                      className={ADMIN_SECONDARY_BTN_CLASS}
                    >
                      Reply ↗
                    </a>
                    {!msg.read && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setBusyId(msg.id);
                          setErrorMessage(null);
                          void onMarkRead(msg.id)
                            .catch((err) => {
                              setErrorMessage(
                                err instanceof Error
                                  ? err.message
                                  : 'Failed to mark read.',
                              );
                            })
                            .finally(() => setBusyId(null));
                        }}
                        className={ADMIN_SECONDARY_BTN_CLASS}
                      >
                        Mark Read
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setBusyId(msg.id);
                        setErrorMessage(null);
                        void onDelete(msg.id)
                          .catch((err) => {
                            setErrorMessage(
                              err instanceof Error
                                ? err.message
                                : 'Failed to delete message.',
                            );
                          })
                          .finally(() => setBusyId(null));
                      }}
                      className="font-ui text-[13px] font-bold text-[#ff7b72] hover:underline px-2 py-1 disabled:opacity-50"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
