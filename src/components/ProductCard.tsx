'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Product } from '@/types';
import { prefetchProduct } from '@/lib/productCache';

interface ProductCardProps {
  product: Product;
}

export default function ProductCard({ product }: ProductCardProps) {
  const isSoldOut = product.status === '품절';
  const isAccessory = product.category === 'ACC' || product.categoryId?.includes('ACC');
  // 상품명에 '플러스(PLUS)'가 들어간 상품은 썸네일 우측 상단에 PLUS 배지를 붙인다
  const isPlus = /플러스|plus/i.test(product.name);
  const hasDiscount = product.originalPrice > product.price;
  const discountPercent = hasDiscount
    ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
    : 0;

  // 상세 페이지에 들어가기 전에 그 상품 데이터를 미리 받아 둔다 (손가락/마우스가 닿는 순간)
  const handlePrefetch = () => prefetchProduct(product.id);

  return (
    <div className="group relative flex flex-col bg-white rounded-lg overflow-hidden border border-brand-border/60 hover:border-[#27397d]/30 transition-all duration-300 hover:shadow-md">
      <Link
        href={`/product/${product.id}`}
        onMouseEnter={handlePrefetch}
        onFocus={handlePrefetch}
        onTouchStart={handlePrefetch}
        className="block relative aspect-[3/4] overflow-hidden bg-[#F5F5F5]"
      >
        {product.mainImage ? (
          <Image
            src={product.mainImage}
            alt={product.name}
            fill
            sizes="(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 25vw"
            className={`object-cover transition-transform duration-500 ${isAccessory ? 'group-hover:scale-105' : 'scale-110 group-hover:scale-115'}`}
          />
        ) : (
          <div className="absolute inset-0 bg-[#F5F5F5]" aria-hidden="true" />
        )}
      </Link>

      {isPlus && (
        <span className="pointer-events-none absolute top-3 right-3 z-10 rounded-none bg-[#a7f99e] px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#27397d]">
          PLUS
        </span>
      )}

      <div className="p-3.5 sm:p-4 flex flex-col flex-1 justify-between space-y-2">
        {/* 상품명 & 할인율/품절 뱃지 */}
        <div className="flex items-center justify-between gap-1.5">
          <Link
            href={`/product/${product.id}`}
            className="group-hover:opacity-80 transition-opacity flex-1 min-w-0"
          >
            <h3 className="text-sm font-semibold text-[#27397d] truncate">
              {product.name}
            </h3>
          </Link>
          <div className="flex items-center space-x-1 shrink-0">
            {hasDiscount && (
              <span className="text-[10px] font-bold text-red-600 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded font-mono">
                {discountPercent}%
              </span>
            )}
            {isSoldOut && (
              <span className="text-[10px] font-bold text-gray-500 bg-gray-100 border border-gray-200 px-1.5 py-0.5 rounded font-mono uppercase">
                SOLDOUT
              </span>
            )}
          </div>
        </div>

        {/* 가격 영역: 기존 가격을 세일 가격 위에 배치 */}
        <div className="flex flex-col justify-end pt-0.5">
          {hasDiscount && (
            <p className="font-mono text-xs text-[#27397d]/40 line-through leading-none mb-1">
              ₩ {product.originalPrice.toLocaleString()}
            </p>
          )}
          <p className="font-mono text-sm sm:text-base font-bold text-[#27397d] tracking-tight leading-none">
            ₩ {product.price.toLocaleString()}
          </p>
        </div>
      </div>
    </div>
  );
}
