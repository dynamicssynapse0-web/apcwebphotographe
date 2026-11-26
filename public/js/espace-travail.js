/** APC — Espace de travail du photographe : soumission et suivi des photos. */

(function () {
  'use strict';

  const gate = document.getElementById('auth-gate');
  const area = document.getElementById('workspace-area');
  const form = document.getElementById('photo-form');
  const alertBox = document.getElementById('photo-alert');
  const nameLabel = document.getElementById('workspace-name');
  const fileInputs = {
    photo: document.getElementById('photo'),
    secondary: document.getElementById('secondary_photos'),
  };
  const previews = {
    photo: document.getElementById('photo-preview'),
    secondary: document.getElementById('secondary-preview'),
  };
  const secondaryCount = document.getElementById('secondary-count');
  const categoryInput = document.getElementById('category');
  const subcategoryInput = document.getElementById('subcategory');
  const list = document.getElementById('photos-list');
  const countLabel = document.getElementById('photos-count');
  const refreshButton = document.getElementById('refresh-photos');
  const editForm = document.getElementById('photo-edit-form');
  const editAlert = document.getElementById('edit-alert');
  const editCategory = document.getElementById('edit-category');
  const editSubcategory = document.getElementById('edit-subcategory');
  const editCancel = document.getElementById('edit-cancel');
  const progressBox = document.getElementById('upload-progress');
  const progressFill = document.getElementById('upload-progress-fill');
  const progressLabel = document.getElementById('upload-progress-label');
  let photosCache = [];

  // Repli local ; la source officielle est /api/taxonomy (même données que le menu).
  let SUBTHEMES = {
    'Actualité': ['Politique', 'Élections', 'Société', 'Vie publique'],
    'Sport': ['Lions Indomptables', 'Elite One', 'Stades', 'Supporters'],
    'Culture': ['Ngondo', 'Nguon', 'Chefferies', 'Musique', 'Festivals'],
    'Vie quotidienne': ['Marchés', 'Moto-taxi', 'Port de Douala', 'Écoles'],
    'Tourisme': ['Kribi', 'Mont Fako', 'Waza', 'Dja', 'Chutes de la Lobé'],
    'Économie': ['Cacao', 'Café', 'Agriculture', 'Port', 'Startups'],
  };

  fetch('/api/taxonomy', { credentials: 'same-origin' })
    .then((response) => (response.ok ? response.json() : Promise.reject(new Error('taxonomie indisponible'))))
    .then((payload) => {
      SUBTHEMES = (payload.categories || []).reduce((acc, category) => {
        acc[category.label] = (category.subcategories || []).map((sub) => sub.label);
        return acc;
      }, {});
      if (Object.keys(SUBTHEMES).length) populateCategories();
      updateSubthemes();
      if (editForm && !editForm.hidden) updateSubthemes('edit');
    })
    .catch(() => { /* On conserve la taxonomie de repli. */ });

  const STATUS_LABELS = {
    pending: 'En attente',
    published: 'Publiée',
    rejected: 'Refusée',
  };

  const escapeHtml = (value) => window.APCAuth.escapeHtml(value);
  const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
  const MAX_SIZE = 10 * 1024 * 1024;
  const MAX_SECONDARY = 3;

  const selected = { photo: null, secondary: [] };
  let previewUrls = [];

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

  function setUploadProgress(percent) {
    const value = Math.max(0, Math.min(100, Number(percent) || 0));
    if (progressFill) progressFill.style.width = `${value}%`;
    if (progressLabel) progressLabel.textContent = `${value} %`;
    if (progressBox) progressBox.hidden = false;
  }

  function hideUploadProgress() {
    if (progressBox) progressBox.hidden = true;
  }

  function showEditAlert(message, type) {
    if (!editAlert) return;
    editAlert.textContent = message;
    editAlert.className = `auth-alert is-${type || 'error'}`;
    editAlert.hidden = false;
  }

  function clearEditAlert() {
    if (!editAlert) return;
    editAlert.hidden = true;
    editAlert.textContent = '';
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

      if (kind === 'photo') {
        selected.photo = file;
        return;
      }

      if (selected.secondary.length >= MAX_SECONDARY) {
        showAlert(`Vous avez déjà ajouté ${MAX_SECONDARY} images secondaires. Supprimez-en une pour la remplacer.`);
        hadError = true;
        return;
      }

      const duplicate = selected.secondary.some((item) => (
        item.name === file.name && item.size === file.size && item.lastModified === file.lastModified
      ));
      if (!duplicate) selected.secondary.push(file);
    });

    if (!hadError) clearAlert();
    renderPreviews();
  }

  function renderPreviews() {
    revokePreviews();

    Object.keys(previews).forEach((kind) => {
      const container = previews[kind];
      if (!container) return;

      const files = kind === 'photo'
        ? (selected.photo ? [selected.photo] : [])
        : selected.secondary;

      container.innerHTML = files.map((file, index) => {
        const url = URL.createObjectURL(file);
        previewUrls.push(url);
        const name = escapeHtml(file.name);

        return `
          <div class="photo-card">
            <img src="${url}" alt="Aperçu de ${name}">
            <span class="photo-card-meta" title="${name}">${name}</span>
            <button class="photo-remove" type="button" data-remove-kind="${kind}" data-index="${index}" aria-label="Supprimer ${name}">×</button>
          </div>
        `;
      }).join('');
    });

    if (secondaryCount) secondaryCount.textContent = `${selected.secondary.length} / ${MAX_SECONDARY}`;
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
    const input = fileInputs[zone.dataset.dropzone];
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
    zone.addEventListener('drop', (event) => addFiles(zone.dataset.dropzone, event.dataTransfer.files));
  });

  document.addEventListener('click', (event) => {
    const button = event.target.closest && event.target.closest('[data-remove-kind]');
    if (!button) return;

    const kind = button.dataset.removeKind;
    const index = Number(button.dataset.index);
    if (kind === 'photo') selected.photo = null;
    if (kind === 'secondary') selected.secondary.splice(index, 1);
    renderPreviews();
  });

  function populateCategories() {
    [categoryInput, editCategory].forEach((select) => {
      if (!select) return;
      const current = select.value;
      select.innerHTML = '<option value="">Choisir une rubrique…</option>'
        + Object.keys(SUBTHEMES).map((label) => (
          `<option value="${escapeHtml(label)}">${escapeHtml(label)}</option>`
        )).join('');
      if (current && SUBTHEMES[current]) select.value = current;
    });
  }

  function updateSubthemes(target) {
    const categorySelect = target === 'edit' ? editCategory : categoryInput;
    const subcategorySelect = target === 'edit' ? editSubcategory : subcategoryInput;
    if (!categorySelect || !subcategorySelect) return;
    const options = SUBTHEMES[categorySelect.value] || [];
    subcategorySelect.innerHTML = options.length
      ? '<option value="">Choisir un sous-thème…</option>'
        + options.map((item) => `<option value="${escapeHtml(item)}">${escapeHtml(item)}</option>`).join('')
      : '<option value="">Choisir d\'abord une rubrique…</option>';
    subcategorySelect.disabled = options.length === 0;
    // Rubrique sans sous-thème : on présélectionne « Général » pour éviter le blocage.
    if (options.length === 1 && options[0] === 'Général') subcategorySelect.value = 'Général';
  }

  if (categoryInput) categoryInput.addEventListener('change', () => updateSubthemes());
  if (editCategory) editCategory.addEventListener('change', () => updateSubthemes('edit'));
  updateSubthemes();
  updateSubthemes('edit');

  const dateInput = document.getElementById('taken_at');
  if (dateInput) dateInput.value = new Date().toISOString().slice(0, 10);

  function renderPhotos(photos) {
    if (!list) return;

    if (countLabel) {
      countLabel.textContent = `${photos.length} photo${photos.length > 1 ? 's' : ''} soumise${photos.length > 1 ? 's' : ''}`;
    }

    if (!photos.length) {
      list.innerHTML = '<p class="admin-empty">Vous n\'avez pas encore soumis de photo. Utilisez le formulaire ci-dessus pour commencer.</p>';
      return;
    }

    list.innerHTML = `
      <div class="admin-table-wrap">
        <table class="admin-table submissions-table">
          <thead>
            <tr><th>Photo</th><th>Titre / Rubrique</th><th>Lieu / Date</th><th>Secondaires</th><th>Licence</th><th>Statut</th><th>Actions</th></tr>
          </thead>
          <tbody>
            ${photos.map((photo) => {
              const status = STATUS_LABELS[photo.status] || 'En attente';
              const license = photo.license_type === 'commercial' ? 'Commerciale' : 'Éditoriale';
              const keywords = Array.isArray(photo.tags) ? photo.tags.join(', ') : '';
              const secondary = Array.isArray(photo.secondary_photos) ? photo.secondary_photos : [];
              const secondaryHtml = secondary.length
                ? `<div class="secondary-thumbs">${secondary.map((url) => `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer"><img class="submission-thumb" src="${escapeHtml(url)}" alt="Image secondaire"></a>`).join('')}</div>`
                : '<span class="field-hint">—</span>';
              return `
                <tr>
                  <td><a href="${escapeHtml(photo.image_url)}" target="_blank" rel="noopener noreferrer"><img class="submission-thumb" src="${escapeHtml(photo.image_url)}" alt=""></a></td>
                  <td><strong>${escapeHtml(photo.title)}</strong><small>${escapeHtml(photo.category)} · ${escapeHtml(photo.subcategory)}</small>${keywords ? `<small>${escapeHtml(keywords)}</small>` : ''}</td>
                  <td>${escapeHtml(photo.city)}, ${escapeHtml(photo.country)}<small>${escapeHtml(photo.taken_at)}</small></td>
                  <td>${secondaryHtml}</td>
                  <td>${license}</td>
                  <td><span class="status-badge" data-status="${escapeHtml(photo.status)}">${status}</span></td>
                  <td>
                    <div class="photo-actions">
                      <button class="btn btn-ghost" type="button" data-edit-photo="${escapeHtml(photo.id)}">Modifier</button>
                      <button class="btn btn-ghost" type="button" data-delete-photo="${escapeHtml(photo.id)}">Supprimer</button>
                    </div>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  async function loadPhotos() {
    try {
      const { photos } = await window.APCAuth.apiFetch('/api/photos/me');
      photosCache = photos || [];
      renderPhotos(photosCache);
    } catch (error) {
      if (error.status === 403) {
        if (gate) {
          gate.innerHTML = `
            <div class="gate-icon" aria-hidden="true">⚠️</div>
            <h2>Espace réservé aux photographes</h2>
            <p>Votre candidature n'est pas encore approuvée. Consultez son avancement depuis votre espace photographe.</p>
            <div class="hero-actions"><a class="btn btn-signup" href="devenir-contributeur.html">Suivre ma candidature</a></div>
          `;
          gate.hidden = false;
        }
        if (area) area.hidden = true;
        return;
      }
      if (list) list.innerHTML = '<p class="admin-empty">Impossible de charger vos photos pour le moment.</p>';
      if (countLabel) countLabel.textContent = 'Indisponible';
    }
  }

  if (refreshButton) refreshButton.addEventListener('click', loadPhotos);

  function startEdit(id) {
    if (!editForm) return;
    const photo = photosCache.find((item) => item.id === id);
    if (!photo) return;

    const values = {
      id: photo.id,
      title: photo.title,
      category: photo.category,
      subcategory: photo.subcategory,
      city: photo.city,
      country: photo.country,
      taken_at: photo.taken_at,
      license_type: photo.license_type,
      caption: photo.caption,
      keywords: Array.isArray(photo.tags) ? photo.tags.join(', ') : '',
    };
    Object.entries(values).forEach(([name, value]) => {
      if (editForm.elements[name]) editForm.elements[name].value = value || '';
    });
    updateSubthemes('edit');
    if (editSubcategory) editSubcategory.value = values.subcategory || '';
    clearEditAlert();
    editForm.hidden = false;
    editForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  if (list) {
    list.addEventListener('click', async (event) => {
      const editButton = event.target.closest && event.target.closest('[data-edit-photo]');
      if (editButton) {
        startEdit(editButton.dataset.editPhoto);
        return;
      }

      const deleteButton = event.target.closest && event.target.closest('[data-delete-photo]');
      if (!deleteButton) return;
      if (!window.confirm('Supprimer définitivement cette photo et ses images secondaires ?')) return;

      deleteButton.disabled = true;
      try {
        await window.APCAuth.apiFetch(`/api/photos/${encodeURIComponent(deleteButton.dataset.deletePhoto)}`, {
          method: 'DELETE',
        });
        showAlert('Photo supprimée.', 'success');
        await loadPhotos();
      } catch (error) {
        showAlert(error.message);
        deleteButton.disabled = false;
      }
    });
  }

  if (editCancel) editCancel.addEventListener('click', () => {
    editForm.hidden = true;
    clearEditAlert();
  });

  if (editForm) {
    editForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      clearEditAlert();

      const required = ['title', 'category', 'subcategory', 'city', 'country', 'taken_at', 'caption', 'license_type'];
      const missing = required.filter((name) => !editForm.elements[name].value.trim());
      if (missing.length) {
        showEditAlert('Veuillez remplir tous les champs obligatoires.');
        return;
      }

      const body = {};
      required.forEach((name) => { body[name] = editForm.elements[name].value.trim(); });
      body.keywords = editForm.elements.keywords.value.trim();

      const button = editForm.querySelector('button[type="submit"]');
      button.disabled = true;
      try {
        await window.APCAuth.apiFetch(`/api/photos/${encodeURIComponent(editForm.elements.id.value)}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
        editForm.hidden = true;
        showAlert('Photo modifiée avec succès.', 'success');
        await loadPhotos();
      } catch (error) {
        showEditAlert(error.message);
      } finally {
        button.disabled = false;
      }
    });
  }

  if (form) {
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      clearAlert();

      if (!selected.photo) {
        showAlert('Ajoutez une photo haute résolution avant de soumettre.');
        return;
      }

      const required = ['title', 'category', 'subcategory', 'city', 'country', 'taken_at', 'caption', 'license_type'];
      const missing = required.filter((name) => !form.elements[name].value.trim());
      if (missing.length) {
        showAlert('Veuillez remplir tous les champs obligatoires.');
        return;
      }

      const data = new FormData();
      data.append('photo', selected.photo, selected.photo.name);
      selected.secondary.forEach((file) => data.append('secondary_photos', file, file.name));
      required.forEach((name) => data.append(name, form.elements[name].value.trim()));
      data.append('keywords', form.elements.keywords.value.trim());

      const button = form.querySelector('button[type="submit"]');
      button.disabled = true;
      setUploadProgress(0);
      try {
        await window.APCAuth.uploadWithProgress('/api/photos', data, setUploadProgress);
        form.reset();
        selected.photo = null;
        selected.secondary = [];
        renderPreviews();
        updateSubthemes();
        if (dateInput) dateInput.value = new Date().toISOString().slice(0, 10);
        showAlert('Photo publiée avec succès dans le catalogue APC.', 'success');
        await loadPhotos();
      } catch (error) {
        showAlert(error.message);
      } finally {
        hideUploadProgress();
        button.disabled = false;
      }
    });
  }

  renderPreviews();

  window.APCAuth.ready().then(async () => {
    const guard = await window.APCAuth.protectPage();
    if (!guard.allowed) {
      if (guard.reason === 'login' && gate) {
        gate.innerHTML = `
          <div class="gate-icon" aria-hidden="true">🔒</div>
          <h2>Connectez-vous pour accéder à votre espace</h2>
          <p>Un compte photographe APC est nécessaire pour soumettre des photos.</p>
          <div class="hero-actions">
            <a class="btn btn-signup" href="connexion.html?redirect=%2Fespace-travail.html">Se connecter</a>
            <a class="btn btn-ghost" href="connexion.html#inscription">Créer un compte</a>
          </div>
        `;
      }
      return;
    }

    if (gate) gate.hidden = true;
    if (area) area.hidden = false;

    if (nameLabel && guard.profile) {
      const name = [guard.profile.prenom, guard.profile.nom]
        .filter(Boolean).join(' ').trim();
      nameLabel.textContent = name || guard.profile.email || 'photographe';
    }

    await loadPhotos();
  });
})();
