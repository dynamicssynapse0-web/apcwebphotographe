/**
 * APC — Démarrage local du serveur Express.
 * Sur Vercel, c'est api/index.js qui exporte la même application sans listen().
 */

const app = require('./src/app');

const PORT = Number(process.env.PORT) || 3000;

app.listen(PORT, () => {
  console.log(`[APC] Serveur prêt sur http://localhost:${PORT}`);
});
