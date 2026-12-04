/**
 * LAPTOPIQ - Stage 5 Laptop Comparison Engine
 * Modular side-by-side hardware evaluation, balanced overall winner scoring,
 * category-wise recommendations, and localStorage state management.
 */
(function (global) {
  'use strict';

  /* ==========================================================================
     Parsing & Hardware Scoring Helpers
     ========================================================================== */
  function hasValue(val) {
    if (val === null || val === undefined) {
      return false;
    }
    var str = String(val).trim();
    return str !== '' && str.toLowerCase() !== 'not available';
  }

  function safeText(val) {
    return hasValue(val) ? String(val) : 'Not available';
  }

  function parseStorageGb(storageText) {
    if (!hasValue(storageText)) {
      return null;
    }
    var match = String(storageText).match(/([\d.]+)\s*(TB|GB)/i);
    if (!match) {
      return null;
    }
    var num = parseFloat(match[1]);
    return match[2].toUpperCase() === 'TB' ? num * 1024 : num;
  }

  function parseNumericUnit(text) {
    if (!hasValue(text)) {
      return null;
    }
    var match = String(text).match(/([\d.]+)/);
    return match ? parseFloat(match[1]) : null;
  }

  function getProcessorTierScore(laptop) {
    if (!hasValue(laptop.processor) && !hasValue(laptop.processorSeries)) {
      return null;
    }
    var proc = hasValue(laptop.processor) ? String(laptop.processor).toLowerCase() : '';
    var series = hasValue(laptop.processorSeries) ? String(laptop.processorSeries).toLowerCase() : '';

    var score = 0;
    if (/i9|ryzen 9|m3 max|m3 pro|m2 pro|m2 max/.test(proc) || series.indexOf('i9') !== -1 || series.indexOf('ryzen 9') !== -1) {
      score = 92;
    } else if (/core ultra 7|i7|ryzen 7/.test(proc) || series.indexOf('i7') !== -1 || series.indexOf('ryzen 7') !== -1) {
      score = 78;
    } else if (/apple m3/.test(proc)) {
      score = 80;
    } else if (/apple m2/.test(proc)) {
      score = 72;
    } else if (/core ultra 5|i5|ryzen 5/.test(proc) || series.indexOf('i5') !== -1 || series.indexOf('ryzen 5') !== -1) {
      score = 60;
    } else if (/i3|ryzen 3/.test(proc) || series.indexOf('i3') !== -1 || series.indexOf('ryzen 3') !== -1) {
      score = 38;
    } else {
      score = 50;
    }

    // Performance suffix bonuses
    if (/\bhx\b/.test(proc)) {
      score += 10;
    } else if (/\bhs\b|\bh\b/.test(proc)) {
      score += 6;
    } else if (/\bp\b/.test(proc)) {
      score += 3;
    }

    // Generation bonus
    if (/14\d{3}|89\d{2}|ultra/.test(proc)) {
      score += 4;
    } else if (/13\d{3}|7\d{3}/.test(proc)) {
      score += 2;
    }

    return score;
  }

  function getGraphicsScore(laptop) {
    if (!hasValue(laptop.graphics) && !hasValue(laptop.graphicsCategory)) {
      return null;
    }
    var gpu = hasValue(laptop.graphics) ? String(laptop.graphics).toLowerCase() : '';
    var tier = hasValue(laptop.graphicsCategory) ? String(laptop.graphicsCategory).toLowerCase() : '';
    if (/rtx\s*4070/.test(gpu)) return 96;
    if (/rtx\s*4060/.test(gpu)) return 88;
    if (/rtx\s*4050/.test(gpu)) return 78;
    if (/rtx\s*3050/.test(gpu)) return 68;
    if (/gtx\s*1650/.test(gpu) || tier.indexOf('nvidia gtx') !== -1) return 54;
    if (/18-core/.test(gpu)) return 72;
    if (/10-core/.test(gpu)) return 52;
    if (/apple/.test(gpu)) return 46;
    if (/intel arc/.test(gpu) || /780m/.test(gpu)) return 44;
    if (/iris xe|radeon/.test(gpu)) return 32;
    if (/uhd|integrated/.test(gpu)) return 20;
    return 30;
  }

  /* ==========================================================================
     Required Modular Comparison Functions
     ========================================================================== */
  function getSelectedLaptops() {
    var api = global.LaptopIQ;
    var catalog = Array.isArray(global.LAPTOPS_DATA) ? global.LAPTOPS_DATA : [];
    if (!api) {
      return [];
    }
    var ids = api.getCompareIds();
    return ids
      .map(function (id) {
        return catalog.find(function (item) {
          return item.id === id;
        }) || null;
      })
      .filter(Boolean);
  }

  function comparePrices(a, b) {
    var p1 = typeof a.price === 'number' && isFinite(a.price) && a.price > 0 ? a.price : null;
    var p2 = typeof b.price === 'number' && isFinite(b.price) && b.price > 0 ? b.price : null;
    if (p1 === null || p2 === null) {
      return { winner: 0, label: 'Not available', diff: null, p1: p1, p2: p2 };
    }
    var diff = Math.abs(p1 - p2);
    if (p1 === p2) {
      return { winner: 0, label: 'Same Demo Price', diff: 0, p1: p1, p2: p2 };
    }
    return {
      winner: p1 < p2 ? 1 : 2,
      label: (p1 < p2 ? a.model : b.model) + ' (More Affordable)',
      diff: diff,
      p1: p1,
      p2: p2
    };
  }

  function compareRAM(a, b) {
    var r1 = typeof a.ram === 'number' && isFinite(a.ram) && a.ram > 0 ? a.ram : null;
    var r2 = typeof b.ram === 'number' && isFinite(b.ram) && b.ram > 0 ? b.ram : null;
    if (r1 === null || r2 === null) {
      return { winner: 0, label: 'Not available', status: 'na' };
    }
    if (r1 === r2) {
      return { winner: 0, label: 'Tie (' + r1 + ' GB)', status: 'tie' };
    }
    return {
      winner: r1 > r2 ? 1 : 2,
      label: r1 > r2 ? a.model : b.model,
      status: 'win'
    };
  }

  function compareStorage(a, b) {
    var s1 = parseStorageGb(a.storage);
    var s2 = parseStorageGb(b.storage);
    if (s1 === null || s2 === null) {
      return { winner: 0, label: 'Not available', status: 'na' };
    }
    if (s1 === s2) {
      return { winner: 0, label: 'Tie (' + a.storage + ')', status: 'tie' };
    }
    return {
      winner: s1 > s2 ? 1 : 2,
      label: s1 > s2 ? a.model : b.model,
      status: 'win'
    };
  }

  function compareProcessors(a, b) {
    var s1 = getProcessorTierScore(a);
    var s2 = getProcessorTierScore(b);
    if (s1 === null || s2 === null) {
      return { winner: 0, label: 'Not available', status: 'na' };
    }
    if (Math.abs(s1 - s2) <= 2) {
      return { winner: 0, label: 'Comparable Performance', status: 'tie' };
    }
    return {
      winner: s1 > s2 ? 1 : 2,
      label: s1 > s2 ? a.model : b.model,
      status: 'win'
    };
  }

  function compareGraphics(a, b) {
    var g1 = getGraphicsScore(a);
    var g2 = getGraphicsScore(b);
    if (g1 === null || g2 === null) {
      return { winner: 0, label: 'Not available', status: 'na' };
    }
    if (Math.abs(g1 - g2) <= 4) {
      return { winner: 0, label: 'Similar Graphics Tier', status: 'tie' };
    }
    return {
      winner: g1 > g2 ? 1 : 2,
      label: g1 > g2 ? a.model : b.model,
      status: 'win'
    };
  }

  function compareUsageSuitability(a, b) {
    var u1 = Array.isArray(a.usage) ? a.usage : [];
    var u2 = Array.isArray(b.usage) ? b.usage : [];
    if (!u1.length || !u2.length) {
      return { winner: 0, label: 'Not available', status: 'na' };
    }
    if (u1.length === u2.length) {
      return { winner: 0, label: 'Depends on Preference', status: 'tie' };
    }
    return {
      winner: u1.length > u2.length ? 1 : 2,
      label: (u1.length > u2.length ? a.model : b.model) + ' (Broader Usage Fit)',
      status: 'win'
    };
  }

  /**
   * Balanced overall evaluation across specs and price-to-spec value.
   * Returns a tie fallback if scores balance out within threshold.
   */
  function generateOverallResult(a, b) {
    function scoreLaptop(laptop) {
      var cpu = getProcessorTierScore(laptop) || 40;
      var gpu = getGraphicsScore(laptop) || 20;
      var ramPts = Math.min((laptop.ram || 8) * 1.6, 55);
      var storageGb = parseStorageGb(laptop.storage) || 256;
      var storagePts = Math.min((storageGb / 1024) * 18, 28);
      var batteryWh = parseNumericUnit(laptop.battery) || 45;
      var batteryPts = Math.min(batteryWh * 0.28, 26);
      var weightKg = parseNumericUnit(laptop.weight) || 1.8;
      var portabilityPts = Math.max(0, 24 - (weightKg - 1.0) * 10);
      var refreshHz = parseNumericUnit(laptop.refreshRate) || 60;
      var displayPts = refreshHz >= 120 ? 12 : 6;
      if (/oled|amoled|xdr|retina/i.test(String(laptop.display || '') + ' ' + String(laptop.panelType || ''))) {
        displayPts += 10;
      }

      var rawSpecScore = cpu * 0.8 + gpu * 0.65 + ramPts + storagePts + batteryPts + portabilityPts + displayPts;
      var price = typeof laptop.price === 'number' && laptop.price > 0 ? laptop.price : null;
      // Value adjustment rewards strong specs at accessible demo price without dominating workstation power
      var valueEfficiency = price ? Math.min(35, (rawSpecScore / (price / 10000)) * 2.1) : 0;

      return {
        total: rawSpecScore + valueEfficiency,
        rawSpec: rawSpecScore,
        cpu: cpu,
        gpu: gpu,
        ram: laptop.ram || 0,
        storageGb: storageGb,
        batteryWh: batteryWh,
        weightKg: weightKg
      };
    }

    var sA = scoreLaptop(a);
    var sB = scoreLaptop(b);
    var diff = Math.abs(sA.total - sB.total);

    if (diff < 12) {
      return {
        isTie: true,
        winnerIndex: 0,
        winner: null,
        headline: 'Balanced Tie — Different Strengths',
        explanation:
          'Both laptops have different strengths. There is no clear overall winner based on the available information.',
        advantages: [
          a.model + ': ' + safeText(a.processor) + ', ' + safeText(a.ram) + ' GB RAM, ' + safeText(a.graphics) + ', ' + safeText(a.weight),
          b.model + ': ' + safeText(b.processor) + ', ' + safeText(b.ram) + ' GB RAM, ' + safeText(b.graphics) + ', ' + safeText(b.weight)
        ]
      };
    }

    var winIndex = sA.total > sB.total ? 1 : 2;
    var winner = winIndex === 1 ? a : b;
    var runner = winIndex === 1 ? b : a;
    var wScore = winIndex === 1 ? sA : sB;
    var rScore = winIndex === 1 ? sB : sA;

    var advantages = [];
    if (wScore.cpu > rScore.cpu + 3) {
      advantages.push('Stronger processor tier (' + winner.processor + ' vs ' + runner.processor + ')');
    }
    if (wScore.gpu > rScore.gpu + 8) {
      advantages.push('Higher graphics capability (' + winner.graphics + ' vs ' + runner.graphics + ')');
    }
    if ((winner.ram || 0) > (runner.ram || 0)) {
      advantages.push('Larger memory capacity (' + winner.ram + ' GB RAM vs ' + runner.ram + ' GB)');
    }
    if (wScore.storageGb > rScore.storageGb) {
      advantages.push('More SSD storage capacity (' + winner.storage + ' vs ' + runner.storage + ')');
    }
    if (wScore.batteryWh > rScore.batteryWh + 5) {
      advantages.push('Larger battery capacity (' + winner.battery + ' vs ' + runner.battery + ')');
    }
    if (wScore.weightKg < rScore.weightKg - 0.25) {
      advantages.push('Lighter portability (' + winner.weight + ' vs ' + runner.weight + ')');
    }
    if (winner.price && runner.price && winner.price < runner.price) {
      advantages.push('More affordable Sample / Demo Price (' + global.LaptopIQ.formatInrPrice(winner.price) + ')');
    }

    if (advantages.length === 0) {
      advantages.push('Better overall balance across CPU, memory, display quality and Sample / Demo Price value.');
    }

    return {
      isTie: false,
      winnerIndex: winIndex,
      winner: winner,
      headline: 'Best Overall Choice: ' + winner.model,
      explanation:
        winner.model +
        ' earns the stronger overall score when balancing processor tier, memory, graphics capability, battery/portability and Sample / Demo Price value against ' +
        runner.model +
        '.',
      advantages: advantages
    };
  }

  /**
   * Generates category-specific winners across all 6 required use cases.
   */
  function generateCategoryResults(a, b) {
    function pickByScore(title, fn) {
      var rA = fn(a);
      var rB = fn(b);
      if (Math.abs(rA.score - rB.score) <= 3) {
        return {
          category: title,
          winnerName: 'Tie / Both Suitable',
          isTie: true,
          reason: rA.tieReason || ('Both ' + a.model + ' and ' + b.model + ' offer comparable capability for this workload.')
        };
      }
      var win = rA.score > rB.score ? a : b;
      var winRes = rA.score > rB.score ? rA : rB;
      return {
        category: title,
        winnerName: win.model,
        isTie: false,
        reason: winRes.reason
      };
    }

    return [
      pickByScore('Best for Gaming', function (l) {
        var gpu = getGraphicsScore(l) || 20;
        var cpu = getProcessorTierScore(l) || 40;
        var hz = parseNumericUnit(l.refreshRate) || 60;
        var hasGamingTag = Array.isArray(l.usage) && l.usage.indexOf('Gaming') !== -1 ? 12 : 0;
        var score = gpu * 1.4 + cpu * 0.4 + (hz >= 120 ? 15 : 0) + hasGamingTag;
        return {
          score: score,
          reason:
            safeText(l.graphics) +
            ' with ' +
            safeText(l.refreshRate || l.display) +
            ' and ' +
            safeText(l.processor) +
            ' delivers stronger 3D gaming throughput.'
        };
      }),

      pickByScore('Best for Programming', function (l) {
        var cpu = getProcessorTierScore(l) || 40;
        var ram = (l.ram || 8) * 2.2;
        var storage = parseStorageGb(l.storage) >= 512 ? 12 : 4;
        var devTag = Array.isArray(l.usage) && l.usage.indexOf('Programming') !== -1 ? 10 : 0;
        var w = parseNumericUnit(l.weight) || 1.8;
        var port = w <= 1.7 ? 8 : 0;
        return {
          score: cpu + ram + storage + devTag + port,
          reason:
            safeText(l.processor) +
            ', ' +
            (l.ram ? l.ram + ' GB RAM' : 'memory') +
            ' and ' +
            safeText(l.storage) +
            ' handle IDEs, compilers and multitasking smoothly.'
        };
      }),

      pickByScore('Best for Students', function (l) {
        var w = parseNumericUnit(l.weight) || 1.8;
        var batt = parseNumericUnit(l.battery) || 45;
        var price = typeof l.price === 'number' && l.price > 0 ? l.price : 90000;
        var pricePts = Math.max(0, 48 - price / 3500);
        var studentTag = Array.isArray(l.usage) && l.usage.indexOf('Student') !== -1 ? 14 : 0;
        var score = pricePts + Math.max(0, 30 - w * 10) + batt * 0.3 + studentTag;
        return {
          score: score,
          reason:
            'Combines manageable ' +
            safeText(l.weight) +
            ' portability, ' +
            safeText(l.battery) +
            ' battery and student-friendly value (' +
            global.LaptopIQ.formatInrPrice(l.price) +
            ' demo price).'
        };
      }),

      pickByScore('Best for Office Work', function (l) {
        var w = parseNumericUnit(l.weight) || 1.8;
        var batt = parseNumericUnit(l.battery) || 45;
        var ram = l.ram >= 16 ? 18 : l.ram >= 8 ? 12 : 4;
        var officeTag = Array.isArray(l.usage) && l.usage.indexOf('Office Work') !== -1 ? 14 : 0;
        var proOs = /pro|macos/i.test(String(l.operatingSystem || '')) ? 8 : 2;
        return {
          score: Math.max(0, 28 - w * 9) + batt * 0.32 + ram + officeTag + proOs,
          reason:
            safeText(l.operatingSystem) +
            ', ' +
            safeText(l.weight) +
            ' build and ' +
            (l.ram ? l.ram + ' GB RAM' : 'memory') +
            ' support reliable daily office workflows.'
        };
      }),

      pickByScore('Best for Video Editing', function (l) {
        var gpu = getGraphicsScore(l) || 20;
        var cpu = getProcessorTierScore(l) || 40;
        var ram = (l.ram || 8) * 1.9;
        var resBonus = /3k|3\.5k|2\.8k|qhd|wqxga|xdr|oled|amoled|retina/i.test(
          String(l.display || '') + ' ' + String(l.resolution || '')
        )
          ? 16
          : 0;
        var editTag = Array.isArray(l.usage) && l.usage.indexOf('Video Editing') !== -1 ? 12 : 0;
        return {
          score: gpu * 0.9 + cpu * 0.9 + ram + resBonus + editTag,
          reason:
            safeText(l.processor) +
            ', ' +
            safeText(l.graphics) +
            ' and ' +
            safeText(l.display) +
            ' accelerate timeline playback and exports.'
        };
      }),

      pickByScore('Best Budget Option', function (l) {
        var price = typeof l.price === 'number' && l.price > 0 ? l.price : null;
        if (price === null) {
          return { score: 0, reason: 'Sample / Demo Price is Not available.' };
        }
        return {
          score: 1000000 - price,
          tieReason: 'Both laptops share the same Sample / Demo Price.',
          reason:
            'Lower Sample / Demo Price at ' +
            global.LaptopIQ.formatInrPrice(l.price) +
            ', making it the more budget-friendly choice.'
        };
      })
    ];
  }

  /* ==========================================================================
     DOM Rendering Functions
     ========================================================================== */
  function createUnavailablePlaceholder() {
    var wrap = document.createElement('div');
    wrap.className = 'selected-unavailable';
    wrap.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><line x1="2" y1="20" x2="22" y2="20"/></svg><span class="selected-unavailable-title">Image Unavailable</span>';
    return wrap;
  }

  function createSelectionCard(laptop, slotIndex, onRemove) {
    var card = document.createElement('article');
    card.className = 'selected-laptop-card';

    var header = document.createElement('div');
    header.className = 'selected-slot-header';

    var slotLabel = document.createElement('span');
    slotLabel.className = 'selected-slot-label';
    slotLabel.textContent = 'Laptop ' + slotIndex;

    var removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'btn btn-ghost btn-sm';
    removeBtn.textContent = 'Remove';
    removeBtn.addEventListener('click', function () {
      onRemove(laptop.id);
    });

    header.appendChild(slotLabel);
    header.appendChild(removeBtn);
    card.appendChild(header);

    var mediaBox = document.createElement('div');
    mediaBox.className = 'selected-media-box';
    if (global.LaptopIQ && typeof global.LaptopIQ.mountLaptopMedia === 'function') {
      global.LaptopIQ.mountLaptopMedia(mediaBox, laptop, {
        imgClass: 'selected-media-img',
        unavailableClass: 'selected-unavailable',
        titleClass: 'selected-unavailable-title',
        showModelSubtitle: false,
        lazy: true
      });
    } else {
      mediaBox.appendChild(createUnavailablePlaceholder());
    }
    card.appendChild(mediaBox);

    var body = document.createElement('div');
    body.className = 'selected-card-body';

    var brand = document.createElement('div');
    brand.className = 'selected-brand';
    brand.textContent = safeText(laptop.brand);
    body.appendChild(brand);

    var model = document.createElement('h2');
    model.className = 'selected-model';
    model.textContent = safeText(laptop.model);
    body.appendChild(model);

    var priceRow = document.createElement('div');
    priceRow.className = 'selected-price-row';

    var priceVal = document.createElement('span');
    priceVal.className = 'selected-price-val';
    priceVal.textContent = global.LaptopIQ.formatInrPrice(laptop.price);

    var demoNote = document.createElement('span');
    demoNote.className = 'selected-demo-note';
    demoNote.textContent = laptop.isDemoPrice ? 'Sample / Demo Price' : 'Reference Price';

    priceRow.appendChild(priceVal);
    priceRow.appendChild(demoNote);
    body.appendChild(priceRow);

    var miniSpecs = document.createElement('ul');
    miniSpecs.className = 'selected-mini-specs';
    [
      ['Processor', safeText(laptop.processor)],
      ['RAM & Storage', (laptop.ram ? laptop.ram + ' GB' : 'Not available') + ' · ' + safeText(laptop.storage)],
      ['Graphics', safeText(laptop.graphics)]
    ].forEach(function (pair) {
      var li = document.createElement('li');
      li.innerHTML = '<strong>' + pair[0] + ':</strong> ';
      li.appendChild(document.createTextNode(pair[1]));
      miniSpecs.appendChild(li);
    });
    body.appendChild(miniSpecs);

    var footer = document.createElement('div');
    footer.className = 'selected-card-footer';

    var detailsLink = document.createElement('a');
    detailsLink.href = 'details.html?id=' + encodeURIComponent(laptop.id);
    detailsLink.className = 'btn btn-secondary btn-sm';
    detailsLink.textContent = 'View Details';

    footer.appendChild(detailsLink);
    body.appendChild(footer);
    card.appendChild(body);
    return card;
  }

  function renderComparisonTable(a, b) {
    var tableSection = document.createElement('section');
    tableSection.className = 'compare-table-section';

    var heading = document.createElement('h2');
    heading.className = 'result-block-heading';
    heading.textContent = 'Side-by-Side Specifications Comparison';

    var sub = document.createElement('p');
    sub.className = 'result-block-sub';
    sub.textContent = 'Direct hardware comparison across 13 key specification categories.';

    var wrap = document.createElement('div');
    wrap.className = 'compare-table-wrap';

    var table = document.createElement('table');
    table.className = 'compare-table';

    var thead = document.createElement('thead');
    var headRow = document.createElement('tr');
    ['Specification', a.model, b.model, 'Better Option'].forEach(function (colText) {
      var th = document.createElement('th');
      th.scope = 'col';
      th.textContent = colText;
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    table.appendChild(thead);

    var priceCmp = comparePrices(a, b);
    var procCmp = compareProcessors(a, b);
    var ramCmp = compareRAM(a, b);
    var storCmp = compareStorage(a, b);
    var gfxCmp = compareGraphics(a, b);
    var usageCmp = compareUsageSuitability(a, b);

    // Battery & Weight & Display comparisons
    var b1 = parseNumericUnit(a.battery);
    var b2 = parseNumericUnit(b.battery);
    var battCmp =
      b1 === null || b2 === null
        ? { winner: 0, label: 'Not available', status: 'na' }
        : b1 === b2
          ? { winner: 0, label: 'Tie (' + a.battery + ')', status: 'tie' }
          : { winner: b1 > b2 ? 1 : 2, label: b1 > b2 ? a.model : b.model, status: 'win' };

    var w1 = parseNumericUnit(a.weight);
    var w2 = parseNumericUnit(b.weight);
    var weightCmp =
      w1 === null || w2 === null
        ? { winner: 0, label: 'Not available', status: 'na' }
        : Math.abs(w1 - w2) < 0.05
          ? { winner: 0, label: 'Tie', status: 'tie' }
          : {
              winner: w1 < w2 ? 1 : 2,
              label: (w1 < w2 ? a.model : b.model) + ' (Lighter)',
              status: 'win'
            };

    var rows = [
      {
        spec: 'Brand',
        v1: safeText(a.brand),
        v2: safeText(b.brand),
        cmp: { winner: 0, label: 'Depends on Preference', status: 'tie' }
      },
      {
        spec: 'Model',
        v1: safeText(a.model),
        v2: safeText(b.model),
        cmp: { winner: 0, label: 'Depends on Preference', status: 'tie' }
      },
      {
        spec: 'Price (Sample / Demo)',
        v1: global.LaptopIQ.formatInrPrice(a.price),
        v2: global.LaptopIQ.formatInrPrice(b.price),
        cmp:
          priceCmp.diff === null
            ? { winner: 0, label: 'Not available', status: 'na' }
            : priceCmp.winner === 0
              ? { winner: 0, label: 'Tie', status: 'tie' }
              : { winner: priceCmp.winner, label: priceCmp.label, status: 'win' }
      },
      {
        spec: 'Processor',
        v1: safeText(a.processor),
        v2: safeText(b.processor),
        cmp: procCmp
      },
      {
        spec: 'Processor Series',
        v1: safeText(a.processorSeries),
        v2: safeText(b.processorSeries),
        cmp: procCmp
      },
      {
        spec: 'RAM',
        v1: a.ram ? a.ram + ' GB' : 'Not available',
        v2: b.ram ? b.ram + ' GB' : 'Not available',
        cmp: ramCmp
      },
      {
        spec: 'Storage',
        v1: safeText(a.storage),
        v2: safeText(b.storage),
        cmp: storCmp
      },
      {
        spec: 'Graphics',
        v1: safeText(a.graphics),
        v2: safeText(b.graphics),
        cmp: gfxCmp
      },
      {
        spec: 'Display Size & Panel',
        v1: safeText(a.display),
        v2: safeText(b.display),
        cmp: {
          winner: 0,
          label: !hasValue(a.display) || !hasValue(b.display) ? 'Not available' : 'Depends on Preference',
          status: !hasValue(a.display) || !hasValue(b.display) ? 'na' : 'tie'
        }
      },
      {
        spec: 'Battery Capacity',
        v1: safeText(a.battery),
        v2: safeText(b.battery),
        cmp: battCmp
      },
      {
        spec: 'Operating System',
        v1: safeText(a.operatingSystem),
        v2: safeText(b.operatingSystem),
        cmp: {
          winner: 0,
          label: !hasValue(a.operatingSystem) || !hasValue(b.operatingSystem) ? 'Not available' : 'Depends on Preference',
          status: !hasValue(a.operatingSystem) || !hasValue(b.operatingSystem) ? 'na' : 'tie'
        }
      },
      {
        spec: 'Weight',
        v1: safeText(a.weight),
        v2: safeText(b.weight),
        cmp: weightCmp
      },
      {
        spec: 'Usage Categories',
        v1: Array.isArray(a.usage) && a.usage.length ? a.usage.join(', ') : 'Not available',
        v2: Array.isArray(b.usage) && b.usage.length ? b.usage.join(', ') : 'Not available',
        cmp: usageCmp
      }
    ];

    var tbody = document.createElement('tbody');
    rows.forEach(function (row) {
      var tr = document.createElement('tr');

      var tdSpec = document.createElement('td');
      tdSpec.className = 'compare-spec-name';
      tdSpec.textContent = row.spec;

      var td1 = document.createElement('td');
      td1.textContent = row.v1;
      if (row.cmp.winner === 1) {
        td1.className = 'compare-cell-winner';
      } else if (row.v1 === 'Not available') {
        td1.className = 'compare-cell-muted';
      }

      var td2 = document.createElement('td');
      td2.textContent = row.v2;
      if (row.cmp.winner === 2) {
        td2.className = 'compare-cell-winner';
      } else if (row.v2 === 'Not available') {
        td2.className = 'compare-cell-muted';
      }

      var tdBetter = document.createElement('td');
      var badge = document.createElement('span');
      badge.className =
        'better-option-badge ' +
        (row.cmp.status === 'win'
          ? 'better-option-badge--win'
          : row.cmp.status === 'na'
            ? 'better-option-badge--na'
            : 'better-option-badge--tie');
      badge.textContent = row.cmp.label;
      tdBetter.appendChild(badge);

      tr.appendChild(tdSpec);
      tr.appendChild(td1);
      tr.appendChild(td2);
      tr.appendChild(tdBetter);
      tbody.appendChild(tr);
    });

    table.appendChild(tbody);
    wrap.appendChild(table);
    tableSection.appendChild(heading);
    tableSection.appendChild(sub);
    tableSection.appendChild(wrap);
    return tableSection;
  }

  function renderPriceDifferenceCard(a, b) {
    var priceCmp = comparePrices(a, b);
    var card = document.createElement('section');
    card.className = 'price-diff-card';
    card.setAttribute('aria-label', 'Price Difference Summary');

    var items = [
      {
        label: a.model + ' (Sample / Demo Price)',
        value: global.LaptopIQ.formatInrPrice(a.price),
        note: priceCmp.winner === 1 ? 'Lower Demo Price' : '',
        highlight: priceCmp.winner === 1
      },
      {
        label: b.model + ' (Sample / Demo Price)',
        value: global.LaptopIQ.formatInrPrice(b.price),
        note: priceCmp.winner === 2 ? 'Lower Demo Price' : '',
        highlight: priceCmp.winner === 2
      },
      {
        label: 'Price Difference (Demo INR)',
        value:
          priceCmp.diff !== null
            ? priceCmp.diff === 0
              ? '₹0'
              : global.LaptopIQ.formatInrPrice(priceCmp.diff)
            : 'Not available',
        note: priceCmp.diff > 0 ? 'Absolute difference' : '',
        highlight: false
      },
      {
        label: 'Budget Advantage',
        value:
          priceCmp.winner === 1
            ? a.model
            : priceCmp.winner === 2
              ? b.model
              : priceCmp.diff === 0
                ? 'Equal Demo Price'
                : 'Not available',
        note: priceCmp.winner ? 'Saves ' + global.LaptopIQ.formatInrPrice(priceCmp.diff) : '',
        highlight: priceCmp.winner !== 0
      }
    ];

    items.forEach(function (item) {
      var box = document.createElement('div');
      box.className = item.highlight
        ? 'price-diff-item price-diff-item--highlight'
        : 'price-diff-item';

      var lbl = document.createElement('span');
      lbl.className = 'price-diff-label';
      lbl.textContent = item.label;

      var val = document.createElement('span');
      val.className = 'price-diff-value';
      val.textContent = item.value;

      box.appendChild(lbl);
      box.appendChild(val);
      if (item.note) {
        var noteEl = document.createElement('span');
        noteEl.className = 'price-diff-note';
        noteEl.textContent = item.note;
        box.appendChild(noteEl);
      }
      card.appendChild(box);
    });

    return card;
  }

  function renderOverallResultSection(a, b) {
    var result = generateOverallResult(a, b);
    var section = document.createElement('section');
    section.className = 'overall-result-card';

    var kicker = document.createElement('span');
    kicker.className = 'overall-kicker';
    kicker.textContent = 'OUR COMPARISON RESULT';
    section.appendChild(kicker);

    if (result.isTie || !result.winner) {
      var tieBox = document.createElement('div');
      tieBox.className = 'overall-tie-box';

      var tieTitle = document.createElement('h2');
      tieTitle.className = 'overall-tie-title';
      tieTitle.textContent = result.headline;

      var tieDesc = document.createElement('p');
      tieDesc.className = 'overall-explanation';
      tieDesc.textContent = result.explanation;

      var ul = document.createElement('ul');
      ul.className = 'overall-advantages-list';
      result.advantages.forEach(function (adv) {
        var li = document.createElement('li');
        li.textContent = adv;
        ul.appendChild(li);
      });

      tieBox.appendChild(tieTitle);
      tieBox.appendChild(tieDesc);
      tieBox.appendChild(ul);
      section.appendChild(tieBox);
      return section;
    }

    var grid = document.createElement('div');
    grid.className = 'overall-grid';

    var mediaBox = document.createElement('div');
    mediaBox.className = 'overall-media-box';
    if (hasValue(result.winner.image)) {
      var img = document.createElement('img');
      img.src = result.winner.image;
      img.alt = result.winner.brand + ' ' + result.winner.model + ' product image';
      img.addEventListener('error', function () {
        mediaBox.innerHTML = '';
        mediaBox.appendChild(createUnavailablePlaceholder());
      });
      mediaBox.appendChild(img);
    } else {
      mediaBox.appendChild(createUnavailablePlaceholder());
    }

    var body = document.createElement('div');

    var badge = document.createElement('span');
    badge.className = 'overall-winner-label';
    badge.textContent = 'Best Overall Choice';

    var title = document.createElement('h2');
    title.className = 'overall-winner-title';
    title.textContent = result.winner.model;

    var explanation = document.createElement('p');
    explanation.className = 'overall-explanation';
    explanation.textContent = result.explanation;

    var advList = document.createElement('ul');
    advList.className = 'overall-advantages-list';
    result.advantages.forEach(function (adv) {
      var li = document.createElement('li');
      li.textContent = adv;
      advList.appendChild(li);
    });

    body.appendChild(badge);
    body.appendChild(title);
    body.appendChild(explanation);
    body.appendChild(advList);

    grid.appendChild(mediaBox);
    grid.appendChild(body);
    section.appendChild(grid);
    return section;
  }

  function renderCategoryWinnersSection(a, b) {
    var categories = generateCategoryResults(a, b);
    var section = document.createElement('section');
    section.className = 'categories-section';

    var heading = document.createElement('h2');
    heading.className = 'result-block-heading';
    heading.textContent = 'WHICH LAPTOP IS BETTER FOR YOUR NEEDS?';

    var sub = document.createElement('p');
    sub.className = 'result-block-sub';
    sub.textContent = 'Category-by-category guidance based on hardware capabilities and Sample / Demo Pricing.';

    var grid = document.createElement('div');
    grid.className = 'category-winners-grid';

    categories.forEach(function (item) {
      var card = document.createElement('article');
      card.className = 'category-winner-card';

      var kicker = document.createElement('span');
      kicker.className = 'category-card-kicker';
      kicker.textContent = item.category;

      var winnerTitle = document.createElement('h3');
      winnerTitle.className = item.isTie
        ? 'category-card-winner category-card-winner--tie'
        : 'category-card-winner';
      winnerTitle.textContent = item.winnerName;

      var reason = document.createElement('p');
      reason.className = 'category-card-reason';
      reason.textContent = item.reason;

      card.appendChild(kicker);
      card.appendChild(winnerTitle);
      card.appendChild(reason);
      grid.appendChild(card);
    });

    section.appendChild(heading);
    section.appendChild(sub);
    section.appendChild(grid);
    return section;
  }

  function clearComparison(renderFn) {
    if (global.LaptopIQ) {
      global.LaptopIQ.setCompareIds([]);
    }
    if (typeof renderFn === 'function') {
      renderFn(false);
    }
  }

  /* ==========================================================================
     Page Initialization
     ========================================================================== */
  document.addEventListener('DOMContentLoaded', function () {
    var api = global.LaptopIQ;
    var root = document.getElementById('compare-root');
    if (!api || !root) {
      return;
    }

    function renderPage(showResults) {
      var selected = getSelectedLaptops();
      root.innerHTML = '';

      // Case A: 0 laptops selected
      if (selected.length === 0) {
        var emptyBox = document.createElement('section');
        emptyBox.className = 'compare-empty-box';
        emptyBox.innerHTML =
          '<div class="compare-empty-icon"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><line x1="2" y1="20" x2="22" y2="20"/></svg></div>' +
          '<h2>No laptops selected for comparison.</h2>' +
          '<p>Choose up to two laptops from Explore Laptops or any Laptop Details page to compare specs side by side.</p>' +
          '<a href="search.html" class="btn btn-primary">Explore Laptops</a>';
        root.appendChild(emptyBox);
        return;
      }

      // Selection Section (1 or 2 laptops selected)
      var selectionSection = document.createElement('section');
      selectionSection.className = 'selection-section';

      var cardsGrid = document.createElement('div');
      cardsGrid.className = 'selection-cards-grid';

      selected.forEach(function (laptop, idx) {
        cardsGrid.appendChild(
          createSelectionCard(laptop, idx + 1, function (removeId) {
            api.removeFromCompare(removeId);
            renderPage(false);
          })
        );
      });

      if (selected.length === 1) {
        var inviteCard = document.createElement('div');
        inviteCard.className = 'selection-invite-card';

        var invH2 = document.createElement('h2');
        invH2.textContent = 'Select one more laptop to compare.';

        var invP = document.createElement('p');
        invP.textContent =
          'You have selected 1 laptop (' +
          selected[0].model +
          '). Add a second laptop from Explore Laptops to run the comparison.';

        var invBtn = document.createElement('a');
        invBtn.href = 'search.html';
        invBtn.className = 'btn btn-primary';
        invBtn.textContent = 'Explore Laptops';

        inviteCard.appendChild(invH2);
        inviteCard.appendChild(invP);
        inviteCard.appendChild(invBtn);
        cardsGrid.appendChild(inviteCard);
      }

      selectionSection.appendChild(cardsGrid);

      // Action Bar with COMPARE NOW, Clear Compare, Change Laptops
      var actionBar = document.createElement('div');
      actionBar.className = 'compare-action-bar';

      var infoDiv = document.createElement('div');
      infoDiv.className = 'compare-action-info';
      if (selected.length === 2) {
        infoDiv.innerHTML =
          'Ready to compare <strong>2/2 laptops</strong>. Click <strong>COMPARE NOW</strong> to calculate spec advantages and overall winner.';
      } else {
        infoDiv.innerHTML =
          '<strong>1/2 laptops selected.</strong> Select one more laptop to activate comparison.';
      }

      var btnsDiv = document.createElement('div');
      btnsDiv.className = 'compare-action-buttons';

      var compareNowBtn = document.createElement('button');
      compareNowBtn.type = 'button';
      compareNowBtn.id = 'compare-now-btn';
      compareNowBtn.className = 'btn btn-primary btn-compare-now';
      compareNowBtn.textContent = 'COMPARE NOW';
      compareNowBtn.disabled = selected.length !== 2;

      var changeLink = document.createElement('a');
      changeLink.href = 'search.html';
      changeLink.className = 'btn btn-secondary';
      changeLink.textContent = 'Change Laptops';

      var clearBtn = document.createElement('button');
      clearBtn.type = 'button';
      clearBtn.id = 'clear-compare-btn';
      clearBtn.className = 'btn btn-danger-ghost';
      clearBtn.textContent = 'Clear Compare';
      clearBtn.addEventListener('click', function () {
        clearComparison(renderPage);
      });

      btnsDiv.appendChild(compareNowBtn);
      btnsDiv.appendChild(changeLink);
      btnsDiv.appendChild(clearBtn);

      actionBar.appendChild(infoDiv);
      actionBar.appendChild(btnsDiv);
      selectionSection.appendChild(actionBar);
      root.appendChild(selectionSection);

      // Results Container (rendered ONLY when showResults === true and 2 laptops selected)
      var resultsContainer = document.createElement('div');
      resultsContainer.id = 'compare-results-container';
      resultsContainer.className = 'compare-results-container';

      function executeComparison() {
        var current = getSelectedLaptops();
        if (current.length !== 2) {
          return;
        }
        var a = current[0];
        var b = current[1];
        resultsContainer.innerHTML = '';
        resultsContainer.appendChild(renderPriceDifferenceCard(a, b));
        resultsContainer.appendChild(renderComparisonTable(a, b));
        resultsContainer.appendChild(renderOverallResultSection(a, b));
        resultsContainer.appendChild(renderCategoryWinnersSection(a, b));

        var prefersReduced =
          global.matchMedia &&
          global.matchMedia('(prefers-reduced-motion: reduce)').matches;
        resultsContainer.scrollIntoView({
          behavior: prefersReduced ? 'auto' : 'smooth',
          block: 'start'
        });
      }

      compareNowBtn.addEventListener('click', executeComparison);
      root.appendChild(resultsContainer);

      if (showResults && selected.length === 2) {
        executeComparison();
      }
    }

    renderPage(false);
  });

  // Expose modular comparison functions cleanly for testing and reuse
  global.LaptopIQCompare = {
    getSelectedLaptops: getSelectedLaptops,
    comparePrices: comparePrices,
    compareRAM: compareRAM,
    compareStorage: compareStorage,
    compareProcessors: compareProcessors,
    compareGraphics: compareGraphics,
    compareUsageSuitability: compareUsageSuitability,
    generateOverallResult: generateOverallResult,
    generateCategoryResults: generateCategoryResults,
    renderComparisonTable: renderComparisonTable,
    clearComparison: clearComparison
  };
})(window);
