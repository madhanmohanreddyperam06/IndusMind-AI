interface RoleVisualShowcaseProps {
  roleCode: string
  isActive: boolean
}

function RoleCartoonCharacter({ roleCode }: { roleCode: string }) {
  switch (roleCode) {
    case '01':
      // Super Administrator: Poised chief architect with glasses, tailored trench blazer, holding security shield & floating master key
      return (
        <svg viewBox="0 0 380 290" className="w-full max-w-[380px] h-auto text-gray-900 dark:text-white" fill="none" aria-hidden="true">
          {/* Orbiting security halo & dashed arc */}
          <circle
            cx="206"
            cy="138"
            r="104"
            stroke="currentColor"
            strokeOpacity="0.14"
            strokeDasharray="6 7"
            strokeWidth="1.5"
            className="role-orbit-cw"
          />
          <ellipse cx="204" cy="258" rx="92" ry="8" fill="currentColor" fillOpacity="0.08" />

          {/* Floating Master Key Badge */}
          <g className="role-scan-beam">
            <rect x="282" y="54" width="48" height="48" rx="12" className="fill-white dark:fill-gray-900" stroke="currentColor" strokeWidth="2.2" />
            <circle cx="298" cy="78" r="6.5" stroke="currentColor" strokeWidth="2.2" />
            <path d="M305 78H319M313 78V84M318 78V83" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          </g>

          {/* Back Torso & Coat Lapels */}
          <path
            d="M142 254C144 202 166 176 204 176C242 176 264 202 268 254Z"
            fill="currentColor"
          />
          {/* White V-shirt & Tie */}
          <path d="M186 176L204 222L222 176Z" className="fill-white dark:fill-gray-950" />
          <path d="M204 182L199 208L204 220L209 208Z" fill="currentColor" />
          {/* Blazer Coat Lapel Lines */}
          <path d="M174 178L188 214M234 178L220 214" className="stroke-white/40 dark:stroke-black/40" strokeWidth="2" strokeLinecap="round" />

          {/* Neck (under jaw) */}
          <path d="M193 152V182C193 188 215 188 215 182V152Z" className="fill-white dark:fill-gray-950" stroke="currentColor" strokeWidth="2.4" />

          {/* Ears */}
          <circle cx="166" cy="126" r="7" className="fill-white dark:fill-gray-950" stroke="currentColor" strokeWidth="2.4" />
          <circle cx="242" cy="126" r="7" className="fill-white dark:fill-gray-950" stroke="currentColor" strokeWidth="2.4" />

          {/* Head & Styled Swept Hair */}
          <path
            d="M167 126C167 99 183 84 204 84C225 84 241 99 241 126C241 149 225 162 204 162C183 162 167 149 167 126Z"
            className="fill-white dark:fill-gray-950"
            stroke="currentColor"
            strokeWidth="2.6"
          />
          <path
            d="M164 118C163 90 184 72 212 76C231 79 245 94 243 116C235 103 221 97 199 101C182 104 171 111 164 118Z"
            fill="currentColor"
          />

          {/* Brows, Glasses & Confident Smile */}
          <path d="M180 112C184 110 190 110 194 112M214 112C218 110 224 110 228 112" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <rect x="177" y="117" width="22" height="15" rx="4" stroke="currentColor" strokeWidth="2.3" />
          <rect x="209" y="117" width="22" height="15" rx="4" stroke="currentColor" strokeWidth="2.3" />
          <line x1="199" y1="124" x2="209" y2="124" stroke="currentColor" strokeWidth="2.3" />
          <circle cx="188" cy="124.5" r="2.3" fill="currentColor" />
          <circle cx="220" cy="124.5" r="2.3" fill="currentColor" />
          <path d="M196 144C201 148 208 148 213 144" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />

          {/* Curved Left Arm + Hand Holding Security Shield */}
          <path d="M150 202C132 212 128 228 144 234" stroke="currentColor" strokeWidth="14" strokeLinecap="round" />
          <g className="role-node-breathe">
            <path
              d="M78 156L114 144L150 156V190C150 216 114 232 114 232C114 232 78 216 78 190Z"
              className="fill-white dark:fill-gray-900"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            <path d="M101 188L110 197L129 177" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          <circle cx="148" cy="204" r="7.5" className="fill-white dark:fill-gray-950" stroke="currentColor" strokeWidth="2.4" />
        </svg>
      )

    case '02':
      // Administrator: Operations coordinator with headset, control tablet & live slider dials
      return (
        <svg viewBox="0 0 380 290" className="w-full max-w-[380px] h-auto text-gray-900 dark:text-white" fill="none" aria-hidden="true">
          <ellipse cx="188" cy="258" rx="92" ry="8" fill="currentColor" fillOpacity="0.08" />

          {/* Control Sliders Card Right */}
          <g>
            <rect x="256" y="64" width="84" height="102" rx="14" className="fill-white dark:fill-gray-900" stroke="currentColor" strokeWidth="2.2" />
            <line x1="272" y1="92" x2="324" y2="92" stroke="currentColor" strokeOpacity="0.24" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="272" y1="115" x2="324" y2="115" stroke="currentColor" strokeOpacity="0.24" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="272" y1="138" x2="324" y2="138" stroke="currentColor" strokeOpacity="0.24" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="288" cy="92" r="5.5" fill="currentColor" className="role-pulse-shift" />
            <circle cx="304" cy="115" r="5.5" fill="currentColor" className="role-pulse-shift" style={{ animationDelay: '0.5s' }} />
            <circle cx="284" cy="138" r="5.5" fill="currentColor" className="role-pulse-shift" style={{ animationDelay: '1s' }} />
          </g>

          {/* Left Gauge Widget */}
          <g className="role-node-breathe">
            <circle cx="90" cy="158" r="28" className="fill-white dark:fill-gray-900" stroke="currentColor" strokeWidth="2.4" />
            <path d="M72 164A20 20 0 0 1 108 164" stroke="currentColor" strokeOpacity="0.22" strokeWidth="4" strokeLinecap="round" />
            <path d="M72 164A20 20 0 0 1 101 147" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
            <circle cx="90" cy="165" r="3.5" fill="currentColor" />
          </g>

          {/* Operations Jacket & Collar */}
          <path d="M124 254C128 202 150 176 188 176C226 176 248 202 252 254Z" fill="currentColor" />
          <path d="M170 176L188 210L206 176Z" className="fill-white dark:fill-gray-950" />
          {/* Pocket ID Badge */}
          <rect x="206" y="208" width="22" height="28" rx="4" className="fill-white dark:fill-gray-900" stroke="currentColor" strokeWidth="2" />
          <circle cx="217" cy="218" r="3.2" fill="currentColor" />
          <line x1="211" y1="227" x2="223" y2="227" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />

          {/* Neck & Ears */}
          <path d="M177 152V182C177 188 199 188 199 182V152Z" className="fill-white dark:fill-gray-950" stroke="currentColor" strokeWidth="2.4" />
          <circle cx="225" cy="126" r="7" className="fill-white dark:fill-gray-950" stroke="currentColor" strokeWidth="2.4" />

          {/* Head & Modern Hair */}
          <path
            d="M151 126C151 99 167 84 188 84C209 84 225 99 225 126C225 149 209 162 188 162C167 162 151 149 151 126Z"
            className="fill-white dark:fill-gray-950"
            stroke="currentColor"
            strokeWidth="2.6"
          />
          <path
            d="M150 120C149 90 172 74 196 78C214 81 227 96 226 116C212 103 182 100 150 120Z"
            fill="currentColor"
          />

          {/* Operations Headset & Mic */}
          <path d="M146 122C146 90 165 72 188 72C211 72 230 90 230 122" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
          <rect x="140" y="114" width="11" height="22" rx="5" fill="currentColor" />
          <path d="M147 132C153 147 166 151 178 149" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />

          {/* Face */}
          <path d="M169 114C173 111 178 111 182 114M196 114C200 111 205 111 209 114" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <circle cx="176" cy="125" r="2.6" fill="currentColor" />
          <circle cx="202" cy="125" r="2.6" fill="currentColor" />
          <path d="M181 143C186 147 193 147 198 143" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
        </svg>
      )

    case '03':
      // Knowledge Manager: Graph curator connecting floating constellation nodes & industrial gear
      return (
        <svg viewBox="0 0 380 290" className="w-full max-w-[380px] h-auto text-gray-900 dark:text-white" fill="none" aria-hidden="true">
          <ellipse cx="184" cy="258" rx="92" ry="8" fill="currentColor" fillOpacity="0.08" />

          {/* Floating Knowledge Graph Constellation (Right) */}
          <g stroke="currentColor" strokeWidth="2.2">
            <line x1="252" y1="88" x2="306" y2="58" strokeOpacity="0.35" />
            <line x1="252" y1="88" x2="316" y2="118" strokeOpacity="0.35" />
            <line x1="306" y1="58" x2="316" y2="118" strokeOpacity="0.35" />
            <line x1="252" y1="88" x2="266" y2="152" strokeOpacity="0.35" />
          </g>
          <circle cx="252" cy="88" r="11" className="fill-white dark:fill-gray-900 role-node-breathe" stroke="currentColor" strokeWidth="2.4" />
          <circle cx="306" cy="58" r="8.5" fill="currentColor" className="role-node-breathe" style={{ animationDelay: '0.4s' }} />
          <circle cx="316" cy="118" r="11.5" className="fill-white dark:fill-gray-900 role-node-breathe" stroke="currentColor" strokeWidth="2.4" style={{ animationDelay: '0.8s' }} />
          <circle cx="266" cy="152" r="7.5" fill="currentColor" className="role-node-breathe" style={{ animationDelay: '1.2s' }} />

          {/* Rotating Industrial Gear Left */}
          <g className="role-orbit-cw" style={{ transformOrigin: '86px 96px' }}>
            <circle cx="86" cy="96" r="22" className="fill-white dark:fill-gray-900" stroke="currentColor" strokeWidth="2.4" />
            <circle cx="86" cy="96" r="9" stroke="currentColor" strokeWidth="2.2" />
            <path d="M86 68V75M86 117V124M58 96H65M107 96H114M66 76L71 81M101 111L106 116M106 76L101 81M71 111L66 116" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
          </g>

          {/* Textured Sweater & Collar */}
          <path d="M120 254C124 202 146 176 184 176C222 176 244 202 248 254Z" className="fill-white dark:fill-gray-900" stroke="currentColor" strokeWidth="2.8" />
          <path d="M162 176C166 198 202 198 206 176" stroke="currentColor" strokeWidth="2.4" />

          {/* Curator Long Styled Hair Behind & Neck */}
          <path
            d="M142 158C138 118 150 76 184 74C218 72 230 118 226 158Z"
            fill="currentColor"
          />
          <path d="M173 152V180C173 186 195 186 195 180V152Z" className="fill-white dark:fill-gray-950" stroke="currentColor" strokeWidth="2.4" />

          {/* Head */}
          <path
            d="M149 124C149 98 165 84 184 84C203 84 219 98 219 124C219 147 203 160 184 160C165 160 149 147 149 124Z"
            className="fill-white dark:fill-gray-950"
            stroke="currentColor"
            strokeWidth="2.6"
          />
          <path d="M149 116C155 92 178 82 204 92C212 96 218 104 220 116C205 104 175 102 149 116Z" fill="currentColor" />

          {/* Round Glasses & Smile */}
          <circle cx="172" cy="126" r="10" stroke="currentColor" strokeWidth="2.2" />
          <circle cx="197" cy="126" r="10" stroke="currentColor" strokeWidth="2.2" />
          <line x1="182" y1="126" x2="187" y2="126" stroke="currentColor" strokeWidth="2.2" />
          <circle cx="172" cy="126" r="2.2" fill="currentColor" />
          <circle cx="197" cy="126" r="2.2" fill="currentColor" />
          <path d="M177 144C182 148 188 148 193 144" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />

          {/* Curved Gesture Arm & Hand (White Inked Cartoon Sleeve) */}
          <path d="M234 214C244 202 252 190 258 176" stroke="currentColor" strokeWidth="13" strokeLinecap="round" />
          <path d="M234 214C244 202 252 190 258 176" className="stroke-white dark:stroke-gray-900" strokeWidth="7.5" strokeLinecap="round" />
          <circle cx="260" cy="172" r="7.5" className="fill-white dark:fill-gray-950" stroke="currentColor" strokeWidth="2.4" />
        </svg>
      )

    case '04':
      // Analyst: Data reliability specialist holding magnifying glass beside rising trend chart
      return (
        <svg viewBox="0 0 380 290" className="w-full max-w-[380px] h-auto text-gray-900 dark:text-white" fill="none" aria-hidden="true">
          <ellipse cx="186" cy="258" rx="92" ry="8" fill="currentColor" fillOpacity="0.08" />

          {/* Analytics Dashboard Chart Card Right */}
          <g>
            <rect x="252" y="58" width="90" height="98" rx="14" className="fill-white dark:fill-gray-900" stroke="currentColor" strokeWidth="2.2" />
            <rect x="268" y="118" width="11" height="24" rx="2" fill="currentColor" fillOpacity="0.45" className="role-node-breathe" />
            <rect x="286" y="102" width="11" height="40" rx="2" fill="currentColor" fillOpacity="0.7" className="role-node-breathe" style={{ animationDelay: '0.35s' }} />
            <rect x="304" y="86" width="11" height="56" rx="2" fill="currentColor" className="role-node-breathe" style={{ animationDelay: '0.7s' }} />
            <path d="M266 106L290 90L322 74" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </g>

          {/* Character Cardigan & Shirt */}
          <path d="M122 254C126 202 148 176 186 176C224 176 246 202 250 254Z" fill="currentColor" />
          <path d="M168 176L186 226L204 176Z" className="fill-white dark:fill-gray-950" />

          {/* Neck & Ears */}
          <path d="M175 152V182C175 188 197 188 197 182V152Z" className="fill-white dark:fill-gray-950" stroke="currentColor" strokeWidth="2.4" />
          <circle cx="149" cy="126" r="7" className="fill-white dark:fill-gray-950" stroke="currentColor" strokeWidth="2.4" />
          <circle cx="223" cy="126" r="7" className="fill-white dark:fill-gray-950" stroke="currentColor" strokeWidth="2.4" />

          {/* Head & Styled Hair */}
          <path
            d="M150 126C150 99 166 84 186 84C206 84 222 99 222 126C222 149 206 162 186 162C166 162 150 149 150 126Z"
            className="fill-white dark:fill-gray-950"
            stroke="currentColor"
            strokeWidth="2.6"
          />
          <path
            d="M150 116C149 88 168 74 190 76C211 78 225 94 223 116C210 103 190 99 170 103C159 106 153 111 150 116Z"
            fill="currentColor"
          />

          {/* Glasses & Smile */}
          <circle cx="174" cy="126" r="10" stroke="currentColor" strokeWidth="2.3" />
          <circle cx="199" cy="126" r="10" stroke="currentColor" strokeWidth="2.3" />
          <line x1="184" y1="126" x2="189" y2="126" stroke="currentColor" strokeWidth="2.3" />
          <circle cx="175" cy="126" r="2.2" fill="currentColor" />
          <circle cx="200" cy="126" r="2.2" fill="currentColor" />
          <path d="M180 144C184 148 190 148 194 144" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />

          {/* Curved Left Arm + Hand Holding Magnifying Lens */}
          <path d="M138 208C124 200 116 186 112 170" stroke="currentColor" strokeWidth="13" strokeLinecap="round" />
          <g className="role-scan-beam">
            <line x1="112" y1="168" x2="98" y2="152" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />
            <circle cx="88" cy="132" r="22" className="fill-white dark:fill-gray-900" stroke="currentColor" strokeWidth="3" />
            <path d="M77 128A13 13 0 0 1 95 120" stroke="currentColor" strokeOpacity="0.45" strokeWidth="2.4" strokeLinecap="round" />
          </g>
          <circle cx="112" cy="170" r="7.5" className="fill-white dark:fill-gray-950" stroke="currentColor" strokeWidth="2.4" />
        </svg>
      )

    case '05':
      // Contributor: Field Engineer in safety hard hat holding clipboard + uploading engineering docs
      return (
        <svg viewBox="0 0 380 290" className="w-full max-w-[380px] h-auto text-gray-900 dark:text-white" fill="none" aria-hidden="true">
          <ellipse cx="186" cy="258" rx="92" ry="8" fill="currentColor" fillOpacity="0.08" />

          {/* Floating Document Sheet + Upload Arrow Right */}
          <g className="role-scan-beam">
            <rect x="266" y="64" width="62" height="80" rx="10" className="fill-white dark:fill-gray-900" stroke="currentColor" strokeWidth="2.2" />
            <line x1="280" y1="88" x2="314" y2="88" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
            <line x1="280" y1="103" x2="310" y2="103" stroke="currentColor" strokeOpacity="0.45" strokeWidth="2.3" strokeLinecap="round" />
            <line x1="280" y1="118" x2="304" y2="118" stroke="currentColor" strokeOpacity="0.45" strokeWidth="2.3" strokeLinecap="round" />
            <path d="M297 54V34M289 42L297 34L305 42" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </g>

          {/* Field Utility Jacket */}
          <path d="M122 254C126 202 148 176 186 176C224 176 246 202 250 254Z" fill="currentColor" />
          <line x1="162" y1="180" x2="162" y2="254" className="stroke-white/40 dark:stroke-black/40" strokeWidth="5.5" />
          <line x1="210" y1="180" x2="210" y2="254" className="stroke-white/40 dark:stroke-black/40" strokeWidth="5.5" />

          {/* Neck & Ears */}
          <path d="M175 154V182C175 188 197 188 197 182V154Z" className="fill-white dark:fill-gray-950" stroke="currentColor" strokeWidth="2.4" />
          <circle cx="150" cy="128" r="7" className="fill-white dark:fill-gray-950" stroke="currentColor" strokeWidth="2.4" />
          <circle cx="222" cy="128" r="7" className="fill-white dark:fill-gray-950" stroke="currentColor" strokeWidth="2.4" />

          {/* Head */}
          <path
            d="M151 128C151 102 167 88 186 88C205 88 221 102 221 128C221 151 205 164 186 164C167 164 151 151 151 128Z"
            className="fill-white dark:fill-gray-950"
            stroke="currentColor"
            strokeWidth="2.6"
          />

          {/* Safety Hard Hat */}
          <path d="M145 114C145 84 163 68 186 68C209 68 227 84 227 114Z" fill="currentColor" />
          <rect x="179" y="63" width="14" height="24" rx="4" fill="currentColor" />
          <path d="M138 114H236" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />

          {/* Friendly Eyes & Smile */}
          <path d="M168 122C171 119 176 119 179 122M194 122C197 119 202 119 205 122" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <circle cx="174" cy="131" r="2.6" fill="currentColor" />
          <circle cx="199" cy="131" r="2.6" fill="currentColor" />
          <path d="M179 147C184 152 191 152 196 147" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />

          {/* Arm & Hand Holding Clipboard */}
          <path d="M138 208L122 220" stroke="currentColor" strokeWidth="13" strokeLinecap="round" />
          <g className="role-node-breathe">
            <rect x="74" y="152" width="58" height="72" rx="8" className="fill-white dark:fill-gray-900" stroke="currentColor" strokeWidth="2.5" />
            <rect x="92" y="146" width="22" height="10" rx="3" fill="currentColor" />
            <line x1="86" y1="176" x2="120" y2="176" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="86" y1="192" x2="116" y2="192" stroke="currentColor" strokeOpacity="0.5" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="86" y1="206" x2="112" y2="206" stroke="currentColor" strokeOpacity="0.5" strokeWidth="2.2" strokeLinecap="round" />
          </g>
          <circle cx="132" cy="196" r="7.5" className="fill-white dark:fill-gray-950" stroke="currentColor" strokeWidth="2.4" />
        </svg>
      )

    default:
      // Viewer: Calm plant stakeholder reviewing sleek tablet dashboard
      return (
        <svg viewBox="0 0 380 290" className="w-full max-w-[380px] h-auto text-gray-900 dark:text-white" fill="none" aria-hidden="true">
          <ellipse cx="188" cy="258" rx="92" ry="8" fill="currentColor" fillOpacity="0.08" />

          {/* Optical Overview Window Card Right */}
          <g className="role-node-breathe">
            <rect x="256" y="72" width="80" height="100" rx="12" className="fill-white dark:fill-gray-900" stroke="currentColor" strokeWidth="2.3" />
            <circle cx="296" cy="108" r="16" stroke="currentColor" strokeWidth="2.2" />
            <circle cx="296" cy="108" r="5.5" fill="currentColor" />
            <line x1="274" y1="142" x2="318" y2="142" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="280" y1="154" x2="312" y2="154" stroke="currentColor" strokeOpacity="0.45" strokeWidth="2.2" strokeLinecap="round" />
          </g>

          {/* Coat */}
          <path d="M124 254C128 202 150 176 188 176C226 176 248 202 252 254Z" className="fill-white dark:fill-gray-900" stroke="currentColor" strokeWidth="2.8" />
          <path d="M170 176V254M206 176V254" stroke="currentColor" strokeOpacity="0.22" strokeWidth="2" />

          {/* Neck & Ears */}
          <path d="M177 152V180C177 186 199 186 199 180V152Z" className="fill-white dark:fill-gray-950" stroke="currentColor" strokeWidth="2.4" />
          <circle cx="151" cy="126" r="7" className="fill-white dark:fill-gray-950" stroke="currentColor" strokeWidth="2.4" />
          <circle cx="225" cy="126" r="7" className="fill-white dark:fill-gray-950" stroke="currentColor" strokeWidth="2.4" />

          {/* Head & Hair */}
          <path
            d="M152 126C152 99 168 84 188 84C208 84 224 99 224 126C224 149 208 162 188 162C168 162 152 149 152 126Z"
            className="fill-white dark:fill-gray-950"
            stroke="currentColor"
            strokeWidth="2.6"
          />
          <path
            d="M152 118C152 88 172 74 196 76C215 79 226 96 224 118C208 104 182 100 152 118Z"
            fill="currentColor"
          />

          {/* Calm Expression */}
          <path d="M171 114C175 112 179 112 182 114M196 114C199 112 203 112 207 114" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <circle cx="177" cy="125" r="2.6" fill="currentColor" />
          <circle cx="201" cy="125" r="2.6" fill="currentColor" />
          <path d="M182 144C186 147 192 147 196 144" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />

          {/* White Inked Arm + Hand Holding Overview Tablet */}
          <path d="M138 208L124 202" stroke="currentColor" strokeWidth="13" strokeLinecap="round" />
          <path d="M138 208L124 202" className="stroke-white dark:stroke-gray-900" strokeWidth="7.5" strokeLinecap="round" />
          <g className="role-scan-beam">
            <rect x="68" y="156" width="64" height="48" rx="8" className="fill-white dark:fill-gray-900" stroke="currentColor" strokeWidth="2.5" />
            <line x1="80" y1="174" x2="120" y2="174" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="80" y1="186" x2="110" y2="186" stroke="currentColor" strokeOpacity="0.5" strokeWidth="2.2" strokeLinecap="round" />
          </g>
          <circle cx="132" cy="192" r="7.5" className="fill-white dark:fill-gray-950" stroke="currentColor" strokeWidth="2.4" />
        </svg>
      )
  }
}

export default function RoleVisualShowcase({
  roleCode,
  isActive,
}: RoleVisualShowcaseProps) {
  return (
    <div
      className={`flex items-center justify-center w-full transition-all duration-500 ${
        isActive
          ? 'opacity-100 scale-100 translate-x-0'
          : 'opacity-40 scale-95 translate-x-4'
      }`}
    >
      <div className="transition-transform duration-500 ease-out group-hover:scale-105 group-hover:-translate-y-1.5">
        <RoleCartoonCharacter roleCode={roleCode} />
      </div>
    </div>
  )
}
