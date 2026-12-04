import {
  ABOUT_COPY,
  ABOUT_PAGE_SKILLS,
  ABOUT_SKILLS,
  ALL_PROJECTS,
  BLOG_POSTS,
  CONTACT_EMAIL,
  GITHUB_URL,
  LINKEDIN_URL,
  type BlogPostItem,
  type PageId,
  type ProjectItem,
} from './portfolio';
import {
  calculateProjectEstimate,
  parseEstimateQuery,
  type ProjectEstimateInput,
} from './projectEstimator';

export type ChatRole = 'user' | 'assistant';

export interface ChatProjectCard {
  kind: 'project';
  id: string;
  title: string;
  category: string;
  summary: string;
  technologies: string[];
  githubUrl: string;
  demoUrl?: string;
}

export interface ChatBlogCard {
  kind: 'blog';
  id: string;
  title: string;
  category: string;
  publishedAt: string;
  readTime: string;
  excerpt: string;
}

export type ChatCardItem = ChatProjectCard | ChatBlogCard;

export type ChatAction =
  | {
      type: 'navigate';
      label: string;
      page: PageId;
      itemId?: string;
      sectionId?: string;
    }
  | {
      type: 'download_resume';
      label: string;
    }
  | {
      type: 'open_contact_form';
      label: string;
    }
  | {
      type: 'open_estimator';
      label: string;
    }
  | {
      type: 'external';
      label: string;
      href: string;
    };

export interface ChatMessage {
  id: string;
  role: ChatRole;
  text: string;
  createdAt: number;
  cards?: ChatCardItem[];
  actions?: ChatAction[];
  suggestions?: string[];
  showContactForm?: boolean;
  prefillContactMessage?: string;
  showEstimator?: boolean;
  estimateConfig?: ProjectEstimateInput;
  contactSentNote?: string;
}

export interface ChatContextState {
  projects: ProjectItem[];
  blogPosts: BlogPostItem[];
  currentPage: PageId;
  currentItemId?: string;
  history?: Array<{ role: ChatRole; text: string }>;
}

export interface ChatbotReplyPayload {
  text: string;
  cards?: ChatCardItem[];
  actions?: ChatAction[];
  suggestions?: string[];
  showContactForm?: boolean;
  showEstimator?: boolean;
  estimateConfig?: ProjectEstimateInput;
  autoNavigate?: {
    page: PageId;
    itemId?: string;
    sectionId?: string;
  };
  source: 'local' | 'ai';
}

interface SkillCatalogEntry {
  name: string;
  group: 'Frontend & UI' | 'Styling & Motion' | 'Backend & CMS' | 'Design & Desktop';
  aliases: string[];
  note: string;
}

const SKILL_CATALOG: SkillCatalogEntry[] = [
  {
    name: 'React',
    group: 'Frontend & UI',
    aliases: ['react', 'reactjs', 'react.js'],
    note: 'Builds component-driven SPAs and production web interfaces with React 19 and hooks.',
  },
  {
    name: 'TypeScript',
    group: 'Frontend & UI',
    aliases: ['typescript', 'ts'],
    note: 'Writes type-safe frontend apps, full-stack monorepos, and developer plugins.',
  },
  {
    name: 'JavaScript',
    group: 'Frontend & UI',
    aliases: ['javascript', 'js', 'es6', 'vanilla js'],
    note: 'Core language across interactive browser apps, plugins, and Node.js tooling.',
  },
  {
    name: 'HTML5',
    group: 'Frontend & UI',
    aliases: ['html', 'html5'],
    note: 'Semantic, accessible markup and responsive web structure.',
  },
  {
    name: 'CSS3',
    group: 'Styling & Motion',
    aliases: ['css', 'css3'],
    note: 'Modern CSS layouts, clip-paths, custom properties, and responsive styling.',
  },
  {
    name: 'Tailwind CSS',
    group: 'Styling & Motion',
    aliases: ['tailwind', 'tailwindcss', 'tailwind css', 'tailwind v4', 'tailwind v3'],
    note: 'Builds custom Tailwind v3/v4 plugins (Swiper, Hexcolor, Clip-Path, Percent Utils) and @theme design systems.',
  },
  {
    name: 'GSAP',
    group: 'Styling & Motion',
    aliases: ['gsap', 'greensock'],
    note: 'Choreographs smooth GPU-accelerated timeline and scroll animations.',
  },
  {
    name: 'Framer Motion',
    group: 'Styling & Motion',
    aliases: ['framer motion', 'framer', 'motion'],
    note: 'Uses Framer Motion for fluid UI transitions in React applications.',
  },
  {
    name: 'Material UI',
    group: 'Frontend & UI',
    aliases: ['material ui', 'mui'],
    note: 'Experienced building structured interfaces with Material UI components.',
  },
  {
    name: 'Node.js',
    group: 'Backend & CMS',
    aliases: ['node', 'nodejs', 'node.js', 'express'],
    note: 'Builds API servers, Express backends, and real-time client/server apps.',
  },
  {
    name: 'PHP',
    group: 'Backend & CMS',
    aliases: ['php'],
    note: 'Develops server-side PHP APIs, integrations, and custom web backends.',
  },
  {
    name: 'WordPress',
    group: 'Backend & CMS',
    aliases: ['wordpress', 'wp'],
    note: 'Crafts production WordPress themes, integrations, and client websites.',
  },
  {
    name: 'Python',
    group: 'Backend & CMS',
    aliases: ['python', 'py'],
    note: 'Built MediaFusion, a full-stack Python media and playlist downloader web app.',
  },
  {
    name: 'Figma',
    group: 'Design & Desktop',
    aliases: ['figma', 'ui design', 'ui/ux', 'ux', 'design system', 'ui architecture'],
    note: 'Designs high-contrast interfaces and translates Figma tokens into production code.',
  },
  {
    name: 'C++',
    group: 'Design & Desktop',
    aliases: ['c++', 'cpp'],
    note: 'Listed in Sneh’s core toolkit alongside Qt / QML.',
  },
  {
    name: 'Qt / QML',
    group: 'Design & Desktop',
    aliases: ['qt', 'qml', 'qt/qml'],
    note: 'Desktop and declarative UI development experience with Qt / QML.',
  },
  {
    name: 'Adobe Creative Suite',
    group: 'Design & Desktop',
    aliases: ['photoshop', 'illustrator', 'after effects', 'premiere', 'premiere pro', 'adobe'],
    note: 'Visual & motion production across Photoshop, Illustrator, After Effects, and Premiere Pro.',
  },
];

const STOP_WORDS = new Set([
  'a',
  'about',
  'all',
  'an',
  'and',
  'any',
  'are',
  'as',
  'at',
  'be',
  'build',
  'built',
  'by',
  'can',
  'could',
  'did',
  'do',
  'does',
  'for',
  'from',
  'get',
  'give',
  'has',
  'have',
  'he',
  'her',
  'here',
  'him',
  'his',
  'how',
  'i',
  'in',
  'info',
  'information',
  'is',
  'it',
  'know',
  'list',
  'made',
  'make',
  'me',
  'more',
  'my',
  'of',
  'on',
  'or',
  'please',
  'project',
  'projects',
  'show',
  'sneh',
  'snehs',
  'some',
  'tell',
  'that',
  'the',
  'their',
  'them',
  'there',
  'these',
  'this',
  'to',
  'use',
  'used',
  'using',
  'want',
  'what',
  'where',
  'which',
  'who',
  'with',
  'work',
  'works',
  'would',
  'you',
  'your',
]);

let remoteChatStatus: 'unknown' | 'available' | 'unconfigured' = 'unknown';

function normalizeText(input: string): string {
  return input.toLowerCase().replace(/\s+/g, ' ').trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasAliasMatch(normalizedQuery: string, alias: string): boolean {
  const escaped = escapeRegExp(alias.toLowerCase());
  const pattern = new RegExp(
    `(?:^|[\\s,./!?():;"'\\[\\]-])${escaped}(?=$|[\\s,./!?():;"'\\[\\]-])`,
    'i',
  );
  return pattern.test(normalizedQuery);
}

function tokenizeQuery(input: string): string[] {
  const cleaned = input
    .toLowerCase()
    .replace(/[^a-z0-9+.#-]+/g, ' ')
    .trim();
  if (!cleaned) return [];
  return cleaned
    .split(/\s+/)
    .map((token) => token.replace(/^[.-]+|[.-]+$/g, ''))
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));
}

function toProjectCard(project: ProjectItem): ChatProjectCard {
  return {
    kind: 'project',
    id: project.id,
    title: project.title,
    category: project.category,
    summary: project.description,
    technologies: project.technologies,
    githubUrl: project.githubUrl,
    demoUrl: project.demoUrl,
  };
}

function toBlogCard(post: BlogPostItem): ChatBlogCard {
  return {
    kind: 'blog',
    id: post.id,
    title: post.title,
    category: post.category,
    publishedAt: post.publishedAt,
    readTime: post.readTime,
    excerpt: post.excerpt,
  };
}

function scoreProject(
  project: ProjectItem,
  normalizedQuery: string,
  tokens: string[],
): number {
  let score = 0;
  const titleLower = project.title.toLowerCase();
  const idLower = project.id.toLowerCase();
  const categoryLower = project.category.toLowerCase();
  const techJoined = project.technologies.join(' ').toLowerCase();
  const descLower = `${project.description} ${project.detailDescription}`.toLowerCase();
  const extraLower = `${project.highlights.join(' ')} ${project.mainFeatures
    .map((f) => `${f.title} ${f.description}`)
    .join(' ')}`.toLowerCase();

  if (
    normalizedQuery.includes(titleLower) ||
    normalizedQuery.includes(idLower.replace(/-/g, ' '))
  ) {
    score += 18;
  }

  for (const token of tokens) {
    if (token === 'chatbot' && idLower === 'chatbox') {
      continue;
    }
    if (titleLower.includes(token) || idLower.includes(token)) {
      score += 8;
    } else if (techJoined.includes(token)) {
      score += 6;
    } else if (categoryLower.includes(token)) {
      score += 5;
    } else if (descLower.includes(token)) {
      score += 3;
    } else if (extraLower.includes(token)) {
      score += 2;
    }
  }

  return score;
}

function scoreBlogPost(
  post: BlogPostItem,
  normalizedQuery: string,
  tokens: string[],
): number {
  let score = 0;
  const titleLower = post.title.toLowerCase();
  const idLower = post.id.toLowerCase();
  const categoryLower = post.category.toLowerCase();
  const tagsJoined = post.tags.join(' ').toLowerCase();
  const excerptLower = post.excerpt.toLowerCase();
  const bodyLower = post.sections
    .map((s) => `${s.heading} ${s.paragraphs.join(' ')}`)
    .join(' ')
    .toLowerCase();

  if (
    normalizedQuery.includes(titleLower) ||
    normalizedQuery.includes(idLower.replace(/-/g, ' '))
  ) {
    score += 18;
  }

  for (const token of tokens) {
    if (titleLower.includes(token) || idLower.includes(token)) {
      score += 8;
    } else if (tagsJoined.includes(token) || categoryLower.includes(token)) {
      score += 6;
    } else if (excerptLower.includes(token)) {
      score += 3;
    } else if (bodyLower.includes(token)) {
      score += 2;
    }
  }

  return score;
}

export function getContextualSuggestions(ctx: ChatContextState): string[] {
  const projects = ctx.projects.length ? ctx.projects : ALL_PROJECTS;
  const blogPosts = ctx.blogPosts.length ? ctx.blogPosts : BLOG_POSTS;

  if (ctx.currentPage === 'project-detail') {
    const activeProject =
      projects.find((p) => p.id === ctx.currentItemId) ?? projects[0];
    if (activeProject) {
      return [
        `About ${activeProject.title}`,
        'Explore Tailwind plugins',
        'Tech stack & skills',
        'Send a message',
      ];
    }
  }

  if (ctx.currentPage === 'blog-detail') {
    const activePost =
      blogPosts.find((p) => p.id === ctx.currentItemId) ?? blogPosts[0];
    if (activePost) {
      return [
        'Summarize this article',
        'Show recent projects',
        'Tech stack & skills',
        'Send a message',
      ];
    }
  }

  if (ctx.currentPage === 'contact') {
    return [
      'Estimate a project',
      'Send a message here',
      'Download resume',
      'Explore projects',
    ];
  }

  return [
    'Estimate a project',
    'Explore projects',
    'Tech stack & skills',
    'Send a message',
  ];
}

export function createWelcomeMessage(ctx: ChatContextState): ChatMessage {
  const projects = ctx.projects.length ? ctx.projects : ALL_PROJECTS;
  const blogPosts = ctx.blogPosts.length ? ctx.blogPosts : BLOG_POSTS;

  return {
    id: `welcome-${Date.now()}`,
    role: 'assistant',
    createdAt: Date.now(),
    text:
      `Hey! I’m **Sneh’s Portfolio Assistant**.\n\n` +
      `Ask me about **Sneh Moradia’s** ${projects.length} projects, ${blogPosts.length} blog articles, tech stack, **get an instant project estimate**, or message him directly right here.`,
    suggestions: getContextualSuggestions(ctx),
  };
}

function buildCurrentItemReply(
  ctx: ChatContextState,
  projects: ProjectItem[],
  blogPosts: BlogPostItem[],
): ChatbotReplyPayload | null {
  if (ctx.currentPage === 'project-detail') {
    const active =
      projects.find((p) => p.id === ctx.currentItemId) ?? projects[0];
    if (!active) return null;

    const featureLines = active.mainFeatures
      .map((f) => `- **${f.title}** ${f.description}`)
      .join('\n');

    const actions: ChatAction[] = [
      { type: 'external', label: 'View on GitHub ↗', href: active.githubUrl },
    ];
    if (active.demoUrl) {
      actions.unshift({
        type: 'external',
        label: 'Open Live Demo ↗',
        href: active.demoUrl,
      });
    }

    return {
      source: 'local',
      text:
        `You’re viewing **${active.title}** (${active.category}).\n\n` +
        `${active.detailDescription}\n\n` +
        `**Stack:** ${active.technologies.join(', ')}\n` +
        (featureLines ? `\n**Key Features:**\n${featureLines}` : ''),
      actions,
      suggestions: [
        'Show all projects',
        'Tech stack & skills',
        'Send a message',
      ],
    };
  }

  if (ctx.currentPage === 'blog-detail') {
    const active =
      blogPosts.find((p) => p.id === ctx.currentItemId) ?? blogPosts[0];
    if (!active) return null;

    const sectionList = active.sections
      .map((s) => `- **${s.heading}:** ${s.paragraphs[0] ?? ''}`)
      .join('\n');

    return {
      source: 'local',
      text:
        `Here’s a quick summary of **${active.title}** (${active.category} · ${active.readTime}):\n\n` +
        `${active.excerpt}\n\n` +
        (sectionList ? `${sectionList}\n\n` : '') +
        `**Tags:** ${active.tags.join(', ')}`,
      actions: [
        { type: 'navigate', label: 'Browse All Articles →', page: 'blog' },
      ],
      suggestions: [
        'Show recent projects',
        'Who is Sneh?',
        'Send a message',
      ],
    };
  }

  return null;
}

export function generatePortfolioChatReply(
  rawInput: string,
  ctx: ChatContextState,
): ChatbotReplyPayload {
  const input = rawInput.trim();
  const normalized = normalizeText(input);
  const tokens = tokenizeQuery(input);
  const projects = ctx.projects.length ? ctx.projects : ALL_PROJECTS;
  const blogPosts = ctx.blogPosts.length ? ctx.blogPosts : BLOG_POSTS;

  // 1. Contextual "this project" / "this article" query when on a detail page
  const asksAboutCurrentItem =
    /\b(this project|current project|this article|this post|summarize this|this page)\b/i.test(
      normalized,
    ) ||
    (ctx.currentPage === 'project-detail' &&
      projects.some(
        (p) =>
          p.id === ctx.currentItemId &&
          normalized.includes(p.title.toLowerCase()) &&
          /\b(about|explain|tell|detail|summary)\b/i.test(normalized),
      ));

  if (asksAboutCurrentItem) {
    const currentReply = buildCurrentItemReply(ctx, projects, blogPosts);
    if (currentReply) return currentReply;
  }

  // 2. Explicit navigation commands ("go to projects", "open contact page", etc.)
  const navCommandMatch = normalized.match(
    /^(?:please\s+)?(?:go to|open|navigate to|take me to|visit|switch to|show me the)\s+(?:the\s+)?(home|about|projects|blog|contact)(?:\s+page)?[.!?]*$/i,
  );
  if (navCommandMatch) {
    const targetPage = navCommandMatch[1].toLowerCase() as PageId;
    const labels: Record<string, string> = {
      home: 'Home',
      about: 'About',
      projects: 'Projects',
      blog: 'Blog',
      contact: 'Contact',
    };
    return {
      source: 'local',
      text: `Taking you to the **${labels[targetPage]}** page now.`,
      autoNavigate: { page: targetPage },
      actions: [
        {
          type: 'navigate',
          label: `Open ${labels[targetPage]} →`,
          page: targetPage,
        },
      ],
      suggestions: getContextualSuggestions({
        ...ctx,
        currentPage: targetPage,
      }),
    };
  }

  // 3. Direct message / contact form trigger
  const wantsInlineMessage =
    /\b(send (?:him |sneh )?(?:a )?message|send message|leave (?:a )?message|message sneh|write to sneh|contact form|send inquiry|hire him|hire sneh|book a call)\b/i.test(
      normalized,
    ) || normalized === 'send a message here';

  if (wantsInlineMessage) {
    return {
      source: 'local',
      text:
        `You can message **Sneh Moradia** right here! Fill out the quick form below and it will be sent straight to **${CONTACT_EMAIL}** and his inbox.`,
      showContactForm: true,
      actions: [
        { type: 'navigate', label: 'Open Full Contact Page →', page: 'contact' },
        { type: 'external', label: 'LinkedIn ↗', href: LINKEDIN_URL },
      ],
      suggestions: [
        'Explore projects',
        'Download resume',
        'Tech stack & skills',
      ],
    };
  }

  // 3b. Client Project Estimation & Pricing / Timeline Inquiries
  const hasProjectSubject =
    /\b(?:landing page|website|web\s*app|webapp|saas|e-?commerce|online store|wordpress|dashboard|platform|redesign|portfolio site)\b/i.test(
      normalized,
    );
  const isEstimationIntent =
    /\b(estimat(?:e|ion|ing)|quot(?:e|ation)|pric(?:e|es|ing)|cost|costs|budget|charg(?:e|es|ing)|fee|fees|rate|rates|retainer|how much|how long|timeline|turnaround|ballpark|proposal|scope)\b/i.test(
      normalized,
    ) ||
    (hasProjectSubject &&
      /\b(need|needed|want|looking|build|building|create|creating|develop|developing|launch|redesign|urgent|asap|rush|deadline)\b/i.test(
        normalized,
      ));

  if (isEstimationIntent) {
    let parsed = parseEstimateQuery(input);

    // Support follow-up refinements like "Show estimate in INR" or "Add payments"
    const isRefinementOnly =
      /\b(inr|rs\.?|rupees?|usd|dollars?|₹|\$|add|also|include|with|make it|priority|urgent|fast)\b/i.test(
        normalized,
      ) &&
      !parsed.asksHourlyOrRetainer;

    if (!parsed.hasSpecificDetails && isRefinementOnly && ctx.history?.length) {
      const priorUserMsgs = ctx.history
        .filter((h) => h.role === 'user' && normalizeText(h.text) !== normalized)
        .slice(-3)
        .reverse();
      for (const prev of priorUserMsgs) {
        const prevParsed = parseEstimateQuery(prev.text);
        if (prevParsed.hasSpecificDetails) {
          parsed = {
            ...parsed,
            hasSpecificDetails: true,
            input: {
              ...prevParsed.input,
              currency:
                /\b(inr|rs\.?|rupees?|₹)\b/i.test(normalized)
                  ? 'INR'
                  : /\b(usd|dollars?|\$)\b/i.test(normalized)
                    ? 'USD'
                    : prevParsed.input.currency,
              pace:
                parsed.input.pace === 'priority'
                  ? 'priority'
                  : prevParsed.input.pace,
              addons: Array.from(
                new Set([...prevParsed.input.addons, ...parsed.input.addons]),
              ),
            },
          };
          break;
        }
      }
    }

    const estimate = calculateProjectEstimate(parsed.input);

    if (parsed.asksHourlyOrRetainer && !parsed.hasSpecificDetails) {
      return {
        source: 'local',
        text:
          `Sneh offers both **fixed-scope milestone packages** and **ongoing sprint / monthly retainers** for React, TypeScript, Tailwind CSS, GSAP, WordPress, and full-stack delivery.\n\n` +
          `Typical indicative ranges:\n` +
          `- **Landing Page:** $400 – $850 (1–2 weeks)\n` +
          `- **Business / Portfolio Site:** $800 – $1,800 (2–4 weeks)\n` +
          `- **React / SaaS Web App:** $1,800 – $4,200 (4–8 weeks)\n` +
          `- **Full-Stack / E-Commerce:** $2,500 – $6,000+ (6–10 weeks)\n\n` +
          `Configure your exact scope below or tell me what you’re building for a custom ballpark:`,
        showEstimator: true,
        estimateConfig: parsed.input,
        suggestions: [
          'Estimate a React SaaS app',
          'Cost for a 6-page website with CMS',
          'Send a message',
        ],
      };
    }

    if (parsed.hasSpecificDetails) {
      const featureText =
        estimate.selectedAddons.length > 0
          ? estimate.selectedAddons.map((a) => a.label).join(', ')
          : 'Core responsive build (add Figma, animations, CMS, or payments below)';
      const pageNote = parsed.input.detectedPageCount
        ? ` (~${parsed.input.detectedPageCount} pages/screens)`
        : '';

      return {
        source: 'local',
        text:
          `Here is an **indicative estimate** for your **${estimate.typeSpec.label}**${pageNote}:\n\n` +
          `- **Estimated Budget:** **${estimate.budgetRangeLabel}**\n` +
          `- **Estimated Timeline:** **${estimate.timelineLabel}**${
            parsed.input.pace === 'priority' ? ' (Priority Fast-Track)' : ''
          }\n` +
          `- **Included Add-ons:** ${featureText}\n` +
          `- **Recommended Stack:** ${estimate.recommendedStack.join(', ')}\n\n` +
          `Adjust any options below to refine the scope or send it straight to Sneh for an exact quote:`,
        showEstimator: true,
        estimateConfig: parsed.input,
        suggestions: [
          'Show estimate in INR',
          'Estimate an e-commerce store',
          'Send a message',
        ],
      };
    }

    return {
      source: 'local',
      text:
        `I can generate a **tailored budget & timeline estimate** for your project! Select your project type, scale, and features below — or describe what you want to build (e.g., *“6-page React site with Figma design and CMS”*):`,
      showEstimator: true,
      estimateConfig: parsed.input,
      suggestions: [
        'Estimate a React SaaS app',
        'Cost for a WordPress site in INR',
        'Landing page with GSAP animations',
      ],
    };
  }

  // 4. Greetings & pleasantries
  if (
    /^(hi|hello|hey|heyy+|hii+|yo|hola|namaste|good\s+(morning|afternoon|evening)|howdy)[\s!.,?]*$/i.test(
      normalized,
    )
  ) {
    return {
      source: 'local',
      text:
        `Hi there! Welcome to **Sneh Moradia’s** portfolio.\n\n` +
        `I can help you explore his **projects**, **open-source Tailwind CSS plugins**, **tech stack**, **blog articles**, **resume**, or help you **send him a message**. What would you like to check out?`,
      suggestions: getContextualSuggestions(ctx),
    };
  }

  if (
    /^(thanks|thank you|thx|ty|appreciated|awesome|great|nice|cool)[\s!.,]*$/i.test(
      normalized,
    )
  ) {
    return {
      source: 'local',
      text: `You’re welcome! Let me know if you want to explore more projects, download Sneh’s resume, or send him a message.`,
      actions: [
        { type: 'open_contact_form', label: 'Send Sneh a Message' },
        { type: 'download_resume', label: 'Download Resume (.txt)' },
      ],
      suggestions: ['Explore projects', 'Tech stack & skills', 'Read blog articles'],
    };
  }

  if (/^(bye|goodbye|see you|cya|later)[\s!.,]*$/i.test(normalized)) {
    return {
      source: 'local',
      text: `Thanks for stopping by! If you’d like to collaborate with Sneh later, you can always reach him at **${CONTACT_EMAIL}** or on LinkedIn.`,
      actions: [
        { type: 'external', label: 'LinkedIn ↗', href: LINKEDIN_URL },
        { type: 'external', label: 'GitHub ↗', href: GITHUB_URL },
      ],
      suggestions: ['Explore projects', 'Send a message'],
    };
  }

  // 5. About the chatbot itself (avoiding collision with ChatBox project)
  if (
    !normalized.includes('chatbox') &&
    (/\b(who are you|what are you|chatbot|assistant|how do you work|what can you do|help)\b/i.test(
      normalized,
    ) ||
      normalized === '?')
  ) {
    return {
      source: 'local',
      text:
        `I’m **Sneh’s Portfolio Assistant** — built to help visitors explore Sneh Moradia’s work fast.\n\n` +
        `Here’s what you can ask me:\n` +
        `- **Project Estimates:** “Estimate a React web app” or “Cost for a 6-page site with CMS”\n` +
        `- **Projects & Demos:** “Show Tailwind plugins”, “Tell me about ChatBox”, or “Which projects have live demos?”\n` +
        `- **Skills & Stack:** “Does Sneh know TypeScript / GSAP / WordPress?”\n` +
        `- **Blog & Resume:** “Show blog posts” or “Download resume”\n` +
        `- **Direct Contact:** “Send Sneh a message” or “How can I hire Sneh?”`,
      suggestions: getContextualSuggestions(ctx),
    };
  }

  // 6. Resume / CV
  if (/\b(resume|cv|curriculum vitae|qualifications)\b/i.test(normalized)) {
    return {
      source: 'local',
      text:
        `**Sneh Moradia — Resume Highlights**\n\n` +
        `- **Role:** Frontend Developer & UI Architect (Software Engineer) at **Acquaint Softtech**\n` +
        `- **Location:** Ahmedabad, Gujarat, India\n` +
        `- **Core Stack:** React, TypeScript, Tailwind CSS, JavaScript, GSAP, Node.js, Express, PHP, WordPress, Material UI, Figma\n` +
        `- **Open Source:** Author of \`tailwindcss-swiper-slider\`, \`tailwindcss-clip-path-utils\`, \`tailwindcss-hexcolor\`, and \`tailwindcss-percent-utils\`\n\n` +
        `Click below to download the full text resume or visit the About page.`,
      actions: [
        { type: 'download_resume', label: 'Download Resume (.txt)' },
        { type: 'navigate', label: 'Open About Page →', page: 'about' },
      ],
      suggestions: [
        'Explore projects',
        'Tailwind CSS plugins',
        'Send a message',
      ],
    };
  }

  // 7. How this website / portfolio itself was built
  if (
    /\b(this website|this site|this portfolio|portfolio built|how was this built|tech behind this|source code of this)\b/i.test(
      normalized,
    )
  ) {
    const mysite = projects.find((p) => p.id === 'mysite');
    return {
      source: 'local',
      text:
        `This portfolio (**Mysite**) is built with **React 19**, **TypeScript**, **Vite**, and **Tailwind CSS v4**.\n\n` +
        `It features custom **Humane** display typography paired with **DM Sans** and **Nunito**, an authenticated **Admin CMS** for managing projects, blogs, and inbox messages, plus a Node/Vercel & PHP API backend and visitor analytics.`,
      cards: mysite ? [toProjectCard(mysite)] : undefined,
      actions: [
        ...(mysite
          ? [{ type: 'external' as const, label: 'Portfolio Repo on GitHub ↗', href: mysite.githubUrl }]
          : []),
        { type: 'navigate', label: 'Explore All Projects →', page: 'projects' },
      ],
      suggestions: ['Show Tailwind plugins', 'Tech stack & skills', 'Send a message'],
    };
  }

  // 8. Contact / Email / Socials / Hiring / Availability
  const mentionsProjectOrBlog = /\b(projects?|plugins?|repos?|repositories|articles?|blogs?)\b/i.test(
    normalized,
  );
  if (
    (/\b(contact|email|mail|reach|social|linkedin|instagram|youtube|behance|hire|freelance|available|availability|collaborat|opportunity|job|service|services)\b/i.test(
      normalized,
    ) ||
      (/\bgithub\b/i.test(normalized) && !mentionsProjectOrBlog)) &&
    !normalized.includes('github.io')
  ) {
    const isHiring = /\b(hire|freelance|available|availability|collaborat|opportunity|job|service|services)\b/i.test(
      normalized,
    );
    return {
      source: 'local',
      text: isHiring
        ? `Sneh is open to exchanging ideas, collaborations, frontend engineering roles, UI architecture work, and open-source projects.\n\n` +
          `He specializes in **React, TypeScript, Tailwind CSS, GSAP animations, UI Design Systems (Figma), PHP, and WordPress**.\n\n` +
          `You can reach him at **${CONTACT_EMAIL}**, connect on LinkedIn, or send a direct message right from this chat.`
        : `You can reach **Sneh Moradia** directly via:\n\n` +
          `- **Email:** ${CONTACT_EMAIL}\n` +
          `- **LinkedIn:** [Sneh Moradia](${LINKEDIN_URL})\n` +
          `- **GitHub:** [@SnehMoradia](${GITHUB_URL})\n\n` +
          `Want to drop a quick note right now? Click **Message Sneh Here** below or head to the Contact page.`,
      actions: [
        { type: 'open_estimator', label: 'Estimate a Project' },
        { type: 'open_contact_form', label: 'Message Sneh Here' },
        { type: 'navigate', label: 'Open Contact Page →', page: 'contact' },
        { type: 'external', label: 'LinkedIn ↗', href: LINKEDIN_URL },
      ],
      suggestions: [
        'Estimate a React SaaS app',
        'Download resume',
        'Explore projects',
      ],
    };
  }

  // Pre-compute skill and exact project matches so skill questions like
  // "experience with React" aren't swallowed by generic bio keywords.
  const matchedSkills = SKILL_CATALOG.filter((entry) =>
    entry.aliases.some((alias) => hasAliasMatch(normalized, alias)),
  );
  const exactProjectMention = projects.find(
    (p) =>
      normalized.includes(p.title.toLowerCase()) ||
      normalized.includes(p.id.toLowerCase().replace(/-/g, ' ')),
  );

  // 9. About Sneh / Bio / Work / Location
  const asksExplicitBio =
    /\b(who is sneh|about sneh|about him|tell me about sneh|acquaint|softtech|ahmedabad|gujarat|india|where (?:is|does)|background|bio|company|current role)\b/i.test(
      normalized,
    ) ||
    (/\b(experience|work|role)\b/i.test(normalized) &&
      matchedSkills.length === 0 &&
      !exactProjectMention &&
      !/\b(projects?|blogs?|articles?)\b/i.test(normalized));

  if (asksExplicitBio) {
    return {
      source: 'local',
      text:
        `${ABOUT_COPY}\n\n` +
        `**Role:** Software Engineer (Frontend Developer & UI Architect) at **Acquaint Softtech**, Ahmedabad, India.`,
      actions: [
        { type: 'navigate', label: 'Open About Page →', page: 'about' },
        { type: 'download_resume', label: 'Download Resume (.txt)' },
      ],
      suggestions: [
        'Tech stack & skills',
        'Explore projects',
        'Read blog articles',
      ],
    };
  }

  // 10. Project category / collection queries (run before generic skill check
  // so "Show Tailwind plugins" or "Tailwind blog posts" matches its dedicated collection)
  if (
    /\b(tailwind\s*(?:css)?\s*plugins?|npm\s*packages?|open[\s-]source)\b/i.test(
      normalized,
    )
  ) {
    const pluginProjects = projects.filter(
      (p) =>
        p.category.toLowerCase().includes('plugin') ||
        p.technologies.some((t) => t.toLowerCase() === 'npm'),
    );
    const list = pluginProjects.length ? pluginProjects : projects.slice(0, 4);
    return {
      source: 'local',
      text:
        `Sneh has published **${list.length} open-source Tailwind CSS plugins** on GitHub & npm — built to remove square-bracket boilerplate and enable declarative UI components:`,
      cards: list.slice(0, 4).map(toProjectCard),
      actions: [
        { type: 'navigate', label: 'See All Projects →', page: 'projects' },
        { type: 'external', label: 'GitHub Profile ↗', href: GITHUB_URL },
      ],
      suggestions: [
        'Tell me about Tailwind Swiper Slider',
        'Show full-stack projects',
        'Read Tailwind blog posts',
      ],
    };
  }

  if (/\b(live demos?|demos?|hosted|deployed|preview)\b/i.test(normalized)) {
    const demoProjects = projects.filter((p) => Boolean(p.demoUrl));
    return {
      source: 'local',
      text:
        demoProjects.length > 0
          ? `Here are **${demoProjects.length} projects** with live hosted demos you can try right away:`
          : `Here are Sneh’s featured projects — open any card to inspect its architecture and GitHub repository:`,
      cards: (demoProjects.length > 0 ? demoProjects : projects).slice(0, 4).map(toProjectCard),
      actions: [
        { type: 'navigate', label: 'Browse All Projects →', page: 'projects' },
      ],
      suggestions: ['Show Tailwind plugins', 'Show full-stack projects', 'Send a message'],
    };
  }

  if (/\b(full[\s-]*stack|backend)\b/i.test(normalized)) {
    const fullStack = projects.filter((p) =>
      p.category.toLowerCase().includes('full stack'),
    );
    return {
      source: 'local',
      text:
        `Here are Sneh’s **Full Stack** projects combining frontend interfaces with Python/Node.js backend architecture:`,
      cards: (fullStack.length > 0 ? fullStack : projects.slice(0, 3)).map(toProjectCard),
      actions: [
        { type: 'navigate', label: 'View All Projects →', page: 'projects' },
      ],
      suggestions: ['Tell me about ChatBox', 'Tell me about MediaFusion', 'Tech stack & skills'],
    };
  }

  // 11. Blog / articles intent
  const asksBlogs = /\b(blog|blogs|article|articles|post|posts|writing|wrote|read|tutorial|tutorials)\b/i.test(
    normalized,
  );

  // Score projects & blogs to find best matches
  const rankedProjects = projects
    .map((project) => ({
      project,
      score: scoreProject(project, normalized, tokens),
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  const rankedBlogs = blogPosts
    .map((post) => ({
      post,
      score: scoreBlogPost(post, normalized, tokens),
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  if (asksBlogs) {
    const matchedPosts =
      rankedBlogs.length > 0
        ? rankedBlogs.slice(0, 3).map((r) => r.post)
        : blogPosts.slice(0, 3);

    return {
      source: 'local',
      text:
        rankedBlogs.length > 0
          ? `Here ${matchedPosts.length === 1 ? 'is the matching article' : `are ${matchedPosts.length} matching articles`} from Sneh’s blog:`
          : `Sneh has **${blogPosts.length} published articles** covering Tailwind CSS plugins, UI/UX typography, GSAP motion, and Figma-to-code systems:`,
      cards: matchedPosts.map(toBlogCard),
      actions: [
        { type: 'navigate', label: `View All ${blogPosts.length} Articles →`, page: 'blog' },
      ],
      suggestions: [
        'Explore projects',
        'Tech stack & skills',
        'Who is Sneh?',
      ],
    };
  }

  // 12. Specific skill / technology inquiry OR general skills query
  const asksGeneralSkills =
    /\b(skills|tech stack|stack|technologies|tools|toolkit|frameworks|languages|what does (?:he|sneh) (?:use|know|work with))\b/i.test(
      normalized,
    );

  if (asksGeneralSkills && matchedSkills.length === 0 && !exactProjectMention) {
    const groups: Record<SkillCatalogEntry['group'], string[]> = {
      'Frontend & UI': [],
      'Styling & Motion': [],
      'Backend & CMS': [],
      'Design & Desktop': [],
    };
    for (const entry of SKILL_CATALOG) {
      groups[entry.group].push(entry.name);
    }
    const allIconNames = ABOUT_PAGE_SKILLS.map((s) => s.name);

    return {
      source: 'local',
      text:
        `**Sneh Moradia’s Tech Stack & Skills** (${ABOUT_SKILLS.length} core · ${allIconNames.length} listed tools):\n\n` +
        `- **Frontend & UI:** ${groups['Frontend & UI'].join(', ')}\n` +
        `- **Styling & Motion:** ${groups['Styling & Motion'].join(', ')}\n` +
        `- **Backend & CMS:** ${groups['Backend & CMS'].join(', ')}\n` +
        `- **Design & Desktop:** ${groups['Design & Desktop'].join(', ')}\n\n` +
        `Ask about any technology (like \`React\`, \`Tailwind CSS\`, \`GSAP\`, or \`Python\`) to see matching projects!`,
      actions: [
        { type: 'navigate', label: 'View About & Skills →', page: 'about' },
        { type: 'navigate', label: 'Explore Projects →', page: 'projects' },
      ],
      suggestions: [
        'Tailwind CSS plugins',
        'React & TypeScript projects',
        'Full stack projects',
        'Download resume',
      ],
    };
  }

  // Specific skill lookup (e.g., "Does Sneh know React?" or "Show GSAP / Python work")
  const asksSkillCheck =
    matchedSkills.length > 0 &&
    !exactProjectMention &&
    (/\b(know|knows|experience|skill|skills|use|uses|using|with|good at|does|can|about)\b/i.test(
      normalized,
    ) ||
      tokens.length <= 2);

  if (asksSkillCheck) {
    const primarySkill = matchedSkills[0];
    const skillTerms = matchedSkills.flatMap((s) => [
      s.name.toLowerCase(),
      ...s.aliases,
    ]);

    const matchingProjects = projects.filter((p) => {
      const hay = `${p.title} ${p.category} ${p.description} ${p.detailDescription} ${p.technologies.join(' ')}`.toLowerCase();
      return skillTerms.some((term) => hasAliasMatch(hay, term) || hay.includes(term));
    });

    const matchingPosts = blogPosts.filter((post) => {
      const hay = `${post.title} ${post.category} ${post.excerpt} ${post.tags.join(' ')}`.toLowerCase();
      return skillTerms.some((term) => hasAliasMatch(hay, term) || hay.includes(term));
    });

    const summaryLines = matchedSkills
      .slice(0, 3)
      .map((s) => `- **${s.name}:** ${s.note}`)
      .join('\n');

    const cards: ChatCardItem[] = [
      ...matchingProjects.slice(0, 2).map(toProjectCard),
      ...matchingPosts.slice(0, 1).map(toBlogCard),
    ];

    return {
      source: 'local',
      text:
        `Yes! Here’s how **${primarySkill.name}**${
          matchedSkills.length > 1
            ? ` & ${matchedSkills.slice(1).map((s) => s.name).join(', ')}`
            : ''
        } fits into Sneh’s work:\n\n` +
        `${summaryLines}` +
        (cards.length > 0
          ? `\n\nHere ${cards.length === 1 ? 'is a matching item' : 'are matching projects & articles'} from his portfolio:`
          : ''),
      cards: cards.length > 0 ? cards : undefined,
      actions: [
        { type: 'navigate', label: 'View All Projects →', page: 'projects' },
      ],
      suggestions: [
        'Tech stack & skills',
        'Tailwind CSS plugins',
        'Send a message',
      ],
    };
  }

  // 13. General project listing request
  const asksAllProjects =
    /\b(all projects|recent projects|featured projects|best projects|explore projects|show projects|what projects|his projects|portfolio work|work samples)\b/i.test(
      normalized,
    ) ||
    normalized === 'projects' ||
    normalized === 'project';

  if (asksAllProjects && rankedProjects.length === 0) {
    return {
      source: 'local',
      text:
        `Sneh has **${projects.length} projects** across Tailwind CSS plugins, Full Stack apps, and Frontend UIs. Here are his top featured projects:`,
      cards: projects.slice(0, 3).map(toProjectCard),
      actions: [
        { type: 'navigate', label: `See All ${projects.length} Projects →`, page: 'projects' },
      ],
      suggestions: [
        'Tailwind CSS plugins',
        'Live demos',
        'Full stack projects',
        'Tech stack & skills',
      ],
    };
  }

  // 14. Specific project or blog match from scored search
  if (rankedProjects.length > 0 && rankedProjects[0].score >= (rankedBlogs[0]?.score ?? 0)) {
    const topScore = rankedProjects[0].score;
    const topProject = rankedProjects[0].project;

    if (topScore >= 8) {
      const featureLines = topProject.mainFeatures
        .slice(0, 2)
        .map((f) => `- **${f.title}** ${f.description}`)
        .join('\n');

      const relatedCards = rankedProjects
        .slice(0, 2)
        .filter((r, idx) => idx === 0 || r.score >= 6)
        .map((r) => toProjectCard(r.project));

      return {
        source: 'local',
        text:
          `**${topProject.title}** (${topProject.category})\n\n` +
          `${topProject.detailDescription}\n\n` +
          (featureLines ? `${featureLines}\n\n` : '') +
          `**Technologies:** ${topProject.technologies.join(', ')}`,
        cards: relatedCards,
        actions: [
          {
            type: 'navigate',
            label: `Open ${topProject.title} →`,
            page: 'project-detail',
            itemId: topProject.id,
          },
          { type: 'external', label: 'GitHub ↗', href: topProject.githubUrl },
          ...(topProject.demoUrl
            ? [{ type: 'external' as const, label: 'Live Demo ↗', href: topProject.demoUrl }]
            : []),
        ],
        suggestions: [
          'Show all projects',
          'Live demos',
          'Send a message',
        ],
      };
    }

    return {
      source: 'local',
      text: `Here ${rankedProjects.length === 1 ? 'is a project' : 'are projects'} matching your question:`,
      cards: rankedProjects.slice(0, 3).map((r) => toProjectCard(r.project)),
      actions: [
        { type: 'navigate', label: 'See All Projects →', page: 'projects' },
      ],
      suggestions: ['Tech stack & skills', 'Read blog articles', 'Send a message'],
    };
  }

  if (rankedBlogs.length > 0) {
    return {
      source: 'local',
      text: `Here ${rankedBlogs.length === 1 ? 'is an article' : 'are articles'} from Sneh’s blog related to that:`,
      cards: rankedBlogs.slice(0, 3).map((r) => toBlogCard(r.post)),
      actions: [
        { type: 'navigate', label: 'Open Blog →', page: 'blog' },
      ],
      suggestions: ['Explore projects', 'Tech stack & skills', 'Send a message'],
    };
  }

  // 15. Graceful fallback
  return {
    source: 'local',
    text:
      `I’m specialized in **Sneh Moradia’s portfolio** — I might not have an answer for that specific question, but I can help you with:\n\n` +
      `- His **${projects.length} projects & Tailwind CSS plugins**\n` +
      `- His **skills & experience** at Acquaint Softtech\n` +
      `- His **${blogPosts.length} blog articles** & **resume**\n` +
      `- Sending him a **direct message**`,
    actions: [
      { type: 'open_estimator', label: 'Estimate a Project' },
      { type: 'open_contact_form', label: 'Message Sneh Directly' },
      { type: 'navigate', label: 'Browse Projects →', page: 'projects' },
    ],
    suggestions: getContextualSuggestions(ctx),
  };
}

interface RemoteChatApiResponse {
  configured?: boolean;
  reply?: string;
  provider?: string;
  error?: string;
}

export async function generateSmartChatReply(
  query: string,
  ctx: ChatContextState,
): Promise<ChatbotReplyPayload> {
  const localReply = generatePortfolioChatReply(query, ctx);

  // Explicit client-side actions (inline contact form, interactive estimator,
  // resume download, page navigation) run instantaneously and deterministically.
  if (
    localReply.autoNavigate ||
    localReply.showContactForm ||
    localReply.showEstimator ||
    remoteChatStatus === 'unconfigured'
  ) {
    return localReply;
  }

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 10000);
    const res = await fetch('/api/chat', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: query,
        history: (ctx.history ?? []).slice(-8),
        context: {
          page: ctx.currentPage,
          itemId: ctx.currentItemId,
        },
      }),
      signal: controller.signal,
    });
    window.clearTimeout(timer);

    if (!res.ok) {
      if (res.status === 404 || res.status === 405 || res.status === 503) {
        remoteChatStatus = 'unconfigured';
      }
      return localReply;
    }

    const data = (await res.json().catch(() => ({}))) as RemoteChatApiResponse;
    if (!data.configured || typeof data.reply !== 'string' || !data.reply.trim()) {
      remoteChatStatus = 'unconfigured';
      return localReply;
    }

    remoteChatStatus = 'available';
    return {
      source: 'ai',
      text: data.reply.trim(),
      cards: localReply.cards,
      actions: localReply.actions,
      suggestions: localReply.suggestions,
    };
  } catch {
    return localReply;
  }
}

export function resetRemoteChatStatusForTest(): void {
  remoteChatStatus = 'unknown';
}
