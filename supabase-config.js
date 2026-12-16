/* Frokey · Supabase configuration (accounts, profiles, leaderboard).
   1. Create a project at supabase.com and run supabase/schema.sql in the SQL Editor.
   2. Dashboard → Project Settings → API: copy the Project URL and the publishable (anon) key below.
   3. NEVER put a service_role / secret key in this file. The publishable key is safe in the browser.
   See README.md, section "Supabase". */
window.FROKEY_SUPABASE_CONFIG = {
  url: "(https://xxxxxxxxxx.........supabase.co)",
  publishableKey: "(SUPABASE_PUBLISHABLE_KEY)",
  /* Google sign-in that says "Continue to Frokey" instead of the Supabase address.
     Paste the SAME OAuth Web client ID you gave Supabase (Google Cloud Console → Credentials), ending in
     .apps.googleusercontent.com. Leave empty to keep the redirect through Supabase. See README, section 4. */
  googleClientId: "(GOOGLE_CLIENT_ID)"
};
