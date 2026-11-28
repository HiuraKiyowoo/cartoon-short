// Set London 1814: halaman pabrik Meux & Co (Horse Shoe), tong porter raksasa 22 kaki,
// dinding belakang 25 kaki yang bisa pecah, gang New Street, rumah petak, gerobak dan barrel.
//
// Geometri sengaja RINGAN: satu tong (silinder + hoop), beberapa kotak, dan rumah petak dari
// `house()` yang sudah ada. Biaya render pipeline ini ditentukan jumlah segitiga (terukur:
// scene jembatan 1,24 juta segitiga = 57 s/frame; kubus = 1,4 s/frame), jadi set ini dijaga kecil.
import * as THREE from "three";
import { Batch, V, boxGeo, house, lam, Kit } from "./build";
import { cobble, planksHD, brick, rep } from "./paint";

export const VAT_H = 6.7;      // 22 kaki
export const VAT_R = 3.35;
export const WALL_H = 7.6;     // 25 kaki, tebal 2,5 bata
export const WALL_T = 0.55;
export const STREET_W = 7.0;

const mat = {
  cobble: () => lam("floodCobble", () => ({ map: rep(cobble(), 14, 14), color: "#c9c2b4" })),
  plank: () => lam("floodPlank", () => ({ map: rep(planksHD(), 6, 3) })),
  brick: () => lam("floodBrick", () => ({ map: rep(brick(), 8, 4), color: "#b98d75" })),
  iron: () => lam("floodIron", () => ({ color: "#3a3a40" })),
  stone: () => lam("floodStone", () => ({ color: "#c9bfae" })),
  wood: () => lam("floodWood", () => ({ color: "#8a5f3d" })),
  dark: () => lam("floodDark", () => ({ color: "#2c2622" })),
};

export type FloodSet = {
  root: THREE.Group;
  /** badan tong (papan + gelang); disembunyikan saat tong pecah */
  vatBody: THREE.Object3D;
  /** bagian dinding yang jatuh saat tong pecah (di-hide/geser oleh animasi) */
  wallBreak: THREE.Object3D;
  /** pelat air/gelombang gelap yang menyapu jalan */
  wave: THREE.Mesh;
};

/** Bangun seluruh set. Semua objek statis digabung jadi satu mesh per material oleh Batch. */
export const buildFloodSet = (kit: Kit): FloodSet => {
  const root = new THREE.Group();
  const b = new Batch();

  // ---------- tanah halaman + gang ----------
  b.add(boxGeo(V(-30, -0.4, -30), V(30, 0, 30), 2), mat.cobble());
  // trotoar tipis di depan rumah petak (sisi timur gang)
  b.add(boxGeo(V(STREET_W / 2, 0, -26), V(STREET_W / 2 + 1.6, 0.22, 14), 1), mat.stone());

  // ---------- tong porter raksasa (hero) — grup terpisah supaya bisa disembunyikan saat pecah ----------
  const vatBody = new THREE.Group();
  {
    const vb = new Batch();
    // badan kayu: silinder lebih halus + 12 stave (papan vertikal) sebagai tonjolan tipis
    vb.add(new THREE.CylinderGeometry(VAT_R, VAT_R * 1.04, VAT_H, 40, 1, true), mat.plank(),
      new THREE.Matrix4().makeTranslation(0, VAT_H / 2, 0));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const x = Math.cos(a) * (VAT_R + 0.015), z = Math.sin(a) * (VAT_R + 0.015);
      const m = new THREE.Matrix4().makeRotationY(-a).setPosition(x, VAT_H / 2, z);
      vb.add(new THREE.BoxGeometry(0.06, VAT_H, 0.02), mat.wood(), m);
    }
    // tutup atas dengan bung hole (lubang pengisian)
    vb.add(new THREE.CylinderGeometry(VAT_R * 1.04, VAT_R * 1.04, 0.28, 40), mat.wood(), new THREE.Matrix4().makeTranslation(0, VAT_H, 0));
    vb.add(new THREE.CylinderGeometry(0.22, 0.26, 0.12, 16), mat.dark(), new THREE.Matrix4().makeTranslation(VAT_R * 0.35, VAT_H + 0.16, 0));
    // dasar
    vb.add(new THREE.CylinderGeometry(VAT_R * 1.06, VAT_R * 1.06, 0.32, 40), mat.stone(), new THREE.Matrix4().makeTranslation(0, 0.16, 0));
    // 8 gelang besi (lebih tebal + baut/riket)
    for (let i = 0; i < 8; i++) {
      const y = 0.55 + i * ((VAT_H - 1.0) / 7);
      vb.add(new THREE.CylinderGeometry(VAT_R + 0.12, VAT_R + 0.12, 0.34, 40, 1, true), mat.iron(),
        new THREE.Matrix4().makeTranslation(0, y, 0));
      // baut pada gelang (6 per gelang)
      for (let j = 0; j < 6; j++) {
        const a = (j / 6) * Math.PI * 2 + (i % 2) * 0.3;
        const bx = Math.cos(a) * (VAT_R + 0.12), bz = Math.sin(a) * (VAT_R + 0.12);
        vb.add(new THREE.SphereGeometry(0.06, 8, 6), mat.iron(),
          new THREE.Matrix4().makeTranslation(bx, y, bz));
      }
    }
    // rim atas (bibir tong)
    vb.add(new THREE.TorusGeometry(VAT_R * 1.05, 0.08, 10, 40), mat.iron(),
      new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, VAT_H + 0.14, 0));
    vb.build(vatBody, true);
  }
  root.add(vatBody);
  // cincin batu dasar tetap ada setelah tong pecah
  b.add(new THREE.CylinderGeometry(VAT_R * 1.22, VAT_R * 1.3, 0.42, 24), mat.stone(), new THREE.Matrix4().makeTranslation(0, 0.21, 0));
  b.add(new THREE.CylinderGeometry(VAT_R * 1.06, VAT_R * 1.06, 0.3, 28), mat.stone(), new THREE.Matrix4().makeTranslation(0, 0.15, 0));

  // ---------- penyangga tong (cradle): tanpa ini tong terlihat menggantung ----------
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const x = Math.cos(a) * (VAT_R + 0.45), z = Math.sin(a) * (VAT_R + 0.45);
    const brace = boxGeo(V(-0.16, 0.1, -0.16), V(0.16, 1.9, 0.16), 1);
    const m = new THREE.Matrix4().makeRotationZ(Math.cos(a) * 0.28).multiply(new THREE.Matrix4().makeRotationX(-Math.sin(a) * 0.28));
    m.setPosition(x, 0.95, z);
    b.add(brace, mat.wood(), m);
  }
  // cincin batu dasar tempat tong berdiri
  b.add(new THREE.CylinderGeometry(VAT_R * 1.22, VAT_R * 1.3, 0.42, 24), mat.stone(), new THREE.Matrix4().makeTranslation(0, 0.21, 0));

  // ---------- perancah/platform di sisi tong (tempat Crick dan memonya) ----------
  b.add(boxGeo(V(-VAT_R - 2.6, VAT_H - 2.3, -1.5), V(-VAT_R - 0.6, VAT_H - 2.1, 2.6), 1), mat.plank());
  for (const z of [-1.4, 0.5, 2.4]) {
    b.add(boxGeo(V(-VAT_R - 2.5, 0, z), V(-VAT_R - 2.3, VAT_H - 2.2, z + 0.2), 1), mat.wood());
  }
  // tangga naik ke platform
  for (let i = 0; i < 7; i++) {
    b.add(boxGeo(V(-VAT_R - 4.2, i * 0.62, 4.0 - i * 0.5), V(-VAT_R - 3.0, i * 0.62 + 0.12, 4.4 - i * 0.5), 1), mat.plank());
  }

  // ---------- dinding belakang pabrik (25 kaki, 2,5 bata) + signage ----------
  b.add(boxGeo(V(-14, 0, -VAT_R - 4.6), V(14, WALL_H, -VAT_R - 4.6 + WALL_T), 3), mat.brick());
  // retakan & bata hilang (detail)
  for (const [x, y, w, h] of [[-9.2, 2.4, 0.18, 1.6], [3.6, 5.1, 0.12, 1.2], [-2.1, 6.8, 0.2, 0.9], [7.4, 1.6, 0.15, 1.0]] as const) {
    b.add(boxGeo(V(x, y, -VAT_R - 4.55), V(x + w, y + h, -VAT_R - 4.55 + WALL_T + 0.02), 1), mat.dark());
  }
  // papan nama pabrik di atas dinding
  b.add(boxGeo(V(-6.2, WALL_H + 0.1, -VAT_R - 4.7), V(6.2, WALL_H + 1.6, -VAT_R - 4.5), 1), mat.wood());
  b.add(boxGeo(V(-6.0, WALL_H + 0.25, -VAT_R - 4.72), V(6.0, WALL_H + 1.45, -VAT_R - 4.72), 1), mat.stone());
  // bagian yang pecah: dua sayap + sepotong di atas tungku, jadi animasi bisa menjatuhkannya
  const wallBreak = new THREE.Group();
  {
    const bb = new Batch();
    bb.add(boxGeo(V(-1.9, 0, -VAT_R - 4.55), V(1.9, WALL_H - 1.2, -VAT_R - 4.55 + WALL_T - 0.02), 3), mat.brick());
    // retakan pada bagian yang jatuh
    bb.add(boxGeo(V(-0.6, 1.0, -VAT_R - 4.53), V(0.7, 4.2, -VAT_R - 4.51), 1), mat.dark());
    bb.build(wallBreak);
  }
  root.add(wallBreak);

  // ---------- rumah petak di sisi gang (rumah petak St Giles) ----------
  for (let i = 0; i < 5; i++) {
    house(b, STREET_W / 2 + 1.7, -22 + i * 9.5, Math.PI / 2, 6.2, 8.4, 9.4, i % 4, 0);
  }
  // sisi barat gang, sedikit lebih jauh
  for (let i = 0; i < 3; i++) {
    house(b, -STREET_W / 2 - 6.4, -14 + i * 10.5, -Math.PI / 2, 6.0, 8.0, 8.4, (i + 2) % 4, 0);
  }

  // ---------- barrel (dengan gelang), gerobak, peti, tiang lampu ----------
  for (let i = 0; i < 9; i++) {
    const x = 7.4 + (i % 3) * 1.15, z = -3.0 + Math.floor(i / 3) * 1.2;
    const bg = new THREE.CylinderGeometry(0.52, 0.46, 1.15, 16);
    b.add(bg, mat.wood(), new THREE.Matrix4().makeTranslation(x, 0.58, z));
    // gelang barrel
    for (const yy of [0.18, 0.58, 0.98]) {
      b.add(new THREE.CylinderGeometry(0.54, 0.54, 0.1, 16, 1, true), mat.iron(),
        new THREE.Matrix4().makeTranslation(x, yy, z));
    }
  }
  // peti kayu
  for (const [x, z] of [[5.6, -1.4], [5.6, 0.0], [10.0, -1.6]] as const) {
    b.add(boxGeo(V(x, 0, z), V(x + 1.1, 0.9, z + 0.9), 1), mat.plank());
    b.add(boxGeo(V(x + 0.05, 0.9, z + 0.05), V(x + 1.05, 1.0, z + 0.85), 1), mat.wood());
  }
  b.add(boxGeo(V(9.6, 0.55, 3.4), V(13.4, 0.85, 4.9), 1), mat.plank());          // badan gerobak
  b.add(new THREE.CylinderGeometry(0.62, 0.62, 0.18, 14), mat.dark(),
    new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(10.4, 0.62, 3.2));  // roda
  b.add(new THREE.CylinderGeometry(0.62, 0.62, 0.18, 14), mat.dark(),
    new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(12.9, 0.62, 5.1));
  // tiang lampu + lentera
  b.add(boxGeo(V(-1.1, 0, 9.4), V(-0.9, 4.2, 9.6), 1), mat.iron());
  b.add(boxGeo(V(-1.4, 4.2, 9.1), V(-0.6, 4.9, 9.9), 1), mat.dark());
  b.add(new THREE.SphereGeometry(0.22, 12, 8), lam("lampGlow", () => ({ color: "#f6d98a", emissive: "#f6d98a", emissiveIntensity: 0.6 })),
    new THREE.Matrix4().makeTranslation(-1.0, 4.55, 9.5));

  b.build(root, true);
  // bayangan kontak: mesh tanah dan bangunan harus menerima bayangan, kalau tidak semua terlihat "ditempel"
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) { m.receiveShadow = true; }
  });

  // ---------- gelombang porter (mesh terpisah, dianimasikan): warna gelap + busa tepi ----------
  const waveGeo = new THREE.PlaneGeometry(90, 26, 8, 1);
  waveGeo.rotateX(-Math.PI / 2);
  const wave = new THREE.Mesh(waveGeo, lam("floodWave", () => ({ color: "#1a120d", transparent: true, opacity: 0.92 })));
  wave.position.set(0, 0.18, 16);
  wave.visible = false;
  // busa tepi (mesh tipis di depan gelombang)
  const foam = new THREE.Mesh(new THREE.PlaneGeometry(90, 1.6, 1, 1), lam("floodFoam", () => ({ color: "#d8c9b0", transparent: true, opacity: 0.55 })));
  foam.rotation.x = -Math.PI / 2;
  foam.position.set(0, 0.02, -12);
  foam.visible = true;
  wave.add(foam);
  root.add(wave);

  // propt Kenney (kalau ada) diabaikan: paketnya tidak ada di repo, set ini murni prosedural
  void kit;

  return { root, vatBody, wallBreak, wave };
};
