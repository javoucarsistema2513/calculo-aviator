import type {
  AnchorMode,
  HorizonKey,
  MinuteConfluence,
  MinuteCycleKey,
  MinuteCycleStatus,
  PinkRound,
  ProjectionWindow,
} from '../types/aviator.ts';
import {HORIZON_META} from '../types/aviator.ts';

const MS_PER_SECOND = 1000;
const MS_PER_MINUTE = 60 * MS_PER_SECOND;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;

export function pad2(n: number): string {
  return String(Math.floor(Math.abs(n))).padStart(2, '0');
}

export function formatTime(ts: number, includeSeconds = true): string {
  const d = new Date(ts);
  const hh = pad2(d.getHours());
  const mm = pad2(d.getMinutes());
  if (!includeSeconds) return `${hh}:${mm}`;
  const ss = pad2(d.getSeconds());
  return `${hh}:${mm}:${ss}`;
}

export function formatDateShort(ts: number): string {
  const d = new Date(ts);
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}`;
}

export function formatDateInputValue(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function formatTimeInputValue(ts: number): string {
  const d = new Date(ts);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

export function formatCountdown(targetTs: number, nowTs: number): string {
  const diffSec = Math.floor((targetTs - nowTs) / 1000);
  const abs = Math.abs(diffSec);
  const hours = Math.floor(abs / 3600);
  const minutes = Math.floor((abs % 3600) / 60);
  const seconds = abs % 60;
  const prefix = diffSec < 0 ? '-' : '';
  if (hours > 0) {
    return `${prefix}${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
  }
  return `${prefix}${pad2(minutes)}:${pad2(seconds)}`;
}

export function formatMultiplier(value: number): string {
  return `${value.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}x`;
}

/**
 * Estimates Aviator round cadence (seconds per round) from logged numeric rounds
 * when at least 2 compatible entries exist; otherwise returns user's default.
 */
export function estimateCadenceSeconds(rounds: PinkRound[], fallbackSeconds: number): number {
  const numeric = rounds
    .map((r) => ({
      num: parseInt(r.roundNumber.replace(/\D/g, ''), 10),
      ts: r.timestamp,
      house: r.house,
    }))
    .filter((r) => Number.isFinite(r.num) && r.num > 0)
    .sort((a, b) => a.ts - b.ts);

  const samples: number[] = [];
  for (let i = 1; i < numeric.length; i++) {
    const prev = numeric[i - 1];
    const curr = numeric[i];
    if (prev.house !== curr.house) continue;
    const dRound = curr.num - prev.num;
    const dSec = (curr.ts - prev.ts) / 1000;
    if (dRound > 0 && dSec > 0) {
      const cadence = dSec / dRound;
      if (cadence >= 8 && cadence <= 60) {
        samples.push(cadence);
      }
    }
  }

  if (samples.length === 0) return fallbackSeconds;
  const sum = samples.reduce((acc, v) => acc + v, 0);
  return Math.round((sum / samples.length) * 10) / 10;
}

export function projectRoundNumber(
  sourceRoundNumber: string,
  deltaMs: number,
  avgRoundSeconds: number,
): string | null {
  const digits = sourceRoundNumber.replace(/\D/g, '');
  if (!digits) return null;
  const base = parseInt(digits, 10);
  if (!Number.isFinite(base) || avgRoundSeconds <= 0) return null;
  const deltaRounds = Math.round(deltaMs / 1000 / avgRoundSeconds);
  const projected = base + deltaRounds;
  if (projected <= 0) return null;
  const prefix = sourceRoundNumber.trim().startsWith('#') ? '#' : '';
  return `${prefix}${projected.toLocaleString('pt-BR')}`;
}

export function buildProjections(
  rounds: PinkRound[],
  nowTs: number,
  avgRoundSeconds: number,
  toleranceMinutes: number,
  houseFilter: string,
): ProjectionWindow[] {
  const filtered =
    houseFilter === 'ALL' ? rounds : rounds.filter((r) => r.house === houseFilter);
  const horizons: HorizonKey[] = ['1h', '2h', '12h', '24h'];
  const toleranceMs = Math.max(1, toleranceMinutes) * MS_PER_MINUTE;
  const results: ProjectionWindow[] = [];

  for (const round of filtered) {
    for (const horizon of horizons) {
      const hours = HORIZON_META[horizon].hours;
      const stepMs = hours * MS_PER_HOUR;

      // Advance forward from the source round by multiples of `stepMs`
      // so stale rounds still project the next relevant cycle window cleanly.
      let targetTs = round.timestamp + stepMs;
      const maxPastWindow = 10 * MS_PER_MINUTE;
      while (targetTs + toleranceMs < nowTs - maxPastWindow) {
        targetTs += stepMs;
      }

      const deltaMs = targetTs - round.timestamp;
      const cycleMultiplier = Math.round(deltaMs / stepMs);
      const windowStart = targetTs - toleranceMs;
      const windowEnd = targetTs + toleranceMs;

      let status: ProjectionWindow['status'] = 'upcoming';
      if (nowTs >= windowStart && nowTs <= windowEnd) {
        status = 'active';
      } else if (nowTs > windowEnd) {
        status = 'passed';
      } else if (windowStart - nowTs <= 5 * MS_PER_MINUTE) {
        status = 'soon';
      }

      const basisLabel =
        cycleMultiplier === 1
          ? `Ciclo +${hours}h direto`
          : `Ciclo ${cycleMultiplier}×${hours}h (+${Math.round(deltaMs / MS_PER_HOUR)}h)`;

      results.push({
        id: `${round.id}-${horizon}`,
        sourceRoundId: round.id,
        sourceRoundNumber: round.roundNumber,
        sourceMultiplier: round.multiplier,
        sourceHouse: round.house,
        sourceTimestamp: round.timestamp,
        horizon,
        horizonLabel: HORIZON_META[horizon].shortLabel,
        targetTimestamp: targetTs,
        windowStart,
        windowEnd,
        estimatedRoundNumber: projectRoundNumber(round.roundNumber, deltaMs, avgRoundSeconds),
        confluenceCount: 1,
        status,
        basisLabel,
      });
    }
  }

  // Compute confluence across projected windows falling within ±toleranceMs of each other
  for (let i = 0; i < results.length; i++) {
    const a = results[i];
    const matchedSources = new Set<string>([a.sourceRoundId]);
    for (let j = 0; j < results.length; j++) {
      if (i === j) continue;
      const b = results[j];
      if (Math.abs(a.targetTimestamp - b.targetTimestamp) <= toleranceMs * 2) {
        matchedSources.add(b.sourceRoundId);
      }
    }
    a.confluenceCount = matchedSources.size;
  }

  // Prioritize active -> soon -> upcoming -> passed, sorted chronologically
  const statusRank: Record<ProjectionWindow['status'], number> = {
    active: 0,
    soon: 1,
    upcoming: 2,
    passed: 3,
  };

  return results.sort((a, b) => {
    if (statusRank[a.status] !== statusRank[b.status]) {
      return statusRank[a.status] - statusRank[b.status];
    }
    return a.targetTimestamp - b.targetTimestamp;
  });
}

/**
 * Computes real-time 5, 7 and 10 minute cycles anchored either to:
 * - 'universal': rolling UTC/local minute grid aligned to current hour (:00, :05, :10... / :00, :07, :14...)
 * - 'midnight': continuous cycles counted from 00:00:00 local time
 * - 'round': continuous cycles counted from a specific logged pink candle timestamp
 */
export function buildMinuteCycles(
  nowTs: number,
  anchorMode: AnchorMode,
  anchorRound: PinkRound | null,
  projections: ProjectionWindow[],
): {
  cycles: MinuteCycleStatus[];
  confluences: MinuteConfluence[];
  anchorTimestamp: number;
  anchorDescription: string;
} {
  let anchorTimestamp: number;
  let anchorDescription: string;

  const nowDate = new Date(nowTs);
  if (anchorMode === 'round' && anchorRound) {
    anchorTimestamp = anchorRound.timestamp;
    anchorDescription = `Vela ${formatMultiplier(anchorRound.multiplier)} às ${formatTime(anchorRound.timestamp)}`;
  } else if (anchorMode === 'midnight') {
    const start = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate(), 0, 0, 0, 0);
    anchorTimestamp = start.getTime();
    anchorDescription = 'Meia-noite (00:00:00)';
  } else {
    const startOfHour = new Date(
      nowDate.getFullYear(),
      nowDate.getMonth(),
      nowDate.getDate(),
      nowDate.getHours(),
      0,
      0,
      0,
    );
    anchorTimestamp = startOfHour.getTime();
    anchorDescription = `Hora cheia (${pad2(nowDate.getHours())}:00:00)`;
  }

  const intervals: MinuteCycleKey[] = [5, 7, 10];
  const allMarks = new Map<number, Set<MinuteCycleKey>>();

  const cycles: MinuteCycleStatus[] = intervals.map((intervalMinutes) => {
    const durationMs = intervalMinutes * MS_PER_MINUTE;
    const elapsedSinceAnchor = nowTs - anchorTimestamp;
    const k = Math.floor(elapsedSinceAnchor / durationMs);
    const previousMarkTimestamp = anchorTimestamp + k * durationMs;
    const nextMarkTimestamp = previousMarkTimestamp + durationMs;

    const secondsSincePrev = (nowTs - previousMarkTimestamp) / 1000;
    const secondsRemaining = Math.max(0, Math.ceil((nextMarkTimestamp - nowTs) / 1000));
    const cycleDurationSeconds = intervalMinutes * 60;
    const progress = Math.min(1, Math.max(0, secondsSincePrev / cycleDurationSeconds));

    let state: MinuteCycleStatus['state'] = 'waiting';
    if (secondsSincePrev <= 30 || secondsRemaining <= 15) {
      state = 'active';
    } else if (secondsRemaining <= 60) {
      state = 'soon';
    }

    const upcomingMarks = Array.from({length: 6}, (_, idx) => {
      const markTs = nextMarkTimestamp + idx * durationMs;
      const roundedMin = Math.round(markTs / MS_PER_MINUTE) * MS_PER_MINUTE;
      if (!allMarks.has(roundedMin)) {
        allMarks.set(roundedMin, new Set());
      }
      allMarks.get(roundedMin)!.add(intervalMinutes);

      // Check if this mark aligns with any upcoming 100x+ projection window
      const matched = projections.find(
        (p) => p.status !== 'passed' && markTs >= p.windowStart && markTs <= p.windowEnd,
      );

      return {
        timestamp: markTs,
        timeFormatted: formatTime(markTs, anchorMode === 'round'),
        minutesFromNow: Math.max(0, Math.round((markTs - nowTs) / MS_PER_MINUTE)),
        matchesProjection: Boolean(matched),
        matchedHorizon: matched?.horizon,
      };
    });

    // Also include marks up to 75 minutes ahead for confluence detection
    for (let idx = 6; idx < 16; idx++) {
      const markTs = nextMarkTimestamp + idx * durationMs;
      if (markTs - nowTs > 75 * MS_PER_MINUTE) break;
      const roundedMin = Math.round(markTs / MS_PER_MINUTE) * MS_PER_MINUTE;
      if (!allMarks.has(roundedMin)) {
        allMarks.set(roundedMin, new Set());
      }
      allMarks.get(roundedMin)!.add(intervalMinutes);
    }

    return {
      intervalMinutes,
      label: `${intervalMinutes} minutos`,
      anchorLabel: anchorDescription,
      nextMarkTimestamp,
      previousMarkTimestamp,
      secondsRemaining,
      cycleDurationSeconds,
      progress,
      state,
      upcomingMarks,
    };
  });

  // Collect exact timestamps where 2 or 3 intervals align within the same minute
  const confluences: MinuteConfluence[] = [];
  for (const [ts, set] of allMarks.entries()) {
    if (set.size >= 2 && ts >= nowTs - MS_PER_MINUTE) {
      const list = Array.from(set).sort((a, b) => a - b);
      confluences.push({
        timestamp: ts,
        intervals: list,
        secondsRemaining: Math.max(0, Math.ceil((ts - nowTs) / 1000)),
        label: list.length === 3 ? 'Confluência Tripla' : 'Confluência Dupla',
      });
    }
  }

  confluences.sort((a, b) => a.timestamp - b.timestamp);

  return {
    cycles,
    confluences: confluences.slice(0, 6),
    anchorTimestamp,
    anchorDescription,
  };
}

/**
 * Aggregates logged pink candles across the 24 hours of the day (0..23)
 * and builds projected window counts per hour for the 24h distribution map.
 */
export function buildHourlyDistribution(
  rounds: PinkRound[],
  projections: ProjectionWindow[],
): {
  hour: number;
  label: string;
  loggedCount: number;
  maxMultiplier: number;
  projectedCount: number;
  rounds: PinkRound[];
}[] {
  const buckets = Array.from({length: 24}, (_, hour) => ({
    hour,
    label: `${pad2(hour)}h`,
    loggedCount: 0,
    maxMultiplier: 0,
    projectedCount: 0,
    rounds: [] as PinkRound[],
  }));

  for (const r of rounds) {
    const h = new Date(r.timestamp).getHours();
    buckets[h].loggedCount += 1;
    buckets[h].rounds.push(r);
    if (r.multiplier > buckets[h].maxMultiplier) {
      buckets[h].maxMultiplier = r.multiplier;
    }
  }

  for (const p of projections) {
    if (p.status === 'passed') continue;
    const h = new Date(p.targetTimestamp).getHours();
    buckets[h].projectedCount += 1;
  }

  return buckets;
}

/**
 * Computes repeating minute-of-hour digits (e.g. :23, :07) across logged 100x+ candles.
 */
export function getHotMinutes(rounds: PinkRound[]): {
  minute: number;
  count: number;
  avgMultiplier: number;
}[] {
  const map = new Map<number, {count: number; total: number}>();
  for (const r of rounds) {
    const min = new Date(r.timestamp).getMinutes();
    const cur = map.get(min) || {count: 0, total: 0};
    cur.count += 1;
    cur.total += r.multiplier;
    map.set(min, cur);
  }
  return Array.from(map.entries())
    .map(([minute, stats]) => ({
      minute,
      count: stats.count,
      avgMultiplier: stats.total / stats.count,
    }))
    .sort((a, b) => b.count - a.count || b.avgMultiplier - a.avgMultiplier)
    .slice(0, 8);
}
