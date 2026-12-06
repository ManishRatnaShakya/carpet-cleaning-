// Character counters for search titles/descriptions, and delete confirmation.
document.querySelectorAll('[data-count]').forEach(function (el) {
  var max = Number(el.dataset.count);
  var out = document.createElement('p');
  out.className = 'help count';
  el.insertAdjacentElement('afterend', out);
  var set = function () {
    var n = el.value.length;
    out.textContent = n + ' of ' + max + ' characters' + (n > max ? '. Google will cut this off.' : '');
    out.classList.toggle('over', n > max);
  };
  el.addEventListener('input', set);
  set();
});
document.querySelectorAll('[data-confirm]').forEach(function (b) {
  b.addEventListener('click', function (e) { if (!confirm(b.dataset.confirm)) e.preventDefault(); });
});
