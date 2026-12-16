import { create } from 'zustand';

export const qualityProfiles = {
  LOW: { dpr: 0.85, shadow: 0, contact: false, beams: 0, glow: false },
  MEDIUM: { dpr: 1.25, shadow: 768, contact: true, beams: 3, glow: false },
  HIGH: { dpr: 1.6, shadow: 1536, contact: true, beams: 5, glow: true },
} as const;

export type QualityLevel = keyof typeof qualityProfiles;
export type QualityPreference = QualityLevel | 'AUTO';
export const qualityKey = 'stageview.graphics.v1';

export function readQuality(value: string | null): QualityPreference {
  return value === 'LOW' || value === 'MEDIUM' || value === 'HIGH'
    ? value
    : 'AUTO';
}

export function initialAuto({
  width,
  cores,
  memory,
}: {
  width: number;
  cores: number;
  memory?: number;
}): QualityLevel {
  return width < 650 || cores <= 4 || (memory !== undefined && memory <= 4)
    ? 'LOW'
    : 'MEDIUM';
}

export function isSlowWindow(samples: number, elapsed: number) {
  return samples >= 24 && elapsed / samples > 36;
}

function savedQuality() {
  if (typeof window === 'undefined') return 'AUTO';
  try {
    return readQuality(window.localStorage.getItem(qualityKey));
  } catch {
    return 'AUTO';
  }
}

interface GraphicsState {
  preference: QualityPreference;
  automatic: QualityLevel;
  setPreference: (preference: QualityPreference) => void;
  setAutomatic: (automatic: QualityLevel) => void;
}

export const useGraphics = create<GraphicsState>((set) => ({
  preference: savedQuality(),
  automatic: 'MEDIUM',
  setPreference: (preference) => {
    try {
      window.localStorage.setItem(qualityKey, preference);
    } catch {
      /* Private contexts can deny storage. */
    }
    set({ preference });
  },
  setAutomatic: (automatic) => set({ automatic }),
}));

export const effectiveQuality = ({ preference, automatic }: GraphicsState) =>
  preference === 'AUTO' ? automatic : preference;
export const useQualityProfile = () =>
  qualityProfiles[useGraphics(effectiveQuality)];
