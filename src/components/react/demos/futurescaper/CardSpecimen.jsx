/**
 * CardSpecimen: one consequence card as the product draws it, with no map around it.
 * Same markup and classes as ConsequenceNode in FuturescaperDemo.jsx, minus the connection handles.
 * Rendered on the server only (no client directive), for the case study's before/after pair.
 */
import './futurescaper.css';
import { CAT, SENT_COLOR, CAT_ICON, SENT_MARK, SIGNAL, TRIANGLE, Svg, cap, impLabel } from './FuturescaperDemo.jsx';

export default function CardSpecimen({ c }) {
  const cat = CAT[c.category];
  const sc = SENT_COLOR[c.sentiment];
  const crit = c.importance === 'critical';
  const innerBg = c.sentiment === 'neutral' ? '#fff' : `color-mix(in srgb, ${sc} 15%, #fff)`;
  return (
    <div className={['metro-card', crit && 'lvl-critical'].filter(Boolean).join(' ')} style={{ background: cat.c }}>
      {crit && (
        <span className="metro-flag" role="img" aria-label="Critical impact">
          <Svg s={13} sw={2.5}>{TRIANGLE}</Svg>
        </span>
      )}
      <div className="metro-inner" style={{ background: innerBg }}>
        <span className="simp-sent-mark" style={{ color: sc }}>
          <Svg s={60} sw={3}>{SENT_MARK[c.sentiment]}</Svg>
        </span>
        <div className="fa-head" style={{ color: cat.head }}>
          <Svg s={13}>{CAT_ICON[c.category]}</Svg>
          <span className="fa-head-label">{cat.label}</span>
        </div>
        <div className="metro-body">
          <span className="simp-sent-chip" style={{ color: sc, background: `color-mix(in srgb, ${sc} 15%, #fff)` }}>
            <Svg s={13} sw={3.6}>{SENT_MARK[c.sentiment]}</Svg>
          </span>
          <span>{c.text}</span>
        </div>
        <div className="fa-metrics">
          <span>{cap(c.probability)}</span>
          <span className="sep">·</span>
          <span>{c.timeFrame}</span>
          <span className="sep">·</span>
          <span className="fa-imp">
            <Svg s={13}>{SIGNAL[c.importance] || SIGNAL.medium}</Svg>
            {impLabel(c.importance)}
          </span>
        </div>
      </div>
    </div>
  );
}
