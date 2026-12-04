/**
 * LAPTOPIQ - Stage 4 Laptop Details Page Controller
 * Dynamically reads ?id=<laptopId> from the URL, renders complete categorized
 * specifications, verified official manufacturer links, usage suitability,
 * and Add-to-Compare persistence with localStorage.
 */
(function (global) {
  'use strict';

  var USAGE_EXPLANATIONS = {
    Student: 'Suitable for online classes, assignments, research, spreadsheets and everyday portability.',
    Programming: 'Well equipped for code editors, local builds, terminal multitasking and browser workflows.',
    'Office Work': 'Reliable for documents, video conferencing, slide decks, email and multi-tab business suites.',
    Gaming: 'Configured with graphics and display capabilities suited for PC gaming sessions.',
    'Video Editing': 'Provides processing and memory capacity suited for timeline editing, exports and media rendering.',
    'Graphic Design': 'Paired with display clarity and color-capable hardware for layout, UI and visual creative work.',
    'General Use': 'Balanced everyday laptop for web browsing, streaming, study and household tasks.'
  };

  function safeVal(value, fallback) {
    if (value === null || value === undefined || String(value).trim() === '') {
      return fallback || 'Not available';
    }
    return String(value);
  }

  function createLaptopSvgPlaceholder(modelName) {
    var wrap = document.createElement('div');
    wrap.className = 'details-image-unavailable';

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
    title.className = 'details-unavailable-title';
    title.textContent = 'Image Unavailable';

    var sub = document.createElement('span');
    sub.className = 'details-unavailable-sub';
    sub.textContent = modelName || 'Product photo unavailable';

    wrap.appendChild(svg);
    wrap.appendChild(title);
    wrap.appendChild(sub);
    return wrap;
  }

  function createExternalIcon() {
    var svgNS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('width', '15');
    svg.setAttribute('height', '15');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('aria-hidden', 'true');

    var path = document.createElementNS(svgNS, 'path');
    path.setAttribute('d', 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6');
    svg.appendChild(path);

    var poly = document.createElementNS(svgNS, 'polyline');
    poly.setAttribute('points', '15 3 21 3 21 9');
    svg.appendChild(poly);

    var line = document.createElementNS(svgNS, 'line');
    line.setAttribute('x1', '10');
    line.setAttribute('y1', '14');
    line.setAttribute('x2', '21');
    line.setAttribute('y2', '3');
    svg.appendChild(line);

    return svg;
  }

  function renderSpecGroup(titleText, rows, isWide) {
    var card = document.createElement('article');
    card.className = isWide
      ? 'spec-group-card spec-group-card--wide'
      : 'spec-group-card';

    var heading = document.createElement('h3');
    heading.className = 'spec-group-title';
    heading.textContent = titleText;
    card.appendChild(heading);

    var dl = document.createElement('dl');
    dl.className = 'spec-rows-list';

    rows.forEach(function (pair) {
      var row = document.createElement('div');
      row.className = 'spec-detail-row';

      var dt = document.createElement('dt');
      dt.className = 'spec-detail-label';
      dt.textContent = pair[0];

      var dd = document.createElement('dd');
      var valueText = safeVal(pair[1], 'Not available');
      dd.className =
        valueText === 'Not available'
          ? 'spec-detail-value is-muted'
          : 'spec-detail-value';
      dd.textContent = valueText;

      row.appendChild(dt);
      row.appendChild(dd);
      dl.appendChild(row);
    });

    card.appendChild(dl);
    return card;
  }

  function buildUsageReason(category, laptop) {
    if (category === 'Gaming' && /rtx|gtx/i.test(laptop.graphics || '')) {
      return (
        'Dedicated ' +
        laptop.graphics +
        ' graphics and ' +
        safeVal(laptop.refreshRate, 'high-clarity') +
        ' display support smooth gaming frame rates.'
      );
    }
    if (category === 'Video Editing' && laptop.ram >= 16) {
      return (
        laptop.ram +
        ' GB memory paired with ' +
        safeVal(laptop.processor) +
        ' handles multi-track timelines and exports.'
      );
    }
    if (category === 'Programming' && laptop.ram >= 16) {
      return (
        laptop.ram +
        ' GB RAM and ' +
        safeVal(laptop.storage) +
        ' fast storage comfortably run IDEs, containers and compilers.'
      );
    }
    if (category === 'Student') {
      return (
        'At ' +
        safeVal(laptop.weight) +
        ' with ' +
        safeVal(laptop.operatingSystem) +
        ', it covers coursework, notes and everyday portability.'
      );
    }
    return USAGE_EXPLANATIONS[category] || 'Matches this usage profile based on its hardware configuration.';
  }

  document.addEventListener('DOMContentLoaded', function () {
    var api = global.LaptopIQ;
    var laptops = Array.isArray(global.LAPTOPS_DATA) ? global.LAPTOPS_DATA : [];
    var container = document.getElementById('details-root');
    if (!container || !api) {
      return;
    }

    var params = new URLSearchParams(global.location.search);
    var laptopId = params.get('id');
    var laptop = laptops.find(function (item) {
      return item.id === laptopId;
    });

    if (!laptop) {
      document.title = 'Laptop Not Found — LAPTOPIQ';
      container.innerHTML = '';

      var notFound = document.createElement('section');
      notFound.className = 'details-not-found';

      var iconBox = document.createElement('div');
      iconBox.className = 'details-not-found-icon';
      iconBox.innerHTML =
        '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>';

      var h1 = document.createElement('h1');
      h1.textContent = 'Laptop not found.';

      var msg = document.createElement('p');
      msg.textContent = laptopId
        ? 'No laptop in the 50-model LAPTOPIQ catalog matches "' +
          laptopId +
          '". Please return to Explore Laptops to select a valid model.'
        : 'No laptop was selected. Browse the catalog on Explore Laptops to view full specifications.';

      var backBtn = document.createElement('a');
      backBtn.href = 'search.html';
      backBtn.className = 'btn btn-primary';
      backBtn.textContent = 'Back to Explore Laptops';

      notFound.appendChild(iconBox);
      notFound.appendChild(h1);
      notFound.appendChild(msg);
      notFound.appendChild(backBtn);
      container.appendChild(notFound);
      return;
    }

    // Update browser document title dynamically
    document.title = laptop.model + ' — LAPTOPIQ';
    container.innerHTML = '';

    // 1. Breadcrumb Navigation
    var breadcrumb = document.createElement('nav');
    breadcrumb.className = 'details-breadcrumb';
    breadcrumb.setAttribute('aria-label', 'Breadcrumb');

    var homeLink = document.createElement('a');
    homeLink.href = 'dashboard.html';
    homeLink.textContent = 'Home';

    var sep1 = document.createElement('span');
    sep1.className = 'breadcrumb-sep';
    sep1.textContent = '/';

    var exploreLink = document.createElement('a');
    exploreLink.href = 'search.html';
    exploreLink.textContent = 'Explore Laptops';

    var sep2 = document.createElement('span');
    sep2.className = 'breadcrumb-sep';
    sep2.textContent = '/';

    var brandLink = document.createElement('a');
    brandLink.href = 'search.html?brand=' + encodeURIComponent(laptop.brand);
    brandLink.textContent = laptop.brand;

    var sep3 = document.createElement('span');
    sep3.className = 'breadcrumb-sep';
    sep3.textContent = '/';

    var currentSpan = document.createElement('span');
    currentSpan.textContent = laptop.model;

    breadcrumb.appendChild(homeLink);
    breadcrumb.appendChild(sep1);
    breadcrumb.appendChild(exploreLink);
    breadcrumb.appendChild(sep2);
    breadcrumb.appendChild(brandLink);
    breadcrumb.appendChild(sep3);
    breadcrumb.appendChild(currentSpan);
    container.appendChild(breadcrumb);

    // 2. Top Product Summary Card
    var heroCard = document.createElement('section');
    heroCard.className = 'details-hero-card';

    // Left: Product Image Stage (object-fit: contain + honest fallback via shared handler)
    var mediaStage = document.createElement('div');
    mediaStage.className = 'details-media-stage';
    if (typeof api.mountLaptopMedia === 'function') {
      api.mountLaptopMedia(mediaStage, laptop, {
        imgClass: 'details-media-img',
        unavailableClass: 'details-image-unavailable',
        titleClass: 'details-unavailable-title',
        subClass: 'details-unavailable-sub',
        showModelSubtitle: true,
        lazy: false
      });
    } else {
      mediaStage.appendChild(createLaptopSvgPlaceholder(laptop.model));
    }

    // Right: Summary Details
    var summaryCol = document.createElement('div');
    summaryCol.className = 'details-summary-col';

    var brandLine = document.createElement('div');
    brandLine.className = 'details-brand-line';
    brandLine.textContent =
      safeVal(laptop.brand) +
      (laptop.category ? ' · ' + laptop.category : '');
    summaryCol.appendChild(brandLine);

    var modelH1 = document.createElement('h1');
    modelH1.className = 'details-model-title';
    modelH1.textContent = safeVal(laptop.model);
    summaryCol.appendChild(modelH1);

    var priceBox = document.createElement('div');
    priceBox.className = 'details-price-box';

    var priceVal = document.createElement('span');
    priceVal.className = 'details-price-value';
    priceVal.textContent = api.formatInrPrice(laptop.price);

    var priceNote = document.createElement('span');
    priceNote.className = 'details-price-note';
    priceNote.textContent = laptop.isDemoPrice
      ? 'Sample / Demo Price (reference value)'
      : 'Reference Price';

    priceBox.appendChild(priceVal);
    priceBox.appendChild(priceNote);
    summaryCol.appendChild(priceBox);

    var descEl = document.createElement('p');
    descEl.className = 'details-description';
    descEl.textContent = safeVal(laptop.description);
    summaryCol.appendChild(descEl);

    // Quick Hardware Summary Tiles
    var quickGrid = document.createElement('div');
    quickGrid.className = 'details-quick-specs';
    [
      ['Processor', safeVal(laptop.processor)],
      ['Memory', laptop.ram ? laptop.ram + ' GB RAM' : 'Not available'],
      ['Storage', safeVal(laptop.storage)],
      ['Graphics', safeVal(laptop.graphics)]
    ].forEach(function (item) {
      var box = document.createElement('div');
      box.className = 'quick-spec-item';

      var lbl = document.createElement('span');
      lbl.className = 'quick-spec-label';
      lbl.textContent = item[0];

      var val = document.createElement('span');
      val.className = 'quick-spec-val';
      val.textContent = item[1];

      box.appendChild(lbl);
      box.appendChild(val);
      quickGrid.appendChild(box);
    });
    summaryCol.appendChild(quickGrid);

    // Action Buttons & External Official Website Panel
    var actionsBlock = document.createElement('div');
    actionsBlock.className = 'details-actions-block';

    var primaryActions = document.createElement('div');
    primaryActions.className = 'details-primary-actions';

    var addCompareBtn = document.createElement('button');
    addCompareBtn.type = 'button';
    addCompareBtn.className = 'btn btn-primary';

    var goCompareLink = document.createElement('a');
    goCompareLink.href = 'compare.html';
    goCompareLink.className = 'btn btn-secondary';

    var backExploreLink = document.createElement('a');
    backExploreLink.href = 'search.html';
    backExploreLink.className = 'btn btn-ghost';
    backExploreLink.textContent = 'Back to Explore';

    var feedbackEl = document.createElement('div');
    feedbackEl.className = 'details-feedback is-hidden';
    feedbackEl.setAttribute('role', 'status');

    function syncCompareButtons() {
      var ids = api.getCompareIds();
      var inCompare = ids.indexOf(laptop.id) !== -1;
      addCompareBtn.textContent = inCompare
        ? 'Added to Compare'
        : 'Add to Compare';
      addCompareBtn.disabled = false;
      goCompareLink.textContent = 'Go to Compare (' + ids.length + '/2)';
    }

    function showFeedback(text, tone) {
      feedbackEl.textContent = text;
      feedbackEl.className =
        'details-feedback ' +
        (tone === 'success'
          ? 'details-feedback-success'
          : 'details-feedback-warning');
    }

    addCompareBtn.addEventListener('click', function () {
      var res = api.addToCompare(laptop.id);
      syncCompareButtons();

      if (res.status === 'added') {
        showFeedback(
          laptop.model +
            ' added to comparison (' +
            res.count +
            '/2 selected).',
          'success'
        );
      } else if (res.status === 'duplicate') {
        showFeedback(
          laptop.model + ' is already selected in your comparison queue.',
          'warning'
        );
      } else if (res.status === 'full') {
        showFeedback(
          'Maximum 2 laptops can be compared at once. Remove one on the Compare page first.',
          'warning'
        );
      }
    });

    syncCompareButtons();
    primaryActions.appendChild(addCompareBtn);
    primaryActions.appendChild(goCompareLink);
    primaryActions.appendChild(backExploreLink);
    actionsBlock.appendChild(primaryActions);
    actionsBlock.appendChild(feedbackEl);

    // Verified External Links Panel (hides unverified Flipkart/Amazon links)
    var externalPanel = document.createElement('div');
    externalPanel.className = 'details-external-panel';

    var extHeading = document.createElement('p');
    extHeading.className = 'details-external-heading';
    extHeading.textContent = 'Verified External Product Links (Opens in New Tab)';
    externalPanel.appendChild(extHeading);

    var extLinksRow = document.createElement('div');
    extLinksRow.className = 'details-external-links';

    var externalStores = [
      { label: 'View on Flipkart', url: laptop.flipkartUrl },
      { label: 'View on Amazon', url: laptop.amazonUrl },
      { label: 'Official Website', url: laptop.manufacturerUrl }
    ].filter(function (linkItem) {
      return typeof linkItem.url === 'string' && linkItem.url.trim() !== '';
    });

    if (externalStores.length > 0) {
      externalStores.forEach(function (store) {
        var anchor = document.createElement('a');
        anchor.href = store.url;
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
        anchor.className = 'btn btn-external btn-sm';

        var span = document.createElement('span');
        span.textContent = store.label;

        anchor.appendChild(span);
        anchor.appendChild(createExternalIcon());
        extLinksRow.appendChild(anchor);
      });
      externalPanel.appendChild(extLinksRow);
    }

    var extDisclaimer = document.createElement('p');
    extDisclaimer.className = 'details-external-disclaimer';
    extDisclaimer.textContent =
      'Only verified official brand/product links are shown. Unverified Flipkart and Amazon store links are hidden rather than invented.';
    externalPanel.appendChild(extDisclaimer);

    actionsBlock.appendChild(externalPanel);
    summaryCol.appendChild(actionsBlock);

    heroCard.appendChild(mediaStage);
    heroCard.appendChild(summaryCol);
    container.appendChild(heroCard);

    // 3. Complete Specifications Section
    var specsHeader = document.createElement('div');
    specsHeader.className = 'details-section-header';

    var specsTitle = document.createElement('h2');
    specsTitle.className = 'details-section-title';
    specsTitle.textContent = 'Complete Hardware Specifications';

    var specsSub = document.createElement('p');
    specsSub.className = 'details-section-subtitle';
    specsSub.textContent =
      'Verified technical specifications grouped by subsystem. Fields without confirmed manufacturer data display "Not available".';

    specsHeader.appendChild(specsTitle);
    specsHeader.appendChild(specsSub);
    container.appendChild(specsHeader);

    var specsGrid = document.createElement('section');
    specsGrid.className = 'specs-groups-grid';
    specsGrid.setAttribute('aria-label', 'Complete Specifications');

    specsGrid.appendChild(
      renderSpecGroup('Basic Info', [
        ['Brand', laptop.brand],
        ['Model', laptop.model],
        ['Category', laptop.category],
        ['Operating System', laptop.operatingSystem]
      ])
    );

    specsGrid.appendChild(
      renderSpecGroup('Processor', [
        ['Processor Model', laptop.processor],
        ['Processor Brand', laptop.processorBrand],
        ['Processor Series', laptop.processorSeries]
      ])
    );

    specsGrid.appendChild(
      renderSpecGroup('Memory', [
        ['RAM Capacity', laptop.ram ? laptop.ram + ' GB' : 'Not available'],
        ['Memory Details', laptop.ramType]
      ])
    );

    specsGrid.appendChild(
      renderSpecGroup('Storage', [
        ['Storage Capacity', laptop.storage],
        ['Storage Type', laptop.storageType]
      ])
    );

    specsGrid.appendChild(
      renderSpecGroup('Graphics', [
        ['Graphics Processor', laptop.graphics],
        ['Graphics Tier', laptop.graphicsCategory]
      ])
    );

    specsGrid.appendChild(
      renderSpecGroup('Display', [
        ['Display Summary', laptop.display],
        ['Resolution', laptop.resolution],
        ['Refresh Rate', laptop.refreshRate],
        ['Panel Type', laptop.panelType]
      ])
    );

    specsGrid.appendChild(
      renderSpecGroup('Battery', [
        ['Battery Capacity', laptop.battery]
      ])
    );

    specsGrid.appendChild(
      renderSpecGroup(
        'Other Info',
        [
          ['Weight', laptop.weight],
          ['Connectivity & Ports', laptop.connectivity],
          ['Key Features', laptop.features]
        ],
        false
      )
    );

    container.appendChild(specsGrid);

    // 4. Usage Suitability Section ("Who Is This Laptop Suitable For?")
    var suitabilitySection = document.createElement('section');
    suitabilitySection.className = 'suitability-section';

    var suitTitle = document.createElement('h2');
    suitTitle.className = 'details-section-title';
    suitTitle.textContent = 'Who Is This Laptop Suitable For?';

    var suitSub = document.createElement('p');
    suitSub.className = 'details-section-subtitle';
    suitSub.textContent =
      'Recommended usage categories derived directly from the hardware configuration of ' +
      laptop.model +
      '.';

    var suitGrid = document.createElement('div');
    suitGrid.className = 'suitability-grid';

    var usages = Array.isArray(laptop.usage) ? laptop.usage : [];
    if (usages.length === 0) {
      var emptyCard = document.createElement('div');
      emptyCard.className = 'suitability-card';
      emptyCard.textContent = 'Usage categories are Not available for this model.';
      suitGrid.appendChild(emptyCard);
    } else {
      usages.forEach(function (category) {
        var card = document.createElement('article');
        card.className = 'suitability-card';

        var cardTitle = document.createElement('h3');
        cardTitle.className = 'suitability-card-title';
        cardTitle.textContent = category;

        var cardDesc = document.createElement('p');
        cardDesc.className = 'suitability-card-desc';
        cardDesc.textContent = buildUsageReason(category, laptop);

        card.appendChild(cardTitle);
        card.appendChild(cardDesc);
        suitGrid.appendChild(card);
      });
    }

    suitabilitySection.appendChild(suitTitle);
    suitabilitySection.appendChild(suitSub);
    suitabilitySection.appendChild(suitGrid);
    container.appendChild(suitabilitySection);
  });
})(window);
