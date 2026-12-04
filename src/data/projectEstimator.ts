export type ProjectTypeId =
  | 'landing'
  | 'website'
  | 'wordpress'
  | 'webapp'
  | 'fullstack'
  | 'design-system';

export type ProjectScaleId = 'compact' | 'standard' | 'large';
export type ProjectPaceId = 'standard' | 'priority';
export type EstimateCurrency = 'USD' | 'INR';

export type ProjectAddonId =
  | 'figma'
  | 'animations'
  | 'cms_auth'
  | 'backend_api'
  | 'payments'
  | 'ai_chatbot'
  | 'seo_analytics';

export interface ProjectEstimateInput {
  projectType: ProjectTypeId;
  scale: ProjectScaleId;
  addons: ProjectAddonId[];
  pace: ProjectPaceId;
  currency: EstimateCurrency;
  detectedPageCount?: number;
}

export interface ProjectTypeSpec {
  id: ProjectTypeId;
  label: string;
  shortLabel: string;
  description: string;
  minUsd: number;
  maxUsd: number;
  minWeeks: number;
  maxWeeks: number;
  defaultStack: string[];
  milestones: string[];
  keywords: string[];
}

export interface ProjectAddonSpec {
  id: ProjectAddonId;
  label: string;
  shortLabel: string;
  minUsd: number;
  maxUsd: number;
  extraWeeksMin: number;
  extraWeeksMax: number;
  stackTags: string[];
  keywords: string[];
}

export const PROJECT_TYPES: ProjectTypeSpec[] = [
  {
    id: 'landing',
    label: 'Landing Page',
    shortLabel: 'Landing Page',
    description: 'High-conversion single page or microsite with responsive sections and lead capture.',
    minUsd: 400,
    maxUsd: 850,
    minWeeks: 1,
    maxWeeks: 2,
    defaultStack: ['React / HTML5', 'Tailwind CSS', 'TypeScript'],
    milestones: ['Layout & copy alignment', 'Responsive build & form integration', 'Speed & SEO polish'],
    keywords: ['landing page', 'landing', 'one page', 'single page', 'microsite', 'promo site', 'waitlist'],
  },
  {
    id: 'website',
    label: 'Business / Portfolio Site',
    shortLabel: 'Portfolio / Site',
    description: 'Multi-page brand or portfolio website crafted for performance, contrast, and clarity.',
    minUsd: 800,
    maxUsd: 1800,
    minWeeks: 2,
    maxWeeks: 4,
    defaultStack: ['React', 'TypeScript', 'Tailwind CSS', 'Vite'],
    milestones: ['UI architecture & navigation', 'Core pages & interactive cards', 'QA & launch'],
    keywords: ['portfolio', 'company site', 'business website', 'agency site', 'corporate website', 'showcase', 'website', 'site'],
  },
  {
    id: 'wordpress',
    label: 'WordPress / PHP CMS Site',
    shortLabel: 'WordPress / CMS',
    description: 'Custom WordPress theme, PHP integration, and editable content management.',
    minUsd: 700,
    maxUsd: 1600,
    minWeeks: 2,
    maxWeeks: 4,
    defaultStack: ['WordPress', 'PHP', 'Tailwind CSS', 'JavaScript'],
    milestones: ['Theme architecture & custom fields', 'Editable pages & blog setup', 'Security & Core Web Vitals'],
    keywords: ['wordpress', 'wp', 'woocommerce', 'php website', 'blog site', 'elementor', 'cms site'],
  },
  {
    id: 'webapp',
    label: 'React / SaaS Web App',
    shortLabel: 'React / SaaS App',
    description: 'Interactive web application or SaaS dashboard with reusable component architecture.',
    minUsd: 1800,
    maxUsd: 4200,
    minWeeks: 4,
    maxWeeks: 8,
    defaultStack: ['React', 'TypeScript', 'Tailwind CSS', 'REST / GraphQL APIs'],
    milestones: ['Component architecture & routing', 'App state & API workflows', 'Testing & deployment'],
    keywords: ['saas', 'web app', 'webapp', 'dashboard', 'portal', 'react app', 'crm', 'erp', 'admin panel', 'application'],
  },
  {
    id: 'fullstack',
    label: 'Full-Stack / E-Commerce',
    shortLabel: 'Full-Stack / Shop',
    description: 'End-to-end platform combining custom React frontend, backend APIs, database, and admin tools.',
    minUsd: 2500,
    maxUsd: 6000,
    minWeeks: 6,
    maxWeeks: 10,
    defaultStack: ['React', 'TypeScript', 'Node.js / Express', 'Database & Auth'],
    milestones: ['Database & API schema', 'Storefront / app build & admin panel', 'Payment/API QA & launch'],
    keywords: ['ecommerce', 'e-commerce', 'online store', 'shop', 'marketplace', 'full stack', 'fullstack', 'platform', 'booking system'],
  },
  {
    id: 'design-system',
    label: 'UI System / Tailwind Plugin',
    shortLabel: 'UI System / Plugin',
    description: 'Figma token architecture, custom Tailwind CSS plugin, or reusable UI component library.',
    minUsd: 600,
    maxUsd: 1500,
    minWeeks: 1.5,
    maxWeeks: 3,
    defaultStack: ['Figma', 'Tailwind CSS v4', 'TypeScript', 'Storybook / Docs'],
    milestones: ['Token & API audit', 'Component/plugin engineering', 'Documentation & examples'],
    keywords: ['design system', 'component library', 'ui kit', 'tailwind plugin', 'figma to code', 'figma to react', 'redesign'],
  },
];

export const PROJECT_ADDONS: ProjectAddonSpec[] = [
  {
    id: 'figma',
    label: 'Custom Figma UI/UX Design',
    shortLabel: '+ Figma UI',
    minUsd: 250,
    maxUsd: 550,
    extraWeeksMin: 0.5,
    extraWeeksMax: 1,
    stackTags: ['Figma'],
    keywords: ['figma', 'ui/ux', 'ui design', 'ux design', 'wireframe', 'mockup', 'prototype', 'brand design', 'from scratch design'],
  },
  {
    id: 'animations',
    label: 'GSAP / Interactive Motion',
    shortLabel: '+ GSAP Motion',
    minUsd: 200,
    maxUsd: 450,
    extraWeeksMin: 0.5,
    extraWeeksMax: 1,
    stackTags: ['GSAP', 'Framer Motion'],
    keywords: ['gsap', 'animation', 'animations', 'animated', 'motion', 'framer', 'scroll effect', 'interactive', 'parallax'],
  },
  {
    id: 'cms_auth',
    label: 'Auth & Admin CMS',
    shortLabel: '+ CMS / Auth',
    minUsd: 350,
    maxUsd: 800,
    extraWeeksMin: 1,
    extraWeeksMax: 1.5,
    stackTags: ['Auth & Sessions', 'Admin CMS'],
    keywords: ['auth', 'authentication', 'login', 'signup', 'admin', 'cms', 'blog management', 'role', 'roles', 'user accounts'],
  },
  {
    id: 'backend_api',
    label: 'Backend API & Database',
    shortLabel: '+ Backend API',
    minUsd: 450,
    maxUsd: 1100,
    extraWeeksMin: 1,
    extraWeeksMax: 2,
    stackTags: ['Node.js', 'Express / PHP', 'Database'],
    keywords: ['backend', 'api', 'database', 'db', 'postgres', 'mysql', 'mongodb', 'node', 'express', 'server', 'rest api'],
  },
  {
    id: 'payments',
    label: 'Payments / Booking Integration',
    shortLabel: '+ Payments',
    minUsd: 300,
    maxUsd: 700,
    extraWeeksMin: 0.5,
    extraWeeksMax: 1.5,
    stackTags: ['Stripe / Razorpay'],
    keywords: ['payment', 'payments', 'stripe', 'razorpay', 'paypal', 'checkout', 'cart', 'subscription', 'billing', 'booking', 'calendar'],
  },
  {
    id: 'ai_chatbot',
    label: 'AI Chatbot / LLM Integration',
    shortLabel: '+ AI Chatbot',
    minUsd: 350,
    maxUsd: 750,
    extraWeeksMin: 0.5,
    extraWeeksMax: 1,
    stackTags: ['Gemini / OpenAI API'],
    keywords: ['chatbot', 'ai chat', 'ai assistant', 'ai bot', 'openai', 'gemini', 'llm', 'gpt'],
  },
  {
    id: 'seo_analytics',
    label: 'Technical SEO & GA4 Analytics',
    shortLabel: '+ SEO / GA4',
    minUsd: 150,
    maxUsd: 350,
    extraWeeksMin: 0.5,
    extraWeeksMax: 0.5,
    stackTags: ['Technical SEO', 'GA4'],
    keywords: ['seo', 'analytics', 'ga4', 'google analytics', 'sitemap', 'schema', 'multilingual', 'i18n'],
  },
];

export const SCALE_OPTIONS: Array<{
  id: ProjectScaleId;
  label: string;
  shortLabel: string;
  multiplier: number;
  extraWeeksMin: number;
  extraWeeksMax: number;
}> = [
  {
    id: 'compact',
    label: 'Compact (1–4 pages / MVP)',
    shortLabel: '1–4 pages',
    multiplier: 1,
    extraWeeksMin: 0,
    extraWeeksMax: 0,
  },
  {
    id: 'standard',
    label: 'Standard (5–10 pages / screens)',
    shortLabel: '5–10 pages',
    multiplier: 1.3,
    extraWeeksMin: 0.5,
    extraWeeksMax: 1.5,
  },
  {
    id: 'large',
    label: 'Large (10+ pages / multi-module)',
    shortLabel: '10+ pages',
    multiplier: 1.65,
    extraWeeksMin: 1.5,
    extraWeeksMax: 3,
  },
];

const USD_TO_INR_RATE = 85;

function roundNiceUsd(value: number): number {
  return Math.round(value / 50) * 50;
}

function roundNiceInr(value: number): number {
  return Math.round(value / 2500) * 2500;
}

export function formatMoney(amountUsd: number, currency: EstimateCurrency): string {
  if (currency === 'INR') {
    const inr = roundNiceInr(amountUsd * USD_TO_INR_RATE);
    return `₹${inr.toLocaleString('en-IN')}`;
  }
  const usd = roundNiceUsd(amountUsd);
  return `$${usd.toLocaleString('en-US')}`;
}

export function formatBudgetRange(
  minUsd: number,
  maxUsd: number,
  currency: EstimateCurrency,
): string {
  return `${formatMoney(minUsd, currency)} – ${formatMoney(maxUsd, currency)}`;
}

function formatWeeksRange(minW: number, maxW: number): string {
  const low = Math.max(1, Math.round(minW * 2) / 2);
  const high = Math.max(low + 0.5, Math.round(maxW * 2) / 2);
  const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
  return `${fmt(low)}–${fmt(high)} weeks`;
}

export interface CalculatedProjectEstimate {
  input: ProjectEstimateInput;
  typeSpec: ProjectTypeSpec;
  scaleLabel: string;
  selectedAddons: ProjectAddonSpec[];
  minUsd: number;
  maxUsd: number;
  budgetRangeLabel: string;
  timelineLabel: string;
  recommendedStack: string[];
  milestones: string[];
}

export function calculateProjectEstimate(
  input: ProjectEstimateInput,
): CalculatedProjectEstimate {
  const typeSpec =
    PROJECT_TYPES.find((t) => t.id === input.projectType) ?? PROJECT_TYPES[1];
  const scaleSpec =
    SCALE_OPTIONS.find((s) => s.id === input.scale) ?? SCALE_OPTIONS[0];
  const selectedAddons = PROJECT_ADDONS.filter((a) =>
    input.addons.includes(a.id),
  );

  let minUsd = typeSpec.minUsd * scaleSpec.multiplier;
  let maxUsd = typeSpec.maxUsd * scaleSpec.multiplier;
  let minWeeks = typeSpec.minWeeks + scaleSpec.extraWeeksMin;
  let maxWeeks = typeSpec.maxWeeks + scaleSpec.extraWeeksMax;

  for (const addon of selectedAddons) {
    minUsd += addon.minUsd;
    maxUsd += addon.maxUsd;
    minWeeks += addon.extraWeeksMin;
    maxWeeks += addon.extraWeeksMax;
  }

  if (input.pace === 'priority') {
    minUsd *= 1.2;
    maxUsd *= 1.25;
    minWeeks = Math.max(1, minWeeks * 0.7);
    maxWeeks = Math.max(minWeeks + 0.5, maxWeeks * 0.75);
  }

  const stackSet = new Set<string>(typeSpec.defaultStack);
  for (const addon of selectedAddons) {
    for (const tag of addon.stackTags) {
      stackSet.add(tag);
    }
  }

  return {
    input,
    typeSpec,
    scaleLabel: scaleSpec.label,
    selectedAddons,
    minUsd: roundNiceUsd(minUsd),
    maxUsd: roundNiceUsd(maxUsd),
    budgetRangeLabel: formatBudgetRange(minUsd, maxUsd, input.currency),
    timelineLabel: formatWeeksRange(minWeeks, maxWeeks),
    recommendedStack: [...stackSet].slice(0, 6),
    milestones: typeSpec.milestones,
  };
}

function matchesKeyword(queryLower: string, keyword: string): boolean {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i').test(
    queryLower,
  );
}

export function parseEstimateQuery(rawQuery: string): {
  input: ProjectEstimateInput;
  hasSpecificDetails: boolean;
  asksHourlyOrRetainer: boolean;
} {
  const q = rawQuery.toLowerCase();

  const asksHourlyOrRetainer =
    /\b(hourly|per hour|hour rate|retainer|monthly rate|day rate|fixed price|pricing model|engagement model)\b/i.test(
      q,
    );

  // Detect currency preference
  const currency: EstimateCurrency =
    /\b(inr|rs\.?|rupees?|lakhs?|lpa|₹)\b/i.test(q) ? 'INR' : 'USD';

  // Detect project type (check most specific multi-word categories first)
  let projectType: ProjectTypeId = 'website';
  let matchedType = false;

  const typePriority: ProjectTypeId[] = [
    'design-system',
    'fullstack',
    'webapp',
    'wordpress',
    'landing',
    'website',
  ];

  for (const typeId of typePriority) {
    const spec = PROJECT_TYPES.find((t) => t.id === typeId);
    if (!spec) continue;
    if (spec.keywords.some((kw) => matchesKeyword(q, kw))) {
      projectType = spec.id;
      matchedType = true;
      break;
    }
  }

  // Detect explicit page/screen count or scale words
  const pageCountMatch = q.match(
    /\b(\d{1,3})(?:\s*\+\s*|\s*-\s*|\s+)(pages?|screens?|views?|sections?)\b/i,
  );
  const detectedPageCount = pageCountMatch
    ? Math.max(1, Math.min(200, Number(pageCountMatch[1])))
    : undefined;

  let scale: ProjectScaleId =
    projectType === 'landing' ? 'compact' : 'standard';
  let matchedScale = false;

  if (detectedPageCount !== undefined) {
    matchedScale = true;
    if (detectedPageCount <= 4) {
      scale = 'compact';
    } else if (detectedPageCount <= 10) {
      scale = 'standard';
    } else {
      scale = 'large';
    }
  } else if (/\b(small|simple|basic|mvp|single|minimal|starter)\b/i.test(q)) {
    scale = 'compact';
    matchedScale = true;
  } else if (/\b(large|enterprise|complex|extensive|big|multi-module|full platform)\b/i.test(q)) {
    scale = 'large';
    matchedScale = true;
  }

  // Detect add-ons
  const addons: ProjectAddonId[] = [];
  for (const addon of PROJECT_ADDONS) {
    if (addon.keywords.some((kw) => matchesKeyword(q, kw))) {
      addons.push(addon.id);
    }
  }

  // Detect urgency / pace
  const pace: ProjectPaceId =
    /\b(urgent|asap|rush|fast-track|fast track|quickly|immediately|1 week|tight deadline)\b/i.test(
      q,
    )
      ? 'priority'
      : 'standard';

  const hasSpecificDetails =
    matchedType ||
    matchedScale ||
    addons.length > 0 ||
    pace === 'priority' ||
    detectedPageCount !== undefined;

  return {
    input: {
      projectType,
      scale,
      addons,
      pace,
      currency,
      detectedPageCount,
    },
    hasSpecificDetails,
    asksHourlyOrRetainer,
  };
}

export function formatEstimateSummaryText(
  estimate: CalculatedProjectEstimate,
): string {
  const addonLabels =
    estimate.selectedAddons.length > 0
      ? estimate.selectedAddons.map((a) => a.label).join(', ')
      : 'Core features only';

  const paceLabel =
    estimate.input.pace === 'priority'
      ? 'Priority / Fast-Track'
      : 'Standard Pace';

  return [
    'Hi Sneh, I would like to discuss this project estimate:',
    `- Project Type: ${estimate.typeSpec.label}`,
    `- Scope / Scale: ${estimate.scaleLabel}${
      estimate.input.detectedPageCount
        ? ` (~${estimate.input.detectedPageCount} pages/screens)`
        : ''
    }`,
    `- Add-ons: ${addonLabels}`,
    `- Delivery Pace: ${paceLabel}`,
    `- Indicative Estimate: ${estimate.budgetRangeLabel} (${estimate.timelineLabel})`,
    `- Suggested Stack: ${estimate.recommendedStack.join(', ')}`,
    '',
    'Additional project notes:',
  ].join('\n');
}
