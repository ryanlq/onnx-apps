/* 全站静态页 i18n 运行时（无外部依赖，file:// 亦可运行）
 * 语言包由 build-site.sh 生成到 dist/i18n/pack.js：window.I18N = { zh:{...}, en:{...} }
 * 机制：DOM 文本节点 / 属性按中文原文查表替换为英文；切换语言写 localStorage 并刷新页面。
 * 缺失 key 时保留中文原文（fallback），不会空白。
 */
(function () {
  'use strict';

  var KEY = 'indie-lang';
  var DICT = (window.I18N && window.I18N.en) || {};
  var KEYS = Object.keys(DICT).sort(function (a, b) { return b.length - a.length; });
  var lang = 'zh';

  function hasZh(s) { return /[\u4e00-\u9fff]/.test(s); }

  function detect() {
    var m = /[?&]lang=([^&]*)/.exec(window.location.search);
    if (m) {
      var v = decodeURIComponent(m[1]).toLowerCase();
      if (v.indexOf('en') === 0) return 'en';
      if (v.indexOf('zh') === 0) return 'zh';
    }
    try {
      var s = window.localStorage.getItem(KEY);
      if (s === 'en' || s === 'zh') return s;
    } catch (e) { /* 隐私模式下 localStorage 可能不可用 */ }
    var n = (window.navigator.language || '').toLowerCase();
    if (n.indexOf('en') === 0) return 'en';
    return 'zh';
  }

  /* 精确匹配优先；再按最长子串匹配，兼容插值文案（如「加载模型 50%」）。 */
  function translate(s) {
    if (!s || !hasZh(s)) return s;
    if (DICT[s] !== undefined) return DICT[s];
    var norm = s.replace(/\s+/g, ' ').trim();
    if (norm !== s && DICT[norm] !== undefined) return DICT[norm];
    for (var i = 0; i < KEYS.length; i++) {
      var k = KEYS[i];
      if (k.length >= 2 && s.indexOf(k) !== -1) return s.split(k).join(DICT[k]);
    }
    return s;
  }

  function withLang(href) {
    if (!href || href.charAt(0) === '#') return href;
    if (/^(https?:|mailto:|tel:|javascript:|data:)/i.test(href)) return href;
    try {
      var u = new URL(href, window.location.href);
      if (u.origin !== window.location.origin) return href;
      if (lang === 'en') u.searchParams.set('lang', 'en');
      else u.searchParams.delete('lang');
      return u.pathname + (u.search || '') + (u.hash || '');
    } catch (e) { return href; }
  }

  var ATTRS = ['title', 'placeholder', 'aria-label', 'alt', 'value', 'data-i18n-title', 'data-i18n-placeholder'];

  function walk(node) {
    if (node.nodeType === 3) {
      var t = node.nodeValue;
      if (!hasZh(t)) return;
      var lead = (t.match(/^\s*/) || [''])[0];
      var trail = (t.match(/\s*$/) || [''])[0];
      var core = t.slice(lead.length, t.length - trail.length);
      var rep = translate(core);
      if (rep !== core) node.nodeValue = lead + rep + trail;
      return;
    }
    if (node.nodeType !== 1) return;
    var tag = node.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT') return;

    for (var i = 0; i < ATTRS.length; i++) {
      var a = ATTRS[i];
      var v = node.getAttribute(a);
      if (v && hasZh(v)) {
        var r = translate(v);
        if (r !== v) node.setAttribute(a, r);
      }
    }
    if (tag === 'A') {
      var h = node.getAttribute('href');
      if (h) {
        var nh = withLang(h);
        if (nh !== h) node.setAttribute('href', nh);
      }
    }
    var explicit = node.getAttribute('data-i18n');
    if (explicit && hasZh(explicit)) node.textContent = translate(explicit);

    for (var j = 0; j < node.childNodes.length; j++) walk(node.childNodes[j]);
  }

  /* JSON-LD：中文版逐字保留；英文版递归翻译字符串值后重新序列化。 */
  function translateJsonLd() {
    var blocks = document.querySelectorAll('script[type="application/ld+json"]');
    for (var i = 0; i < blocks.length; i++) {
      var el = blocks[i];
      try {
        var obj = JSON.parse(el.textContent);
        (function recur(o) {
          if (typeof o === 'string') return translate(o);
          if (Array.isArray(o)) { o.forEach(function (v, idx) { o[idx] = recur(v); }); return o; }
          if (o && typeof o === 'object') {
            Object.keys(o).forEach(function (k) { o[k] = recur(o[k]); });
            return o;
          }
          return o;
        })(obj);
        el.textContent = JSON.stringify(obj, null, 2);
      } catch (e) { /* 保留原样 */ }
    }
  }

  function installSwitcher() {
    var existing = document.querySelector('.lang-switch');
    if (existing) {
      /* chrome() 动态注入 header 后，把先前挂在 body 的切换器移进去 */
      if (existing.parentNode === document.body) {
        var h = document.querySelector('header .nav-inner') ||
          document.querySelector('header .inner') ||
          document.querySelector('header .wrap');
        if (h) h.appendChild(existing);
      }
      return;
    }
    var sel = document.createElement('select');
    sel.className = 'lang-switch';
    sel.setAttribute('aria-label', 'Language');
    sel.innerHTML = '<option value="zh">中文</option><option value="en">English</option>';
    sel.value = lang;
    sel.addEventListener('change', function () {
      var u = new URL(window.location.href);
      if (sel.value === 'en') u.searchParams.set('lang', 'en');
      else u.searchParams.delete('lang');
      try { window.localStorage.setItem(KEY, sel.value); } catch (e) {}
      window.location.href = u.toString();
    });

    var pill = document.querySelector('.lang-pill');
    if (pill && pill.parentNode) { pill.parentNode.replaceChild(sel, pill); return; }
    var host = document.querySelector('header .nav-inner') ||
      document.querySelector('header .inner') ||
      document.querySelector('header .wrap') ||
      document.querySelector('.site-header') ||
      document.querySelector('header');
    if (host) host.appendChild(sel);
    else document.body.appendChild(sel);
  }

  function installStyle() {
    if (document.getElementById('i18n-style')) return;
    var s = document.createElement('style');
    s.id = 'i18n-style';
    s.textContent =
      '.lang-switch{margin-left:auto;appearance:none;border:1px solid var(--dt-border,#d8deea);' +
      'background:var(--dt-surface,#fff);color:var(--dt-ink,#1f2430);border-radius:999px;' +
      'padding:6px 12px;font-size:13px;font-weight:700;cursor:pointer;line-height:1.2;' +
      'box-shadow:var(--dt-shadow-sm,0 1px 2px rgba(16,24,40,.05));}' +
      '.lang-switch:focus{outline:2px solid var(--dt-primary,#4f6ef7);outline-offset:2px}' +
      '@media(max-width:640px){.lang-switch{padding:5px 8px;font-size:12px}}';
    document.head.appendChild(s);
  }

  function apply() {
    lang = detect();
    document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
    installStyle();
    installSwitcher();
    if (lang !== 'en') return;
    if (document.title) document.title = translate(document.title);
    var desc = document.querySelector('meta[name="description"]');
    if (desc) desc.setAttribute('content', translate(desc.getAttribute('content') || ''));
    var kw = document.querySelector('meta[name="keywords"]');
    if (kw) kw.setAttribute('content', translate(kw.getAttribute('content') || ''));
    walk(document.documentElement);
    translateJsonLd();
  }

  function boot() {
    apply();
    /* chrome() 等模块脚本可能稍后注入 header/aside/footer，补一次扫描 */
    if (window.MutationObserver) {
      var mo = new MutationObserver(function (records) {
        var hasAdd = false;
        for (var i = 0; i < records.length; i++) {
          if (records[i].addedNodes && records[i].addedNodes.length) { hasAdd = true; break; }
        }
        if (!hasAdd) return;
        mo.disconnect();
        if (lang === 'en') { walk(document.documentElement); translateJsonLd(); }
        installSwitcher();
        setTimeout(function () {
          mo.observe(document.body, { childList: true, subtree: true });
        }, 0);
      });
      mo.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
