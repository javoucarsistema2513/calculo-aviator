import {Download, Search, Trash2, Upload} from 'lucide-react';
import {useMemo, useRef, useState, type ChangeEvent} from 'react';
import type {PinkRound} from '../types/aviator.ts';
import {formatDateShort, formatMultiplier, formatTime} from '../utils/patterns.ts';

interface RecordsViewProps {
  rounds: PinkRound[];
  onDelete: (id: string) => void;
  onClearAll: () => void;
  onImport: (rounds: PinkRound[]) => void;
  onLoadSample: () => void;
}

type SortKey = 'newest' | 'multiplier' | 'round';

export function RecordsView({
  rounds,
  onDelete,
  onClearAll,
  onImport,
  onLoadSample,
}: RecordsViewProps) {
  const [search, setSearch] = useState('');
  const [houseFilter, setHouseFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<SortKey>('newest');
  const [confirmClear, setConfirmClear] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const uniqueHouses = useMemo(() => {
    const set = new Set<string>();
    for (const r of rounds) set.add(r.house);
    return Array.from(set).sort();
  }, [rounds]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = rounds.filter((r) => {
      if (houseFilter !== 'ALL' && r.house !== houseFilter) return false;
      if (!q) return true;
      return (
        r.roundNumber.toLowerCase().includes(q) ||
        r.house.toLowerCase().includes(q) ||
        (r.notes || '').toLowerCase().includes(q) ||
        formatMultiplier(r.multiplier).toLowerCase().includes(q)
      );
    });

    return list.sort((a, b) => {
      if (sortBy === 'multiplier') return b.multiplier - a.multiplier;
      if (sortBy === 'round') {
        const na = parseInt(a.roundNumber.replace(/\D/g, ''), 10) || 0;
        const nb = parseInt(b.roundNumber.replace(/\D/g, ''), 10) || 0;
        return nb - na;
      }
      return b.timestamp - a.timestamp;
    });
  }, [rounds, search, houseFilter, sortBy]);

  const handleExport = () => {
    const payload = JSON.stringify(
      {exportedAt: new Date().toISOString(), app: 'RosaRadar', rounds},
      null,
      2,
    );
    const blob = new Blob([payload], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rosaradar-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback('Backup exportado em JSON.');
    window.setTimeout(() => setFeedback(null), 3000);
  };

  const handleImportChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed) ? parsed : parsed?.rounds;
      if (!Array.isArray(list)) {
        setFeedback('Arquivo inválido. Selecione um backup exportado pelo RosaRadar.');
        return;
      }
      const valid: PinkRound[] = list.filter(
        (item): item is PinkRound =>
          typeof item === 'object' &&
          item !== null &&
          typeof item.multiplier === 'number' &&
          typeof item.timestamp === 'number' &&
          typeof item.roundNumber === 'string',
      ).map((item) => ({
        ...item,
        id: item.id || `imp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        house: item.house || 'Universal (Qualquer Casa)',
        createdAt: item.createdAt || Date.now(),
      }));
      onImport(valid);
      setFeedback(`${valid.length} registros importados com sucesso.`);
    } catch {
      setFeedback('Não foi possível ler o arquivo JSON.');
    } finally {
      e.target.value = '';
      window.setTimeout(() => setFeedback(null), 4000);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-[#252A34] bg-[#14171C]">
        <div className="flex flex-col gap-4 border-b border-[#252A34] p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#F2F4F7]">Histórico de velas rosas</h2>
            <p className="mt-0.5 text-xs text-[#727C8E]">
              {rounds.length} {rounds.length === 1 ? 'registro salvo localmente' : 'registros salvos localmente'} · backup offline em JSON
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#252A34] bg-[#0D0F12] px-3.5 py-2 text-xs font-medium text-[#F2F4F7] transition-colors hover:border-[#343B49] cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Importar</span>
            </button>
            <button
              type="button"
              onClick={handleExport}
              disabled={rounds.length === 0}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#252A34] bg-[#0D0F12] px-3.5 py-2 text-xs font-medium text-[#F2F4F7] transition-colors hover:border-[#343B49] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Exportar JSON</span>
            </button>
            {rounds.length > 0 && !confirmClear && (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#252A34] bg-[#0D0F12] px-3.5 py-2 text-xs font-medium text-rose-300 transition-colors hover:border-rose-500/50 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Limpar tudo</span>
              </button>
            )}
            {confirmClear && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClearAll();
                    setConfirmClear(false);
                  }}
                  className="min-h-[40px] rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-500 cursor-pointer"
                >
                  Confirmar limpeza
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="min-h-[40px] rounded-lg border border-[#343B49] px-3 text-xs text-[#A1AAB8] hover:text-white cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Search, house filter & sort toolbar */}
        <div className="flex flex-col gap-3 border-b border-[#252A34] px-5 py-3.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#727C8E]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por rodada, casa ou observação..."
              className="min-h-[40px] w-full rounded-lg border border-[#252A34] bg-[#0D0F12] pl-9 pr-3 text-xs text-[#F2F4F7] placeholder:text-[#6E788A] focus:border-[#E11D74] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            {uniqueHouses.length > 1 && (
              <select
                aria-label="Filtrar histórico por casa"
                value={houseFilter}
                onChange={(e) => setHouseFilter(e.target.value)}
                className="min-h-[40px] rounded-lg border border-[#252A34] bg-[#0D0F12] px-3 text-xs text-[#F2F4F7] focus:border-[#E11D74] focus:outline-none"
              >
                <option value="ALL">Todas as casas</option>
                {uniqueHouses.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            )}

            <select
              aria-label="Ordenar registros"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="min-h-[40px] rounded-lg border border-[#252A34] bg-[#0D0F12] px-3 text-xs text-[#F2F4F7] focus:border-[#E11D74] focus:outline-none"
            >
              <option value="newest">Mais recentes</option>
              <option value="multiplier">Maior vela</option>
              <option value="round">Número da rodada</option>
            </select>
          </div>
        </div>

        {feedback && (
          <div className="border-b border-[#252A34] bg-[#1A1E26] px-5 py-2.5 text-xs text-emerald-300">
            {feedback}
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <p className="text-sm font-medium text-[#F2F4F7]">
              {rounds.length === 0
                ? 'Seu histórico está vazio'
                : 'Nenhum registro corresponde à busca'}
            </p>
            <p className="mt-1 text-xs text-[#A1AAB8]">
              {rounds.length === 0
                ? 'Registre velas rosas na aba Padrões 100x ou carregue exemplos para explorar.'
                : 'Tente limpar os filtros para visualizar todos os registros.'}
            </p>
            {rounds.length === 0 && (
              <button
                type="button"
                onClick={onLoadSample}
                className="mt-4 inline-flex min-h-[40px] items-center rounded-lg border border-[#343B49] bg-[#1A1E26] px-4 text-xs font-semibold text-[#F2F4F7] hover:border-[#E11D74] cursor-pointer"
              >
                Carregar 3 exemplos
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#252A34] text-xs font-medium text-[#727C8E]">
                  <th className="px-5 py-3">Data e Hora</th>
                  <th className="px-3 py-3">Rodada</th>
                  <th className="px-3 py-3">Vela Rosa</th>
                  <th className="px-3 py-3">Casa</th>
                  <th className="px-3 py-3">Observação</th>
                  <th className="px-5 py-3 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E232C]">
                {filtered.map((round) => (
                  <tr key={round.id} className="transition-colors hover:bg-[#191D24]">
                    <td className="px-5 py-3.5 font-mono text-xs text-[#F2F4F7] tabular-nums">
                      {formatTime(round.timestamp)} · {formatDateShort(round.timestamp)}
                    </td>
                    <td className="px-3 py-3.5 font-mono text-xs text-[#D0D5DD] tabular-nums">
                      {round.roundNumber}
                    </td>
                    <td className="px-3 py-3.5 font-mono text-sm font-semibold text-[#F43F8E] tabular-nums">
                      {formatMultiplier(round.multiplier)}
                    </td>
                    <td className="px-3 py-3.5 text-xs text-[#A1AAB8]">{round.house}</td>
                    <td className="px-3 py-3.5 text-xs text-[#727C8E]">
                      {round.notes || '—'}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => onDelete(round.id)}
                        className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[#727C8E] transition-colors hover:bg-[#252A34] hover:text-rose-400 cursor-pointer"
                        aria-label={`Remover rodada ${round.roundNumber}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
