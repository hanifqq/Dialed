import { GRINDER_PRESETS } from './defaults';
import type { GrinderId, GrinderPreset, GrinderSetting } from './types';

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function getGrinderPreset(id: GrinderId): GrinderPreset {
  const preset = GRINDER_PRESETS.find((item) => item.id === id);
  if (!preset) {
    throw new Error(`Unknown grinder preset: ${id}`);
  }
  return preset;
}

function micronsToRawClicks(microns: number, grinderId: GrinderId): number {
  switch (grinderId) {
    case 'timemore-c5-esp':
      return Math.round((microns + 550) / 15);
    case 'comandante-c40':
      return Math.round(microns / 30);
    case '1zpresso-k-ultra':
      return Math.round(microns / 12) + 12;
    case 'niche-zero':
      return Math.round(microns / 15) - 2;
    case 'generic-microns':
      return Math.round(microns / 15);
  }
}

function clicksToMicrons(clicks: number, grinderId: GrinderId): number {
  switch (grinderId) {
    case 'timemore-c5-esp':
      return clicks * 15 - 550;
    case 'comandante-c40':
      return clicks * 30;
    case '1zpresso-k-ultra':
      return (clicks - 12) * 12;
    case 'niche-zero':
      return (clicks + 2) * 15;
    case 'generic-microns':
      return clicks * 15;
  }
}

function formatClicks(clicks: number, grinderId: GrinderId): { label: string; shortLabel: string } {
  switch (grinderId) {
    case 'timemore-c5-esp': {
      const rotation = Math.floor(clicks / 50);
      const remainder = clicks % 50;
      const number = Math.floor(remainder / 5);
      const subclick = remainder % 5;
      const shortLabel = `${rotation}.${number}.${subclick}`;
      return { label: `${shortLabel} (${clicks})`, shortLabel };
    }
    case 'comandante-c40': {
      const label = `${clicks} clicks`;
      return { label, shortLabel: label };
    }
    case '1zpresso-k-ultra': {
      const major = Math.floor(clicks / 10);
      const sub = clicks % 10;
      const label = `${major}.${sub}`;
      return { label, shortLabel: label };
    }
    case 'niche-zero': {
      const label = `${clicks}`;
      return { label, shortLabel: label };
    }
    case 'generic-microns': {
      const um = clicksToMicrons(clicks, 'generic-microns');
      const label = `${um} µm`;
      return { label, shortLabel: label };
    }
  }
}

export function micronsToSetting(microns: number, grinderId: GrinderId): GrinderSetting {
  const preset = getGrinderPreset(grinderId);

  if (grinderId === 'generic-microns') {
    const rounded = Math.round(microns);
    const atLimit: GrinderSetting['atLimit'] =
      rounded < preset.minMicrons ? 'min' : rounded > preset.maxMicrons ? 'max' : null;
    const clampedMicrons = clamp(rounded, preset.minMicrons, preset.maxMicrons);
    const clicks = Math.round(clampedMicrons / preset.micronsPerClick);
    const label = `${clampedMicrons} µm`;
    return { label, shortLabel: label, clicks, clampedMicrons, atLimit };
  }

  const rawClicks = micronsToRawClicks(microns, grinderId);
  const atLimit: GrinderSetting['atLimit'] =
    rawClicks < preset.minClicks ? 'min' : rawClicks > preset.maxClicks ? 'max' : null;
  const clicks = clamp(rawClicks, preset.minClicks, preset.maxClicks);
  const clampedMicrons = clicksToMicrons(clicks, grinderId);
  const { label, shortLabel } = formatClicks(clicks, grinderId);

  return { label, shortLabel, clicks, clampedMicrons, atLimit };
}

export function stepSettingByClicks(
  microns: number,
  deltaClicks: number,
  grinderId: GrinderId,
  methodBounds: { min: number; max: number },
): number {
  const bounds = getSliderGrindBounds(grinderId, methodBounds);

  if (grinderId === 'generic-microns') {
    return clamp(Math.round(microns) + deltaClicks * bounds.step, bounds.min, bounds.max);
  }

  const preset = getGrinderPreset(grinderId);
  const currentClicks = clamp(
    micronsToRawClicks(microns, grinderId),
    preset.minClicks,
    preset.maxClicks,
  );
  const nextClicks = clamp(currentClicks + deltaClicks, preset.minClicks, preset.maxClicks);
  return clamp(clicksToMicrons(nextClicks, grinderId), bounds.min, bounds.max);
}

export function micronDeltaToClicks(absMicrons: number, grinderId: GrinderId): number {
  if (absMicrons === 0) return 0;
  const preset = getGrinderPreset(grinderId);
  return Math.max(1, Math.round(Math.abs(absMicrons) / preset.micronsPerClick));
}

export function getSliderGrindBounds(
  grinderId: GrinderId,
  methodBounds: { min: number; max: number },
): { min: number; max: number; step: number } {
  const preset = getGrinderPreset(grinderId);
  return {
    min: Math.max(methodBounds.min, preset.minMicrons),
    max: Math.min(methodBounds.max, preset.maxMicrons),
    step: preset.micronsPerClick,
  };
}

export function formatTemp(tempC: number, unit: 'C' | 'F'): string {
  if (unit === 'F') {
    return `${Math.round((tempC * 9) / 5 + 32)}°F`;
  }
  return `${Math.round(tempC)}°C`;
}
