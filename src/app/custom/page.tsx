'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, ArrowRight, ArrowUp, Magnet, CircleDot, Layers, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import TablePreview from '@/components/custom/TablePreview';
import {
  PLATES,
  WOODS,
  findPlate,
  findWood,
  LEG_HEIGHT_DEFAULT,
  LEG_HEIGHT_MAX,
  LEG_HEIGHT_MIN,
  LEG_HEIGHT_PRESETS,
  LEG_HEIGHT_STEP,
  formatLegHeight,
  normalizeLegHeight,
} from '@/lib/customTable';

export default function CustomPage() {
  const [isPreview, setIsPreview] = useState(false);
  const [ready, setReady] = useState(false);

  /* 정적 export 환경 — useSearchParams 대신 클라이언트에서 직접 쿼리를 읽는다.
     ?preview=1 일 때만 빌더를 열고, 그 외에는 준비 중 화면을 그대로 보여 준다. */
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setIsPreview(params.get('preview') === '1');
    setReady(true);
  }, []);

  if (!ready || !isPreview) return <CustomComingSoon />;
  return <CustomBuilder />;
}

/** 기본 접속 시 보이는 준비 중 화면 (기존 /custom 화면 그대로) */
function CustomComingSoon() {
  const router = useRouter();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="border-b border-brand-border pb-4">
        <h1 className="font-montserrat text-2xl sm:text-3xl font-medium text-[#a7f99e] tracking-wide uppercase">
          CUSTOM
        </h1>
      </div>

      <div className="py-16 text-center space-y-6 max-w-lg mx-auto">
        <div className="space-y-2">
          <p className="text-base sm:text-lg text-[#27397d] font-bold">
            카노카노 커스텀 제작 서비스 준비 중입니다.
          </p>
          <p className="text-xs sm:text-sm text-[#27397d]/60 font-light tracking-wide">
            조금만 기다려 주세요.
          </p>
        </div>
        <div className="pt-4">
          <button
            type="button"
            onClick={() => router.back()}
            className="inline-flex items-center justify-center bg-[#a7f99e] text-[#27397d] px-8 py-3 rounded-none font-bold text-sm hover:brightness-105 transition-all shadow-sm cursor-pointer"
          >
            뒤로가기
          </button>
        </div>
      </div>
    </div>
  );
}

function CustomBuilder() {
  const [woodId, setWoodId] = useState('black');
  const [plateId, setPlateId] = useState('clear');
  const [holes, setHoles] = useState<1 | 2>(2);
  const [legHeight, setLegHeight] = useState(LEG_HEIGHT_DEFAULT);
  const [legInput, setLegInput] = useState(String(LEG_HEIGHT_DEFAULT));
  const [engraving, setEngraving] = useState('');
  const [extraTop, setExtraTop] = useState(false);
  const [lifted, setLifted] = useState(false);

  const wood = findWood(woodId);
  const plate = findPlate(plateId);

  const formRef = useRef<HTMLDivElement | null>(null);

  const [form, setForm] = useState({ name: '', phone: '', email: '', memo: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [inquiryId, setInquiryId] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const summary = useMemo(
    () =>
      [
        wood.name,
        `${plate.name} 상판`,
        `${holes}구`,
        `높이 ${formatLegHeight(legHeight)}cm`,
        engraving.trim() ? `각인 “${engraving.trim()}”` : '각인 없음',
      ]
        .concat(extraTop ? ['상판만 추가'] : [])
        .join(' · '),
    [wood.name, plate.name, holes, legHeight, engraving, extraTop]
  );

  /** 프리셋 버튼 */
  const pickLegHeight = (cm: number) => {
    setLegHeight(cm);
    setLegInput(formatLegHeight(cm));
  };

  /** 직접 입력 — 타이핑 중에는 범위 안의 값만 즉시 미리보기에 반영 */
  const handleLegInput = (raw: string) => {
    setLegInput(raw);
    const n = Number.parseFloat(raw);
    if (Number.isFinite(n) && n >= LEG_HEIGHT_MIN && n <= LEG_HEIGHT_MAX) {
      setLegHeight(Math.round(n * 10) / 10);
    }
  };

  /** 입력을 마치면 5~35cm로 정리해 되돌려 준다 */
  const commitLegInput = () => {
    const cm = normalizeLegHeight(legInput);
    pickLegHeight(cm);
  };

  const scrollToForm = () => {
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!form.name.trim() || !form.phone.trim() || !form.email.trim()) {
      setErrorMessage('성함, 연락처, 이메일을 모두 입력해 주세요.');
      return;
    }

    setIsSubmitting(true);

    const title = `[CUSTOM 원목 식탁] ${wood.name} · ${plate.name} · ${holes}구 · 높이 ${formatLegHeight(legHeight)}cm 견적 신청`;
    const content = [
      '— CUSTOM 원목 식탁 × 반투명 PETG 자석 상판 견적 신청 —',
      '',
      `· 원목 프레임 : ${wood.name} (${wood.note})`,
      `· PETG 상판 : ${plate.name} (${plate.note})`,
      `· 구성 : ${holes}구`,
      `· 다리 높이 : ${formatLegHeight(legHeight)}cm`,
      `· 각인 : ${engraving.trim() || '없음'}`,
      `· 상판만 추가 : ${extraTop ? '희망' : '없음'}`,
      form.memo.trim() ? `· 요청 메모 : ${form.memo.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const res = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name.trim(),
          phone: form.phone.trim(),
          email: form.email.trim(),
          type: '배송/제작',
          productName: 'CUSTOM 원목 식탁 (PETG 상판 빌더)',
          title,
          content,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setInquiryId(data.id || '');
        setIsSubmitted(true);
      } else {
        setErrorMessage(data.error || '접수에 실패했습니다. 잠시 후 다시 시도해 주세요.');
      }
    } catch {
      setErrorMessage('접수 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      {/* Title */}
      <div className="border-b border-brand-border pb-4">
        <h1 className="font-montserrat text-2xl sm:text-3xl font-medium text-[#a7f99e] tracking-wide uppercase">
          CUSTOM
        </h1>
      </div>

      <div className="space-y-3">
        <p className="font-mono text-[11px] tracking-[0.22em] text-[#27397d]/50 uppercase">
          Pet Table Builder
        </p>
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
          원목 식탁 × 반투명 PETG 자석 상판
        </h2>
        <p className="text-sm text-[#27397d]/70 leading-relaxed max-w-2xl">
          원목 프레임과 반투명 PETG 상판의 색, 다리 높이를 고르면 아래 미리보기에 바로 반영됩니다. 상판은
          자석으로 탈부착되고, 얕은 원형 홈에 집에 있는 어떤 그릇이든 올려 두면 밀리지 않습니다.
        </p>
      </div>

      {/* Builder */}
      <div className="grid lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)] gap-6 lg:gap-8 items-start">
        {/* Preview */}
        <div className="lg:sticky lg:top-24 space-y-3">
          <div className="relative bg-[#f5f4f0] border border-brand-border overflow-hidden">
            <TablePreview
              wood={wood}
              plate={plate}
              holes={holes}
              engraving={engraving}
              legHeightCm={legHeight}
              lifted={lifted}
              className="w-full h-auto block"
            />

            <div className="absolute top-4 left-4 font-mono text-[10px] tracking-[0.2em] text-[#27397d]/45 uppercase">
              3/4 view
            </div>

            {lifted && (
              <div className="absolute top-4 right-4 flex items-center gap-1.5 bg-[#a7f99e] text-[#27397d] px-2.5 py-1">
                <Magnet className="w-3 h-3" strokeWidth={2.2} />
                <span className="text-[10px] font-bold tracking-wide">상판 분리 · 자석 4점</span>
              </div>
            )}

            <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-[11px] font-semibold text-[#27397d]">{wood.name}</span>
              <span className="text-[#27397d]/30">/</span>
              <span className="text-[11px] font-semibold text-[#27397d]">{plate.name} 상판</span>
              <span className="text-[#27397d]/30">/</span>
              <span className="text-[11px] font-semibold text-[#27397d]">{holes}구</span>
              <span className="text-[#27397d]/30">/</span>
              <span className="text-[11px] font-semibold text-[#27397d]">높이 {formatLegHeight(legHeight)}cm</span>
              {engraving.trim() && (
                <>
                  <span className="text-[#27397d]/30">/</span>
                  <span className="text-[11px] font-semibold text-[#27397d]">“{engraving.trim()}”</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setLifted((v) => !v)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-none text-xs font-bold tracking-wide border transition-all ${
                lifted
                  ? 'bg-[#27397d] text-white border-[#27397d]'
                  : 'bg-white text-[#27397d] border-[#27397d]/20 hover:border-[#27397d]'
              }`}
            >
              {lifted ? <ArrowRight className="w-3.5 h-3.5 rotate-90" /> : <ArrowUp className="w-3.5 h-3.5" />}
              {lifted ? '상판 내려놓기' : '상판 살짝 들어보기'}
            </button>
            <span className="text-[10px] text-[#27397d]/45 leading-relaxed text-right">
              자석으로 붙는 상판이라
              <br />
              필요할 때 혼자서도 분리할 수 있어요.
            </span>
          </div>
        </div>

        {/* Options */}
        <div className="space-y-7">
          {/* 01 wood */}
          <section className="space-y-3">
            <div className="flex items-baseline gap-2 border-b border-brand-border pb-2">
              <span className="font-mono text-[10px] text-[#27397d]/40">01</span>
              <h3 className="text-sm font-bold text-[#27397d]">원목 프레임</h3>
              <span className="ml-auto text-[11px] text-[#27397d]/55">{wood.name}</span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {WOODS.map((w) => {
                const selected = w.id === woodId;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setWoodId(w.id)}
                    className={`group text-left rounded-none border p-1.5 transition-all ${
                      selected
                        ? 'border-[#27397d] shadow-[0_0_0_1px_#27397d]'
                        : 'border-brand-border hover:border-[#27397d]/40'
                    }`}
                    aria-pressed={selected}
                  >
                    <span className="relative block h-11 w-full overflow-hidden">
                      <span
                        className="absolute inset-0"
                        style={{
                          background: `linear-gradient(135deg, ${w.top} 0%, ${w.front} 58%, ${w.side} 100%)`,
                        }}
                      />
                      <span
                        className="absolute inset-0 opacity-45"
                        style={{
                          backgroundImage: `repeating-linear-gradient(96deg, transparent 0 5px, ${w.grain} 5px 5.6px, transparent 5.6px 11px)`,
                        }}
                      />
                      {selected && (
                        <span className="absolute top-1 right-1 w-4 h-4 bg-[#a7f99e] flex items-center justify-center">
                          <Check className="w-3 h-3 text-[#27397d]" strokeWidth={3} />
                        </span>
                      )}
                    </span>
                    <span className="mt-1.5 block text-[11px] font-semibold text-[#27397d] leading-tight">
                      {w.name}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-[#27397d]/45">{wood.note}</p>
          </section>

          {/* 02 plate */}
          <section className="space-y-3">
            <div className="flex items-baseline gap-2 border-b border-brand-border pb-2">
              <span className="font-mono text-[10px] text-[#27397d]/40">02</span>
              <h3 className="text-sm font-bold text-[#27397d]">반투명 PETG 상판</h3>
              <span className="ml-auto text-[11px] text-[#27397d]/55">{plate.name}</span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {PLATES.map((p) => {
                const selected = p.id === plateId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPlateId(p.id)}
                    className={`group text-left rounded-none border p-1.5 transition-all ${
                      selected
                        ? 'border-[#27397d] shadow-[0_0_0_1px_#27397d]'
                        : 'border-brand-border hover:border-[#27397d]/40'
                    }`}
                    aria-pressed={selected}
                  >
                    <span className="relative block h-11 w-full overflow-hidden bg-[#d9bb91]">
                      {/* 원목이 비치는 결 */}
                      <span
                        className="absolute inset-0"
                        style={{
                          backgroundImage:
                            'repeating-linear-gradient(104deg, rgba(0,0,0,0) 0 7px, rgba(120,80,45,0.35) 7px 8px, rgba(0,0,0,0) 8px 15px)',
                        }}
                      />
                      {/* 반투명 색 */}
                      <span
                        className="absolute inset-0"
                        style={{
                          background: `linear-gradient(135deg, rgba(255,255,255,0.72), ${p.tint}cc 42%, ${p.tint}aa 78%, rgba(255,255,255,0.55))`,
                        }}
                      />
                      {selected && (
                        <span className="absolute top-1 right-1 w-4 h-4 bg-[#a7f99e] flex items-center justify-center">
                          <Check className="w-3 h-3 text-[#27397d]" strokeWidth={3} />
                        </span>
                      )}
                    </span>
                    <span className="mt-1.5 block text-[11px] font-semibold text-[#27397d] leading-tight">
                      {p.name}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-[#27397d]/45">{plate.note}</p>
          </section>

          {/* 03 holes */}
          <section className="space-y-3">
            <div className="flex items-baseline gap-2 border-b border-brand-border pb-2">
              <span className="font-mono text-[10px] text-[#27397d]/40">03</span>
              <h3 className="text-sm font-bold text-[#27397d]">구성</h3>
              <span className="ml-auto text-[11px] text-[#27397d]/55">{holes}구</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {([1, 2] as const).map((n) => {
                const selected = holes === n;
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setHoles(n)}
                    className={`flex items-center gap-3 px-3 py-3 rounded-none border text-left transition-all ${
                      selected
                        ? 'border-[#27397d] bg-[#27397d] text-white'
                        : 'border-brand-border bg-white text-[#27397d] hover:border-[#27397d]/40'
                    }`}
                    aria-pressed={selected}
                  >
                    <svg viewBox="0 0 60 34" className="w-11 h-auto shrink-0">
                      <rect
                        x="1"
                        y="1"
                        width="58"
                        height="32"
                        fill={selected ? 'rgba(255,255,255,0.08)' : '#f5f4f0'}
                        stroke={selected ? 'rgba(255,255,255,0.45)' : '#d8d4c9'}
                        strokeWidth="1"
                      />
                      {n === 1 ? (
                        <ellipse cx="30" cy="17" rx="13" ry="9" fill="none" stroke={selected ? '#a7f99e' : '#27397d'} strokeWidth="1.3" opacity="0.85" />
                      ) : (
                        <>
                          <ellipse cx="19" cy="17" rx="10" ry="8" fill="none" stroke={selected ? '#a7f99e' : '#27397d'} strokeWidth="1.3" opacity="0.85" />
                          <ellipse cx="41" cy="17" rx="10" ry="8" fill="none" stroke={selected ? '#a7f99e' : '#27397d'} strokeWidth="1.3" opacity="0.85" />
                        </>
                      )}
                    </svg>
                    <span className="space-y-0.5">
                      <span className="block text-xs font-bold">{n}구</span>
                      <span className={`block text-[10px] ${selected ? 'text-white/70' : 'text-[#27397d]/45'}`}>
                        {n === 1 ? '그릇 하나, 넉넉하게' : '두 그릇 나란히'}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 04 leg height */}
          <section className="space-y-3">
            <div className="flex items-baseline gap-2 border-b border-brand-border pb-2">
              <span className="font-mono text-[10px] text-[#27397d]/40">04</span>
              <h3 className="text-sm font-bold text-[#27397d]">다리 높이</h3>
              <span className="ml-auto text-[11px] text-[#27397d]/55">
                {formatLegHeight(legHeight)}cm
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {LEG_HEIGHT_PRESETS.map((h) => {
                const selected = legHeight === h;
                return (
                  <button
                    key={h}
                    type="button"
                    onClick={() => pickLegHeight(h)}
                    aria-pressed={selected}
                    className={`px-2 py-2 border rounded-none text-center transition-all ${
                      selected
                        ? 'border-[#27397d] bg-[#27397d] text-white'
                        : 'border-brand-border bg-white text-[#27397d] hover:border-[#27397d]/40'
                    }`}
                  >
                    <span className="block text-xs font-bold">{h}cm</span>
                    <span
                      className={`mt-0.5 block h-[13px] text-[10px] leading-[13px] ${
                        selected ? 'text-[#a7f99e]' : 'text-[#27397d]/40'
                      }`}
                    >
                      {h === LEG_HEIGHT_DEFAULT ? '추천' : ''}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center border border-brand-border bg-white focus-within:border-[#27397d] transition-colors">
                <span className="pl-3 font-mono text-[10px] tracking-wider text-[#27397d]/40 uppercase">
                  직접
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={LEG_HEIGHT_MIN}
                  max={LEG_HEIGHT_MAX}
                  step={LEG_HEIGHT_STEP}
                  value={legInput}
                  onChange={(e) => handleLegInput(e.target.value)}
                  onBlur={commitLegInput}
                  aria-label="다리 높이 직접 입력(cm)"
                  className="w-16 bg-transparent px-2 py-2 text-sm text-right rounded-none focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
                <span className="pr-3 text-[11px] text-[#27397d]/50">cm</span>
              </label>
              <span className="text-[11px] text-[#27397d]/45">
                {LEG_HEIGHT_MIN}~{LEG_HEIGHT_MAX}cm · {LEG_HEIGHT_STEP}cm 단위
              </span>
            </div>
            <p className="text-[11px] text-[#27397d]/45">
              숫자를 바꾸면 미리보기 다리 길이가 바로 따라 바뀝니다.
            </p>
          </section>

          {/* 05 engraving */}
          <section className="space-y-3">
            <div className="flex items-baseline gap-2 border-b border-brand-border pb-2">
              <span className="font-mono text-[10px] text-[#27397d]/40">05</span>
              <h3 className="text-sm font-bold text-[#27397d]">이름 각인</h3>
              <span className="ml-auto text-[11px] text-[#27397d]/55">선택</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                value={engraving}
                onChange={(e) => setEngraving(e.target.value.slice(0, 10))}
                maxLength={10}
                placeholder="예) 로건"
                className="flex-1 min-w-0 border border-brand-border bg-white px-3 py-2.5 text-sm rounded-none focus:outline-none focus:border-[#27397d] placeholder:text-[#27397d]/30"
              />
              <span className="font-mono text-[10px] text-[#27397d]/40 w-9 text-right">{engraving.length}/10</span>
            </div>
            <p className="text-[11px] text-[#27397d]/45">
              비워 두면 각인 없이 제작됩니다. 입력한 이름은 상판 위와 앞면에 함께 미리 보여요.
            </p>
          </section>

          {/* 06 extra top */}
          <section className="space-y-3">
            <div className="flex items-baseline gap-2 border-b border-brand-border pb-2">
              <span className="font-mono text-[10px] text-[#27397d]/40">06</span>
              <h3 className="text-sm font-bold text-[#27397d]">상판만 추가</h3>
              <span className="ml-auto text-[11px] text-[#27397d]/55">선택</span>
            </div>
            <button
              type="button"
              onClick={() => setExtraTop((v) => !v)}
              className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-none border text-left transition-all ${
                extraTop ? 'border-[#27397d] bg-[#f5f4f0]' : 'border-brand-border bg-white hover:border-[#27397d]/40'
              }`}
              aria-pressed={extraTop}
            >
              <span
                className={`w-5 h-5 shrink-0 flex items-center justify-center border ${
                  extraTop ? 'bg-[#a7f99e] border-[#a7f99e]' : 'bg-white border-[#27397d]/25'
                }`}
              >
                {extraTop && <Check className="w-3.5 h-3.5 text-[#27397d]" strokeWidth={3} />}
              </span>
              <span className="space-y-0.5">
                <span className="block text-xs font-bold text-[#27397d]">같은 색 PETG 상판을 하나 더</span>
                <span className="block text-[10px] text-[#27397d]/45">상판만 따로 추가 구매를 원하실 때 선택해 주세요.</span>
              </span>
            </button>
          </section>

          <button
            type="button"
            onClick={scrollToForm}
            className="w-full inline-flex items-center justify-center gap-2 bg-[#a7f99e] text-[#27397d] px-6 py-3.5 rounded-none font-bold text-sm hover:brightness-105 transition-all shadow-sm"
          >
            이 조합으로 견적 신청
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Inquiry form */}
      <div ref={formRef} className="scroll-mt-24 pt-2">
        <div className="border border-brand-border bg-[#f5f4f0] p-5 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 border-b border-brand-border pb-4">
            <div className="space-y-1">
              <p className="font-mono text-[10px] tracking-[0.22em] text-[#27397d]/45 uppercase">Inquiry</p>
              <h3 className="text-lg font-bold text-[#27397d]">맞춤 제작 · 견적 신청</h3>
            </div>
            <p className="text-[11px] text-[#27397d]/55 sm:text-right">
              지금 고른 조합이 문의 내용에 함께 담겨 전달됩니다.
              <br />
              제작 기간과 견적은 확인 후 순차적으로 안내드립니다.
            </p>
          </div>

          {isSubmitted ? (
            <div className="py-10 text-center space-y-3">
              <CheckCircle2 className="w-9 h-9 text-[#27397d] mx-auto" strokeWidth={1.6} />
              <p className="text-sm font-bold text-[#27397d]">견적 신청이 접수되었습니다.</p>
              {inquiryId && (
                <p className="font-mono text-[11px] text-[#27397d]/60 tracking-wide">접수번호 {inquiryId}</p>
              )}
              <p className="text-xs text-[#27397d]/60 leading-relaxed">
                남겨 주신 연락처로 순차적으로 연락드리겠습니다.
                <br />
                감사합니다.
              </p>
              <div className="pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setIsSubmitted(false);
                    setInquiryId('');
                    setForm({ name: '', phone: '', email: '', memo: '' });
                  }}
                  className="px-5 py-2.5 rounded-none border border-[#27397d]/20 text-[#27397d] text-xs font-bold hover:border-[#27397d] transition-all"
                >
                  새로 신청하기
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="pt-5 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10px] tracking-wider text-[#27397d]/40 uppercase">선택 조합</span>
                <span className="text-[11px] text-[#27397d] font-semibold">{summary}</span>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <label className="space-y-1.5">
                  <span className="block text-[11px] font-semibold text-[#27397d]/70">성함 *</span>
                  <input
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="이형지"
                    className="w-full border border-brand-border bg-white px-3 py-2.5 text-sm rounded-none focus:outline-none focus:border-[#27397d] placeholder:text-[#27397d]/25"
                  />
                </label>
                <label className="space-y-1.5">
                  <span className="block text-[11px] font-semibold text-[#27397d]/70">연락처 *</span>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="010-0000-0000"
                    inputMode="tel"
                    className="w-full border border-brand-border bg-white px-3 py-2.5 text-sm rounded-none focus:outline-none focus:border-[#27397d] placeholder:text-[#27397d]/25"
                  />
                </label>
                <label className="space-y-1.5">
                  <span className="block text-[11px] font-semibold text-[#27397d]/70">이메일 *</span>
                  <input
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                    placeholder="name@example.com"
                    inputMode="email"
                    className="w-full border border-brand-border bg-white px-3 py-2.5 text-sm rounded-none focus:outline-none focus:border-[#27397d] placeholder:text-[#27397d]/25"
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="block text-[11px] font-semibold text-[#27397d]/70">추가 요청 · 메모</span>
                <textarea
                  value={form.memo}
                  onChange={(e) => setForm((p) => ({ ...p, memo: e.target.value }))}
                  rows={3}
                  placeholder="반려동물 이름, 그릇 크기, 원하는 제작 시기 등 편하게 적어 주세요."
                  className="w-full border border-brand-border bg-white px-3 py-2.5 text-sm rounded-none focus:outline-none focus:border-[#27397d] resize-y placeholder:text-[#27397d]/25"
                />
              </label>

              {errorMessage && (
                <div className="flex items-start gap-2 text-[11px] text-[#b03a3a]">
                  <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <p className="text-[10px] text-[#27397d]/40 leading-relaxed">
                  입력하신 정보는 제작 상담 목적으로만 사용됩니다.
                </p>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center justify-center gap-2 bg-[#27397d] text-white px-8 py-3 rounded-none font-bold text-sm hover:brightness-110 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      접수 중
                    </>
                  ) : (
                    <>
                      견적 신청하기
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Notes */}
      <div className="grid sm:grid-cols-3 gap-3">
        {[
          {
            icon: Magnet,
            title: '자석 탈부착 상판',
            body: '상판 네 모서리의 자석으로 고정되어, 청소할 때도 혼자서 쉽게 들어낼 수 있습니다.',
          },
          {
            icon: CircleDot,
            title: '얕은 원형 홈',
            body: '상판을 깊게 뚫지 않고 살짝 파서, 집에 있는 아무 그릇이나 올려도 밀리지 않습니다.',
          },
          {
            icon: Layers,
            title: '반투명 PETG',
            body: '아래 원목의 결이 은은하게 비치는 반투명 소재로, 6가지 색 중에 고를 수 있습니다.',
          },
        ].map(({ icon: Icon, title, body }) => (
          <div key={title} className="border border-brand-border bg-white p-4 space-y-2">
            <Icon className="w-4 h-4 text-[#27397d]" strokeWidth={1.8} />
            <p className="text-xs font-bold text-[#27397d]">{title}</p>
            <p className="text-[11px] leading-relaxed text-[#27397d]/55">{body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
