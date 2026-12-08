"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Product } from "@/types";
import { adminFetch } from "@/lib/adminAuth";
import {
  BASE_PRODUCTS,
  ProductOverride,
  applyLocalClear,
  applyLocalProductDelete,
  applyLocalProductUpdate,
  applyOverrides,
  buildProduct,
  getCachedListOverrides,
  getCachedProductOverride,
  loadFull,
  loadLite,
  loadProduct,
  subscribeProduct,
} from "@/lib/productCache";

const DEFAULT_DELIVERY = { type: "화물택배", fee: 0, freeThreshold: 50000 };

/**
 * 상품 목록 훅.
 *
 * 기본값은 목록용 경량 데이터(?lite=1)만 받는다. 상세 본문 이미지·HTML 까지
 * 필요한 어드민 화면에서는 `useProducts({ full: true })` 로 전체 데이터를 받는다.
 */
export function useProducts(options: { full?: boolean } = {}) {
  const full = options.full === true;

  // 서버(정적 빌드)와 첫 렌더 결과가 같아야 하므로 첫 상태는 정적 상품만 쓴다.
  // 저장해 둔 목록은 마운트 직후 effect 에서 덮어쓴다(하이드레이션 불일치 방지).
  const [products, setProducts] = useState<Product[]>(BASE_PRODUCTS);
  const [loading, setLoading] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);

    // 캐시(메모리/localStorage)가 있으면 먼저 그려 주고, 네트워크 결과로 다시 맞춘다.
    if (!full) {
      const cached = getCachedListOverrides();
      if (cached) setProducts(applyOverrides(BASE_PRODUCTS, cached));
    }

    const run = full ? loadFull(reloadToken > 0) : loadLite(reloadToken > 0);

    run
      .then((overrides) => {
        if (!alive) return;
        setProducts(applyOverrides(BASE_PRODUCTS, overrides));
        setIsLoaded(true);
      })
      .catch(() => {
        // 실패해도 정적 상품/캐시 데이터로 화면은 유지한다.
        if (alive) setIsLoaded(true);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [full, reloadToken]);

  /** 서버에서 다시 받아온다. */
  const refresh = useCallback(() => setReloadToken((token) => token + 1), []);

  // Update or insert product in KV & memory cache
  const updateProduct = async (productId: string, updates: Partial<Product>) => {
    // 1. Optimistic update
    setProducts((prev) => {
      const exists = prev.some((p) => p.id === productId);
      if (exists) {
        return prev.map((p) => (p.id === productId ? { ...p, ...updates } : p));
      }
      const newProduct: Product = {
        id: productId,
        name: updates.name || "새 상품",
        category: updates.category || "가구/소품",
        categoryId: updates.categoryId || "furniture",
        price: updates.price || 0,
        originalPrice: updates.originalPrice || 0,
        status: updates.status || "판매중",
        isDisplayed: updates.isDisplayed !== undefined ? updates.isDisplayed : false,
        mainImage: updates.mainImage || "",
        detailImages: updates.detailImages || [],
        options: updates.options || [],
        delivery: updates.delivery || { ...DEFAULT_DELIVERY },
        description: updates.description || "",
        detailBodyImages: updates.detailBodyImages || [],
        detailNoticeText: updates.detailNoticeText || "",
        detailHtml: updates.detailHtml || "",
        createdAt: updates.createdAt || new Date().toISOString(),
        ...updates,
      };
      return [...prev, newProduct];
    });

    // 2. Optimistic cache update (목록용 데이터만 localStorage 에 저장)
    applyLocalProductUpdate(productId, updates as ProductOverride);

    // 3. Persist to Cloudflare KV (관리자 토큰 필요)
    try {
      const res = await adminFetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          ...updates,
        }),
      });
      const data = await res.json();
      return !!data.success;
    } catch (e) {
      console.error("Failed to update product on server:", e);
      return false;
    }
  };

  // Delete product from KV & local state
  const deleteProduct = async (productId: string) => {
    // 1. Optimistic delete
    setProducts((prev) => prev.filter((p) => p.id !== productId));

    // 2. Delete from cache
    applyLocalProductDelete(productId);

    // 3. Persist delete to Cloudflare KV (관리자 토큰 필요)
    try {
      const res = await adminFetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          isDelete: true,
        }),
      });
      const data = await res.json();
      return !!data.success;
    } catch (e) {
      console.error("Failed to delete product on server:", e);
      return false;
    }
  };

  // Clear all overrides / reset to static defaults
  const clearOverrides = useCallback(async () => {
    setProducts(BASE_PRODUCTS);
    applyLocalClear();
    try {
      await adminFetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clearAll: true }),
      });
    } catch (e) {
      console.error("Failed to reset overrides:", e);
    }
  }, []);

  return {
    products,
    setProducts,
    updateProduct,
    deleteProduct,
    clearOverrides,
    refresh,
    loading,
    isLoaded,
  };
}

export type UseProductResult = {
  product: Product | undefined;
  isLoaded: boolean;
  /** 상세 본문(설명 이미지)까지 다 받았는지 */
  bodyReady: boolean;
  /** 서버가 확인해 준 "없는 상품" */
  notFound: boolean;
  /** 불러오기 실패 (네트워크 등) */
  error: boolean;
};

/**
 * 상품 1건 훅 (상세 페이지).
 *
 * 1) 정적 상품 데이터나 목록 캐시에 있으면 그 값으로 바로 그리고,
 * 2) ?id={id} 로 그 상품의 상세 데이터만 받아와 교체한다.
 */
export function useProduct(id: string): UseProductResult {
  const base = useMemo(() => BASE_PRODUCTS.find((p) => p.id === id), [id]);
  const [override, setOverride] = useState<ProductOverride | null | undefined>(undefined);
  const [isLoaded, setIsLoaded] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    setError(false);
    setOverride(getCachedProductOverride(id));
    setIsLoaded(false);

    // 갤러리까지만 먼저 도착하면 바로 그린다.
    const unsubscribe = subscribeProduct(id, (partial) => {
      if (alive) setOverride(partial);
    });

    loadProduct(id)
      .then((result) => {
        if (!alive) return;
        setOverride(result);
        setIsLoaded(true);
      })
      .catch(() => {
        if (!alive) return;
        setError(true);
        setIsLoaded(true);
      });

    return () => {
      alive = false;
      unsubscribe();
    };
  }, [id]);

  const product = useMemo(
    () => buildProduct(id, base, override ?? undefined),
    [id, base, override]
  );

  return {
    product,
    isLoaded,
    bodyReady: isLoaded,
    notFound: !error && isLoaded && !base && (override === null || override === undefined),
    error,
  };
}
