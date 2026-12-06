/* Cloud sync settings.
   Your Google OAuth client ID (it ends in ".apps.googleusercontent.com").
   A client ID is not a secret: it only says which Google Cloud project is
   asking. Its authorized JavaScript origin must be https://spaceegrace.github.io.
   Leave it empty to paste one in the app's Settings tab instead (that copy is
   saved on each device separately). */
window.CLOUD_CONFIG = {
  googleClientId: "168419761493-8e411str5695lf1d1kkq6nejnp1fs22r.apps.googleusercontent.com",
  // For joining a shared plan: an API key from the same Google Cloud project, used by
  // Google's file picker. Not a secret (restrict it to this site in Google Cloud).
  // Leave it empty to paste it in Settings → Shared plan instead.
  googleApiKey: "AIzaSyC7zMl_A-lCDVMWvDB_Q0jOlnRA4XDJgTs"
};
