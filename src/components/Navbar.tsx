import { NAV_ITEMS, type NavItem, type NavItemId } from '../data/portfolio';

export interface NavbarProps {
  activeNav: NavItemId;
  onSelectNav: (item: NavItem) => void;
}

export default function Navbar({ activeNav, onSelectNav }: NavbarProps) {
  return (
    <header
      className="w-full max-w-[1478px] mx-auto max-[1540px]:px-6 py-10 flex items-center justify-center relative z-[4]"
      id="home"
    >
      <nav aria-label="Primary navigation">
        <ul className="flex items-center justify-center gap-[89px] list-none m-0 p-0 max-[860px]:gap-6 max-[480px]:gap-4">
          {NAV_ITEMS.map((item) => {
            const isActive = activeNav === item.id;

            return (
              <li key={item.id}>
                <button
                  type="button"
                  className={`inline-flex items-center font-ui font-bold text-[15px] max-[480px]:text-[13px] leading-[1.333] font-opsz-14 capitalize transition-[color,opacity] duration-200 whitespace-nowrap cursor-pointer hover:text-neon-green focus-visible:outline-2 focus-visible:outline-neon-green focus-visible:outline-offset-4 ${
                    isActive ? 'text-neon-green' : 'text-white'
                  }`}
                  onClick={() => onSelectNav(item)}
                  aria-current={isActive ? 'page' : undefined}
                >
                  {item.label}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </header>
  );
}
