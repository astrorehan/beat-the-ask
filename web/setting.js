// Each setting uses the sleeve's own palette. Only the currently painted
// plate is requested by CSS. The offline player embeds the smaller plates.
export function setting(r, type = '') {
  const no = Number.isInteger(r.artwork) && r.artwork >= 0 && r.artwork < 8 ? r.artwork : 0;
  return `<div class="setting ${type}" data-scene="${no}" aria-hidden="true">
     <div class="backplate" style="--scene:var(--scene-${no})"></div>
   </div>`;
}
