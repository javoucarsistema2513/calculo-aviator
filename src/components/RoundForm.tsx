import {Clock, Plus} from 'lucide-react';
import {useState, type FormEvent} from 'react';
import {HOUSE_PRESETS, type PinkRound} from '../types/aviator.ts';
import {formatDateInputValue, formatTimeInputValue} from '../utils/patterns.ts';

interface RoundFormProps {
  defaultHouse: string;
  onAdd: (round: PinkRound) => void;
  onHouseChange: (house: string) => void;
  compact?: boolean;
}

export function RoundForm({defaultHouse, onAdd, onHouseChange, compact = false}: RoundFormProps) {
  const now = Date.now();
  const [roundNumber, setRoundNumber] = useState('');
  const [multiplierRaw, setMultiplierRaw] = useState('');
  const [dateStr, setDateStr] = useState(() => formatDateInputValue(now));
  const [timeStr, setTimeStr] = useState(() => formatTimeInputValue(now));
  const [house, setHouse] = useState(defaultHouse);
  const [customHouse, setCustomHouse] = useState('');
  const [notes, setNotes] = useState('');
  const [allowUnder100, setAllowUnder100] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const isCustomHouse = house === '__custom__';

  const handleFillNow = () => {
    const current = Date.now();
    setDateStr(formatDateInputValue(current));
    setTimeStr(formatTimeInputValue(current));
    setError(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const trimmedRound = roundNumber.trim();
    if (!trimmedRound) {
      setError('Informe o número da rodada.');
      return;
    }

    const normalizedMult = multiplierRaw.trim().replace(/\s/g, '').replace(/[xX]$/, '').replace(',', '.');
    const multiplier = parseFloat(normalizedMult);
    if (!Number.isFinite(multiplier) || multiplier <= 0) {
      setError('Informe um multiplicador válido (ex.: 148,50).');
      return;
    }
    if (!allowUnder100 && multiplier < 100) {
      setError('Este modo registra velas rosas acima de 100x. Marque a opção abaixo para registrar abaixo de 100x.');
      return;
    }

    if (!dateStr || !timeStr) {
      setError('Informe a data e a hora exata da vela.');
      return;
    }

    const timeParts = timeStr.split(':').map((p) => parseInt(p, 10));
    const dateParts = dateStr.split('-').map((p) => parseInt(p, 10));
    if (
      dateParts.length !== 3 ||
      timeParts.length < 2 ||
      dateParts.some((n) => !Number.isFinite(n)) ||
      timeParts.some((n) => !Number.isFinite(n))
    ) {
      setError('Data ou hora inválida.');
      return;
    }

    const [year, month, day] = dateParts;
    const [hour, minute, second = 0] = timeParts;
    const dt = new Date(year, month - 1, day, hour, minute, second, 0);
    if (Number.isNaN(dt.getTime())) {
      setError('Não foi possível interpretar a data/hora informada.');
      return;
    }

    const resolvedHouse = isCustomHouse
      ? customHouse.trim() || 'Universal (Qualquer Casa)'
      : house;

    const entry: PinkRound = {
      id: `r-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      roundNumber: trimmedRound.startsWith('#') ? trimmedRound : `#${trimmedRound}`,
      multiplier: Math.round(multiplier * 100) / 100,
      timestamp: dt.getTime(),
      house: resolvedHouse,
      notes: notes.trim() || undefined,
      createdAt: Date.now(),
    };

    onAdd(entry);
    onHouseChange(resolvedHouse);
    setRoundNumber('');
    setMultiplierRaw('');
    setNotes('');
    setSuccessMsg(`Vela ${multiplier.toFixed(2).replace('.', ',')}x registrada. Projeções 1h, 2h, 12h e 24h atualizadas.`);
    window.setTimeout(() => setSuccessMsg(null), 4000);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-[#252A34] bg-[#14171C] p-5"
      noValidate
    >
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-[#F2F4F7]">Registrar vela rosa</h2>
        <p className="mt-1 text-xs text-[#A1AAB8]">
          Informe a rodada, a hora e a vela acima de 100x para gerar os ciclos de 1h, 2h, 12h e 24h.
        </p>
      </div>

      <div className={`grid gap-4 ${compact ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
        <div>
          <label htmlFor="house-select" className="mb-1.5 block text-xs font-medium text-[#A1AAB8]">
            Casa / Plataforma
          </label>
          <select
            id="house-select"
            value={house}
            onChange={(e) => setHouse(e.target.value)}
            className="min-h-[44px] w-full rounded-lg border border-[#252A34] bg-[#0D0F12] px-3 text-sm text-[#F2F4F7] focus:border-[#E11D74] focus:outline-none"
          >
            {HOUSE_PRESETS.map((preset) => (
              <option key={preset} value={preset}>
                {preset}
              </option>
            ))}
            <option value="__custom__">Outra casa (digitar)</option>
          </select>
        </div>

        {isCustomHouse && (
          <div>
            <label htmlFor="custom-house" className="mb-1.5 block text-xs font-medium text-[#A1AAB8]">
              Nome da casa
            </label>
            <input
              id="custom-house"
              type="text"
              value={customHouse}
              onChange={(e) => setCustomHouse(e.target.value)}
              placeholder="Ex.: Pixbet, KTO..."
              className="min-h-[44px] w-full rounded-lg border border-[#252A34] bg-[#0D0F12] px-3 text-sm text-[#F2F4F7] placeholder:text-[#6E788A] focus:border-[#E11D74] focus:outline-none"
            />
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="round-number" className="mb-1.5 block text-xs font-medium text-[#A1AAB8]">
              Número da rodada
            </label>
            <input
              id="round-number"
              type="text"
              inputMode="numeric"
              value={roundNumber}
              onChange={(e) => setRoundNumber(e.target.value)}
              placeholder="4829104"
              className="min-h-[44px] w-full rounded-lg border border-[#252A34] bg-[#0D0F12] px-3 font-mono text-sm text-[#F2F4F7] tabular-nums placeholder:text-[#6E788A] focus:border-[#E11D74] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="multiplier-input" className="mb-1.5 block text-xs font-medium text-[#A1AAB8]">
              Vela rosa (x)
            </label>
            <input
              id="multiplier-input"
              type="text"
              inputMode="decimal"
              value={multiplierRaw}
              onChange={(e) => setMultiplierRaw(e.target.value)}
              placeholder="148,50"
              className="min-h-[44px] w-full rounded-lg border border-[#252A34] bg-[#0D0F12] px-3 font-mono text-sm font-semibold text-[#F43F8E] tabular-nums placeholder:text-[#6E788A] placeholder:font-normal focus:border-[#E11D74] focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="round-date" className="mb-1.5 block text-xs font-medium text-[#A1AAB8]">
              Data
            </label>
            <input
              id="round-date"
              type="date"
              value={dateStr}
              onChange={(e) => setDateStr(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-[#252A34] bg-[#0D0F12] px-3 font-mono text-sm text-[#F2F4F7] tabular-nums focus:border-[#E11D74] focus:outline-none"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label htmlFor="round-time" className="text-xs font-medium text-[#A1AAB8]">
                Hora exata
              </label>
              <button
                type="button"
                onClick={handleFillNow}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#F43F8E] hover:underline cursor-pointer"
              >
                <Clock className="h-3 w-3" />
                Agora
              </button>
            </div>
            <input
              id="round-time"
              type="time"
              step="1"
              value={timeStr}
              onChange={(e) => setTimeStr(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-[#252A34] bg-[#0D0F12] px-3 font-mono text-sm text-[#F2F4F7] tabular-nums focus:border-[#E11D74] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="round-notes" className="mb-1.5 block text-xs font-medium text-[#A1AAB8]">
            Observação (opcional)
          </label>
          <input
            id="round-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ex.: sequência após 2 azuis"
            className="min-h-[44px] w-full rounded-lg border border-[#252A34] bg-[#0D0F12] px-3 text-sm text-[#F2F4F7] placeholder:text-[#6E788A] focus:border-[#E11D74] focus:outline-none"
          />
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[#A1AAB8] select-none">
          <input
            type="checkbox"
            checked={allowUnder100}
            onChange={(e) => setAllowUnder100(e.target.checked)}
            className="h-4 w-4 rounded border-[#343B49] bg-[#0D0F12] accent-[#E11D74]"
          />
          <span>Permitir também velas rosas abaixo de 100x (10x a 99,99x)</span>
        </label>
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-lg border border-rose-500/30 bg-rose-950/30 px-3 py-2 text-xs text-rose-200">
          {error}
        </p>
      )}

      {successMsg && (
        <p role="status" className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-950/30 px-3 py-2 text-xs text-emerald-200">
          {successMsg}
        </p>
      )}

      <button
        type="submit"
        className="mt-5 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#E11D74] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#F43F8E] active:scale-[0.99] cursor-pointer"
      >
        <Plus className="h-4 w-4" />
        <span>Registrar e projetar</span>
      </button>
    </form>
  );
}
