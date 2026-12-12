import { useEffect, useRef } from 'react';
import apex from './apex.json';
import s from './studio.module.scss';

const { points } = apex;
const projected = (t, a) =>
  ((t * 1000) / points[points.length - 1][0]).toFixed(2) + ',' + (142 - a * 0.0043).toFixed(2);
const gaps = points
  .map(([t, a], i) =>
    i && t - points[i - 1][0] > 60 ? 'M' + projected(...points[i - 1]) + 'L' + projected(t, a) : '',
  )
  .join(' ');
const line = points.map(([t, a], i) => (i && t - points[i - 1][0] <= 60 ? 'L' : 'M') + projected(t, a)).join(' ');

// Each point is a timestamped APEX tracker observation, in seconds and metres.
// Use the nearest sample during scrubbing. Don't report invented intermediate fixes.
export function Flight() {
  const root = useRef(null);
  useEffect(() => {
    const el = root.current;
    const scroll = el.closest('main');
    const track = el.closest('article') || el;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const label = el.querySelector('output');
    const mark = el.querySelector('circle:last-child');
    const trace = el.querySelector('[data-trace]');
    const guide = el.querySelector('[data-guide]');
    const wave = el.querySelector('[data-wave]');
    let frame = 0,
      pointer = null;
    const draw = () => {
      frame = 0;
      const box = track.getBoundingClientRect();
      if (box.bottom < 0 || box.top > scroll.clientHeight) return;
      const phase = (scroll.clientHeight - box.top) / (scroll.clientHeight + box.height);
      const pct = reduce.matches ? 0.49 : (pointer ?? Math.min(1, Math.max(0, (phase - 0.17) / 0.66)));
      const t = pct * points[points.length - 1][0];
      const point = points.reduce((best, item) => (Math.abs(item[0] - t) < Math.abs(best[0] - t) ? item : best));
      const [time, alt] = point;
      const x = (time * 1000) / points[points.length - 1][0];
      const y = 142 - alt * 0.0043;
      wave.setAttribute('cx', x);
      wave.setAttribute('cy', y);
      guide.setAttribute('transform', 'translate(' + x + ' ' + y + ')');
      mark.setAttribute('cx', x);
      mark.setAttribute('cy', y);
      trace.setAttribute('width', x);
      label.textContent = alt.toLocaleString('en-US') + ' m';
      el.style.setProperty('--height', alt / 29904);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    const scrub = (e) => {
      if (reduce.matches || e.pointerType === 'touch') return;
      const plot = el.querySelector('svg').getBoundingClientRect();
      const rect = e.clientY >= plot.top - 14 ? plot : el.getBoundingClientRect();
      pointer = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      schedule();
    };
    const release = () => {
      pointer = null;
      schedule();
    };
    el.addEventListener('pointermove', scrub);
    el.addEventListener('pointerleave', release);
    scroll.addEventListener('scroll', release, { passive: true });
    const resize = new ResizeObserver(schedule);
    resize.observe(el);
    reduce.addEventListener('change', release);
    draw();
    return () => {
      resize.disconnect();
      cancelAnimationFrame(frame);
      el.removeEventListener('pointermove', scrub);
      el.removeEventListener('pointerleave', release);
      scroll.removeEventListener('scroll', release);
      reduce.removeEventListener('change', release);
    };
  }, []);
  return (
    <div className={s.flight} ref={root} aria-hidden="true">
      <div className={s.earth} />
      <img loading="lazy" alt="" src="/sharon/projects/flight-rig.webp" />
      <div className={s.flightLine}>
        <output>29,904 m</output>
        <svg viewBox="-24 -12 1048 180" aria-hidden="true" fill="none">
          <defs>
            <clipPath id="played">
              <rect data-trace="" width="0" height="160" />
            </clipPath>
          </defs>
          <path d={gaps} stroke="#ffd79d" strokeDasharray="4 5" strokeWidth="3" />
          <path d={line} stroke="white" strokeOpacity=".45" strokeWidth="3" />
          <path d={line} stroke="white" strokeWidth="3" clipPath="url(#played)" />
          <path data-guide="" d="M0,9V160" stroke="white" strokeWidth="2" strokeOpacity=".38" />
          <circle cx="495" cy="14" r="18" data-wave="" fill="#fff2" stroke="#fffb" strokeWidth="2" />
          <circle cx="495" cy="14" r="8" fill="white" />
        </svg>
      </div>
    </div>
  );
}

// The market paths and electron lattice are illustrations, independent of the
// investment team's private data. Recompute only on scroll, resize or interaction.
export function Field({ compute }) {
  const surface = useRef(null);
  useEffect(() => {
    const canvas = surface.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const scroller = canvas.closest('main');
    const track = canvas.closest('article') || canvas;
    const { sin, cos, exp, pow } = Math;
    let desiredX = 0.56,
      desiredY = 0.51,
      x = 0.56,
      y = 0.51,
      frame = 0,
      force = 0,
      over = false,
      visible = false;
    const draw = () => {
      frame = 0;
      if (!visible || document.hidden) return;
      const box = track.getBoundingClientRect();
      const t = reduce.matches ? 0.5 : (scroller.clientHeight - box.top) / (scroller.clientHeight + box.height);
      x += (desiredX - x) * 0.16;
      y += (desiredY - y) * 0.16;
      force += ((over ? 1 : 0) - force) * 0.16;
      const w = canvas.width,
        h = canvas.height;
      if (!w || !h) return;
      ctx.clearRect(0, 0, w, h);
      ctx.lineWidth = Math.max(1, w / 1150);
      if (compute) {
        const nx = Math.ceil(Math.min(w / 5.8, 160)),
          ny = 78;
        const active = force * 1.3;
        for (let row = 0; row < ny; row++) {
          const z = row / ny;
          const a = z * z;
          ctx.fillStyle =
            'rgba(255,' + Math.round(61 + a * 110) + ',' + Math.round(43 + a * 93) + ',' + (0.35 + a * 0.6) + ')';
          for (let col = 0; col < nx; col++) {
            const u = col / nx;
            const dx = (u - x) * 1.25,
              dy = z - y;
            const radius = Math.sqrt(dx * dx + dy * dy);
            const wave =
              0.155 * sin(6 * u + z * 3 - t * 8) + 0.105 * cos(z * 7 + u * 5 + t * 7) + 0.07 * sin(u * 10 - z * 5);
            const lens = active * exp(-radius * radius * 12);
            const xx = u + dx * lens * 0.28 + 0.04 * sin(z * 6 + t * 3);
            const yy = z + 0.16 + wave + sin(18 * radius) * 0.082 * lens;
            const r = (0.001 + a * 0.0016 + wave * 0.001) * w;
            ctx.fillRect(w * (xx * 1.25 - 0.125), h * (yy * 1.12 - 0.14), r, r);
          }
        }
      } else {
        for (let j = 38; j >= 0; j--) {
          const z = j / 38;
          ctx.beginPath();
          for (let i = -1; i <= 140; i++) {
            const u = i / 140;
            const px = ((u - x) * w) / h;
            const delta = 0.17 * exp(-pow(px * 6, 2)) * force * (y - 0.66) * 3;
            const price =
              0.85 -
              0.55 * u +
              0.085 * cos(11 * u + 1.3 * t + z * 3) +
              0.045 * sin(25 * u - t * 2 + z) +
              0.02 * sin(60 * u + z * 2) +
              0.013 * cos(173 * u);
            const yy = (price + delta + 0.24 * z - 0.12) * h;
            if (i === -1) ctx.moveTo(u * w, yy);
            else ctx.lineTo(u * w, yy);
          }
          ctx.strokeStyle = 'rgba(125,255,210,' + (0.09 + pow(1 - z, 4) * 0.72) + ')';
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(143,237,217,.25)';
        for (let i = 0; i < 108; i++) {
          const u = i / 108;
          const height =
            (0.05 + 0.16 * pow(0.5 + 0.5 * cos(i * 42), 3) + 0.1 * exp(-pow((u - x) * 9, 2)) * force) * h;
          ctx.fillRect(u * w, h - height, w / 166, height);
        }
      }
      if (
        !reduce.matches &&
        Math.abs(desiredX - x) + Math.abs(desiredY - y) + Math.abs((over ? 1 : 0) - force) > 0.005
      )
        schedule();
    };
    function schedule() {
      if (!frame && visible) frame = requestAnimationFrame(draw);
    }
    function resize() {
      const scale = Math.min(devicePixelRatio, 1.5);
      canvas.width = Math.round(canvas.clientWidth * scale);
      canvas.height = Math.round(canvas.clientHeight * scale);
      schedule();
    }
    const watch = new ResizeObserver(resize);
    watch.observe(canvas);
    const observer = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        schedule();
      },
      { root: scroller },
    );
    observer.observe(canvas);
    const move = (e) => {
      if (reduce.matches || e.pointerType === 'touch') return;
      const rect = canvas.getBoundingClientRect();
      desiredX = (e.clientX - rect.left) / rect.width;
      desiredY = (e.clientY - rect.top) / rect.height;
      over = true;
      schedule();
    };
    const leave = () => {
      over = false;
      schedule();
    };
    const reset = () => {
      over = false;
      force = 0;
      x = desiredX = 0.56;
      y = desiredY = 0.51;
      schedule();
    };
    reduce.addEventListener('change', reset);
    scroller.addEventListener('scroll', schedule, { passive: true });
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerleave', leave);
    document.addEventListener('visibilitychange', schedule);
    return () => {
      observer.disconnect();
      watch.disconnect();
      cancelAnimationFrame(frame);
      reduce.removeEventListener('change', reset);
      scroller.removeEventListener('scroll', schedule);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerleave', leave);
      document.removeEventListener('visibilitychange', schedule);
    };
  }, [compute]);
  return <canvas ref={surface} className={s.plane} aria-hidden="true" />;
}
