import { useEffect, useState } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { UndoToast } from './components/ui/UndoToast';
import { BrewHomePage } from './features/brew/BrewHomePage';
import { RecipeCheatsheetPage } from './features/brew/RecipeCheatsheetPage';
import { DrinkDetailPage } from './features/mix/DrinkDetailPage';
import { MixHomePage } from './features/mix/MixHomePage';
import { ScienceSourcesModal } from './features/settings/ScienceSourcesModal';
import { SettingsSheet } from './features/settings/SettingsSheet';
import { EspressoBrewModePage } from './features/timer/EspressoBrewModePage';
import { FilterBrewModePage } from './features/timer/FilterBrewModePage';
import {
  TroubleshootSheet,
  type TroubleshootTarget,
} from './features/troubleshoot/TroubleshootSheet';
import { resolveInitialLanguage } from './i18n/language';
import { useDialedStore } from './store/useDialedStore';

function AppContent() {
  const location = useLocation();
  const undoToast = useDialedStore((s) => s.undoToast);
  const undoLastTroubleshoot = useDialedStore((s) => s.undoLastTroubleshoot);
  const clearUndoToast = useDialedStore((s) => s.clearUndoToast);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [scienceOpen, setScienceOpen] = useState(false);
  const [troubleshootTarget, setTroubleshootTarget] = useState<TroubleshootTarget>(null);

  const isBrewTimerRoute = /^\/brew\/[^/]+\/timer\/?$/.test(location.pathname);

  useEffect(() => {
    setSettingsOpen(false);
    setScienceOpen(false);
    setTroubleshootTarget(null);
  }, [location.pathname]);

  return (
    <>
      <Routes>
        <Route path="/" element={<BrewHomePage onOpenSettings={() => setSettingsOpen(true)} />} />
        <Route
          path="/brew/:methodId"
          element={
            <RecipeCheatsheetPage
              onOpenTroubleshoot={(id, highlightedSymptomId) =>
                setTroubleshootTarget({ type: 'method', id, highlightedSymptomId })
              }
            />
          }
        />
        <Route
          path="/brew/espresso/timer"
          element={
            <EspressoBrewModePage
              onOpenTroubleshoot={(id, highlightedSymptomId) =>
                setTroubleshootTarget({ type: 'method', id, highlightedSymptomId })
              }
            />
          }
        />
        <Route
          path="/brew/:methodId/timer"
          element={
            <FilterBrewModePage
              onOpenTroubleshoot={(id, highlightedSymptomId) =>
                setTroubleshootTarget({ type: 'method', id, highlightedSymptomId })
              }
            />
          }
        />
        <Route path="/mix" element={<MixHomePage onOpenSettings={() => setSettingsOpen(true)} />} />
        <Route
          path="/mix/:drinkId"
          element={
            <DrinkDetailPage
              onOpenTroubleshoot={(id) => setTroubleshootTarget({ type: 'drink', id })}
            />
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {/* Keep global brew-mode overlays inside [data-theme="brew"] without mutating documentElement. */}
      <div data-theme={isBrewTimerRoute ? 'brew' : undefined} className="contents">
        <div key={location.pathname} className="contents">
          <TroubleshootSheet
            target={troubleshootTarget}
            onClose={() => setTroubleshootTarget(null)}
          />
        </div>

        <UndoToast
          toast={undoToast}
          onUndo={undoLastTroubleshoot}
          onDismiss={clearUndoToast}
        />
      </div>

      <div key={location.pathname} className="contents">
        {!scienceOpen && (
          <SettingsSheet
            open={settingsOpen}
            onClose={() => setSettingsOpen(false)}
            onOpenScience={() => {
              setSettingsOpen(false);
              setScienceOpen(true);
            }}
          />
        )}

        {!settingsOpen && (
          <ScienceSourcesModal open={scienceOpen} onClose={() => setScienceOpen(false)} />
        )}
      </div>
    </>
  );
}

export default function App() {
  const theme = useDialedStore((s) => s.preferences.theme);
  const language = useDialedStore((s) => s.preferences.language);

  useEffect(() => {
    document.documentElement.lang = resolveInitialLanguage(language);
  }, [language]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme !== 'system') {
      root.dataset.theme = theme;
      return;
    }

    const mq =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;

    const applySystemTheme = (event?: MediaQueryListEvent) => {
      const isDark = event ? event.matches : Boolean(mq?.matches);
      root.dataset.theme = isDark ? 'dark' : 'light';
    };

    applySystemTheme();
    if (!mq) return;

    mq.addEventListener('change', applySystemTheme);
    return () => {
      mq.removeEventListener('change', applySystemTheme);
    };
  }, [theme]);

  return (
    <HashRouter>
      <AppContent />
    </HashRouter>
  );
}
