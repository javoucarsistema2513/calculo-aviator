export type HorizonKey = '1h' | '2h' | '12h' | '24h';

export type MinuteCycleKey = 5 | 7 | 10;

export type ActiveTab = 'projecoes' | 'minutagem' | 'mapa' | 'registros';

export type AnchorMode = 'universal' | 'midnight' | 'round';

export interface PinkRound {
  id: string;
  roundNumber: string;
  multiplier: number;
  /** Epoch milliseconds when this pink candle occurred */
  timestamp: number;
  /** House / platform name (universal support) */
  house: string;
  notes?: string;
  createdAt: number;
}

export interface ProjectionWindow {
  id: string;
  sourceRoundId: string;
  sourceRoundNumber: string;
  sourceMultiplier: number;
  sourceHouse: string;
  sourceTimestamp: number;
  horizon: HorizonKey;
  horizonLabel: string;
  /** Target center epoch ms */
  targetTimestamp: number;
  /** Tolerance window start/end epoch ms (±2 min by default) */
  windowStart: number;
  windowEnd: number;
  /** Estimated Aviator round number using average cadence */
  estimatedRoundNumber: string | null;
  /** Number of distinct logged rounds pointing near the same minute window */
  confluenceCount: number;
  /** Status relative to current time */
  status: 'upcoming' | 'soon' | 'active' | 'passed';
  /** How this window was calculated */
  basisLabel: string;
}

export interface MinuteCycleStatus {
  intervalMinutes: MinuteCycleKey;
  label: string;
  anchorLabel: string;
  nextMarkTimestamp: number;
  previousMarkTimestamp: number;
  secondsRemaining: number;
  cycleDurationSeconds: number;
  /** 0..1 progress within current cycle */
  progress: number;
  /** true when within last 30s before mark or first 30s after mark */
  state: 'waiting' | 'soon' | 'active';
  upcomingMarks: {
    timestamp: number;
    timeFormatted: string;
    minutesFromNow: number;
    matchesProjection: boolean;
    matchedHorizon?: HorizonKey;
  }[];
}

export interface MinuteConfluence {
  timestamp: number;
  intervals: MinuteCycleKey[];
  secondsRemaining: number;
  label: string;
}

export interface AppSettings {
  /** Average duration of an Aviator round in seconds (used for estimated round numbers) */
  avgRoundSeconds: number;
  /** Half-width of projected tolerance window in minutes (default 2 -> ±2 min) */
  windowToleranceMinutes: number;
  /** Sound alert on minutagem window */
  soundAlerts: boolean;
  /** Last selected house preset */
  defaultHouse: string;
  /** Anchor mode for minutagem tab */
  anchorMode: AnchorMode;
  /** Selected source round id when anchorMode === 'round' */
  anchorRoundId: string | null;
}

export const HOUSE_PRESETS = [
  'Universal (Qualquer Casa)',
  'Betano',
  'Esportes da Sorte',
  'EstrelaBet',
  'Stake',
  'Blaze',
  'Brabet',
  'Bet365',
  'Sportingbet',
  'Novibet',
] as const;

export const HORIZON_META: Record<
  HorizonKey,
  { label: string; shortLabel: string; hours: number; description: string }
> = {
  '1h': {
    label: 'Padrão de 1 Hora',
    shortLabel: '1 hora',
    hours: 1,
    description: 'Espelho do mesmo minuto na próxima hora cheia',
  },
  '2h': {
    label: 'Padrão de 2 Horas',
    shortLabel: '2 horas',
    hours: 2,
    description: 'Ciclo de repetição a cada 2 horas',
  },
  '12h': {
    label: 'Padrão de 12 Horas',
    shortLabel: '12 horas',
    hours: 12,
    description: 'Ciclo espelho de meio dia (AM/PM)',
  },
  '24h': {
    label: 'Padrão de 24 Horas',
    shortLabel: '24 horas',
    hours: 24,
    description: 'Retorno no mesmo horário do dia seguinte',
  },
};
