// 상품 override 데이터 가공 헬퍼.
//
// KV 의 `product_overrides` 는 상세 본문 이미지(detailBodyImages)까지 들어 있어 10MB 를 넘는다.
// 쇼핑몰 목록/카드가 쓰지 않는 필드를 걷어낸 "경량" 사본을 따로 두어, 목록 페이지가
// 큰 JSON 을 내려받거나 Worker 가 매번 10MB 를 파싱하지 않도록 한다.
//
// 주의: src/lib/productCache.ts 의 LITE_DROP_FIELDS 와 같은 목록을 유지해야 한다.
// (functions 폴더는 Next 앱과 따로 번들되므로 상수를 공유하지 않고 각자 갖고 있다.)

export const LITE_DROP_FIELDS = [
  "detailImages",
  "detailBodyImages",
  "detailHtml",
  "detailNoticeText",
  "description",
] as const;

export type ProductOverride = Record<string, any>;

/** 상품 1건의 override 에서 상세 전용 대용량 필드를 뺀 목록용 사본을 만든다. */
export function toLiteProduct(override: ProductOverride | null | undefined): ProductOverride {
  if (!override || typeof override !== "object") return {};
  const lite: ProductOverride = {};
  Object.keys(override).forEach((key) => {
    if ((LITE_DROP_FIELDS as readonly string[]).includes(key)) return;
    lite[key] = override[key];
  });
  return lite;
}

/** 전체 override 맵을 목록용 맵으로 바꾼다. */
export function toLiteOverrides(overrides: Record<string, ProductOverride> | null | undefined) {
  const map: Record<string, ProductOverride> = {};
  Object.keys(overrides || {}).forEach((id) => {
    map[id] = toLiteProduct(overrides?.[id]);
  });
  return map;
}

export const PRODUCT_KEYS = {
  /** 전체 override (예전부터 쓰던 키, /admin·외부 관리도구 호환용) */
  full: "product_overrides",
  /** 목록용 경량 override 사본 */
  lite: "product_overrides_lite",
  /** 상품 1건 단위 사본 접두사 (`product_override:36`) */
  itemPrefix: "product_override:",
  /** 경량 사본 형식 버전 (형식이 바뀌면 올린다) */
  liteVersion: 1,
};

export function itemKey(id: string) {
  return `${PRODUCT_KEYS.itemPrefix}${id}`;
}
