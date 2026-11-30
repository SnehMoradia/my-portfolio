import { useState } from 'react';
import {
  ALL_PROJECTS,
  type NavItem,
  type PageId,
  type ProjectItem,
} from '../data/portfolio';
import Navbar from './Navbar';
import Footer from './Footer';
import ProjectCard from './ProjectCard';
import ProjectModal from './ProjectModal';
import { handlePortfolioNav } from './navigation';
import {
  PAGE_SHELL_CLASS,
  PORTFOLIO_CONTAINER_CLASS,
  PROJECTS_GRID_CLASS,
  SUBPAGE_HEADER_CLASS,
  SUBPAGE_TITLE_CLASS,
} from './uiClasses';

export interface ProjectsPageProps {
  className?: string;
  projects?: ProjectItem[];
  onNavigatePage?: (
    page: PageId,
    sectionId?: string,
    projectId?: string,
  ) => void;
}

export default function ProjectsPage({
  className,
  projects = ALL_PROJECTS,
  onNavigatePage,
}: ProjectsPageProps) {
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);

  const handleSelectNav = (item: NavItem) => {
    handlePortfolioNav(item, {
      currentPage: 'projects',
      onNavigatePage,
    });
  };

  const handleOpenProject = (project: ProjectItem) => {
    if (onNavigatePage) {
      onNavigatePage('project-detail', undefined, project.id);
      return;
    }
    setSelectedProject(project);
  };

  return (
    <div className={className ? `${PAGE_SHELL_CLASS} ${className}` : PAGE_SHELL_CLASS}>
      <Navbar activeNav="projects" onSelectNav={handleSelectNav} />

      <main className={`${PORTFOLIO_CONTAINER_CLASS} flex flex-col items-center gap-[30px]`}>
        <section
          className="w-full flex flex-col items-center gap-5"
          aria-labelledby="projects-page-title"
        >
          <div className={SUBPAGE_HEADER_CLASS}>
            <h1 className={SUBPAGE_TITLE_CLASS} id="projects-page-title">
              PROJECTS
            </h1>
          </div>

          <div className={PROJECTS_GRID_CLASS}>
            {projects.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                variant="projects"
                onSelect={handleOpenProject}
              />
            ))}
          </div>
        </section>

        <Footer onNavigatePage={onNavigatePage} />
      </main>

      {selectedProject && (
        <ProjectModal
          project={selectedProject}
          onClose={() => setSelectedProject(null)}
        />
      )}
    </div>
  );
}
