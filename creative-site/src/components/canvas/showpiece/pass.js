import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const { lerp, smoothstep, smootherstep } = THREE.MathUtils;
const brands = ['abstract', 'rbc', 'magna'];
const segments = 36;
const width = 0.502;
const height = 0.682;

export function loadPass() {
  const loader = new THREE.TextureLoader();
  return ['', 'strap-'].flatMap((prefix) =>
    brands.map((name) =>
      loader.loadAsync('/sharon/badges/' + prefix + name + '.svg').then((texture) => {
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 4;
        if (prefix) texture.wrapS = THREE.RepeatWrapping;
        return texture;
      }),
    ),
  );
}

function artwork() {
  const shape = new THREE.Shape();
  const x = width / 2;
  const y = height / 2;
  const r = 0.015;
  shape.moveTo(-x + r, -y);
  shape.lineTo(x - r, -y);
  shape.quadraticCurveTo(x, -y, x, -y + r);
  shape.lineTo(x, y - r);
  shape.quadraticCurveTo(x, y, x - r, y);
  shape.lineTo(-x + r, y);
  shape.quadraticCurveTo(-x, y, -x, y - r);
  shape.lineTo(-x, -y + r);
  shape.quadraticCurveTo(-x, -y, -x + r, -y);
  const geometry = new THREE.ShapeGeometry(shape, 6);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    uv.setXY(i, position.getX(i) / width + 0.5, position.getY(i) / height + 0.5);
  }
  return geometry;
}

// Branded webbing with two sewn edges. Arc length fixes the repeating artwork
// to the moving clasp rather than stretching it over the length of the ribbon.
function ribbon(scene, straps) {
  const geometry = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(new Float32Array((segments + 1) * 6), 3).setUsage(
    THREE.DynamicDrawUsage,
  );
  const uv = new THREE.BufferAttribute(new Float32Array((segments + 1) * 4), 2).setUsage(THREE.DynamicDrawUsage);
  const indices = [];
  for (let i = 0; i < segments; i += 1) {
    const k = 2 * i;
    indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
  }
  geometry.setIndex(indices);
  geometry.setAttribute('position', positions);
  geometry.setAttribute('uv', uv);
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      first: { value: straps[0] },
      second: { value: straps[1] },
      ratio: { value: 0 },
    },
    vertexShader: `
      varying vec2 tex;
      void main() {
        tex = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec2 tex;
      uniform sampler2D first;
      uniform sampler2D second;
      uniform float ratio;
      void main() {
        vec3 c = mix(texture2D(first, tex).rgb, texture2D(second, tex).rgb, ratio);
        float fold = smoothstep(.0,.15,min(tex.y, 1.-tex.y));
        float sheen = .045 * (.5 + .5 * cos(tex.y*4.6 + tex.x*5.24));
        float rib = cos(tex.x*180. + tex.y*32.) * .038;
        gl_FragColor = vec4(c * (.69 + fold*.28 + rib) + sheen * fold, 1.);
        #include <colorspace_fragment>
      }
    `,
  });
  const strip = new THREE.Mesh(geometry, material);
  strip.frustumCulled = false;
  scene.add(strip);
  const spline = new THREE.CubicBezierCurve3();
  const p = new THREE.Vector3();
  const last = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  return (eye, top, swing, turns, scale) => {
    const phase = turns < 1 ? 0 : 1;
    material.uniforms.first.value = straps[phase];
    material.uniforms.second.value = straps[phase + 1];
    material.uniforms.ratio.value = smoothstep(turns - phase, 0.34, 0.66);
    spline.v0.copy(eye);
    const length = Math.max(0.04, top - eye.y);
    spline.v1.set(eye.x + 0.018 + swing * 0.068, eye.y + length * 0.34, eye.z - 0.005);
    spline.v2.set(eye.x * 0.65 - 0.032 + swing * 0.04, eye.y + length * 0.65, -0.026);
    spline.v3.set(eye.x * 0.45 - 0.022, eye.y + length, -0.015);
    let d = 0;
    last.copy(eye);
    for (let i = 0; i <= segments; i += 1) {
      const t = i / segments;
      spline.getPoint(t, p);
      spline.getTangent(t, tangent);
      const twist = (0.4 + 0.35 * swing) * Math.sin(t * Math.PI);
      const half = 0.035 * scale;
      const span = (half * Math.cos(twist)) / (Math.hypot(tangent.x, tangent.y) || 1);
      const dx = tangent.y * span;
      const dy = -tangent.x * span;
      const dz = half * Math.sin(twist);
      d += p.distanceTo(last);
      last.copy(p);
      positions.setXYZ(i * 2, p.x - dx, p.y - dy, p.z - dz);
      positions.setXYZ(i * 2 + 1, p.x + dx, p.y + dy, p.z + dz);
      uv.setXY(i * 2, d / (0.25 * scale), 1);
      uv.setXY(i * 2 + 1, d / (0.25 * scale), 0);
    }
    positions.needsUpdate = true;
    uv.needsUpdate = true;
  };
}

export function makePass(scene, steel, textures) {
  const cards = textures.slice(0, 3);
  const weave = ribbon(scene, textures.slice(3));
  const upper = new THREE.Group();
  const swivel = new THREE.Group();
  const card = new THREE.Group();
  scene.add(upper, swivel);
  swivel.add(card);
  const onyx = new THREE.MeshStandardMaterial({ color: '#242734', roughness: 0.36, metalness: 0.54 });
  const box = (parent, w, h, z, y, material, bevel) => {
    const part = new THREE.Mesh(new RoundedBoxGeometry(w, h, z, 3, bevel), material);
    part.position.y = y;
    parent.add(part);
    return part;
  };
  box(upper, 0.078, 0.063, 0.027, 0.021, onyx, 0.005);
  box(upper, 0.081, 0.014, 0.03, 0.043, steel, 0.003);
  box(upper, 0.042, 0.029, 0.035, -0.004, steel, 0.007);
  box(swivel, 0.033, 0.044, 0.033, -0.009, steel, 0.006);
  box(card, 0.515, 0.695, 0.023, 0, onyx, 0.011);
  box(card, 0.092, 0.048, 0.039, 0.346, steel, 0.007);
  box(card, 0.056, 0.014, 0.041, 0.346, onyx, 0.003);
  const face = artwork();
  const sides = [1, -1].map((sign, index) => {
    const material = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0.19, 0.19, 0.19),
      map: cards[index],
      emissiveMap: cards[index],
      emissive: 0xffffff,
      emissiveIntensity: 0.68,
      roughness: 0.47,
      clearcoat: 0.21,
      clearcoatRoughness: 0.24,
    });
    const sheet = new THREE.Mesh(face, material);
    sheet.rotation.y = index * Math.PI;
    sheet.position.z = sign * 0.0118;
    card.add(sheet);
    return material;
  });
  const top = new THREE.Vector3();
  const bottom = new THREE.Vector3();
  return (ring, radius, pose, scale, swing, roll) => {
    const { progress, turns, halfHeight, time } = pose;
    const drop = smootherstep(progress, 0, 0.28);
    const reveal = smootherstep(progress, 0.23, 0.93);
    const flip = smootherstep(progress, 0.4, 0.98);
    top.set(0, radius, 0).multiply(ring.scale).applyQuaternion(ring.quaternion).add(ring.position);
    top.y = lerp(halfHeight + 0.1, top.y, drop);
    upper.scale.setScalar(scale);
    upper.position.copy(top);
    upper.rotation.z = roll;
    top.y += 0.04 * scale;
    weave(top, halfHeight + 0.18, swing, turns, scale);
    bottom.set(0, -radius, 0).multiply(ring.scale).applyQuaternion(ring.quaternion).add(ring.position);
    swivel.visible = reveal > 0.001;
    if (!swivel.visible) return;
    swivel.position.copy(bottom);
    swivel.rotation.set(-0.037 + Math.sin(time * 1.65) * 0.022 + pose.pitch * 0.33, 0, roll);
    swivel.scale.setScalar(scale * reveal);
    card.position.y = -0.372;
    // Keep the edge-on point at the actual company boundary. Drag can tilt
    // the face at rest but cannot reveal the wrong employer during a turn.
    const tilt = (-0.075 + 0.4 * swing) * Math.abs(Math.cos(turns * Math.PI));
    card.rotation.y = -Math.PI * (turns + 0.5 * (1 - flip)) + tilt;
    const front = turns >= 1 ? 2 : 0;
    sides[0].map = cards[front];
    sides[0].emissiveMap = cards[front];
    return swivel;
  };
}
