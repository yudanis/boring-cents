import type {Tone} from '../schema';

export const COLORS: Record<Tone, string> = {
  white: '#f5f6f4',
  green: '#72e6a4',
  red: '#ff5e79',
  gold: '#ffc857',
  blue: '#69b7ff',
};

export const TONE_RGB: Record<Tone, string> = {
  white: '235, 240, 238',
  green: '114, 230, 164',
  red: '255, 94, 121',
  gold: '255, 200, 87',
  blue: '105, 183, 255',
};

export const toneColor = (tone: Tone): string => COLORS[tone];
export const toneRgb = (tone: Tone): string => TONE_RGB[tone];

const hexToRgb = (hex: string): string => {
  const n = parseInt(hex.replace('#', ''), 16);
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
};

/** `rgba()` string from a hex colour. */
export const rgba = (hex: string, alpha: number): string => `rgba(${hexToRgb(hex)}, ${alpha})`;

/** Fill gradient used for jars / coin stacks. */
export const fillGradient = (tone: Tone): string => {
  if (tone === 'white') {
    return 'linear-gradient(180deg, #f6f7f8 0%, #d5dae0 30%, #9aa2ac 70%, #6d757f 100%)';
  }
  const c = COLORS[tone];
  return `linear-gradient(180deg, ${c} 0%, ${rgba(c, 0.62)} 100%)`;
};

/** Horizontal coin-stack stripes layered over a jar fill. */
export const COIN_STRIPES =
  'repeating-linear-gradient(180deg, rgba(255,255,255,0.26) 0px, rgba(255,255,255,0.26) 3px, rgba(0,0,0,0.10) 3px, rgba(0,0,0,0.10) 16px)';

export const FONT = "'Plus Jakarta Sans Variable', 'Inter Variable', system-ui, sans-serif";
export const CAPTION_FONT = "'Inter Variable', 'Plus Jakarta Sans Variable', system-ui, sans-serif";

export const BG = '#080a0c';
export const TEXT = '#f5f6f4';
