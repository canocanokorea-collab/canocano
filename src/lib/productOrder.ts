/**
 * 상품 노출 순서 (SHOP 목록·메인 BEST 공통).
 *
 * 카노카노는 원목 가구가 대표 상품이라, 목록에서도 메인에서도 소품(ACC)보다
 * 가구를 먼저 보여준다. 카테고리 이름/순서를 한 곳에서 관리해 두 화면이
 * 서로 다른 순서로 보이지 않게 한다.
 */

// 카테고리 메뉴 노출 순서 (목록에 없는 새 카테고리는 뒤쪽에 붙는다)
export const CATEGORY_ORDER = ['캣타워', '원목 하우스', '테이블/식탁', '원목 스텝', '리필', 'ACC'];

// 예전 카테고리명은 같은 그룹으로 묶어 순서를 맞춘다
export const CATEGORY_ALIASES: Record<string, string> = {
  '악세사리/리필': '리필',
  '악세서리': '리필',
};

/** 카테고리 이름을 대표 이름으로 정리한다 (예: '악세사리/리필' → '리필') */
export function normalizeCategory(category: string): string {
  return CATEGORY_ALIASES[category] || category;
}

/** 카테고리 노출 순위 (작을수록 앞) */
export function categoryRank(category: string): number {
  const index = CATEGORY_ORDER.indexOf(normalizeCategory(category));
  return index === -1 ? CATEGORY_ORDER.length : index;
}

/** 같은 카테고리 안에서는 최근 등록(id 가 큰 순)이 먼저 */
export function compareNewestFirst(a: { id: string }, b: { id: string }): number {
  return parseInt(b.id, 10) - parseInt(a.id, 10) || 0;
}

/**
 * ACC(악세서리) 대표 진열 순서 — 등록순 정렬에서 맨 앞에 세울 상품 id.
 * #33 플라워 참 → #27 하트 젬 목걸이 → #28 오벌 젬 목걸이
 * 나머지 ACC 상품은 기존처럼 최근 등록(id 가 큰 순)을 따른다.
 */
export const ACC_PINNED_ORDER = ['33', '27', '28'];

/** ACC 고정 순서 안에서의 순위 (목록에 없으면 맨 뒤로) */
export function accPinnedRank(id: string): number {
  const index = ACC_PINNED_ORDER.indexOf(id);
  return index === -1 ? ACC_PINNED_ORDER.length : index;
}

/**
 * 같은 카테고리 안의 '등록순' 정렬.
 * ACC 는 대표 상품(플라워 참·하트·오벌)을 먼저 보여주고, 그 밖에는 최근 등록 순.
 * 가격순 정렬에는 쓰지 않는다 (가격순은 순수 가격만 본다).
 */
export function compareRegisteredFirst(
  a: { id: string; category: string },
  b: { id: string; category: string }
): number {
  if (normalizeCategory(a.category) === 'ACC' && normalizeCategory(b.category) === 'ACC') {
    const rankDiff = accPinnedRank(a.id) - accPinnedRank(b.id);
    if (rankDiff !== 0) return rankDiff;
  }
  return compareNewestFirst(a, b);
}
