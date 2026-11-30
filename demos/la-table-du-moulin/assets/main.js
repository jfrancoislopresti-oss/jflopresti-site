/* Démo statique : menu mobile, en-tête au défilement, apparitions, formulaire factice. */
(function () {
  'use strict';

  var header = document.querySelector('.site-header');
  var toggle = document.querySelector('.menu-toggle');
  var nav = document.getElementById(toggle ? toggle.getAttribute('aria-controls') : '');
  var mqMobile = window.matchMedia('(max-width: 859px)');

  /* Menu mobile accessible */
  function setMenu(open, returnFocus) {
    if (!toggle || !nav) return;
    toggle.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
    document.body.classList.toggle('menu-open', open);
    var label = toggle.querySelector('.menu-toggle-label');
    if (label) label.textContent = open ? 'Fermer' : 'Menu';
    if (open) {
      nav.style.setProperty('--nav-top', Math.round(header.getBoundingClientRect().bottom) + 'px');
      var first = nav.querySelector('a');
      if (first) first.focus();
    } else if (returnFocus) {
      toggle.focus();
    }
  }
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      setMenu(toggle.getAttribute('aria-expanded') !== 'true', false);
    });
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) setMenu(false, false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') setMenu(false, true);
    });
    /* Piège de focus léger dans le panneau ouvert */
    nav.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab' || !mqMobile.matches || toggle.getAttribute('aria-expanded') !== 'true') return;
      var links = nav.querySelectorAll('a');
      var last = links[links.length - 1];
      if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); toggle.focus(); }
    });
    mqMobile.addEventListener('change', function (e) { if (!e.matches) setMenu(false, false); });
  }

  /* Filet sous l'en-tête une fois la page défilée (sans écouteur de scroll) */
  if (header && 'IntersectionObserver' in window) {
    var sentinel = document.createElement('div');
    sentinel.setAttribute('aria-hidden', 'true');
    sentinel.style.cssText = 'position:absolute;top:0;left:0;width:1px;height:120px;pointer-events:none;';
    document.body.prepend(sentinel);
    new IntersectionObserver(function (entries) {
      header.classList.toggle('is-scrolled', !entries[0].isIntersecting);
    }).observe(sentinel);
  }

  /* Apparitions au défilement, désactivées si mouvement réduit */
  var items = document.querySelectorAll('[data-reveal]');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !('IntersectionObserver' in window)) {
    items.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    items.forEach(function (el) {
      /* léger décalage entre éléments frères */
      var siblings = Array.prototype.filter.call(el.parentNode.children, function (c) { return c.hasAttribute('data-reveal'); });
      var i = siblings.indexOf(el);
      if (i > 0) el.style.setProperty('--d', Math.min(i, 4) * 0.08 + 's');
      io.observe(el);
    });
  }

  /* Formulaire de démonstration : validation, aucun envoi */
  document.querySelectorAll('form[data-demo], form.form').forEach(function (form) {
    var status = form.querySelector('.form-status');
    function check(field) {
      var err = document.getElementById(field.id + '-err');
      var ok = field.checkValidity() && field.value.trim() !== '' || (!field.required && field.value.trim() === '');
      if (field.type === 'email' && field.value.trim() !== '') ok = field.checkValidity();
      field.setAttribute('aria-invalid', ok ? 'false' : 'true');
      if (err) err.hidden = ok;
      return ok;
    }
    form.querySelectorAll('[required]').forEach(function (f) {
      f.addEventListener('blur', function () { if (f.value !== '') check(f); });
      f.addEventListener('input', function () { if (f.getAttribute('aria-invalid') === 'true') check(f); });
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var firstBad = null;
      form.querySelectorAll('[required]').forEach(function (f) {
        if (!check(f) && !firstBad) firstBad = f;
      });
      if (firstBad) {
        status.textContent = '';
        firstBad.focus();
        return;
      }
      status.textContent = form.getAttribute('data-success') ||
        'Merci. Ceci est un site de démonstration : votre message n’a été envoyé à personne.';
      form.reset();
      form.querySelectorAll('[aria-invalid]').forEach(function (f) { f.removeAttribute('aria-invalid'); });
    });
  });
})();
