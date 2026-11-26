import { BRAND, RULES } from '../data/pricing.js';

export function renderRules() {
  const rules = RULES.map((rule, index) => `
    <li class="ap-rule" id="${rule.id}">
      <span class="ap-rule-num" aria-hidden="true">${index + 1}</span>
      <span>${rule.text}</span>
    </li>
  `).join('');

  return `
    <section class="section ap-rules-section" id="regles">
      <div class="container ap-rules">
        <div class="ap-rules-copy">
          <div class="section-head">
            <span class="eyebrow">Règles simples</span>
            <h2>Quatre règles, zéro ambiguïté</h2>
            <p>${BRAND.licenseConditions}.</p>
          </div>
          <ol class="ap-rule-list">${rules}</ol>
        </div>

        <aside class="ap-share-band" aria-label="Engagement envers les photographes">
          <span class="ap-share-label">Engagement photographe</span>
          <strong class="ap-share-value">60 %</strong>
          <p>Quel que soit le pays de l’acheteur, le photographe touche toujours 60 % du prix de la licence.</p>
          <a class="btn btn-signup" href="devenir-contributeur.html">Rejoindre APC IMAGES <span aria-hidden="true">→</span></a>
        </aside>
      </div>
    </section>
  `;
}
