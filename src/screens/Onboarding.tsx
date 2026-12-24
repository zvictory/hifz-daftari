import { useState, type ReactNode } from 'react';
import { Icon } from '../components/Icon';
import { Segmented } from '../components/ui';
import { JUZ_NUMBERS, JUZ_START, suraLabel } from '../lib/quran';
import { t } from '../lib/text';
import { setupChoice, useStore, type OnboardingChoice } from '../store';

const STEPS = 4;

/**
 * First run: what is memorized, daily targets, where new lessons come from. Everything here can change later.
 * Opened again from Settings (`onCancel` is given then) it starts from what the notebook holds and only adds to it.
 */
export function Onboarding({ onDone, onCancel }: { onDone: () => void; onCancel?: () => void }) {
  const complete = useStore((s) => s.completeOnboarding);
  const importJson = useStore((s) => s.importJson);
  const [step, setStep] = useState(0);
  const [c, setC] = useState<OnboardingChoice>(() => setupChoice(useStore.getState().data));
  // Juz the notebook already holds in full: setup takes no page out, so their ticks cannot be removed here.
  const [had] = useState(c.juzDone);
  const [importError, setImportError] = useState(false);
  const patch = (p: Partial<OnboardingChoice>) => setC((x) => ({ ...x, ...p }));
  const free = JUZ_NUMBERS.filter((j) => !c.juzDone.includes(j));

  const toggleJuz = (j: number) => {
    const juzDone = c.juzDone.includes(j) ? c.juzDone.filter((x) => x !== j) : [...c.juzDone, j].sort((a, b) => a - b);
    const open = JUZ_NUMBERS.filter((x) => !juzDone.includes(x));
    // keep the lesson juz on a free one, nearest to the previous choice
    const startJuz = juzDone.includes(c.startJuz) ? ([...open].sort((a, b) => Math.abs(a - c.startJuz) - Math.abs(b - c.startJuz))[0] ?? 1) : c.startJuz;
    patch({ juzDone, startJuz });
  };

  const next = () => {
    if (step < STEPS - 1) return setStep(step + 1);
    complete(c);
    onDone();
  };

  const restore = async (file: File | undefined) => {
    if (!file) return;
    if (importJson(await file.text()) === 'ok') onDone();
    else setImportError(true);
  };

  let body: ReactNode;
  if (step === 0)
    body = (
      <>
        <div className="mb-5 rounded-[28px] bg-deep px-5 py-8 text-center text-[#f3efe4]">
          <div lang="ar" dir="rtl" className="font-arabic text-[46px] leading-snug text-[#e0b75a]">
            {t.arabic}
          </div>
          <p className="m-0 mt-1.5 text-[#c9d6cf]">Har kuni 1 soat: sabaq, sabqi, manzil</p>
        </div>
        <h1 className="m-0 mb-2 text-[30px] leading-tight font-extrabold text-balance">Assalomu alaykum!</h1>
        <p className="m-0 mb-4 text-mute">Hifz daftari har kuni nimani yodlash va nimani takrorlashni oʻzi tuzib beradi. Siz faqat oʻqiysiz va belgilaysiz.</p>
        <ul className="m-0 list-none space-y-3 p-0">
          {[
            ['Kunlik reja', 'avtomatik: yangi sahifa, oxirgi 7 kun, eski sahifalar'],
            ['Yoʻl-yoʻriqli mashq', 'taymer va katta tugmalar bilan'],
            ['Mushaf xaritasi', 'qaysi sahifa mustahkam, qaysisi zaif'],
          ].map(([b, s]) => (
            <li key={b} className="flex gap-2.5">
              <Icon name="check" className="mt-0.5 text-teal" />
              <span>
                <b>{b}</b>: {s}
              </span>
            </li>
          ))}
        </ul>
        <label className="sec block">
          Ismingiz (ixtiyoriy)
          <input className="field mt-1.5 font-normal text-ink" value={c.name} maxLength={40} onChange={(e) => patch({ name: e.target.value })} autoComplete="given-name" />
        </label>
      </>
    );
  else if (step === 1)
    body = (
      <>
        <h1 className="m-0 mb-2 text-[30px] leading-tight font-extrabold">Qaysi poralarni yodlagansiz?</h1>
        <p className="m-0 mb-4 text-mute">Toʻliq yodlangan poralarni belgilang. Qisman yodlanganlarini keyin Mushaf boʻlimida sahifama-sahifa belgilaysiz.</p>
        <div className="grid grid-cols-5 gap-2">
          {JUZ_NUMBERS.map((j) => (
            <button
              key={j}
              type="button"
              aria-pressed={c.juzDone.includes(j)}
              disabled={had.includes(j)}
              onClick={() => toggleJuz(j)}
              className="min-h-[52px] rounded-2xl border-[1.5px] border-line bg-card text-base font-extrabold disabled:opacity-60 aria-pressed:border-teal aria-pressed:bg-teal aria-pressed:text-white"
            >
              {j}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm text-mute">{c.juzDone.length ? `${c.juzDone.length} pora tanlandi` : 'Hali hech narsa tanlanmadi: bu ham joiz, boshidan boshlaymiz.'}</p>
        {had.length > 0 && (
          <p className="mt-1 text-sm text-mute">Daftardagi poralar belgilab qoʻyilgan va bu yerda oʻzgarmaydi. Sahifani olib tashlash uchun Mushaf boʻlimidan foydalaning.</p>
        )}
      </>
    );
  else if (step === 2)
    body = (
      <>
        <h1 className="m-0 mb-2 text-[30px] leading-tight font-extrabold">Kunlik maqsad</h1>
        <p className="m-0 mb-4 text-mute">Keyin Sozlamalarda oʻzgartirishingiz mumkin.</p>
        <div className="sec mt-0">Har kuni yangi</div>
        <div className="grid gap-2.5">
          {([
            [1, '1 sahifa', 'Tavsiya etiladi: 25 daqiqa'],
            [2, '2 sahifa', 'Tajribali hofizlar uchun'],
          ] as const).map(([v, title, hint]) => (
            <button
              key={v}
              type="button"
              aria-pressed={c.daily === v}
              onClick={() => patch({ daily: v })}
              className="flex min-h-16 items-center rounded-2xl border-[1.5px] border-line bg-card px-4 py-3.5 text-left aria-pressed:border-teal aria-pressed:ring-1 aria-pressed:ring-teal"
            >
              <span>
                <b className="block">{title}</b>
                <small className="text-mute">{hint}</small>
              </span>
            </button>
          ))}
        </div>
        <div className="sec">Har kuni manzil (eski sahifa)</div>
        <Segmented label="Kunlik manzil" value={c.manzil} onChange={(v) => patch({ manzil: v })} options={[[5, '5 sahifa'], [10, '10 sahifa'], [20, '20 sahifa']]} />
        <div className="sec">Dam olish kuni</div>
        <Segmented label="Dam olish kuni" value={c.rest} onChange={(v) => patch({ rest: v })} options={[[-1, 'Yoʻq'], [5, 'Juma'], [6, 'Shanba'], [0, 'Yakshanba']]} />
      </>
    );
  else
    body = (
      <>
        <h1 className="m-0 mb-2 text-[30px] leading-tight font-extrabold">Qaysi poradan davom etasiz?</h1>
        <p className="m-0 mb-4 text-mute">Yangi sabaq shu poradan olinadi.</p>
        <label className="sec mt-0 block" htmlFor="startJuz">
          Sabaq porasi
        </label>
        <select id="startJuz" className="field min-h-[52px]" value={c.startJuz} onChange={(e) => patch({ startJuz: Number(e.target.value) })}>
          {free.map((j) => (
            <option key={j} value={j}>
              {t.juz(j)} · {suraLabel(JUZ_START[j - 1] ?? 1)}dan
            </option>
          ))}
        </select>
        <div className="sec">Yoʻnalish</div>
        <Segmented label="Yodlash yoʻnalishi" value={c.dir} onChange={(v) => patch({ dir: v })} options={[[1, 'Pora boshidan'], [-1, 'Pora oxiridan']]} />
        <p className="mt-2 text-sm text-mute">30-pora odatda oxiridan (Nos surasidan) yodlanadi.</p>
        <div className="card mt-4">
          <b>Sizning rejangiz</b>
          <p className="m-0 mt-1.5 text-sm text-mute">
            Har kuni {c.daily} yangi sahifa, oxirgi 7 kun takrori va {c.manzil} sahifa manzil.{c.juzDone.length ? ` Yodlangan: ${c.juzDone.length} pora.` : ''}
            {c.rest >= 0 ? ` Dam olish: ${t.weekdays[c.rest]}.` : ''}
          </p>
        </div>
      </>
    );

  return (
    <div className="view mx-auto flex min-h-dvh max-w-[560px] flex-col px-5 pt-[calc(20px+env(safe-area-inset-top))] pb-[calc(20px+env(safe-area-inset-bottom))]">
      <div className="mb-4 flex items-center justify-center gap-1.5" aria-label={`${step + 1} / ${STEPS} qadam`}>
        {Array.from({ length: STEPS }, (_, i) => (
          <i key={i} className={`h-2 rounded-full ${i === step ? 'w-6 bg-gold' : 'w-2 bg-line'}`} />
        ))}
      </div>
      {step > 0 && (
        <button type="button" className="btn btn-ghost -ml-3 self-start" onClick={() => setStep(step - 1)}>
          ← Orqaga
        </button>
      )}
      {body}
      <div className="min-h-6 flex-1" />
      <button type="button" className="btn btn-pri btn-big" onClick={next}>
        {step === 0 ? 'Boshlash' : step === STEPS - 1 ? 'Rejani boshlash' : 'Davom etish'}
      </button>
      {onCancel && (
        <button type="button" className="btn btn-ghost btn-big mt-1" onClick={onCancel}>
          Bekor qilish
        </button>
      )}
      {step === 0 && !onCancel && (
        <label className="btn btn-ghost btn-big mt-1 cursor-pointer">
          Zaxiradan tiklash
          <input type="file" accept=".json,application/json" className="sr-only" onChange={(e) => void restore(e.target.files?.[0])} />
        </label>
      )}
      {importError && <p className="text-center text-sm text-rust">Bu fayl Hifz daftari zaxirasi emas.</p>}
    </div>
  );
}
