import { requireAdmin } from "../_lib/auth";
import {
  PRODUCT_KEYS,
  itemKey,
  toLiteOverrides,
  type ProductOverride,
} from "../_lib/productData";

// GET /api/products
//   (파라미터 없음)        → 전체 override (예전과 동일). /admin·외부 관리도구 호환.
//   ?lite=1               → 목록/카드에 필요한 필드만 (상세 본문 이미지·HTML 제외, 약 200KB)
//   ?id=36                → 해당 상품 1건의 override 만 (없으면 overrides: {})
//
// GET 은 쇼핑몰에서 공개로 쓰고, POST(상품 수정)는 관리자 토큰이 필요하다.

const NO_STORE_HEADERS = {
  "Content-Type": "application/json",
  "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0, s-maxage=0",
  "Pragma": "no-cache",
  "Expires": "0",
  "Access-Control-Allow-Origin": "*",
};

function jsonResponse(body: any, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: NO_STORE_HEADERS });
}

/** 상세 페이지에서 나중에 받아도 되는 본문 필드 */
const BODY_FIELDS = ["detailBodyImages", "detailHtml", "detailNoticeText", "description"];

async function readFullOverrides(kv: any): Promise<Record<string, ProductOverride>> {
  const stored = await kv.get(PRODUCT_KEYS.full, { type: "json" });
  return stored && typeof stored === "object" ? stored : {};
}

/** 목록용 경량 사본을 KV 에서 읽고, 없으면 전체 override 로 만들어 둔다. */
async function readLiteOverrides(kv: any, context: any): Promise<Record<string, ProductOverride>> {
  const stored = await kv.get(PRODUCT_KEYS.lite, { type: "json" });
  if (stored && stored.version === PRODUCT_KEYS.liteVersion && stored.overrides) {
    return stored.overrides;
  }

  // 사본이 없거나(처음 배포 직후) 형식이 바뀐 경우: 전체 override 로 다시 만든다.
  const full = await readFullOverrides(kv);
  const lite = toLiteOverrides(full);
  const saved = JSON.stringify({
    version: PRODUCT_KEYS.liteVersion,
    updatedAt: new Date().toISOString(),
    overrides: lite,
  });
  try {
    const put = kv.put(PRODUCT_KEYS.lite, saved);
    if (context?.waitUntil) context.waitUntil(put);
    else await put;
  } catch {
    // 사본 저장에 실패해도 응답은 그대로 준다 (다음 요청에서 다시 시도).
  }
  return lite;
}

/** 상품 1건의 override. 단건 사본이 없으면 전체 override 에서 꺼내 사본을 만들어 둔다. */
async function readOneOverride(kv: any, context: any, id: string): Promise<ProductOverride | null> {
  const item = await kv.get(itemKey(id), { type: "json" });
  if (item && typeof item === "object") return item;

  const full = await readFullOverrides(kv);
  const found = full[id] && typeof full[id] === "object" ? full[id] : null;
  if (found) {
    try {
      const put = kv.put(itemKey(id), JSON.stringify(found));
      if (context?.waitUntil) context.waitUntil(put);
      else await put;
    } catch {
      // 무시: 다음 요청에서 다시 시도한다.
    }
  }
  return found;
}

export async function onRequestGet(context: any) {
  try {
    const url = new URL(context.request.url);
    const id = (url.searchParams.get("id") || "").trim();
    const isLite = url.searchParams.get("lite") === "1" || url.searchParams.get("lite") === "true";
    const kv = context.env?.CANO_STORE;

    if (!kv) {
      return jsonResponse({ success: true, overrides: {}, updatedAt: new Date().toISOString() });
    }

    // 1) 상품 1건 상세
    if (id) {
      const override = await readOneOverride(kv, context, id);
      if (!override) {
        return jsonResponse({ success: true, id, overrides: {}, updatedAt: new Date().toISOString() });
      }

      const part = (url.searchParams.get("part") || "").trim();

      // 상세 페이지가 먼저 그리고 나서 본문을 나중에 받을 수 있도록 나춰 준다.
      //   part=meta : 목록 필드 + 갤러리(detailImages) — 작은 응답(약 100KB)
      //   part=body : 상세 본문 이미지·HTML — 큰 응답(약 800KB)
      if (part === "meta" || part === "body") {
        const meta: ProductOverride = {};
        const body: ProductOverride = {};
        Object.keys(override).forEach((key) => {
          if (BODY_FIELDS.includes(key)) body[key] = override[key];
          else meta[key] = override[key];
        });
        return jsonResponse({
          success: true,
          id,
          part,
          overrides: { [id]: part === "meta" ? meta : body },
          updatedAt: new Date().toISOString(),
        });
      }

      return jsonResponse({
        success: true,
        id,
        overrides: { [id]: override },
        updatedAt: new Date().toISOString(),
      });
    }

    // 2) 목록용 경량 데이터
    if (isLite) {
      const overrides = await readLiteOverrides(kv, context);
      return jsonResponse({
        success: true,
        lite: true,
        overrides,
        updatedAt: new Date().toISOString(),
      });
    }

    // 3) 전체 데이터 (예전과 동일한 응답)
    const overrides = await readFullOverrides(kv);
    return jsonResponse({
      success: true,
      overrides,
      updatedAt: new Date().toISOString(),
    });
  } catch (e: any) {
    return new Response(
      JSON.stringify({ success: false, error: e?.message || "Error fetching products" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}

export async function onRequestPost(context: any) {
  // 상품 정보 쓰기는 관리자만. (GET 은 쇼핑몰에서 공개 사용)
  const denied = await requireAdmin(context);
  if (denied) return denied;

  try {
    const kv = context.env?.CANO_STORE;
    const body = await context.request.json();
    const { productId, isDelete, clearAll, ...updates } = body;

    if (!kv) {
      return new Response(
        JSON.stringify({ success: false, error: "KV storage not configured" }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    const previous = (await kv.get(PRODUCT_KEYS.full, { type: "json" })) || {};
    let overrides: Record<string, ProductOverride> = previous;

    if (clearAll) {
      overrides = {};
    } else if (isDelete && productId) {
      delete overrides[productId];
    } else if (productId) {
      overrides[productId] = {
        ...(overrides[productId] || {}),
        ...updates,
        id: productId,
        updatedAt: new Date().toISOString(),
      };
    }

    // 1) 기존 전체 키 (관리도구 호환)
    await kv.put(PRODUCT_KEYS.full, JSON.stringify(overrides));

    // 2) 목록용 경량 사본 — 저장할 때 같이 갱신해 두면 GET ?lite=1 이 10MB 를 파싱하지 않는다.
    await kv.put(
      PRODUCT_KEYS.lite,
      JSON.stringify({
        version: PRODUCT_KEYS.liteVersion,
        updatedAt: new Date().toISOString(),
        overrides: toLiteOverrides(overrides),
      })
    );

    // 3) 상품 1건 단위 사본 — 상세 페이지가 10MB 대신 그 상품만 읽는다.
    if (clearAll) {
      const ids = Object.keys(previous);
      await Promise.all(
        ids.map((oldId) =>
          kv.delete(itemKey(oldId)).catch(() => undefined)
        )
      );
    } else if (productId) {
      if (isDelete) {
        await kv.delete(itemKey(productId));
      } else {
        await kv.put(itemKey(productId), JSON.stringify(overrides[productId]));
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: isDelete
          ? "상품이 성공적으로 삭제되었습니다."
          : "상품 상세 정보가 실시간으로 성공적으로 저장되었습니다.",
        // 예전에는 여기에 전체 override(10MB)를 다시 담아 보냈다. 저장 결과만 확인하면 되므로
        // 저장한 상품 번호만 돌려준다 (관리도구는 상태 코드만 본다).
        productId: productId || null,
        isDelete: !!isDelete,
        clearAll: !!clearAll,
      }),
      {
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
        },
      }
    );
  } catch (e: any) {
    return new Response(
      JSON.stringify({ success: false, error: e.message || "Error updating product" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}

export async function onRequestOptions() {
  return new Response(null, {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    },
  });
}
