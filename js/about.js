/**
 * LAPTOPIQ - Stage 7 About, Supported Brands, FAQ Accordion & Contact Demo Validation
 */
(function (global) {
  'use strict';

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim());
  }

  function validateContactValues(values) {
    var errors = {};
    if (!values.name || String(values.name).trim() === '') {
      errors.name = 'Full Name cannot be empty.';
    }
    if (!values.email || String(values.email).trim() === '') {
      errors.email = 'Email Address cannot be empty.';
    } else if (!isValidEmail(values.email)) {
      errors.email = 'Please enter a valid email address.';
    }
    if (!values.subject || String(values.subject).trim() === '') {
      errors.subject = 'Subject cannot be empty.';
    }
    if (!values.message || String(values.message).trim() === '') {
      errors.message = 'Message cannot be empty.';
    }
    return {
      valid: Object.keys(errors).length === 0,
      errors: errors
    };
  }

  document.addEventListener('DOMContentLoaded', function () {
    // 1. Hydrate live catalog metrics & per-brand counts from LAPTOPS_DATA
    var catalog = Array.isArray(global.LAPTOPS_DATA) ? global.LAPTOPS_DATA : [];
    var totalEl = document.getElementById('about-total-models');
    if (totalEl && catalog.length > 0) {
      totalEl.textContent = String(catalog.length);
    }

    var brandCountEls = document.querySelectorAll('[data-about-brand-count]');
    brandCountEls.forEach(function (el) {
      var brand = el.getAttribute('data-about-brand-count');
      var count = catalog.filter(function (item) {
        return item.brand === brand;
      }).length;
      if (count > 0) {
        el.textContent = count + (count === 1 ? ' model' : ' models');
      }
    });

    // 2. Interactive FAQ Accordion
    var faqButtons = document.querySelectorAll('.faq-question-btn');
    faqButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var expanded = btn.getAttribute('aria-expanded') === 'true';
        var panelId = btn.getAttribute('aria-controls');
        var panel = panelId ? document.getElementById(panelId) : null;

        btn.setAttribute('aria-expanded', expanded ? 'false' : 'true');
        if (panel) {
          panel.classList.toggle('is-hidden', expanded);
        }
      });
    });

    // 3. Frontend-only Contact Form Validation & Transparent Demo Notice
    var contactForm = document.getElementById('contact-form');
    if (!contactForm) {
      return;
    }

    var nameInput = document.getElementById('contact-name');
    var emailInput = document.getElementById('contact-email');
    var subjectInput = document.getElementById('contact-subject');
    var messageInput = document.getElementById('contact-message');
    var statusBanner = document.getElementById('contact-status-banner');

    var errorEls = {
      name: document.getElementById('error-contact-name'),
      email: document.getElementById('error-contact-email'),
      subject: document.getElementById('error-contact-subject'),
      message: document.getElementById('error-contact-message')
    };

    var inputMap = {
      name: nameInput,
      email: emailInput,
      subject: subjectInput,
      message: messageInput
    };

    function clearFieldError(key) {
      if (inputMap[key]) {
        inputMap[key].classList.remove('is-invalid');
      }
      if (errorEls[key]) {
        errorEls[key].textContent = '';
        errorEls[key].classList.add('is-hidden');
      }
    }

    Object.keys(inputMap).forEach(function (key) {
      var field = inputMap[key];
      if (field) {
        field.addEventListener('input', function () {
          clearFieldError(key);
        });
      }
    });

    contactForm.addEventListener('submit', function (event) {
      event.preventDefault();

      var values = {
        name: nameInput ? nameInput.value : '',
        email: emailInput ? emailInput.value : '',
        subject: subjectInput ? subjectInput.value : '',
        message: messageInput ? messageInput.value : ''
      };

      var result = validateContactValues(values);

      Object.keys(inputMap).forEach(function (key) {
        var msg = result.errors[key];
        if (msg) {
          if (inputMap[key]) inputMap[key].classList.add('is-invalid');
          if (errorEls[key]) {
            errorEls[key].textContent = msg;
            errorEls[key].classList.remove('is-hidden');
          }
        } else {
          clearFieldError(key);
        }
      });

      if (!statusBanner) {
        return;
      }

      if (!result.valid) {
        statusBanner.className = 'contact-status-banner contact-status-banner--error';
        statusBanner.textContent = 'Please fix the highlighted fields above before submitting.';
        return;
      }

      statusBanner.className = 'contact-status-banner contact-status-banner--info';
      statusBanner.textContent =
        'Contact form demonstration – message delivery is not configured.';
    });
  });

  global.LaptopIQAbout = {
    isValidEmail: isValidEmail,
    validateContactValues: validateContactValues
  };
})(window);
