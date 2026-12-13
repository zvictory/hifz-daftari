const PATHS = {
  home: <><path d="M3 11 12 4l9 7" /><path d="M5 10v10h14V10" /><path d="M10 20v-6h4v6" /></>,
  book: <><path d="M12 6c-2.5-1.8-5.5-2.2-9-1.6v14c3.5-.6 6.5-.2 9 1.6 2.5-1.8 5.5-2.2 9-1.6v-14c-3.5-.6-6.5-.2-9 1.6z" /><path d="M12 6v14" /></>,
  play: <path d="M7 4.5v15l13-7.5z" fill="currentColor" />,
  chart: <><path d="M4 20V10" /><path d="M10 20V4" /><path d="M16 20v-7" /><path d="M22 20H2" /></>,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1" /></>,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  repeat: <><path d="M17 2l4 4-4 4" /><path d="M3 11V9a3 3 0 0 1 3-3h15" /><path d="M7 22l-4-4 4-4" /><path d="M21 13v2a3 3 0 0 1-3 3H3" /></>,
  layers: <><path d="M12 3 2 8l10 5 10-5z" /><path d="m2 13 10 5 10-5" /></>,
  check: <path d="M20 6 9 17l-5-5" />,
  flame: <path d="M12 22c4 0 7-2.7 7-6.5 0-3-2-5.2-3.5-6.8.1 1.8-.6 3-1.8 3.3C14.5 8 12.6 4.6 10 2c.3 3.2-1.5 5.3-3.2 7.3C5.6 10.7 5 12.3 5 14.9 5 19 8 22 12 22z" />,
  alert: <><path d="M12 9v4M12 17h.01" /><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /></>,
  x: <path d="M18 6 6 18M6 6l12 12" />,
  pause: <path d="M8 5v14M16 5v14" />,
  next: <path d="m9 18 6-6-6-6" />,
  undo: <><path d="M9 14 4 9l5-5" /><path d="M4 9h11a5 5 0 0 1 0 10h-3" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></>,
  share: <><path d="M4 12v8h16v-8" /><path d="M12 3v12" /><path d="m7 8 5-5 5 5" /></>,
  download: <><path d="M4 14v6h16v-6" /><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></>,
  moon: <path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z" />,
  cal: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  save: <><path d="M5 3h11l3 3v15H5z" /><path d="M8 3v6h8" /><path d="M8 21v-7h8v7" /></>,
  target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7h.01" /></>,
  copy: <><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></>,
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 24, className = '' }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      className={`flex-none ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {PATHS[name]}
    </svg>
  );
}
