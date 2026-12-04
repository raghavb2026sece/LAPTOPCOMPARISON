/**
 * LAPTOPIQ - Stage 6 Rule-Based Smart Recommendations Engine
 * Transparent 100-point rule-based scoring over the shared 50-model catalog.
 * Does not fabricate benchmarks, percentages, or missing specs.
 */
(function (global) {
  'use strict';

  var BUDGET_PRESETS = {
    any: { min: null, max: null, label: 'Any Budget' },
    'under-30000': { min: 0, max: 29999, label: 'Under ₹30,000' },
    '30000-50000': { min: 30000, max: 50000, label: '₹30,000 – ₹50,000' },
    '50000-70000': { min: 50000, max: 70000, label: '₹50,000 – ₹70,000' },
    '70000-100000': { min: 70000, max: 100000, label: '₹70,000 – ₹1,00,000' },
    '100000-150000': { min: 100000, max: 150000, label: '₹1,00,000 – ₹1,50,000' },
    'above-150000': { min: 150001, max: null, label: 'Above ₹1,50,000' }
  };

  function hasValue(val) {
    if (val === null || val === undefined) {
      return false;
    }
    var s = String(val).trim();
    return s !== '' && s.toLowerCase() !== 'not available';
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

  function parseWeightKg(weightText) {
    if (!hasValue(weightText)) {
      return null;
    }
    var match = String(weightText).match(/([\d.]+)/);
    return match ? parseFloat(match[1]) : null;
  }

  function getProcessorLevel(laptop) {
    if (!hasValue(laptop.processor) && !hasValue(laptop.processorSeries)) {
      return null;
    }
    var proc = String(laptop.processor || '').toLowerCase();
    var series = String(laptop.processorSeries || '').toLowerCase();
    if (/i9|ryzen 9|m3 max|m3 pro|m2 pro|m2 max/.test(proc) || series.indexOf('i9') !== -1 || series.indexOf('ryzen 9') !== -1) {
      return 5;
    }
    if (/core ultra 7|i7|ryzen 7|m3/.test(proc) || series.indexOf('i7') !== -1 || series.indexOf('ryzen 7') !== -1) {
      return 4;
    }
    if (/core ultra 5|i5|ryzen 5|m2|m1/.test(proc) || series.indexOf('i5') !== -1 || series.indexOf('ryzen 5') !== -1 || series.indexOf('apple m') !== -1) {
      return 3;
    }
    if (/i3|ryzen 3/.test(proc) || series.indexOf('i3') !== -1 || series.indexOf('ryzen 3') !== -1) {
      return 2;
    }
    return 3;
  }

  function getGraphicsLevel(laptop) {
    if (!hasValue(laptop.graphics) && !hasValue(laptop.graphicsCategory)) {
      return null;
    }
    var gpu = String(laptop.graphics || '').toLowerCase();
    if (/rtx\s*4070/.test(gpu)) return 6;
    if (/rtx\s*4060/.test(gpu)) return 5;
    if (/rtx\s*4050/.test(gpu)) return 4.5;
    if (/rtx\s*3050/.test(gpu)) return 4;
    if (/gtx\s*1650/.test(gpu)) return 3;
    if (/18-core/.test(gpu)) return 4;
    if (/10-core|intel arc|780m/.test(gpu)) return 2.8;
    if (/iris xe|radeon|apple/.test(gpu)) return 2.2;
    return 1.5;
  }

  function isDedicatedGraphics(laptop) {
    var tier = String(laptop.graphicsCategory || '').toLowerCase();
    var gpu = String(laptop.graphics || '').toLowerCase();
    return (
      tier.indexOf('rtx') !== -1 ||
      tier.indexOf('gtx') !== -1 ||
      /rtx|gtx|radeon rx/.test(gpu)
    );
  }

  function matchesGraphicsPref(laptop, pref) {
    if (!pref || pref === 'Any') {
      return true;
    }
    if (pref === 'Dedicated Graphics') {
      return isDedicatedGraphics(laptop);
    }
    if (pref === 'Integrated Graphics') {
      return !isDedicatedGraphics(laptop);
    }
    return (
      laptop.graphicsCategory === pref ||
      String(laptop.graphics || '').toLowerCase().indexOf(pref.toLowerCase()) !== -1
    );
  }

  function matchesProcessorPref(laptop, pref) {
    if (!pref || pref === 'Any') {
      return true;
    }
    if (laptop.processorSeries === pref) {
      return true;
    }
    return String(laptop.processor || '').toLowerCase().indexOf(pref.toLowerCase()) !== -1;
  }

  /**
   * Computes category-adjusted weights summing to 100 points.
   * Base: Budget 25, Usage 30, Processor 15, RAM 10, Storage 10, Graphics 10.
   */
  function getCategoryWeights(usages) {
    var list = Array.isArray(usages) ? usages : [];
    var hasGaming = list.indexOf('Gaming') !== -1;
    var hasEditing = list.indexOf('Video Editing') !== -1 || list.indexOf('Graphic Design') !== -1;
    var hasProgramming = list.indexOf('Programming') !== -1;
    var hasStudent = list.indexOf('Student') !== -1;
    var hasOffice = list.indexOf('Office Work') !== -1;

    if (hasGaming) {
      return { budget: 15, usage: 25, processor: 15, ram: 12, storage: 8, graphics: 25 };
    }
    if (hasEditing) {
      return { budget: 15, usage: 25, processor: 20, ram: 15, storage: 10, graphics: 15 };
    }
    if (hasProgramming) {
      return { budget: 20, usage: 28, processor: 20, ram: 15, storage: 12, graphics: 5 };
    }
    if (hasStudent) {
      return { budget: 32, usage: 30, processor: 13, ram: 10, storage: 10, graphics: 5 };
    }
    if (hasOffice) {
      return { budget: 26, usage: 30, processor: 15, ram: 12, storage: 12, graphics: 5 };
    }
    return { budget: 25, usage: 30, processor: 15, ram: 10, storage: 10, graphics: 10 };
  }

  /**
   * Transparent rule-based 100-point suitability scorer.
   * Missing fields do NOT evaluate as 0 points — their max weight is excluded and normalized.
   */
  function scoreLaptop(laptop, prefs, isCloseMatch) {
    var weights = getCategoryWeights(prefs.usages);
    var earned = 0;
    var possible = 0;
    var missingFields = 0;
    var reasons = [];

    // 1. Budget compatibility
    var hasPrice = typeof laptop.price === 'number' && isFinite(laptop.price) && laptop.price > 0;
    if (hasPrice) {
      possible += weights.budget;
      var minB = prefs.minBudget;
      var maxB = prefs.maxBudget;
      if (minB === null && maxB === null) {
        earned += weights.budget * 0.85;
      } else {
        var inMin = minB === null || laptop.price >= minB;
        var inMax = maxB === null || laptop.price <= maxB;
        if (inMin && inMax) {
          // Reward good value near target ceiling without penalizing affordable options
          earned += weights.budget;
          reasons.push('Fits cleanly inside your target budget (' + global.LaptopIQ.formatInrPrice(laptop.price) + ' demo price).');
        } else if (maxB !== null && laptop.price <= maxB * 1.18 && inMin) {
          earned += weights.budget * 0.55;
          reasons.push('Within 18% of your maximum budget ceiling.');
        } else {
          earned += weights.budget * 0.2;
        }
      }
    } else {
      missingFields += 1;
    }

    // 2. Usage suitability
    var laptopUsages = Array.isArray(laptop.usage) ? laptop.usage : [];
    if (laptopUsages.length > 0) {
      possible += weights.usage;
      if (prefs.usages.length === 0) {
        earned += weights.usage * (0.75 + Math.min(0.25, laptopUsages.length * 0.06));
      } else {
        var matchedUsages = prefs.usages.filter(function (u) {
          return laptopUsages.indexOf(u) !== -1;
        });
        var ratio = matchedUsages.length / prefs.usages.length;
        earned += weights.usage * ratio;
        if (matchedUsages.length > 0) {
          reasons.push('Matched for ' + matchedUsages.join(', ') + ' workloads.');
        }
      }
      // Portability consideration for Student / Office Work when weight exists
      var weightKg = parseWeightKg(laptop.weight);
      if (
        weightKg !== null &&
        weightKg <= 1.55 &&
        (prefs.usages.indexOf('Student') !== -1 || prefs.usages.indexOf('Office Work') !== -1)
      ) {
        reasons.push('Lightweight ' + laptop.weight + ' chassis improves daily portability.');
      }
    } else {
      missingFields += 1;
    }

    // 3. Processor suitability
    var procLevel = getProcessorLevel(laptop);
    if (procLevel !== null) {
      possible += weights.processor;
      var procRatio = Math.min(1, procLevel / 5);
      if (prefs.processor !== 'Any' && matchesProcessorPref(laptop, prefs.processor)) {
        procRatio = Math.max(procRatio, 0.92);
        reasons.push('Matches your ' + prefs.processor + ' processor preference (' + laptop.processor + ').');
      } else if (procLevel >= 4) {
        reasons.push('High-capability ' + laptop.processor + ' processor.');
      }
      earned += weights.processor * procRatio;
    } else {
      missingFields += 1;
    }

    // 4. RAM suitability
    var ramVal = typeof laptop.ram === 'number' && isFinite(laptop.ram) && laptop.ram > 0 ? laptop.ram : null;
    if (ramVal !== null) {
      possible += weights.ram;
      var ramRatio = ramVal >= 32 ? 1 : ramVal >= 16 ? 0.88 : ramVal >= 8 ? 0.65 : 0.4;
      if (prefs.ram !== 'Any') {
        var targetRam = Number(prefs.ram);
        if (ramVal >= targetRam) {
          ramRatio = 1;
          reasons.push('Meets or exceeds your ' + targetRam + ' GB memory target (' + ramVal + ' GB).');
        } else {
          ramRatio = Math.max(0.25, (ramVal / targetRam) * 0.6);
        }
      } else if (ramVal >= 16) {
        reasons.push(ramVal + ' GB RAM comfortably handles multitasking.');
      }
      earned += weights.ram * ramRatio;
    } else {
      missingFields += 1;
    }

    // 5. Storage suitability
    var storageGb = parseStorageGb(laptop.storage);
    if (storageGb !== null) {
      possible += weights.storage;
      var storageRatio = storageGb >= 1024 ? 1 : storageGb >= 512 ? 0.82 : 0.6;
      if (prefs.storage !== 'Any') {
        var targetStorageGb = parseStorageGb(prefs.storage) || 512;
        storageRatio = storageGb >= targetStorageGb ? 1 : Math.max(0.3, (storageGb / targetStorageGb) * 0.6);
      }
      earned += weights.storage * storageRatio;
    } else {
      missingFields += 1;
    }

    // 6. Graphics suitability
    var gpuLevel = getGraphicsLevel(laptop);
    if (gpuLevel !== null) {
      possible += weights.graphics;
      var needsDedicated =
        prefs.usages.indexOf('Gaming') !== -1 ||
        prefs.usages.indexOf('Video Editing') !== -1 ||
        prefs.graphics === 'Dedicated Graphics' ||
        prefs.graphics === 'NVIDIA RTX' ||
        prefs.graphics === 'NVIDIA GTX';

      var gpuRatio;
      if (needsDedicated) {
        gpuRatio = Math.min(1, gpuLevel / 5.5);
        if (isDedicatedGraphics(laptop)) {
          reasons.push('Dedicated ' + laptop.graphics + ' supports graphics-intensive workloads.');
        }
      } else {
        gpuRatio = gpuLevel >= 2 ? Math.min(1, 0.72 + gpuLevel * 0.05) : 0.65;
      }
      earned += weights.graphics * gpuRatio;
    } else {
      missingFields += 1;
    }

    if (missingFields >= 3 || possible === 0) {
      return {
        laptop: laptop,
        score: null,
        insufficientData: true,
        usageAffinity: prefs.usages.filter(function (u) {
          return laptopUsages.indexOf(u) !== -1;
        }).length,
        reasons: reasons.length
          ? reasons
          : ['Insufficient specification information available to compute a complete rule-based score.']
      };
    }

    var finalScore = Math.round((earned / possible) * 100);
    if (isCloseMatch && finalScore > 88) {
      finalScore = 88;
    }

    if (reasons.length === 0) {
      reasons.push('Balanced ' + safeText(laptop.processor) + ' and ' + safeText(laptop.display) + ' configuration.');
    }

    return {
      laptop: laptop,
      score: finalScore,
      insufficientData: false,
      usageAffinity: prefs.usages.filter(function (u) {
        return laptopUsages.indexOf(u) !== -1;
      }).length,
      reasons: reasons.slice(0, 3)
    };
  }

  function filterStrict(catalog, prefs) {
    return catalog.filter(function (laptop) {
      if (prefs.brand !== 'Any' && laptop.brand !== prefs.brand) {
        return false;
      }
      if (prefs.minBudget !== null && (!laptop.price || laptop.price < prefs.minBudget)) {
        return false;
      }
      if (prefs.maxBudget !== null && (!laptop.price || laptop.price > prefs.maxBudget)) {
        return false;
      }
      if (prefs.ram !== 'Any') {
        var reqRam = Number(prefs.ram);
        if (typeof laptop.ram !== 'number' || laptop.ram !== reqRam) {
          return false;
        }
      }
      if (prefs.storage !== 'Any' && laptop.storage !== prefs.storage) {
        return false;
      }
      if (!matchesProcessorPref(laptop, prefs.processor)) {
        return false;
      }
      if (!matchesGraphicsPref(laptop, prefs.graphics)) {
        return false;
      }
      if (prefs.usages.length > 0) {
        var laptopUsages = Array.isArray(laptop.usage) ? laptop.usage : [];
        var anyUsage = prefs.usages.some(function (u) {
          return laptopUsages.indexOf(u) !== -1;
        });
        if (!anyUsage) {
          return false;
        }
      }
      return true;
    });
  }

  /**
   * Close-match fallback used ONLY when zero strict matches exist.
   * Relaxes budget ceiling by +20% and keeps brand/usage relevance where possible.
   */
  function findCloseMatches(catalog, prefs) {
    var relaxedMax = prefs.maxBudget !== null ? Math.round(prefs.maxBudget * 1.2) : null;
    var candidates = catalog.filter(function (laptop) {
      if (prefs.brand !== 'Any' && laptop.brand !== prefs.brand) {
        return false;
      }
      if (relaxedMax !== null && laptop.price && laptop.price > relaxedMax) {
        return false;
      }
      if (prefs.usages.length > 0) {
        var laptopUsages = Array.isArray(laptop.usage) ? laptop.usage : [];
        var matchesAny = prefs.usages.some(function (u) {
          return laptopUsages.indexOf(u) !== -1;
        });
        if (!matchesAny) {
          return false;
        }
      }
      return true;
    });
    return candidates;
  }

  function runRecommendationEngine(catalog, prefs) {
    var strictMatches = filterStrict(catalog, prefs);
    if (strictMatches.length > 0) {
      var scored = strictMatches.map(function (laptop) {
        return scoreLaptop(laptop, prefs, false);
      });
      return {
        mode: 'exact',
        items: scored
      };
    }

    var closeCandidates = findCloseMatches(catalog, prefs);
    if (closeCandidates.length > 0) {
      var scoredClose = closeCandidates.map(function (laptop) {
        return scoreLaptop(laptop, prefs, true);
      });
      return {
        mode: 'close',
        items: scoredClose
      };
    }

    return {
      mode: 'none',
      items: []
    };
  }

  function sortScoredResults(items, sortMode) {
    var copy = items.slice();
    switch (sortMode) {
      case 'price-asc':
        copy.sort(function (a, b) {
          return (a.laptop.price || 0) - (b.laptop.price || 0);
        });
        break;
      case 'price-desc':
        copy.sort(function (a, b) {
          return (b.laptop.price || 0) - (a.laptop.price || 0);
        });
        break;
      case 'ram-desc':
        copy.sort(function (a, b) {
          return (b.laptop.ram || 0) - (a.laptop.ram || 0) || (b.score || 0) - (a.score || 0);
        });
        break;
      case 'usage-best':
        copy.sort(function (a, b) {
          return b.usageAffinity - a.usageAffinity || (b.score || 0) - (a.score || 0);
        });
        break;
      default:
        copy.sort(function (a, b) {
          return (b.score || 0) - (a.score || 0) || (a.laptop.price || 0) - (b.laptop.price || 0);
        });
        break;
    }
    return copy;
  }

  /* ==========================================================================
     DOM Controller
     ========================================================================== */
  document.addEventListener('DOMContentLoaded', function () {
    var api = global.LaptopIQ;
    var catalog = Array.isArray(global.LAPTOPS_DATA) ? global.LAPTOPS_DATA : [];
    if (!api) {
      return;
    }

    var form = document.getElementById('recommendation-form');
    var customMinInput = document.getElementById('rec-min-budget');
    var customMaxInput = document.getElementById('rec-max-budget');
    var brandSelect = document.getElementById('rec-brand');
    var ramSelect = document.getElementById('rec-ram');
    var storageSelect = document.getElementById('rec-storage');
    var processorSelect = document.getElementById('rec-processor');
    var graphicsSelect = document.getElementById('rec-graphics');
    var resetBtn = document.getElementById('rec-reset-btn');
    var formErrorEl = document.getElementById('rec-form-error');

    var resultsSection = document.getElementById('rec-results-section');
    var resultsSummaryEl = document.getElementById('rec-results-summary');
    var resultsSortSelect = document.getElementById('rec-sort-select');
    var compareCountEl = document.getElementById('rec-compare-count');
    var compareNamesEl = document.getElementById('rec-compare-names');
    var compareFeedbackEl = document.getElementById('rec-compare-feedback');
    var bannersEl = document.getElementById('rec-status-banners');
    var cardsGridEl = document.getElementById('rec-cards-grid');

    if (!form || !resultsSection) {
      return;
    }

    var lastEngineOutput = null;

    function updateCompareBar() {
      var ids = api.getCompareIds();
      if (compareCountEl) {
        compareCountEl.textContent = 'Compare Selected: ' + ids.length + '/2';
      }
      if (compareNamesEl) {
        if (ids.length === 0) {
          compareNamesEl.textContent = 'Select up to two laptops to compare.';
        } else {
          compareNamesEl.textContent = ids
            .map(function (id) {
              var match = catalog.find(function (l) {
                return l.id === id;
              });
              return match ? match.model : id;
            })
            .join(' vs ');
        }
      }
    }

    function showCompareFeedback(message, tone) {
      if (!compareFeedbackEl) {
        return;
      }
      compareFeedbackEl.innerHTML = '';
      compareFeedbackEl.className =
        'rec-compare-feedback ' +
        (tone === 'success'
          ? 'rec-compare-feedback--success'
          : 'rec-compare-feedback--warning');

      var span = document.createElement('span');
      span.textContent = message;

      var link = document.createElement('a');
      link.href = 'compare.html';
      link.className = 'btn btn-secondary btn-sm';
      link.textContent = 'Go to Compare';

      compareFeedbackEl.appendChild(span);
      compareFeedbackEl.appendChild(link);
    }

    function readFormPreferences() {
      var presetRadio = form.querySelector('input[name="budgetPreset"]:checked');
      var presetKey = presetRadio ? presetRadio.value : 'any';
      var presetRange = BUDGET_PRESETS[presetKey] || BUDGET_PRESETS.any;

      var rawMin = customMinInput && customMinInput.value.trim() !== '' ? Number(customMinInput.value) : null;
      var rawMax = customMaxInput && customMaxInput.value.trim() !== '' ? Number(customMaxInput.value) : null;

      if (rawMin !== null && (!isFinite(rawMin) || rawMin < 0)) {
        return { error: 'Please enter a valid non-negative minimum budget.' };
      }
      if (rawMax !== null && (!isFinite(rawMax) || rawMax < 0)) {
        return { error: 'Please enter a valid non-negative maximum budget.' };
      }

      var minBudget = rawMin !== null ? rawMin : presetRange.min;
      var maxBudget = rawMax !== null ? rawMax : presetRange.max;

      if (minBudget !== null && maxBudget !== null && minBudget > maxBudget) {
        return { error: 'Minimum budget cannot exceed maximum budget.' };
      }

      var usages = Array.prototype.map.call(
        form.querySelectorAll('input[name="recUsage"]:checked'),
        function (cb) {
          return cb.value;
        }
      );

      return {
        error: null,
        minBudget: minBudget,
        maxBudget: maxBudget,
        usages: usages,
        brand: brandSelect ? brandSelect.value : 'Any',
        ram: ramSelect ? ramSelect.value : 'Any',
        storage: storageSelect ? storageSelect.value : 'Any',
        processor: processorSelect ? processorSelect.value : 'Any',
        graphics: graphicsSelect ? graphicsSelect.value : 'Any'
      };
    }

    function renderNoMatchesBox() {
      var box = document.createElement('div');
      box.className = 'rec-no-match-box';

      var h3 = document.createElement('h3');
      h3.className = 'rec-no-match-title';
      h3.textContent = 'No exact matches found.';

      var p = document.createElement('p');
      p.className = 'rec-no-match-desc';
      p.textContent = 'Try adjusting your preferences with one of these options:';

      var ul = document.createElement('ul');
      ul.className = 'rec-suggestions-list';
      [
        'Increase your budget.',
        'Remove some filters.',
        'Choose another brand.',
        'Explore all laptops.'
      ].forEach(function (tip) {
        var li = document.createElement('li');
        li.textContent = tip;
        ul.appendChild(li);
      });

      var btn = document.createElement('a');
      btn.href = 'search.html';
      btn.className = 'btn btn-primary';
      btn.textContent = 'EXPLORE ALL LAPTOPS';

      box.appendChild(h3);
      box.appendChild(p);
      box.appendChild(ul);
      box.appendChild(btn);
      return box;
    }

    function renderRecommendationCard(entry) {
      var laptop = entry.laptop;
      var card = document.createElement('article');
      card.className = 'rec-card';

      var media = document.createElement('div');
      media.className = 'rec-card-media';
      api.mountLaptopMedia(media, laptop, {
        imgClass: 'laptop-media-img',
        unavailableClass: 'laptop-image-unavailable',
        titleClass: 'unavailable-title',
        subClass: 'unavailable-model',
        showModelSubtitle: true,
        lazy: true
      });
      card.appendChild(media);

      var body = document.createElement('div');
      body.className = 'rec-card-body';

      var topMeta = document.createElement('div');
      topMeta.className = 'rec-card-top-meta';

      var brandSpan = document.createElement('span');
      brandSpan.className = 'rec-card-brand';
      brandSpan.textContent =
        safeText(laptop.brand) + (laptop.category ? ' · ' + laptop.category : '');

      var scoreSpan = document.createElement('span');
      scoreSpan.className = entry.insufficientData
        ? 'rec-score-text rec-score-text--insufficient'
        : 'rec-score-text';
      scoreSpan.textContent = entry.insufficientData
        ? 'Insufficient Spec Data'
        : 'Suitability: ' + entry.score + '/100';

      topMeta.appendChild(brandSpan);
      topMeta.appendChild(scoreSpan);
      body.appendChild(topMeta);

      var title = document.createElement('h3');
      title.className = 'rec-card-title';
      title.textContent = safeText(laptop.model);
      body.appendChild(title);

      var priceRow = document.createElement('div');
      priceRow.className = 'rec-card-price-row';
      var priceSpan = document.createElement('span');
      priceSpan.className = 'rec-card-price';
      priceSpan.textContent = api.formatInrPrice(laptop.price);
      var demoNote = document.createElement('span');
      demoNote.className = 'rec-card-demo-note';
      demoNote.textContent = laptop.isDemoPrice ? 'Sample / Demo Price' : 'Reference Price';
      priceRow.appendChild(priceSpan);
      priceRow.appendChild(demoNote);
      body.appendChild(priceRow);

      var dl = document.createElement('dl');
      dl.className = 'rec-specs-dl';
      [
        ['Processor', safeText(laptop.processor)],
        ['RAM', laptop.ram ? laptop.ram + ' GB' : 'Not available'],
        ['Storage', safeText(laptop.storage)],
        ['Graphics', safeText(laptop.graphics)],
        ['Display', safeText(laptop.display)]
      ].forEach(function (pair) {
        var row = document.createElement('div');
        row.className = 'rec-spec-row';
        var dt = document.createElement('dt');
        dt.textContent = pair[0];
        var dd = document.createElement('dd');
        dd.textContent = pair[1];
        row.appendChild(dt);
        row.appendChild(dd);
        dl.appendChild(row);
      });
      body.appendChild(dl);

      var whyBox = document.createElement('div');
      whyBox.className = 'rec-why-box';
      var whyLabel = document.createElement('span');
      whyLabel.className = 'rec-why-label';
      whyLabel.textContent = 'Why Recommended';
      var whyUl = document.createElement('ul');
      whyUl.className = 'rec-why-list';
      entry.reasons.forEach(function (reason) {
        var li = document.createElement('li');
        li.textContent = reason;
        whyUl.appendChild(li);
      });
      whyBox.appendChild(whyLabel);
      whyBox.appendChild(whyUl);
      body.appendChild(whyBox);

      var actions = document.createElement('div');
      actions.className = 'rec-card-actions';

      var detailsBtn = document.createElement('a');
      detailsBtn.href = 'details.html?id=' + encodeURIComponent(laptop.id);
      detailsBtn.className = 'btn btn-primary btn-sm';
      detailsBtn.textContent = 'View Details';

      var compareBtn = document.createElement('button');
      compareBtn.type = 'button';
      compareBtn.className = 'btn btn-secondary btn-sm';
      var currentIds = api.getCompareIds();
      var isAdded = currentIds.indexOf(laptop.id) !== -1;
      compareBtn.textContent = isAdded ? 'Added to Compare' : 'Add to Compare';
      compareBtn.addEventListener('click', function () {
        var res = api.addToCompare(laptop.id);
        updateCompareBar();
        if (res.ok) {
          compareBtn.textContent = 'Added to Compare';
          showCompareFeedback(
            laptop.model + ' added to Compare (' + res.count + '/2 selected).',
            'success'
          );
        } else if (res.status === 'duplicate') {
          showCompareFeedback(
            laptop.model + ' is already in your Compare selection.',
            'warning'
          );
        } else {
          showCompareFeedback(
            'Compare already has 2/2 laptops. Remove one on the Compare page before adding another.',
            'warning'
          );
        }
      });

      var goCompareBtn = document.createElement('a');
      goCompareBtn.href = 'compare.html';
      goCompareBtn.className = 'btn btn-ghost btn-sm btn-go-compare';
      goCompareBtn.textContent = 'Go to Compare';

      actions.appendChild(detailsBtn);
      actions.appendChild(compareBtn);
      actions.appendChild(goCompareBtn);
      body.appendChild(actions);

      card.appendChild(body);
      return card;
    }

    function renderResults() {
      if (!lastEngineOutput) {
        return;
      }

      resultsSection.classList.remove('is-hidden');
      bannersEl.innerHTML = '';
      cardsGridEl.innerHTML = '';
      if (compareFeedbackEl) {
        compareFeedbackEl.className = 'is-hidden';
        compareFeedbackEl.innerHTML = '';
      }
      updateCompareBar();

      var sortMode = resultsSortSelect ? resultsSortSelect.value : 'best-match';
      var sortedItems = sortScoredResults(lastEngineOutput.items, sortMode);

      if (lastEngineOutput.mode === 'none') {
        resultsSummaryEl.textContent =
          '0 matching laptops found in the 50-model catalog for this combination.';
        bannersEl.appendChild(renderNoMatchesBox());
        return;
      }

      if (lastEngineOutput.mode === 'close') {
        resultsSummaryEl.textContent =
          '0 exact matches found. Showing ' +
          sortedItems.length +
          ' closest rule-based match' +
          (sortedItems.length === 1 ? '' : 'es') +
          '.';

        var closeBanner = document.createElement('div');
        closeBanner.className = 'rec-close-banner';

        var closeMsg = document.createElement('p');
        closeMsg.className = 'rec-close-banner-text';
        closeMsg.textContent =
          'No exact matches found for every selected filter. Showing closest rule-based alternatives within relaxed budget or adjacent tiers.';

        var exploreLink = document.createElement('a');
        exploreLink.href = 'search.html';
        exploreLink.className = 'btn btn-secondary btn-sm';
        exploreLink.textContent = 'EXPLORE ALL LAPTOPS';

        closeBanner.appendChild(closeMsg);
        closeBanner.appendChild(exploreLink);
        bannersEl.appendChild(closeBanner);
      } else {
        resultsSummaryEl.textContent =
          sortedItems.length +
          ' exact match' +
          (sortedItems.length === 1 ? '' : 'es') +
          ' scored using transparent rule-based category weights.';
      }

      var frag = document.createDocumentFragment();
      sortedItems.forEach(function (entry) {
        frag.appendChild(renderRecommendationCard(entry));
      });
      cardsGridEl.appendChild(frag);
    }

    // Sync custom budget inputs cleanly when budget radio preset changes
    var budgetRadios = form.querySelectorAll('input[name="budgetPreset"]');
    budgetRadios.forEach(function (radio) {
      radio.addEventListener('change', function () {
        if (customMinInput) customMinInput.value = '';
        if (customMaxInput) customMaxInput.value = '';
      });
    });

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var prefs = readFormPreferences();

      if (prefs.error) {
        if (formErrorEl) {
          formErrorEl.textContent = prefs.error;
          formErrorEl.classList.remove('is-hidden');
        }
        return;
      }

      if (formErrorEl) {
        formErrorEl.textContent = '';
        formErrorEl.classList.add('is-hidden');
      }

      lastEngineOutput = runRecommendationEngine(catalog, prefs);
      renderResults();

      var prefersReduced =
        global.matchMedia &&
        global.matchMedia('(prefers-reduced-motion: reduce)').matches;
      resultsSection.scrollIntoView({
        behavior: prefersReduced ? 'auto' : 'smooth',
        block: 'start'
      });
    });

    if (resultsSortSelect) {
      resultsSortSelect.addEventListener('change', renderResults);
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        form.reset();
        if (formErrorEl) {
          formErrorEl.textContent = '';
          formErrorEl.classList.add('is-hidden');
        }
        lastEngineOutput = null;
        bannersEl.innerHTML = '';
        cardsGridEl.innerHTML = '';
        resultsSection.classList.add('is-hidden');
        if (resultsSortSelect) {
          resultsSortSelect.value = 'best-match';
        }
      });
    }

    updateCompareBar();
  });

  // Export rule-based helpers cleanly for verification & unit testing
  global.LaptopIQRecommendations = {
    BUDGET_PRESETS: BUDGET_PRESETS,
    getCategoryWeights: getCategoryWeights,
    scoreLaptop: scoreLaptop,
    runRecommendationEngine: runRecommendationEngine,
    sortScoredResults: sortScoredResults
  };
})(window);
