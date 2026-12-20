import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  type MutableRefObject,
} from 'react';
import * as THREE from 'three';
import { soundFX } from '../utils/sound';
import {
  createBakeryShop,
  createBanhMiCart,
  createChibiCharacter,
  createInteractionRing,
  createLandladyHouse,
  createMomHouse,
  createNeighborhoodIsland,
  createOfficeCorner,
  createSkyClouds,
  createWayfinderArrow,
  type AnimatedChibi,
  type ChibiCharacterSpec,
} from './meshBuilders';
import {
  BUILDING_COLLIDERS,
  STATIONS,
  WORLD_BOUNDS,
  type StationId,
} from './worldData';

export interface BanhMiWorldHandle {
  walkToStation: (stationId: StationId) => void;
  spawnFloatingPop: (
    stationId: StationId,
    text: string,
    variant: 'coin' | 'stock' | 'expense',
  ) => void;
  playSalesRush: (
    totalSold: number,
    unitPrice: number,
    onDone: () => void,
  ) => void;
  cycleCameraPreset: () => void;
}

interface BanhMiWorld3DProps {
  inventoryUnits: number;
  questTarget: StationId | null;
  weatherId: 'sunny' | 'breezy' | 'cloudy' | 'rainy';
  isCartOpen: boolean;
  carryingBag: boolean;
  joystickRef: MutableRefObject<{ x: number; y: number }>;
  onNearbyStationChange: (stationId: StationId | null) => void;
  onStationClick: (stationId: StationId) => void;
}

interface ActiveCustomer {
  chibi: AnimatedChibi;
  phase: 'approach' | 'buying' | 'leaving';
  queueSlot: number;
  timer: number;
  exitX: number;
  priceText: string;
  paid: boolean;
}

interface AmbientWalker {
  chibi: AnimatedChibi;
  dir: 1 | -1;
  speed: number;
  zLane: number;
}

interface FloatingPopInternal {
  id: number;
  worldPos: THREE.Vector3;
  text: string;
  variant: 'coin' | 'stock' | 'expense';
  age: number;
  duration: number;
  el: HTMLDivElement;
}

function isBlocked(x: number, z: number): boolean {
  if (
    x < WORLD_BOUNDS.minX ||
    x > WORLD_BOUNDS.maxX ||
    z < WORLD_BOUNDS.minZ ||
    z > WORLD_BOUNDS.maxZ
  ) {
    return true;
  }
  const margin = 0.42;
  for (const box of BUILDING_COLLIDERS) {
    if (
      x > box.minX - margin &&
      x < box.maxX + margin &&
      z > box.minZ - margin &&
      z < box.maxZ + margin
    ) {
      return true;
    }
  }
  return false;
}

export const BanhMiWorld3D = forwardRef<BanhMiWorldHandle, BanhMiWorld3DProps>(
  function BanhMiWorld3D(
    {
      inventoryUnits,
      questTarget,
      weatherId,
      isCartOpen,
      carryingBag,
      joystickRef,
      onNearbyStationChange,
      onStationClick,
    },
    ref,
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const overlayRef = useRef<HTMLDivElement | null>(null);

    // Refs synced with latest React props so RAF loop stays 60fps with zero re-mounts
    const propsRef = useRef({
      inventoryUnits,
      questTarget,
      weatherId,
      isCartOpen,
      carryingBag,
      onNearbyStationChange,
      onStationClick,
    });
    useEffect(() => {
      propsRef.current = {
        inventoryUnits,
        questTarget,
        weatherId,
        isCartOpen,
        carryingBag,
        onNearbyStationChange,
        onStationClick,
      };
    }, [
      inventoryUnits,
      questTarget,
      weatherId,
      isCartOpen,
      carryingBag,
      onNearbyStationChange,
      onStationClick,
    ]);

    // Imperative controller refs populated when Three.js mounts
    const controllerRef = useRef<{
      walkToStation: (id: StationId) => void;
      spawnFloatingPop: (
        stationId: StationId,
        text: string,
        variant: 'coin' | 'stock' | 'expense',
      ) => void;
      playSalesRush: (
        totalSold: number,
        unitPrice: number,
        onDone: () => void,
      ) => void;
      cycleCameraPreset: () => void;
    } | null>(null);

    useImperativeHandle(ref, () => ({
      walkToStation: (id) => controllerRef.current?.walkToStation(id),
      spawnFloatingPop: (stationId, text, variant) =>
        controllerRef.current?.spawnFloatingPop(stationId, text, variant),
      playSalesRush: (totalSold, unitPrice, onDone) =>
        controllerRef.current?.playSalesRush(totalSold, unitPrice, onDone),
      cycleCameraPreset: () => controllerRef.current?.cycleCameraPreset(),
    }));

    useEffect(() => {
      const container = mountRef.current;
      const overlay = overlayRef.current;
      if (!container || !overlay) return;

      // ==================== SCENE, CAMERA, RENDERER ====================
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0xc8ecff);
      scene.fog = new THREE.Fog(0xc8ecff, 34, 62);

      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;
      const initialAspect = width / height;

      const camera = new THREE.PerspectiveCamera(
        initialAspect < 0.85 ? 54 : 40,
        initialAspect,
        0.1,
        100,
      );
      const cameraPresets = [
        new THREE.Vector3(0, 14.4, 16.0), // Isometric cân đối thấy rõ cả 4 khu
        new THREE.Vector3(7.2, 14.8, 14.2), // Góc nghiêng 3/4 kiểu Food Street
        new THREE.Vector3(0, 19.5, 19.5), // Toàn cảnh cả đảo khu phố 3D
      ];
      let cameraPresetIndex = 0;
      const currentCamOffset = cameraPresets[0].clone();

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      container.appendChild(renderer.domElement);

      // ==================== LIGHTING ====================
      const hemiLight = new THREE.HemisphereLight(0xfffdf5, 0x7ab859, 0.95);
      scene.add(hemiLight);

      const sunLight = new THREE.DirectionalLight(0xfff3d6, 1.35);
      sunLight.position.set(14, 24, 16);
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.width = 1024;
      sunLight.shadow.mapSize.height = 1024;
      sunLight.shadow.camera.near = 2;
      sunLight.shadow.camera.far = 60;
      const d = 18;
      sunLight.shadow.camera.left = -d;
      sunLight.shadow.camera.right = d;
      sunLight.shadow.camera.top = d;
      sunLight.shadow.camera.bottom = -d;
      sunLight.shadow.bias = -0.001;
      scene.add(sunLight);

      // ==================== BUILD 3D NEIGHBORHOOD ====================
      const { group: islandGroup, groundWalkableMesh } = createNeighborhoodIsland();
      scene.add(islandGroup);

      const skyClouds = createSkyClouds();
      skyClouds.forEach((c) => scene.add(c));

      // Xe Bánh Mì (trung tâm)
      const cartObj = createBanhMiCart();
      cartObj.group.position.set(STATIONS.cart.x, 0, STATIONS.cart.z);
      scene.add(cartObj.group);

      // Nhà Mẹ (phía Tây) + NPC Mẹ
      const momHouse = createMomHouse();
      momHouse.position.set(STATIONS.mom.x, 0, STATIONS.mom.z);
      scene.add(momHouse);
      const momNpc = createChibiCharacter({
        shirtColor: 0xf9a896,
        pantsColor: 0x5c4033,
        hat: 'bun',
      });
      momNpc.group.position.set(STATIONS.mom.x + 1.5, 0, STATIONS.mom.z + 2.3);
      momNpc.group.rotation.y = 0.55;
      scene.add(momNpc.group);

      // Lò Bánh Bác Tư (phía Bắc) + NPC Bác Tư
      const bakeryObj = createBakeryShop();
      bakeryObj.group.position.set(STATIONS.baker.x, 0, STATIONS.baker.z);
      scene.add(bakeryObj.group);
      const bakerNpc = createChibiCharacter({
        shirtColor: 0xffffff,
        apronColor: 0xd97724,
        pantsColor: 0x475569,
        hat: 'chef',
      });
      bakerNpc.group.position.set(STATIONS.baker.x + 0.2, 0, STATIONS.baker.z + 2.35);
      scene.add(bakerNpc.group);

      // Nhà Cô Chủ Góc Hẻm (phía Đông) + NPC Cô Chủ Hẻm
      const landladyHouse = createLandladyHouse();
      landladyHouse.position.set(STATIONS.landlady.x, 0, STATIONS.landlady.z);
      scene.add(landladyHouse);
      const landladyNpc = createChibiCharacter({
        shirtColor: 0x34d399,
        pantsColor: 0x1f2937,
        hat: 'bun',
      });
      landladyNpc.group.position.set(
        STATIONS.landlady.x - 1.4,
        0,
        STATIONS.landlady.z + 2.3,
      );
      landladyNpc.group.rotation.y = -0.55;
      scene.add(landladyNpc.group);

      // Tòa nhà Văn Phòng (góc Đông Nam — điểm đi ra của khách)
      const officeCorner = createOfficeCorner();
      officeCorner.position.set(8.8, 0, 6.8);
      scene.add(officeCorner);

      // Vòng tròn sáng tương tác quanh 4 địa điểm
      const rings: Record<StationId, THREE.Mesh> = {
        cart: createInteractionRing(STATIONS.cart.accentColor, 1.45),
        mom: createInteractionRing(STATIONS.mom.accentColor, 1.35),
        baker: createInteractionRing(STATIONS.baker.accentColor, 1.4),
        landlady: createInteractionRing(STATIONS.landlady.accentColor, 1.35),
      };
      (Object.keys(STATIONS) as StationId[]).forEach((id) => {
        const st = STATIONS[id];
        rings[id].position.set(st.standX, 0.09, st.standZ);
        scene.add(rings[id]);
      });

      // Vòng click-to-move mục tiêu trên mặt đất
      const targetDot = createInteractionRing(0xf59e0b, 0.55);
      targetDot.visible = false;
      scene.add(targetDot);

      // ==================== PLAYER CHARACTER ====================
      const player = createChibiCharacter({
        shirtColor: 0xfff8eb,
        apronColor: 0xea6d20,
        pantsColor: 0x3b4d6b,
        hat: 'cap',
        scale: 1.08,
      });
      player.group.position.set(STATIONS.cart.standX, 0, STATIONS.cart.standZ + 0.6);
      scene.add(player.group);

      // Mũi tên dẫn đường 3D xoay quanh nhân vật
      const wayfinder = createWayfinderArrow();
      scene.add(wayfinder);

      // ==================== AMBIENT PEDESTRIANS ====================
      const ambientWalkers: AmbientWalker[] = [
        {
          chibi: createChibiCharacter({
            shirtColor: 0xef4444,
            pantsColor: 0x1e293b,
            hat: 'nonla',
            scale: 0.96,
          }),
          dir: 1,
          speed: 1.55,
          zLane: 5.0,
        },
        {
          chibi: createChibiCharacter({
            shirtColor: 0x3b82f6,
            pantsColor: 0x334155,
            hat: 'none',
            scale: 0.98,
          }),
          dir: -1,
          speed: 1.8,
          zLane: 3.1,
        },
        {
          chibi: createChibiCharacter({
            shirtColor: 0xc084fc,
            pantsColor: 0x312e81,
            hat: 'vip',
            scale: 0.96,
          }),
          dir: 1,
          speed: 1.4,
          zLane: 4.2,
        },
      ];
      ambientWalkers[0].chibi.group.position.set(-10, 0, 5.0);
      ambientWalkers[1].chibi.group.position.set(9, 0, 3.1);
      ambientWalkers[2].chibi.group.position.set(-4, 0, 4.2);
      ambientWalkers.forEach((w) => scene.add(w.chibi.group));

      // ==================== 3D RAIN SYSTEM ====================
      const rainCount = 220;
      const rainGeo = new THREE.BufferGeometry();
      const rainPositions = new Float32Array(rainCount * 3);
      for (let i = 0; i < rainCount; i++) {
        rainPositions[i * 3] = (Math.random() - 0.5) * 30;
        rainPositions[i * 3 + 1] = Math.random() * 14;
        rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 26;
      }
      rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
      const rainMat = new THREE.PointsMaterial({
        color: 0x93c5fd,
        size: 0.16,
        transparent: true,
        opacity: 0.72,
      });
      const rainPoints = new THREE.Points(rainGeo, rainMat);
      rainPoints.visible = false;
      scene.add(rainPoints);

      // ==================== WORLD-SPACE HTML OVERLAY ELEMENTS ====================
      const markerElements: Record<StationId, HTMLButtonElement> = {} as Record<
        StationId,
        HTMLButtonElement
      >;

      (Object.keys(STATIONS) as StationId[]).forEach((id) => {
        const st = STATIONS[id];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'world-marker-btn';
        btn.dataset.station = id;
        btn.innerHTML = `<span class="wm-quest-bang">!</span><span class="wm-icon">${st.badgeIcon}</span><span class="wm-label">${st.name}</span>`;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          soundFX.playPop();
          controllerRef.current?.walkToStation(id);
          propsRef.current.onStationClick(id);
        });
        overlay.appendChild(btn);
        markerElements[id] = btn;
      });

      const floatingPops: FloatingPopInternal[] = [];
      let popIdCounter = 1;

      const spawnPopAtWorldPos = (
        worldPos: THREE.Vector3,
        text: string,
        variant: 'coin' | 'stock' | 'expense',
      ) => {
        const el = document.createElement('div');
        el.className = `world-float-pop ${variant}`;
        el.textContent = text;
        overlay.appendChild(el);
        floatingPops.push({
          id: popIdCounter++,
          worldPos: worldPos.clone(),
          text,
          variant,
          age: 0,
          duration: 1.55,
          el,
        });
      };

      // ==================== PLAYER NAVIGATION STATE ====================
      const keysPressed = new Set<string>();
      const waypoints: THREE.Vector3[] = [];
      let currentNearby: StationId | null = null;
      let walkAnimPhase = 0;
      let stuckTimer = 0;

      const handleKeyDown = (e: KeyboardEvent) => {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        const k = e.key.toLowerCase();
        if (
          ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(
            k,
          )
        ) {
          keysPressed.add(k);
          waypoints.length = 0;
          targetDot.visible = false;
        }
      };

      const handleKeyUp = (e: KeyboardEvent) => {
        keysPressed.delete(e.key.toLowerCase());
      };

      window.addEventListener('keydown', handleKeyDown);
      window.addEventListener('keyup', handleKeyUp);

      // Click-to-Move Raycaster
      const raycaster = new THREE.Raycaster();
      const pointerNDC = new THREE.Vector2();
      const walkPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

      const handlePointerDown = (e: PointerEvent) => {
        if (e.button !== 0) return;
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNDC, camera);

        const hit = new THREE.Vector3();
        if (raycaster.ray.intersectPlane(walkPlane, hit)) {
          const clampedX = Math.max(
            WORLD_BOUNDS.minX,
            Math.min(WORLD_BOUNDS.maxX, hit.x),
          );
          const clampedZ = Math.max(
            WORLD_BOUNDS.minZ,
            Math.min(WORLD_BOUNDS.maxZ, hit.z),
          );

          // Nếu click gần một địa điểm thì tự động chạy tới đứng đúng vòng tương tác
          let clickedStation: StationId | null = null;
          for (const id of Object.keys(STATIONS) as StationId[]) {
            const st = STATIONS[id];
            const dist = Math.hypot(clampedX - st.x, clampedZ - st.z);
            if (dist < 2.6) {
              clickedStation = id;
              break;
            }
          }

          if (clickedStation) {
            controllerRef.current?.walkToStation(clickedStation);
            propsRef.current.onStationClick(clickedStation);
          } else if (!isBlocked(clampedX, clampedZ)) {
            waypoints.length = 0;
            waypoints.push(new THREE.Vector3(clampedX, 0, clampedZ));
            targetDot.position.set(clampedX, 0.09, clampedZ);
            targetDot.visible = true;
          }
        }
      };

      renderer.domElement.addEventListener('pointerdown', handlePointerDown);

      // ==================== ACTIVE SALES RUSH CUSTOMERS ====================
      const activeCustomers: ActiveCustomer[] = [];
      let rushDoneCallback: (() => void) | null = null;

      // ==================== IMPERATIVE CONTROLLER ====================
      controllerRef.current = {
        walkToStation: (stationId: StationId) => {
          const target = STATIONS[stationId];
          waypoints.length = 0;
          const p = player.group.position;

          const startNorth = p.z < -1.0;
          const endNorth = target.standZ < -1.0;

          if (startNorth !== endNorth) {
            // Đi vòng qua hành lang bên trái hoặc bên phải của Xe Bánh Mì trung tâm
            const corridorX =
              stationId === 'landlady' || p.x > 1.8 ? 3.2 : -3.2;
            if (startNorth) {
              waypoints.push(new THREE.Vector3(corridorX, 0, -2.5));
              waypoints.push(new THREE.Vector3(corridorX, 0, 2.7));
            } else {
              waypoints.push(new THREE.Vector3(corridorX, 0, 2.7));
              waypoints.push(new THREE.Vector3(corridorX, 0, -2.5));
            }
          } else if (
            !startNorth &&
            !endNorth &&
            Math.abs(p.x - target.standX) > 3.2
          ) {
            // Đi ngang phía trước Xe Bánh Mì trên đường chính
            waypoints.push(new THREE.Vector3(p.x, 0, 2.7));
            waypoints.push(new THREE.Vector3(target.standX, 0, 2.7));
          }

          waypoints.push(new THREE.Vector3(target.standX, 0, target.standZ));
          targetDot.position.set(target.standX, 0.09, target.standZ);
          targetDot.visible = true;
        },

        spawnFloatingPop: (stationId, text, variant) => {
          const st = STATIONS[stationId];
          spawnPopAtWorldPos(new THREE.Vector3(st.x, 2.8, st.z), text, variant);
        },

        playSalesRush: (totalSold, unitPrice, onDone) => {
          // Dọn khách cũ nếu có
          activeCustomers.forEach((c) => scene.remove(c.chibi.group));
          activeCustomers.length = 0;
          rushDoneCallback = onDone;

          // Đưa nhân vật chính chạy về đứng bán sau xe bánh mì
          waypoints.length = 0;
          waypoints.push(new THREE.Vector3(STATIONS.cart.standX, 0, STATIONS.cart.standZ));

          // Tạo 6–8 khách 3D đại diện cho số ổ bán được
          const customerCount = Math.min(8, Math.max(4, Math.round(totalSold / 7)));
          const perPopAmount = Math.round((totalSold * unitPrice) / customerCount);

          const palettes: ChibiCharacterSpec[] = [
            { shirtColor: 0x60a5fa, pantsColor: 0x1e3a8a, hat: 'none' },
            { shirtColor: 0xf43f5e, pantsColor: 0x334155, hat: 'nonla' },
            { shirtColor: 0xfbbf24, pantsColor: 0x3f3f46, hat: 'cap' },
            { shirtColor: 0xa855f7, pantsColor: 0x1f2937, hat: 'vip' },
            { shirtColor: 0x34d399, pantsColor: 0x1e293b, hat: 'bun' },
          ];

          for (let i = 0; i < customerCount; i++) {
            const spec = palettes[i % palettes.length];
            const chibi = createChibiCharacter({ ...spec, scale: 0.98 });
            const fromLeft = i % 2 === 0;
            const startX = fromLeft ? -11.5 - i * 1.1 : 11.5 + i * 1.1;
            chibi.group.position.set(startX, 0, 3.6 + (i % 3) * 0.45);
            scene.add(chibi.group);

            activeCustomers.push({
              chibi,
              phase: 'approach',
              queueSlot: i,
              timer: 0,
              exitX: fromLeft ? 12.8 : -12.8,
              priceText: `+${perPopAmount}k`,
              paid: false,
            });
          }
        },

        cycleCameraPreset: () => {
          cameraPresetIndex = (cameraPresetIndex + 1) % cameraPresets.length;
        },
      };

      // ==================== RESIZE HANDLER ====================
      const handleResize = () => {
        if (!container) return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        const aspect = w / h;
        camera.fov = aspect < 0.85 ? 54 : 40;
        camera.aspect = aspect;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      const resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(container);

      // ==================== ANIMATION LOOP ====================
      let rafId = 0;
      const clock = new THREE.Clock();
      const projVec = new THREE.Vector3();

      const animate = () => {
        rafId = requestAnimationFrame(animate);
        const dt = Math.min(0.05, clock.getDelta());
        const elapsed = clock.elapsedTime;
        const props = propsRef.current;

        // 1. Đồng bộ số ổ bánh mì trong tủ kính 3D theo tồn kho thật
        const visibleLoaves = Math.min(
          cartObj.baguettes.length,
          Math.ceil(props.inventoryUnits / 5),
        );
        cartObj.baguettes.forEach((loaf, idx) => {
          loaf.visible = idx < visibleLoaves;
        });

        // 2. Đồng bộ trạng thái mở đèn lồng & cầm túi nguyên liệu
        cartObj.lanternMat.emissiveIntensity = props.isCartOpen ? 1.15 : 0.25;
        player.carryBag.visible = props.carryingBag;

        // 3. Thời tiết 3D (ánh sáng + mưa)
        const isRain = props.weatherId === 'rainy';
        const isCloudy = props.weatherId === 'cloudy';
        rainPoints.visible = isRain;
        if (isRain) {
          scene.background = new THREE.Color(0x9cb4c9);
          (scene.fog as THREE.Fog).color.setHex(0x9cb4c9);
          sunLight.intensity = 0.72;
          const posAttr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
          for (let i = 0; i < rainCount; i++) {
            let y = posAttr.getY(i) - dt * 16;
            if (y < 0) y = 13 + Math.random() * 2;
            posAttr.setY(i, y);
          }
          posAttr.needsUpdate = true;
        } else if (isCloudy) {
          scene.background = new THREE.Color(0xb8d4e8);
          (scene.fog as THREE.Fog).color.setHex(0xb8d4e8);
          sunLight.intensity = 1.0;
        } else {
          scene.background = new THREE.Color(0xc8ecff);
          (scene.fog as THREE.Fog).color.setHex(0xc8ecff);
          sunLight.intensity = 1.38;
        }

        // 4. Hiệu ứng khói lò bánh Bác Tư & NPC idle nhún nhảy
        bakeryObj.smokePuffs.forEach((puff, i) => {
          const cycle = (elapsed * 0.65 + i * 0.25) % 1;
          puff.position.y = 4.4 + cycle * 2.4;
          puff.position.x = 1.8 + Math.sin(elapsed * 2 + i) * 0.22;
          const sc = 0.65 + cycle * 0.9;
          puff.scale.setScalar(sc);
        });

        [momNpc, bakerNpc, landladyNpc].forEach((npc, idx) => {
          npc.headGroup.position.y = 1.18 + Math.sin(elapsed * 3.2 + idx * 1.4) * 0.03;
          npc.rightArm.rotation.z = -0.25 + Math.sin(elapsed * 3.5 + idx) * 0.25;
        });

        // 5. Di chuyển Nhân Vật Chính (Keyboard + Joystick + Click-to-Move)
        let moveX = 0;
        let moveZ = 0;

        if (keysPressed.has('w') || keysPressed.has('arrowup')) moveZ -= 1;
        if (keysPressed.has('s') || keysPressed.has('arrowdown')) moveZ += 1;
        if (keysPressed.has('a') || keysPressed.has('arrowleft')) moveX -= 1;
        if (keysPressed.has('d') || keysPressed.has('arrowright')) moveX += 1;

        const joy = joystickRef.current;
        if (Math.hypot(joy.x, joy.y) > 0.12) {
          moveX = joy.x;
          moveZ = joy.y;
          waypoints.length = 0;
          targetDot.visible = false;
        }

        const moveSpeed = 6.2;
        let isMoving = false;

        if (Math.hypot(moveX, moveZ) > 0.05) {
          const len = Math.hypot(moveX, moveZ);
          const nx = moveX / len;
          const nz = moveZ / len;
          const nextX = player.group.position.x + nx * moveSpeed * dt;
          const nextZ = player.group.position.z + nz * moveSpeed * dt;

          if (!isBlocked(nextX, player.group.position.z)) {
            player.group.position.x = nextX;
          }
          if (!isBlocked(player.group.position.x, nextZ)) {
            player.group.position.z = nextZ;
          }

          const targetYaw = Math.atan2(nx, nz);
          player.group.rotation.y = targetYaw;
          isMoving = true;
        } else if (waypoints.length > 0) {
          const wp = waypoints[0];
          const dx = wp.x - player.group.position.x;
          const dz = wp.z - player.group.position.z;
          const dist = Math.hypot(dx, dz);

          if (dist < 0.28) {
            waypoints.shift();
            stuckTimer = 0;
            if (waypoints.length === 0) targetDot.visible = false;
          } else {
            const stepDist = Math.min(dist, moveSpeed * dt);
            const nx = dx / dist;
            const nz = dz / dist;
            const prevX = player.group.position.x;
            const prevZ = player.group.position.z;
            const nextX = prevX + nx * stepDist;
            const nextZ = prevZ + nz * stepDist;

            if (!isBlocked(nextX, player.group.position.z)) {
              player.group.position.x = nextX;
            }
            if (!isBlocked(player.group.position.x, nextZ)) {
              player.group.position.z = nextZ;
            }

            const moved = Math.hypot(
              player.group.position.x - prevX,
              player.group.position.z - prevZ,
            );
            if (moved < 0.01) {
              stuckTimer += dt;
              if (stuckTimer > 0.28) {
                // Tự động lách ra hành lang thoáng gần nhất
                const escapeX = player.group.position.x >= 0 ? 3.2 : -3.2;
                const escapeZ = player.group.position.z >= 0 ? 2.7 : -2.5;
                waypoints.unshift(new THREE.Vector3(escapeX, 0, escapeZ));
                stuckTimer = 0;
              }
            } else {
              stuckTimer = 0;
            }

            player.group.rotation.y = Math.atan2(nx, nz);
            isMoving = true;
          }
        }

        // Animation bước đi chibi nhún nhảy
        if (isMoving) {
          walkAnimPhase += dt * 13;
          player.leftLeg.rotation.x = Math.sin(walkAnimPhase) * 0.65;
          player.rightLeg.rotation.x = -Math.sin(walkAnimPhase) * 0.65;
          player.leftArm.rotation.x = -Math.sin(walkAnimPhase) * 0.5;
          player.rightArm.rotation.x = Math.sin(walkAnimPhase) * 0.5;
          player.group.position.y = Math.abs(Math.sin(walkAnimPhase)) * 0.12;
        } else {
          player.leftLeg.rotation.x *= 0.82;
          player.rightLeg.rotation.x *= 0.82;
          player.leftArm.rotation.x *= 0.82;
          player.rightArm.rotation.x *= 0.82;
          player.group.position.y *= 0.8;
        }

        // 6. Kiểm tra khoảng cách tới 4 địa điểm & cập nhật vòng sáng
        let foundNear: StationId | null = null;
        let minDist = Infinity;
        (Object.keys(STATIONS) as StationId[]).forEach((id) => {
          const st = STATIONS[id];
          const dist = Math.hypot(
            player.group.position.x - st.standX,
            player.group.position.z - st.standZ,
          );
          const isQuest = props.questTarget === id;
          const ringScale = isQuest ? 1 + Math.sin(elapsed * 5) * 0.1 : 1;
          rings[id].scale.setScalar(ringScale);
          (rings[id].material as THREE.MeshBasicMaterial).opacity =
            dist < st.interactRadius ? 0.95 : isQuest ? 0.78 : 0.36;

          if (dist < st.interactRadius && dist < minDist) {
            minDist = dist;
            foundNear = id;
          }
        });

        if (foundNear !== currentNearby) {
          currentNearby = foundNear;
          props.onNearbyStationChange(foundNear);
        }

        // 7. Mũi tên dẫn đường 3D chỉ về nhiệm vụ hiện tại
        if (props.questTarget && props.questTarget !== currentNearby) {
          const targetSt = STATIONS[props.questTarget];
          wayfinder.visible = true;
          wayfinder.position.set(
            player.group.position.x,
            0.3 + Math.sin(elapsed * 5) * 0.06,
            player.group.position.z,
          );
          const angle = Math.atan2(
            targetSt.standX - player.group.position.x,
            targetSt.standZ - player.group.position.z,
          );
          wayfinder.rotation.y = angle;
        } else {
          wayfinder.visible = false;
        }

        // 8. Người đi dạo nền trên vỉa hè
        ambientWalkers.forEach((w, idx) => {
          w.chibi.group.position.x += w.dir * w.speed * dt;
          if (w.chibi.group.position.x > 13.2) w.dir = -1;
          if (w.chibi.group.position.x < -13.2) w.dir = 1;
          w.chibi.group.rotation.y = w.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
          const phase = elapsed * 8 + idx * 2;
          w.chibi.leftLeg.rotation.x = Math.sin(phase) * 0.5;
          w.chibi.rightLeg.rotation.x = -Math.sin(phase) * 0.5;
          w.chibi.group.position.y = Math.abs(Math.sin(phase)) * 0.08;
        });

        // 9. Khách hàng 3D xếp hàng mua bánh mì khi mở bán
        if (activeCustomers.length > 0) {
          let allFinished = true;
          activeCustomers.forEach((cust) => {
            const p = cust.chibi.group.position;
            const slotX = -1.2 + (cust.queueSlot % 4) * 0.85;
            const slotZ = 2.6 + Math.floor(cust.queueSlot / 4) * 0.8;

            if (cust.phase === 'approach') {
              allFinished = false;
              const dx = slotX - p.x;
              const dz = slotZ - p.z;
              const dist = Math.hypot(dx, dz);
              if (dist < 0.25) {
                cust.phase = 'buying';
                cust.timer = 0.45 + cust.queueSlot * 0.22;
                cust.chibi.group.rotation.y = Math.PI;
              } else {
                const spd = 4.2 * dt;
                p.x += (dx / dist) * Math.min(dist, spd);
                p.z += (dz / dist) * Math.min(dist, spd);
                cust.chibi.group.rotation.y = Math.atan2(dx, dz);
                const ph = elapsed * 12 + cust.queueSlot;
                cust.chibi.leftLeg.rotation.x = Math.sin(ph) * 0.6;
                cust.chibi.rightLeg.rotation.x = -Math.sin(ph) * 0.6;
                p.y = Math.abs(Math.sin(ph)) * 0.1;
              }
            } else if (cust.phase === 'buying') {
              allFinished = false;
              cust.timer -= dt;
              p.y = 0;
              if (cust.timer <= 0) {
                if (!cust.paid) {
                  cust.paid = true;
                  cust.chibi.carryBag.visible = true;
                  soundFX.playCoin();
                  spawnPopAtWorldPos(
                    new THREE.Vector3(p.x, 2.1, p.z),
                    cust.priceText,
                    'coin',
                  );
                }
                cust.phase = 'leaving';
              }
            } else if (cust.phase === 'leaving') {
              const dx = cust.exitX - p.x;
              const dz = 4.2 - p.z;
              const dist = Math.hypot(dx, dz);
              if (dist > 0.6) {
                allFinished = false;
                const spd = 4.5 * dt;
                p.x += (dx / dist) * Math.min(dist, spd);
                p.z += (dz / dist) * Math.min(dist, spd);
                cust.chibi.group.rotation.y = Math.atan2(dx, dz);
                const ph = elapsed * 12 + cust.queueSlot;
                cust.chibi.leftLeg.rotation.x = Math.sin(ph) * 0.6;
                cust.chibi.rightLeg.rotation.x = -Math.sin(ph) * 0.6;
                p.y = Math.abs(Math.sin(ph)) * 0.1;
              } else {
                cust.chibi.group.visible = false;
              }
            }
          });

          if (allFinished) {
            activeCustomers.forEach((c) => scene.remove(c.chibi.group));
            activeCustomers.length = 0;
            if (rushDoneCallback) {
              const cb = rushDoneCallback;
              rushDoneCallback = null;
              cb();
            }
          }
        }

        // 10. Camera bám theo nhân vật siêu mượt
        const targetOffset = cameraPresets[cameraPresetIndex];
        currentCamOffset.lerp(targetOffset, 0.08);
        const focusTarget =
          cameraPresetIndex === 2
            ? new THREE.Vector3(0, 0, -1.2)
            : new THREE.Vector3(
                player.group.position.x * 0.62,
                0,
                player.group.position.z * 0.62 - 0.6,
              );

        const desiredCamPos = focusTarget.clone().add(currentCamOffset);
        camera.position.lerp(desiredCamPos, 0.09);
        camera.lookAt(focusTarget);

        // 10b. Đám mây 3D trôi nhẹ trên bầu trời
        skyClouds.forEach((cloud, idx) => {
          cloud.position.x += dt * (0.45 + idx * 0.12);
          if (cloud.position.x > 20) cloud.position.x = -20;
        });

        // 11. Chiếu tọa độ 3D → Nhãn nổi Game UI trên màn hình (60fps DOM update)
        const cw = container.clientWidth || window.innerWidth;
        const ch = container.clientHeight || window.innerHeight;
        const safeTop = cw < 520 ? 132 : 126;
        const safeBottom = ch - (cw < 520 ? 225 : 200);

        (Object.keys(STATIONS) as StationId[]).forEach((id) => {
          const st = STATIONS[id];
          const el = markerElements[id];
          const isQuest = props.questTarget === id;
          const anchorX = id === 'cart' ? st.x : (st.x + st.standX) * 0.5;
          const anchorZ = id === 'cart' ? st.z : st.standZ - 0.5;
          projVec.set(anchorX, id === 'cart' ? 3.25 : 2.55, anchorZ);
          projVec.project(camera);

          const inFront = projVec.z < 1;
          const rawX = (projVec.x * 0.5 + 0.5) * cw;
          const rawY = (-projVec.y * 0.5 + 0.5) * ch;

          // Ẩn nhãn phụ nếu bị khuất khỏi khung giữa (tránh đè vào header hoặc mép màn hình)
          const insideSafeBox =
            rawX >= 48 &&
            rawX <= cw - 48 &&
            rawY >= safeTop &&
            rawY <= safeBottom;

          if (!inFront || (!isQuest && !insideSafeBox)) {
            el.style.display = 'none';
            return;
          }

          const sx = Math.max(66, Math.min(cw - 66, rawX));
          const sy = Math.max(safeTop, Math.min(safeBottom, rawY));

          el.style.transform = `translate(-50%, -100%) translate3d(${sx}px, ${sy}px, 0)`;
          el.style.display = 'inline-flex';
          el.classList.toggle('is-quest', isQuest);
          el.classList.toggle('is-near', currentNearby === id);
        });

        // Cập nhật hiệu ứng xu bay nổi (+20k)
        for (let i = floatingPops.length - 1; i >= 0; i--) {
          const pop = floatingPops[i];
          pop.age += dt;
          const t = pop.age / pop.duration;
          if (t >= 1) {
            pop.el.remove();
            floatingPops.splice(i, 1);
            continue;
          }
          projVec.copy(pop.worldPos);
          projVec.y += t * 2.1;
          projVec.project(camera);
          const sx = (projVec.x * 0.5 + 0.5) * cw;
          const sy = (-projVec.y * 0.5 + 0.5) * ch;
          pop.el.style.transform = `translate(-50%, -50%) translate3d(${sx}px, ${sy}px, 0) scale(${1 + Math.sin(t * Math.PI) * 0.18})`;
          pop.el.style.opacity = String(t < 0.72 ? 1 : (1 - t) / 0.28);
        }

        // Target dot pulse
        if (targetDot.visible) {
          targetDot.scale.setScalar(1 + Math.sin(elapsed * 8) * 0.16);
        }

        // Prevent unused warning on groundWalkableMesh
        void groundWalkableMesh;

        renderer.render(scene, camera);
      };

      animate();

      return () => {
        cancelAnimationFrame(rafId);
        resizeObserver.disconnect();
        window.removeEventListener('keydown', handleKeyDown);
        window.removeEventListener('keyup', handleKeyUp);
        renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
        overlay.innerHTML = '';
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
    }, [joystickRef]);

    return (
      <div className="world3d-root">
        <div
          ref={mountRef}
          className="world3d-canvas-host"
          aria-label="Thế giới khu phố 3D Xe Bánh Mì"
        />
        <div ref={overlayRef} className="world3d-overlay-layer" />
      </div>
    );
  },
);
