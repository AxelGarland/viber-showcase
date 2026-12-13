import * as THREE from 'three';

// A generic phone, built in code: rounded slab, black bezel, inset screen, camera bump. No brand shapes.
export const PHONE = { W: 0.487, H: 1, D: 0.055, R: 0.07, INSET: 0.02, VIDEO_ASPECT: 298 / 640 };
export const SCREEN = { W: PHONE.W - 2 * PHONE.INSET, H: PHONE.H - 2 * PHONE.INSET, R: 0.05 };

function roundedRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// flat rounded plane whose UVs show the 298x640 video; the screen has the video's own shape, so nothing is cropped
export function screenGeometry(w = SCREEN.W, h = SCREEN.H, r = SCREEN.R) {
  const g = new THREE.ShapeGeometry(roundedRect(w, h, r), 12);
  const pos = g.attributes.position, uv = g.attributes.uv;
  const shown = (w / h) / PHONE.VIDEO_ASPECT; // fraction of the video width that fits
  for (let i = 0; i < pos.count; i++) uv.setXY(i, 0.5 + (pos.getX(i) / w) * shown, 0.5 + pos.getY(i) / h);
  uv.needsUpdate = true;
  return g;
}

const COLORS = { light: 0xC9C3D9, dark: 0x1E1C24 };

export function createPhone({ theme = 'light' } = {}) {
  const { W, H, D, R } = PHONE;
  const mesh = new THREE.Group();
  mesh.name = `phone-${theme}`;
  const bevel = 0.014;
  const bodyGeo = new THREE.ExtrudeGeometry(roundedRect(W - 2 * bevel, H - 2 * bevel, R - bevel), {
    depth: D - 2 * bevel, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 6, curveSegments: 18,
  });
  bodyGeo.translate(0, 0, -(D - 2 * bevel) / 2);
  bodyGeo.computeVertexNormals();
  const body = new THREE.Mesh(bodyGeo, new THREE.MeshPhysicalMaterial({
    color: COLORS[theme], roughness: theme === 'dark' ? 0.38 : 0.45, metalness: 0.15, clearcoat: 0.35, clearcoatRoughness: 0.4,
  }));
  body.name = 'body';
  mesh.add(body);

  const front = D / 2;
  const bezel = new THREE.Mesh(new THREE.ShapeGeometry(roundedRect(W - 0.01, H - 0.01, R - 0.005), 12), new THREE.MeshStandardMaterial({ color: 0x050507, roughness: 0.25 }));
  bezel.position.z = front + 0.0004;
  mesh.add(bezel);

  const sg = screenGeometry();
  const base = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ color: theme === 'dark' ? 0x000000 : 0xFFFFFF, toneMapped: false }));
  base.position.z = front + 0.0008;
  mesh.add(base);
  const screen = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: true, opacity: 1 }));
  screen.position.z = front + 0.0012;
  screen.name = 'screen';
  mesh.add(screen);
  const black = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false, transparent: true, opacity: 0, depthWrite: false }));
  black.position.z = front + 0.0016;
  mesh.add(black);

  // camera bump on the back, top left as seen from behind
  const bump = new THREE.Mesh(new THREE.ExtrudeGeometry(roundedRect(0.15, 0.15, 0.04), { depth: 0.008, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 3, curveSegments: 10 }), body.material.clone());
  bump.position.set(W / 2 - 0.105, H / 2 - 0.105, -D / 2 - 0.008);
  mesh.add(bump);
  const lensMat = new THREE.MeshStandardMaterial({ color: 0x0B0B10, roughness: 0.1, metalness: 0.6 });
  for (const [x, y] of [[-0.035, 0.035], [0.035, -0.035]]) {
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.006, 28), lensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(bump.position.x + x, bump.position.y + y, -D / 2 - 0.016);
    mesh.add(lens);
  }

  let blackTarget = 0;
  return {
    mesh, body, screen, base, theme,
    surfaces: [body, bezel, black], // what stickers wrap onto, front to back
    setScreen(mode) { blackTarget = mode === 'black' ? 1 : 0; },
    // eases the black overlay toward its target: 0.4 s for a full change
    update(dt) {
      const o = black.material.opacity, step = dt / 0.4;
      black.material.opacity = blackTarget > o ? Math.min(blackTarget, o + step) : Math.max(blackTarget, o - step);
      black.visible = black.material.opacity > 0.001;
    },
    get isBlack() { return black.material.opacity > 0.99; },
  };
}
