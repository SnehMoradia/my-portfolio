import {
  ALL_PROJECTS,
  BANNER_BACKGROUNDS,
  BLOG_POSTS,
  CONTACT_EMAIL,
  DEFAULT_TECH_STACK_SRC,
  THUMBNAIL_PRESETS,
  type BlogPostItem,
  type ProjectItem,
} from './portfolio';

export interface PortfolioDataState {
  projects: ProjectItem[];
  blogPosts: BlogPostItem[];
}

export interface ContactMessageItem {
  id: string;
  name: string;
  email: string;
  message: string;
  recipient: string;
  createdAt: string;
  read: boolean;
  deliveryMethod: 'smtp' | 'formsubmit' | 'inbox';
  deliveryStatus: 'sent' | 'pending_activation' | 'saved_only';
  deliveryNote: string;
}

export interface ContactSendResponse {
  ok: boolean;
  id: string;
  recipient: string;
  delivered: boolean;
  deliveryMethod: 'smtp' | 'formsubmit' | 'inbox';
  deliveryStatus: 'sent' | 'pending_activation' | 'saved_only';
  note: string;
}

export interface MessagesListResponse {
  messages: ContactMessageItem[];
  smtpConfigured: boolean;
  recipientEmail: string;
}

export class UnauthorizedApiError extends Error {
  constructor(message = 'Session expired. Please sign in again.') {
    super(message);
    this.name = 'UnauthorizedApiError';
  }
}

interface StoredProjectItem
  extends Omit<ProjectItem, 'bannerBgSrc' | 'techStackSrc'> {
  bannerBgKey?: 'sky' | 'waves';
  bannerBgSrc?: string;
  thumbnailPresetId?: string;
  techStackSrc?: string;
}

interface StoredBlogPostItem extends Omit<BlogPostItem, 'bannerBgSrc'> {
  bannerBgKey?: 'sky' | 'waves';
  bannerBgSrc?: string;
}

interface ApiPortfolioPayload {
  projects?: StoredProjectItem[];
  blogPosts?: StoredBlogPostItem[];
}

const DEFAULT_PROJECT_BY_ID = new Map(ALL_PROJECTS.map((p) => [p.id, p]));
const PRESET_BY_ID = new Map<string, string>(
  THUMBNAIL_PRESETS.map((preset) => [preset.id, preset.src]),
);
const PRESET_ID_BY_SRC = new Map<string, string>(
  THUMBNAIL_PRESETS.map((preset) => [preset.src, preset.id]),
);

function detectBannerBgKey(src: string): 'sky' | 'waves' | undefined {
  if (src === BANNER_BACKGROUNDS.waves || src.includes('waves-bg')) return 'waves';
  if (src === BANNER_BACKGROUNDS.sky || src.includes('sky-bg')) return 'sky';
  return undefined;
}

function hydrateProject(item: StoredProjectItem): ProjectItem {
  const fallback = DEFAULT_PROJECT_BY_ID.get(item.id);
  const resolvedBg = item.bannerBgKey
    ? BANNER_BACKGROUNDS[item.bannerBgKey]
    : item.bannerBgSrc || fallback?.bannerBgSrc || BANNER_BACKGROUNDS.sky;

  const resolvedThumb = item.thumbnailPresetId
    ? PRESET_BY_ID.get(item.thumbnailPresetId) ?? item.thumbnailSrc
    : item.thumbnailSrc;

  return {
    ...item,
    bannerBgSrc: resolvedBg,
    thumbnailSrc: resolvedThumb,
    techStackSrc: DEFAULT_TECH_STACK_SRC,
  };
}

function dehydrateProject(project: ProjectItem): StoredProjectItem {
  const bannerBgKey = detectBannerBgKey(project.bannerBgSrc);
  const thumbnailPresetId = project.thumbnailSrc
    ? PRESET_ID_BY_SRC.get(project.thumbnailSrc)
    : undefined;

  return {
    id: project.id,
    title: project.title,
    category: project.category,
    description: project.description,
    detailDescription: project.detailDescription,
    mainFeatures: project.mainFeatures,
    githubUrl: project.githubUrl,
    ...(project.demoUrl ? { demoUrl: project.demoUrl } : {}),
    thumbnailSrc: thumbnailPresetId ? undefined : project.thumbnailSrc,
    thumbnailPresetId,
    thumbnailAlt: project.thumbnailAlt,
    bannerBgKey,
    bannerBgSrc: bannerBgKey ? undefined : project.bannerBgSrc,
    bannerVariant: project.bannerVariant,
    hueTintColor: project.hueTintColor,
    techStackAlt: project.techStackAlt,
    technologies: project.technologies,
    highlights: project.highlights,
  };
}

function hydrateBlogPost(item: StoredBlogPostItem): BlogPostItem {
  const resolvedBg = item.bannerBgKey
    ? BANNER_BACKGROUNDS[item.bannerBgKey]
    : item.bannerBgSrc || BANNER_BACKGROUNDS.sky;

  return {
    ...item,
    bannerBgSrc: resolvedBg,
  };
}

function dehydrateBlogPost(post: BlogPostItem): StoredBlogPostItem {
  const bannerBgKey = detectBannerBgKey(post.bannerBgSrc);
  return {
    id: post.id,
    title: post.title,
    category: post.category,
    publishedAt: post.publishedAt,
    readTime: post.readTime,
    excerpt: post.excerpt,
    bannerBgKey,
    bannerBgSrc: bannerBgKey ? undefined : post.bannerBgSrc,
    hueTintColor: post.hueTintColor,
    tags: post.tags,
    sections: post.sections,
  };
}

function hydratePayload(payload: ApiPortfolioPayload): PortfolioDataState {
  const projects = Array.isArray(payload.projects)
    ? payload.projects.map(hydrateProject)
    : ALL_PROJECTS;
  const blogPosts = Array.isArray(payload.blogPosts)
    ? payload.blogPosts.map(hydrateBlogPost)
    : BLOG_POSTS;
  return { projects, blogPosts };
}

async function requestApi(
  url: string,
  options?: RequestInit,
): Promise<ApiPortfolioPayload> {
  const res = await fetch(url, {
    credentials: 'same-origin',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
    ...options,
  });

  const data = (await res.json().catch(() => ({}))) as ApiPortfolioPayload & {
    error?: string;
  };

  if (res.status === 401) {
    throw new UnauthorizedApiError(data.error);
  }
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status}).`);
  }
  return data;
}

export function getDefaultPortfolioData(): PortfolioDataState {
  return {
    projects: ALL_PROJECTS,
    blogPosts: BLOG_POSTS,
  };
}

export async function fetchPortfolioData(): Promise<PortfolioDataState> {
  const payload = await requestApi('/api/portfolio', { method: 'GET' });
  return hydratePayload(payload);
}

export async function apiAddBlogPost(
  post: BlogPostItem,
): Promise<BlogPostItem[]> {
  const payload = await requestApi('/api/blogs', {
    method: 'POST',
    body: JSON.stringify(dehydrateBlogPost(post)),
  });
  return hydratePayload(payload).blogPosts;
}

function buildMethodRequest(
  url: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  body?: unknown,
): { targetUrl: string; init: RequestInit } {
  const isOverride = method === 'PUT' || method === 'DELETE';
  const targetUrl = isOverride
    ? `${url}${url.includes('?') ? '&' : '?'}_method=${method}`
    : url;

  return {
    targetUrl,
    init: {
      method: isOverride ? 'POST' : method,
      ...(isOverride
        ? { headers: { 'X-HTTP-Method-Override': method } }
        : {}),
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    },
  };
}

export async function apiUpdateBlogPost(
  originalId: string,
  post: BlogPostItem,
): Promise<BlogPostItem[]> {
  const { targetUrl, init } = buildMethodRequest(
    `/api/blogs/${encodeURIComponent(originalId)}`,
    'PUT',
    dehydrateBlogPost(post),
  );
  const payload = await requestApi(targetUrl, init);
  return hydratePayload(payload).blogPosts;
}

export async function apiDeleteBlogPost(
  postId: string,
): Promise<BlogPostItem[]> {
  const { targetUrl, init } = buildMethodRequest(
    `/api/blogs/${encodeURIComponent(postId)}`,
    'DELETE',
  );
  const payload = await requestApi(targetUrl, init);
  return hydratePayload(payload).blogPosts;
}

export async function apiAddProject(
  project: ProjectItem,
): Promise<ProjectItem[]> {
  const payload = await requestApi('/api/projects', {
    method: 'POST',
    body: JSON.stringify(dehydrateProject(project)),
  });
  return hydratePayload(payload).projects;
}

export async function apiUpdateProject(
  originalId: string,
  project: ProjectItem,
): Promise<ProjectItem[]> {
  const { targetUrl, init } = buildMethodRequest(
    `/api/projects/${encodeURIComponent(originalId)}`,
    'PUT',
    dehydrateProject(project),
  );
  const payload = await requestApi(targetUrl, init);
  return hydratePayload(payload).projects;
}

export async function apiMoveProjectUp(
  projectId: string,
): Promise<ProjectItem[]> {
  const payload = await requestApi(
    `/api/projects/${encodeURIComponent(projectId)}/move-up`,
    { method: 'POST' },
  );
  return hydratePayload(payload).projects;
}

export async function apiDeleteProject(
  projectId: string,
): Promise<ProjectItem[]> {
  const { targetUrl, init } = buildMethodRequest(
    `/api/projects/${encodeURIComponent(projectId)}`,
    'DELETE',
  );
  const payload = await requestApi(targetUrl, init);
  return hydratePayload(payload).projects;
}

export async function apiResetPortfolioData(): Promise<PortfolioDataState> {
  const payload = await requestApi('/api/portfolio/reset', { method: 'POST' });
  return hydratePayload(payload);
}

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'same-origin',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
    ...options,
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (res.status === 401) {
    throw new UnauthorizedApiError(data.error);
  }
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status}).`);
  }
  return data;
}

export async function apiSendContactMessage(payload: {
  name: string;
  email: string;
  message: string;
}): Promise<ContactSendResponse> {
  try {
    return await requestJson<ContactSendResponse>('/api/contact', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  } catch (error) {
    const isMissingApi =
      error instanceof Error &&
      (error.message.includes('(404)') || error.message.includes('(405)'));

    if (!isMissingApi) {
      throw error;
    }

    const res = await fetch(
      `https://formsubmit.co/ajax/${encodeURIComponent(CONTACT_EMAIL)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          name: payload.name,
          email: payload.email,
          message: payload.message,
          _subject: `Portfolio Contact from ${payload.name}`,
        }),
      },
    );

    if (!res.ok) {
      throw new Error(`Unable to send message (${res.status}).`);
    }

    return {
      ok: true,
      id: `fs-${Date.now()}`,
      recipient: CONTACT_EMAIL,
      delivered: true,
      deliveryMethod: 'formsubmit',
      deliveryStatus: 'sent',
      note: 'Message sent via FormSubmit.',
    };
  }
}

export async function apiFetchMessages(): Promise<MessagesListResponse> {
  return requestJson<MessagesListResponse>('/api/messages', {
    method: 'GET',
  });
}

export async function apiMarkMessageRead(
  id: string,
): Promise<ContactMessageItem[]> {
  const data = await requestJson<{ messages: ContactMessageItem[] }>(
    `/api/messages/${encodeURIComponent(id)}/read`,
    { method: 'POST' },
  );
  return data.messages;
}

export async function apiDeleteMessage(
  id: string,
): Promise<ContactMessageItem[]> {
  const { targetUrl, init } = buildMethodRequest(
    `/api/messages/${encodeURIComponent(id)}`,
    'DELETE',
  );
  const data = await requestJson<{ messages: ContactMessageItem[] }>(
    targetUrl,
    init,
  );
  return data.messages;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function formatCurrentDateLabel(): string {
  return new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });
}
