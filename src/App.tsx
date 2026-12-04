import { useCallback, useEffect, useRef, useState } from 'react';
import LoadingScreen from './components/LoadingScreen';
import HomePage from './components/HomePage';
import AboutPage from './components/AboutPage';
import ProjectsPage from './components/ProjectsPage';
import ProjectDescriptionPage from './components/ProjectDescriptionPage';
import BlogPage from './components/BlogPage';
import BlogPostPage from './components/BlogPostPage';
import ContactPage from './components/ContactPage';
import AdminPage from './components/AdminPage';
import Chatbot from './components/Chatbot';
import {
  type BlogPostItem,
  type PageId,
  type ProjectItem,
} from './data/portfolio';
import {
  apiAddBlogPost,
  apiAddProject,
  apiDeleteBlogPost,
  apiDeleteProject,
  apiMoveProjectUp,
  apiResetPortfolioData,
  apiUpdateBlogPost,
  apiUpdateProject,
  fetchPortfolioData,
  getDefaultPortfolioData,
  type PortfolioDataState,
} from './data/portfolioStore';
import { trackPageView } from './data/analytics';
import { syncVisitorCount } from './data/visitorStore';

interface RouteState {
  page: PageId;
  itemId?: string;
}

function getInitialRoute(): RouteState {
  const params = new URLSearchParams(window.location.search);
  const pageParam = params.get('page');
  const projectParam = params.get('project') ?? undefined;
  const postParam = params.get('post') ?? undefined;
  const hash = window.location.hash;
  const path = window.location.pathname;

  if (hash.startsWith('#/projects/')) {
    const slug = hash.slice('#/projects/'.length);
    if (slug) return { page: 'project-detail', itemId: slug };
  }
  if (path.startsWith('/projects/')) {
    const slug = path.slice('/projects/'.length);
    if (slug) return { page: 'project-detail', itemId: slug };
  }
  if (pageParam === 'project-detail' || pageParam === 'project') {
    return {
      page: 'project-detail',
      itemId: projectParam,
    };
  }
  if (hash.startsWith('#/blog/')) {
    const slug = hash.slice('#/blog/'.length);
    if (slug) return { page: 'blog-detail', itemId: slug };
  }
  if (path.startsWith('/blog/')) {
    const slug = path.slice('/blog/'.length);
    if (slug) return { page: 'blog-detail', itemId: slug };
  }
  if (pageParam === 'blog-detail' || pageParam === 'post') {
    return {
      page: 'blog-detail',
      itemId: postParam,
    };
  }
  if (pageParam === 'about' || hash === '#/about' || path === '/about') {
    return { page: 'about' };
  }
  if (
    pageParam === 'projects' ||
    hash === '#/projects' ||
    path === '/projects'
  ) {
    return { page: 'projects' };
  }
  if (pageParam === 'blog' || hash === '#/blog' || path === '/blog') {
    return { page: 'blog' };
  }
  if (pageParam === 'contact' || hash === '#/contact' || path === '/contact') {
    return { page: 'contact' };
  }
  if (pageParam === 'admin' || hash === '#/admin' || path === '/admin') {
    return { page: 'admin' };
  }
  return { page: 'home' };
}

function App() {
  const [isLoading, setIsLoading] = useState(true);
  const [loadingKey, setLoadingKey] = useState(0);
  const handleLoadingComplete = useCallback(() => {
    setIsLoading(false);
  }, []);
  const [route, setRoute] = useState<RouteState>(getInitialRoute);
  const [portfolioData, setPortfolioData] = useState<PortfolioDataState>(
    getDefaultPortfolioData,
  );
  const previousPageRef = useRef<PageId>('projects');
  const pendingSectionRef = useRef<string | null>(null);

  const { projects, blogPosts } = portfolioData;

  useEffect(() => {
    let active = true;

    const refreshFromServer = () => {
      void fetchPortfolioData()
        .then((nextData) => {
          if (active) {
            setPortfolioData(nextData);
          }
        })
        .catch(() => {
          // Keep current state if backend is unavailable
        });
    };

    refreshFromServer();
    window.addEventListener('focus', refreshFromServer);
    return () => {
      active = false;
      window.removeEventListener('focus', refreshFromServer);
    };
  }, []);

  useEffect(() => {
    const isAdmin = route.page === 'admin';
    void syncVisitorCount({ increment: !isAdmin });
    if (!isAdmin) {
      const pagePath =
        route.page === 'home'
          ? '/'
          : route.page === 'project-detail'
            ? `/projects/${route.itemId ?? ''}`
            : route.page === 'blog-detail'
              ? `/blog/${route.itemId ?? ''}`
              : `/${route.page}`;
      trackPageView(pagePath);
    }
  }, [route.page, route.itemId]);

  useEffect(() => {
    const syncRoute = () => {
      setRoute(getInitialRoute());
    };
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  useEffect(() => {
    if (route.page !== 'home' || !pendingSectionRef.current) return;
    const el = document.getElementById(pendingSectionRef.current);
    pendingSectionRef.current = null;
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  }, [route.page]);

  const handleNavigatePage = (
    targetPage: PageId,
    sectionId?: string,
    itemId?: string,
  ) => {
    if (targetPage !== route.page || itemId !== route.itemId) {
      setLoadingKey((prev) => prev + 1);
      setIsLoading(true);
    }

    if (targetPage === 'project-detail') {
      if (route.page !== 'project-detail') {
        previousPageRef.current = route.page;
      }
      const resolvedId = itemId ?? projects[0]?.id;
      pendingSectionRef.current = null;
      setRoute({ page: 'project-detail', itemId: resolvedId });
      window.history.pushState(null, '', `/#/projects/${resolvedId ?? ''}`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (targetPage === 'blog-detail') {
      const resolvedId = itemId ?? blogPosts[0]?.id;
      pendingSectionRef.current = null;
      setRoute({ page: 'blog-detail', itemId: resolvedId });
      window.history.pushState(null, '', `/#/blog/${resolvedId ?? ''}`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (
      targetPage === 'about' ||
      targetPage === 'projects' ||
      targetPage === 'blog' ||
      targetPage === 'contact' ||
      targetPage === 'admin'
    ) {
      pendingSectionRef.current = null;
      setRoute({ page: targetPage });
      window.history.pushState(null, '', `/#/${targetPage}`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    pendingSectionRef.current = sectionId ?? null;
    setRoute({ page: 'home' });
    window.history.pushState(
      null,
      '',
      sectionId ? `/#${sectionId}` : '/#home',
    );
    if (!sectionId) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleAddBlogPost = async (post: BlogPostItem) => {
    const nextBlogPosts = await apiAddBlogPost(post);
    setPortfolioData((prev) => ({ ...prev, blogPosts: nextBlogPosts }));
  };

  const handleUpdateBlogPost = async (
    originalId: string,
    updated: BlogPostItem,
  ) => {
    const nextBlogPosts = await apiUpdateBlogPost(originalId, updated);
    setPortfolioData((prev) => ({ ...prev, blogPosts: nextBlogPosts }));
  };

  const handleDeleteBlogPost = async (postId: string) => {
    const nextBlogPosts = await apiDeleteBlogPost(postId);
    setPortfolioData((prev) => ({ ...prev, blogPosts: nextBlogPosts }));
  };

  const handleAddProject = async (project: ProjectItem) => {
    const nextProjects = await apiAddProject(project);
    setPortfolioData((prev) => ({ ...prev, projects: nextProjects }));
  };

  const handleUpdateProject = async (
    originalId: string,
    updated: ProjectItem,
  ) => {
    const nextProjects = await apiUpdateProject(originalId, updated);
    setPortfolioData((prev) => ({ ...prev, projects: nextProjects }));
  };

  const handleMoveProjectUp = async (projectId: string) => {
    const nextProjects = await apiMoveProjectUp(projectId);
    setPortfolioData((prev) => ({ ...prev, projects: nextProjects }));
  };

  const handleDeleteProject = async (projectId: string) => {
    const nextProjects = await apiDeleteProject(projectId);
    setPortfolioData((prev) => ({ ...prev, projects: nextProjects }));
  };

  const handleResetAll = async () => {
    const nextData = await apiResetPortfolioData();
    setPortfolioData(nextData);
  };

  const renderPage = () => {
    if (route.page === 'about') {
    return <AboutPage onNavigatePage={handleNavigatePage} />;
  }

  if (route.page === 'projects') {
    return (
      <ProjectsPage
        projects={projects}
        onNavigatePage={handleNavigatePage}
      />
    );
  }

  if (route.page === 'blog') {
    return (
      <BlogPage posts={blogPosts} onNavigatePage={handleNavigatePage} />
    );
  }

  if (route.page === 'blog-detail') {
    const selectedPost =
      blogPosts.find((p) => p.id === route.itemId) ?? blogPosts[0];
    return (
      <BlogPostPage
        post={selectedPost}
        posts={blogPosts}
        onBack={() => handleNavigatePage('blog')}
        onSelectPost={(postId) =>
          handleNavigatePage('blog-detail', undefined, postId)
        }
        onNavigatePage={handleNavigatePage}
      />
    );
  }

  if (route.page === 'contact') {
    return <ContactPage onNavigatePage={handleNavigatePage} />;
  }

  if (route.page === 'admin') {
    return (
      <AdminPage
        projects={projects}
        blogPosts={blogPosts}
        onAddBlogPost={handleAddBlogPost}
        onUpdateBlogPost={handleUpdateBlogPost}
        onDeleteBlogPost={handleDeleteBlogPost}
        onAddProject={handleAddProject}
        onUpdateProject={handleUpdateProject}
        onMoveProjectUp={handleMoveProjectUp}
        onDeleteProject={handleDeleteProject}
        onResetAll={handleResetAll}
        onNavigatePage={handleNavigatePage}
      />
    );
  }

  if (route.page === 'project-detail') {
    const selectedProject =
      projects.find((p) => p.id === route.itemId) ?? projects[0];
    return (
      <ProjectDescriptionPage
        project={selectedProject}
        onBack={() =>
          handleNavigatePage(
            previousPageRef.current === 'home' ? 'home' : 'projects',
          )
        }
        onNavigatePage={handleNavigatePage}
      />
    );
  }

  return (
    <HomePage
      projects={projects}
      onNavigatePage={handleNavigatePage}
    />
  );
  };

  return (
    <>
      {isLoading && (
        <LoadingScreen
          key={loadingKey}
          duration={loadingKey === 0 ? 900 : 450}
          onComplete={handleLoadingComplete}
        />
      )}
      {renderPage()}
      {route.page !== 'admin' && !(isLoading && loadingKey === 0) && (
        <Chatbot
          projects={projects}
          blogPosts={blogPosts}
          currentPage={route.page}
          currentItemId={route.itemId}
          onNavigatePage={handleNavigatePage}
        />
      )}
    </>
  );
}

export default App;
