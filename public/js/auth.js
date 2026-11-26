/**
 * APC — Authentification navigateur partagée
 *
 * - Récupère la configuration publique via GET /api/config (jamais la clé service_role).
 * - Conserve la session Supabase dans le stockage du navigateur.
 * - Joint le JWT à tous les appels vers /api/ via apiFetch().
 * - Met à jour les boutons du header sur toutes les pages.
 */

(function () {
  'use strict';

  let clientPromise = null;
  let readyPromise = null;
  let cachedProfile = null;
  let cachedSession = null;

  const LOGGED_OUT_HTML = `
    <a class="contributor-link" href="devenir-contributeur.html">Devenir contributeur</a>
    <a class="btn btn-outline" href="connexion.html">Connexion</a>
    <a class="btn btn-signup" href="connexion.html#inscription">S'inscrire</a>
  `;

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[char]);
  }

  async function getClient() {
    if (!clientPromise) {
      clientPromise = (async () => {
        const response = await fetch('/api/config', { credentials: 'same-origin' });
        if (!response.ok) throw new Error('Configuration publique indisponible');

        const config = await response.json();
        if (!config.supabaseUrl || !config.supabaseAnonKey) {
          throw new Error('Configuration Supabase incomplète côté serveur');
        }
        if (!window.supabase || typeof window.supabase.createClient !== 'function') {
          throw new Error('Client Supabase navigateur non chargé');
        }

        return window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey, {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
          },
        });
      })().catch((error) => {
        clientPromise = null;
        throw error;
      });
    }
    return clientPromise;
  }

  async function getSession() {
    const client = await getClient();
    const { data } = await client.auth.getSession();
    cachedSession = data.session || null;
    return cachedSession;
  }

  /**
   * Envoi d'un FormData avec suivi de progression (XMLHttpRequest).
   * Le token est ajouté automatiquement, comme pour apiFetch().
   */
  async function uploadWithProgress(path, formData, onProgress, options = {}) {
    const session = await getSession();

    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open(options.method || 'POST', path, true);
      if (session && session.access_token) {
        xhr.setRequestHeader('Authorization', `Bearer ${session.access_token}`);
      }
      xhr.withCredentials = true;

      xhr.upload.onprogress = (event) => {
        if (!event.lengthComputable || typeof onProgress !== 'function') return;
        onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
      };

      xhr.onload = () => {
        let payload = null;
        try {
          payload = xhr.responseText ? JSON.parse(xhr.responseText) : null;
        } catch {
          payload = { error: xhr.responseText };
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          if (typeof onProgress === 'function') onProgress(100);
          resolve(payload);
          return;
        }
        const error = new Error((payload && payload.error) || `Erreur ${xhr.status}`);
        error.status = xhr.status;
        error.payload = payload;
        reject(error);
      };

      xhr.onerror = () => reject(new Error('Impossible de joindre le serveur pendant le téléversement.'));
      xhr.onabort = () => {
        const error = new Error('Téléversement interrompu.');
        error.status = 0;
        reject(error);
      };

      xhr.send(formData);
    });
  }

  /** Appel API authentifié : le token est ajouté automatiquement quand il existe. */
  async function apiFetch(path, options = {}) {
    const session = await getSession();
    const headers = new Headers(options.headers || {});

    if (session && session.access_token) {
      headers.set('Authorization', `Bearer ${session.access_token}`);
    }
    if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const response = await fetch(path, { ...options, headers, credentials: 'same-origin' });
    const text = await response.text();
    let payload = null;

    if (text) {
      try { payload = JSON.parse(text); } catch { payload = { error: text }; }
    }

    if (!response.ok) {
      const error = new Error((payload && payload.error) || `Erreur ${response.status}`);
      error.status = response.status;
      error.payload = payload;
      throw error;
    }
    return payload;
  }

  async function getProfile(force = false) {
    if (!force && cachedProfile) return cachedProfile;

    const session = await getSession();
    if (!session) {
      cachedProfile = null;
      return null;
    }

    try {
      const data = await apiFetch('/api/me');
      cachedProfile = {
        ...(data.profile || {}),
        id: data.user && data.user.id ? data.user.id : session.user.id,
        email: (data.user && data.user.email) || session.user.email || null,
      };
    } catch (error) {
      if (error.status === 401) {
        cachedProfile = null;
        return null;
      }
      // Profil pas encore créé (ou RLS restrictive) : on autorise l'espace candidat.
      cachedProfile = {
        id: session.user.id,
        email: session.user.email || null,
        role: 'user',
      };
    }
    return cachedProfile;
  }

  function areaFor(profile) {
    if (profile && (profile.role === 'admin' || profile.role === 'super_admin')) {
      return {
        href: 'admin.html',
        label: profile.role === 'super_admin' ? 'Espace Super Admin' : 'Espace Admin',
      };
    }
    return { href: 'devenir-contributeur.html', label: 'Mon Espace Photographe' };
  }

  function displayName(profile, session) {
    if (!profile) return (session && session.user && session.user.email) || 'Compte APC';
    // public.profiles : colonnes exactes prenom / nom.
    const name = [profile.prenom, profile.nom].filter(Boolean).join(' ').trim();
    return name || profile.email || (session && session.user && session.user.email) || 'Compte APC';
  }

  function renderHeader(session, profile) {
    const containers = document.querySelectorAll('[data-auth-actions]');
    if (!containers.length) return;

    let html = LOGGED_OUT_HTML;

    if (session) {
      const name = displayName(profile, session);
      const area = areaFor(profile);
      const initial = escapeHtml(name.trim().charAt(0) || 'A');

      html = `
        <span class="user-chip" title="${escapeHtml(name)}">
          <span class="user-avatar" aria-hidden="true">${initial}</span>
          <span class="user-label">${escapeHtml(name)}</span>
        </span>
        <a class="btn btn-outline" href="${area.href}">${area.label}</a>
        <button class="btn btn-ghost btn-logout" type="button" data-logout>Déconnexion</button>
      `;
    }

    containers.forEach((container) => { container.innerHTML = html; });
    document.dispatchEvent(new CustomEvent('apc:authchange', {
      detail: { session: session || null, profile: profile || null },
    }));
  }

  async function refreshHeader() {
    try {
      const session = await getSession();
      const profile = session ? await getProfile() : null;
      renderHeader(session, profile);
      return { session, profile };
    } catch (error) {
      console.error('[APC] Header auth :', error.message);
      renderHeader(null, null);
      return { session: null, profile: null };
    }
  }

  function redirectAfterAuth() {
    // Après connexion (ou inscription avec session), on revient toujours à l'accueil.
    const destination = 'index.html';
    window.location.assign(destination);
    return destination;
  }

  async function signIn(email, password) {
    const client = await getClient();
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;

    cachedProfile = null;
    await refreshHeader();
    return redirectAfterAuth();
  }

  async function signUp(email, password) {
    const client = await getClient();
    const { data, error } = await client.auth.signUp({ email, password });
    if (error) throw error;

    if (data.session) {
      cachedProfile = null;
      await refreshHeader();
      await redirectAfterAuth();
      return { needsConfirmation: false };
    }
    return { needsConfirmation: true };
  }

  async function signOut() {
    const client = await getClient();
    const { error } = await client.auth.signOut();
    if (error) throw error;

    cachedProfile = null;
    await refreshHeader();
  }

  async function protectPage({ adminOnly = false } = {}) {
    const session = await getSession();
    if (!session) return { allowed: false, reason: 'login', session: null, profile: null };

    const profile = await getProfile();
    if (adminOnly && (!profile || (profile.role !== 'admin' && profile.role !== 'super_admin'))) {
      return { allowed: false, reason: 'role', session, profile };
    }
    return { allowed: true, reason: null, session, profile };
  }

  function ready() {
    if (!readyPromise) {
      readyPromise = (async () => {
        const client = await getClient();

        client.auth.onAuthStateChange((event) => {
          if (event === 'SIGNED_OUT') cachedProfile = null;
          if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') cachedSession = null;
          refreshHeader();
        });

        await refreshHeader();
        return true;
      })().catch((error) => {
        console.error('[APC] Authentification :', error.message);
        renderHeader(null, null);
        return false;
      });
    }
    return readyPromise;
  }

  document.addEventListener('click', async (event) => {
    const button = event.target.closest && event.target.closest('[data-logout]');
    if (!button) return;

    event.preventDefault();
    button.disabled = true;
    try {
      await signOut();
      if (document.body.dataset.protected === 'true') {
        window.location.assign('connexion.html');
      }
    } catch (error) {
      console.error('[APC] Déconnexion :', error.message);
      button.disabled = false;
    }
  });

  window.APCAuth = {
    ready,
    getClient,
    getSession,
    getProfile,
    apiFetch,
    uploadWithProgress,
    signIn,
    signUp,
    signOut,
    redirectAfterAuth,
    protectPage,
    refreshHeader,
    areaFor,
    escapeHtml,
  };

  ready();
})();
