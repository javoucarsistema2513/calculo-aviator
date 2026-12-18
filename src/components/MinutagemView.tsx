import {Volume2, VolumeX} from 'lucide-react';
import {useEffect, useMemo, useRef} from 'react';
import type {
  AnchorMode,
  AppSettings,
  MinuteCycleKey,
  PinkRound,
  ProjectionWindow,
} from '../types/aviator.ts';
import {
  buildMinuteCycles,
  formatCountdown,
  formatMultiplier,
  formatTime,
  pad2,
} from '../utils/patterns.ts';
import {playChime, triggerVibration} from '../utils/sound.ts';

interface MinutagemViewProps {
  nowTs: number;
  rounds: PinkRound[];
  projections: ProjectionWindow[];
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
}

const ANCHOR_OPTIONS: {mode: AnchorMode; label: string}[] = [
  {mode: 'universal', label: 'Hora cheia'},
  {mode: 'midnight', label: 'Desde 00:00'},
  {mode: 'round', label: 'Última vela rosa'},
];

const CYCLE_COLORS: Record<MinuteCycleKey, {stroke: string; label: string}> = {
  5: {stroke: '#F43F8E', label: 'text-[#F43F8E]'},
  7: {stroke: '#F59E0B', label: 'text-amber-400'},
  10: {stroke: '#10B981', label: 'text-emerald-400'},
};

function formatTimerMMSS(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${pad2(mm)}:${pad2(ss)}`;
}

export function MinutagemView({
  nowTs,
  rounds,
  projections,
  settings,
  onUpdateSettings,
}: MinutagemViewProps) {
  const sortedRounds = useMemo(
    () => [...rounds].sort((a, b) => b.timestamp - a.timestamp),
    [rounds],
  );

  const selectedAnchorRound = useMemo(() => {
    if (sortedRounds.length === 0) return null;
    if (settings.anchorRoundId) {
      const found = sortedRounds.find((r) => r.id === settings.anchorRoundId);
      if (found) return found;
    }
    return sortedRounds[0];
  }, [sortedRounds, settings.anchorRoundId]);

  const effectiveAnchorMode: AnchorMode =
    settings.anchorMode === 'round' && !selectedAnchorRound ? 'universal' : settings.anchorMode;

  const {cycles, confluences, anchorDescription} = useMemo(
    () => buildMinuteCycles(nowTs, effectiveAnchorMode, selectedAnchorRound, projections),
    [nowTs, effectiveAnchorMode, selectedAnchorRound, projections],
  );

  // Trigger optional offline sound chime once per window transition
  const lastAlertRef = useRef<Record<string, boolean>>({});
  useEffect(() => {
    if (!settings.soundAlerts) return;
    for (const c of cycles) {
      const markKey = `${c.intervalMinutes}-${c.nextMarkTimestamp}`;
      if (c.secondsRemaining === 15 && !lastAlertRef.current[`${markKey}-soon`]) {
        lastAlertRef.current[`${markKey}-soon`] = true;
        playChime('soon');
      }
      if (c.secondsRemaining === 0 && !lastAlertRef.current[`${markKey}-hit`]) {
        lastAlertRef.current[`${markKey}-hit`] = true;
        const isConf = confluences.some(
          (conf) => Math.abs(conf.timestamp - c.nextMarkTimestamp) <= 60_000,
        );
        playChime(isConf ? 'confluence' : 'active');
        triggerVibration();
      }
    }
  }, [cycles, confluences, settings.soundAlerts]);

  // Build 60-minute visual ruler ticks relative to nowTs
  const rulerTicks = useMemo(() => {
    const horizonMs = 60 * 60 * 1000;
    const rows: {
      interval: MinuteCycleKey;
      positions: {pct: number; time: string; matchesProj: boolean}[];
    }[] = cycles.map((cycle) => {
      const stepMs = cycle.intervalMinutes * 60 * 1000;
      const positions: {pct: number; time: string; matchesProj: boolean}[] = [];
      let ts = cycle.nextMarkTimestamp;
      while (ts <= nowTs + horizonMs) {
        const pct = ((ts - nowTs) / horizonMs) * 100;
        const matchesProj = projections.some(
          (p) => p.status !== 'passed' && ts >= p.windowStart && ts <= p.windowEnd,
        );
        positions.push({
          pct,
          time: formatTime(ts, false),
          matchesProj,
        });
        ts += stepMs;
      }
      return {interval: cycle.intervalMinutes, positions};
    });
    return rows;
  }, [cycles, nowTs, projections]);

  const handleToggleSound = () => {
    const next = !settings.soundAlerts;
    onUpdateSettings({soundAlerts: next});
    if (next) {
      playChime('soon');
    }
  };

  return (
    <div className="space-y-6">
      {/* Live synchronized clock + anchor control */}
      <section className="rounded-xl border border-[#252A34] bg-[#14171C] p-5">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-medium text-[#A1AAB8]">
              Relógio em tempo real · {anchorDescription}
            </p>
            <div className="mt-1 font-mono text-4xl font-semibold tracking-tight text-[#F2F4F7] tabular-nums sm:text-5xl">
              {formatTime(nowTs, true)}
            </div>
            <p className="mt-1.5 text-xs text-[#727C8E]">
              Ciclos contínuos de 5, 7 e 10 minutos sincronizados segundo a segundo.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center lg:justify-end">
            <div
              className="flex flex-wrap items-center gap-1 rounded-lg bg-[#0D0F12] p-1"
              role="tablist"
              aria-label="Referência da minutagem"
            >
              {ANCHOR_OPTIONS.map((opt) => {
                const disabled = opt.mode === 'round' && sortedRounds.length === 0;
                return (
                  <button
                    key={opt.mode}
                    type="button"
                    role="tab"
                    disabled={disabled}
                    aria-selected={effectiveAnchorMode === opt.mode}
                    onClick={() => onUpdateSettings({anchorMode: opt.mode})}
                    className={`min-h-[38px] rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                      effectiveAnchorMode === opt.mode
                        ? 'bg-[#252A34] text-[#F2F4F7]'
                        : 'text-[#A1AAB8] hover:text-[#F2F4F7]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleToggleSound}
              className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                settings.soundAlerts
                  ? 'border-[#E11D74] bg-[#1F1219] text-[#F43F8E]'
                  : 'border-[#252A34] bg-[#0D0F12] text-[#A1AAB8] hover:text-[#F2F4F7]'
              }`}
              aria-pressed={settings.soundAlerts}
            >
              {settings.soundAlerts ? (
                <>
                  <Volume2 className="h-4 w-4" />
                  <span>Alerta sonoro ativo</span>
                </>
              ) : (
                <>
                  <VolumeX className="h-4 w-4" />
                  <span>Ativar alerta</span>
                </>
              )}
            </button>
          </div>
        </div>

        {effectiveAnchorMode === 'round' && sortedRounds.length > 0 && (
          <div className="mt-4 border-t border-[#252A34] pt-4 flex flex-wrap items-center gap-3">
            <label htmlFor="anchor-round-select" className="text-xs font-medium text-[#A1AAB8]">
              Contar 5, 7 e 10 min a partir de:
            </label>
            <select
              id="anchor-round-select"
              value={selectedAnchorRound?.id || ''}
              onChange={(e) => onUpdateSettings({anchorRoundId: e.target.value})}
              className="min-h-[40px] rounded-lg border border-[#252A34] bg-[#0D0F12] px-3 font-mono text-xs text-[#F2F4F7] tabular-nums focus:border-[#E11D74] focus:outline-none"
            >
              {sortedRounds.map((r) => (
                <option key={r.id} value={r.id}>
                  {formatMultiplier(r.multiplier)} · {r.roundNumber} · {formatTime(r.timestamp)}
                </option>
              ))}
            </select>
          </div>
        )}
      </section>

      {/* 3 live cycle cards: 5 min, 7 min, 10 min */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3" aria-label="Ciclos de minutagem">
        {cycles.map((cycle) => {
          const palette = CYCLE_COLORS[cycle.intervalMinutes];
          const radius = 50;
          const circumference = 2 * Math.PI * radius;
          const strokeDashoffset = circumference * (1 - cycle.progress);

          const stateLabel =
            cycle.state === 'active'
              ? 'Janela ativa'
              : cycle.state === 'soon'
                ? 'Atenção — próxima'
                : 'Aguardando';
          const stateClass =
            cycle.state === 'active'
              ? 'text-[#F43F8E] font-semibold'
              : cycle.state === 'soon'
                ? 'text-amber-400 font-semibold'
                : 'text-[#A1AAB8]';

          return (
            <article
              key={cycle.intervalMinutes}
              className={`rounded-xl border p-5 transition-colors ${
                cycle.state === 'active'
                  ? 'border-[#E11D74] bg-[#1A1217]'
                  : 'border-[#252A34] bg-[#14171C]'
              }`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-base font-semibold text-[#F2F4F7]">
                  Ciclo de {cycle.label}
                </h2>
                <span className={`text-xs ${stateClass}`}>{stateLabel}</span>
              </div>

              {/* Circular SVG progress ring */}
              <div className="my-5 flex items-center gap-5">
                <div className="relative flex h-[120px] w-[120px] shrink-0 items-center justify-center">
                  <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
                    <circle
                      cx="60"
                      cy="60"
                      r={radius}
                      fill="none"
                      stroke="#252A34"
                      strokeWidth="7"
                    />
                    <circle
                      cx="60"
                      cy="60"
                      r={radius}
                      fill="none"
                      stroke={palette.stroke}
                      strokeWidth="7"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={strokeDashoffset}
                      className="transition-[stroke-dashoffset] duration-300 ease-linear"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-mono text-2xl font-semibold text-[#F2F4F7] tabular-nums">
                      {formatTimerMMSS(cycle.secondsRemaining)}
                    </span>
                    <span className="text-[11px] text-[#727C8E]">restantes</span>
                  </div>
                </div>

                <div className="min-w-0">
                  <p className="text-xs text-[#727C8E]">Próxima marca</p>
                  <p className={`mt-0.5 font-mono text-2xl font-semibold tabular-nums ${palette.label}`}>
                    {formatTime(cycle.nextMarkTimestamp, effectiveAnchorMode === 'round')}
                  </p>
                  <p className="mt-2 text-xs text-[#727C8E]">Anterior</p>
                  <p className="font-mono text-xs text-[#A1AAB8] tabular-nums">
                    {formatTime(cycle.previousMarkTimestamp, effectiveAnchorMode === 'round')}
                  </p>
                </div>
              </div>

              {/* Next 6 marks list */}
              <div className="border-t border-[#252A34] pt-4">
                <p className="mb-2.5 text-xs font-medium text-[#A1AAB8]">Próximas 6 marcações</p>
                <div className="grid grid-cols-3 gap-x-3 gap-y-2">
                  {cycle.upcomingMarks.map((mark, idx) => (
                    <div key={`${cycle.intervalMinutes}-${mark.timestamp}`} className="min-w-0">
                      <div
                        className={`font-mono text-xs tabular-nums ${
                          mark.matchesProjection
                            ? 'font-semibold text-[#F43F8E]'
                            : idx === 0
                              ? 'font-semibold text-[#F2F4F7]'
                              : 'text-[#D0D5DD]'
                        }`}
                      >
                        {mark.timeFormatted}
                      </div>
                      <div className="text-[11px] text-[#727C8E]">
                        {mark.matchesProjection
                          ? `Conflui (${mark.matchedHorizon})`
                          : `+${mark.minutesFromNow}m`}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {/* Bottom split: 60-min live timeline + confluence list */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-[#252A34] bg-[#14171C] p-5 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-[#F2F4F7]">
                Linha do tempo (próximos 60 minutos)
              </h3>
              <p className="text-xs text-[#727C8E]">
                Barras verticais destacam momentos em que os ciclos coincidem.
              </p>
            </div>
            <span className="font-mono text-xs text-[#A1AAB8] tabular-nums">
              {formatTime(nowTs, false)} → {formatTime(nowTs + 60 * 60 * 1000, false)}
            </span>
          </div>

          <div className="space-y-4">
            {rulerTicks.map((row) => {
              const palette = CYCLE_COLORS[row.interval];
              return (
                <div key={row.interval} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className={`font-medium ${palette.label}`}>
                      {row.interval} minutos
                    </span>
                    <span className="font-mono text-[11px] text-[#727C8E] tabular-nums">
                      {row.positions.length} marcas
                    </span>
                  </div>
                  <div className="relative h-7 w-full rounded-md bg-[#0D0F12]">
                    {row.positions.map((pos, idx) => (
                      <div
                        key={`${row.interval}-${idx}`}
                        title={`${row.interval} min · ${pos.time}${pos.matchesProj ? ' (conflui com projeção 100x+)' : ''}`}
                        style={{left: `${pos.pct}%`}}
                        className="absolute top-1 bottom-1 -translate-x-1/2 flex flex-col items-center justify-center"
                      >
                        <div
                          className={`rounded-full ${
                            pos.matchesProj ? 'h-5 w-1.5 bg-[#F43F8E]' : 'h-3.5 w-1'
                          }`}
                          style={pos.matchesProj ? undefined : {backgroundColor: palette.stroke}}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}

            {/* Axis labels */}
            <div className="flex items-center justify-between font-mono text-[11px] text-[#727C8E] tabular-nums">
              <span>Agora</span>
              <span>+15 min</span>
              <span>+30 min</span>
              <span>+45 min</span>
              <span>+60 min</span>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-[#252A34] bg-[#14171C] p-5 lg:col-span-5">
          <h3 className="text-base font-semibold text-[#F2F4F7]">
            Confluências de minutagem
          </h3>
          <p className="mt-0.5 text-xs text-[#727C8E]">
            Próximos horários onde 2 ou 3 ciclos (5, 7 e 10 min) coincidem.
          </p>

          <div className="mt-4 divide-y divide-[#1E232C]">
            {confluences.map((conf) => (
              <div
                key={conf.timestamp}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div>
                  <div className="font-mono text-sm font-semibold text-[#F2F4F7] tabular-nums">
                    {formatTime(conf.timestamp, false)}
                  </div>
                  <div className="text-xs text-[#A1AAB8]">
                    {conf.label} · {conf.intervals.map((i) => `${i}m`).join(' + ')}
                  </div>
                </div>
                <span className="font-mono text-xs font-medium text-[#F43F8E] tabular-nums">
                  {formatCountdown(conf.timestamp, nowTs)}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
