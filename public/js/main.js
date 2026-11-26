/* APC — Interactions légères de la page d'accueil */

// Active les animations uniquement lorsque JavaScript est disponible.
document.documentElement.classList.add('js');

// --- Navigation : menu mobile + rubriques / méga-menu ---
const navToggle = document.querySelector('.nav-toggle');
const navPanel = document.getElementById('site-nav');
const categoryTabs = document.querySelector('.category-tabs');
const dropdowns = Array.from(document.querySelectorAll('.category-dropdown'));
const compactQuery = window.matchMedia('(max-width: 900px)');
const isCompact = () => compactQuery.matches;

function closeDropdowns(except) {
  dropdowns.forEach((dropdown) => {
    if (dropdown !== except) dropdown.open = false;
  });
}

function openDropdown(dropdown) {
  closeDropdowns(dropdown);
  dropdown.open = true;
}

function closeNav() {
  if (!navPanel || !navToggle) return;
  navPanel.classList.remove('is-open');
  navToggle.setAttribute('aria-expanded', 'false');
  navToggle.setAttribute('aria-label', 'Ouvrir le menu');
  if (isCompact()) closeDropdowns();
}

if (navToggle && navPanel) {
  navToggle.addEventListener('click', () => {
    const isOpen = navPanel.classList.toggle('is-open');
    navToggle.setAttribute('aria-expanded', String(isOpen));
    navToggle.setAttribute('aria-label', isOpen ? 'Fermer le menu' : 'Ouvrir le menu');
    if (!isOpen) closeDropdowns();
  });

  // Délégation : couvre aussi les liens injectés par l'authentification.
  navPanel.addEventListener('click', (event) => {
    if (event.target.closest && event.target.closest('a, button')) closeNav();
  });

  document.addEventListener('click', (event) => {
    const inHeader = event.target.closest && event.target.closest('.site-header');
    if (!inHeader) {
      closeDropdowns();
      closeNav();
    } else if (!navPanel.contains(event.target) && !navToggle.contains(event.target)) {
      closeNav();
    }
  });

  window.addEventListener('resize', () => {
    if (!isCompact()) closeNav();
  });
}

// Desktop : survol, focus et clic ouvrent le méga-menu ; mobile : accordéon natif.
dropdowns.forEach((dropdown) => {
  dropdown.addEventListener('mouseenter', () => { if (!isCompact()) openDropdown(dropdown); });
  dropdown.addEventListener('mouseleave', () => { if (!isCompact()) dropdown.open = false; });
  dropdown.addEventListener('focusin', () => { if (!isCompact()) openDropdown(dropdown); });
  dropdown.addEventListener('focusout', (event) => {
    if (!isCompact() && !dropdown.contains(event.relatedTarget)) dropdown.open = false;
  });
  const summary = dropdown.querySelector('summary');
  dropdown.addEventListener('click', (event) => {
    if (isCompact()) return;
    // Seul le clic sur le titre du menu doit être géré ici.
    // Un clic sur un sous-menu (<a>) doit garder sa navigation native.
    if (!summary || !summary.contains(event.target)) return;
    event.preventDefault();
    openDropdown(dropdown);
  });
  dropdown.addEventListener('toggle', () => {
    if (dropdown.open && isCompact()) closeDropdowns(dropdown);
  });
});

// Navigation clavier entre tous les onglets du menu (Accueil, rubriques, journalistes).
if (categoryTabs) {
  categoryTabs.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    const items = Array.from(categoryTabs.querySelectorAll('summary, .category-link'));
    const current = items.indexOf(document.activeElement);
    if (current === -1) return;
    event.preventDefault();
    const step = event.key === 'ArrowRight' ? 1 : -1;
    const next = items[(current + step + items.length) % items.length];
    next.focus();
    const dropdown = next.closest('.category-dropdown');
    if (dropdown && !isCompact()) openDropdown(dropdown);
    else closeDropdowns();
  });
}

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    closeDropdowns();
    closeNav();
  }
});

compactQuery.addEventListener('change', () => {
  closeDropdowns();
  closeNav();
});

// --- Apparition au défilement ---
const revealElements = document.querySelectorAll('.reveal');

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(
    (entries, currentObserver) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          currentObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
  );

  revealElements.forEach((element) => observer.observe(element));
} else {
  revealElements.forEach((element) => element.classList.add('is-visible'));
}

// --- Ombre de l'en-tête au scroll ---
const header = document.querySelector('.site-header');
if (header) {
  const updateHeader = () => header.classList.toggle('is-scrolled', window.scrollY > 12);
  updateHeader();
  window.addEventListener('scroll', updateHeader, { passive: true });
}

// --- Année courante dans le pied de page ---
const year = document.getElementById('year');
if (year) year.textContent = String(new Date().getFullYear());
