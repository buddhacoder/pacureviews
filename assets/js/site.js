/* PACU Reviews: navigation and offer settings (reads window.CONFIG from index.html) */
(function () {
  var nav = document.querySelector('.nav');
  var toggle = document.querySelector('.nav-toggle');
  var links = document.getElementById('nav-links');
  if (toggle && links) {
    toggle.addEventListener('click', function () {
      var open = links.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    links.addEventListener('click', function (e) {
      if (e.target.closest('a')) { links.classList.remove('open'); toggle.setAttribute('aria-expanded', 'false'); }
    });
  }
  function onScroll() { if (nav) nav.classList.toggle('scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // Mobile sticky button: shows after the hero, hides while the offer is on screen.
  var mcta = document.querySelector('.mcta'), hero = document.querySelector('.hero'), get = document.getElementById('get');
  if (mcta && hero && get && 'IntersectionObserver' in window) {
    var heroVisible = true, getVisible = false;
    var update = function () { mcta.classList.toggle('show', !heroVisible && !getVisible); };
    new IntersectionObserver(function (e) { heroVisible = e[0].isIntersecting; update(); }).observe(hero);
    new IntersectionObserver(function (e) { getVisible = e[0].isIntersecting; update(); }).observe(get);
  }

  // Offer settings
  var C = window.CONFIG || {};
  var price = String(C.price || '').trim().replace(/^\$/, '');
  var checkout = String(C.checkoutUrl || '').trim();
  var email = String(C.contactEmail || '').trim();
  var hasCheckout = price !== '' && /^https:\/\/[^\s]+$/i.test(checkout);
  var hasEmail = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email);
  var $ = function (s) { return document.querySelectorAll(s); };
  var show = function (el) { el.hidden = false; };

  if (C.deliveryNote && String(C.deliveryNote).trim()) {
    $('[data-delivery]').forEach(function (el) { el.textContent = String(C.deliveryNote).trim(); });
  }
  if (hasCheckout) {
    $('[data-price]').forEach(function (el) { el.textContent = '$' + price; });
    $('[data-show-price]').forEach(show);
    $('[data-buy]').forEach(function (a) { a.href = checkout; a.rel = 'noopener'; show(a); });
  } else if (hasEmail) {
    var mail = 'mailto:' + email + '?subject=' + encodeURIComponent('PACU Reviews CPAN review');
    $('[data-buy]').forEach(function (a) { a.href = mail; show(a); });
  }
  // Free sample section: appears only when leadFormAction is a full https:// address.
  var leadAction = String(C.leadFormAction || '').trim();
  if (/^https:\/\/[^\s]+$/i.test(leadAction)) {
    var sec = document.getElementById('sample'), form = document.querySelector('[data-lead-form]');
    if (sec && form) {
      form.action = leadAction;
      var em = form.querySelector('[name=email]'), err = document.getElementById('lead-err');
      var check = function () {
        var v = em.value.trim(), msg = '';
        if (!v) msg = 'Enter your email address so the sample has somewhere to go.';
        else if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(v)) msg = 'That email address looks incomplete. It should look like name@example.com.';
        em.setAttribute('aria-invalid', msg ? 'true' : 'false');
        err.textContent = msg; err.hidden = !msg;
        return !msg;
      };
      em.addEventListener('blur', function () { if (em.value.trim()) check(); });
      em.addEventListener('input', function () { if (em.getAttribute('aria-invalid') === 'true') check(); });
      form.addEventListener('submit', function (e) { if (!check()) { e.preventDefault(); em.focus(); } });
      show(sec);
      if (hasEmail) {
        $('[data-lead-email]').forEach(function (p) {
          var a = p.querySelector('[data-email-link]');
          a.href = 'mailto:' + email + '?subject=' + encodeURIComponent('Free sample from PACU Reviews'); a.textContent = email;
          show(p);
        });
      }
    }
  }
  if (hasEmail) {
    $('[data-email]').forEach(function (a) { a.href = 'mailto:' + email; a.textContent = email; });
    $('[data-show-email]').forEach(show);
  }
})();
