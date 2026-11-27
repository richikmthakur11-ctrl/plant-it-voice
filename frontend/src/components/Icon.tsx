const paths = {
  leaf: 'M3 19C1 6 11 4 21 3c0 11-6 17-16 14m-2 5L16 9',
  dashboard: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  inventory: 'm3 7 9-4 9 4-9 4z M3 7v10l9 4 9-4V7 M12 11v10',
  voice: 'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0z M5 11v1a7 7 0 0 0 14 0v-1 M12 19v3 M8 22h8',
  sales: 'M5 3h14v18l-3-2-4 2-4-2-3 2z M8 8h8 M8 12h5',
  reports: 'M3 3v17h18 M8 16v-5 M13 16V6 M18 16V9',
  wallet: 'M3 7V5l14-3v5 M3 7h18v13H3z M21 11h-6v5h6',
  alert: 'm12 3 10 17H2z M12 9v4 M12 16v.3',
  calendar: 'M3 5h18v16H3z M7 3v5 M17 3v5 M3 10h18',
  arrow: 'M4 12h15m-5-5 5 5-5 5',
  search: 'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0m-2 5 6 6',
  sprout: 'M12 22v-9C5 13 3 9 3 5c6 0 9 3 9 8 0-6 3-10 10-11 0 7-4 11-10 11',
} as const
export type IconName = keyof typeof paths
export function Icon({name, size = 20}: {name: IconName; size?: number}) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>
}
