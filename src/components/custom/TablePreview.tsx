'use client';

import React, { useId } from 'react';
import { PlateOption, WoodOption, formatLegHeight } from '@/lib/customTable';

/* ------------------------------------------------------------------
   CUSTOM 원목 식탁 × 반투명 PETG 자석 상판 — 실시간 3/4 뷰 미리보기
   월드 좌표(x: 폭, y: 깊이, z: 높이)를 아이소메트릭으로 투영해
   다리·상판·홈·각인·자석 레이어를 한 장면로 그린다.
------------------------------------------------------------------ */

const COS = 0.93;
const SIN = 0.42;

const W = 150; // 폭
const D = 66; // 깊이
const TT = 8; // 원목 상판 두께
const LEG = 9; // 다리 두께
const IN = 3.5; // 다리 안쪽 여백
const AP_H = 11; // 앞 걸레받이(아래 레일) 높이
const AP_IN = 4.2; // 레일이 앞면에서 들어간 깊이

const P_INSET = 3; // PETG 상판 여백
const P_GAP = 0.6; // 원목 상판과의 자석 간격
const P_T = 2; // PETG 상판 두께
const LIFT = 5.5; // '살짝 들어보기' 상승량(월드 단위)

const GROOVE_Y = 29; // 홈 중심(뒤쪽으로 살짝)
const GROOVE_DEPTH = 2.4;

/* 다리 높이(cm) → 월드 높이
   기준 12cm에서 기존 시안과 같은 비례(52)가 되고,
   5~35cm 전 구간이 한 화면에 담기도록 높을수록 완만하게 늘어난다. */
const LEG_REF_CM = 12;
const LEG_REF_WORLD = 52;
const LEG_CURVE = 0.75;

/* 미리보기 프레임 (viewBox 26 58 638 542 안쪽 여백) */
const FRAME = { left: 50, right: 662, top: 70, bottom: 558 };
const VIEW_W = 638;
const VIEW_H = 542;
const VIEW_X = 26;
const VIEW_Y = 58;

type P3 = [number, number, number];

const proj = (x: number, y: number, z: number): [number, number] => [
  (x - y) * COS,
  (x + y) * SIN - z,
];

const poly = (points: P3[]) =>
  points
    .map(([x, y, z]) => {
      const [sx, sy] = proj(x, y, z);
      return `${sx.toFixed(2)},${sy.toFixed(2)}`;
    })
    .join(' ');

const boxFace = (points: P3[], fill: string, opacity = 1) => (
  <polygon points={poly(points)} fill={fill} opacity={opacity} />
);

/** 앞·뒤 면 위에 나뭇결을 그린다 (수평 방향 결) */
const grainOnFace = (
  zFn: (t: number) => number,
  y: number,
  x0: number,
  x1: number,
  count: number,
  color: string,
  opacity: number,
  seed: number
) => {
  const lines: React.ReactNode[] = [];
  for (let i = 0; i < count; i++) {
    const z = zFn((i + 0.5) / count);
    let d = '';
    for (let x = x0 + 1; x <= x1 - 1; x += 4) {
      const zz = z + Math.sin(x / 17 + i * 2.1 + seed) * 0.18;
      const [sx, sy] = proj(x, y, zz);
      d += `${x === x0 + 1 ? 'M' : 'L'}${sx.toFixed(2)} ${sy.toFixed(2)}`;
    }
    lines.push(
      <path
        key={i}
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={0.35}
        opacity={opacity * (0.6 + (i % 3) * 0.2)}
        strokeLinecap="round"
      />
    );
  }
  return lines;
};

export type TablePreviewProps = {
  wood: WoodOption;
  plate: PlateOption;
  holes: 1 | 2;
  engraving: string;
  /** 다리 높이(cm) — 입력값에 따라 다리 4개의 세로 길이가 바뀐다 */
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
  const uid = useId().replace(/[:]/g, '');
  const id = (s: string) => `${s}-${uid}`;
  const name = engraving.trim().slice(0, 10);
  const showName = name.length > 0;

  /* 다리 높이 반영 — 다리 윗면(상판 아랫면)까지의 월드 높이 */
  const legWorld =
    LEG_REF_WORLD * Math.pow(Math.max(legHeightCm, 1) / LEG_REF_CM, LEG_CURVE);
  const H = legWorld + TT; // 원목 상판 상면 높이
  const PL_Z0 = H + P_GAP;
  const PL_Z1 = PL_Z0 + P_T;

  /* 높이가 바뀌어도 프레임을 벗어나지 않게 카메라를 맞춘다.
     바닥(앞쪽 아래 모서리)은 고정하고, 세로로 길어질수록 살짝 멀어져 멈춘다. */
  const projW = (W + D) * COS;
  const projH = (W + D) * SIN + PL_Z1 + LIFT;
  const scale = Math.min(
    (FRAME.right - FRAME.left) / projW,
    (FRAME.bottom - FRAME.top) / projH
  );
  const OX = VIEW_X + VIEW_W / 2 - ((W - D) / 2) * COS * scale;
  const OY = FRAME.bottom - (W + D) * SIN * scale;

  const px0 = P_INSET;
  const px1 = W - P_INSET;
  const py0 = P_INSET;
  const py1 = D - P_INSET;

  const plateTop = poly([
    [px0, py0, PL_Z1],
    [px1, py0, PL_Z1],
    [px1, py1, PL_Z1],
    [px0, py1, PL_Z1],
  ]);
  const plateFront = poly([
    [px0, py1, PL_Z0],
    [px1, py1, PL_Z0],
    [px1, py1, PL_Z1 + 0.3],
    [px0, py1, PL_Z1 + 0.3],
  ]);
  const plateSide = poly([
    [px1, py0, PL_Z0],
    [px1, py1, PL_Z0],
    [px1, py1, PL_Z1 + 0.3],
    [px1, py0, PL_Z1 + 0.3],
  ]);

  const grooveDefs =
    holes === 1
      ? [{ cx: W / 2, r: 26 }]
      : [
          { cx: W / 2 - 29, r: 24 },
          { cx: W / 2 + 29, r: 24 },
        ];

  // 원형 홈: 상면 평면의 원은 화면에서 축이 정렬된 타원으로 투영된다
  const eyeRx = (r: number) => r * COS * Math.SQRT2;
  const eyeRy = (r: number) => r * SIN * Math.SQRT2;

  const magnets: P3[] = [
    [px0 + 10, py0 + 10, 0],
    [px1 - 10, py0 + 10, 0],
    [px0 + 10, py1 - 10, 0],
    [px1 - 10, py1 - 10, 0],
  ];

  const [ex, ey] = proj(W / 2, py1 - 3.4, PL_Z1); // 상판 각인 기준점
  const [ax, ay] = proj(W / 2, D - AP_IN, H - TT - AP_H / 2 - 1.2); // 앞면 각인 기준점

  return (
    <svg
      viewBox={`${VIEW_X} ${VIEW_Y} ${VIEW_W} ${VIEW_H}`}
      className={className}
      role="img"
      aria-label={`${wood.name} 원목 프레임과 ${plate.name} PETG 상판, ${holes}구, 다리 높이 ${formatLegHeight(legHeightCm)}cm 미리보기`}
    >
      <defs>
        <linearGradient id={id('bg')} x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="52%" stopColor="#faf8f3" />
          <stop offset="100%" stopColor="#f0ede6" />
        </linearGradient>
        <radialGradient id={id('floor')} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#4a3a2a" stopOpacity="0.20" />
          <stop offset="55%" stopColor="#4a3a2a" stopOpacity="0.07" />
          <stop offset="100%" stopColor="#4a3a2a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('ambient')} cx="50%" cy="42%" r="58%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('gloss')} x1="0" y1="0" x2="0.9" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.62" />
          <stop offset="26%" stopColor="#ffffff" stopOpacity="0.16" />
          <stop offset="54%" stopColor="#ffffff" stopOpacity="0.02" />
          <stop offset="76%" stopColor="#ffffff" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.04" />
        </linearGradient>
        <linearGradient id={id('plateEdge')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={plate.light} stopOpacity="0.85" />
          <stop offset="100%" stopColor={plate.tint} stopOpacity="0.55" />
        </linearGradient>
        <linearGradient id={id('woodTop')} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0%" stopColor={wood.top} />
          <stop offset="100%" stopColor={wood.front} />
        </linearGradient>
        <clipPath id={id('clipTop')}>
          <polygon points={poly([[0, 0, H], [W, 0, H], [W, D, H], [0, D, H]])} />
        </clipPath>
        <clipPath id={id('clipPlate')}>
          <polygon points={plateTop} />
        </clipPath>
        <filter id={id('blur')} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
        <filter id={id('blurSm')} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
      </defs>

      <rect x="-40" y="-40" width="760" height="700" fill={`url(#${id('bg')})`} />
      <ellipse cx="330" cy="470" rx="300" ry="130" fill={`url(#${id('ambient')})`} />

      <g transform={`translate(${OX.toFixed(2)} ${OY.toFixed(2)}) scale(${scale.toFixed(4)})`}>
        {/* 바닥 그림자 */}
        <ellipse
          cx={proj(W / 2, D / 2 + 6, 0)[0]}
          cy={proj(W / 2, D / 2 + 6, 0)[1] + 2}
          rx={112}
          ry={30}
          fill={`url(#${id('floor')})`}
          filter={`url(#${id('blur')})`}
        />

        {/* 뒤쪽 다리 */}
        {[
          [IN, IN],
          [IN, D - IN - LEG],
        ].map(([lx, ly], i) => (
          <g key={`backleg-${i}`}>
            {boxFace(
              [
                [lx, ly + LEG, 0],
                [lx + LEG, ly + LEG, 0],
                [lx + LEG, ly + LEG, H - TT],
                [lx, ly + LEG, H - TT],
              ],
              wood.front
            )}
            {boxFace(
              [
                [lx + LEG, ly, 0],
                [lx + LEG, ly + LEG, 0],
                [lx + LEG, ly + LEG, H - TT],
                [lx + LEG, ly, H - TT],
              ],
              wood.side
            )}
            {grainOnFace(
              (t) => t * (H - TT),
              ly + LEG,
              lx,
              lx + LEG,
              3,
              wood.grain,
              0.35,
              i * 1.7
            )}
          </g>
        ))}

        {/* 걸레받이(레일) — 앞면 각인 자리 */}
        {boxFace(
          [
            [W - AP_IN, IN + LEG - 1, H - TT - AP_H],
            [W - AP_IN, D - IN - LEG + 1, H - TT - AP_H],
            [W - AP_IN, D - IN - LEG + 1, H - TT + 0.35],
            [W - AP_IN, IN + LEG - 1, H - TT + 0.35],
          ],
          wood.side
        )}
        {boxFace(
          [
            [IN + LEG - 1, D - AP_IN, H - TT - AP_H],
            [W - IN - LEG + 1, D - AP_IN, H - TT - AP_H],
            [W - IN - LEG + 1, D - AP_IN, H - TT + 0.35],
            [IN + LEG - 1, D - AP_IN, H - TT + 0.35],
          ],
          wood.front
        )}
        {grainOnFace(
          (t) => H - TT - AP_H + t * AP_H,
          D - AP_IN,
          IN + LEG,
          W - IN - LEG,
          4,
          wood.grain,
          0.3,
          3.1
        )}
        {/* 앞면 각인 */}
        {showName && (
          <g transform={`matrix(${COS} ${SIN} 0 1 ${ax.toFixed(2)} ${ay.toFixed(2)})`}>
            <text
              textAnchor="middle"
              fontSize={3.9}
              fontWeight={600}
              letterSpacing="0.55"
              fill={wood.ink}
              opacity={0.9}
            >
              {name}
            </text>
            <text
              textAnchor="middle"
              fontSize={3.9}
              fontWeight={600}
              letterSpacing="0.55"
              fill={wood.top}
              opacity={0.32}
              transform="translate(0 0.3)"
            >
              {name}
            </text>
          </g>
        )}

        {/* 앞쪽 다리 */}
        {[
          [W - IN - LEG, IN],
          [W - IN - LEG, D - IN - LEG],
        ].map(([lx, ly], i) => (
          <g key={`frontleg-${i}`}>
            {boxFace(
              [
                [lx, ly + LEG, 0],
                [lx + LEG, ly + LEG, 0],
                [lx + LEG, ly + LEG, H - TT],
                [lx, ly + LEG, H - TT],
              ],
              wood.front
            )}
            {boxFace(
              [
                [lx + LEG, ly, 0],
                [lx + LEG, ly + LEG, 0],
                [lx + LEG, ly + LEG, H - TT],
                [lx + LEG, ly, H - TT],
              ],
              wood.side
            )}
            {grainOnFace(
              (t) => t * (H - TT),
              ly + LEG,
              lx,
              lx + LEG,
              3,
              wood.grain,
              0.4,
              i * 2.3 + 0.8
            )}
          </g>
        ))}

        {/* 다리 높이 치수 가이드 — 앞쪽 다리 오른편 */}
        {(() => {
          const gy = D - IN - LEG / 2;
          const [gx, gy0] = proj(W, gy, 0);
          const gy1 = gy0 - legWorld;
          const x = gx + 18 / scale;
          const cap = 4.5 / scale;
          const fs = 11.5 / scale;
          const stroke = 0.85 / scale;
          const mid = (gy0 + gy1) / 2;
          return (
            <g
              aria-hidden="true"
              style={{ pointerEvents: 'none' }}
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            >
              <line
                x1={x}
                y1={gy0}
                x2={x}
                y2={gy1}
                stroke="#27397d"
                strokeWidth={stroke}
                strokeDasharray={`${2 / scale} ${2.2 / scale}`}
                opacity={0.5}
              />
              {[gy0, gy1].map((y, i) => (
                <line
                  key={`cap-${i}`}
                  x1={x - cap}
                  y1={y}
                  x2={x + cap}
                  y2={y}
                  stroke="#27397d"
                  strokeWidth={stroke}
                  opacity={0.55}
                />
              ))}
              <text
                x={x + cap + 3 / scale}
                y={mid}
                dominantBaseline="middle"
                fontSize={fs}
                fill="#27397d"
                opacity={0.62}
                letterSpacing={`${0.4 / scale}`}
              >
                ↕ {formatLegHeight(legHeightCm)} cm
              </text>
            </g>
          );
        })()}

        {/* 원목 상판 — 측면, 앞면, 상면 */}
        {boxFace(
          [
            [W, 0, H - TT],
            [W, D, H - TT],
            [W, D, H + 0.35],
            [W, 0, H + 0.35],
          ],
          wood.side
        )}
        {boxFace(
          [
            [0, D, H - TT],
            [W, D, H - TT],
            [W, D, H + 0.35],
            [0, D, H + 0.35],
          ],
          wood.front
        )}
        {boxFace(
          [
            [0, 0, H],
            [W, 0, H],
            [W, D, H],
            [0, D, H],
          ],
          `url(#${id('woodTop')})`
        )}

        {/* 상면 나뭇결 (PETG 상판 너머로 비쳐 보인다) */}
        <g clipPath={`url(#${id('clipTop')})`}>
          {Array.from({ length: 14 }).map((_, i) => {
            const y0 = 1.8 + i * 4.6 + Math.sin(i * 2.1) * 1.1;
            const amp = 0.45 + ((i * 5) % 4) * 0.22;
            const thick = i % 5 === 0 ? 0.8 : 0.38;
            const op = 0.1 + ((i * 3) % 5) * 0.055;
            let d = '';
            for (let x = 1; x <= W - 1; x += 4) {
              const yy =
                y0 +
                Math.sin(x / 23 + i * 1.9) * amp +
                Math.sin(x / 8.6 + i * 0.7) * 0.24 +
                Math.sin(x / 3.1 + i) * 0.08;
              const [sx, sy] = proj(x, yy, H);
              d += `${x === 1 ? 'M' : 'L'}${sx.toFixed(2)} ${sy.toFixed(2)}`;
            }
            return (
              <path
                key={i}
                d={d}
                fill="none"
                stroke={wood.grain}
                strokeWidth={thick}
                opacity={op}
                strokeLinecap="round"
              />
            );
          })}
          {/* 넓게 번지는 결 띠 */}
          {[
            [0.34, 0.06],
            [0.62, 0.045],
          ].map(([t, o], i) => {
            const y0 = 8 + t * (D - 16);
            let d = '';
            for (let x = 1; x <= W - 1; x += 5) {
              const yy = y0 + Math.sin(x / 30 + i * 2.4) * 2.6;
              const [sx, sy] = proj(x, yy, H);
              d += `${x === 1 ? 'M' : 'L'}${sx.toFixed(2)} ${sy.toFixed(2)}`;
            }
            return (
              <path
                key={`band-${i}`}
                d={d}
                fill="none"
                stroke={wood.grain}
                strokeWidth={7}
                opacity={o}
                strokeLinecap="round"
              />
            );
          })}
          {/* 옹이 */}
          {[
            [36, 21],
            [104, 45],
          ].map(([kx, ky], i) => {
            const [sx, sy] = proj(kx, ky, H);
            return (
              <g key={`knot-${i}`}>
                <ellipse cx={sx} cy={sy - 1.2} rx={5.2} ry={2.1} fill="none" stroke={wood.grain} strokeWidth={0.42} opacity={0.32} />
                <ellipse cx={sx} cy={sy} rx={3.2} ry={1.35} fill="none" stroke={wood.grain} strokeWidth={0.35} opacity={0.38} />
                <ellipse cx={sx} cy={sy + 1.3} rx={4.6} ry={1.9} fill="none" stroke={wood.grain} strokeWidth={0.3} opacity={0.22} />
              </g>
            );
          })}
        </g>

        {/* 원목 상판 위 자석 */}
        {magnets.map(([mx, my], i) => {
          const [sx, sy] = proj(mx, my, H);
          return (
            <g key={`magnet-${i}`}>
              <ellipse cx={sx} cy={sy} rx={2.6} ry={1.2} fill="#7f868e" opacity={lifted ? 0.95 : 0.42} />
              <ellipse cx={sx - 0.35} cy={sy - 0.28} rx={1.5} ry={0.62} fill="#e5e9ec" opacity={lifted ? 0.9 : 0.5} />
            </g>
          );
        })}

        {/* 상판을 들어 올렸을 때: 자석 정렬선 + 상판 그림자 */}
        <g
          style={{
            opacity: lifted ? 1 : 0,
            transition: 'opacity 400ms ease',
            pointerEvents: 'none',
          }}
        >
          {magnets.map(([mx, my], i) => {
            const [sx1, sy1] = proj(mx, my, H);
            const [sx2, sy2] = proj(mx, my, PL_Z0 + LIFT);
            return (
              <line
                key={`align-${i}`}
                x1={sx1}
                y1={sy1}
                x2={sx2}
                y2={sy2}
                stroke="#27397d"
                strokeWidth={0.28}
                strokeDasharray="1.4 1.6"
                opacity={0.35}
              />
            );
          })}
          <polygon
            points={poly([
              [px0 + 1.5, py0 + 1.5, H + 0.05],
              [px1 + 1.5, py0 + 1.5, H + 0.05],
              [px1 + 1.5, py1 + 1.5, H + 0.05],
              [px0 + 1.5, py1 + 1.5, H + 0.05],
            ])}
            fill="#3a2c1e"
            opacity={0.26}
            filter={`url(#${id('blurSm')})`}
          />
        </g>

        {/* 반투명 PETG 상판 */}
        <g
          style={{
            transform: lifted ? `translateY(${-LIFT}px)` : 'translateY(0px)',
            transition: 'transform 520ms cubic-bezier(.22,.68,.28,1)',
          }}
        >
          {/* 두께(앞면·측면) */}
          <polygon points={plateFront} fill={plate.tint} opacity={0.66} />
          <polygon points={plateSide} fill={plate.deep} opacity={0.5} />
          <line
            x1={proj(px0, py1, PL_Z0)[0]}
            y1={proj(px0, py1, PL_Z0)[1]}
            x2={proj(px1, py1, PL_Z0)[0]}
            y2={proj(px1, py1, PL_Z0)[1]}
            stroke={plate.deep}
            strokeWidth={0.3}
            opacity={0.35}
          />
          <line
            x1={proj(px0, py1, PL_Z1)[0]}
            y1={proj(px0, py1, PL_Z1)[1]}
            x2={proj(px1, py1, PL_Z1)[0]}
            y2={proj(px1, py1, PL_Z1)[1]}
            stroke="#ffffff"
            strokeWidth={0.5}
            opacity={0.32}
          />

          {/* 상면: 반투명 색 + 유리 광택 */}
          <polygon points={plateTop} fill={plate.tint} opacity={0.22} />
          <g clipPath={`url(#${id('clipPlate')})`}>
            <polygon points={plateTop} fill={`url(#${id('gloss')})`} opacity={0.32} />
            {/* 가장자리 프로스트 밴드 */}
            <polygon
              points={poly([
                [px0 + 1.4, py0 + 1.4, PL_Z1],
                [px1 - 1.4, py0 + 1.4, PL_Z1],
                [px1 - 1.4, py1 - 1.4, PL_Z1],
                [px0 + 1.4, py1 - 1.4, PL_Z1],
              ])}
              fill="none"
              stroke="#ffffff"
              strokeWidth={1.5}
              opacity={0.3}
            />
          </g>
          <polygon points={plateTop} fill="none" stroke={plate.light} strokeWidth={0.45} opacity={0.5} />

          {/* 얕은 원형 홈 */}
          {grooveDefs.map((h, i) => {
            const [cx, cy] = proj(h.cx, GROOVE_Y, PL_Z1);
            const rx = eyeRx(h.r);
            const ry = eyeRy(h.r);
            return (
              <g key={`groove-${i}`}>
                {/* 안쪽 벽(뒤쪽에 보이는 면) */}
                <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={plate.deep} opacity={0.4} />
                {/* 홈 바닥: 얇아져 원목이 더 비친다 */}
                <ellipse
                  cx={cx}
                  cy={cy + GROOVE_DEPTH}
                  rx={rx}
                  ry={ry}
                  fill={plate.light}
                  opacity={0.1}
                />
                <ellipse
                  cx={cx}
                  cy={cy + GROOVE_DEPTH}
                  rx={rx}
                  ry={ry}
                  fill={plate.deep}
                  opacity={0.1}
                />
                <ellipse
                  cx={cx}
                  cy={cy + GROOVE_DEPTH}
                  rx={rx * 0.72}
                  ry={ry * 0.72}
                  fill="#ffffff"
                  opacity={0.12}
                />
                {/* 테두리 */}
                <ellipse
                  cx={cx}
                  cy={cy}
                  rx={rx}
                  ry={ry}
                  fill="none"
                  stroke={plate.deep}
                  strokeWidth={0.65}
                  opacity={0.5}
                />
                {/* 앞쪽 테두리에 맺히는 빛 */}
                <path
                  d={`M ${cx - rx} ${cy} A ${rx} ${ry} 0 0 0 ${cx + rx} ${cy}`}
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth={0.6}
                  opacity={0.55}
                />
                <path
                  d={`M ${cx - rx * 0.6} ${cy + ry * 0.72} A ${rx * 0.8} ${ry * 0.8} 0 0 1 ${cx + rx * 0.55} ${cy + ry * 0.6}`}
                  fill="none"
                  stroke={plate.deep}
                  strokeWidth={0.45}
                  opacity={0.28}
                />
              </g>
            );
          })}

          {/* 상판 각인 */}
          {showName && (
            <g transform={`matrix(${COS} ${SIN} ${-COS} ${SIN} ${ex.toFixed(2)} ${ey.toFixed(2)})`}>
              <text
                textAnchor="middle"
                fontSize={6}
                fontWeight={600}
                letterSpacing="0.6"
                fill="rgba(0,0,0,0.3)"
                transform="translate(0 0.28)"
              >
                {name}
              </text>
              <text
                textAnchor="middle"
                fontSize={6}
                fontWeight={600}
                letterSpacing="0.6"
                fill="#ffffff"
                fillOpacity={0.82}
                stroke="rgba(39,57,125,0.16)"
                strokeWidth={0.07}
              >
                {name}
              </text>
            </g>
          )}
        </g>
      </g>
    </svg>
  );
}
