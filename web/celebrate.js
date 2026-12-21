// Foil over the edges of the stage only. One short fall, no loops. Match
// the record's artwork and stop completely for reduced-motion preferences.
const colors = ['#ffd271', '#eca447', '#fff5cc', '#a8f0dc', 'var(--tint, #f4a6bd)', '#c8b4ff'];
export function celebrate(n = 24) {
  return `<div class="foil-rain" aria-hidden="true">${Array.from({ length: n }, (_, i) => {
    const side = i % 2;
    const pos = 1 + ((i * 17) % 29);
    const shape = i % 6 === 1 ? 'star' : i % 4 === 3 ? 'strip' : 'chip';
    return `<i class="foil-${shape}" style="--x:${side ? 100 - pos : pos}%;--wait:${(i * 113) % 465}ms;--life:${1350 + ((i * 829) % 1128)}ms;--travel:${(side ? -1 : 1) * (10 + ((i * 79) % 108))}px;--spin:${(side ? -1 : 1) * (150 + (((i + 2) * 37) % 411))}deg;--foil:${colors[(i * 7 + Math.floor(i / 6)) % colors.length]}"></i>`;
  }).join('')}</div>`;
}
export function medal(points) {
  return `<div class="take-medal" role="img" aria-label="${points} out of 64 points">
   <span aria-hidden="true"><b>${points}</b><small> / 64</small></span>
  </div>`;
}
