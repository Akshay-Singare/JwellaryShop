import cuteArtisanImg from '../../assets/cute-artisan.jpg';
import './ArtisanFooterShowcase.css';

export default function ArtisanFooterShowcase() {
  return (
    <div
      className="artisan-showcase"
      aria-label="Cute animated goldsmith creating a 24K gold necklace"
    >
      <div className="artisan-frame">
        {/* Cute Studio-Ghibli inspired anime artisan illustration */}
        <img
          src={cuteArtisanImg}
          alt="Happy cute anime jewellery artisan crafting a 24K gold necklace"
          className="artisan-img"
          loading="lazy"
        />

        {/* Real-time 4.8s animated 24K gold necklace assembling INSIDE the burgundy velvet tray */}
        <svg
          className="artisan-necklace-overlay"
          viewBox="0 0 1600 900"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="ovGoldChain" x1="590" y1="730" x2="1010" y2="730" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="#d99118" />
              <stop offset="0.3" stopColor="#ffe88a" />
              <stop offset="0.5" stopColor="#fff9d6" />
              <stop offset="0.7" stopColor="#ffe072" />
              <stop offset="1" stopColor="#d99118" />
            </linearGradient>

            <radialGradient id="ovGoldBead" cx="0.35" cy="0.3" r="0.72">
              <stop offset="0" stopColor="#fffce6" />
              <stop offset="0.4" stopColor="#ffd147" />
              <stop offset="0.82" stopColor="#c47e0e" />
              <stop offset="1" stopColor="#7a4904" />
            </radialGradient>

            <radialGradient id="ovRuby" cx="0.36" cy="0.32" r="0.7">
              <stop offset="0" stopColor="#ffb3c6" />
              <stop offset="0.45" stopColor="#e11d48" />
              <stop offset="1" stopColor="#6b071b" />
            </radialGradient>

            <radialGradient id="ovTrayAura" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#fff5b8" stopOpacity="0.82" />
              <stop offset="0.5" stopColor="#facc15" stopOpacity="0.28" />
              <stop offset="1" stopColor="#facc15" stopOpacity="0" />
            </radialGradient>

            <clipPath id="ovTrayClip">
              <polygon points="545,698 1055,698 1125,838 475,838" />
            </clipPath>
          </defs>

          {/* Soft golden shadow grounding the necklace inside the velvet tray */}
          <path
            d="M598 738 Q800 832 1002 738"
            stroke="rgba(22, 4, 9, 0.55)"
            strokeWidth="16"
            strokeLinecap="round"
            fill="none"
            className="as-chain-shadow"
          />

          {/* Completion golden radiance */}
          <ellipse cx="800" cy="774" rx="220" ry="62" fill="url(#ovTrayAura)" className="as-neck-aura" />

          {/* Step 1: 24K Gold Necklace chain draws itself between tweezer & stylus */}
          <path
            d="M596 729 Q800 822 1004 729"
            stroke="url(#ovGoldChain)"
            strokeWidth="11"
            strokeLinecap="round"
            fill="none"
            className="as-chain-draw"
          />
          <path
            d="M604 732 Q800 812 996 732"
            stroke="#fffce0"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray="6 11"
            fill="none"
            className="as-chain-draw"
          />

          {/* Step 2: 8 gleaming 24K gold beads pop into place along the arc */}
          <circle cx="628" cy="746" r="10.5" fill="url(#ovGoldBead)" className="as-bead as-b1" />
          <circle cx="668" cy="762" r="11.5" fill="url(#ovGoldBead)" className="as-bead as-b2" />
          <circle cx="712" cy="773" r="12.5" fill="url(#ovGoldBead)" className="as-bead as-b3" />
          <circle cx="756" cy="781" r="13.2" fill="url(#ovGoldBead)" className="as-bead as-b4" />
          <circle cx="844" cy="781" r="13.2" fill="url(#ovGoldBead)" className="as-bead as-b5" />
          <circle cx="888" cy="773" r="12.5" fill="url(#ovGoldBead)" className="as-bead as-b6" />
          <circle cx="932" cy="762" r="11.5" fill="url(#ovGoldBead)" className="as-bead as-b7" />
          <circle cx="972" cy="746" r="10.5" fill="url(#ovGoldBead)" className="as-bead as-b8" />

          {/* Step 3: Royal centerpiece gold & ruby teardrop pendant drops gently into place */}
          <g className="as-pendant">
            <circle cx="800" cy="784" r="20" fill="url(#ovGoldBead)" stroke="#fff7cf" strokeWidth="2.4" />
            <path
              d="M800 792 C780 806 780 826 800 832 C820 826 820 806 800 792 Z"
              fill="url(#ovGoldBead)"
              stroke="#fff7cf"
              strokeWidth="2"
            />
            <circle cx="800" cy="784" r="10.5" fill="url(#ovRuby)" />
            <circle cx="796.5" cy="780.5" r="3.2" fill="#ffe6ed" />
            {/* Tiny hanging gold drop pearl */}
            <circle cx="800" cy="836" r="4.8" fill="url(#ovGoldBead)" />
          </g>

          {/* Step 4: Metallic shine sweep clipped cleanly inside the velvet tray */}
          <g clipPath="url(#ovTrayClip)">
            <rect
              x="440"
              y="690"
              width="95"
              height="160"
              fill="rgba(255, 252, 224, 0.42)"
              transform="skewX(-22)"
              className="as-neck-shine"
            />
          </g>

          {/* Flashing 4-point star diamond glints when complete */}
          <path d="M800 742 L807 766 L831 773 L807 780 L800 804 L793 780 L769 773 L793 766 Z" fill="#fffde8" className="as-glint as-glint-main" />
          <path d="M668 738 L672 752 L686 756 L672 760 L668 774 L664 760 L650 756 L664 752 Z" fill="#fff7cc" className="as-glint as-glint-left" />
          <path d="M932 738 L936 752 L950 756 L936 760 L932 774 L928 760 L914 756 L928 752 Z" fill="#fff7cc" className="as-glint as-glint-right" />
        </svg>

        {/* Live atmospheric glow overlays aligned directly to the illustration */}
        <span className="artisan-diya-glow" aria-hidden="true" />
        <span className="artisan-lamp-glow" aria-hidden="true" />

        {/* Sunbeam golden dust motes drifting across the arched window */}
        <div className="artisan-motes" aria-hidden="true">
          <span className="as-mote m-1" />
          <span className="as-mote m-2" />
          <span className="as-mote m-3" />
          <span className="as-mote m-4" />
          <span className="as-mote m-5" />
        </div>

        {/* Tiny golden spark dots rising from necklace while setting beads */}
        <div className="artisan-sparks" aria-hidden="true">
          <span className="artisan-spark sp-a" />
          <span className="artisan-spark sp-b" />
          <span className="artisan-spark sp-c" />
          <span className="artisan-spark sp-d" />
          <span className="artisan-spark sp-e" />
        </div>

        <span className="artisan-live-chip">
          <span className="artisan-live-dot" aria-hidden="true" />
          कुशल कारागिरी
        </span>
      </div>

      <div className="artisan-caption">
        <strong>हाताने घडवलेली शुद्ध कला</strong>
        <span>पारंपरिक कौशल्याने तयार केलेले अस्सल सोने व चांदीचे दागिने</span>
      </div>
    </div>
  );
}
