/* 제1회 비교파트 챌린지 「우리 집을 찾아줘!」
 * Entries are emailed through FormSubmit (same inbox as the 1:1 상담 form), with up to 3 screenshots.
 * Always open (상시 접수). Stories, fields and prize text are in CASES and rules() below.
 */
(function () {
  'use strict';
  var esc = BP.esc;

  var LETTERS = ['A', 'B', 'C'];
  var MAX_FILES = 3;

  var CASES = [
    { name: '아이 둘과 함께 사는 집', who: '4인 가족', tags: '통학 거리와 여의도 출근길', icon: 'school',
      story: '아빠는 매일 여의도역 근처로 출근하고 엄마는 집에서 일해요. 초등학교 2학년 딸은 혼자 등교하고 싶고, 중학교 1학년 아들은 농구 연습이 끝나면 빨리 집에 오고 싶어요.',
      ask: '아빠는 편도 35분 이내를 원해요. 아이들의 등굣길을 줄이려면 출근 시간이 얼마나 길어져도 괜찮을까요?',
      hint: '30평대 평형이 있는 단지를 골라 주세요. 학교 거리는 비교파트에 표시된 값으로 비교해요. 실제 학교 배정과 통학로 안전은 따로 확인해야 합니다.',
      fields: ['평형', '초등학교', '중학교', '여의도역'], units: ['평', 'm', 'm', '분'] },
    { name: '두 사람의 첫 신혼집', who: '맞벌이 신혼부부', tags: '강남과 광화문 출퇴근', icon: 'train',
      story: '차가 없는 신혼부부 지우와 민재는 지하철로 출근해요. 지우는 강남역 근처로 주 5일, 민재는 광화문역 근처로 주 2일 출근해요. 민재는 출근하는 날마다 아침 회의가 있어요.',
      ask: '두 사람 모두 편도 40분 이내를 원해요. 주간 합계와 한 사람의 가장 긴 출근길 중 무엇을 더 중요하게 봤나요?',
      hint: '두 역까지 편도 시간을 입력하면 주간 왕복 합계를 계산해요. (강남역 × 5 + 광화문역 × 2) × 2',
      fields: ['강남역', '광화문역'], units: ['분', '분'] },
    { name: '차 없이 누리는 은퇴 생활', who: '60대 부부', tags: '공원과 병원, 월 관리비', icon: 'tree',
      story: '은퇴한 부부는 이사하며 차를 처분할 계획이에요. 아침마다 공원을 산책하고, 한 달에 한 번 대학병원에 다녀요. 약국에도 정기적으로 들러요.',
      ask: '월평균 관리비는 25만 원 이하를 원해요. 매일 가는 공원과 매달 가는 병원 중 어디가 더 가까우면 좋을까요?',
      hint: '단지 월평균 관리비는 원 단위로 입력해 주세요. 거리는 모두 미터로 환산해 주세요. 예를 들어 1.7km는 1,700m입니다.',
      fields: ['공원', '대학병원', '약국', '월평균 관리비'], units: ['m', 'm', 'm', '원'] }
  ];

  var weekly = function (v) { return (Number(v[0]) * 5 + Number(v[1]) * 2) * 2; };
  var compact = function (s) { return String(s || '').trim().toLowerCase().replace(/\s/g, ''); };
  var won = function (n) { return Number(n).toLocaleString('ko-KR'); };

  function blank(c) {
    return { c: c, rows: LETTERS.map(function () { return { name: '', values: CASES[c - 1].fields.map(function () { return ''; }) }; }),
      pick: -1, reason: '', nickname: '', email: '', consent: false, publicity: false };
  }
  var state = { step: 1, d: blank(1), files: [], error: '', sending: false, test: false };


  /* ---------- views ---------- */
  function rules() {
    return '<h2>대회 안내</h2>' +
      '<p>서울 아파트 세 곳을 비교한 뒤, 선택한 가족에게 가장 잘 맞는 집을 추천해 주세요. 집값과 입주 시기는 모두 조건에 맞는다고 가정합니다.</p>' +
      '<h3>응모할 사연</h3>' + CASES.map(function (c, i) { return '<div class="ch-line"><b>CASE ' + (i + 1) + '</b><span>' + c.who + '</span></div>'; }).join('') +
      '<p>챌린지는 상시 접수합니다. 언제든 원하는 순서로 각 CASE에 한 번씩, 같은 이메일로 응모해 주세요.</p>' +
      '<h3>시상 내역</h3>' +
      '<div class="ch-line"><b>종합 대상</b><span>세 CASE 합산 1위 10만 원</span></div>' +
      '<div class="ch-line"><b>CASE별 최우수상</b><span>각 CASE 1위에게 5만 원씩</span></div>' +
      '<div class="ch-line"><b>참가상</b><span>본상 미수상자 중 10명 추첨, 각 5천 원</span></div>' +
      '<p>모바일 상품권으로 지급하며 종합 대상과 CASE별 최우수상은 중복 수상이 가능합니다. 참가상 추첨 기회는 1인 1회입니다.</p>' +
      '<h3>심사와 결과 발표</h3>' +
      '<p>가족의 상황 이해 30점, 자료의 정확성 30점, 선택의 설득력 30점, 전달력 10점으로 평가합니다. 심사 결과는 수상자에게 이메일로 안내합니다.</p>';
  }

  function steps() {
    return '<ol class="ch-steps">' + ['사연 선택', '단지 비교', '추천 및 제출'].map(function (s, i) {
      var n = i + 1, on = state.step >= n;
      return '<li class="' + (on ? 'is-on' : '') + '"' + (state.step === n ? ' aria-current="step"' : '') + '><i>' + (state.step > n ? BP.icon('check', 'sm') : n) + '</i>' + s + '</li>';
    }).join('') + '</ol>';
  }

  function head(n, title) { return '<div class="ch-head"><h2>' + esc(title) + '</h2><span>' + n + ' / 3</span></div>'; }
  function story(c, n) { return '<div class="ch-story"><strong>CASE ' + n + '　' + c.who + '</strong><p>' + c.story + '</p><b>' + c.ask + '</b></div>'; }

  function step1() {
    return head(1, '어떤 가족을 도와주실래요?') +
      '<div class="ch-cases" role="radiogroup" aria-label="사연 선택">' + CASES.map(function (c, i) {
        var on = state.d.c === i + 1;
        return '<label class="ch-case c' + i + (on ? ' is-on' : '') + '"><input type="radio" name="case" value="' + (i + 1) + '"' + (on ? ' checked' : '') + '>' +
          '<span class="ch-badge">' + BP.icon(c.icon) + '</span>' +
          '<span class="ch-case-text"><small>CASE ' + (i + 1) + '</small><b>' + c.name + '</b><span>' + c.tags + '</span></span>' +
          '<span class="ch-radio">' + (on ? BP.icon('check', 'sm') : '') + '</span></label>';
      }).join('') + '</div>' +
      '<p class="ch-note">' + BP.icon('info', 'sm') + '원하는 CASE를 골라 참여하세요. 세 가지 모두 응모하면 종합 대상에도 도전할 수 있어요.' + '</p>';
  }

  function step2() {
    var d = state.d, c = CASES[d.c - 1];
    return head(2, c.name) + story(c, d.c) +
      '<div class="ch-pair"><h3>후보 세 곳 비교하기</h3><a class="btn btn-ghost ch-open" href="' + BP.url('#/compare') + '" target="_blank" rel="noopener">비교파트 열기 ' + BP.icon('share', 'sm') + '</a></div>' +
      '<p>' + c.hint + '</p><p>집값과 입주 시기는 모두 가족의 조건에 맞는다고 가정해요.</p>' +
      d.rows.map(function (r, i) {
        return '<fieldset class="ch-cand"><legend>후보 ' + LETTERS[i] + '</legend>' +
          '<div class="field ch-suggest"><label for="ch-name-' + i + '">아파트 단지명</label><input class="input" id="ch-name-' + i + '" type="text" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="ch-sugg-' + i + '" data-row="' + i + '" data-k="name" value="' + esc(r.name) + '" maxlength="65" placeholder="단지명이나 동 이름을 입력하세요" required>' +
            '<ul class="ch-sugg" id="ch-sugg-' + i + '" role="listbox" hidden></ul></div>' +
          '<div class="ch-fields n' + c.fields.length + '">' + c.fields.map(function (f, k) {
            var isPy = f === '평형';
            return '<label class="field"><span>' + f + '</span><span class="ch-measure"><input class="input" type="number" inputmode="decimal" data-row="' + i + '" data-k="' + k + '" value="' + esc(r.values[k]) + '" step="' + (c.units[k] === '원' ? 1 : 0.01) + '" min="' + (isPy ? 30 : 0) + '" max="' + (isPy ? 39.99 : 99999999) + '" placeholder="0" aria-label="' + LETTERS[i] + ' ' + f + '" required><em>' + c.units[k] + '</em></span></label>';
          }).join('') + '</div>' +
          (d.c === 2 ? '<div class="ch-total">주간 왕복 합계 <b data-total="' + i + '">' + total(r) + '</b></div>' : '') +
        '</fieldset>';
      }).join('') +
      '<h3>최종 추천 단지</h3><div class="ch-picks">' + d.rows.map(function (r, i) {
        return '<label class="chip' + (d.pick === i ? ' is-on' : '') + '"><input type="radio" name="pick" value="' + i + '"' + (d.pick === i ? ' checked' : '') + '>' + LETTERS[i] + '　<span data-pickname="' + i + '">' + esc(r.name || '후보 ' + LETTERS[i]) + '</span></label>';
      }).join('') + '</div>' +
      '<h3>비교 화면 캡처</h3><p>세 단지명과 비교 수치가 보이게 캡처하고 개인정보는 가려 주세요.</p>' +
      '<input type="file" hidden data-upload accept="image/jpeg,image/png,image/webp" multiple>' +
      '<button type="button" class="ch-file" data-pick-files' + (state.files.length >= MAX_FILES ? ' disabled' : '') + '>' + BP.icon('plus', 'sm') + ' 이미지 첨부 (' + state.files.length + '/' + MAX_FILES + ')<small>PNG, JPG, WebP · 한 장당 최대 10MB</small></button>' +
      state.files.map(function (f, i) { return '<div class="ch-line"><span>' + esc(f.name) + '</span><button type="button" class="ch-x" data-remove="' + i + '" aria-label="' + esc(f.name) + ' 삭제">' + BP.icon('x', 'sm') + '</button></div>'; }).join('');
  }

  function step3() {
    var d = state.d, c = CASES[d.c - 1], len = d.reason.trim().length;
    return head(3, '이 집을 추천하는 이유') +
      '<div class="ch-story"><strong>CASE ' + d.c + '　' + c.who + '</strong><h3>' + esc((d.rows[d.pick] || {}).name || '') + '</h3><p>' + c.ask + '</p></div>' +
      '<label class="field"><span>추천 글</span><textarea class="textarea" data-k="reason" rows="7" minlength="200" maxlength="400" required placeholder="다른 두 후보와 비교한 수치 두 개 이상과 선택한 단지의 아쉬운 점 한 가지를 포함해 주세요.">' + esc(d.reason) + '</textarea></label>' +
      '<div class="ch-counter"><span>200~400자</span><b data-count>' + len + ' / 400</b></div>' +
      '<h3>참가자 정보</h3><p>여러 CASE에 응모할 때는 같은 이메일을 사용해 주세요.</p>' +
      '<div class="ch-fields n2"><label class="field"><span>닉네임</span><input class="input" type="text" data-k="nickname" value="' + esc(d.nickname) + '" maxlength="32" required></label>' +
      '<label class="field"><span>이메일</span><input class="input" type="email" data-k="email" value="' + esc(d.email) + '" maxlength="254" required></label></div>' +
      '<div class="ch-terms"><label><input type="checkbox" data-k="consent"' + (d.consent ? ' checked' : '') + ' required> 응모 정보 수집 및 이용에 동의합니다. (필수)</label>' +
      '<p>비교파트 운영자는 응모 확인, 심사, 수상 안내와 상품 지급에 닉네임, 이메일, 추천 글, 비교 자료와 첨부 이미지를 사용합니다. 동의를 거부하면 참여할 수 없습니다.</p>' +
      '<label><input type="checkbox" data-k="publicity"' + (d.publicity ? ' checked' : '') + '> 수상 시 비교파트 홈페이지와 SNS에 추천 글과 닉네임을 공개하는 데 동의합니다. (선택)</label></div>' +
      '<p class="ch-note">' + BP.icon('info', 'sm') + (state.test ? '테스트 모드: 제목에 [테스트]가 붙어 메일로 전송돼요.' : 'CASE별로 한 번씩 응모할 수 있어요. 제출하면 메일 전송 화면을 거쳐 이 페이지로 돌아와요.') + '</p>';
  }

  function finish(sent) {
    return '<div class="ch-finish">' + BP.icon('checkCircle') + '<h2>' + (sent.test ? '테스트 응모를 보냈어요.' : '응모가 완료됐어요!') + '</h2>' +
      (sent.c ? '<p>CASE ' + esc(sent.c) + '　' + esc(sent.apt || '') + '</p>' : '') +
      (sent.no ? '<p>접수 번호　<b>' + esc(sent.no) + '</b></p>' : '') +
      '<p>심사 후 수상자에게 이메일로 연락드려요.</p>' +
      '<button type="button" class="btn btn-primary" data-restart>다른 CASE 응모하기</button></div>';
  }

  function total(r) { return r.values.every(function (v) { return v !== ''; }) ? won(weekly(r.values)) + '분' : '입력 후 자동 계산'; }

  function buttons() {
    var label = state.step === 1 ? '사연 보고 비교하기' : state.step === 2 ? '추천 글 작성하기' : state.sending ? '보내는 중…' : state.test ? '테스트 응모 보내기' : '응모하기';
    return '<div class="ch-buttons">' + (state.step > 1 ? '<button type="button" class="btn btn-ghost" data-back' + (state.sending ? ' disabled' : '') + '>이전</button>' : '<span></span>') +
      '<button type="submit" class="btn btn-primary"' + (state.sending ? ' disabled' : '') + '>' + label + '</button></div>';
  }

  // 단지명 자동완성: matches from the site's own apartment list ("상도동 래미안상도3차")
  function matches(term) {
    var q = compact(term);
    if (!q) return [];
    return BP.apartments.filter(function (a) { return compact((a.dong || '') + a.name).indexOf(q) >= 0 || compact(a.name).indexOf(q) >= 0; }).slice(0, 8);
  }
  function showSuggest(input) {
    var list = document.getElementById('ch-sugg-' + input.getAttribute('data-row'));
    var found = matches(input.value).filter(function (a) { return compact((a.dong || '') + ' ' + a.name) !== compact(input.value); });
    list.innerHTML = found.map(function (a, i) {
      var v = ((a.dong || '') + ' ' + a.name).trim();
      return '<li role="option" id="' + list.id + '-' + i + '" data-v="' + esc(v) + '"><b>' + esc(a.name) + '</b><small>' + esc(a.dong || '') + '</small></li>';
    }).join('');
    list.hidden = !found.length;
    input.setAttribute('aria-expanded', String(!!found.length));
    input.removeAttribute('aria-activedescendant');
  }
  function hideSuggest(root) {
    root.querySelectorAll('.ch-sugg').forEach(function (l) { l.hidden = true; });
    root.querySelectorAll('.ch-suggest input').forEach(function (i) { i.setAttribute('aria-expanded', 'false'); });
  }

  BP.page('challenge', {
    title: '우리 집을 찾아줘! 챌린지 | 비교파트',
    render: function (ctx) {
      if (ctx.query.test === '1') state.test = true;
      var sent = null;
      if (ctx.query.sent) { try { sent = JSON.parse(sessionStorage.getItem('bp.challenge.sent') || 'null'); } catch (e) {} sent = sent || {}; }
      return '<div class="page challenge">' +
        (state.step === 1 && !sent ? '<section class="ch-hero"><div><strong>제1회 비교파트 챌린지</strong><h1>우리 집을 찾아줘!</h1>' +
          '<p>서울 아파트 세 곳을 비교하고<br>한 가족에게 꼭 맞는 집을 추천해 주세요.</p>' +
          '<div class="ch-meta"><span>' + BP.icon('calendar', 'sm') + '상시 접수</span><span>' + BP.icon('gem', 'sm') + '총상금 30만 원</span>' +
          '<button type="button" class="ch-rules-btn" data-rules>' + BP.icon('file', 'sm') + '대회 안내</button></div></div></section>' : '') +
        '<section class="panel ch-panel" tabindex="-1">' +
          (sent ? finish(sent) : steps() + '<form class="ch-form" novalidate>' +
            (state.step === 1 ? step1() : state.step === 2 ? step2() : step3()) +
            '<p class="ch-error" role="alert" data-error>' + esc(state.error) + '</p>' + buttons() + '</form>') +
        '</section>' +
        '<dialog class="ch-dialog" aria-label="대회 안내"><article><button type="button" class="ch-close" data-close aria-label="닫기">' + BP.icon('x') + '</button>' + rules() + '</article></dialog>' +
      '</div>';
    },
    mount: function (root) {
      var page = BP.pages.challenge;
      var rerender = function (scroll) { page._rerender(root, scroll); };
      var setError = function (msg) { state.error = msg; var el = root.querySelector('[data-error]'); if (el) el.textContent = msg; };
      var dialog = root.querySelector('.ch-dialog');

      root.addEventListener('click', function (e) {
        var t = e.target;
        var opt = t.closest('.ch-sugg li');
        if (opt) { fill(opt); return; }
        if (!t.closest('.ch-suggest')) hideSuggest(root);
        if (t.closest('[data-rules]')) { dialog.showModal(); return; }
        if (t.closest('[data-close]') || t === dialog) { dialog.close(); return; }
        if (t.closest('[data-back]')) { state.error = ''; state.step--; rerender(true); return; }
        if (t.closest('[data-restart]')) { state.step = 1; state.files = []; state.error = ''; state.d = Object.assign(blank(1), { nickname: state.d.nickname, email: state.d.email }); BP.setQuery({}); rerender(true); return; }
        if (t.closest('[data-pick-files]')) { root.querySelector('[data-upload]').click(); return; }
        var rm = t.closest('[data-remove]');
        if (rm) { state.files.splice(+rm.getAttribute('data-remove'), 1); rerender(false); }
      });

      root.addEventListener('change', function (e) {
        var t = e.target, d = state.d;
        if (t.name === 'case') {
          var c = +t.value;
          if (c !== d.c) { state.d = Object.assign(blank(c), { nickname: d.nickname, email: d.email }); state.files = []; }
          rerender(false); return;
        }
        if (t.name === 'pick') { d.pick = +t.value; root.querySelectorAll('.ch-picks .chip').forEach(function (l) { l.classList.toggle('is-on', l.querySelector('input').checked); }); setError(''); return; }
        if (t.matches('[data-upload]')) { addFiles(t.files); t.value = ''; return; }
        if (t.type === 'checkbox') d[t.getAttribute('data-k')] = t.checked;
      });

      root.addEventListener('input', function (e) {
        var t = e.target, d = state.d, k = t.getAttribute('data-k');
        if (k == null) return;
        if (t.hasAttribute('data-row')) {
          var r = d.rows[+t.getAttribute('data-row')];
          if (k === 'name') { r.name = t.value; var pn = root.querySelector('[data-pickname="' + t.getAttribute('data-row') + '"]'); if (pn) pn.textContent = t.value || '후보 ' + LETTERS[+t.getAttribute('data-row')]; showSuggest(t); }
          else r.values[+k] = t.value;
          var tot = root.querySelector('[data-total="' + t.getAttribute('data-row') + '"]'); if (tot) tot.textContent = total(r);
        } else if (t.type !== 'checkbox') {
          d[k] = t.value;
          if (k === 'reason') root.querySelector('[data-count]').textContent = t.value.trim().length + ' / 400';
        }
        if (state.error) setError('');
      });

      root.addEventListener('submit', function (e) {
        e.preventDefault();
        if (state.sending) return;
        var d = state.d, c = CASES[d.c - 1];
        if (state.step === 1) { state.step = 2; rerender(true); return; }
        if (state.step === 2) {
          if (d.rows.some(function (r) { return !r.name.trim(); }) || new Set(d.rows.map(function (r) { return compact(r.name); })).size < 3) return setError('서로 다른 단지 세 곳의 이름을 적어 주세요.');
          for (var i = 0; i < 3; i++) for (var k = 0; k < c.fields.length; k++) {
            var v = d.rows[i].values[k];
            if (!/^\d{1,8}(\.\d{1,2})?$/.test(v)) return setError('후보 ' + LETTERS[i] + '의 ' + c.fields[k] + ' 값을 숫자로 입력해 주세요.');
            if (c.fields[k] === '평형' && (+v < 30 || +v >= 40)) return setError('30평대(30~39평) 평형을 입력해 주세요.');
          }
          if (d.pick === -1) return setError('추천할 단지 한 곳을 골라 주세요.');
          if (!state.files.length) return setError('비교 화면 캡처를 한 장 이상 첨부해 주세요.');
          state.step = 3; state.error = ''; rerender(true); return;
        }
        var len = d.reason.trim().length;
        if (len < 200 || len > 400) return setError('추천 이유를 200~400자로 작성해 주세요. (지금 ' + len + '자)');
        if (!d.nickname.trim()) return setError('닉네임을 입력해 주세요.');
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) return setError('이메일 주소를 확인해 주세요.');
        if (!d.consent) return setError('응모 정보 수집 및 이용에 동의해 주세요.');
        var done = BP.store.get('challengeSent', {});
        if (!state.test && done[d.c + '|' + d.email.trim().toLowerCase()]) return setError('이 이메일로 CASE ' + d.c + '에 이미 응모했어요. CASE별로 한 번씩 응모할 수 있어요.');
        state.sending = true; state.error = ''; rerender(false);
        send().catch(function () {
          state.sending = false; rerender(false);
          setError('보내지 못했어요. 인터넷 연결과 첨부 이미지를 확인한 뒤 다시 시도해 주세요.');
        });
      });

      function fill(opt) {
        var list = opt.closest('.ch-sugg'), input = list.parentNode.querySelector('input');
        input.value = opt.getAttribute('data-v');
        input.dispatchEvent(new Event('input', { bubbles: true }));
        hideSuggest(root); input.focus();
      }
      root.addEventListener('keydown', function (e) {
        var input = e.target.closest && e.target.closest('.ch-suggest input'); if (!input) return;
        var list = document.getElementById(input.getAttribute('aria-controls'));
        if (list.hidden) return;
        var items = list.querySelectorAll('li'), cur = list.querySelector('.is-active'), i = Array.prototype.indexOf.call(items, cur);
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          i = e.key === 'ArrowDown' ? Math.min(items.length - 1, i + 1) : Math.max(0, i - 1);
          if (cur) cur.classList.remove('is-active');
          items[i].classList.add('is-active'); items[i].scrollIntoView({ block: 'nearest' });
          input.setAttribute('aria-activedescendant', items[i].id);
        } else if (e.key === 'Enter' && cur) { e.preventDefault(); fill(cur); }
        else if (e.key === 'Escape') { hideSuggest(root); }
      });
      root.addEventListener('focusout', function (e) {
        if (e.target.closest && e.target.closest('.ch-suggest')) setTimeout(function () { if (!root.contains(document.activeElement) || !document.activeElement.closest('.ch-suggest')) hideSuggest(root); }, 150);
      });

      function addFiles(list) {
        var chosen = state.files.concat(Array.prototype.slice.call(list || []));
        var bad = chosen.some(function (f) { return !f.size || f.size > 10 * 1024 * 1024 || ['image/png', 'image/jpeg', 'image/webp'].indexOf(f.type) < 0; });
        if (chosen.length > MAX_FILES || bad) { setError('장당 10MB 이하의 PNG, JPG, WebP 이미지를 최대 3장까지 올려 주세요.'); return; }
        state.files = chosen; state.error = ''; rerender(false);
      }
    },
    _rerender: function (root, scroll) {
      var page = BP.pages.challenge, y = window.scrollY;
      var fresh = document.createElement('div');
      fresh.className = root.className;
      fresh.innerHTML = page.render({ query: BP.parseHash().query || {} });
      root.replaceWith(fresh);
      page.mount(fresh);
      if (scroll) { var p = fresh.querySelector('.ch-panel'); window.scrollTo(0, state.step === 1 ? 0 : (p ? p.getBoundingClientRect().top + window.scrollY - 16 : 0)); }
      else window.scrollTo(0, y);
    }
  });

  /* ---------- sending: shrink screenshots, then a normal form POST to FormSubmit (needed for attachments) ---------- */
  function shrink(file) {
    return new Promise(function (resolve) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var max = 1600, s = Math.min(1, max / Math.max(img.width, img.height));
        var cv = document.createElement('canvas');
        cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
        var g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        cv.toBlob(function (b) {
          resolve(b && b.size < file.size ? new File([b], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : file);
        }, 'image/jpeg', 0.82);
      };
      img.onerror = function () { URL.revokeObjectURL(url); resolve(file); };
      img.src = url;
    });
  }

  function send() {
    var d = state.d, c = CASES[d.c - 1], to = BP.config.formSubmitEmail;
    if (!to || typeof DataTransfer === 'undefined') return Promise.reject(new Error('unsupported'));
    return Promise.all(state.files.map(shrink)).then(function (files) {
      var size = files.reduce(function (s, f) { return s + f.size; }, 0);
      if (size > 9 * 1024 * 1024) throw new Error('too big');
      var no = Math.random().toString(36).slice(2, 10).toUpperCase();
      var pick = d.rows[d.pick];
      var form = document.createElement('form');
      form.method = 'POST'; form.enctype = 'multipart/form-data'; form.hidden = true;
      form.action = 'https://formsubmit.co/' + encodeURIComponent(to);
      var add = function (name, value) { var i = document.createElement('input'); i.type = 'hidden'; i.name = name; i.value = value; form.appendChild(i); };
      add('_subject', (state.test ? '[테스트] ' : '') + '[비교파트 챌린지] CASE ' + d.c + ' · ' + d.nickname.trim() + ' · ' + pick.name.trim());
      add('_template', 'table');
      add('_captcha', 'false');
      add('_next', BP.config.siteUrl + 'challenge?sent=1');
      add('접수 번호', no);
      add('CASE', 'CASE ' + d.c + ' ' + c.name + ' (' + c.who + ')');
      d.rows.forEach(function (r, i) {
        add('후보 ' + LETTERS[i], r.name.trim() + ' — ' + r.values.map(function (v, k) { return c.fields[k] + ' ' + (c.units[k] === '원' ? won(v) : v) + c.units[k]; }).join(', ') + (d.c === 2 ? ' / 주간 왕복 ' + won(weekly(r.values)) + '분' : ''));
      });
      add('최종 추천', LETTERS[d.pick] + ' ' + pick.name.trim());
      add('추천 글', d.reason.trim());
      add('닉네임', d.nickname.trim());
      add('email', d.email.trim());
      add('수상 시 공개 동의', d.publicity ? '동의' : '미동의');
      add('정보 수집 동의', '동의');
      add('제출 시각', new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' }) + ' KST');
      if (state.test) add('구분', '테스트');
      files.forEach(function (f, i) {
        var input = document.createElement('input'); input.type = 'file'; input.name = 'attachment' + (i + 1);
        var dt = new DataTransfer(); dt.items.add(f); input.files = dt.files; form.appendChild(input);
      });
      try {
        sessionStorage.setItem('bp.challenge.sent', JSON.stringify({ c: d.c, apt: pick.name.trim(), no: no, test: state.test }));
        if (!state.test) { var done = BP.store.get('challengeSent', {}); done[d.c + '|' + d.email.trim().toLowerCase()] = no; BP.store.set('challengeSent', done); }
      } catch (e) {}
      document.body.appendChild(form);
      form.submit();
    });
  }
})();
