export const ADMIN_CARD_CLASS =
  'w-full bg-black-blue rounded-[14px] border border-white/8 p-6 max-[640px]:p-4';

export const ADMIN_LABEL_CLASS =
  'flex flex-col gap-1.5 font-ui text-[13px] font-bold uppercase tracking-wider text-grey text-left';

export const ADMIN_INPUT_CLASS =
  'w-full bg-canvas border border-[#2d3440] rounded-[10px] px-3.5 py-2.5 text-white font-body text-[15px] placeholder:text-grey/50 focus:outline-2 focus:outline-neon-green focus:border-transparent';

export const ADMIN_PRIMARY_BTN_CLASS =
  'bg-neon-green text-black-blue font-ui font-bold text-[15px] font-opsz-14 px-5 py-2.5 rounded-[10px] inline-flex items-center justify-center gap-2 transition-[transform,filter] duration-200 hover:-translate-y-0.5 hover:brightness-105 focus-visible:outline-2 focus-visible:outline-neon-green focus-visible:outline-offset-4';

export const ADMIN_SECONDARY_BTN_CLASS =
  'bg-dark-blue text-white font-ui font-bold text-[14px] font-opsz-14 px-4 py-2 rounded-[8px] border border-white/10 inline-flex items-center justify-center gap-2 transition-colors duration-200 hover:border-neon-green hover:text-neon-green focus-visible:outline-2 focus-visible:outline-neon-green focus-visible:outline-offset-4';

export const HUE_PRESETS = [
  '#d5ff3f',
  '#00a398',
  '#0047ff',
  '#1db954',
  '#ff5c00',
  '#7c3aed',
];

export function getPasswordStrength(password: string): {
  label: string;
  colorClass: string;
} {
  if (!password) {
    return { label: '', colorClass: '' };
  }
  const score = [
    password.length >= 8,
    /[A-Z]/.test(password) && /[a-z]/.test(password),
    /\d/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ].filter(Boolean).length;

  if (password.length < 6 || score <= 1) {
    return { label: 'Weak', colorClass: 'text-[#ff7b72]' };
  }
  if (score <= 2) {
    return { label: 'Moderate', colorClass: 'text-[#f0c674]' };
  }
  return { label: 'Strong', colorClass: 'text-neon-green' };
}
