import { useState, useEffect, useCallback } from "react";
import { apps, resolveToolId } from "./registry";

export type ToolId = string | null;

/**
 * 极简路由：hash 路由（/onnx/#/rmbg）+ ?app=<id> 兼容（含 legacyIds）。
 * - hash 与 ?app= 任一命中均可打开对应工具
 * - navigate 走 pushState，浏览器前进/后退可用（popstate/hashchange 同步状态）
 * - 刷新后 hash 深链仍能打开
 */
function readLocation(): ToolId {
  // hash 优先：#/<id>
  const hash = window.location.hash.replace(/^#\/?/, "");
  if (hash) {
    const resolved = resolveToolId(hash);
    if (resolved) return resolved;
  }
  // ?app=<id> 兼容（落地页 CTA / 旧链接，含 legacyIds）
  const app = new URLSearchParams(window.location.search).get("app");
  if (app) {
    const resolved = resolveToolId(app);
    if (resolved) return resolved;
  }
  return null;
}

function buildUrl(toolId: ToolId): string {
  /* 从当前 URL 出发，保留除 app 外的查询参数（尤其 lang），再设置 hash。
   * 这样分享出去的深链仍然带着语言选择。 */
  const url = new URL(window.location.href);
  url.searchParams.delete("app");
  url.hash = toolId ? `/${toolId}` : "";
  return url.toString();
}

export function useToolRoute() {
  const [toolId, setToolId] = useState<ToolId>(readLocation);

  useEffect(() => {
    // 初始 ?app= 命中时归一化为 hash（replaceState，不产生历史记录）
    if (window.location.hash === "") {
      const app = new URLSearchParams(window.location.search).get("app");
      const resolved = app ? resolveToolId(app) : null;
      if (resolved) {
        window.history.replaceState(null, "", buildUrl(resolved));
      }
    }
    const onPop = () => setToolId(readLocation());
    window.addEventListener("popstate", onPop);
    window.addEventListener("hashchange", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("hashchange", onPop);
    };
  }, []);

  const navigate = useCallback((id: ToolId) => {
    setToolId(id);
    window.history.pushState(null, "", buildUrl(id));
  }, []);

  const activeTool = toolId
    ? (apps.find((a) => a.id === toolId) ?? null)
    : null;

  return { toolId, navigate, activeTool };
}
