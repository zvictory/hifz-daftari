import { useEffect, useState } from 'react';
import { Nav } from './components/Nav';
import { SheetHost } from './components/Sheets';
import { Toast } from './components/ui';
import { go, useRoute, useWide } from './hooks';
import { Home } from './screens/Home';
import { Lugat } from './screens/Lugat';
import { Mushaf } from './screens/Mushaf';
import { Onboarding } from './screens/Onboarding';
import { Report } from './screens/Report';
import { Session } from './screens/Session';
import { Settings } from './screens/Settings';
import { useStore, useUi } from './store';

export function App() {
  const route = useRoute();
  const wide = useWide();
  const onboarded = useStore((s) => s.data.onboarded);
  const theme = useStore((s) => s.data.set.theme);
  const canSave = useStore((s) => s.canSave);
  const focusSession = useStore((s) => route === 'mashq' && !!s.session && !s.session.done);
  const [setupAgain, setSetupAgain] = useState(false);

  useEffect(() => {
    if (theme === 'system') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    useUi.getState().openSheet(null);
    window.scrollTo(0, 0);
  }, [route]);

  if (!onboarded || setupAgain)
    return (
      <>
        <Onboarding
          onDone={() => {
            setSetupAgain(false);
            go('bosh');
          }}
          onCancel={onboarded ? () => setSetupAgain(false) : undefined}
        />
        <Toast />
      </>
    );

  const screen = {
    bosh: <Home />,
    mushaf: <Mushaf />,
    lugat: <Lugat />,
    mashq: <Session />,
    hisobot: <Report />,
    sozlamalar: <Settings onRestartSetup={() => setSetupAgain(true)} />,
  }[route];

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
      {!canSave && (
        <div role="alert" className="fixed inset-x-0 top-0 z-50 bg-rust px-4 py-2 text-center text-sm font-semibold text-white">
          Brauzer maʼlumot saqlashga ruxsat bermadi: ilova yopilsa yozuvlar yoʻqoladi.
        </div>
      )}
      {/* During a session the phone shows only the session; the side rail stays on wide screens. */}
      {(!focusSession || wide) && <Nav route={route} />}
      <main key={route} className="mx-auto w-full max-w-[1080px] px-4 pb-[calc(96px+env(safe-area-inset-bottom))] lg:px-8 lg:pb-12">
        {screen}
      </main>
      <SheetHost />
      <Toast />
    </div>
  );
}
