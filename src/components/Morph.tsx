import { useEffect, useMemo } from 'react';
import { animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { interpolate } from 'flubber';
import { digitPaths } from './digitPaths';
import { EASE, useReduced } from './motion';

const NAVY = '#1A2340';
const GREY = '#A9B1BE';
const CYAN = '#00A9CE';

type Digit = keyof typeof digitPaths;

/** Área del rectángulo que envuelve un subtrazo (para distinguir contorno exterior de huecos). */
function bboxArea(d: string) {
  const n = (d.match(/-?\d*\.?\d+/g) ?? []).map(Number);
  const xs = n.filter((_, i) => i % 2 === 0);
  const ys = n.filter((_, i) => i % 2 === 1);
  return (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
}

/** Contorno exterior + huecos (0, 4, 6, 8, 9 tienen huecos). */
function glyph(n: number) {
  const subs = [...digitPaths[String(n) as Digit]].sort((a, b) => bboxArea(b) - bboxArea(a));
  return { outer: subs[0], holes: subs.slice(1) };
}

function Legend({ fromLabel, toLabel, fromOp, toOp }: { fromLabel: string; toLabel: string; fromOp: unknown; toOp: unknown }) {
  return (
    <div className="morph-legend">
      <motion.span style={{ opacity: fromOp as number }}>{fromLabel}</motion.span>
      <svg width="34" height="20" viewBox="0 0 34 20" aria-hidden>
        <path d="M2 10 H30 M22 3 L30 10 L22 17" fill="none" stroke="#1DD2DD" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <motion.span style={{ opacity: toOp as number, color: '#1DD2DD' }}>{toLabel}</motion.span>
    </div>
  );
}

interface Props { from: number; to: number; fromLabel: string; toLabel: string; note?: string }

/**
 * Protagonista de la slide 3: la cifra de hoy se transforma en la del To Be
 * con los contornos reales de Plus Jakarta Sans. Si son iguales, se recambia con un deslizamiento.
 */
export function Morph({ from, to, fromLabel, toLabel, note }: Props) {
  const reduced = useReduced();
  const p = useMotionValue(reduced ? 1 : 0);
  const a = glyph(from);
  const b = glyph(to);
  const same = from === to;
  const interp = useMemo(() => interpolate(a.outer, b.outer, { maxSegmentLength: 3 }), [a.outer, b.outer]);

  const d = useTransform(p, (v) => interp(v));
  const fill = useTransform(p, [0, 1], [GREY, CYAN]);
  const holesOutScale = useTransform(p, [0, 0.45], [1, 0]);
  const holesInScale = useTransform(p, [0.55, 1], [0, 1]);
  const outY = useTransform(p, [0, 1], [0, -70]);
  const inY = useTransform(p, [0, 1], [70, 0]);
  const outOp = useTransform(p, [0, 0.6], [1, 0]);
  const inOp = useTransform(p, [0.35, 1], [0, 1]);
  const fromOp = useTransform(p, [0, 1], [1, 0.55]);
  const toOp = useTransform(p, [0, 1], [0.45, 1]);
  const noteOp = useTransform(p, [0.7, 1], [0, 1]);

  useEffect(() => {
    if (reduced) return;
    const c = animate(p, 1, same ? { delay: 0.8, duration: 0.9, ease: EASE } : { delay: 0.8, duration: 1.1, ease: [0.65, 0, 0.35, 1] });
    return () => c.stop();
  }, [p, reduced, same]);

  const holeStyle = { transformBox: 'fill-box' as const, transformOrigin: 'center' };
  const label = `${from} ${fromLabel}, ${to} ${toLabel}`;

  let art;
  if (reduced) {
    // Movimiento reducido: solo fades.
    art = (
      <svg width="330" height="440" viewBox="0 0 300 400" role="img" aria-label={label}>
        <motion.g initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ delay: 0.6, duration: 0.6 }}>
          <path d={a.outer} fill={GREY} />
          {a.holes.map((h) => <path key={h} d={h} fill={NAVY} />)}
        </motion.g>
        <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6, duration: 0.6 }}>
          <path d={b.outer} fill={CYAN} />
          {b.holes.map((h) => <path key={h} d={h} fill={NAVY} />)}
        </motion.g>
      </svg>
    );
  } else if (same) {
    art = (
      <div style={{ position: 'relative', width: 330, height: 440, overflow: 'hidden' }} role="img" aria-label={label}>
        {[{ g: a, c: GREY, y: outY, o: outOp }, { g: b, c: CYAN, y: inY, o: inOp }].map(({ g, c, y, o }, i) => (
          <motion.svg key={i} width="330" height="440" viewBox="0 0 300 400" style={{ position: 'absolute', inset: 0, y, opacity: o }}>
            <path d={g.outer} fill={c} />
            {g.holes.map((h) => <path key={h} d={h} fill={NAVY} />)}
          </motion.svg>
        ))}
      </div>
    );
  } else {
    art = (
      <svg width="330" height="440" viewBox="0 0 300 400" role="img" aria-label={label}>
        <motion.path d={d} style={{ fill }} />
        {a.holes.map((h) => <motion.path key={`a${h}`} d={h} fill={NAVY} style={{ ...holeStyle, scale: holesOutScale }} />)}
        {b.holes.map((h) => <motion.path key={`b${h}`} d={h} fill={NAVY} style={{ ...holeStyle, scale: holesInScale }} />)}
      </svg>
    );
  }

  return (
    <>
      {art}
      <Legend fromLabel={fromLabel} toLabel={toLabel} fromOp={fromOp} toOp={toOp} />
      {note && <motion.div className="morph-note" style={{ opacity: noteOp }}>{note}</motion.div>}
    </>
  );
}
