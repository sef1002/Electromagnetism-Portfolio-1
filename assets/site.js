/* Footer year and the "try it" buttons that set controls on the figure pages. */
(function () {
  var y = document.getElementById('yr'); if (y) y.textContent = new Date().getFullYear();
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.try'); if (!b) return;
    try {
      var r = b.dataset.set && JSON.parse(b.dataset.set);
      if (r) Object.keys(r).forEach(function (id) {
        var el = document.getElementById(id); if (!el) return;
        var v = r[id];
        el.value = v; el.dispatchEvent(new Event('input', { bubbles: true }));
      });
      var s = b.dataset.seg && JSON.parse(b.dataset.seg);
      if (s) Object.keys(s).forEach(function (name) {
        var el = document.querySelector('input[name="' + name + '"][value="' + s[name] + '"]');
        if (el) { el.checked = true; el.dispatchEvent(new Event('change', { bubbles: true })); }
      });
    } catch (err) { /* ignore */ }
  });
})();
