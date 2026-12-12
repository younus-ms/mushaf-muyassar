/* data.js — loads the bundled Quran data (meta, surahs, search index).
   Files are plain scripts, so the reader also works when index.html is opened
   straight from disk without a server. */
(function (root) {
  'use strict';

  var MUSHAF = (root.MUSHAF = root.MUSHAF || {});
  var surahCache = {};
  var metaValue = null;
  var searchValue = null;
  var pending = {};

  MUSHAF.def = function (n, obj) { surahCache[n] = obj; };
  MUSHAF.meta = function (m) { metaValue = m; };
  MUSHAF.searchIndex = function (a) { searchValue = a; };

  function loadScript(src) {
    if (pending[src]) return pending[src];
    pending[src] = new Promise(function (resolve, reject) {
      var el = root.document.createElement('script');
      el.src = src;
      el.async = true;
      el.onload = function () { resolve(); };
      el.onerror = function () {
        delete pending[src];
        reject(new Error('could not load ' + src));
      };
      root.document.head.appendChild(el);
    });
    return pending[src];
  }

  var DATA = {
    base: 'data/',

    loadMeta: function () {
      if (metaValue) return Promise.resolve(metaValue);
      return loadScript(this.base + 'meta.js').then(function () { return metaValue; });
    },

    meta: function () { return metaValue; },

    loadSurah: function (n) {
      if (surahCache[n]) return Promise.resolve(surahCache[n]);
      var file = this.base + 's/' + String(n).padStart(3, '0') + '.js';
      return loadScript(file).then(function () {
        if (!surahCache[n]) throw new Error('surah ' + n + ' did not register');
        return surahCache[n];
      });
    },

    surah: function (n) { return surahCache[n] || null; },

    loadSearchIndex: function () {
      if (searchValue) return Promise.resolve(searchValue);
      return loadScript(this.base + 'search.js').then(function () { return searchValue; });
    },

    searchIndex: function () { return searchValue; },

    /* ---- helpers over the metadata ---- */
    surahMeta: function (n) {
      return metaValue ? metaValue.surahs[n - 1] : null;
    },

    /** 1-based position of an ayah in the whole mushaf. */
    globalIndex: function (s, a) {
      if (!metaValue) return 0;
      var offset = 0;
      for (var i = 0; i < s - 1; i++) offset += metaValue.surahs[i].count;
      return offset + a;
    },

    /** {s, a} from a 1-based mushaf-wide index. */
    refFromGlobal: function (index) {
      if (!metaValue) return null;
      var left = index;
      for (var i = 0; i < metaValue.surahs.length; i++) {
        var c = metaValue.surahs[i].count;
        if (left <= c) return { s: i + 1, a: left };
        left -= c;
      }
      return null;
    },

    pageFirstAyah: function (page) {
      if (!metaValue) return null;
      var ref = metaValue.pages[page - 1];
      return ref ? { s: ref[0], a: ref[1] } : null;
    },

    juzFirstAyah: function (juz) {
      if (!metaValue) return null;
      var ref = metaValue.juz[juz - 1];
      return ref ? { s: ref[0], a: ref[1] } : null;
    },

    /** Page and juz of one ayah, read from the surah file. */
    ayahPlace: function (s, a) {
      var surah = surahCache[s];
      if (!surah || !surah.ayahs[a - 1]) return null;
      var row = surah.ayahs[a - 1];
      return { page: row[0], juz: row[1], sajda: !!(row[2] & 1) };
    },

    version: function () { return metaValue ? metaValue.version : ''; }
  };

  root.MUSHAFData = DATA;
})(typeof globalThis !== 'undefined' ? globalThis : this);
