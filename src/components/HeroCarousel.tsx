'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useProducts } from '@/lib/useProducts';
import { normalizeCategory } from '@/lib/productOrder';

type HeroSlide = {
  id: string;
  name: string;
  image: string;
  href: string;
  kind: 'main' | 'cat-tower';
};

const CAT_TOWER_PRIORITY = ['아치 캣타워 플러스', '오벌 캣타워 - 블랙', '파티션 캣타워', '조인 캣타워', '베베블 코너 캣타워'];
const AUTO_SLIDE_MS = 4500;

function catTowerRank(name: string) {
  const index = CAT_TOWER_PRIORITY.findIndex(priority => name.includes(priority));
  return index === -1 ? CAT_TOWER_PRIORITY.length : index;
}

export default function HeroCarousel() {
  const { products } = useProducts();
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const slides = useMemo<HeroSlide[]>(() => {
    const catTowers = products
      .filter(product => normalizeCategory(product.category) === '캣타워' && product.isDisplayed !== false && product.mainImage)
      .sort((a, b) => catTowerRank(a.name) - catTowerRank(b.name))
      .slice(0, 4)
      .map(product => ({
        id: `cat-tower-${product.id}`,
        name: product.name,
        image: product.mainImage,
        href: `/product/${product.id}`,
        kind: 'cat-tower' as const,
      }));

    return [
      {
        id: 'main-dog',
        name: '카노카노 메인 반려동물',
        image: '/images/main_hero_dog.jpg?v=12',
        href: '/shop',
        kind: 'main' as const,
      },
      ...catTowers,
    ];
  }, [products]);

  const goTo = useCallback(
    (index: number) => {
      setActiveIndex((index + slides.length) % slides.length);
    },
    [slides.length]
  );

  useEffect(() => {
    if (activeIndex >= slides.length) setActiveIndex(0);
  }, [activeIndex, slides.length]);

  useEffect(() => {
    if (isPaused || slides.length < 2) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const timer = window.setInterval(() => {
      if (!document.hidden) {
        setActiveIndex(current => (current + 1) % slides.length);
      }
    }, AUTO_SLIDE_MS);

    return () => window.clearInterval(timer);
  }, [isPaused, slides.length]);

  const handleTouchStart = (event: React.TouchEvent) => {
    touchStartX.current = event.touches[0]?.clientX ?? null;
    setIsPaused(true);
  };

  const handleTouchEnd = (event: React.TouchEvent) => {
    const startX = touchStartX.current;
    const endX = event.changedTouches[0]?.clientX;
    touchStartX.current = null;
    setIsPaused(false);

    if (startX === null || endX === undefined) return;
    const distance = endX - startX;
    if (Math.abs(distance) < 40) return;
    goTo(activeIndex + (distance < 0 ? 1 : -1));
  };

  return (
    <div
      className="relative w-full rounded-md overflow-hidden h-60 xs:h-72 sm:h-auto sm:aspect-[5323/2445] mx-auto bg-[#f4f4f2]"
      role="region"
      aria-roledescription="carousel"
      aria-label="카노카노 대표 상품"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {slides.map((slide, index) => {
        const isActive = index === activeIndex;

        return (
          <Link
            key={slide.id}
            href={slide.href}
            aria-label={slide.kind === 'cat-tower' ? `${slide.name} 상품 보기` : '카노카노 상품 보기'}
            aria-hidden={!isActive}
            tabIndex={isActive ? 0 : -1}
            className={`absolute inset-0 block transition-opacity duration-700 ${
              isActive ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
            }`}
          >
            {slide.kind === 'cat-tower' ? (
              <>
                <img
                  src={slide.image}
                  alt=""
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-35"
                />
                <span className="absolute inset-0 bg-gradient-to-r from-white/85 via-white/35 to-transparent" />
                <img
                  src={slide.image}
                  alt={slide.name}
                  className="absolute inset-y-0 right-0 h-full w-[58%] sm:w-[46%] object-contain object-center drop-shadow-sm"
                />
                <span className="absolute left-4 sm:left-8 bottom-5 sm:bottom-8 max-w-[52%] text-left">
                  <span className="block text-[10px] sm:text-xs font-semibold tracking-[0.18em] text-[#27397d]/70">CAT TOWER</span>
                  <span className="mt-1 block text-base sm:text-2xl font-bold leading-tight text-[#27397d]">{slide.name}</span>
                </span>
              </>
            ) : (
              <img
                src={slide.image}
                alt={slide.name}
                className="w-full h-full object-cover object-center block"
              />
            )}
          </Link>
        );
      })}

      {slides.length > 1 && (
        <>
          <button
            type="button"
            aria-label="이전 사진"
            onClick={() => goTo(activeIndex - 1)}
            className="absolute left-2 sm:left-3 top-1/2 z-20 -translate-y-1/2 rounded-full bg-white/80 p-1.5 text-[#27397d] shadow-sm backdrop-blur transition hover:bg-white"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            aria-label="다음 사진"
            onClick={() => goTo(activeIndex + 1)}
            className="absolute right-2 sm:right-3 top-1/2 z-20 -translate-y-1/2 rounded-full bg-white/80 p-1.5 text-[#27397d] shadow-sm backdrop-blur transition hover:bg-white"
          >
            <ChevronRight size={18} />
          </button>
          <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5" aria-label="슬라이드 선택">
            {slides.map((slide, index) => (
              <button
                key={slide.id}
                type="button"
                aria-label={`${index + 1}번 사진 보기`}
                aria-current={index === activeIndex}
                onClick={() => goTo(index)}
                className={`h-1.5 rounded-full shadow-sm transition-all ${
                  index === activeIndex ? 'w-6 bg-[#27397d]' : 'w-1.5 bg-white/85 hover:bg-white'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
