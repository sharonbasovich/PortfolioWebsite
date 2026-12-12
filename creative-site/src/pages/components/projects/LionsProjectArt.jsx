import { useEffect, useRef } from 'react';
import Image from 'next/image';
import styles from './LionsProjectArt.module.scss';

function getScrollProgress(track, scroller) {
  const height = scroller?.clientHeight || window.innerHeight;
  const top = track.getBoundingClientRect().top - (scroller?.getBoundingClientRect().top || 0);
  // The gallery pins its inner spread. Travel belongs to the article, so
  // a stationary screen position still produces a changing camera angle.
  if (track.hasAttribute('data-case'))
    return Math.min(1, Math.max(0, (height - top) / (height + track.offsetHeight)));
  const distance = Math.min(track.offsetHeight, height * 1.2) * 0.62 + height * 0.37;
  return Math.min(1, Math.max(0, (height * 1.03 - top) / Math.max(1, distance)));
}

export default function LionsProjectArt({ priority = false, decorative = false }) {
  const stage = useRef(null);
  const canvas = useRef(null);

  useEffect(() => {
    const box = stage.current;
    const surface = canvas.current;
    const scroller = box.closest('main');
    const track = box.closest('article, [data-project-art-track]') || box;
    const eventTarget = scroller || window;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let scene;
    let frame = 0;
    let inRange = false;
    let isVisible = false;
    let lastProgress = -1,
      lastYaw = 0,
      lastWidth = 0,
      lastHeight = 0;
    const exhibit = track.hasAttribute('data-case');
    let loading = false;
    let failed = false;
    let cancelled = false;
    let targetYaw = 0;
    let yaw = 0;
    let lastTime = 0;
    const move = (event) => {
      if (event.pointerType === 'touch') return;
      const rect = box.getBoundingClientRect();
      targetYaw = ((event.clientX - rect.left) / rect.width - 0.5) * 1.35;
      requestDraw();
    };
    const leave = () => {
      targetYaw = 0;
      requestDraw();
    };

    function draw(time) {
      frame = 0;
      if (!isVisible || !scene || motion.matches || failed || document.hidden) return;
      const { clientWidth, clientHeight } = box;
      if (clientWidth === 0 || clientHeight === 0) return;
      const delta = Math.min(50, time - lastTime);
      lastTime = time;
      yaw += (targetYaw - yaw) * (1 - Math.exp(-delta * 0.012));
      const progress = getScrollProgress(track, scroller);
      if (
        lastProgress === progress &&
        Math.abs(lastYaw - yaw) < 0.0005 &&
        lastWidth === clientWidth &&
        lastHeight === clientHeight &&
        Math.abs(yaw - targetYaw) <= 0.001
      )
        return;
      lastProgress = progress;
      lastYaw = yaw;
      lastWidth = clientWidth;
      lastHeight = clientHeight;
      const reveal = scene.draw(progress, clientWidth, clientHeight, yaw, exhibit);
      if (Math.abs(yaw - targetYaw) > 0.001) requestDraw();
      box.dataset.lionsReveal = reveal.toFixed(3);
      box.dataset.lionsReady = 'true';
    }

    function requestDraw() {
      if (!frame && isVisible && scene && !failed && !motion.matches) {
        frame = requestAnimationFrame(draw);
      }
    }

    async function prepare() {
      if (scene || loading || failed || motion.matches) return;
      loading = true;
      try {
        const { createLionsRobotScene } = await import('./LionsRobotScene');
        if (cancelled || motion.matches) return;
        const prepared = await createLionsRobotScene(surface);
        if (cancelled || motion.matches) {
          prepared.dispose();
          return;
        }
        scene = prepared;
        requestDraw();
      } catch {
        // Keep the photographic fallback on hardware without WebGL.
        failed = true;
      } finally {
        loading = false;
      }
    }

    function onPreferenceChange() {
      lastProgress = -1;
      yaw = targetYaw = 0;
      if (motion.matches) {
        cancelAnimationFrame(frame);
        frame = 0;
        delete box.dataset.lionsReady;
        delete box.dataset.lionsReveal;
      } else if (inRange) {
        prepare();
        requestDraw();
      }
    }

    function onContextLost() {
      failed = true;
      delete box.dataset.lionsReady;
      delete box.dataset.lionsReveal;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        inRange = entry.isIntersecting;
        if (inRange) {
          prepare();
          requestDraw();
        }
      },
      { root: scroller, rootMargin: '480px 0px' },
    );
    const visible = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting;
        if (isVisible) requestDraw();
      },
      { root: scroller },
    );
    visible.observe(box);
    const resize = new ResizeObserver(requestDraw);
    observer.observe(box);
    resize.observe(box);
    box.addEventListener('pointermove', move);
    box.addEventListener('pointerleave', leave);
    eventTarget.addEventListener('scroll', requestDraw, { passive: true });
    document.addEventListener('visibilitychange', requestDraw);
    motion.addEventListener('change', onPreferenceChange);
    surface.addEventListener('webglcontextlost', onContextLost);

    return () => {
      cancelled = true;
      observer.disconnect();
      visible.disconnect();
      resize.disconnect();
      cancelAnimationFrame(frame);
      box.removeEventListener('pointermove', move);
      box.removeEventListener('pointerleave', leave);
      eventTarget.removeEventListener('scroll', requestDraw);
      document.removeEventListener('visibilitychange', requestDraw);
      motion.removeEventListener('change', onPreferenceChange);
      surface.removeEventListener('webglcontextlost', onContextLost);
      scene?.dispose();
    };
  }, []);

  return (
    <div
      ref={stage}
      className={styles.stage}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : 'Lions Robotics’ competition robot.'}
      aria-hidden={decorative || undefined}
      data-lions-art
    >
      {/* The Lions site’s reference photo stays visible until the model renders. */}
      <Image
        className={styles.poster}
        src="/sharon/projects/lions-robot-poster.webp"
        alt=""
        fill
        priority={priority}
        unoptimized
        sizes="(max-width: 800px) 85vw, 55vw"
      />
      <canvas ref={canvas} className={styles.canvas} aria-hidden="true" />
    </div>
  );
}
