// Small progressive enhancements. The site works without this file.
(function () {
  // mobile menu
  var btn = document.querySelector('[data-menu]');
  var nav = document.getElementById('nav');
  if (btn && nav) {
    btn.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  // before / after sliders
  document.querySelectorAll('[data-ba]').forEach(function (el) {
    var range = el.querySelector('input[type=range]');
    var set = function () { el.style.setProperty('--cut', range.value + '%'); };
    range.addEventListener('input', set);
    set();
  });

  // load the 3D scene once the page is idle, and only where it is used
  var hero = document.querySelector('[data-hero3d]');
  if (hero) {
    var load = function () {
      var s = document.createElement('script');
      s.type = 'module';
      s.src = '/js/hero3d.min.js';
      document.head.appendChild(s);
    };
    if ('requestIdleCallback' in window) requestIdleCallback(load, { timeout: 1500 }); else setTimeout(load, 300);
  }

  // preview chosen booking photos
  var photos = document.querySelector('[data-photos]'), thumbs = document.querySelector('[data-thumbs]');
  if (photos && thumbs) {
    photos.addEventListener('change', function () {
      thumbs.textContent = '';
      Array.prototype.slice.call(photos.files, 0, 6).forEach(function (f, i) {
        var img = document.createElement('img');
        img.alt = 'Selected photo ' + (i + 1);
        img.src = URL.createObjectURL(f);
        thumbs.appendChild(img);
      });
    });
  }

  // record which page a quote request came from
  document.querySelectorAll('input[name=source]').forEach(function (i) { i.value = location.pathname; });
})();
