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
  var canBuy = hasCheckout || (!hasCheckout && hasEmail);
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

  // Early-rate form: visible when reserveFormAction is a full https:// address, or when
  // the URL has ?preview=1 (to look at it before a destination exists). Hidden once the
  // buy button is live.
  var action = String(C.reserveFormAction || C.leadFormAction || '').trim();
  var hasAction = /^https:\/\/[^\s]+$/i.test(action);
  var preview = /[?&]preview=1(&|$)/.test(location.search);
  var box = document.querySelector('[data-reserve]'), form = document.querySelector('[data-reserve-form]');
  var reserveOn = false;
  if (box && form && !canBuy && (hasAction || preview)) {
    reserveOn = true;
    // Brevo wants EMAIL / FIRSTNAME; Kit wants email_address / first_name; Formspree-style services want email / name.
    var host = hasAction ? new URL(action).hostname : '';
    var brevo = /(^|\.)sibforms\.com$/i.test(host);
    var kit = !hasAction || /(^|\.)kit\.com$|(^|\.)convertkit\.com$/i.test(host);
    var emIn = form.querySelector('input[type=email]');
    var nmIn = form.querySelector('input[type=text]');
    emIn.name = brevo ? 'EMAIL' : (kit ? 'email_address' : 'email');
    nmIn.name = brevo ? 'FIRSTNAME' : (kit ? 'first_name' : 'name');
    if (brevo) {
      // Brevo honeypot: must stay empty, hidden from people but not type=hidden.
      var hp = document.createElement('input');
      hp.type = 'text'; hp.name = 'email_address_check'; hp.value = ''; hp.tabIndex = -1;
      hp.setAttribute('autocomplete', 'off'); hp.setAttribute('aria-hidden', 'true');
      hp.style.cssText = 'position:absolute;left:-5000px;width:1px;height:1px;overflow:hidden';
      form.appendChild(hp);
      var loc = document.createElement('input');
      loc.type = 'hidden'; loc.name = 'locale'; loc.value = 'en';
      form.appendChild(loc);
    }
    if (hasAction) form.action = action;
    var em = emIn, err = document.getElementById('rv-err');
    var check = function () {
      var v = em.value.trim(), msg = '';
      if (!v) msg = 'Enter your email address so your early rate has somewhere to go.';
      else if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(v)) msg = 'That email address looks incomplete. It should look like name@example.com.';
      em.setAttribute('aria-invalid', msg ? 'true' : 'false');
      err.textContent = msg; err.hidden = !msg;
      return !msg;
    };
    em.addEventListener('blur', function () { if (em.value.trim()) check(); });
    em.addEventListener('input', function () { if (em.getAttribute('aria-invalid') === 'true') check(); });
    var btn = form.querySelector('button[type=submit]');
    var netErr = function () {
      err.textContent = 'Something went wrong. Please try again in a minute.'; err.hidden = false;
      if (btn) btn.disabled = false;
    };
    var done = function () {
      var p = document.createElement('p');
      p.className = 'rv-done'; p.setAttribute('role', 'status'); p.tabIndex = -1;
      p.textContent = "You're in. We'll email your early rate when it opens.";
      form.parentNode.replaceChild(p, form);
      var priv = box.querySelector('.rv-priv'); if (priv) priv.hidden = true;
      p.focus();
    };
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!check()) { em.focus(); return; }
      if (!hasAction) return;  // preview only: nowhere to send it yet
      if (btn) btn.disabled = true;
      var data = new FormData(form);
      var post = function (mode) {
        return fetch(action, { method: 'POST', body: data, mode: mode, headers: mode === 'cors' ? { 'Accept': 'application/json' } : undefined });
      };
      post('cors').then(function (r) {
        if (!r.ok) { netErr(); return; }
        return r.json().then(function (j) {
          if (j && j.success === false) netErr(); else done();
        }, function () { done(); });
      }, function () {
        // Could not read the reply (for example CORS). Send again without reading it.
        post('no-cors').then(function () { done(); }, netErr);
      });
    });
    show(box);
    document.getElementById('get').classList.add('has-reserve');
  }

  // Repeated buttons: one action. Early rate while the form is on; the plain label otherwise.
  var label = 'Lock in the early rate';
  $('[data-cta], .mcta a').forEach(function (a) {
    a.textContent = label;
    if (hasCheckout) { a.href = checkout; a.rel = 'noopener'; }
  });

  if (hasEmail) {
    $('[data-email]').forEach(function (a) { a.href = 'mailto:' + email; a.textContent = email; });
    $('[data-show-email]').forEach(show);
  }
})();
