/** APC — Page de candidature photographe (protégée) */

(function () {
  'use strict';

  const gate = document.getElementById('auth-gate');
  const area = document.getElementById('application-area');
  const statusCard = document.getElementById('application-status');
  const form = document.getElementById('application-form');
  const alertBox = document.getElementById('application-alert');
  const fileInputs = {
    profile: document.getElementById('profile_photo'),
    samples: document.getElementById('sample_photos'),
  };
  const previews = {
    profile: document.getElementById('profile-preview'),
    samples: document.getElementById('samples-preview'),
  };
  const sampleCount = document.getElementById('samples-count');

  const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
  const MAX_SIZE = 10 * 1024 * 1024;
  const TEXT_FIELDS = ['last_name', 'first_name', 'city', 'country', 'bio'];

  const selected = { profile: null, samples: [] };
  let previewUrls = [];

  const statusLabels = {
    pending: 'Candidature en attente d’examen',
    approved: 'Candidature approuvée',
    rejected: 'Candidature refusée',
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

  function revokePreviews() {
    previewUrls.forEach((url) => URL.revokeObjectURL(url));
    previewUrls = [];
  }

  function validateFile(file) {
    if (!ACCEPTED_TYPES.includes(file.type)) {
      return 'Utilisez uniquement des images JPEG, PNG ou WebP.';
    }
    if (file.size > MAX_SIZE) {
      return `« ${file.name} » dépasse la limite de 10 Mo.`;
    }
    return null;
  }

  function addFiles(kind, files) {
    let hadError = false;

    Array.from(files || []).forEach((file) => {
      const problem = validateFile(file);
      if (problem) {
        showAlert(problem);
        hadError = true;
        return;
      }

      if (kind === 'profile') {
        selected.profile = file;
        return;
      }

      if (selected.samples.length >= 2) {
        showAlert('Vous avez déjà sélectionné deux photos. Supprimez-en une pour la remplacer.');
        hadError = true;
        return;
      }

      const duplicate = selected.samples.some((item) => (
        item.name === file.name && item.size === file.size && item.lastModified === file.lastModified
      ));
      if (!duplicate) selected.samples.push(file);
    });

    if (!hadError) clearAlert();
    renderPreviews();
  }

  function renderPreviews() {
    revokePreviews();

    Object.keys(previews).forEach((kind) => {
      const container = previews[kind];
      if (!container) return;

      const files = kind === 'profile'
        ? (selected.profile ? [selected.profile] : [])
        : selected.samples;

      container.innerHTML = files.map((file, index) => {
        const url = URL.createObjectURL(file);
        previewUrls.push(url);
        const name = window.APCAuth.escapeHtml(file.name);

        return `
          <div class="photo-card">
            <img src="${url}" alt="Aperçu de ${name}">
            <span class="photo-card-meta" title="${name}">${name}</span>
            <button class="photo-remove" type="button" data-remove="${kind}" data-index="${index}" aria-label="Supprimer ${name}">×</button>
          </div>
        `;
      }).join('');
    });

    if (sampleCount) sampleCount.textContent = `${selected.samples.length} / 2`;
  }

  Object.entries(fileInputs).forEach(([kind, input]) => {
    if (!input) return;
    input.addEventListener('change', () => {
      addFiles(kind, input.files);
      // Permet de réajouter le même fichier après l'avoir supprimé.
      input.value = '';
    });
  });

  document.querySelectorAll('.photo-dropzone').forEach((zone) => {
    const kind = zone.dataset.dropzone;
    const input = fileInputs[kind];
    if (!input) return;

    zone.addEventListener('click', () => input.click());
    zone.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      input.click();
    });

    ['dragenter', 'dragover'].forEach((type) => {
      zone.addEventListener(type, (event) => {
        event.preventDefault();
        zone.classList.add('is-dragover');
      });
    });
    ['dragleave', 'drop'].forEach((type) => {
      zone.addEventListener(type, (event) => {
        event.preventDefault();
        zone.classList.remove('is-dragover');
      });
    });
    zone.addEventListener('drop', (event) => addFiles(kind, event.dataTransfer.files));
  });

  document.addEventListener('click', (event) => {
    const button = event.target.closest && event.target.closest('[data-remove]');
    if (!button) return;

    const kind = button.dataset.remove;
    const index = Number(button.dataset.index);
    if (kind === 'profile') selected.profile = null;
    if (kind === 'samples') selected.samples.splice(index, 1);
    renderPreviews();
  });

  /** Numéros camerounais : 9 chiffres, enregistrés avec l'indicatif +237. */
  function normalizePhone(value) {
    let digits = String(value || '').replace(/\D/g, '');
    if (digits.startsWith('237')) digits = digits.slice(3);
    if (digits.length !== 9) return null;
    return `+237${digits}`;
  }

  function renderStatus(application) {
    if (!statusCard) return;

    const status = ['pending', 'approved', 'rejected'].includes(application.status)
      ? application.status
      : 'pending';
    const reason = status === 'rejected' && application.rejection_reason
      ? `<p>Motif du refus : ${window.APCAuth.escapeHtml(application.rejection_reason)}</p>`
      : '';
    const help = status === 'rejected'
      ? '<p>Vous pouvez déposer un nouveau dossier ci-dessous.</p>'
      : status === 'approved'
        ? '<div class="approved-message">'
          + '<p>Bienvenue parmi les photographes APC. Votre espace est activé.</p>'
          + '<a class="btn btn-signup btn-workspace" href="espace-travail.html">Accéder à mon espace de travail '
          + '<svg aria-hidden="true"><use href="#icon-arrow"/></svg></a>'
          + '</div>'
        : '<p>Merci de votre patience : notre équipe examine votre dossier.</p>';

    statusCard.innerHTML = `
      <span class="status-badge" data-status="${status}">${statusLabels[status]}</span>
      <div>${reason}${help}</div>
    `;
    statusCard.hidden = false;
    if (form) form.hidden = status === 'approved';
  }

  async function loadApplication() {
    try {
      const { application } = await window.APCAuth.apiFetch('/api/applications/me');
      if (application) renderStatus(application);
    } catch (error) {
      if (!statusCard) return;
      statusCard.innerHTML = '<div><p>Le suivi des candidatures est momentanément indisponible. Vous pouvez tout de même préparer votre dossier.</p></div>';
      statusCard.hidden = false;
    }
  }

  if (form) {
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      clearAlert();

      const missing = TEXT_FIELDS.filter((name) => !form.elements[name].value.trim());
      if (missing.length) {
        showAlert('Veuillez remplir tous les champs obligatoires.');
        return;
      }

      const phone = normalizePhone(form.elements.phone_local.value);
      const whatsapp = normalizePhone(form.elements.whatsapp_local.value);
      if (!phone || !whatsapp) {
        showAlert('Renseignez 9 chiffres pour le téléphone et WhatsApp (indicatif +237 déjà appliqué).');
        return;
      }
      if (!selected.profile) {
        showAlert('Ajoutez votre photo de profil.');
        return;
      }
      if (selected.samples.length !== 2) {
        showAlert(`Ajoutez exactement deux photos d’échantillon (${selected.samples.length} / 2).`);
        return;
      }

      const data = new FormData();
      TEXT_FIELDS.forEach((name) => data.append(name, form.elements[name].value.trim()));
      data.append('phone', phone);
      data.append('whatsapp', whatsapp);
      data.append('profile_photo', selected.profile, selected.profile.name);
      selected.samples.forEach((file) => data.append('sample_photos', file, file.name));

      const pressCard = form.elements.press_card.files[0];
      if (pressCard) data.append('press_card', pressCard, pressCard.name);

      const button = form.querySelector('button[type="submit"]');
      button.disabled = true;
      try {
        await window.APCAuth.apiFetch('/api/applications', { method: 'POST', body: data });
        showAlert('Candidature envoyée. Son statut est désormais « en attente ».', 'success');
        await loadApplication();
      } catch (error) {
        showAlert(error.message);
      } finally {
        button.disabled = false;
      }
    });
  }

  renderPreviews();

  if (window.APCAuth) {
    window.APCAuth.ready().then(async () => {
      const guard = await window.APCAuth.protectPage();

      if (!guard.allowed) {
        if (guard.reason === 'role' && gate) {
          gate.innerHTML = `
            <div class="gate-icon" aria-hidden="true">⚙️</div>
            <h2>Espace Administrateur</h2>
            <p>Votre compte dispose d'un accès administration. Utilisez l'espace dédié pour traiter les candidatures.</p>
            <div class="hero-actions"><a class="btn btn-signup" href="admin.html">Ouvrir l'espace Admin</a></div>
          `;
        }
        return;
      }

      if (gate) gate.hidden = true;
      if (area) area.hidden = false;
      await loadApplication();
    });
  }
})();
