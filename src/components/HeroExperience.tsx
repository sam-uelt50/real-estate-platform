import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { agencyConfig } from '../config/agency.config'
import { StaticArchitecture } from './StaticArchitecture'

const HeroScene = lazy(() => import('./HeroScene'))

class SceneErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

function supportsWebGL() {
  try {
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('webgl2') ?? canvas.getContext('webgl')
    context?.getExtension('WEBGL_lose_context')?.loseContext()
    return Boolean(context)
  } catch {
    return false
  }
}

function isLowPowerDevice() {
  const extendedNavigator = navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string }
    deviceMemory?: number
    hardwareConcurrency?: number
  }
  const connection = extendedNavigator.connection
  return Boolean(
    connection?.saveData
    || connection?.effectiveType === '2g'
    || connection?.effectiveType === 'slow-2g'
    || (extendedNavigator.deviceMemory !== undefined && extendedNavigator.deviceMemory <= 4)
    || (extendedNavigator.hardwareConcurrency !== undefined && extendedNavigator.hardwareConcurrency <= 4),
  )
}

function readReduceMotionPreference() {
  try {
    return window.localStorage.getItem(agencyConfig.preferences.heroReduceMotionStorageKey) === 'true'
  } catch (error) {
    console.warn('The hero motion preference could not be read.', error)
    return false
  }
}

export function HeroExperience() {
  const experienceRef = useRef<HTMLDivElement>(null)
  const [webglAvailable] = useState(supportsWebGL)
  const [lowPowerDevice] = useState(isLowPowerDevice)
  const [smallScreen, setSmallScreen] = useState(() => window.matchMedia('(max-width: 767px)').matches)
  const [systemReducedMotion, setSystemReducedMotion] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [reduceMotionPreference, setReduceMotionPreference] = useState(readReduceMotionPreference)
  const [heroVisible, setHeroVisible] = useState(false)
  const [tabVisible, setTabVisible] = useState(() => document.visibilityState === 'visible')

  useEffect(() => {
    const smallScreenQuery = window.matchMedia('(max-width: 767px)')
    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const updateSmallScreen = () => setSmallScreen(smallScreenQuery.matches)
    const updateReducedMotion = () => setSystemReducedMotion(reducedMotionQuery.matches)
    smallScreenQuery.addEventListener('change', updateSmallScreen)
    reducedMotionQuery.addEventListener('change', updateReducedMotion)
    return () => {
      smallScreenQuery.removeEventListener('change', updateSmallScreen)
      reducedMotionQuery.removeEventListener('change', updateReducedMotion)
    }
  }, [])

  useEffect(() => {
    const hero = experienceRef.current?.closest('#home-hero')
    if (!hero) return
    if (!('IntersectionObserver' in window)) return

    const observer = new IntersectionObserver(([entry]) => {
      setHeroVisible(Boolean(entry?.isIntersecting))
    }, { threshold: 0.01 })
    observer.observe(hero)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const hero = experienceRef.current?.closest('#home-hero')
    if (!hero) return
    hero.classList.toggle('hero-user-reduced-motion', reduceMotionPreference)
    return () => hero.classList.remove('hero-user-reduced-motion')
  }, [reduceMotionPreference])

  useEffect(() => {
    function updateTabVisibility() {
      setTabVisible(document.visibilityState === 'visible')
    }
    document.addEventListener('visibilitychange', updateTabVisibility)
    return () => document.removeEventListener('visibilitychange', updateTabVisibility)
  }, [])

  const canRenderScene =
    webglAvailable &&
    !lowPowerDevice &&
    !systemReducedMotion &&
    !reduceMotionPreference

  function toggleReduceMotion() {
    const nextPreference = !reduceMotionPreference
    setReduceMotionPreference(nextPreference)
    try {
      window.localStorage.setItem(
        agencyConfig.preferences.heroReduceMotionStorageKey,
        String(nextPreference),
      )
    } catch (error) {
      console.warn('The hero motion preference could not be saved.', error)
    }
  }

  return (
    <div ref={experienceRef} className="hero-experience">
      <div className="hero-experience__visual" aria-hidden="true">
        {canRenderScene && heroVisible && tabVisible ? (
          <SceneErrorBoundary fallback={<StaticArchitecture />}>
            <Suspense fallback={<StaticArchitecture />}>
              <HeroScene smallScreen={smallScreen} heroRef={experienceRef} />
            </Suspense>
          </SceneErrorBoundary>
        ) : (
          <StaticArchitecture />
        )}
      </div>
      <button
        type="button"
        className="hero-motion-toggle"
        aria-pressed={reduceMotionPreference}
        onClick={toggleReduceMotion}
      >
        {agencyConfig.copy.homeHeroReduceMotionLabel}
      </button>
    </div>
  )
}
