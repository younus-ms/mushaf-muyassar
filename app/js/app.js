/* app.js — wires the reader together: routing, navigation, search, settings. */
(function () {
  'use strict';
  var D = window.MUSHAFData;
  var S = window.MUSHAFStore;
  var R = window.MUSHAFRender;
  var T = window.MUSHAFText;
  var I = window.MUSHAFI18n;

  var state = {
    settings: S.settings(),
    lang: 'ar',
    meta: null,
    surah: null,      // {n, ayahs}
    surahNum: 0,
    current: null,    // {s, a}
    bookmarks: [],
    searchTokens: [],
    searchSeq: 0,
    saveTimer: 0
  };

  function $(sel) { return document.querySelector(sel); }
  function $all(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }
  function tr(key, vars) { return I.t(state.lang, key, vars); }
  function num(n) { return T.formatNumber(n, state.lang); }

  /* ------------------------------------------------------------------ *
   * theme, language, typography
   * ------------------------------------------------------------------ */
  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.settings.theme);
    var dark = state.settings.theme === 'dark';
    $('#btn-theme').innerHTML = '<svg class="icon"><use href="#i-' + (dark ? 'sun' : 'moon') + '"></use></svg>';
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#10151a' : '#0f5c53');
  }

  function applyTypography() {
    var root = document.documentElement.style;
    root.setProperty('--quran-size', state.settings.size + 'px');
    root.setProperty('--quran-lh', String(state.settings.lineHeight));
    document.documentElement.setAttribute('data-font', state.settings.font);
  }

  function applyLanguage() {
    state.lang = state.settings.lang === 'en' ? 'en' : 'ar';
    var html = document.documentElement;
    html.setAttribute('lang', state.lang);
    html.setAttribute('dir', state.lang === 'en' ? 'ltr' : 'rtl');
    $all('[data-i18n]').forEach(function (el) { el.textContent = tr(el.getAttribute('data-i18n')); });
    $all('[data-i18n-aria]').forEach(function (el) { el.setAttribute('aria-label', tr(el.getAttribute('data-i18n-aria'))); });
    $all('[data-i18n-placeholder]').forEach(function (el) { el.setAttribute('placeholder', tr(el.getAttribute('data-i18n-placeholder'))); });
    $('#appbar-title').textContent = tr('app.title');
    var about = $('#about');
    if (about) about.textContent = tr('about.text', { version: D.version() || '3.0.0' });
    buildSurahList();
    buildJuzList();
    buildPageList();
    buildBookmarks();
    syncSettingControls();
  }

  /* ------------------------------------------------------------------ *
   * small UI helpers
   * ------------------------------------------------------------------ */
  var toastTimer = 0;
  function toast(message) {
    var el = $('#toast');
    el.textContent = message;
    el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-on'); }, 2200);
  }

  function bookmarkKeys() {
    return state.bookmarks.map(function (b) { return b.s + ':' + b.a; });
  }

  function download(filename, text, mime) {
    var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }

  /* ------------------------------------------------------------------ *
   * reader
   * ------------------------------------------------------------------ */
  function readerOptions() {
    return {
      lang: state.lang,
      tashkeel: !!state.settings.tashkeel,
      tajweed: !!state.settings.tajweed,
      bookmarks: bookmarkKeys(),
      basmala: state.meta ? state.meta.basmala : ''
    };
  }

  function renderSurah(n, targetAyah) {
    return D.loadSurah(n).then(function (surah) {
      var meta = D.surahMeta(n);
      var opts = readerOptions();
      var html = R.surahHeaderHtml(meta, surah, opts);
      var lastPage = 0;
      for (var i = 0; i < surah.ayahs.length; i++) {
        var row = surah.ayahs[i];
        if (state.settings.pageDividers && i > 0 && row[0] !== lastPage) {
          html += R.pageBreakHtml(row[0], state.lang);
        }
        lastPage = row[0];
        html += R.ayahHtml(n, i + 1, row, opts);
      }
      var reader = $('#reader');
      reader.innerHTML = html;
      reader.classList.toggle('no-tajweed', !state.settings.tajweed);
      state.surah = surah;
      state.surahNum = n;
      state.current = { s: n, a: targetAyah || 1 };
      $('#appbar-sub').textContent = meta.name + ' · ' + num(meta.count) + ' ' + tr('label.ayahs');
      document.title = tr('app.title') + ' — ' + (state.lang === 'en' ? meta.en : meta.name);
      renderEnd(meta);
      updateBottombar();
      markCurrent(n, targetAyah || 1, true);
      observeAyahs();
      queueSavePosition();
      return surah;
    });
  }

  function renderEnd(meta) {
    var end = $('#reader-end');
    var next = meta.n < 114 ? D.surahMeta(meta.n + 1) : null;
    var html = '<p class="empty">' + T.escapeHtml(tr('end.ofSurah', { surah: state.lang === 'en' ? meta.en : meta.name })) + '</p>';
    if (next) {
      html += '<button class="btn btn--primary" type="button" data-goto="' + next.n + '">' +
        T.escapeHtml(tr('end.next', { surah: state.lang === 'en' ? next.en : next.name })) + '</button>';
    }
    end.innerHTML = html;
    end.hidden = false;
  }

  /** Centres an ayah once the web font has settled (positions move until then). */
  function scrollToAyah(el) {
    var place = function () {
      var rect = el.getBoundingClientRect();
      var offset = Math.max(70, (window.innerHeight - rect.height) / 2);
      var top = rect.top + window.scrollY - offset;
      window.scrollTo(0, Math.max(0, top));
    };
    var run = function () { requestAnimationFrame(place); };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(run).catch(run);
    else run();
  }

  function markCurrent(s, a, scroll) {
    $all('.ayah.is-target').forEach(function (el) { el.classList.remove('is-target'); });
    var el = document.getElementById('a-' + s + '-' + a);
    if (!el) return;
    el.classList.add('is-target');
    if (scroll) scrollToAyah(el);
    setTimeout(function () { el.classList.remove('is-target'); }, 3200);
  }

  function updateBottombar() {
    var cur = state.current;
    if (!cur) return;
    var place = D.ayahPlace(cur.s, cur.a);
    var meta = D.surahMeta(cur.s);
    $('#pos-page').textContent = place ? tr('label.page') + ' ' + num(place.page) : '';
    $('#pos-juz').textContent = place ? tr('label.juz') + ' ' + num(place.juz) : '';
    var prev = cur.s > 1 ? D.surahMeta(cur.s - 1) : null;
    var next = cur.s < 114 ? D.surahMeta(cur.s + 1) : null;
    $('#prev-label').textContent = prev ? (state.lang === 'en' ? prev.en : prev.name) : tr('label.surah') + ' 1';
    $('#next-label').textContent = next ? (state.lang === 'en' ? next.en : next.name) : tr('label.surah') + ' 114';
    $('#btn-prev').disabled = !prev;
    $('#btn-next').disabled = !next;
    if (meta) {
      $('#appbar-sub').textContent = meta.name + ' · ' + num(meta.count) + ' ' + tr('label.ayahs');
    }
  }

  var observer = null;
  function observeAyahs() {
    if (observer) observer.disconnect();
    if (!('IntersectionObserver' in window)) return;
    observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        var s = +el.getAttribute('data-s');
        var a = +el.getAttribute('data-a');
        if (!state.current || state.current.s !== s || state.current.a !== a) {
          state.current = { s: s, a: a };
          updateBottombar();
          queueSavePosition();
        }
      });
    }, { rootMargin: '-45% 0px -45% 0px', threshold: 0 });
    $all('.ayah').forEach(function (el) { observer.observe(el); });
  }

  function queueSavePosition() {
    clearTimeout(state.saveTimer);
    state.saveTimer = setTimeout(function () {
      var cur = state.current;
      if (!cur) return;
      var place = D.ayahPlace(cur.s, cur.a);
      S.setLastPosition({ s: cur.s, a: cur.a, page: place ? place.page : null, juz: place ? place.juz : null, ts: new Date().toISOString() });
    }, 900);
  }

  /* ------------------------------------------------------------------ *
   * routing
   * ------------------------------------------------------------------ */
  function parseHash() {
    var h = (location.hash || '').replace(/^#\/?/, '');
    var parts = h.split('/').filter(Boolean);
    if (!parts.length) return null;
    if (parts[0] === 's' && parts[1]) return { kind: 'surah', s: +parts[1], a: parts[2] ? +parts[2] : 0 };
    if (parts[0] === 'p' && parts[1]) return { kind: 'page', page: +parts[1] };
    if (parts[0] === 'j' && parts[1]) return { kind: 'juz', juz: +parts[1] };
    return null;
  }

  function goSurah(s, a) {
    var hash = '#/s/' + s + (a ? '/' + a : '');
    if (location.hash === hash) applyRoute();
    else location.hash = hash;
  }

  function applyRoute() {
    var route = parseHash();
    var target;
    if (!route) {
      var last = S.lastPosition();
      target = last ? { s: last.s, a: last.a } : { s: 1, a: 1 };
    } else if (route.kind === 'page') {
      target = D.pageFirstAyah(route.page) || { s: 1, a: 1 };
    } else if (route.kind === 'juz') {
      target = D.juzFirstAyah(route.juz) || { s: 1, a: 1 };
    } else {
      target = { s: Math.min(114, Math.max(1, route.s)), a: Math.max(0, route.a || 0) };
    }
    return renderSurah(target.s, target.a).then(function () {
      closeDrawer();
      closeSearch();
      S.log('open', { s: target.s, a: target.a || 1 });
    }).catch(function (err) {
      $('#reader').innerHTML = '<p class="empty">' + T.escapeHtml(err.message) + '</p>';
    });
  }

  function rerenderPreservingPosition() {
    var cur = state.current;
    if (!cur || !state.surahNum) return;
    var y = window.scrollY;
    renderSurah(state.surahNum, 0).then(function () {
      window.scrollTo(0, y);
      updateBottombar();
    });
  }

  /* ------------------------------------------------------------------ *
   * drawer + lists
   * ------------------------------------------------------------------ */
  function openDrawer(tab) {
    if (tab) selectTab(tab);
    $('#drawer').classList.add('is-open');
    $('#drawer').setAttribute('aria-hidden', 'false');
    $('#scrim').hidden = false;
    requestAnimationFrame(function () { $('#scrim').classList.add('is-on'); });
    var active = document.querySelector('.tab.is-active');
    if (active) active.focus();
  }
  function closeDrawer() {
    $('#drawer').classList.remove('is-open');
    $('#drawer').setAttribute('aria-hidden', 'true');
    $('#scrim').classList.remove('is-on');
    $('#scrim').hidden = true;
  }
  function selectTab(name) {
    $all('.tab').forEach(function (b) { b.classList.toggle('is-active', b.getAttribute('data-tab') === name); });
    ['surahs', 'juz', 'pages', 'bookmarks'].forEach(function (k) {
      var panel = document.getElementById('panel-' + k);
      if (panel) panel.hidden = k !== name;
    });
    if (name === 'bookmarks') buildBookmarks();
  }

  function buildSurahList() {
    if (!state.meta) return;
    var list = $('#surah-list');
    list.innerHTML = state.meta.surahs.map(function (m) {
      var name = state.lang === 'en' ? m.en : m.name;
      var sub = state.lang === 'en' ? m.enMeaning : m.namePlain;
      return '<li><button type="button" data-surah="' + m.n + '">' +
        '<span class="list__num">' + num(m.n) + '</span>' +
        '<span class="list__name">' + T.escapeHtml(name) + '<span class="list__sub">' + T.escapeHtml(sub) + '</span></span>' +
        '<span class="list__meta">' + num(m.count) + '</span></button></li>';
    }).join('');
  }

  function buildJuzList() {
    if (!state.meta) return;
    var out = '';
    for (var j = 1; j <= 30; j++) {
      var ref = state.meta.juz[j - 1];
      var label = ref ? D.surahMeta(ref[0]).name + ' ' + num(ref[1]) : '';
      out += '<li><button type="button" data-juz="' + j + '" title="' + T.escapeHtml(label) + '">' + num(j) + '</button></li>';
    }
    $('#juz-list').innerHTML = out;
  }

  function buildPageList() {
    if (!state.meta) return;
    var out = '';
    for (var p = 1; p <= 604; p++) {
      var ref = state.meta.pages[p - 1];
      var label = ref ? D.surahMeta(ref[0]).name + ' ' + num(ref[1]) : '';
      out += '<li><button type="button" data-page="' + p + '" title="' + T.escapeHtml(label) + '">' + num(p) + '</button></li>';
    }
    $('#page-list').innerHTML = out;
  }

  function buildBookmarks() {
    var list = $('#bookmark-list');
    state.bookmarks = S.bookmarks();
    $('#bookmarks-empty').hidden = state.bookmarks.length > 0;
    list.innerHTML = state.bookmarks.map(function (b) {
      var meta = D.surahMeta(b.s);
      if (!meta) return '';
      var surahName = state.lang === 'en' ? meta.en : meta.name;
      return '<li><button type="button" data-surah="' + b.s + '" data-ayah="' + b.a + '">' +
        '<span class="list__num">' + num(b.a) + '</span>' +
        '<span class="list__name">' + T.escapeHtml(surahName) + '<span class="list__sub">' + tr('label.ayah') + ' ' + num(b.a) + '</span></span></button></li>';
    }).join('');
  }

  /* ------------------------------------------------------------------ *
   * search
   * ------------------------------------------------------------------ */
  function openSearch() {
    $('#search-panel').hidden = false;
    $('#search-input').focus();
    $('#search-input').select();
  }
  function closeSearch() {
    if ($('#search-panel').hidden) return;
    $('#search-panel').hidden = true;
    $('#search-input').value = '';
    $('#search-results').innerHTML = '';
    $('#search-status').textContent = '';
  }

  function parseQuery(raw) {
    var q = String(raw || '').trim();
    if (!q) return { tokens: [], reference: null };
    var ref = /^(\d{1,3})\s*[:\-.\/]\s*(\d{1,3})$/.exec(q);
    if (ref) {
      var s = +ref[1], a = +ref[2];
      var meta = D.surahMeta(s);
      if (meta && a >= 1 && a <= meta.count) return { tokens: [], reference: { s: s, a: a } };
    }
    var tokens = [];
    var re = /"([^"]+)"|(\S+)/g;
    var m;
    while ((m = re.exec(q))) {
      var piece = (m[1] || m[2] || '').trim();
      if (!piece) continue;
      var norm = T.normalize(piece);
      if (norm.length >= 1) tokens.push(norm);
    }
    return { tokens: tokens, reference: null };
  }

  function runSearch(raw) {
    var parsed = parseQuery(raw);
    var status = $('#search-status');
    var results = $('#search-results');
    var seq = ++state.searchSeq;
    results.innerHTML = '';
    if (parsed.reference) {
      var meta = D.surahMeta(parsed.reference.s);
      status.textContent = '';
      results.innerHTML = '<li><button type="button" data-surah="' + parsed.reference.s + '" data-ayah="' + parsed.reference.a + '">' +
        '<span class="res__ref">' + T.escapeHtml(tr('search.reference', { ref: parsed.reference.s + ':' + parsed.reference.a })) + '</span>' +
        '<span class="res__text">' + T.escapeHtml((state.lang === 'en' ? meta.en : meta.name) + ' — ' + tr('label.ayah') + ' ' + num(parsed.reference.a)) + '</span>' +
        '</button></li>';
      return;
    }
    if (!parsed.tokens.length || (parsed.tokens[0] || '').length < 2) {
      status.textContent = raw.trim() ? tr('search.tooShort') : '';
      return;
    }
    status.textContent = tr('search.searching');
    var tokens = parsed.tokens;
    D.loadSearchIndex().then(function (index) {
      if (seq !== state.searchSeq) return;
      var hits = [];
      for (var i = 0; i < index.length; i++) {
        var text = index[i];
        var ok = true;
        for (var k = 0; k < tokens.length; k++) {
          if (text.indexOf(tokens[k]) === -1) { ok = false; break; }
        }
        if (ok) {
          hits.push(i);
          if (hits.length >= 300) break;
        }
      }
      if (!hits.length) {
        status.textContent = tr('search.noResults');
        return;
      }
      status.textContent = tr('search.results', { count: num(hits.length) }) + (hits.length >= 300 ? '+' : '');
      var shown = hits.slice(0, 60).map(function (idx) { return D.refFromGlobal(idx + 1); });
      var needed = {};
      shown.forEach(function (ref) { needed[ref.s] = true; });
      return Promise.all(Object.keys(needed).map(function (s) { return D.loadSurah(+s); })).then(function () {
        if (seq !== state.searchSeq) return;
        results.innerHTML = shown.map(function (ref) {
          var surah = D.surah(ref.s);
          var meta = D.surahMeta(ref.s);
          var plain = T.stripMarkup(surah.ayahs[ref.a - 1][3]);
          var snippet = R.highlight(plain, tokens);
          if (snippet.length > 700) snippet = snippet.slice(0, 700) + '…';
          return '<li><button type="button" data-surah="' + ref.s + '" data-ayah="' + ref.a + '">' +
            '<span class="res__ref">' + T.escapeHtml((state.lang === 'en' ? meta.en : meta.name) + ' · ' + tr('label.ayah') + ' ' + num(ref.a)) + '</span>' +
            '<span class="res__text">' + snippet + '</span></button></li>';
        }).join('');
      });
    }).catch(function (err) {
      status.textContent = err.message;
    });
  }

  /* ------------------------------------------------------------------ *
   * settings panel
   * ------------------------------------------------------------------ */
  function buildLegend() {
    var order = window.MUSHAFTajweed.order;
    var rules = window.MUSHAFTajweed.rules;
    $('#legend').innerHTML = order.map(function (code) {
      var rule = rules[code];
      return '<li><span class="swatch tw-' + code + '" style="background:currentColor"></span>' +
        '<span>' + T.escapeHtml(state.lang === 'en' ? rule.en : rule.ar) + '</span></li>';
    }).join('');
  }

  function syncSettingControls() {
    function seg(id, value) {
      $all('#' + id + ' button').forEach(function (b) {
        b.classList.toggle('is-active', b.getAttribute('data-value') === value);
      });
    }
    seg('set-language', state.settings.lang);
    seg('set-theme', state.settings.theme);
    seg('set-font', state.settings.font);
    $('#set-size').value = state.settings.size;
    $('#set-size-out').textContent = state.settings.size + 'px';
    $('#set-lh').value = Math.round(state.settings.lineHeight * 10);
    $('#set-lh-out').textContent = state.settings.lineHeight.toFixed(1);
    $('#set-tashkeel').checked = !!state.settings.tashkeel;
    $('#set-tajweed').checked = !!state.settings.tajweed;
    $('#set-pages').checked = !!state.settings.pageDividers;
    buildLegend();
  }

  function updateSetting(patch, options) {
    state.settings = S.saveSettings(patch);
    if (patch.theme) applyTheme();
    applyTypography();
    if (patch.lang) {
      applyLanguage();
      if (state.surahNum) renderSurah(state.surahNum, 0).then(function () { updateBottombar(); });
      syncSettingControls();
      return;
    }
    if (patch.tashkeel !== undefined || patch.tajweed !== undefined || patch.pageDividers !== undefined) {
      if (state.surahNum) {
        if (options && options.keepScroll) rerenderPreservingPosition();
        else renderSurah(state.surahNum, 0);
      }
    }
    syncSettingControls();
    S.log('setting', patch);
  }

  /* ------------------------------------------------------------------ *
   * events
   * ------------------------------------------------------------------ */
  function bindEvents() {
    $('#btn-menu').addEventListener('click', function () { openDrawer('surahs'); });
    $('#drawer-close').addEventListener('click', closeDrawer);
    $('#scrim').addEventListener('click', closeDrawer);
    $('#btn-search').addEventListener('click', openSearch);
    $('#search-close').addEventListener('click', closeSearch);
    $('#btn-bookmark').addEventListener('click', function () { openDrawer('bookmarks'); });
    $('#btn-settings').addEventListener('click', function () {
      syncSettingControls();
      var dlg = $('#settings');
      if (typeof dlg.showModal === 'function') dlg.showModal();
      else dlg.setAttribute('open', '');
      document.body.classList.add('modal-open');
    });
    $('#settings').addEventListener('close', function () { document.body.classList.remove('modal-open'); });
    $('#btn-theme').addEventListener('click', function () {
      updateSetting({ theme: state.settings.theme === 'dark' ? 'light' : 'dark' });
    });

    document.addEventListener('click', function (e) {
      var tab = e.target.closest ? e.target.closest('.tab') : null;
      if (tab) { selectTab(tab.getAttribute('data-tab')); return; }
      var nav = e.target.closest ? e.target.closest('[data-surah]') : null;
      if (nav) {
        var s = +nav.getAttribute('data-surah');
        var a = nav.getAttribute('data-ayah') ? +nav.getAttribute('data-ayah') : 0;
        goSurah(s, a);
        return;
      }
      var juz = e.target.closest ? e.target.closest('[data-juz]') : null;
      if (juz) { location.hash = '#/j/' + juz.getAttribute('data-juz'); return; }
      var page = e.target.closest ? e.target.closest('[data-page]') : null;
      if (page) { location.hash = '#/p/' + page.getAttribute('data-page'); return; }
      var goto = e.target.closest ? e.target.closest('[data-goto]') : null;
      if (goto) { goSurah(+goto.getAttribute('data-goto'), 0); return; }
    });

    $('#btn-prev').addEventListener('click', function () { if (state.current) goSurah(Math.max(1, state.current.s - 1), 0); });
    $('#btn-next').addEventListener('click', function () { if (state.current) goSurah(Math.min(114, state.current.s + 1), 0); });

    $('#surah-filter').addEventListener('input', function (e) {
      var q = T.normalize(e.target.value);
      $all('#surah-list li').forEach(function (li) {
        var btn = li.querySelector('button');
        var meta = D.surahMeta(+btn.getAttribute('data-surah'));
        var hay = T.normalize(meta.name + ' ' + meta.namePlain + ' ' + meta.en + ' ' + meta.enMeaning + ' ' + meta.n);
        li.hidden = q ? hay.indexOf(q) === -1 : false;
      });
    });

    var searchTimer = 0;
    $('#search-input').addEventListener('input', function (e) {
      var value = e.target.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () { runSearch(value); }, 220);
    });
    $('#search-input').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { clearTimeout(searchTimer); runSearch(e.target.value); }
    });

    $('#reader').addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('button[data-act]') : null;
      if (!btn) {
        // tapping an ayah (touch screens) reveals its bookmark and copy buttons
        var host = e.target.closest ? e.target.closest('.ayah') : null;
        $all('.ayah.is-active').forEach(function (el) { if (el !== host) el.classList.remove('is-active'); });
        if (host) host.classList.add('is-active');
        return;
      }
      var host = btn.closest('.ayah');
      var s = +host.getAttribute('data-s');
      var a = +host.getAttribute('data-a');
      var act = btn.getAttribute('data-act');
      var surah = D.surah(s);
      var plain = surah ? T.stripMarkup(surah.ayahs[a - 1][3]) : '';
      var meta = D.surahMeta(s);
      if (act === 'bookmark') {
        var added = S.toggleBookmark(s, a, (meta ? meta.name : '') + ' ' + a);
        state.bookmarks = S.bookmarks();
        btn.classList.toggle('is-on', added);
        btn.setAttribute('title', tr(added ? 'action.bookmarkRemove' : 'action.bookmarkAdd'));
        toast(tr(added ? 'bookmarks.added' : 'bookmarks.removed'));
        buildBookmarks();
        S.log(added ? 'bookmark.add' : 'bookmark.remove', { s: s, a: a });
      } else if (act === 'copy') {
        copyText(plain).then(function (ok) {
          toast(tr(ok ? 'action.copied' : 'action.copyFailed'));
          S.log('copy', { s: s, a: a, ok: ok });
        });
      }
    });

    window.addEventListener('hashchange', applyRoute);

    $('#set-language').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-value]');
      if (b) updateSetting({ lang: b.getAttribute('data-value') });
    });
    $('#set-theme').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-value]');
      if (b) updateSetting({ theme: b.getAttribute('data-value') });
    });
    $('#set-font').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-value]');
      if (b) updateSetting({ font: b.getAttribute('data-value') });
    });
    $('#set-size').addEventListener('input', function (e) {
      updateSetting({ size: +e.target.value });
      $('#set-size-out').textContent = e.target.value + 'px';
    });
    $('#set-lh').addEventListener('input', function (e) {
      updateSetting({ lineHeight: (+e.target.value) / 10 });
      $('#set-lh-out').textContent = ((+e.target.value) / 10).toFixed(1);
    });
    $('#set-tashkeel').addEventListener('change', function (e) {
      updateSetting({ tashkeel: e.target.checked }, { keepScroll: true });
    });
    $('#set-tajweed').addEventListener('change', function (e) {
      updateSetting({ tajweed: e.target.checked }, { keepScroll: true });
    });
    $('#set-pages').addEventListener('change', function (e) {
      updateSetting({ pageDividers: e.target.checked }, { keepScroll: true });
    });

    $('#btn-export-bookmarks').addEventListener('click', function () {
      download('mushaf-bookmarks-' + new Date().toISOString().slice(0, 10) + '.json', S.exportBookmarks(), 'application/json');
      toast(tr('settings.exported'));
      S.log('export.bookmarks', { count: S.bookmarks().length });
    });
    $('#btn-export-log').addEventListener('click', function () {
      download('mushaf-log-' + new Date().toISOString().slice(0, 10) + '.txt', S.exportLog(), 'text/plain');
      toast(tr('settings.exported'));
    });
    $('#btn-reset').addEventListener('click', function () {
      state.settings = S.resetSettings();
      applyTheme();
      applyTypography();
      applyLanguage();
      if (state.surahNum) renderSurah(state.surahNum, 0);
      toast(tr('settings.resetDone'));
    });

    $('#resume-close').addEventListener('click', function () { $('#resume-banner').hidden = true; });
    $('#resume-go').addEventListener('click', function () {
      var last = S.lastPosition();
      if (last) goSurah(last.s, last.a);
      $('#resume-banner').hidden = true;
    });

    document.addEventListener('keydown', function (e) {
      var typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openSearch();
        return;
      }
      if (e.key === '/' && !typing) { e.preventDefault(); openSearch(); return; }
      if (e.key === 'Escape') { closeSearch(); closeDrawer(); return; }
      if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && state.current) {
        var forward = document.documentElement.dir === 'rtl' ? e.key === 'ArrowRight' : e.key === 'ArrowLeft';
        goSurah(Math.min(114, Math.max(1, state.current.s + (forward ? 1 : -1))), 0);
      }
    });
  }

  /* ------------------------------------------------------------------ *
   * boot
   * ------------------------------------------------------------------ */
  /** Optional deep-link overrides: ?theme=dark&lang=en&size=48&q=...&open=settings */
  function applyUrlOverrides() {
    try {
      var params = new URLSearchParams(location.search);
      var patch = {};
      ['theme', 'lang', 'font'].forEach(function (k) {
        var v = params.get(k);
        if (v) patch[k] = v;
      });
      if (params.get('size')) patch.size = Math.max(24, Math.min(72, +params.get('size') || 36));
      ['tashkeel', 'tajweed', 'pageDividers'].forEach(function (k) {
        if (params.has(k)) patch[k] = params.get(k) !== '0' && params.get(k) !== 'false';
      });
      if (Object.keys(patch).length) {
        // in-memory only: a link never rewrites the reader's saved settings
        Object.keys(patch).forEach(function (k) { state.settings[k] = patch[k]; });
      }
    } catch (e) { /* ignore malformed URLs */ }
  }

  function applyUrlPanels() {
    try {
      var params = new URLSearchParams(location.search);
      var open = params.get('open');
      var q = params.get('q');
      if (open === 'settings') $('#btn-settings').click();
      else if (open === 'bookmarks') openDrawer('bookmarks');
      else if (open === 'surahs') openDrawer('surahs');
      else if (open === 'pages') openDrawer('pages');
      else if (open === 'juz') openDrawer('juz');
      if (q) {
        openSearch();
        $('#search-input').value = q;
        runSearch(q);
      }
    } catch (e) { /* ignore */ }
  }

  function boot() {
    applyUrlOverrides();
    applyTheme();
    applyTypography();
    D.loadMeta().then(function (meta) {
      state.meta = meta;
      state.bookmarks = S.bookmarks();
      applyLanguage();
      bindEvents();
      var last = S.lastPosition();
      if (last && (!parseHash())) {
        var metaLast = D.surahMeta(last.s);
        $('#resume-text').textContent = tr('resume.text', {
          surah: metaLast ? (state.lang === 'en' ? metaLast.en : metaLast.name) : last.s,
          ayah: num(last.a)
        });
        $('#resume-banner').hidden = false;
      }
      S.log('boot', { version: meta.version, lang: state.lang });
      return applyRoute().then(applyUrlPanels);
    }).catch(function (err) {
      $('#reader').innerHTML = '<p class="empty">' + T.escapeHtml(err.message) + '</p>';
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  // The reader is fully usable offline. The service worker only adds install-
  // ability and caching when the app is served over http(s).
  if (/^https?:$/.test(location.protocol)) {
    var link = document.createElement('link');
    link.rel = 'manifest';
    link.href = 'manifest.webmanifest';
    document.head.appendChild(link);
  }
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* offline use does not depend on it */ });
    });
  }
})();
