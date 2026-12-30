// Runs before everything else: the loading bar, and a readable reason on screen
// if loading fails or stalls. Kept to old syntax so it runs anywhere.
(function () {
  var shown = 0;
  var stage = 'Downloading';
  var timer;
  function el(id) { return document.getElementById(id); }
  function note(text) { var n = el('loadNote'); if (n) n.textContent = text; }
  function watch() {
    clearTimeout(timer);
    timer = setTimeout(function () {
      note('Still working at "' + stage + '" (' + shown + '%). If this does not move, send a screenshot of this screen.');
    }, 20000);
  }
  window.__boot = {
    art: {},
    set: function (pct, text) {
      if (!el('loading')) return;
      shown = Math.max(shown, Math.round(pct));
      stage = text;
      el('loadBar').style.width = shown + '%';
      el('loadText').textContent = text + ' ' + shown + '%';
      note('');
      watch();
    },
    fail: function (message) {
      if (!el('loading')) return;
      clearTimeout(timer);
      el('loadText').textContent = 'Could not start at "' + stage + '"';
      note(message);
    },
    done: function () {
      clearTimeout(timer);
      var l = el('loading');
      if (l) l.parentNode.removeChild(l);
    }
  };
  addEventListener('error', function (e) { window.__boot.fail(e.message || 'A file failed to load'); });
  addEventListener('unhandledrejection', function (e) { window.__boot.fail(String((e.reason && e.reason.message) || e.reason)); });
  watch();
})();
