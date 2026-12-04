/**
 * LAPTOPIQ - Stage 1 Welcome & Login Controller
 * Validates username, saves to localStorage, greets returning users,
 * and redirects to dashboard.html.
 */
(function (global) {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    var api = global.LaptopIQ;
    if (!api) {
      return;
    }

    var loginForm = document.getElementById('login-form');
    var usernameInput = document.getElementById('username-input');
    var errorBanner = document.getElementById('form-error');
    var errorText = document.getElementById('form-error-text');
    var successBanner = document.getElementById('form-success');
    var successText = document.getElementById('form-success-text');

    var returningPanel = document.getElementById('returning-panel');
    var returningGreeting = document.getElementById('returning-greeting');
    var continueReturningBtn = document.getElementById('continue-returning-btn');
    var switchUserBtn = document.getElementById('switch-user-btn');

    if (!loginForm || !usernameInput) {
      return;
    }

    /**
     * Normalizes user-entered name by trimming edges and collapsing spaces.
     * @param {string} rawValue
     * @returns {string}
     */
    function sanitizeUsername(rawValue) {
      return String(rawValue || '')
        .trim()
        .replace(/\s+/g, ' ');
    }

    /**
     * Displays an inline validation error message.
     * @param {string} message
     */
    function showError(message) {
      if (successBanner) {
        successBanner.classList.add('is-hidden');
      }
      usernameInput.classList.add('is-invalid');
      usernameInput.setAttribute('aria-invalid', 'true');
      if (errorText) {
        errorText.textContent = message;
      }
      if (errorBanner) {
        errorBanner.classList.remove('is-hidden');
      }
    }

    /**
     * Clears any visible inline validation error.
     */
    function clearError() {
      usernameInput.classList.remove('is-invalid');
      usernameInput.removeAttribute('aria-invalid');
      if (errorBanner) {
        errorBanner.classList.add('is-hidden');
      }
    }

    /**
     * Shows welcome confirmation and navigates to dashboard.html.
     * @param {string} username
     */
    function redirectToDashboard(username) {
      clearError();
      if (successText) {
        successText.textContent =
          'Welcome, ' + username + '! Getting your dashboard ready...';
      }
      if (successBanner) {
        successBanner.classList.remove('is-hidden');
      }

      global.setTimeout(function () {
        global.location.href = 'dashboard.html';
      }, 450);
    }

    /**
     * Switches the login card into fresh name-entry mode.
     * @param {boolean} clearInput
     */
    function openNameEntryMode(clearInput) {
      if (returningPanel) {
        returningPanel.classList.add('is-hidden');
      }
      loginForm.classList.remove('is-hidden');
      if (successBanner) {
        successBanner.classList.add('is-hidden');
      }
      clearError();
      if (clearInput) {
        usernameInput.value = '';
      }
      usernameInput.focus();
    }

    /**
     * Initializes returning-user UI if a saved username already exists in localStorage.
     */
    function initReturningUserState() {
      var savedName = api.getStoredUsername();
      if (!savedName) {
        if (returningPanel) {
          returningPanel.classList.add('is-hidden');
        }
        loginForm.classList.remove('is-hidden');
        return;
      }

      if (returningGreeting) {
        returningGreeting.textContent = 'Welcome back, ' + savedName + '!';
      }
      if (continueReturningBtn) {
        continueReturningBtn.textContent = 'Continue to Dashboard →';
      }
      if (returningPanel) {
        returningPanel.classList.remove('is-hidden');
      }
      loginForm.classList.add('is-hidden');
    }

    if (continueReturningBtn) {
      continueReturningBtn.addEventListener('click', function () {
        var savedName = api.getStoredUsername();
        if (!savedName) {
          openNameEntryMode(true);
          return;
        }
        redirectToDashboard(savedName);
      });
    }

    if (switchUserBtn) {
      switchUserBtn.addEventListener('click', function () {
        openNameEntryMode(true);
      });
    }

    usernameInput.addEventListener('input', function () {
      if (sanitizeUsername(usernameInput.value).length > 0) {
        clearError();
      }
    });

    loginForm.addEventListener('submit', function (event) {
      event.preventDefault();

      var cleanName = sanitizeUsername(usernameInput.value);
      usernameInput.value = cleanName;

      if (!cleanName) {
        showError('Please enter your name to continue.');
        usernameInput.focus();
        return;
      }

      api.setStoredUsername(cleanName);
      redirectToDashboard(cleanName);
    });

    initReturningUserState();
  });
})(window);
