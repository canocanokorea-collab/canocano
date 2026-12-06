import { CartItem, DeliveryMethod, Product } from '@/types';

/**
 * 자사몰 공용 가격·배송비 계산 모듈
 *
 * 배송비 규칙 (사용자 확정)
 * 1) 택배 그룹 ('일반택배' | '화물택배' | method 미지정)
 *    - 장바구니 안 택배 상품끼리 합배송 → 배송비 1회
 *    - 택배 그룹 상품 금액 합계 >= 무료기준 이면 0원
 *    - 미만이면 그룹 내 대표 배송비 1회 (상품별 배송비 중 최댓값)
 * 2) 직접배송 그룹 ('직접배송')
 *    - 대당(수량 × 상품 배송비) 각각 합산, 무료배송 없음
 * 3) 혼합 주문
 *    - 택배 그룹 배송비 + 직접배송 대당 배송비 합계
 */

/** 상품 배송비가 비어 있을 때 사용할 기본 택배 배송비 */
export const DEFAULT_COURIER_FEE = 3500;
/** 상품 무료배송 기준이 비어 있을 때 사용할 기본 기준 금액 */
export const DEFAULT_FREE_THRESHOLD = 50000;
/** 상품 상세 상단 제작기간 기본 문구 */
export const DEFAULT_LEAD_TIME_TEXT = '약 1주일';
/** 상품 상세 배송안내(하단) 제작·배송 기간 기본 문구 */
export const DEFAULT_SHIPPING_LEAD_TIME_TEXT = '약 2~3일';
/** 배송 방법 미입력 시 기본값 */
export const DEFAULT_DELIVERY_METHOD: DeliveryMethod = '일반택배';

/** 상품의 배송 방법 (미입력/알 수 없는 값은 '일반택배' 로 본다) */
export function deliveryMethodOf(product: Product): DeliveryMethod {
  const method = product?.delivery?.method;
  if (method === '직접배송' || method === '화물택배' || method === '일반택배') {
    return method;
  }
  return DEFAULT_DELIVERY_METHOD;
}

/** 직접배송(대형 가구) 상품인지 여부 */
export function isDirectDelivery(product: Product): boolean {
  return deliveryMethodOf(product) === '직접배송';
}

/** 화면 표시용 배송 방법 이름 */
export function deliveryMethodLabel(product: Product): string {
  return deliveryMethodOf(product);
}

function toSafeNumber(value: unknown): number {
  return typeof value === 'number' && isFinite(value) ? value : 0;
}

/** 상품 1개 기준 배송비 (0원 이상) */
export function productDeliveryFee(product: Product): number {
  const fee = toSafeNumber(product?.delivery?.fee);
  return fee > 0 ? fee : 0;
}

/**
 * 상품 1개 기준 무료배송 기준 금액.
 * 기준이 비어 있거나 0 이하이면 기본 기준(50,000원)을 적용한다.
 */
export function productFreeThreshold(product: Product): number {
  const threshold = toSafeNumber(product?.delivery?.freeThreshold);
  return threshold > 0 ? threshold : DEFAULT_FREE_THRESHOLD;
}

/** 선택 옵션들의 추가금 합계 */
export function optionExtra(
  product: Product,
  selectedOptions?: Record<string, string> | null
): number {
  if (!selectedOptions) return 0;
  const options = product?.options || [];
  let extra = 0;

  for (const option of options) {
    const value = selectedOptions[option.name];
    if (!value) continue;
    const price = option.valuePrices ? option.valuePrices[value] : undefined;
    extra += toSafeNumber(price);
  }

  return extra;
}

/** 옵션 추가금을 반영한 1개 단가 */
export function unitPriceOf(
  product: Product,
  selectedOptions?: Record<string, string> | null
): number {
  const base = toSafeNumber(product?.price);
  const unitPrice = base + optionExtra(product, selectedOptions);
  return unitPrice > 0 ? unitPrice : 0;
}

/** 옵션 드롭다운 라벨용 추가금 표기 (예: ' (+50,000원)') */
export function optionPriceLabel(extra: number): string {
  const amount = toSafeNumber(extra);
  if (!amount) return '';
  if (amount > 0) return ` (+${amount.toLocaleString()}원)`;
  return ` (${amount.toLocaleString()}원)`;
}

/** 상품 상세 상단 배송비 안내 문구 */
export function deliveryFeeText(product: Product): string {
  const fee = productDeliveryFee(product);

  if (isDirectDelivery(product)) {
    return fee > 0 ? `${fee.toLocaleString()}원 (대당 배송비)` : '무료 직접배송';
  }

  if (fee === 0) return '무료배송';

  const threshold = toSafeNumber(product?.delivery?.freeThreshold);
  // 무료배송 기준이 0 이하(비워둔 경우)면 기준 문구를 노출하지 않는다.
  if (threshold > 0) {
    return `${fee.toLocaleString()}원 (${threshold.toLocaleString()}원 이상 무료배송)`;
  }
  return `${fee.toLocaleString()}원`;
}

/** 제작·배송 기간 안내 문구 (상품값 우선, 없으면 기본 문구) */
export function leadTimeOf(
  product: Product,
  fallback: string = DEFAULT_LEAD_TIME_TEXT
): string {
  const text = product?.delivery?.leadTimeText;
  if (typeof text === 'string' && text.trim()) {
    return text.trim();
  }
  return fallback;
}

export interface CartTotals {
  /** 장바구니 총 수량 */
  totalItemCount: number;
  /** 상품 금액 합계 (옵션 추가금 포함) */
  totalProductPrice: number;
  /** 택배 그룹 상품 금액 합계 */
  courierGroupTotal: number;
  /** 택배 그룹 배송비 (0원 또는 대표 배송비 1회) */
  courierDeliveryFee: number;
  /** 택배 그룹에 적용된 무료배송 기준 금액 */
  courierFreeThreshold: number;
  /** 택배 그룹 대표 배송비 (그룹 내 최댓값) */
  courierRepresentativeFee: number;
  /** 직접배송 대당 배송비 합계 */
  directDeliveryFee: number;
  /** 직접배송 상품 총 수량(대수) */
  directItemCount: number;
  hasCourierItems: boolean;
  hasDirectItems: boolean;
  /** 총 배송비 = 택배 그룹 배송비 + 직접배송 배송비 */
  deliveryFee: number;
  /** 최종 결제 금액 */
  finalPrice: number;
  /** 택배 그룹 무료배송까지 남은 금액 (이미 무료면 0) */
  remainingForFreeCourier: number;
}

/**
 * 장바구니 전체 금액·배송비 계산.
 * 택배 상품은 합배송 1회, 직접배송 상품은 대당 합산한다.
 */
export function cartTotals(cart: CartItem[]): CartTotals {
  const items = Array.isArray(cart) ? cart : [];

  let totalItemCount = 0;
  let totalProductPrice = 0;
  let courierGroupTotal = 0;
  let courierRepresentativeFee = 0;
  let courierFreeThreshold = 0;
  let directDeliveryFee = 0;
  let directItemCount = 0;
  let hasCourierItems = false;
  let hasDirectItems = false;

  for (const item of items) {
    const quantity = Math.max(0, toSafeNumber(item?.quantity));
    const storedUnitPrice = item?.unitPrice;
    const unitPrice =
      typeof storedUnitPrice === 'number' && isFinite(storedUnitPrice) && storedUnitPrice >= 0
        ? storedUnitPrice
        : unitPriceOf(item.product, item.selectedOptions);
    const lineTotal = unitPrice * quantity;

    totalItemCount += quantity;
    totalProductPrice += lineTotal;

    if (isDirectDelivery(item.product)) {
      hasDirectItems = true;
      directItemCount += quantity;
      directDeliveryFee += productDeliveryFee(item.product) * quantity;
    } else {
      hasCourierItems = true;
      courierGroupTotal += lineTotal;
      courierRepresentativeFee = Math.max(
        courierRepresentativeFee,
        productDeliveryFee(item.product)
      );
      courierFreeThreshold = Math.max(
        courierFreeThreshold,
        productFreeThreshold(item.product)
      );
    }
  }

  const effectiveCourierThreshold =
    courierFreeThreshold > 0 ? courierFreeThreshold : DEFAULT_FREE_THRESHOLD;

  let courierDeliveryFee = 0;
  if (hasCourierItems && courierGroupTotal > 0) {
    courierDeliveryFee =
      courierGroupTotal >= effectiveCourierThreshold ? 0 : courierRepresentativeFee;
  }

  const deliveryFee = courierDeliveryFee + directDeliveryFee;
  const finalPrice = totalProductPrice + deliveryFee;
  const remainingForFreeCourier =
    hasCourierItems && courierDeliveryFee > 0
      ? Math.max(0, effectiveCourierThreshold - courierGroupTotal)
      : 0;

  return {
    totalItemCount,
    totalProductPrice,
    courierGroupTotal,
    courierDeliveryFee,
    courierFreeThreshold: effectiveCourierThreshold,
    courierRepresentativeFee,
    directDeliveryFee,
    directItemCount,
    hasCourierItems,
    hasDirectItems,
    deliveryFee,
    finalPrice,
    remainingForFreeCourier,
  };
}
