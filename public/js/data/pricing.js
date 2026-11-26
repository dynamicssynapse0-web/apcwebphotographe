/**
 * APC IMAGES — Données officielles centralisées.
 *
 * Source unique pour la grille tarifaire, les zones, les abonnements,
 * les règles d'utilisation et la structure du menu. Aucune autre page
 * ne doit coder ces valeurs en dur.
 */

export const BRAND = {
  name: 'APC IMAGES',
  tagline: 'La banque d’images authentiques d’Afrique et du monde',
  photographerShare: 60,
  licenseConditions: 'Licence par photo · Usage unique · Durée : 12 mois',
};

/** Les six onglets du menu et leurs sous-onglets (mêmes libellés que le header). */
export const MENU = [
  {
    id: 'actualite',
    label: 'Actualité',
    description: 'L’instant camerounais, vu par nos objectifs.',
    links: [
      { id: 'politique', label: 'Politique', description: 'Pouvoir, institutions et grands débats.' },
      { id: 'elections', label: 'Élections', description: 'Campagnes, scrutins et résultats.' },
      { id: 'societe', label: 'Société', description: 'Portraits et mouvements de la rue.' },
      { id: 'vie-publique', label: 'Vie publique', description: 'Les visages de l’action publique.' },
    ],
  },
  {
    id: 'sport',
    label: 'Sport',
    description: 'L’énergie du jeu, du stade aux tribunes.',
    links: [
      { id: 'lions-indomptables', label: 'Lions Indomptables', description: 'Les Lions en action.' },
      { id: 'elite-one', label: 'Elite One', description: 'Le championnat, jour après jour.' },
      { id: 'stades', label: 'Stades', description: 'Architectures et ambiances de tribunes.' },
      { id: 'supporters', label: 'Supporters', description: 'Une culture, des voix, des couleurs.' },
    ],
  },
  {
    id: 'culture',
    label: 'Culture',
    description: 'Héritages, fêtes et créations contemporaines.',
    links: [
      { id: 'ngondo', label: 'Ngondo', description: 'La rencontre des peuples Sawa.' },
      { id: 'nguon', label: 'Nguon', description: 'La fête de la chefferie Bamoun.' },
      { id: 'chefferies', label: 'Chefferies', description: 'Traditions et autorités locales.' },
      { id: 'musique', label: 'Musique', description: 'Scènes, artistes et rythmes.' },
      { id: 'festivals', label: 'Festivals', description: 'Les rendez-vous culturels du pays.' },
    ],
  },
  {
    id: 'vie-quotidienne',
    label: 'Vie quotidienne',
    description: 'Les scènes du quotidien qui racontent le pays.',
    links: [
      { id: 'marches', label: 'Marchés', description: 'Couleurs et échanges au quotidien.' },
      { id: 'moto-taxi', label: 'Moto-taxi', description: 'Le pouls des villes camerounaises.' },
      { id: 'port-de-douala', label: 'Port de Douala', description: 'Le cœur logistique du pays.' },
      { id: 'ecoles', label: 'Écoles', description: 'La jeunesse et ses apprentissages.' },
    ],
  },
  {
    id: 'tourisme',
    label: 'Tourisme',
    description: 'Paysages, parcs et sites d’exception.',
    links: [
      { id: 'kribi', label: 'Kribi', description: 'Plages et soleil du Sud.' },
      { id: 'mont-fako', label: 'Mont Fako', description: 'Au sommet de la montagne Cameroun.' },
      { id: 'waza', label: 'Waza', description: 'Safari dans le nord du pays.' },
      { id: 'dja', label: 'Dja', description: 'La forêt classée au patrimoine mondial.' },
      { id: 'chutes-de-la-lobe', label: 'Chutes de la Lobé', description: 'Les cascades qui tombent dans la mer.' },
    ],
  },
  {
    id: 'economie',
    label: 'Économie',
    description: 'Les filières et les visages du progrès.',
    links: [
      { id: 'cacao', label: 'Cacao', description: 'Une filière qui fait vivre des millions.' },
      { id: 'cafe', label: 'Café', description: 'Des plantations aux tasses.' },
      { id: 'agriculture', label: 'Agriculture', description: 'Savoir-faire et terres cultivées.' },
      { id: 'port', label: 'Port', description: 'Commerce, fret et échanges.' },
      { id: 'startups', label: 'Startups', description: 'Une génération d’entrepreneurs.' },
    ],
  },
];

/**
 * Grille tarifaire officielle.
 * `price` = prix principal publié, `alternatives` = devises complémentaires,
 * `photographer` = part reversée au photographe (telle que publiée).
 */
export const ZONES = [
  {
    id: 'zone-1',
    number: 1,
    name: 'Zone 1 — CEMAC',
    region: 'CEMAC',
    countries: ['Cameroun', 'Gabon', 'Congo', 'Tchad', 'Guinée Équatoriale', 'RCA'],
    payments: ['Orange Money', 'MTN MoMo', 'Airtel Money'],
    note: null,
    licenses: [
      { id: 'web', label: 'Web', scope: 'Site / Réseaux sociaux', price: '15 000 FCFA', alternatives: [], photographer: '9 000 FCFA' },
      { id: 'papier', label: 'Papier', scope: 'Journal / Magazine intérieur', price: '50 000 FCFA', alternatives: [], photographer: '30 000 FCFA' },
      { id: 'une', label: 'Une / Couverture', scope: '', price: '100 000 FCFA', alternatives: [], photographer: '60 000 FCFA' },
      { id: 'commercial', label: 'Commercial', scope: 'Pub / Affiche / Marque', price: '150 000 FCFA', alternatives: [], photographer: '90 000 FCFA' },
    ],
  },
  {
    id: 'zone-2',
    number: 2,
    name: 'Zone 2 — UEMOA',
    region: 'UEMOA',
    countries: ['Sénégal', 'Côte d’Ivoire', 'Mali', 'Burkina', 'Bénin', 'Togo', 'Niger', 'Guinée-Bissau'],
    payments: ['Orange Money', 'Wave', 'Free Money', 'Visa'],
    note: null,
    licenses: [
      { id: 'web', label: 'Web', scope: 'Site / Réseaux sociaux', price: '15 000 FCFA', alternatives: [], photographer: '9 000 FCFA' },
      { id: 'papier', label: 'Papier', scope: 'Journal / Magazine intérieur', price: '55 000 FCFA', alternatives: [], photographer: '33 000 FCFA' },
      { id: 'une', label: 'Une / Couverture', scope: '', price: '110 000 FCFA', alternatives: [], photographer: '66 000 FCFA' },
      { id: 'commercial', label: 'Commercial', scope: 'Pub / Affiche / Marque', price: '165 000 FCFA', alternatives: [], photographer: '99 000 FCFA' },
    ],
  },
  {
    id: 'zone-3',
    number: 3,
    name: 'Zone 3 — Nigeria / Ghana / Afrique de l’Ouest anglophone',
    region: 'Afrique de l’Ouest anglophone',
    countries: ['Nigeria', 'Ghana', 'Afrique de l’Ouest anglophone'],
    payments: ['Visa', 'Mastercard', 'Virement'],
    note: null,
    licenses: [
      { id: 'web', label: 'Web', scope: '', price: '25 $', alternatives: ['40 000 Naira', '400 GHS'], photographer: '15 $' },
      { id: 'papier', label: 'Papier', scope: '', price: '80 $', alternatives: ['125 000 Naira', '1 250 GHS'], photographer: '48 $' },
      { id: 'une', label: 'Une / Couverture', scope: '', price: '160 $', alternatives: ['250 000 Naira', '2 500 GHS'], photographer: '96 $' },
      { id: 'commercial', label: 'Commercial', scope: '', price: '250 $', alternatives: ['390 000 Naira', '3 900 GHS'], photographer: '150 $' },
    ],
  },
  {
    id: 'zone-4',
    number: 4,
    name: 'Zone 4 — Maghreb',
    region: 'Maghreb',
    countries: ['Maroc', 'Algérie', 'Tunisie', 'Égypte'],
    payments: ['Visa', 'Mastercard'],
    note: null,
    licenses: [
      { id: 'web', label: 'Web', scope: '', price: '30 €', alternatives: ['320 DH'], photographer: '18 €' },
      { id: 'papier', label: 'Papier', scope: '', price: '90 €', alternatives: ['960 DH'], photographer: '54 €' },
      { id: 'une', label: 'Une / Couverture', scope: '', price: '180 €', alternatives: ['1 920 DH'], photographer: '108 €' },
      { id: 'commercial', label: 'Commercial', scope: '', price: '280 €', alternatives: ['2 990 DH'], photographer: '168 €' },
    ],
  },
  {
    id: 'zone-5',
    number: 5,
    name: 'Zone 5 — Afrique du Sud / Afrique de l’Est',
    region: 'Afrique du Sud / Afrique de l’Est',
    countries: ['Kenya', 'Afrique du Sud', 'Ethiopie', 'RDC', 'Angola'],
    payments: ['Visa', 'Mastercard', 'M-Pesa'],
    note: null,
    licenses: [
      { id: 'web', label: 'Web', scope: '', price: '35 $', alternatives: ['650 ZAR'], photographer: '21 $' },
      { id: 'papier', label: 'Papier', scope: '', price: '100 $', alternatives: ['1 850 ZAR'], photographer: '60 $' },
      { id: 'une', label: 'Une / Couverture', scope: '', price: '200 $', alternatives: ['3 700 ZAR'], photographer: '120 $' },
      { id: 'commercial', label: 'Commercial', scope: '', price: '300 $', alternatives: ['5 550 ZAR'], photographer: '180 $' },
    ],
  },
  {
    id: 'zone-6',
    number: 6,
    name: 'Zone 6 — Hors Afrique',
    region: 'Hors Afrique',
    countries: ['Europe', 'USA', 'Canada', 'Moyen-Orient', 'Asie'],
    payments: ['Visa', 'Mastercard', 'PayPal', 'Virement'],
    note: 'C’est là que tu gagnes le plus.',
    licenses: [
      { id: 'web-international', label: 'Web International', scope: '', price: '120 €', alternatives: ['130 $'], photographer: '72 €' },
      { id: 'papier-international', label: 'Papier International', scope: '', price: '250 €', alternatives: ['270 $'], photographer: '150 €' },
      { id: 'une-internationale', label: 'Une / Couverture Internationale', scope: '', price: '500 €', alternatives: ['540 $'], photographer: '300 €' },
      { id: 'commercial-international', label: 'Commercial International', scope: '', price: '800 €', alternatives: ['870 $'], photographer: '480 €' },
      { id: 'exclusivite', label: 'Exclusivité Mondiale', scope: '12 mois', price: '1 500 €', alternatives: ['1 620 $'], photographer: '900 €' },
    ],
  },
];

/** Abonnements pour les médias qui achètent souvent. */
export const SUBSCRIPTIONS = [
  {
    id: 'pack-media-afrique',
    name: 'Pack Média Afrique',
    audience: 'Journaux et TV en Afrique',
    quota: '10 photos / mois',
    licenses: 'Web + Papier',
    price: '250 000 FCFA / mois',
    oldPrice: 'au lieu de 650 000 FCFA',
    photographer: 'Le photographe touche toujours 60 % sur chaque photo utilisée.',
  },
  {
    id: 'pack-media-international',
    name: 'Pack Média International',
    audience: 'Agences en Europe / USA',
    quota: '20 photos / mois',
    licenses: 'Web + Papier',
    price: '1 500 € / mois',
    oldPrice: null,
    photographer: 'Le photographe touche 60 %.',
  },
  {
    id: 'pack-marque-ong',
    name: 'Pack Marque / ONG',
    audience: 'Marques et ONG',
    quota: 'Photos illimitées Web',
    licenses: 'Web',
    price: '2 500 € / an',
    oldPrice: null,
    photographer: null,
    detail: 'Pendant 12 mois.',
  },
];

/** Les quatre règles officielles affichées sur le site. */
export const RULES = [
  { id: 'regle-1', text: '1 prix = 1 photo = 1 usage = 12 mois.' },
  { id: 'regle-2', text: 'Si le client veut utiliser la même photo en Web + Papier, il paie les 2 licences.' },
  { id: 'regle-3', text: 'Le crédit est obligatoire partout : « Photo : Nom du photographe / APC Images ».' },
  { id: 'regle-4', text: 'Le photographe touche toujours 60 %, quel que soit le pays de l’acheteur.' },
];

export default { BRAND, MENU, ZONES, SUBSCRIPTIONS, RULES };
