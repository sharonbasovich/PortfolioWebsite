import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { assemble, studioMap } from './studio';
import { loadPass } from './pass';

const { clamp, damp } = THREE.MathUtils;
const fullTurn = 2 * Math.PI;
const heroLabel =
  'Skyline and mechanical switch keychain. Drag or use arrow keys to rotate. Tap the switch or car, or press Enter, for lights.';
const badges = ['Abstract', 'RBC', 'Magna International'];

function showPoster(canvas, options) {
  canvas.style.visibility = 'hidden';
  canvas.tabIndex = -1;
  options.current.onFailure?.();
}

function disposeModel(root) {
  const resources = new Set();
  root.traverse((part) => {
    if (!part.isMesh) return;
    if (part.isInstancedMesh) part.dispose();
    resources.add(part.geometry);
    resources.add(part.material);
  });
  resources.forEach((item) => item.dispose());
}

function stage(canvas, options) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 8);
  camera.position.z = 2.37;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.02;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let controls = [];
  let lightsOn = false;
  let pressedAt = -Infinity;
  let tap = null;
  function toggleLights() {
    pressedAt = performance.now();
    lightsOn = !lightsOn;
    canvas.setAttribute('aria-pressed', String(lightsOn));
    refresh();
  }
  function hitsCharm(event) {
    const rect = canvas.getBoundingClientRect();
    ndc.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((event.clientY - rect.top) / rect.height) * 2,
    );
    ray.setFromCamera(ndc, camera);
    return ray.intersectObjects(controls, false).length !== 0;
  }
  const input = {
    x: 0,
    y: 0,
    yaw: 0,
    pitch: 0,
    id: null,
    lastX: 0,
    lastY: 0,
    lastMove: 0,
    spin: 0,
    drag: 0,
    fling: 0,
  };
  const pose = {
    yaw: 0,
    pitch: 0,
    hoverX: 0,
    hoverY: 0,
    velocity: 0,
    progress: 0,
    time: 0,
    dark: false,
    turns: 0,
    halfHeight: 0.56,
    switchTravel: 0,
    light: 0,
    drag: 0,
    delta: 0,
    fling: 0,
  };
  let width = 0;
  let height = 0;
  let visible = false;
  let disposed = false;
  let failed = false;
  let contextLost = false;
  let first = true;
  let map;
  let passTextures;
  let warmTexture = 0;
  let badgeId = -1;
  let flipPosition = 0;
  let compose;
  let last = 0;
  let frame = 0;
  let syncFrame = 0;

  function canDraw() {
    return (
      !disposed &&
      !failed &&
      !contextLost &&
      compose &&
      width > 0 &&
      height > 0 &&
      visible &&
      options.current.active &&
      !document.hidden
    );
  }

  function fail() {
    if (disposed || failed) return;
    failed = true;
    refresh();
    showPoster(canvas, options);
  }

  renderer.debug.onShaderError = (gl) => {
    if (!gl.isContextLost()) fail();
  };

  function draw(timestamp) {
    frame = 0;
    if (!canDraw()) return;
    try {
      paint(timestamp);
    } catch {
      if (!renderer.getContext().isContextLost()) fail();
    }
  }

  function paint(timestamp) {
    if (!map) {
      map = studioMap(renderer);
      scene.environment = map.texture;
    }
    const dt = last ? clamp((timestamp - last) / 1000, 0, 0.045) : 1 / 60;
    pose.delta = last && !reduce.matches ? dt : 0;
    pose.fling = pose.delta ? input.fling : 0;
    input.fling = pose.fling * Math.exp(-9 * dt);
    last = timestamp;
    if (!reduce.matches && input.id === null) {
      input.spin *= Math.exp(-4.45 * dt);
      input.yaw += dt * input.spin;
      input.pitch = damp(input.pitch, 0, 3.6, dt);
      // Return gently to the closest complete turn after a throw.
      const rest = Math.round(input.yaw / fullTurn) * fullTurn;
      if (Math.abs(input.spin) < 0.42) input.yaw = damp(input.yaw, rest, 1.5, dt);
    }
    const previous = pose.yaw;
    pose.yaw = reduce.matches ? input.yaw : damp(pose.yaw, input.yaw, 22, dt);
    pose.velocity = reduce.matches ? 0 : (pose.yaw - previous) / Math.max(dt, 0.001);
    pose.pitch = reduce.matches ? input.pitch : damp(pose.pitch, input.pitch, 17, dt);
    pose.hoverX = reduce.matches ? 0 : damp(pose.hoverX, input.x, 7.5, dt);
    pose.hoverY = reduce.matches ? 0 : damp(pose.hoverY, input.y, 7.5, dt);
    const progress = clamp(options.current.progressRef?.current || 0, 0, 1);
    const turns = clamp(options.current.turnsRef?.current || 0, 0, 2);
    pose.progress = reduce.matches ? Math.round(progress) : progress;
    // A partial scroll must never leave a badge parked edge-on. Rotate
    // through the closest face with a continuous reversible ease.
    const target = Math.round(turns);
    flipPosition = reduce.matches || first ? target : damp(flipPosition, target, 6.8, dt);
    const full = Math.floor(flipPosition);
    pose.turns = full + THREE.MathUtils.smoothstep(flipPosition - full, 0, 1);
    pose.drag = reduce.matches ? input.drag : damp(pose.drag, input.drag, 12.5, dt);
    const nextId = pose.progress < 0.52 ? -1 : Math.round(pose.turns);
    if (badgeId !== nextId) {
      badgeId = nextId;
      canvas.setAttribute(
        'aria-label',
        badgeId < 0
          ? heroLabel
          : badges[badgeId] + ' internship pass. Drag or use arrow keys to tilt. Press Enter for the car lights.',
      );
    }
    pose.time = reduce.matches ? 0 : pose.time + dt;
    // Key travel bottoms out quickly, then the spring returns under load.
    const elapsed = Math.max(0, timestamp - pressedAt);
    pose.switchTravel =
      reduce.matches || elapsed > 620
        ? 0
        : elapsed < 82
          ? THREE.MathUtils.smoothstep(elapsed, 0, 82)
          : Math.exp(-(elapsed - 82) / 108) * Math.cos((elapsed - 82) / 68);
    pose.light = reduce.matches ? Number(lightsOn) : damp(pose.light, Number(lightsOn), lightsOn ? 21 : 9, dt);
    pose.dark = options.current.dark;
    compose(pose);
    renderer.render(scene, camera);
    if (failed || contextLost) return;
    if (first) {
      first = false;
      canvas.style.visibility = 'visible';
      canvas.tabIndex = 0;
      options.current.onReady?.();
    } else if (warmTexture < passTextures.length) {
      // Spread texture uploads across visible frames. In particular, the
      // final badge art is already on the GPU by the time the pass turns.
      renderer.initTexture(passTextures[warmTexture]);
      warmTexture += 1;
    }
    if (!reduce.matches) frame = requestAnimationFrame(draw);
  }

  function refresh() {
    if (canDraw()) {
      if (!frame) frame = requestAnimationFrame(draw);
    } else {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(syncFrame);
      syncFrame = 0;
      frame = 0;
      input.fling = 0;
      last = 0;
    }
  }

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (width && height) {
      camera.aspect = width / height;
      const field = Math.max(1.118, 1.444 / camera.aspect);
      pose.halfHeight = field * 0.5;
      camera.fov = (2 * Math.atan(field / (2 * camera.position.z)) * 180) / Math.PI;
      camera.updateProjectionMatrix();
      const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(1700000 / (width * height)));
      renderer.setDrawingBufferSize(width, height, dpr);
    }
    refresh();
  }

  function move(event) {
    if (!event.isPrimary) return;
    if (event.pointerId === input.id) {
      const dx = (event.clientX - input.lastX) / width;
      const dy = (event.clientY - input.lastY) / height;
      const seconds = clamp((event.timeStamp - input.lastMove) * 0.001, 0.005, 0.08);
      input.yaw += dx * 5.2;
      input.drag = clamp(input.drag + dx * 4, -1, 1);
      input.pitch = clamp(input.pitch + dy * 0.63, -0.29, 0.13);
      input.spin = damp(input.spin, clamp((dx * 5.2) / seconds, -11, 11), 38, seconds);
      input.lastX = event.clientX;
      input.lastY = event.clientY;
      input.lastMove = event.timeStamp;
    } else if (event.pointerType !== 'touch' && !reduce.matches) {
      const rect = canvas.getBoundingClientRect();
      input.x = clamp((2 * (event.clientX - rect.left)) / rect.width - 1, -1, 1);
      input.y = clamp(1 - (2 * (event.clientY - rect.top)) / rect.height, -1, 1);
    } else return;
    refresh();
  }
  function press(event) {
    if (!event.isPrimary || event.button !== 0 || input.id !== null) return;
    tap = { x: event.clientX, y: event.clientY, start: event.timeStamp };
    input.id = event.pointerId;
    input.spin = 0;
    input.drag = 0;
    input.lastX = event.clientX;
    input.lastY = event.clientY;
    input.lastMove = event.timeStamp;
    canvas.setPointerCapture(input.id);
    canvas.style.cursor = 'grabbing';
  }
  function release(event) {
    if (input.id === null || (event.pointerId != null && input.id !== event.pointerId)) return;
    if (
      tap &&
      event.type === 'pointerup' &&
      event.timeStamp - tap.start < 550 &&
      Math.hypot(event.clientX - tap.x, event.clientY - tap.y) <= 6 &&
      hitsCharm(event)
    )
      toggleLights();
    tap = null;
    if (event.type !== 'pointerup' || event.timeStamp - input.lastMove > 80 || reduce.matches) input.spin = 0;
    const id = input.id;
    input.id = null;
    input.drag = 0;
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    canvas.style.cursor = 'grab';
    refresh();
  }
  function leave() {
    input.x = 0;
    input.y = 0;
    if (input.id === null) input.drag = 0;
  }
  function keyboard(event) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!event.repeat) toggleLights();
      return;
    }
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight' && event.key !== 'Home') return;
    event.preventDefault();
    input.spin = 0;
    input.yaw = event.key === 'Home' ? 0 : input.yaw + (event.key === 'ArrowLeft' ? -0.64 : 0.64);
    input.x = event.key === 'Home' ? 0 : event.key === 'ArrowLeft' ? -1 : 1;
    input.drag = reduce.matches ? input.x : 0;
    refresh();
  }
  function lost(event) {
    event.preventDefault();
    contextLost = true;
    first = true;
    refresh();
    showPoster(canvas, options);
  }
  function restored() {
    contextLost = false;
    map?.dispose();
    map = null;
    warmTexture = 0;
    refresh();
  }

  const handlers = {
    pointerdown: press,
    pointermove: move,
    pointerleave: leave,
    pointerup: release,
    pointercancel: release,
    lostpointercapture: release,
    keydown: keyboard,
    webglcontextlost: lost,
    webglcontextrestored: restored,
  };
  const scroller = canvas.closest('main') || window;
  const scrollTop = () => (scroller === window ? window.scrollY : scroller.scrollTop);
  let previousScroll = scrollTop();
  const onScroll = () => {
    const current = scrollTop();
    const travel = current - previousScroll;
    previousScroll = current;
    if (!canDraw()) return;
    if (reduce.matches) {
      // Paint after the page's progress refs have been updated, even if the
      // main scroller and the canvas attached their listeners out of order.
      if (!syncFrame)
        syncFrame = requestAnimationFrame(() => {
          syncFrame = 0;
          refresh();
        });
    } else {
      const viewport = scroller === window ? window.innerHeight : scroller.clientHeight;
      input.fling = clamp(input.fling + (travel / Math.max(1, viewport)) * 6.6, -1.35, 1.35);
    }
  };
  scroller.addEventListener('scroll', onScroll, { passive: true });
  Object.entries(handlers).forEach(([name, handler]) => canvas.addEventListener(name, handler));
  window.addEventListener('blur', release);
  document.addEventListener('visibilitychange', refresh);
  reduce.addEventListener('change', refresh);
  const observer = new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      refresh();
    },
    { root: scroller === window ? null : scroller },
  );
  const size = new ResizeObserver(resize);
  observer.observe(canvas);
  size.observe(canvas);
  resize();

  const loader = new GLTFLoader();
  const models = ['skyline', 'switch'].map((name) => loader.loadAsync('/sharon/charms/' + name + '.glb'));
  Promise.allSettled([...models, ...loadPass()])
    .then((assets) => {
      if (disposed || assets.some((asset) => asset.status === 'rejected')) {
        assets.forEach((asset) => {
          if (asset.status !== 'fulfilled') return;
          if (asset.value.isTexture) asset.value.dispose();
          else disposeModel(asset.value.scene);
        });
        if (!disposed) fail();
        return;
      }
      passTextures = assets.slice(2).map((asset) => asset.value);
      for (const asset of assets.slice(0, 2)) {
        asset.value.scene.traverse((node) => {
          if (node.isMesh) controls.push(node);
        });
      }
      compose = assemble(scene, assets[0].value.scene, assets[1].value.scene, passTextures);
      refresh();
    })
    .catch(fail);

  return {
    refresh,
    dispose() {
      disposed = true;
      refresh();
      observer.disconnect();
      size.disconnect();
      scroller.removeEventListener('scroll', onScroll);
      Object.entries(handlers).forEach(([name, handler]) => canvas.removeEventListener(name, handler));
      window.removeEventListener('blur', release);
      document.removeEventListener('visibilitychange', refresh);
      reduce.removeEventListener('change', refresh);
      map?.dispose();
      passTextures?.forEach((texture) => texture.dispose());
      disposeModel(scene);
      renderer.dispose();
    },
  };
}

export default function Showpiece({ dark = false, active = true, progressRef, turnsRef, onReady, onFailure }) {
  const surface = useRef(null);
  const instance = useRef(null);
  const options = useRef({});
  options.current = { dark, active, progressRef, turnsRef, onReady, onFailure };

  useEffect(() => {
    try {
      instance.current = stage(surface.current, options);
    } catch {
      // Devices without WebGL retain the poster behind this transparent canvas.
      showPoster(surface.current, options);
      return undefined;
    }
    return () => {
      instance.current.dispose();
      instance.current = null;
    };
  }, []);
  useEffect(() => {
    instance.current?.refresh();
  }, [active, dark]);

  return (
    <canvas
      ref={surface}
      tabIndex={0}
      role="button"
      aria-pressed="false"
      aria-keyshortcuts="Enter Space ArrowLeft ArrowRight Home"
      aria-label={heroLabel}
      style={{ display: 'block', width: '100%', height: '100%', cursor: 'grab', touchAction: 'pan-y pinch-zoom' }}
    />
  );
}
