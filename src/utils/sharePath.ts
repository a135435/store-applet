import { isUsableState } from "@/utils/JTLive/state";
import { S as SRouteMap } from "@/routes/maps/s.map";
import { RouteName } from "@/routes/enums/routeNameEnum";

/**
 * 微信分享卡片路径构建工具
 *
 * @description
 * 微信 `onShareAppMessage` 返回的 `path` 有两条约束，违反后表现为「卡片点击没反应 / 打不开」，
 * 且不同微信客户端版本容错程度不一致（同一张卡片 iOS 正常、部分 Android 打不开）。
 *
 * 1. path 必须是**以 `/` 开头的完整页面路径**（官方文档原文：转发路径「必须是以 / 开头的完整路径」）。
 *    缺前导 `/` 属协议违约。注意：本仓商品分享长期用 `getCurrentPages().route`（本身不带 `/`）
 *    且线上可用，说明主流客户端能够容错，故此项按**风险点**统一补齐，不作为已证实的根因。
 * 2. query 值必须 `encodeURIComponent`（已证实）：`+` 可能被解成空格、`#` 会截断整个 query、
 *    `&` `=` `/` 会破坏参数边界；未成对编码的 `%` 还会让接收端解码时抛 `URIError: URI malformed`。
 *
 * 编码 / 解码是对称的：这里编码一次，微信客户端解析 path 时解码一次。
 * **因此接收端不要再手动 `decodeURIComponent`**，否则会二次解码破坏 `%xx` 语义（甚至抛 URIError）。
 *
 * 历史背景（推断，非定论）：JTLive 直播间分享于 2026-06-04（commit 342284c8）把 path 从
 * `/subPackages/JTLive/pages/check/index?state=...` 改为缺少前导 `/` 的
 * `subPackages/S/WebView/Check?state=...` 且未对 state 编码，此后陆续有华为 / 荣耀 Android 用户
 * 反馈「聊天里的小程序卡片点击没反应」，与本文件的约束相符。
 *
 * 统一收敛到本文件，避免各页面各写各的、再次漏掉其中一条。
 */

/** 微信分享 path 建议上限，超出后部分客户端会截断（微信未公开明确值，这里只告警不截断） */
const SHARE_PATH_MAX_LENGTH = 1024;

/** Check 中转页路径（兜底字面量与 s.map.ts 的 Check 路由一致，防路由表被裁剪时分享路径为空） */
const CHECK_PAGE_PATH = SRouteMap[RouteName.Check]?.path || "subPackages/S/WebView/Check";

export type ShareQueryValue = string | number | boolean | null | undefined;

/** 归一化页面路径：补齐前导 `/`、去掉多余的前缀斜杠 */
function normalizePagePath(pagePath: string): string {
  const normalized = String(pagePath ?? "").trim().replace(/^\/+/, "");
  return normalized ? `/${normalized}` : "";
}

/**
 * 构建分享卡片路径
 *
 * @param pagePath 页面路径，可带或不带前导 `/`（内部统一补齐）；为空时返回空串
 * @param query 查询参数，`null / undefined / ''` 的项会被丢弃（避免拼出 `?state=`）
 * @returns 以 `/` 开头、query 值已编码的完整路径；pagePath 为空时返回 `''`（微信会回退当前页）
 */
export function buildSharePath(
  pagePath: string,
  query: Record<string, ShareQueryValue> = {}
): string {
  const path = normalizePagePath(pagePath);

  if (!path) {
    console.warn("[sharePath] pagePath 为空，返回空路径（微信会回退到当前页面）");
    return "";
  }

  const search = Object.keys(query)
    .filter((key) => {
      const value = query[key];
      return value !== null && value !== undefined && value !== "";
    })
    .map(
      (key) =>
        `${encodeURIComponent(key)}=${encodeURIComponent(String(query[key]))}`
    )
    .join("&");

  const result = search ? `${path}?${search}` : path;

  if (result.length > SHARE_PATH_MAX_LENGTH) {
    console.warn(
      `[sharePath] 分享路径长度 ${result.length} 超过建议上限 ${SHARE_PATH_MAX_LENGTH}，可能被微信截断：${result.slice(0, 80)}...`
    );
  }

  return result;
}

/**
 * 社群中转页（Check）分享路径
 *
 * @param state 入口 state（短链 sg_/QrLink_ 或课程 state）
 * @returns 可用时返回编码后的完整路径；state 不可用（空 / 字面量 null）时返回空串
 *
 * @description
 * state 不可用时返回空串，调用方应据此放弃自定义 path：无 state 的 Check 会走
 * 「清缓存 → 跳公众号授权页」，而 officialState 为空时该页会渲染出
 * `undefined/mc?state=undefined` 的空白 web-view，比错误页更糟。
 */
export function buildCheckSharePath(state?: ShareQueryValue): string {
  if (!isUsableState(state)) {
    return "";
  }

  return buildSharePath(CHECK_PAGE_PATH, { state });
}
