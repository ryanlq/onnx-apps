# GetDone 工具箱（indie.de5.net）

免费在线工具站：AI 工具 + PDF 工坊，全部在浏览器本地运行，文件不上传。

## 工具

| 合集 | 地址 | 内容 |
| --- | --- | --- |
| AI 工具 | `/onnx/` | 一键去背景、图像修复、图像增强、去水阅读、语音识别（Whisper） |
| PDF 工坊 | `/pdftools/` | 21 个 PDF 工具：合并、拆分、压缩、OCR…… |

## 项目结构（平级工具集）

```
.
├── index.html            # 枢纽首页（静态）
├── tools/
│   ├── onnx/             # ONNX SPA（Vite + React 19 + TS，部署在 /onnx/）
│   │   ├── package.json
│   │   ├── src/
│   │   └── public/       # 含 bge-small-zh-v1.5 本地模型
│   └── pdftools/         # PDF 工具箱（纯静态，21 个工具）
├── scripts/
│   └── build-site.sh     # 组装 dist/ 的构建脚本
├── DEPLOY.md             # 快速部署指南
└── CLOUDFLARE_PAGES_DEPLOYMENT.md
```

新工具以平级目录加进 `tools/`，在 `scripts/build-site.sh` 里加一行复制，
再在枢纽首页 `index.html` 里加一张卡。

## 构建

```bash
bash scripts/build-site.sh
```

产物在 `dist/`：`index.html`（枢纽首页）+ `onnx/`（AI 工具）+
`pdftools/`（PDF 工坊）+ `_headers`（COOP/COEP 只作用于 `/onnx/*`，
ONNX 需要 SharedArrayBuffer）。

## 部署

Cloudflare Pages（仓库构建，项目 `onnx-apps`）：

- Build command: `bash scripts/build-site.sh`
- Build output directory: `dist`
- Root directory: （留空）

> 构建命令必须改成上面的脚本。旧命令 `pnpm install --ignore-scripts && pnpm run build`
> 只构建 ONNX SPA，会丢掉枢纽首页和 PDF 工具。

详见 [DEPLOY.md](./DEPLOY.md)。

## 本地开发

ONNX SPA：

```bash
cd tools/onnx
pnpm install --ignore-scripts
pnpm run dev      # 开发服务，见终端输出的地址（带 /onnx/ 前缀）
```

PDF 工具箱是纯静态文件，用任意静态服务器打开 `tools/pdftools/` 目录即可。
