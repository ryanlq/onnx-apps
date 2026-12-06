/* OCR 版面还原（纯几何算法，无模型、无网络）
 *
 * 输入：SDK 返回的文字行坐标 box = [x0,y0, x1,y1, x2,y2, x3,y3]（四角点，顺时针）
 * 输出：结构化区块（段落 / 标题 / 表格），用于「智能排版」视图与 TXT / Markdown 导出
 *
 * 参考思路（社区做法）：
 *  - Sanster/xy-cut：递归横切 / 纵切恢复多栏阅读顺序
 *  - img2table：按文字框左边界聚类还原表格列
 *  - RapidDoc / PP-StructureV3：版面块 + 阅读顺序 + 表格结构 三段式流水线
 * 这里的差别是只拿得到文字行，没有版面模型，所以用行高、行距、左右边界做替代信号。
 */

const CJK = /[\u3400-\u9fff\uf900-\ufaff]/;
const SENT_END = /[。．.!！?？：:；;]$/;
const LIST_START = /^\s*(?:[-•·*●○◆▪]|\(?\d{1,2}[.)、．]|[①-⑳]|第[一二三四五六七八九十百]+[章节条款])/;
const HEADING_PAT = /^\s*(?:[一二三四五六七八九十百]+、|第[一二三四五六七八九十百\d]+[章节条款]|\d+(?:\.\d+)*[、.．]\s*|[（(][一二三四五六七八九十]+[)）])/;

const median = arr => {
  const a = arr.slice().sort((x, y) => x - y);
  if (!a.length) return 0;
  const m = a.length >> 1;
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
};

/* ---------- 1. 归一化 ---------- */
export function normalizeLines(lines) {
  const out = [];
  for (const l of lines || []) {
    if (!l || !l.text || !String(l.text).trim()) continue;
    if (!Array.isArray(l.box) || l.box.length < 8) continue;
    const xs = [l.box[0], l.box[2], l.box[4], l.box[6]];
    const ys = [l.box[1], l.box[3], l.box[5], l.box[7]];
    const left = Math.min(...xs), right = Math.max(...xs);
    const top = Math.min(...ys), bottom = Math.max(...ys);
    out.push({
      text: String(l.text).trim(),
      score: typeof l.score === 'number' ? l.score : (typeof l.rec_score === 'number' ? l.rec_score : 0),
      left, right, top, bottom,
      w: Math.max(1, right - left),
      h: Math.max(1, bottom - top),
    });
  }
  return out;
}

/* ---------- 2. 行聚类：同一视觉行里的多段文字 ---------- */
export function groupBands(lines) {
  const sorted = [...lines].sort((a, b) => a.top - b.top || a.left - b.left);
  const bands = [];
  for (const ln of sorted) {
    let hit = null;
    for (let i = bands.length - 1; i >= 0 && i >= bands.length - 8; i--) {
      const b = bands[i];
      const ov = Math.min(b.bottom, ln.bottom) - Math.max(b.top, ln.top);
      if (ov > 0.5 * Math.min(b.h, ln.h)) { hit = b; break; }
    }
    if (hit) {
      hit.cells.push(ln);
      hit.left = Math.min(hit.left, ln.left);
      hit.right = Math.max(hit.right, ln.right);
      hit.top = Math.min(hit.top, ln.top);
      hit.bottom = Math.max(hit.bottom, ln.bottom);
      hit.h = Math.max(1, hit.bottom - hit.top);
    } else {
      bands.push({
        left: ln.left, right: ln.right, top: ln.top, bottom: ln.bottom, h: ln.h,
        cells: [ln],
      });
    }
  }
  for (const b of bands) {
    b.cells.sort((a, c) => a.left - c.left);
    b.text = joinCells(b.cells);
    b.score = b.cells.reduce((a, c) => a + c.score, 0) / b.cells.length;
  }
  bands.sort((a, b) => a.top - b.top || a.left - b.left);
  return bands;
}

function joinCells(cells) {
  let text = '';
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    if (i > 0) {
      const prev = cells[i - 1];
      const gap = c.left - prev.right;
      const h = Math.min(prev.h, c.h);
      const latinEdge = /[A-Za-z0-9]$/.test(prev.text) || /^[A-Za-z0-9]/.test(c.text);
      // 明显分栏的间隙补空格；西文单词边界的小间隙也要补，否则 Q4 2026 会粘成 Q42026
      if (gap > 0.55 * h) text += ' ';
      else if (latinEdge && gap > 0.16 * h) text += ' ';
    }
    text += c.text;
  }
  return text.replace(/\s+/g, ' ').trim();
}

/* ---------- 3. 表格识别：列锚点聚类 ---------- */
function clusterColumns(run, tol) {
  const xs = [];
  for (const b of run) for (const c of b.cells) xs.push(c.left);
  if (xs.length < 4) return null;
  xs.sort((a, b) => a - b);
  const centers = [];
  for (const x of xs) {
    const last = centers[centers.length - 1];
    if (last === undefined || x - last > tol) centers.push(x);
    else centers[centers.length - 1] = (last + x) / 2;
  }
  // 只保留被「过半行」用到的列，过滤偶发缩进
  const kept = centers.filter(cx =>
    run.filter(b => b.cells.some(c => Math.abs(c.left - cx) <= tol * 1.6)).length >= Math.max(2, Math.ceil(run.length * 0.5))
  );
  if (kept.length < 2 || kept.length > 10) return null;
  return { centers: kept, n: kept.length };
}

function toRow(band, cols, tol) {
  const row = new Array(cols.n).fill('');
  for (const c of band.cells) {
    let best = 0, bestD = Infinity;
    cols.centers.forEach((cx, k) => {
      const d = Math.abs(c.left - cx);
      if (d < bestD) { bestD = d; best = k; }
    });
    row[best] = row[best] ? `${row[best]} ${c.text}` : c.text;
  }
  return row;
}

export function detectTables(bands, pageW) {
  const tol = Math.max(8, pageW * 0.015);
  const items = [];
  let i = 0;

  // 单元格文字偏长、且多以句读标点结尾 → 更可能是分栏正文而不是表格
  const proseScore = run => {
    const cells = run.flatMap(b => b.cells);
    if (cells.length < 4) return { medianLen: 0, punct: 0 };
    const medianLen = median(cells.map(c => c.text.length));
    const punct = cells.filter(c => /[。！？，；：、,;:]$/.test(c.text)).length / cells.length;
    return { medianLen, punct };
  };

  while (i < bands.length) {
    if (bands[i].cells.length >= 2) {
      let j = i;
      while (j < bands.length && bands[j].cells.length >= 2) j++;
      const run = bands.slice(i, j);
      const cols = run.length >= 2 ? clusterColumns(run, tol) : null;
      if (cols && run.length >= 2) {
        const rows = run.map(b => toRow(b, cols, tol));
        const filled = rows.reduce((a, r) => a + r.filter(Boolean).length, 0) / (rows.length * cols.n);
        const { medianLen, punct } = proseScore(run);
        const articleLike = cols.n <= 3 && medianLen >= 9 && punct >= 0.4;

        if (filled >= 0.6 && !articleLike) {
          items.push({
            kind: 'table', rows, ncols: cols.n,
            left: Math.min(...run.map(b => b.left)),
            right: Math.max(...run.map(b => b.right)),
            top: run[0].top, bottom: run[run.length - 1].bottom,
            h: run[run.length - 1].bottom - run[0].top,
          });
          i = j;
          continue;
        }
        if (articleLike) {
          // 分栏正文：把每个单元格还原成独立行，交给阅读顺序按栏排布
          for (const b of run) {
            for (const c of b.cells) {
              items.push({
                kind: 'band',
                band: { text: c.text, cells: [c], score: c.score, left: c.left, right: c.right, top: c.top, bottom: c.bottom, h: c.h },
                left: c.left, right: c.right, top: c.top, bottom: c.bottom, h: c.h,
              });
            }
          }
          i = j;
          continue;
        }
      }
    }
    items.push({ kind: 'band', band: bands[i], left: bands[i].left, right: bands[i].right, top: bands[i].top, bottom: bands[i].bottom, h: bands[i].h });
    i++;
  }
  return items;
}

/* ---------- 4. 阅读顺序：递归 XY-cut ---------- */
function mergeIntervals(list) {
  const sorted = list.slice().sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const [l, r] of sorted) {
    const last = out[out.length - 1];
    if (last && l <= last[1] + 1) last[1] = Math.max(last[1], r);
    else out.push([l, r]);
  }
  return out;
}

/** 找出贯穿上下的纵向空白通道（真正的分栏），返回左侧组的最大 right */
function columnSplitX(items, pageW) {
  const covered = mergeIntervals(items.map(it => [it.left, it.right]));
  if (covered.length < 2) return null;
  const span = Math.max(...items.map(it => it.bottom)) - Math.min(...items.map(it => it.top));
  if (span <= 0) return null;
  let best = null, bestGap = Math.max(20, pageW * 0.035);
  for (let i = 1; i < covered.length; i++) {
    const gap = covered[i][0] - covered[i - 1][1];
    if (gap < bestGap) continue;
    const cut = (covered[i - 1][1] + covered[i][0]) / 2;
    const left = items.filter(it => (it.left + it.right) / 2 < cut);
    const right = items.filter(it => (it.left + it.right) / 2 >= cut);
    if (!left.length || !right.length) continue;
    const spanOf = g => Math.max(...g.map(it => it.bottom)) - Math.min(...g.map(it => it.top));
    // 两侧都要占据足够的纵向高度，避免把「编号… 日期…」这种同一行的两段拆开
    if (spanOf(left) >= span * 0.45 && spanOf(right) >= span * 0.45) {
      best = cut; bestGap = gap;
    }
  }
  return best;
}

export function readingOrder(items, pageW) {
  if (items.length <= 1) return items;
  const medH = Math.max(1, median(items.map(it => it.h)));
  const minGapY = Math.max(8, medH * 0.5);
  const minGapX = Math.max(18, pageW * 0.025);

  // ① 先看有没有贯穿全高的分栏通道
  const cut = columnSplitX(items, pageW);
  if (cut != null) {
    const left = items.filter(it => (it.left + it.right) / 2 < cut);
    const right = items.filter(it => (it.left + it.right) / 2 >= cut);
    if (left.length && right.length) {
      return [...readingOrder(left, pageW), ...readingOrder(right, pageW)];
    }
  }

  // ② 横切：按纵向空白分成上下若干段
  const byY = [...items].sort((a, b) => a.top - b.top);
  const rows = [];
  let cur = [byY[0]], bottom = byY[0].bottom;
  for (let i = 1; i < byY.length; i++) {
    const it = byY[i];
    if (it.top - bottom > minGapY) { rows.push(cur); cur = [it]; }
    else cur.push(it);
    bottom = Math.max(bottom, it.bottom);
  }
  rows.push(cur);
  if (rows.length > 1) return rows.flatMap(r => readingOrder(r, pageW));

  // ③ 纵切：行内零散元素分栏（两侧都要成段才算）
  const byX = [...items].sort((a, b) => a.left - b.left);
  const cols = [];
  let cc = [byX[0]], right = byX[0].right;
  for (let i = 1; i < byX.length; i++) {
    const it = byX[i];
    if (it.left - right > minGapX) { cols.push(cc); cc = [it]; }
    else cc.push(it);
    right = Math.max(right, it.right);
  }
  cols.push(cc);

  if (cols.length > 1 && cols.every(c => c.length >= 2)) {
    return cols.flatMap(c => readingOrder(c, pageW));
  }
  return byY.sort((a, b) => a.top - b.top || a.left - b.left);
}

/* ---------- 5. 段落合并 + 标题判定 ---------- */
function overlapX(a, b) {
  const ov = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  return ov / Math.max(1, Math.min(a.right - a.left, b.right - b.left));
}

export function buildBlocks(lines, pageW, pageH) {
  const norm = normalizeLines(lines);
  if (!norm.length) return [];
  const bands = groupBands(norm);
  const items = readingOrder(detectTables(bands, pageW), pageW);
  const medH = median(bands.map(b => b.h));

  const blocks = [];
  for (const it of items) {
    if (it.kind === 'table') {
      blocks.push({ type: 'table', rows: it.rows, ncols: it.ncols });
      continue;
    }
    const b = it.band;
    const prev = blocks[blocks.length - 1];
    const byHeight = b.h > medH * 1.32 && b.text.length <= 40;
    const byPattern = HEADING_PAT.test(b.text) && b.text.length <= 30 && !/[。，；]$/.test(b.text);
    const isHeading = byHeight || byPattern;

    if (isHeading) { blocks.push({ type: 'heading', text: b.text, level: byHeight && b.h > medH * 1.8 ? 1 : 2 }); continue; }

    if (prev && prev.type === 'para' && prev._rect) {
      const gap = b.top - prev._rect.bottom;
      const vertical = gap >= -0.3 * b.h && gap < 1.15 * b.h;
      const align = overlapX(prev._rect, b) > 0.5;
      const softEnd = !SENT_END.test(prev.text);
      const notList = !LIST_START.test(b.text);
      const sameSize = b.h > medH * 0.7 && b.h < medH * 1.45;
      if (vertical && align && softEnd && notList && sameSize) {
        const needSpace = /[A-Za-z0-9]$/.test(prev.text) && /^[A-Za-z0-9]/.test(b.text);
        prev.text += (needSpace ? ' ' : '') + b.text;
        prev._rect = { left: Math.min(prev._rect.left, b.left), right: Math.max(prev._rect.right, b.right), bottom: b.bottom };
        prev.lines.push(b);
        continue;
      }
    }
    blocks.push({
      type: 'para', text: b.text, lines: [b],
      _rect: { left: b.left, right: b.right, bottom: b.bottom },
    });
  }
  for (const bl of blocks) delete bl._rect;
  return blocks;
}

/* ---------- 6. 跨页页眉页脚清理 ---------- */
const normKey = s => String(s).replace(/\d+/g, '#').replace(/\s+/g, '');

/**
 * pages: [{ page, lines, width, height }]
 * 返回：新的 pages（已剔除重复出现在页面顶/底部的页眉页脚）
 */
export function dropRepeatedMargins(pages) {
  if (!pages || pages.length < 3) return { pages: pages || [], dropped: 0 };

  const boxOf = l => {
    const xs = [l.box[0], l.box[2], l.box[4], l.box[6]];
    const ys = [l.box[1], l.box[3], l.box[5], l.box[7]];
    const left = Math.min(...xs), right = Math.max(...xs);
    const top = Math.min(...ys), bottom = Math.max(...ys);
    return { left, right, top, bottom, h: Math.max(1, bottom - top) };
  };
  const keyOf = arr => arr.map(l => normKey(l.text)).join('|');

  const marks = pages.map(pg => {
    const top = [], bottom = [];
    for (const l of pg.lines) {
      if (!Array.isArray(l.box) || l.box.length < 8) continue;
      // 平台/来源附加的 AIGC 水印一律保留，不参与页眉页脚清理
      if (/AI\s*生成|生成时间|AIGC|由.{0,6}生成/i.test(l.text || '')) continue;
      const b = boxOf(l);
      if (b.top / pg.height < 0.13) top.push(l);
      else if (b.bottom / pg.height > 0.85) bottom.push(l);
    }
    return { top, bottom, topKey: keyOf(top), bottomKey: keyOf(bottom) };
  });

  const need = Math.max(3, Math.ceil(pages.length * 0.5));
  const count = new Map();
  for (const m of marks) {
    for (const k of [m.topKey, m.bottomKey]) if (k) count.set(k, (count.get(k) || 0) + 1);
  }
  const drop = new Set([...count.entries()].filter(([, n]) => n >= need).map(([k]) => k));
  if (!drop.size) return { pages, dropped: 0 };

  let dropped = 0;
  const out = pages.map((pg, i) => {
    const m = marks[i];
    const kill = new Set();
    if (m.topKey && drop.has(m.topKey)) for (const l of m.top) { kill.add(l); dropped++; }
    if (m.bottomKey && drop.has(m.bottomKey)) for (const l of m.bottom) { kill.add(l); dropped++; }
    if (!kill.size) return pg;
    return { ...pg, lines: pg.lines.filter(l => !kill.has(l)) };
  });
  return { pages: out, dropped };
}

/* ---------- 7. 输出序列化 ---------- */
export function blocksToText(blocks) {
  const parts = [];
  for (const b of blocks) {
    if (b.type === 'table') {
      parts.push(b.rows.map(r => r.map(c => c || '').join('\t')).join('\n'));
    } else {
      parts.push(b.text);
    }
  }
  return parts.join('\n\n');
}

export function blocksToMarkdown(blocks) {
  const out = [];
  for (const b of blocks) {
    if (b.type === 'table') {
      const header = b.rows[0] || [];
      const sep = new Array(b.ncols).fill('---');
      const body = b.rows.slice(1);
      const line = cells => '| ' + cells.map(c => (c || '').replace(/\|/g, '\\|')).join(' | ') + ' |';
      out.push([line(header), line(sep), ...body.map(line)].join('\n'));
    } else if (b.type === 'heading') {
      out.push('#'.repeat(Math.min(4, b.level + 2)) + ' ' + b.text);
    } else {
      out.push(b.text);
    }
  }
  return out.join('\n\n');
}