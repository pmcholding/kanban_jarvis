// This script disables the runtime error modal from @replit/vite-plugin-runtime-error-modal
if (typeof window !== 'undefined') {
  // Set a global flag to disable the runtime error overlay
  window.server = window.server || {};
  window.server.hmr = window.server.hmr || {};
  window.server.hmr.overlay = false;
}