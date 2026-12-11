# 委托文档：docxleaf-wasm Markdown 输出质量改进

## 项目背景

`docxleaf-wasm` 是本仓库 `tools/pdftools/` 中 PDF→Markdown 工具链的第二段：

```
PDF → hmyf (PDF→DOCX) → docxleaf-wasm (DOCX→Markdown) → 用户
```

- npm 包：`docxleaf-wasm`（WASM，Rust 编译）
- 仓库：https://github.com/ryanlq/docxleaf-wasm
- 本仓库中的 vendor 路径：`tools/pdftools/vendor/docxleaf/`
- 调用点：`tools/pdftools/assets/tools/pdf2md.js` → `dl.docx_to_markdown(docx)` / `dl.docx_to_ast(docx)`

## 测试场景

测试 PDF：`pdf转markdown测试/pdf版本.pdf`（由 `原始.md` 生成的 PDF，包含复杂结构：多级标题、导航栏、代码块、表格、图片、链接、脚注等）。

对比文件：
- `原始.md`：原始 Markdown 源文件
- `pdf转markdown版本.md`：经过 PDF→DOCX→Markdown 转换后的输出

## 发现的问题

### P1. 图片输出为 DOCX 内部路径，无法独立显示

**现象**：输出 `![](word/media/image1.png)`，这些是 DOCX 包内的相对路径，在独立 Markdown 中无法加载。

**期望**：将 DOCX 内嵌图片转为 base64 data URI（`![alt](data:image/png;base64,...)`），或提供可配置的图片输出策略。

**备注**：`Document.pictures` 字段已包含 `PictureSource::Embedded(usize)`，说明图片数据可获取。需要在 `docx_to_markdown` 中嵌入 base64。

---

### P2. 图片 alt 文本被渲染为正文

**现象**：输出中出现 `Image unavailable: Freehand：把决定权交给模型` 这行文字。

**期望**：无法渲染的图片应输出空字符串或 `![alt]()`，不应将 "Image unavailable: ..." 作为正文输出。

---

### P3. 复杂表格被破坏

**现象 1 — 导航栏变成 LaTeX 数学块**：

原始导航栏：`快速开始 · 论文 · 使用说明 · 网关 · 基准测试 · 安全 · 更新日志`

转换输出：
```
$$
\frac{快速开始 }{基准测试 }\frac{\cdot 论⽂ \cdot 使⽤说明 \cdot ⽹关 }{\cdot 安全 \cdot 更新⽇志}\cdot\cdot\frac{ 使⽤说明 }{ 更新⽇志}\cdot ⽹关 \cdot
$$
```

**现象 2 — 表格单元格被 `<br>` 强制拆分**：
```
| **Freehand（得分 · 单任**<br>**务成本）** |
```
原始：`| **Freehand（得分 · 单任务成本）** |`

**现象 3 — 链接丢失**：AgentOpt 系列表格中的 `arXiv`、`代码`、`项目主页` 链接变成纯文本。

**期望**：
- 复杂布局（导航栏、多列）应降级为普通文本或简单表格，不应输出 LaTeX 数学块
- 表格单元格内不应插入 `<br>` 换行
- 表格内的超链接应保留为 Markdown 链接 `[text](url)`

---

### P4. 代码块被破坏

**现象**：原始 fenced code block：
```bash
freehand login            # 用 ChatGPT（Plus 或 Pro）登录；或使用 API key：freehand login openai | anthropic
cd your/project
freehand
```

转换输出变成内联代码 spans，Tab 分隔：
```
`freehand login`	`#` 用 `ChatGPT（Plus` 或 `Pro）登录；或使用 API key：`
`cd your/project`
`freehand`	`#` 在当前目录开启交互会话
```

**期望**：识别 PDF 中的等宽字体/缩进块，还原为 fenced code block（```bash ... ```）。

---

### P5. 标题过度加粗

**现象**：`# **Freehand**`、`# **动态**`、`# **安装**` — 多了一层 `**`。

**期望**：标题不应额外加粗（Markdown 标题本身已有语义），输出 `# Freehand`。

---

### P6. 内容丢失

**现象**：
- "通过 uv tool 安装的版本可用 `freehand update` 升级。" 整句消失
- "脚本会在缺少 uv 时先安装它，再安装 Freehand 及其自带的 Python 3.12" 的部分描述丢失
- macOS 安装包格式说明（`.dmg`/`.zip`/`.AppImage`/`.deb`/`.rpm`）丢失

**期望**：不丢失文本内容，即使格式降级，文本应保留。

---

### P7. 字体连字（Ligature）问题

**现象**："config" → "conﬁg"（ﬁ 连字 U+FB01），"docs/conﬁg.md" 应该是 "config.md"。

**期望**：文本提取时处理 Unicode 连字，将 ﬁ→fi、ﬂ→fl、ﬀ→ff 等还原。

---

### P8. 额外空行

**现象**：输出文件开头有 2 个空行。

**期望**：输出不应有前导空行，或提供 trim 选项。

---

### P9. 数学公式 / LaTeX 输出（可选）

**现象**：复杂表格被渲染为 LaTeX 数学块（`\frac{}{}`），这不是用户期望的 Markdown。

**期望**：提供选项控制是否输出 LaTeX 数学块；默认不输出，降级为纯文本或简单表格。

---

## API 改进建议

### 1. `docx_to_markdown` 增加选项参数

当前签名：`docx_to_markdown(bytes: &[u8]) -> Result<String, JsValue>`

建议改为：`docx_to_markdown(bytes: &[u8], options: Option<MarkdownOptions>) -> Result<String, JsValue>`

或新增：`docx_to_markdown_with_options(bytes, options)`

```rust
pub struct MarkdownOptions {
    /// 是否保留分页标记 <!-- page N -->（默认 false）
    pub keep_page_markers: bool,
    /// 图片输出策略：Embedded (base64) | RelativePath | Omit（默认 Embedded）
    pub image_strategy: ImageStrategy,
    /// 是否输出 LaTeX 数学块（默认 false）
    pub emit_math_blocks: bool,
    /// 是否 trim 前导/尾随空行（默认 true）
    pub trim: bool,
    /// 是否处理字体连字（默认 true）
    pub normalize_ligatures: bool,
}
```

### 2. `docx_to_ast` 保持不变

AST 输出已足够丰富，本仓库的 docx2pdf 工具依赖它。保持现有 API。

### 3. 新增 `docx_to_markdown_with_images` 或扩展选项

图片 base64 嵌入是 P1 的核心需求。建议在 `MarkdownOptions` 中增加 `image_strategy` 字段，支持：
- `Embedded`：base64 data URI（推荐默认）
- `RelativePath`：当前行为（`word/media/imageN.png`）
- `Omit`：完全省略图片

---

## 验收标准

1. 使用 `pdf转markdown测试/pdf版本.pdf` 作为输入，输出的 Markdown 应满足：
   - 图片以 base64 data URI 形式嵌入，或可配置
   - 无 "Image unavailable: ..." 文字
   - 表格不包含 LaTeX 数学块（`\frac`、`$$`）
   - 代码块还原为 fenced code block
   - 标题不额外加粗（`# Freehand` 而非 `# **Freehand**`）
   - 不丢失 "通过 uv tool 安装的版本可用 freehand update 升级。" 等文本
   - "config" 不变成 "conﬁg"
   - 文件开头无多余空行

2. 现有 API 向后兼容：`docx_to_markdown(bytes)` 无参数调用仍可工作（使用默认选项）。

3. 本仓库 `tools/pdftools/assets/tools/pdf2md.js` 调用点需同步更新（如果 API 签名变化）。

## 优先级

| 优先级 | 问题 | 影响 |
|---|---|---|
| P0 | P1 图片 base64 嵌入 | 图片完全不可用 |
| P0 | P6 内容丢失 | 信息损失 |
| P1 | P3 表格损坏 | 结构错误 |
| P1 | P4 代码块破坏 | 结构错误 |
| P1 | P7 连字问题 | 文本错误 |
| P2 | P2 图片 alt 文本 | 噪音 |
| P2 | P5 标题加粗 | 格式冗余 |
| P2 | P8 额外空行 | 格式冗余 |
| P3 | P9 LaTeX 数学块 | 严重错误但可配置 |

## 联系

本委托文档由 `onnx-apps` 项目维护者提供。改进完成后，请通知本项目更新 `tools/pdftools/vendor/docxleaf/` 中的 WASM 文件。
EOF
echo "written"