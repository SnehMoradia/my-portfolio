import { useMemo, useState } from 'react';
import {
  BANNER_BACKGROUNDS,
  DEFAULT_TECH_STACK_SRC,
  GITHUB_URL,
  THUMBNAIL_PRESETS,
  type ProjectBannerVariant,
  type ProjectFeature,
  type ProjectItem,
} from '../../data/portfolio';
import { slugify } from '../../data/portfolioStore';
import ProjectBanner from '../ProjectBanner';
import {
  ADMIN_CARD_CLASS,
  ADMIN_INPUT_CLASS,
  ADMIN_LABEL_CLASS,
  ADMIN_PRIMARY_BTN_CLASS,
  ADMIN_SECONDARY_BTN_CLASS,
  HUE_PRESETS,
} from './adminClasses';

export interface ProjectAdminSectionProps {
  projects: ProjectItem[];
  onAddProject: (project: ProjectItem) => Promise<void>;
  onUpdateProject: (originalId: string, project: ProjectItem) => Promise<void>;
  onMoveProjectUp: (projectId: string) => Promise<void>;
  onDeleteProject: (projectId: string) => Promise<void>;
  onViewProject: (projectId: string) => void;
}

interface ProjectDraft {
  id: string;
  title: string;
  category: string;
  description: string;
  detailDescription: string;
  githubUrl: string;
  demoUrl: string;
  bannerBgKey: 'sky' | 'waves';
  bannerVariant: ProjectBannerVariant;
  hueTintColor: string;
  thumbnailSrc: string;
  thumbnailAlt: string;
  techStackAlt: string;
  technologiesText: string;
  highlightsText: string;
  mainFeatures: ProjectFeature[];
}

const BANNER_VARIANTS: Array<{ value: ProjectBannerVariant; label: string }> = [
  { value: 'portfolio', label: 'Portfolio (Teal + Sky)' },
  { value: 'swiper', label: 'Swiper Plugin (Teal + Sky)' },
  { value: 'hexcolor', label: 'Hexcolor Plugin (Teal + Waves)' },
  { value: 'weather', label: 'Weather (Deep Blue + Waves)' },
  { value: 'cred', label: 'Cred Clone (Teal + Sky)' },
  { value: 'auth', label: 'User Auth (Teal + Waves)' },
  { value: 'todo', label: 'Work in Progress (Todo Art)' },
  { value: 'qr', label: 'QR Scanner (Teal + Sky)' },
  { value: 'playlist', label: 'Playlist (Teal + Sky)' },
];

function projectToDraft(project: ProjectItem): ProjectDraft {
  const isWaves =
    project.bannerBgSrc === BANNER_BACKGROUNDS.waves ||
    project.bannerBgSrc.includes('waves-bg');

  return {
    id: project.id,
    title: project.title,
    category: project.category,
    description: project.description,
    detailDescription: project.detailDescription,
    githubUrl: project.githubUrl,
    demoUrl: project.demoUrl ?? '',
    bannerBgKey: isWaves ? 'waves' : 'sky',
    bannerVariant: project.bannerVariant,
    hueTintColor: project.hueTintColor ?? '',
    thumbnailSrc: project.thumbnailSrc ?? '',
    thumbnailAlt: project.thumbnailAlt,
    techStackAlt: project.techStackAlt,
    technologiesText: project.technologies.join(', '),
    highlightsText: project.highlights.join('\n'),
    mainFeatures:
      project.mainFeatures.length > 0
        ? project.mainFeatures.map((f) => ({ ...f }))
        : [{ title: '', description: '' }],
  };
}

function createEmptyProjectDraft(): ProjectDraft {
  return {
    id: '',
    title: '',
    category: 'Frontend',
    description: '',
    detailDescription: '',
    githubUrl: GITHUB_URL,
    demoUrl: '',
    bannerBgKey: 'sky',
    bannerVariant: 'portfolio',
    hueTintColor: '#d5ff3f',
    thumbnailSrc: THUMBNAIL_PRESETS[0].src,
    thumbnailAlt: 'Project preview screenshot',
    techStackAlt: 'React, TypeScript, Tailwind CSS, and Figma icons',
    technologiesText: 'React, TypeScript, Tailwind CSS',
    highlightsText: '',
    mainFeatures: [{ title: '', description: '' }],
  };
}

export default function ProjectAdminSection({
  projects,
  onAddProject,
  onUpdateProject,
  onMoveProjectUp,
  onDeleteProject,
  onViewProject,
}: ProjectAdminSectionProps) {
  const [editingId, setEditingId] = useState<string | null>(
    projects[0]?.id ?? null,
  );
  const [slugTouched, setSlugTouched] = useState(true);
  const [draft, setDraft] = useState<ProjectDraft>(() =>
    projects[0] ? projectToDraft(projects[0]) : createEmptyProjectDraft(),
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [statusMessage, setStatusMessage] = useState<{
    text: string;
    projectId?: string;
  } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (project) =>
        project.title.toLowerCase().includes(q) ||
        project.category.toLowerCase().includes(q) ||
        project.technologies.some((tech) => tech.toLowerCase().includes(q)),
    );
  }, [projects, searchQuery]);

  const selectProjectToEdit = (project: ProjectItem) => {
    setEditingId(project.id);
    setSlugTouched(true);
    setDraft(projectToDraft(project));
    setErrorMessage(null);
    setStatusMessage(null);
  };

  const startNewProject = () => {
    setEditingId(null);
    setSlugTouched(false);
    setDraft(createEmptyProjectDraft());
    setErrorMessage(null);
    setStatusMessage(null);
  };

  const handleTitleChange = (title: string) => {
    setDraft((prev) => ({
      ...prev,
      title,
      id: !editingId && !slugTouched ? slugify(title) : prev.id,
    }));
  };

  const handleFeatureChange = (
    index: number,
    field: 'title' | 'description',
    value: string,
  ) => {
    setDraft((prev) => ({
      ...prev,
      mainFeatures: prev.mainFeatures.map((feat, i) =>
        i === index ? { ...feat, [field]: value } : feat,
      ),
    }));
  };

  const addFeature = () => {
    setDraft((prev) => ({
      ...prev,
      mainFeatures: [...prev.mainFeatures, { title: '', description: '' }],
    }));
  };

  const removeFeature = (index: number) => {
    setDraft((prev) => ({
      ...prev,
      mainFeatures:
        prev.mainFeatures.length > 1
          ? prev.mainFeatures.filter((_, i) => i !== index)
          : prev.mainFeatures,
    }));
  };

  const handleThumbnailUpload = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraft((prev) => ({ ...prev, thumbnailSrc: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const buildPreviewProject = (): ProjectItem => ({
    id: slugify(draft.id || draft.title) || 'preview',
    title: draft.title.trim() || 'Untitled Project',
    category: draft.category.trim() || 'Frontend',
    description: draft.description.trim(),
    detailDescription: draft.detailDescription.trim() || draft.description.trim(),
    mainFeatures: draft.mainFeatures,
    githubUrl: draft.githubUrl.trim() || GITHUB_URL,
    demoUrl: draft.demoUrl.trim() || undefined,
    thumbnailSrc: draft.thumbnailSrc.trim() || undefined,
    thumbnailAlt: draft.thumbnailAlt.trim() || `${draft.title || 'Project'} preview`,
    bannerBgSrc: BANNER_BACKGROUNDS[draft.bannerBgKey],
    bannerVariant: draft.bannerVariant,
    hueTintColor: draft.hueTintColor.trim() || undefined,
    techStackSrc: DEFAULT_TECH_STACK_SRC,
    techStackAlt: draft.techStackAlt.trim() || 'Tech stack icons',
    technologies: draft.technologiesText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean),
    highlights: draft.highlightsText
      .split('\n')
      .map((h) => h.trim())
      .filter(Boolean),
  });

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSaving) return;
    setErrorMessage(null);

    const trimmedTitle = draft.title.trim();
    const resolvedSlug = slugify(draft.id || trimmedTitle);
    if (!trimmedTitle || !resolvedSlug) {
      setErrorMessage('Please enter a valid project title and slug.');
      return;
    }

    const collision = projects.some(
      (project) => project.id === resolvedSlug && project.id !== editingId,
    );
    if (collision) {
      setErrorMessage(
        `A project with slug "${resolvedSlug}" already exists. Choose a unique slug.`,
      );
      return;
    }

    const features = draft.mainFeatures
      .map((f) => ({
        title: f.title.trim(),
        description: f.description.trim(),
      }))
      .filter((f) => f.title || f.description);

    const technologies = draft.technologiesText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const highlights = draft.highlightsText
      .split('\n')
      .map((h) => h.trim())
      .filter(Boolean);

    const nextProject: ProjectItem = {
      id: resolvedSlug,
      title: trimmedTitle,
      category: draft.category.trim() || 'Frontend',
      description: draft.description.trim(),
      detailDescription:
        draft.detailDescription.trim() || draft.description.trim(),
      mainFeatures:
        features.length > 0
          ? features
          : [
              {
                title: 'Core Functionality:',
                description: draft.description.trim(),
              },
            ],
      githubUrl: draft.githubUrl.trim() || GITHUB_URL,
      demoUrl: draft.demoUrl.trim() || undefined,
      thumbnailSrc: draft.thumbnailSrc.trim() || undefined,
      thumbnailAlt:
        draft.thumbnailAlt.trim() || `${trimmedTitle} preview screenshot`,
      bannerBgSrc: BANNER_BACKGROUNDS[draft.bannerBgKey],
      bannerVariant: draft.bannerVariant,
      hueTintColor: draft.hueTintColor.trim() || undefined,
      techStackSrc: DEFAULT_TECH_STACK_SRC,
      techStackAlt:
        draft.techStackAlt.trim() || 'React, TypeScript, and Tailwind CSS icons',
      technologies: technologies.length > 0 ? technologies : ['React'],
      highlights:
        highlights.length > 0 ? highlights : [draft.description.trim()],
    };

    setIsSaving(true);
    try {
      if (editingId) {
        await onUpdateProject(editingId, nextProject);
        setEditingId(nextProject.id);
        setStatusMessage({
          text: `Updated "${nextProject.title}" on server.`,
          projectId: nextProject.id,
        });
      } else {
        await onAddProject(nextProject);
        setEditingId(nextProject.id);
        setSlugTouched(true);
        setStatusMessage({
          text: `Added "${nextProject.title}" on server.`,
          projectId: nextProject.id,
        });
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to save project.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const selectedPreset = THUMBNAIL_PRESETS.find(
    (preset) => preset.src === draft.thumbnailSrc,
  );

  return (
    <div className="w-full grid grid-cols-[1fr_1.35fr] gap-6 items-start max-[1080px]:grid-cols-1">
      <div className={`${ADMIN_CARD_CLASS} flex flex-col gap-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-ui font-bold text-[22px] font-opsz-14 text-white">
            Projects ({projects.length})
          </h2>
          <button
            type="button"
            onClick={startNewProject}
            className={ADMIN_PRIMARY_BTN_CLASS}
          >
            + Add Project
          </button>
        </div>

        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search projects by title, category, or tech..."
          className={ADMIN_INPUT_CLASS}
          aria-label="Search projects"
        />

        <p className="font-body text-[13px] text-grey">
          The first 3 projects appear in the <strong className="text-white">Recent Projects</strong> section on the Home page. Use <strong className="text-white">Move Up</strong> to reorder.
        </p>

        <div className="flex flex-col gap-3 max-h-[720px] overflow-y-auto pr-1">
          {filteredProjects.map((project) => {
            const globalIndex = projects.findIndex((p) => p.id === project.id);
            const isFeatured = globalIndex >= 0 && globalIndex < 3;
            const isEditing = editingId === project.id;

            return (
              <div
                key={project.id}
                className={`rounded-[10px] bg-canvas border p-4 flex flex-col gap-2.5 transition-colors ${
                  isEditing
                    ? 'border-neon-green'
                    : 'border-white/10 hover:border-white/25'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="bg-dark-blue text-neon-green rounded-full px-2.5 py-0.5 font-ui text-[12px] font-bold">
                      {project.category}
                    </span>
                    {isFeatured && (
                      <span className="bg-neon-green/15 text-neon-green border border-neon-green/35 rounded-full px-2.5 py-0.5 font-ui text-[11px] font-bold">
                        Home #{globalIndex + 1}
                      </span>
                    )}
                  </div>
                  <span className="font-ui text-[12px] text-grey">
                    /{project.id}
                  </span>
                </div>

                <h3 className="font-ui font-bold text-[17px] text-white text-left">
                  {project.title}
                </h3>
                <p className="font-body text-[14px] text-grey text-left line-clamp-2">
                  {project.description}
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => selectProjectToEdit(project)}
                    className={ADMIN_SECONDARY_BTN_CLASS}
                  >
                    Update
                  </button>
                  <button
                    type="button"
                    onClick={() => onViewProject(project.id)}
                    className={ADMIN_SECONDARY_BTN_CLASS}
                  >
                    View
                  </button>
                  {globalIndex > 0 && (
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => {
                        setErrorMessage(null);
                        void onMoveProjectUp(project.id).catch((err) => {
                          setErrorMessage(
                            err instanceof Error
                              ? err.message
                              : 'Failed to reorder project.',
                          );
                        });
                      }}
                      className={ADMIN_SECONDARY_BTN_CLASS}
                      title="Move up in order"
                    >
                      ↑ Up
                    </button>
                  )}
                  {projects.length > 1 && (
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => {
                        setErrorMessage(null);
                        void onDeleteProject(project.id)
                          .then(() => {
                            if (editingId === project.id) {
                              const next = projects.find(
                                (p) => p.id !== project.id,
                              );
                              if (next) {
                                selectProjectToEdit(next);
                              } else {
                                startNewProject();
                              }
                            }
                          })
                          .catch((err) => {
                            setErrorMessage(
                              err instanceof Error
                                ? err.message
                                : 'Failed to delete project.',
                            );
                          });
                      }}
                      className="ml-auto font-ui text-[13px] font-bold text-[#ff7b72] hover:underline px-2 py-1 disabled:opacity-50"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className={`${ADMIN_CARD_CLASS} flex flex-col gap-5`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <p className="font-ui text-[12px] font-bold uppercase tracking-wider text-neon-green">
              {editingId ? 'Update Project' : 'Create Project'}
            </p>
            <h2 className="font-ui font-bold text-[24px] font-opsz-14 text-white">
              {editingId ? draft.title || 'Edit Project' : 'Add New Project'}
            </h2>
          </div>

          {editingId && (
            <button
              type="button"
              onClick={() => onViewProject(editingId)}
              className={ADMIN_SECONDARY_BTN_CLASS}
            >
              Open Live Page →
            </button>
          )}
        </div>

        <div className="rounded-[14px] overflow-hidden border border-white/10 bg-canvas">
          <ProjectBanner project={buildPreviewProject()} />
        </div>

        {statusMessage && (
          <div className="rounded-[10px] bg-neon-green/12 border border-neon-green/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <span className="font-body text-[15px] text-neon-green font-semibold">
              {statusMessage.text}
            </span>
            {statusMessage.projectId && (
              <button
                type="button"
                onClick={() => onViewProject(statusMessage.projectId!)}
                className="font-ui text-[14px] font-bold text-neon-green underline underline-offset-4"
              >
                View Project →
              </button>
            )}
          </div>
        )}

        {errorMessage && (
          <div className="rounded-[10px] bg-[#ff7b72]/12 border border-[#ff7b72]/40 px-4 py-3 font-body text-[15px] text-[#ff7b72]">
            {errorMessage}
          </div>
        )}

        <div className="grid grid-cols-2 gap-4 max-[640px]:grid-cols-1">
          <label className={ADMIN_LABEL_CLASS}>
            <span>Project Title *</span>
            <input
              type="text"
              required
              value={draft.title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="e.g., Tailwind Swiper Slider"
              className={ADMIN_INPUT_CLASS}
            />
          </label>

          <label className={ADMIN_LABEL_CLASS}>
            <span>Slug (URL ID) *</span>
            <input
              type="text"
              required
              value={draft.id}
              onChange={(e) => {
                setSlugTouched(true);
                setDraft((prev) => ({ ...prev, id: e.target.value }));
              }}
              placeholder="tailwindcss-swiper-slider"
              className={ADMIN_INPUT_CLASS}
            />
          </label>

          <label className={ADMIN_LABEL_CLASS}>
            <span>Category *</span>
            <input
              type="text"
              required
              value={draft.category}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, category: e.target.value }))
              }
              placeholder="Frontend / Full Stack / Tailwind Plugin"
              className={ADMIN_INPUT_CLASS}
            />
          </label>

          <label className={ADMIN_LABEL_CLASS}>
            <span>GitHub URL *</span>
            <input
              type="url"
              required
              value={draft.githubUrl}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, githubUrl: e.target.value }))
              }
              placeholder="https://github.com/SnehMoradia/..."
              className={ADMIN_INPUT_CLASS}
            />
          </label>

          <label className={`${ADMIN_LABEL_CLASS} col-span-2 max-[640px]:col-span-1`}>
            <span>Live Demo URL (Optional)</span>
            <input
              type="url"
              value={draft.demoUrl}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, demoUrl: e.target.value }))
              }
              placeholder="https://tailwindcss-slider.vercel.app"
              className={ADMIN_INPUT_CLASS}
            />
          </label>

          <label className={ADMIN_LABEL_CLASS}>
            <span>Banner Style</span>
            <select
              value={draft.bannerVariant}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  bannerVariant: e.target.value as ProjectBannerVariant,
                }))
              }
              className={ADMIN_INPUT_CLASS}
            >
              {BANNER_VARIANTS.map((variant) => (
                <option key={variant.value} value={variant.value}>
                  {variant.label}
                </option>
              ))}
            </select>
          </label>

          <label className={ADMIN_LABEL_CLASS}>
            <span>Banner Texture</span>
            <select
              value={draft.bannerBgKey}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  bannerBgKey: e.target.value === 'waves' ? 'waves' : 'sky',
                }))
              }
              className={ADMIN_INPUT_CLASS}
            >
              <option value="sky">Sky Gradient Texture</option>
              <option value="waves">Ocean Waves Texture</option>
            </select>
          </label>
        </div>

        <div className={ADMIN_LABEL_CLASS}>
          <span>Banner Hue Tint (Optional)</span>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            {HUE_PRESETS.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={`Select tint ${hex}`}
                onClick={() =>
                  setDraft((prev) => ({ ...prev, hueTintColor: hex }))
                }
                className={`w-7 h-7 rounded-full border-2 transition-transform ${
                  draft.hueTintColor.toLowerCase() === hex
                    ? 'border-white scale-110'
                    : 'border-transparent opacity-80 hover:opacity-100'
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
            <input
              type="color"
              value={
                draft.hueTintColor.startsWith('#') &&
                draft.hueTintColor.length === 7
                  ? draft.hueTintColor
                  : '#d5ff3f'
              }
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  hueTintColor: e.target.value,
                }))
              }
              aria-label="Custom tint color"
              className="w-8 h-8 rounded bg-transparent cursor-pointer border-0 p-0"
            />
            {draft.hueTintColor && (
              <button
                type="button"
                onClick={() =>
                  setDraft((prev) => ({ ...prev, hueTintColor: '' }))
                }
                className={ADMIN_SECONDARY_BTN_CLASS}
              >
                Clear Tint
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 max-[640px]:grid-cols-1">
          <label className={ADMIN_LABEL_CLASS}>
            <span>Thumbnail Preset</span>
            <select
              value={selectedPreset ? selectedPreset.id : 'custom'}
              onChange={(e) => {
                const chosen = THUMBNAIL_PRESETS.find(
                  (preset) => preset.id === e.target.value,
                );
                setDraft((prev) => ({
                  ...prev,
                  thumbnailSrc: chosen ? chosen.src : '',
                }));
              }}
              className={ADMIN_INPUT_CLASS}
            >
              {THUMBNAIL_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
              <option value="custom">Custom URL / Uploaded / None</option>
            </select>
          </label>

          <label className={ADMIN_LABEL_CLASS}>
            <span>Upload Thumbnail Image</span>
            <input
              type="file"
              accept="image/*"
              onChange={handleThumbnailUpload}
              className={`${ADMIN_INPUT_CLASS} file:mr-3 file:rounded-md file:border-0 file:bg-dark-blue file:px-3 file:py-1 file:text-neon-green file:font-ui file:font-bold file:cursor-pointer`}
            />
          </label>
        </div>

        <label className={ADMIN_LABEL_CLASS}>
          <span>Card Short Description *</span>
          <textarea
            required
            rows={2}
            value={draft.description}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, description: e.target.value }))
            }
            placeholder="Concise summary displayed on the project card..."
            className={ADMIN_INPUT_CLASS}
          />
        </label>

        <label className={ADMIN_LABEL_CLASS}>
          <span>Detail Page Description *</span>
          <textarea
            required
            rows={3}
            value={draft.detailDescription}
            onChange={(e) =>
              setDraft((prev) => ({
                ...prev,
                detailDescription: e.target.value,
              }))
            }
            placeholder="Full overview shown on the Project Details page..."
            className={ADMIN_INPUT_CLASS}
          />
        </label>

        <div className="grid grid-cols-2 gap-4 max-[640px]:grid-cols-1">
          <label className={ADMIN_LABEL_CLASS}>
            <span>Technologies (comma separated)</span>
            <input
              type="text"
              value={draft.technologiesText}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  technologiesText: e.target.value,
                }))
              }
              placeholder="React, TypeScript, Tailwind CSS"
              className={ADMIN_INPUT_CLASS}
            />
          </label>

          <label className={ADMIN_LABEL_CLASS}>
            <span>Thumbnail Alt Text</span>
            <input
              type="text"
              value={draft.thumbnailAlt}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, thumbnailAlt: e.target.value }))
              }
              placeholder="Screenshot description..."
              className={ADMIN_INPUT_CLASS}
            />
          </label>
        </div>

        <label className={ADMIN_LABEL_CLASS}>
          <span>Modal Highlights (one per line)</span>
          <textarea
            rows={2}
            value={draft.highlightsText}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, highlightsText: e.target.value }))
            }
            placeholder="One key highlight per line..."
            className={ADMIN_INPUT_CLASS}
          />
        </label>

        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-ui text-[13px] font-bold uppercase tracking-wider text-grey">
              Main Features
            </span>
            <button
              type="button"
              onClick={addFeature}
              className={ADMIN_SECONDARY_BTN_CLASS}
            >
              + Add Feature
            </button>
          </div>

          {draft.mainFeatures.map((feature, index) => (
            <div
              key={index}
              className="rounded-[10px] bg-canvas border border-white/10 p-4 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-ui text-[13px] font-bold text-neon-green">
                  Feature {index + 1}
                </span>
                {draft.mainFeatures.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeFeature(index)}
                    className="font-ui text-[12px] font-bold text-[#ff7b72] hover:underline"
                  >
                    Remove
                  </button>
                )}
              </div>

              <input
                type="text"
                required
                value={feature.title}
                onChange={(e) =>
                  handleFeatureChange(index, 'title', e.target.value)
                }
                placeholder="Feature title (e.g., Responsive Layout:)"
                className={ADMIN_INPUT_CLASS}
              />

              <textarea
                required
                rows={2}
                value={feature.description}
                onChange={(e) =>
                  handleFeatureChange(index, 'description', e.target.value)
                }
                placeholder="Feature explanation..."
                className={ADMIN_INPUT_CLASS}
              />
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={startNewProject}
            className={ADMIN_SECONDARY_BTN_CLASS}
          >
            New Blank Project
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className={`${ADMIN_PRIMARY_BTN_CLASS} disabled:opacity-50`}
          >
            {isSaving
              ? 'Saving...'
              : editingId
                ? 'Save Project Changes'
                : 'Create Project'}
          </button>
        </div>
      </form>
    </div>
  );
}
