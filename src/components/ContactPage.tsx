import { useState } from 'react';
import {
  CONTACT_EMAIL,
  type NavItem,
  type PageId,
} from '../data/portfolio';
import {
  apiSendContactMessage,
  type ContactSendResponse,
} from '../data/portfolioStore';
import Navbar from './Navbar';
import Footer from './Footer';
import { handlePortfolioNav } from './navigation';
import {
  PAGE_SHELL_CLASS,
  PORTFOLIO_CONTAINER_CLASS,
  SUBPAGE_HEADER_CLASS,
  SUBPAGE_TITLE_CLASS,
} from './uiClasses';

export interface ContactPageProps {
  className?: string;
  onNavigatePage?: (
    page: PageId,
    sectionId?: string,
    projectId?: string,
  ) => void;
}

const FIELD_LABEL_CLASS =
  'flex flex-col gap-2 font-ui font-bold text-[22px] leading-normal text-black-blue text-left max-[640px]:text-[18px]';

const FIELD_INPUT_BASE_CLASS =
  'w-full bg-white text-black-blue rounded-[8px] font-body text-[17px] border-none focus:outline-2 focus:outline-black-blue focus:outline-offset-2';

export default function ContactPage({
  className,
  onNavigatePage,
}: ContactPageProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sentResult, setSentResult] = useState<ContactSendResponse | null>(
    null,
  );
  const [lastPayload, setLastPayload] = useState<{
    name: string;
    email: string;
    message: string;
  } | null>(null);

  const handleSelectNav = (item: NavItem) => {
    handlePortfolioNav(item, {
      currentPage: 'contact',
      onNavigatePage,
    });
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSending) return;

    setIsSending(true);
    setErrorMessage(null);
    const payload = {
      name: name.trim(),
      email: email.trim(),
      message: message.trim(),
    };

    try {
      const response = await apiSendContactMessage(payload);
      setLastPayload(payload);
      setSentResult(response);
      setName('');
      setEmail('');
      setMessage('');
    } catch (err) {
      if (err instanceof Error && err.message.includes('404')) {
        const fallbackMailto = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
          `Portfolio Message from ${payload.name}`,
        )}&body=${encodeURIComponent(
          `From: ${payload.name} (${payload.email})\n\n${payload.message}`,
        )}`;
        setLastPayload(payload);
        setSentResult({
          ok: true,
          id: 'mailto-fallback',
          recipient: CONTACT_EMAIL,
          delivered: false,
          deliveryMethod: 'inbox',
          deliveryStatus: 'saved_only',
          note: 'Opened your default email client because the contact API is unavailable.',
        });
        setName('');
        setEmail('');
        setMessage('');
        window.location.href = fallbackMailto;
      } else {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Unable to send your message right now.',
        );
      }
    } finally {
      setIsSending(false);
    }
  };

  const mailtoHref = lastPayload
    ? `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
        `Portfolio Message from ${lastPayload.name}`,
      )}&body=${encodeURIComponent(
        `From: ${lastPayload.name} (${lastPayload.email})\n\n${lastPayload.message}`,
      )}`
    : `mailto:${CONTACT_EMAIL}`;

  return (
    <div className={className ? `${PAGE_SHELL_CLASS} ${className}` : PAGE_SHELL_CLASS}>
      <Navbar activeNav="contact" onSelectNav={handleSelectNav} />

      <main className={`${PORTFOLIO_CONTAINER_CLASS} flex flex-col items-center gap-[30px]`}>
        <section
          className="w-full flex flex-col items-center gap-[30px]"
          aria-labelledby="contact-page-title"
        >
          <div className={SUBPAGE_HEADER_CLASS}>
            <h1 className={SUBPAGE_TITLE_CLASS} id="contact-page-title">
              CONTACT
            </h1>
          </div>

          <div className="w-full min-h-[730px] bg-neon-green rounded-[10px] pt-[54px] pr-[106px] pb-[80px] pl-[60px] flex items-start justify-between gap-12 max-[1200px]:px-12 max-[1200px]:py-12 max-[860px]:flex-col max-[860px]:px-6 max-[860px]:py-8 max-[860px]:min-h-0 max-[860px]:gap-8">
            <div className="flex flex-col items-start text-black-blue text-left shrink-0 max-[860px]:w-full">
              <h2 className="font-humane font-bold text-[141.141px] leading-[0.8883] text-black-blue whitespace-nowrap max-[1200px]:text-[108px] max-[860px]:text-[clamp(72px,18vw,110px)]">
                Get in Touch
              </h2>
              <p className="mt-4 font-body font-normal text-[25px] leading-normal text-black-blue max-w-[465px] max-[860px]:text-[17px] max-[860px]:leading-[1.6]">
                If you are interested in my work or want to provide feedback
                about this website, I am open to exchanging ideas .
              </p>
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="mt-5 inline-flex items-center font-ui font-bold text-[17px] text-black-blue underline underline-offset-4 break-all hover:opacity-75 transition-opacity"
              >
                {CONTACT_EMAIL}
              </a>
            </div>

            <div className="w-full max-w-[590px] pt-5 flex flex-col max-[860px]:max-w-full max-[860px]:pt-0">
              {sentResult ? (
                <div className="bg-black-blue text-white rounded-[10px] p-8 flex flex-col items-start gap-5 text-left">
                  <h3 className="font-ui font-bold text-[28px] text-neon-green">
                    {sentResult.delivered ? 'Message Sent' : 'Message Received'}
                  </h3>
                  <p className="font-body text-[18px] leading-[1.6] text-[#d0d7de]">
                    Thanks for reaching out! Your message to{' '}
                    <span className="text-neon-green font-semibold">
                      {sentResult.recipient}
                    </span>{' '}
                    has been recorded.
                  </p>
                  <p className="font-body text-[14px] leading-relaxed text-grey">
                    {sentResult.note}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      className="bg-neon-green text-black-blue font-ui font-bold text-[17px] px-6 py-3 rounded-[8px] transition-[transform,filter] duration-200 hover:-translate-y-0.5 hover:brightness-106 focus-visible:outline-2 focus-visible:outline-neon-green focus-visible:outline-offset-4"
                      onClick={() => setSentResult(null)}
                    >
                      Send Another Message
                    </button>
                    <a
                      href={mailtoHref}
                      className="bg-dark-blue text-white border border-white/15 font-ui font-bold text-[15px] px-5 py-3 rounded-[8px] hover:border-neon-green hover:text-neon-green transition-colors"
                    >
                      Open in Email App ↗
                    </a>
                  </div>
                </div>
              ) : (
                <form className="flex flex-col gap-5" onSubmit={handleSubmit}>
                  {errorMessage && (
                    <div
                      role="alert"
                      className="rounded-[8px] bg-black-blue text-[#ff7b72] px-4 py-3 font-body text-[15px] text-left"
                    >
                      {errorMessage}
                    </div>
                  )}

                  <label className={FIELD_LABEL_CLASS}>
                    <span>Name</span>
                    <input
                      type="text"
                      name="name"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      aria-label="Name"
                      className={`${FIELD_INPUT_BASE_CLASS} h-[49px] px-4`}
                    />
                  </label>

                  <label className={FIELD_LABEL_CLASS}>
                    <span>Email</span>
                    <input
                      type="email"
                      name="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      aria-label="Email"
                      className={`${FIELD_INPUT_BASE_CLASS} h-[49px] px-4`}
                    />
                  </label>

                  <label className={FIELD_LABEL_CLASS}>
                    <span>Message</span>
                    <textarea
                      name="message"
                      required
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      aria-label="Message"
                      className={`${FIELD_INPUT_BASE_CLASS} h-[270px] p-4 resize-y max-[860px]:h-[200px]`}
                    />
                  </label>

                  <button
                    type="submit"
                    disabled={isSending}
                    className="mt-1 w-full h-[49px] bg-black-blue text-neon-green rounded-[8px] font-ui font-bold text-[22px] leading-normal font-opsz-14 inline-flex items-center justify-center transition-[transform,filter] duration-200 hover:-translate-y-0.5 hover:brightness-110 focus-visible:outline-2 focus-visible:outline-black-blue focus-visible:outline-offset-4 disabled:opacity-60"
                  >
                    {isSending ? 'Sending...' : 'Send'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>

        <Footer onNavigatePage={onNavigatePage} />
      </main>
    </div>
  );
}
