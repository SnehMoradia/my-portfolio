import projectPortfolioImg from '../assets/project-portfolio.png';
import projectSwiperPluginImg from '../assets/project-swiper-plugin.svg';
import projectHexcolorImg from '../assets/project-hexcolor.svg';
import projectClipPathImg from '../assets/project-clip-path.svg';
import projectPercentUtilsImg from '../assets/project-percent-utils.svg';
import projectChatboxImg from '../assets/project-chatbox.svg';
import projectMediafusionImg from '../assets/project-mediafusion.svg';
import projectGameImg from '../assets/project-game.svg';
import projectCarRentalImg from '../assets/project-car-rental.svg';
import projectTravelImg from '../assets/project-travel.svg';
import projectQuizImg from '../assets/project-quiz.svg';
import skyBgImg from '../assets/sky-bg.jpg';
import wavesBgImg from '../assets/waves-bg.jpg';
import techStackIconsImg from '../assets/tech-stack-icons.png';
import socialInstagramIcon from '../assets/social-instagram.svg';
import socialYoutubeIcon from '../assets/social-youtube.svg';
import socialBehanceIcon from '../assets/social-behance.svg';
import socialLinkedinIcon from '../assets/social-linkedin.svg';
import socialGithubIcon from '../assets/social-github.svg';
import skill01Js from '../assets/skills/skill-01.png';
import skill02Html from '../assets/skills/skill-02.png';
import skill03Node from '../assets/skills/skill-03.png';
import skill04Css from '../assets/skills/skill-04.png';
import skill05Tailwind from '../assets/skills/skill-05.png';
import skill06Cpp from '../assets/skills/skill-06.png';
import skill07Premiere from '../assets/skills/skill-07.png';
import skill08React from '../assets/skills/skill-08.png';
import skill09Figma from '../assets/skills/skill-09.png';
import skill10Mui from '../assets/skills/skill-10.png';
import skill11Qt from '../assets/skills/skill-11.png';
import skill12Photoshop from '../assets/skills/skill-12.png';
import skill13Illustrator from '../assets/skills/skill-13.png';
import skill14AfterEffects from '../assets/skills/skill-14.png';

export type NavItemId = 'home' | 'about' | 'projects' | 'blog' | 'contact';
export type PageId =
  | 'home'
  | 'about'
  | 'projects'
  | 'project-detail'
  | 'blog'
  | 'blog-detail'
  | 'contact'
  | 'admin';

export interface ProjectFeature {
  title: string;
  description: string;
}

export interface BlogSection {
  heading: string;
  paragraphs: string[];
}

export interface BlogPostItem {
  id: string;
  title: string;
  category: string;
  publishedAt: string;
  readTime: string;
  excerpt: string;
  bannerBgSrc: string;
  hueTintColor: string;
  tags: string[];
  sections: BlogSection[];
}

export interface NavItem {
  id: NavItemId;
  label: string;
  href: string;
}

export type ProjectBannerVariant =
  | 'portfolio'
  | 'swiper'
  | 'hexcolor'
  | 'weather'
  | 'cred'
  | 'auth'
  | 'todo'
  | 'qr'
  | 'playlist';

export interface ProjectItem {
  id: string;
  title: string;
  category: string;
  description: string;
  detailDescription: string;
  mainFeatures: ProjectFeature[];
  githubUrl: string;
  demoUrl?: string;
  thumbnailSrc?: string;
  thumbnailAlt: string;
  bannerBgSrc: string;
  bannerVariant: ProjectBannerVariant;
  hueTintColor?: string;
  techStackSrc: string;
  techStackAlt: string;
  technologies: string[];
  highlights: string[];
}

export interface SocialLinkItem {
  id: string;
  name: string;
  href: string;
  iconSrc: string;
  width: number;
  height: number;
}

export interface SkillIconItem {
  id: string;
  name: string;
  iconSrc: string;
}

export interface MediaOverlayLink {
  id: string;
  name: string;
  href: string;
  leftPercent: number;
  widthPercent: number;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home', href: '#home' },
  { id: 'about', label: 'About', href: '#about' },
  { id: 'projects', label: 'projects', href: '#projects' },
  { id: 'blog', label: 'Blog', href: '#blog' },
  { id: 'contact', label: 'Contact', href: '#contact' },
];

export const LINKEDIN_URL =
  'https://www.linkedin.com/in/sneh-moradia-40a962268/?lipi=urn%3Ali%3Apage%3Ad_flagship3_profile_view_base_contact_details%3BE2YcQdtPT7WPg2UeZVDVew%3D%3D';
export const GITHUB_URL = 'https://github.com/SnehMoradia';
export const CONTACT_EMAIL = 'snehmoradia123@gmail.com';

export const BANNER_BACKGROUNDS = {
  sky: skyBgImg,
  waves: wavesBgImg,
} as const;

export const DEFAULT_TECH_STACK_SRC = techStackIconsImg;

export const THUMBNAIL_PRESETS = [
  { id: 'swiper', label: 'Tailwind Swiper Plugin', src: projectSwiperPluginImg },
  { id: 'clip-path', label: 'Tailwind Clip-Path Utils', src: projectClipPathImg },
  { id: 'hexcolor', label: 'Tailwind Hexcolor', src: projectHexcolorImg },
  { id: 'percent', label: 'Tailwind Percent Utils', src: projectPercentUtilsImg },
  { id: 'chatbox', label: 'ChatBox App', src: projectChatboxImg },
  { id: 'mediafusion', label: 'MediaFusion Downloader', src: projectMediafusionImg },
  { id: 'portfolio', label: 'Mysite Portfolio', src: projectPortfolioImg },
  { id: 'game', label: 'Game Monorepo', src: projectGameImg },
  { id: 'car-rental', label: 'Car Rental Website', src: projectCarRentalImg },
  { id: 'travel', label: 'Travel Website', src: projectTravelImg },
  { id: 'quiz', label: 'Quiz App', src: projectQuizImg },
] as const;

export const ABOUT_COPY =
  "Hi there! I'm Sneh Moradia, a Frontend Developer and UI Architect based in Ahmedabad, India. At Acquaint Softtech, I craft responsive, high-performance interfaces with React, TypeScript, Tailwind CSS, JavaScript, GSAP, PHP, and WordPress. I also build open-source Tailwind CSS plugins like tailwindcss-swiper-slider and tailwindcss-hexcolor, combining clean design systems with sharp engineering. Let's connect and bring your digital visions to life.";

export const ABOUT_SKILLS = [
  'React',
  'TypeScript',
  'Tailwind CSS',
  'JavaScript',
  'HTML5',
  'CSS3',
  'GSAP',
  'Node.js',
  'PHP',
  'WordPress',
  'Figma',
  'UI Architecture',
];

export const ABOUT_PAGE_SKILLS: SkillIconItem[] = [
  { id: 'js', name: 'JavaScript', iconSrc: skill01Js },
  { id: 'html5', name: 'HTML5', iconSrc: skill02Html },
  { id: 'nodejs', name: 'Node.js', iconSrc: skill03Node },
  { id: 'css3', name: 'CSS3', iconSrc: skill04Css },
  { id: 'tailwind', name: 'Tailwind CSS', iconSrc: skill05Tailwind },
  { id: 'cpp', name: 'C++', iconSrc: skill06Cpp },
  { id: 'premiere', name: 'Adobe Premiere Pro', iconSrc: skill07Premiere },
  { id: 'react', name: 'React', iconSrc: skill08React },
  { id: 'figma', name: 'Figma', iconSrc: skill09Figma },
  { id: 'mui', name: 'Material UI', iconSrc: skill10Mui },
  { id: 'qt', name: 'Qt / QML', iconSrc: skill11Qt },
  { id: 'photoshop', name: 'Adobe Photoshop', iconSrc: skill12Photoshop },
  { id: 'illustrator', name: 'Adobe Illustrator', iconSrc: skill13Illustrator },
  { id: 'after-effects', name: 'Adobe After Effects', iconSrc: skill14AfterEffects },
];

export const ABOUT_MEDIA_LINKS: MediaOverlayLink[] = [
  {
    id: 'instagram',
    name: 'Instagram',
    href: 'https://www.instagram.com',
    leftPercent: 0,
    widthPercent: 13.52,
  },
  {
    id: 'youtube',
    name: 'YouTube',
    href: 'https://www.youtube.com',
    leftPercent: 19,
    widthPercent: 17.61,
  },
  {
    id: 'behance',
    name: 'Behance',
    href: 'https://www.behance.net',
    leftPercent: 42.1,
    widthPercent: 18.67,
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    href: LINKEDIN_URL,
    leftPercent: 66.26,
    widthPercent: 12.78,
  },
  {
    id: 'github',
    name: 'GitHub',
    href: GITHUB_URL,
    leftPercent: 84.53,
    widthPercent: 15.47,
  },
];

export const RESUME_SUMMARY_TEXT = `SNEH MORADIA
Frontend Developer & UI Architect
Software Engineer — Acquaint Softtech · Ahmedabad, Gujarat, India

PROFILE
LinkedIn: ${LINKEDIN_URL}
GitHub: ${GITHUB_URL}

SUMMARY
Frontend Developer and UI Architect specializing in React, TypeScript, Tailwind CSS, GSAP animations, and modern full-stack web delivery. Experienced building production client applications, component architectures, WordPress/PHP integrations, and open-source Tailwind CSS plugins.

FEATURED OPEN-SOURCE & PROJECTS
- tailwindcss-swiper-slider: Declarative, zero-JS configuration Tailwind CSS plugin for Swiper.js supporting responsive breakpoints, custom themes, and 3D slide transitions.
- tailwindcss-clip-path-utils: Tailwind CSS v3 & v4 plugin for circle, ellipse, polygon, and inset clip-path utilities with an interactive visual generator.
- tailwindcss-hexcolor & tailwindcss-percent-utils: Tailwind CSS v3 & v4 utility plugins eliminating square-bracket syntax for colors and percentage sizing.
- ChatBox, MediaFusion & Mysite: Real-time TypeScript chat platform, Python media downloader web app, and React + Vite portfolio.

TECHNICAL & DESIGN SKILLS
React, TypeScript, Tailwind CSS, JavaScript, HTML5, CSS3, GSAP, Node.js, Express, PHP, WordPress, Material UI, Figma, UI Architecture.
`;

export const ALL_PROJECTS: ProjectItem[] = [
  {
    id: 'tailwindcss-swiper-slider',
    title: 'Tailwind Swiper Slider',
    category: 'Tailwind Plugin',
    description:
      'A declarative, zero-JS configuration Tailwind CSS plugin for Swiper.js enabling responsive, animated touch sliders directly via utility classes.',
    detailDescription:
      'Built and published tailwindcss-swiper-slider as an open-source Tailwind CSS plugin for Swiper.js. Developers can configure responsive breakpoints, slide gaps, color themes, and 3D transition effects (fade, coverflow, cards, cube) cleanly through Tailwind classes across HTML/Vite, React, Next.js, and Vue.',
    mainFeatures: [
      {
        title: 'Zero-JS Declarative Configuration:',
        description:
          'Configure slide layouts, responsive breakpoints, navigation, and pagination directly on markup using Tailwind utility classes.',
      },
      {
        title: 'Themeable 3D Effects & Framework Support:',
        description:
          'Includes built-in color theming and fade, coverflow, cards, and cube transitions compatible with React, Next.js, Vue, and Vite.',
      },
    ],
    githubUrl: 'https://github.com/SnehMoradia/tailwindcss-swiper-slider',
    demoUrl: 'https://tailwindcss-slider.vercel.app',
    thumbnailSrc: projectSwiperPluginImg,
    thumbnailAlt: 'Tailwind Swiper Slider plugin utility preview',
    bannerBgSrc: skyBgImg,
    bannerVariant: 'swiper',
    hueTintColor: '#d5ff3f',
    techStackSrc: techStackIconsImg,
    techStackAlt: 'Tailwind CSS, TypeScript, and JavaScript icons',
    technologies: ['Tailwind CSS', 'TypeScript', 'Swiper.js', 'npm'],
    highlights: [
      'Eliminates boilerplate Swiper initialization objects with declarative utility syntax.',
      'Supports responsive breakpoints, custom themes, and 3D transition effects out of the box.',
    ],
  },
  {
    id: 'tailwindcss-clip-path-utils',
    title: 'Tailwind Clip-Path Utils',
    category: 'Tailwind Plugin',
    description:
      'Tailwind CSS v3 & v4 plugin providing intuitive clip-path utilities for circles, ellipses, polygons, and insets with an interactive generator.',
    detailDescription:
      'Open-source Tailwind CSS plugin for Tailwind v3 and v4 that adds zero-configuration clip-path utilities for geometric polygons, circles, ellipses, and inset shapes, bundled with an interactive visual clip-path generator CLI and live web playground.',
    mainFeatures: [
      {
        title: 'Zero-Config Shape Utilities:',
        description:
          'Ready-to-use Tailwind classes for circles, ellipses, custom polygons, and inset masks across Tailwind v3 and v4.',
      },
      {
        title: 'Interactive Visual Generator:',
        description:
          'Ships with a live visual generator (`clip-path-generator`) and Vercel playground for crafting and copying custom shapes in seconds.',
      },
    ],
    githubUrl: 'https://github.com/SnehMoradia/tailwindcss-clip-path-utils',
    demoUrl: 'https://tailwindcss-clip-path-utils.vercel.app',
    thumbnailSrc: projectClipPathImg,
    thumbnailAlt: 'Tailwind Clip-Path Utils geometric shape preview',
    bannerBgSrc: skyBgImg,
    bannerVariant: 'cred',
    hueTintColor: '#00a398',
    techStackSrc: techStackIconsImg,
    techStackAlt: 'Tailwind CSS, JavaScript, and CSS3 icons',
    technologies: ['Tailwind CSS', 'JavaScript', 'CSS3', 'npm'],
    highlights: [
      'Supports both Tailwind CSS v3 and v4 with zero manual config.',
      'Includes an interactive visual clip-path generator hosted on Vercel.',
    ],
  },
  {
    id: 'tailwindcss-hexcolor',
    title: 'Tailwind Hexcolor',
    category: 'Tailwind Plugin',
    description:
      'Tailwind CSS v3 & v4 plugin that writes arbitrary color utilities (HEX, RGB, RGBA, HSL, HSLA, and color-mix()) without square bracket syntax.',
    detailDescription:
      'Published tailwindcss-hexcolor to streamline custom color utilities inside Tailwind CSS workflows. Write classes like bg-fff, text-000, or border-ff0000 alongside RGB, HSL, and CSS color-mix() support without repetitive bracket syntax.',
    mainFeatures: [
      {
        title: 'Bracket-Free Color Utilities:',
        description:
          'Supports HEX, RGB, RGBA, HSL, HSLA, and CSS color-mix() tokens directly in class names without square brackets.',
      },
      {
        title: 'Tailwind v3 & v4 Compatibility:',
        description:
          'Works seamlessly with backgrounds, text, borders, gradients, and Tailwind opacity modifiers.',
      },
    ],
    githubUrl: 'https://github.com/SnehMoradia/tailwindcss-hexcolor',
    thumbnailSrc: projectHexcolorImg,
    thumbnailAlt: 'Tailwind Hexcolor palette utility preview',
    bannerBgSrc: wavesBgImg,
    bannerVariant: 'hexcolor',
    hueTintColor: '#00a398',
    techStackSrc: techStackIconsImg,
    techStackAlt: 'Tailwind CSS, JavaScript, and CSS3 icons',
    technologies: ['Tailwind CSS', 'JavaScript', 'CSS3', 'npm'],
    highlights: [
      'Supports HEX, RGB, RGBA, HSL, HSLA, and CSS color-mix() without bracket syntax.',
      'Compatible with Tailwind CSS v3 & v4 variants and gradient utilities.',
    ],
  },
  {
    id: 'tailwindcss-percent-utils',
    title: 'Tailwind Percent Utils',
    category: 'Tailwind Plugin',
    description:
      'Tailwind CSS v3 & v4 plugin adding intuitive percentage utilities for sizing, spacing, positioning, and flex layouts without bracket syntax.',
    detailDescription:
      'Built and published tailwindcss-percent-utils to provide an ergonomic built-in percentage scale for width, height, spacing, positioning, and flex basis classes in Tailwind CSS v3 and v4 without writing arbitrary square-bracket values.',
    mainFeatures: [
      {
        title: 'Built-In Percentage Scale:',
        description:
          'Clean percentage utilities for sizing, margin/padding spacing, inset positioning, and flex-basis layouts.',
      },
      {
        title: 'Zero-Config v3 & v4 Support:',
        description:
          'Drop-in plugin that eliminates repetitive `[xx%]` arbitrary syntax across responsive layouts.',
      },
    ],
    githubUrl: 'https://github.com/SnehMoradia/tailwindcss-percent-utils',
    thumbnailSrc: projectPercentUtilsImg,
    thumbnailAlt: 'Tailwind Percent Utils layout utility preview',
    bannerBgSrc: skyBgImg,
    bannerVariant: 'qr',
    hueTintColor: '#0047ff',
    techStackSrc: techStackIconsImg,
    techStackAlt: 'Tailwind CSS, JavaScript, and CSS3 icons',
    technologies: ['Tailwind CSS', 'JavaScript', 'CSS3', 'npm'],
    highlights: [
      'Adds percentage sizing, spacing, positioning, and flex utilities without bracket syntax.',
      'Published on npm with full Tailwind CSS v3 & v4 support.',
    ],
  },
  {
    id: 'chatbox',
    title: 'ChatBox',
    category: 'Full Stack',
    description:
      'Modern, responsive real-time chatting platform inspired by Microsoft Teams (`teams-chat-app`), structured with TypeScript client and server apps.',
    detailDescription:
      'A full-stack real-time team messaging platform (`teams-chat-app`) inspired by Microsoft Teams, engineered in TypeScript with separate `client/` and `server/` workspaces running concurrently for live channel messaging and responsive collaboration.',
    mainFeatures: [
      {
        title: 'Client & Server Monorepo:',
        description:
          'Organized into dedicated client and server TypeScript packages for clean separation of UI state and real-time messaging APIs.',
      },
      {
        title: 'Responsive Teams-Style Interface:',
        description:
          'Channel navigation, real-time message threads, and clean desktop/mobile ergonomics inspired by Microsoft Teams.',
      },
    ],
    githubUrl: 'https://github.com/SnehMoradia/chatbox',
    thumbnailSrc: projectChatboxImg,
    thumbnailAlt: 'ChatBox real-time team messaging interface preview',
    bannerBgSrc: wavesBgImg,
    bannerVariant: 'auth',
    hueTintColor: 'rgba(0, 59, 55, 0.72)',
    techStackSrc: techStackIconsImg,
    techStackAlt: 'TypeScript, React, and Node.js icons',
    technologies: ['TypeScript', 'React', 'Node.js', 'Real-Time Chat'],
    highlights: [
      'Split client/server TypeScript architecture running cleanly in development and production.',
      'Responsive Microsoft Teams-inspired channel and chat interface.',
    ],
  },
  {
    id: 'mediafusion',
    title: 'MediaFusion',
    category: 'Full Stack',
    description:
      'Universal media & playlist downloader web app built in Python for downloading videos, reels, stories, audio tracks, and full playlists.',
    detailDescription:
      'MediaFusion is a fast, responsive Python web application (`app.py` + `downloader.py`) for downloading YouTube playlists, single videos, reels, stories, podcasts, and best-quality MP3/audio tracks with direct browser streaming and local folder saves.',
    mainFeatures: [
      {
        title: 'Multi-Format & Playlist Downloads:',
        description:
          'Supports YouTube playlists, individual videos, reels, stories, podcasts, and best-quality MP3 audio extraction.',
      },
      {
        title: 'Direct Browser Streaming & Local Save:',
        description:
          'Streams media directly in the browser or saves downloads cleanly into local folders via a responsive web UI.',
      },
    ],
    githubUrl: 'https://github.com/SnehMoradia/mediafusion',
    thumbnailSrc: projectMediafusionImg,
    thumbnailAlt: 'MediaFusion universal media downloader interface preview',
    bannerBgSrc: wavesBgImg,
    bannerVariant: 'weather',
    techStackSrc: techStackIconsImg,
    techStackAlt: 'Python, HTML, CSS, and Web UI icons',
    technologies: ['Python', 'HTML5', 'CSS3', 'JavaScript'],
    highlights: [
      'Handles single videos, full YouTube playlists, reels, and MP3 audio extraction in one web UI.',
      'Supports direct browser streaming and authenticated media downloads.',
    ],
  },
  {
    id: 'mysite',
    title: 'Mysite Portfolio',
    category: 'Frontend',
    description:
      'Personal React + Vite portfolio (`react-portfolio`) built with Tailwind CSS v4 and Framer Motion, showcasing UI architecture and projects.',
    detailDescription:
      'Interactive React, Vite, and Tailwind CSS v4 portfolio (`Mysite`) featuring Framer Motion transitions, custom Humane display typography, project showcase pages, blog reader, contact workflow, and authenticated admin CMS.',
    mainFeatures: [
      {
        title: 'Tailwind v4 & Framer Motion:',
        description:
          'Combines semantic @theme design tokens with fluid Humane typography and smooth motion choreography.',
      },
      {
        title: 'Authenticated Backend CMS:',
        description:
          'Includes a password-protected Admin Panel backed by a Node.js API for managing blogs and updating projects across browsers.',
      },
    ],
    githubUrl: 'https://github.com/SnehMoradia/Mysite',
    thumbnailSrc: projectPortfolioImg,
    thumbnailAlt: 'Mysite React portfolio website preview',
    bannerBgSrc: skyBgImg,
    bannerVariant: 'portfolio',
    hueTintColor: '#d5ff3f',
    techStackSrc: techStackIconsImg,
    techStackAlt: 'React, Tailwind CSS, JavaScript, and Vite icons',
    technologies: ['React', 'Tailwind CSS', 'Vite', 'Framer Motion'],
    highlights: [
      'Built with React, Vite, Tailwind CSS v4, and Framer Motion.',
      'Features custom editorial display typography and multi-page navigation.',
    ],
  },
  {
    id: 'game',
    title: 'Game Workspace',
    category: 'TypeScript',
    description:
      'Structured pnpm + TypeScript monorepo workspace hosting interactive game artifacts, shared libraries, and build scripts.',
    detailDescription:
      'A pnpm-managed TypeScript monorepo (`game`) organizing modular game artifacts, shared library packages (`lib/`), asset pipelines, and strict typechecked builds across workspace packages.',
    mainFeatures: [
      {
        title: 'pnpm Monorepo Architecture:',
        description:
          'Coordinates shared game libraries, artifacts, and automation scripts under strict workspace typechecking.',
      },
      {
        title: 'Type-Safe Game Modules:',
        description:
          'Written in TypeScript with centralized tsconfig presets for modular package reuse.',
      },
    ],
    githubUrl: 'https://github.com/SnehMoradia/game',
    thumbnailSrc: projectGameImg,
    thumbnailAlt: 'Game TypeScript monorepo preview',
    bannerBgSrc: skyBgImg,
    bannerVariant: 'playlist',
    hueTintColor: '#1db954',
    techStackSrc: techStackIconsImg,
    techStackAlt: 'TypeScript, pnpm, and Node.js icons',
    technologies: ['TypeScript', 'pnpm', 'Monorepo'],
    highlights: [
      'Multi-package pnpm workspace with shared TypeScript libraries and artifacts.',
      'Strict workspace-wide typechecking and unified build orchestration.',
    ],
  },
  {
    id: 'car-rental-website',
    title: 'Car Rental Website',
    category: 'Frontend',
    description:
      'Responsive car rental showcase website built with HTML and Tailwind CSS featuring vehicle listings and a live GitHub Pages deployment.',
    detailDescription:
      'A clean, responsive car rental landing and vehicle showcase website (`Car_RentalWebsite`) built using HTML and Tailwind CSS v3 with clip-path layout styling and deployed live on GitHub Pages.',
    mainFeatures: [
      {
        title: 'Tailwind CSS Fleet Cards:',
        description:
          'Clean vehicle showcase cards styled with Tailwind CSS utility classes and clip-path accents.',
      },
      {
        title: 'Live GitHub Pages Demo:',
        description:
          'Responsive desktop and mobile layout deployed directly via GitHub Pages.',
      },
    ],
    githubUrl: 'https://github.com/SnehMoradia/Car_RentalWebsite',
    demoUrl: 'https://snehmoradia.github.io/Car_RentalWebsite/src/home.html',
    thumbnailSrc: projectCarRentalImg,
    thumbnailAlt: 'Car Rental Website preview',
    bannerBgSrc: skyBgImg,
    bannerVariant: 'cred',
    hueTintColor: '#ff5c00',
    techStackSrc: techStackIconsImg,
    techStackAlt: 'HTML5 and Tailwind CSS icons',
    technologies: ['HTML5', 'Tailwind CSS', 'CSS3'],
    highlights: [
      'Built responsive vehicle showcase layout using Tailwind CSS and clip-path styling.',
      'Deployed live on GitHub Pages.',
    ],
  },
  {
    id: 'travel-website',
    title: 'Travel Website',
    category: 'Frontend',
    description:
      'Destination showcase and travel landing website crafted with HTML, CSS, and JavaScript, hosted live on GitHub Pages.',
    detailDescription:
      'An editorial travel showcase website (`TravelWebsite`) built with HTML, CSS, and JavaScript, highlighting destinations and interactive travel sections with a live GitHub Pages deployment.',
    mainFeatures: [
      {
        title: 'Custom Destination Layouts:',
        description:
          'Responsive multi-section layout crafted with pure CSS styling and interactive JavaScript navigation.',
      },
      {
        title: 'Live GitHub Pages Hosting:',
        description:
          'Deployed and accessible directly online via GitHub Pages.',
      },
    ],
    githubUrl: 'https://github.com/SnehMoradia/TravelWebsite',
    demoUrl: 'https://snehmoradia.github.io/TravelWebsite/',
    thumbnailSrc: projectTravelImg,
    thumbnailAlt: 'Travel Website preview',
    bannerBgSrc: wavesBgImg,
    bannerVariant: 'weather',
    techStackSrc: techStackIconsImg,
    techStackAlt: 'HTML5, CSS3, and JavaScript icons',
    technologies: ['HTML5', 'CSS3', 'JavaScript'],
    highlights: [
      'Designed responsive destination cards and landing sections from scratch.',
      'Published live via GitHub Pages.',
    ],
  },
  {
    id: 'quiz-app',
    title: 'Quiz App',
    category: 'Frontend',
    description:
      'Interactive quiz web application built with HTML, CSS, and JavaScript featuring real-time question progression and score tracking.',
    detailDescription:
      'Interactive browser quiz application (`QuizAPP`) built with HTML, CSS, and vanilla JavaScript, managing question state, answer selection, and instant score evaluation with a live GitHub Pages demo.',
    mainFeatures: [
      {
        title: 'Interactive Question Flow:',
        description:
          'Tracks question progression, validates selected answers, and calculates scores dynamically in JavaScript.',
      },
      {
        title: 'Lightweight Zero-Dependency UI:',
        description:
          'Fast, responsive interface built cleanly with semantic HTML, CSS, and vanilla JS.',
      },
    ],
    githubUrl: 'https://github.com/SnehMoradia/QuizAPP',
    demoUrl: 'https://snehmoradia.github.io/QuizAPP/',
    thumbnailSrc: projectQuizImg,
    thumbnailAlt: 'Quiz App interactive question interface preview',
    bannerBgSrc: skyBgImg,
    bannerVariant: 'portfolio',
    hueTintColor: '#d5ff3f',
    techStackSrc: techStackIconsImg,
    techStackAlt: 'HTML5, CSS3, and JavaScript icons',
    technologies: ['JavaScript', 'HTML5', 'CSS3'],
    highlights: [
      'Implements dynamic question state, answer validation, and score summary in vanilla JS.',
      'Deployed live on GitHub Pages.',
    ],
  },
];

export const PROJECTS: ProjectItem[] = ALL_PROJECTS.slice(0, 3);

export const CONTACT_SOCIALS: SocialLinkItem[] = [
  {
    id: 'instagram',
    name: 'Instagram',
    href: 'https://www.instagram.com',
    iconSrc: socialInstagramIcon,
    width: 37.91,
    height: 37.91,
  },
  {
    id: 'youtube',
    name: 'YouTube',
    href: 'https://www.youtube.com',
    iconSrc: socialYoutubeIcon,
    width: 47.033,
    height: 47.033,
  },
  {
    id: 'behance',
    name: 'Behance',
    href: 'https://www.behance.net',
    iconSrc: socialBehanceIcon,
    width: 46,
    height: 24,
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    href: LINKEDIN_URL,
    iconSrc: socialLinkedinIcon,
    width: 26.379,
    height: 25.208,
  },
  {
    id: 'github',
    name: 'GitHub',
    href: GITHUB_URL,
    iconSrc: socialGithubIcon,
    width: 41.674,
    height: 41.674,
  },
];

export const BLOG_POSTS: BlogPostItem[] = [
  {
    id: 'building-zero-js-tailwind-swiper-plugin',
    title: 'Building a Zero-JS Tailwind Plugin for Swiper.js',
    category: 'Tailwind CSS',
    publishedAt: 'Nov 18, 2024',
    readTime: '6 min read',
    excerpt:
      'How tailwindcss-swiper-slider turns complex carousel configuration objects into declarative Tailwind utility classes across React, Vue, and Vite.',
    bannerBgSrc: skyBgImg,
    hueTintColor: '#d5ff3f',
    tags: ['Tailwind CSS', 'Swiper.js', 'Open Source'],
    sections: [
      {
        heading: 'Why Utility-First Sliders Matter',
        paragraphs: [
          'Most carousel implementations require duplicating layout breakpoints in both CSS and JavaScript option objects. By driving Swiper configuration through declarative Tailwind utilities, spacing, slide counts, and themes live right next to the markup.',
          'tailwindcss-swiper-slider keeps the bundle lightweight while supporting responsive grids, custom color themes, and 3D transition modes like coverflow, cards, and cube.',
        ],
      },
      {
        heading: 'Designing Framework-Agnostic Ergonomics',
        paragraphs: [
          'Whether an application runs on plain HTML with Vite, React, Next.js, or Vue, keeping the plugin contract purely HTML-and-class driven makes adoption effortless across teams.',
        ],
      },
    ],
  },
  {
    id: 'extending-tailwind-with-hexcolor-utilities',
    title: 'Extending Tailwind CSS with Hexcolor Utilities',
    category: 'Tailwind CSS',
    publishedAt: 'Oct 29, 2024',
    readTime: '4 min read',
    excerpt:
      'Streamlining custom hex color generation, opacity modifiers, and rapid theme prototyping with tailwindcss-hexcolor.',
    bannerBgSrc: wavesBgImg,
    hueTintColor: '#00a398',
    tags: ['Tailwind CSS', 'Design Tokens', 'Plugin Dev'],
    sections: [
      {
        heading: 'Bridging Brand Specs and Utility Classes',
        paragraphs: [
          'During rapid prototyping and agency builds, teams frequently work directly with exact hex palettes before locking every shade into a long-term token scale.',
          'tailwindcss-hexcolor makes hex-driven utilities feel native while preserving Tailwind modifiers like hover, focus, and alpha opacity.',
        ],
      },
      {
        heading: 'Keeping CSS Output Predictable',
        paragraphs: [
          'Because Tailwind generates only the classes actually referenced in source templates, utility-based color helpers keep production stylesheets compact with zero unused CSS overhead.',
        ],
      },
    ],
  },
  {
    id: 'designing-high-contrast-portfolios',
    title: 'Designing High-Contrast Editorial Portfolios',
    category: 'UI/UX Design',
    publishedAt: 'Oct 08, 2024',
    readTime: '5 min read',
    excerpt:
      'Pairing condensed display typography with dark slate surfaces and a restrained neon-green accent to create unmistakable visual hierarchy.',
    bannerBgSrc: skyBgImg,
    hueTintColor: '#0047ff',
    tags: ['UI/UX', 'Typography', 'Figma'],
    sections: [
      {
        heading: 'Why Contrast Beats Visual Noise',
        paragraphs: [
          'Strong typography paired with one disciplined accent color creates far stronger recall than competing gradients. Pairing condensed display headings with General Sans and Nunito body copy lets each section breathe while keeping attention on outcomes.',
        ],
      },
      {
        heading: 'Designing Stepped Dark Surfaces',
        paragraphs: [
          'Stepping between #131313 for the canvas, #161b22 for cards, and #242938 for interactive pills gives cards natural elevation while reserving #d5ff3f for primary actions and category markers.',
        ],
      },
    ],
  },
  {
    id: 'choreographing-ui-motion-with-gsap',
    title: 'Choreographing Smooth UI Motion with React & GSAP',
    category: 'Frontend',
    publishedAt: 'Sep 21, 2024',
    readTime: '5 min read',
    excerpt:
      'Structuring timeline-driven scroll animations and GPU-friendly transforms without sacrificing React component cleanliness or accessibility.',
    bannerBgSrc: wavesBgImg,
    hueTintColor: '#1db954',
    tags: ['React', 'GSAP', 'Performance'],
    sections: [
      {
        heading: 'Animating Composited Properties First',
        paragraphs: [
          'Keeping animations centered on transform and opacity avoids layout thrashing and maintains 60fps smoothness across mid-range mobile devices.',
        ],
      },
      {
        heading: 'Respecting User Motion Preferences',
        paragraphs: [
          'Every motion system should pair GSAP timelines or CSS keyframe marquees with prefers-reduced-motion guards so the interface stays comfortable for every visitor.',
        ],
      },
    ],
  },
  {
    id: 'translating-figma-systems-to-tailwind',
    title: 'From Figma Tokens to Tailwind v4 Architecture',
    category: 'Frontend',
    publishedAt: 'Aug 14, 2024',
    readTime: '4 min read',
    excerpt:
      'Mapping design system colors, optical font settings, marquee keyframes, and layout breakpoints cleanly into Tailwind CSS v4 @theme rules.',
    bannerBgSrc: skyBgImg,
    hueTintColor: '#ff5c00',
    tags: ['Tailwind v4', 'TypeScript', 'Design Systems'],
    sections: [
      {
        heading: 'Keeping Design Tokens Semantic',
        paragraphs: [
          'Translating Figma variables directly into @theme custom properties keeps utility classes readable across components—text-neon-green and bg-black-blue communicate intent far better than raw hex strings.',
        ],
      },
      {
        heading: 'Composing Reusable Component Primitives',
        paragraphs: [
          'Shared wrappers like modal panels, subpage headers, and card grids prevent class drift across pages while keeping individual layouts completely flexible.',
        ],
      },
    ],
  },
  {
    id: 'dark-mode-ergonomics-beyond-pure-black',
    title: 'Dark-Mode Ergonomics Beyond Pure Black',
    category: 'UI Engineering',
    publishedAt: 'Jul 30, 2024',
    readTime: '4 min read',
    excerpt:
      'Crafting comfortable dark interfaces with readable muted text, crisp keyboard focus rings, and resilient multi-line card layouts.',
    bannerBgSrc: wavesBgImg,
    hueTintColor: '#7c3aed',
    tags: ['Accessibility', 'Dark Mode', 'UI Engineering'],
    sections: [
      {
        heading: 'Focus Rings & Keyboard Flow',
        paragraphs: [
          'High-contrast focus outlines in #d5ff3f make keyboard navigation unmistakable across cards, tabs, and forms without altering mouse hover polish.',
        ],
      },
      {
        heading: 'Testing Real Content Lengths',
        paragraphs: [
          'Titles, excerpts, and project tags rarely match idealized mockup lengths. Designing cards with flex-1 content bodies and aligned footers keeps grid rows balanced across breakpoints.',
        ],
      },
    ],
  },
];
