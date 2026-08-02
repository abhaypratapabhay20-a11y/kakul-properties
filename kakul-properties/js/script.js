/* ==========================================================================
   BHATIA PROPERTIES — SCRIPT.JS
   Vanilla JavaScript only. No jQuery.
   ========================================================================== */

(function () {
  'use strict';

  /* ---------------------------------------------------------------------
     BACKEND API BASE URL
     Change this if your backend runs somewhere other than localhost:4000
     (e.g. once you deploy it to a real server/domain).
  --------------------------------------------------------------------- */
  var API_BASE = 'https://kakul-backend.onrender.com';

  /* ---------------------------------------------------------------------
     PAGE LOADER
     Hides as soon as the DOM is ready (not window.load), with a hard
     safety-net timeout so a slow/blocked external resource (fonts, map
     iframe, CDN) can never leave the loader stuck on screen.
  --------------------------------------------------------------------- */
  var loaderEl = document.getElementById('page-loader');
  function hideLoader() {
    if (loaderEl && !loaderEl.classList.contains('hidden')) {
      loaderEl.classList.add('hidden');
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(hideLoader, 250); });
  } else {
    setTimeout(hideLoader, 250);
  }
  setTimeout(hideLoader, 2500); // safety net, always fires

  /* ---------------------------------------------------------------------
     HEADER: sticky shrink + active link on scroll + smooth scroll
  --------------------------------------------------------------------- */
  var header = document.getElementById('site-header');
  var navLinks = document.querySelectorAll('[data-nav]');
  var sections = Array.prototype.slice.call(document.querySelectorAll('main section[id]'));

  function onScroll() {
    if (window.scrollY > 60) {
      header.classList.add('scrolled');
    } else {
      header.classList.remove('scrolled');
    }

    // back to top visibility
    var backToTop = document.getElementById('back-to-top');
    if (backToTop) {
      backToTop.classList.toggle('show', window.scrollY > 500);
    }

    // active nav link
    var scrollPos = window.scrollY + 120;
    sections.forEach(function (sec) {
      if (scrollPos >= sec.offsetTop && scrollPos < sec.offsetTop + sec.offsetHeight) {
        navLinks.forEach(function (link) { link.classList.remove('active'); });
        var active = document.querySelector('[data-nav][href="#' + sec.id + '"]');
        if (active) active.classList.add('active');
      }
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* Mobile nav toggle */
  var navToggle = document.getElementById('nav-toggle');
  var primaryNav = document.getElementById('primary-nav');
  if (navToggle) {
    navToggle.addEventListener('click', function () {
      var isOpen = primaryNav.classList.toggle('open');
      navToggle.setAttribute('aria-expanded', isOpen);
    });
    navLinks.forEach(function (link) {
      link.addEventListener('click', function () {
        primaryNav.classList.remove('open');
        navToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  /* Scroll cue click */
  var scrollCue = document.getElementById('scroll-cue');
  if (scrollCue) {
    scrollCue.addEventListener('click', function () {
      document.getElementById('about').scrollIntoView({ behavior: 'smooth' });
    });
  }

  /* Back to top */
  var backToTopBtn = document.getElementById('back-to-top');
  if (backToTopBtn) {
    backToTopBtn.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  /* ---------------------------------------------------------------------
     DARK MODE TOGGLE
  --------------------------------------------------------------------- */
  var darkToggle = document.getElementById('dark-toggle');
  var root = document.documentElement;

  function applyTheme(theme) {
    if (theme === 'dark') {
      root.setAttribute('data-theme', 'dark');
      darkToggle.innerHTML = '<i class="fa-solid fa-sun"></i>';
    } else {
      root.removeAttribute('data-theme');
      darkToggle.innerHTML = '<i class="fa-regular fa-moon"></i>';
    }
  }

  var savedTheme = null;
  try { savedTheme = window.__bpTheme || null; } catch (e) { savedTheme = null; }
  applyTheme(savedTheme);

  if (darkToggle) {
    darkToggle.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      window.__bpTheme = next; // kept in memory only, no localStorage per artifact rules
    });
  }

  /* ---------------------------------------------------------------------
     SCROLL REVEAL (fade up / slide left / slide right)
  --------------------------------------------------------------------- */
  var revealEls = document.querySelectorAll('[data-reveal]');
  var revealObserver = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add('in-view');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15 });
  revealEls.forEach(function (el) { revealObserver.observe(el); });

  /* ---------------------------------------------------------------------
     ANIMATED COUNTERS
  --------------------------------------------------------------------- */
  var counters = document.querySelectorAll('[data-count]');
  function animateCounter(el) {
    var target = parseInt(el.getAttribute('data-count'), 10);
    var duration = 1600;
    var start = null;

    function step(timestamp) {
      if (!start) start = timestamp;
      var progress = Math.min((timestamp - start) / duration, 1);
      var eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
      el.textContent = Math.floor(eased * target);
      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        el.textContent = target;
      }
    }
    requestAnimationFrame(step);
  }

  var counterObserver = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        animateCounter(entry.target);
        counterObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.5 });
  counters.forEach(function (el) { counterObserver.observe(el); });

  /* ---------------------------------------------------------------------
     PROPERTY CARDS: progressive enhancement (favorites, share, book visit)
     The cards themselves are real static markup in index.html, so the
     grid is never empty and never depends on JS to show content.
  --------------------------------------------------------------------- */
  var favorites = {}; // in-memory only

  var grid = document.getElementById('properties-grid');
  if (grid) {
    // The grid already contains real static cards (server-rendered markup)
    // so content is visible immediately and even if JS never runs.
    // Here we just wire up interactions on top of that existing markup —
    // no re-render, so nothing can flash/disappear if a script error occurs.

    // Favorite toggle
    grid.querySelectorAll('.fav-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var card = btn.closest('.property-card');
        var id = card.getAttribute('data-id');
        var icon = btn.querySelector('i');
        favorites[id] = !favorites[id];
        btn.classList.toggle('active', favorites[id]);
        icon.className = favorites[id] ? 'fa-solid fa-heart' : 'fa-regular fa-heart';
      });
    });

    // Share (Web Share API fallback: just a visual hint, link still works via href)
    grid.querySelectorAll('.share-btn').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        var card = btn.closest('.property-card');
        var title = card.querySelector('.property-price').textContent + ' — ' + card.querySelector('.property-location').textContent;
        if (navigator.share) {
          navigator.share({ title: 'Bhatia Properties', text: title, url: window.location.href }).catch(function () {});
        } else {
          btn.setAttribute('title', 'Link copied');
        }
      });
    });

    // Book visit -> scroll to contact and prefill subject
    grid.querySelectorAll('.book-visit-btn').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        document.getElementById('contact').scrollIntoView({ behavior: 'smooth' });
        var subject = document.getElementById('c-subject');
        if (subject) subject.value = 'Site Visit Request';
      });
    });
  }

  /* ---------------------------------------------------------------------
     PROPERTY SEARCH (filters scroll to listings; simple client feedback)
  --------------------------------------------------------------------- */
  var searchForm = document.getElementById('property-search');
  if (searchForm) {
    searchForm.addEventListener('submit', function (e) {
      e.preventDefault();
      document.getElementById('properties').scrollIntoView({ behavior: 'smooth' });
    });
  }

  /* ---------------------------------------------------------------------
     TESTIMONIAL CAROUSEL (auto-sliding, with dots)
  --------------------------------------------------------------------- */
  var track = document.getElementById('testimonial-track');
  var dotsWrap = document.getElementById('testimonial-dots');
  if (track && dotsWrap) {
    var slides = track.children.length;
    var current = 0;
    var autoTimer;

    for (var i = 0; i < slides; i++) {
      var dot = document.createElement('button');
      dot.setAttribute('aria-label', 'Go to testimonial ' + (i + 1));
      if (i === 0) dot.classList.add('active');
      dot.addEventListener('click', function (idx) {
        return function () { goTo(idx); resetAuto(); };
      }(i));
      dotsWrap.appendChild(dot);
    }

    function goTo(index) {
      current = (index + slides) % slides;
      track.style.transform = 'translateX(-' + (current * 100) + '%)';
      Array.prototype.forEach.call(dotsWrap.children, function (d, i) {
        d.classList.toggle('active', i === current);
      });
    }

    function resetAuto() {
      clearInterval(autoTimer);
      autoTimer = setInterval(function () { goTo(current + 1); }, 5000);
    }

    resetAuto();
  }

  /* ---------------------------------------------------------------------
     CONTACT FORM VALIDATION (with simple math captcha)
  --------------------------------------------------------------------- */
  var contactForm = document.getElementById('contact-form');
  if (contactForm) {
    var captchaQuestion = document.getElementById('captcha-question');
    var captchaAnswer = 7; // 4 + 3

    function refreshCaptcha() {
      var a = Math.floor(Math.random() * 8) + 1;
      var b = Math.floor(Math.random() * 8) + 1;
      captchaAnswer = a + b;
      captchaQuestion.textContent = a + ' + ' + b;
    }
    refreshCaptcha();

    contactForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var valid = true;

      var fields = [
        { el: document.getElementById('c-name'), test: function (v) { return v.trim().length > 1; } },
        { el: document.getElementById('c-email'), test: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); } },
        { el: document.getElementById('c-phone'), test: function (v) { return /^[0-9]{10}$/.test(v); } },
        { el: document.getElementById('c-subject'), test: function (v) { return v.trim().length > 1; } },
        { el: document.getElementById('c-message'), test: function (v) { return v.trim().length > 5; } },
        { el: document.getElementById('c-captcha'), test: function (v) { return parseInt(v, 10) === captchaAnswer; } }
      ];

      fields.forEach(function (f) {
        var field = f.el.closest('.form-field');
        if (!f.test(f.el.value)) {
          field.classList.add('invalid');
          valid = false;
        } else {
          field.classList.remove('invalid');
        }
      });

      var successMsg = document.getElementById('form-success');
      if (valid) {
        // Send the lead to the backend so it saves to the database AND
        // triggers the email notification (see backend/README.md).
        fetch(API_BASE + '/api/leads', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            name: document.getElementById('c-name').value,
            email: document.getElementById('c-email').value,
            phone: document.getElementById('c-phone').value,
            subject: document.getElementById('c-subject').value,
            message: document.getElementById('c-message').value,
            source: 'contact'
          })
        })
          .then(function (res) {
            if (!res.ok) throw new Error('Request failed');
            successMsg.textContent = "Thank you — your message has been sent. We'll get back to you shortly.";
            successMsg.classList.add('show');
            contactForm.reset();
            refreshCaptcha();
            setTimeout(function () { successMsg.classList.remove('show'); }, 5000);
          })
          .catch(function () {
            successMsg.textContent = 'Something went wrong sending your message. Please try again, or call us directly.';
            successMsg.style.color = '#DC2626';
            successMsg.classList.add('show');
          });
      } else {
        successMsg.classList.remove('show');
      }
    });
  }

  /* ---------------------------------------------------------------------
     NEWSLETTER (main popup + footer form)
  --------------------------------------------------------------------- */
  var newsletterPopup = document.getElementById('newsletter-popup');
  var newsletterClose = document.getElementById('newsletter-close');
  var newsletterForm = document.getElementById('newsletter-form');
  var newsletterShown = false;

  window.addEventListener('scroll', function () {
    if (!newsletterShown && window.scrollY > document.body.scrollHeight * 0.3) {
      newsletterShown = true;
      setTimeout(function () { newsletterPopup.classList.add('show'); }, 600);
    }
  }, { passive: true });

  if (newsletterClose) {
    newsletterClose.addEventListener('click', function () {
      newsletterPopup.classList.remove('show');
    });
  }
  if (newsletterPopup) {
    newsletterPopup.addEventListener('click', function (e) {
      if (e.target === newsletterPopup) newsletterPopup.classList.remove('show');
    });
  }
  if (newsletterForm) {
    newsletterForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = newsletterForm.querySelector('input[type="email"]').value;
      fetch(API_BASE + '/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email: email, source: 'newsletter' })
      }).finally(function () {
        // Show success either way — a failed background subscribe shouldn't
        // block or confuse someone who's already closing the popup.
        newsletterForm.innerHTML = '<p style="color:var(--primary);font-weight:500;">Thanks — you\'re subscribed.</p>';
        setTimeout(function () { newsletterPopup.classList.remove('show'); }, 1400);
      });
    });
  }

  var footerNewsletter = document.getElementById('footer-newsletter');
  if (footerNewsletter) {
    footerNewsletter.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = footerNewsletter.querySelector('input').value;
      fetch(API_BASE + '/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email: email, source: 'newsletter' })
      }).finally(function () {
        footerNewsletter.querySelector('input').value = '';
        footerNewsletter.querySelector('button').innerHTML = '<i class="fa-solid fa-check"></i>';
        setTimeout(function () {
          footerNewsletter.querySelector('button').innerHTML = '<i class="fa-solid fa-arrow-right"></i>';
        }, 2000);
      });
    });
  }

  /* ---------------------------------------------------------------------
     COOKIE BANNER
  --------------------------------------------------------------------- */
  var cookieBanner = document.getElementById('cookie-banner');
  var cookieAccept = document.getElementById('cookie-accept');
  var cookieDecline = document.getElementById('cookie-decline');
  var cookieDismissed = false;

  setTimeout(function () {
    if (!cookieDismissed) cookieBanner.classList.add('show');
  }, 1200);

  function dismissCookie() {
    cookieDismissed = true;
    cookieBanner.classList.remove('show');
  }
  if (cookieAccept) cookieAccept.addEventListener('click', dismissCookie);
  if (cookieDecline) cookieDecline.addEventListener('click', dismissCookie);

})();
