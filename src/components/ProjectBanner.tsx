import wipBackgroundComplete from '../assets/wip/background-complete.svg';
import wipBackgroundSimple from '../assets/wip/background-simple.svg';
import wipShadow from '../assets/wip/shadow.svg';
import wipGear from '../assets/wip/gear.svg';
import wipDesk from '../assets/wip/desk.svg';
import wipCharacter from '../assets/wip/character.svg';
import type { ProjectBannerVariant, ProjectItem } from '../data/portfolio';

export interface ProjectBannerProps {
  project: ProjectItem;
  size?: 'default' | 'large';
  className?: string;
}

const TEAL_BANNER_BG =
  'bg-[linear-gradient(119.36deg,rgb(0,163,152)_0%,rgb(1,201,188)_100%)]';

const BANNER_BG_CLASSES: Record<ProjectBannerVariant, string> = {
  portfolio: TEAL_BANNER_BG,
  swiper: TEAL_BANNER_BG,
  hexcolor: TEAL_BANNER_BG,
  cred: TEAL_BANNER_BG,
  auth: TEAL_BANNER_BG,
  qr: TEAL_BANNER_BG,
  playlist: TEAL_BANNER_BG,
  weather: 'bg-[linear-gradient(119.36deg,rgb(7,32,71)_0%,rgb(18,78,173)_100%)]',
  todo: 'bg-[#121214]',
};

const THUMB_HEIGHT_CLASSES: Record<ProjectBannerVariant, string> = {
  portfolio: 'h-[87.87%]',
  swiper: 'h-[87.87%]',
  hexcolor: 'h-[87.87%]',
  weather: 'h-[86.02%]',
  auth: 'h-[86.02%]',
  cred: 'h-[87.54%]',
  qr: 'h-[87.54%]',
  playlist: 'h-[87.54%]',
  todo: 'h-[87.87%]',
};

export default function ProjectBanner({
  project,
  size = 'default',
  className,
}: ProjectBannerProps) {
  const isWaves =
    project.bannerVariant === 'weather' ||
    project.bannerVariant === 'auth' ||
    project.bannerVariant === 'hexcolor';
  const isLarge = size === 'large';

  return (
    <div
      className={`relative overflow-hidden shrink-0 ${
        isLarge
          ? 'w-[812.444px] h-[457px] rounded-[10px] max-[1400px]:w-full max-[1400px]:h-auto max-[1400px]:aspect-[812.444/457]'
          : 'w-full h-[261px] max-[600px]:h-auto max-[600px]:aspect-[430/261]'
      } ${BANNER_BG_CLASSES[project.bannerVariant]}${className ? ` ${className}` : ''}`}
    >
      <div className="absolute left-[-16.67%] top-[-24.07%] w-[133.33%] h-[148.15%] bg-[#121214] overflow-hidden isolate">
        <img
          src={project.bannerBgSrc}
          alt=""
          className={`absolute aspect-square object-cover pointer-events-none ${
            isWaves
              ? 'left-[-1.02%] top-[-31.63%] w-[102.03%]'
              : 'left-[-1.09%] top-[-50.88%] w-[102.11%]'
          }`}
        />
        {project.hueTintColor && (
          <div
            className="absolute left-[11.25%] top-[13.81%] w-[79.49%] h-[73.12%] mix-blend-hue pointer-events-none"
            style={{ backgroundColor: project.hueTintColor }}
            aria-hidden="true"
          />
        )}
      </div>

      {project.bannerVariant === 'todo' ? (
        <>
          <div
            className="absolute left-1/2 bottom-0 -translate-x-1/2 w-[91.51%] h-[96.67%] bg-black/80 rounded-t-[9.667px] z-[2] pointer-events-none"
            aria-hidden="true"
          />
          <div className="relative w-full h-full z-[3] pointer-events-none" aria-hidden="true">
            <div
              className={`absolute left-1/2 w-[136.528px] h-[101.73px] pointer-events-none ${
                isLarge
                  ? 'top-1/2 -translate-x-1/2 -translate-y-[62%] scale-[1.75]'
                  : 'top-[63.8px] -translate-x-1/2'
              }`}
            >
              <img
                src={wipBackgroundComplete}
                alt=""
                width={136.528}
                height={94.6033}
                className="absolute pointer-events-none left-0 top-0"
              />
              <img
                src={wipBackgroundSimple}
                alt=""
                width={32}
                height={32}
                className="absolute pointer-events-none left-[18.69px] top-[22.23px] origin-top-left [transform:scale(3.058,1.795)]"
              />
              <img
                src={wipShadow}
                alt=""
                width={105.886}
                height={6.182}
                className="absolute pointer-events-none left-[15.3px] top-[95.54px]"
              />
              <img
                src={wipGear}
                alt=""
                width={61.8678}
                height={41.1579}
                className="absolute pointer-events-none left-[60.08px] top-[8.31px]"
              />
              <img
                src={wipDesk}
                alt=""
                width={76.9414}
                height={46.6763}
                className="absolute pointer-events-none left-[27.83px] top-[50.96px]"
              />
              <img
                src={wipCharacter}
                alt=""
                width={33.9167}
                height={63.1811}
                className="absolute pointer-events-none left-[47.6px] top-[35.41px]"
              />
            </div>
            <p
              className={`absolute left-1/2 top-[175.69px] -translate-x-1/2 font-poppins font-bold leading-normal text-white whitespace-nowrap ${
                isLarge ? 'text-[25px]' : 'text-[14.384px]'
              }`}
            >
              Work in progress
            </p>
          </div>
        </>
      ) : (
        project.thumbnailSrc && (
          <img
            src={project.thumbnailSrc}
            alt={project.thumbnailAlt}
            className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[91.51%] object-cover pointer-events-none z-[2] ${
              THUMB_HEIGHT_CLASSES[project.bannerVariant]
            } ${isLarge ? 'rounded-[16.926px]' : 'rounded-[9.65px]'}`}
          />
        )
      )}
    </div>
  );
}
