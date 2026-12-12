/* text.js — Arabic text helpers shared by the app, the build and the tests.
   Loaded as a classic script so the reader also works from file://. */
(function (root) {
  'use strict';

  // Quranic marks that carry no letter of their own: harakat, tanween, shadda,
  // sukun, madda, khanjariyyah alef, pause marks, small high letters, tatweel.
  var MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u0653-\u0655\u08D3-\u08FF]/;
  // Zero-width characters that some datasets insert before pause marks.
  var ZERO_WIDTH = /[\u200B-\u200F\u202A-\u202E\uFEFF]/;
  // Letters readers treat as the same letter when searching.
  var ALEF = /[\u0622\u0623\u0625\u0627\u0671\u0672\u0673\u0675]/g;
  // Stand-alone decoration: rub el hizb, sajdah sign, end-of-ayah sign.
  var DECORATION = /[\u06DD\u06DE\u06E9]/g;

  function stripMarkup(str) {
    if (!str) return '';
    return String(str).replace(/\[[a-z]+(?::\d+)?\[/g, '').replace(/\]/g, '');
  }

  function stripTashkeel(str) {
    return stripMarkup(str)
      .replace(new RegExp(MARKS.source, 'g'), '')
      .replace(new RegExp(ZERO_WIDTH.source, 'g'), '')
      .replace(/ {2,}/g, ' ')
      .trim();
  }

  /** Search form: no marks, unified letters, single spaces. */
  function normalize(str) {
    return stripTashkeel(str)
      .replace(ALEF, '\u0627')
      .replace(/\u0649/g, '\u064A')
      .replace(/\u0629/g, '\u0647')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /** normalize() plus an index map back into the plain (markup-free) text. */
  function normalizeWithMap(str) {
    var plain = stripMarkup(str);
    var out = '';
    var map = [];
    var lastWasSpace = false;
    for (var i = 0; i < plain.length; i++) {
      var ch = plain[i];
      if (ZERO_WIDTH.test(ch) || MARKS.test(ch) || DECORATION.test(ch)) {
        ZERO_WIDTH.lastIndex = MARKS.lastIndex = DECORATION.lastIndex = 0;
        continue;
      }
      if (/\s/.test(ch)) {
        if (lastWasSpace || out.length === 0) continue;
        out += ' ';
        map.push(i);
        lastWasSpace = true;
        continue;
      }
      lastWasSpace = false;
      out += ch.replace(ALEF, '\u0627').replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647');
      map.push(i);
    }
    while (out.slice(-1) === ' ') {
      out = out.slice(0, -1);
      map.pop();
    }
    return { norm: out, map: map, plain: plain };
  }

  /**
   * Parses the tajweed markup used by the quran-tajweed edition:
   *   "ٱلْحَمْدُ لِ[h:12[لَّهِ"  ->  [{text:'ٱلْحَمْدُ لِ'}, {code:'h', text:'لَّهِ'}]
   * A few ayahs nest one rule inside another, so the result is a tree.
   */
  function parseTajweed(str) {
    var root = { children: [] };
    var stack = [root];
    var buf = '';
    var i = 0;
    var s = String(str || '');
    function flush() {
      if (buf) {
        stack[stack.length - 1].children.push({ text: buf });
        buf = '';
      }
    }
    while (i < s.length) {
      var ch = s[i];
      if (ch === '[') {
        var m = /^\[([a-z]+)(?::(\d+))?\[/.exec(s.slice(i));
        if (m) {
          flush();
          var node = { code: m[1], children: [] };
          stack[stack.length - 1].children.push(node);
          stack.push(node);
          i += m[0].length;
          continue;
        }
      } else if (ch === ']') {
        flush();
        if (stack.length > 1) stack.pop();
        i++;
        continue;
      }
      buf += ch;
      i++;
    }
    flush();
    return root.children;
  }

  /** Concatenates the letters of a parsed tajweed tree. */
  function plainText(tokens) {
    var out = '';
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i];
      out += t.text !== undefined ? t.text : plainText(t.children);
    }
    return out;
  }

  /**
   * Repairs the few places where the source markup is malformed: a stray "["
   * with no rule code, or a "]" with no open span. Valid spans are untouched.
   */
  function sanitizeMarkup(str) {
    var s = String(str || '');
    var out = '';
    var depth = 0;
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      if (ch === '[') {
        var m = /^\[([a-z]+)(?::(\d+))?\[/.exec(s.slice(i));
        if (m) {
          depth++;
          out += m[0];
          i += m[0].length - 1;
          continue;
        }
        continue;
      }
      if (ch === ']') {
        if (depth > 0) {
          depth--;
          out += ch;
        }
        continue;
      }
      out += ch;
    }
    return out;
  }

  function markupStats(str) {
    var s = String(str || '');
    var open = (s.match(/\[/g) || []).length;
    var close = (s.match(/\]/g) || []).length;
    var codes = {};
    var re = /\[([a-z]+)(?::\d+)?\[/g;
    var m;
    while ((m = re.exec(s))) codes[m[1]] = (codes[m[1]] || 0) + 1;
    return { open: open, close: close, codes: codes };
  }

  var AR_DIGITS = ['\u0660', '\u0661', '\u0662', '\u0663', '\u0664', '\u0665', '\u0666', '\u0667', '\u0668', '\u0669'];
  function toArabicDigits(n) {
    return String(n).replace(/[0-9]/g, function (d) {
      return AR_DIGITS[+d];
    });
  }
  function formatNumber(n, lang) {
    return lang === 'ar' ? toArabicDigits(n) : String(n);
  }

  function escapeHtml(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /** Words in an ayah, ignoring decoration signs that stand alone. */
  function words(str) {
    var t = stripMarkup(str).replace(new RegExp(DECORATION.source, 'g'), ' ').replace(/\s+/g, ' ').trim();
    return t ? t.split(' ') : [];
  }
  function wordCount(str) {
    return words(str).length;
  }

  root.MUSHAFText = {
    stripMarkup: stripMarkup,
    stripTashkeel: stripTashkeel,
    normalize: normalize,
    normalizeWithMap: normalizeWithMap,
    parseTajweed: parseTajweed,
    sanitizeMarkup: sanitizeMarkup,
    plainText: plainText,
    markupStats: markupStats,
    toArabicDigits: toArabicDigits,
    formatNumber: formatNumber,
    escapeHtml: escapeHtml,
    words: words,
    wordCount: wordCount
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
