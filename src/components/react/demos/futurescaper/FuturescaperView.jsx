/**
 * The case study's live map: the product's own map page, running in its demo document
 * (/demos/futurescaper/, see PORT.md), on one recorded build.
 *
 * The frame is a laptop view at every size, because the product's map page has no phone layout.
 *
 * Two things here belong to the case study and not to the product:
 *  - Play. The product starts building as soon as it has a scenario, so the document waits for
 *    this button. RESET (DemoFrame) reloads the document and brings the button back.
 *  - The cover. The map zooms on the wheel, which would stop the page scrolling whenever the
 *    pointer crossed it. So the frame only takes the pointer after a click, and gives it back when
 *    the pointer leaves or the visitor presses somewhere else.
 */
import { useEffect, useRef, useState } from 'react';
import DemoFrame from '../_shared/DemoFrame.jsx';
import ProductFrame from '../_shared/ProductFrame.jsx';
import './futurescaper-view.css';

/** Drawn once the demo document's island has mounted. */
const drawn = (doc) => !!doc.querySelector('astro-island')?.childElementCount || !!doc.querySelector('style');

// DemoFrame's stock LIVE label says "synthetic data". This run was recorded from the product.
const LABEL = (
  <span>
    <b>LIVE</b>
    <span className="demoframe-long"> — REAL PRODUCT CODE, ONE RECORDED RUN</span>
  </span>
);

function LiveMap() {
  const frame = useRef(null);
  const box = useRef(null);
  const [played, setPlayed] = useState(false);
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (!active) return undefined;
    const outside = (e) => { if (!box.current?.contains(e.target)) setActive(false); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [active]);

  const play = () => {
    frame.current?.send({ fs: 'play' });
    setPlayed(true);
    setActive(true);
  };

  return (
    <div
      ref={box}
      className="fsv"
      data-active={active ? 'true' : 'false'}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') setActive(false); }}
    >
      <ProductFrame
        ref={frame}
        src="/demos/futurescaper/?start=wait"
        width={1280}
        height={800}
        fixedDesktop
        interactive={active}
        title="Futurescaper, the product's map page on a recorded run"
        revealOn="ready"
        messageKey="fs"
        drawn={drawn}
      />
      {!played && (
        <div className="fsv-cover fsv-start">
          <button type="button" className="fsv-play" onClick={play} data-verb="PLAY">
            <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 1.5 L10.5 6 L2.5 10.5 Z" /></svg>
            PLAY THE BUILD
          </button>
          <span className="fsv-note">One recorded run, about 8 seconds. Nothing leaves this page.</span>
        </div>
      )}
      {played && !active && (
        <button type="button" className="fsv-cover fsv-wake" onClick={() => setActive(true)} data-verb="USE" aria-label="Use the map">
          <span className="fsv-hint">CLICK TO USE THE MAP</span>
        </button>
      )}
    </div>
  );
}

export default function FuturescaperView() {
  return (
    <DemoFrame title="AGENTS.scn · the product's own map" label={LABEL} fill={false}>
      <LiveMap />
    </DemoFrame>
  );
}
