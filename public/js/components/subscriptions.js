import { SUBSCRIPTIONS } from '../data/pricing.js';

export function renderSubscriptions() {
  const plans = SUBSCRIPTIONS.map((plan, index) => `
    <article class="ap-plan${index === 0 ? ' is-featured' : ''}" id="${plan.id}">
      ${index === 0 ? '<span class="ap-plan-tag">Recommandé</span>' : ''}
      <h3>${plan.name}</h3>
      <p class="ap-plan-audience">${plan.audience}</p>
      <p class="ap-plan-price">${plan.price}</p>
      ${plan.oldPrice ? `<p class="ap-plan-old">${plan.oldPrice}</p>` : ''}
      <ul class="ap-plan-list">
        <li><strong>${plan.quota}</strong></li>
        <li>${plan.licenses}</li>
        ${plan.detail ? `<li>${plan.detail}</li>` : ''}
      </ul>
      ${plan.photographer ? `<p class="ap-plan-photo">${plan.photographer}</p>` : ''}
    </article>
  `).join('');

  return `
    <section class="section section-alt" id="abonnements">
      <div class="container">
        <div class="section-head">
          <span class="eyebrow">Abonnements</span>
          <h2>Pour les médias qui achètent souvent</h2>
          <p>Trois packs, pensés pour les rédactions, les agences internationales, les marques et les ONG.</p>
        </div>
        <div class="ap-plans">${plans}</div>
      </div>
    </section>
  `;
}
