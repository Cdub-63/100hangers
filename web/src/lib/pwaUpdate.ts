import { registerSW } from 'virtual:pwa-register'

// Keeps the home screen app on the latest deploy.
// iOS resumes a home screen app without a fresh launch, so the browser rarely checks
// for a new service worker on its own. We ask on every return to the foreground.
// With registerType 'autoUpdate', a new version activates and the page reloads itself.
export function keepAppUpdated() {
  registerSW({
    immediate: true,
    onRegisteredSW(_url, registration) {
      if (!registration) return
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && navigator.onLine) {
          registration.update().catch(() => {
            // Offline or Pages hiccup: the next resume tries again.
          })
        }
      })
    },
  })
}
