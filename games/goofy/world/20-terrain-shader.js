// Porté de legacy/src/js/20-terrain-shader.js (v17). Voir games/goofy/AGENT.md.
// ================= matériau du terrain =================
// La route, le grain du sol et les détails sont dessinés dans le shader (bruit procédural qui se répète tous les 1024 m)
export const uOrigin = { value: new THREE.Vector2() };
export const terrainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0.02 });
terrainMat.onBeforeCompile = (shader) => {
  shader.uniforms.uOrigin = uOrigin;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nuniform vec2 uOrigin;\nvarying vec2 vWPos;\nvarying vec2 vLoc;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
vec4 wpos = modelMatrix * vec4(transformed, 1.0);
vLoc = wpos.xz;
vWPos = wpos.xz + uOrigin;`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>
uniform vec2 uOrigin;
varying vec2 vWPos;
varying vec2 vLoc;
float wig(float z, float k) { return sin(z * 0.003 + k * 1.7) * 100.0 + sin(z * 0.0011 + k * 3.1) * 250.0; }
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vno(vec2 p, float per) {
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  vec2 i0 = mod(i, per); vec2 i1 = mod(i + 1.0, per);
  float a = h21(i0);
  float b = h21(vec2(i1.x, i0.y));
  float c = h21(vec2(i0.x, i1.y));
  float d = h21(i1);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}`)
    .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec2 q = vLoc + mod(uOrigin, 1024.0);
  float dist = length(vViewPosition);
  float nA = vno(q * 0.5, 512.0);
  float nB = vno(q * 2.5, 2560.0);
  float nC = vno(q * 9.0, 9216.0);
   float nD = vno(q * 26.0, 26624.0);
   float nE = vno(q * 64.0, 65536.0);
  float fB = 1.0 - smoothstep(40.0, 190.0, dist);
  float fC = 1.0 - smoothstep(12.0, 75.0, dist);
  float detail = 1.0 + 0.28 * (nA - 0.5) + 0.42 * (nB - 0.5) * fB + 0.58 * (nC - 0.5) * fC + 0.22 * (nD - 0.5) * fC + 0.12 * (nE - 0.5) * fC;
  diffuseColor.rgb *= detail;

  float rk = floor(vWPos.x / 1500.0 + 0.5);
  float rc = rk * 1500.0 + wig(vWPos.y, rk);
  float rd = abs(vWPos.x - rc);
  if (rd < 10.0) {
    if (rd < 7.5) {
      float rn = vno(q * 3.0, 3072.0);
      float rn2 = vno(q * 14.0, 14336.0) * (1.0 - smoothstep(10.0, 60.0, dist));
      float grain = vno(q * 42.0, 43008.0);
      float grainFine = vno(q * 115.0, 117760.0);
      float wear = vno(q * 0.19, 194.0);
      vec3 asphaltBase = vec3(0.105, 0.115, 0.125);
      vec3 asph = asphaltBase * (0.72 + 0.48 * rn + 0.18 * rn2);
      asph *= 0.82 + 0.28 * grain;
      asph += vec3(0.035) * (grainFine - 0.5);
      asph *= 0.92 + 0.12 * wear;
      // Faded white edge lines, with a slightly worn painted surface.
      if (rd > 6.35 && rd < 6.82) {
        float paintNoise = 0.82 + 0.18 * vno(q * 8.0, 8192.0);
        asph = mix(asph, vec3(0.72, 0.73, 0.69) * paintNoise, 0.92);
      }
      // Broken amber center line with realistic gaps.
      if (rd < 0.19 && mod(vWPos.y + 3.0, 17.0) < 7.2) {
        float paintNoise = 0.82 + 0.18 * grain;
        asph = mix(asph, vec3(0.95, 0.67, 0.12) * paintNoise, 0.96);
      }
      // Fine shoulder rumble strip just outside the painted edge.
      if (rd >= 7.05 && rd < 7.7) {
        float ribs = step(0.5, fract((vWPos.y + 0.7 * sin(vWPos.y * 0.03)) * 0.85));
        asph = mix(asph, vec3(0.22, 0.23, 0.22), 0.22 + ribs * 0.12);
      }
      diffuseColor.rgb = asph;
    } else {
      float sh = smoothstep(7.5, 10.0, rd);
      vec3 gravel = vec3(0.42, 0.37, 0.28) * (0.85 + 0.3 * nC);
      diffuseColor.rgb = mix(gravel, diffuseColor.rgb, sh);
    }
  }
}`);
};

