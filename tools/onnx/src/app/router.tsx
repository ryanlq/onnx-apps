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
  if (toolId) {
    const { origin, pathname } = window.location;
    return `${origin}${pathname}#/${toolId}`;
  }
  // 回到首页：去掉 hash
  const url = new URL(window.location.href);
  url.hash = "";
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
