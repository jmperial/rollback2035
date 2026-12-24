/* The letters the hero's name may be made of (the grid of the name entry, five to a group), and the check of a name. */
(function (G) {
  'use strict';
  const P = G.Names = {};
  P.HIRA = ['あいうえお', 'かきくけこ', 'さしすせそ', 'たちつてと', 'なにぬねの', 'はひふへほ', 'まみむめも', 'やゆよわん', 'らりるれろ', 'がぎぐげご', 'ざじずぜぞ', 'だぢづでど', 'ばびぶべぼ', 'ぱぴぷぺぽ', 'ぁぃぅぇぉ', 'っゃゅょー'];
  P.KATA = ['アイウエオ', 'カキクケコ', 'サシスセソ', 'タチツテト', 'ナニヌネノ', 'ハヒフヘホ', 'マミムメモ', 'ヤユヨワン', 'ラリルレロ', 'ガギグゲゴ', 'ザジズゼゾ', 'ダヂヅデド', 'バビブベボ', 'パピプペポ', 'ァィゥェォ', 'ッャュョー'];
  const NAMECH = P.HIRA.join('') + P.KATA.join('');
  P.validName = n => typeof n === 'string' && [...n].length >= 1 && [...n].length <= 6 && [...n].every(c => NAMECH.includes(c));
})(globalThis.G = globalThis.G || {});
