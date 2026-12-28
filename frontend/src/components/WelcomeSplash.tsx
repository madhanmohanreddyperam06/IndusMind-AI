import { useEffect, useState } from 'react'
import BrandLogo from './BrandLogo'

function WelcomeSplash() {
  const [phase, setPhase] = useState<'visible' | 'exiting' | 'done'>('visible')

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const holdMs = prefersReduced ? 500 : 5000
    const exitMs = prefersReduced ? 300 : 1000

    const exitTimer = window.setTimeout(() => {
      setPhase('exiting')
    }, holdMs)

    const doneTimer = window.setTimeout(() => {
      setPhase('done')
    }, holdMs + exitMs)

    return () => {
      window.clearTimeout(exitTimer)
      window.clearTimeout(doneTimer)
    }
  }, [])

  if (phase === 'done') {
    return null
  }

  return (
    <div
      role="status"
      aria-label="IndusMind AI"
      onClick={() => setPhase('done')}
      data-welcome-state={phase}
      className="welcome-splash fixed inset-0 z-[100] h-[100dvh] w-full overflow-hidden touch-none select-none bg-white flex items-center justify-center px-6 cursor-pointer"
    >
      <div className="relative flex flex-col items-center justify-center gap-4 sm:gap-5 text-center">
        <div className="relative flex items-center justify-center shrink-0">
          <span
            aria-hidden="true"
            className="welcome-logo-halo pointer-events-none absolute -inset-4 sm:-inset-5 rounded-full border border-gray-900 dark:border-white opacity-0"
          />
          <BrandLogo className="welcome-logo-mark w-16 h-16 sm:w-20 sm:h-20 text-gray-900 dark:text-white shrink-0" />
        </div>
        <span className="welcome-wordmark text-[28px] sm:text-5xl font-semibold tracking-tight text-gray-900 whitespace-nowrap leading-tight">
          IndusMind AI
        </span>
      </div>
    </div>
  )
}

export default WelcomeSplash
