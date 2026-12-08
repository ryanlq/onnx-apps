import { Suspense } from "react";
import { ToastContainer } from "react-toastify";
import "./App.css";
import { apps, STATUS_TOAST } from "./app/registry";
import { useToolRoute } from "./app/router";
import { useT } from "./i18n";
import LangSwitcher from "./i18n/LangSwitcher";

// 加载状态组件
function AppLoader() {
  const t = useT();
  return (
    <div className="app-loader">
      <div className="loader-spinner"></div>
      <p>{t("加载中...")}</p>
    </div>
  );
}

// 获取分类标签
function getCategoryLabel(category: string, t: (k: string) => string): string {
  const labels: Record<string, string> = {
    image: t("图像处理"),
    video: t("视频处理"),
    audio: t("音频处理"),
    other: t("其他工具"),
  };
  return labels[category] || category;
}

function App() {
  const { navigate, activeTool } = useToolRoute();
  const t = useT();

  // 打开工具：唯一 ToastContainer 按注册表渲染（首页时为默认 props）
  if (activeTool) {
    const AppComponent = activeTool.component;
    return (
      <>
        <ToastContainer {...activeTool.toast} />
        <Suspense fallback={<AppLoader />}>
          <div className="app-wrapper">
            <AppComponent onBack={() => navigate(null)} />
          </div>
        </Suspense>
      </>
    );
  }

  // 首页应用列表（仅外壳与布局，注册表 / 路由逻辑不变）
  return (
    <>
      <ToastContainer {...STATUS_TOAST} />
      <div className="site-shell">
        <header className="site-header">
          <div className="nav-inner">
            <a className="brand" href="/">
              <img className="brand-cat" src="/assets/cat-logo.webp" alt="" />
              Indie Tools
            </a>
            <nav className="main-nav">
              <a href="/">{t("首页")}</a>
              <a className="active" href="/onnx/">{t("AI 工具")}</a>
              <a href="/guides/">{t("指南")}</a>
              <a href="/about/">{t("关于")}</a>
            </nav>
            <LangSwitcher />
          </div>
        </header>

        <div className="home-container">
          <div className="home-layout">
            <aside className="tool-sidebar">
              <div className="side-title">{t("全部工具")}</div>
              <div className="side-group-label">{t("AI 工具")}</div>
              {apps.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  className="side-link"
                  onClick={() => navigate(app.id)}
                >
                  {app.iconSvg ? (
                    <svg className="side-ico" aria-hidden="true"><use href="/assets/icons.svg#{app.iconSvg}"/></svg>
                  ) : (
                    <span className="side-ico" aria-hidden="true">{app.icon}</span>
                  )}
                  <span>{t(app.title)}</span>
                </button>
              ))}
              <div className="side-group-label">{t("其他")}</div>
              <a className="side-link" href="/pdftools/">
                <svg className="side-ico" aria-hidden="true"><use href="/assets/icons.svg#ic-pdf-workshop"/></svg>
                <span>{t("PDF 工坊")}</span>
              </a>
              <a className="side-link" href="/guides/">
                <svg className="side-ico" aria-hidden="true"><use href="/assets/icons.svg#ic-guide"/></svg>
                <span>{t("使用指南")}</span>
              </a>
            </aside>

            <div className="home-main">
              <nav className="crumbs">
                <a href="/">{t("首页")}</a> / {t("AI 工具")}
              </nav>

              <section className="home-hero">
                <div className="hero-copy">
                  <h1 className="home-title">{t("AI 工具")}</h1>
                  <p className="home-subtitle">{t("简单 · 私密 · 强大")}</p>
                  <p>
                    {t("图片一键去背景、图像修复、超分辨率增强、语音转文字、AI 小说去水——全部在浏览器本地运行")}
                  </p>
                </div>
                <div className="hero-art">
                  <img
                    className="hero-cat"
                    src="/assets/cat-hero.webp"
                    alt={t("抱着笔记本电脑的小猫")}
                  />
                  <div className="bubble">
                    {t("你的文件")}<br />
                    <u>{t("始终留在设备上！")}</u>
                  </div>
                </div>
              </section>

              <div className="apps-grid">
                {apps.map((app) => (
                  <div
                    key={app.id}
                    className="app-card"
                    onClick={() => navigate(app.id)}
                  >
                    {app.badge && <div className="app-badge">{app.badge}</div>}
                    <div className="app-icon">
                      {app.iconSvg ? (
                        <svg aria-hidden="true"><use href="/assets/icons.svg#{app.iconSvg}"/></svg>
                      ) : (
                        <span aria-hidden="true">{app.icon}</span>
                      )}
                    </div>
                    <div className="app-text">
                      <h3 className="app-title">{t(app.title)}</h3>
                      <p className="app-description">{app.description ? t(app.description) : ""}</p>
                      <div className="app-category">
                        <span className={`category-badge ${app.category}`}>
                          {getCategoryLabel(app.category, t)}
                        </span>
                      </div>
                    </div>
                    <span className="app-arrow" aria-hidden="true">›</span>
                  </div>
                ))}
                <a className="app-card" href="/pdftools/">
                  <div className="app-icon">
                    <svg aria-hidden="true"><use href="/assets/icons.svg#ic-pdf-workshop"/></svg>
                  </div>
                  <div className="app-text">
                    <h3 className="app-title">{t("PDF 工坊")}</h3>
                    <p className="app-description">
                      {t("22 个本地 PDF 工具：合并、拆分、压缩、OCR……文件不上传")}
                    </p>
                    <div className="app-category">
                      <span className="category-badge other">{t("其他工具")}</span>
                    </div>
                  </div>
                  <span className="app-arrow" aria-hidden="true">›</span>
                </a>
              </div>

              <div className="home-footer">
                Powered by ONNX Runtime Web · <a href="/">{t("← 返回 indie 工具箱")}</a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default App;
