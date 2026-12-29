// A tiny satellite viewer: drag to pan, buttons or +/- to zoom. No labels, so no spoilers.
(function () {
  const SOURCES = [
    { url: (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`, max: 17, credit: 'Imagery: Esri, Maxar, Earthstar Geographics, and the GIS User Community' },
    { url: (z, x, y) => `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/${z}/${y}/${x}.jpg`, max: 14, credit: 'Sentinel-2 cloudless by EOX (contains modified Copernicus Sentinel data 2016 & 2017)' },
  ];
  let source = 0;

  class SatView {
    constructor({ at, zoom = 13, min = 12, max = 16, onFail, controls = true }) {
      Object.assign(this, { at, zoom, min, max, onFail });
      this.loaded = 0; this.failed = 0; this.dead = false;
      this.el = document.createElement('div');
      this.el.className = 'sat';
      this.el.innerHTML = '<div class="sat-tiles"></div><p class="sat-wait">Fetching the satellite view…</p><div class="sat-credit"></div>';
      this.tiles = this.el.firstChild;
      this.wait = this.el.querySelector('.sat-wait');
      this.setCenter(at);
      if (controls) {
        this.el.classList.add('pan');
        const box = document.createElement('div');
        box.className = 'sat-zoom';
        const mk = (t, label, d) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('aria-label', label); b.onclick = () => this.zoomBy(d); box.append(b); return b; };
        this.zin = mk('+', 'Zoom in', 1); this.zout = mk('−', 'Zoom out', -1);
        this.el.append(box);
        this.drag();
      }
      this.ro = new ResizeObserver(() => this.draw());
      this.ro.observe(this.el);
    }
    setCenter([lat, lng]) {
      const s = Math.sin(lat * Math.PI / 180);
      this.c = [(lng + 180) / 360, 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)];
    }
    zoomBy(d) { this.zoomTo(this.zoom + d); }
    zoomTo(z) { this.zoom = Math.max(this.min, Math.min(this.max, z)); this.draw(); }
    allow(min) { this.min = min; this.draw(); }
    drag() {
      let from = null;
      this.el.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; from = [e.clientX, e.clientY, ...this.c]; this.el.setPointerCapture(e.pointerId); });
      this.el.addEventListener('pointermove', e => {
        if (!from) return;
        const w = 256 * 2 ** this.zoom;
        this.c = [from[2] - (e.clientX - from[0]) / w, from[3] - (e.clientY - from[1]) / w];
        this.draw();
      });
      const end = () => { from = null; };
      this.el.addEventListener('pointerup', end); this.el.addEventListener('pointercancel', end);
    }
    draw() {
      if (this.dead) return;
      const W = this.el.clientWidth, H = this.el.clientHeight;
      if (!W || !H) return;
      if (this.zin) { this.zin.disabled = this.zoom >= this.max; this.zout.disabled = this.zoom <= this.min; }
      const S = SOURCES[source];
      // Sharper tiles on high-density screens, capped at what the source offers.
      const z = Math.min(this.zoom + (devicePixelRatio > 1.3 ? 1 : 0), S.max), size = 256 * 2 ** (this.zoom - z), n = 2 ** z;
      const left = this.c[0] * n * size - W / 2, top = this.c[1] * n * size - H / 2;
      const want = new Set();
      for (let y = Math.floor(top / size); y * size < top + H; y++) for (let x = Math.floor(left / size); x * size < left + W; x++) {
        if (y < 0 || y >= n) continue;
        const k = `${source}/${z}/${x}/${y}`;
        want.add(k);
        let img = this.tiles.querySelector(`[data-k="${k}"]`);
        if (!img) {
          img = new Image();
          img.alt = ''; img.draggable = false; img.dataset.k = k;
          img.onload = () => { img.classList.add('on'); this.loaded++; this.wait.hidden = true; };
          img.onerror = () => { img.remove(); this.miss(k); };
          img.src = S.url(z, ((x % n) + n) % n, y);
          this.tiles.append(img);
        }
        img.style.cssText = `width:${size + 0.5}px;height:${size + 0.5}px;transform:translate(${x * size - left}px,${y * size - top}px)`;
      }
      this.tiles.querySelectorAll('img').forEach(i => { if (!want.has(i.dataset.k)) i.remove(); });
      this.el.querySelector('.sat-credit').textContent = S.credit;
    }
    miss(k) {
      if (this.dead || +k.split('/')[0] !== source || this.loaded || ++this.failed < 3) return;
      this.failed = 0;
      if (source < SOURCES.length - 1) { source++; this.draw(); return; }
      source = 0;                       // start over with the main source next time
      this.wait.textContent = 'The satellite view can’t be reached. Check your connection.';
      this.destroy();
      if (this.onFail) this.onFail();
    }
    destroy() { this.dead = true; this.ro.disconnect(); }
  }
  window.SatView = SatView;
})();
