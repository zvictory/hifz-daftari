import { useCallback, useState } from 'react';
import { useStore } from '../store';
import { FullScreenReader } from './FullScreenReader';
import { MushafPage } from './MushafPage';
import { PageText } from './PageText';
import { Segmented } from './ui';

/** A page as text or as the printed mushaf page; the choice is kept in settings. A tap on the page opens it full screen. */
export function PageView({ page, hidden = false }: { page: number; hidden?: boolean }) {
  const view = useStore((s) => s.data.set.view);
  const setSetting = useStore((s) => s.setSetting);
  const [full, setFull] = useState(false);
  const openFull = useCallback(() => setFull(true), []);
  const closeFull = useCallback(() => setFull(false), []);
  return (
    <div className="mt-3">
      <Segmented
        label="Sahifa koʻrinishi"
        value={view}
        onChange={(v) => setSetting('view', v)}
        options={[
          ['text', 'Matn'],
          ['mushaf', 'Mushaf sahifasi'],
        ]}
      />
      {view === 'mushaf' ? (
        <MushafPage key={page} page={page} hidden={hidden} onOpenFull={openFull} />
      ) : (
        <PageText key={page} page={page} hidden={hidden} onOpenFull={openFull} />
      )}
      {full && <FullScreenReader page={page} onClose={closeFull} />}
    </div>
  );
}
