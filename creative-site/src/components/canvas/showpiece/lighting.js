import * as THREE from 'three';

// The four front reflectors and two pairs of red rear optics share the
// miniature's local coordinate system. Let the chassis occlude each light.
function optics(car) {
  const plane = new THREE.PlaneGeometry(1, 1);
  const lights = [];
  const material = new THREE.ShaderMaterial({
    uniforms: { power: { value: 0 }, tint: { value: new THREE.Color(0xcbedff) } },
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      void main(){
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      uniform vec3 tint;
      uniform float power;
      varying vec2 vUv;
      void main(){
        vec2 v = 2. * vUv - 1.;
        float r2 = dot(v,v);
        float bloom = exp(-4.6*r2) * .5 + exp(-31.*r2) * .9;
        float line = exp(-v.y*v.y*180. - 5.*v.x*v.x);
        gl_FragColor = vec4(tint, min(1.,power*(bloom + line * .34)));
      }`,
  });
  const back = material.clone();
  back.uniforms.tint.value.set(0xff310b);
  for (const side of [-1, 1]) {
    for (const rear of [false, true]) {
      const halo = new THREE.Mesh(plane, rear ? back : material);
      halo.position.set(side * (rear ? 0.112 : 0.133), rear ? -0.006 : -0.01, rear ? -0.493 : 0.502);
      halo.rotation.y = rear ? Math.PI : 0;
      halo.scale.set(rear ? 0.15 : 0.206, rear ? 0.11 : 0.123, 1);
      halo.visible = false;
      halo.renderOrder = 2;
      car.add(halo);
      lights.push(halo);
    }
  }
  return (value) => {
    material.uniforms.power.value = value;
    back.uniforms.power.value = 0.8 * value;
    for (const light of lights) light.visible = value > 0.01;
  };
}

export function coupleSwitch(car, key) {
  const plungers = [],
    emitters = [];
  key.traverse((part) => {
    if (!part.isMesh) return;
    const name = part.material.name;
    if (/stem runner|molded POM/.test(name)) plungers.push([part, part.position.y]);
    if (/molded POM/.test(name)) {
      part.material.emissive.set(0xf7200b);
      emitters.push([part.material, 0.34]);
    }
  });
  car.traverse((part) => {
    if (!part.isMesh) return;
    const m = part.material;
    if (m.name === 'White lens reflector' || m.name === 'Tail-light prism') {
      const front = m.name === 'White lens reflector';
      m.emissive.set(front ? 0xd8f3ff : 0xff1505);
      emitters.push([m, front ? 3.1 : 1.9]);
    }
  });
  const illuminate = optics(car);
  return ({ switchTravel = 0, light = 0 }) => {
    for (const [part, start] of plungers) part.position.y = start - 0.083 * switchTravel;
    for (const [material, gain] of emitters) material.emissiveIntensity = gain * light;
    illuminate(light);
  };
}
