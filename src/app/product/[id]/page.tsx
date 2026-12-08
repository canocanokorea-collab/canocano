import React from 'react';
import productsData from '@/data/products.json';
import { Product } from '@/types';
import ProductDetailClient from '@/components/ProductDetailClient';

export function generateStaticParams() {
  const products = productsData as Product[];
  const existingIds = products.map((product) => ({
    id: product.id,
  }));
  // Pre-generate dynamic slots 30 to 100 for newly duplicated / added products
  const extraSlots = Array.from({ length: 71 }, (_, i) => ({
    id: (30 + i).toString(),
  }));
  return [...existingIds, ...extraSlots];
}

// 상품 데이터는 상품 번호만 넘기고, 실제 내용은 클라이언트에서
// /api/products?id={id} 로 그 상품 1건만 받아온다 (10.8MB 전체 다운로드 제거).
export default function ProductDetailPage({ params }: { params: { id: string } }) {
  return <ProductDetailClient productId={params.id} />;
}
