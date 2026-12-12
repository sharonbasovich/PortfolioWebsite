import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useStore } from '@src/store';
import { internships } from './internships';
import s from './studio.module.scss';

const Showpiece = dynamic(() => import('@src/components/canvas/showpiece/Showpiece'), { ssr: false });
export function Arrow({ dir = 0 }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      style={{ transform: 'rotate(' + dir + 'deg)' }}
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
    >
      <path d="M3 12h17m-7-7 7 7-7 7" />
    </svg>
  );
}
export function Header({ active, past, dark }) {
  return (
    <header className={s.header} data-past={past || undefined}>
      <a href="#top" className={s.mark} aria-label="Sharon Basovich home">
        S<span>B</span>
        <i />
      </a>
      <nav aria-label="Main navigation">
        <a href="#internships" aria-current={active === 'internships' ? 'location' : undefined}>
          Work
        </a>
        <a href="#projects" aria-current={active === 'projects' ? 'location' : undefined}>
          Projects
        </a>
        <a href="/resume.pdf" target="_blank" rel="noreferrer">
          Resume
          <Arrow dir={-45} />
        </a>
      </nav>
      <div className={s.actions}>
        <button
          aria-label={'Switch to ' + (dark ? 'light' : 'dark') + ' mode'}
          type="button"
          className={s.theme}
          onClick={() => useStore.getState().setTheme(dark ? 'light' : 'dark')}
        >
          <svg
            viewBox="0 0 24 24"
            width="22"
            height="22"
            aria-hidden="true"
            stroke="currentColor"
            strokeWidth="1.6"
            fill="none"
          >
            <circle cx="12" cy="12" r="8.4" />
            <path fill="currentColor" stroke="none" d="M12 3.6a8.4 8.4 0 0 1 0 16.8Z" />
          </svg>
        </button>
        <a href="#contact" className={s.talk}>
          Let's talk <Arrow dir={-45} />
        </a>
      </div>
      <i aria-hidden="true" className={s.read} />
    </header>
  );
}

// A short outward wave follows the drag. After the spring settles there is
// no animation loop for the background.
function Contours() {
  const paths = useRef(null);
  useEffect(() => {
    const element = paths.current;
    const root = element.closest('[data-journey]');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let targetX = 0,
      targetY = 0,
      x = 0,
      y = 0,
      frame = 0;
    function paint() {
      frame = 0;
      x += (targetX - x) * 0.095;
      y += (targetY - y) * 0.095;
      element.style.setProperty('--bend-x', x.toFixed(2) + 'px');
      element.style.setProperty('--bend-y', y.toFixed(2) + 'px');
      element.style.setProperty('--bend-a', (y * 0.05).toFixed(2) + 'deg');
      if (Math.abs(targetX - x) + Math.abs(targetY - y) > 0.1) frame = requestAnimationFrame(paint);
    }
    function move(event) {
      if (reduced.matches || event.pointerType === 'touch') return;
      const rect = element.getBoundingClientRect();
      if (rect.bottom < 0) return;
      targetX = (event.clientX / rect.width - 0.5) * 78;
      targetY = ((event.clientY - rect.top) / rect.height - 0.5) * 95;
      if (!frame) frame = requestAnimationFrame(paint);
    }
    function reset() {
      targetX = 0;
      targetY = 0;
      if (!frame) frame = requestAnimationFrame(paint);
    }
    root.addEventListener('pointermove', move, { passive: true });
    root.addEventListener('pointerleave', reset);
    return () => {
      root.removeEventListener('pointermove', move);
      root.removeEventListener('pointerleave', reset);
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <svg ref={paths} className={s.lines} aria-hidden="true" viewBox="0 0 1600 920" preserveAspectRatio="none">
      {Array.from({ length: 22 }, (_, i) => (
        <path
          key={i}
          d={
            'M ' +
            (290 - i * 24) +
            ' 1010 C ' +
            (755 - i * 14) +
            ' ' +
            (550 + i * 16) +
            ' ' +
            (1110 + i * 21) +
            ' ' +
            (929 - i * 12) +
            ' 1740 ' +
            (75 - i * 14)
          }
        />
      ))}
    </svg>
  );
}

export function Opening({ dark, active, progress, turns, brand }) {
  const [ready, setReady] = useState(false);
  const [live, setLive] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  useEffect(() => setLive(true), []);
  return (
    <div className={s.journey} data-journey id="top" tabIndex={-1} data-region>
      <div className={s.mount}>
        <div className={s.object} data-ready={ready || undefined}>
          {live && (
            <Showpiece
              dark={dark}
              active={active}
              progressRef={progress}
              turnsRef={turns}
              onFailure={() => setReady(false)}
              onReady={onReady}
            />
          )}
          <div className={s.fallback} aria-hidden="true">
            <img className={s.cardPhoto} src={'/sharon/badges/' + internships[brand].id + '.svg'} alt="" />
            <img src="/sharon/charms/skyline.webp" alt="" />
            <img src="/sharon/charms/switch.webp" alt="" />
          </div>
        </div>
      </div>
      <section className={s.opening} data-opening>
        <Contours />
        <div className={s.intro}>
          <h1>
            <span>
              <b>Sharon</b>
            </span>{' '}
            <span>
              <em>Basovich</em>
            </span>
          </h1>
          <p>
            Building Inference at <strong>Abstract</strong> <span>(HF0 S26)</span> and studying computer science at
            the University of{' '}
            <span>
              Waterloo. <img src="/sharon/waterloo-crest.png" alt="" width="22" height="24" />
            </span>
          </p>
        </div>
        <div data-slot className={s.slot} aria-hidden="true" />
        <a className={s.down} href="#internships" aria-label="Explore internships">
          <Arrow dir={90} />
        </a>
      </section>
      <section id="internships" className={s.work} data-region tabIndex={-1} aria-label="Internships">
        {internships.map((job, i) => (
          <article key={job.id} className={s.job} data-job>
            <div data-enter>
              {i === 0 && <h2 className={s.experience}>Internships</h2>}
              <div className={s.date}>
                <span>{job.date}</span>
                <span>{job.location}</span>
              </div>
              <h3>{job.name}</h3>
              <p className={s.role}>{job.role}</p>
              <p className={s.lead}>{job.summary}</p>
              <p className={s.detail}>{job.detail}</p>
              {job.metrics && (
                <dl className={s.metrics}>
                  {job.metrics.map((metric) => (
                    <div key={metric.label}>
                      <dt>{metric.label}</dt>
                      <dd>{metric.value}</dd>
                    </div>
                  ))}
                </dl>
              )}
              <p className={s.tools}>{job.tools}</p>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
