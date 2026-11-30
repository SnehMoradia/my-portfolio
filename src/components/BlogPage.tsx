import { useMemo, useState } from 'react';
import {
  BLOG_POSTS,
  type BlogPostItem,
  type NavItem,
  type PageId,
} from '../data/portfolio';
import Navbar from './Navbar';
import Footer from './Footer';
import Modal from './Modal';
import { handlePortfolioNav } from './navigation';
import {
  MODAL_BODY_TEXT_CLASS,
  MODAL_TAG_CLASS,
  PAGE_SHELL_CLASS,
  PORTFOLIO_CONTAINER_CLASS,
  PROJECTS_GRID_CLASS,
  SUBPAGE_HEADER_CLASS,
  SUBPAGE_TITLE_CLASS,
} from './uiClasses';

export interface BlogPageProps {
  className?: string;
  posts?: BlogPostItem[];
  onNavigatePage?: (
    page: PageId,
    sectionId?: string,
    itemId?: string,
  ) => void;
}

export default function BlogPage({
  className,
  posts = BLOG_POSTS,
  onNavigatePage,
}: BlogPageProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [activePost, setActivePost] = useState<BlogPostItem | null>(null);

  const categories = useMemo(
    () => ['All', ...new Set(posts.map((post) => post.category))],
    [posts],
  );

  const visiblePosts = useMemo(
    () =>
      selectedCategory === 'All'
        ? posts
        : posts.filter((post) => post.category === selectedCategory),
    [posts, selectedCategory],
  );

  const handleSelectNav = (item: NavItem) => {
    handlePortfolioNav(item, {
      currentPage: 'blog',
      onNavigatePage,
    });
  };

  const handleOpenPost = (post: BlogPostItem) => {
    if (onNavigatePage) {
      onNavigatePage('blog-detail', undefined, post.id);
      return;
    }
    setActivePost(post);
  };

  return (
    <div className={className ? `${PAGE_SHELL_CLASS} ${className}` : PAGE_SHELL_CLASS}>
      <Navbar activeNav="blog" onSelectNav={handleSelectNav} />

      <main className={`${PORTFOLIO_CONTAINER_CLASS} flex flex-col items-center gap-[30px]`}>
        <section
          className="w-full flex flex-col items-center gap-5"
          aria-labelledby="blog-page-title"
        >
          <div className={SUBPAGE_HEADER_CLASS}>
            <h1 className={SUBPAGE_TITLE_CLASS} id="blog-page-title">
              BLOG
            </h1>
          </div>

          <div
            className="w-full flex flex-wrap items-center justify-center gap-3 pt-1"
            role="tablist"
            aria-label="Filter blog posts by category"
          >
            {categories.map((category) => {
              const isSelected = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedCategory(category)}
                  className={`rounded-full px-5 py-2 font-ui font-bold text-[15px] font-opsz-14 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-neon-green focus-visible:outline-offset-4 ${
                    isSelected
                      ? 'bg-neon-green text-black-blue'
                      : 'bg-black-blue text-white hover:text-neon-green'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>

          <div className={PROJECTS_GRID_CLASS}>
            {visiblePosts.map((post) => (
              <article
                key={post.id}
                tabIndex={0}
                role="button"
                onClick={() => handleOpenPost(post)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    handleOpenPost(post);
                  }
                }}
                className="group w-full min-h-[500px] bg-black-blue rounded-[20px] overflow-hidden flex flex-col text-left cursor-pointer transition-[transform,box-shadow] duration-250 ease-out hover:-translate-y-1 hover:shadow-[0_18px_36px_rgba(0,0,0,0.45)] focus-visible:outline-2 focus-visible:outline-neon-green focus-visible:outline-offset-4 max-[860px]:min-h-[440px]"
              >
                <div className="relative w-full h-[220px] overflow-hidden shrink-0 bg-[#121214] isolate">
                  <img
                    src={post.bannerBgSrc}
                    alt=""
                    className="absolute inset-0 w-full h-full object-cover pointer-events-none transition-transform duration-300 group-hover:scale-105"
                  />
                  <div
                    className="absolute inset-0 mix-blend-hue pointer-events-none"
                    style={{ backgroundColor: post.hueTintColor }}
                    aria-hidden="true"
                  />
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-black-blue via-black/45 to-black/25 pointer-events-none"
                    aria-hidden="true"
                  />

                  <div className="relative z-[2] h-full p-5 flex flex-col justify-between">
                    <span className="self-start bg-black-blue/85 text-neon-green border border-neon-green/35 rounded-full px-3.5 py-1 font-ui text-[13px] font-bold">
                      {post.category}
                    </span>
                    <p className="font-ui text-[13px] font-semibold text-white/85">
                      {post.publishedAt} · {post.readTime}
                    </p>
                  </div>
                </div>

                <div className="flex-1 w-full px-6 py-7 flex flex-col items-start gap-3">
                  <h2 className="font-ui font-bold text-[26px] leading-[1.18] font-opsz-14 text-white group-hover:text-neon-green transition-colors duration-200">
                    {post.title}
                  </h2>
                  <p className="font-body font-normal text-[16px] leading-[1.55] text-grey">
                    {post.excerpt}
                  </p>

                  <div className="mt-auto pt-3 w-full flex items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-2">
                      {post.tags.slice(0, 2).map((tag) => (
                        <span
                          key={tag}
                          className="bg-dark-blue text-neon-green rounded-full px-3 py-1 font-ui text-[12px] font-bold"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                    <span className="font-ui font-bold text-[14px] text-neon-green whitespace-nowrap transition-transform duration-200 group-hover:translate-x-1">
                      Read →
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <Footer onNavigatePage={onNavigatePage} />
      </main>

      {activePost && (
        <Modal
          title={activePost.title}
          titleId="blog-post-modal-title"
          onClose={() => setActivePost(null)}
        >
          <p className="font-ui text-[14px] font-semibold text-neon-green">
            {activePost.category} · {activePost.publishedAt} ·{' '}
            {activePost.readTime}
          </p>
          <p className={MODAL_BODY_TEXT_CLASS}>{activePost.excerpt}</p>
          {activePost.sections.map((section) => (
            <div key={section.heading} className="flex flex-col gap-2">
              <h4 className="font-ui font-bold text-[19px] text-white">
                {section.heading}
              </h4>
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph} className={MODAL_BODY_TEXT_CLASS}>
                  {paragraph}
                </p>
              ))}
            </div>
          ))}
          <div className="flex flex-wrap gap-2.5">
            {activePost.tags.map((tag) => (
              <span key={tag} className={MODAL_TAG_CLASS}>
                {tag}
              </span>
            ))}
          </div>
        </Modal>
      )}
    </div>
  );
}
