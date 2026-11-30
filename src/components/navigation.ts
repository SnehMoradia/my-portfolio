import type { NavItem, PageId } from '../data/portfolio';

export interface NavHandlerOptions {
  currentPage: PageId;
  onNavigatePage?: (
    page: PageId,
    sectionId?: string,
    itemId?: string,
  ) => void;
}

const SUBPAGE_IDS = new Set<PageId>(['about', 'projects', 'blog', 'contact']);

export function handlePortfolioNav(
  item: NavItem,
  { currentPage, onNavigatePage }: NavHandlerOptions,
) {
  if (item.id === currentPage && currentPage !== 'home') {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }

  if (onNavigatePage) {
    if (
      item.id === 'about' ||
      item.id === 'projects' ||
      item.id === 'blog' ||
      item.id === 'contact'
    ) {
      onNavigatePage(item.id);
      return;
    }
    onNavigatePage('home');
    return;
  }

  if (item.id === 'home' || item.id === 'contact') {
    const section = document.getElementById(item.id);
    if (section) {
      section.scrollIntoView({ behavior: 'smooth' });
      return;
    }
  }

  window.location.hash = SUBPAGE_IDS.has(item.id as PageId)
    ? `#/${item.id}`
    : `#${item.id}`;
}
