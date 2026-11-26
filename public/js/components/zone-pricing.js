import { BRAND, ZONES } from '../data/pricing.js';

export function renderZonePricing() {
  const tabs = ZONES.map((zone, index) => `
    <button
      class="ap-zone-tab${index === 0 ? ' is-active' : ''}"
      type="button"
      role="tab"
      id="tab-${zone.id}"
      aria-controls="zone-panel"
      aria-selected="${index === 0}"
      tabindex="${index === 0 ? '0' : '-1'}"
      data-zone="${zone.id}"
    >
      <span class="ap-zone-num">${String(zone.number).padStart(2, '0')}</span>
      <span>${zone.region}</span>
    </button>
  `).join('');

  return `
    <section class="section" id="tarifs">
      <div class="container">
        <div class="section-head">
          <span class="eyebrow">Grille officielle</span>
          <h2>Choisissez votre zone, la grille s’adapte</h2>
          <p>${BRAND.licenseConditions}. La part du photographe est de ${BRAND.photographerShare} % dans tous les pays.</p>
        </div>

        <div class="ap-pricing-shell">
          <div class="ap-zone-tabs" role="tablist" aria-label="Zones géographiques">${tabs}</div>
          <div class="ap-zone-panel" id="zone-panel" role="tabpanel" aria-labelledby="tab-zone-1" aria-live="polite"></div>
        </div>

        <p class="ap-conditions">Conditions générales : ${BRAND.licenseConditions}.</p>
      </div>
    </section>
  `;
}

export function renderZonePanel(zone) {
  const countries = zone.countries.map((country) => `<li class="ap-pill">${country}</li>`).join('');
  const payments = zone.payments.map((payment) => `<li class="ap-pill ap-pill-pay">${payment}</li>`).join('');
  const rows = zone.licenses.map((license) => {
    const alternatives = license.alternatives.length
      ? `<span class="ap-alt-price">${license.alternatives.join(' · ')}</span>`
      : '';
    const scope = license.scope ? `<span class="ap-license-scope">${license.scope}</span>` : '';
    const exclusive = license.id === 'exclusivite';

    return `
      <tr${exclusive ? ' class="is-exclusive"' : ''} data-license="${license.id}">
        <th scope="row"><strong>${license.label}${exclusive ? ' <span class="ap-exclusive-tag">Exclusivité</span>' : ''}</strong>${scope}</th>
        <td><strong>${license.price}</strong>${alternatives}</td>
      </tr>
    `;
  }).join('');

  return `
    <div class="ap-zone-head">
      <div>
        <span class="eyebrow">${zone.name}</span>
        <h3>${zone.region}</h3>
      </div>
      ${zone.note ? `<p class="ap-zone-note">${zone.note}</p>` : ''}
    </div>

    <div class="ap-zone-meta">
      <div>
        <h4>Pays concernés</h4>
        <ul class="ap-pills">${countries}</ul>
      </div>
      <div>
        <h4>Moyens de paiement acceptés</h4>
        <ul class="ap-pills">${payments}</ul>
      </div>
    </div>

    <div class="ap-table-scroll">
      <table class="ap-price-table">
        <thead>
          <tr>
            <th scope="col">Licence</th>
            <th scope="col">Prix</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}

export function mountZoneTabs(root, initialIndex = 0) {
  const tabs = Array.from(root.querySelectorAll('.ap-zone-tab'));
  const panel = root.querySelector('#zone-panel');
  if (!tabs.length || !panel) return () => {};

  function activate(index, moveFocus = false) {
    const zone = ZONES[index];
    if (!zone) return;

    tabs.forEach((tab, tabIndex) => {
      const selected = tabIndex === index;
      tab.classList.toggle('is-active', selected);
      tab.setAttribute('aria-selected', String(selected));
      tab.setAttribute('tabindex', selected ? '0' : '-1');
    });

    panel.setAttribute('aria-labelledby', `tab-${zone.id}`);
    panel.innerHTML = renderZonePanel(zone);
    if (moveFocus) tabs[index].focus();
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => activate(index));
    tab.addEventListener('keydown', (event) => {
      let next = null;
      if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
      if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = tabs.length - 1;
      if (next === null) return;
      event.preventDefault();
      activate(next, true);
    });
  });

  activate(initialIndex);
  return activate;
}
