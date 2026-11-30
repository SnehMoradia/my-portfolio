import { useMemo, useState } from 'react';
import {
  BANNER_BACKGROUNDS,
  type BlogPostItem,
  type BlogSection,
} from '../../data/portfolio';
import { formatCurrentDateLabel, slugify } from '../../data/portfolioStore';
import {
  ADMIN_CARD_CLASS,
  ADMIN_INPUT_CLASS,
  ADMIN_LABEL_CLASS,
  ADMIN_PRIMARY_BTN_CLASS,
  ADMIN_SECONDARY_BTN_CLASS,
  HUE_PRESETS,
} from './adminClasses';

export interface BlogAdminSectionProps {
  posts: BlogPostItem[];
  onAddPost: (post: BlogPostItem) => Promise<void>;
  onUpdatePost: (originalId: string, post: BlogPostItem) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
  onViewPost: (postId: string) => void;
}

interface BlogDraft {
  id: string;
  title: string;
  category: string;
  publishedAt: string;
  readTime: string;
  excerpt: string;
  bannerBgKey: 'sky' | 'waves';
  hueTintColor: string;
  tagsText: string;
  sections: Array<{ heading: string; bodyText: string }>;
}

const CATEGORY_SUGGESTIONS = [
  'Tailwind CSS',
  'UI/UX Design',
  'Frontend',
  'Mobile Dev',
  'UI Engineering',
  'Full Stack',
];

function createEmptyBlogDraft(): BlogDraft {
  return {
    id: '',
    title: '',
    category: 'Frontend',
    publishedAt: formatCurrentDateLabel(),
    readTime: '5 min read',
    excerpt: '',
    bannerBgKey: 'sky',
    hueTintColor: '#d5ff3f',
    tagsText: 'React, Tailwind CSS',
    sections: [{ heading: '', bodyText: '' }],
  };
}

function postToDraft(post: BlogPostItem): BlogDraft {
  const isWaves =
    post.bannerBgSrc === BANNER_BACKGROUNDS.waves ||
    post.bannerBgSrc.includes('waves-bg');

  return {
    id: post.id,
    title: post.title,
    category: post.category,
    publishedAt: post.publishedAt,
    readTime: post.readTime,
    excerpt: post.excerpt,
    bannerBgKey: isWaves ? 'waves' : 'sky',
    hueTintColor: post.hueTintColor || '#d5ff3f',
    tagsText: post.tags.join(', '),
    sections:
      post.sections.length > 0
        ? post.sections.map((section) => ({
            heading: section.heading,
            bodyText: section.paragraphs.join('\n\n'),
          }))
        : [{ heading: '', bodyText: '' }],
  };
}

export default function BlogAdminSection({
  posts,
  onAddPost,
  onUpdatePost,
  onDeletePost,
  onViewPost,
}: BlogAdminSectionProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [draft, setDraft] = useState<BlogDraft>(createEmptyBlogDraft);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusMessage, setStatusMessage] = useState<{
    text: string;
    postId?: string;
  } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return posts;
    return posts.filter(
      (post) =>
        post.title.toLowerCase().includes(q) ||
        post.category.toLowerCase().includes(q) ||
        post.tags.some((tag) => tag.toLowerCase().includes(q)),
    );
  }, [posts, searchQuery]);

  const startNewPost = () => {
    setEditingId(null);
    setSlugTouched(false);
    setDraft(createEmptyBlogDraft());
    setErrorMessage(null);
    setStatusMessage(null);
  };

  const startEditPost = (post: BlogPostItem) => {
    setEditingId(post.id);
    setSlugTouched(true);
    setDraft(postToDraft(post));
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

  const handleSectionChange = (
    index: number,
    field: 'heading' | 'bodyText',
    value: string,
  ) => {
    setDraft((prev) => ({
      ...prev,
      sections: prev.sections.map((sec, i) =>
        i === index ? { ...sec, [field]: value } : sec,
      ),
    }));
  };

  const addSection = () => {
    setDraft((prev) => ({
      ...prev,
      sections: [...prev.sections, { heading: '', bodyText: '' }],
    }));
  };

  const removeSection = (index: number) => {
    setDraft((prev) => ({
      ...prev,
      sections:
        prev.sections.length > 1
          ? prev.sections.filter((_, i) => i !== index)
          : prev.sections,
    }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSaving) return;
    setErrorMessage(null);

    const trimmedTitle = draft.title.trim();
    const resolvedSlug = slugify(draft.id || trimmedTitle);
    if (!trimmedTitle || !resolvedSlug) {
      setErrorMessage('Please provide a valid title and slug.');
      return;
    }

    const collision = posts.some(
      (post) => post.id === resolvedSlug && post.id !== editingId,
    );
    if (collision) {
      setErrorMessage(
        `A blog post with slug "${resolvedSlug}" already exists. Choose a unique slug.`,
      );
      return;
    }

    const parsedSections: BlogSection[] = draft.sections
      .map((sec) => ({
        heading: sec.heading.trim(),
        paragraphs: sec.bodyText
          .split(/\n\s*\n/)
          .map((p) => p.trim())
          .filter(Boolean),
      }))
      .filter((sec) => sec.heading || sec.paragraphs.length > 0);

    if (parsedSections.length === 0) {
      setErrorMessage('Please include at least one article section with content.');
      return;
    }

    const tags = draft.tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const nextPost: BlogPostItem = {
      id: resolvedSlug,
      title: trimmedTitle,
      category: draft.category.trim() || 'Frontend',
      publishedAt: draft.publishedAt.trim() || formatCurrentDateLabel(),
      readTime: draft.readTime.trim() || '5 min read',
      excerpt: draft.excerpt.trim() || parsedSections[0]?.paragraphs[0] || '',
      bannerBgSrc: BANNER_BACKGROUNDS[draft.bannerBgKey],
      hueTintColor: draft.hueTintColor || '#d5ff3f',
      tags: tags.length > 0 ? tags : ['Web Dev'],
      sections: parsedSections.map((sec) => ({
        heading: sec.heading || 'Overview',
        paragraphs:
          sec.paragraphs.length > 0 ? sec.paragraphs : [draft.excerpt.trim()],
      })),
    };

    setIsSaving(true);
    try {
      if (editingId) {
        await onUpdatePost(editingId, nextPost);
        setEditingId(nextPost.id);
        setStatusMessage({
          text: `Updated "${nextPost.title}" on server.`,
          postId: nextPost.id,
        });
      } else {
        await onAddPost(nextPost);
        setDraft(createEmptyBlogDraft());
        setSlugTouched(false);
        setStatusMessage({
          text: `Published "${nextPost.title}" on server.`,
          postId: nextPost.id,
        });
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to save blog post.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="w-full grid grid-cols-[1fr_1.35fr] gap-6 items-start max-[1080px]:grid-cols-1">
      <div className={`${ADMIN_CARD_CLASS} flex flex-col gap-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-ui font-bold text-[22px] font-opsz-14 text-white">
            Blog Posts ({posts.length})
          </h2>
          <button
            type="button"
            onClick={startNewPost}
            className={ADMIN_PRIMARY_BTN_CLASS}
          >
            + Add New Blog
          </button>
        </div>

        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search posts by title, category, or tag..."
          className={ADMIN_INPUT_CLASS}
          aria-label="Search blog posts"
        />

        <div className="flex flex-col gap-3 max-h-[680px] overflow-y-auto pr-1">
          {filteredPosts.length === 0 ? (
            <p className="font-body text-[15px] text-grey py-6 text-center">
              No blog posts match your search.
            </p>
          ) : (
            filteredPosts.map((post) => {
              const isEditing = editingId === post.id;
              return (
                <div
                  key={post.id}
                  className={`rounded-[10px] bg-canvas border p-4 flex flex-col gap-2.5 transition-colors ${
                    isEditing
                      ? 'border-neon-green'
                      : 'border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="bg-dark-blue text-neon-green rounded-full px-2.5 py-0.5 font-ui text-[12px] font-bold">
                      {post.category}
                    </span>
                    <span className="font-ui text-[12px] text-grey">
                      {post.publishedAt} · {post.readTime}
                    </span>
                  </div>

                  <h3 className="font-ui font-bold text-[17px] text-white text-left leading-snug">
                    {post.title}
                  </h3>
                  <p className="font-body text-[14px] text-grey text-left line-clamp-2">
                    {post.excerpt}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => startEditPost(post)}
                      className={ADMIN_SECONDARY_BTN_CLASS}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onViewPost(post.id)}
                      className={ADMIN_SECONDARY_BTN_CLASS}
                    >
                      View
                    </button>
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => {
                        setErrorMessage(null);
                        void onDeletePost(post.id)
                          .then(() => {
                            if (editingId === post.id) {
                              startNewPost();
                            }
                          })
                          .catch((err) => {
                            setErrorMessage(
                              err instanceof Error
                                ? err.message
                                : 'Failed to delete blog post.',
                            );
                          });
                      }}
                      className="ml-auto font-ui text-[13px] font-bold text-[#ff7b72] hover:underline px-2 py-1 disabled:opacity-50"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className={`${ADMIN_CARD_CLASS} flex flex-col gap-5`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <p className="font-ui text-[12px] font-bold uppercase tracking-wider text-neon-green">
              {editingId ? 'Editing Existing Post' : 'Create New Post'}
            </p>
            <h2 className="font-ui font-bold text-[24px] font-opsz-14 text-white">
              {editingId ? draft.title || 'Edit Blog Post' : 'Add Blog Post'}
            </h2>
          </div>

          {editingId && (
            <button
              type="button"
              onClick={startNewPost}
              className={ADMIN_SECONDARY_BTN_CLASS}
            >
              Switch to Add New
            </button>
          )}
        </div>

        {statusMessage && (
          <div className="rounded-[10px] bg-neon-green/12 border border-neon-green/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <span className="font-body text-[15px] text-neon-green font-semibold">
              {statusMessage.text}
            </span>
            {statusMessage.postId && (
              <button
                type="button"
                onClick={() => onViewPost(statusMessage.postId!)}
                className="font-ui text-[14px] font-bold text-neon-green underline underline-offset-4"
              >
                Open Blog Post →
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
          <label className={`${ADMIN_LABEL_CLASS} col-span-2 max-[640px]:col-span-1`}>
            <span>Title *</span>
            <input
              type="text"
              required
              value={draft.title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="e.g., Designing Fluid Animations in Tailwind CSS"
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
              placeholder="designing-fluid-animations"
              className={ADMIN_INPUT_CLASS}
            />
          </label>

          <label className={ADMIN_LABEL_CLASS}>
            <span>Category *</span>
            <input
              type="text"
              required
              list="blog-category-suggestions"
              value={draft.category}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, category: e.target.value }))
              }
              placeholder="Frontend"
              className={ADMIN_INPUT_CLASS}
            />
            <datalist id="blog-category-suggestions">
              {CATEGORY_SUGGESTIONS.map((cat) => (
                <option key={cat} value={cat} />
              ))}
            </datalist>
          </label>

          <label className={ADMIN_LABEL_CLASS}>
            <span>Published Date</span>
            <input
              type="text"
              value={draft.publishedAt}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, publishedAt: e.target.value }))
              }
              placeholder="Nov 30, 2026"
              className={ADMIN_INPUT_CLASS}
            />
          </label>

          <label className={ADMIN_LABEL_CLASS}>
            <span>Read Time</span>
            <input
              type="text"
              value={draft.readTime}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, readTime: e.target.value }))
              }
              placeholder="5 min read"
              className={ADMIN_INPUT_CLASS}
            />
          </label>

          <label className={ADMIN_LABEL_CLASS}>
            <span>Cover Texture</span>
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

          <div className={ADMIN_LABEL_CLASS}>
            <span>Hue Tint Accent</span>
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
                value={draft.hueTintColor}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    hueTintColor: e.target.value,
                  }))
                }
                aria-label="Custom tint color"
                className="w-8 h-8 rounded bg-transparent cursor-pointer border-0 p-0"
              />
            </div>
          </div>
        </div>

        <label className={ADMIN_LABEL_CLASS}>
          <span>Tags (comma separated)</span>
          <input
            type="text"
            value={draft.tagsText}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, tagsText: e.target.value }))
            }
            placeholder="React, TypeScript, Tailwind CSS"
            className={ADMIN_INPUT_CLASS}
          />
        </label>

        <label className={ADMIN_LABEL_CLASS}>
          <span>Excerpt / Summary *</span>
          <textarea
            required
            rows={3}
            value={draft.excerpt}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, excerpt: e.target.value }))
            }
            placeholder="Short summary shown on the blog card and article intro..."
            className={ADMIN_INPUT_CLASS}
          />
        </label>

        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-ui text-[13px] font-bold uppercase tracking-wider text-grey">
              Article Sections
            </span>
            <button
              type="button"
              onClick={addSection}
              className={ADMIN_SECONDARY_BTN_CLASS}
            >
              + Add Section
            </button>
          </div>

          {draft.sections.map((section, index) => (
            <div
              key={index}
              className="rounded-[10px] bg-canvas border border-white/10 p-4 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-ui text-[13px] font-bold text-neon-green">
                  Section {index + 1}
                </span>
                {draft.sections.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeSection(index)}
                    className="font-ui text-[12px] font-bold text-[#ff7b72] hover:underline"
                  >
                    Remove
                  </button>
                )}
              </div>

              <input
                type="text"
                required
                value={section.heading}
                onChange={(e) =>
                  handleSectionChange(index, 'heading', e.target.value)
                }
                placeholder="Section heading..."
                className={ADMIN_INPUT_CLASS}
              />

              <textarea
                required
                rows={4}
                value={section.bodyText}
                onChange={(e) =>
                  handleSectionChange(index, 'bodyText', e.target.value)
                }
                placeholder="Write paragraphs here (separate multiple paragraphs with a blank line)..."
                className={ADMIN_INPUT_CLASS}
              />
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={startNewPost}
            className={ADMIN_SECONDARY_BTN_CLASS}
          >
            Reset Form
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className={`${ADMIN_PRIMARY_BTN_CLASS} disabled:opacity-50`}
          >
            {isSaving
              ? 'Saving...'
              : editingId
                ? 'Save Blog Changes'
                : 'Publish Blog Post'}
          </button>
        </div>
      </form>
    </div>
  );
}
