import * as THREE from 'three';
import type {
  AppSection,
  CalendarPostJob,
  ChannelId,
  Workspace,
} from '@/types/saas';
import {
  CHANNEL_TOWER_CONFIG,
  NHAN_VAT_3D,
  ROOM_3D_LIST,
  ROOM_3D_MAP,
  type Character3DDefinition,
  type CharacterPose,
} from './worldConfig';

export interface CharacterRig {
  def: Character3DDefinition;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  statusRing: THREE.Mesh;
  headAnchor: THREE.Object3D;
  pose: CharacterPose;
}

export interface ChannelTowerRef {
  channel: ChannelId;
  root: THREE.Group;
  dishGroup: THREE.Group;
  beaconMesh: THREE.Mesh;
  beaconMat: THREE.MeshStandardMaterial;
  haloMesh: THREE.Mesh;
  haloMat: THREE.MeshStandardMaterial;
  labelAnchor: THREE.Object3D;
}

export interface RoomVisualRef {
  id: AppSection;
  root: THREE.Group;
  floorMesh: THREE.Mesh;
  borderRing: THREE.Mesh;
  borderMat: THREE.MeshStandardMaterial;
  signAnchor: THREE.Object3D;
}

export interface CourierRig {
  root: THREE.Group;
  body: THREE.Group;
  thrusterRing: THREE.Mesh;
  parcel: THREE.Mesh;
  labelAnchor: THREE.Object3D;
}

export interface CampusWorldHandle {
  worldGroup: THREE.Group;
  rooms: Record<AppSection, RoomVisualRef>;
  characters: Map<string, CharacterRig>;
  channelTowers: Map<ChannelId, ChannelTowerRef>;
  courier: CourierRig;
  studioHologram: THREE.Mesh;
  studioRingLight: THREE.Mesh;
  calendarClockHands: THREE.Group;
  calendarTiles: THREE.Mesh[];
  logsRadar: THREE.Group;
  logsAlertBeacon: THREE.Mesh;
  logsAlertMat: THREE.MeshStandardMaterial;
  billingTrophy: THREE.Mesh;
  billingTrophyMat: THREE.MeshStandardMaterial;
  billingMembersGroup: THREE.Group;
  conduitLines: THREE.Mesh[];
  lamps: THREE.Mesh[];
  clickableMeshes: THREE.Object3D[];
}

function createCanvasSignTexture(
  title: string,
  subtitle: string,
  bgColor: string,
  accentColor: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = accentColor;
    ctx.fillRect(0, 0, 16, canvas.height);
    ctx.fillRect(0, canvas.height - 6, canvas.width, 6);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px Inter, system-ui, sans-serif';
    ctx.fillText(title, 34, 68);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 21px Inter, system-ui, sans-serif';
    ctx.fillText(subtitle, 34, 114);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createScreenTexture(
  header: string,
  accent: string,
  bars: string[]
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 200;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 320, 200);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 320, 32);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px Inter, system-ui, sans-serif';
    ctx.fillText(header, 14, 22);

    bars.forEach((col, i) => {
      const y = 52 + i * 32;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(16, y, 288, 20);
      ctx.fillStyle = col;
      ctx.fillRect(16, y, 120 + ((i * 53) % 150), 20);
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function tagInteractive(
  obj: THREE.Object3D,
  meta: { kind: 'room' | 'character' | 'channel'; id: string },
  bucket: THREE.Object3D[]
) {
  obj.userData = { ...obj.userData, ...meta };
  obj.traverse((child) => {
    child.userData = { ...child.userData, ...meta };
  });
  bucket.push(obj);
}

export function createCharacterRig(
  def: Character3DDefinition,
  clickableMeshes: THREE.Object3D[]
): CharacterRig {
  const root = new THREE.Group();
  root.position.set(def.position[0], def.position[1], def.position[2]);
  root.rotation.y = def.rotationY;

  // Vòng sáng định vị dưới chân nhân vật
  const ringGeo = new THREE.RingGeometry(0.45, 0.62, 32);
  const ringMat = new THREE.MeshStandardMaterial({
    color: def.accentHex,
    emissive: def.accentHex,
    emissiveIntensity: 0.45,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85,
  });
  const statusRing = new THREE.Mesh(ringGeo, ringMat);
  statusRing.rotation.x = -Math.PI / 2;
  statusRing.position.y = 0.04;
  root.add(statusRing);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const skinMat = new THREE.MeshStandardMaterial({ color: def.skinHex, roughness: 0.7 });
  const outfitMat = new THREE.MeshStandardMaterial({ color: def.outfitHex, roughness: 0.55 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.75 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.6 });
  const hairMat = new THREE.MeshStandardMaterial({ color: def.hairHex, roughness: 0.8 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: def.accentHex,
    emissive: def.accentHex,
    emissiveIntensity: 0.25,
    roughness: 0.4,
  });

  // Hai chân
  const makeLeg = (x: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(x, 0.58, 0);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.5, 0.18), pantsMat);
    leg.position.y = -0.25;
    leg.castShadow = true;
    legPivot.add(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.11, 0.28), shoeMat);
    shoe.position.set(0, -0.52, 0.04);
    shoe.castShadow = true;
    legPivot.add(shoe);
    return legPivot;
  };
  const leftLeg = makeLeg(-0.13);
  const rightLeg = makeLeg(0.13);
  bodyGroup.add(leftLeg, rightLeg);

  // Thân áo + thẻ tên
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.68, 0.3), outfitMat);
  torso.position.y = 0.94;
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.02), accentMat);
  badge.position.set(0.12, 1.06, 0.16);
  bodyGroup.add(badge);

  // Đầu + tóc + mắt + phụ kiện nghề nghiệp
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.44, 0);
  bodyGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.36), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.14, 0.4), hairMat);
  hairTop.position.set(0, 0.18, -0.01);
  headGroup.add(hairTop);

  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.26, 0.12), hairMat);
  hairBack.position.set(0, 0.04, -0.16);
  headGroup.add(hairBack);

  const eyeMat = new THREE.MeshStandardMaterial({ color: '#0f172a' });
  const leftEye = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.02), eyeMat);
  leftEye.position.set(-0.08, 0.02, 0.185);
  const rightEye = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.02), eyeMat);
  rightEye.position.set(0.08, 0.02, 0.185);
  headGroup.add(leftEye, rightEye);

  if (def.accessory === 'headset') {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 8, 20, Math.PI), accentMat);
    band.position.y = 0.08;
    headGroup.add(band);
    const mic = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.16), accentMat);
    mic.position.set(0.2, -0.06, 0.12);
    headGroup.add(mic);
  } else if (def.accessory === 'visor') {
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.09, 0.06),
      new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#38bdf8',
        emissiveIntensity: 0.6,
        transparent: true,
        opacity: 0.85,
      })
    );
    visor.position.set(0, 0.03, 0.19);
    headGroup.add(visor);
  }

  // Hai tay
  const makeArm = (x: number, isRight: boolean) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(x, 1.2, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.16), outfitMat);
    sleeve.position.y = -0.19;
    sleeve.castShadow = true;
    armPivot.add(sleeve);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), skinMat);
    hand.position.y = -0.44;
    armPivot.add(hand);

    // Đạo cụ cầm tay theo nghề
    if (isRight && def.accessory === 'tablet') {
      const tab = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.2, 0.03),
        new THREE.MeshStandardMaterial({
          color: '#1e293b',
          emissive: def.accentHex,
          emissiveIntensity: 0.4,
        })
      );
      tab.position.set(-0.08, -0.44, 0.14);
      tab.rotation.x = -0.7;
      armPivot.add(tab);
    } else if (isRight && def.accessory === 'clipboard') {
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.3, 0.03),
        new THREE.MeshStandardMaterial({ color: '#f8fafc' })
      );
      board.position.set(-0.06, -0.42, 0.14);
      board.rotation.x = -0.5;
      armPivot.add(board);
    } else if (isRight && def.accessory === 'camera') {
      const cam = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.15, 0.18),
        new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.5 })
      );
      cam.position.set(-0.08, -0.38, 0.16);
      armPivot.add(cam);
    }
    return armPivot;
  };
  const leftArm = makeArm(-0.36, false);
  const rightArm = makeArm(0.36, true);
  bodyGroup.add(leftArm, rightArm);

  const headAnchor = new THREE.Object3D();
  headAnchor.position.set(0, 2.05, 0);
  root.add(headAnchor);

  tagInteractive(root, { kind: 'character', id: def.id }, clickableMeshes);

  return {
    def,
    root,
    bodyGroup,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    statusRing,
    headAnchor,
    pose: 'idle',
  };
}

export function animateCharacterRig(rig: CharacterRig, timeSec: number, isHighlighted: boolean) {
  const offset = rig.def.position[0] * 0.7 + rig.def.position[2] * 0.5;
  const t = timeSec + offset;

  rig.statusRing.scale.setScalar(
    isHighlighted ? 1.12 + Math.sin(timeSec * 4) * 0.07 : 1.0
  );

  // Reset nhẹ
  rig.bodyGroup.position.y = Math.abs(Math.sin(t * 2.2)) * 0.03;
  rig.leftLeg.rotation.x = 0;
  rig.rightLeg.rotation.x = 0;
  rig.headGroup.rotation.set(0, 0, 0);

  switch (rig.pose) {
    case 'typing':
      rig.leftArm.rotation.x = -1.05 + Math.sin(t * 11) * 0.16;
      rig.rightArm.rotation.x = -1.05 + Math.cos(t * 11) * 0.16;
      rig.headGroup.rotation.x = 0.14 + Math.sin(t * 2) * 0.05;
      rig.headGroup.rotation.y = Math.sin(t * 1.4) * 0.15;
      break;
    case 'photographing':
      rig.leftArm.rotation.x = -1.35 + Math.sin(t * 2.5) * 0.08;
      rig.rightArm.rotation.x = -1.45 + Math.sin(t * 2.5) * 0.08;
      rig.headGroup.rotation.y = Math.sin(t * 1.8) * 0.25;
      rig.bodyGroup.rotation.y = Math.sin(t * 1.2) * 0.12;
      break;
    case 'inspecting':
      rig.leftArm.rotation.x = -0.3 + Math.sin(t * 2) * 0.1;
      rig.rightArm.rotation.x = -0.95 + Math.sin(t * 3) * 0.1;
      rig.headGroup.rotation.y = Math.sin(t * 2.2) * 0.35;
      rig.bodyGroup.position.y = Math.abs(Math.sin(t * 3)) * 0.04;
      break;
    case 'repairing':
      rig.leftArm.rotation.x = -1.2 + Math.sin(t * 7) * 0.25;
      rig.rightArm.rotation.x = -1.2 + Math.cos(t * 7) * 0.25;
      rig.headGroup.rotation.x = 0.18;
      rig.bodyGroup.rotation.y = Math.sin(t * 3.5) * 0.22;
      break;
    case 'celebrating':
      rig.leftArm.rotation.x = -2.4 + Math.sin(t * 8) * 0.35;
      rig.rightArm.rotation.x = -2.4 + Math.cos(t * 8) * 0.35;
      rig.bodyGroup.position.y = Math.abs(Math.sin(t * 6)) * 0.18;
      rig.headGroup.rotation.y = Math.sin(t * 4) * 0.25;
      break;
    case 'discussing':
      rig.leftArm.rotation.x = -0.6 + Math.sin(t * 3.2) * 0.28;
      rig.rightArm.rotation.x = -0.8 + Math.cos(t * 3.2) * 0.25;
      rig.headGroup.rotation.y = Math.sin(t * 2.1) * 0.28;
      break;
    case 'greeting':
      rig.rightArm.rotation.x = -2.1 + Math.sin(t * 6) * 0.35;
      rig.leftArm.rotation.x = -0.15;
      rig.headGroup.rotation.z = Math.sin(t * 3) * 0.08;
      break;
    default:
      rig.leftArm.rotation.x = Math.sin(t * 1.5) * 0.1;
      rig.rightArm.rotation.x = -Math.sin(t * 1.5) * 0.1;
      rig.headGroup.rotation.y = Math.sin(t * 1.1) * 0.18;
  }
}

function addPottedTree(parent: THREE.Group, x: number, z: number, scale = 1) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(scale);

  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.24, 0.45, 12),
    new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.6 })
  );
  pot.position.y = 0.225;
  pot.castShadow = true;
  g.add(pot);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.11, 0.7, 8),
    new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.9 })
  );
  trunk.position.y = 0.7;
  g.add(trunk);

  const leafMat = new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.75 });
  const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48), leafMat);
  c1.position.y = 1.25;
  c1.castShadow = true;
  const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.35), leafMat);
  c2.position.set(0.24, 1.05, 0.16);
  c2.castShadow = true;
  g.add(c1, c2);

  parent.add(g);
}

function addOutdoorLamp(parent: THREE.Group, x: number, z: number, lamps: THREE.Mesh[]) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.08, 2.8, 10),
    new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.6 })
  );
  pole.position.y = 1.4;
  pole.castShadow = true;
  g.add(pole);

  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 16, 16),
    new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#facc15',
      emissiveIntensity: 0.85,
    })
  );
  bulb.position.y = 2.9;
  g.add(bulb);
  lamps.push(bulb);
  parent.add(g);
}

export function buildCampusWorld(): CampusWorldHandle {
  const worldGroup = new THREE.Group();
  const clickableMeshes: THREE.Object3D[] = [];
  const conduitLines: THREE.Mesh[] = [];
  const lamps: THREE.Mesh[] = [];

  // Nền khuôn viên tổ hợp ngoài trời
  const campusGround = new THREE.Mesh(
    new THREE.BoxGeometry(36, 0.4, 28),
    new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.92 })
  );
  campusGround.position.set(0, -0.22, 0);
  campusGround.receiveShadow = true;
  worldGroup.add(campusGround);

  // Thảm cỏ bao quanh
  const lawnMat = new THREE.MeshStandardMaterial({ color: '#86efac', roughness: 0.95 });
  const lawnNorth = new THREE.Mesh(new THREE.BoxGeometry(34, 0.08, 2.4), lawnMat);
  lawnNorth.position.set(0, 0.01, -12.2);
  const lawnSouth = new THREE.Mesh(new THREE.BoxGeometry(34, 0.08, 2.2), lawnMat);
  lawnSouth.position.set(0, 0.01, 12.2);
  worldGroup.add(lawnNorth, lawnSouth);

  // Trục đường đi bộ trung tâm + cổng chào Tổ Hợp
  const walkwayMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.85 });
  const centerPlaza = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 0.08, 32), walkwayMat);
  centerPlaza.position.set(0, 0.02, 0.2);
  centerPlaza.receiveShadow = true;
  worldGroup.add(centerPlaza);

  const gatePostMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.4 });
  const gateL = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.2, 0.35), gatePostMat);
  gateL.position.set(-3.2, 1.6, 10.6);
  const gateR = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.2, 0.35), gatePostMat);
  gateR.position.set(3.2, 1.6, 10.6);
  const gateSign = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 1.1, 0.28),
    new THREE.MeshStandardMaterial({
      map: createCanvasSignTexture(
        'XƯỞNG ĐĂNG BÀI ĐA KÊNH 3D',
        'Không Gian Làm Việc Đa Cửa Hàng · Phiên Bản 2.0',
        '#0f172a',
        '#4f46e5'
      ),
      roughness: 0.4,
    })
  );
  gateSign.position.set(0, 3.1, 10.6);
  gateSign.castShadow = true;
  worldGroup.add(gateL, gateR, gateSign);

  // Cây xanh và đèn khuôn viên
  [
    [-15, -11],
    [15, -11],
    [-15, 11],
    [15, 11],
    [-4.5, 11.2],
    [4.5, 11.2],
    [0, 0.2],
  ].forEach(([x, z]) => addPottedTree(worldGroup, x, z, x === 0 ? 1.15 : 1.3));

  [
    [-4.2, -0.5],
    [4.2, -0.5],
    [-3.6, 9.4],
    [3.6, 9.4],
  ].forEach(([x, z]) => addOutdoorLamp(worldGroup, x, z, lamps));

  // Đường cáp quang dẫn truyền dữ liệu nối các phòng
  const conduitRoutes: [number, number, number, number][] = [
    [-9.2, -5.2, 0, -6.2],
    [0, -6.2, 9.2, -4.6],
    [9.2, -4.6, 6.8, 5.8],
    [-6.8, 5.8, 0, 0.2],
    [0, 0.2, 0, -6.2],
    [0, 0.2, 6.8, 5.8],
  ];
  conduitRoutes.forEach(([x1, z1, x2, z2]) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const mat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0ea5e9',
      emissiveIntensity: 0.65,
    });
    const line = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, 0.16), mat);
    line.position.set((x1 + x2) / 2, 0.04, (z1 + z2) / 2);
    line.rotation.y = -Math.atan2(dz, dx);
    worldGroup.add(line);
    conduitLines.push(line);
  });

  // Xây dựng 5 Phòng thực tế
  const rooms = {} as Record<AppSection, RoomVisualRef>;
  const glassWallMat = new THREE.MeshStandardMaterial({
    color: '#bae6fd',
    transparent: true,
    opacity: 0.26,
    roughness: 0.15,
    metalness: 0.1,
  });

  ROOM_3D_LIST.forEach((roomDef) => {
    const root = new THREE.Group();
    root.position.set(roomDef.center[0], 0, roomDef.center[2]);
    const [w, d] = roomDef.size;

    const floorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.16, d),
      new THREE.MeshStandardMaterial({
        color: roomDef.id === 'channels' || roomDef.id === 'logs' ? '#1e293b' : '#f8fafc',
        roughness: 0.65,
      })
    );
    floorMesh.position.y = 0.08;
    floorMesh.receiveShadow = true;
    root.add(floorMesh);

    // Viền phát sáng đánh dấu phòng đang chọn
    const borderMat = new THREE.MeshStandardMaterial({
      color: roomDef.accentHex,
      emissive: roomDef.accentHex,
      emissiveIntensity: 0.25,
    });
    const borderRing = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, 0.1, d + 0.22), borderMat);
    borderRing.position.y = 0.03;
    root.add(borderRing);

    // Tường hậu + tường kính bên
    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(w, 2.5, 0.18),
      new THREE.MeshStandardMaterial({
        color: roomDef.id === 'channels' || roomDef.id === 'logs' ? '#0f172a' : '#e2e8f0',
        roughness: 0.7,
      })
    );
    backWall.position.set(0, 1.25, -d / 2 + 0.09);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    root.add(backWall);

    const sideWallL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.8, d * 0.72), glassWallMat);
    sideWallL.position.set(-w / 2 + 0.06, 0.95, -d * 0.1);
    const sideWallR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.8, d * 0.72), glassWallMat);
    sideWallR.position.set(w / 2 - 0.06, 0.95, -d * 0.1);
    root.add(sideWallL, sideWallR);

    // Biển tên phòng gắn trên tường hậu
    const wallSign = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.72, 0.76, 0.1),
      new THREE.MeshStandardMaterial({
        map: createCanvasSignTexture(
          roomDef.shortName.toUpperCase(),
          roomDef.realLifeRole.slice(0, 46),
          '#0f172a',
          roomDef.accentHex
        ),
        roughness: 0.4,
      })
    );
    wallSign.position.set(0, 2.25, -d / 2 + 0.22);
    root.add(wallSign);

    const signAnchor = new THREE.Object3D();
    signAnchor.position.set(0, 3.1, 0);
    root.add(signAnchor);

    tagInteractive(root, { kind: 'room', id: roomDef.id }, clickableMeshes);
    worldGroup.add(root);

    rooms[roomDef.id] = {
      id: roomDef.id,
      root,
      floorMesh,
      borderRing,
      borderMat,
      signAnchor,
    };
  });

  // === NỘI THẤT PHÒNG 1: XƯỞNG NỘI DUNG & CHỤP QUAY ===
  const studioRoot = rooms.studio.root;
  const deskMat = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.55 });
  const desk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 1.2), deskMat);
  desk.position.set(-1.6, 0.78, -1.6);
  desk.castShadow = true;
  studioRoot.add(desk);
  [-2.7, -0.5].forEach((lx) => {
    const leg = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.75, 1.0),
      new THREE.MeshStandardMaterial({ color: '#334155' })
    );
    leg.position.set(lx, 0.38, -1.6);
    studioRoot.add(leg);
  });

  // Màn hình kép trên bàn biên tập
  const monitorScreen = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.78, 0.06),
    new THREE.MeshStandardMaterial({
      map: createScreenTexture('AI 3 LỚP · ĐA KÊNH', '#4f46e5', [
        '#38bdf8',
        '#34d399',
        '#fbbf24',
      ]),
      emissive: '#312e81',
      emissiveIntensity: 0.25,
    })
  );
  monitorScreen.position.set(-1.6, 1.32, -1.9);
  studioRoot.add(monitorScreen);

  // Khối tinh thể AI lơ lửng trên bàn biên tập
  const studioHologram = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.32, 0),
    new THREE.MeshStandardMaterial({
      color: '#818cf8',
      emissive: '#6366f1',
      emissiveIntensity: 0.75,
      wireframe: true,
    })
  );
  studioHologram.position.set(-0.6, 1.45, -1.35);
  studioRoot.add(studioHologram);

  // Góc Studio chụp ảnh: Phông nền + Đèn Ring Light + Bàn sản phẩm + Chân máy ảnh
  const backdrop = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 2.0, 0.12),
    new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.9 })
  );
  backdrop.position.set(2.4, 1.05, -2.5);
  studioRoot.add(backdrop);

  const productPedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.5, 0.75, 20),
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 })
  );
  productPedestal.position.set(2.4, 0.42, -1.4);
  studioRoot.add(productPedestal);

  const productBottle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 0.42, 16),
    new THREE.MeshStandardMaterial({ color: '#14b8a6', roughness: 0.25, metalness: 0.2 })
  );
  productBottle.position.set(2.4, 1.0, -1.4);
  studioRoot.add(productBottle);

  const ringStand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 1.65, 8),
    new THREE.MeshStandardMaterial({ color: '#334155' })
  );
  ringStand.position.set(1.3, 0.85, -0.5);
  studioRoot.add(ringStand);

  const studioRingLight = new THREE.Mesh(
    new THREE.TorusGeometry(0.34, 0.05, 12, 28),
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#fef08a',
      emissiveIntensity: 0.95,
    })
  );
  studioRingLight.position.set(1.3, 1.72, -0.5);
  studioRingLight.rotation.y = 0.65;
  studioRoot.add(studioRingLight);

  addPottedTree(studioRoot, -3.7, 2.5, 0.85);

  // === NỘI THẤT PHÒNG 2: PHÒNG ĐIỀU PHỐI & LỊCH ĐĂNG ===
  const calRoot = rooms.calendar.root;
  const confTable = new THREE.Mesh(
    new THREE.CylinderGeometry(1.45, 1.45, 0.1, 28),
    new THREE.MeshStandardMaterial({ color: '#e0f2fe', roughness: 0.25, metalness: 0.15 })
  );
  confTable.position.set(0, 0.78, 0.4);
  confTable.castShadow = true;
  calRoot.add(confTable);
  const confBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.55, 0.72, 16),
    new THREE.MeshStandardMaterial({ color: '#334155' })
  );
  confBase.position.set(0, 0.36, 0.4);
  calRoot.add(confBase);

  // Bảng Lịch Khung Giờ Vàng 3D trên tường
  const schedBoardFrame = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 1.5, 0.14),
    new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.5 })
  );
  schedBoardFrame.position.set(0, 1.28, -3.45);
  calRoot.add(schedBoardFrame);

  const calendarTiles: THREE.Mesh[] = [];
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 6; col++) {
      const tileMat = new THREE.MeshStandardMaterial({
        color: '#334155',
        emissive: '#1e293b',
        emissiveIntensity: 0.3,
      });
      const tile = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.46, 0.08), tileMat);
      tile.position.set(-2.0 + col * 0.8, 1.52 - row * 0.54, -3.35);
      calRoot.add(tile);
      calendarTiles.push(tile);
    }
  }

  // Đồng hồ treo tường quay thực tế
  const clockFace = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 0.08, 24),
    new THREE.MeshStandardMaterial({ color: '#ffffff' })
  );
  clockFace.rotation.x = Math.PI / 2;
  clockFace.position.set(3.2, 2.0, -3.45);
  calRoot.add(clockFace);

  const calendarClockHands = new THREE.Group();
  calendarClockHands.position.set(3.2, 2.0, -3.38);
  const hand1 = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.28, 0.03),
    new THREE.MeshStandardMaterial({ color: '#0284c7' })
  );
  hand1.position.y = 0.12;
  calendarClockHands.add(hand1);
  calRoot.add(calendarClockHands);

  // === NỘI THẤT PHÒNG 3: TRẠM KẾT NỐI 6 KÊNH ===
  const chRoot = rooms.channels.root;
  const channelTowers = new Map<ChannelId, ChannelTowerRef>();

  CHANNEL_TOWER_CONFIG.forEach((cfg) => {
    const towerRoot = new THREE.Group();
    towerRoot.position.set(cfg.localOffset[0], 0.16, cfg.localOffset[1]);

    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.78, 0.55, 6),
      new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.5, roughness: 0.4 })
    );
    ped.position.y = 0.275;
    ped.castShadow = true;
    towerRoot.add(ped);

    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.16, 1.6, 10),
      new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.7 })
    );
    mast.position.y = 1.3;
    mast.castShadow = true;
    towerRoot.add(mast);

    const dishGroup = new THREE.Group();
    dishGroup.position.y = 2.05;
    const dish = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 0.28, 16, 1, true),
      new THREE.MeshStandardMaterial({
        color: cfg.colorHex,
        side: THREE.DoubleSide,
        metalness: 0.4,
      })
    );
    dish.rotation.x = Math.PI / 3;
    dishGroup.add(dish);
    towerRoot.add(dishGroup);

    const beaconMat = new THREE.MeshStandardMaterial({
      color: cfg.colorHex,
      emissive: cfg.colorHex,
      emissiveIntensity: 0.8,
    });
    const beaconMesh = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 16), beaconMat);
    beaconMesh.position.y = 2.38;
    towerRoot.add(beaconMesh);

    const haloMat = new THREE.MeshStandardMaterial({
      color: cfg.colorHex,
      emissive: cfg.colorHex,
      emissiveIntensity: 0.6,
      transparent: true,
      opacity: 0.7,
      side: THREE.DoubleSide,
    });
    const haloMesh = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.92, 24), haloMat);
    haloMesh.rotation.x = -Math.PI / 2;
    haloMesh.position.y = 0.04;
    towerRoot.add(haloMesh);

    const labelAnchor = new THREE.Object3D();
    labelAnchor.position.set(0, 2.75, 0);
    towerRoot.add(labelAnchor);

    tagInteractive(towerRoot, { kind: 'channel', id: cfg.channel }, clickableMeshes);
    chRoot.add(towerRoot);

    channelTowers.set(cfg.channel, {
      channel: cfg.channel,
      root: towerRoot,
      dishGroup,
      beaconMesh,
      beaconMat,
      haloMesh,
      haloMat,
      labelAnchor,
    });
  });

  // === NỘI THẤT PHÒNG 4: TRUNG TÂM GIÁM SÁT & NHẬT KÝ ===
  const logsRoot = rooms.logs.root;
  const socColors = ['#10b981', '#0ea5e9', '#f59e0b'];
  socColors.forEach((col, idx) => {
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 1.15, 0.1),
      new THREE.MeshStandardMaterial({
        map: createScreenTexture(`GIÁM SÁT LUỒNG ${idx + 1}`, col, [
          '#34d399',
          '#38bdf8',
          '#fbbf24',
        ]),
        emissive: '#0f172a',
        emissiveIntensity: 0.3,
      })
    );
    panel.position.set((idx - 1) * 2.0, 1.35, -3.1 + Math.abs(idx - 1) * 0.28);
    panel.rotation.y = (1 - idx) * 0.25;
    logsRoot.add(panel);
  });

  const logsRadar = new THREE.Group();
  logsRadar.position.set(3.1, 2.4, -2.5);
  const radarDish = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.16, 0.22),
    new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#d97706', emissiveIntensity: 0.5 })
  );
  logsRadar.add(radarDish);
  logsRoot.add(logsRadar);

  const logsAlertMat = new THREE.MeshStandardMaterial({
    color: '#10b981',
    emissive: '#10b981',
    emissiveIntensity: 0.8,
  });
  const logsAlertBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 18), logsAlertMat);
  logsAlertBeacon.position.set(-3.2, 2.2, -2.6);
  logsRoot.add(logsAlertBeacon);

  // === NỘI THẤT PHÒNG 5: VĂN PHÒNG ĐIỀU HÀNH & ĐỘI NGŨ ===
  const bilRoot = rooms.billing.root;
  const execDesk = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 0.78, 1.05),
    new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.5 })
  );
  execDesk.position.set(-1.8, 0.42, -1.6);
  execDesk.castShadow = true;
  bilRoot.add(execDesk);

  // Cột Cúp Gói Cước phát sáng
  const trophyPed = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.6, 0.85, 16),
    new THREE.MeshStandardMaterial({ color: '#1e293b' })
  );
  trophyPed.position.set(2.5, 0.45, -1.8);
  bilRoot.add(trophyPed);

  const billingTrophyMat = new THREE.MeshStandardMaterial({
    color: '#8b5cf6',
    emissive: '#7c3aed',
    emissiveIntensity: 0.65,
    metalness: 0.5,
    roughness: 0.25,
  });
  const billingTrophy = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.45, 0),
    billingTrophyMat
  );
  billingTrophy.position.set(2.5, 1.45, -1.8);
  bilRoot.add(billingTrophy);

  // Bàn họp thành viên cửa hàng (hiển thị nhân vật mini theo số thành viên thật)
  const teamTable = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.15, 0.1, 24),
    new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.35 })
  );
  teamTable.position.set(1.4, 0.76, 1.2);
  bilRoot.add(teamTable);

  const billingMembersGroup = new THREE.Group();
  billingMembersGroup.position.set(1.4, 0.16, 1.2);
  bilRoot.add(billingMembersGroup);

  // === TẠO 8 NHÂN VẬT 3D ===
  const characters = new Map<string, CharacterRig>();
  NHAN_VAT_3D.forEach((def) => {
    const rig = createCharacterRig(def, clickableMeshes);
    worldGroup.add(rig.root);
    characters.set(def.id, rig);
  });

  // === GIAO LIÊN DỮ LIỆU 3D (DI CHUYỂN GIỮA CÁC PHÒNG) ===
  const courierRoot = new THREE.Group();
  courierRoot.position.set(0, 0.2, 0);
  const courierBody = new THREE.Group();
  courierRoot.add(courierBody);

  const cBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.42, 0.36, 16),
    new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.5 })
  );
  cBase.position.y = 0.5;
  const cHead = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.32, 0.36),
    new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0284c7',
      emissiveIntensity: 0.5,
    })
  );
  cHead.position.y = 0.92;
  const parcel = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.24, 0.28),
    new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#f59e0b',
      emissiveIntensity: 0.65,
    })
  );
  parcel.position.set(0, 0.7, 0.34);
  courierBody.add(cBase, cHead, parcel);

  const thrusterRing = new THREE.Mesh(
    new THREE.RingGeometry(0.38, 0.54, 24),
    new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0ea5e9',
      emissiveIntensity: 0.9,
      side: THREE.DoubleSide,
    })
  );
  thrusterRing.rotation.x = -Math.PI / 2;
  thrusterRing.position.y = 0.1;
  courierRoot.add(thrusterRing);

  const cAnchor = new THREE.Object3D();
  cAnchor.position.set(0, 1.45, 0);
  courierRoot.add(cAnchor);
  worldGroup.add(courierRoot);

  return {
    worldGroup,
    rooms,
    characters,
    channelTowers,
    courier: {
      root: courierRoot,
      body: courierBody,
      thrusterRing,
      parcel,
      labelAnchor: cAnchor,
    },
    studioHologram,
    studioRingLight,
    calendarClockHands,
    calendarTiles,
    logsRadar,
    logsAlertBeacon,
    logsAlertMat,
    billingTrophy,
    billingTrophyMat,
    billingMembersGroup,
    conduitLines,
    lamps,
    clickableMeshes,
  };
}

export function syncWorldWithWorkspaceData(
  handle: CampusWorldHandle,
  workspace: Workspace,
  calendarJobs: CalendarPostJob[],
  activeSection: AppSection
) {
  // 1. Highlight phòng đang hoạt động
  ROOM_3D_LIST.forEach((r) => {
    const ref = handle.rooms[r.id];
    const active = r.id === activeSection;
    ref.borderMat.emissiveIntensity = active ? 0.95 : 0.18;
  });

  // 2. Đồng bộ 6 Cột Sóng Kênh theo trạng thái thực tế
  workspace.channels.forEach((conn) => {
    const tower = handle.channelTowers.get(conn.channel);
    if (!tower) return;
    if (conn.status === 'DISCONNECTED') {
      tower.beaconMat.color.set('#64748b');
      tower.beaconMat.emissive.set('#334155');
      tower.beaconMat.emissiveIntensity = 0.15;
      tower.haloMat.opacity = 0.15;
      tower.haloMat.color.set('#64748b');
    } else if (conn.status === 'TOKEN_EXPIRING') {
      tower.beaconMat.color.set('#f59e0b');
      tower.beaconMat.emissive.set('#f59e0b');
      tower.beaconMat.emissiveIntensity = 0.95;
      tower.haloMat.opacity = 0.85;
      tower.haloMat.color.set('#f59e0b');
    } else if (conn.status === 'SANDBOX') {
      tower.beaconMat.color.set('#38bdf8');
      tower.beaconMat.emissive.set('#0ea5e9');
      tower.beaconMat.emissiveIntensity = 0.85;
      tower.haloMat.opacity = 0.75;
      tower.haloMat.color.set('#38bdf8');
    } else {
      const cfg = CHANNEL_TOWER_CONFIG.find((c) => c.channel === conn.channel);
      const col = cfg?.colorHex ?? '#10b981';
      tower.beaconMat.color.set(col);
      tower.beaconMat.emissive.set(col);
      tower.beaconMat.emissiveIntensity = 1.1;
      tower.haloMat.opacity = 0.9;
      tower.haloMat.color.set('#10b981');
    }
  });

  // 3. Đồng bộ Bảng Lịch 3D theo các job thực tế
  const wsJobs = calendarJobs.filter((j) => j.workspaceId === workspace.id);
  handle.calendarTiles.forEach((tile, idx) => {
    const mat = tile.material as THREE.MeshStandardMaterial;
    const job = wsJobs[idx];
    if (!job) {
      mat.color.set('#334155');
      mat.emissive.set('#1e293b');
      mat.emissiveIntensity = 0.2;
    } else if (job.status === 'PUBLISHED') {
      mat.color.set('#10b981');
      mat.emissive.set('#059669');
      mat.emissiveIntensity = 0.75;
    } else if (job.status === 'PARTIAL_FAILED' || job.status === 'FAILED') {
      mat.color.set('#f43f5e');
      mat.emissive.set('#e11d48');
      mat.emissiveIntensity = 0.85;
    } else if (job.status === 'IN_REVIEW') {
      mat.color.set('#a855f7');
      mat.emissive.set('#9333ea');
      mat.emissiveIntensity = 0.75;
    } else {
      mat.color.set('#6366f1');
      mat.emissive.set('#4f46e5');
      mat.emissiveIntensity = 0.75;
    }
  });

  // 4. Đèn cảnh báo Trung Tâm Nhật Ký
  const hasErrors = wsJobs.some(
    (j) => j.status === 'PARTIAL_FAILED' || j.status === 'FAILED'
  );
  handle.logsAlertMat.color.set(hasErrors ? '#f43f5e' : '#10b981');
  handle.logsAlertMat.emissive.set(hasErrors ? '#e11d48' : '#10b981');

  // 5. Cúp Gói Cước & Số lượng thành viên thực tế trong Phòng Đội Ngũ
  const planColors: Record<Workspace['plan'], string> = {
    FREE: '#64748b',
    STARTER: '#0ea5e9',
    PRO: '#8b5cf6',
    BUSINESS: '#f59e0b',
  };
  handle.billingTrophyMat.color.set(planColors[workspace.plan]);
  handle.billingTrophyMat.emissive.set(planColors[workspace.plan]);

  while (handle.billingMembersGroup.children.length > 0) {
    const child = handle.billingMembersGroup.children[0]!;
    handle.billingMembersGroup.remove(child);
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      if (Array.isArray(child.material)) {
        child.material.forEach((m) => m.dispose());
      } else {
        child.material.dispose();
      }
    }
  }
  const memberCount = Math.min(8, Math.max(1, workspace.members.length));
  for (let i = 0; i < memberCount; i++) {
    const angle = (i / memberCount) * Math.PI * 2;
    const seat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, 0.55, 12),
      new THREE.MeshStandardMaterial({
        color: i === 0 ? '#4f46e5' : '#0ea5e9',
        roughness: 0.5,
      })
    );
    seat.position.set(Math.cos(angle) * 1.45, 0.32, Math.sin(angle) * 1.45);
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 12, 12),
      new THREE.MeshStandardMaterial({ color: '#f5cba7' })
    );
    head.position.set(Math.cos(angle) * 1.45, 0.74, Math.sin(angle) * 1.45);
    handle.billingMembersGroup.add(seat, head);
  }
}

export function disposeObjectTree(root: THREE.Object3D) {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat) continue;
        const std = mat as THREE.MeshStandardMaterial;
        std.map?.dispose();
        std.dispose();
      }
    }
  });
}

export function disposeCampusWorld(handle: CampusWorldHandle) {
  disposeObjectTree(handle.worldGroup);
}
