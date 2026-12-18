import {useMemo, useState} from 'react';
import type {AppSettings, PinkRound, ProjectionWindow} from '../types/aviator.ts';
import {
  buildHourlyDistribution,
  formatMultiplier,
  formatTime,
  getHotMinutes,
  pad2,
} from '../utils/patterns.ts';

interface HourlyMapViewProps {
  nowTs: number;
  rounds: PinkRound[];
  projections: ProjectionWindow[];
  settings: AppSettings;
  effectiveCadence: number;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
}

export function HourlyMapView({
  nowTs,
  rounds,
  projections,
  settings,
  effectiveCadence,
  onUpdateSettings,
}: HourlyMapViewProps) {
  const currentHour = new Date(nowTs).getHours();
  const [selectedHour, setSelectedHour] = useState<number>(currentHour);

  const hourly = useMemo(
    () => buildHourlyDistribution(rounds, projections),
    [rounds, projections],
  );

  const maxBucketValue = useMemo(() => {
    let max = 1;
    for (const b of hourly) {
      max = Math.max(max, b.loggedCount, b.projectedCount);
    }
    return max;
  }, [hourly]);

  const hotMinutes = useMemo(() => getHotMinutes(rounds), [rounds]);
  const activeBucket = hourly[selectedHour] || hourly[0];

  const activeHourProjections = useMemo(
    () =>
      projections.filter(
        (p) => p.status !== 'passed' && new Date(p.targetTimestamp).getHours() === selectedHour,
      ),
    [projections, selectedHour],
  );

  return (
    <div className="space-y-6">
      {/* 24-hour distribution chart */}
      <section className="rounded-xl border border-[#252A34] bg-[#14171C] p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[#F2F4F7]">
              Mapa de distribuição 24 horas
            </h2>
            <p className="mt-0.5 text-xs text-[#A1AAB8]">
              Toque em uma hora para ver as velas registradas e projeções futuras daquela faixa.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-[#A1AAB8]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#E11D74]" />
              Registradas
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#4B5565]" />
              Projeções
            </span>
          </div>
        </div>

        <div className="mt-6 overflow-x-auto pb-2">
          <div className="grid min-w-[640px] grid-cols-24 items-end gap-1.5" style={{height: '190px'}}>
            {hourly.map((bucket) => {
              const loggedPct = Math.round((bucket.loggedCount / maxBucketValue) * 100);
              const projPct = Math.round((bucket.projectedCount / maxBucketValue) * 100);
              const isSelected = bucket.hour === selectedHour;
              const isNow = bucket.hour === currentHour;

              return (
                <button
                  key={bucket.hour}
                  type="button"
                  onClick={() => setSelectedHour(bucket.hour)}
                  aria-label={`Hora ${bucket.label}: ${bucket.loggedCount} registradas e ${bucket.projectedCount} projeções`}
                  className={`group flex h-full flex-col items-center justify-end gap-1 rounded-md px-0.5 py-1 transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#22141C]' : 'hover:bg-[#1A1E26]'
                  }`}
                >
                  <div className="flex h-[140px] w-full items-end justify-center gap-0.5">
                    <div
                      className="w-2 rounded-t-sm bg-[#E11D74] transition-opacity"
                      style={{
                        height: bucket.loggedCount > 0 ? `${Math.max(10, loggedPct)}%` : '2px',
                        opacity: bucket.loggedCount > 0 ? 1 : 0.16,
                      }}
                    />
                    <div
                      className="w-2 rounded-t-sm bg-[#64748B] transition-opacity"
                      style={{
                        height: bucket.projectedCount > 0 ? `${Math.max(10, projPct)}%` : '2px',
                        opacity: bucket.projectedCount > 0 ? 0.9 : 0.16,
                      }}
                    />
                  </div>
                  <span
                    className={`font-mono text-[10px] tabular-nums ${
                      isNow
                        ? 'font-semibold text-[#F43F8E]'
                        : isSelected
                          ? 'font-semibold text-[#F2F4F7]'
                          : 'text-[#727C8E]'
                    }`}
                  >
                    {pad2(bucket.hour)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected hour detail */}
        <div className="mt-4 border-t border-[#252A34] pt-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#F2F4F7]">
              Faixa das {pad2(selectedHour)}:00 às {pad2(selectedHour)}:59
              {selectedHour === currentHour ? ' · hora atual' : ''}
            </h3>
            <span className="font-mono text-xs text-[#A1AAB8] tabular-nums">
              {activeBucket.loggedCount} registradas · {activeHourProjections.length} projeções
            </span>
          </div>

          {activeBucket.rounds.length === 0 && activeHourProjections.length === 0 ? (
            <p className="mt-2 text-xs text-[#727C8E]">
              Nenhuma vela rosa registrada ou janela projetada para esta hora.
            </p>
          ) : (
            <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
              {activeBucket.rounds.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-medium text-[#A1AAB8]">Velas registradas</p>
                  <div className="divide-y divide-[#1E232C]">
                    {activeBucket.rounds.map((r) => (
                      <div key={r.id} className="flex items-center justify-between py-2 text-xs">
                        <span className="font-mono text-[#F2F4F7] tabular-nums">
                          {formatTime(r.timestamp)} · {r.roundNumber}
                        </span>
                        <span className="font-mono font-semibold text-[#F43F8E] tabular-nums">
                          {formatMultiplier(r.multiplier)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeHourProjections.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-medium text-[#A1AAB8]">Projeções nesta hora</p>
                  <div className="divide-y divide-[#1E232C]">
                    {activeHourProjections.slice(0, 6).map((p) => (
                      <div key={p.id} className="flex items-center justify-between py-2 text-xs">
                        <span className="font-mono text-[#F2F4F7] tabular-nums">
                          {formatTime(p.targetTimestamp, false)} · padrão {p.horizonLabel}
                        </span>
                        <span className="font-mono text-[#A1AAB8] tabular-nums">
                          {formatMultiplier(p.sourceMultiplier)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Bottom split: hot minutes + universal calculation settings */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-[#252A34] bg-[#14171C] p-5 lg:col-span-6">
          <h3 className="text-base font-semibold text-[#F2F4F7]">Minutos mais recorrentes</h3>
          <p className="mt-0.5 text-xs text-[#727C8E]">
            Finais de minuto que mais se repetem nas suas velas registradas.
          </p>

          {hotMinutes.length === 0 ? (
            <p className="mt-6 text-xs text-[#727C8E]">
              Registre velas na aba Padrões 100x para calcular os minutos mais recorrentes.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {hotMinutes.map((item) => {
                const widthPct = Math.round((item.count / hotMinutes[0].count) * 100);
                return (
                  <div key={item.minute} className="space-y-1">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="font-mono font-semibold text-[#F2F4F7] tabular-nums">
                        Minuto :{pad2(item.minute)}
                      </span>
                      <span className="font-mono text-[#A1AAB8] tabular-nums">
                        {item.count}× · média {formatMultiplier(item.avgMultiplier)}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#0D0F12]">
                      <div
                        className="h-2 rounded-full bg-[#E11D74]"
                        style={{width: `${widthPct}%`}}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-[#252A34] bg-[#14171C] p-5 lg:col-span-6">
          <h3 className="text-base font-semibold text-[#F2F4F7]">
            Parâmetros universais de cálculo
          </h3>
          <p className="mt-0.5 text-xs text-[#727C8E]">
            Ajuste conforme a velocidade das rodadas na sua casa de preferência.
          </p>

          <div className="mt-5 space-y-5">
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <label
                  htmlFor="avg-round-seconds"
                  className="text-xs font-medium text-[#D0D5DD]"
                >
                  Duração média por rodada
                </label>
                <span className="font-mono text-xs font-semibold text-[#F43F8E] tabular-nums">
                  {settings.avgRoundSeconds}s (auto: {effectiveCadence.toFixed(1).replace('.', ',')}s)
                </span>
              </div>
              <input
                id="avg-round-seconds"
                type="range"
                min={10}
                max={45}
                step={1}
                value={settings.avgRoundSeconds}
                onChange={(e) =>
                  onUpdateSettings({avgRoundSeconds: parseInt(e.target.value, 10)})
                }
                className="mt-2 w-full accent-[#E11D74] cursor-pointer"
              />
              <p className="mt-1 text-[11px] text-[#727C8E]">
                Usado para estimar o número das rodadas futuras. Quando há 2 ou mais registros
                na mesma casa, a cadência é refinada automaticamente.
              </p>
            </div>

            <div>
              <div className="flex items-baseline justify-between gap-2">
                <label
                  htmlFor="tolerance-minutes"
                  className="text-xs font-medium text-[#D0D5DD]"
                >
                  Tolerância da janela projetada
                </label>
                <span className="font-mono text-xs font-semibold text-[#F43F8E] tabular-nums">
                  ±{settings.windowToleranceMinutes} min
                </span>
              </div>
              <input
                id="tolerance-minutes"
                type="range"
                min={1}
                max={5}
                step={1}
                value={settings.windowToleranceMinutes}
                onChange={(e) =>
                  onUpdateSettings({windowToleranceMinutes: parseInt(e.target.value, 10)})
                }
                className="mt-2 w-full accent-[#E11D74] cursor-pointer"
              />
              <p className="mt-1 text-[11px] text-[#727C8E]">
                Define a margem antes e depois do horário central em todas as projeções de 1h,
                2h, 12h e 24h.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
