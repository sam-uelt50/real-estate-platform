export function isDemoMode() {
  return import.meta.env.VITE_DEMO_MODE === 'true'
    && (!import.meta.env.PROD || import.meta.env.VITE_ALLOW_DEMO_IN_PROD === 'true')
}
