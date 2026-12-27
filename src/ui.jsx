const PATHS = {
  back: 'M15 5l-7 7 7 7', more: 'M5 12h.01M12 12h.01M19 12h.01', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14',
  x: 'M6 6l12 12M18 6L6 18', tick: 'M4 12.5l5 5L20 6.5', chev: 'M9 5l7 7-7 7',
  pause: 'M9 6v12M15 6v12', play: 'M8 5.5v13l10.5-6.5z', prev: 'M18 6l-8 6 8 6zM6 6v12', next: 'M6 6l8 6-8 6zM18 6v12',
  sound: 'M4 10v4h3.5L12 18V6L7.5 10zM15.5 9.5a3.5 3.5 0 010 5M18 7a7 7 0 010 10', mute: 'M4 10v4h3.5L12 18V6L7.5 10zM16 10l5 4.5M21 10l-5 4.5',
}
export const Icon = ({ n, className }) => <svg viewBox="0 0 24 24" className={className} aria-hidden="true"><path d={PATHS[n]} strokeWidth={n === 'more' ? 3.4 : undefined} /></svg>
export const go = (hash) => { location.hash = hash }
