/*
 * Apps only: get new apartment data from bigyopateu.com without a store update.
 * js/core.js loads the apartment list when a page needs it, then:
 * - BP_LIVE.pick(data): uses the newest data saved from an earlier download, if newer than the data built into the app;
 * - BP_LIVE.refresh(): downloads js/data/live-v3.json from the website (the compact table, expanded by BIGYO_EXPAND
 *   from js/data/apartments.js); if it is newer, saves it and shows it.
 *   (Apps 1.6 read live-v2.json, 1.5 live.json and 1.4 and older apartments.json; those files stay as they are.)
 * - No internet, or anything goes wrong → the app keeps using the data it already has.
 * Only data is downloaded; the app's screens and code always come from the app itself.
 */
(function () {
  if (!/BigyoPateuApp/i.test(navigator.userAgent)) return;
  var KEY = 'bigyo.liveData.v3';
  function ver(d) { return (d && d.generatedAt) || ''; }
  function valid(d) {
    return d && typeof d.generatedAt === 'string' && Object.prototype.toString.call(d.apartments) === '[object Array]' &&
      d.apartments.length > 0 && d.apartments.every(function (a) { return a && a.id && a.name; });
  }
  var expand = function (d) { return d && d.rows && window.BIGYO_EXPAND ? window.BIGYO_EXPAND(d) : d; };
  var refreshed = false;
  try { localStorage.removeItem('bigyo.liveData'); } catch (e) {}   // the 1.6 format: not needed any more
  window.BP_LIVE = {
    pick: function (built) {
      try {
        var saved = expand(JSON.parse(localStorage.getItem(KEY) || 'null'));
        if (valid(saved) && ver(saved) > ver(built)) return saved;
        if (saved) localStorage.removeItem(KEY);   // older than the app's own data: no longer needed
      } catch (e) {}
      return built;
    },
    refresh: function () {
      var site = (window.BIGYO_CONFIG || {}).siteUrl;
      if (refreshed || !site || !window.fetch) return;
      refreshed = true;
      fetch(site + 'js/data/live-v3.json', { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (raw) {
          var d = expand(raw);
          if (!valid(d) || ver(d) <= ver(window.BIGYO_DATA)) return;
          try { localStorage.setItem(KEY, JSON.stringify(raw)); } catch (e) { try { localStorage.removeItem(KEY); } catch (e2) {} }   // too big to keep: downloaded again next time
          if (window.BP && BP.replaceData) BP.replaceData(d);
        })
        .catch(function () {});
    }
  };
})();
