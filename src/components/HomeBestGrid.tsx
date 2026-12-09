"use client";

import React from "react";
import ProductCard from "@/components/ProductCard";
import { useProducts } from "@/lib/useProducts";
import { Product } from "@/types";
import { categoryRank, compareRegisteredFirst, normalizeCategory } from "@/lib/productOrder";

/** 메인 BEST 진열 수 */
const BEST_LIMIT = 8;

/**
 * BEST 는 브랜드 대표 상품 자리라서 3D 프린팅 소품(ACC)보다 원목 가구를 먼저 보여준다.
 * 카테고리 순서대로만 잘라 쓰면 캣타워 일곱 개로 8칸이 다 차서 우드 테이블이 보이지 않으므로,
 * 대표 라인별로 가져갈 자리 수를 정해 둔다. (캣타워 4 · 테이블/식탁 2 · 원목 하우스 1 · 원목 스텝 1)
 * 해당 카테고리 상품이 모자라면 남는 자리는 다른 가구, 그다음 리필·ACC 순서로 채운다.
 */
const BEST_QUOTA: Record<string, number> = {
  '캣타워': 4,
  '테이블/식탁': 2,
  '원목 하우스': 1,
  '원목 스텝': 1,
};

/** 노출 중인 판매중/품절 상품만 BEST 후보로 본다 */
function isSellable(product: Product): boolean {
  return product.isDisplayed !== false && (product.status === "판매중" || product.status === "품절");
}

function pickBestProducts(products: Product[]): Product[] {
  const sellable = products.filter(isSellable);

  // 카테고리별로 묶고, 각 묶음은 최근 등록 순으로 정렬한다.
  const groups = new Map<string, Product[]>();
  sellable.forEach((product) => {
    const key = normalizeCategory(product.category);
    const list = groups.get(key);
    if (list) list.push(product);
    else groups.set(key, [product]);
  });
  groups.forEach((list) => list.sort(compareRegisteredFirst));

  const picked: Product[] = [];
  const pickedIds = new Set<string>();
  const pick = (product: Product) => {
    if (picked.length >= BEST_LIMIT || pickedIds.has(product.id)) return;
    picked.push(product);
    pickedIds.add(product.id);
  };

  // 1) 카테고리 순서대로 정해 둔 자리만큼 먼저 가져온다.
  const categoryKeys = Array.from(groups.keys()).sort((a, b) => categoryRank(a) - categoryRank(b));
  categoryKeys.forEach((key) => {
    const quota = BEST_QUOTA[key] || 0;
    if (quota > 0) (groups.get(key) || []).slice(0, quota).forEach(pick);
  });

  // 2) 남는 자리는 카테고리 순서 → 최근 등록 순으로 채운다. (리필·ACC 는 카테고리 순서상 맨 뒤)
  sellable
    .slice()
    .sort((a, b) => categoryRank(a.category) - categoryRank(b.category) || compareRegisteredFirst(a, b))
    .forEach(pick);

  return picked;
}

export default function HomeBestGrid() {
  const { products } = useProducts();

  // 메인 화면 대표 상품: 원목 가구 우선, 최대 8개
  const displayProducts = pickBestProducts(products);

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5 sm:gap-6">
      {displayProducts.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
