import BrandLogo from './BrandLogo'

export function HeroBackdropGrid() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div className="hero-spotlight-grid absolute inset-0 opacity-60" />
    </div>
  )
}

export function HeroLogoMark() {
  return (
    <div className="landing-hero-enter-delay-2 relative flex items-center justify-center py-2 sm:py-6 lg:py-0 select-none">
      <div className="relative flex items-center justify-center w-40 h-40 sm:w-56 sm:h-56 lg:w-[340px] lg:h-[340px]">
        <svg
          viewBox="0 0 400 400"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full text-gray-900 dark:text-white"
        >
          <circle
            cx="200"
            cy="200"
            r="190"
            stroke="currentColor"
            strokeWidth="1"
            strokeOpacity="0.12"
            strokeDasharray="4 10"
            className="role-orbit-cw"
          />
          <circle
            cx="200"
            cy="200"
            r="158"
            stroke="currentColor"
            strokeWidth="0.9"
            strokeOpacity="0.16"
            strokeDasharray="10 14"
            className="role-orbit-ccw"
          />
          <circle
            cx="200"
            cy="200"
            r="128"
            stroke="currentColor"
            strokeWidth="0.8"
            strokeOpacity="0.1"
          />
        </svg>

        <BrandLogo className="relative w-24 h-24 sm:w-32 sm:h-32 lg:w-48 lg:h-48 text-gray-900 dark:text-white transition-transform duration-500 hover:scale-[1.03]" />
      </div>
    </div>
  )
}

export default HeroLogoMark
