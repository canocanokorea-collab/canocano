'use client';

import React, { useEffect, useId } from 'react';
import { PlateOption, WOODS, WoodOption, formatLegHeight } from '@/lib/customTable';

/* ------------------------------------------------------------------
   CUSTOM 원목 식탁 × 반투명 PETG 자석 상판 — 실시간 미리보기
   실제 촬영한 원목 식탁 스튜디오 컷 위에, 상판 4꼭짓점을 퍼스펙티브에
   맞춰 반투명 PETG 상판(색·홈·각인)을 겹쳐 그린다.
------------------------------------------------------------------ */

const IMG_W = 1000;
const IMG_H = 914;

/* 상판(원목 상면) 4꼭짓점 — 1000×914 기준, 네 색 모두 동일 구도 */
const P_LEFT: [number, number] = [126.5, 285.1]; // u=0, v=1 (왼쪽 뒤)
const P_BACK: [number, number] = [643.3, 206.6]; // u=1, v=1 (뒤)
const P_RIGHT: [number, number] = [862.0, 291.2]; // u=1, v=0 (오른쪽 앞)
const P_NEAR: [number, number] = [315.6, 379.4]; // u=0, v=0 (가장 가까운 앞)

/* 다리 높이를 반영해 세로로 늘이고 줄일 때 자르는 경계 (상판 아래) */
const SLICE_Y = 457;
/* 다리 끝(바닥) 위치 — 프레임 아래 여백을 일정하게 두기 위해 쓴다 */
const LEG_BOTTOM_Y = 860;
const FLOOR_MARGIN = 44;
/* 상판 '살짝 들어보기' 상승량 */
const LIFT = 38;
/* PETG 상판 여백 (u: 폭, v: 깊이 비율) */
const U0 = 0.04;
const U1 = 0.96;
const V0 = 0.055;
const V1 = 0.945;
/* 기본 다리 높이(cm) — 실제 제품 기준 */
const LEG_REF_CM = 25;

type Pt = [number, number];

/** 상판 평면 좌표(u: 폭 0~1, v: 깊이 0~1) → 화면 좌표 */
function planePoint(u: number, v: number): Pt {
  const bx = P_LEFT[0] + (P_BACK[0] - P_LEFT[0]) * u;
  const by = P_LEFT[1] + (P_BACK[1] - P_LEFT[1]) * u;
  const fx = P_NEAR[0] + (P_RIGHT[0] - P_NEAR[0]) * u;
  const fy = P_NEAR[1] + (P_RIGHT[1] - P_NEAR[1]) * u;
  return [fx + (bx - fx) * v, fy + (by - fy) * v];
}

const fmt = (p: Pt) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
const polygon = (pts: Pt[]) => pts.map(fmt).join(' ');
const rectOnPlane = (u0: number, u1: number, v0: number, v1: number) =>
  polygon([planePoint(u0, v0), planePoint(u1, v0), planePoint(u1, v1), planePoint(u0, v1)]);

/** 상판 위의 원(홈)을 퍼스펙티브에 맞춰 폴리곤으로 그린다 */
function circleOnPlane(cu: number, cv: number, ru: number, rv: number, n = 72) {
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push(planePoint(cu + Math.cos(a) * ru, cv + Math.sin(a) * rv));
  }
  return polygon(pts);
}

const PLATE_POLY = rectOnPlane(U0, U1, V0, V1);
const FROST_POLY = rectOnPlane(U0 + 0.012, U1 - 0.012, V0 + 0.02, V1 - 0.02);

/* PETG 상판 두께 5mm — 원목 상판 15mm의 1/3, 원근에 따라 보이는 두께가 달라진다 */
const plateEdge = (p0: Pt, p1: Pt, t0: number, t1: number) =>
  polygon([p0, p1, [p1[0], p1[1] + t1], [p0[0], p0[1] + t0]]);

const PLATE_FRONT = plateEdge(planePoint(U0, V0), planePoint(U1, V0), 11, 6.5);
const PLATE_LEFT = plateEdge(planePoint(U0, V1), planePoint(U0, V0), 5.5, 11);

/* 상판 앞 모서리 각도 — 각인 기준선 */
const FRONT_ANGLE = (Math.atan2(P_RIGHT[1] - P_NEAR[1], P_RIGHT[0] - P_NEAR[0]) * 180) / Math.PI;
/* 가로 1mm / 깊이 1mm 가 화면에서 차지하는 픽셀 */
const PX_PER_MM_X = 1.223;
const PX_PER_MM_Y = 0.836;

const ENGRAVE_PT = planePoint(0.5, 0.15);
const ENGRAVE_SIZE = 18; // mm

/** 홈 중심 (u) · 반지름 — 2구 고정 */
const GROOVE_V = 0.5;
const GROOVE_RU = 65 / 450; // 지름 130mm
const GROOVE_RV = (GROOVE_RU * 450) / 260;

/* 상판 네 모서리에 매립된 8mm 은색 네오디뮴 자석 (직경 8mm = 450×260 대비) */
const MAGNET_R = { u: 4 / 450, v: 4 / 260 };
const MAGNET_UV: [number, number][] = [
  [0.078, 0.135],
  [0.922, 0.135],
  [0.078, 0.865],
  [0.922, 0.865],
];

export type TablePreviewProps = {
  wood: WoodOption;
  plate: PlateOption;
  holes: 1 | 2;
  engraving: string;
  /** 다리 높이(cm) — 미리보기 다리 길이에 반영된다 */
  legHeightCm: number;
  lifted: boolean;
  className?: string;
};

export default function TablePreview({
  wood,
  plate,
  holes,
  engraving,
  legHeightCm,
  lifted,
  className,
}: TablePreviewProps) {
  /* 색을 바꿀 때 사진이 비어 보이지 않도록 네 색을 미리 받아 둔다 */
  useEffect(() => {
    WOODS.forEach((w) => {
      const img = new window.Image();
      img.src = w.image;
    });
  }, []);

  const uid = useId().replace(/[:]/g, '');
  const id = (key: string) => `${key}-${uid}`;
  const name = engraving.trim().slice(0, 10);
  const showName = name.length > 0;

  /* 다리 높이 → 세로 배율. 기준 25cm를 1로 두고 비례해 늘고 줄되,
     화면이 뭉개지지 않도록 극단값만 살짝 눌러 준다. */
  const k = Math.min(1.4, Math.max(0.3, Math.max(legHeightCm, 1) / LEG_REF_CM));
  const viewH = SLICE_Y + (LEG_BOTTOM_Y - SLICE_Y) * k + FLOOR_MARGIN;

  const grooveCenters = holes === 1 ? [0.5] : [0.5 - 0.193, 0.5 + 0.193];
  /* 투명 상판은 원목 결이 더 비치도록, 색 상판은 색이 읽히도록 */
  const tintOpacity = plate.id === 'clear' ? 0.12 : 0.26;

  return (
    <svg
      viewBox={`0 0 ${IMG_W} ${viewH.toFixed(1)}`}
      className={className}
      role="img"
      aria-label={`${wood.name} 원목 식탁과 ${plate.name} PETG 상판, ${holes}구, 다리 높이 ${formatLegHeight(
        legHeightCm
      )}cm 미리보기`}
    >
      <defs>
        <clipPath id={id('legsClip')}>
          <rect x="0" y={SLICE_Y - 1} width={IMG_W} height={viewH - SLICE_Y + 1} />
        </clipPath>
        <clipPath id={id('plateClip')}>
          <polygon points={PLATE_POLY} />
        </clipPath>
        <linearGradient id={id('plateGloss')} x1="0.05" y1="1" x2="0.9" y2="0">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.22" />
          <stop offset="28%" stopColor="#ffffff" stopOpacity="0.03" />
          <stop offset="56%" stopColor="#ffffff" stopOpacity="0.13" />
          <stop offset="78%" stopColor="#ffffff" stopOpacity="0.02" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.2" />
        </linearGradient>
        <linearGradient id={id('magnetMetal')} x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0%" stopColor="#fdfefe" />
          <stop offset="38%" stopColor="#dfe3e7" />
          <stop offset="62%" stopColor="#a9b0b7" />
          <stop offset="100%" stopColor="#eef1f3" />
        </linearGradient>
        <filter id={id('plateShadow')} x="-20%" y="-40%" width="140%" height="180%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
      </defs>

      {/* 원목 식탁 — 다리 높이에 맞춰 상판 아래만 세로로 늘인다 */}
      <image href={wood.image} x="0" y="0" width={IMG_W} height={IMG_H} />
      {Math.abs(k - 1) > 0.001 && (
        <g clipPath={`url(#${id('legsClip')})`}>
          <g transform={`translate(0 ${SLICE_Y}) scale(1 ${k.toFixed(4)}) translate(0 ${-SLICE_Y})`}>
            <image href={wood.image} x="0" y="0" width={IMG_W} height={IMG_H} />
          </g>
        </g>
      )}

      {/* 원목 상판 네 모서리에 매립된 8mm 은색 자석 — PETG 상판 쪽 자석과 마주 붙는다 */}
      <g>
        {MAGNET_UV.map(([mu, mv], i) => {
          const hole = circleOnPlane(mu, mv, MAGNET_R.u * 1.45, MAGNET_R.v * 1.45);
          const disc = circleOnPlane(mu, mv, MAGNET_R.u, MAGNET_R.v);
          return (
            <g key={`wood-magnet-${i}`}>
              {/* 자석이 박힌 자리(살짝 들어간 홈) */}
              <polygon points={hole} fill="#5b5246" opacity="0.3" />
              <polygon points={disc} fill={`url(#${id('magnetMetal')})`} />
              <polygon points={disc} fill="none" stroke="#7f868d" strokeWidth="0.5" opacity="0.55" />
            </g>
          );
        })}
      </g>

      {/* 상판을 들어 올렸을 때: 자석과 상판을 잇는 정렬선 */}
      <g style={{ opacity: lifted ? 1 : 0, transition: 'opacity 400ms ease', pointerEvents: 'none' }}>
        {MAGNET_UV.map(([mu, mv], i) => {
          const [mx, my] = planePoint(mu, mv);
          return (
            <line
              key={`align-${i}`}
              x1={mx}
              y1={my}
              x2={mx}
              y2={my - LIFT}
              stroke="#27397d"
              strokeWidth="0.7"
              strokeDasharray="3 3"
              opacity="0.35"
            />
          );
        })}
      </g>

      {/* PETG 상판 */}
      <g
        style={{
          transform: lifted ? `translateY(${-LIFT}px)` : 'translateY(0px)',
          transition: 'transform 520ms cubic-bezier(.22,.68,.28,1)',
        }}
      >
        {/* 상판이 내려앉는 그림자 */}
        <polygon
          points={PLATE_POLY}
          fill="#2b2118"
          opacity="0.13"
          filter={`url(#${id('plateShadow')})`}
          transform={lifted ? 'translate(4 16)' : 'translate(3 8)'}
        />

        {/* 두께 */}
        <polygon points={PLATE_FRONT} fill={plate.tint} opacity="0.5" />
        <polygon points={PLATE_LEFT} fill={plate.tint} opacity="0.34" />

        {/* 상면: 반투명 색이 원목 위에 얇게 덮인다 */}
        <polygon points={PLATE_POLY} fill={plate.tint} opacity={tintOpacity} />

        <g clipPath={`url(#${id('plateClip')})`}>
          <polygon points={PLATE_POLY} fill={`url(#${id('plateGloss')})`} />
          {/* 가장자리 프로스트 밴드 */}
          <polygon points={FROST_POLY} fill="none" stroke="#ffffff" strokeWidth="5" opacity="0.09" />

          {/* 얕은 원형 홈 */}
          {grooveCenters.map((cu, i) => (
            <g key={`groove-${i}`}>
              <polygon
                points={circleOnPlane(cu, GROOVE_V, GROOVE_RU, GROOVE_RV)}
                fill={plate.deep}
                opacity="0.22"
                transform="translate(0 -2.4)"
              />
              <polygon
                points={circleOnPlane(cu, GROOVE_V, GROOVE_RU, GROOVE_RV)}
                fill="none"
                stroke={plate.deep}
                strokeWidth="1.1"
                opacity="0.38"
              />
              <polygon
                points={circleOnPlane(cu, GROOVE_V + 0.008, GROOVE_RU * 0.94, GROOVE_RV * 0.94)}
                fill="#ffffff"
                opacity="0.05"
              />
              <polygon
                points={circleOnPlane(cu, GROOVE_V + 0.008, GROOVE_RU * 0.94, GROOVE_RV * 0.94)}
                fill="none"
                stroke={plate.light}
                strokeWidth="0.9"
                opacity="0.35"
              />
            </g>
          ))}
        </g>

        <polygon points={PLATE_POLY} fill="none" stroke="#ffffff" strokeWidth="1.2" opacity="0.38" />

        {/* PETG 상판 네 모서리에 매립된 8mm 은색 자석 */}
        {MAGNET_UV.map(([mu, mv], i) => {
          const hole = circleOnPlane(mu, mv, MAGNET_R.u * 1.5, MAGNET_R.v * 1.5);
          const disc = circleOnPlane(mu, mv, MAGNET_R.u, MAGNET_R.v);
          return (
            <g key={`plate-magnet-${i}`}>
              <polygon points={hole} fill={plate.deep} opacity="0.14" />
              <polygon points={disc} fill={`url(#${id('magnetMetal')})`} opacity="0.92" />
              {/* 5mm 아크릴 아래에 묻힌 느낌 — 살짝 뿌옇게 덮는다 */}
              <polygon points={disc} fill="#ffffff" opacity="0.16" />
              <polygon points={disc} fill="none" stroke="#ffffff" strokeWidth="0.45" opacity="0.6" />
            </g>
          );
        })}

        {/* 상판 각인 — 앞 모서리와 같은 방향, 깊이만큼 눌러 눕힌다 */}
        {showName && (
          <g
            transform={`translate(${ENGRAVE_PT[0].toFixed(1)} ${ENGRAVE_PT[1].toFixed(
              1
            )}) rotate(${FRONT_ANGLE.toFixed(2)}) scale(1 ${(PX_PER_MM_Y / PX_PER_MM_X).toFixed(3)})`}
          >
            <text
              textAnchor="middle"
              fontSize={ENGRAVE_SIZE * PX_PER_MM_X}
              fontWeight={600}
              letterSpacing="0.06em"
              fill="#2a2118"
              opacity="0.3"
              transform="translate(0 1.2)"
            >
              {name}
            </text>
            <text
              textAnchor="middle"
              fontSize={ENGRAVE_SIZE * PX_PER_MM_X}
              fontWeight={600}
              letterSpacing="0.06em"
              fill="#ffffff"
              opacity="0.88"
            >
              {name}
            </text>
          </g>
        )}
      </g>

    </svg>
  );
}
