// The look of the map page (plan 27, 9.3; package M2).  Empty: the rules of site/index.html (.mp-...) hold as before.
export const MAP_CSS = '';
export function mapCss() {
  if (!MAP_CSS || document.getElementById('map-css')) return;
  const st = document.createElement('style'); st.id = 'map-css'; st.textContent = MAP_CSS; document.head.appendChild(st);
}
