#!/usr/bin/env bash
# 组装工具站：把各平级工具集拼成一个 dist/，供 Cloudflare Pages 部署。
#
# 布局：
#   index.html        -> dist/index.html            （枢纽首页，静态）
#   tools/onnx/       -> dist/onnx/                 （ONNX SPA，Vite 构建）
#   tools/pdftools/   -> dist/pdftools/             （PDF 工具箱，纯静态）
#   dist/_headers     （本脚本生成；COOP/COEP 只作用于 /onnx/*）
#
# Cloudflare Pages 构建设置：
#   Build command:         bash scripts/build-site.sh
#   Build output directory: dist
#   Root directory:        （留空，仓库根目录即站点根目录）
#
# 注意：构建命令不要再用 `pnpm install --ignore-scripts && pnpm run build`
# （那是重组前的单 SPA 命令，只会构建 tools/onnx，丢掉枢纽首页和 PDF 工具）。

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

# ---- 1. 构建 ONNX SPA（tools/onnx）----
if [ ! -d tools/onnx/node_modules ]; then
  if command -v pnpm >/dev/null 2>&1; then
    (cd tools/onnx && pnpm install --ignore-scripts)
  else
    echo "错误：tools/onnx/node_modules 不存在，且本机没有 pnpm，无法安装依赖" >&2
    exit 1
  fi
fi

if command -v pnpm >/dev/null 2>&1; then
  (cd tools/onnx && pnpm run build)
else
  # 本机（无 pnpm 时）直接用已安装的本地二进制构建，与 pnpm run build 等价
  (cd tools/onnx && ./node_modules/.bin/tsc -b && ./node_modules/.bin/vite build)
fi

# ---- 2. 组装 dist/ ----
rm -rf dist
mkdir -p dist/onnx dist/pdftools

cp -r tools/onnx/dist/. dist/onnx/
cp -r tools/pdftools/. dist/pdftools/
cp index.html dist/index.html

# ---- 2.5 全站共享设计 Token、猫咪 SVG 与新增静态页面 ----
# design-tokens.css 是唯一真源；静态页与 PDF 工坊通过 /design-tokens.css 引用。
mkdir -p dist/assets
cp shared/design-tokens.css dist/design-tokens.css
cp -r shared/assets/. dist/assets/
cp -r shared/pages/. dist/

# ---- 2.6 i18n：语言包（唯一真源）+ 静态页运行时 ----
# pack.js 把 zh/en 两套查表挂到 window.I18N，静态页用 <script> 同步加载，
# 不依赖 fetch / CORS，file:// 本地预览同样可用。
mkdir -p dist/i18n
cp shared/i18n/i18n.js dist/i18n/i18n.js
python3 - <<'PY'
import json
for name in ('zh', 'en'):
    packs = json.load(open('shared/i18n/%s.json' % name, encoding='utf-8'))
    flat = {}
    for ns in packs.values():
        flat.update(ns)
    with open('dist/i18n/%s.js' % name, 'w', encoding='utf-8') as f:
        f.write('window.I18N = window.I18N || {};\n')
        f.write('window.I18N.%s = %s;\n' % (name, json.dumps(flat, ensure_ascii=False)))
p = {}
for name in ('zh', 'en'):
    packs = json.load(open('shared/i18n/%s.json' % name, encoding='utf-8'))
    flat = {}
    for ns in packs.values():
        flat.update(ns)
    p[name] = flat
with open('dist/i18n/pack.js', 'w', encoding='utf-8') as f:
    f.write('window.I18N = %s;\n' % json.dumps(p, ensure_ascii=False))
PY

# ---- 4. SEO：robots.txt + sitemap.xml（新增页面后记得更新根目录 sitemap.xml）----
cp robots.txt sitemap.xml dist/

# ---- 3. 根 _headers：COOP/COEP 只给 /onnx/*（ONNX 需要 SharedArrayBuffer）----
# 注意：PDF 工具同源也不等于不受 COEP 影响 —— qpdf-wasm 用 pthread worker，
# 同源 worker 脚本在 COEP: require-corp 下一样会被拦（ERR_BLOCKED_BY_RESPONSE），
# 引擎会一直停在“正在加载…”。所以 vendor/qpdf/* 必须补 CORP + COEP。
cat > dist/_headers <<'EOF'
# COOP/COEP：ONNX 工具与 qpdf-wasm（PDF 加密/解密）需要 SharedArrayBuffer
/onnx/*
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: require-corp
  X-Content-Type-Options: nosniff

/pdftools/tools/encrypt.html
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: require-corp
  X-Content-Type-Options: nosniff

/pdftools/tools/decrypt.html
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: require-corp
  X-Content-Type-Options: nosniff

# qpdf-wasm 的 pthread worker 脚本：没有这两行，worker 会被 COEP 拦下，引擎加载不到头
/pdftools/vendor/qpdf/*
  Cross-Origin-Resource-Policy: same-origin
  Cross-Origin-Embedder-Policy: require-corp

/pdftools/tools/docx2pdf.html
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: require-corp
  X-Content-Type-Options: nosniff

# ONNX 静态资源：长期缓存
/onnx/assets/*
  Cache-Control: public, max-age=31536000, immutable

# ONNX WASM：长期缓存
/onnx/*.wasm
  Cache-Control: public, max-age=31536000, immutable
EOF

echo "构建完成："
echo "  dist/index.html          （枢纽首页）"
echo "  dist/onnx/               （AI 工具，$(du -sh dist/onnx | cut -f1)）"
echo "  dist/pdftools/           （PDF 工坊，$(du -sh dist/pdftools | cut -f1)）"
echo "  dist/_headers            （COOP/COEP /onnx/* + /pdftools/tools/encrypt,decrypt.html）"
