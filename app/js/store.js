/* store.js — settings, bookmarks, last position and the activity log.
   Everything lives in localStorage on the device; nothing is ever sent. */
(function (root) {
  'use strict';

  var PREFIX = 'mushaf.muyassar.v3.';
  var memory = {};

  function read(key) {
    try {
      if (root.localStorage) {
        var v = root.localStorage.getItem(PREFIX + key);
        if (v !== null) return v;
      }
    } catch (e) { /* storage blocked: fall through to memory */ }
    return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : null;
  }
  function write(key, value) {
    memory[key] = value;
    try {
      if (root.localStorage) root.localStorage.setItem(PREFIX + key, value);
    } catch (e) { /* keep the in-memory copy */ }
  }
  function remove(key) {
    delete memory[key];
    try {
      if (root.localStorage) root.localStorage.removeItem(PREFIX + key);
    } catch (e) { /* ignore */ }
  }
  function readJSON(key, fallback) {
    var raw = read(key);
    if (!raw) return fallback;
    try { return JSON.parse(raw); } catch (e) { return fallback; }
  }

  var DEFAULTS = {
    lang: 'ar',
    theme: 'light',
    font: 'kfgqpc',
    size: 36,
    lineHeight: 2.2,
    tashkeel: true,
    tajweed: true,
    pageDividers: true
  };

  function settings() {
    var saved = readJSON('settings', {}) || {};
    var out = {};
    Object.keys(DEFAULTS).forEach(function (k) {
      out[k] = Object.prototype.hasOwnProperty.call(saved, k) ? saved[k] : DEFAULTS[k];
    });
    return out;
  }
  function saveSettings(patch) {
    var next = settings();
    Object.keys(patch || {}).forEach(function (k) { next[k] = patch[k]; });
    write('settings', JSON.stringify(next));
    return next;
  }
  function resetSettings() {
    remove('settings');
    return settings();
  }

  function bookmarks() {
    var list = readJSON('bookmarks', []);
    return Array.isArray(list) ? list : [];
  }
  function isBookmarked(s, a) {
    return bookmarks().some(function (b) { return b.s === s && b.a === a; });
  }
  function toggleBookmark(s, a, label) {
    var list = bookmarks();
    var i = -1;
    for (var k = 0; k < list.length; k++) if (list[k].s === s && list[k].a === a) { i = k; break; }
    var added;
    if (i === -1) {
      list.push({ s: s, a: a, label: label || '', ts: new Date().toISOString() });
      added = true;
    } else {
      list.splice(i, 1);
      added = false;
    }
    write('bookmarks', JSON.stringify(list));
    return added;
  }
  function removeBookmark(s, a) {
    var list = bookmarks().filter(function (b) { return !(b.s === s && b.a === a); });
    write('bookmarks', JSON.stringify(list));
    return list;
  }

  function lastPosition() {
    return readJSON('last', null);
  }
  function setLastPosition(pos) {
    write('last', JSON.stringify(pos));
  }

  var LOG_LIMIT = 400;
  function log(type, data) {
    var list = readJSON('log', []);
    if (!Array.isArray(list)) list = [];
    list.push({ ts: new Date().toISOString(), type: type, data: data || null });
    if (list.length > LOG_LIMIT) list = list.slice(list.length - LOG_LIMIT);
    write('log', JSON.stringify(list));
    return list;
  }
  function logEntries() {
    var list = readJSON('log', []);
    return Array.isArray(list) ? list : [];
  }
  function clearLog() {
    write('log', '[]');
  }

  function exportBookmarks() {
    return JSON.stringify({
      app: 'mushaf-muyassar',
      exportedAt: new Date().toISOString(),
      bookmarks: bookmarks()
    }, null, 2);
  }
  function exportLog() {
    var lines = logEntries().map(function (e) {
      return e.ts + '\t' + e.type + '\t' + (e.data ? JSON.stringify(e.data) : '');
    });
    return lines.join('\n') + (lines.length ? '\n' : '');
  }

  root.MUSHAFStore = {
    DEFAULTS: DEFAULTS,
    settings: settings,
    saveSettings: saveSettings,
    resetSettings: resetSettings,
    bookmarks: bookmarks,
    isBookmarked: isBookmarked,
    toggleBookmark: toggleBookmark,
    removeBookmark: removeBookmark,
    lastPosition: lastPosition,
    setLastPosition: setLastPosition,
    log: log,
    logEntries: logEntries,
    clearLog: clearLog,
    exportBookmarks: exportBookmarks,
    exportLog: exportLog,
    _read: read,
    _write: write
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
