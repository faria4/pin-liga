import * as THREE from 'three';

// Estádio decorativo (sem colisão: não afeta a jogabilidade).
// spec: { shape: oval|rect|horse|small, tiers, roof: none|partial|full, seats:[c1,c2], track, corners, steep, lights }

function crowdTexture(seatA, seatB, fans) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
  const g = cv.getContext('2d');
  const rows = 16, rh = 128 / rows;
  for (let r = 0; r < rows; r++) {
    g.fillStyle = r % 2 ? seatA : shade(seatA, -18);
    g.fillRect(0, r * rh, 256, rh);
  }
  // blocos de cadeiras na segunda cor
  g.fillStyle = seatB;
  for (let x = 0; x < 256; x += 64) g.fillRect(x + 28, 0, 8, 128);
  // torcida: pontinhos com as cores do time da casa
  for (let i = 0; i < 1100; i++) {
    const r = Math.floor(Math.random() * rows);
    const x = Math.random() * 256;
    const c = Math.random() < 0.7 ? fans[Math.floor(Math.random() * fans.length)] : (Math.random() < 0.5 ? '#e8c9a8' : '#3b2a20');
    g.fillStyle = c;
    g.fillRect(x, r * rh + 1, 3, rh - 3);
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, v + amt)));
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
}

function adTexture(colors) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 32;
  const g = cv.getContext('2d');
  for (let i = 0; i < 8; i++) {
    g.fillStyle = colors[i % colors.length]; g.fillRect(i * 64, 0, 64, 32);
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(i * 64 + 12, 12, 40, 8);
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

export function buildStadium(spec, homeKit, field) {
  const { L, W } = field;
  const HL = L / 2, HW = W / 2;
  const group = new THREE.Group();
  const fans = [homeKit.c1, homeKit.c2, homeKit.c3 || homeKit.c2];
  const crowd = crowdTexture(spec.seats[0], spec.seats[1], fans);
  const concrete = new THREE.MeshLambertMaterial({ color: 0x8d8d8d });
  const dark = new THREE.MeshLambertMaterial({ color: 0x5b5b5b });
  const roofMat = new THREE.MeshLambertMaterial({ color: 0xe9ecef, side: THREE.DoubleSide });
  const small = spec.shape === 'small';
  const tierH = small ? 3.2 : (spec.steep ? 6.5 : 5.5);
  const slope = spec.steep ? 0.95 : 0.62;          // inclinação da arquibancada
  const tierD = tierH / Math.tan(slope);
  const track = spec.track ? 7 : 0;
  const gapX = (small ? 6 : 9) + track, gapZ = (small ? 5 : 7.5) + track;

  // placas de publicidade
  const ads = new THREE.MeshBasicMaterial({ map: adTexture([homeKit.c1, '#1b3a8a', homeKit.c2 === '#ffffff' ? '#222' : homeKit.c2, '#0e7a3c']) });
  const boardH = 0.9;
  for (const s of [-1, 1]) {
    const bz = new THREE.Mesh(new THREE.BoxGeometry(L + 10, boardH, 0.15), ads);
    bz.position.set(0, boardH / 2, s * (HW + 4)); group.add(bz);
    const bx = new THREE.Mesh(new THREE.BoxGeometry(0.15, boardH, W + 4), ads);
    bx.position.set(s * (HL + 5), boardH / 2, 0); group.add(bx);
    bz.material.map.repeat.set(4, 1);
  }

  // pista de atletismo
  if (spec.track) {
    const tr = new THREE.Mesh(new THREE.PlaneGeometry(L + 2 * gapX, W + 2 * gapZ), new THREE.MeshLambertMaterial({ color: 0xa0442c }));
    tr.rotation.x = -Math.PI / 2; tr.position.y = 0.001; group.add(tr);
  }

  if (spec.shape === 'oval') {
    // elipse que envolve o campo
    const a0 = (HL + gapX * 0.6) * 1.32, b0 = (HW + gapZ * 0.6) * 1.42;
    let rIn = 1, y = 0.6;
    for (let t = 0; t < spec.tiers; t++) {
      const k = 1 + tierD / a0 * (t === 0 ? 1 : 1);
      const geo = new THREE.CylinderGeometry(rIn * k, rIn, tierH, 72, 1, true);
      const mat = new THREE.MeshLambertMaterial({ map: crowd.clone(), side: THREE.DoubleSide });
      mat.map.needsUpdate = true; mat.map.repeat.set(30, Math.round(tierH / 1.3));
      const m = new THREE.Mesh(geo, mat);
      m.scale.set(a0, 1, b0); m.position.y = y + tierH / 2;
      group.add(m);
      // faixa de concreto entre os anéis
      const band = new THREE.Mesh(new THREE.CylinderGeometry(rIn * k + 0.01, rIn * k + 0.01, 1.2, 72, 1, true), new THREE.MeshLambertMaterial({ color: 0x777777, side: THREE.DoubleSide }));
      band.scale.set(a0, 1, b0); band.position.y = y + tierH + 0.6; group.add(band);
      rIn = rIn * k + 0.015; y += tierH + 1.2;
    }
    // muro externo
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(rIn + 0.02, rIn + 0.02, y, 72, 1, true), new THREE.MeshLambertMaterial({ color: 0xb5b5b5, side: THREE.DoubleSide }));
    wall.scale.set(a0, 1, b0); wall.position.y = y / 2; group.add(wall);
    // mureta na beira do campo
    const lip = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.6, 72, 1, true), new THREE.MeshLambertMaterial({ color: 0x3c3c3c, side: THREE.DoubleSide }));
    lip.scale.set(a0, 1, b0); lip.position.y = 0.3; group.add(lip);
    if (spec.roof !== 'none') {
      const inner = spec.roof === 'full' ? 0.72 : 0.86;
      const ringGeo = new THREE.RingGeometry(inner, 1.06, 72, 1);
      const roof = new THREE.Mesh(ringGeo, roofMat);
      roof.rotation.x = -Math.PI / 2;
      roof.scale.set(a0 * rIn, b0 * rIn, 1);
      roof.position.y = y + 1.5;
      group.add(roof);
    }
  } else {
    // arquibancadas retas (rect / small / horse)
    const sides = [
      { axis: 'z', s: 1, len: L + 2 * gapX },
      { axis: 'z', s: -1, len: L + 2 * gapX },
      { axis: 'x', s: 1, len: W + 2 * gapZ },
      { axis: 'x', s: -1, len: W + 2 * gapZ },
    ];
    if (spec.shape === 'horse') sides.pop();   // um fundo aberto
    const tiers = small ? 1 : spec.tiers;
    for (const sd of sides) {
      const isEnd = sd.axis === 'x';
      const g = new THREE.Group();
      let d = 0, y = 0.6;
      for (let t = 0; t < tiers; t++) {
        const slopeLen = Math.hypot(tierD, tierH);
        const mat = new THREE.MeshLambertMaterial({ map: crowd.clone(), side: THREE.DoubleSide });
        mat.map.needsUpdate = true; mat.map.repeat.set(Math.round(sd.len / 9), Math.round(tierH / 1.3));
        const pl = new THREE.Mesh(new THREE.PlaneGeometry(sd.len, slopeLen), mat);
        // plano inclinado: sobe para fora do campo
        pl.rotation.x = Math.PI / 2 - slope;
        pl.position.set(0, y + tierH / 2, d + tierD / 2);
        g.add(pl);
        // degrau de concreto
        const step = new THREE.Mesh(new THREE.BoxGeometry(sd.len, 1.1, 1.6), concrete);
        step.position.set(0, y + tierH + 0.55, d + tierD + 0.8); g.add(step);
        d += tierD + 1.6; y += tierH + 1.1;
      }
      // parede de fundo
      const back = new THREE.Mesh(new THREE.BoxGeometry(sd.len, y, 0.8), dark);
      back.position.set(0, y / 2, d + 0.4); g.add(back);
      // mureta
      const lip = new THREE.Mesh(new THREE.BoxGeometry(sd.len, 0.6, 0.3), new THREE.MeshLambertMaterial({ color: 0x3c3c3c }));
      lip.position.set(0, 0.3, 0); g.add(lip);
      // cobertura
      const roofHere = spec.roof === 'full' || (spec.roof === 'partial' && !isEnd);
      if (roofHere) {
        const depth = d * 0.85 + 3;
        const roof = new THREE.Mesh(new THREE.BoxGeometry(sd.len + 2, 0.35, depth), roofMat);
        roof.position.set(0, y + 3, d - depth / 2 + 0.8); roof.rotation.x = -0.06; g.add(roof);
        for (let px = -sd.len / 2 + 6; px < sd.len / 2; px += 18) {
          const col = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.2, 0.4), dark);
          col.position.set(px, y + 1.5, d + 0.3); g.add(col);
        }
      }
      // posiciona o lado
      if (sd.axis === 'z') { g.position.z = sd.s * (HW + gapZ); if (sd.s < 0) g.rotation.y = Math.PI; }
      else { g.position.x = sd.s * (HL + gapX); g.rotation.y = sd.s > 0 ? Math.PI / 2 : -Math.PI / 2; }
      group.add(g);
      sd.depth = d; sd.height = y;
    }
    // cantos fechados
    if (spec.corners && spec.shape !== 'horse') {
      const d = sides[0].depth, hgt = sides[0].height;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const c = new THREE.Mesh(new THREE.BoxGeometry(d + 2, hgt * 0.8, d + 2), dark);
        c.position.set(sx * (HL + gapX + d / 2), hgt * 0.4, sz * (HW + gapZ + d / 2));
        group.add(c);
      }
    }
  }

  // refletores
  if (spec.lights && spec.roof !== 'full') {
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x9a9a9a });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfffbe6 });
    const R = spec.shape === 'oval' ? 1.05 : 1;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = sx * (HL + gapX + 14) * R, z = sz * (HW + gapZ + 14) * R;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, 34, 8), poleMat);
      pole.position.set(x, 17, z); group.add(pole);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(5, 3, 0.6), lampMat);
      lamp.position.set(x, 34.5, z); lamp.lookAt(0, 0, 0); group.add(lamp);
    }
  }
  return group;
}
