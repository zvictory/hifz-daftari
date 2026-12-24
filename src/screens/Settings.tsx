import { useState, type ReactNode } from 'react';
import { Icon, type IconName } from '../components/Icon';
import { Header, Segmented, Stepper } from '../components/ui';
import { useToday } from '../hooks';
import { daysBetween, todayKey } from '../lib/dates';
import { parseBackup } from '../lib/migrate';
import { MUSHAF_SOURCE_URL } from '../lib/mushaf';
import { LIMITS, currentJuz, emptyData, type Data, type NumericSetting } from '../lib/model';
import { t } from '../lib/text';
import { useStore, useUi } from '../store';

function Row({ icon, title, hint, children, onClick }: { icon: IconName; title: string; hint?: string; children?: ReactNode; onClick?: () => void }) {
  const inner = (
    <>
      <span className="grid size-9 flex-none place-items-center rounded-[10px] bg-soft text-teal">
        <Icon name={icon} size={20} />
      </span>
      <span className="flex-1">
        {title}
        {hint && <small className="block text-[13px] text-mute">{hint}</small>}
      </span>
      {children}
    </>
  );
  const cls = 'flex min-h-[60px] w-full flex-wrap items-center gap-3 border-t border-line px-4 py-3 text-left first:border-t-0 sm:flex-nowrap';
  return onClick ? (
    <button type="button" className={cls} onClick={onClick}>
      {inner}
    </button>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** What a notebook holds, in one line: enough to tell an old backup from the data it would replace. */
function holds(d: Data): string {
  const days = Object.keys(d.log).sort();
  const last = days.at(-1);
  return `${t.pages(Object.keys(d.pages).length)}, ${days.length} kunlik yozuv${last ? ` (oxirgisi ${last.slice(8)}.${last.slice(5, 7)}.${last.slice(0, 4)})` : ''}`;
}

export function Settings({ onRestartSetup }: { onRestartSetup: () => void }) {
  const today = useToday();
  const data = useStore((s) => s.data);
  const { stepSetting, setSetting, exportJson } = useStore();
  const { openSheet, showToast } = useUi();
  const [confirmReset, setConfirmReset] = useState(false);
  const [backup, setBackup] = useState<Data | null>(null);
  const step = (key: NumericSetting) => (d: number) => {
    const [lo, hi] = LIMITS[key];
    stepSetting(key, d, lo, hi);
  };
  const backupAge = data.lastBackup ? daysBetween(data.lastBackup, today) : null;

  const onExport = async () => {
    const json = exportJson();
    download(`hifz-daftari-${todayKey()}.json`, json);
    try {
      await navigator.clipboard.writeText(json);
      showToast('Zaxira yuklab olindi va nusxalandi');
    } catch {
      showToast('Zaxira fayli yuklab olindi');
    }
  };
  const onImport = async (file: File | undefined) => {
    if (!file) return;
    // Restoring replaces the whole notebook: the file is read and shown first, and nothing changes before a yes.
    const read = parseBackup(await file.text());
    if (read) setBackup(read);
    else showToast('Bu fayl Hifz daftari zaxirasi emas');
  };
  const onRestore = () => {
    if (!backup) return;
    const snapshot = useStore.getState().data;
    useStore.setState({ data: backup });
    setBackup(null);
    showToast('Zaxira tiklandi', () => useStore.setState({ data: snapshot }));
  };
  const onReset = () => {
    const snapshot = useStore.getState().data;
    useStore.setState({ data: emptyData(), session: null });
    setConfirmReset(false);
    showToast('Barcha maʼlumot oʻchirildi', () => useStore.setState({ data: snapshot }));
  };

  return (
    <>
      <Header title="Sozlamalar" />
      <div className="view mx-auto max-w-[720px]">
        <div className="sec">Maqsadlar</div>
        <section className="card overflow-hidden p-0">
          <Row icon="plus" title="Kunlik yangi sahifa" hint="Sabaq">
            <Stepper label="Kunlik yangi sahifa" value={data.set.daily} onStep={step('daily')} />
          </Row>
          <Row icon="layers" title="Kunlik manzil" hint="Eski sahifalar soni">
            <Stepper label="Kunlik manzil" value={data.set.manzil} onStep={step('manzil')} />
          </Row>
          <Row icon="repeat" title="Sabqi muddati" hint="Necha kunlik yangi sahifa takrorlanadi">
            <Stepper label="Sabqi muddati" value={data.set.sabqi} onStep={step('sabqi')} />
          </Row>
          <Row icon="target" title="Haftalik maqsad" hint="Yangi sahifa">
            <Stepper label="Haftalik maqsad" value={data.set.goal} onStep={step('goal')} />
          </Row>
          <Row icon="cal" title="Dam olish kuni" hint="Ketma-ketlikni uzmaydi">
            <select className="min-h-10 rounded-[10px] border-[1.5px] border-line bg-card px-2.5" value={data.set.rest} onChange={(e) => setSetting('rest', Number(e.target.value))} aria-label="Dam olish kuni">
              <option value={-1}>Yoʻq</option>
              {t.weekdays.map((w, i) => (
                <option key={w} value={i}>
                  {w}
                </option>
              ))}
            </select>
          </Row>
          <Row icon="book" title="Sabaq porasi" hint={`${t.juz(currentJuz(data))} · ${data.set.dir > 0 ? 'boshidan' : 'oxiridan'}`} onClick={() => openSheet({ kind: 'juz', juz: currentJuz(data) })}>
            <Icon name="next" />
          </Row>
        </section>

        <div className="sec">Shaxsiy</div>
        <section className="card overflow-hidden p-0">
          <Row icon="user" title="Ism" hint="Bosh sahifadagi salom uchun">
            <input
              className="min-h-10 w-40 rounded-[10px] border-[1.5px] border-line bg-card px-2.5"
              defaultValue={data.set.name}
              maxLength={40}
              aria-label="Ism"
              onBlur={(e) => setSetting('name', e.target.value.trim())}
            />
          </Row>
          <Row icon="moon" title="Mavzu" hint="Tizim sozlamasiga ergashadi">
            <div className="w-full sm:w-[230px]">
              <Segmented label="Mavzu" value={data.set.theme} onChange={(v) => setSetting('theme', v)} options={[['system', 'Tizim'], ['light', 'Yorugʻ'], ['dark', 'Tungi']]} />
            </div>
          </Row>
        </section>

        <div className="sec">Maʼlumotlar</div>
        <section className="card overflow-hidden p-0">
          <Row icon="download" title="Zaxira nusxa olish" hint={backupAge === null ? 'Hali zaxira olinmagan' : `Oxirgi zaxira: ${t.ago(backupAge)}`} onClick={() => void onExport()}>
            <Icon name="next" />
          </Row>
          <label className="flex min-h-[60px] w-full cursor-pointer items-center gap-3 border-t border-line px-4 py-3">
            <span className="grid size-9 flex-none place-items-center rounded-[10px] bg-soft text-teal">
              <Icon name="share" size={20} />
            </span>
            <span className="flex-1">
              Zaxiradan tiklash
              <small className="block text-[13px] text-mute">Boshqa telefon yoki kompyuterdan koʻchirish</small>
            </span>
            <Icon name="next" />
            <input
              type="file"
              accept=".json,application/json"
              className="sr-only"
              onChange={(e) => {
                void onImport(e.target.files?.[0]);
                e.target.value = ''; // so the same file can be picked again after "Bekor qilish"
              }}
            />
          </label>
          <Row icon="info" title="Boshlangʻich sozlashni qayta oʻtish" hint="Yodlangan poralar va maqsadlar" onClick={onRestartSetup}>
            <Icon name="next" />
          </Row>
        </section>
        {backup && (
          <section className="card mt-2.5 space-y-3" role="alert">
            <p className="m-0">
              Zaxirada: <b>{holds(backup)}</b>.
              <br />
              Hozirgi daftarda: <b>{holds(data)}</b>.
            </p>
            <p className="m-0 text-sm text-mute">Tiklasangiz, hozirgi daftar toʻliq zaxiradagi bilan almashtiriladi.</p>
            <div className="flex flex-wrap gap-2.5">
              <button type="button" className="btn btn-pri" onClick={onRestore}>
                Ha, tiklash
              </button>
              <button type="button" className="btn" onClick={() => setBackup(null)}>
                Bekor qilish
              </button>
            </div>
          </section>
        )}
        {(backupAge === null || backupAge > 7) && (
          <p className="mx-1 mt-2 text-sm text-mute">Maʼlumotlar faqat shu qurilmada saqlanadi. Haftada bir zaxira olib, Telegramdagi “Saqlangan xabarlar”ga yuboring.</p>
        )}

        <div className="sec">Xavfli hudud</div>
        <section className="card">
          {confirmReset ? (
            <div className="space-y-3">
              <p className="m-0">Barcha sahifalar, tarix va sozlamalar oʻchiriladi. Avval zaxira olishni unutmang.</p>
              <div className="flex flex-wrap gap-2.5">
                <button type="button" className="btn border-rust bg-rust text-white" onClick={onReset}>
                  Ha, oʻchirish
                </button>
                <button type="button" className="btn" onClick={() => setConfirmReset(false)}>
                  Bekor qilish
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="btn text-rust" onClick={() => setConfirmReset(true)}>
              Barcha maʼlumotni oʻchirish
            </button>
          )}
        </section>

        <p className="mx-1 mt-6 text-center text-[13px] text-mute">Hifz daftari 2.0 · Madina mushafi, 604 sahifa · maʼlumotlar faqat shu qurilmada</p>
        <p className="mx-1 mt-1 text-center text-[13px] text-mute">
          Qurʼon matni:{' '}
          <a href="https://tanzil.net" target="_blank" rel="noopener noreferrer" className="text-teal underline">
            Tanzil loyihasi
          </a>{' '}
          (Usmoniy rasm 1.1, CC BY 3.0). Matn hech oʻzgartirilmasdan koʻrsatiladi.
        </p>
        <p className="mx-1 mt-1 text-center text-[13px] text-mute">
          Mushaf sahifalari:{' '}
          <a href={MUSHAF_SOURCE_URL} target="_blank" rel="noopener noreferrer" className="text-teal underline">
            Qirol Fahd nomidagi Qurʼon chop etish majmuasi
          </a>
          , Madina mushafi (1441 h.). Majmua ruxsati bilan bepul, rasmlar oʻzgartirilmagan.
        </p>
      </div>
    </>
  );
}
