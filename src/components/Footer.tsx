import logoWhiteImg from '../assets/logo-white.png';
import type { PageId } from '../data/portfolio';

export interface FooterProps {
  onNavigatePage?: (
    page: PageId,
    sectionId?: string,
    itemId?: string,
  ) => void;
}

export default function Footer({ onNavigatePage }: FooterProps) {
  const handleOpenAdmin = () => {
    if (onNavigatePage) {
      onNavigatePage('admin');
      return;
    }
    window.location.href = '/#/admin';
  };

  return (
    <footer className="w-full bg-black-blue rounded-t-[20px] px-[50px] py-[54px] flex items-center justify-between gap-10 overflow-hidden max-[860px]:flex-col max-[860px]:items-start max-[860px]:px-6 max-[860px]:py-10">
      <img
        src={logoWhiteImg}
        alt="Sneh Moradia logo"
        className="w-[280px] h-[189.412px] object-contain shrink-0 max-[860px]:w-[180px] max-[860px]:h-auto"
      />

      <div className="flex flex-col items-end justify-end text-right max-[860px]:items-start max-[860px]:text-left">
        <p className="font-humane tracking-[0.02em] text-[111.468px] leading-[0.92] text-white max-[1200px]:text-[84px] max-[860px]:text-[clamp(52px,13vw,84px)] max-[860px]:leading-[1]">
          <span className="font-medium text-footer-muted">Designing the</span>{' '}
          <span className="font-bold text-neon-green">extraordinary</span>
          <br />
          <span className="font-medium text-footer-muted">one</span>{' '}
          <span className="font-bold text-neon-green">pixel</span>{' '}
          <span className="font-medium text-footer-muted">at a time.</span>
        </p>
        <div className="flex flex-wrap items-center justify-end gap-2 max-[860px]:justify-start">
          <p className="font-body font-semibold text-[20px] leading-normal text-footer-copyright whitespace-nowrap max-[640px]:text-[15px]">
            © 2026 Sneh Moradia
          </p>
          <span className="text-footer-copyright" aria-hidden="true">
            ·
          </span>
          <button
            type="button"
            onClick={handleOpenAdmin}
            className="font-ui font-bold text-[15px] text-footer-copyright hover:text-neon-green transition-colors underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-neon-green focus-visible:outline-offset-4"
          >
            Admin
          </button>
        </div>
      </div>
    </footer>
  );
}
