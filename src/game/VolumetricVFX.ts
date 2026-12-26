import * as THREE from 'three';

interface FireballInstance {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  age: number;
  maxAge: number;
  maxScale: number;
}

interface SmokeInstance {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  s0: number;
  s1: number;
}

interface FlashLight {
  light: THREE.PointLight;
  age: number;
  maxAge: number;
  peak: number;
}

const FIREBALL_VERT = `
  uniform float uTime;
  uniform float uDisp;
  varying vec3 vNormal;
  varying float vNoise;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  void main() {
    vNormal = normalize(normalMatrix * normal);
    float n1 = noise(position * 2.1 + vec3(uTime * 3.8, uTime * 2.6, -uTime * 3.1));
    float n2 = noise(position * 4.4 - vec3(uTime * 5.2));
    float n = n1 * 0.65 + n2 * 0.35;
    vNoise = n;
    vec3 displaced = position + normal * (n - 0.35) * uDisp;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`;

const FIREBALL_FRAG = `
  uniform float uProgress;
  varying vec3 vNormal;
  varying float vNoise;

  void main() {
    float rim = 1.0 - max(dot(normalize(vNormal), vec3(0.0, 0.0, 1.0)), 0.0);
    float heat = clamp(vNoise * 1.15 - uProgress * 0.92 + (1.0 - rim) * 0.3, 0.0, 1.0);
    vec3 core = vec3(1.0, 0.96, 0.72);
    vec3 mid = vec3(0.98, 0.44, 0.12);
    vec3 soot = vec3(0.18, 0.16, 0.17);
    vec3 col = mix(soot, mix(mid, core, smoothstep(0.45, 0.92, heat)), smoothstep(0.12, 0.65, heat));
    float alpha = smoothstep(0.04, 0.25, heat + (1.0 - uProgress) * 0.55) * (1.0 - smoothstep(0.68, 1.0, uProgress));
    if (alpha < 0.02) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const SMOKE_VERT = `
  uniform float uTime;
  varying vec3 vNormalView;
  varying float vShade;
  void main() {
    vNormalView = normalize(normalMatrix * normal);
    vShade = normal.y * 0.5 + 0.5;
    vec3 pos = position + normal * sin(uTime * 3.0 + position.y * 2.5) * 0.09;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const SMOKE_FRAG = `
  uniform float uProgress;
  uniform vec3 uColorHot;
  uniform vec3 uColorCool;
  varying vec3 vNormalView;
  varying float vShade;
  void main() {
    vec3 col = mix(uColorHot, uColorCool, clamp(uProgress * 1.4, 0.0, 1.0));
    col *= mix(0.68, 1.12, vShade);
    float facing = max(dot(normalize(vNormalView), vec3(0.0, 0.0, 1.0)), 0.0);
    // Soft feathered volumetric falloff (eliminates hard-edged overlapping bubbles!)
    float softEdge = pow(facing, 1.85);
    float fadeIn = smoothstep(0.0, 0.14, uProgress);
    float fadeOut = 1.0 - smoothstep(0.28, 1.0, uProgress);
    float alpha = softEdge * fadeIn * fadeOut * 0.72;
    if (alpha < 0.02) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

export class VolumetricVFX {
  private scene: THREE.Scene;
  private fireballs: FireballInstance[] = [];
  private smokes: SmokeInstance[] = [];
  private flashes: FlashLight[] = [];
  private sphereGeo = new THREE.IcosahedronGeometry(1.0, 3);
  private puffGeo = new THREE.IcosahedronGeometry(0.75, 2);

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  spawnExplosion(x: number, y: number, z: number, big: boolean, nuke = false): void {
    // Displaced volumetric fireball core
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: Math.random() * 10 },
        uDisp: { value: big ? 0.75 : 0.45 },
        uProgress: { value: 0 },
      },
      vertexShader: FIREBALL_VERT,
      fragmentShader: FIREBALL_FRAG,
      transparent: true,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.sphereGeo, mat);
    mesh.position.set(x, y + 0.5, z);
    mesh.scale.setScalar(0.6);
    this.scene.add(mesh);
    this.fireballs.push({
      mesh,
      mat,
      age: 0,
      maxAge: big ? 1.35 : 0.62,
      maxScale: nuke ? 9.5 : big ? 7.8 : 3.2,
    });

    // Brief warm explosion light flash illuminating nearby karts & walls
    const light = new THREE.PointLight(0xffa438, big ? 32 : 14, big ? 42 : 18);
    light.position.set(x, y + 2.2, z);
    this.scene.add(light);
    this.flashes.push({ light, age: 0, maxAge: big ? 0.6 : 0.3, peak: big ? 32 : 14 });

    // Billowing curling volumetric smoke cloud puffs
    const puffs = big ? 16 : 7;
    for (let i = 0; i < puffs; i++) {
      const a = (i / puffs) * Math.PI * 2 + Math.random() * 0.4;
      const spd = (big ? 8.8 : 4.2) * (0.4 + Math.random() * 0.7);
      this.spawnSmokePuff(
        x + Math.cos(a) * (big ? 1.6 : 0.6),
        y + 0.6 + Math.random() * 0.9,
        z + Math.sin(a) * (big ? 1.6 : 0.6),
        Math.cos(a) * spd,
        big ? 6.5 + Math.random() * 6 : 3.2 + Math.random() * 3.5,
        Math.sin(a) * spd,
        big ? 1.9 : 0.95,
        big ? 5.2 : 2.6,
        big ? 2.4 : 1.25,
        i % 3 === 0 ? 0x3b3532 : 0x5c5754,
        0xdde1e6
      );
    }

    // Towering rising mushroom column & cap for Mega Nuke blasts!
    if (nuke) {
      for (let i = 0; i < 6; i++) {
        this.spawnSmokePuff(
          x + (Math.random() - 0.5) * 1.4,
          y + 1.4 + i * 1.3,
          z + (Math.random() - 0.5) * 1.4,
          (Math.random() - 0.5) * 1.5,
          10 + i * 2.1,
          (Math.random() - 0.5) * 1.5,
          2.2,
          i >= 4 ? 7.8 : 3.8,
          2.8,
          i >= 4 ? 0x453b35 : 0x6b5c52,
          0xbfc6cf
        );
      }
    }
  }

  spawnSmokeTrail(x: number, y: number, z: number, dark = false): void {
    this.spawnSmokePuff(
      x + (Math.random() - 0.5) * 0.25,
      y + (Math.random() - 0.5) * 0.25,
      z + (Math.random() - 0.5) * 0.25,
      (Math.random() - 0.5) * 1.1,
      1.2 + Math.random() * 0.9,
      (Math.random() - 0.5) * 1.1,
      0.34,
      1.05,
      0.55,
      dark ? 0x45403d : 0xd0d6de,
      0xf4f6f9
    );
  }

  private spawnSmokePuff(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    s0: number,
    s1: number,
    maxAge: number,
    hotHex: number,
    coolHex: number
  ): void {
    if (this.smokes.length >= 90) {
      const old = this.smokes.shift()!;
      this.scene.remove(old.mesh);
      old.mat.dispose();
    }
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: Math.random() * 10 },
        uProgress: { value: 0 },
        uColorHot: { value: new THREE.Color(hotHex) },
        uColorCool: { value: new THREE.Color(coolHex) },
      },
      vertexShader: SMOKE_VERT,
      fragmentShader: SMOKE_FRAG,
      transparent: true,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.puffGeo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(s0);
    this.scene.add(mesh);
    this.smokes.push({ mesh, mat, vx, vy, vz, age: 0, maxAge, s0, s1 });
  }

  update(dt: number): void {
    for (let i = this.fireballs.length - 1; i >= 0; i--) {
      const f = this.fireballs[i];
      f.age += dt;
      if (f.age >= f.maxAge) {
        this.scene.remove(f.mesh);
        f.mat.dispose();
        this.fireballs.splice(i, 1);
        continue;
      }
      const p = f.age / f.maxAge;
      f.mat.uniforms.uTime.value += dt;
      f.mat.uniforms.uProgress.value = p;
      const easeOut = 1 - Math.pow(1 - p, 2.5);
      f.mesh.scale.setScalar(0.5 + f.maxScale * easeOut);
      f.mesh.position.y += dt * 1.9;
    }

    for (let i = this.smokes.length - 1; i >= 0; i--) {
      const s = this.smokes[i];
      s.age += dt;
      if (s.age >= s.maxAge) {
        this.scene.remove(s.mesh);
        s.mat.dispose();
        this.smokes.splice(i, 1);
        continue;
      }
      const p = s.age / s.maxAge;
      s.mat.uniforms.uTime.value += dt;
      s.mat.uniforms.uProgress.value = p;
      s.vx *= Math.max(0, 1 - dt * 2.2);
      s.vz *= Math.max(0, 1 - dt * 2.2);
      s.vy += dt * 1.2;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;
      s.mesh.scale.setScalar(s.s0 + (s.s1 - s.s0) * Math.pow(p, 0.72));
    }

    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const fl = this.flashes[i];
      fl.age += dt;
      if (fl.age >= fl.maxAge) {
        this.scene.remove(fl.light);
        this.flashes.splice(i, 1);
        continue;
      }
      fl.light.intensity = fl.peak * Math.pow(1 - fl.age / fl.maxAge, 2);
    }
  }

  clear(): void {
    for (const f of this.fireballs) {
      this.scene.remove(f.mesh);
      f.mat.dispose();
    }
    for (const s of this.smokes) {
      this.scene.remove(s.mesh);
      s.mat.dispose();
    }
    for (const fl of this.flashes) {
      this.scene.remove(fl.light);
    }
    this.fireballs = [];
    this.smokes = [];
    this.flashes = [];
  }
}
