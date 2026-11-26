/** APC — Modération des photos soumises (réservé aux administrateurs). */

(function () {
  'use strict';

  const panel = document.getElementById('photos-panel');
  const list = document.getElementById('admin-photos-list');
  const alertBox = document.getElementById('photos-alert');
  const refresh = document.getElementById('refresh-admin-photos');
  if (!panel || !list) return;

  const escapeHtml = (value) => window.APCAuth.escapeHtml(value);

  function showAlert(message, type) {
    if (!alertBox) return;
    alertBox.textContent = message;
    alertBox.className = `auth-alert is-${type || 'error'}`;
    alertBox.hidden = false;
  }

  async function load() {
    list.innerHTML = '<p class="field-hint">Chargement…</p>';
    try {
      const payload = await window.APCAuth.apiFetch('/api/admin/photos?status=all');
      const photos = Array.isArray(payload.photos) ? payload.photos : [];
      if (!photos.length) {
        list.innerHTML = '<p class="ap-empty">Aucune photo dans le catalogue.</p>';
        return;
      }
      list.innerHTML = photos.map((photo) => `
        <div class="admin-photo-row" data-id="${escapeHtml(photo.id)}">
          <img src="${escapeHtml(photo.image_url || '')}" alt="" loading="lazy">
          <div>
            <strong>${escapeHtml(photo.title || 'Sans titre')}</strong>
            <small>${escapeHtml(photo.category || '')} · ${escapeHtml(photo.subcategory || '')} · ${escapeHtml(photo.city || '')}</small>
          </div>
          <div class="admin-photo-actions">
            <button class="btn btn-ghost" type="button" data-decision="rejected">Retirer du catalogue</button>
          </div>
        </div>
      `).join('');
    } catch (error) {
      list.innerHTML = `<p class="ap-empty">Chargement impossible : ${escapeHtml(error.message)}</p>`;
    }
  }

  list.addEventListener('click', async (event) => {
    const button = event.target.closest && event.target.closest('button[data-decision]');
    if (!button) return;

    const row = button.closest('.admin-photo-row');
    if (!row) return;
    button.disabled = true;

    try {
      const payload = await window.APCAuth.apiFetch(`/api/admin/photos/${encodeURIComponent(row.dataset.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: button.dataset.decision }),
      });
      showAlert('Photo retirée du catalogue.', 'success');
      if (!payload || !payload.photo) return;
      await load();
    } catch (error) {
      showAlert(error.message);
      button.disabled = false;
    }
  });

  if (refresh) refresh.addEventListener('click', load);

  if (window.APCAuth) {
    window.APCAuth.ready().then(async () => {
      const guard = await window.APCAuth.protectPage({ adminOnly: true });
      if (!guard.allowed) return;
      panel.hidden = false;
      await load();
    });
  }
})();
