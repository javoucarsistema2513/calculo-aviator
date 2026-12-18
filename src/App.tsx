import {BarChart3, Clock, History, Plane, TrendingUp} from 'lucide-react';
import {useEffect, useMemo, useState} from 'react';
import {HourlyMapView} from './components/HourlyMapView.tsx';
import {MinutagemView} from './components/MinutagemView.tsx';
import {OfflineIndicator} from './components/OfflineIndicator.tsx';
import {ProjectionsView} from './components/ProjectionsView.tsx';
import {PWAInstallButton} from './components/PWAInstallButton.tsx';
import {RecordsView} from './components/RecordsView.tsx';
import type {ActiveTab, AppSettings, PinkRound} from './types/aviator.ts';
import {buildProjections, estimateCadenceSeconds} from './utils/patterns.ts';
import {
  createSampleRounds,
  loadRounds,
  loadSettings,
  saveRounds,
  saveSettings,
} from './utils/storage.ts';

const NAV_ITEMS: {key: ActiveTab; label: string; icon: typeof TrendingUp}[] = [
  {key: 'projecoes', label: 'Projeções', icon: TrendingUp},
  {key: 'minutagem', label: 'Minutagem', icon: Clock},
  {key: 'mapa', label: 'Mapa 24h', icon: BarChart3},
  {key: 'registros', label: 'Registros', icon: History},
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('projecoes');
  const [rounds, setRounds] = useState<PinkRound[]>(() => loadRounds());
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [houseFilter, setHouseFilter] = useState<string>('ALL');
  const [nowTs, setNowTs] = useState<number>(() => Date.now());

  // Synchronized 1-second tick driving all countdowns and live 5/7/10-minute cycles
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowTs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Persist rounds to localStorage (works offline inside PWA)
  useEffect(() => {
    saveRounds(rounds);
  }, [rounds]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  const effectiveCadence = useMemo(
    () => estimateCadenceSeconds(rounds, settings.avgRoundSeconds),
    [rounds, settings.avgRoundSeconds],
  );

  const projections = useMemo(
    () =>
      buildProjections(
        rounds,
        nowTs,
        effectiveCadence,
        settings.windowToleranceMinutes,
        houseFilter,
      ),
    [rounds, nowTs, effectiveCadence, settings.windowToleranceMinutes, houseFilter],
  );

  const handleAddRound = (round: PinkRound) => {
    setRounds((prev) => [round, ...prev]);
  };

  const handleDeleteRound = (id: string) => {
    setRounds((prev) => prev.filter((r) => r.id !== id));
    if (settings.anchorRoundId === id) {
      setSettings((prev) => ({...prev, anchorRoundId: null}));
    }
  };

  const handleClearAll = () => {
    setRounds([]);
    setHouseFilter('ALL');
    setSettings((prev) => ({...prev, anchorRoundId: null, anchorMode: 'universal'}));
  };

  const handleImportRounds = (incoming: PinkRound[]) => {
    setRounds((prev) => {
      const existingIds = new Set(prev.map((r) => r.id));
      const merged = [...prev];
      for (const item of incoming) {
        if (!existingIds.has(item.id)) {
          merged.push(item);
        }
      }
      return merged.sort((a, b) => b.timestamp - a.timestamp);
    });
  };

  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    setSettings((prev) => ({...prev, ...patch}));
  };

  const handleLoadSample = () => {
    const samples = createSampleRounds();
    setRounds((prev) => (prev.length === 0 ? samples : [...samples, ...prev]));
  };

  return (
    <div className="min-h-dvh bg-[#0D0F12] text-[#F2F4F7]">
      {/* Strict 3-zone top bar contract */}
      <header className="sticky top-0 z-30 border-b border-[#252A34] bg-[#0D0F12]/90 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('projecoes')}
            className="inline-flex items-center gap-2 font-display text-lg font-bold tracking-tight text-[#F2F4F7] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plane className="h-5 w-5 -rotate-12 text-[#F43F8E] shrink-0" aria-hidden="true" />
            <span>RosaRadar</span>
          </button>

          {/* Zone 2: 4 clean single-line navigation links */}
          <nav
            className="hidden items-center gap-7 md:flex"
            aria-label="Navegação principal"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'text-[#F2F4F7]' : 'text-[#A1AAB8] hover:text-[#F2F4F7]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute right-0 -bottom-[17px] left-0 h-[2px] bg-[#E11D74]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex shrink-0 items-center">
            <PWAInstallButton />
          </div>
        </div>
      </header>

      {/* Main content container */}
      <main className="mx-auto max-w-7xl px-4 pt-6 pb-24 sm:px-6 md:pb-12 lg:px-8">
        <div className="mb-6">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#F2F4F7] sm:text-3xl">
            {activeTab === 'projecoes' && 'Padrões de Velas Rosas acima de 100x'}
            {activeTab === 'minutagem' && 'Minutagem em Tempo Real'}
            {activeTab === 'mapa' && 'Distribuição Horária 24h'}
            {activeTab === 'registros' && 'Registros e Backup'}
          </h1>
          <p className="mt-1 text-sm text-[#A1AAB8]">
            {activeTab === 'projecoes' &&
              'Universal para qualquer casa · ciclos de 1 hora, 2 horas, 12 horas e 24 horas.'}
            {activeTab === 'minutagem' &&
              'Acompanhe em tempo real os ciclos de 5, 7 e 10 minutos e suas confluências.'}
            {activeTab === 'mapa' &&
              'Visualize as faixas horárias mais frequentes e ajuste a cadência média das rodadas.'}
            {activeTab === 'registros' &&
              'Gerencie suas rodadas salvas localmente e exporte backups em JSON.'}
          </p>
        </div>

        {activeTab === 'projecoes' && (
          <ProjectionsView
            nowTs={nowTs}
            rounds={rounds}
            projections={projections}
            settings={settings}
            effectiveCadence={effectiveCadence}
            houseFilter={houseFilter}
            onHouseFilterChange={setHouseFilter}
            onAddRound={handleAddRound}
            onDefaultHouseChange={(house) => handleUpdateSettings({defaultHouse: house})}
            onLoadSample={handleLoadSample}
          />
        )}

        {activeTab === 'minutagem' && (
          <MinutagemView
            nowTs={nowTs}
            rounds={rounds}
            projections={projections}
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
          />
        )}

        {activeTab === 'mapa' && (
          <HourlyMapView
            nowTs={nowTs}
            rounds={rounds}
            projections={projections}
            settings={settings}
            effectiveCadence={effectiveCadence}
            onUpdateSettings={handleUpdateSettings}
          />
        )}

        {activeTab === 'registros' && (
          <RecordsView
            rounds={rounds}
            onDelete={handleDeleteRound}
            onClearAll={handleClearAll}
            onImport={handleImportRounds}
            onLoadSample={handleLoadSample}
          />
        )}
      </main>

      {/* Mobile bottom tab bar (ergonomic thumb navigation) */}
      <nav
        aria-label="Navegação inferior"
        className="fixed right-0 bottom-0 left-0 z-40 border-t border-[#252A34] bg-[#0D0F12]/95 backdrop-blur-md pb-safe md:hidden"
      >
        <div className="grid h-16 grid-cols-4 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  active ? 'text-[#F43F8E]' : 'text-[#A1AAB8]'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[11px] font-medium whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <OfflineIndicator />
    </div>
  );
}
