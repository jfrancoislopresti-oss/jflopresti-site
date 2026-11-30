/* Studio Lumen (démo) : menu mobile, apparitions au défilement, formulaire factice */
(function () {
  'use strict';
  var doc = document.documentElement;
  doc.classList.add('js');

  /* Menu mobile */
  var btn = document.querySelector('.menu-btn');
  var nav = document.getElementById('menu');
  var label = btn && btn.querySelector('.menu-btn__label');
  function setMenu(open, restoreFocus) {
    btn.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
    document.body.classList.toggle('menu-open', open);
    // le reste de la page devient inactif tant que le menu est ouvert
    ['contenu'].forEach(function (id) { var el = document.getElementById(id); if (el) el.inert = open; });
    var foot = document.querySelector('.foot'); if (foot) foot.inert = open;
    if (label) label.textContent = open ? 'Fermer' : 'Menu';
    if (open) { var first = nav.querySelector('a'); if (first) first.focus(); }
    else if (restoreFocus) btn.focus();
  }
  if (btn && nav) {
    btn.addEventListener('click', function () { setMenu(btn.getAttribute('aria-expanded') !== 'true'); });
    nav.addEventListener('click', function (e) { if (e.target.closest('a') && nav.classList.contains('is-open')) setMenu(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) setMenu(false, true);
    });
    window.matchMedia('(min-width: 768px)').addEventListener('change', function (m) { if (m.matches) setMenu(false); });
  }

  /* Bordure de l'en-tête une fois la page défilée (sentinelle, sans écouteur de scroll) */
  var top = document.querySelector('.top');
  var hero = document.querySelector('.hero');
  if (top && hero && 'IntersectionObserver' in window) {
    var sentinel = document.createElement('div');
    sentinel.setAttribute('aria-hidden', 'true');
    sentinel.style.cssText = 'position:absolute;top:0;height:1px;width:1px';
    document.body.prepend(sentinel);
    new IntersectionObserver(function (en) { top.classList.toggle('is-scrolled', !en[0].isIntersecting); }).observe(sentinel);
  }

  /* Apparitions au défilement */
  var items = document.querySelectorAll('.reveal');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduce && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* Formulaire factice : validation puis message de démonstration, aucun envoi */
  var form = document.getElementById('form');
  var status = document.getElementById('form-status');
  if (form) {
    var rules = [
      { el: form.nom, err: 'e-nom', ok: function (v) { return v.trim().length > 1; } },
      { el: form.email, err: 'e-mail', ok: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()); } },
      { el: form.message, err: 'e-msg', ok: function (v) { return v.trim().length > 4; } }
    ];
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var firstBad = null;
      rules.forEach(function (r) {
        var good = r.ok(r.el.value);
        r.el.setAttribute('aria-invalid', String(!good));
        document.getElementById(r.err).hidden = good;
        if (!good && !firstBad) firstBad = r.el;
      });
      status.classList.remove('is-ok');
      if (firstBad) { status.textContent = ''; firstBad.focus(); return; }
      form.reset();
      rules.forEach(function (r) { r.el.removeAttribute('aria-invalid'); });
      status.textContent = 'Merci. Ceci est un site de démonstration : votre message n’a pas été envoyé.';
      status.classList.add('is-ok');
    });
  }
})();
