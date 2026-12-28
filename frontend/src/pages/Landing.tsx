import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  FileText,
  GitBranch,
  Layers,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { LandingFooter } from '../components/AppFooter'
import ApplicationFlowDiagram from '../components/ApplicationFlowDiagram'
import BrandLogo from '../components/BrandLogo'
import { HeroBackdropGrid, HeroLogoMark } from '../components/HeroAnimatedScene'
import RoleVisualShowcase from '../components/RoleVisualShowcase'
import { ROLE_PORTALS } from '../config/rolePortals'

const CORE_MODULES = [
  { label: 'Document Ingestion', path: '/documents', icon: FileText },
  { label: 'Search Workbench', path: '/search-workbench', icon: Search },
  { label: 'AI RAG Copilot', path: '/ai-copilot', icon: Sparkles },
  { label: 'Knowledge Graph', path: '/knowledge-graph', icon: GitBranch },
  { label: 'Knowledge Curation', path: '/knowledge-curation', icon: Layers },
  { label: 'Compliance & Safety', path: '/compliance', icon: ShieldCheck },
]

const PUBLIC_SIGNUP_ROLES = new Set(['Contributor', 'Analyst', 'Viewer'])

const PLATFORM_ROLES = ROLE_PORTALS.map((portal) => ({
  code: portal.code,
  slug: portal.slug,
  name: portal.roleName,
  portalTitle: portal.portalTitle,
  portalPath: portal.portalPath,
  scopes: portal.scopes,
}));

function Landing() {
  const [scrolled, setScrolled] = useState(false);
  const [activeRoleIdx, setActiveRoleIdx] = useState<number>(0);
  const [isHoverPaused, setIsHoverPaused] = useState<boolean>(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const observerRef = useRef<IntersectionObserver | null>(null);
  const revealNodesRef = useRef<Map<string, HTMLElement>>(new Map());
  const touchStartXRef = useRef<number | null>(null);
  const reducedMotionRef = useRef<boolean>(
    typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  // Sticky navbar elevation + scroll indicator side effect
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 16);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Auto-advance role showcase slides one-by-one automatically and reset timer cleanly on manual click
  useEffect(() => {
    if (isHoverPaused) {
      return undefined;
    }
    const timer = window.setInterval(() => {
      setActiveRoleIdx((prev) => (prev + 1) % PLATFORM_ROLES.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [activeRoleIdx, isHoverPaused]);

  // IntersectionObserver for compositor-friendly scroll entry animations
  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    reducedMotionRef.current = prefersReduced;
    if (prefersReduced || typeof IntersectionObserver === "undefined") {
      const allVisible: Record<string, boolean> = {};
      revealNodesRef.current.forEach((_, key) => {
        allVisible[key] = true;
      });
      setRevealedIds(allVisible);
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const updates: Record<string, boolean> = {};
        let changed = false;
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const key = entry.target.getAttribute("data-reveal-id");
            if (key) {
              updates[key] = true;
              changed = true;
              observer.unobserve(entry.target);
            }
          }
        }
        if (changed) {
          setRevealedIds((prev) => ({ ...prev, ...updates }));
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -32px 0px" },
    );

    observerRef.current = observer;
    const initialVisible: Record<string, boolean> = {};
    let hasInitialVisible = false;
    revealNodesRef.current.forEach((node, key) => {
      const rect = node.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.95) {
        initialVisible[key] = true;
        hasInitialVisible = true;
      } else {
        observer.observe(node);
      }
    });
    if (hasInitialVisible) {
      setRevealedIds((prev) => ({ ...prev, ...initialVisible }));
    }

    return () => {
      observer.disconnect();
      observerRef.current = null;
    };
  }, []);

  const registerReveal = useCallback(
    (id: string) => (el: HTMLElement | null) => {
      if (el) {
        revealNodesRef.current.set(id, el);
        if (reducedMotionRef.current) {
          setRevealedIds((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
          return;
        }
        if (observerRef.current) {
          observerRef.current.observe(el);
        }
      } else {
        const existing = revealNodesRef.current.get(id);
        if (existing && observerRef.current) {
          observerRef.current.unobserve(existing);
        }
        revealNodesRef.current.delete(id);
      }
    },
    [],
  );

  const getRevealState = (id: string) => {
    if (reducedMotionRef.current) return "visible";
    return revealedIds[id] ? "visible" : "hidden";
  };

  const handleHeroPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    e.currentTarget.style.setProperty("--hero-mouse-x", `${x}%`);
    e.currentTarget.style.setProperty("--hero-mouse-y", `${y}%`);
  };

  const goToPrevRole = () => {
    setActiveRoleIdx(
      (prev) => (prev - 1 + PLATFORM_ROLES.length) % PLATFORM_ROLES.length,
    );
  };

  const goToNextRole = () => {
    setActiveRoleIdx((prev) => (prev + 1) % PLATFORM_ROLES.length);
  };

  const handleCarouselKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      goToNextRole();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      goToPrevRole();
    }
  };

  const handleCarouselTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleCarouselTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    const startX = touchStartXRef.current;
    touchStartXRef.current = null;
    if (startX === null) return;
    const endX = e.changedTouches[0]?.clientX;
    if (typeof endX !== "number") return;
    const deltaX = endX - startX;
    if (deltaX <= -45) {
      goToNextRole();
    } else if (deltaX >= 45) {
      goToPrevRole();
    }
  };

  return (
    <div className="min-h-screen bg-white text-gray-900 selection:bg-gray-900 selection:text-white">
      <div
        className="landing-scroll-progress fixed top-0 left-0 right-0 h-[2px] bg-gray-900 dark:bg-white z-50 pointer-events-none"
        aria-hidden="true"
      />
      {/* Top Navbar (No Theme Toggle) */}
      <nav
        className={`sticky top-0 z-40 transition-all duration-300 ${
          scrolled
            ? "bg-white/95 dark:bg-gray-950/90 backdrop-blur-md border-b border-gray-200 dark:border-gray-800 shadow-[0_1px_20px_-8px_rgba(0,0,0,0.12)]"
            : "bg-white dark:bg-gray-950 border-b border-gray-100 dark:border-gray-800"
        }`}
      >
        <div className="max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-14 sm:h-16 items-center gap-3">
            <Link
              to="/"
              className="group flex items-center gap-2 min-w-0 shrink-0 focus:outline-none"
            >
              <BrandLogo className="w-6 h-6 sm:w-7 sm:h-7 text-gray-900 dark:text-white shrink-0 transition-transform duration-300 group-hover:scale-105" />
              <span className="text-base sm:text-xl font-semibold text-gray-900 tracking-tight whitespace-nowrap">
                IndusMind AI
              </span>
            </Link>

            <div className="flex items-center gap-3 sm:gap-5 shrink-0">
              <Link
                to="/signin"
                className="inline-flex items-center min-h-[36px] px-1 text-gray-600 hover:text-gray-900 text-xs sm:text-sm font-medium whitespace-nowrap transition-colors"
              >
                Sign In
              </Link>
              <Link
                to="/signup"
                className="group inline-flex items-center gap-1.5 min-h-[36px] bg-gray-900 text-white px-3 sm:px-4 py-1.5 sm:py-2 rounded-md text-xs sm:text-sm font-medium whitespace-nowrap hover:bg-gray-800 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm"
              >
                <span>Get Started</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section with Minimal Brand Logo Showcase */}
      <header
        onPointerMove={handleHeroPointerMove}
        className="hero-interactive-host bg-white relative overflow-hidden landing-section-fit flex flex-col border-b border-gray-200 dark:border-gray-800"
      >
        <HeroBackdropGrid />

        <div className="relative flex-1 w-full max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-4 sm:py-12 lg:py-14 flex items-center">
          <div className="w-full grid lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-10 items-center">
            <div className="order-2 lg:order-1 lg:col-span-7 text-center lg:text-left">
              <h1 className="landing-hero-enter-delay-1 text-[2rem] sm:text-4xl lg:text-5xl font-semibold text-gray-900 tracking-tight leading-[1.1] mb-3 sm:mb-4">
                IndusMind AI
              </h1>

              <p className="landing-hero-enter-delay-1 text-sm sm:text-base lg:text-lg text-gray-600 leading-relaxed mb-0 sm:mb-7 max-w-md sm:max-w-lg mx-auto lg:mx-0">
                Transforming Scattered Industrial Documents into Intelligent,
                Connected, and Actionable Knowledge
              </p>

              <div className="landing-hero-enter-delay-2 hidden sm:flex sm:flex-row justify-center lg:justify-start gap-3 max-w-none mx-auto lg:mx-0">
                <Link
                  to="/signup"
                  className="group w-full sm:w-auto inline-flex items-center justify-center gap-1.5 bg-gray-900 text-white px-5 py-2.5 rounded-md text-sm font-medium hover:bg-gray-800 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                >
                  <span>Start Free Trial</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                </Link>
                <Link
                  to="/signin"
                  className="w-full sm:w-auto inline-flex items-center justify-center border border-gray-300 dark:border-gray-700 bg-white/90 dark:bg-gray-950/80 text-gray-700 px-5 py-2.5 rounded-md text-sm font-medium hover:border-gray-900 dark:hover:border-white hover:text-gray-900 hover:bg-gray-50 transition-all duration-200 hover:-translate-y-0.5"
                >
                  Sign In
                </Link>
              </div>
            </div>

            <div className="order-1 lg:order-2 lg:col-span-5 flex justify-center lg:justify-end">
              <HeroLogoMark />
            </div>
          </div>
        </div>

        {/* Bottom Core Modules Seamless Marquee Strip */}
        <div
          aria-label="Core modules"
          className="relative w-full pb-12 pt-2 sm:pb-16 sm:pt-2 lg:pb-20"
        >
          <div className="hero-marquee-viewport w-full max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="hero-marquee-track">
              {[0, 1].map((halfIdx) => (
                <div
                  key={`marquee-half-${halfIdx}`}
                  aria-hidden={halfIdx === 1}
                  className={`flex items-center shrink-0 ${
                    halfIdx === 1 ? "hero-marquee-clone" : ""
                  }`}
                >
                  {[0, 1].map((repeatIdx) => (
                    <div
                      key={`marquee-set-${halfIdx}-${repeatIdx}`}
                      aria-hidden={halfIdx === 1 || repeatIdx === 1}
                      className={`flex items-center shrink-0 gap-9 sm:gap-14 pr-9 sm:pr-14 ${
                        repeatIdx === 1 ? "hero-marquee-clone" : ""
                      }`}
                    >
                      {CORE_MODULES.map(({ label, path, icon: Icon }) => {
                        const isClone = halfIdx === 1 || repeatIdx === 1;
                        return (
                          <Link
                            key={`${halfIdx}-${repeatIdx}-${label}`}
                            to={path}
                            tabIndex={isClone ? -1 : 0}
                            className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium uppercase tracking-wider text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition-colors whitespace-nowrap focus:outline-none focus-visible:underline"
                          >
                            <Icon
                              className="w-4 h-4 shrink-0"
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                            <span>{label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* Capabilities Section ("What We Do") — Cardless Stable Rectangular Application Flow */}
      <section id="capabilities" className="scroll-mt-14 sm:scroll-mt-16 bg-white border-b border-gray-200 dark:border-gray-800 landing-section-fit flex flex-col justify-center py-8 sm:py-14 lg:py-14 overflow-hidden">
        <div className="w-full max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-8">
          <div
            ref={registerReveal("cap-header")}
            data-reveal-id="cap-header"
            data-reveal={getRevealState("cap-header")}
            className="mb-5 sm:mb-6 lg:mb-8 text-left"
          >
            <h2 className="text-xl sm:text-2xl font-semibold text-gray-900 tracking-tight">
              APPLICATION LIFECYCLE
            </h2>
          </div>

          <div
            ref={registerReveal('cap-diagram')}
            data-reveal-id="cap-diagram"
            data-reveal={getRevealState('cap-diagram')}
          >
            <ApplicationFlowDiagram />
          </div>
        </div>
      </section>

      {/* Workspace Roles Section — Distinct Cut Band with Borderless One-Card-at-a-Time Slider */}
      <section
        id="roles"
        className="scroll-mt-14 sm:scroll-mt-16 bg-gray-50 border-b border-gray-200 dark:border-gray-800 landing-section-fit flex flex-col justify-center py-8 sm:py-14 lg:py-14"
      >
        <div className="w-full max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-8">
          <div
            ref={registerReveal("roles-header")}
            data-reveal-id="roles-header"
            data-reveal={getRevealState("roles-header")}
            className="mb-6 lg:mb-10 text-left"
          >
            <h2 className="text-xl sm:text-2xl font-semibold text-gray-900 tracking-tight">
              WORKSPACE ROLES
            </h2>
          </div>

          {/* Open Borderless Horizontal Slider Viewport (No External Card Framing) */}
          <div
            ref={registerReveal("roles-carousel")}
            data-reveal-id="roles-carousel"
            data-reveal={getRevealState("roles-carousel")}
            role="region"
            aria-roledescription="carousel"
            aria-label="Workspace roles"
            onMouseEnter={() => setIsHoverPaused(true)}
            onMouseLeave={() => setIsHoverPaused(false)}
            onKeyDown={handleCarouselKeyDown}
            onTouchStart={handleCarouselTouchStart}
            onTouchEnd={handleCarouselTouchEnd}
            tabIndex={0}
            className="relative overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-900 dark:focus-visible:ring-white"
          >
            <div
              className="flex role-slide-track"
              style={{
                transform: `translate3d(-${activeRoleIdx * 100}%, 0, 0)`,
              }}
            >
              {PLATFORM_ROLES.map((role, idx) => {
                const isActive = idx === activeRoleIdx;
                return (
                  <article
                    key={role.code}
                    aria-hidden={!isActive}
                    className="group w-full shrink-0 px-2 sm:px-14 lg:px-16 py-4 sm:py-6 lg:py-8 grid lg:grid-cols-12 gap-6 lg:gap-10 items-center"
                  >
                    {/* Leftwards (below visual on mobile): Role Title & Scopes */}
                    <div
                      className={`order-2 lg:order-1 lg:col-span-6 text-center lg:text-left transition-all duration-500 ${
                        isActive
                          ? "opacity-100 translate-y-0"
                          : "opacity-40 translate-y-3"
                      }`}
                    >
                      <div className="mb-2 text-[11px] font-medium tracking-widest uppercase text-gray-500 dark:text-gray-400">
                        Role {role.code} / 0{PLATFORM_ROLES.length}
                      </div>

                      <h3 className="text-xl sm:text-2xl lg:text-3xl font-semibold text-gray-900 tracking-tight mb-1.5">
                        {role.name}
                      </h3>

                      <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-3.5 sm:mb-4 break-words">
                        {role.portalTitle} &middot; {role.portalPath}
                      </p>

                      <div className="flex flex-wrap justify-center lg:justify-start gap-1.5 mb-4 sm:mb-5">
                        {role.scopes.map((scope) => (
                          <span
                            key={scope}
                            className="px-2 py-0.5 rounded bg-white dark:bg-gray-900 text-gray-800 text-[11px] font-medium border border-gray-200 dark:border-gray-800 transition-all duration-200 hover:-translate-y-0.5 hover:border-gray-900 dark:hover:border-white"
                          >
                            {scope}
                          </span>
                        ))}
                      </div>

                      <div className="flex items-center justify-center lg:justify-start">
                        {PUBLIC_SIGNUP_ROLES.has(role.name) ? (
                          <Link
                            to={`/signup?role=${encodeURIComponent(role.name)}`}
                            tabIndex={isActive ? 0 : -1}
                            className="group/link inline-flex items-center gap-1.5 bg-gray-900 text-white px-4 py-2 rounded-md text-xs sm:text-sm font-medium hover:bg-gray-800 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm"
                          >
                            <span>Register as {role.name}</span>
                            <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover/link:translate-x-0.5" />
                          </Link>
                        ) : (
                          <Link
                            to={`/signin?portal=${encodeURIComponent(role.slug)}`}
                            tabIndex={isActive ? 0 : -1}
                            className="group/link inline-flex items-center gap-1.5 bg-gray-900 text-white px-4 py-2 rounded-md text-xs sm:text-sm font-medium hover:bg-gray-800 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm"
                          >
                            <span>Sign In as {role.name}</span>
                            <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover/link:translate-x-0.5" />
                          </Link>
                        )}
                      </div>
                    </div>

                    {/* Rightwards (above text on mobile): Expressive B&W Cartoon Character Illustration + Animations */}
                    <div className="order-1 lg:order-2 lg:col-span-6 w-full max-w-[230px] sm:max-w-[290px] lg:max-w-[350px] mx-auto">
                      <RoleVisualShowcase
                        roleCode={role.code}
                        isActive={isActive}
                      />
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Desktop/Tablet Side Navigation Controls Inside Showcase */}
            <button
              type="button"
              onClick={goToPrevRole}
              aria-label="Previous role"
              className="group hidden sm:flex absolute left-2 top-1/2 -translate-y-1/2 z-20 h-9 w-9 items-center justify-center rounded-full border border-gray-300 dark:border-gray-700 bg-white/90 dark:bg-gray-900/90 text-gray-900 dark:text-white backdrop-blur-md shadow-sm hover:bg-gray-900 hover:text-white dark:hover:bg-white dark:hover:text-black transition-all duration-200 hover:scale-105"
            >
              <ChevronLeft className="w-4 h-4 transition-transform duration-200 group-hover:-translate-x-0.5" />
            </button>

            <button
              type="button"
              onClick={goToNextRole}
              aria-label="Next role"
              className="group hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 z-20 h-9 w-9 items-center justify-center rounded-full border border-gray-300 dark:border-gray-700 bg-white/90 dark:bg-gray-900/90 text-gray-900 dark:text-white backdrop-blur-md shadow-sm hover:bg-gray-900 hover:text-white dark:hover:bg-white dark:hover:text-black transition-all duration-200 hover:scale-105"
            >
              <ChevronRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </button>
          </div>

          {/* Mobile Controls Below Carousel (Prevents Edge Overlap on Narrow Screens) */}
          <div className="flex sm:hidden items-center justify-center gap-3.5 mt-4">
            <button
              type="button"
              onClick={goToPrevRole}
              aria-label="Previous role"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white shadow-sm hover:bg-gray-900 hover:text-white dark:hover:bg-white dark:hover:text-black transition-colors"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-1.5" aria-label="Choose role slide">
              {PLATFORM_ROLES.map((role, idx) => (
                <button
                  key={`dot-${role.code}`}
                  type="button"
                  onClick={() => setActiveRoleIdx(idx)}
                  aria-label={`Show ${role.name}`}
                  aria-current={idx === activeRoleIdx ? "true" : undefined}
                  className={`h-1.5 rounded-full transition-all duration-200 ${
                    idx === activeRoleIdx
                      ? "w-5 bg-gray-900 dark:bg-white"
                      : "w-1.5 bg-gray-300 dark:bg-gray-700"
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={goToNextRole}
              aria-label="Next role"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white shadow-sm hover:bg-gray-900 hover:text-white dark:hover:bg-white dark:hover:text-black transition-colors"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* Clean White Architecture & CTA Band above Footer */}
      <section id="architecture" className="scroll-mt-14 sm:scroll-mt-16 bg-white py-16 sm:py-20 lg:py-24">
        <div className="w-full max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-8">
          <div
            ref={registerReveal("cta-band")}
            data-reveal-id="cta-band"
            data-reveal={getRevealState("cta-band")}
            className="max-w-4xl mx-auto text-center"
          >
            <p className="text-[11px] font-medium tracking-widest uppercase text-gray-500 mb-2.5">
              Enterprise Knowledge Architecture
            </p>
            <h2 className="text-xl sm:text-2xl md:text-3xl font-semibold text-gray-900 tracking-tight mb-3">
              Ready to Unify Your Industrial Knowledge?
            </h2>
            <p className="text-sm sm:text-base text-gray-600 mb-6 sm:mb-7 max-w-xl mx-auto leading-relaxed">
              Transform technical manuals, diagrams, and engineering records
              into connected, queryable intelligence today.
            </p>
            <div className="flex flex-col sm:flex-row justify-center items-center gap-2.5 sm:gap-3 max-w-xs sm:max-w-none mx-auto">
              <Link
                to="/signup"
                className="group w-full sm:w-auto inline-flex items-center justify-center gap-1.5 bg-gray-900 text-white px-5 py-2.5 rounded-md text-sm font-medium hover:bg-gray-800 transition-all duration-200 hover:-translate-y-0.5 shadow-sm"
              >
                <span>Create Free Account</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
              <Link
                to="/signin"
                className="w-full sm:w-auto inline-flex items-center justify-center border border-gray-300 dark:border-gray-700 text-gray-700 px-5 py-2.5 rounded-md text-sm font-medium hover:border-gray-900 dark:hover:border-white hover:text-gray-900 hover:bg-gray-50 transition-all duration-200 hover:-translate-y-0.5"
              >
                Access Existing Workspace
              </Link>
            </div>
          </div>
        </div>
      </section>

      <LandingFooter />
    </div>
  );
}

export default Landing;
