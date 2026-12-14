import { useCallback, useState } from 'react';
import type { Loc } from '../lib/lugat';
import { useStore } from '../store';
import { FullScreenReader } from './FullScreenReader';
import { MushafPage } from './MushafPage';
import { PageText } from './PageText';
import { Segmented } from './ui';

/**
 * A page as text or as the printed mushaf page; the choice is kept in settings. A tap on the page opens it full screen.
 * With `mark` it opens as text whatever the setting, because a word can only be picked out in the text.
 */
export function PageView({ page, hidden = false, mark }: { page: number; hidden?: boolean; mark?: Loc }) {
  const saved = useStore((s) => s.data.set.view);
  const [textForMark, setTextForMark] = useState(!!mark);
  const view = textForMark ? 'text' : saved;
  const setSetting = useStore((s) => s.setSetting);
  const [full, setFull] = useState(false);
  const openFull = useCallback(() => setFull(true), []);
  const closeFull = useCallback(() => setFull(false), []);
  return (
    <div className="mt-3">
      <Segmented
        label="Sahifa koʻrinishi"
        value={view}
        onChange={(v) => {
          setTextForMark(false);
          setSetting('view', v);
        }}
        options={[
          ['text', 'Matn'],
          ['mushaf', 'Mushaf sahifasi'],
        ]}
      />
      {view === 'mushaf' ? (
        <MushafPage key={page} page={page} hidden={hidden} onOpenFull={openFull} />
      ) : (
        <PageText key={page} page={page} hidden={hidden} mark={mark} onOpenFull={openFull} />
      )}
      {full && <FullScreenReader page={page} onClose={closeFull} />}
    </div>
  );
}
