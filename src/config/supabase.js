/**
 * APC — Configuration Supabase
 *
 * Deux clients distincts :
 * - supabase      : clé publique (anon / publishable) -> vérification des tokens utilisateurs.
 * - supabaseAdmin : clé service_role -> contournement des RLS pour les uploads privés
 *                   et les actions d'administration.
 *
 * Les clés ne sont jamais journalisées ni renvoyées par l'API.
 */

// Permet d'importer ce module seul (script, test…) sans passer par index.js.
if (!process.env.SUPABASE_URL) {
  require('dotenv').config({ quiet: true });
}

const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL;
// Les projets récents fournissent une clé "publishable" : elle remplace l'ancienne clé anon.
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Configuration Supabase incomplète : définissez SUPABASE_URL et SUPABASE_ANON_KEY dans .env'
  );
}

const clientOptions = {
  auth: {
    // Côté serveur : aucune session navigateur à persister ni à rafraîchir.
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
};

const supabase = createClient(supabaseUrl, supabaseAnonKey, clientOptions);
const supabaseAdmin = serviceRoleKey ? createClient(supabaseUrl, serviceRoleKey, clientOptions) : null;

module.exports = {
  supabase,
  supabaseAdmin,
  hasServiceRole: Boolean(serviceRoleKey),
  // Seules ces valeurs peuvent être envoyées au navigateur.
  publicConfig: {
    supabaseUrl,
    supabaseAnonKey,
  },
};
