import * as THREE from 'three';
import { coupleSwitch } from './lighting';
import { makePass } from './pass.js';

const { PI, cos, sin } = Math;
const { clamp, lerp, smootherstep } = THREE.MathUtils;
const TAU = 2 * PI;
const radius = 0.177;
const up = new THREE.Vector3(0, 1, 0);

// Large diffusers, black flags and strip lights reflected in the paint and steel.
// Only the prefiltered radiance map survives this one-time stage setup.
export function studioMap(renderer) {
  const studio = new THREE.Scene();
  studio.background = new THREE.Color(0.084, 0.097, 0.14);
  const panel = new THREE.PlaneGeometry(1, 1);
  function card(x, y, z, width, height, gain, tint = 0xffffff, tilt = 0) {
    const light = new THREE.Mesh(
      panel,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(tint).multiplyScalar(gain),
        toneMapped: false,
      }),
    );
    light.position.set(x, y, z);
    light.scale.set(width, height, 1);
    light.lookAt(0, 0, 0);
    light.rotateZ(tilt);
    studio.add(light);
  }
  card(0, -4, 0, 23, 19, 0.49, 0xc8d7ee);
  card(-3, 5, 1.2, 5.1, 6.8, 4.6, 0xfafcff, -0.21);
  card(1.6, 3.4, -4, 9.8, 1.35, 7.8, 0xe6f2ff, -0.12);
  card(2, 1.12, -4.7, 8.5, 0.2, 11, 0xffffff, -0.12);
  // Long horizon and an offset softbox give the windscreen a highlight
  // even at the initial yaw, before anyone touches the scene.
  card(-3.7, 1.8, 3.5, 4.8, 0.44, 2.9, 0xb9d8ff, -0.51);
  card(-3.7, 1.32, 3.65, 4.8, 0.095, 4.2, 0xf0f5ff, -0.51);
  card(-4, -0.08, 1, 5.7, 1.8, 0.009);
  card(-4.1, 1.35, 0.45, 5.7, 0.26, 8.8);
  card(4.8, 1.68, 0.16, 1.35, 4.7, 4, 0xd6ebff, 0.41);
  card(4.8, 0.5, 2.6, 0.36, 4.8, 6, 0xf0f8ff, 0.38);
  card(3, -0.9, 0, 9, 0.9, 0.014);
  card(-1.9, 2.9, 4.85, 5.6, 1.12, 2.3, 0xfff8f0, 0.31);
  card(0, -1.15, 3.9, 8, 1.3, 0.042);
  card(-2, -1.63, 2.85, 5.6, 0.38, 2.2, 0xadcfff);
  const generator = new THREE.PMREMGenerator(renderer);
  try {
    return generator.fromScene(studio, 0, 0.05, 30);
  } finally {
    generator.dispose();
    panel.dispose();
    studio.children.forEach((mesh) => mesh.material.dispose());
  }
}

// A single continuous, bevelled strip of wire makes two turns. Its cut ends
// are visible at a shallow viewing angle, as on a real split ring.
function splitRing() {
  const positions = [];
  const indices = [];
  const cornerSteps = 4;
  const profile = 4 * cornerSteps;
  const steps = 300;
  for (let s = 0; s <= steps; s += 1) {
    const t = s / steps;
    const turns = 1.921 * (t - 0.5);
    for (let k = 0; k < profile; k += 1) {
      const quadrant = Math.floor(k / cornerSteps);
      const angle = ((quadrant + (k % cornerSteps) / (cornerSteps - 1)) * PI) / 2;
      const radial = (quadrant === 0 || quadrant === 3 ? 1 : -1) * 0.0075 + 0.0038 * cos(angle);
      const depth = (quadrant < 2 ? 1 : -1) * 0.00265 + 0.0038 * sin(angle);
      const a = turns * TAU + 0.88 + radial * 3.5;
      positions.push((radius + radial) * cos(a), (radius + radial) * sin(a), turns * 0.0136 + depth);
      if (s) {
        const first = (s - 1) * profile + k;
        const next = (s - 1) * profile + ((k + 1) % profile);
        indices.push(first, first + profile, next, next, first + profile, next + profile);
      }
    }
  }
  const end = steps * profile;
  for (let k = 1; k < profile - 1; k += 1) {
    indices.push(0, k, k + 1, end, end + k + 1, end + k);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// The heavier car lags behind the light switch. Integrate only the small
// residual swing: the actual handoff and badge identity stay scroll-locked.
function makeSuspension(stiffness, damping) {
  let displacement = 0;
  let velocity = 0;
  return (delta, drive) => {
    if (!delta) {
      displacement = 0;
      velocity = 0;
      return 0;
    }
    const steps = Math.ceil(delta * 120);
    const dt = delta / steps;
    for (let i = 0; i < steps; i += 1) {
      velocity += ((drive - displacement) * stiffness - velocity * damping) * dt;
      displacement += velocity * dt;
    }
    return clamp(displacement, -1.24, 1.24);
  };
}

function makeChain(scene, steel, eye, ringAngle) {
  const geometry = new THREE.TorusGeometry(0.0175, 0.00495, 10, 40);
  const positions = geometry.attributes.position;
  // Straight flanks keep the round wire cross section on the oval links.
  for (let i = 0; i < positions.count; i += 1) {
    const y = positions.getY(i);
    positions.setY(i, y + 0.008 * Math.tanh(y * 500));
  }
  const maxLinks = 48;
  const links = new THREE.InstancedMesh(geometry, steel, maxLinks);
  links.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  links.frustumCulled = false;
  scene.add(links);
  const anchor = new THREE.Vector3(radius * cos(ringAngle), radius * sin(ringAngle), 0);
  const socket = new THREE.Vector3(...eye);
  const curve = new THREE.CubicBezierCurve3();
  const link = new THREE.Object3D();
  const tangent = new THREE.Vector3();
  const side = Math.sign(socket.y - 0.2);
  const samples = 72;
  const arc = new Float32Array(samples + 1);
  const current = new THREE.Vector3();
  const previous = new THREE.Vector3();
  const inverse = new THREE.Quaternion();
  const local = new THREE.Vector3();
  let shoulder;
  function sample(t, point) {
    curve.getPoint(t, point);
    if (!shoulder) return;
    // Deflect over the rounded shoulder in the swivel's local space. The
    // envelope includes the rotating card plus the radius of one steel link.
    local.copy(point).sub(shoulder.position).applyQuaternion(inverse);
    const radiusLimit = 0.277 * shoulder.scale.x + 0.013;
    const x = Math.abs(local.x) / radiusLimit;
    if (x > 1.4 || local.y > 0.033) return;
    const lift =
      (1 - THREE.MathUtils.smoothstep(local.y, -0.025, 0.033)) *
      (1 - THREE.MathUtils.smoothstep(x, 1, 1.4)) *
      smootherstep(t, 0, 0.22) *
      smootherstep(1 - t, 0, 0.32);
    const clearance = radiusLimit * (1.045 - 0.565 * x * x - 0.05 * x * x * x * x) - local.z;
    // Allow the link to drape in front of the card instead of flattening the
    // whole strand along its rectangular perimeter.
    local.z += lift * 0.5 * (clearance + Math.hypot(clearance, 0.022));
    point.copy(local).applyQuaternion(shoulder.quaternion).add(shoulder.position);
  }
  return (object, ring, sway, dress, swing, time, turns, pivot) => {
    shoulder = pivot;
    if (shoulder) inverse.copy(shoulder.quaternion).invert();
    curve.v0.copy(socket).multiply(object.scale).applyQuaternion(object.quaternion).add(object.position);
    curve.v3.copy(anchor).multiply(ring.scale).applyQuaternion(ring.quaternion).add(ring.position);
    curve.v1.lerpVectors(curve.v0, curve.v3, 0.33);
    curve.v2.lerpVectors(curve.v0, curve.v3, 0.67);
    // A weighted shoulder drapes across the blank upper edge of the pass,
    // then steepens towards the eyelet. Clear the card as its edge turns.
    const wave = 0.008 * sin(time * (side < 0 ? 2.2 : 2.6) + side);
    const depth = Math.abs(sin(PI * turns));
    curve.v1.x = lerp(curve.v1.x + side * 0.016, curve.v0.x - side * 0.054 + swing * 0.029, dress) + sway;
    curve.v1.y = lerp(curve.v1.y - 0.018, curve.v0.y + 0.073 + swing * 0.041 + wave, dress);
    curve.v1.z += 0.034 + dress * (0.042 + 0.135 * depth);
    curve.v2.x = lerp(curve.v2.x + side * 0.016, curve.v3.x + side * 0.223 + wave, dress) + sway;
    curve.v2.y = lerp(curve.v2.y - 0.018, curve.v3.y - 0.046 - wave - swing * 0.025, dress);
    curve.v2.z += 0.041 + dress * (0.063 + 0.149 * depth);
    // Links feed off the ring as the charms swing apart. Sample arc length
    // rather than the Bezier parameter so bends never separate the links.
    previous.copy(curve.v0);
    for (let k = 1; k <= samples; k += 1) {
      sample(k / samples, current);
      arc[k] = arc[k - 1] + current.distanceTo(previous);
      previous.copy(current);
    }
    const size = 1 - dress * 0.337;
    const step = 0.037 * size;
    links.count = Math.min(maxLinks, Math.ceil(arc[samples] / step));
    let k = 1;
    for (let i = 0; i < links.count; i += 1) {
      const portion = clamp(arc[samples] / step - i, 0, 1);
      const distance = (i + 0.5 * portion) * step;
      while (k < samples && arc[k] < distance) k += 1;
      const t = (k - 1 + (distance - arc[k - 1]) / (arc[k] - arc[k - 1])) / samples;
      sample(t, link.position);
      sample(t + 0.002, tangent);
      tangent.sub(link.position).normalize();
      link.quaternion.setFromUnitVectors(up, tangent);
      const twist = 0.27 * sin(t * 5.2 - time * 1.63 + side) + 0.42 * swing * sin(t * PI);
      link.rotateY((i % 2 ? -0.95 : 0.53) + t * side * 0.48 + twist * dress);
      link.scale.setScalar(size * Math.sqrt(portion));
      link.updateMatrix();
      links.setMatrixAt(i, link.matrix);
    }
    links.instanceMatrix.needsUpdate = true;
  };
}

function finish(object) {
  object.traverse((part) => {
    if (!part.isMesh) return;
    const m = part.material;
    const name = m.name;
    if (name.includes('metallic enamel') || name.includes('skirts')) {
      m.color.set(name.includes('skirts') ? '#0931a1' : '#1049df');
      m.metalness = 0.62;
      m.roughness = 0.22;
      m.clearcoat = 0.74;
      m.clearcoatRoughness = 0.105;
    } else if (name.includes('blue-black glass')) {
      m.color.set('#05101e');
      m.roughness = 0.12;
      m.metalness = 0.58;
      m.clearcoat = 0.77;
      m.clearcoatRoughness = 0.13;
    } else if (name.includes('titanium') || name.includes('Polished')) {
      m.metalness = 0.92;
      m.roughness = 0.17;
      m.color.set('#e1e6ef');
    } else if (name.includes('translucent shell')) {
      m.opacity = 0.44;
      m.roughness = 0.125;
      m.clearcoat = 0.68;
      m.clearcoatRoughness = 0.13;
      m.depthWrite = false;
    } else if (name.includes('matte black') || name.includes('rubber')) {
      m.color.set('#10111a');
    }
  });
}

// A pair of penumbras on a camera-facing plane. The dark core loosens as the
// car lifts, without paying for a second scene render or a full-screen blur.
function softShadow(scene) {
  const material = new THREE.ShaderMaterial({
    uniforms: { strength: { value: 1 } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float strength;
      void main() {
        vec2 p = 2. * vUv - 1.;
        float ambient = exp(-dot(p,p) * 5.);
        p.y *= 2.7;
        float core = exp(-dot(p,p) * 7.);
        gl_FragColor = vec4(.06,.105,.22,(.32 * ambient + .14 * core) * strength);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.renderOrder = -2;
  scene.add(mesh);
  return mesh;
}

export function assemble(scene, car, key, textures) {
  finish(car);
  finish(key);
  const steel = new THREE.MeshStandardMaterial({ color: '#e0e5f1', metalness: 0.99, roughness: 0.135 });
  const ring = new THREE.Mesh(splitRing(), steel);
  scene.add(car, key, ring);
  const leftChain = makeChain(scene, steel, [0, 0.146, -0.029], -2.57);
  const rightChain = makeChain(scene, steel, [0, 0.409, -0.07], -0.51);
  const carSpring = makeSuspension(72, 6.3);
  const switchSpring = makeSuspension(125, 7.2);
  const actuate = coupleSwitch(car, key);
  const pass = textures && makePass(scene, steel, textures);
  const carShadow = softShadow(scene);
  const keyShadow = softShadow(scene);
  const sun = new THREE.DirectionalLight(0xfffbf4, 1.65);
  sun.position.set(-3.5, 5.5, 2.2);
  const rim = new THREE.DirectionalLight(0xc6daff, 1.8);
  rim.position.set(2.4, 2.8, -4.8);
  scene.add(sun, rim, new THREE.HemisphereLight(0xeaf3ff, 0x546180, 0.38));
  return (pose) => {
    const { yaw, pitch, hoverX, hoverY, velocity, progress, time, dark, turns, halfHeight, drag } = pose;
    const pull = smootherstep(progress, 0, 0.37);
    const dress = smootherstep(progress, 0.14, 0.91);
    const fan = smootherstep(progress, 0.13, 0.8);
    const scale = clamp(halfHeight / 0.559, 1, 1.15);
    const sway = sin(time * 1.06);
    const float = sin(time * 1.44);
    const speed = clamp(velocity * 0.063, -0.42, 0.42);
    const carLag = carSpring(pose.delta, pose.fling * 0.85 - speed * 1.5) * dress;
    const switchLag = switchSpring(pose.delta, pose.fling * 0.93 + speed * 1.8) * dress;
    const orbit = yaw + hoverX * 0.145;
    const dip = clamp(pitch - hoverY * 0.06, -0.29, 0.13);
    const swing = clamp(
      hoverX * 0.44 + 0.8 * drag + 0.14 * sway + sin(Math.PI * turns) * 0.46 + speed * 0.39,
      -1,
      1,
    );
    const roll = swing * 0.098 + 0.014 * float + 0.16 * sin(PI * dress);
    const side = swing * 0.038 * dress;
    const rise = 0.055 * sin(PI * pull) + 0.035 * sin(PI * dress);
    const turn = -0.86 + orbit + sway * 0.071 - 0.31 * sin(PI * dress);
    car.rotation.set(
      0.298 + dip + 0.026 * float,
      turn,
      0.087 + float * 0.019 + 0.62 * fan - speed * 0.28 + carLag * 0.185,
      'ZXY',
    );
    car.position.set(
      -0.115 - 0.342 * fan + side - 0.012 * carLag,
      -0.106 + float * 0.011 + 0.054 * fan + Math.max(0, dip) * 0.115 + rise - fan * roll * 0.33 + 0.034 * carLag,
      0.095 * dress,
    );
    car.scale.setScalar(1 - fan * 0.68);
    ring.position.set(
      0.133 * (1 - dress) + 0.009 * sway + hoverX * 0.016 + side,
      lerp(0.307, 0.318 * scale, dress) + float * 0.007 + rise + hoverY * 0.023 * dress,
      -0.008 + 0.033 * dress,
    );
    ring.rotation.set(
      lerp(-0.44 + dip * 0.47 + sway * 0.08, -0.09, dress),
      lerp(0.44 + 0.34 * sin(orbit) + float * 0.045, swing * 0.29, dress) + sin(PI * dress) * 0.86,
      0.13 * (1 - dress) - speed * 0.25 + roll * dress,
      'ZXY',
    );
    ring.scale.setScalar(lerp(1, 0.315 * scale, dress));
    key.scale.setScalar(0.327 - fan * 0.106);
    key.position.set(
      0.49 + float * 0.008 - 0.028 * fan + side + 0.017 * switchLag,
      0.112 + sway * 0.014 - fan * 0.13 + rise + fan * roll * 0.36 + 0.036 * switchLag,
      0.044 + 0.03 * sin(orbit) + 0.046 * dress,
    );
    key.rotation.set(
      0.53 + dip * 0.7 + 0.052 * sway,
      0.41 - 0.66 * sin(orbit) + 0.11 * float,
      0.35 + 0.06 * sway - speed * 0.41 + roll * dress - switchLag * 0.24,
      'ZXY',
    );
    actuate(pose);
    const pivot = pass?.(ring, radius, pose, scale, swing, roll);
    leftChain(car, ring, speed * -0.036, dress, carLag, time, turns, pivot);
    rightChain(key, ring, speed * -0.045, dress, switchLag, time, turns, pivot);
    scene.environmentIntensity = dark ? 0.73 : 0.99;
    scene.environmentRotation.y = 0.1 * sway + 0.3 * hoverX - 0.25 * pull;
    carShadow.position.set(-0.138, -0.508, -0.65);
    carShadow.scale.set(1.18 + Math.abs(sin(turn)) * 0.46, 0.34 + pull * 0.13, 1);
    carShadow.rotation.z = 0.135 * sin(-turn * 2);
    carShadow.material.uniforms.strength.value = (dark ? 0.33 : 0.74) * (1 - pull) * (1 - 0.085 * float);
    keyShadow.position.set(0.54 - 0.12 * pull, -0.422, -0.65);
    keyShadow.scale.set(0.63, 0.3, 1);
    keyShadow.material.uniforms.strength.value = (dark ? 0.1 : 0.19) * (1 - pull);
  };
}
