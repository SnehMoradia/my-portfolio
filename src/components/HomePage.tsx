import { useState } from 'react';
import heroLinkedinIcon from '../assets/hero-linkedin.svg';
import heroGithubIcon from '../assets/hero-github.svg';
import arrowRightIcon from '../assets/arrow-right.svg';
import contactSendIcon from '../assets/contact-send.svg';
import {
  ABOUT_COPY,
  ABOUT_SKILLS,
  CONTACT_EMAIL,
  CONTACT_SOCIALS,
  GITHUB_URL,
  LINKEDIN_URL,
  PROJECTS,
  type NavItem,
  type NavItemId,
  type PageId,
  type ProjectItem,
} from '../data/portfolio';
import { apiSendContactMessage } from '../data/portfolioStore';
import Navbar from './Navbar';
import Footer from './Footer';
import ProjectCard from './ProjectCard';
import ProjectModal from './ProjectModal';
import Modal from './Modal';
import { handlePortfolioNav } from './navigation';
import {
  MODAL_BODY_TEXT_CLASS,
  MODAL_TAG_CLASS,
  PAGE_SHELL_CLASS,
  PORTFOLIO_CONTAINER_CLASS,
  PROJECTS_GRID_CLASS,
} from './uiClasses';

export interface HomePageProps {
  className?: string;
  projects?: ProjectItem[];
  onNavigatePage?: (
    page: PageId,
    sectionId?: string,
    projectId?: string,
  ) => void;
}

type ModalState =
  | { type: 'about' }
  | { type: 'contact' }
  | { type: 'project'; project: ProjectItem }
  | null;

const TOP_MARQUEE_WORDS = Array.from({ length: 6 }, () => 'UI Designer');
const BOTTOM_MARQUEE_WORDS = Array.from({ length: 5 }, () => 'Frontend Developer');

const MARQUEE_WORD_CLASS =
  'font-marquee font-normal not-italic text-[235.52px] leading-none whitespace-nowrap text-marquee-fill [-webkit-text-stroke:5px_var(--color-marquee-stroke)] [paint-order:stroke_fill] max-[860px]:text-[156px]';

const CONTACT_INPUT_CLASS =
  'w-full bg-canvas border border-[#30363d] rounded-[10px] px-3.5 py-3 text-white font-body text-[16px] focus:outline-2 focus:outline-neon-green focus:border-transparent';

export default function HomePage({
  className,
  projects,
  onNavigatePage,
}: HomePageProps) {
  const featuredProjects = (projects ?? PROJECTS).slice(0, 3);
  const [activeNav, setActiveNav] = useState<NavItemId>('home');
  const [modal, setModal] = useState<ModalState>(null);
  const [contactSent, setContactSent] = useState(false);
  const [contactSending, setContactSending] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);

  const handleSelectNav = (item: NavItem) => {
    setActiveNav(item.id);
    handlePortfolioNav(item, {
      currentPage: 'home',
      onNavigatePage,
    });
  };

  const handleMoreClick = () => {
    if (onNavigatePage) {
      onNavigatePage('about');
      return;
    }
    setModal({ type: 'about' });
  };

  const handleSeeAllClick = () => {
    if (onNavigatePage) {
      onNavigatePage('projects');
      return;
    }
    window.location.hash = '#/projects';
  };

  const handleOpenProject = (project: ProjectItem) => {
    if (onNavigatePage) {
      onNavigatePage('project-detail', undefined, project.id);
      return;
    }
    setModal({ type: 'project', project });
  };

  const handleContactSubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (contactSending) return;
    const formData = new FormData(event.currentTarget);
    const senderName = String(formData.get('name') ?? '').trim();
    const senderEmail = String(formData.get('email') ?? '').trim();
    const senderMessage = String(formData.get('message') ?? '').trim();

    setContactSending(true);
    setContactError(null);
    try {
      await apiSendContactMessage({
        name: senderName,
        email: senderEmail,
        message: senderMessage,
      });
      setContactSent(true);
    } catch (err) {
      setContactError(
        err instanceof Error ? err.message : 'Failed to send message.',
      );
    } finally {
      setContactSending(false);
    }
  };

  const handleContactClick = () => {
    if (onNavigatePage) {
      onNavigatePage('contact');
      return;
    }
    setContactSent(false);
    setContactError(null);
    setModal({ type: 'contact' });
  };

  return (
    <div className={className ? `${PAGE_SHELL_CLASS} ${className}` : PAGE_SHELL_CLASS}>
      <Navbar activeNav={activeNav} onSelectNav={handleSelectNav} />

      <section
        className="relative w-full h-[764px] flex flex-col items-center overflow-hidden max-[860px]:h-auto max-[860px]:pb-12"
        aria-label="Introduction"
      >
        <div
          className="absolute top-[53.5px] inset-x-0 w-full h-[495px] flex flex-col items-start overflow-hidden pointer-events-none select-none z-[1]"
          aria-hidden="true"
        >
          <div className="flex w-max will-change-transform h-[283px] items-center animate-marquee-left motion-reduce:animate-none max-[860px]:h-[185px]">
            <div className="flex items-center gap-[50px] pr-[50px] shrink-0">
              {TOP_MARQUEE_WORDS.map((word, index) => (
                <span key={`top-a-${index}`} className={MARQUEE_WORD_CLASS}>
                  {word}
                </span>
              ))}
            </div>
            <div className="flex items-center gap-[50px] pr-[50px] shrink-0">
              {TOP_MARQUEE_WORDS.map((word, index) => (
                <span key={`top-b-${index}`} className={MARQUEE_WORD_CLASS}>
                  {word}
                </span>
              ))}
            </div>
          </div>

          <div className="flex w-max will-change-transform h-[212px] items-start animate-marquee-right motion-reduce:animate-none max-[860px]:h-[145px]">
            <div className="flex items-center gap-[50px] pr-[50px] shrink-0">
              {BOTTOM_MARQUEE_WORDS.map((word, index) => (
                <span key={`bot-a-${index}`} className={MARQUEE_WORD_CLASS}>
                  {word}
                </span>
              ))}
            </div>
            <div className="flex items-center gap-[50px] pr-[50px] shrink-0">
              {BOTTOM_MARQUEE_WORDS.map((word, index) => (
                <span key={`bot-b-${index}`} className={MARQUEE_WORD_CLASS}>
                  {word}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div
          className="absolute -top-[125px] left-0 w-[min(376px,24vw)] h-[833px] pointer-events-none z-[2] bg-[linear-gradient(90deg,var(--color-canvas)_22.513%,rgba(19,19,19,0)_100%)]"
          aria-hidden="true"
        />
        <div
          className="absolute -top-[125px] right-0 w-[min(376px,24vw)] h-[833px] pointer-events-none z-[2] bg-[linear-gradient(270deg,var(--color-canvas)_22.513%,rgba(19,19,19,0)_100%)]"
          aria-hidden="true"
        />

        <div
          className={`${PORTFOLIO_CONTAINER_CLASS} relative z-[3] mt-[131px] flex flex-col items-center justify-center gap-[16.775px] text-center max-[860px]:mt-[90px]`}
        >
          <p className="font-sans-hero font-medium text-[32px] leading-normal text-neon-green max-[860px]:text-[24px]">
            Hey There I’m
          </p>
          <h1 className="font-humane font-bold text-[clamp(64px,24vw,310px)] leading-[0.78] text-neon-green whitespace-nowrap tracking-[-0.01em]">
            SNEH MORADIA
          </h1>
          <p className="font-sans-hero font-medium text-[23.238px] leading-[1.375] text-neon-green max-w-[490px] max-[860px]:text-[18px] max-[860px]:px-4">
            Frontend Developer &amp; UI Architect · React, TypeScript &amp; Tailwind CSS
          </p>
          <div className="flex items-center justify-center gap-[35.357px]">
            <a
              className="w-[54.214px] h-[54.214px] inline-flex items-center justify-center rounded-lg transition-[transform,opacity] duration-200 hover:-translate-y-0.5 hover:opacity-88 focus-visible:outline-2 focus-visible:outline-neon-green focus-visible:outline-offset-4"
              href={LINKEDIN_URL}
              target="_blank"
              rel="noreferrer"
              aria-label="Sneh Moradia on LinkedIn"
            >
              <img
                src={heroLinkedinIcon}
                alt=""
                width={54.214}
                height={54.214}
              />
            </a>
            <a
              className="w-[54.214px] h-[54.214px] inline-flex items-center justify-center rounded-lg transition-[transform,opacity] duration-200 hover:-translate-y-0.5 hover:opacity-88 focus-visible:outline-2 focus-visible:outline-neon-green focus-visible:outline-offset-4"
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              aria-label="Sneh Moradia on GitHub"
            >
              <img
                src={heroGithubIcon}
                alt=""
                width={51.155}
                height={49.891}
              />
            </a>
          </div>
        </div>
      </section>

      <main className={`${PORTFOLIO_CONTAINER_CLASS} flex flex-col items-center gap-[30px]`}>
        <section
          className="w-full bg-neon-green rounded-[10px] px-[100px] py-[50px] flex flex-col items-center justify-center max-[1200px]:px-12 max-[1200px]:py-10 max-[860px]:px-6 max-[860px]:py-9"
          id="about"
          aria-labelledby="about-title"
        >
          <div className="w-full max-w-[1282px] flex flex-col items-center gap-[17.776px]">
            <h2
              className="font-humane font-bold text-[74.522px] leading-[0.8883] text-black-blue whitespace-nowrap"
              id="about-title"
            >
              About
            </h2>
            <p className="w-full font-body font-normal text-[26.664px] leading-normal text-black-blue text-left max-[860px]:text-[17px] max-[860px]:leading-[1.6]">
              {ABOUT_COPY}
            </p>
            <div className="w-full flex justify-end">
              <button
                type="button"
                className="bg-dark-blue text-neon-green rounded-[8.888px] h-[50.661px] min-w-[111.988px] px-[20.44px] inline-flex items-center justify-center font-ui font-bold text-[22.22px] leading-normal font-opsz-14 transition-[transform,filter] duration-200 hover:-translate-y-0.5 hover:brightness-110 focus-visible:outline-2 focus-visible:outline-neon-green focus-visible:outline-offset-4 max-[860px]:h-[44px] max-[860px]:text-[18px]"
                onClick={handleMoreClick}
              >
                More...
              </button>
            </div>
          </div>
        </section>

        <section
          className="w-full flex flex-col items-center gap-5"
          id="projects"
          aria-labelledby="projects-title"
        >
          <div className="w-full min-h-[132px] bg-black-blue rounded-[10px] py-[33px] pr-[88.5px] pl-[45px] flex items-center justify-between gap-6 max-[1200px]:px-9 max-[1200px]:py-7 max-[600px]:min-h-0 max-[600px]:px-5 max-[600px]:py-5 max-[600px]:gap-3">
            <h2
              className="font-humane font-bold text-[74.522px] leading-[0.8883] text-white whitespace-nowrap max-[600px]:text-[clamp(40px,12vw,60px)]"
              id="projects-title"
            >
              Recent Projects
            </h2>
            <button
              type="button"
              className="group inline-flex items-center gap-[7px] font-ui font-bold text-[22.22px] leading-normal font-opsz-14 text-white whitespace-nowrap transition-[color,transform] duration-200 hover:text-neon-green focus-visible:outline-2 focus-visible:outline-neon-green focus-visible:outline-offset-4 max-[600px]:text-[16px]"
              onClick={handleSeeAllClick}
            >
              <span>See all</span>
              <img
                src={arrowRightIcon}
                alt=""
                width={22}
                height={22}
                className="transition-transform duration-200 group-hover:translate-x-[3px]"
              />
            </button>
          </div>

          <div className={PROJECTS_GRID_CLASS}>
            {featuredProjects.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                variant="home"
                onSelect={handleOpenProject}
              />
            ))}
          </div>
        </section>

        <section
          className="w-full min-h-[319px] bg-neon-green rounded-[10px] p-12 flex items-stretch justify-between gap-12 max-[860px]:flex-col max-[860px]:px-6 max-[860px]:py-8 max-[860px]:gap-8"
          id="contact"
          aria-labelledby="contact-title"
        >
          <div className="flex flex-col items-start text-black-blue text-left">
            <h2
              className="font-humane font-bold text-[141.141px] leading-[0.8883] text-black-blue whitespace-nowrap max-[1200px]:text-[108px] max-[860px]:text-[clamp(72px,18vw,110px)]"
              id="contact-title"
            >
              Get in Touch
            </h2>
            <p className="font-body font-normal text-[25px] leading-normal text-black-blue max-w-[465px] max-[860px]:text-[20px]">
              If you are interested in my work or want to provide feedback about
              this website, I am open to exchanging ideas .
            </p>
          </div>

          <div className="flex flex-col items-end justify-between py-2.5 gap-6 max-[860px]:items-start max-[860px]:p-0">
            <div className="flex flex-col items-end max-[860px]:items-start">
              <p className="font-body font-bold text-[25px] leading-normal text-black-blue text-right whitespace-nowrap max-[860px]:text-left">
                Follow me on
              </p>
              <div className="flex items-center justify-center gap-[5.165px]">
                {CONTACT_SOCIALS.map((social) => (
                  <a
                    key={social.id}
                    href={social.href}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center rounded-[6px] transition-[transform,opacity] duration-200 hover:-translate-y-0.5 hover:opacity-78 focus-visible:outline-2 focus-visible:outline-neon-green focus-visible:outline-offset-4"
                    aria-label={social.name}
                    style={{ width: social.width, height: social.height }}
                  >
                    <img
                      src={social.iconSrc}
                      alt=""
                      width={social.width}
                      height={social.height}
                    />
                  </a>
                ))}
              </div>
            </div>

            <button
              type="button"
              className="border-2 border-black rounded-[17px] px-5 py-2.5 max-[640px]:px-4 max-[640px]:py-2 inline-flex items-center justify-center gap-[14px] max-[640px]:gap-2.5 font-body font-bold text-[25px] max-[640px]:text-[20px] leading-normal text-black-blue whitespace-nowrap cursor-pointer transition-[background-color,transform] duration-200 hover:bg-[rgba(22,27,34,0.08)] hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-black-blue focus-visible:outline-offset-4"
              onClick={handleContactClick}
            >
              <span>Contact Me</span>
              <img
                src={contactSendIcon}
                alt=""
                width={27.015}
                height={25.245}
              />
            </button>
          </div>
        </section>

        <Footer onNavigatePage={onNavigatePage} />
      </main>

      {modal?.type === 'about' && (
        <Modal
          title="About Sneh Moradia"
          titleId="about-modal-title"
          onClose={() => setModal(null)}
        >
          <p className={MODAL_BODY_TEXT_CLASS}>{ABOUT_COPY}</p>
          <div className="flex flex-wrap gap-2.5">
            {ABOUT_SKILLS.map((skill) => (
              <span key={skill} className={MODAL_TAG_CLASS}>
                {skill}
              </span>
            ))}
          </div>
        </Modal>
      )}

      {modal?.type === 'project' && (
        <ProjectModal
          project={modal.project}
          onClose={() => setModal(null)}
        />
      )}

      {modal?.type === 'contact' && (
        <Modal
          title="Send a Message"
          titleId="contact-modal-title"
          onClose={() => setModal(null)}
        >
          {contactSent ? (
            <p className={MODAL_BODY_TEXT_CLASS}>
              Thanks for reaching out! Your message has been sent to{' '}
              <span className="text-neon-green font-semibold">
                {CONTACT_EMAIL}
              </span>
              .
            </p>
          ) : (
            <form className="flex flex-col gap-3.5" onSubmit={handleContactSubmit}>
              {contactError && (
                <p className="text-[14px] text-[#ff7b72]">{contactError}</p>
              )}
              <label className="flex flex-col gap-1.5 font-ui text-[14px] font-bold text-[#d0d7de]">
                Name
                <input
                  type="text"
                  name="name"
                  required
                  placeholder="Your name"
                  className={CONTACT_INPUT_CLASS}
                />
              </label>
              <label className="flex flex-col gap-1.5 font-ui text-[14px] font-bold text-[#d0d7de]">
                Email
                <input
                  type="email"
                  name="email"
                  required
                  placeholder="you@example.com"
                  className={CONTACT_INPUT_CLASS}
                />
              </label>
              <label className="flex flex-col gap-1.5 font-ui text-[14px] font-bold text-[#d0d7de]">
                Message
                <textarea
                  name="message"
                  required
                  rows={4}
                  placeholder="Share an idea, project, or feedback..."
                  className={CONTACT_INPUT_CLASS}
                />
              </label>
              <button
                type="submit"
                disabled={contactSending}
                className="self-end bg-neon-green text-black-blue font-ui font-bold text-[16px] px-6 py-3 rounded-[10px] hover:brightness-105 disabled:opacity-60"
              >
                {contactSending ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          )}
        </Modal>
      )}
    </div>
  );
}
