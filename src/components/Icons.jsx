function IconFrame({ children, className = '' }) {
  return (
    <svg
      className={`icon ${className}`.trim()}
      viewBox="0 0 48 48"
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      stroke="currentColor"
      strokeWidth={3.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  )
}

export function BellIcon({ className = '' }) {
  return (
    <IconFrame className={className}>
      <path d="M12 34h24l-3.5-4.5V20a8.5 8.5 0 0 0-17 0v9.5L12 34Z" fill="#E9C46A" />
      <path d="M12 34h24l-3.5-4.5V20a8.5 8.5 0 0 0-17 0v9.5L12 34Z" />
      <path d="M20 39c1.5 4 6.5 4 8 0" />
      <path d="M8 19c.7-3 2.3-5.5 4.6-7.2M40 19c-.7-3-2.3-5.5-4.6-7.2" stroke="#E76F51" />
    </IconFrame>
  )
}

export function StarIcon({ className = '' }) {
  return (
    <IconFrame className={className}>
      <path d="M24 6 L29 18 L42 19 L32 28 L35 41 L24 34 L13 41 L16 28 L6 19 L19 18 Z" fill="#E9C46A" />
      <circle cx="20" cy="22" r="1.3" fill="#2A2A2A" />
      <circle cx="28" cy="22" r="1.3" fill="#2A2A2A" />
    </IconFrame>
  )
}

export function TeaIcon({ className = '' }) {
  return (
    <IconFrame className={className}>
      <path d="M12 18 L36 18 L34 36 C34 40 30 42 24 42 C18 42 14 40 14 36 Z" fill="#FAEDCD" />
      <path d="M36 22 C42 22 42 32 36 32" stroke="currentColor" fill="none" />
      <path d="M20 14 C18 11 22 9 20 6 M28 14 C26 11 30 9 28 6" stroke="#2A9D8F" strokeWidth={3} fill="none" />
    </IconFrame>
  )
}

export function SunIcon({ className = '' }) {
  return (
    <IconFrame className={className}>
      <circle cx="24" cy="24" r="9.6" fill="#E9C46A" />
      <path d="M24 4.8 L24 10.56" stroke="currentColor" />
      <path d="M24 37.44 L24 43.2" stroke="currentColor" />
      <path d="M4.8 24 L10.56 24" stroke="currentColor" />
      <path d="M37.44 24 L43.2 24" stroke="currentColor" />
      <path d="M10.56 10.56 L14.4 14.4" stroke="currentColor" />
      <path d="M33.6 33.6 L37.44 37.44" stroke="currentColor" />
      <path d="M10.56 37.44 L14.4 33.6" stroke="currentColor" />
      <path d="M33.6 14.4 L37.44 10.56" stroke="currentColor" />
    </IconFrame>
  )
}

export function MoonIcon({ className = '' }) {
  return (
    <IconFrame className={className}>
      <path d="M32 6 C 22 8 14 16 14 26 C 14 36 22 42 32 42 C 24 40 20 32 22 24 C 24 16 28 10 32 6 Z" fill="#E9C46A" />
      <circle cx="36" cy="14" r="1.5" fill="#2A2A2A" />
      <circle cx="40" cy="22" r="1.5" fill="#2A2A2A" />
    </IconFrame>
  )
}

export function ArrowUpRightIcon({ className = '' }) {
  return (
    <IconFrame className={className}>
      <path d="M10.56 37.44 L26.83 21.17" stroke="currentColor" strokeWidth={4} fill="none" />
      <path d="M36.73 11.27 L33.19 27.54 L20.46 14.81 Z" fill="#E76F51" />
    </IconFrame>
  )
}
