import {Download, Share, X} from 'lucide-react';
import {useState} from 'react';
import {usePWAInstall} from '../hooks/usePWAInstall.ts';

export function PWAInstallButton() {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#E11D74] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#F43F8E] active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
        aria-label="Instalar aplicativo RosaRadar"
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span>Instalar App</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-[#252A34] bg-[#14171C] p-6 text-[#F2F4F7]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="pwa-install-title" className="text-base font-semibold text-[#F2F4F7]">
                  Instalar RosaRadar
                </h3>
                <p className="mt-1 text-xs text-[#A1AAB8]">
                  Use em tela cheia e com suporte offline.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#A1AAB8] transition-colors hover:bg-[#1A1E26] hover:text-white cursor-pointer"
                aria-label="Fechar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-5 space-y-3 text-sm text-[#D0D5DD]">
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs text-[#F43F8E] mt-0.5 tabular-nums">01</span>
                  <span>
                    Toque no botão <strong className="text-white inline-flex items-center gap-1">Compartilhar <Share className="h-3.5 w-3.5" /></strong> na barra do Safari.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs text-[#F43F8E] mt-0.5 tabular-nums">02</span>
                  <span>
                    Role para baixo e escolha <strong className="text-white">Adicionar à Tela de Início</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs text-[#F43F8E] mt-0.5 tabular-nums">03</span>
                  <span>
                    Confirme tocando em <strong className="text-white">Adicionar</strong>.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="mt-5 space-y-3 text-sm text-[#D0D5DD]">
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs text-[#F43F8E] mt-0.5 tabular-nums">01</span>
                  <span>Abra o menu do navegador (ícone de três pontos ou barra de endereço).</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs text-[#F43F8E] mt-0.5 tabular-nums">02</span>
                  <span>
                    Selecione <strong className="text-white">Instalar aplicativo</strong> ou{' '}
                    <strong className="text-white">Adicionar à tela inicial</strong>.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full min-h-[44px] rounded-lg border border-[#343B49] bg-[#1A1E26] px-4 py-2 text-sm font-medium text-[#F2F4F7] transition-colors hover:bg-[#252A34] cursor-pointer"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
}
