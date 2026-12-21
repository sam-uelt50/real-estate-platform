import type { PropertyType } from '../services/properties'

interface PropertyArtworkProps {
  propertyName: string
  propertyType: PropertyType
  propertySlug?: string
  ariaLabel?: string
  className?: string
  ariaHidden?: boolean
}

const illustrationCaptions: Record<string, string> = {
  'bole-skyline-apartment': 'Bole · City views',
  'old-airport-garden-townhouse': 'Old Airport · Compound living',
  'kazanchis-penthouse': 'Kazanchis · City skyline',
  'entoto-ridge-villa': 'Yeka hills · Hillside setting',
}

export function PropertyArtwork({
  propertyName,
  propertyType,
  propertySlug,
  ariaLabel,
  className,
  ariaHidden = false,
}: PropertyArtworkProps) {
  const typeClass = propertyType.toLowerCase().replace(/[^a-z0-9-]+/g, '-')
  const illustrationCaption = propertySlug ? illustrationCaptions[propertySlug] : undefined

  return (
    <div
      role="img"
      aria-label={ariaLabel ?? `${propertyName}: ${illustrationCaption ? 'architectural illustration' : 'architectural placeholder'}; property photography not supplied`}
      aria-hidden={ariaHidden}
      className={`property-artwork property-artwork--${typeClass}${className ? ` ${className}` : ''}`}
    >
      {illustrationCaption ? (
        <svg className={`property-artwork__scene property-artwork__scene--${propertySlug}`} viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id={`${propertySlug}-sky`} x1="0" y1="0" x2="0.8" y2="1">
              <stop offset="0" stopColor="var(--agency-color-paper)" />
              <stop offset="1" stopColor="var(--agency-color-hero-wall-light)" />
            </linearGradient>
            <linearGradient id={`${propertySlug}-glass`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="var(--agency-color-hero-glass-highlight)" />
              <stop offset="1" stopColor="var(--agency-color-hero-metal)" />
            </linearGradient>
            <linearGradient id={`${propertySlug}-water`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--agency-color-hero-glass)" />
              <stop offset="1" stopColor="var(--agency-color-hero-metal)" />
            </linearGradient>
          </defs>
          <rect width="1200" height="800" fill={`url(#${propertySlug}-sky)`} />
          <circle className="property-artwork__sun" cx="930" cy="155" r="75" fill="var(--agency-color-accent-pale)" />
          {propertySlug === 'bole-skyline-apartment' && (
            <g className="property-artwork__layers">
              <path d="M0 490h90V382h94v108h62V340h115v150h75V397h83v93h80V315h113v175h66V374h92v116h80V340h91v150h59V410h97v276H0Z" fill="var(--agency-color-hero-roof)" opacity=".34" />
              <path d="M0 530h1200v270H0Z" fill="var(--agency-color-hero-landscape)" />
              <g fill="var(--agency-color-hero-base)" opacity=".72">
                <path d="M65 560h92V438H65zm790 18h116V430H855zm145-9h121V455h-121z" />
                <path d="M0 680q250-38 500 0t500 0 200 0v120H0Z" />
              </g>
              <path d="M0 735q170-24 340 0t340 0 340 0 180 0" fill="none" stroke="var(--agency-color-paper)" strokeWidth="5" opacity=".34" />
              <g className="property-artwork__building">
                <path d="M215 260h605v340H215z" fill="var(--agency-color-hero-wall)" />
                <path d="M215 260h605v32H215z" fill="var(--agency-color-hero-roof)" />
                <path d="M195 335h650v22H195zM195 428h650v22H195zM195 521h650v22H195z" fill="var(--agency-color-hero-base)" />
                <path d="M248 300h540v292H248z" fill={`url(#${propertySlug}-glass)`} opacity=".7" />
                <path d="M335 300v292m98-292v292m98-292v292m98-292v292m98-292v292" stroke="var(--agency-color-paper)" strokeWidth="10" opacity=".9" />
                <path d="M212 358h610m-610 93h610m-610 93h610" stroke="var(--agency-color-frame)" strokeWidth="5" opacity=".65" />
                <path d="M248 344h540m-540 94h540m-540 94h540" stroke="var(--agency-color-paper)" strokeWidth="8" opacity=".92" />
              </g>
              <path d="M88 574h120l-16 30H103z" fill="var(--agency-color-frame)" />
              <path d="M151 493v80m0-80 38 76" stroke="var(--agency-color-paper)" strokeWidth="5" />
            </g>
          )}
          {propertySlug === 'old-airport-garden-townhouse' && (
            <g className="property-artwork__layers">
              <path d="M0 544 120 465l105 64 131-115 127 92 137-139 138 133 119-93 149 98 174-133v300H0Z" fill="var(--agency-color-hero-landscape)" opacity=".34" />
              <path d="M0 650h1200v150H0Z" fill="var(--agency-color-hero-base)" />
              <path d="M0 715q300-30 600 0t600 0" fill="none" stroke="var(--agency-color-paper)" strokeWidth="8" opacity=".8" />
              <g className="property-artwork__building">
                <path d="m160 407 123-103 124 103v250H160z" fill="var(--agency-color-hero-wall)" />
                <path d="m144 410 139-119 142 119-14 19-128-106-124 106Z" fill="var(--agency-color-hero-roof)" />
                <path d="m409 407 123-103 124 103v250H409z" fill="var(--agency-color-hero-wall-light)" />
                <path d="m392 410 140-119 142 119-14 19-128-106-124 106Z" fill="var(--agency-color-hero-wood)" />
                <path d="m658 407 123-103 124 103v250H658z" fill="var(--agency-color-hero-wall)" />
                <path d="m642 410 139-119 142 119-14 19-127-106-124 106Z" fill="var(--agency-color-hero-roof)" />
                <path d="M202 445h66v76h-66zm152 0h-66v76h66zm97 0h66v76h-66zm152 0h-66v76h66zm97 0h66v76h-66zm152 0h-66v76h66z" fill={`url(#${propertySlug}-glass)`} stroke="var(--agency-color-paper)" strokeWidth="8" />
                <path d="M283 565v92m267-92v92m267-92v92" stroke="var(--agency-color-hero-wood)" strokeWidth="54" />
              </g>
              <g className="property-artwork__tree" fill="var(--agency-color-hero-landscape)">
                <path d="M97 657h34V420H97z" />
                <circle cx="113" cy="374" r="100" /><circle cx="65" cy="420" r="65" /><circle cx="165" cy="424" r="70" />
                <path d="M1030 657h30V445h-30z" />
                <circle cx="1045" cy="401" r="80" /><circle cx="1003" cy="430" r="50" /><circle cx="1093" cy="437" r="48" />
              </g>
            </g>
          )}
          {propertySlug === 'kazanchis-penthouse' && (
            <g className="property-artwork__layers">
              <g fill="var(--agency-color-hero-roof)" opacity=".5">
                <path d="M0 486h105V365h82v121h65V322h113v164h76V394h90v92h75V291h111v195h62V368h99v118h62V333h94v153h54V416h86v270H0Z" />
                <path d="M0 446h90v-8h-90zm197 0h48v-8h-48zm338 0h65v-8h-65zm353 0h62v-8h-62z" />
              </g>
              <path d="M0 672h1200v128H0Z" fill="var(--agency-color-hero-base)" />
              <g className="property-artwork__building">
                <path d="M170 348h680v324H170z" fill="var(--agency-color-hero-wood)" />
                <path d="M170 348h680v30H170z" fill="var(--agency-color-frame)" />
                <path d="M210 402h600v178H210z" fill={`url(#${propertySlug}-glass)`} />
                <path d="M310 402v178m100-178v178m100-178v178m100-178v178m100-178v178" stroke="var(--agency-color-paper)" strokeWidth="12" opacity=".86" />
                <path d="M198 592h624v25H198zm-28 68h680v18H170z" fill="var(--agency-color-hero-roof)" />
                <path d="M246 378v-81h50v81m472 0v-94h54v94" fill="var(--agency-color-hero-wood)" />
                <path d="M266 299v-45m480 29v-55" stroke="var(--agency-color-frame)" strokeWidth="12" />
              </g>
              <path d="M90 672h1020l-30 22H120z" fill="var(--agency-color-accent-dark)" opacity=".76" />
              <path d="M260 718h690" stroke="var(--agency-color-paper)" strokeWidth="5" opacity=".65" />
            </g>
          )}
          {propertySlug === 'entoto-ridge-villa' && (
            <g className="property-artwork__layers">
              <path d="M0 493q180-225 390-90t400-16q193-151 410 38v375H0Z" fill="var(--agency-color-hero-landscape)" opacity=".48" />
              <path d="M0 570q194-164 378-43t404-12q202-150 418-3v288H0Z" fill="var(--agency-color-hero-roof)" opacity=".54" />
              <path d="M0 678h1200v122H0Z" fill="var(--agency-color-hero-landscape)" />
              <g className="property-artwork__building">
                <path d="m248 474 346-198 361 198v222H248z" fill="var(--agency-color-hero-wall)" />
                <path d="m218 479 376-223 391 223-16 24-375-210-360 210Z" fill="var(--agency-color-hero-roof)" />
                <path d="M300 508h535v128H300z" fill={`url(#${propertySlug}-glass)`} />
                <path d="M424 508v128m132-128v128m132-128v128" stroke="var(--agency-color-paper)" strokeWidth="12" />
                <path d="M270 641h638v25H270z" fill="var(--agency-color-hero-base)" />
                <path d="M212 697h735l-34 25H247z" fill="var(--agency-color-hero-wood)" />
              </g>
              <g className="property-artwork__tree" fill="var(--agency-color-hero-landscape)">
                <path d="M106 695h18V450h-18zM1020 694h18V420h-18z" />
                <path d="m115 351 68 142H47zm913 12 70 144H958z" />
                <path d="m96 405 20-40 20 40zM1009 454l20-40 20 40z" />
              </g>
              <path d="M0 732q190-35 380 0t380 0 440 0" fill="none" stroke="var(--agency-color-accent-pale)" strokeWidth="4" opacity=".5" />
            </g>
          )}
        </svg>
      ) : (
        <>
          <span className="property-artwork__glow" aria-hidden="true" />
          <div className="property-artwork__architecture" aria-hidden="true">
            <span className="property-artwork__wing" />
            <span className="property-artwork__tower" />
            <span className="property-artwork__horizon" />
          </div>
        </>
      )}
      {illustrationCaption && <span className="property-artwork__label">Illustration</span>}
      <div className="property-artwork__caption" aria-hidden="true">
        <span>{illustrationCaption ?? `Architectural study · ${propertyType}`}</span>
        <span>{illustrationCaption ? 'Original vector artwork' : 'Photography forthcoming'}</span>
      </div>
    </div>
  )
}
