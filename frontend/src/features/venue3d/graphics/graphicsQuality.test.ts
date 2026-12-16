import { describe, expect, it } from 'vitest';
import {
  initialAuto,
  isSlowWindow,
  qualityProfiles,
  readQuality,
} from './graphicsQuality';

describe('graphics quality', () => {
  it('accepts the stored presets and falls back to Auto for invalid values', () => {
    expect(
      [null, 'bad', 'AUTO', 'LOW', 'MEDIUM', 'HIGH'].map(readQuality),
    ).toEqual(['AUTO', 'AUTO', 'AUTO', 'LOW', 'MEDIUM', 'HIGH']);
  });
  it('selects a conservative starting preset for narrow or limited devices', () => {
    expect(initialAuto({ width: 390, cores: 12 })).toBe('LOW');
    expect(initialAuto({ width: 1440, cores: 4 })).toBe('LOW');
    expect(initialAuto({ width: 1440, cores: 8, memory: 2 })).toBe('LOW');
    expect(initialAuto({ width: 1440, cores: 8, memory: 8 })).toBe('MEDIUM');
  });
  it('detects sustained slow samples after enough continuous frames', () => {
    expect(isSlowWindow(23, 1100)).toBe(false);
    expect(isSlowWindow(24, 500)).toBe(false);
    expect(isSlowWindow(24, 960)).toBe(true);
    expect(qualityProfiles.LOW.shadow).toBe(0);
    expect(qualityProfiles.MEDIUM.shadow).toBeLessThan(
      qualityProfiles.HIGH.shadow,
    );
    expect(qualityProfiles.HIGH.glow).toBe(true);
  });
});
