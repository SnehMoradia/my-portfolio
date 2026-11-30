import { useState } from 'react';
import arrowLeftIcon from '../assets/arrow-left.svg';
import laptopCodeIcon from '../assets/laptop-code.svg';
import githubDarkIcon from '../assets/github-dark.svg';
import {
  ALL_PROJECTS,
  type NavItem,
  type PageId,
  type ProjectItem,
} from '../data/portfolio';
import Navbar from './Navbar';
import Footer from './Footer';
import ProjectBanner from './ProjectBanner';
import ProjectModal from './ProjectModal';
import { handlePortfolioNav } from './navigation';
import { PAGE_SHELL_CLASS, PORTFOLIO_CONTAINER_CLASS } from './uiClasses';

export interface ProjectDescriptionPageProps {
  className?: string;
  project?: ProjectItem;
  onBack?: () => void;
  onNavigatePage?: (
    page: PageId,
    sectionId?: string,
    projectId?: string,
  ) => void;
}

const ACTION_BTN_CLASS =
  'w-[226px] h-[60px] bg-neon-green text-black-blue rounded-[10px] inline-flex items-center justify-center gap-[8.446px] font-ui font-bold text-[22.92px] leading-[0.8794] font-opsz-14 transition-[transform,filter] duration-200 hover:-translate-y-0.5 hover:brightness-106 focus-visible:outline-2 focus-visible:outline-neon-green focus-visible:outline-offset-4 max-[640px]:flex-[1_1_180px]';

export default function ProjectDescriptionPage({
  className,
  project = ALL_PROJECTS[0],
  onBack,
  onNavigatePage,
}: ProjectDescriptionPageProps) {
  const [showDemoModal, setShowDemoModal] = useState(false);

  const handleSelectNav = (item: NavItem) => {
    handlePortfolioNav(item, {
      currentPage: 'project-detail',
      onNavigatePage,
    });
  };

  const handleBackClick = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (onNavigatePage) {
      onNavigatePage('projects');
      return;
    }
    window.history.back();
  };

  return (
    <div className={className ? `${PAGE_SHELL_CLASS} ${className}` : PAGE_SHELL_CLASS}>
      <Navbar activeNav="projects" onSelectNav={handleSelectNav} />

      <main className={`${PORTFOLIO_CONTAINER_CLASS} flex flex-col items-start gap-[30px]`}>
        <button
          type="button"
          className="h-12 min-w-[102px] px-3 py-[11px] bg-black-blue rounded-[10px] inline-flex items-center justify-center gap-[5px] font-ui font-bold text-[20.039px] leading-[0.8794] font-opsz-14 text-white transition-[transform,background-color] duration-200 hover:-translate-x-0.5 hover:bg-dark-blue focus-visible:outline-2 focus-visible:outline-neon-green focus-visible:outline-offset-4"
          onClick={handleBackClick}
        >
          <img src={arrowLeftIcon} alt="" width={25} height={25} />
          <span>Back</span>
        </button>

        <div className="w-full flex flex-col items-start gap-[30px]">
          <section
            className="w-full max-w-[1378.245px] flex items-center gap-[40.705px] max-[1080px]:flex-col max-[1080px]:items-start max-[1080px]:gap-7"
            aria-labelledby="project-detail-title"
          >
            <div className="shrink-0 max-[1400px]:w-[min(812.444px,56vw)] max-[1080px]:w-full">
              <ProjectBanner project={project} size="large" />
            </div>

            <div className="flex-1 min-w-0 max-w-[525.095px] flex flex-col items-start justify-center gap-[16.282px] text-left max-[1080px]:max-w-full">
              <h1
                className="font-ui font-bold text-[44.756px] leading-[0.8794] font-opsz-14 text-white max-[640px]:text-[34px]"
                id="project-detail-title"
              >
                {project.title}
              </h1>
              <p className="font-ui font-medium text-[25.78px] leading-[0.8794] font-opsz-14 text-neon-green max-[640px]:text-[20px]">
                {project.category}
              </p>
              <p className="font-ui font-normal text-[21.709px] leading-normal font-opsz-14 text-grey max-[640px]:text-[18px]">
                {project.detailDescription}
              </p>

              <div className="flex flex-col items-start gap-[6.784px]">
                <h2 className="font-ui font-bold text-[27.137px] leading-[0.8794] font-opsz-14 text-white">
                  Tech Stack
                </h2>
                <img
                  src={project.techStackSrc}
                  alt={project.techStackAlt}
                  className="w-[260.587px] max-w-full h-[57.546px] object-contain pointer-events-none"
                />
              </div>

              <div className="flex items-center gap-2.5 flex-wrap max-[640px]:w-full max-[640px]:grid max-[640px]:grid-cols-2">
                {project.demoUrl ? (
                  <a
                    href={project.demoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className={ACTION_BTN_CLASS}
                  >
                    <img
                      src={laptopCodeIcon}
                      alt=""
                      width={31.6733}
                      height={25.3386}
                    />
                    <span>Demo</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    className={ACTION_BTN_CLASS}
                    onClick={() => setShowDemoModal(true)}
                  >
                    <img
                      src={laptopCodeIcon}
                      alt=""
                      width={31.6733}
                      height={25.3386}
                    />
                    <span>Demo</span>
                  </button>
                )}
                <a
                  href={project.githubUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={ACTION_BTN_CLASS}
                >
                  <img
                    src={githubDarkIcon}
                    alt=""
                    width={25.6028}
                    height={24.971}
                  />
                  <span>GitHub</span>
                </a>
              </div>
            </div>
          </section>

          <section
            className="w-full min-h-[332px] bg-black-blue rounded-[10px] px-[46px] py-[39px] flex flex-col items-start justify-center gap-[11px] text-left max-[640px]:px-6 max-[640px]:py-7"
            aria-labelledby="main-features-heading"
          >
            <h2
              className="font-ui font-bold text-[44.756px] leading-[0.8794] font-opsz-14 text-neon-green max-[640px]:text-[34px]"
              id="main-features-heading"
            >
              Main Features
            </h2>

            <ul className="w-full list-disc m-0 pl-[45px] flex flex-col gap-[11px] max-[640px]:pl-6">
              {project.mainFeatures.map((feature) => (
                <li
                  key={feature.title}
                  className="text-white marker:text-[24px] marker:text-white"
                >
                  <h3 className="font-ui font-bold text-[30px] leading-normal font-opsz-14 text-white max-[640px]:text-[22px]">
                    {feature.title}
                  </h3>
                  <p className="font-ui font-normal text-[25px] leading-normal font-opsz-14 text-grey max-[640px]:text-[18px]">
                    {feature.description}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <Footer onNavigatePage={onNavigatePage} />
      </main>

      {showDemoModal && (
        <ProjectModal project={project} onClose={() => setShowDemoModal(false)} />
      )}
    </div>
  );
}
