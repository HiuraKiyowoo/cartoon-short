// Komposisi utama London Beer Flood: 8 shot, 1.504 frame (50,1 s), dari suara asli.
// Batas shot dan jangkar peristiwa diambil dari PLAN.md (tong pecah f934, gelombang f971,
// angka 8 f1085, vonis juri f1250). Suara narator TIDAK diubah; gambar mengikuti suara.
import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import * as THREE from "three";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { buildFloodSet } from "./videos/beerflood/floodset";
import { Kit } from "./videos/beerflood/build";
import { InkPass } from "./videos/beerflood/ink";
import { GradeEffect, GRADES, GRADE_STRENGTH } from "./videos/beerflood/grade";
import { EffectComposer as PostComposer, EffectPass, RenderPass, ToneMappingEffect, ToneMappingMode } from "postprocessing";

export const MAIN_FRAMES = 1504;

const VAT_BREAK = 934;   // tong pecah
const WAVE_HIT = 971;    // gelombang menerjang jalan
const WAVE_END = 1200;   // gelombang surut
const VERDICT = 1250;    // vonis juri

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 3;

type Key = { f: number; pos: [number, number, number]; look: [number, number, number]; fov: number };

/** Kunci kamera per shot (dari PLAN.md). Di antara dua kunci kamera meluncur smootherstep. */
const CAMS: Key[] = [
  { f: 0, pos: [3.2, 0.55, 14], look: [0.6, 1.0, 2], fov: 44 },        // 1 hook: rendah, air mendekat
  { f: 113, pos: [-15, 1.3, 19], look: [-1, 4.5, 0], fov: 42 },        // 2 setting: tong dari gang
  { f: 321, pos: [-9.5, 5.6, 12], look: [0, 4.2, 0], fov: 40 },        // 3 Crick melihat gelang
  { f: 494, pos: [-6.4, 7.2, 7.5], look: [0.4, 3.2, 1.2], fov: 38 },   // 4 rutinitas: platform + tong
  { f: 667, pos: [-3.2, 6.6, 9.4], look: [0.8, 4.0, 0.5], fov: 39 },   // 5 atasan + memo
  { f: 795, pos: [-1.6, 5.2, 11.0], look: [0.2, 4.6, 0], fov: 40 },    // 6 tekanan menuju pecah
  { f: VAT_BREAK, pos: [-2.0, 3.4, 12.5], look: [0, 4.2, 0], fov: 42 },// 6b pecah (kick)
  { f: WAVE_HIT, pos: [2.5, 1.5, 16.5], look: [0, 1.2, 2], fov: 46 },  // 7 gelombang menyapu jalan
  { f: 1049, pos: [6.5, 2.2, 13.0], look: [-0.5, 2.0, 0], fov: 44 },   // 7b surut
  { f: 1085, pos: [7.4, 2.6, 11.0], look: [0, 2.4, 0], fov: 42 },      // 8 angka delapan
  { f: VERDICT, pos: [0.5, 4.6, 14.5], look: [0, 3.6, 0], fov: 40 },   // 8b vonis juri
  { f: MAIN_FRAMES - 1, pos: [-6.0, 6.2, 16.0], look: [-0.5, 3.4, 0], fov: 38 }, // 8c twist: menara & pabrik
];

const camAt = (f: number): Key => {
  let a = CAMS[0], b = CAMS[CAMS.length - 1];
  for (let i = 0; i < CAMS.length - 1; i++) {
    if (f >= CAMS[i].f && f <= CAMS[i + 1].f) { a = CAMS[i]; b = CAMS[i + 1]; break; }
  }
  if (a === b) return a;
  const k = smooth((f - a.f) / Math.max(1, b.f - a.f));
  const lerp = (p: number[], q: number[]) => p.map((v, i) => v + (q[i] - v) * k) as [number, number, number];
  return { f, pos: lerp(a.pos, b.pos), look: lerp(a.look, b.look), fov: a.fov + (b.fov - a.fov) * k };
};

/** Composer: ink + tone + grade. Dirender di useEffect (useFrame mati saat frameloop "never"). */
const Post: React.FC = () => {
  const { gl, scene, camera } = useThree();
  const composer = React.useMemo(() => {
    const c = new PostComposer(gl as never, { frameBufferType: THREE.HalfFloatType, multisampling: 2, alpha: false });
    c.addPass(new RenderPass(scene as never, camera as never));
    c.addPass(new InkPass(scene, camera as THREE.PerspectiveCamera));
    c.addPass(new EffectPass(camera as never, new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL })));
    c.addPass(new EffectPass(camera as never, new GradeEffect(GRADES.day, GRADE_STRENGTH.day)));
    return c;
  }, [gl, scene, camera]);
  const f = useCurrentFrame();
  React.useEffect(() => {
    const el = gl.domElement;
    composer.setSize(el.width, el.height, false);
    gl.autoClear = false;
    composer.render();
  }, [f, composer, gl]);
  React.useEffect(() => () => composer.dispose(), [composer]);
  return null;
};

const Rig: React.FC<{ built: ReturnType<typeof buildFloodSet> }> = ({ built }) => {
  const f = useCurrentFrame();
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const c = camAt(f);
  camera.position.set(c.pos[0], c.pos[1], c.pos[2]);
  camera.lookAt(new THREE.Vector3(c.look[0], c.look[1], c.look[2]));
  camera.fov = c.fov;
  camera.updateProjectionMatrix();

  // tong utuh hilang saat pecah; bagian dinding jatuh; gelombang menyapu lalu surut
  const burst = f >= VAT_BREAK;
  built.vatBody.visible = !burst;
  const w = built.wave;
  if (burst && f < WAVE_END) {
    const k = easeOut((f - WAVE_HIT) / (WAVE_END - WAVE_HIT));
    w.visible = true;
    w.position.set(0, 0.16 + 1.5 * Math.sin(Math.PI * clamp01(k)) , 16 - 34 * k);
    (w.material as THREE.MeshLambertMaterial).opacity = 0.85 * (1 - 0.3 * k);
  } else if (!burst) {
    // sebelum pecah: lapisan porter gelap tipis di lantai (hook)
    w.visible = f < 321;
    w.position.set(0, 0.14, 14 - 6 * smooth(f / 321));
    (w.material as THREE.MeshLambertMaterial).opacity = f < 321 ? 0.5 : 0;
  } else {
    w.visible = false;
  }

  const d = clamp01((f - VAT_BREAK) / 26);       // dinding jatuh setelah pecah
  built.wallBreak.position.y = -7.2 * smooth(d);
  built.wallBreak.rotation.z = 0.10 * smooth(d);
  return null;
};

export const FloodMain: React.FC = () => {
  const built = React.useMemo(() => buildFloodSet({} as Kit), []);
  const f = useCurrentFrame();
  // cahaya: siang biasa, lalu sedikit lebih gelap & keemasan di penutup (twist)
  const warm = smooth((f - VERDICT) / 220);
  return (
    <AbsoluteFill style={{ background: "#cfe3f2" }}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{ position: CAMS[1].pos, fov: 42 }}>
        <Rig built={built} />
        <hemisphereLight args={["#a8c4e0", "#6f6355", 0.5 + 0.15 * (1 - warm)]} />
        <directionalLight position={[16, 20 + 4 * warm, 8]} intensity={1.35 + 0.15 * warm} castShadow
          shadow-mapSize-width={2048} shadow-mapSize-height={2048}
          shadow-camera-left={-28} shadow-camera-right={28} shadow-camera-top={28} shadow-camera-bottom={-28} />
        <primitive object={built.root} dispose={null} />
        <Post />
      </ThreeCanvas>
      <Audio src={staticFile("voice.mp3")} />
    </AbsoluteFill>
  );
};
