import {
  Fragment,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import {
  createWelcomeMessage,
  generateSmartChatReply,
  getContextualSuggestions,
  type ChatAction,
  type ChatCardItem,
  type ChatContextState,
  type ChatMessage,
} from '../data/chatbotEngine';
import {
  RESUME_SUMMARY_TEXT,
  type BlogPostItem,
  type PageId,
  type ProjectItem,
} from '../data/portfolio';
import {
  apiSendContactMessage,
  type ContactSendResponse,
} from '../data/portfolioStore';
import { formatEstimateSummaryText } from '../data/projectEstimator';
import ChatbotMascot from './ChatbotMascot';
import InlineProjectEstimator from './InlineProjectEstimator';

const CHAT_STORAGE_KEY = 'sneh_portfolio_chat_v1';
const MAX_STORED_MESSAGES = 40;

export interface ChatbotProps {
  projects: ProjectItem[];
  blogPosts: BlogPostItem[];
  currentPage: PageId;
  currentItemId?: string;
  onNavigatePage?: (
    page: PageId,
    sectionId?: string,
    itemId?: string,
  ) => void;
}

function loadStoredMessages(ctx: ChatContextState): ChatMessage[] {
  try {
    const raw = window.sessionStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) return [createWelcomeMessage(ctx)];
    const parsed = JSON.parse(raw) as unknown;
    if (
      Array.isArray(parsed) &&
      parsed.length > 0 &&
      parsed.every(
        (item) =>
          typeof item === 'object' &&
          item !== null &&
          typeof (item as ChatMessage).id === 'string' &&
          ((item as ChatMessage).role === 'user' ||
            (item as ChatMessage).role === 'assistant') &&
          typeof (item as ChatMessage).text === 'string',
      )
    ) {
      const list = parsed as ChatMessage[];
      if (list.length === 1 && list[0].id.startsWith('welcome-')) {
        return [createWelcomeMessage(ctx)];
      }
      return list;
    }
  } catch {
    // Ignore storage read errors in restricted contexts
  }
  return [createWelcomeMessage(ctx)];
}

function saveStoredMessages(messages: ChatMessage[]): void {
  try {
    const trimmed = messages.slice(-MAX_STORED_MESSAGES);
    window.sessionStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota/privacy errors
  }
}

function renderInlineSegments(text: string, isUser: boolean): ReactNode[] {
  const tokenRegex =
    /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)\s]+\)|https?:\/\/[^\s)]+|[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g;

  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong
          key={`b-${keyIdx++}`}
          className={isUser ? 'font-bold text-black-blue' : 'font-bold text-white'}
        >
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={`c-${keyIdx++}`}
          className={
            isUser
              ? 'rounded bg-black-blue/12 px-1.5 py-0.5 font-mono text-[12px] text-black-blue'
              : 'rounded bg-canvas px-1.5 py-0.5 font-mono text-[12px] text-neon-green border border-white/10'
          }
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('[')) {
      const mdLink = token.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
      if (mdLink) {
        nodes.push(
          <a
            key={`l-${keyIdx++}`}
            href={mdLink[2]}
            target="_blank"
            rel="noreferrer"
            className={
              isUser
                ? 'underline font-bold text-black-blue'
                : 'text-neon-green underline underline-offset-2 hover:brightness-110'
            }
          >
            {mdLink[1]}
          </a>,
        );
      } else {
        nodes.push(token);
      }
    } else if (token.startsWith('http://') || token.startsWith('https://')) {
      nodes.push(
        <a
          key={`u-${keyIdx++}`}
          href={token}
          target="_blank"
          rel="noreferrer"
          className={
            isUser
              ? 'underline font-bold text-black-blue break-all'
              : 'text-neon-green underline underline-offset-2 break-all hover:brightness-110'
          }
        >
          {token}
        </a>,
      );
    } else {
      nodes.push(
        <a
          key={`e-${keyIdx++}`}
          href={`mailto:${token}`}
          className={
            isUser
              ? 'underline font-bold text-black-blue'
              : 'text-neon-green underline underline-offset-2 hover:brightness-110'
          }
        >
          {token}
        </a>,
      );
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function RichChatText({ text, isUser }: { text: string; isUser: boolean }) {
  const lines = text.split('\n');
  const blocks: Array<
    | { kind: 'p'; lines: string[] }
    | { kind: 'ul'; items: string[] }
  > = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      continue;
    }
    if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
      const itemText = trimmed.slice(2).trim();
      const prev = blocks[blocks.length - 1];
      if (prev && prev.kind === 'ul') {
        prev.items.push(itemText);
      } else {
        blocks.push({ kind: 'ul', items: [itemText] });
      }
    } else {
      const prev = blocks[blocks.length - 1];
      if (prev && prev.kind === 'p') {
        prev.lines.push(trimmed);
      } else {
        blocks.push({ kind: 'p', lines: [trimmed] });
      }
    }
  }

  return (
    <div className="flex flex-col gap-2 text-[14px] leading-[1.55] font-body">
      {blocks.map((block, blockIdx) => {
        if (block.kind === 'ul') {
          return (
            <ul
              key={`ul-${blockIdx}`}
              className="m-0 pl-4 list-disc flex flex-col gap-1 marker:text-neon-green"
            >
              {block.items.map((item, itemIdx) => (
                <li key={`li-${itemIdx}`}>
                  {renderInlineSegments(item, isUser)}
                </li>
              ))}
            </ul>
          );
        }

        return (
          <p key={`p-${blockIdx}`} className="m-0">
            {block.lines.map((line, lineIdx) => (
              <Fragment key={`line-${lineIdx}`}>
                {lineIdx > 0 && <br />}
                {renderInlineSegments(line, isUser)}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}

function InlineChatContactForm({
  initialMessage = '',
  onSent,
  onCancel,
}: {
  initialMessage?: string;
  onSent: (senderName: string, response: ContactSendResponse) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState(initialMessage);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sending) return;

    const payload = {
      name: name.trim(),
      email: email.trim(),
      message: message.trim(),
    };
    if (!payload.name || !payload.email || !payload.message) {
      setError('Please fill in your name, email, and message.');
      return;
    }

    setSending(true);
    setError(null);
    try {
      const response = await apiSendContactMessage(payload);
      onSent(payload.name, response);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to send message right now.',
      );
    } finally {
      setSending(false);
    }
  };

  const inputClass =
    'w-full bg-black-blue border border-white/15 rounded-[8px] px-3 py-2 text-[13px] font-body text-white placeholder:text-grey/70 focus:outline-2 focus:outline-neon-green focus:border-transparent';

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-2.5 rounded-[12px] bg-canvas border border-neon-green/30 p-3 flex flex-col gap-2.5"
    >
      <div className="flex items-center justify-between">
        <span className="font-ui font-bold text-[12px] uppercase tracking-[0.06em] text-neon-green">
          Quick Message to Sneh
        </span>
        <button
          type="button"
          onClick={onCancel}
          className="font-ui text-[12px] text-grey hover:text-white transition-colors"
        >
          Dismiss
        </button>
      </div>

      {error && (
        <p
          role="alert"
          className="m-0 rounded-[6px] bg-[#ff7b72]/12 border border-[#ff7b72]/40 px-2.5 py-1.5 text-[12px] text-[#ff7b72]"
        >
          {error}
        </p>
      )}

      <input
        type="text"
        name="name"
        required
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Your name"
        aria-label="Your name"
        className={inputClass}
      />
      <input
        type="email"
        name="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@example.com"
        aria-label="Your email"
        className={inputClass}
      />
      <textarea
        name="message"
        required
        rows={3}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="Share your project idea, role, or question..."
        aria-label="Your message"
        className={`${inputClass} resize-none`}
      />

      <button
        type="submit"
        disabled={sending}
        className="w-full h-9 rounded-[8px] bg-neon-green text-black-blue font-ui font-bold text-[13px] hover:brightness-105 disabled:opacity-60 transition-[filter]"
      >
        {sending ? 'Sending...' : 'Send to Sneh'}
      </button>
    </form>
  );
}

export default function Chatbot({
  projects,
  blogPosts,
  currentPage,
  currentItemId,
  onNavigatePage,
}: ChatbotProps) {
  const dialogTitleId = useId();
  const chatContext = useMemo<ChatContextState>(
    () => ({
      projects,
      blogPosts,
      currentPage,
      currentItemId,
    }),
    [projects, blogPosts, currentPage, currentItemId],
  );

  const [isOpen, setIsOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    loadStoredMessages(chatContext),
  );
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [aiPowered, setAiPowered] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    saveStoredMessages(messages);
  }, [messages]);

  useEffect(() => {
    if (!isOpen) return;
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTo({
        top: el.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [isOpen, messages, isTyping]);

  useEffect(() => {
    if (!isOpen) return;
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 80);

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (isFullscreen) {
          setIsFullscreen(false);
        } else {
          setIsOpen(false);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, isFullscreen]);

  useEffect(() => {
    if (!isOpen || !isFullscreen) return;
    const htmlEl = document.documentElement;
    const bodyEl = document.body;
    const prevHtmlOverflow = htmlEl.style.overflow;
    const prevBodyOverflow = bodyEl.style.overflow;
    htmlEl.style.overflow = 'hidden';
    bodyEl.style.overflow = 'hidden';
    return () => {
      htmlEl.style.overflow = prevHtmlOverflow;
      bodyEl.style.overflow = prevBodyOverflow;
    };
  }, [isOpen, isFullscreen]);

  const navigateFromChat = (
    page: PageId,
    sectionId?: string,
    itemId?: string,
  ) => {
    onNavigatePage?.(page, sectionId, itemId);
    if (isFullscreen || window.innerWidth < 640) {
      setIsFullscreen(false);
      setIsOpen(false);
    }
  };

  const handleDownloadResume = () => {
    const blob = new Blob([RESUME_SUMMARY_TEXT], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Sneh-Moradia-Resume.txt';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleActionClick = (msgId: string, action: ChatAction) => {
    if (action.type === 'navigate') {
      navigateFromChat(action.page, action.sectionId, action.itemId);
      return;
    }

    if (action.type === 'download_resume') {
      handleDownloadResume();
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-${Date.now()}`,
          role: 'assistant',
          createdAt: Date.now(),
          text: 'Downloaded **Sneh-Moradia-Resume.txt**! Let me know if you’d like to reach out to Sneh.',
          actions: [
            { type: 'open_contact_form', label: 'Message Sneh Here' },
          ],
          suggestions: ['Explore projects', 'Tech stack & skills'],
        },
      ]);
      return;
    }

    if (action.type === 'open_contact_form') {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId ? { ...m, showContactForm: true } : m,
        ),
      );
      return;
    }

    if (action.type === 'open_estimator') {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId ? { ...m, showEstimator: true } : m,
        ),
      );
      return;
    }

    if (action.type === 'external') {
      window.open(action.href, '_blank', 'noopener,noreferrer');
    }
  };

  const sendUserMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isTyping) return;

    setInputValue('');

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
      createdAt: Date.now(),
    };

    const nextHistory = [
      ...messages.slice(-8).map((m) => ({ role: m.role, text: m.text })),
      { role: 'user' as const, text: trimmed },
    ];

    setMessages((prev) => [...prev, userMsg]);
    setIsTyping(true);

    try {
      const [reply] = await Promise.all([
        generateSmartChatReply(trimmed, {
          ...chatContext,
          history: nextHistory,
        }),
        new Promise((resolve) => window.setTimeout(resolve, 260)),
      ]);

      if (reply.source === 'ai') {
        setAiPowered(true);
      }

      const botMsg: ChatMessage = {
        id: `bot-${Date.now()}`,
        role: 'assistant',
        text: reply.text,
        createdAt: Date.now(),
        cards: reply.cards,
        actions: reply.actions,
        suggestions: reply.suggestions,
        showContactForm: reply.showContactForm,
        showEstimator: reply.showEstimator,
        estimateConfig: reply.estimateConfig,
      };

      setMessages((prev) => [...prev, botMsg]);

      if (reply.autoNavigate) {
        navigateFromChat(
          reply.autoNavigate.page,
          reply.autoNavigate.sectionId,
          reply.autoNavigate.itemId,
        );
      }
    } finally {
      setIsTyping(false);
    }
  };

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendUserMessage(inputValue);
  };

  const handleTextareaKeyDown = (
    event: KeyboardEvent<HTMLTextAreaElement>,
  ) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void sendUserMessage(inputValue);
    }
  };

  const handleResetChat = () => {
    const fresh = createWelcomeMessage(chatContext);
    setMessages([fresh]);
    setIsTyping(false);
  };

  const latestAssistant = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === 'assistant') return messages[i];
    }
    return null;
  }, [messages]);

  const activeSuggestions = useMemo(() => {
    const fromMsg = latestAssistant?.suggestions;
    if (fromMsg && fromMsg.length > 0) return fromMsg;
    return getContextualSuggestions(chatContext);
  }, [latestAssistant, chatContext]);

  const renderCard = (card: ChatCardItem) => {
    if (card.kind === 'project') {
      return (
        <div
          key={`card-proj-${card.id}`}
          className="rounded-[12px] bg-canvas border border-white/12 p-3 flex flex-col gap-2 text-left transition-colors hover:border-neon-green/45"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <span className="inline-block rounded-full bg-dark-blue border border-neon-green/25 px-2 py-0.5 font-ui text-[11px] font-bold text-neon-green">
                {card.category}
              </span>
              <h4 className="mt-1 font-ui font-bold text-[15px] leading-snug text-white">
                {card.title}
              </h4>
            </div>
          </div>

          <p className="m-0 font-body text-[12.5px] leading-[1.45] text-grey">
            {card.summary}
          </p>

          <div className="flex flex-wrap gap-1.5">
            {card.technologies.slice(0, 3).map((tech) => (
              <span
                key={tech}
                className="rounded-md bg-black-blue px-2 py-0.5 font-ui text-[11px] font-semibold text-[#d0d7de] border border-white/8"
              >
                {tech}
              </span>
            ))}
          </div>

          <div className="pt-1 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                navigateFromChat('project-detail', undefined, card.id)
              }
              className="rounded-[7px] bg-neon-green text-black-blue px-2.5 py-1 font-ui font-bold text-[12px] hover:brightness-105 transition-[filter]"
            >
              Details →
            </button>
            <a
              href={card.githubUrl}
              target="_blank"
              rel="noreferrer"
              className="rounded-[7px] bg-dark-blue text-white border border-white/15 px-2.5 py-1 font-ui font-bold text-[12px] hover:border-neon-green hover:text-neon-green transition-colors"
            >
              GitHub ↗
            </a>
            {card.demoUrl && (
              <a
                href={card.demoUrl}
                target="_blank"
                rel="noreferrer"
                className="rounded-[7px] bg-dark-blue text-neon-green border border-neon-green/30 px-2.5 py-1 font-ui font-bold text-[12px] hover:bg-neon-green/12 transition-colors"
              >
                Demo ↗
              </a>
            )}
          </div>
        </div>
      );
    }

    return (
      <div
        key={`card-blog-${card.id}`}
        className="rounded-[12px] bg-canvas border border-white/12 p-3 flex flex-col gap-1.5 text-left transition-colors hover:border-neon-green/45"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full bg-dark-blue border border-neon-green/25 px-2 py-0.5 font-ui text-[11px] font-bold text-neon-green">
            {card.category}
          </span>
          <span className="font-ui text-[11px] text-grey">
            {card.readTime}
          </span>
        </div>
        <h4 className="m-0 font-ui font-bold text-[14.5px] leading-snug text-white">
          {card.title}
        </h4>
        <p className="m-0 font-body text-[12.5px] leading-[1.45] text-grey">
          {card.excerpt}
        </p>
        <div className="pt-1">
          <button
            type="button"
            onClick={() => navigateFromChat('blog-detail', undefined, card.id)}
            className="rounded-[7px] bg-neon-green text-black-blue px-2.5 py-1 font-ui font-bold text-[12px] hover:brightness-105 transition-[filter]"
          >
            Read Article →
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      className={
        isOpen && isFullscreen
          ? 'fixed inset-0 z-50 flex flex-col'
          : 'fixed bottom-5 right-5 z-40 flex flex-col items-end max-[640px]:bottom-3.5 max-[640px]:right-3.5'
      }
    >
      {isOpen ? (
        <section
          role="dialog"
          aria-modal={isFullscreen}
          aria-labelledby={dialogTitleId}
          className={`flex flex-col overflow-hidden bg-black-blue ${
            isFullscreen
              ? 'w-full h-full flex-1 rounded-none border-0'
              : 'animate-[chatbot-pop-in_0.34s_cubic-bezier(0.22,1,0.36,1)] motion-reduce:animate-none origin-bottom-right w-[min(400px,calc(100vw-32px))] max-h-[min(560px,calc(100dvh-40px))] border border-white/14 rounded-[18px] shadow-[0_24px_64px_rgba(0,0,0,0.75)] max-[520px]:fixed max-[520px]:inset-x-3 max-[520px]:bottom-3 max-[520px]:w-auto max-[520px]:max-h-[min(82dvh,580px)]'
          }`}
        >
          <header className="px-4 py-3 bg-[#12161d] border-b border-white/10 shrink-0">
            <div
              className={`flex items-center justify-between gap-3 ${
                isFullscreen ? 'w-full max-w-[880px] mx-auto' : 'w-full'
              }`}
            >
              <div className="group flex items-center gap-2.5 min-w-0">
                <ChatbotMascot
                  size="header"
                  winking={isTyping}
                  trackCursor={false}
                  className="shrink-0"
                />
                <div className="min-w-0 text-left">
                  <h2
                    id={dialogTitleId}
                    className="m-0 font-ui font-bold text-[15px] leading-tight text-white truncate"
                  >
                    Sneh’s Portfolio AI
                  </h2>
                  <p className="m-0 mt-0.5 flex items-center gap-1.5 font-ui text-[11.5px] font-medium text-grey">
                    <span
                      className="inline-block w-2 h-2 rounded-full bg-neon-green"
                      aria-hidden="true"
                    />
                    <span>
                      {isTyping
                        ? 'Thinking...'
                        : aiPowered
                          ? 'AI Assistant · Online'
                          : 'Portfolio Guide · Online'}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsFullscreen((prev) => !prev)}
                  title={isFullscreen ? 'Exit full screen' : 'Full screen'}
                  aria-label={isFullscreen ? 'Exit full screen' : 'Enter full screen'}
                  aria-pressed={isFullscreen}
                  className="w-8 h-8 rounded-[8px] bg-dark-blue text-grey hover:text-neon-green inline-flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-neon-green focus-visible:outline-offset-2"
                >
                  {isFullscreen ? (
                    <svg
                      viewBox="0 0 20 20"
                      fill="none"
                      className="w-4 h-4"
                      aria-hidden="true"
                    >
                      <path
                        d="M8 3.5v4.5H3.5M12 16.5V12h4.5M16.5 8H12V3.5M3.5 12H8v4.5"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  ) : (
                    <svg
                      viewBox="0 0 20 20"
                      fill="none"
                      className="w-4 h-4"
                      aria-hidden="true"
                    >
                      <path
                        d="M3.5 7.5V3.5h4M16.5 12.5v4h-4M12.5 3.5h4v4M7.5 16.5h-4v-4"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleResetChat}
                  title="Reset conversation"
                  aria-label="Reset conversation"
                  className="w-8 h-8 rounded-[8px] bg-dark-blue text-grey hover:text-neon-green inline-flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-neon-green focus-visible:outline-offset-2"
                >
                  <svg
                    viewBox="0 0 20 20"
                    fill="none"
                    className="w-4 h-4"
                    aria-hidden="true"
                  >
                    <path
                      d="M4.5 8.5A6 6 0 0 1 15.1 6.2M15.5 3.5v3.2h-3.2M15.5 11.5a6 6 0 0 1-10.6 2.3M4.5 16.5v-3.2h3.2"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsFullscreen(false);
                    setIsOpen(false);
                  }}
                  aria-label="Close chatbot"
                  className="w-8 h-8 rounded-[8px] bg-dark-blue text-white text-[18px] leading-none hover:text-neon-green inline-flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-neon-green focus-visible:outline-offset-2"
                >
                  ×
                </button>
              </div>
            </div>
          </header>

          <div
            ref={scrollContainerRef}
            role="log"
            aria-live="polite"
            aria-label="Chat messages"
            className="chat-scrollbar flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-4 py-4 bg-canvas/70"
          >
            <div
              className={`flex flex-col gap-3.5 ${
                isFullscreen ? 'w-full max-w-[880px] mx-auto py-2' : 'w-full'
              }`}
            >
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col gap-2 ${
                      isUser ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`${
                        msg.showEstimator || msg.showContactForm
                          ? isFullscreen
                            ? 'max-w-[660px] w-full'
                            : 'max-w-full w-full'
                          : isFullscreen
                            ? 'max-w-[78%]'
                            : 'max-w-[88%]'
                      } rounded-[14px] px-3.5 py-2.5 text-left ${
                        isUser
                          ? 'bg-neon-green text-black-blue rounded-br-[4px] font-semibold'
                          : 'bg-[#1c222e] text-[#e6edf3] border border-white/10 rounded-bl-[4px]'
                      }`}
                    >
                      <RichChatText text={msg.text} isUser={isUser} />

                      {!isUser && msg.showEstimator && (
                        <InlineProjectEstimator
                          initialConfig={msg.estimateConfig}
                          onSendScope={(estimate) => {
                            const summaryText = formatEstimateSummaryText(estimate);
                            setMessages((prev) => [
                              ...prev,
                              {
                                id: `bot-${Date.now()}`,
                                role: 'assistant',
                                createdAt: Date.now(),
                                text:
                                  `Great — I’ve pre-filled your **${estimate.typeSpec.label}** scope (**${estimate.budgetRangeLabel}**, **${estimate.timelineLabel}**). Add your name and email below to send it directly to Sneh:`,
                                showContactForm: true,
                                prefillContactMessage: summaryText,
                                suggestions: ['Explore projects', 'Download resume'],
                              },
                            ]);
                          }}
                        />
                      )}

                      {!isUser && msg.cards && msg.cards.length > 0 && (
                        <div
                          className={`mt-2.5 grid gap-2 ${
                            isFullscreen && msg.cards.length > 1
                              ? 'grid-cols-2 max-[640px]:grid-cols-1'
                              : 'grid-cols-1'
                          }`}
                        >
                          {msg.cards.map(renderCard)}
                        </div>
                      )}

                      {!isUser && msg.actions && msg.actions.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {msg.actions.map((action, idx) => (
                            <button
                              key={`${msg.id}-act-${idx}`}
                              type="button"
                              onClick={() => handleActionClick(msg.id, action)}
                              className="rounded-full bg-dark-blue border border-neon-green/35 px-3 py-1 font-ui font-bold text-[12px] text-neon-green hover:bg-neon-green hover:text-black-blue transition-colors focus-visible:outline-2 focus-visible:outline-neon-green focus-visible:outline-offset-2"
                            >
                              {action.label}
                            </button>
                          ))}
                        </div>
                      )}

                      {!isUser && msg.showContactForm && (
                        <InlineChatContactForm
                          initialMessage={msg.prefillContactMessage}
                          onCancel={() => {
                            setMessages((prev) =>
                              prev.map((m) =>
                                m.id === msg.id
                                  ? { ...m, showContactForm: false }
                                  : m,
                              ),
                            );
                          }}
                          onSent={(senderName, response) => {
                            setMessages((prev) => [
                              ...prev.map((m) =>
                                m.id === msg.id
                                  ? { ...m, showContactForm: false }
                                  : m,
                              ),
                              {
                                id: `bot-${Date.now()}`,
                                role: 'assistant',
                                createdAt: Date.now(),
                                text:
                                  `Thanks, **${senderName}**! Your message to **${response.recipient}** has been recorded.\n\n` +
                                  `${response.note}`,
                                suggestions: [
                                  'Explore projects',
                                  'Download resume',
                                  'Read blog articles',
                                ],
                              },
                            ]);
                          }}
                        />
                      )}
                    </div>
                  </div>
                );
              })}

              {isTyping && (
                <div className="flex items-start">
                  <div
                    aria-label="Assistant is typing"
                    className="rounded-[14px] rounded-bl-[4px] bg-[#1c222e] border border-white/10 px-4 py-3 flex items-center gap-1.5"
                  >
                    <span className="w-2 h-2 rounded-full bg-neon-green animate-bounce motion-reduce:animate-none [animation-delay:-0.25s]" />
                    <span className="w-2 h-2 rounded-full bg-neon-green animate-bounce motion-reduce:animate-none [animation-delay:-0.12s]" />
                    <span className="w-2 h-2 rounded-full bg-neon-green animate-bounce motion-reduce:animate-none" />
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="px-3.5 pt-2.5 pb-3 bg-[#12161d] border-t border-white/10 shrink-0">
            <div
              className={`flex flex-col gap-2.5 ${
                isFullscreen ? 'w-full max-w-[880px] mx-auto' : 'w-full'
              }`}
            >
              <div
                className="flex flex-wrap items-center gap-1.5"
                aria-label="Suggested prompts"
              >
                {activeSuggestions.slice(0, 4).map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={isTyping}
                    onClick={() => void sendUserMessage(prompt)}
                    className="rounded-full bg-dark-blue border border-white/12 px-3 py-1 font-ui font-semibold text-[12px] text-[#d0d7de] hover:border-neon-green/60 hover:text-neon-green transition-colors disabled:opacity-50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              <form
                onSubmit={handleFormSubmit}
                className="flex items-end gap-2 bg-canvas border border-white/15 rounded-[12px] p-1.5 pl-3 focus-within:border-neon-green/80 transition-colors"
              >
                <textarea
                  ref={inputRef}
                  rows={1}
                  maxLength={1000}
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={handleTextareaKeyDown}
                  placeholder="Ask about projects, skills, or message Sneh..."
                  aria-label="Chat message"
                  className="flex-1 min-w-0 max-h-24 resize-none bg-transparent py-1.5 font-body text-[14px] text-white placeholder:text-grey/75 focus:outline-none focus-visible:outline-none"
                />
                <button
                  type="submit"
                  disabled={!inputValue.trim() || isTyping}
                  aria-label="Send message"
                  className={`w-9 h-9 rounded-[9px] inline-flex items-center justify-center shrink-0 transition-[background-color,color,filter] ${
                    inputValue.trim() && !isTyping
                      ? 'bg-neon-green text-black-blue hover:brightness-105'
                      : 'bg-dark-blue text-grey border border-white/10 cursor-not-allowed'
                  }`}
                >
                  <svg
                    viewBox="0 0 20 20"
                    fill="none"
                    className="w-4 h-4"
                    aria-hidden="true"
                  >
                    <path
                      d="M17.2 2.8 9.2 10.8M17.2 2.8l-5 14.4-3-6.4-6.4-3 14.4-5Z"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              </form>
            </div>
          </div>
        </section>
      ) : (
        <button
          type="button"
          aria-label="Say Hi! Open Sneh Moradia portfolio chatbot"
          aria-expanded={false}
          onClick={() => setIsOpen(true)}
          className="group relative inline-flex items-center justify-center rounded-full bg-transparent p-0 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-[1.07] hover:-rotate-3 active:scale-95 focus-visible:outline-2 focus-visible:outline-neon-green focus-visible:outline-offset-4"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-full mr-3 top-1/2 -translate-y-1/2 translate-x-2 opacity-0 group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:opacity-100 group-focus-visible:translate-x-0 transition-all duration-200 motion-reduce:transition-none rounded-full bg-black-blue text-neon-green border border-neon-green/60 px-3.5 py-1.5 font-ui font-bold text-[13px] whitespace-nowrap shadow-[0_12px_28px_rgba(0,0,0,0.65)] max-[520px]:hidden"
          >
            Say Hi! Ask Sneh AI
          </span>

          <ChatbotMascot
            size="launcher"
            trackCursor
            maxOffsetPx={5.5}
          />
        </button>
      )}
    </div>
  );
}
