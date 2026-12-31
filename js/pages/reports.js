/* 아파트 추천 보고서 — 10 example households, three apartments each, in Korean and English.
 * Files live in report-files/: data.js (150 reports + link areas on each page), art/<id>.svg (covers of the first 10;
 * the other 140 show the top of their first page, thumbs/<id>.webp),
 * pages/<ko|en>/<id>-<1..6>.webp (page images) and pdf/<ko|en>/<id>.pdf.
 * data.js is loaded the first time this page opens.
 * Deep link: /reports?r=singil&lang=en&p=3
 */
(function () {
  'use strict';
  var esc = BP.esc;
  var DIR = 'report-files/';
  var PAGES = 6;
  var PARTS = ['추천 요약', '사연과 기준', '단지 비교', '추천 이유', '예산 확인', '현장 확인'];
  var SIDO_ORDER = ['서울', '경기', '인천', '부산', '대구', '광주', '대전', '울산', '세종', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주'];
  var PAGE_SIZE = 12;
  // extra search words for the first 10 reports (same order as data.js)
  var KEYS = ['commute subway train newlyweds 신혼 교통 출근 역세권', 'elementary middle school walk children 학교 등교 초등 통학 아이', 'studio editing single remote hybrid work 재택 작업실 1인', 'commute college daughter subway university 대학생 자녀 부모', 'basketball tutoring middle school schoolchildren park 중학교 농구 공원', 'hybrid remote office work gangnam commute 역세권 출근 재택', 'late parking cars garage lake 주차 자녀 자동차', 'pet senior vet dog walking stroller 동물병원 산책 반려견', 'hospital nursing commute childcare daycare shift 아주대병원 육아 어린이집 교대근무', 'retirement walk park line nine senior 산책 은퇴 부부'];
  // Apps: a WebView can't save or show a PDF, so PDFs open from the website in the phone's browser
  var PDF_BASE = BP.inApp && BP.config.siteUrl ? BP.config.siteUrl.replace(/\/?$/, '/') : '';
  var filter = { type: 'all', region: '', cat: '', q: '', page: 0 };   // kept while moving between pages

  var ICONS = {
    download: '<path d="M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
    book: '<path d="M12 6Q7 2 2 5v14q5-3 10 1 5-4 10-1V5q-5-3-10 1v14"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    link: '<path d="m10 13 4-4m-5 1-4 4a4 4 0 1 0 6 6l4-4M15 14l4-4a4 4 0 1 0-6-6L9 8"/>',
    zoom: '<circle cx="10" cy="10" r="7"/><path d="m15.2 15.2 6 6M7 10h6m-3-3v6"/>',
    out: '<circle cx="10" cy="10" r="7"/><path d="m15.2 15.2 6 6M7 10h6"/>',
    left: '<path d="m15 5-7 7 7 7"/>', right: '<path d="m9 5 7 7-7 7"/>'
  };
  function ico(k) { return '<svg class="rpt-ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + ICONS[k] + '</svg>'; }

  var ready = null;
  function data() {
    if (window.BP_REPORTS) return Promise.resolve();
    if (!ready) ready = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = DIR + 'data.js'; s.onload = resolve; s.onerror = function () { ready = null; reject(); };
      document.head.appendChild(s);
    });
    return ready;
  }
  var pdf = function (r, l) { return PDF_BASE + DIR + 'pdf/' + l + '/' + r.id + '.pdf'; };
  var pdfName = function (r, l) { return '비교파트_' + r.ko[0] + '_보고서_' + (l === 'ko' ? '한국어' : 'English') + '.pdf'; };
  var norm = function (s) { return String(s || '').normalize('NFKC').toLowerCase().replace(/[.,’'₩-]/g, ''); };
  // a link to an apartment on this site stays in the site (and in the app)
  function siteLink(u) {
    var m = String(u).match(/^https:\/\/(?:www\.)?bigyopateu\.com\/apt\?id=([^&#]+)/);
    return m ? '#/apt/' + encodeURIComponent(decodeURIComponent(m[1])) : null;
  }

  BP.page('reports', {
    title: '아파트 추천 보고서 | 비교파트',
    noData: true,     // doesn't use the apartment list
    render: function () { return '<div class="page rpt"><p class="rpt-loading">보고서를 불러오는 중…</p></div>'; },
    mount: function (root, ctx) {
      data().then(function () { build(root.querySelector('.rpt'), ctx); })
        .catch(function () { root.querySelector('.rpt-loading').textContent = '보고서를 불러오지 못했어요. 인터넷 연결을 확인한 뒤 새로고침해 주세요.'; });
    }
  });

  function build(el, ctx) {
    if (!el || !document.body.contains(el)) return;
    var reports = window.BP_REPORTS;
    var counts = { all: reports.length, jeonse: reports.filter(function (r) { return r.lease; }).length };
    counts.sale = counts.all - counts.jeonse;
    var regions = [], cats = [];
    reports.forEach(function (r) { if (regions.indexOf(r.region) < 0) regions.push(r.region); if (r.cat && cats.indexOf(r.cat) < 0) cats.push(r.cat); });
    regions.sort(function (x, y) { return (SIDO_ORDER.indexOf(x) + 100) % 100 - (SIDO_ORDER.indexOf(y) + 100) % 100; });
    cats.sort(function (x, y) { return x.localeCompare(y, 'ko'); });
    el.innerHTML =
      '<div class="page-head"><div><h1>아파트 추천 보고서</h1><p>전국 ' + reports.length + '가구의 출퇴근과 통학, 예산에 맞춰 아파트 세 곳을 비교했어요. 모든 보고서는 한국어와 영어로 볼 수 있어요.</p></div></div>' +
      '<div class="rpt-toolbar">' +
        '<div class="chip-row rpt-types" role="group" aria-label="거래 유형">' +
          [['all', '전체'], ['jeonse', '전세'], ['sale', '매매']].map(function (t) { return '<button type="button" class="chip" data-type="' + t[0] + '">' + t[1] + ' <small>' + counts[t[0]] + '</small></button>'; }).join('') +
        '</div>' +
        '<div class="rpt-controls">' +
          '<label><span class="sr-only">지역</span><select class="select" data-region><option value="">모든 지역</option>' +
            regions.map(function (k) { return '<option value="' + esc(k) + '">' + esc(k) + '</option>'; }).join('') + '</select></label>' +
          '<label><span class="sr-only">생활 상황</span><select class="select" data-cat><option value="">모든 생활 상황</option>' +
            cats.map(function (k) { return '<option value="' + esc(k) + '">' + esc(k) + '</option>'; }).join('') + '</select></label>' +
          '<label class="search-box">' + BP.icon('search') + '<span class="sr-only">보고서 검색</span><input class="input" type="search" data-q placeholder="동네, 단지, 관심사로 검색" maxlength="100" autocomplete="off"></label>' +
        '</div>' +
      '</div>' +
      '<p class="sr-only" aria-live="polite" data-summary></p>' +
      '<section class="rpt-cards" data-list aria-label="보고서"></section>' + BP.pagerHtml() +
      '<div class="panel empty" data-none hidden><strong>조건에 맞는 보고서가 없어요</strong>다른 지역이나 단지명, 관심사로 검색해 보세요.<br><button type="button" class="btn btn-ghost" data-reset style="margin-top:14px">필터 초기화</button></div>' +
      '<aside class="rpt-notes">' +
        '<div><h2>예산은 어떻게 보나요?</h2><p>전세는 희망 보증금 상한, 매매는 희망 매매가 상한을 표시했습니다. 취득세, 중개보수, 수리비 등은 별도로 확인해 주세요.</p></div>' +
        '<div><h2>보고서 안내</h2><p>다양한 가구의 생활 조건을 예로 들어 아파트 세 곳을 비교했습니다. 거래 금액은 과거 계약 자료입니다. 현재 매물과 실제 이동 경로, 학교 배정은 따로 확인해 주세요. 자료 확인 2026년 12월 26일.</p></div>' +
      '</aside>' +
      readerHtml();

    var list = el.querySelector('[data-list]'), dlg = el.querySelector('.rpt-reader');
    var regionSel = el.querySelector('[data-region]'), catSel = el.querySelector('[data-cat]'), qInput = el.querySelector('[data-q]');
    regionSel.value = filter.region; catSel.value = filter.cat; qInput.value = filter.q;

    function draw(keepPage) {
      if (!keepPage) filter.page = 0;
      var words = norm(filter.q).trim().split(/\s+/).filter(Boolean), html = '', n = 0, hits = [];
      el.querySelectorAll('[data-type]').forEach(function (b) { var on = b.getAttribute('data-type') === filter.type; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('is-on', on); });
      reports.forEach(function (r, i) {
        if (filter.region && filter.region !== r.region) return;
        if (filter.type !== 'all' && r.lease !== (filter.type === 'jeonse')) return;
        if (filter.cat && filter.cat !== r.cat) return;
        var hay = norm(r.ko.concat(r.en, [r.id, r.region, r.cat || '', r.cat ? '' : KEYS[i] || '', r.lease ? 'jeonse deposit 전세' : 'purchase buy sale 매매']).join(' '));
        if (!words.every(function (w) { return hay.indexOf(w) >= 0 || hay.replace(/\s+/g, '').indexOf(w) >= 0; })) return;
        hits.push(r);
      });
      var count = Math.ceil(hits.length / PAGE_SIZE);
      filter.page = Math.min(filter.page, Math.max(0, count - 1));
      BP.drawPager(el, filter.page, count);
      hits.slice(filter.page * PAGE_SIZE, (filter.page + 1) * PAGE_SIZE).forEach(function (r) {
        var k = r.ko;
        html += '<article class="rpt-card' + (r.lease ? '' : ' is-sale') + '">' +
          (r.cat
            ? '<div class="rpt-art rpt-art-doc" data-cat="' + esc(r.cat) + '"><span class="rpt-art-cat">' + esc(r.cat) + '</span>' +
                '<img src="' + DIR + 'thumbs/' + r.id + '.webp" alt="" width="420" height="369"' + (n > 2 ? ' loading="lazy"' : '') + '></div>'
            : '<div class="rpt-art"><img src="' + DIR + 'art/' + r.id + '.svg" alt="" width="760" height="330"' + (n > 2 ? ' loading="lazy"' : '') + '></div>') +
          '<div class="rpt-body">' +
            '<div class="rpt-where"><span class="rpt-flag">' + (r.lease ? '전세' : '매매') + '</span>' + esc(k[1]) + '</div>' +
            '<h2><a class="rpt-read" href="' + link(r, 'ko', 1) + '" data-open="' + r.id + '" data-lang="ko">' + esc(k[2]) + '</a></h2>' +
            '<p class="rpt-who">' + esc(k[5]) + '</p>' +
            '<div class="rpt-spec"><b>' + esc(k[4]) + '</b><span>' + esc(r.cat ? '먼저 볼 곳 · ' + k[6] : k[3]) + '</span></div>' +
            '<div class="rpt-foot">' + ['ko', 'en'].map(function (l) {
              var name = l === 'ko' ? '한국어' : 'English';
              return '<div class="rpt-edition"><a href="' + link(r, l, 1) + '" data-open="' + r.id + '" data-lang="' + l + '"' + (l === 'en' ? ' lang="en"' : '') + ' aria-label="' + name + ' 보고서 보기 · ' + esc(k[2]) + '">' + ico('book') + name + '</a>' +
                '<a class="rpt-dl" href="' + pdf(r, l) + '" download="' + esc(pdfName(r, l)) + '" aria-label="' + name + ' PDF 다운로드 · ' + esc(k[2]) + '" title="' + name + ' PDF 다운로드">' + ico('download') + '</a></div>';
            }).join('') + '</div>' +
          '</div></article>';
        n++;
      });
      list.innerHTML = html;
      el.querySelector('[data-none]').hidden = n > 0;
      el.querySelector('[data-summary]').textContent = '보고서 ' + hits.length + '편' + (count > 1 ? ', ' + (filter.page + 1) + ' / ' + count + '쪽' : '');
    }
    function toPage(k) {
      filter.page = Math.max(0, k); draw(true);
      var top = el.querySelector('.rpt-toolbar').getBoundingClientRect().top + window.scrollY - 80;
      if (window.scrollY > top) window.scrollTo(0, top);
    }
    function link(r, l, p) { return '#/reports?r=' + r.id + (l === 'en' ? '&lang=en' : '') + (p > 1 ? '&p=' + p : ''); }

    // ---------- reader ----------
    var cur = null, lang = 'ko', page = 1, zoomed = false, lastFocus = null;
    var $ = function (s) { return dlg.querySelector(s); };
    var viewport = $('[data-viewport]');
    function query() { BP.setQuery(cur ? { r: cur.id, lang: lang === 'en' ? 'en' : null, p: page > 1 ? page : null } : {}); }
    function show(n) {
      page = Math.max(1, Math.min(PAGES, n));
      var img = $('[data-page]');
      img.src = DIR + 'pages/' + lang + '/' + cur.id + '-' + page + '.webp';
      img.alt = cur.ko[2] + ' · ' + (lang === 'ko' ? '한국어' : '영어') + ' · ' + PARTS[page - 1] + ' (' + page + '/' + PAGES + ')';
      $('[data-progress]').textContent = page + ' / ' + PAGES;
      $('[data-prev]').disabled = page === 1; $('[data-next]').disabled = page === PAGES;
      $('[data-pdf]').href = pdf(cur, lang); $('[data-pdf]').setAttribute('download', pdfName(cur, lang));
      $('[data-pdfopen]').href = pdf(cur, lang) + '#page=' + page;
      dlg.querySelectorAll('[data-part]').forEach(function (b, i) { if (i === page - 1) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
      $('[data-sel]').value = String(page);
      var spots = (cur['links' + lang] || [])[page - 1] || [];
      $('[data-spots]').innerHTML = spots.map(function (s) {
        var src = cur.urls[s[0]];
        if (!/^https:\/\//.test(src)) return '';
        var inside = siteLink(src), who = cur.apt.indexOf(s[0]);
        var name = who >= 0 ? cur[lang][6 + who] : new URL(src).hostname;
        return '<a href="' + esc(inside || src) + '"' + (inside ? ' data-inside' : ' target="_blank" rel="noopener noreferrer"') +
          ' aria-label="자료 보기 · ' + esc(name) + '" title="' + esc(name) + '" style="left:' + s[1] + '%;top:' + s[2] + '%;width:' + s[3] + '%;height:' + s[4] + '%"></a>';
      }).join('');
      viewport.scrollTop = 0; viewport.scrollLeft = 0;
      query();
    }
    function setZoom(on) {
      zoomed = on; viewport.classList.toggle('is-zoomed', on);
      var b = $('[data-zoom]'); b.innerHTML = ico(on ? 'out' : 'zoom'); b.setAttribute('aria-pressed', String(on));
      b.setAttribute('aria-label', on ? '페이지 맞춤' : '확대'); b.title = on ? '페이지 맞춤' : '확대';
    }
    function open(r, l, p, keepZoom) {
      cur = r; lang = l === 'en' ? 'en' : 'ko';
      $('[data-place]').textContent = r.ko[1]; $('[data-title]').textContent = r.ko[2];
      document.title = r.ko[2] + ' | 비교파트';
      dlg.querySelectorAll('[data-edition]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-edition') === lang)); });
      if (!dlg.open) dlg.showModal();
      setZoom(!!keepZoom && zoomed);
      show(p || 1);
    }
    function close() {
      cur = null; if (dlg.open) dlg.close();
      document.title = '아파트 추천 보고서 | 비교파트';
      query();
      if (lastFocus && document.body.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
    }

    el.addEventListener('click', function (e) {
      var t = e.target.closest('[data-type]');
      if (t) { filter.type = t.getAttribute('data-type'); draw(); return; }
      if (e.target.closest('[data-reset]')) { filter = { type: 'all', region: '', cat: '', q: '', page: 0 }; regionSel.value = ''; catSel.value = ''; qInput.value = ''; draw(); return; }
      var pg = e.target.closest('[data-pager]');
      if (pg) { toPage(filter.page + (pg.getAttribute('data-pager') === 'next' ? 1 : -1)); return; }
      var pn = e.target.closest('[data-pager-n]');
      if (pn) { toPage(+pn.getAttribute('data-pager-n')); return; }
      var o = e.target.closest('[data-open]');
      if (o && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) {
        e.preventDefault(); e.stopPropagation(); lastFocus = o;
        open(reports.filter(function (r) { return r.id === o.getAttribute('data-open'); })[0], o.getAttribute('data-lang'), 1);
      }
    });
    regionSel.addEventListener('change', function () { filter.region = regionSel.value; draw(); });
    catSel.addEventListener('change', function () { filter.cat = catSel.value; draw(); });
    el.addEventListener('change', function (e) { if (e.target.matches('[data-pager-select]')) toPage(+e.target.value); });
    qInput.addEventListener('input', function () { filter.q = qInput.value; draw(); });

    dlg.addEventListener('click', function (e) {
      if (e.target === dlg || e.target.closest('[data-close]')) { close(); return; }
      var ed = e.target.closest('[data-edition]');
      if (ed) { if (ed.getAttribute('data-edition') !== lang) open(cur, ed.getAttribute('data-edition'), page, true); return; }
      var part = e.target.closest('[data-part]');
      if (part) { show(+part.getAttribute('data-part')); return; }
      if (e.target.closest('[data-prev]')) show(page - 1);
      else if (e.target.closest('[data-next]')) show(page + 1);
      else if (e.target.closest('[data-zoom]')) setZoom(!zoomed);
      else if (e.target.closest('[data-rshare]')) share();
      else if (e.target.closest('[data-inside]')) { var h = e.target.closest('[data-inside]').getAttribute('href'); e.preventDefault(); e.stopPropagation(); cur = null; dlg.close(); BP.go(h); }
    });
    $('[data-sel]').addEventListener('change', function (e) { show(+e.target.value); });
    dlg.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
    dlg.addEventListener('keydown', function (e) {
      if (e.altKey || e.metaKey || e.ctrlKey || e.target.tagName === 'SELECT') return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); show(page + (e.key === 'ArrowLeft' ? -1 : 1)); }
    });
    var start = null;
    viewport.addEventListener('touchstart', function (e) { start = e.touches.length === 1 ? e.touches[0] : null; }, { passive: true });
    viewport.addEventListener('touchend', function (e) {
      if (!start || zoomed || (window.visualViewport && window.visualViewport.scale > 1.03)) return;
      var dx = e.changedTouches[0].clientX - start.clientX, dy = e.changedTouches[0].clientY - start.clientY;
      if (Math.abs(dx) > 58 && Math.abs(dx) > 1.6 * Math.abs(dy)) show(page + (dx < 0 ? 1 : -1));
      start = null;
    }, { passive: true });
    function share() {
      var u = (BP.config.siteUrl || location.origin + '/').replace(/\/?$/, '/') + 'reports?r=' + cur.id + (lang === 'en' ? '&lang=en' : '') + (page > 1 ? '&p=' + page : '');
      var title = cur.ko[2] + ' | 비교파트';
      if (window.BigyoApp && window.BigyoApp.share) { window.BigyoApp.share(title, cur.ko[2] + ' — 비교파트 아파트 추천 보고서', u); return; }
      if (navigator.share) { navigator.share({ title: title, url: u }).catch(function () {}); return; }
      (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(function () { BP.toast('링크를 복사했어요'); }, function () { window.prompt('링크 복사', u); });
    }

    draw(true);
    var q = ctx.query || {}, first = q.r && reports.filter(function (r) { return r.id === q.r; })[0];
    if (first) open(first, q.lang, parseInt(q.p, 10) || 1);
  }

  function readerHtml() {
    return '<dialog class="rpt-reader" aria-labelledby="rpt-title">' +
      '<div class="rpt-top">' +
        '<div class="rpt-name"><p data-place></p><h2 id="rpt-title" data-title></h2></div>' +
        '<div class="rpt-actions">' +
          '<div class="rpt-langs" role="group" aria-label="보고서 언어"><button type="button" data-edition="ko">한국어</button><button type="button" data-edition="en" lang="en">English</button></div>' +
          '<button type="button" class="rpt-sq" data-rshare aria-label="링크 공유" title="링크 공유">' + ico('link') + '</button>' +
          '<a class="btn btn-primary rpt-pdf" data-pdf download>' + ico('download') + '<span>PDF 다운로드</span></a>' +
          '<button type="button" class="rpt-sq rpt-x" data-close aria-label="보고서 닫기" title="닫기" autofocus>' + ico('close') + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="rpt-reading">' +
        '<nav class="rpt-parts" aria-label="목차">' + PARTS.map(function (p, i) { return '<button type="button" data-part="' + (i + 1) + '"><span>' + (i + 1) + '</span>' + p + '</button>'; }).join('') + '</nav>' +
        '<div class="rpt-viewport" data-viewport tabindex="0" aria-label="보고서 본문"><div class="rpt-paper"><img data-page alt="" width="1153" height="1630"><div class="rpt-spots" data-spots></div></div></div>' +
      '</div>' +
      '<div class="rpt-bottom">' +
        '<button type="button" class="rpt-sq" data-prev aria-label="이전 쪽">' + ico('left') + '</button>' +
        '<span class="rpt-progress" data-progress aria-live="polite"></span>' +
        '<label class="rpt-sel"><span class="sr-only">쪽 선택</span><select class="select" data-sel>' + PARTS.map(function (p, i) { return '<option value="' + (i + 1) + '">' + (i + 1) + '. ' + p + '</option>'; }).join('') + '</select></label>' +
        '<button type="button" class="rpt-sq" data-next aria-label="다음 쪽">' + ico('right') + '</button>' +
        '<span class="rpt-sep"></span>' +
        '<button type="button" class="rpt-sq" data-zoom>' + ico('zoom') + '</button>' +
        '<a class="rpt-open" data-pdfopen target="_blank" rel="noopener">PDF 열기</a>' +
      '</div>' +
    '</dialog>';
  }
})();
