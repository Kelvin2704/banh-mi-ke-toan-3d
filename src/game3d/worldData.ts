export type StationId = 'cart' | 'mom' | 'baker' | 'landlady';

export interface StationConfig {
  id: StationId;
  name: string;
  npcName: string;
  x: number;
  z: number;
  /** Vị trí lý tưởng để nhân vật đứng tương tác */
  standX: number;
  standZ: number;
  interactRadius: number;
  accentColor: number;
  badgeIcon: string;
}

export const WORLD_BOUNDS = {
  minX: -12.2,
  maxX: 12.2,
  minZ: -11.2,
  maxZ: 10.5,
} as const;

export const STATIONS: Record<StationId, StationConfig> = {
  cart: {
    id: 'cart',
    name: 'Xe Bánh Mì',
    npcName: 'Quầy của bạn',
    x: 0,
    z: 0.6,
    standX: 0,
    standZ: 2.5,
    interactRadius: 2.9,
    accentColor: 0xf59e0b,
    badgeIcon: '🥖',
  },
  mom: {
    id: 'mom',
    name: 'Nhà Mẹ',
    npcName: 'Mẹ',
    x: -7.8,
    z: -1.8,
    standX: -5.3,
    standZ: 0.4,
    interactRadius: 3.3,
    accentColor: 0xf472b6,
    badgeIcon: '🏠',
  },
  baker: {
    id: 'baker',
    name: 'Lò Bánh Bác Tư',
    npcName: 'Bác Tư',
    x: -0.4,
    z: -7.6,
    standX: -0.4,
    standZ: -4.7,
    interactRadius: 3.3,
    accentColor: 0xf97316,
    badgeIcon: '🥐',
  },
  landlady: {
    id: 'landlady',
    name: 'Nhà Cô Chủ Góc Hẻm',
    npcName: 'Cô Chủ Hẻm',
    x: 7.8,
    z: -1.8,
    standX: 5.3,
    standZ: 0.5,
    interactRadius: 3.3,
    accentColor: 0x10b981,
    badgeIcon: '📋',
  },
};

export interface CollisionBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** Hộp va chạm mềm của các công trình để nhân vật lách qua tự nhiên */
export const BUILDING_COLLIDERS: CollisionBox[] = [
  // Xe Bánh Mì (trung tâm)
  { minX: -1.5, maxX: 1.5, minZ: -0.4, maxZ: 1.5 },
  // Nhà Mẹ (phía Tây)
  { minX: -10.5, maxX: -5.6, minZ: -4.4, maxZ: 0.1 },
  // Lò Bánh Bác Tư (phía Bắc)
  { minX: -3.4, maxX: 2.6, minZ: -10.2, maxZ: -5.5 },
  // Nhà Cô Chủ Hẻm (phía Đông)
  { minX: 5.6, maxX: 10.5, minZ: -4.4, maxZ: 0.1 },
  // Tòa nhà góc Đông Nam (Văn phòng / Trường học)
  { minX: 6.2, maxX: 11.4, minZ: 4.4, maxZ: 9.2 },
];

export interface FloatingWorldPop {
  id: string;
  text: string;
  variant: 'coin' | 'stock' | 'expense';
  screenX: number;
  screenY: number;
  progress: number; // 0 -> 1
}

export interface ProjectedStationMarker {
  id: StationId;
  name: string;
  badgeIcon: string;
  screenX: number;
  screenY: number;
  visible: boolean;
  isQuestTarget: boolean;
  isNearby: boolean;
}
