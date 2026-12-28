/*
 * Apps only: get new apartment data from bigyopateu.com without a store update.
 * - On start, use the newest data saved from an earlier download (if newer than the data built into the app).
 * - After the page loads, download js/data/live-v2.json from the website (the compact table, expanded by BIGYO_EXPAND
 *   from js/data/apartments.js); if it is newer, save it and use it.
 *   Apps 1.5 read live.json (frozen at 9,301 apartments) and 1.4 and older read apartments.json.
 * - No internet, or anything goes wrong → the app keeps using the data it already has.
 * Only data is downloaded; the app's screens and code always come from the app itself.
 */
(function () {
  if (!/BigyoPateuApp/i.test(navigator.userAgent)) return;
  var KEY = 'bigyo.liveData';
  function ver(d) { return (d && d.generatedAt) || ''; }
  function valid(d) {
    return d && typeof d.generatedAt === 'string' && Object.prototype.toString.call(d.apartments) === '[object Array]' &&
      d.apartments.length > 0 && d.apartments.every(function (a) { return a && a.id && a.name; });
  }

  var expand = function (d) { return d && d.rows && window.BIGYO_EXPAND ? window.BIGYO_EXPAND(d) : d; };
  try {
    var saved = expand(JSON.parse(localStorage.getItem(KEY) || 'null'));
    if (valid(saved) && ver(saved) > ver(window.BIGYO_DATA)) window.BIGYO_DATA = saved;
    else if (saved) localStorage.removeItem(KEY);   // older than the app's own data: no longer needed
  } catch (e) {}

  window.addEventListener('load', function () {
    var site = (window.BIGYO_CONFIG || {}).siteUrl;
    if (!site || !window.fetch) return;
    fetch(site + 'js/data/live-v2.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (raw) {
        var d = expand(raw);
        if (!valid(d) || ver(d) <= ver(window.BIGYO_DATA)) return;
        try { localStorage.setItem(KEY, JSON.stringify(raw)); } catch (e) { try { localStorage.removeItem(KEY); } catch (e2) {} }   // too big to keep: downloaded again next time
        if (window.BP && BP.replaceData) BP.replaceData(d);
      })
      .catch(function () {});
  });
})();
