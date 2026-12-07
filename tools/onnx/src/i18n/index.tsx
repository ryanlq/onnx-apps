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

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(detectLang);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try { window.localStorage.setItem(STORAGE_KEY, l); } catch { /* ignore */ }
    const u = new URL(window.location.href);
    if (l === "en") u.searchParams.set("lang", "en");
    else u.searchParams.delete("lang");
    window.history.replaceState(null, "", u.toString());
  }, []);

  /* html lang 由 state 驱动，不再在渲染期或 DOM 兜底里写文案 */
  useEffect(() => {
    document.documentElement.lang = lang === "en" ? "en" : "zh-CN";
  }, [lang]);

  const t = useCallback(
    (key: string, params?: Params) => {
      /* zh 模式：key 即中文原文（gettext 风格）；缺失 key 也回退原文 */
      let out = lang === "en" && DICT[key] !== undefined ? DICT[key] : key;
      if (params) {
        Object.keys(params).forEach((name) => {
          /* 只替换 {name} 占位符，不把参数名当普通子串全局替换 */
          out = out.split(`{${name}}`).join(String(params[name]));
        });
      }
      return out;
    },
    [lang]
  );

  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
