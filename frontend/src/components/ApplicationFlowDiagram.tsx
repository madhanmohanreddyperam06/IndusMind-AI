  import { useEffect, useState } from "react";
import {
  Activity,
  Cpu,
  FileUp,
  Layers,
  MessageSquare,
  Network,
  Search,
  ShieldCheck,
} from "lucide-react";

interface FlowStage {
  step: string;
  label: string;
  summary: string;
  outcome: string;
  svgX: number;
  svgY: number;
  segmentPath: string;
  mobileX: number;
  mobileY: number;
  mobileSegmentPath: string;
  icon: typeof ShieldCheck;
}

const APPLICATION_FLOW: FlowStage[] = [
  {
    step: "01",
    label: "Workspace Access",
    summary:
      "Sign in or onboard with permission-scoped workspace roles and verified recovery.",
    outcome: "Entry & Access Control",
    svgX: 210,
    svgY: 74,
    segmentPath: "M 210 74 L 500 74",
    mobileX: 126,
    mobileY: 48,
    mobileSegmentPath: 'M 126 48 L 234 48',
    icon: ShieldCheck,
  },
  {
    step: "02",
    label: "Document Upload",
    summary:
      "Add manuals, SOPs, spreadsheets, and field notes into one organized repository.",
    outcome: "Unified File Intake",
    svgX: 500,
    svgY: 74,
    segmentPath: "M 500 74 L 790 74",
    mobileX: 234,
    mobileY: 48,
    mobileSegmentPath: 'M 234 48 L 278 48 Q 312 48 312 82 L 312 200',
    icon: FileUp,
  },
  {
    step: "03",
    label: "Smart Parsing",
    summary:
      "Break multi-page files and tables into clean sections ready for deeper analysis.",
    outcome: "Structured Content",
    svgX: 790,
    svgY: 74,
    segmentPath: "M 790 74 L 834 74 Q 870 74 870 110 L 870 270",
    mobileX: 312,
    mobileY: 200,
    mobileSegmentPath: 'M 312 200 L 312 360',
    icon: Layers,
  },
  {
    step: "04",
    label: "Knowledge Curation",
    summary:
      "Identify equipment, procedures, and failure events with team review and approval.",
    outcome: "Validated Knowledge",
    svgX: 870,
    svgY: 270,
    segmentPath: "M 870 270 L 870 430 Q 870 466 834 466 L 790 466",
    mobileX: 312,
    mobileY: 360,
    mobileSegmentPath: 'M 312 360 L 312 478 Q 312 512 278 512 L 234 512',
    icon: Cpu,
  },
  {
    step: "05",
    label: "Semantic Search",
    summary:
      "Find exact operational clauses and relevant passages across your entire library.",
    outcome: "Instant Discovery",
    svgX: 790,
    svgY: 466,
    segmentPath: "M 790 466 L 500 466",
    mobileX: 234,
    mobileY: 512,
    mobileSegmentPath: 'M 234 512 L 126 512',
    icon: Search,
  },
  {
    step: "06",
    label: "Knowledge Graph",
    summary:
      "Explore connected machinery, standards, workflows, and root-cause relationships.",
    outcome: "Connected Context",
    svgX: 500,
    svgY: 466,
    segmentPath: "M 500 466 L 210 466",
    mobileX: 126,
    mobileY: 512,
    mobileSegmentPath: 'M 126 512 L 82 512 Q 48 512 48 478 L 48 360',
    icon: Network,
  },
  {
    step: "07",
    label: "AI Copilot",
    summary:
      "Ask plain-language questions and inspect live responses backed by source citations.",
    outcome: "Cited Answers",
    svgX: 210,
    svgY: 466,
    segmentPath: "M 210 466 L 166 466 Q 130 466 130 430 L 130 270",
    mobileX: 48,
    mobileY: 360,
    mobileSegmentPath: 'M 48 360 L 48 200',
    icon: MessageSquare,
  },
  {
    step: "08",
    label: "Insights & Audit",
    summary:
      "Monitor maintenance trends, compliance readiness, and workspace activity logs.",
    outcome: "Continuous Oversight",
    svgX: 130,
    svgY: 270,
    segmentPath: "M 130 270 L 130 110 Q 130 74 166 74 L 210 74",
    mobileX: 48,
    mobileY: 200,
    mobileSegmentPath: 'M 48 200 L 48 82 Q 48 48 82 48 L 126 48',
    icon: Activity,
  },
];

const SVG_W = 1000;
const SVG_H = 540;
const CENTER_X = 500;
const CENTER_Y = 270;

const MOBILE_SVG_W = 360
const MOBILE_SVG_H = 560
const MOBILE_CENTER_X = 180
const MOBILE_CENTER_Y = 280

function ApplicationFlowDiagram() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [hoverLocked, setHoverLocked] = useState(false);

  useEffect(() => {
    if (hoverLocked) {
      return undefined;
    }
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % APPLICATION_FLOW.length);
    }, 3400);
    return () => window.clearInterval(timer);
  }, [hoverLocked]);

  const activeStage = APPLICATION_FLOW[activeIdx];
  const ActiveIcon = activeStage.icon;

  return (
    <div className="w-full">
      {/* Desktop / Tablet: Flat Stable Landscape Rectangular Closed-Loop Diagram */}
      <div
        className="hidden md:block relative w-full max-w-[1040px] h-[460px] lg:h-[500px] mx-auto select-none"
        onMouseEnter={() => setHoverLocked(true)}
        onMouseLeave={() => setHoverLocked(false)}
      >
        <svg
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          fill="none"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full text-gray-900 dark:text-white"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="flowRectHalo" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.065" />
              <stop offset="70%" stopColor="currentColor" stopOpacity="0.015" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
            </radialGradient>
          </defs>

          <rect
            x="115"
            y="54"
            width="770"
            height="432"
            rx="44"
            fill="url(#flowRectHalo)"
          />

          <rect
            x="92"
            y="40"
            width="816"
            height="460"
            rx="48"
            stroke="currentColor"
            strokeWidth="0.9"
            strokeOpacity="0.16"
            className="flow-rect-cw"
          />
          <rect
            x="252"
            y="134"
            width="496"
            height="272"
            rx="22"
            stroke="currentColor"
            strokeWidth="0.9"
            strokeOpacity="0.16"
            className="flow-rect-ccw"
          />

          <rect
            x="130"
            y="74"
            width="740"
            height="392"
            rx="36"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeOpacity="0.2"
          />

          <rect
            x="130"
            y="74"
            width="740"
            height="392"
            rx="36"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeOpacity="0.48"
            className="flow-arc-pulse"
          />

          {APPLICATION_FLOW.map((stage, idx) => {
            const isHighlighted = idx === activeIdx;
            return (
              <path
                key={`seg-${stage.step}`}
                d={stage.segmentPath}
                stroke="currentColor"
                strokeWidth={isHighlighted ? 3.2 : 0}
                strokeOpacity={isHighlighted ? 0.95 : 0}
                strokeLinecap="round"
                className="transition-all duration-300"
              />
            );
          })}

          {APPLICATION_FLOW.map((stage, idx) => {
            const isActive = idx === activeIdx;
            return (
              <line
                key={`spoke-${stage.step}`}
                x1={CENTER_X}
                y1={CENTER_Y}
                x2={stage.svgX}
                y2={stage.svgY}
                stroke="currentColor"
                strokeWidth={isActive ? 1.8 : 0.85}
                strokeOpacity={isActive ? 0.85 : 0.14}
                className={isActive ? "flow-arc-pulse" : ""}
              />
            );
          })}
        </svg>

        <div className="flow-center-console absolute left-1/2 top-1/2 w-[288px] lg:w-[320px] rounded-lg border border-gray-300 dark:border-gray-700 bg-white/95 dark:bg-neutral-950/95 shadow-sm backdrop-blur-sm flex flex-col items-center justify-center text-center px-5 py-4">
          <div className="w-8 h-8 rounded-md bg-gray-900 dark:bg-white text-white dark:text-black flex items-center justify-center mb-2 transition-transform duration-300">
            <ActiveIcon className="w-3.5 h-3.5" strokeWidth={1.8} />
          </div>

          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400 mb-0.5">
            Step {activeStage.step} / 0{APPLICATION_FLOW.length} ·{" "}
            {activeStage.outcome}
          </span>

          <h3 className="text-base font-semibold text-gray-900 tracking-tight mb-1">
            {activeStage.label}
          </h3>

          <p className="text-[11px] text-gray-600 leading-relaxed max-w-[260px]">
            {activeStage.summary}
          </p>
        </div>

        {APPLICATION_FLOW.map((stage, idx) => {
          const Icon = stage.icon;
          const isActive = idx === activeIdx;
          const leftPct = (stage.svgX / SVG_W) * 100;
          const topPct = (stage.svgY / SVG_H) * 100;

          return (
            <button
              key={stage.step}
              type="button"
              data-active={isActive ? "true" : "false"}
              aria-current={isActive ? "step" : undefined}
              onClick={() => setActiveIdx(idx)}
              onMouseEnter={() => setActiveIdx(idx)}
              onFocus={() => setActiveIdx(idx)}
              style={{ left: `${leftPct}%`, top: `${topPct}%` }}
              className={`flow-stage-node absolute flex items-center gap-2 rounded-md px-2.5 py-1.5 border text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-900 dark:focus-visible:ring-white ${
                isActive
                  ? "bg-gray-900 text-white border-gray-900 dark:bg-white dark:text-black dark:border-white shadow-md z-20"
                  : "bg-white/95 text-gray-900 border-gray-300 hover:border-gray-900 dark:bg-neutral-900/95 dark:border-gray-700 dark:hover:border-white shadow-sm z-10"
              }`}
            >
              <span
                className={`w-6 h-6 rounded flex items-center justify-center shrink-0 transition-colors ${
                  isActive
                    ? "bg-white text-gray-900 dark:bg-black dark:text-white"
                    : "bg-gray-100 text-gray-800 dark:bg-neutral-800 dark:text-gray-200"
                }`}
              >
                <Icon className="w-3 h-3" strokeWidth={1.8} />
              </span>
              <span className="min-w-0 pr-0.5">
                <span
                  className={`block text-[8px] font-semibold tracking-widest uppercase leading-none mb-0.5 ${
                    isActive
                      ? "text-gray-300 dark:text-gray-600"
                      : "text-gray-500 dark:text-gray-400"
                  }`}
                >
                  {stage.step}
                </span>
                <span className="block text-[11px] font-semibold tracking-tight whitespace-nowrap">
                  {stage.label}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Mobile Portrait Rounded Rectangular Closed-Loop Diagram (Clockwise 01 → 08) */}
      <div
        className="md:hidden relative w-full max-w-[360px] aspect-[360/560] mx-auto select-none"
        onMouseEnter={() => setHoverLocked(true)}
        onMouseLeave={() => setHoverLocked(false)}
      >
        <svg
          viewBox={`0 0 ${MOBILE_SVG_W} ${MOBILE_SVG_H}`}
          fill="none"
          className="pointer-events-none absolute inset-0 w-full h-full text-gray-900 dark:text-white"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="flowMobileHalo" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.065" />
              <stop offset="70%" stopColor="currentColor" stopOpacity="0.015" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
            </radialGradient>
          </defs>

          <rect x="48" y="48" width="264" height="464" rx="34" fill="url(#flowMobileHalo)" />

          {/* Subtle Inner Architectural Frame Around Center Console */}
          <rect
            x="88"
            y="128"
            width="184"
            height="304"
            rx="22"
            stroke="currentColor"
            strokeWidth="0.9"
            strokeOpacity="0.14"
            className="flow-rect-ccw"
          />

          {/* Primary Closed Rounded-Rectangle Loop Track Passing Through Stations 01 → 08 */}
          <rect
            x="48"
            y="48"
            width="264"
            height="464"
            rx="34"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeOpacity="0.22"
          />
          <rect
            x="48"
            y="48"
            width="264"
            height="464"
            rx="34"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeOpacity="0.45"
            className="flow-arc-pulse"
          />

          {/* Subtle Clockwise Direction Chevrons at Edge Midpoints */}
          <g stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M 177 44 L 182 48 L 177 52" />
            <path d="M 308 277 L 312 282 L 316 277" />
            <path d="M 183 508 L 178 512 L 183 516" />
            <path d="M 44 283 L 48 278 L 52 283" />
          </g>

          {/* Highlighted Clockwise Segment Along Mobile Perimeter */}
          {APPLICATION_FLOW.map((stage, idx) => {
            const isHighlighted = idx === activeIdx;
            return (
              <path
                key={`mob-seg-${stage.step}`}
                d={stage.mobileSegmentPath}
                stroke="currentColor"
                strokeWidth={isHighlighted ? 2.8 : 0}
                strokeOpacity={isHighlighted ? 0.95 : 0}
                strokeLinecap="round"
                className="transition-all duration-300"
              />
            );
          })}

          {/* Spokes Connecting Mobile Center Console to Active Station */}
          {APPLICATION_FLOW.map((stage, idx) => {
            const isActive = idx === activeIdx;
            return (
              <line
                key={`mob-spoke-${stage.step}`}
                x1={MOBILE_CENTER_X}
                y1={MOBILE_CENTER_Y}
                x2={stage.mobileX}
                y2={stage.mobileY}
                stroke="currentColor"
                strokeWidth={isActive ? 1.6 : 0.75}
                strokeOpacity={isActive ? 0.85 : 0.14}
                className={isActive ? "flow-arc-pulse" : ""}
              />
            );
          })}
        </svg>

        {/* Mobile Center Summary Console Inside Rounded Rectangle Frame */}
        <div className="flow-center-console absolute left-1/2 top-1/2 w-[45%] rounded-lg border border-gray-300 dark:border-gray-700 bg-white/95 dark:bg-neutral-950/95 shadow-sm backdrop-blur-sm flex flex-col items-center justify-center text-center px-2.5 py-3 z-10">
          <div className="w-7 h-7 rounded-md bg-gray-900 dark:bg-white text-white dark:text-black flex items-center justify-center mb-1.5">
            <ActiveIcon className="w-3.5 h-3.5" strokeWidth={1.8} />
          </div>

          <span className="text-[8px] font-semibold uppercase tracking-[0.14em] text-gray-500 dark:text-gray-400 mb-0.5">
            Step {activeStage.step} / 0{APPLICATION_FLOW.length}
          </span>

          <h3 className="text-[13px] font-semibold text-gray-900 leading-tight tracking-tight mb-1">
            {activeStage.label}
          </h3>

          <p className="text-[10px] text-gray-600 leading-snug">
            {activeStage.summary}
          </p>
        </div>

        {/* 8 Uniform Stations Placed Clockwise Along the Rounded Rectangle Edges (01 → 08) */}
        {APPLICATION_FLOW.map((stage, idx) => {
          const Icon = stage.icon;
          const isActive = idx === activeIdx;
          const leftPct = (stage.mobileX / MOBILE_SVG_W) * 100;
          const topPct = (stage.mobileY / MOBILE_SVG_H) * 100;

          return (
            <button
              key={`mob-node-${stage.step}`}
              type="button"
              data-active={isActive ? "true" : "false"}
              aria-current={isActive ? "step" : undefined}
              onClick={() => setActiveIdx(idx)}
              onFocus={() => setActiveIdx(idx)}
              style={{ left: `${leftPct}%`, top: `${topPct}%` }}
              className={`flow-stage-node absolute w-[22%] flex flex-col items-center justify-center text-center gap-1 rounded-lg px-1 py-1.5 border focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-900 dark:focus-visible:ring-white ${
                isActive
                  ? "bg-gray-900 text-white border-gray-900 dark:bg-white dark:text-black dark:border-white shadow-md z-20"
                  : "bg-white/95 text-gray-900 border-gray-300 dark:bg-neutral-900/95 dark:border-gray-700 shadow-sm z-10"
              }`}
            >
              <span
                className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${
                  isActive
                    ? "bg-white text-gray-900 dark:bg-black dark:text-white"
                    : "bg-gray-100 text-gray-800 dark:bg-neutral-800 dark:text-gray-200"
                }`}
              >
                <Icon className="w-3 h-3" strokeWidth={1.8} />
              </span>
              <span
                className={`text-[8px] font-semibold tracking-widest uppercase leading-none ${
                  isActive ? 'text-gray-300 dark:text-gray-600' : 'text-gray-500 dark:text-gray-400'
                }`}
              >
                {stage.step}
              </span>
              <span className="text-[9px] font-semibold leading-[1.15] tracking-tight break-words w-full">
                {stage.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default ApplicationFlowDiagram;
