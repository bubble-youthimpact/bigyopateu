/* 부동산 정보실 — 100 lectures (8 pages each) in Korean and English
 * Files live in library/: pdf/ (1~100.pdf, all.pdf, worksheets.pdf), slides/01~800.webp, covers/1~6.webp,
 * pages.js (BP_GROUPS + title and text of all 800 pages, for search and 글로 읽기), icons.js (Lucide icons),
 * and the same in library/en/ for English (BP_EN_GROUPS, BP_EN_PAGES).
 * The scripts are loaded the first time this page opens, so other pages stay light.
 */
(function () {
  'use strict';
  var esc = BP.esc;
  var LIB = 'library/';
  var KEY = 'bigyopateu.info.v1.';
  var PER = 8;                                    // pages per lecture
  var PAGE_SIZE = 12;                             // lectures per list page
  // kept while moving between pages of the site
  var view = { onlySaved: false, query: '', unit: '', page: 0 };

  function load(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src; s.onload = resolve; s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  var ready = null;
  function data() {
    if (window.BP_PAGES && window.BP_EN_PAGES && window.BP_ICONS) return Promise.resolve();
    if (!ready) ready = Promise.all([load(LIB + 'pages.js'), load(LIB + 'en/pages.js'), load(LIB + 'icons.js')]).catch(function (e) { ready = null; throw e; });
    return ready;
  }
  function ico(name) {
    return '<svg class="lib-ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + (window.BP_ICONS[name] || '') + '</svg>';
  }
  function read(k, fallback) { try { var v = JSON.parse(localStorage.getItem(KEY + k)); return v == null ? fallback : v; } catch (e) { return fallback; } }
  function write(k, v) { try { localStorage.setItem(KEY + k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  var norm = function (s) { return String(s || '').normalize('NFKC').toLowerCase().replace(/[\s.,·]/g, ''); };

  // Apps: a WebView can't save or show a PDF, so PDFs open from the website in the phone's browser
  var PDF_BASE = BP.inApp && BP.config.siteUrl ? BP.config.siteUrl.replace(/\/?$/, '/') : '';
  var COVERS = [1,2,3,4,5, 6,1,4,2,6, 1,2,4,6,5, 2,1,5,6,3, 1,4,2,3,6, 6,1,2,5,4, 3,1,6,2,4, 4,2,6,1,4, 4,6,4,2,4, 6,2,6,4,6,
    2,3,4,1,2, 4,1,4,6,4, 3,4,1,6,2, 3,2,1,5,3, 6,3,2,6,3, 2,6,4,2,5, 3,1,2,6,3, 1,2,6,5,3, 3,4,1,3,6, 2,3,1,4,6];
  var langDir = function (l) { return l === 'en' ? 'en/' : ''; };
  function pdfPath(doc, l) { return PDF_BASE + LIB + langDir(l) + 'pdf/' + (doc ? doc.id : 'all') + '.pdf'; }
  function pdfName(doc, l) {
    if (!doc) return l === 'en' ? 'BigyoPateu-Lessons-001-100-EN.pdf' : '비교파트_부동산정보실_1-100강_통합본.pdf';
    return l === 'en' ? 'BigyoPateu-Lesson-' + ('00' + doc.id).slice(-3) + '-EN.pdf' : '제' + doc.id + '강_' + doc.title.replace(/[?*:"<>|/\\]/g, '').replace(/ /g, '_') + '.pdf';
  }
  function docs(pages) {
    var out = [];
    for (var i = 0; i * PER < pages.length; i++) {
      var id = String(i + 1), start = i * PER, unit = Math.floor(i / 5);
      out.push({ id: id, title: pages[start].title, en: window.BP_EN_PAGES[start].title, unit: unit, start: start, length: PER, label: id + '강',
        question: (pages[start].text.split('\n')[2] || ''), cover: LIB + 'covers/' + (COVERS[i] || 1) + '.webp' });
    }
    return out;
  }

  BP.page('info', {
    title: '부동산 정보실 | 비교파트',
    noData: true,     // doesn't use the apartment list
    render: function () {
      return '<div class="page lib"><p class="lib-loading">자료를 불러오는 중…</p></div>';
    },
    mount: function (root) {
      data().then(function () { build(root.querySelector('.lib')); })
        .catch(function () { root.querySelector('.lib-loading').textContent = '자료를 불러오지 못했어요. 인터넷 연결을 확인한 뒤 새로고침해 주세요.'; });
    }
  });

  function build(el) {
    if (!el || !document.body.contains(el)) return;
    var edition = { ko: window.BP_PAGES, en: window.BP_EN_PAGES };
    var units = { ko: window.BP_GROUPS, en: window.BP_EN_GROUPS };
    var pages = edition.ko, list = docs(pages);
    var index = { ko: edition.ko.map(function (p) { return norm(p.text); }), en: edition.en.map(function (p) { return norm(p.text); }) };
    var saved = {}; (read('bookmarks', []) || []).forEach(function (id) { if (list[id - 1]) saved[id] = true; });
    var layout = read('layout', 'grid') === 'list' ? 'list' : 'grid';

    el.innerHTML =
      '<div class="page-head lib-head"><div><h1>부동산 정보실</h1><p>전월세 용어부터 집값 비교까지, ' + list.length + '개 강의를 한국어와 영어로 만나보세요.</p></div>' +
        '<button type="button" class="lib-primary lib-all" data-allpdf aria-haspopup="dialog">' + ico('Download') + '전체 PDF 다운로드</button></div>' +
      '<div class="lib-toolbar"><div class="lib-tabs" role="group" aria-label="자료 분류">' +
          '<button type="button" data-tab="all">전체 자료 <span data-count></span></button>' +
          '<button type="button" data-tab="saved">' + ico('Bookmark') + '저장한 자료<span data-savecount hidden></span></button></div>' +
        '<div class="lib-tools"><div role="search" class="lib-search">' + ico('Search') +
            '<input type="search" placeholder="한국어·영어 자료 검색" autocomplete="off" maxlength="100" aria-label="강의 제목 또는 슬라이드 내용 검색">' +
            '<button type="button" class="lib-icon-btn" data-clear aria-label="검색어 지우기" hidden>' + ico('X') + '</button></div>' +
          '<div class="lib-display" role="group" aria-label="보기 방식">' +
            '<button type="button" class="lib-icon-btn" data-layout="grid" title="카드형 보기" aria-label="카드형 보기">' + ico('LayoutGrid') + '</button>' +
            '<button type="button" class="lib-icon-btn" data-layout="list" title="목록형 보기" aria-label="목록형 보기">' + ico('List') + '</button></div></div></div>' +
      '<div class="lib-units"><label><span class="sr-only">단원 선택</span><select class="select" data-unit><option value="">전체 단원</option>' +
          units.ko.map(function (name, k) { return '<option value="' + k + '">' + (k * 5 + 1) + '~' + (k * 5 + 5) + '강 · ' + esc(name) + '</option>'; }).join('') + '</select></label>' +
        '<div class="lib-sheets"><span>학생 활동지</span>' +
          '<a href="' + PDF_BASE + LIB + 'pdf/worksheets.pdf" download="비교파트_학생활동지_1-100강.pdf" aria-label="한국어 학생 활동지 다운로드">' + ico('Download') + '한국어</a>' +
          '<a href="' + PDF_BASE + LIB + 'en/pdf/worksheets.pdf" download="BigyoPateu-Worksheets-001-100-EN.pdf" aria-label="영어 학생 활동지 다운로드" lang="en">' + ico('Download') + 'English</a></div></div>' +
      '<section aria-label="부동산 강의 자료"><p class="sr-only" role="status" data-status></p><div class="lib-cards"></div>' +
        BP.pagerHtml() +
        '<div class="lib-empty" hidden><div class="lib-empty-art"></div><h2></h2><p></p><button type="button" class="lib-primary" data-reset></button></div></section>' +
      chooser() + reader();

    var $ = function (s) { return el.querySelector(s); };
    var input = $('.lib-search input'), cards = $('.lib-cards'), empty = $('.lib-empty'), unitSel = $('[data-unit]');
    input.value = view.query; unitSel.value = view.unit;
    var press = function (b, on) { b.setAttribute('aria-pressed', String(on)); };

    function search(doc, q) {
      var num = q.match(/^(?:제|lesson)?(\d+)(?:강)?$/);
      if (num && +num[1] >= 1 && +num[1] <= list.length) return +num[1] === +doc.id ? { page: 0, lang: /^lesson/.test(q) ? 'en' : 'ko' } : null;
      var found = [];
      ['ko', 'en'].forEach(function (l) {
        var title = edition[l][doc.start].title, topic = units[l][doc.unit];
        if (norm(title).indexOf(q) >= 0 || norm(topic).indexOf(q) >= 0) { found.push({ lang: l, page: 0, rank: 0 }); return; }
        var at = index[l].slice(doc.start, doc.start + doc.length).findIndex(function (t) { return t.indexOf(q) >= 0; });
        if (at >= 0) found.push({ lang: l, page: at, rank: at + 1 });
      });
      found.sort(function (a, b) { return a.rank - b.rank; });
      return found[0] || null;
    }
    function render(keepPage) {
      var q = norm(input.value), results = [], allCount = 0, savedCount = 0;
      view.query = input.value; view.unit = unitSel.value;
      if (!keepPage) view.page = 0;
      list.forEach(function (doc) {
        if (view.unit !== '' && String(doc.unit) !== view.unit) return;
        var hit = { page: 0, lang: 'ko' };
        if (q) { hit = search(doc, q); if (!hit) return; }
        allCount++;
        if (saved[doc.id]) savedCount++;
        if (view.onlySaved && !saved[doc.id]) return;
        results.push({ doc: doc, page: hit.page, lang: hit.lang });
      });
      var nSaved = Object.keys(saved).length;
      $('[data-count]').textContent = allCount;
      $('[data-savecount]').textContent = savedCount; $('[data-savecount]').hidden = !nSaved;
      $('[data-clear]').hidden = !input.value;
      press($('[data-tab="all"]'), !view.onlySaved); press($('[data-tab="saved"]'), view.onlySaved);
      press($('[data-layout="grid"]'), layout === 'grid'); press($('[data-layout="list"]'), layout === 'list');
      cards.classList.toggle('is-list', layout === 'list');
      var count = Math.ceil(results.length / PAGE_SIZE);
      view.page = Math.min(view.page, Math.max(0, count - 1));
      BP.drawPager(el, view.page, count);
      cards.innerHTML = results.slice(view.page * PAGE_SIZE, (view.page + 1) * PAGE_SIZE).map(function (r, n) {
        var d = r.doc, on = !!saved[d.id], verb = on ? '저장 취소' : '저장';
        return '<article class="lib-card">' +
          '<div class="lib-cover"><img src="' + d.cover + '" alt="" width="720" height="360"' + (n > 2 ? ' loading="lazy"' : '') + '><span class="lib-chapter">' + d.label + '</span></div>' +
          '<div class="lib-body"><p class="lib-unit">' + esc(units.ko[d.unit]) + '</p>' +
            '<h2><button type="button" class="lib-open" data-open="' + d.id + '" data-page="' + r.page + '" data-lang="' + r.lang + '" aria-label="' + esc(d.label + ' ' + d.title) + ' 미리보기">' + esc(d.title) + '</button></h2>' +
            '<p class="lib-question">' + esc(d.question) + '</p>' +
            '<div class="lib-meta">' + ico('FileText') + 'PDF<span class="lib-dot"></span>' + d.length + '페이지' + (r.page > 0 || r.lang === 'en' && q ? '<span class="lib-hit">' + (r.lang === 'en' ? '영어 ' : '') + (r.page + 1) + '쪽에서 찾음</span>' : '') + '</div></div>' +
          '<button type="button" class="lib-save lib-icon-btn" data-bookmark="' + d.id + '" aria-label="' + esc(d.title + ' ' + verb) + '" aria-pressed="' + on + '" title="' + verb + '">' + ico('Bookmark') + '</button>' +
          '<div class="lib-actions"><button type="button" data-open="' + d.id + '" data-page="' + r.page + '" data-lang="ko" aria-label="' + d.label + ' 한국어 보기">' + ico('BookOpen') + '한국어</button>' +
            '<button type="button" data-open="' + d.id + '" data-page="' + r.page + '" data-lang="en" aria-label="' + d.label + ' 영어 보기 · English">' + ico('BookOpen') + '<span lang="en">English</span></button>' +
            '<button type="button" class="lib-choose" data-choose="' + d.id + '" title="PDF 다운로드" aria-label="' + d.label + ' PDF 다운로드" aria-haspopup="dialog">' + ico('Download') + '</button></div></article>';
      }).join('');
      $('[data-status]').textContent = (view.onlySaved ? '저장한 자료 ' : '전체 자료 ') + results.length + '개' + (count > 1 ? ', ' + (view.page + 1) + ' / ' + count + '쪽' : '');
      empty.hidden = !!results.length;
      if (!results.length) {
        $('.lib-empty-art').innerHTML = ico(q ? 'SearchX' : 'Bookmark');
        $('.lib-empty h2').textContent = q ? '검색 결과가 없습니다' : view.unit ? '이 단원에 저장한 자료가 없습니다' : '아직 저장한 자료가 없습니다';
        $('.lib-empty p').textContent = q ? '다른 용어를 입력하거나 검색어를 지워보세요.' : '강의 표지의 북마크를 누르면 이 기기에 저장됩니다.';
        $('[data-reset]').textContent = q ? '검색어 지우기' : '전체 자료 보기';
      }
    }
    function toPage(k) {
      view.page = Math.max(0, k); render(true);
      var top = $('.lib-toolbar').getBoundingClientRect().top + window.scrollY - 80;
      if (window.scrollY > top) window.scrollTo(0, top);
    }

    input.addEventListener('input', function () { render(); });
    unitSel.addEventListener('change', function () { render(); });
    el.addEventListener('change', function (e) { if (e.target.matches('[data-pager-select]')) toPage(+e.target.value); });
    el.addEventListener('click', function (e) {
      var t = e.target, b;
      if ((b = t.closest('[data-pager]'))) { toPage(view.page + (b.getAttribute('data-pager') === 'next' ? 1 : -1)); return; }
      if ((b = t.closest('[data-pager-n]'))) { toPage(+b.getAttribute('data-pager-n')); return; }
      if ((b = t.closest('[data-tab]'))) { view.onlySaved = b.getAttribute('data-tab') === 'saved'; render(); return; }
      if ((b = t.closest('[data-layout]'))) { layout = b.getAttribute('data-layout'); write('layout', layout); render(true); return; }
      if (t.closest('[data-clear]')) { input.value = ''; render(); input.focus(); return; }
      if (t.closest('[data-reset]')) { if (input.value) { input.value = ''; render(); input.focus(); } else { view.onlySaved = false; unitSel.value = ''; render(); } return; }
      if (t.closest('[data-allpdf]')) { choose(null); return; }
      if ((b = t.closest('[data-choose]'))) { choose(list[+b.getAttribute('data-choose') - 1]); return; }
      if ((b = t.closest('[data-bookmark]'))) {
        var id = b.getAttribute('data-bookmark');
        if (saved[id]) delete saved[id]; else saved[id] = true;
        var ok = write('bookmarks', Object.keys(saved));
        BP.toast(!ok ? '이 창에서만 저장 상태가 유지됩니다.' : saved[id] ? '이 기기에 자료를 저장했어요.' : '저장한 자료에서 삭제했어요.');
        render(true);
        var again = el.querySelector('[data-bookmark="' + id + '"]'); if (again) again.focus({ preventScroll: true });
        return;
      }
      if ((b = t.closest('[data-open]'))) open(list[+b.getAttribute('data-open') - 1], +b.getAttribute('data-page') || 0, b.getAttribute('data-lang') || 'ko');
    });
    render(true);

    /* ---------- PDF language chooser ---------- */
    var box = $('.lib-chooser');
    function choose(doc) {
      box.querySelector('.lib-chooser-title').textContent = doc ? doc.label + ' ' + doc.title : '전체 강의 PDF 다운로드';
      box.querySelector('.lib-chooser-desc').textContent = doc ? '8쪽 · 내려받을 언어를 선택하세요.' : '1~' + list.length + '강 통합본 · 언어별 ' + pages.length + '쪽';
      ['ko', 'en'].forEach(function (l) { var a = box.querySelector('[data-pdf-lang="' + l + '"]'); a.href = pdfPath(doc, l); a.setAttribute('download', pdfName(doc, l)); });
      box.showModal();
    }
    box.addEventListener('click', function (e) {
      if (e.target.closest('[data-chooser-close]') || e.target.closest('[data-pdf-lang]')) { setTimeout(function () { box.close(); }, 0); return; }
      if (e.target !== box) return;
      var r = box.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) box.close();
    });

    /* ---------- slide viewer (the page images are made from the same PDFs offered for download) ---------- */
    var dlg = $('.lib-reader'), slide = $('.lib-slide'), frame = $('.lib-page-wrap'), text = $('.lib-transcript');
    var jump = $('.lib-jump'), zoom = $('[data-zoom]'), textBtn = $('[data-textmode]'), failed = $('.lib-failed');
    var current, position = 0, isText = false, enlarged = false, lang = 'ko';

    function magnify(on) {
      enlarged = on; frame.classList.toggle('is-enlarged', on);
      zoom.innerHTML = ico(on ? 'ZoomOut' : 'ZoomIn');
      zoom.title = on ? '슬라이드 축소' : '슬라이드 확대'; zoom.setAttribute('aria-label', zoom.title); press(zoom, on);
      if (on) frame.scrollTo({ left: (frame.scrollWidth - frame.clientWidth) / 2, top: 0 }); else frame.scrollTo(0, 0);
    }
    function setMode(on) {
      isText = on; press(textBtn, on);
      textBtn.title = on ? '슬라이드 보기' : '글로 읽기'; textBtn.setAttribute('aria-label', textBtn.title);
      textBtn.innerHTML = ico(on ? 'Eye' : 'FileText');
      frame.hidden = on; text.hidden = !on; zoom.disabled = on; text.scrollTop = 0;
      dlg.classList.toggle('is-text', on);
      magnify(false);
      failed.hidden = on || !(slide.complete && !slide.naturalWidth);
    }
    function transcript(p) {
      var html = '', table = null;
      p.text.split('\n').forEach(function (line, i) {
        if (line.indexOf(' | ') >= 0) {
          if (!table) { table = []; }
          table.push(line.split(' | '));
          return;
        }
        if (table) { html += tableHtml(table); table = null; }
        var cls = i === 0 ? 'lib-series' : (i > 2 && line.length <= (lang === 'en' ? 24 : 15) && !/[.?!]$/.test(line)) ? 'lib-section' : (line.indexOf('참고 자료') === 0 || line.indexOf('Sources   ') === 0) ? 'lib-source' : '';
        html += i === 1 ? '<h3>' + esc(line) + '</h3>' : '<p' + (cls ? ' class="' + cls + '"' : '') + '>' + esc(line) + '</p>';
      });
      if (table) html += tableHtml(table);
      text.innerHTML = html; text.scrollTop = 0;
    }
    function tableHtml(rows) {
      return '<div class="lib-table" tabindex="0"><table>' + rows.map(function (cells, r) {
        return '<tr>' + cells.map(function (v, k) {
          var head = r === 0 || k === 0, tag = head ? 'th' : 'td';
          return '<' + tag + (head ? ' scope="' + (r === 0 ? 'col' : 'row') + '"' : '') + '>' + esc(v) + '</' + tag + '>';
        }).join('') + '</tr>';
      }).join('') + '</table></div>';
    }
    function go(n) {
      position = Math.min(current.length - 1, Math.max(0, n));
      var abs = current.start + position, p = edition[lang][abs];
      slide.alt = p.title + (lang === 'en' ? '. The text is in 글로 읽기.' : '. 본문은 글로 읽기에서 확인할 수 있습니다.');
      slide.lang = text.lang = lang;
      failed.hidden = true;
      slide.src = LIB + langDir(lang) + 'slides/' + String(abs + 1).padStart(2, '0') + '.webp';
      transcript(p);
      $('.lib-number').textContent = (position + 1) + ' / ' + current.length;
      $('.lib-announce').textContent = (lang === 'en' ? '영어' : '한국어') + ' 자료 ' + (position + 1) + '쪽. ' + p.title;
      jump.value = String(position);
      $('[data-prev]').disabled = position === 0; $('[data-next]').disabled = position === current.length - 1;
      magnify(false);
    }
    function setLang(l, n) {
      lang = l === 'en' ? 'en' : 'ko';
      press($('[data-view="ko"]'), lang === 'ko'); press($('[data-view="en"]'), lang === 'en');
      jump.innerHTML = edition[lang].slice(current.start, current.start + current.length).map(function (p, i) { return '<option value="' + i + '">' + (i + 1) + '쪽  ' + esc(p.title) + '</option>'; }).join('');
      var dl = $('[data-download]'); dl.href = pdfPath(current, lang); dl.setAttribute('download', pdfName(current, lang));
      dl.setAttribute('aria-label', (lang === 'en' ? '영어' : '한국어') + ' PDF 다운로드');
      dl.querySelector('span').textContent = (lang === 'en' ? '영어' : '한국어') + ' PDF';
      failed.querySelector('a').href = pdfPath(current, lang);
      go(n == null ? position : n);
    }
    function open(doc, n, l) {
      current = doc;
      $('.lib-reader-title').textContent = doc.title; $('.lib-reader-head .lib-chapter').textContent = doc.label;
      setLang(l, n); setMode(false); dlg.showModal();
      $('[data-close]').focus({ preventScroll: true });
    }
    $('[data-view="ko"]').onclick = function () { if (lang !== 'ko') setLang('ko'); };
    $('[data-view="en"]').onclick = function () { if (lang !== 'en') setLang('en'); };
    slide.onerror = function () { failed.hidden = isText; };
    slide.onload = function () { failed.hidden = true; };
    $('[data-prev]').onclick = function () { go(position - 1); };
    $('[data-next]').onclick = function () { go(position + 1); };
    jump.onchange = function () { go(Number(jump.value)); };
    zoom.onclick = function () { magnify(!enlarged); };
    slide.onclick = function () { magnify(!enlarged); };
    textBtn.onclick = function () { setMode(!isText); };
    $('[data-close]').onclick = function () { dlg.close(); };
    dlg.addEventListener('click', function (e) {
      if (e.target !== dlg) return;
      var r = dlg.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close();
    });
    dlg.addEventListener('close', function () { slide.removeAttribute('src'); });
    dlg.addEventListener('keydown', function (ev) {
      if (ev.target === jump || ev.target.closest('.lib-table') || ev.altKey || ev.ctrlKey || ev.metaKey) return;
      var to = { ArrowLeft: position - 1, ArrowRight: position + 1, Home: 0, End: current.length - 1 }[ev.key];
      if (to !== undefined) { ev.preventDefault(); go(to); }
    });
    var touch = null;
    frame.addEventListener('touchstart', function (ev) { touch = ev.touches.length === 1 ? ev.touches[0] : null; }, { passive: true });
    frame.addEventListener('touchend', function (ev) {
      if (!touch || enlarged) return;
      var x = ev.changedTouches[0].clientX - touch.clientX, y = ev.changedTouches[0].clientY - touch.clientY;
      if (Math.abs(x) > 45 && Math.abs(x) > Math.abs(y) * 1.6) go(position + (x < 0 ? 1 : -1));
      touch = null;
    }, { passive: true });
  }

  function chooser() {
    return '<dialog class="lib-chooser" aria-labelledby="lib-chooser-title">' +
      '<button type="button" class="lib-icon-btn lib-chooser-x" data-chooser-close aria-label="닫기">' + ico('X') + '</button>' +
      '<h2 class="lib-chooser-title" id="lib-chooser-title"></h2><p class="lib-chooser-desc"></p>' +
      '<div class="lib-chooser-langs"><a class="lib-primary" data-pdf-lang="ko">' + ico('Download') + '한국어 PDF</a>' +
        '<a class="lib-secondary" data-pdf-lang="en" lang="en">' + ico('Download') + 'English PDF</a></div></dialog>';
  }

  function reader() {
    return '<dialog class="lib-reader" aria-label="강의 미리보기">' +
      '<header class="lib-reader-head"><span class="lib-chapter"></span><h2 class="lib-reader-title"></h2>' +
        '<div class="lib-langs" role="group" aria-label="자료 언어"><button type="button" data-view="ko">한국어</button><button type="button" data-view="en" lang="en">English</button></div>' +
        '<button type="button" class="lib-icon-btn" data-close aria-label="미리보기 닫기" title="닫기 (Esc)">' + ico('X') + '</button></header>' +
      '<div class="lib-stage"><div class="lib-page-wrap"><img class="lib-slide" draggable="false" alt=""></div>' +
        '<div class="lib-transcript" hidden tabindex="0"></div>' +
        '<div class="lib-failed" hidden>미리보기를 불러오지 못했습니다. <a href="#" target="_blank" rel="noopener">PDF 열기</a></div></div>' +
      '<footer class="lib-reader-foot"><div class="lib-view-tools">' +
          '<button type="button" class="lib-icon-btn" data-textmode title="글로 읽기" aria-label="글로 읽기" aria-pressed="false">' + ico('FileText') + '</button>' +
          '<button type="button" class="lib-icon-btn" data-zoom title="슬라이드 확대" aria-label="슬라이드 확대" aria-pressed="false">' + ico('ZoomIn') + '</button></div>' +
        '<div class="lib-page-controls"><button type="button" class="lib-icon-btn" data-prev aria-label="이전 페이지" title="이전 페이지 (←)">' + ico('ChevronLeft') + '</button>' +
          '<div class="lib-page-select"><span class="lib-number" aria-hidden="true"></span>' + ico('ChevronDown') + '<select class="lib-jump" aria-label="페이지 선택"></select></div>' +
          '<button type="button" class="lib-icon-btn" data-next aria-label="다음 페이지" title="다음 페이지 (→)">' + ico('ChevronRight') + '</button></div>' +
        '<a class="lib-primary lib-download" data-download aria-label="PDF 다운로드">' + ico('Download') + '<span>PDF 다운로드</span></a></footer>' +
      '<div class="sr-only lib-announce" aria-live="polite"></div></dialog>';
  }
})();
