export interface ProductOption {
  name: string;
  values: string[];
  /**
   * 옵션값별 추가금 (예: { '브라운': 50000 })
   * - 기존 KV 저장 데이터에는 이 필드가 없을 수 있으므로 optional 로 둔다(하위호환).
   * - 값이 없는 옵션값은 추가금 0원으로 계산한다.
   */
  valuePrices?: Record<string, number>;
}

/** 배송 방법 그룹: 직접배송만 별도 그룹, 나머지는 택배 합배송 그룹 */
export type DeliveryMethod = '일반택배' | '직접배송' | '화물택배';

export interface ProductDelivery {
  type: string;
  fee: number;
  freeThreshold: number;
  /** 배송 방법 (미지정 시 '일반택배' 로 계산) */
  method?: DeliveryMethod;
  /** 제작·배송 기간 안내 문구 (미지정 시 기본 문구 사용) */
  leadTimeText?: string;
}

export interface Product {
  id: string;
  name: string;
  category: string;
  categoryId: string;
  price: number;
  originalPrice: number;
  status: '판매중' | '숨김' | '품절';
  isDisplayed: boolean;
  mainImage: string;
  detailImages: string[];
  options: ProductOption[];
  delivery: ProductDelivery;
  description?: string;
  detailBodyImages?: string[];
  detailNoticeText?: string;
  detailHtml: string;
  createdAt: string;
}

export interface CartItem {
  productId: string;
  product: Product;
  selectedOptions: Record<string, string>;
  quantity: number;
  unitPrice: number;
}

export interface CustomerInquiry {
  id?: string;
  name: string;
  phone: string;
  email: string;
  type: '배송/제작' | '상품문의' | '교환/반품' | '쇼룸방문' | '기타';
  title: string;
  content: string;
  createdAt?: string;
}

export interface OrderInfo {
  orderId: string;
  orderName: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  postalCode: string;
  addressMain: string;
  addressDetail: string;
  deliveryMemo?: string;
  items: {
    productId: string;
    name: string;
    options: Record<string, string>;
    quantity: number;
    price: number;
  }[];
  totalAmount: number;
  deliveryFee: number;
  paymentKey?: string;
  method?: string;
  status: 'READY' | 'PAID' | 'FAILED' | 'CANCELLED';
  createdAt: string;
}
