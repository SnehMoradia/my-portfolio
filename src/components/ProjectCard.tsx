import type { ProjectItem } from '../data/portfolio';
import ProjectBanner from './ProjectBanner';

export interface ProjectCardProps {
  project: ProjectItem;
  variant?: 'home' | 'projects';
  onSelect: (project: ProjectItem) => void;
}

export default function ProjectCard({
  project,
  variant = 'home',
  onSelect,
}: ProjectCardProps) {
  return (
    <article
      className={`w-full bg-black-blue rounded-[20px] overflow-hidden flex flex-col text-left cursor-pointer transition-[transform,box-shadow] duration-250 ease-out hover:-translate-y-1 hover:shadow-[0_18px_36px_rgba(0,0,0,0.45)] focus-visible:outline-2 focus-visible:outline-neon-green focus-visible:outline-offset-4 max-[860px]:h-auto max-[860px]:min-h-[480px] max-[600px]:min-h-0 ${
        variant === 'projects' ? 'min-h-[545px]' : 'min-h-[532px]'
      }`}
      tabIndex={0}
      role="button"
      onClick={() => onSelect(project)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect(project);
        }
      }}
    >
      <ProjectBanner project={project} />

      <div className="flex-1 w-full px-5 py-[30px] flex flex-col items-start gap-2">
        <h3 className="font-ui font-bold text-[32.985px] leading-[0.8794] font-opsz-14 text-white whitespace-nowrap max-w-full overflow-hidden text-ellipsis max-[600px]:text-[24px] max-[600px]:whitespace-normal max-[600px]:leading-[1.1]">
          {project.title}
        </h3>
        <p
          className={`font-body font-medium text-[19px] text-neon-green whitespace-nowrap ${
            variant === 'projects' ? 'leading-normal' : 'leading-[0.8794]'
          }`}
        >
          {project.category}
        </p>
        <p className="font-body font-normal text-[16px] leading-normal text-grey max-w-[390px]">
          {project.description}
        </p>
        <img
          src={project.techStackSrc}
          alt={project.techStackAlt}
          className="w-[240px] h-[53px] object-cover mt-auto pointer-events-none max-[600px]:w-full max-[600px]:max-w-[220px] max-[600px]:h-auto max-[600px]:object-contain"
        />
      </div>
    </article>
  );
}
