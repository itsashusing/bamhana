const $ = (id) => document.getElementById(id);
const ARC = 235.6, CIRC = 314.2, MAX_KMH = 110;

/** Speed gauge, mode / surface chips, places found, the toast at the top, and button labels. */
export function createHud() {
  const el = {
    spd: $('spd'), arc: $('arc'), surf: $('surf'), cnt: $('cnt'), bar: $('cntBar'), mode: $('modeChip'),
    toast: $('toast'), tsub: $('tsub'), tname: $('tname'), ride: $('rideBtn'), tride: $('te'),
  };
  let toastLeft = 0, lastKmh = -1, lastSurf = '', lastCnt = '';
  return {
    update(dt, player, found, total) {
      const kmh = Math.round(Math.abs(player.body.v) * 3.6);
      if (kmh !== lastKmh) {
        lastKmh = kmh;
        el.spd.textContent = kmh;
        el.arc.style.strokeDasharray = `${(Math.min(kmh, MAX_KMH) / MAX_KMH) * ARC} ${CIRC}`;
      }
      const surf = player.body.onRoad ? 'Sadak' : 'Khet / kachcha';
      if (surf !== lastSurf) el.surf.textContent = lastSurf = surf;
      const cnt = `${found}/${total}`;
      if (cnt !== lastCnt) { el.cnt.textContent = lastCnt = cnt; el.bar.style.width = `${total ? (found / total) * 100 : 0}%`; }
      if (toastLeft > 0 && (toastLeft -= dt) <= 0) el.toast.classList.remove('on');
    },
    toast(sub, name, secs = 3) {
      el.tsub.textContent = sub;
      el.tname.textContent = name;
      el.toast.classList.add('on');
      toastLeft = secs;
    },
    setMode(mode) {
      const label = mode === 'bike' ? 'Bike se utro' : 'Bike pe baitho';
      el.ride.querySelector('.lbl').textContent = label;
      el.ride.setAttribute('aria-label', `${label} (E)`);
      el.tride.textContent = mode === 'bike' ? 'Utro' : 'Baitho';
      el.mode.textContent = mode === 'bike' ? 'Bike pe' : 'Paidal';
    },
  };
}
