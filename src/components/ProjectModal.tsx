import type { ProjectItem } from '../data/portfolio';
import Modal from './Modal';

export interface ProjectModalProps {
  project: ProjectItem;
  onClose: () => void;
}

export default function ProjectModal({ project, onClose }: ProjectModalProps) {
  return (
    <Modal title={project.title} titleId="project-modal-title" onClose={onClose}>
      {project.thumbnailSrc && (
        <img
          src={project.thumbnailSrc}
          alt={project.thumbnailAlt}
          className="w-full rounded-[10px] object-cover"
        />
      )}
      <p className="font-body text-[17px] leading-[1.6] text-[#d0d7de]">
        {project.description}
      </p>
      <ul className="m-0 pl-5 flex flex-col gap-2 text-grey text-[15px] leading-normal list-disc">
        {project.highlights.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2.5">
        {project.technologies.map((tech) => (
          <span
            key={tech}
            className="bg-dark-blue text-neon-green border border-[rgba(213,255,63,0.25)] rounded-full px-3.5 py-1.5 font-ui text-[14px] font-bold"
          >
            {tech}
          </span>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-white/10">
        {project.demoUrl && (
          <a
            href={project.demoUrl}
            target="_blank"
            rel="noreferrer"
            className="bg-dark-blue text-white border border-white/15 font-ui font-bold text-[14px] px-4 py-2 rounded-lg hover:border-neon-green hover:text-neon-green transition-colors"
          >
            Live Demo ↗
          </a>
        )}
        <a
          href={project.githubUrl}
          target="_blank"
          rel="noreferrer"
          className="bg-neon-green text-black-blue font-ui font-bold text-[14px] px-4 py-2 rounded-lg hover:brightness-105 transition-[filter]"
        >
          View on GitHub ↗
        </a>
      </div>
    </Modal>
  );
}
