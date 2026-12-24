/* ─── contact.js ───────────────────────────────────────────
   Contact form using EmailJS

   SETUP INSTRUCTIONS
   ──────────────────
   1. Create a free account at https://www.emailjs.com
   2. Add an Email Service (e.g. Gmail) → copy your Service ID
   3. Create an Email Template → copy your Template ID
      Suggested template variables to include in your template:
        {{from_name}}  {{from_email}}  {{subject}}  {{message}}
   4. Go to Account → API Keys → copy your Public Key
   5. Paste all three values into the CONFIG object below.
   6. Configure reCAPTCHA v2 verification in the EmailJS template.
      The browser loads both services when the visitor interacts with the form.

──────────────────────────────────────────────────────────── */

var EMAILJS_CONFIG = {
  publicKey:   '3-TPn11tc66xQUPsW',
  serviceId:   'service_r2qzhig',
  templateId:  'template_qfev1j7'
};

(function () {
  'use strict';

  var form      = document.getElementById('contactForm');
  var msgEl     = document.getElementById('formMessage');
  var submitBtn;
  var captchaContainer;

  var isLocalhost = window.location.hostname === 'localhost' ||
                    window.location.hostname === '127.0.0.1' ||
                    window.location.hostname === '[::1]' ||
                    window.location.protocol === 'file:';

  if (!form) return;

  submitBtn        = form.querySelector('.form-submit');
  captchaContainer = document.getElementById('captchaContainer');

  var emailReady;
  var emailClient;
  var captchaReady;
  var captchaAttempt = 0;
  var pendingLoads = new Set();
  var retryLoading;
  var widgetId;
  var needsReset = false;
  var busy = false;
  var awaitingCaptcha = false;

  // The Google bootstrap script can finish before the widget API is ready.
  // A slow download is still usable. Only fail on a network error or explicit retry.
  function loadScript(src, callbackName) {
    return new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      function ready() {
        pendingLoads.delete(fail);
        resolve();
      }
      function fail() {
        pendingLoads.delete(fail);
        if (callbackName) window[callbackName] = function () {};
        script.remove();
        reject(new Error('Unable to load contact form service'));
      }
      pendingLoads.add(fail);
      if (callbackName) window[callbackName] = ready;
      else script.onload = ready;
      script.onerror = fail;
      script.async = true;
      script.src = src;
      document.head.appendChild(script);
    });
  }

  function prepareServices() {
    if (!emailReady) {
      emailReady = loadScript('https://cdn.jsdelivr.net/npm/@emailjs/browser@4/dist/email.min.js')
        .then(function () {
          emailClient = window.emailjs;
          emailClient.init({ publicKey: EMAILJS_CONFIG.publicKey });
        })
        .catch(function (err) { emailReady = null; throw err; });
    }
    if (!captchaReady) {
      // A late callback from a cancelled request must not resolve the next attempt.
      var callback = 'nnCaptchaReady' + (++captchaAttempt);
      captchaReady = loadScript('https://www.google.com/recaptcha/api.js?onload=' + callback + '&render=explicit', callback)
        .catch(function (err) { captchaReady = null; throw err; });
    }
    return Promise.all([emailReady, captchaReady]);
  }

  async function waitForServices() {
    // Keep waiting by default. If a script stalls silently, a visitor can restart
    // only the pending downloads. Never retry an actual email delivery here.
    var retry;
    do {
      retry = false;
      setLoading(true, 'Loading…');
      var timer = setTimeout(function () {
        showMsg('Still loading. You can wait, retry, or email info@nikolainesterov.ca.', false);
        submitBtn.textContent = 'Retry loading';
        submitBtn.disabled = false;
        retryLoading = function () {
          retry = true;
          pendingLoads.forEach(function (cancel) { cancel(); });
        };
      }, 30000);
      try {
        await prepareServices();
      } catch (err) {
        if (!retry) throw err;
      } finally {
        clearTimeout(timer);
        retryLoading = null;
      }
    } while (retry);
  }

  if (!isLocalhost) {
    form.addEventListener('focusin', function () {
      // A valid submission below also loads the services if focus was skipped.
      prepareServices().catch(function () { /* Retry on submit. */ });
    }, { once: true });
  }

  /* ── Validate fields only (no captcha check here) ── */
  function validate() {
    var name  = form.querySelector('[name="from_name"]');
    var email = form.querySelector('[name="from_email"]');
    var msg   = form.querySelector('[name="message"]');

    if (!name  || !name.value.trim())       { showMsg('Please enter your name.', true);          return false; }
    if (!email || !validateEmail(email.value)) { showMsg('Please enter a valid email.', true);    return false; }
    if (!msg   || !msg.value.trim())           { showMsg('Please include a message.', true);      return false; }

    var totalLength = (name.value + email.value + msg.value).length;
    if (totalLength > 45000) {
      showMsg('Your message is too long. Please shorten it and try again.', true);
      return false;
    }
    return true;
  }

  function validateEmail(v) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  }

  /* ── UI helpers ── */
  function showMsg(text, isError) {
    if (!msgEl) return;
    msgEl.textContent = text;
    msgEl.className   = 'form-message show' + (isError ? ' error' : '');
  }
  function setLoading(on, label) {
    busy = on;
    if (!submitBtn) return;
    submitBtn.disabled    = on;
    submitBtn.textContent = on ? label : 'Send Message';
  }
  function hideMsg() {
    if (!msgEl) return;
    msgEl.className = 'form-message';
  }

  /* ── Show the captcha with a smooth slide-down ── */
  function showCaptcha() {
    if (!captchaContainer) return;
    captchaContainer.style.display    = 'block';
    /* Trigger transition on next frame */
    requestAnimationFrame(function () {
      captchaContainer.style.maxHeight = '200px';
      captchaContainer.style.marginBottom = '1rem';
    });
  }

  function verificationFailed() {
    awaitingCaptcha = false;
    // Reset on the visitor's next attempt, not in a loop on a failed connection.
    needsReset = true;
    showMsg('Verification expired or failed. Press Send Message to try again.', true);
  }

  async function sendVerified() {
    if (isLocalhost || busy || !awaitingCaptcha) return;
    awaitingCaptcha = false;
    var token = grecaptcha.getResponse(widgetId);
    if (!token) return verificationFailed();
    // A visitor can edit the form while the challenge is open.
    if (!validate()) return;

    setLoading(true, 'Sending…');
    var params = {
      from_name:  form.querySelector('[name="from_name"]').value.trim(),
      last_name:  (form.querySelector('[name="last_name"]') || { value: '' }).value.trim(),
      from_email: form.querySelector('[name="from_email"]').value.trim(),
      subject:    (form.querySelector('[name="subject"]') || { value: 'Website Enquiry' }).value,
      message:    form.querySelector('[name="message"]').value.trim(),
      'g-recaptcha-response': token
    };

    try {
      await emailClient.send(EMAILJS_CONFIG.serviceId, EMAILJS_CONFIG.templateId, params);
      showMsg("Your message has been sent. I'll be in touch soon!", false);
      form.reset();
      captchaContainer.style.maxHeight = '0';
      captchaContainer.style.marginBottom = '0';
      setTimeout(function () {
        if (!awaitingCaptcha) captchaContainer.style.display = 'none';
      }, 400);
    } catch (err) {
      showMsg('Something went wrong. Please email me directly at info@nikolainesterov.ca', true);
    } finally {
      setLoading(false);
      grecaptcha.reset(widgetId);
    }
  }

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    if (retryLoading) return retryLoading();
    if (busy) return;
    hideMsg();
    if (!validate()) return;
    if (isLocalhost) {
      showMsg('Local preview only. No email was sent.', false);
      return;
    }

    try {
      await waitForServices();
      if (!validate()) return;
      showCaptcha();
      if (widgetId === undefined) {
        var widget = captchaContainer.querySelector('.g-recaptcha');
        widgetId = grecaptcha.render(widget, {
          sitekey: widget.dataset.sitekey,
          theme: widget.dataset.theme,
          callback: sendVerified,
          'expired-callback': verificationFailed,
          'error-callback': verificationFailed
        });
      } else if (needsReset) {
        grecaptcha.reset(widgetId);
        needsReset = false;
      }
      awaitingCaptcha = true;
    } catch (err) {
      showMsg('Could not load the contact form. Please try again or email info@nikolainesterov.ca.', true);
      return;
    } finally {
      setLoading(false);
    }

    if (grecaptcha.getResponse(widgetId)) return sendVerified();
    showMsg('Please verify you are not a robot, then your message will send automatically.', false);
  });
  submitBtn.disabled = false;

})();
