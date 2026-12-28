/* 부동산 정보실 — 「생활 속 부동산」 1~5강 슬라이드와 PDF
 * Lecture files live in library/: pdf/ (1~5.pdf, all.pdf), slides/01~40.webp, covers/1~6.webp,
 * pages.js (title + text of all 40 pages, for search and 글로 읽기) and icons.js (Lucide icons).
 * Both scripts are loaded the first time this page opens, so other pages stay light.
 */
(function () {
  'use strict';
  var esc = BP.esc;
  var LIB = 'library/';
  var KEY = 'bigyopateu.info.v1.';
  var PER = 8;                                    // pages per lecture
  var view = { onlySaved: false, query: '' };     // kept while moving between pages

  function load(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src; s.onload = resolve; s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  var ready = null;
  function data() {
    if (window.BP_PAGES && window.BP_ICONS) return Promise.resolve();
    if (!ready) ready = Promise.all([load(LIB + 'pages.js'), load(LIB + 'icons.js')]).catch(function (e) { ready = null; throw e; });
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
  function docs(pages) {
    return [1, 2, 3, 4, 5, 'all'].map(function (id, i) {
      var full = id === 'all', start = full ? 0 : i * PER;
      var title = full ? '생활 속 부동산 통합본' : pages[start].title;
      return { id: String(id), title: title, start: start, length: full ? pages.length : PER, label: full ? '통합본' : id + '강',
        cover: LIB + 'covers/' + (i + 1) + '.webp', pdf: PDF_BASE + LIB + 'pdf/' + id + '.pdf',
        name: full ? '생활_속_부동산_1-5강_통합본.pdf' : '제' + id + '강_' + title.replace(/ /g, '_') + '.pdf' };
    });
  }

  BP.page('info', {
    title: '부동산 정보실 | 비교파트',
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
    var pages = window.BP_PAGES, list = docs(pages), index = pages.map(function (p) { return norm(p.text); });
    var saved = {}; (read('bookmarks', []) || []).forEach(function (id) { saved[id] = true; });
    var layout = read('layout', 'grid') === 'list' ? 'list' : 'grid';
    var all = list[5];

    el.innerHTML =
      '<header class="lib-intro"><div><h1>부동산 정보실</h1><p>집을 구할 때 필요한 기초 용어부터 계약 절차까지, 슬라이드로 배워보세요.</p></div>' +
        '<a class="lib-primary lib-all" href="' + all.pdf + '" download="' + all.name + '" title="1~5강 통합본 40페이지">' + ico('Download') + '전체 PDF 다운로드</a></header>' +
      '<div class="lib-toolbar"><div class="lib-tabs" role="group" aria-label="자료 분류">' +
          '<button type="button" data-tab="all">전체 자료 <span data-count></span></button>' +
          '<button type="button" data-tab="saved">' + ico('Bookmark') + '저장한 자료<span data-savecount hidden></span></button></div>' +
        '<div class="lib-tools"><div role="search" class="lib-search">' + ico('Search') +
            '<input type="search" placeholder="자료 검색" autocomplete="off" maxlength="100" aria-label="강의 제목 또는 슬라이드 내용 검색">' +
            '<button type="button" class="lib-icon-btn" data-clear aria-label="검색어 지우기" hidden>' + ico('X') + '</button></div>' +
          '<div class="lib-display" role="group" aria-label="보기 방식">' +
            '<button type="button" class="lib-icon-btn" data-layout="grid" title="카드형 보기" aria-label="카드형 보기">' + ico('LayoutGrid') + '</button>' +
            '<button type="button" class="lib-icon-btn" data-layout="list" title="목록형 보기" aria-label="목록형 보기">' + ico('List') + '</button></div></div></div>' +
      '<section aria-label="부동산 강의 자료"><p class="sr-only" role="status" data-status></p><div class="lib-cards"></div>' +
        '<div class="lib-empty" hidden><div class="lib-empty-art"></div><h2></h2><p></p><button type="button" class="lib-primary" data-reset></button></div></section>' +
      reader();

    var $ = function (s) { return el.querySelector(s); };
    var input = $('.lib-search input'), cards = $('.lib-cards'), empty = $('.lib-empty');
    input.value = view.query;
    var press = function (b, on) { b.setAttribute('aria-pressed', String(on)); };

    function render() {
      var q = norm(input.value), results = [], allCount = 0, savedCount = 0;
      view.query = input.value;
      list.forEach(function (doc) {
        var page = 0;
        if (q && norm('제' + doc.label + doc.title).indexOf(q) < 0) {
          page = index.slice(doc.start, doc.start + doc.length).findIndex(function (t) { return t.indexOf(q) >= 0; });
          if (page < 0) return;
        }
        allCount++;
        if (saved[doc.id]) savedCount++;
        if (view.onlySaved && !saved[doc.id]) return;
        results.push({ doc: doc, page: page });
      });
      var nSaved = Object.keys(saved).length;
      $('[data-count]').textContent = allCount;
      $('[data-savecount]').textContent = savedCount; $('[data-savecount]').hidden = !nSaved;
      $('[data-clear]').hidden = !input.value;
      press($('[data-tab="all"]'), !view.onlySaved); press($('[data-tab="saved"]'), view.onlySaved);
      press($('[data-layout="grid"]'), layout === 'grid'); press($('[data-layout="list"]'), layout === 'list');
      cards.classList.toggle('is-list', layout === 'list');
      cards.innerHTML = results.map(function (r) {
        var d = r.doc, on = !!saved[d.id], verb = on ? '저장 취소' : '저장';
        return '<article class="lib-card item-' + d.id + '">' +
          '<div class="lib-cover"><img src="' + d.cover + '" alt="" width="720" height="360" loading="lazy"><span class="lib-chapter">' + d.label + '</span></div>' +
          '<div class="lib-body"><h2><button type="button" class="lib-open" data-open="' + d.id + '" data-page="' + r.page + '" aria-label="' + esc(d.label + ' ' + d.title) + ' 미리보기">' + esc(d.title) + '</button></h2>' +
            '<div class="lib-meta">' + ico('FileText') + 'PDF<span class="lib-dot"></span>' + d.length + '페이지' + (r.page > 0 ? '<span class="lib-hit">' + (r.page + 1) + '쪽에서 찾음</span>' : '') + '</div></div>' +
          '<button type="button" class="lib-save lib-icon-btn" data-bookmark="' + d.id + '" aria-label="' + esc(d.title + ' ' + verb) + '" aria-pressed="' + on + '" title="' + verb + '">' + ico('Bookmark') + '</button>' +
          '<div class="lib-actions"><button type="button" data-open="' + d.id + '" data-page="' + r.page + '">' + ico('Eye') + '미리보기</button>' +
            '<a href="' + d.pdf + '" download="' + d.name + '" aria-label="' + esc(d.title) + ' PDF 다운로드">' + ico('Download') + '다운로드</a></div></article>';
      }).join('');
      $('[data-status]').textContent = (view.onlySaved ? '저장한 자료 ' : '전체 자료 ') + results.length + '개';
      empty.hidden = !!results.length;
      if (!results.length) {
        $('.lib-empty-art').innerHTML = ico(q ? 'SearchX' : 'Bookmark');
        $('.lib-empty h2').textContent = q ? '검색 결과가 없습니다' : '아직 저장한 자료가 없습니다';
        $('.lib-empty p').textContent = q ? '다른 용어를 입력하거나 검색어를 지워보세요.' : '강의 표지의 북마크를 누르면 이 기기에 저장됩니다.';
        $('[data-reset]').textContent = q ? '검색어 지우기' : '전체 자료 보기';
      }
    }

    input.addEventListener('input', render);
    el.addEventListener('click', function (e) {
      var t = e.target, b;
      if ((b = t.closest('[data-tab]'))) { view.onlySaved = b.getAttribute('data-tab') === 'saved'; render(); return; }
      if ((b = t.closest('[data-layout]'))) { layout = b.getAttribute('data-layout'); write('layout', layout); render(); return; }
      if (t.closest('[data-clear]')) { input.value = ''; render(); input.focus(); return; }
      if (t.closest('[data-reset]')) { if (input.value) { input.value = ''; render(); input.focus(); } else { view.onlySaved = false; render(); } return; }
      if ((b = t.closest('[data-bookmark]'))) {
        var id = b.getAttribute('data-bookmark');
        if (saved[id]) delete saved[id]; else saved[id] = true;
        var ok = write('bookmarks', Object.keys(saved));
        BP.toast(!ok ? '이 창에서만 저장 상태가 유지됩니다.' : saved[id] ? '이 기기에 자료를 저장했어요.' : '저장한 자료에서 삭제했어요.');
        render();
        var again = el.querySelector('[data-bookmark="' + id + '"]'); if (again) again.focus({ preventScroll: true });
        return;
      }
      if ((b = t.closest('[data-open]'))) {
        var doc = list.filter(function (d) { return d.id === b.getAttribute('data-open'); })[0];
        open(doc, +b.getAttribute('data-page') || 0);
      }
    });
    render();

    /* ---------- slide viewer (the page images are made from the same PDFs offered for download) ---------- */
    var dlg = $('.lib-reader'), slide = $('.lib-slide'), frame = $('.lib-page-wrap'), text = $('.lib-transcript');
    var jump = $('.lib-jump'), zoom = $('[data-zoom]'), textBtn = $('[data-textmode]'), failed = $('.lib-failed');
    var current, position = 0, isText = false, enlarged = false;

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
        var cls = i === 0 ? 'lib-series' : (i > 2 && line.length <= 15) ? 'lib-section' : line.indexOf('참고 자료') === 0 ? 'lib-source' : '';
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
      var abs = current.start + position, p = pages[abs];
      slide.alt = p.title + '. 본문은 글로 읽기에서 확인할 수 있습니다.';
      failed.hidden = true;
      slide.src = LIB + 'slides/' + String(abs + 1).padStart(2, '0') + '.webp';
      transcript(p);
      $('.lib-number').textContent = (position + 1) + ' / ' + current.length;
      $('.lib-announce').textContent = (position + 1) + '페이지. ' + p.title;
      jump.value = String(position);
      $('[data-prev]').disabled = position === 0; $('[data-next]').disabled = position === current.length - 1;
      magnify(false);
    }
    function open(doc, n) {
      current = doc;
      $('.lib-reader-title').textContent = doc.title; $('.lib-reader-head .lib-chapter').textContent = doc.label;
      jump.innerHTML = pages.slice(doc.start, doc.start + doc.length).map(function (p, i) { return '<option value="' + i + '">' + (i + 1) + '쪽  ' + esc(p.title) + '</option>'; }).join('');
      var dl = $('[data-download]'); dl.href = doc.pdf; dl.setAttribute('download', doc.name);
      failed.querySelector('a').href = doc.pdf;
      go(n); setMode(false); dlg.showModal();
      $('[data-close]').focus({ preventScroll: true });
    }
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

  function reader() {
    return '<dialog class="lib-reader" aria-label="강의 미리보기">' +
      '<header class="lib-reader-head"><span class="lib-chapter"></span><h2 class="lib-reader-title"></h2>' +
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
