// 쇼핑몰 상품 데이터 캐시.
//
// 예전에는 페이지를 옮길 때마다 /api/products 로 10.8MB 를 통째로 다시 받아 JSON.parse 했다.
// 지금은
//   - 목록(/ , /shop): ?lite=1 (상세 본문 이미지·HTML 제외, 약 200KB)
//   - 상세(/product/[id]): ?id=36 (그 상품 1건만)
// 을 받고, 같은 세션에서는 모듈 메모리 캐시를 재사용한다.
//
// localStorage 에는 목록용 경량 데이터만 저장한다(전체 10.8MB 는 QuotaExceededError 로 저장되지 않는다).

import initialProductsData from "@/data/products.json";
import { Product } from "@/types";

export const BASE_PRODUCTS = initialProductsData as Product[];

export type ProductOverride = Partial<Product> & { id?: string };
type OverrideMap = Record<string, ProductOverride>;

/** 상세 전용 대용량 필드 (목록용 데이터에서는 뺀다). functions/_lib/productData.ts 와 같은 목록. */
export const LITE_DROP_FIELDS = [
  "detailImages",
  "detailBodyImages",
  "detailHtml",
  "detailNoticeText",
  "description",
] as const;

const LITE_STORAGE_KEY = "cano_products_lite_v1";
const LEGACY_STORAGE_KEYS = ["cano_product_overrides_v12"];
const LITE_TTL_MS = 60 * 1000;
const DETAIL_TTL_MS = 5 * 60 * 1000;
const FULL_TTL_MS = 30 * 1000;
const LITE_MAX_STORAGE_BYTES = 1_500_000;

const DEFAULT_DELIVERY = { type: "화물택배", fee: 0, freeThreshold: 50000 };

export function toLiteOverride(override: ProductOverride | null | undefined): ProductOverride {
  if (!override || typeof override !== "object") return {};
  const lite: Record<string, any> = {};
  Object.keys(override).forEach((key) => {
    if ((LITE_DROP_FIELDS as readonly string[]).includes(key)) return;
    lite[key] = (override as any)[key];
  });
  return lite as ProductOverride;
}

export function toLiteOverrides(overrides: OverrideMap | null | undefined): OverrideMap {
  const map: OverrideMap = {};
  Object.keys(overrides || {}).forEach((id) => {
    map[id] = toLiteOverride(overrides?.[id]);
  });
  return map;
}

/** 정적 상품 목록에 KV override 를 덮어씌운 최종 상품 목록. */
export function applyOverrides(
  baseProducts: Product[],
  overrides: OverrideMap | null | undefined
): Product[] {
  if (!overrides || Object.keys(overrides).length === 0) {
    return baseProducts;
  }

  const updated = baseProducts.map((p) => {
    if (overrides[p.id]) {
      return { ...p, ...overrides[p.id] } as Product;
    }
    return p;
  });

  const existingIds = new Set(updated.map((p) => p.id));
  const newProducts: Product[] = [];

  Object.keys(overrides).forEach((key) => {
    if (!existingIds.has(key) && overrides[key]) {
      newProducts.push(buildProduct(key, undefined, overrides[key]) as Product);
    }
  });

  return [...updated, ...newProducts];
}

/** 상품 1건을 기본값 + 정적 데이터(base) + KV override 순으로 합쳐서 만든다. */
export function buildProduct(
  id: string,
  base: Product | undefined,
  override: ProductOverride | null | undefined
): Product | undefined {
  if (!base && !override) return undefined;

  const merged: Product = {
    id,
    name: "새 상품",
    category: "가구/소품",
    categoryId: "furniture",
    price: 0,
    originalPrice: 0,
    status: "판매중",
    isDisplayed: true,
    mainImage: "",
    detailImages: [],
    options: [],
    delivery: { ...DEFAULT_DELIVERY },
    detailHtml: "",
    createdAt: new Date().toISOString(),
    ...(base || {}),
    ...(override || {}),
  } as Product;

  return merged;
}

// --- localStorage (목록용 경량 데이터만) -------------------------------------

let storageLoaded = false;
let storageOverrides: OverrideMap | null = null;

function readStorage(): OverrideMap | null {
  if (typeof window === "undefined") return null;
  if (storageLoaded) return storageOverrides;
  storageLoaded = true;
  try {
    LEGACY_STORAGE_KEYS.forEach((key) => {
      try {
        localStorage.removeItem(key);
      } catch {
        // 무시
      }
    });
    const raw = localStorage.getItem(LITE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") storageOverrides = parsed as OverrideMap;
    }
  } catch {
    storageOverrides = null;
  }
  return storageOverrides;
}

function byteSize(text: string): number {
  try {
    if (typeof Blob !== "undefined") return new Blob([text]).size;
  } catch {
    // 무시하고 글자 수로 대신한다.
  }
  return text.length * 2;
}

function writeStorage(overrides: OverrideMap | null) {
  if (typeof window === "undefined") return;
  storageLoaded = true;
  storageOverrides = overrides;
  try {
    if (!overrides) {
      localStorage.removeItem(LITE_STORAGE_KEY);
      return;
    }
    const raw = JSON.stringify(overrides);
    if (byteSize(raw) > LITE_MAX_STORAGE_BYTES) {
      localStorage.removeItem(LITE_STORAGE_KEY);
      return;
    }
    localStorage.setItem(LITE_STORAGE_KEY, raw);
  } catch {
    // 저장 공간이 모자라면(QuotaExceededError) 메모리 캐시만 쓴다.
    try {
      localStorage.removeItem(LITE_STORAGE_KEY);
    } catch {
      // 무시
    }
  }
}

// --- 메모리 캐시 ---------------------------------------------------------------

type LiteStore = { at: number; overrides: OverrideMap };
type DetailEntry = { at: number; override: ProductOverride | null };
type FullStore = { at: number; overrides: OverrideMap };

let liteStore: LiteStore | null = null;
let liteInflight: Promise<OverrideMap> | null = null;

let fullStore: FullStore | null = null;
let fullInflight: Promise<OverrideMap> | null = null;

const detailStore = new Map<string, DetailEntry>();
const detailInflight = new Map<string, Promise<ProductOverride | null>>();

const prefetched = new Set<string>();

function currentLite(): LiteStore | null {
  if (liteStore) return liteStore;
  const fromStorage = readStorage();
  if (fromStorage) {
    // 저장본은 즉시 보여 주되 신선도는 모르므로 at=0 (백그라운드 갱신 대상)
    liteStore = { at: 0, overrides: fromStorage };
    return liteStore;
  }
  return null;
}

/** 화면을 그릴 때 바로 쓸 수 있는 목록용 override (없으면 null). */
export function getCachedListOverrides(): OverrideMap | null {
  return currentLite()?.overrides ?? null;
}

/**
 * 상품 1건의 캐시된 override.
 * - 값이 있으면 그대로 화면에 그린다.
 * - null 이면 서버에 해당 상품 override 가 없다는 뜻.
 * - undefined 면 아직 모른다(불러오는 중).
 */
export function getCachedProductOverride(id: string): ProductOverride | null | undefined {
  // 상세(전체) 데이터가 있으면 그걸 쓴다 — 목록용 사본보다 많은 필드를 갖고 있다.
  const detail = detailStore.get(id);
  if (detail) return detail.override;
  const fromList = currentLite()?.overrides?.[id];
  if (fromList) return fromList;
  return undefined;
}

export async function loadLite(force = false): Promise<OverrideMap> {
  const cached = currentLite();
  if (!force && cached && cached.at > 0 && Date.now() - cached.at < LITE_TTL_MS) {
    return cached.overrides;
  }
  if (liteInflight) return liteInflight;

  const request = (async () => {
    try {
      const res = await fetch("/api/products?lite=1", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!data?.success || !data.overrides) throw new Error("invalid payload");
      const overrides = data.overrides as OverrideMap;
      liteStore = { at: Date.now(), overrides };
      writeStorage(overrides);
      return overrides;
    } finally {
      liteInflight = null;
    }
  })();

  liteInflight = request;
  return request;
}

/** /admin 처럼 상세 필드까지 전부 필요한 화면용 (전체 10.8MB, 캐시하지 않음). */
export async function loadFull(force = false): Promise<OverrideMap> {
  if (!force && fullStore && Date.now() - fullStore.at < FULL_TTL_MS) {
    return fullStore.overrides;
  }
  if (fullInflight) return fullInflight;

  const request = (async () => {
    try {
      const res = await fetch("/api/products", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!data?.success || !data.overrides) throw new Error("invalid payload");
      const overrides = data.overrides as OverrideMap;
      fullStore = { at: Date.now(), overrides };
      return overrides;
    } finally {
      fullInflight = null;
    }
  })();

  fullInflight = request;
  return request;
}

export async function loadProduct(id: string, force = false): Promise<ProductOverride | null> {
  const detail = detailStore.get(id);
  if (!force && detail && Date.now() - detail.at < DETAIL_TTL_MS) {
    return detail.override;
  }

  const inflight = detailInflight.get(id);
  if (inflight) return inflight;

  const request = (async () => {
    try {
      const res = await fetch(`/api/products?id=${encodeURIComponent(id)}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const override =
        data?.overrides && data.overrides[id] && typeof data.overrides[id] === "object"
          ? (data.overrides[id] as ProductOverride)
          : null;
      detailStore.set(id, { at: Date.now(), override });
      return override;
    } finally {
      detailInflight.delete(id);
    }
  })();

  detailInflight.set(id, request);
  return request;
}

/** 상품 카드에 손가락/마우스를 올렸을 때 미리 받아 둔다. */
export function prefetchProduct(id: string) {
  if (!id || prefetched.has(id)) return;
  prefetched.add(id);
  loadProduct(id).catch(() => {
    prefetched.delete(id);
  });
}

// --- 수정/삭제 반영 -------------------------------------------------------------

/** 관리자 저장 성공 후: 다음 조회는 서버에서 새로 받되, 현재 목록은 바로 갱신한다. */
export function applyLocalProductUpdate(id: string, updates: ProductOverride) {
  const lite = currentLite();
  const overrides: OverrideMap = { ...(lite?.overrides || {}) };
  overrides[id] = toLiteOverride({ ...(overrides[id] || {}), ...updates, id });
  liteStore = { at: Date.now(), overrides };
  writeStorage(overrides);

  const detail = detailStore.get(id);
  if (detail) {
    detailStore.set(id, {
      at: Date.now(),
      override: { ...(detail.override || {}), ...updates, id },
    });
  }
  fullStore = null;
}

export function applyLocalProductDelete(id: string) {
  const lite = currentLite();
  if (lite) {
    const overrides: OverrideMap = { ...lite.overrides };
    delete overrides[id];
    liteStore = { at: Date.now(), overrides };
    writeStorage(overrides);
  }
  detailStore.delete(id);
  fullStore = null;
}

export function applyLocalClear() {
  liteStore = null;
  fullStore = null;
  detailStore.clear();
  writeStorage(null);
}

/** 캐시를 모두 버린다 (다음 조회는 네트워크에서 새로 받는다). */
export function invalidateProducts() {
  liteStore = null;
  fullStore = null;
  detailStore.clear();
  prefetched.clear();
  writeStorage(null);
}
