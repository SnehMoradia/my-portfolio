import arrowLeftIcon from '../assets/arrow-left.svg';
import arrowRightIcon from '../assets/arrow-right.svg';
import {
  BLOG_POSTS,
  type BlogPostItem,
  type NavItem,
  type PageId,
} from '../data/portfolio';
import Navbar from './Navbar';
import Footer from './Footer';
import { handlePortfolioNav } from './navigation';
import {
  MODAL_TAG_CLASS,
  PAGE_SHELL_CLASS,
  PORTFOLIO_CONTAINER_CLASS,
} from './uiClasses';

export interface BlogPostPageProps {
  className?: string;
  post?: BlogPostItem;
  posts?: BlogPostItem[];
  onBack?: () => void;
  onSelectPost?: (postId: string) => void;
  onNavigatePage?: (
    page: PageId,
    sectionId?: string,
    itemId?: string,
  ) => void;
}

export default function BlogPostPage({
  className,
  post = BLOG_POSTS[0],
  posts = BLOG_POSTS,
  onBack,
  onSelectPost,
  onNavigatePage,
}: BlogPostPageProps) {
  const currentIndex = posts.findIndex((item) => item.id === post.id);
  const nextPost =
    currentIndex >= 0
      ? posts[(currentIndex + 1) % posts.length]
      : posts[0];

  const handleSelectNav = (item: NavItem) => {
    handlePortfolioNav(item, {
      currentPage: 'blog-detail',
      onNavigatePage,
    });
  };

  const handleBackClick = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (onNavigatePage) {
      onNavigatePage('blog');
      return;
    }
    window.history.back();
  };

  return (
    <div className={className ? `${PAGE_SHELL_CLASS} ${className}` : PAGE_SHELL_CLASS}>
      <Navbar activeNav="blog" onSelectNav={handleSelectNav} />

      <main className={`${PORTFOLIO_CONTAINER_CLASS} flex flex-col items-start gap-[30px]`}>
        <button
          type="button"
          className="h-12 min-w-[102px] px-3 py-[11px] bg-black-blue rounded-[10px] inline-flex items-center justify-center gap-[5px] font-ui font-bold text-[20.039px] leading-[0.8794] font-opsz-14 text-white transition-[transform,background-color] duration-200 hover:-translate-x-0.5 hover:bg-dark-blue focus-visible:outline-2 focus-visible:outline-neon-green focus-visible:outline-offset-4"
          onClick={handleBackClick}
        >
          <img src={arrowLeftIcon} alt="" width={25} height={25} />
          <span>Back</span>
        </button>

        <article className="w-full flex flex-col gap-[30px]">
          <header className="relative w-full min-h-[320px] bg-black-blue rounded-[10px] overflow-hidden flex items-end isolate max-[640px]:min-h-[240px]">
            <img
              src={post.bannerBgSrc}
              alt=""
              className="absolute inset-0 w-full h-full object-cover pointer-events-none"
            />
            <div
              className="absolute inset-0 mix-blend-hue pointer-events-none"
              style={{ backgroundColor: post.hueTintColor }}
              aria-hidden="true"
            />
            <div
              className="absolute inset-0 bg-gradient-to-t from-black-blue via-black-blue/75 to-black/30 pointer-events-none"
              aria-hidden="true"
            />

            <div className="relative z-[2] w-full px-[54px] py-10 flex flex-col items-start gap-4 text-left max-[1024px]:p-9 max-[640px]:p-6">
              <div className="flex flex-wrap items-center gap-3">
                <span className="bg-neon-green text-black-blue rounded-full px-3.5 py-1 font-ui text-[13px] font-bold">
                  {post.category}
                </span>
                <span className="font-ui text-[15px] font-medium text-white/85">
                  {post.publishedAt} · {post.readTime}
                </span>
              </div>
              <h1 className="font-ui font-bold text-[44.756px] leading-[1.08] font-opsz-14 text-white max-w-[960px] max-[860px]:text-[34px] max-[640px]:text-[26px]">
                {post.title}
              </h1>
            </div>
          </header>

          <div className="w-full bg-black-blue rounded-[10px] px-[54px] py-[46px] flex flex-col items-start gap-8 text-left max-[1024px]:p-9 max-[640px]:p-6">
            <p className="font-body text-[22px] leading-[1.6] text-[#d0d7de] border-l-4 border-neon-green pl-5 max-w-[920px] max-[640px]:text-[18px]">
              {post.excerpt}
            </p>

            <div className="w-full max-w-[920px] flex flex-col gap-8">
              {post.sections.map((section) => (
                <section key={section.heading} className="flex flex-col gap-3">
                  <h2 className="font-ui font-bold text-[28px] leading-[1.2] font-opsz-14 text-neon-green max-[640px]:text-[22px]">
                    {section.heading}
                  </h2>
                  {section.paragraphs.map((paragraph) => (
                    <p
                      key={paragraph}
                      className="font-body font-normal text-[19px] leading-[1.75] text-[#d0d7de] max-[640px]:text-[16px]"
                    >
                      {paragraph}
                    </p>
                  ))}
                </section>
              ))}
            </div>

            <div className="w-full pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-6">
              <div className="flex flex-wrap gap-2.5">
                {post.tags.map((tag) => (
                  <span key={tag} className={MODAL_TAG_CLASS}>
                    {tag}
                  </span>
                ))}
              </div>

              {onSelectPost && nextPost && nextPost.id !== post.id && (
                <button
                  type="button"
                  onClick={() => onSelectPost(nextPost.id)}
                  className="group inline-flex items-center gap-2 font-ui font-bold text-[18px] text-neon-green hover:brightness-110 focus-visible:outline-2 focus-visible:outline-neon-green focus-visible:outline-offset-4"
                >
                  <span>Next: {nextPost.title}</span>
                  <img
                    src={arrowRightIcon}
                    alt=""
                    width={20}
                    height={20}
                    className="transition-transform duration-200 group-hover:translate-x-1"
                  />
                </button>
              )}
            </div>
          </div>
        </article>

        <Footer onNavigatePage={onNavigatePage} />
      </main>
    </div>
  );
}
