/**
 * LAPTOPIQ - Common Shared Utilities, Auth State, Compare Storage & Navigation
 * Shared across all LAPTOPIQ HTML pages.
 */
(function (global) {
  'use strict';

  var STORAGE_KEYS = {
    USERNAME: 'laptopiq_username',
    COMPARE: 'laptopiq_compare'
  };

  var MAX_COMPARE_ITEMS = 2;

  /**
   * Safely reads the saved username from localStorage.
   * @returns {string}
   */
  function getStoredUsername() {
    try {
      var value = global.localStorage.getItem(STORAGE_KEYS.USERNAME);
      return value ? value.trim() : '';
    } catch (_err) {
      return '';
    }
  }

  /**
   * Safely stores the trimmed username in localStorage.
   * @param {string} username
   * @returns {boolean}
   */
  function setStoredUsername(username) {
    try {
      global.localStorage.setItem(STORAGE_KEYS.USERNAME, username);
      return true;
    } catch (_err) {
      return false;
    }
  }

  /**
   * Safely removes the stored username from localStorage.
   */
  function clearStoredUsername() {
    try {
      global.localStorage.removeItem(STORAGE_KEYS.USERNAME);
    } catch (_err) {
      // Ignore storage access errors in restricted contexts
    }
  }

  /**
   * Reads the array of selected laptop IDs for comparison (max 2).
   * @returns {string[]}
   */
  function getCompareIds() {
    try {
      var raw = global.localStorage.getItem(STORAGE_KEYS.COMPARE);
      if (!raw) {
        return [];
      }
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return [];
      }
      var unique = [];
      for (var i = 0; i < parsed.length; i += 1) {
        var item = parsed[i];
        if (typeof item === 'string') {
          var trimmed = item.trim();
          if (trimmed.length > 0 && unique.indexOf(trimmed) === -1) {
            unique.push(trimmed);
            if (unique.length >= MAX_COMPARE_ITEMS) {
              break;
            }
          }
        }
      }
      return unique;
    } catch (_err) {
      return [];
    }
  }

  /**
   * Persists the array of comparison laptop IDs in localStorage.
   * @param {string[]} ids
   */
  function setCompareIds(ids) {
    try {
      var sanitized = Array.isArray(ids) ? ids.slice(0, MAX_COMPARE_ITEMS) : [];
      global.localStorage.setItem(STORAGE_KEYS.COMPARE, JSON.stringify(sanitized));
    } catch (_err) {
      // Ignore storage errors
    }
  }

  /**
   * Adds a laptop ID to the comparison selection with duplicate and max-2 checks.
   * @param {string} laptopId
   * @returns {{ ok: boolean, status: string, count: number, ids: string[] }}
   */
  function addToCompare(laptopId) {
    var ids = getCompareIds();
    if (ids.indexOf(laptopId) !== -1) {
      return {
        ok: false,
        status: 'duplicate',
        count: ids.length,
        ids: ids
      };
    }

    if (ids.length >= MAX_COMPARE_ITEMS) {
      return {
        ok: false,
        status: 'full',
        count: ids.length,
        ids: ids
      };
    }

    var nextIds = ids.concat([laptopId]);
    setCompareIds(nextIds);
    return {
      ok: true,
      status: 'added',
      count: nextIds.length,
      ids: nextIds
    };
  }

  /**
   * Removes a laptop ID from the comparison selection.
   * @param {string} laptopId
   * @returns {string[]}
   */
  function removeFromCompare(laptopId) {
    var nextIds = getCompareIds().filter(function (id) {
      return id !== laptopId;
    });
    setCompareIds(nextIds);
    return nextIds;
  }

  /**
   * Formats an integer INR price cleanly using Indian numbering system.
   * @param {number|null|undefined} amount
   * @returns {string}
   */
  function formatInrPrice(amount) {
    if (typeof amount !== 'number' || !isFinite(amount) || amount <= 0) {
      return 'Not available';
    }
    return '₹' + amount.toLocaleString('en-IN');
  }

  /**
   * Builds a clean resilient "Image Unavailable" placeholder node.
   * @param {object} laptop
   * @param {object} [options]
   * @returns {HTMLElement}
   */
  function createLaptopPlaceholder(laptop, options) {
    var opts = options || {};
    var wrap = document.createElement('div');
    wrap.className = opts.unavailableClass || 'laptop-image-unavailable';

    var svgNS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.8');
    svg.setAttribute('aria-hidden', 'true');

    var rect = document.createElementNS(svgNS, 'rect');
    rect.setAttribute('x', '3');
    rect.setAttribute('y', '4');
    rect.setAttribute('width', '18');
    rect.setAttribute('height', '12');
    rect.setAttribute('rx', '2');
    svg.appendChild(rect);

    var line = document.createElementNS(svgNS, 'line');
    line.setAttribute('x1', '2');
    line.setAttribute('y1', '20');
    line.setAttribute('x2', '22');
    line.setAttribute('y2', '20');
    svg.appendChild(line);

    var title = document.createElement('span');
    title.className = opts.titleClass || 'unavailable-title';
    title.textContent = 'Image Unavailable';
    wrap.appendChild(svg);
    wrap.appendChild(title);

    if (opts.showModelSubtitle !== false && laptop && laptop.model) {
      var sub = document.createElement('span');
      sub.className = opts.subClass || 'unavailable-model';
      sub.textContent = laptop.model;
      wrap.appendChild(sub);
    }

    return wrap;
  }

  /**
   * Reusable image renderer shared by Search, Details, Compare, and Recommendations.
   * Enforces missing-path checks, broken-image prevention, descriptive alt text, and object-fit: contain.
   * @param {HTMLElement} container
   * @param {object} laptop
   * @param {object} [options]
   */
  function mountLaptopMedia(container, laptop, options) {
    if (!container) {
      return;
    }
    var opts = options || {};
    container.innerHTML = '';

    var imagePath =
      laptop && typeof laptop.image === 'string' ? laptop.image.trim() : '';

    if (!imagePath || imagePath.toLowerCase() === 'not available') {
      container.appendChild(createLaptopPlaceholder(laptop, opts));
      return;
    }

    var img = document.createElement('img');
    img.className = opts.imgClass || 'laptop-media-img';
    img.src = imagePath;
    img.alt =
      (laptop && laptop.brand ? laptop.brand + ' ' : '') +
      (laptop && laptop.model ? laptop.model + ' ' : 'Laptop ') +
      'product photograph';
    img.style.objectFit = 'contain';
    if (opts.lazy !== false) {
      img.loading = 'lazy';
    }
    img.decoding = 'async';

    img.addEventListener('error', function () {
      container.innerHTML = '';
      container.appendChild(createLaptopPlaceholder(laptop, opts));
    });

    container.appendChild(img);
  }

  /**
   * Smoothly scrolls to an in-page section element, compensating for the sticky header.
   * @param {string} targetSelector
   * @param {boolean} [shouldFocusInput]
   */
  function scrollToSection(targetSelector, shouldFocusInput) {
    if (!targetSelector || targetSelector.charAt(0) !== '#') {
      return;
    }

    var targetEl = document.querySelector(targetSelector);
    if (!targetEl) {
      return;
    }

    var headerEl = document.querySelector('.site-header');
    var headerOffset = headerEl ? headerEl.offsetHeight + 16 : 86;
    var elementTop = targetEl.getBoundingClientRect().top + global.pageYOffset;
    var destinationY = Math.max(0, elementTop - headerOffset);

    var prefersReducedMotion =
      global.matchMedia &&
      global.matchMedia('(prefers-reduced-motion: reduce)').matches;

    global.scrollTo({
      top: destinationY,
      behavior: prefersReducedMotion ? 'auto' : 'smooth'
    });

    if (shouldFocusInput) {
      var input = document.getElementById('username-input');
      if (input && !input.closest('.is-hidden')) {
        global.setTimeout(function () {
          input.focus({ preventScroll: true });
        }, prefersReducedMotion ? 0 : 320);
      }
    }
  }

  /**
   * Hydrates the shared header username badge and Logout buttons.
   */
  function initHeaderAuth() {
    var username = getStoredUsername();
    var headerUsernameEl = document.getElementById('header-username');
    var mobileUserEl = document.getElementById('mobile-user-name');

    if (headerUsernameEl) {
      headerUsernameEl.textContent = username || 'Guest';
    }
    if (mobileUserEl) {
      mobileUserEl.textContent = username
        ? 'Signed in as ' + username
        : 'Browsing as Guest';
    }

    function handleLogout() {
      clearStoredUsername();
      global.location.href = 'index.html';
    }

    var logoutButtons = document.querySelectorAll('[data-logout-btn]');
    logoutButtons.forEach(function (btn) {
      btn.addEventListener('click', handleLogout);
    });
  }

  /**
   * Initializes responsive mobile navigation toggle and Escape/link close handlers.
   */
  function initMobileMenu() {
    var toggleBtn = document.getElementById('mobile-menu-toggle');
    var mobileNav = document.getElementById('mobile-nav');
    if (!toggleBtn || !mobileNav) {
      return;
    }

    function closeMenu() {
      mobileNav.classList.remove('is-open');
      toggleBtn.setAttribute('aria-expanded', 'false');
    }

    toggleBtn.addEventListener('click', function () {
      var isOpen = mobileNav.classList.toggle('is-open');
      toggleBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && mobileNav.classList.contains('is-open')) {
        closeMenu();
        toggleBtn.focus();
      }
    });

    var mobileLinks = mobileNav.querySelectorAll('a, button');
    mobileLinks.forEach(function (item) {
      item.addEventListener('click', function () {
        closeMenu();
      });
    });
  }

  /**
   * Attaches smooth scroll behavior only to in-page hash anchors (#section).
   */
  function initInPageAnchors() {
    var scrollTriggers = document.querySelectorAll('a[href^="#"], [data-scroll-target]');
    scrollTriggers.forEach(function (trigger) {
      trigger.addEventListener('click', function (event) {
        var target =
          trigger.getAttribute('data-scroll-target') ||
          trigger.getAttribute('href');

        if (!target || target === '#' || target.charAt(0) !== '#') {
          return;
        }

        var targetEl = document.querySelector(target);
        if (!targetEl) {
          return;
        }

        event.preventDefault();
        var shouldFocus = trigger.hasAttribute('data-focus-login');
        scrollToSection(target, shouldFocus);
      });
    });
  }

  /**
   * Initializes subtle scroll-reveal fade-in effects with reduced-motion respect.
   */
  function initFadeAnimations() {
    var revealEls = document.querySelectorAll('.fade-in-up');
    if (!revealEls.length) {
      return;
    }

    var prefersReducedMotion =
      global.matchMedia &&
      global.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion || !('IntersectionObserver' in global)) {
      revealEls.forEach(function (el) {
        el.classList.add('is-visible');
      });
      return;
    }

    var observer = new global.IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );

    revealEls.forEach(function (el) {
      observer.observe(el);
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initHeaderAuth();
    initMobileMenu();
    initInPageAnchors();
    initFadeAnimations();
  });

  // Expose shared helpers cleanly across all pages
  global.LaptopIQ = {
    STORAGE_KEYS: STORAGE_KEYS,
    MAX_COMPARE_ITEMS: MAX_COMPARE_ITEMS,
    getStoredUsername: getStoredUsername,
    setStoredUsername: setStoredUsername,
    clearStoredUsername: clearStoredUsername,
    getCompareIds: getCompareIds,
    setCompareIds: setCompareIds,
    addToCompare: addToCompare,
    removeFromCompare: removeFromCompare,
    formatInrPrice: formatInrPrice,
    mountLaptopMedia: mountLaptopMedia,
    scrollToSection: scrollToSection
  };
})(window);
