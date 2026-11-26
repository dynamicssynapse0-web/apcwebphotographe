/** APC — Page Connexion / Inscription */

(function () {
  'use strict';

  const tabs = {
    login: document.getElementById('tab-login'),
    signup: document.getElementById('tab-signup'),
  };
  const forms = {
    login: document.getElementById('form-login'),
    signup: document.getElementById('form-signup'),
  };
  const alertBox = document.getElementById('auth-alert');
  const title = document.getElementById('auth-card-title');
  const subtitle = document.getElementById('auth-card-subtitle');
  const note = document.getElementById('auth-session-note');

  const messages = {
    'Invalid login credentials': 'Email ou mot de passe incorrect.',
    'Email not confirmed': 'Confirmez votre adresse email depuis votre boîte mail avant de vous connecter.',
    'User already registered': 'Cette adresse email est déjà inscrite. Connectez-vous plutôt.',
    'Password should be at least 6 characters': 'Le mot de passe doit contenir au moins 6 caractères.',
    'Unable to validate email address: invalid format': 'Format d’email invalide.',
  };

  function showAlert(message, type) {
    if (!alertBox) return;
    alertBox.textContent = message;
    alertBox.className = `auth-alert is-${type || 'error'}`;
    alertBox.hidden = false;
  }

  function clearAlert() {
    if (!alertBox) return;
    alertBox.hidden = true;
    alertBox.textContent = '';
  }

  function errorMessage(error) {
    return messages[error && error.message] || (error && error.message) || 'Une erreur est survenue.';
  }

  function activate(mode) {
    Object.entries(tabs).forEach(([key, tab]) => {
      if (!tab) return;
      const selected = key === mode;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });
    Object.entries(forms).forEach(([key, form]) => {
      if (form) form.hidden = key !== mode;
    });
    if (title) title.textContent = mode === 'signup' ? 'Créer votre compte' : 'Bon retour parmi nous';
    if (subtitle) {
      subtitle.textContent = mode === 'signup'
        ? 'Quelques informations suffisent pour rejoindre APC.'
        : 'Connectez-vous pour accéder à votre espace personnel.';
    }
    clearAlert();
  }

  Object.entries(tabs).forEach(([mode, tab]) => {
    if (tab) tab.addEventListener('click', () => activate(mode));
  });

  const tablist = document.querySelector('.auth-tabs');
  if (tablist) {
    tablist.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      const next = event.key === 'ArrowRight' ? 'signup' : 'login';
      activate(next);
      if (tabs[next]) tabs[next].focus();
    });
  }

  Object.entries(forms).forEach(([mode, form]) => {
    if (!form) return;

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      clearAlert();

      const email = form.elements.email.value.trim();
      const password = form.elements.password.value;
      const button = form.querySelector('button[type="submit"]');

      if (!email || !password) {
        showAlert('Renseignez votre email et votre mot de passe.');
        return;
      }
      if (password.length < 6) {
        showAlert('Le mot de passe doit contenir au moins 6 caractères.');
        return;
      }

      button.disabled = true;
      try {
        if (mode === 'login') {
          await window.APCAuth.signIn(email, password);
        } else {
          const result = await window.APCAuth.signUp(email, password);
          if (result.needsConfirmation) {
            showAlert('Compte créé ! Confirmez votre adresse email, puis connectez-vous.', 'success');
          }
        }
      } catch (error) {
        showAlert(errorMessage(error));
      } finally {
        button.disabled = false;
      }
    });
  });

  if (window.location.hash === '#inscription') activate('signup');
  window.addEventListener('hashchange', () => {
    if (window.location.hash === '#inscription') activate('signup');
  });

  if (window.APCAuth) {
    window.APCAuth.ready().then(async () => {
      const session = await window.APCAuth.getSession();
      if (!session || !note) return;

      const profile = await window.APCAuth.getProfile();
      const area = window.APCAuth.areaFor(profile);
      const email = window.APCAuth.escapeHtml(session.user.email || 'votre compte');

      note.innerHTML = `Vous êtes déjà connecté (${email}). <a href="${area.href}">Accéder à votre espace</a>.`;
      note.hidden = false;
    });
  }
})();
