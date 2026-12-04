/**
 * LAPTOPIQ - Stage 3 Explore & Search Laptops Controller
 * Handles live search, multi-criteria sidebar filters, URL ?brand= pre-filtering,
 * dynamic sorting, and localStorage comparison selection (max 2 laptops).
 */
(function (global) {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    var api = global.LaptopIQ;
    var allLaptops = Array.isArray(global.LAPTOPS_DATA) ? global.LAPTOPS_DATA : [];
    if (!api) {
      return;
    }

    // DOM Elements
    var searchForm = document.getElementById('search-form');
    var searchInput = document.getElementById('search-input');
    var clearSearchBtn = document.getElementById('clear-search-btn');
    var sortSelect = document.getElementById('sort-select');

    var mobileFilterToggleBtn = document.getElementById('mobile-filter-toggle');
    var filterSidebar = document.getElementById('filter-sidebar');
    var filterForm = document.getElementById('filter-form');
    var clearAllFiltersBtn = document.getElementById('clear-all-filters-btn');
    var headerResetFiltersBtn = document.getElementById('header-reset-filters');
    var minPriceInput = document.getElementById('min-price-input');
    var maxPriceInput = document.getElementById('max-price-input');

    var resultsCountEl = document.getElementById('results-count');
    var activeFiltersBar = document.getElementById('active-filters-bar');
    var laptopsGrid = document.getElementById('laptops-grid');
    var noResultsBox = document.getElementById('no-results-box');
    var noResultsResetBtn = document.getElementById('no-results-reset-btn');

    var compareCountEl = document.getElementById('compare-count-indicator');
    var compareNamesEl = document.getElementById('compare-selected-names');
    var compareFeedbackEl = document.getElementById('compare-feedback');

    if (!laptopsGrid || !filterForm) {
      return;
    }

    /**
     * Reads checked checkbox values for a given filter group name.
     * @param {string} name
     * @returns {string[]}
     */
    function getCheckedValues(name) {
      var checked = filterForm.querySelectorAll(
        'input[name="' + name + '"]:checked'
      );
      return Array.prototype.map.call(checked, function (el) {
        return el.value;
      });
    }

    /**
     * Checks whether a laptop matches a selected price preset string.
     * @param {number} price
     * @param {string} preset
     * @returns {boolean}
     */
    function matchesPricePreset(price, preset) {
      if (typeof price !== 'number' || !isFinite(price)) {
        return false;
      }
      switch (preset) {
        case 'under-30000':
          return price < 30000;
        case '30000-50000':
          return price >= 30000 && price <= 50000;
        case '50000-70000':
          return price > 50000 && price <= 70000;
        case '70000-100000':
          return price > 70000 && price <= 100000;
        case '100000-150000':
          return price > 100000 && price <= 150000;
        case 'above-150000':
          return price > 150000;
        default:
          return true;
      }
    }

    /**
     * Formats preset key into readable label for active filter tags.
     * @param {string} preset
     * @returns {string}
     */
    function getPricePresetLabel(preset) {
      var map = {
        'under-30000': 'Under ₹30,000',
        '30000-50000': '₹30,000 – ₹50,000',
        '50000-70000': '₹50,000 – ₹70,000',
        '70000-100000': '₹70,000 – ₹1,00,000',
        '100000-150000': '₹1,00,000 – ₹1,50,000',
        'above-150000': 'Above ₹1,50,000'
      };
      return map[preset] || preset;
    }

    /**
     * Collects all current search, filter, and sort state.
     */
    function getFilterState() {
      var minVal = minPriceInput && minPriceInput.value !== ''
        ? Number(minPriceInput.value)
        : null;
      var maxVal = maxPriceInput && maxPriceInput.value !== ''
        ? Number(maxPriceInput.value)
        : null;

      return {
        query: searchInput ? searchInput.value.trim().toLowerCase() : '',
        brands: getCheckedValues('brand'),
        pricePresets: getCheckedValues('pricePreset'),
        minPrice: minVal !== null && isFinite(minVal) && minVal >= 0 ? minVal : null,
        maxPrice: maxVal !== null && isFinite(maxVal) && maxVal >= 0 ? maxVal : null,
        processors: getCheckedValues('processor'),
        rams: getCheckedValues('ram').map(Number),
        storages: getCheckedValues('storage'),
        graphics: getCheckedValues('graphics'),
        usages: getCheckedValues('usage'),
        sortBy: sortSelect ? sortSelect.value : 'recommended'
      };
    }

    /**
     * Filters and sorts the centralized laptop catalog.
     */
    function getFilteredAndSortedLaptops() {
      var state = getFilterState();

      var filtered = allLaptops.filter(function (laptop) {
        // 1. Search query across brand, model, processor, graphics, usage
        if (state.query) {
          var searchableText = [
            laptop.brand,
            laptop.model,
            laptop.processor,
            laptop.processorSeries,
            laptop.graphics,
            laptop.graphicsCategory,
            Array.isArray(laptop.usage) ? laptop.usage.join(' ') : ''
          ]
            .join(' ')
            .toLowerCase();

          if (searchableText.indexOf(state.query) === -1) {
            return false;
          }
        }

        // 2. Brand filter (OR within selected brands)
        if (state.brands.length > 0 && state.brands.indexOf(laptop.brand) === -1) {
          return false;
        }

        // 3. Price presets (OR within selected presets)
        if (state.pricePresets.length > 0) {
          var matchesAnyPreset = state.pricePresets.some(function (preset) {
            return matchesPricePreset(laptop.price, preset);
          });
          if (!matchesAnyPreset) {
            return false;
          }
        }

        // 4. Custom min / max price inputs
        if (state.minPrice !== null && laptop.price < state.minPrice) {
          return false;
        }
        if (state.maxPrice !== null && laptop.price > state.maxPrice) {
          return false;
        }

        // 5. Processor series filter
        if (
          state.processors.length > 0 &&
          state.processors.indexOf(laptop.processorSeries) === -1
        ) {
          return false;
        }

        // 6. RAM filter
        if (state.rams.length > 0 && state.rams.indexOf(laptop.ram) === -1) {
          return false;
        }

        // 7. Storage filter
        if (
          state.storages.length > 0 &&
          state.storages.indexOf(laptop.storage) === -1
        ) {
          return false;
        }

        // 8. Graphics filter
        if (state.graphics.length > 0) {
          var gfxMatch = state.graphics.some(function (selectedGfx) {
            return (
              laptop.graphicsCategory === selectedGfx ||
              String(laptop.graphics || '')
                .toLowerCase()
                .indexOf(selectedGfx.toLowerCase()) !== -1
            );
          });
          if (!gfxMatch) {
            return false;
          }
        }

        // 9. Usage filter (matches if laptop supports any selected usage)
        if (state.usages.length > 0) {
          var laptopUsages = Array.isArray(laptop.usage) ? laptop.usage : [];
          var hasUsage = state.usages.some(function (u) {
            return laptopUsages.indexOf(u) !== -1;
          });
          if (!hasUsage) {
            return false;
          }
        }

        return true;
      });

      // Apply sorting without mutating original array
      var sorted = filtered.slice();
      switch (state.sortBy) {
        case 'price-asc':
          sorted.sort(function (a, b) {
            return a.price - b.price;
          });
          break;
        case 'price-desc':
          sorted.sort(function (a, b) {
            return b.price - a.price;
          });
          break;
        case 'name-asc':
          sorted.sort(function (a, b) {
            return a.model.localeCompare(b.model);
          });
          break;
        case 'name-desc':
          sorted.sort(function (a, b) {
            return b.model.localeCompare(a.model);
          });
          break;
        default:
          break;
      }

      return {
        items: sorted,
        state: state
      };
    }

    /**
     * Renders active filter summary chips with click-to-remove support.
     */
    function renderActiveFilters(state) {
      if (!activeFiltersBar) {
        return;
      }
      activeFiltersBar.innerHTML = '';

      var chips = [];
      if (state.query) {
        chips.push({ label: 'Search: "' + state.query + '"', type: 'query' });
      }
      state.brands.forEach(function (val) {
        chips.push({ label: 'Brand: ' + val, type: 'checkbox', name: 'brand', value: val });
      });
      state.pricePresets.forEach(function (val) {
        chips.push({
          label: 'Budget: ' + getPricePresetLabel(val),
          type: 'checkbox',
          name: 'pricePreset',
          value: val
        });
      });
      if (state.minPrice !== null) {
        chips.push({ label: 'Min: ₹' + state.minPrice.toLocaleString('en-IN'), type: 'minPrice' });
      }
      if (state.maxPrice !== null) {
        chips.push({ label: 'Max: ₹' + state.maxPrice.toLocaleString('en-IN'), type: 'maxPrice' });
      }
      state.processors.forEach(function (val) {
        chips.push({ label: val, type: 'checkbox', name: 'processor', value: val });
      });
      state.rams.forEach(function (val) {
        chips.push({ label: val + ' GB RAM', type: 'checkbox', name: 'ram', value: String(val) });
      });
      state.storages.forEach(function (val) {
        chips.push({ label: val, type: 'checkbox', name: 'storage', value: val });
      });
      state.graphics.forEach(function (val) {
        chips.push({ label: val, type: 'checkbox', name: 'graphics', value: val });
      });
      state.usages.forEach(function (val) {
        chips.push({ label: val, type: 'checkbox', name: 'usage', value: val });
      });

      if (chips.length === 0) {
        activeFiltersBar.classList.add('is-hidden');
        return;
      }

      activeFiltersBar.classList.remove('is-hidden');

      var titleSpan = document.createElement('span');
      titleSpan.className = 'active-filters-label';
      titleSpan.textContent = 'Active Filters:';
      activeFiltersBar.appendChild(titleSpan);

      chips.forEach(function (chip) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'active-filter-chip';
        btn.textContent = chip.label + ' ×';
        btn.addEventListener('click', function () {
          if (chip.type === 'query' && searchInput) {
            searchInput.value = '';
          } else if (chip.type === 'minPrice' && minPriceInput) {
            minPriceInput.value = '';
          } else if (chip.type === 'maxPrice' && maxPriceInput) {
            maxPriceInput.value = '';
          } else if (chip.type === 'checkbox') {
            var boxes = filterForm.querySelectorAll(
              'input[name="' + chip.name + '"]'
            );
            boxes.forEach(function (box) {
              if (box.value === chip.value) {
                box.checked = false;
              }
            });
          }
          renderResults();
        });
        activeFiltersBar.appendChild(btn);
      });
    }

    /**
     * Builds the resilient "Image Unavailable" placeholder or <img> fallback.
     * @param {object} laptop
     * @returns {HTMLElement}
     */
    function createMediaElement(laptop) {
      var mediaBox = document.createElement('div');
      mediaBox.className = 'laptop-media-box';
      api.mountLaptopMedia(mediaBox, laptop, {
        imgClass: 'laptop-media-img',
        unavailableClass: 'laptop-image-unavailable',
        titleClass: 'unavailable-title',
        subClass: 'unavailable-model',
        showModelSubtitle: true,
        lazy: true
      });
      return mediaBox;
    }

    /**
     * Updates the Compare Selected indicator bar in the Search workspace.
     */
    function updateCompareBar() {
      var selectedIds = api.getCompareIds();
      if (compareCountEl) {
        compareCountEl.textContent =
          'Compare Selected: ' + selectedIds.length + '/2';
      }

      if (compareNamesEl) {
        if (selectedIds.length === 0) {
          compareNamesEl.textContent = 'Select up to two laptops to compare.';
        } else {
          var names = selectedIds
            .map(function (id) {
              var found = allLaptops.find(function (item) {
                return item.id === id;
              });
              return found ? found.model : id;
            })
            .join(' vs ');
          compareNamesEl.textContent = names;
        }
      }
    }

    /**
     * Shows an inline compare feedback notice (success or warning).
     * @param {string} message
     * @param {'success'|'warning'} tone
     */
    function showCompareFeedback(message, tone) {
      if (!compareFeedbackEl) {
        return;
      }
      compareFeedbackEl.innerHTML = '';
      compareFeedbackEl.className =
        'compare-feedback ' +
        (tone === 'success'
          ? 'compare-feedback-success'
          : 'compare-feedback-warning');

      var textSpan = document.createElement('span');
      textSpan.textContent = message;
      compareFeedbackEl.appendChild(textSpan);

      var link = document.createElement('a');
      link.href = 'compare.html';
      link.className = 'btn btn-secondary btn-sm';
      link.textContent = 'Go to Compare';
      compareFeedbackEl.appendChild(link);
    }

    /**
     * Creates a single laptop card element.
     * @param {object} laptop
     * @param {string[]} compareIds
     * @returns {HTMLElement}
     */
    function createLaptopCard(laptop, compareIds) {
      var card = document.createElement('article');
      card.className = 'laptop-card';

      card.appendChild(createMediaElement(laptop));

      var body = document.createElement('div');
      body.className = 'laptop-card-body';

      var meta = document.createElement('div');
      meta.className = 'laptop-meta-line';
      meta.textContent = laptop.brand;
      body.appendChild(meta);

      var title = document.createElement('h2');
      title.className = 'laptop-model-title';
      title.textContent = laptop.model;
      body.appendChild(title);

      var priceRow = document.createElement('div');
      priceRow.className = 'laptop-price-row';

      var priceVal = document.createElement('span');
      priceVal.className = 'laptop-price-value';
      priceVal.textContent = api.formatInrPrice(laptop.price);

      var demoLabel = document.createElement('span');
      demoLabel.className = 'laptop-demo-note';
      demoLabel.textContent = laptop.isDemoPrice
        ? 'Sample / Demo Price'
        : 'Reference Price';

      priceRow.appendChild(priceVal);
      priceRow.appendChild(demoLabel);
      body.appendChild(priceRow);

      var specs = [
        ['Processor', laptop.processor || 'Not available'],
        ['RAM', laptop.ram ? laptop.ram + ' GB' : 'Not available'],
        ['Storage', laptop.storage || 'Not available'],
        ['Graphics', laptop.graphics || 'Not available'],
        ['Display', laptop.display || 'Not available']
      ];

      var specList = document.createElement('ul');
      specList.className = 'laptop-specs-list';
      specs.forEach(function (pair) {
        var li = document.createElement('li');
        li.className = 'laptop-spec-row';

        var labelSpan = document.createElement('span');
        labelSpan.className = 'spec-row-label';
        labelSpan.textContent = pair[0] + ':';

        var valSpan = document.createElement('span');
        valSpan.className = 'spec-row-value';
        valSpan.textContent = pair[1];

        li.appendChild(labelSpan);
        li.appendChild(valSpan);
        specList.appendChild(li);
      });
      body.appendChild(specList);

      var usageEl = document.createElement('p');
      usageEl.className = 'laptop-usage-text';
      usageEl.textContent =
        'Usage: ' +
        (Array.isArray(laptop.usage) && laptop.usage.length
          ? laptop.usage.join(' · ')
          : 'Not available');
      body.appendChild(usageEl);

      var actions = document.createElement('div');
      actions.className = 'laptop-card-actions';

      var detailsBtn = document.createElement('a');
      detailsBtn.href = 'details.html?id=' + encodeURIComponent(laptop.id);
      detailsBtn.className = 'btn btn-secondary';
      detailsBtn.textContent = 'View Details';

      var isSelected = compareIds.indexOf(laptop.id) !== -1;
      var compareBtn = document.createElement('button');
      compareBtn.type = 'button';
      compareBtn.className = isSelected
        ? 'btn btn-secondary btn-in-compare'
        : 'btn btn-primary';
      compareBtn.textContent = isSelected ? 'In Compare' : 'Add to Compare';

      compareBtn.addEventListener('click', function () {
        var result = api.addToCompare(laptop.id);
        updateCompareBar();

        if (result.status === 'added') {
          showCompareFeedback(
            laptop.model +
              ' added to comparison (' +
              result.count +
              '/2 selected).',
            'success'
          );
          renderResults();
        } else if (result.status === 'duplicate') {
          showCompareFeedback(
            laptop.model + ' is already selected in your comparison list.',
            'warning'
          );
        } else if (result.status === 'full') {
          showCompareFeedback(
            'You can compare a maximum of 2 laptops at once. Please remove one on the Compare page before adding another.',
            'warning'
          );
        }
      });

      actions.appendChild(detailsBtn);
      actions.appendChild(compareBtn);
      body.appendChild(actions);

      card.appendChild(body);
      return card;
    }

    /**
     * Re-computes results and renders grid, counts, and empty states.
     */
    function renderResults() {
      var output = getFilteredAndSortedLaptops();
      var items = output.items;
      var compareIds = api.getCompareIds();

      if (resultsCountEl) {
        resultsCountEl.textContent =
          'Showing ' +
          items.length +
          (items.length === 1 ? ' laptop' : ' laptops');
      }

      renderActiveFilters(output.state);
      laptopsGrid.innerHTML = '';

      if (items.length === 0) {
        laptopsGrid.classList.add('is-hidden');
        if (noResultsBox) {
          noResultsBox.classList.remove('is-hidden');
        }
        return;
      }

      laptopsGrid.classList.remove('is-hidden');
      if (noResultsBox) {
        noResultsBox.classList.add('is-hidden');
      }

      var fragment = document.createDocumentFragment();
      items.forEach(function (laptop) {
        fragment.appendChild(createLaptopCard(laptop, compareIds));
      });
      laptopsGrid.appendChild(fragment);
    }

    /**
     * Resets all search text, checkboxes, price inputs, and sort selection.
     */
    function resetAllFilters() {
      if (searchInput) {
        searchInput.value = '';
      }
      filterForm.reset();
      if (sortSelect) {
        sortSelect.value = 'recommended';
      }
      renderResults();
    }

    /**
     * Reads ?brand= query parameter from URL and auto-selects matching brand checkbox.
     */
    function applyUrlBrandParam() {
      var params = new URLSearchParams(global.location.search);
      var selectedBrand = params.get('brand');
      if (!selectedBrand) {
        return;
      }

      var targetLower = selectedBrand.trim().toLowerCase();
      var brandCheckboxes = filterForm.querySelectorAll('input[name="brand"]');
      brandCheckboxes.forEach(function (box) {
        if (box.value.toLowerCase() === targetLower) {
          box.checked = true;
        }
      });
    }

    // Event Listeners
    if (searchForm) {
      searchForm.addEventListener('submit', function (event) {
        event.preventDefault();
        renderResults();
      });
    }

    if (searchInput) {
      searchInput.addEventListener('input', function () {
        renderResults();
      });
    }

    if (clearSearchBtn && searchInput) {
      clearSearchBtn.addEventListener('click', function () {
        searchInput.value = '';
        searchInput.focus();
        renderResults();
      });
    }

    if (sortSelect) {
      sortSelect.addEventListener('change', function () {
        renderResults();
      });
    }

    filterForm.addEventListener('submit', function (event) {
      event.preventDefault();
      renderResults();
    });

    filterForm.addEventListener('change', function () {
      renderResults();
    });

    if (minPriceInput) {
      minPriceInput.addEventListener('input', renderResults);
    }
    if (maxPriceInput) {
      maxPriceInput.addEventListener('input', renderResults);
    }

    if (clearAllFiltersBtn) {
      clearAllFiltersBtn.addEventListener('click', resetAllFilters);
    }
    if (headerResetFiltersBtn) {
      headerResetFiltersBtn.addEventListener('click', resetAllFilters);
    }
    if (noResultsResetBtn) {
      noResultsResetBtn.addEventListener('click', resetAllFilters);
    }

    // Collapsible Filter Sidebar for Mobile
    if (mobileFilterToggleBtn && filterSidebar) {
      mobileFilterToggleBtn.addEventListener('click', function () {
        var isOpen = filterSidebar.classList.toggle('is-open');
        mobileFilterToggleBtn.setAttribute(
          'aria-expanded',
          isOpen ? 'true' : 'false'
        );
        var labelEl = document.getElementById('mobile-filter-toggle-text');
        if (labelEl) {
          labelEl.textContent = isOpen ? 'Hide Filters' : 'Show Filters';
        }
      });
    }

    // Initial Hydration
    applyUrlBrandParam();
    updateCompareBar();
    renderResults();
  });
})(window);
