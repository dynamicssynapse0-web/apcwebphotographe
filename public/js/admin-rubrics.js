/** APC — Administration des rubriques et sous-thèmes du catalogue. */

(function () {
  'use strict';

  const panel = document.getElementById('rubrics-panel');
  const list = document.getElementById('rubrics-list');
  const alertBox = document.getElementById('rubrics-alert');
  const refresh = document.getElementById('refresh-rubrics');
  const form = document.getElementById('rubric-form');
  if (!panel || !list) return;

  const escapeHtml = (value) => window.APCAuth.escapeHtml(value);
  let migrated = false;

  function showAlert(message, type) {
    if (!alertBox) return;
    alertBox.textContent = message;
    alertBox.className = `auth-alert is-${type || 'error'}`;
    alertBox.hidden = false;
  }

  function actionButton(action, id, extra, label) {
    const attrs = [`data-action="${action}"`, `data-id="${escapeHtml(id)}"`];
    if (extra.rubric) attrs.push(`data-rubric="${escapeHtml(extra.rubric)}"`);
    return `<button type="button" ${attrs.join(' ')}>${label}</button>`;
  }

  function render(categories) {
    if (!categories.length) {
      list.innerHTML = '<p class="admin-empty">Aucune rubrique. Ajoutez-en une avec le formulaire ci-dessus.</p>';
      return;
    }

    list.innerHTML = `
      <div class="rubric-grid">
        ${categories.map((category) => {
          const id = category.id || '';
          const subs = (category.subcategories || []).map((sub) => `
            <li>
              <span><strong>${escapeHtml(sub.label)}</strong><small>/${escapeHtml(sub.slug)}${sub.default ? ' · automatique' : ''}</small></span>
              <div class="rubric-actions">
                ${sub.default ? '' : actionButton('sub-rename', sub.id || '', { rubric: id }, 'Renommer')}
                ${sub.default ? '' : actionButton('sub-delete', sub.id || '', { rubric: id }, 'Supprimer')}
              </div>
            </li>
          `).join('') || '<li class="field-hint">Aucun sous-thème.</li>';

          return `
            <div class="rubric-card" data-rubric-id="${escapeHtml(id)}">
              <div class="rubric-head">
                <div><strong>${escapeHtml(category.label)}</strong><small>/${escapeHtml(category.slug)}</small></div>
                <div class="rubric-actions">
                  ${actionButton('rubric-rename', id, {}, 'Renommer')}
                  ${actionButton('rubric-delete', id, {}, 'Supprimer')}
                </div>
              </div>
              <ul class="rubric-subs">${subs}</ul>
              <form class="rubric-sub-form" data-rubric="${escapeHtml(id)}">
                <input name="label" type="text" maxlength="80" placeholder="Nouveau sous-thème" required>
                <button class="btn btn-ghost" type="submit">Ajouter</button>
              </form>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  async function load() {
    list.innerHTML = '<p class="field-hint">Chargement…</p>';
    try {
      const payload = await window.APCAuth.apiFetch('/api/admin/rubrics');
      const categories = Array.isArray(payload.categories) ? payload.categories : [];
      migrated = categories.some((category) => category.id);
      if (!migrated) {
        showAlert('Appliquez supabase/rubrics_and_photo_permissions.sql pour activer l’administration des rubriques.');
      }
      render(categories);
    } catch (error) {
      list.innerHTML = `<p class="ap-empty">Chargement impossible : ${escapeHtml(error.message)}</p>`;
    }
  }

  async function send(path, options, message) {
    try {
      const payload = await window.APCAuth.apiFetch(path, options);
      showAlert(message, 'success');
      if (payload && Array.isArray(payload.categories)) render(payload.categories);
      else await load();
      return true;
    } catch (error) {
      showAlert(error.message);
      return false;
    }
  }

  if (form) {
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!migrated) {
        showAlert('Migration SQL requise avant de modifier les rubriques.');
        return;
      }
      const label = form.elements.label.value.trim();
      const slug = form.elements.slug.value.trim();
      if (!label) return;

      const ok = await send('/api/admin/rubrics', {
        method: 'POST',
        body: JSON.stringify({ label, slug }),
      }, 'Rubrique ajoutée.');
      if (ok) form.reset();
    });
  }

  list.addEventListener('submit', async (event) => {
    const subForm = event.target.closest && event.target.closest('.rubric-sub-form');
    if (!subForm) return;
    event.preventDefault();

    const label = subForm.elements.label.value.trim();
    if (!label) return;
    const rubricId = subForm.dataset.rubric;
    if (!rubricId) {
      showAlert('Migration SQL requise avant de modifier les rubriques.');
      return;
    }
    const ok = await send(`/api/admin/rubrics/${encodeURIComponent(rubricId)}/subcategories`, {
      method: 'POST',
      body: JSON.stringify({ label }),
    }, 'Sous-thème ajouté.');
    if (ok) subForm.reset();
  });

  list.addEventListener('click', async (event) => {
    const button = event.target.closest && event.target.closest('button[data-action]');
    if (!button) return;
    if (!button.dataset.id) {
      showAlert('Administration des rubriques indisponible : migration SQL non appliquée.');
      return;
    }

    const { action, id, rubric } = button.dataset;
    const rubricPath = `/api/admin/rubrics/${encodeURIComponent(id)}`;
    const subPath = `/api/admin/rubrics/${encodeURIComponent(rubric)}/subcategories/${encodeURIComponent(id)}`;

    if (action === 'rubric-rename' || action === 'sub-rename') {
      const current = button.closest('li, .rubric-head').querySelector('strong').textContent.trim();
      const label = window.prompt('Nouveau libellé :', current);
      if (!label || !label.trim()) return;
      await send(action === 'rubric-rename' ? rubricPath : subPath, {
        method: 'PATCH',
        body: JSON.stringify({ label: label.trim() }),
      }, 'Libellé mis à jour.');
      return;
    }

    if (action === 'rubric-delete' || action === 'sub-delete') {
      if (!window.confirm('Supprimer définitivement cette rubrique ?')) return;
      await send(action === 'rubric-delete' ? rubricPath : subPath, {
        method: 'DELETE',
      }, 'Rubrique supprimée.');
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
