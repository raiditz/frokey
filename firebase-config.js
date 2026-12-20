/* Frokey · Firebase configuration (multiplayer races only).
   1. Create a Firebase project, add a Web app, and paste its values below.
   2. Authentication → Sign-in method → enable "Anonymous".
   3. Build → Realtime Database → Create database, then publish firebase/database.rules.json.
   Leave the values empty and the multiplayer page shows a friendly "not configured" message.
   See README.md, section "Firebase (multiplayer)". */
window.FROKEY_FIREBASE_CONFIG = {
  apiKey: "AIzaSyBszbvb6p18YxJzPusvNdLhxipan8gcq_0",
  authDomain: "typenets.firebaseapp.com",       // e.g. your-project.firebaseapp.com
  databaseURL: "https://typenets-default-rtdb.asia-southeast1.firebasedatabase.app",      // e.g. https://your-project-default-rtdb.firebaseio.com/
  projectId: "typenets",
  appId: "1:87351940906:web:11b0c269f68425504a7053"
};
