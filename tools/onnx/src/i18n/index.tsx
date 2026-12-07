import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import enPacks from "../../../../shared/i18n/en.json";

export type Lang = "zh" | "en";

const STORAGE_KEY = "indie-lang";

/* 语言包是唯一真源：把命名空间 JSON 摊平成「中文原文 → 英文」查表 */
const packs = enPacks as unknown as Record<string, Record<string, string>>;
const DICT: Record<string, string> = {};
Object.keys(packs).forEach((ns) => Object.assign(DICT, packs[ns]));
const KEYS = Object.keys(DICT).sort((a, b) => b.length - a.length);

const hasZh = (s: string) => /[\u4e00-\u9fff]/.test(s);

/* 精确匹配优先；再按最长子串匹配，兼容带插值的文案 */
export function translateText(s: string): string {
  if (!s || !hasZh(s)) return s;
  if (DICT[s] !== undefined) return DICT[s];
  const norm = s.replace(/\s+/g, " ").trim();
  if (norm !== s && DICT[norm] !== undefined) return DICT[norm];
  for (let i = 0; i < KEYS.length; i++) {
    const k = KEYS[i];
    if (k.length >= 2 && s.indexOf(k) !== -1) return s.split(k).join(DICT[k]);
  }
  return s;
}

function detectLang(): Lang {
  const m = /[?&]lang=([^&]*)/.exec(window.location.search);
  if (m) {
    const v = decodeURIComponent(m[1]).toLowerCase();
    if (v.indexOf("en") === 0) return "en";
    if (v.indexOf("zh") === 0) return "zh";
  }
  try {
    const s = window.localStorage.getItem(STORAGE_KEY);
    if (s === "en" || s === "zh") return s;
  } catch { /* localStorage 不可用时忽略 */ }
  if ((navigator.language || "").toLowerCase().indexOf("en") === 0) return "en";
  return "zh";
}

type Params = Record<string, string | number>;

interface I18nValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string, params?: Params) => string;
}

const I18nContext = createContext<I18nValue>({
  lang: "zh",
  setLang: () => {},
  t: (k) => k,
});

export function useI18n(): I18nValue {
  return useContext(I18nContext);
}

/** 组件里用 t('中文原文') 取文案；缺失 key 时回退中文原文 */
export function useT(): (key: string, params?: Params) => string {
  return useContext(I18nContext).t;
}

const ATTRS = ["title", "placeholder", "aria-label", "alt", "value"];

/* DOM 兜底：把 React 渲染出的中文文本节点/属性就地翻译。
 * 与 t() 并存，保证任何遗漏的文案在英文模式下也不会残留中文。 */
function translateDom() {
  const walk = (node: Node) => {
    if (node.nodeType === 3) {
      const t = node.nodeValue || "";
      if (!hasZh(t)) return;
      const lead = (t.match(/^\s*/) || [""])[0];
      const trail = (t.match(/\s*$/) || [""])[0];
      const core = t.slice(lead.length, t.length - trail.length);
      const rep = translateText(core);
      if (rep !== core) node.nodeValue = lead + rep + trail;
      return;
    }
    if (node.nodeType !== 1) return;
    const el = node as Element;
    const tag = el.tagName;
    if (tag === "SCRIPT" || tag === "STYLE") return;
    ATTRS.forEach((a) => {
      const v = el.getAttribute(a);
      if (v && hasZh(v)) {
        const r = translateText(v);
        if (r !== v) el.setAttribute(a, r);
      }
    });
    Array.from(el.childNodes).forEach(walk);
  };
  walk(document.body);
  if (document.title) document.title = translateText(document.title);
  const desc = document.querySelector('meta[name="description"]');
  if (desc) desc.setAttribute("content", translateText(desc.getAttribute("content") || ""));
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    const initial = detectLang();
    document.documentElement.lang = initial === "en" ? "en" : "zh-CN";
    return initial;
  });

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try { window.localStorage.setItem(STORAGE_KEY, l); } catch { /* ignore */ }
    const u = new URL(window.location.href);
    if (l === "en") u.searchParams.set("lang", "en");
    else u.searchParams.delete("lang");
    window.history.replaceState(null, "", u.toString());
    document.documentElement.lang = l === "en" ? "en" : "zh-CN";
  }, []);

  const t = useCallback(
    (key: string, params?: Params) => {
      let out = lang === "en" ? (DICT[key] !== undefined ? DICT[key] : key) : key;
      if (params) {
        Object.keys(params).forEach((p) => {
          out = out.split(`{${p}}`).join(String(params[p]));
          out = out.split(`${p}`).join(String(params[p]));
        });
      }
      return out;
    },
    [lang]
  );

  useEffect(() => {
    if (lang !== "en") return;
    let applying = false;
    const apply = () => {
      if (applying) return;
      applying = true;
      try { translateDom(); } finally { applying = false; }
    };
    apply();
    const mo = new MutationObserver(apply);
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => mo.disconnect();
  }, [lang]);

  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
