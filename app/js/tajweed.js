/* tajweed.js — the rule table for the colour coding.
   Codes, colours and descriptions follow the published tajweed guide of the
   quran-tajweed edition (Islamic Network / Al Quran Cloud). */
(function (root) {
  'use strict';
  var RULES = {
    h: { cls: 'ham-wasl', color: '#AAAAAA', ar: 'همزة الوصل', en: 'Hamzat ul Wasl' },
    s: { cls: 'silent', color: '#AAAAAA', ar: 'حرف ساكن لا يُنطق', en: 'Silent' },
    l: { cls: 'laam-shamsiyah', color: '#AAAAAA', ar: 'لام شمسية', en: 'Lam Shamsiyyah' },
    n: { cls: 'madda-normal', color: '#537FFF', ar: 'مد طبيعي (حركتان)', en: 'Normal prolongation (2 counts)' },
    p: { cls: 'madda-permissible', color: '#4050FF', ar: 'مد جائز (٢ أو ٤ أو ٦)', en: 'Permissible prolongation (2, 4 or 6)' },
    m: { cls: 'madda-necessary', color: '#000EBC', ar: 'مد لازم (٦ حركات)', en: 'Necessary prolongation (6 counts)' },
    q: { cls: 'qalaqah', color: '#DD0008', ar: 'قلقلة', en: 'Qalqalah' },
    o: { cls: 'madda-obligatory', color: '#2144C1', ar: 'مد واجب (٤–٥ حركات)', en: 'Obligatory prolongation (4-5)' },
    c: { cls: 'ikhafa-shafawi', color: '#D500B7', ar: 'إخفاء شفوي (بالميم)', en: "Ikhafa' Shafawi (with meem)" },
    f: { cls: 'ikhafa', color: '#9400A8', ar: 'إخفاء', en: "Ikhafa'" },
    w: { cls: 'idgham-shafawi', color: '#58B800', ar: 'إدغام شفوي (بالميم)', en: 'Idgham Shafawi (with meem)' },
    i: { cls: 'iqlab', color: '#26BFFD', ar: 'إقلاب', en: 'Iqlab' },
    a: { cls: 'idgham-ghunnah', color: '#169777', ar: 'إدغام بغنة', en: 'Idgham with ghunnah' },
    u: { cls: 'idgham-no-ghunnah', color: '#169200', ar: 'إدغام بغير غنة', en: 'Idgham without ghunnah' },
    d: { cls: 'idgham-mutajanisayn', color: '#A1A1A1', ar: 'إدغام متجانسين', en: 'Idgham Mutajanisayn' },
    b: { cls: 'idgham-mutaqaribayn', color: '#A1A1A1', ar: 'إدغام متقاربين', en: 'Idgham Mutaqaribayn' },
    g: { cls: 'ghunnah', color: '#FF7E1E', ar: 'غنة (حركتان)', en: 'Ghunnah (2 counts)' }
  };
  // Order shown in the legend: silent marks first, then madd, then the rest.
  var ORDER = ['h', 's', 'l', 'n', 'p', 'o', 'm', 'q', 'g', 'f', 'c', 'i', 'w', 'a', 'u', 'd', 'b'];
  root.MUSHAFTajweed = { rules: RULES, order: ORDER };
})(typeof globalThis !== 'undefined' ? globalThis : this);
