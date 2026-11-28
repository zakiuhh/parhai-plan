export function GrainOverlay() {
  return (
    <svg className="svg-definitions" aria-hidden="true" focusable="false">
      <filter id="ink-wobble" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="1" seed="8" result="noise" />
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.1" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  )
}
