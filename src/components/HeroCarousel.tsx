'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';

type HeroSlide = {
  id: string;
  name: string;
  image: string;
  href: string;
  layout: 'cover' | 'portrait-left' | 'portrait-right';
};

const SLIDES: HeroSlide[] = [
  {
    id: 'cat-paw',
    name: '캣타워 위 고양이가 손에 발을 얹은 모습',
    image: '/images/hero-cat-paw.svg',
    href: '/shop',
    layout: 'cover',
  },
  {
    id: 'cat-two',
    name: '아치 캣타워의 두 층에 앉은 고양이 두 마리',
    image: '/images/hero-cat-two.svg',
    href: '/shop',
    layout: 'portrait-right',
  },
  {
    id: 'cat-corner',
    name: '투명 해먹에 앉은 고양이와 코너 캣타워',
    image: '/images/hero-cat-corner.svg',
    href: '/shop',
    layout: 'portrait-left',
  },
  {
    id: 'cat-arch',
    name: '아치 캣타워 선반에 앉은 고양이',
    image: '/images/hero-cat-arch.svg',
    href: '/shop',
    layout: 'cover',
  },
  {
    id: 'main-dog',
    name: '카노카노 메인 반려동물',
    image: '/images/main_hero_dog.jpg?v=12',
    href: '/shop',
    layout: 'cover',
  },
];

const AUTO_SLIDE_MS = 4500;

export default function HeroCarousel() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const goTo = useCallback((index: number) => {
    setActiveIndex((index + SLIDES.length) % SLIDES.length);
  }, []);

  useEffect(() => {
    if (isPaused || SLIDES.length < 2) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const timer = window.setInterval(() => {
      if (!document.hidden) {
        setActiveIndex(current => (current + 1) % SLIDES.length);
      }
    }, AUTO_SLIDE_MS);

    return () => window.clearInterval(timer);
  }, [isPaused]);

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
      className="relative w-full rounded-md overflow-hidden h-60 xs:h-72 sm:h-auto sm:aspect-[5323/2445] mx-auto bg-[#f5f3ef]"
      role="region"
      aria-roledescription="carousel"
      aria-label="카노카노 대표 사진"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {SLIDES.map((slide, index) => {
        const isActive = index === activeIndex;

        return (
          <Link
            key={slide.id}
            href={slide.href}
            aria-label="카노카노 상품 보기"
            aria-hidden={!isActive}
            tabIndex={isActive ? 0 : -1}
            className={`absolute inset-0 block transition-opacity duration-700 ${
              isActive ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
            }`}
          >
            {slide.layout !== 'cover' ? (
              <>
                <span className="absolute inset-0 bg-[#f5f3ef]" />
                <img
                  src={slide.image}
                  alt={slide.name}
                  className={`absolute inset-y-0 h-full w-[62%] sm:w-[52%] object-contain ${
                    slide.layout === 'portrait-left' ? 'left-0 object-left' : 'right-0 object-right'
                  }`}
                />
                <span className={`absolute top-1/2 -translate-y-1/2 text-left text-[#27397d] ${
                  slide.layout === 'portrait-left' ? 'right-5 sm:right-12' : 'left-5 sm:left-12'
                }`}>
                  <span className="block text-[10px] sm:text-xs font-semibold tracking-[0.22em] opacity-70">CANO CANO</span>
                  <span className="mt-2 block text-lg sm:text-3xl font-bold leading-tight">고양이를 위한<br />원목 가구</span>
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
        {SLIDES.map((slide, index) => (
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
    </div>
  );
}
