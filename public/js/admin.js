/** APC — Tableau de bord d'administration (protégé) */

(function () {
  'use strict';

  const area = document.getElementById('admin-area');
  const gate = document.getElementById('auth-gate');
  const rows = document.getElementById('admin-rows');
  const empty = document.getElementById('admin-empty');
  const count = document.getElementById('admin-count');
  const alertBox = document.getElementById('admin-alert');
  const filters = Array.from(document.querySelectorAll('.admin-filter'));

  let currentFilter = 'all';

  function showAlert(message, type) {
    if (!alertBox) return;
    alertBox.textContent = message;
    alertBox.className = `auth-alert is-${type || 'error'}`;
    alertBox.hidden = false;
  }

  function safeUrl(url) {
    const value = String(url || '');
    if (!/^https?:\/\//i.test(value)) return null;
    return window.APCAuth.escapeHtml(value);
  }

  function formatDate(value) {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString('fr-FR');
  }

  function sampleLinks(urls) {
    if (!Array.isArray(urls) || !urls.length) return '<small>Aucun échantillon</small>';
    return urls.map((url, index) => {
      const safe = safeUrl(url);
      return safe
        ? `<a href="${safe}" target="_blank" rel="noopener">Échantillon ${index + 1}</a>`
        : '';
    }).filter(Boolean).join(' · ');
  }

  function render(applications) {
    if (!rows) return;

    rows.innerHTML = applications.map((item) => {
      const status = ['pending', 'approved', 'rejected'].includes(item.status) ? item.status : 'pending';
      const name = [item.first_name, item.last_name].filter(Boolean).join(' ') || 'Candidat';
      const profile = safeUrl(item.profile_photo_url);
      const pressCard = safeUrl(item.press_card_url);
      const reason = item.rejection_reason
        ? `<small>Motif : ${window.APCAuth.escapeHtml(item.rejection_reason)}</small>`
        : '';

      return `
        <tr>
          <td><strong>${window.APCAuth.escapeHtml(name)}</strong><small>${window.APCAuth.escapeHtml(item.city || '—')} · ${window.APCAuth.escapeHtml(item.country || '—')}</small></td>
          <td><small>${window.APCAuth.escapeHtml(item.phone || '—')}<br>${window.APCAuth.escapeHtml(item.whatsapp || '—')}</small></td>
          <td>
            ${profile ? `<a href="${profile}" target="_blank" rel="noopener">Photo de profil</a><br>` : ''}
            ${sampleLinks(item.sample_photos)}
            <small>Déposé le ${formatDate(item.created_at)}</small>
          </td>
          <td><span class="status-badge" data-status="${status}">${status}</span>${reason}</td>
          <td>${pressCard ? `<a href="${pressCard}" target="_blank" rel="noopener">Ouvrir (1 h)</a>` : '<small>Non fournie</small>'}</td>
          <td>
            <div class="moderation-actions">
              <button type="button" data-id="${window.APCAuth.escapeHtml(item.id)}" data-decision="approved">Approuver</button>
              <button type="button" data-id="${window.APCAuth.escapeHtml(item.id)}" data-decision="rejected">Refuser</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    if (empty) empty.hidden = applications.length > 0;
    if (count) count.textContent = `${applications.length} candidature${applications.length > 1 ? 's' : ''}`;
  }

  async function load(status) {
    try {
      const query = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
      const { applications } = await window.APCAuth.apiFetch(`/api/admin/applications${query}`);
      render(applications || []);
    } catch (error) {
      showAlert(error.message);
      render([]);
    }
  }

  filters.forEach((button) => {
    button.addEventListener('click', () => {
      currentFilter = button.dataset.status;
      filters.forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
      load(currentFilter);
    });
  });

  if (rows) {
    rows.addEventListener('click', async (event) => {
      const button = event.target.closest && event.target.closest('button[data-decision]');
      if (!button) return;

      const decision = button.dataset.decision;
      const payload = { status: decision };

      if (decision === 'rejected') {
        const reason = window.prompt('Motif du rejet (obligatoire) :');
        if (!reason || !reason.trim()) {
          showAlert('Un motif est obligatoire pour refuser une candidature.');
          return;
        }
        payload.rejection_reason = reason.trim();
      }

      button.disabled = true;
      try {
        const result = await window.APCAuth.apiFetch(`/api/admin/applications/${encodeURIComponent(button.dataset.id)}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        const baseMessage = decision === 'approved' ? 'Candidature approuvée.' : 'Candidature refusée.';
        showAlert(result && result.warning ? `${baseMessage} ⚠ ${result.warning}` : baseMessage,
          result && result.warning ? 'info' : 'success');
        await load(currentFilter);
      } catch (error) {
        showAlert(error.message);
      } finally {
        button.disabled = false;
      }
    });
  }

  if (window.APCAuth) {
    window.APCAuth.ready().then(async () => {
      const guard = await window.APCAuth.protectPage({ adminOnly: true });

      if (!guard.allowed) {
        if (guard.reason === 'role' && gate) {
          gate.innerHTML = `
            <div class="gate-icon" aria-hidden="true">⛔</div>
            <h2>Accès refusé</h2>
            <p>Votre compte n'a pas le rôle administrateur. Cet espace est réservé à l'équipe APC.</p>
            <div class="hero-actions"><a class="btn btn-ghost" href="index.html">Retour à l'accueil</a></div>
          `;
        }
        return;
      }

      if (gate) gate.hidden = true;
      if (area) area.hidden = false;
      await load(currentFilter);
    });
  }
})();
