import { useI18n, useT, type Lang } from "./index";

/** 全站通用的语言切换器，静态页与 SPA 共用同一套语言状态与 URL 参数。 */
export default function LangSwitcher() {
  const { lang, setLang } = useI18n();
  const t = useT();
  return (
    <select
      className="lang-switch"
      aria-label="Language"
      value={lang}
      onChange={(e) => setLang(e.target.value as Lang)}
    >
      <option value="zh">{t("中文")}</option>
      <option value="en">English</option>
    </select>
  );
}
