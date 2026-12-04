import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { toonRamp } from './materials';

export const SKY_HORIZON = '#cfeeff';
export const SKY_MID = '#7cc4f5';
export const SKY_TOP = '#3f8fe0';

const skyVertex = `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const skyFragment = `
uniform vec3 horizon;
uniform vec3 mid;
uniform vec3 top;
varying vec3 vDir;
void main() {
  float h = clamp(vDir.y, 0.0, 1.0);
  vec3 c = mix(horizon, mid, smoothstep(0.0, 0.25, h));
  c = mix(c, top, smoothstep(0.25, 0.9, h));
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function SkyDome({ radius = 100 }: { radius?: number }) {
  const ref = useRef<THREE.Mesh>(null!);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: skyVertex,
        fragmentShader: skyFragment,
        uniforms: {
          horizon: { value: new THREE.Color(SKY_HORIZON) },
          mid: { value: new THREE.Color(SKY_MID) },
          top: { value: new THREE.Color(SKY_TOP) },
        },
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      }),
    [],
  );
  useFrame(({ camera }) => ref.current.position.copy(camera.position));
  return (
    <mesh ref={ref} material={material} renderOrder={-1000} frustumCulled={false}>
      <sphereGeometry args={[radius, 32, 16]} />
    </mesh>
  );
}

const cloudRamp = toonRamp([200, 235, 255]);

const CLOUD_PUFFS: [number, number, number, number][] = [
  [0, 0, 0, 1],
  [0.9, -0.15, 0.2, 0.75],
  [-0.95, -0.2, -0.1, 0.7],
  [0.35, 0.45, -0.1, 0.65],
  [-0.4, 0.35, 0.25, 0.6],
];

export function Clouds({ count = 10, radius = [27, 42], height = [6, 9], speed = 0.2, span = 110 }: { count?: number; radius?: [number, number]; height?: [number, number]; speed?: number; span?: number }) {
  const group = useRef<THREE.Group>(null!);
  const clouds = useMemo(() => {
    const out: { x: number; y: number; z: number; s: number; puffs: number }[] = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.sin(i * 7.1) * 0.3;
      const r = radius[0] + ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1 * (radius[1] - radius[0]);
      out.push({ x: Math.cos(a) * r, y: height[0] + (i % 3) * ((height[1] - height[0]) / 2), z: Math.sin(a) * r * 0.8, s: 1.6 + (i % 4) * 0.35, puffs: 3 + (i % 3) });
    }
    return out;
  }, [count]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * speed;
    group.current.children.forEach((c, i) => {
      const base = clouds[i];
      c.position.x = ((base.x + t + span / 2) % span + span) % span - span / 2;
    });
  });
  return (
    <group ref={group}>
      {clouds.map((c, i) => (
        <group key={i} position={[c.x, c.y, c.z]} scale={c.s}>
          {CLOUD_PUFFS.slice(0, c.puffs).map(([x, y, z, r], j) => (
            <mesh key={j} position={[x, y, z]} scale={[r, r * 0.8, r]} castShadow>
              <sphereGeometry args={[0.7, 14, 10]} />
              <meshToonMaterial color="#ffffff" gradientMap={cloudRamp} emissive="#dfefff" emissiveIntensity={0.25} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

const NOISE_GLSL = `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}`;

const cloudShadowVertex = `
varying vec2 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const cloudShadowFragment = `
uniform float time;
uniform float speed;
uniform vec2 island;
uniform vec3 tint;
uniform float strength;
varying vec2 vWorld;
${NOISE_GLSL}
void main() {
  vec2 p = (vWorld - vec2(time * speed, time * speed * 0.35)) * 0.09;
  float n = noise(p) * 0.65 + noise(p * 2.1 + 3.7) * 0.35;
  float cloud = smoothstep(0.53, 0.58, n);
  float mask = 1.0 - smoothstep(1.0, 1.12, length(vWorld / island));
  gl_FragColor = vec4(mix(vec3(1.0), tint, cloud * mask * strength), 1.0);
  #include <colorspace_fragment>
}`;

export function CloudShadows({ island = [21, 16.5], y = 0.27, speed = 0.2 }: { island?: [number, number]; y?: number; speed?: number }) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: cloudShadowVertex,
        fragmentShader: cloudShadowFragment,
        uniforms: {
          time: { value: 0 },
          speed: { value: speed },
          island: { value: new THREE.Vector2(island[0], island[1]) },
          tint: { value: new THREE.Color('#6f86b8') },
          strength: { value: 0.38 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.MultiplyBlending,
        premultipliedAlpha: true,
        fog: false,
      }),
    [],
  );
  useFrame(({ clock }) => {
    material.uniforms.time.value = clock.elapsedTime;
  });
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]} material={material} renderOrder={10}>
      <planeGeometry args={[island[0] * 2.3, island[1] * 2.3]} />
    </mesh>
  );
}

const waterVertex = `
#include <fog_pars_vertex>
varying vec2 vWorld;
varying vec3 vView;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xz;
  vView = cameraPosition - world.xyz;
  vec4 mvPosition = viewMatrix * world;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const waterFragment = `
#include <fog_pars_fragment>
uniform float time;
uniform vec3 deep;
uniform vec3 shallow;
uniform vec3 foam;
uniform vec2 island;
uniform float shore;
uniform vec3 sky;
varying vec2 vWorld;
varying vec3 vView;
${NOISE_GLSL}

void main() {
  float e = length(vWorld / island);
  float dist = (e - shore) * min(island.x, island.y);
  float n1 = noise(vWorld * 0.35 + vec2(time * 0.12, time * 0.07));
  float n2 = noise(vWorld * 0.6 - vec2(time * 0.09, -time * 0.11));
  float waves = n1 * 0.6 + n2 * 0.4;
  vec3 c = mix(shallow, deep, smoothstep(0.0, 9.0, dist + (waves - 0.5) * 2.0));
  float caps = smoothstep(0.72, 0.78, waves) * (1.0 - smoothstep(6.0, 22.0, dist));
  c = mix(c, foam, caps * 0.35);
  float facing = abs(normalize(vView).y);
  c = mix(c, sky, pow(1.0 - facing, 3.0) * 0.8);
  float wobble = (n2 - 0.5) * 0.5;
  float band = 1.0 - smoothstep(0.25, 0.75, dist + wobble);
  float ripple = smoothstep(0.55, 0.85, sin(dist * 5.0 - time * 1.8 + n1 * 3.0) * 0.5 + 0.5) * (1.0 - smoothstep(0.6, 2.2, dist));
  c = mix(c, foam, clamp(max(band, ripple * 0.75), 0.0, 1.0));
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

export function Water({ island = [21, 16.5], shore = 1.031, y = -0.55 }: { island?: [number, number]; shore?: number; y?: number }) {
  const ref = useRef<THREE.Mesh>(null!);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: waterVertex,
        fragmentShader: waterFragment,
        fog: true,
        uniforms: THREE.UniformsUtils.merge([
          THREE.UniformsLib.fog,
          {
            time: { value: 0 },
            deep: { value: new THREE.Color('#2f8fd6') },
            shallow: { value: new THREE.Color('#5fd0e8') },
            foam: { value: new THREE.Color('#f4fbff') },
            island: { value: new THREE.Vector2(island[0], island[1]) },
            shore: { value: shore },
            sky: { value: new THREE.Color(SKY_HORIZON) },
          },
        ]),
      }),
    [],
  );
  useFrame(({ clock }) => {
    material.uniforms.time.value = clock.elapsedTime;
    ref.current.position.y = y + Math.sin(clock.elapsedTime * 0.8) * 0.03;
  });
  return (
    <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]} material={material}>
      <planeGeometry args={[220, 220]} />
    </mesh>
  );
}
