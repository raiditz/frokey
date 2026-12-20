/* Frokey · Supabase configuration (accounts, profiles, leaderboard).
   1. Create a project at supabase.com and run supabase/schema.sql in the SQL Editor.
   2. Dashboard → Project Settings → API: copy the Project URL and the publishable (anon) key below.
   3. NEVER put a service_role / secret key in this file. The publishable key is safe in the browser.
   See README.md, section "Supabase". */
window.FROKEY_SUPABASE_CONFIG = {
  url: "https://mlbbqvspjaiisjwrrhpd.supabase.co",
  publishableKey: "sb_publishable_n6H989LhH2nZSdv7aHPvJw_K6smk_k9",
  /* Google sign-in that says "Continue to Frokey" instead of the Supabase address.
     Paste the SAME OAuth Web client ID you gave Supabase (Google Cloud Console → Credentials), ending in
     .apps.googleusercontent.com. Leave empty to keep the redirect through Supabase. See README, section 4. */
  googleClientId: "87351940906-dmaveelbr8b7sb3ofp2hltgnu28lv2m9.apps.googleusercontent.com"
};
