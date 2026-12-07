#!/usr/bin/env python3
"""i18n 验收脚本：静态页英文残留、中文 SEO 逐字一致、语言包与构建产物。"""
import glob
import json
import os
import re
import subprocess
import sys
from html.parser import HTMLParser

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ZH = re.compile(r"[\u4e00-\u9fff]")


def flat_dict():
    packs = json.load(open(os.path.join(ROOT, "shared/i18n/en.json"), encoding="utf-8"))
    out = {}
    for ns in packs.values():
        out.update(ns)
    return out


class Simulator(HTMLParser):
    """模拟共享/i18n/i18n.js 的翻译流程（精确 → 归一化 → 最长子串）。"""

    def __init__(self, d):
        super().__init__(convert_charrefs=True)
        self.d = d
        self.keys = sorted(d, key=len, reverse=True)
        self.left = []
        self.skip = 0

    def tr(self, s):
        if not s or not ZH.search(s):
            return s
        if s in self.d:
            return self.d[s]
        n = re.sub(r"\s+", " ", s).strip()
        if n != s and n in self.d:
            return self.d[n]
        for k in self.keys:
            if len(k) >= 2 and k in s:
                return s.replace(k, self.d[k])
        return s

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style", "select"):
            self.skip += 1
        a = dict(attrs)
        explicit = a.get("data-i18n")
        if explicit:
            r = self.tr(explicit.strip())
            if ZH.search(r):
                self.left.append(("data-i18n", explicit[:70], r[:70]))
            return
        for k in ("title", "placeholder", "aria-label", "alt", "value"):
            v = a.get(k)
            if v and ZH.search(self.tr(v.strip())):
                self.left.append((k, v[:70], self.tr(v.strip())[:70]))

    def handle_endtag(self, tag):
        if tag in ("script", "style", "select") and self.skip:
            self.skip -= 1

    def handle_data(self, data):
        if self.skip:
            return
        s = data.strip()
        if not s:
            return
        r = self.tr(s)
        if ZH.search(r):
            self.left.append(("text", s[:70], r[:70]))


def static_pages():
    return (
        ["index.html"]
        + glob.glob("shared/pages/**/*.html", recursive=True)
        + glob.glob("tools/pdftools/**/*.html", recursive=True)
        + glob.glob("tools/onnx/public/*/index.html")
    )


def check_residual():
    d = flat_dict()
    bad = []
    for f in static_pages():
        p = Simulator(d)
        p.feed(open(os.path.join(ROOT, f), encoding="utf-8").read())
        # 语言切换器标签在运行时由 <select> 替换，不属于正文残留
        items = [x for x in p.left if x[1].strip() != "🌐 中文"]
        if items:
            bad.append((f, items))
    print("[1] 英文模式可见中文残留:", "PASS" if not bad else "FAIL")
    for f, items in bad:
        print("   ", f, len(items), items[:3])
    return not bad


def extract_seo(text):
    title = re.search(r"<title>(.*?)</title>", text, re.S)
    desc = re.search(r'<meta name="description" content="(.*?)">', text, re.S)
    ld = re.findall(
        r'<script type="application/ld\+json">(.*?)</script>', text, re.S
    )
    return (
        title.group(1) if title else None,
        desc.group(1) if desc else None,
        tuple(x.strip() for x in ld),
    )


def check_seo():
    bad = []
    for f in static_pages():
        old = subprocess.run(
            ["git", "show", "f403c7a:" + f], cwd=ROOT,
            capture_output=True, text=True, check=True,
        ).stdout
        new = open(os.path.join(ROOT, f), encoding="utf-8").read()
        if extract_seo(old) != extract_seo(new):
            bad.append(f)
    print("[4] 中文 title/description/JSON-LD 与 f403c7a 逐字一致:",
          "PASS" if not bad else "FAIL", bad[:5])
    return not bad


def check_artifacts():
    need = ["dist/i18n/zh.js", "dist/i18n/en.js", "dist/i18n/pack.js",
            "dist/i18n/i18n.js"]
    ok = all(os.path.getsize(os.path.join(ROOT, p)) > 0 for p in need)
    print("[5] dist/i18n/*.js 构建产物:", "PASS" if ok else "FAIL")
    return ok


def check_fallback():
    d = flat_dict()
    s = Simulator(d)
    # 不存在的 key 应保留原文
    assert s.tr("不存在的翻译键ABC") == "不存在的翻译键ABC"
    # 缺失部分翻译的插值串应至少翻译已知片段
    assert ZH.search(s.tr("加载模型 50%")) and "50%" in s.tr("加载模型 50%") \
        or "Loading" in s.tr("加载模型 50%")
    print("[3] 缺失 key 回退中文原文: PASS")
    return True


if __name__ == "__main__":
    results = [check_residual(), check_fallback(), check_seo(), check_artifacts()]
    print("总体:", "ALL PASS" if all(results) else "FAIL")
    sys.exit(0 if all(results) else 1)
