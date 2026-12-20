import * as THREE from 'three';

export interface ChibiCharacterSpec {
  shirtColor: number;
  apronColor?: number;
  pantsColor: number;
  skinColor?: number;
  hairColor?: number;
  hat?: 'cap' | 'chef' | 'nonla' | 'bun' | 'vip' | 'none';
  scale?: number;
}

export interface AnimatedChibi {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  headGroup: THREE.Group;
  carryBag: THREE.Group;
}

function makeToonMat(color: number, roughness = 0.72): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness: 0.04,
  });
}

/** Tạo nhân vật 3D Chibi bo tròn phong cách casual tycoon */
export function createChibiCharacter(spec: ChibiCharacterSpec): AnimatedChibi {
  const group = new THREE.Group();
  const skin = spec.skinColor ?? 0xffdbbd;
  const hair = spec.hairColor ?? 0x3b2417;

  // Bóng tròn mềm dưới chân
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 18),
    new THREE.MeshBasicMaterial({
      color: 0x2b1d12,
      transparent: true,
      opacity: 0.24,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);

  // Chân trái & phải
  const legGeo = new THREE.CapsuleGeometry(0.11, 0.18, 6, 10);
  const pantsMat = makeToonMat(spec.pantsColor);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(-0.14, 0.22, 0);
  leftLeg.castShadow = true;
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(0.14, 0.22, 0);
  rightLeg.castShadow = true;
  group.add(rightLeg);

  // Thân áo
  const torso = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.28, 0.24, 8, 14),
    makeToonMat(spec.shirtColor),
  );
  torso.position.y = 0.64;
  torso.castShadow = true;
  group.add(torso);

  // Tạp dề (nếu có)
  if (spec.apronColor !== undefined) {
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.36, 0.1),
      makeToonMat(spec.apronColor),
    );
    apron.position.set(0, 0.57, 0.23);
    group.add(apron);
  }

  // Tay trái & phải
  const armGeo = new THREE.CapsuleGeometry(0.09, 0.22, 6, 10);
  const armMat = makeToonMat(skin);
  const leftArm = new THREE.Mesh(armGeo, armMat);
  leftArm.position.set(-0.36, 0.66, 0);
  leftArm.rotation.z = 0.2;
  leftArm.castShadow = true;
  group.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, armMat);
  rightArm.position.set(0.36, 0.66, 0);
  rightArm.rotation.z = -0.2;
  rightArm.castShadow = true;
  group.add(rightArm);

  // Túi nguyên liệu bánh mì cầm trên tay (bật khi đi chợ về)
  const carryBag = new THREE.Group();
  const bagBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.32, 0.24),
    makeToonMat(0xd49a6a),
  );
  const baguetteTip = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.07, 0.22, 6, 8),
    makeToonMat(0xe59a38),
  );
  baguetteTip.position.set(0.06, 0.2, 0);
  baguetteTip.rotation.z = -0.3;
  carryBag.add(bagBody, baguetteTip);
  carryBag.position.set(0, 0.66, 0.42);
  carryBag.visible = false;
  group.add(carryBag);

  // Đầu chibi to dễ thương
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.18;

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.38, 18, 16),
    makeToonMat(skin),
  );
  head.castShadow = true;
  headGroup.add(head);

  // Tóc mái ôm đầu
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.395, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
    makeToonMat(hair),
  );
  hairCap.rotation.x = -0.18;
  hairCap.position.y = 0.03;
  headGroup.add(hairCap);

  // Đôi mắt long lanh + má hồng
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x24150e });
  const cheekMat = new THREE.MeshBasicMaterial({
    color: 0xff8a80,
    transparent: true,
    opacity: 0.65,
  });

  [-0.13, 0.13].forEach((xPos) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), eyeMat);
    eye.position.set(xPos, -0.02, 0.345);
    headGroup.add(eye);

    const cheek = new THREE.Mesh(new THREE.CircleGeometry(0.06, 10), cheekMat);
    cheek.position.set(xPos * 1.65, -0.09, 0.34);
    headGroup.add(cheek);
  });

  // Phụ kiện mũ / tóc theo nhân vật
  if (spec.hat === 'cap') {
    const capTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.41, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.48),
      makeToonMat(0xf5e6c8),
    );
    capTop.position.y = 0.08;
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.36, 0.05, 16, 1, false, -0.9, 1.8),
      makeToonMat(0xe7d2ad),
    );
    brim.position.set(0, 0.14, 0.18);
    headGroup.add(capTop, brim);
  } else if (spec.hat === 'chef') {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.31, 0.33, 0.18, 14),
      makeToonMat(0xffffff),
    );
    band.position.y = 0.32;
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(0.35, 14, 12),
      makeToonMat(0xffffff),
    );
    puff.scale.set(1.1, 0.78, 1.1);
    puff.position.y = 0.52;
    headGroup.add(band, puff);
  } else if (spec.hat === 'nonla') {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.56, 0.34, 18),
      makeToonMat(0xe8c982),
    );
    cone.position.y = 0.42;
    headGroup.add(cone);
  } else if (spec.hat === 'bun') {
    const bun = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 12, 12),
      makeToonMat(hair),
    );
    bun.position.set(0, 0.4, -0.06);
    headGroup.add(bun);
  } else if (spec.hat === 'vip') {
    const glasses = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.12, 0.08),
      makeToonMat(0x1f1726, 0.25),
    );
    glasses.position.set(0, -0.01, 0.36);
    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.14, 0.16, 6),
      makeToonMat(0xfbbf24, 0.3),
    );
    crown.position.y = 0.43;
    headGroup.add(glasses, crown);
  }

  group.add(headGroup);

  if (spec.scale) {
    group.scale.setScalar(spec.scale);
  }

  return { group, leftLeg, rightLeg, leftArm, rightArm, headGroup, carryBag };
}

/** Tạo Xe Bánh Mì 3D trung tâm có tủ kính + ổ bánh mì hiển thị động theo tồn kho */
export function createBanhMiCart(): {
  group: THREE.Group;
  baguettes: THREE.Mesh[];
  lanternMat: THREE.MeshStandardMaterial;
  openSign: THREE.Mesh;
} {
  const group = new THREE.Group();

  // Khung gỗ xe đẩy
  const woodMat = makeToonMat(0xb8743b, 0.78);
  const darkWoodMat = makeToonMat(0x7c4a21, 0.82);

  const baseBody = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.05, 1.3), woodMat);
  baseBody.position.y = 0.72;
  baseBody.castShadow = true;
  baseBody.receiveShadow = true;
  group.add(baseBody);

  // Viền trang trí cam ấm
  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(2.42, 0.14, 1.42),
    makeToonMat(0xe59a38),
  );
  trim.position.y = 1.24;
  group.add(trim);

  // 4 bánh xe
  const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.16, 14);
  const wheelMat = makeToonMat(0x2f2520, 0.6);
  [
    [-0.9, -0.58],
    [0.9, -0.58],
    [-0.9, 0.58],
    [0.9, 0.58],
  ].forEach(([wx, wz]) => {
    const wheel = new THREE.Mesh(wheelGeo, wheelMat);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(wx, 0.24, wz);
    wheel.castShadow = true;
    group.add(wheel);
  });

  // 4 cột đỡ mái che
  [
    [-1.08, -0.58],
    [1.08, -0.58],
    [-1.08, 0.58],
    [1.08, 0.58],
  ].forEach(([px, pz]) => {
    const pillar = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 1.45, 0.12),
      darkWoodMat,
    );
    pillar.position.set(px, 1.98, pz);
    pillar.castShadow = true;
    group.add(pillar);
  });

  // Tủ kính trong suốt
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xe6f7ff,
    transparent: true,
    opacity: 0.34,
    roughness: 0.15,
    metalness: 0.1,
  });
  const glassCase = new THREE.Mesh(new THREE.BoxGeometry(2.12, 1.12, 1.12), glassMat);
  glassCase.position.y = 1.84;
  group.add(glassCase);

  // Kệ giữa tủ kính
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.06, 1.0), woodMat);
  shelf.position.y = 1.82;
  group.add(shelf);

  // 12 ổ bánh mì vàng giòn xếp 2 tầng (bật/tắt động theo tồn kho thật!)
  const baguetteGeo = new THREE.CapsuleGeometry(0.11, 0.36, 6, 10);
  const baguetteMat = makeToonMat(0xe59632, 0.62);
  const baguettes: THREE.Mesh[] = [];
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 6; col++) {
      const loaf = new THREE.Mesh(baguetteGeo, baguetteMat);
      loaf.rotation.z = Math.PI / 2;
      loaf.rotation.y = 0.35;
      loaf.position.set(-0.72 + col * 0.29, 1.42 + row * 0.54, 0.12);
      loaf.castShadow = true;
      loaf.visible = false;
      group.add(loaf);
      baguettes.push(loaf);
    }
  }

  // Mái che sọc ấm áp
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(1.95, 0.62, 4),
    makeToonMat(0xc85a1e),
  );
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.18, 1, 0.78);
  roof.position.y = 2.95;
  roof.castShadow = true;
  group.add(roof);

  // Biểu tượng ổ bánh mì khổng lồ dễ thương trên nóc xe (style ảnh 1!)
  const giantLoaf = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.32, 0.78, 8, 14),
    makeToonMat(0xf0a63a, 0.52),
  );
  giantLoaf.rotation.z = Math.PI / 2;
  giantLoaf.position.set(0, 3.45, 0);
  giantLoaf.castShadow = true;
  group.add(giantLoaf);

  // Đèn lồng treo bên hông (phát sáng khi mở bán)
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    emissive: 0xff9f1c,
    emissiveIntensity: 0.35,
    roughness: 0.4,
  });
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), lanternMat);
  lantern.scale.set(0.85, 1.25, 0.85);
  lantern.position.set(1.36, 2.38, 0.3);
  group.add(lantern);

  // Biển nhỏ treo trước quầy
  const openSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.28, 0.06),
    makeToonMat(0x257347),
  );
  openSign.position.set(0, 0.88, 0.68);
  group.add(openSign);

  // 2 ghế nhựa nhỏ vỉa hè cạnh xe
  const stoolMat = makeToonMat(0xd9483b);
  [
    [-1.7, 0.85],
    [-1.4, 1.38],
  ].forEach(([sx, sz]) => {
    const stool = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, 0.38), stoolMat);
    stool.position.set(sx, 0.17, sz);
    stool.castShadow = true;
    group.add(stool);
  });

  return { group, baguettes, lanternMat, openSign };
}

/** Tạo Nhà Mẹ (nhà phố vàng ấm áp kiểu Việt Nam) */
export function createMomHouse(): THREE.Group {
  const group = new THREE.Group();

  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 3.1, 3.6),
    makeToonMat(0xfbe3a4),
  );
  wall.position.y = 1.55;
  wall.castShadow = true;
  wall.receiveShadow = true;
  group.add(wall);

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(3.4, 1.5, 4),
    makeToonMat(0xc8553d),
  );
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.06, 1, 0.94);
  roof.position.y = 3.82;
  roof.castShadow = true;
  group.add(roof);

  // Cửa gỗ & 2 cửa sổ xanh lá kiểu phố cổ
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 1.65, 0.14),
    makeToonMat(0x7c4a21),
  );
  door.position.set(0, 0.85, 1.82);
  group.add(door);

  const shutterMat = makeToonMat(0x2d7a4d);
  [-1.25, 1.25].forEach((wx) => {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.88, 0.12), shutterMat);
    win.position.set(wx, 1.75, 1.82);
    group.add(win);
  });

  // Bậc thềm & chậu hoa hồng
  const porch = new THREE.Mesh(
    new THREE.BoxGeometry(4.6, 0.24, 1.1),
    makeToonMat(0xe5d3b3),
  );
  porch.position.set(0, 0.12, 2.25);
  porch.receiveShadow = true;
  group.add(porch);

  const bush = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 12, 10),
    makeToonMat(0xf472b6),
  );
  bush.position.set(-1.95, 0.55, 2.2);
  group.add(bush);

  return group;
}

/** Tạo Lò Bánh Mì Bác Tư với biểu tượng bánh mì khổng lồ trên mái & ống khói */
export function createBakeryShop(): {
  group: THREE.Group;
  smokePuffs: THREE.Mesh[];
} {
  const group = new THREE.Group();

  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 3.0, 3.6),
    makeToonMat(0xfff1d6),
  );
  wall.position.y = 1.5;
  wall.castShadow = true;
  wall.receiveShadow = true;
  group.add(wall);

  // Mái bằng + viền cam rực rỡ
  const roofTrim = new THREE.Mesh(
    new THREE.BoxGeometry(5.55, 0.36, 3.95),
    makeToonMat(0xd96b27),
  );
  roofTrim.position.y = 3.12;
  roofTrim.castShadow = true;
  group.add(roofTrim);

  // Mái hiên sọc trước tiệm
  for (let i = 0; i < 5; i++) {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.14, 1.15),
      makeToonMat(i % 2 === 0 ? 0xe86f2c : 0xfff8eb),
    );
    stripe.position.set(-1.84 + i * 0.92, 2.25, 2.2);
    stripe.rotation.x = 0.28;
    stripe.castShadow = true;
    group.add(stripe);
  }

  // Biểu tượng ổ bánh mì khổng lồ trên nóc Lò Bánh (điểm nhấn giống Ảnh 1!)
  const roofSign = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.58, 1.55, 10, 16),
    makeToonMat(0xea9834, 0.55),
  );
  roofSign.rotation.z = Math.PI / 2;
  roofSign.position.set(0, 3.85, 0.2);
  roofSign.castShadow = true;
  group.add(roofSign);

  // Khung cửa sổ kính ấm tỏa sáng lò nướng
  const ovenWin = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 1.25, 0.14),
    new THREE.MeshStandardMaterial({
      color: 0xffcf70,
      emissive: 0xff9f1c,
      emissiveIntensity: 0.45,
    }),
  );
  ovenWin.position.set(-0.7, 1.25, 1.8);
  group.add(ovenWin);

  const door = new THREE.Mesh(
    new THREE.BoxGeometry(1.0, 1.8, 0.14),
    makeToonMat(0x8a4d22),
  );
  door.position.set(1.65, 0.9, 1.8);
  group.add(door);

  // Ống khói gạch + 4 đám khói bay lên
  const chimney = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 1.2, 0.68),
    makeToonMat(0xa64b2a),
  );
  chimney.position.set(1.8, 3.8, -0.8);
  chimney.castShadow = true;
  group.add(chimney);

  const smokePuffs: THREE.Mesh[] = [];
  const smokeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.78,
  });
  for (let i = 0; i < 4; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), smokeMat);
    puff.position.set(1.8, 4.6 + i * 0.55, -0.8);
    group.add(puff);
    smokePuffs.push(puff);
  }

  return { group, smokePuffs };
}

/** Tạo Nhà Cô Chủ Góc Hẻm */
export function createLandladyHouse(): THREE.Group {
  const group = new THREE.Group();

  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 3.2, 3.6),
    makeToonMat(0xd5f2e3),
  );
  wall.position.y = 1.6;
  wall.castShadow = true;
  wall.receiveShadow = true;
  group.add(wall);

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(4.6, 0.42, 4.0),
    makeToonMat(0x287d56),
  );
  roof.position.y = 3.35;
  roof.castShadow = true;
  group.add(roof);

  // Ban công nhỏ xinh
  const balcony = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.52, 0.72),
    makeToonMat(0xffffff),
  );
  balcony.position.set(0, 2.35, 2.05);
  group.add(balcony);

  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.96, 1.65, 0.14),
    makeToonMat(0x2d6a4f),
  );
  door.position.set(0, 0.85, 1.82);
  group.add(door);

  return group;
}

/** Tạo Tòa nhà Văn Phòng / Cổng Trường (khu vực sinh khách hàng) */
export function createOfficeCorner(): THREE.Group {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(4.6, 4.4, 4.0),
    makeToonMat(0xdbeafe),
  );
  body.position.y = 2.2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const topTrim = new THREE.Mesh(
    new THREE.BoxGeometry(4.9, 0.35, 4.3),
    makeToonMat(0x3b82f6),
  );
  topTrim.position.y = 4.5;
  group.add(topTrim);

  // Lưới cửa kính văn phòng
  const glassMat = makeToonMat(0x60a5fa, 0.2);
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.1), glassMat);
      pane.position.set(-1.35 + col * 1.35, 1.7 + row * 1.35, -2.02);
      group.add(pane);
    }
  }
  return group;
}

/** Tạo cây xanh chibi bo tròn */
export function createCuteTree(scale = 1): THREE.Group {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.26, 1.2, 10),
    makeToonMat(0x8c5830),
  );
  trunk.position.y = 0.6;
  trunk.castShadow = true;
  tree.add(trunk);

  const leafMat1 = makeToonMat(0x52b74a);
  const leafMat2 = makeToonMat(0x74cc46);

  const c1 = new THREE.Mesh(new THREE.SphereGeometry(0.92, 14, 12), leafMat1);
  c1.position.y = 1.65;
  c1.castShadow = true;
  const c2 = new THREE.Mesh(new THREE.SphereGeometry(0.68, 12, 10), leafMat2);
  c2.position.set(0.45, 2.05, 0.2);
  const c3 = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10), leafMat2);
  c3.position.set(-0.42, 1.95, -0.2);

  tree.add(c1, c2, c3);
  tree.scale.setScalar(scale);
  return tree;
}

/** Tạo đảo khối 3D khu phố: bãi cỏ xanh tươi, đường đá, vạch sang đường, cây cối */
export function createNeighborhoodIsland(): {
  group: THREE.Group;
  groundWalkableMesh: THREE.Mesh;
} {
  const group = new THREE.Group();

  // Lớp đất dày dưới đảo tạo cảm giác mô hình khối 3D nổi
  const earthBase = new THREE.Mesh(
    new THREE.BoxGeometry(28.5, 2.2, 26.5),
    makeToonMat(0xa46b39, 0.9),
  );
  earthBase.position.y = -1.25;
  group.add(earthBase);

  // Thảm cỏ xanh mướt phong cách Ảnh 1
  const grass = new THREE.Mesh(
    new THREE.BoxGeometry(29.0, 0.32, 27.0),
    makeToonMat(0x8cd147, 0.85),
  );
  grass.position.y = -0.16;
  grass.receiveShadow = true;
  group.add(grass);

  // Con đường lát đá chính chạy ngang + ngã tư trước Lò Bánh & Xe Bánh Mì
  const roadMat = makeToonMat(0xd6d1c4, 0.88);
  const curbMat = makeToonMat(0xf5ead2, 0.85);

  const mainRoad = new THREE.Mesh(new THREE.BoxGeometry(28.6, 0.08, 4.4), roadMat);
  mainRoad.position.set(0, 0.04, 3.8);
  mainRoad.receiveShadow = true;
  group.add(mainRoad);

  const northRoad = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.08, 11.4), roadMat);
  northRoad.position.set(-0.2, 0.04, -1.6);
  northRoad.receiveShadow = true;
  group.add(northRoad);

  // Vỉa hè gạch sáng quanh Xe Bánh Mì & 3 ngôi nhà
  const plaza = new THREE.Mesh(new THREE.BoxGeometry(22.5, 0.06, 8.8), curbMat);
  plaza.position.set(0, 0.03, -0.8);
  plaza.receiveShadow = true;
  group.add(plaza);

  // Vạch kẻ sang đường trắng nổi bật
  const stripeMat = makeToonMat(0xfffdf7);
  for (let i = 0; i < 4; i++) {
    const zStripe = 2.4 + i * 0.9;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.09, 0.42), stripeMat);
    stripe.position.set(-4.6, 0.045, zStripe);
    group.add(stripe);

    const stripe2 = stripe.clone();
    stripe2.position.x = 4.6;
    group.add(stripe2);
  }

  // Hàng cây chibi & bụi cỏ xung quanh làm khu phố rực rỡ
  const treePositions: [number, number, number][] = [
    [-12.2, -9.2, 1.15],
    [-8.6, -9.5, 0.92],
    [5.8, -9.2, 1.1],
    [11.8, -8.5, 1.05],
    [-12.4, 1.6, 0.95],
    [-11.8, 8.6, 1.2],
    [-6.2, 8.8, 0.95],
    [2.8, 8.6, 1.05],
    [12.4, 1.4, 0.92],
  ];

  treePositions.forEach(([tx, tz, sc]) => {
    const t = createCuteTree(sc);
    t.position.set(tx, 0, tz);
    group.add(t);
  });

  // Đèn đường cổ điển góc ngã tư + dây cờ tam giác lễ hội nhỏ xinh
  [-3.2, 3.2].forEach((lx) => {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.09, 2.7, 8),
      makeToonMat(0x475569),
    );
    pole.position.set(lx, 1.35, 1.7);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 10, 10),
      new THREE.MeshStandardMaterial({
        color: 0xfff3b0,
        emissive: 0xffd166,
        emissiveIntensity: 0.5,
      }),
    );
    bulb.position.set(lx, 2.78, 1.7);
    group.add(pole, bulb);
  });

  // Dây cờ tam giác đầy màu sắc căng giữa 2 cột đèn
  const flagColors = [0xf59e0b, 0xef4444, 0x22c55e, 0x3b82f6, 0xfbbf24, 0xf97316, 0xec4899];
  for (let i = 0; i < 7; i++) {
    const t = (i + 1) / 8;
    const fx = -3.2 + t * 6.4;
    const sag = Math.sin(t * Math.PI) * 0.35;
    const flag = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.34, 3),
      makeToonMat(flagColors[i % flagColors.length]),
    );
    flag.rotation.x = Math.PI;
    flag.position.set(fx, 2.6 - sag, 1.7);
    group.add(flag);
  }

  return { group, groundWalkableMesh: grass };
}

/** Tạo những đám mây 3D bông xốp trôi nhẹ trên nền trời */
export function createSkyClouds(): THREE.Group[] {
  const clouds: THREE.Group[] = [];
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    transparent: true,
    opacity: 0.92,
  });

  const positions: [number, number, number, number][] = [
    [-11, 8.8, -14, 1.1],
    [4, 9.6, -16, 1.35],
    [13, 8.2, -12, 0.95],
  ];

  positions.forEach(([cx, cy, cz, sc]) => {
    const cloud = new THREE.Group();
    const p1 = new THREE.Mesh(new THREE.SphereGeometry(1.05, 12, 10), mat);
    const p2 = new THREE.Mesh(new THREE.SphereGeometry(0.82, 12, 10), mat);
    p2.position.set(0.95, -0.1, 0.1);
    const p3 = new THREE.Mesh(new THREE.SphereGeometry(0.75, 12, 10), mat);
    p3.position.set(-0.9, -0.15, -0.05);
    cloud.add(p1, p2, p3);
    cloud.position.set(cx, cy, cz);
    cloud.scale.setScalar(sc);
    clouds.push(cloud);
  });

  return clouds;
}

/** Tạo vòng tròn sáng tương tác dưới mặt đất */
export function createInteractionRing(color: number, radius: number): THREE.Mesh {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(radius - 0.16, radius, 32),
    new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.09;
  return ring;
}

/** Tạo mũi tên dẫn đường 3D xoay quanh chân nhân vật chỉ về nhiệm vụ hiện tại */
export function createWayfinderArrow(): THREE.Group {
  const group = new THREE.Group();
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.56, 8),
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.45,
      roughness: 0.3,
    }),
  );
  cone.rotation.x = Math.PI / 2;
  cone.position.z = 1.05;
  group.add(cone);
  group.position.y = 0.28;
  return group;
}
