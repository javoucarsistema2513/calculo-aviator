import {Check, Copy, Download, Image as ImageIcon, MessageSquare, Share2, X} from 'lucide-react';
import {useEffect, useMemo, useRef, useState} from 'react';
import type {AppSettings, HorizonKey, ProjectionWindow} from '../types/aviator.ts';
import {
  canvasToPngBlob,
  formatProjectionsText,
  formatSingleProjectionText,
  renderShareCardCanvas,
} from '../utils/share.ts';

interface ShareProjectionsModalProps {
  open: boolean;
  onClose: () => void;
  projections: ProjectionWindow[];
  singleWindow?: ProjectionWindow | null;
  initialHorizon: 'all' | HorizonKey;
  houseFilter: string;
  nowTs: number;
  settings: AppSettings;
}

type ShareTab = 'text' | 'image';

const HORIZON_OPTIONS: {key: 'all' | HorizonKey; label: string}[] = [
  {key: 'all', label: 'Todos'},
  {key: '1h', label: '1h'},
  {key: '2h', label: '2h'},
  {key: '12h', label: '12h'},
  {key: '24h', label: '24h'},
];

const LIMIT_OPTIONS = [4, 8, 12];

export function ShareProjectionsModal({
  open,
  onClose,
  projections,
  singleWindow = null,
  initialHorizon,
  houseFilter,
  nowTs,
  settings,
}: ShareProjectionsModalProps) {
  const [tab, setTab] = useState<ShareTab>('text');
  const [horizon, setHorizon] = useState<'all' | HorizonKey>(initialHorizon);
  const [limit, setLimit] = useState<number>(8);
  const [copied, setCopied] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (open) {
      setHorizon(singleWindow ? singleWindow.horizon : initialHorizon);
      setCopied(false);
      setStatusMsg(null);
      setTab('text');
    }
  }, [open, initialHorizon, singleWindow]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const targetWindows = useMemo(() => {
    if (singleWindow) return [singleWindow];
    const upcoming = projections.filter((p) => p.status !== 'passed');
    const filtered =
      horizon === 'all' ? upcoming : upcoming.filter((p) => p.horizon === horizon);
    return filtered.slice(0, limit);
  }, [projections, singleWindow, horizon, limit]);

  const shareText = useMemo(() => {
    if (singleWindow) {
      return formatSingleProjectionText(singleWindow, nowTs, settings.windowToleranceMinutes);
    }
    return formatProjectionsText(targetWindows, horizon, houseFilter, nowTs, settings);
  }, [singleWindow, targetWindows, horizon, houseFilter, nowTs, settings]);

  // Generate PNG card preview when switching to the image tab
  useEffect(() => {
    if (!open || tab !== 'image') return;
    const canvas = renderShareCardCanvas(
      targetWindows,
      singleWindow ? singleWindow.horizon : horizon,
      houseFilter,
      nowTs,
      settings,
    );
    canvasRef.current = canvas;
    const url = canvas.toDataURL('image/png');
    setPreviewUrl(url);
  }, [open, tab, targetWindows, singleWindow, horizon, houseFilter, nowTs, settings]);

  if (!open) return null;

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setStatusMsg('Texto copiado para a área de transferência.');
      window.setTimeout(() => {
        setCopied(false);
        setStatusMsg(null);
      }, 2800);
    } catch {
      setStatusMsg('Não foi possível copiar automaticamente. Selecione o texto abaixo.');
    }
  };

  const handleDownloadImage = async () => {
    const canvas =
      canvasRef.current ||
      renderShareCardCanvas(
        targetWindows,
        singleWindow ? singleWindow.horizon : horizon,
        houseFilter,
        nowTs,
        settings,
      );
    const blob = await canvasToPngBlob(canvas);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rosaradar-futuras-${new Date(nowTs).toISOString().slice(0, 10)}.png`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('Cartão PNG baixado.');
    window.setTimeout(() => setStatusMsg(null), 2800);
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) {
      await handleCopyText();
      return;
    }

    try {
      if (tab === 'image') {
        const canvas =
          canvasRef.current ||
          renderShareCardCanvas(
            targetWindows,
            singleWindow ? singleWindow.horizon : horizon,
            houseFilter,
            nowTs,
            settings,
          );
        const blob = await canvasToPngBlob(canvas);
        if (blob) {
          const file = new File([blob], 'rosaradar-velas-futuras.png', {type: 'image/png'});
          if (navigator.canShare && navigator.canShare({files: [file]})) {
            await navigator.share({
              title: 'RosaRadar — Velas Rosas Futuras',
              text: shareText,
              files: [file],
            });
            return;
          }
        }
      }

      await navigator.share({
        title: 'RosaRadar — Velas Rosas Futuras',
        text: shareText,
      });
    } catch (err) {
      if ((err as {name?: string})?.name !== 'AbortError') {
        await handleCopyText();
      }
    }
  };

  const encodedText = encodeURIComponent(shareText);
  const whatsappUrl = `https://wa.me/?text=${encodedText}`;
  const telegramUrl = `https://t.me/share/url?text=${encodedText}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-2xl border border-[#252A34] bg-[#14171C] text-[#F2F4F7] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#252A34] px-5 py-4">
          <div>
            <h2 id="share-modal-title" className="text-base font-semibold text-[#F2F4F7]">
              {singleWindow ? 'Compartilhar vela futura' : 'Compartilhar velas futuras'}
            </h2>
            <p className="mt-0.5 text-xs text-[#A1AAB8]">
              Envie as janelas projetadas em texto ou imagem para grupos.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#A1AAB8] transition-colors hover:bg-[#1A1E26] hover:text-white cursor-pointer"
            aria-label="Fechar janela de compartilhamento"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Format switcher + filters */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 rounded-lg bg-[#0D0F12] p-1">
              <button
                type="button"
                onClick={() => setTab('text')}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors cursor-pointer ${
                  tab === 'text' ? 'bg-[#252A34] text-[#F2F4F7]' : 'text-[#A1AAB8] hover:text-white'
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span>Texto</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('image')}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors cursor-pointer ${
                  tab === 'image' ? 'bg-[#252A34] text-[#F2F4F7]' : 'text-[#A1AAB8] hover:text-white'
                }`}
              >
                <ImageIcon className="h-3.5 w-3.5" />
                <span>Cartão PNG</span>
              </button>
            </div>

            {!singleWindow && (
              <div className="flex items-center gap-2">
                <select
                  aria-label="Padrão de horas para compartilhar"
                  value={horizon}
                  onChange={(e) => setHorizon(e.target.value as 'all' | HorizonKey)}
                  className="min-h-[36px] rounded-lg border border-[#252A34] bg-[#0D0F12] px-2.5 text-xs text-[#F2F4F7] focus:border-[#E11D74] focus:outline-none"
                >
                  {HORIZON_OPTIONS.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Quantidade de janelas"
                  value={limit}
                  onChange={(e) => setLimit(parseInt(e.target.value, 10))}
                  className="min-h-[36px] rounded-lg border border-[#252A34] bg-[#0D0F12] px-2.5 text-xs text-[#F2F4F7] focus:border-[#E11D74] focus:outline-none"
                >
                  {LIMIT_OPTIONS.map((n) => (
                    <option key={n} value={n}>
                      Até {n}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Preview */}
          {tab === 'text' ? (
            <textarea
              readOnly
              value={shareText}
              rows={Math.min(13, Math.max(7, shareText.split('\n').length + 1))}
              aria-label="Prévia da mensagem para compartilhar"
              className="w-full resize-none rounded-xl border border-[#252A34] bg-[#0D0F12] p-3.5 font-mono text-xs leading-relaxed text-[#E4E7EC] focus:border-[#E11D74] focus:outline-none"
            />
          ) : (
            <div className="overflow-hidden rounded-xl border border-[#252A34] bg-[#0D0F12] p-2">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Cartão de projeções futuras RosaRadar"
                  className="mx-auto max-h-[340px] w-auto rounded-lg object-contain"
                />
              ) : (
                <div className="flex h-48 items-center justify-center text-xs text-[#727C8E]">
                  Gerando cartão...
                </div>
              )}
            </div>
          )}

          {statusMsg && (
            <p role="status" className="text-xs font-medium text-emerald-400">
              {statusMsg}
            </p>
          )}
        </div>

        {/* Action footer */}
        <div className="space-y-2.5 border-t border-[#252A34] px-5 py-4 pb-safe">
          <div className="grid grid-cols-2 gap-2.5">
            {canNativeShare ? (
              <button
                type="button"
                onClick={handleNativeShare}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#E11D74] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#F43F8E] cursor-pointer"
              >
                <Share2 className="h-4 w-4" />
                <span>Compartilhar</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleCopyText}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#E11D74] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#F43F8E] cursor-pointer"
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                <span>{copied ? 'Copiado' : 'Copiar texto'}</span>
              </button>
            )}

            {tab === 'image' ? (
              <button
                type="button"
                onClick={handleDownloadImage}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#343B49] bg-[#1A1E26] px-4 text-xs font-semibold text-[#F2F4F7] transition-colors hover:border-[#E11D74] cursor-pointer"
              >
                <Download className="h-4 w-4" />
                <span>Baixar PNG</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleCopyText}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#343B49] bg-[#1A1E26] px-4 text-xs font-semibold text-[#F2F4F7] transition-colors hover:border-[#E11D74] cursor-pointer"
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                <span>{copied ? 'Copiado' : 'Copiar texto'}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-[#252A34] bg-[#0D0F12] px-4 text-xs font-medium text-[#D0D5DD] transition-colors hover:border-emerald-500/50 hover:text-emerald-300"
            >
              Enviar no WhatsApp
            </a>
            <a
              href={telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-[#252A34] bg-[#0D0F12] px-4 text-xs font-medium text-[#D0D5DD] transition-colors hover:border-sky-500/50 hover:text-sky-300"
            >
              Enviar no Telegram
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
