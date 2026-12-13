import { useStore } from '../store';
import { MushafPage } from './MushafPage';
import { PageText } from './PageText';
import { Segmented } from './ui';

/** A page as text or as the printed mushaf page; the choice is kept in settings. */
export function PageView({ page, hidden = false }: { page: number; hidden?: boolean }) {
  const view = useStore((s) => s.data.set.view);
  const setSetting = useStore((s) => s.setSetting);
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
        <MushafPage key={page} page={page} hidden={hidden} />
      ) : (
        <PageText key={page} page={page} hidden={hidden} />
      )}
    </div>
  );
}
