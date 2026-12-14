import type { Route } from '../hooks';
import { t } from '../lib/text';
import { Icon, type IconName } from './Icon';

const TABS: readonly (readonly [Route, string, IconName])[] = [
  ['bosh', t.nav.home, 'home'],
  ['mushaf', t.nav.mushaf, 'book'],
  ['lugat', t.nav.lugat, 'search'],
  ['mashq', t.nav.session, 'play'],
  ['hisobot', t.nav.report, 'chart'],
  ['sozlamalar', t.nav.settings, 'gear'],
];

/** Bottom tab bar on phones (six tabs, so labels are set small and never wrap); a side rail with the practice button on top from 900px. */
export function Nav({ route }: { route: Route }) {
  return (
    <nav
      aria-label="Asosiy menyu"
      className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-6 border-t border-line bg-nav px-1 pt-1.5 pb-[calc(6px+env(safe-area-inset-bottom))] backdrop-blur-md lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:gap-1 lg:border-t-0 lg:border-r lg:bg-card lg:px-3 lg:py-5 lg:backdrop-blur-none"
    >
      <div className="hidden px-3 pt-1 pb-4 lg:-order-2 lg:block">
        <b className="text-[19px] font-extrabold">{t.app}</b>
        <span lang="ar" dir="rtl" className="block font-arabic text-2xl leading-snug text-gold">
          {t.arabic}
        </span>
      </div>
      {TABS.map(([key, label, icon]) => {
        const current = route === key;
        if (key === 'mashq')
          return (
            <a
              key={key}
              href={`#${key}`}
              aria-current={current ? 'page' : undefined}
              className="flex min-h-[52px] flex-col items-center gap-0.5 py-1.5 text-[11px] font-semibold tracking-tight whitespace-nowrap text-white no-underline lg:-order-1 lg:mb-2.5 lg:min-h-[46px] lg:flex-row lg:gap-3 lg:rounded-xl lg:bg-deep lg:px-3 lg:text-[15px]"
            >
              <span className="-mt-[22px] grid size-[54px] place-items-center rounded-full border-[3px] border-bg bg-deep shadow-[0_6px_18px_#0e4a4055] lg:m-0 lg:size-auto lg:border-0 lg:bg-transparent lg:shadow-none">
                <Icon name={icon} />
              </span>
              <span className={`${current ? 'text-teal' : 'text-mute'} lg:text-white`}>{label}</span>
            </a>
          );
        return (
          <a
            key={key}
            href={`#${key}`}
            aria-current={current ? 'page' : undefined}
            className="flex min-h-[52px] flex-col items-center gap-0.5 py-1.5 text-[11px] font-semibold tracking-tight whitespace-nowrap text-mute no-underline aria-[current=page]:text-teal lg:min-h-[46px] lg:flex-row lg:gap-3 lg:rounded-xl lg:px-3 lg:text-[15px] lg:aria-[current=page]:bg-soft"
          >
            <Icon name={icon} />
            <span>{label}</span>
          </a>
        );
      })}
    </nav>
  );
}
