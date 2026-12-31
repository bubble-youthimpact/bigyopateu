/* 비교파트 core: data, helpers, icons, compare tray, router.
 * Plain scripts (no modules) so the same files run on GitHub Pages and
 * inside the iOS / Android WebView from local files. */
(function () {
  'use strict';

  var BP = (window.BP = window.BP || {});
  var CONFIG = (BP.config = window.BIGYO_CONFIG || {});
  var DATA = (window.BIGYO_DATA && window.BIGYO_DATA.apartments) || [];
  // The apartment list (js/data/apartments.js, ~1 MB) is loaded only when a page needs it — see BP.loadData.
  BP.dataReady = DATA.length > 0;

  BP.inApp = /BigyoPateuApp/i.test(navigator.userAgent);

  /* ---------- data ---------- */
  var byId = {};
  // "서울 동작구 상도동" — 시·도, 시·군·구, 읍·면·동 (older data has only the 동)
  var SIDOS = {};   // 시·도 names used in the data (short form, as in "서울 동작구 상도동")
  function prep(a) { a.region = [a.sido, a.sigungu, a.dong].filter(Boolean).join(' '); byId[a.id] = a; noteSido(a); }
  DATA.forEach(prep);
  BP.apartments = DATA;
  BP.get = function (id) { return byId[id]; };
  function useData(d) {
    window.BIGYO_DATA = d;
    DATA.length = 0;
    Array.prototype.push.apply(DATA, d.apartments);
    byId = {};
    DATA.forEach(prep);
    detailTried = {};
    Object.keys(window.BIGYO_DETAIL || {}).forEach(mergeDetail);
    BP.dataReady = true;
  }
  // Apps: swap in newer data downloaded from the website (see js/live-data.js)
  BP.replaceData = function (d) {
    useData(d);
    var page = BP.parseHash ? BP.pages[BP.parseHash().name] : null;
    if (BP.render && page && !page.noData) BP.render();
  };
  // Load the apartment list once, then call done(ok). Pages that need it wait for it (see BP.render).
  var dataWait = null;
  BP.loadData = function (done) {
    if (BP.dataReady) { done(true); return; }
    if (dataWait) { dataWait.push(done); return; }
    dataWait = [done];
    var s = document.createElement('script');
    s.src = 'js/data/apartments.js';
    s.onload = function () {
      var d = window.BIGYO_DATA, ok = !!(d && d.apartments);
      if (ok) useData(window.BP_LIVE ? BP_LIVE.pick(d) : d);
      var cbs = dataWait; dataWait = null;
      cbs.forEach(function (f) { f(ok); });
      if (ok && window.BP_LIVE) BP_LIVE.refresh();
    };
    s.onerror = function () { var cbs = dataWait; dataWait = null; s.remove(); cbs.forEach(function (f) { f(false); }); };
    document.head.appendChild(s);
  };
  BP.areas = function () {
    var seen = {}, out = [];
    DATA.forEach(function (a) { if (a.dong && !seen[a.dong]) { seen[a.dong] = 1; out.push(a.dong); } });
    return out;
  };
  // area: "" (all) · a 동 name ("상도동", older links) · a region path ("서울", "서울 동작구", "서울 동작구 상도동")
  BP.matchArea = function (a, area) {
    if (!area) return true;
    if (area.indexOf(' ') < 0 && !SIDOS[area]) return a.dong === area;
    return a.region === area || a.region.indexOf(area + ' ') === 0;
  };
  BP.inArea = function (area) { return DATA.filter(function (a) { return BP.matchArea(a, area); }); };
  function noteSido(a) { if (a.sido) SIDOS[a.sido] = 1; }
  // 시·도 → 시·군·구 → 동 lists, sorted, with apartment counts
  var regionCache = null;
  BP.regions = function () {
    if (regionCache && regionCache.n === DATA.length) return regionCache.tree;
    var tree = {};
    DATA.forEach(function (a) {
      if (!a.sido) return;
      var s = tree[a.sido] = tree[a.sido] || { n: 0, gu: {} };
      var g = s.gu[a.sigungu] = s.gu[a.sigungu] || { n: 0, dong: {} };
      s.n++; g.n++; g.dong[a.dong] = (g.dong[a.dong] || 0) + 1;
    });
    regionCache = { n: DATA.length, tree: tree };
    return tree;
  };
  BP.dongCount = function () { var n = 0, t = BP.regions(); Object.keys(t).forEach(function (s) { Object.keys(t[s].gu).forEach(function (g) { n += Object.keys(t[s].gu[g].dong).length; }); }); return n; };
  BP.areaLabel = function (area) { return area ? (area.indexOf(' ') < 0 && !SIDOS[area] ? area : area.split(' ').slice(-1)[0]) : '전체'; };
  var KO = function (x, y) { return x.localeCompare(y, 'ko'); };
  var SIDO_ORDER = ['서울', '경기', '인천', '부산', '대구', '전남광주', '광주', '대전', '울산', '세종', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주'];
  var sidoRank = function (k) { var i = SIDO_ORDER.indexOf(k); return i < 0 ? 99 : i; };
  // Three linked selects (시·도 / 시·군·구 / 동). The current area is kept in data-area on the wrapper.
  BP.regionPicker = function (area, opts) {
    opts = opts || {};
    var tree = BP.regions(), parts = area && (area.indexOf(' ') >= 0 || SIDOS[area]) ? area.split(' ') : [];
    var sido = parts[0] || '', gu = parts.length > 2 ? parts.slice(1, -1).join(' ') : (parts[1] || ''), dong = parts.length > 2 ? parts[parts.length - 1] : '';
    if (parts.length === 2) { gu = parts[1]; dong = ''; }
    if (sido && tree[sido] && gu && !tree[sido].gu[gu]) { gu = parts.slice(1).join(' '); dong = ''; }
    var sidos = Object.keys(tree).sort(function (x, y) { return sidoRank(x) - sidoRank(y) || KO(x, y); });
    var gus = sido && tree[sido] ? Object.keys(tree[sido].gu).sort(KO) : [];
    var dongs = sido && gu && tree[sido] && tree[sido].gu[gu] ? Object.keys(tree[sido].gu[gu].dong).sort(KO) : [];
    function opt(v, label, on) { return '<option value="' + esc(v) + '"' + (on ? ' selected' : '') + '>' + esc(label) + '</option>'; }
    return '<div class="region-pick' + (opts.cls ? ' ' + opts.cls : '') + '" data-region-pick>' +
      '<label><span class="sr-only">시·도</span><select class="select" data-level="0">' + opt('', '전체 지역', !sido) + sidos.map(function (k) { return opt(k, k, k === sido); }).join('') + '</select></label>' +
      '<label><span class="sr-only">시·군·구</span><select class="select" data-level="1"' + (sido ? '' : ' disabled') + '>' + opt('', sido ? '시·군·구 전체' : '시·군·구', !gu) + gus.map(function (k) { return opt(k, k, k === gu); }).join('') + '</select></label>' +
      '<label><span class="sr-only">읍·면·동</span><select class="select" data-level="2"' + (gu ? '' : ' disabled') + '>' + opt('', gu ? '동 전체' : '읍·면·동', !dong) + dongs.map(function (k) { return opt(k, k, k === dong); }).join('') + '</select></label>' +
    '</div>';
  };
  // Call once on a container; onChange(area) runs when any of its region pickers changes
  BP.bindRegionPicker = function (root, onChange, opts) {
    root.addEventListener('change', function (e) {
      var sel = e.target.closest('[data-region-pick] select');
      if (!sel) return;
      var box = sel.closest('[data-region-pick]'), lv = +sel.getAttribute('data-level');
      var v = [0, 1, 2].map(function (i) { return i <= lv ? box.querySelector('[data-level="' + i + '"]').value : ''; });
      if (!v[0]) v = ['', '', '']; else if (!v[1]) v[2] = '';
      var area = v.filter(Boolean).join(' ');
      root.querySelectorAll('[data-region-pick]').forEach(function (b) { b.outerHTML = BP.regionPicker(area, opts); });
      onChange(area);
    });
  };

  /* ---------- details (schools, shops, academies …) of the larger data set, loaded per 시·군·구 ---------- */
  var detailWait = {}, detailTried = {};
  function mergeDetail(c) {
    var d = (window.BIGYO_DETAIL || {})[c];
    if (!d) return false;
    Object.keys(d).forEach(function (id) { var a = byId[id]; if (a && !a._full) { Object.assign(a, d[id]); a._full = true; } });
    return true;
  }
  BP.hasDetails = function (a) { return !a || !a.d || a._full || detailTried[a.d] || (mergeDetail(a.d) && !!a._full); };
  // called by each detail file when it has loaded
  BP.detailLoaded = function (c) { mergeDetail(c); };
  function loadChunk(c, want, done) {
    if (detailWait[c]) { detailWait[c].push(done); return; }
    detailWait[c] = [done];
    var path = 'js/data/detail/' + c + '.js', site = (CONFIG.siteUrl || '').replace(/\/?$/, '/');
    function finish() {
      detailTried[c] = true;
      var cbs = detailWait[c]; detailWait[c] = null;
      cbs.forEach(function (f) { f(); });
    }
    function add(src, next) {
      var s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = function () { mergeDetail(c); next(); };
      s.onerror = next;
      document.head.appendChild(s);
    }
    add(path, function () {
      // apps: apartments newer than the app have their details only on the website
      var missing = want.some(function (a) { return !a._full; });
      if (missing && BP.inApp && site.length > 1 && !/^https?:\/\/[^/]*appassets/.test(site)) add(site + path, finish);
      else finish();
    });
  }
  // Load the details of these apartments, then call done. Returns true (and skips done) when nothing is missing.
  BP.needDetails = function (list, done) {
    var want = {};
    list.forEach(function (a) { if (a && !BP.hasDetails(a)) (want[a.d] = want[a.d] || []).push(a); });
    var keys = Object.keys(want), left = keys.length;
    if (!left) return true;          // nothing to load (done is not called)
    keys.forEach(function (c) { loadChunk(c, want[c], function () { if (--left === 0) done(); }); });
    return false;
  };

  BP.AMENITIES = [
    { key: 'playground', label: '놀이터' },
    { key: 'gym', label: '헬스장' },
    { key: 'sauna', label: '사우나' },
    { key: 'pool', label: '수영장' },
    { key: 'cafe', label: '카페' },
    { key: 'library', label: '도서관 / 스터디카페' },
    { key: 'seniorCenter', label: '경로당' },
    { key: 'meals', label: '식사 제공' },
    { key: 'guestHouse', label: '게스트하우스' }
  ];
  BP.hasAll = function (apt, keys) { return keys.every(function (k) { return apt[k] === true; }); };

  /* ---------- formatting ---------- */
  var esc = (BP.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  });
  BP.dash = function (v, suffix) { return v == null || v === '' ? '-' : esc(v) + (suffix || ''); };
  BP.n = function (v) { return v == null ? '-' : Number(v).toLocaleString('ko-KR'); };
  BP.won = function (v) {
    if (v == null) return '-';
    var man = Math.floor(v / 10000), rest = v % 10000;
    return (man ? man + '만 ' : '') + (rest ? rest.toLocaleString('ko-KR') : '') + '원';
  };
  BP.age = function (a) { return a.approvedYear ? new Date().getFullYear() - a.approvedYear : null; };
  BP.aptUrl = function (a) { return '#/apt/' + encodeURIComponent(a.id); };

  /* ---------- storage (never required) ---------- */
  BP.store = {
    get: function (k, fallback) { try { var v = localStorage.getItem('bigyo.' + k); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; } },
    set: function (k, v) { try { localStorage.setItem('bigyo.' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  };

  /* ---------- icons ---------- */
  var P = {
    map: 'M14.1 6.3 9.9 4.2a2 2 0 0 0-1.8 0L3.6 6.5A1 1 0 0 0 3 7.4v12a1 1 0 0 0 1.4.9l3.7-1.8a2 2 0 0 1 1.8 0l4.2 2.1a2 2 0 0 0 1.8 0l4.5-2.3a1 1 0 0 0 .6-.9v-12a1 1 0 0 0-1.4-.9l-3.7 1.8a2 2 0 0 1-1.8 0ZM15 6v15M9 3v15',
    building: 'M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18ZM6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2M10 6h4M10 10h4M10 14h4M10 18h4',
    compare: 'M12 3v18M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM6 8h3M6 12h3M15 8h3M15 12h3',
    tools: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
    school: 'M21.4 10.9a1 1 0 0 0 0-1.8l-8.6-3.9a2 2 0 0 0-1.7 0L2.6 9.1a1 1 0 0 0 0 1.8l8.6 3.9a2 2 0 0 0 1.7 0zM22 10v6M6 12.5V16a6 3 0 0 0 12 0v-3.5',
    search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
    gem: 'M6 3h12l4 6-10 13L2 9ZM11 3 8 9l4 13 4-13-3-6M2 9h20',
    book: 'M12 7v14M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z',
    report: 'M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7ZM14 2v4a2 2 0 0 0 2 2h4M10 9H8M16 13H8M16 17H8',
    trophy: 'M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22M18 2H6v7a6 6 0 0 0 12 0V2Z',
    clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2',
    hammer: 'm15 12-8.4 8.4a2.1 2.1 0 1 1-3-3L12 9M17.6 15 22 10.6M20.9 11.7l-1.2-1.2a2 2 0 0 1-.6-1.4V7.8l-2.3-2.3a5.5 5.5 0 0 0-4-1.6H9l.9.8a6.2 6.2 0 0 1 2 4.5v1.3l2 2h2.5a2 2 0 0 1 1.4.6l1.2 1.2',
    message: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
    shield: 'M20 13c0 5-3.5 7.5-7.7 9a1 1 0 0 1-.7 0C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.2-2.7a1.2 1.2 0 0 1 1.5 0C14.5 3.8 17 5 19 5a1 1 0 0 1 1 1zM9 12l2 2 4-4',
    info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 16v-4M12 8h.01',
    menu: 'M4 6h16M4 12h16M4 18h16',
    x: 'M18 6 6 18M6 6l12 12',
    plus: 'M12 5v14M5 12h14',
    check: 'M20 6 9 17l-5-5',
    checkCircle: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM8 12l3 3 5-6',
    back: 'M19 12H5M12 19l-7-7 7-7',
    train: 'M8 3h8a4 4 0 0 1 4 4v8a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a4 4 0 0 1 4-4zM4 11h16M12 3v8M8 15h.01M16 15h.01M8 19l-2 3M18 22l-2-3',
    wallet: 'M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4',
    calendar: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
    chart: 'M3 3v16a2 2 0 0 0 2 2h16M7 14l4-4 4 4 6-6',
    book: 'M12 7v14M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z',
    pencil: 'M4 20h16M6 20V10l6-6 6 6v10M10 20v-5h4v5',
    university: 'M3 22h18M6 18v-7M10 18v-7M14 18v-7M18 18v-7M12 2l9 5H3z',
    phone: 'M7.2 3.5 9.4 8 7.8 9.6c1.1 2.3 2.9 4.1 5.2 5.2l1.6-1.6 4.5 2.2-.7 4c-.1.7-.8 1.2-1.5 1.2C9.4 20.6 3.4 14.6 3.4 7.1c0-.7.5-1.4 1.2-1.5Z',
    home: 'M3 10l9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 22V12h6v10',
    more: 'M5 12h.01M12 12h.01M19 12h.01',
    chevron: 'M6 9l6 6 6-6',
    chevronLeft: 'm15 18-6-6 6-6',
    chevronRight: 'm9 18 6-6-6-6',
    car: 'M19 17h2v-5l-2.5-5.5A2 2 0 0 0 16.7 5H7.3a2 2 0 0 0-1.8 1.5L3 12v5h2M3 12h18M7 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
    tree: 'M12 22v-6M8 16h8l-4-6 3 0-3-6-3 6 3 0z',
    store: 'M3 9l1.5-5h15L21 9M3 9v11h18V9M3 9h18M9 20v-6h6v6',
    send: 'M22 2 11 13M22 2l-7 20-4-9-9-4z',
    mail: 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM22 6l-10 7L2 6',
    file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M9 13h6M9 17h6',
    heart: 'M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z',
    share: 'M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13',
    wifiOff: 'M12 20h.01M8.5 16.5a5 5 0 0 1 7 0M2 8.8a15 15 0 0 1 4.2-2.7M10.7 5.1A15 15 0 0 1 22 8.8M5 12.9a10 10 0 0 1 5.2-2.7M18.6 12.4a10 10 0 0 1 1.4 1M2 2l20 20'
  };
  BP.icon = function (name, cls) {
    return '<svg class="icon ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + (P[name] || '') + '"/></svg>';
  };
  BP.logo = '<svg viewBox="3 13 57 41" aria-hidden="true"><path d="M5 29 19 15a2 2 0 0 1 3 0l13 13v24H7a2 2 0 0 1-2-2Z" fill="#246bfe"/><path d="m29 29 14-14 15 15v22H29Z" fill="none" stroke="#246bfe" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /* ---------- photo with graceful fallback ---------- */
  var BUILDING_ART = '<svg viewBox="0 0 120 100" fill="currentColor" aria-hidden="true"><rect x="8" y="30" width="34" height="70" rx="3"/><rect x="48" y="6" width="38" height="94" rx="3"/><rect x="92" y="44" width="24" height="56" rx="3"/></svg>';
  BP.photo = function (a, cls) {
    var ph = '<div class="photo-ph">' + BUILDING_ART + '<span>' + esc(a.name) + '</span></div>';
    if (!a.image) return '<div class="photo ' + (cls || '') + '">' + ph + '</div>';
    return '<div class="photo ' + (cls || '') + '">' + ph +
      '<img src="' + esc(a.image) + '" alt="' + esc(a.name) + ' 전경" loading="lazy" decoding="async" onerror="BP.photoError(this)" style="position:relative">' +
      '<span class="photo-credit">사진 출처: NAVER</span></div>';
  };

  // In the app a photo added after this version was built isn't bundled: load it from the website instead
  BP.photoError = function (img) {
    var src = img.getAttribute('src') || '', site = CONFIG.siteUrl;
    if (BP.inApp && site && !img.getAttribute('data-web') && !/^(https?:)?\/\//i.test(src)) {
      img.setAttribute('data-web', '1');
      img.src = site + src.replace(/^\//, '');
    } else img.remove();
  };

  /* ---------- compare tray ---------- */
  var MAX_COMPARE = 4;
  BP.compare = {
    list: function () { return BP.store.get('compare', []).filter(function (id) { return !BP.dataReady || byId[id]; }); },
    has: function (id) { return BP.compare.list().indexOf(id) >= 0; },
    toggle: function (id) {
      var list = BP.compare.list(), i = list.indexOf(id);
      if (i >= 0) { list.splice(i, 1); BP.toast('비교함에서 뺐어요'); }
      else if (list.length >= MAX_COMPARE) { BP.toast('비교함에는 ' + MAX_COMPARE + '개까지 담을 수 있어요'); return false; }
      else { list.push(id); BP.toast('비교함에 담았어요'); }
      BP.store.set('compare', list);
      BP.refreshTray();
      return list.indexOf(id) >= 0;
    },
    set: function (ids) { BP.store.set('compare', ids.filter(function (id) { return byId[id]; }).slice(0, MAX_COMPARE)); BP.refreshTray(); },
    clear: function () { BP.store.set('compare', []); BP.refreshTray(); }
  };
  /* ---------- 관심 단지 (saved on this device) ---------- */
  BP.saved = {
    list: function () { return BP.store.get('saved', []).filter(function (id) { return !BP.dataReady || byId[id]; }); },
    has: function (id) { return BP.saved.list().indexOf(id) >= 0; },
    toggle: function (id) {
      var list = BP.saved.list(), i = list.indexOf(id);
      if (i >= 0) { list.splice(i, 1); BP.toast('관심 단지에서 뺐어요'); }
      else { list.unshift(id); BP.toast('관심 단지에 저장했어요'); }
      BP.store.set('saved', list);
      document.querySelectorAll('[data-saved-count]').forEach(function (el) { el.textContent = list.length || ''; });
      return list.indexOf(id) >= 0;
    }
  };
  BP.saveButton = function (a, round) {
    var on = BP.saved.has(a.id);
    var label = esc(a.name) + (on ? ' 관심 단지에서 빼기' : ' 관심 단지에 저장');
    if (round) return '<button type="button" class="round-toggle save' + (on ? ' is-on' : '') + '" data-save="' + esc(a.id) + '" aria-pressed="' + on + '" aria-label="' + label + '">' + BP.icon('heart', 'sm' + (on ? ' fill' : '')) + '</button>';
    return '<button type="button" class="btn btn-ghost save' + (on ? ' is-on' : '') + '" data-save="' + esc(a.id) + '" aria-pressed="' + on + '">' + BP.icon('heart', 'sm' + (on ? ' fill' : '')) + '<span>' + (on ? '저장됨' : '관심 단지') + '</span></button>';
  };
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-save]');
    if (!btn) return;
    e.preventDefault();
    var id = btn.getAttribute('data-save'), on = BP.saved.toggle(id);
    document.querySelectorAll('[data-save="' + CSS.escape(id) + '"]').forEach(function (b) {
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on);
      var round = b.classList.contains('round-toggle');
      b.innerHTML = BP.icon('heart', 'sm' + (on ? ' fill' : '')) + (round ? '' : '<span>' + (on ? '저장됨' : '관심 단지') + '</span>');
    });
    if (BP.parseHash().name === 'saved') BP.render();
  });

  /* ---------- share: the phone's share sheet in the app, the browser's elsewhere ---------- */
  BP.share = function (a) {
    var site = (CONFIG.siteUrl || 'https://bigyopateu.com/').replace(/\/?$/, '/');
    var url = site + 'apt?id=' + encodeURIComponent(a.id);
    var text = a.name + (a.dong ? ' (' + a.dong + ')' : '') + ' — 비교파트에서 단지 정보를 확인해 보세요.';
    if (window.BigyoApp && window.BigyoApp.share) { window.BigyoApp.share(a.name, text, url); return; }
    if (navigator.share) { navigator.share({ title: a.name, text: text, url: url }).catch(function () {}); return; }
    var done = function () { BP.toast('링크를 복사했어요'); };
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () { prompt('링크를 복사하세요', url); });
    else prompt('링크를 복사하세요', url);
  };
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-share]');
    if (!btn) return;
    e.preventDefault();
    var a = BP.get(btn.getAttribute('data-share'));
    if (a) BP.share(a);
  });

  BP.compareButton = function (a, round) {
    var on = BP.compare.has(a.id);
    if (round) {
      return '<button type="button" class="round-toggle' + (on ? ' is-on' : '') + '" data-compare="' + esc(a.id) + '" aria-pressed="' + on + '" aria-label="' + esc(a.name) + ' 비교함에 담기">' + BP.icon(on ? 'check' : 'plus', 'sm') + '</button>';
    }
    return '<button type="button" class="btn btn-soft' + (on ? ' is-on' : '') + '" data-compare="' + esc(a.id) + '" aria-pressed="' + on + '">' + BP.icon(on ? 'check' : 'plus', 'sm') + '<span>' + (on ? '비교함에 담김' : '비교함에 담기') + '</span></button>';
  };
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-compare]');
    if (!btn) return;
    e.preventDefault();
    var on = BP.compare.toggle(btn.getAttribute('data-compare'));
    document.querySelectorAll('[data-compare="' + CSS.escape(btn.getAttribute('data-compare')) + '"]').forEach(function (b) {
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on);
      var round = b.classList.contains('round-toggle');
      b.innerHTML = round ? BP.icon(on ? 'check' : 'plus', 'sm') : BP.icon(on ? 'check' : 'plus', 'sm') + '<span>' + (on ? '비교함에 담김' : '비교함에 담기') + '</span>';
    });
  });

  BP.refreshTray = function () {
    var list = BP.compare.list();
    document.querySelectorAll('[data-compare-count]').forEach(function (el) { el.textContent = list.length || ''; });
    var tray = document.getElementById('tray');
    if (!tray) return;
    var onCompare = BP.parseHash().name === 'compare';
    tray.classList.toggle('is-visible', list.length > 0 && !onCompare);
    tray.querySelector('.tray-names').innerHTML = '<b>' + list.length + '개</b>' + list.map(esc).join(', ');
  };

  var toastTimer;
  BP.toast = function (msg) {
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('is-visible'); }, 1800);
  };

  /* ---------- apartment picker (select element) ---------- */
  BP.aptOptions = function (selected, opts) {
    opts = opts || {};
    var list = DATA.filter(opts.filter || function () { return true; }), groups = {}, order = [];
    list.forEach(function (a) {
      var k = a.region || a.dong || '';
      if (!groups[k]) { groups[k] = []; order.push(k); }
      groups[k].push(a);
    });
    return order.map(function (area) {
      return '<optgroup label="' + esc(area) + '">' + groups[area].map(function (a) {
        return '<option value="' + esc(a.id) + '"' + (a.id === selected ? ' selected' : '') + '>' + esc(a.name) + '</option>';
      }).join('') + '</optgroup>';
    }).join('');
  };

  /* ---------- page numbers for long lists (부동산 정보실, 아파트 추천 보고서) ----------
   * BP.pagerHtml() once in the page, then BP.drawPager(root, page, count) after each render.
   * Buttons: [data-pager="prev|next"], [data-pager-n="<index>"]; on phones a <select data-pager-select>. */
  BP.pagerHtml = function () {
    return '<nav class="pager" data-pager-box aria-label="목록 페이지" hidden>' +
      '<button type="button" class="pager-step" data-pager="prev" aria-label="이전 목록">' + BP.icon('chevronLeft') + '<span>이전</span></button>' +
      '<div class="pager-nums" data-pager-nums></div>' +
      '<label class="pager-select"><span class="sr-only">목록 페이지 선택</span><select class="select" data-pager-select></select></label>' +
      '<button type="button" class="pager-step" data-pager="next" aria-label="다음 목록"><span>다음</span>' + BP.icon('chevronRight') + '</button></nav>';
  };
  BP.drawPager = function (root, page, count) {
    var box = root.querySelector('[data-pager-box]');
    if (!box) return;
    box.hidden = count < 2;
    if (count < 2) return;
    var want = [0, count - 1, page - 1, page, page + 1].filter(function (n, i, a) { return n >= 0 && n < count && a.indexOf(n) === i; }).sort(function (x, y) { return x - y; });
    var html = '', last = -1;
    want.forEach(function (n) {
      if (n - last > 1) html += '<span class="pager-gap" aria-hidden="true">…</span>';
      html += '<button type="button" data-pager-n="' + n + '"' + (n === page ? ' aria-current="page"' : '') + ' aria-label="' + (n + 1) + '쪽">' + (n + 1) + '</button>';
      last = n;
    });
    box.querySelector('[data-pager-nums]').innerHTML = html;
    var sel = box.querySelector('[data-pager-select]');
    sel.innerHTML = Array.from({ length: count }, function (_, k) { return '<option value="' + k + '"' + (k === page ? ' selected' : '') + '>' + (k + 1) + ' / ' + count + '</option>'; }).join('');
    box.querySelector('[data-pager="prev"]').disabled = page === 0;
    box.querySelector('[data-pager="next"]').disabled = page >= count - 1;
  };

  /* ---------- apartment picker (search box, for long lists) ----------
   * Same use as a <select data-add>: listen for "change" on [attr] and read e.target.value (the apartment id). */
  var squash = function (s) { return String(s || '').replace(/\s+/g, '').toLowerCase(); };
  BP.findApts = function (term, filter, max) {
    var q = squash(term);
    if (!q) return [];
    var starts = [], rest = [];
    for (var i = 0; i < DATA.length; i++) {
      var a = DATA[i];
      if (filter && !filter(a)) continue;
      var n = squash(a.name);
      if (n.indexOf(q) === 0) starts.push(a);
      else if (n.indexOf(q) > 0 || squash(a.region + a.name).indexOf(q) >= 0) rest.push(a);
      if (starts.length >= (max || 8)) break;
    }
    return starts.concat(rest).slice(0, max || 8);
  };
  var pickers = {}, pickerSeq = 0;
  BP.aptPicker = function (opts) {
    var id = 'apt-pick-' + (++pickerSeq);
    pickers[id] = opts;
    var cur = opts.selected && byId[opts.selected];
    return '<div class="apt-pick" data-apt-pick="' + id + '">' +
      '<label class="search-box">' + BP.icon('search') + '<span class="sr-only">' + esc(opts.label || '아파트 검색') + '</span>' +
        '<input class="input" type="search" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="' + id + '-list" autocomplete="off" placeholder="' + esc(opts.placeholder || '단지명이나 동 이름으로 검색') + '" value="' + esc(cur ? cur.name : '') + '"' + (opts.disabled ? ' disabled' : '') + '></label>' +
      '<ul class="apt-pick-list" id="' + id + '-list" role="listbox" hidden></ul>' +
      '<input type="hidden" ' + opts.attr + ' value="' + esc(cur ? cur.id : '') + '">' +
    '</div>';
  };
  function pickerList(box, show) {
    var o = pickers[box.getAttribute('data-apt-pick')] || {}, input = box.querySelector('input[type=search]'), ul = box.querySelector('.apt-pick-list');
    var found = show ? BP.findApts(input.value, o.filter, 8) : [];
    ul.innerHTML = found.map(function (a, i) {
      return '<li role="option" id="' + ul.id + '-' + i + '" data-id="' + esc(a.id) + '"><b>' + esc(a.name) + '</b><small>' + esc(a.region || a.dong || '') + '</small></li>';
    }).join('') || (show && input.value.trim() ? '<li class="none" aria-disabled="true">찾는 단지가 없어요</li>' : '');
    ul.hidden = !ul.innerHTML;
    input.setAttribute('aria-expanded', String(!ul.hidden));
    input.removeAttribute('aria-activedescendant');
  }
  function pickerChoose(box, li) {
    var a = byId[li.getAttribute('data-id')];
    if (!a) return;
    var o = pickers[box.getAttribute('data-apt-pick')] || {};
    var hidden = box.querySelector('input[type=hidden]');
    box.querySelector('input[type=search]').value = o.keepText ? a.name : '';
    pickerList(box, false);
    hidden.value = a.id;
    hidden.dispatchEvent(new Event('change', { bubbles: true }));
  }
  document.addEventListener('input', function (e) {
    var box = e.target.closest && e.target.closest('[data-apt-pick]');
    if (box && e.target.type === 'search') pickerList(box, true);
  });
  document.addEventListener('mousedown', function (e) {
    var li = e.target.closest && e.target.closest('.apt-pick-list li[data-id]');
    if (li) { e.preventDefault(); pickerChoose(li.closest('[data-apt-pick]'), li); }
  });
  document.addEventListener('click', function (e) {
    var li = e.target.closest && e.target.closest('.apt-pick-list li[data-id]');
    if (li) pickerChoose(li.closest('[data-apt-pick]'), li);
  });
  document.addEventListener('focusout', function (e) {
    var box = e.target.closest && e.target.closest('[data-apt-pick]');
    if (box) setTimeout(function () { if (!box.contains(document.activeElement)) pickerList(box, false); }, 150);
  });
  document.addEventListener('keydown', function (e) {
    var box = e.target.closest && e.target.closest('[data-apt-pick]');
    if (!box || e.target.type !== 'search') return;
    var ul = box.querySelector('.apt-pick-list'), items = [].slice.call(ul.querySelectorAll('li[data-id]'));
    var cur = ul.querySelector('.is-active'), i = items.indexOf(cur);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (ul.hidden) { pickerList(box, true); items = [].slice.call(ul.querySelectorAll('li[data-id]')); }
      if (!items.length) return;
      i = e.key === 'ArrowDown' ? (i + 1) % items.length : (i <= 0 ? items.length - 1 : i - 1);
      items.forEach(function (li) { li.classList.remove('is-active'); });
      items[i].classList.add('is-active');
      e.target.setAttribute('aria-activedescendant', items[i].id);
    } else if (e.key === 'Enter') {
      if (cur || items.length === 1) { e.preventDefault(); pickerChoose(box, cur || items[0]); }
    } else if (e.key === 'Escape') pickerList(box, false);
  });

  /* ---------- router ---------- */
  BP.pages = {};
  BP.page = function (name, def) { BP.pages[name] = def; };

  /*
   * URLs. Pages always refer to each other as "#/apartments", "#/apt/<name>" …
   * On the website those are shown as clean addresses (bigyopateu.com/apartments,
   * bigyopateu.com/apt?id=<name>). scripts/build-pages.js writes a copy of
   * index.html for every page (apartments.html …) so GitHub Pages can serve them.
   * Inside the apps (local files) the #/ addresses are kept — nobody sees them there.
   */
  var CLEAN = /^https?:$/.test(location.protocol) && !BP.inApp && location.hostname !== 'appassets.androidplatform.net';
  BP.cleanUrls = CLEAN;
  var BASE = (function () {
    var site = (window.BIGYO_CONFIG || {}).siteUrl || '';
    var m = site.match(/^https?:\/\/([^/]+)(\/.*)?$/);
    if (m && m[1] === location.host) return (m[2] || '/').replace(/[^/]*$/, '');
    return location.pathname.replace(/[^/]*$/, '');
  })();

  // "#/apt/래미안?x=1" → "/apt?id=래미안&x=1"
  BP.url = function (route) {
    if (!CLEAN) return route;
    var h = String(route).replace(/^#\/?/, '');
    var qi = h.indexOf('?');
    var path = qi >= 0 ? h.slice(0, qi) : h;
    var q = qi >= 0 ? h.slice(qi + 1) : '';
    var parts = path.split('/').filter(Boolean);
    if (parts[0] === 'apt' && parts[1]) return BASE + 'apt?id=' + parts[1] + (q ? '&' + q : '');
    return BASE + path + (q ? '?' + q : '');
  };
  // The current address, always in "#/…" form
  BP.route = function () {
    var hash = location.hash || '';
    if (!CLEAN || hash.indexOf('#/') === 0) return hash.indexOf('#/') === 0 ? hash : '#/';
    var rest = location.pathname.slice(BASE.length).replace(/\.html$/, '').replace(/^index$/, '');
    var search = location.search.replace(/^\?/, '');
    if (rest === 'apt') {
      var id = '', others = [];
      search.split('&').forEach(function (kv) {
        if (!kv) return;
        if (kv.indexOf('id=') === 0) id = kv.slice(3); else others.push(kv);
      });
      return '#/apt/' + id + (others.length ? '?' + others.join('&') : '');
    }
    return '#/' + rest + (search ? '?' + search : '');
  };

  BP.parseHash = function () {
    var h = BP.route().replace(/^#\/?/, '');
    var qi = h.indexOf('?');
    var path = qi >= 0 ? h.slice(0, qi) : h;
    var query = {};
    if (qi >= 0) h.slice(qi + 1).split('&').forEach(function (kv) {
      if (!kv) return;
      var p = kv.split('=');
      query[decodeURIComponent(p[0])] = decodeURIComponent((p[1] || '').replace(/\+/g, ' '));
    });
    var parts = path.split('/').filter(Boolean).map(decodeURIComponent);
    return { name: parts[0] || 'home', params: parts.slice(1), query: query };
  };
  BP.go = function (route) {
    if (!CLEAN) { location.hash = route; return; }
    history.pushState(null, '', BP.url(route));
    BP._navCount++;
    BP.render();
  };
  BP.setQuery = function (query) {
    var r = BP.parseHash();
    var qs = Object.keys(query).filter(function (k) { return query[k] != null && query[k] !== ''; })
      .map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(query[k]); }).join('&');
    var base = '#/' + [r.name].concat(r.params).map(encodeURIComponent).join('/');
    history.replaceState(null, '', BP.url(base + (qs ? '?' + qs : '')));
  };
  // Show clean addresses on links (so "copy link" and "open in new tab" work)
  BP.linkify = function (root) {
    if (!CLEAN) return;
    (root || document).querySelectorAll('a[href^="#/"]').forEach(function (a) {
      var r = a.getAttribute('href');
      a.setAttribute('data-route', r);
      a.setAttribute('href', BP.url(r));
    });
  };
  if (CLEAN) {
    // old #/ links and /index.html → clean address
    var now = BP.url(BP.route());
    if (now !== location.pathname + location.search) history.replaceState(null, '', now);
    document.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest && e.target.closest('a[data-route], a[href^="#/"]');
      if (!a || (a.target && a.target !== '_self')) return;
      e.preventDefault();
      BP.go(a.getAttribute('data-route') || a.getAttribute('href'));
    });
    window.addEventListener('popstate', function () { BP._navCount++; BP.render(); });
  }

  BP.render = function () {
    // close an open side menu instantly first, then draw the new page on the next frame
    if (document.body.classList.contains('drawer-open')) {
      document.body.classList.add('drawer-instant');
      BP.closeDrawer();
      requestAnimationFrame(function () { requestAnimationFrame(function () { document.body.classList.remove('drawer-instant'); BP.render(); }); });
      return;
    }
    var r = BP.parseHash();
    var page = BP.pages[r.name] || BP.pages.notfound;
    var view = document.getElementById('view');
    var ctx = { params: r.params, query: r.query };
    // most pages list apartments: load the list first (the page frame and menu are already on screen)
    if (!BP.dataReady && !page.noData) {
      var want = BP.route();
      if (!view.querySelector('.data-loading')) view.innerHTML = '<div class="page data-loading" role="status"><span class="spinner" aria-hidden="true"></span><p class="muted">아파트 정보를 불러오는 중…</p></div>';
      BP.loadData(function (ok) {
        if (BP.route() !== want) return;
        if (ok) BP.render();
        else view.innerHTML = '<div class="page data-loading" role="alert"><p class="muted">아파트 정보를 불러오지 못했어요. 인터넷 연결을 확인한 뒤 새로고침해 주세요.</p></div>';
      });
      return;
    }
    // pages that show details (schools, shops …) of apartments from the larger data set load them first
    if (page.details) {
      var need = page.details(ctx).filter(Boolean), key = BP.route();
      if (!BP.needDetails(need, function () { if (BP.route() === key) BP.render(); })) {
        if (!view.querySelector('.detail-loading')) view.innerHTML = '<div class="page detail-loading" role="status"><p class="muted">단지 정보를 불러오는 중…</p></div>';
        return;
      }
    }
    var holder = document.createElement('div');
    holder.className = 'route route-' + r.name;
    holder.innerHTML = page.render(ctx);
    view.replaceChildren(holder);
    document.title = (typeof page.title === 'function' ? page.title(ctx) : page.title) || '비교파트';
    document.body.setAttribute('data-page', r.name);
    document.querySelectorAll('[data-nav]').forEach(function (a) {
      var names = a.getAttribute('data-nav').split(' ');
      a.classList.toggle('is-active', names.indexOf(r.name) >= 0);
    });
    if (page.mount) page.mount(holder, ctx);
    BP.linkify(document);
    BP.closeDrawer();
    BP.refreshTray();
    if (!page.keepScroll) window.scrollTo(0, 0);
    var h1 = view.querySelector('h1');
    if (h1 && BP._rendered) { h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }); }
    BP._rendered = true;
  };

  /* ---------- Korean form validation messages ---------- */
  function koMessage(el) {
    var v = el.validity;
    if (v.valueMissing) {
      if (el.type === 'checkbox') return '동의 항목에 체크해 주세요.';
      if (el.tagName === 'SELECT') return '항목을 선택해 주세요.';
      return '이 항목을 입력해 주세요.';
    }
    if (v.typeMismatch && el.type === 'email') return '이메일 주소를 정확히 입력해 주세요.';
    if (v.rangeUnderflow || v.rangeOverflow) return '입력할 수 있는 범위를 확인해 주세요.';
    if (v.badInput) return '숫자만 입력해 주세요.';
    return '';
  }
  document.addEventListener('invalid', function (e) {
    var el = e.target;
    el.setCustomValidity('');
    var msg = koMessage(el);
    if (msg) el.setCustomValidity(msg);
  }, true);
  ['input', 'change'].forEach(function (type) {
    document.addEventListener(type, function (e) { if (e.target.setCustomValidity) e.target.setCustomValidity(''); }, true);
  });

  BP.openDrawer = function () { document.body.classList.add('drawer-open'); };
  BP.closeDrawer = function () { document.body.classList.remove('drawer-open'); };

  BP.back = function (fallback) {
    if (history.length > 1 && BP._navCount > 1) history.back();
    else BP.go(fallback || '#/');
  };
  BP._navCount = 0;
  window.addEventListener('hashchange', function () {
    if (location.hash && location.hash.indexOf('#/') !== 0) return;   // e.g. the "#view" skip link
    if (CLEAN) history.replaceState(null, '', BP.url(BP.route()));
    BP._navCount++;
    BP.render();
  });

  BP.backLink = function (fallback, label) {
    return '<button type="button" class="back-link" onclick="BP.back(\'' + (fallback || '#/') + '\')">' + BP.icon('back', 'sm') + (label || '뒤로가기') + '</button>';
  };
})();
