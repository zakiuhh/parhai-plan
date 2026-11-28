export function ChaiCupDoodle({ className = '' }) {
  return (
    <svg className={`doodle doodle--chai ${className}`.trim()} viewBox="0 0 96 88" fill="none" aria-hidden="true">
      <path className="doodle__steam" d="M35 21c-7-7 6-9 0-17M49 20c-7-7 6-9 0-17M63 21c-7-7 6-9 0-17" />
      <path d="M18 32h49v25a14 14 0 0 1-14 14H32a14 14 0 0 1-14-14V32Z" />
      <path d="M67 39h8a10 10 0 0 1 0 20h-9M13 75h64" />
      <path className="doodle__accent" d="M23 39h39v18a9 9 0 0 1-9 9H32a9 9 0 0 1-9-9V39Z" />
    </svg>
  )
}

export function BooksDoodle({ className = '' }) {
  return (
    <svg className={`doodle ${className}`.trim()} viewBox="0 0 96 88" fill="none" aria-hidden="true">
      <path d="m20 19 51-8 3 18-51 8-3-18ZM17 42l55-3 1 18-55 3-1-18ZM21 66l52-7 3 17-52 7-3-17Z" />
      <path className="doodle__accent" d="m28 23 35-5 1 7-35 5-1-7Z" />
      <path d="m26 47 22-1M29 70l26-4" />
    </svg>
  )
}

export function AlarmClockDoodle({ className = '' }) {
  return (
    <svg className={`doodle ${className}`.trim()} viewBox="0 0 96 88" fill="none" aria-hidden="true">
      <path d="m28 21-8-9M68 21l8-9M48 19a29 29 0 1 0 0 58 29 29 0 0 0 0-58ZM30 78l-7 7M66 78l7 7" />
      <path d="M48 34v17l12 7" />
      <circle className="doodle__accent" cx="48" cy="48" r="4" />
      <path d="M39 18h18M48 18v-5" />
    </svg>
  )
}

export function PencilDoodle({ className = '' }) {
  return (
    <svg className={`doodle ${className}`.trim()} viewBox="0 0 96 88" fill="none" aria-hidden="true">
      <path d="m19 63 7 14 14-5 37-42a10 10 0 0 0-15-13L25 58l-6 5Z" />
      <path className="doodle__accent" d="m25 58 15 14-14 5-7-14 6-5Z" />
      <path d="m55 25 15 13M26 58l14 14M15 81l12-4" />
    </svg>
  )
}
