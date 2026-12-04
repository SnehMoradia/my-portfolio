import { useState } from 'react';
import portraitImg from '../assets/avatar-sneh.svg';
import documentIcon from '../assets/document-icon.svg';
import aboutMediaLinksSvg from '../assets/about-media-links.svg';
import {
  ABOUT_MEDIA_LINKS,
  ABOUT_PAGE_SKILLS,
  RESUME_SUMMARY_TEXT,
  type NavItem,
  type PageId,
} from '../data/portfolio';
import Navbar from './Navbar';
import Footer from './Footer';
import Modal from './Modal';
import { handlePortfolioNav } from './navigation';
import {
  PAGE_SHELL_CLASS,
  PORTFOLIO_CONTAINER_CLASS,
  SUBPAGE_HEADER_CLASS,
  SUBPAGE_TITLE_CLASS,
} from './uiClasses';

export interface AboutPageProps {
  className?: string;
  onNavigatePage?: (
    page: PageId,
    sectionId?: string,
    projectId?: string,
  ) => void;
}

export default function AboutPage({
  className,
  onNavigatePage,
}: AboutPageProps) {
  const [showResumeModal, setShowResumeModal] = useState(false);

  const handleSelectNav = (item: NavItem) => {
    handlePortfolioNav(item, {
      currentPage: 'about',
      onNavigatePage,
    });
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

  return (
    <div className={className ? `${PAGE_SHELL_CLASS} ${className}` : PAGE_SHELL_CLASS}>
      <Navbar activeNav="about" onSelectNav={handleSelectNav} />

      <main className={`${PORTFOLIO_CONTAINER_CLASS} flex flex-col items-center gap-[30px]`}>
        <section
          className="w-full flex flex-col items-center gap-[30px]"
          aria-labelledby="about-page-title"
        >
          <div className={SUBPAGE_HEADER_CLASS}>
            <h1 className={SUBPAGE_TITLE_CLASS} id="about-page-title">
              ABOUT
            </h1>
          </div>

          <div className="w-full min-h-[624px] bg-black-blue rounded-[10px] px-[54px] py-[46px] flex items-center justify-center overflow-hidden max-[1280px]:p-9 max-[640px]:p-6">
            <div className="w-full flex items-center justify-center gap-[17.702px] max-[1024px]:flex-col max-[1024px]:gap-7">
              <img
                src={portraitImg}
                alt="Portrait of Sneh Moradia"
                className="w-[531.058px] h-[531.058px] rounded-[17.702px] object-cover shrink-0 max-[1280px]:w-[400px] max-[1280px]:h-[400px] max-[1024px]:w-[min(100%,480px)] max-[1024px]:h-auto max-[1024px]:aspect-square"
              />

              <div className="flex-1 max-w-[821px] flex flex-col items-start justify-center gap-5 max-[1024px]:max-w-full">
                <p className="font-body font-normal text-[20px] leading-normal text-white text-left max-[640px]:text-[17px]">
                  {'I\'m Sneh Moradia, a Frontend Developer and UI Architect at\u00A0'}
                  <span className="text-neon-green">
                    Acquaint Softtech in Ahmedabad, India
                  </span>
                  {'. My passion lies in crafting fast, accessible, and user-centric interfaces. I specialize in\u00A0'}
                  <span className="text-neon-green">
                    React, TypeScript, Tailwind CSS, and GSAP
                  </span>
                  {', turning complex design systems into clean, responsive production web applications. Alongside client engineering, I build open-source Tailwind CSS tooling including\u00A0'}
                  <span className="text-neon-green">
                    tailwindcss-swiper-slider and tailwindcss-hexcolor
                  </span>
                  {', helping teams configure expressive UI components without unnecessary JavaScript boilerplate. I also work across\u00A0'}
                  <span className="text-neon-green">
                    Node.js, Express, PHP, and WordPress
                  </span>
                  {'\u00A0to deliver full-stack digital products end to end. Whether you\'re\u00A0'}
                  <span className="text-neon-green">
                    looking for a dedicated frontend engineer, a UI architect, or an open-source collaborator,
                  </span>
                  {' I’m always excited to connect and build standout web experiences together!'}
                </p>

                <button
                  type="button"
                  className="border-[1.408px] border-neon-green rounded-[7.039px] h-[49px] min-w-[197px] px-3.5 inline-flex items-center justify-center gap-2.5 font-body font-bold text-[15.487px] leading-normal text-neon-green whitespace-nowrap transition-[background-color,transform] duration-200 hover:bg-[rgba(213,255,63,0.1)] hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-neon-green focus-visible:outline-offset-4"
                  onClick={() => setShowResumeModal(true)}
                >
                  <img
                    src={documentIcon}
                    alt=""
                    width={29.566}
                    height={29.566}
                  />
                  <span>Download Resume</span>
                </button>
              </div>
            </div>
          </div>

          <div className="w-full min-h-[177px] flex items-stretch gap-[30px] max-[1024px]:flex-col">
            <section
              className="group relative flex-1 min-w-0 min-h-[177px] bg-black-blue rounded-[10px] overflow-hidden flex flex-col"
              aria-labelledby="skills-heading"
            >
              <h2
                className="relative z-[3] mt-6 ml-[38px] font-ui font-bold text-[27.4px] leading-normal font-opsz-14 text-white text-left whitespace-nowrap max-[640px]:ml-6"
                id="skills-heading"
              >
                Skills
              </h2>

              <div className="relative mt-[23px] h-[59px] overflow-hidden w-full">
                <div className="flex items-center w-max will-change-transform animate-skills-marquee motion-reduce:animate-none group-hover:[animation-play-state:paused]">
                  <div className="flex items-center gap-[34.17px] pr-[34.17px] shrink-0">
                    {ABOUT_PAGE_SKILLS.map((skill) => (
                      <img
                        key={`a-${skill.id}`}
                        src={skill.iconSrc}
                        alt={skill.name}
                        title={skill.name}
                        className="w-[58.914px] h-[58.914px] object-cover shrink-0"
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-[34.17px] pr-[34.17px] shrink-0" aria-hidden="true">
                    {ABOUT_PAGE_SKILLS.map((skill) => (
                      <img
                        key={`b-${skill.id}`}
                        src={skill.iconSrc}
                        alt=""
                        className="w-[58.914px] h-[58.914px] object-cover shrink-0"
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div
                className="absolute left-0 top-[59px] w-[184px] h-[102px] pointer-events-none z-[2] bg-[linear-gradient(90deg,var(--color-black-blue)_19.091%,rgba(22,27,34,0.81)_40.1%,rgba(0,0,0,0)_83.986%)] max-[640px]:w-[72px]"
                aria-hidden="true"
              />
              <div
                className="absolute right-0 top-[61px] w-[188px] h-[102px] pointer-events-none z-[2] bg-[linear-gradient(270deg,var(--color-black-blue)_21.633%,rgba(22,27,34,0.83)_37.169%,rgba(0,0,0,0)_100%)] max-[640px]:w-[72px]"
                aria-hidden="true"
              />
            </section>

            <section
              className="w-[451px] min-h-[177px] bg-black-blue rounded-[10px] flex items-center justify-center shrink-0 overflow-hidden max-[1024px]:w-full max-[1024px]:min-h-[132px]"
              aria-label="Social media links"
            >
              <div className="relative w-[286.644px] h-[43.254px]">
                <img
                  src={aboutMediaLinksSvg}
                  alt=""
                  width={286.644}
                  height={43.254}
                />
                {ABOUT_MEDIA_LINKS.map((link) => (
                  <a
                    key={link.id}
                    href={link.href}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={link.name}
                    className="absolute -top-1 -bottom-1 rounded-[6px] transition-colors duration-200 hover:bg-[rgba(213,255,63,0.12)] focus-visible:outline-2 focus-visible:outline-neon-green focus-visible:outline-offset-4"
                    style={{
                      left: `${link.leftPercent}%`,
                      width: `${link.widthPercent}%`,
                    }}
                  />
                ))}
              </div>
            </section>
          </div>
        </section>

        <Footer onNavigatePage={onNavigatePage} />
      </main>

      {showResumeModal && (
        <Modal
          title="Sneh Moradia — Resume Summary"
          titleId="resume-modal-title"
          onClose={() => setShowResumeModal(false)}
        >
          <pre className="w-full max-w-full bg-canvas border border-[#262c36] rounded-[10px] p-4 font-body text-[14px] leading-[1.55] text-[#d0d7de] whitespace-pre-wrap [overflow-wrap:anywhere] overflow-x-hidden m-0">
            {RESUME_SUMMARY_TEXT}
          </pre>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              className="bg-neon-green text-black-blue font-ui font-bold text-[15px] px-5 py-2.5 rounded-lg inline-flex items-center justify-center hover:brightness-106 focus-visible:outline-2 focus-visible:outline-neon-green focus-visible:outline-offset-4"
              onClick={handleDownloadResume}
            >
              Save Resume (.txt)
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
