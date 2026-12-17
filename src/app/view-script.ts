/**
 * Inline <head> script (sent with the request's CSP nonce) that decides,
 * before first paint, whether the home page shows the 3D binder. It applies
 * the same rules as canUse3D in src/binder/capability.ts and, if they pass,
 * sets <html data-view="3d">; CSS then hides the 2D site visually and shows
 * the poster until the scene takes over.
 *
 * Watchdog: if the page's JavaScript never boots (blocked or failed bundle),
 * BinderApp never marks <html data-binder="mounted">, so after 10 s the
 * script removes data-view and the 2D site comes back instead of a poster
 * that never turns into a binder. It marks data-binder="timeout" so a late
 * BinderMount doesn't switch the visitor back to 3D mid-read. Once the JS
 * has booted, BinderMount's own first-frame deadline takes over.
 *
 * Plain ES5, no eval or Function constructor; it only reads globals.
 */
export const VIEW_SCRIPT = `(function(){try{
if(location.pathname!=="/")return;
var gl=null;try{gl=document.createElement("canvas").getContext("webgl2")}catch(e){}
var webgl2=!!gl;
if(gl){var x=gl.getExtension("WEBGL_lose_context");if(x)x.loseContext()}
var cores=navigator.hardwareConcurrency||4;
var c=navigator.connection;var saveData=!!(c&&c.saveData);
if(!webgl2||cores<=2||saveData)return;
var root=document.documentElement;
root.dataset.view="3d";
setTimeout(function(){if(root.dataset.binder!=="mounted"){root.dataset.binder="timeout";delete root.dataset.view}},10000);
}catch(e){}})();`;
