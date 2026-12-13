import React from 'react';
import { StoreSettings, ThemePreset } from '../types';

export interface ThemePresetDefinition {
  id: Exclude<ThemePreset, 'custom'>;
  name: string;
  description: string;
  bgColor: string;
  surfaceColor: string;
  accentColor: string;
  textColor: string;
}

export const THEME_PRESETS: ThemePresetDefinition[] = [
  {
    id: 'navy',
    name: 'Midnight Navy',
    description: 'Deep navy blue canvas with rose-pink accents',
    bgColor: '#0B132B',
    surfaceColor: '#141F3D',
    accentColor: '#EC4899',
    textColor: '#F8FAFC',
  },
  {
    id: 'black',
    name: 'Obsidian Black',
    description: 'Sleek charcoal-black boutique backdrop',
    bgColor: '#09090B',
    surfaceColor: '#18181B',
    accentColor: '#EC4899',
    textColor: '#FAFAFA',
  },
  {
    id: 'light',
    name: 'Rose Ivory',
    description: 'Crisp white daylight storefront with soft rose',
    bgColor: '#FFFFFF',
    surfaceColor: '#F8FAFC',
    accentColor: '#EC4899',
    textColor: '#18181B',
  },
];

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return [11, 19, 43];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function isColorDark(hex: string): boolean {
  const [r, g, b] = parseHexRgb(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.52;
}

function adjustChannel(c: number, delta: number): number {
  return Math.max(0, Math.min(255, Math.round(c + delta)));
}

function shiftHex(hex: string, delta: number): string {
  const [r, g, b] = parseHexRgb(hex);
  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${toHex(adjustChannel(r, delta))}${toHex(adjustChannel(g, delta))}${toHex(adjustChannel(b, delta))}`;
}

export function buildThemeStyleVars(
  settings: Pick<
    StoreSettings,
    'themeBgColor' | 'themeSurfaceColor' | 'themeAccentColor' | 'themeTextColor'
  >,
): React.CSSProperties {
  const bg = /^#[0-9A-Fa-f]{6}$/.test(settings.themeBgColor || '')
    ? settings.themeBgColor
    : '#0B132B';
  const surface = /^#[0-9A-Fa-f]{6}$/.test(settings.themeSurfaceColor || '')
    ? settings.themeSurfaceColor
    : '#141F3D';
  const accent = /^#[0-9A-Fa-f]{6}$/.test(settings.themeAccentColor || '')
    ? settings.themeAccentColor
    : '#EC4899';
  const text = /^#[0-9A-Fa-f]{6}$/.test(settings.themeTextColor || '')
    ? settings.themeTextColor
    : '#F8FAFC';

  const dark = isColorDark(bg);
  const accentDark = isColorDark(accent);

  const surfaceAlt = dark ? shiftHex(surface, 12) : shiftHex(surface, -8);
  const border = dark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(24, 24, 27, 0.10)';
  const muted = dark ? 'rgba(248, 250, 252, 0.68)' : 'rgba(24, 24, 27, 0.64)';
  const accentHover = shiftHex(accent, -18);
  const [ar, ag, ab] = parseHexRgb(accent);
  const accentSoft = `rgba(${ar}, ${ag}, ${ab}, ${dark ? 0.18 : 0.1})`;

  return {
    ['--xh-bg' as string]: bg,
    ['--xh-surface' as string]: surface,
    ['--xh-surface-alt' as string]: surfaceAlt,
    ['--xh-border' as string]: border,
    ['--xh-text' as string]: text,
    ['--xh-muted' as string]: muted,
    ['--xh-accent' as string]: accent,
    ['--xh-accent-hover' as string]: accentHover,
    ['--xh-accent-soft' as string]: accentSoft,
    ['--xh-on-accent' as string]: accentDark ? '#FFFFFF' : '#18181B',
  };
}
