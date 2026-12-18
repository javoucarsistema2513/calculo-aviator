import type {AppSettings, PinkRound} from '../types/aviator.ts';

const ROUNDS_KEY = 'rosaradar_rounds_v1';
const SETTINGS_KEY = 'rosaradar_settings_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  avgRoundSeconds: 19,
  windowToleranceMinutes: 2,
  soundAlerts: false,
  defaultHouse: 'Universal (Qualquer Casa)',
  anchorMode: 'universal',
  anchorRoundId: null,
};

export function loadRounds(): PinkRound[] {
  try {
    const raw = localStorage.getItem(ROUNDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is PinkRound =>
        typeof item === 'object' &&
        item !== null &&
        typeof item.id === 'string' &&
        typeof item.multiplier === 'number' &&
        typeof item.timestamp === 'number' &&
        typeof item.roundNumber === 'string' &&
        typeof item.house === 'string',
    );
  } catch {
    return [];
  }
}

export function saveRounds(rounds: PinkRound[]): void {
  try {
    localStorage.setItem(ROUNDS_KEY, JSON.stringify(rounds));
  } catch {
    // Ignore storage quota issues safely
  }
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota issues safely
  }
}

/**
 * Generates an optional starter sample based on current local time so users
 * can test the full projection flow right away with a single click.
 */
export function createSampleRounds(): PinkRound[] {
  const now = Date.now();
  return [
    {
      id: `sample-${now}-1`,
      roundNumber: '#4829104',
      multiplier: 148.62,
      timestamp: now - 42 * 60 * 1000,
      house: 'Universal (Qualquer Casa)',
      notes: 'Exemplo demonstrativo',
      createdAt: now,
    },
    {
      id: `sample-${now}-2`,
      roundNumber: '#4828912',
      multiplier: 214.1,
      timestamp: now - 103 * 60 * 1000,
      house: 'Universal (Qualquer Casa)',
      notes: 'Exemplo demonstrativo',
      createdAt: now,
    },
    {
      id: `sample-${now}-3`,
      roundNumber: '#4828540',
      multiplier: 112.45,
      timestamp: now - 220 * 60 * 1000,
      house: 'Universal (Qualquer Casa)',
      notes: 'Exemplo demonstrativo',
      createdAt: now,
    },
  ];
}
