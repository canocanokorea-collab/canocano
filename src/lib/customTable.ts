// CUSTOM 원목 식탁 × 반투명 PETG 자석 상판 — 옵션 데이터
// 미리보기(사진 위 PETG 오버레이)와 옵션 패널이 같은 값을 공유한다.

export type WoodOption = {
  id: string;
  name: string;
  note: string;
  /** 실제 촬영한 원목 식탁 스튜디오 컷 (public/custom) — 네 색 모두 동일 구도 */
  image: string;
  /** 상판 상면(가장 밝은 면) — 옵션 스와치 바탕·폴백 */
  top: string;
  /** 정면(앞쪽 모서리·다리) */
  front: string;
  /** 측면(오른쪽 모서리·다리) */
  side: string;
  /** 나뭇결 */
  grain: string;
  /** 옵션 스와치 바탕색 */
  swatch: string;
  /** 스와치 위 나뭇결 색 */
  swatchGrain: string;
  /** 각인 글자 색 */
  ink: string;
};

export type PlateOption = {
  id: string;
  name: string;
  note: string;
  /** 반투명 색 */
  tint: string;
  /** 빛이 스치는 밝은 하이라이트 */
  light: string;
  /** 홈 안쪽 그늘·테두리 */
  deep: string;
  /** 옵션 스와치 색 */
  swatch: string;
};

export const WOODS: WoodOption[] = [
  {
    id: 'natural',
    name: '내추럴자작',
    note: '밝고 따뜻한 자작나무',
    image: '/custom/table-natural.webp',
    top: '#F0DAB9',
    front: '#E3C49D',
    side: '#CCA67D',
    grain: '#B98F62',
    swatch: '#E9CFA9',
    swatchGrain: '#C9A579',
    ink: '#97754A',
  },
  {
    id: 'walnut',
    name: '월넛',
    note: '깊고 차분한 다크 브라운',
    image: '/custom/table-walnut.webp',
    top: '#7D5537',
    front: '#6A462C',
    side: '#4F3321',
    grain: '#3C2516',
    swatch: '#6E4A30',
    swatchGrain: '#4A2F1D',
    ink: '#EBDACA',
  },
  {
    id: 'washed',
    name: '워싱화이트',
    note: '화이트 워시 오크',
    image: '/custom/table-washed.webp',
    top: '#F3EFE6',
    front: '#E6E0D1',
    side: '#CFC7B5',
    grain: '#BCB29D',
    swatch: '#EFEAE0',
    swatchGrain: '#CFC7B5',
    ink: '#8E8574',
  },
  {
    id: 'black',
    name: '블랙',
    note: '도장 마감 블랙 우드',
    image: '/custom/table-black.webp',
    top: '#3C3A37',
    front: '#2D2B28',
    side: '#1F1D1B',
    grain: '#161413',
    swatch: '#2C2A27',
    swatchGrain: '#171514',
    ink: '#CFC8BE',
  },
];

export const PLATES: PlateOption[] = [
  {
    id: 'clear',
    name: '투명',
    note: '원목 결이 그대로 비치는 클리어',
    tint: '#DCEFF1',
    light: '#FFFFFF',
    deep: '#93B4BA',
    swatch: '#E4F1F2',
  },
  {
    id: 'brown',
    name: '브라운',
    note: '따뜻한 아메리카노 브라운',
    tint: '#8E5C39',
    light: '#E0AE83',
    deep: '#4C2D18',
    swatch: '#8E5C39',
  },
  {
    id: 'mint',
    name: '민트',
    note: '카노카노 시그니처 민트',
    tint: '#7FE0BE',
    light: '#DBFCEE',
    deep: '#2C9B79',
    swatch: '#7FE0BE',
  },
  {
    id: 'green',
    name: '그린',
    note: '잎사귀 같은 딥 그린',
    tint: '#6FBE72',
    light: '#D2F1D1',
    deep: '#2D7A35',
    swatch: '#6FBE72',
  },
  {
    id: 'pink',
    name: '핑크',
    note: '은은하게 번지는 로즈 핑크',
    tint: '#F2A6C0',
    light: '#FFE1EB',
    deep: '#B25274',
    swatch: '#F2A6C0',
  },
  {
    id: 'gray',
    name: '그레이',
    note: '차분한 포그 그레이',
    tint: '#9BA4AE',
    light: '#E2E7EC',
    deep: '#58616B',
    swatch: '#9BA4AE',
  },
];

export const findWood = (id: string) => WOODS.find((w) => w.id === id) ?? WOODS[0];
export const findPlate = (id: string) => PLATES.find((p) => p.id === id) ?? PLATES[0];

/* ------------------------------------------------------------------
   다리 높이 커스텀 (cm)
   - 5~35cm, 0.5cm 단위 · 소수점 허용
   - 기본 25cm — 실제 제품 기준 높이(450×260×250mm, 상판 15mm 자작합판)
   - 미리보기(TablePreview)가 이 값을 받아 다리 길이를 다시 그린다
------------------------------------------------------------------ */

export const LEG_HEIGHT_MIN = 5;
export const LEG_HEIGHT_MAX = 35;
export const LEG_HEIGHT_STEP = 0.5;
export const LEG_HEIGHT_DEFAULT = 25;

/** 추천 프리셋 (cm) */
export const LEG_HEIGHT_PRESETS = [15, 20, 25, 30] as const;

/** 입력값을 허용 범위(5~35cm, 0.1cm 단위)로 정리한다. */
export function normalizeLegHeight(value: number | string): number {
  const n = typeof value === 'number' ? value : Number.parseFloat(value);
  if (!Number.isFinite(n)) return LEG_HEIGHT_DEFAULT;
  const clamped = Math.min(LEG_HEIGHT_MAX, Math.max(LEG_HEIGHT_MIN, n));
  return Math.round(clamped * 10) / 10;
}

/** 화면 표기용 — 12 / 12.5 (정수는 소수점을 붙이지 않는다) */
export function formatLegHeight(cm: number): string {
  const v = Math.round(cm * 10) / 10;
  return Number.isInteger(v) ? `${v}` : v.toFixed(1);
}
