/**
 * The drawing parts of a Futurescaper card: STEEPLE colours and icons, the sentiment marks and
 * the signal bars. Hand-made for the case study's card specimens (CardSpecimen.jsx), which sit on
 * the page itself. The live map further down runs the product's own card (PORT.md).
 */
const CAT = {
  social: { c: '#CC79A7', label: 'Social', head: '#854f6d', abbr: 'Soc' },
  technological: { c: '#56B4E9', label: 'Technological', head: '#387597', abbr: 'Tec' },
  economic: { c: '#E69F00', label: 'Economic', head: '#966700', abbr: 'Eco' },
  environmental: { c: '#009E73', label: 'Environmental', head: '#00674b', abbr: 'Env' },
  political: { c: '#D55E00', label: 'Political', head: '#8a3d00', abbr: 'Pol' },
  legal: { c: '#007CBF', label: 'Legal', head: '#00517c', abbr: 'Leg' },
  ethical: { c: '#F0E442', label: 'Ethical', head: '#8a7d00', abbr: 'Eth' },
};

const SENT_COLOR = { positive: '#16A34A', negative: '#DC2626', neutral: '#64748B' };
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
const impLabel = (i) => (i === 'critical' ? 'CRITICAL' : cap(i));

const Svg = ({ s = 13, sw = 2, style, children }) => (
  <svg
    viewBox="0 0 24 24"
    width={s}
    height={s}
    fill="none"
    stroke="currentColor"
    strokeWidth={sw}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    style={{ flexShrink: 0, ...style }}
  >
    {children}
  </svg>
);

const CAT_ICON = {
  social: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </>
  ),
  technological: (
    <>
      <rect width="16" height="16" x="4" y="4" rx="2" />
      <rect width="6" height="6" x="9" y="9" rx="1" />
      <path d="M15 2v2" />
      <path d="M15 20v2" />
      <path d="M2 15h2" />
      <path d="M2 9h2" />
      <path d="M20 15h2" />
      <path d="M20 9h2" />
      <path d="M9 2v2" />
      <path d="M9 20v2" />
    </>
  ),
  economic: (
    <>
      <line x1="12" x2="12" y1="2" y2="22" />
      <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
    </>
  ),
  environmental: (
    <>
      <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
      <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
    </>
  ),
  political: (
    <>
      <line x1="3" x2="21" y1="22" y2="22" />
      <line x1="6" x2="6" y1="18" y2="11" />
      <line x1="10" x2="10" y1="18" y2="11" />
      <line x1="14" x2="14" y1="18" y2="11" />
      <line x1="18" x2="18" y1="18" y2="11" />
      <polygon points="12 2 20 7 4 7" />
    </>
  ),
  legal: (
    <>
      <path d="m14.5 12.5-8 8a2.119 2.119 0 1 1-3-3l8-8" />
      <path d="m16 16 6-6" />
      <path d="m8 8 6-6" />
      <path d="m9 7 8 8" />
      <path d="m21 11-8-8" />
    </>
  ),
  ethical: (
    <>
      <path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
      <path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
      <path d="M7 21h10" />
      <path d="M12 3v18" />
      <path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2" />
    </>
  ),
};

const SIGNAL = {
  low: (
    <>
      <path d="M2 20h.01" />
      <path d="M7 20v-4" />
    </>
  ),
  medium: (
    <>
      <path d="M2 20h.01" />
      <path d="M7 20v-4" />
      <path d="M12 20v-8" />
    </>
  ),
  high: (
    <>
      <path d="M2 20h.01" />
      <path d="M7 20v-4" />
      <path d="M12 20v-8" />
      <path d="M17 20V8" />
    </>
  ),
  critical: (
    <>
      <path d="M2 20h.01" />
      <path d="M7 20v-4" />
      <path d="M12 20v-8" />
      <path d="M17 20V8" />
      <path d="M22 4v16" />
    </>
  ),
};

const SENT_MARK = {
  positive: (
    <>
      <path d="M7 7h10v10" />
      <path d="M7 17 17 7" />
    </>
  ),
  negative: (
    <>
      <path d="m7 7 10 10" />
      <path d="M17 7v10H7" />
    </>
  ),
  neutral: (
    <>
      <path d="M4 9.5q2.5-3 5 0t5 0 5 0" />
      <path d="M4 15.5q2.5-3 5 0t5 0 5 0" />
    </>
  ),
};

const TRIANGLE = (
  <>
    <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
    <path d="M12 9v4" />
    <path d="M12 17h.01" />
  </>
);

export { CAT, SENT_COLOR, CAT_ICON, SENT_MARK, SIGNAL, TRIANGLE, Svg, cap, impLabel };
