/* Cloud sync settings.
   Your Google OAuth client ID (it ends in ".apps.googleusercontent.com").
   A client ID is not a secret: it only says which Google Cloud project is
   asking. This is the same one the Daily Hub uses; it works here because its
   authorized origin, https://spaceegrace.github.io, covers /meal-pond/ too.
   Leave it empty to paste one in the app's Settings tab instead (that copy is
   saved on each device separately). */
window.CLOUD_CONFIG = {
  googleClientId: "168419761493-8e411str5695lf1d1kkq6nejnp1fs22r.apps.googleusercontent.com"
};
