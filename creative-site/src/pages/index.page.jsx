import { useEffect, useState, useRef, useCallback } from 'react';
import Lenis from 'lenis';
import { useStore } from '@src/store';
import CustomHead from '@src/components/dom/CustomHead';
import { useProjectWindowOpen } from '@src/components/dom/projectWindow/ProjectWindow';
import { Header, Opening } from '@src/components/studio/Opening';
import { Exhibition, Contact } from '@src/components/studio/Exhibition';
import s from '@src/components/studio/studio.module.scss';

export default function Page() {
  const main = useRef(null);
  const content = useRef(null);
  const theme = useStore((state) => state.theme);

  const [active, setActive] = useState('top');
  const [past, setPast] = useState(false);
  const progress = useRef(0);
  const turns = useRef(0);
  const [brand, setBrand] = useState(0);
  const project = useProjectWindowOpen();

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#10141d' : '#eef1f4');
  }, [theme]);

  useEffect(() => {
    const pane = main.current;
    const track = content.current;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const pointer = matchMedia('(pointer: fine)');
    let lenis;
    const configure = () => {
      lenis?.destroy();
      lenis = null;

      if (pointer.matches && !motion.matches) {
        lenis = new Lenis({
          wrapper: pane,
          content: track,
          autoRaf: true,
          lerp: 0.135,
          smoothWheel: true,
          syncTouch: false,
        });
      }
      useStore.setState({ lenis, introOut: true, isLoading: false });
    };
    configure();
    const header = pane.parentElement.querySelector('header');
    const journey = track.querySelector('[data-journey]');
    const hero = track.querySelector('[data-opening]');
    const jobs = Array.from(track.querySelectorAll('[data-job]'));
    const slot = track.querySelector('[data-slot]');

    const stacked = matchMedia('(max-aspect-ratio:1/1), (max-width:730px) and (min-height:520px)');
    const clamp = (t) => Math.max(0, Math.min(1, t));
    const ease = (t) => t * t * (3 - 2 * t);
    const regions = Array.from(track.querySelectorAll('[data-region]'));
    const tracked = Array.from(track.querySelectorAll('[data-track]'));
    let frame = 0;
    const paint = () => {
      frame = 0;
      const h = pane.clientHeight;
      const y = pane.scrollTop;
      const max = Math.max(pane.scrollHeight - h, 1);
      const region = regions.filter((el) => el.getBoundingClientRect().top < h * 0.38).pop();
      const values = tracked.map((el) => [el, el.getBoundingClientRect()]);
      const t = Math.max(0, Math.min(1, y / Math.max(1, hero.offsetHeight)));
      const narrow = stacked.matches;
      const progressValue = narrow ? clamp(t / 0.89) : t;
      const pass = motion.matches ? Number(progressValue >= 0.5) : ease(progressValue);
      let phase = 0;
      for (const job of jobs.slice(1)) {
        const top = job.getBoundingClientRect().top;
        phase += ease(clamp(((narrow ? 0.83 : 0.74) * h - top) / (0.32 * h)));
      }
      turns.current = motion.matches ? Math.round(phase) : phase;
      setBrand(Math.round(phase));
      progress.current = pass;
      if (narrow) {
        const start = slot.offsetTop;
        journey.style.setProperty('--object-top', (start * (1 - pass)).toFixed(2) + 'px');
      }
      journey.style.setProperty('--pass', pass.toFixed(4));
      if (journey.dataset.badge !== String(pass > 0.47)) journey.dataset.badge = String(pass > 0.47);
      if (journey.dataset.company !== String(Math.round(phase)))
        journey.dataset.company = String(Math.round(phase));
      header.style.setProperty('--read', Math.max(0, Math.min(1, y / max)).toFixed(4));
      setActive(region?.id || 'top');
      setPast(y > 35);
      values.forEach(([el, r]) => {
        if (r.top > h * 1.25 || r.bottom < -h * 0.25) return;
        const u = (h - r.top) / (r.height + h);
        el.style.setProperty('--phase', motion.matches ? '0.5' : u.toFixed(4));
      });
    };
    const refresh = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const resize = new ResizeObserver(refresh);
    resize.observe(track);
    resize.observe(hero);
    resize.observe(slot);
    document.fonts.ready.then(() => {
      if (pane.isConnected) refresh();
    });
    resize.observe(pane);
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach(({ target, isIntersecting }) => {
          if (isIntersecting) {
            target.dataset.in = '';
            observer.unobserve(target);
          }
        });
      },
      { root: pane, rootMargin: '0% 0% -4% 0%' },
    );
    track.querySelectorAll('[data-enter]').forEach((el) => observer.observe(el));
    pane.dataset.run = '';
    pane.addEventListener('scroll', refresh, { passive: true });
    motion.addEventListener('change', configure);
    pointer.addEventListener('change', configure);
    motion.addEventListener('change', refresh);
    const seek = (event) => {
      // Back from the project viewer restores the opener's exact offset,
      // even when it differs from the location of the last navigation link.
      if (event?.oldURL?.includes('#view=')) return;
      const id = location.hash.slice(1);
      if (!id || id.startsWith('view=')) return;
      const anchor = document.getElementById(id);
      if (!anchor) return;
      if (lenis) lenis.scrollTo(anchor, { immediate: true, force: true });
      else anchor.scrollIntoView({ block: 'start' });
      refresh();
    };
    window.addEventListener('hashchange', seek);
    seek();
    paint();
    return () => {
      delete pane.dataset.run;
      lenis?.destroy();
      useStore.setState({ lenis: undefined });
      cancelAnimationFrame(frame);
      resize.disconnect();
      observer.disconnect();
      pane.removeEventListener('scroll', refresh);
      window.removeEventListener('hashchange', seek);
      motion.removeEventListener('change', configure);
      pointer.removeEventListener('change', configure);
      motion.removeEventListener('change', refresh);
    };
  }, []);
  const follow = useCallback((e) => {
    const anchor = e.target.closest('a[href^="#"]');
    if (!anchor || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return;
    const target = document.getElementById(anchor.hash.slice(1));
    if (!target) return;
    e.preventDefault();
    const { lenis } = useStore.getState();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (window.location.hash !== anchor.hash)
      history.replaceState(
        { ...history.state, as: location.pathname + location.search + anchor.hash },
        '',
        anchor.hash,
      );
    if (e.detail === 0) target.focus({ preventScroll: true });
    if (lenis) lenis.scrollTo(target, { duration: 1.05, easing: (t) => 1 - (1 - t) ** 4, force: true });
    else target.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth' });
  }, []);
  return (
    <div className={s.studio} onClick={follow} data-active={active} data-project={project || undefined}>
      <CustomHead />
      <Header active={active} past={past} dark={theme === 'dark'} />
      <main id="main" ref={main} className={s.main} tabIndex={-1}>
        <div ref={content}>
          <Opening
            progress={progress}
            turns={turns}
            brand={brand}
            dark={theme === 'dark'}
            active={(active === 'top' || active === 'internships') && !project}
          />
          <Exhibition />
          <Contact />
        </div>
      </main>
    </div>
  );
}
