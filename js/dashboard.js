/**
 * LAPTOPIQ - Stage 2 Home Dashboard Controller
 * Hydrates personalized welcome greeting, live catalog counts from centralized dataset,
 * and comparison selection counter.
 */
(function (global) {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    var api = global.LaptopIQ;
    var laptops = Array.isArray(global.LAPTOPS_DATA) ? global.LAPTOPS_DATA : [];

    var welcomeEl = document.getElementById('dashboard-welcome-text');
    if (welcomeEl && api) {
      var username = api.getStoredUsername();
      welcomeEl.textContent = username
        ? 'Welcome back, ' + username + '!'
        : 'Welcome to LAPTOPIQ!';
    }

    // Update live metric counters from the centralized dataset
    var totalModelsEl = document.getElementById('dash-total-models');
    var totalBrandsEl = document.getElementById('dash-total-brands');
    var compareCountEl = document.getElementById('dash-compare-count');

    if (totalModelsEl) {
      totalModelsEl.textContent = String(laptops.length);
    }

    if (totalBrandsEl) {
      var brandSet = {};
      laptops.forEach(function (item) {
        if (item && item.brand) {
          brandSet[item.brand] = true;
        }
      });
      totalBrandsEl.textContent = String(Object.keys(brandSet).length);
    }

    if (compareCountEl && api) {
      compareCountEl.textContent = api.getCompareIds().length + '/2';
    }

    // Populate model counts per brand card from centralized dataset
    var brandCountEls = document.querySelectorAll('[data-brand-count]');
    brandCountEls.forEach(function (el) {
      var brandName = el.getAttribute('data-brand-count');
      var count = laptops.filter(function (item) {
        return item.brand === brandName;
      }).length;
      el.textContent = count === 1 ? '1 model' : count + ' models';
    });
  });
})(window);
