import * as THREE from 'three';

/**
 * Generates a real outdoor sunlit PMREM environment map so clearcoat karts,
 * chrome exhausts, gold crowns, and Snowpark's frozen ice lake reflect genuine
 * azure sky, golden solar glare, horizon mist, and warm ground bounce.
 */
export function buildOutdoorEnvironment(
  renderer: THREE.WebGLRenderer,
  topHex = '#2F89E6',
  horizonHex = '#D2EEFF',
  groundHex = '#5B9A4A'
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();

  // Gradient outdoor sky sphere
  const skyGeo = new THREE.SphereGeometry(60, 28, 18);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      topColor: { value: new THREE.Color(topHex) },
      horizonColor: { value: new THREE.Color(horizonHex) },
      groundColor: { value: new THREE.Color(groundHex) },
      sunDir: { value: new THREE.Vector3(0.55, 0.72, 0.42).normalize() },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      uniform vec3 groundColor;
      uniform vec3 sunDir;
      varying vec3 vDir;
      void main() {
        float h = vDir.y;
        vec3 col = h >= 0.0
          ? mix(horizonColor, topColor, pow(clamp(h, 0.0, 1.0), 0.55))
          : mix(horizonColor, groundColor, pow(clamp(-h, 0.0, 1.0), 0.4));
        float sunAmt = max(dot(normalize(vDir), sunDir), 0.0);
        col += vec3(1.0, 0.92, 0.72) * pow(sunAmt, 24.0) * 1.4;
        col += vec3(1.0, 0.97, 0.88) * pow(sunAmt, 160.0) * 2.8;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(skyGeo, skyMat));

  // Soft overhead daylight bounce panels mimicking bright sunlit clouds
  const cloudPanelMat = new THREE.MeshBasicMaterial({ color: 0xfefeff });
  for (const [x, y, z, sx, sz] of [
    [-18, 26, -12, 22, 14],
    [16, 22, -20, 18, 12],
    [0, 28, 22, 24, 16],
  ]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), cloudPanelMat);
    p.position.set(x, y, z);
    p.lookAt(0, 0, 0);
    envScene.add(p);
  }

  const envTex = pmrem.fromScene(envScene, 0.025).texture;
  skyGeo.dispose();
  skyMat.dispose();
  cloudPanelMat.dispose();
  pmrem.dispose();
  return envTex;
}

/**
 * Rich sunlit atmospheric sky dome with solar disc, warm Rayleigh horizon glow, and faint upper cirrus band.
 */
export function buildEnhancedSkyDome(topHex: string, horizonHex: string): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(topHex) },
      horizonColor: { value: new THREE.Color(horizonHex) },
      sunDir: { value: new THREE.Vector3(0.55, 0.62, 0.42).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      uniform vec3 sunDir;
      varying vec3 vWorldDir;
      void main() {
        float h = clamp(vWorldDir.y, 0.0, 1.0);
        vec3 col = mix(horizonColor, topColor, pow(h, 0.52));
        // Gentle golden atmospheric scattering near sun
        float sunDot = max(dot(vWorldDir, sunDir), 0.0);
        col += vec3(1.0, 0.92, 0.72) * pow(sunDot, 12.0) * 0.24;
        col += vec3(1.0, 0.97, 0.88) * smoothstep(0.9965, 0.9985, sunDot) * 1.1;
        // Soft sunlit mist right at horizon
        float mist = exp(-pow(abs(vWorldDir.y) * 9.0, 1.6));
        col = mix(col, vec3(0.92, 0.97, 1.0), mist * 0.35);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(360, 32, 20), mat);
}
