// The pickup turns about a bearing above the outer groove. A point on the
// blue-black headshell travels from 43% to 20% of the diameter as the track plays.
export function pickup(key) {
  const tube = key + '-tube';
  const brass = key + '-brass';
  const steel = key + '-steel';
  const graphite = key + '-graphite';
  const stops = (colors) =>
    colors.map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c}"/>`).join('');
  return `<svg class="pickup" aria-hidden="true" viewBox="0 0 1000 1000" overflow="visible">
    <defs>
      <linearGradient id="${tube}">${stops(['#151525', '#606475', '#f7f5e8', '#efe6d5', '#a9a8b0', '#373447', '#54586a', '#c4c1be'])}</linearGradient>
      <linearGradient id="${steel}" x2="90%" y2="72%">${stops(['#5d5b6b', '#ebe2d2', '#b3b4ba', '#fbf8f4', '#a5a5b3', '#63606d', '#353445', '#a8a9b8'])}</linearGradient>
      <linearGradient id="${brass}" x1="10%" y1="10%" x2="92%" y2="14%">${stops(['#96511c', '#ffcb4b', '#ffe5a7', '#ffbb34', '#cb701e', '#ffbd4e'])}</linearGradient>
      <linearGradient id="${graphite}" x1="20%" x2="100%" y2="85%">${stops(['#6a6975', '#313244', '#151423', '#252434', '#07080d'])}</linearGradient>
    </defs>
    <g transform="translate(934 116)" stroke="#0a0911">
      <circle r="82" fill="#080911" stroke-width="6"/>
      <circle r="78" fill="url(#${steel})" stroke-width="3"/>
      <circle r="70" fill="url(#${graphite})" stroke-width="2"/>
      <circle r="64" stroke="#dcd6dd" fill="none" stroke-width="4" stroke-dasharray="1.7 6.68"/>
      <rect x="-15" y="-105" width="30" height="548" rx="7" fill="url(#${tube})" stroke-width="3"/>
      <rect x="-35" y="-112" width="70" height="52" rx="6" fill="url(#${tube})" stroke-width="4"/>
      <path d="M-32 -101h64m-64 7h64m-64 7h64" stroke-width="3" opacity=".74"/>
      <path d="M-16 73h32v52h-32z" fill="url(#${graphite})" stroke-width="2"/>
      <rect x="-19" y="70" width="38" height="11" rx="2" fill="url(#${brass})"/>
      <circle r="53" fill="url(#${steel})" stroke-width="4"/>
      <circle r="41" fill="url(#${graphite})" stroke-width="3"/>
      <circle r="27" fill="url(#${steel})" stroke-width="2"/>
      <path d="M-13 12l26 -24" stroke-width="5" stroke-linecap="round"/>
      <path d="M0 415Q0 451 -14 477L-37 525" stroke="#070710" stroke-width="33" fill="none"/>
      <path d="M0 415Q0 451 -14 477L-37 525" stroke="url(#${steel})" stroke-width="27" fill="none"/>
      <path d="M-6 415Q-6 451 -20 477L-43 525" stroke="#fffef5" stroke-width="5" fill="none"/>
      <rect x="-17" y="395" width="34" height="28" rx="4" fill="url(#${tube})" stroke-width="3"/>
      <g transform="translate(-33 515) rotate(26)">
        <path d="M-18 13v-23h36v23" fill="url(#${brass})" stroke-width="3"/>
        <rect x="-24" y="5" width="48" height="102" rx="8" fill="url(#${graphite})" stroke-width="4"/>
        <path d="M22 32l18 -7h43v10h-37l-24 12z" fill="url(#${steel})" stroke-width="3"/>
        <path d="M-17 19v53m7 -53v40M11 19v44" stroke="#ede5da" opacity=".35" stroke-width="3"/>
        <rect x="-27" y="69" width="54" height="40" rx="6" fill="url(#${brass})" stroke-width="4"/>
        <circle cy="89" r="7" fill="#fff8d8" stroke="#ad6e2f" stroke-width="2"/>
      </g>
    </g>
  </svg>`;
}

export function followGroove(el, fraction) {
  if (!el) return;
  const angle = 22 * Math.min(1, Math.max(0, fraction));
  el.style.setProperty('--tracking', angle.toFixed(2) + 'deg');
}
