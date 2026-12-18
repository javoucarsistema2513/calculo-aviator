import {Share2, Sparkles} from 'lucide-react';
import {useMemo, useState} from 'react';
import {
  HORIZON_META,
  type AppSettings,
  type HorizonKey,
  type PinkRound,
  type ProjectionWindow,
} from '../types/aviator.ts';
import {
  formatCountdown,
  formatDateShort,
  formatMultiplier,
  formatTime,
} from '../utils/patterns.ts';
import {RoundForm} from './RoundForm.tsx';
import {ShareProjectionsModal} from './ShareProjectionsModal.tsx';

interface ProjectionsViewProps {
  nowTs: number;
  rounds: PinkRound[];
  projections: ProjectionWindow[];
  settings: AppSettings;
  effectiveCadence: number;
  houseFilter: string;
  onHouseFilterChange: (house: string) => void;
  onAddRound: (round: PinkRound) => void;
  onDefaultHouseChange: (house: string) => void;
  onLoadSample: () => void;
}

const HORIZON_FILTERS: {key: 'all' | HorizonKey; label: string}[] = [
  {key: 'all', label: 'Todos'},
  {key: '1h', label: '1h'},
  {key: '2h', label: '2h'},
  {key: '12h', label: '12h'},
  {key: '24h', label: '24h'},
];

function getStatusMeta(status: ProjectionWindow['status']): {
  label: string;
  textClass: string;
} {
  switch (status) {
    case 'active':
      return {label: 'Em janela', textClass: 'text-[#F43F8E] font-semibold'};
    case 'soon':
      return {label: 'Próxima', textClass: 'text-amber-400 font-semibold'};
    case 'passed':
      return {label: 'Encerrada', textClass: 'text-[#727C8E]'};
    default:
      return {label: 'Aguardando', textClass: 'text-[#A1AAB8]'};
  }
}

export function ProjectionsView({
  nowTs,
  rounds,
  projections,
  settings,
  effectiveCadence,
  houseFilter,
  onHouseFilterChange,
  onAddRound,
  onDefaultHouseChange,
  onLoadSample,
}: ProjectionsViewProps) {
  const [horizonFilter, setHorizonFilter] = useState<'all' | HorizonKey>('all');
  const [shareOpen, setShareOpen] = useState(false);
  const [shareSingle, setShareSingle] = useState<ProjectionWindow | null>(null);

  const openShareAll = () => {
    setShareSingle(null);
    setShareOpen(true);
  };

  const openShareSingle = (win: ProjectionWindow) => {
    setShareSingle(win);
    setShareOpen(true);
  };

  const uniqueHouses = useMemo(() => {
    const set = new Set<string>();
    for (const r of rounds) set.add(r.house);
    return Array.from(set).sort();
  }, [rounds]);

  const filteredProjections = useMemo(() => {
    if (horizonFilter === 'all') return projections;
    return projections.filter((p) => p.horizon === horizonFilter);
  }, [projections, horizonFilter]);

  // Nearest active/soon/upcoming window for each of the 4 horizons (1h, 2h, 12h, 24h)
  const nearestByHorizon = useMemo(() => {
    const keys: HorizonKey[] = ['1h', '2h', '12h', '24h'];
    return keys.map((key) => {
      const match =
        projections.find((p) => p.horizon === key && p.status !== 'passed') ||
        projections.find((p) => p.horizon === key) ||
        null;
      return {key, meta: HORIZON_META[key], window: match};
    });
  }, [projections]);

  const nextOverall = useMemo(
    () => projections.find((p) => p.status !== 'passed') || null,
    [projections],
  );

  const countAbove100 = useMemo(
    () => rounds.filter((r) => r.multiplier >= 100).length,
    [rounds],
  );

  const maxMultiplier = useMemo(
    () => rounds.reduce((max, r) => (r.multiplier > max ? r.multiplier : max), 0),
    [rounds],
  );

  return (
    <div className="space-y-6">
      {/* KPI strip across full width */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-[#252A34] bg-[#14171C] p-4">
          <p className="text-xs text-[#A1AAB8]">Próxima janela</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#F43F8E] tabular-nums">
            {nextOverall ? formatTime(nextOverall.targetTimestamp, false) : '--:--'}
          </p>
          <p className="mt-1 font-mono text-xs text-[#727C8E] tabular-nums">
            {nextOverall
              ? nextOverall.status === 'active'
                ? `Em janela · padrão ${nextOverall.horizonLabel}`
                : `em ${formatCountdown(nextOverall.windowStart, nowTs)} · ${nextOverall.horizonLabel}`
              : 'Sem registros'}
          </p>
        </div>

        <div className="rounded-xl border border-[#252A34] bg-[#14171C] p-4">
          <p className="text-xs text-[#A1AAB8]">Velas 100x+ salvas</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#F2F4F7] tabular-nums">
            {countAbove100}
          </p>
          <p className="mt-1 text-xs text-[#727C8E]">
            {rounds.length} {rounds.length === 1 ? 'registro total' : 'registros totais'}
          </p>
        </div>

        <div className="rounded-xl border border-[#252A34] bg-[#14171C] p-4">
          <p className="text-xs text-[#A1AAB8]">Maior vela registrada</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#F2F4F7] tabular-nums">
            {maxMultiplier > 0 ? formatMultiplier(maxMultiplier) : '—'}
          </p>
          <p className="mt-1 text-xs text-[#727C8E]">
            {uniqueHouses.length > 0
              ? `${uniqueHouses.length} ${uniqueHouses.length === 1 ? 'casa' : 'casas'}`
              : 'Universal'}
          </p>
        </div>

        <div className="rounded-xl border border-[#252A34] bg-[#14171C] p-4">
          <p className="text-xs text-[#A1AAB8]">Cadência média</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#F2F4F7] tabular-nums">
            {effectiveCadence.toFixed(1).replace('.', ',')}s
          </p>
          <p className="mt-1 text-xs text-[#727C8E]">
            por rodada · janela ±{settings.windowToleranceMinutes} min
          </p>
        </div>
      </div>

      {/* Main 2-column split */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="lg:col-span-4 lg:sticky lg:top-20">
          <RoundForm
            defaultHouse={settings.defaultHouse}
            onAdd={onAddRound}
            onHouseChange={onDefaultHouseChange}
          />
        </div>

        <div className="space-y-6 lg:col-span-8">
          {/* Horizon summary row (1h, 2h, 12h, 24h) */}
          <section aria-label="Resumo dos ciclos horários">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-[#F2F4F7]">
                  Projeções por padrão horário
                </h2>
                <p className="text-xs text-[#A1AAB8]">
                  Baseado nos ciclos de 1h, 2h, 12h e 24h a partir das suas velas registradas.
                </p>
              </div>
              {uniqueHouses.length > 1 && (
                <select
                  aria-label="Filtrar por casa"
                  value={houseFilter}
                  onChange={(e) => onHouseFilterChange(e.target.value)}
                  className="min-h-[38px] rounded-lg border border-[#252A34] bg-[#14171C] px-3 text-xs text-[#F2F4F7] focus:border-[#E11D74] focus:outline-none"
                >
                  <option value="ALL">Todas as casas</option>
                  {uniqueHouses.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {nearestByHorizon.map(({key, meta, window: win}) => {
                const statusInfo = win ? getStatusMeta(win.status) : null;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setHorizonFilter(horizonFilter === key ? 'all' : key)}
                    className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                      horizonFilter === key
                        ? 'border-[#E11D74] bg-[#1A131A]'
                        : 'border-[#252A34] bg-[#14171C] hover:border-[#343B49]'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-semibold text-[#F2F4F7]">{meta.label}</span>
                      {statusInfo ? (
                        <span className={`text-xs ${statusInfo.textClass}`}>
                          {statusInfo.label}
                        </span>
                      ) : (
                        <span className="text-xs text-[#727C8E]">Aguardando dados</span>
                      )}
                    </div>

                    {win ? (
                      <>
                        <div className="mt-3 flex items-baseline justify-between gap-3">
                          <span className="font-mono text-2xl font-semibold text-[#F2F4F7] tabular-nums">
                            {formatTime(win.targetTimestamp, false)}
                          </span>
                          <span className="font-mono text-sm font-medium text-[#F43F8E] tabular-nums">
                            {win.status === 'active'
                              ? 'AGORA'
                              : formatCountdown(win.windowStart, nowTs)}
                          </span>
                        </div>
                        <p className="mt-2 font-mono text-xs text-[#A1AAB8] tabular-nums">
                          {formatTime(win.windowStart, false)} – {formatTime(win.windowEnd, false)} ·{' '}
                          {formatDateShort(win.targetTimestamp)}
                          {win.estimatedRoundNumber ? ` · ~${win.estimatedRoundNumber}` : ''}
                        </p>
                        <p className="mt-1 text-xs text-[#727C8E]">
                          Origem: {formatMultiplier(win.sourceMultiplier)} às{' '}
                          {formatTime(win.sourceTimestamp, false)}
                          {win.confluenceCount > 1
                            ? ` · Confluência (${win.confluenceCount} velas)`
                            : ''}
                        </p>
                      </>
                    ) : (
                      <p className="mt-3 text-xs text-[#727C8E]">{meta.description}</p>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Detailed upcoming windows table */}
          <section className="rounded-xl border border-[#252A34] bg-[#14171C]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#252A34] px-5 py-4">
              <div>
                <h3 className="text-base font-semibold text-[#F2F4F7]">
                  Próximas janelas projetadas
                </h3>
                <p className="text-xs text-[#727C8E]">
                  {filteredProjections.length}{' '}
                  {filteredProjections.length === 1 ? 'janela calculada' : 'janelas calculadas'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div
                  className="flex items-center gap-1 rounded-lg bg-[#0D0F12] p-1"
                  role="tablist"
                  aria-label="Filtrar por padrão de horas"
                >
                  {HORIZON_FILTERS.map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      role="tab"
                      aria-selected={horizonFilter === f.key}
                      onClick={() => setHorizonFilter(f.key)}
                      className={`min-h-[34px] rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        horizonFilter === f.key
                          ? 'bg-[#252A34] text-[#F2F4F7]'
                          : 'text-[#A1AAB8] hover:text-[#F2F4F7]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={openShareAll}
                  disabled={filteredProjections.length === 0}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#343B49] bg-[#1A1E26] px-3.5 py-2 text-xs font-semibold text-[#F2F4F7] transition-colors hover:border-[#E11D74] hover:text-white disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Share2 className="h-3.5 w-3.5 text-[#F43F8E]" />
                  <span>Compartilhar</span>
                </button>
              </div>
            </div>

            {filteredProjections.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <p className="text-sm font-medium text-[#F2F4F7]">
                  Nenhuma vela rosa registrada ainda
                </p>
                <p className="mx-auto mt-1.5 max-w-md text-xs text-[#A1AAB8]">
                  Adicione o número da rodada, a hora exata e o multiplicador acima de 100x para
                  visualizar automaticamente os padrões de 1h, 2h, 12h e 24h.
                </p>
                <button
                  type="button"
                  onClick={onLoadSample}
                  className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#343B49] bg-[#1A1E26] px-4 py-2 text-xs font-semibold text-[#F2F4F7] transition-colors hover:border-[#E11D74] hover:text-white cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#F43F8E]" />
                  <span>Carregar 3 exemplos para testar</span>
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#252A34] text-xs font-medium text-[#727C8E]">
                      <th className="px-5 py-3">Janela</th>
                      <th className="px-3 py-3">Ciclo</th>
                      <th className="px-3 py-3">Rodada est.</th>
                      <th className="px-3 py-3">Origem</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-3 py-3 text-right">Contagem</th>
                      <th className="px-4 py-3 text-right">Enviar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E232C]">
                    {filteredProjections.slice(0, 24).map((win) => {
                      const status = getStatusMeta(win.status);
                      return (
                        <tr
                          key={win.id}
                          className={`transition-colors hover:bg-[#191D24] ${
                            win.status === 'active' ? 'bg-[#1F1219]' : ''
                          }`}
                        >
                          <td className="px-5 py-3.5">
                            <div className="font-mono text-sm font-semibold text-[#F2F4F7] tabular-nums">
                              {formatTime(win.targetTimestamp, false)}
                            </div>
                            <div className="font-mono text-xs text-[#727C8E] tabular-nums">
                              {formatTime(win.windowStart, false)}–{formatTime(win.windowEnd, false)}{' '}
                              · {formatDateShort(win.targetTimestamp)}
                            </div>
                          </td>
                          <td className="px-3 py-3.5">
                            <div className="text-xs font-medium text-[#F2F4F7]">
                              {win.horizonLabel}
                            </div>
                            <div className="text-xs text-[#727C8E]">
                              {win.confluenceCount > 1
                                ? `Confluência (${win.confluenceCount}×)`
                                : win.basisLabel}
                            </div>
                          </td>
                          <td className="px-3 py-3.5 font-mono text-xs text-[#D0D5DD] tabular-nums">
                            {win.estimatedRoundNumber || '—'}
                          </td>
                          <td className="px-3 py-3.5">
                            <div className="font-mono text-xs font-semibold text-[#F43F8E] tabular-nums">
                              {formatMultiplier(win.sourceMultiplier)}
                            </div>
                            <div className="text-xs text-[#727C8E]">
                              {win.sourceHouse === 'Universal (Qualquer Casa)'
                                ? 'Universal'
                                : win.sourceHouse}{' '}
                              · {formatTime(win.sourceTimestamp, false)}
                            </div>
                          </td>
                          <td className="px-3 py-3.5">
                            <span className={`text-xs ${status.textClass}`}>{status.label}</span>
                          </td>
                          <td className="px-3 py-3.5 text-right font-mono text-xs font-medium text-[#F2F4F7] tabular-nums">
                            {win.status === 'active'
                              ? 'AGORA'
                              : win.status === 'passed'
                                ? '—'
                                : formatCountdown(win.windowStart, nowTs)}
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => openShareSingle(win)}
                              aria-label={`Compartilhar janela das ${formatTime(win.targetTimestamp, false)}`}
                              className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[#A1AAB8] transition-colors hover:bg-[#252A34] hover:text-[#F43F8E] cursor-pointer"
                            >
                              <Share2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <p className="text-xs leading-relaxed text-[#727C8E]">
            Aviso de transparência: jogos crash utilizam geração aleatória auditável (RNG). As
            janelas exibidas organizam padrões históricos de horário e intervalos registrados por
            você para acompanhamento estatístico — não garantem multiplicadores futuros.
          </p>
        </div>
      </div>

      <ShareProjectionsModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        projections={projections}
        singleWindow={shareSingle}
        initialHorizon={horizonFilter}
        houseFilter={houseFilter}
        nowTs={nowTs}
        settings={settings}
      />
    </div>
  );
}
