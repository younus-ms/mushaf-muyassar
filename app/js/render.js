/* render.js — turns the bundled data into DOM-ready HTML. */
(function (root) {
  'use strict';
  var T = root.MUSHAFText;
  var RULES = root.MUSHAFTajweed.rules;
  var t = function (lang, key, vars) { return root.MUSHAFI18n.t(lang, key, vars); };

  function esc(s) { return T.escapeHtml(s); }

  function tokensToHtml(tokens, opts) {
    var html = '';
    for (var i = 0; i < tokens.length; i++) {
      var node = tokens[i];
      var inner = node.text !== undefined
        ? esc(opts.tashkeel ? node.text : T.stripTashkeel(node.text))
        : tokensToHtml(node.children, opts);
      if (node.code && RULES[node.code] && opts.tajweed) {
        html += '<span class="tw-' + node.code + '" data-rule="' + node.code + '">' + inner + '</span>';
      } else {
        html += inner;
      }
    }
    return html;
  }

  /** Plain text with <mark> around the words that matched a search. */
  function highlight(plain, queryTokens) {
    if (!queryTokens || !queryTokens.length) return esc(plain);
    var n = T.normalizeWithMap(plain);
    var marks = [];
    queryTokens.forEach(function (token) {
      if (!token) return;
      var from = 0;
      var guard = 0;
      while (guard++ < 12) {
        var at = n.norm.indexOf(token, from);
        if (at === -1) break;
        var startPlain = n.map[at];
        var endPlain = n.map[at + token.length - 1];
        if (startPlain === undefined || endPlain === undefined) break;
        marks.push([startPlain, endPlain + 1]);
        from = at + token.length;
      }
    });
    if (!marks.length) return esc(plain);
    marks.sort(function (a, b) { return a[0] - b[0]; });
    var merged = [];
    marks.forEach(function (m) {
      var last = merged[merged.length - 1];
      if (last && m[0] <= last[1]) last[1] = Math.max(last[1], m[1]);
      else merged.push([m[0], m[1]]);
    });
    var out = '';
    var cursor = 0;
    merged.forEach(function (m) {
      out += esc(plain.slice(cursor, m[0]));
      out += '<mark>' + esc(plain.slice(m[0], m[1])) + '</mark>';
      cursor = m[1];
    });
    out += esc(plain.slice(cursor));
    return out;
  }

  function surahHeaderHtml(meta, surah, opts) {
    var name = opts.lang === 'en' ? (meta.en + ' — ' + meta.enMeaning) : meta.name;
    var metaLine = [
      t(opts.lang, 'label.ayahs') + ' ' + T.formatNumber(meta.count, opts.lang),
      meta.type === 'makki' ? t(opts.lang, 'label.meccan') : t(opts.lang, 'label.medinan'),
      t(opts.lang, 'label.page') + ' ' + T.formatNumber(meta.startPage, opts.lang)
    ].join(' · ');
    var basmala = '';
    if (surah && opts.basmala && meta.n !== 1 && meta.n !== 9) {
      basmala = '<p class="surah-head__bismillah">' + tokensToHtml(T.parseTajweed(opts.basmala), opts) + '</p>';
    }
    return '<header class="surah-head" id="surah-head">' +
      '<div class="surah-head__frame">' +
      '<h1 class="surah-head__name">' + esc(name) + '</h1>' +
      '<p class="surah-head__meta">' + esc(metaLine) + '</p>' +
      basmala +
      '</div></header>';
  }

  function pageBreakHtml(page, lang) {
    return '<div class="page-break" role="separator"><span>' +
      esc(t(lang, 'pageBreak', { page: T.formatNumber(page, lang) })) + '</span></div>';
  }

  function ayahHtml(surahNum, ayahNum, row, opts) {
    var text = row[3];
    var tokens = T.parseTajweed(text);
    var bookmarked = opts.bookmarks && opts.bookmarks.indexOf(surahNum + ':' + ayahNum) !== -1;
    var label = t(opts.lang, 'label.ayah') + ' ' + T.formatNumber(ayahNum, opts.lang);
    return '<span class="ayah" id="a-' + surahNum + '-' + ayahNum + '" data-s="' + surahNum +
      '" data-a="' + ayahNum + '" data-page="' + row[0] + '" data-juz="' + row[1] + '"' +
      ' aria-label="' + esc(label) + '">' +
      '<span class="ayah__text">' + tokensToHtml(tokens, opts) + '</span>' +
      '<span class="ayah__end" aria-hidden="true">' + T.formatNumber(ayahNum, opts.lang) + '</span>' +
      '<span class="ayah__tools">' +
      '<button type="button" data-act="bookmark" class="' + (bookmarked ? 'is-on' : '') + '"' +
      ' title="' + esc(t(opts.lang, bookmarked ? 'action.bookmarkRemove' : 'action.bookmarkAdd')) + '"' +
      ' aria-label="' + esc(t(opts.lang, bookmarked ? 'action.bookmarkRemove' : 'action.bookmarkAdd')) + '">' +
      '<svg class="icon"><use href="#i-bookmark"></use></svg></button>' +
      '<button type="button" data-act="copy" title="' + esc(t(opts.lang, 'action.copy')) + '"' +
      ' aria-label="' + esc(t(opts.lang, 'action.copy')) + '">' +
      '<svg class="icon"><use href="#i-copy"></use></svg></button>' +
      '</span></span>';
  }

  root.MUSHAFRender = {
    tokensToHtml: tokensToHtml,
    highlight: highlight,
    surahHeaderHtml: surahHeaderHtml,
    pageBreakHtml: pageBreakHtml,
    ayahHtml: ayahHtml
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
