# MapLibre map with a custom icon and site-matched colors

Instructions for an AI agent adding a styled map to a website. The result is a free, no-API-key vector map that's recolored to match the site's design, with the site's own icon as the marker.

**Stack:** [MapLibre GL JS](https://maplibre.org) (open-source map library) + [OpenFreeMap](https://openfreemap.org) (free vector tiles and styles, no key, no signup).

A working reference implementation is in `contact-maplibre.html` next to this file.

---

## Why this stack (don't substitute without reason)

| Option | Problem |
|---|---|
| Google Maps `<iframe>` embed | No custom icon, no custom colors. |
| Google Maps JS API | Needs an API key with billing enabled. |
| Leaflet + raster tiles + CSS `filter` | Tints the whole picture, so it looks muddy. Can't color roads, water and labels separately. |
| CARTO basemaps | Now return "API KEY REQUIRED" tiles. |
| OpenStreetMap tile servers | Block requests without a Referer, including `file://` pages. The usage policy also forbids heavy production use. |
| **MapLibre + OpenFreeMap** | Free and keyless. Vector, so it's crisp at every zoom. Every layer's color is settable. ✅ |

---

## Step 1: Gather inputs

Before writing code, collect these:

1. **Address → coordinates.** Geocode with Nominatim (send a generic User-Agent, one request):
   ```bash
   curl -s -A "map-setup" "https://nominatim.openstreetmap.org/search?format=json&limit=1&q=ADDRESS+URL+ENCODED"
   ```
   Use `lat` and `lon` from the result. **MapLibre takes `[lng, lat]`**, the reverse of Google and Leaflet.

2. **The site's palette.** Read the site's CSS, looking for `:root` custom properties, Tailwind config, theme files, or the most-used colors on header, background, buttons and text. Identify:
   - page background
   - card/surface color
   - darkest brand color (headers/text)
   - primary accent (buttons/links)
   - a soft secondary accent
   - muted text color

   Also note whether the site is **light or dark** themed.

3. **The icon.** Find the logo, favicon or icon the user wants (SVG preferred; PNG at 2× size is fine). Open it and note:
   - its shape: a **round or square badge** vs. a **pin/teardrop with a point at the bottom**
   - its aspect ratio (for sizing)

---

## Step 2: Pick a base style

OpenFreeMap styles: `https://tiles.openfreemap.org/styles/<name>`

| Site look | Base style | Why |
|---|---|---|
| Most sites, any brand color | `positron` | Minimal and light, with few layers. Easiest to recolor fully. **Default choice.** |
| Dark-themed site | `positron`, recolored dark | Recoloring positron dark gives cleaner results than starting from a busy style. |
| Wants a detailed, colorful map (POIs, shops) | `liberty` or `bright` | Many more layers to recolor. Use only if the user wants detail. |

**Always list the style's layers before writing recolor code.** Layer ids differ between styles and can change over time:

```bash
curl -s https://tiles.openfreemap.org/styles/positron | python3 -c "
import json,sys
for l in json.load(sys.stdin)['layers']:
    print(l['type'], l['id'], list(l.get('paint',{}).keys()))"
```

Known `positron` layer ids (as of Nov 2026):

- `background`
- fills: `park`, `water`, `landuse_residential`, `landcover_wood`, `building`, `aeroway-area`
- lines: `waterway`, `highway_minor`, `highway_major_*`, `highway_motorway_*` (`*_casing` variants are road outlines), `railway*`, `boundary_*`
- symbols: anything with a `text-color` paint property

---

## Step 3: Derive the map palette from the site palette

Map colors should be **quieter than the page**. The map is a background element, and the marker must stand out. Rules:

- **land** = the site's page background, or slightly lighter.
- **roads:** minor roads = white (light themes) or a slightly lighter shade than land (dark themes). Major roads = a pale tint of the accent color. Highways = the soft accent at full strength.
- **road casings** (outlines) = a darker mid tone between land and accent.
- **water** = a desaturated blue pushed toward the site's hue, so it still reads as water. Don't make water brand-colored.
- **parks** = a desaturated green pushed toward the site's hue.
- **buildings** = a step darker than land, with an outline a step darker again.
- **labels** = the site's darkest text color. Road and water labels use the muted text color.
- **label halo** = the card/surface color (light) or the land color (dark).
- **Contrast check:** labels must stay readable on land. The marker must contrast with land; if the icon is dark and the map is dark, give the icon a light ring or shadow.

### Example palettes

Coffee / warm (the reference build):
```js
const theme = {
  land:'#f3e9dc', residential:'#efe2d1', park:'#dfd6b8', water:'#b9cfd4',
  building:'#e4d3be', buildingOutline:'#d6c0a6',
  roadMinor:'#ffffff', roadMajor:'#e8cfae', roadCasing:'#d4b693', highway:'#c8a27c',
  rail:'#cdb9a3', boundary:'#b49a82',
  label:'#3b2a20', labelSoft:'#7a6555', halo:'#fffaf3'
};
```

Dark / tech:
```js
const theme = {
  land:'#14171c', residential:'#181c22', park:'#17221d', water:'#0f2230',
  building:'#1d222a', buildingOutline:'#262c36',
  roadMinor:'#232a33', roadMajor:'#2e3846', roadCasing:'#1a1f26', highway:'#3b82f6',
  rail:'#2a313b', boundary:'#3a4250',
  label:'#e5e7eb', labelSoft:'#8b95a5', halo:'#14171c'
};
```

Clean corporate blue:
```js
const theme = {
  land:'#f5f7fa', residential:'#eef2f7', park:'#dfeee4', water:'#c7dcef',
  building:'#e6ebf2', buildingOutline:'#d5dde8',
  roadMinor:'#ffffff', roadMajor:'#dbe6f5', roadCasing:'#c3d1e4', highway:'#9db8dc',
  rail:'#cfd8e3', boundary:'#a9b6c7',
  label:'#1f3a5f', labelSoft:'#5b6b80', halo:'#ffffff'
};
```

---

## Step 4: Code

### Include MapLibre (pin the version)

```html
<link rel="stylesheet" href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css">
<script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>
```

If the site uses npm/bundling: `npm i maplibre-gl@4`, then `import maplibregl from 'maplibre-gl'; import 'maplibre-gl/dist/maplibre-gl.css';`.

### Container

The map container **must have an explicit height**, or it renders 0px tall.

```html
<div class="map-wrap"><div id="map" role="region" aria-label="Map of ADDRESS"></div></div>
```

```css
.map-wrap { width:100%; max-width:500px; aspect-ratio:5/6; border-radius:8px; overflow:hidden; }
#map { width:100%; height:100%; }
```

### Map, recolor, marker

```html
<script>
  const place = [LNG, LAT];                 // [longitude, latitude]
  const theme = { /* palette from Step 3 */ };

  const map = new maplibregl.Map({
    container: 'map',
    style: 'https://tiles.openfreemap.org/styles/positron',
    center: place,
    zoom: 16,
    attributionControl: { compact: true }   // attribution is required; don't remove it
  });

  map.scrollZoom.disable();                 // don't hijack page scroll
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

  const paint = (id, prop, val) => { if (map.getLayer(id)) map.setPaintProperty(id, prop, val); };

  // 'style.load' (not 'load') so colors apply before tiles finish -> no flash of default colors
  map.on('style.load', () => {
    paint('background', 'background-color', theme.land);
    paint('landuse_residential', 'fill-color', theme.residential);
    paint('park', 'fill-color', theme.park);
    paint('landcover_wood', 'fill-color', theme.park);
    paint('water', 'fill-color', theme.water);
    paint('waterway', 'line-color', theme.water);
    paint('building', 'fill-color', theme.building);
    paint('building', 'fill-outline-color', theme.buildingOutline);
    paint('aeroway-area', 'fill-color', theme.residential);

    for (const layer of map.getStyle().layers) {
      const id = layer.id;
      if (layer.type === 'line') {
        if (id.includes('casing'))        paint(id, 'line-color', theme.roadCasing);
        else if (id.includes('motorway')) paint(id, 'line-color', theme.highway);
        else if (id.includes('major'))    paint(id, 'line-color', theme.roadMajor);
        else if (/minor|path|pier/.test(id)) paint(id, 'line-color', theme.roadMinor);
        else if (id.includes('railway'))  paint(id, 'line-color', theme.rail);
        else if (id.includes('boundary')) paint(id, 'line-color', theme.boundary);
      }
      if (layer.type === 'symbol' && layer.paint && 'text-color' in layer.paint) {
        const soft = /highway|water/.test(id);
        paint(id, 'text-color', soft ? theme.labelSoft : theme.label);
        paint(id, 'text-halo-color', theme.halo);
      }
    }
  });

  // Custom icon marker
  const el = document.createElement('img');
  el.src = 'assets/ICON.svg';
  el.alt = 'BUSINESS NAME';
  el.className = 'map-icon';

  new maplibregl.Marker({ element: el, anchor: 'center' })   // see "Icon anchor" below
    .setLngLat(place)
    .setPopup(new maplibregl.Popup({ offset: 26 }).setHTML(
      '<strong>BUSINESS NAME</strong><br>STREET<br>CITY, ST ZIP<br>' +
      '<a href="https://www.google.com/maps/dir/?api=1&destination=ADDRESS+URL+ENCODED" target="_blank" rel="noopener">Get directions</a>'))
    .addTo(map);

  // Keep sized + centered when the container changes (responsive columns, tabs, accordions)
  new ResizeObserver(() => { map.resize(); map.setCenter(place); })
    .observe(document.getElementById('map'));
</script>
```

### Icon sizing and anchor

```css
.map-icon { width:44px; height:44px; cursor:pointer; filter: drop-shadow(0 2px 4px rgba(0,0,0,.35)); }
```

| Icon shape | `anchor` | Popup `offset` |
|---|---|---|
| Round or square badge | `'center'` | about half the height + 4 (e.g. `26` for 44px) |
| Pin / teardrop (point at bottom) | `'bottom'` | about the full height (e.g. `44`) |

- Size: 36–48px is right for most sites. For non-square icons, set width and height to the icon's ratio.
- On a dark map with a dark icon, add a light ring, e.g. `outline: 3px solid #fff; border-radius: 50%;` for round icons.

### Restyle the controls and popup to match the site

```css
.maplibregl-map { font: inherit; }
.maplibregl-ctrl-group { background: SURFACE; border: 1px solid BORDER; }
.maplibregl-ctrl-group button:hover { background: PAGE_BG !important; }
.maplibregl-popup-content { background: SURFACE; color: TEXT; border: 1px solid ACCENT_SOFT; border-radius: 8px; padding: 12px 16px; }
.maplibregl-popup-anchor-bottom .maplibregl-popup-tip { border-top-color: SURFACE; }
.maplibregl-popup-anchor-top .maplibregl-popup-tip   { border-bottom-color: SURFACE; }
.maplibregl-ctrl-attrib { background: rgba(255,255,255,.85) !important; color: MUTED; }
.maplibregl-ctrl-attrib a { color: ACCENT; }
```

For dark sites, also invert the zoom-button icons: `.maplibregl-ctrl-group button .maplibregl-ctrl-icon { filter: invert(1); }`.

If the site has CSS custom properties, reference them (`var(--brand)`) in both the CSS and the `theme` object (`getComputedStyle(document.documentElement).getPropertyValue('--brand').trim()`), so the map follows future theme changes.

---

## Step 5: Verify

1. **Serve over HTTP, not `file://`:** `python3 -m http.server 8000`, then open `http://localhost:8000/page.html`. Tile servers and relative icon paths can fail from disk.
2. **Headless Chrome and some sandboxed preview panes don't draw MapLibre's vector tiles.** Even a bare demo map shows only the background color there. A blank map in headless mode is **not** proof of a bug: if the background color, marker and controls appear, ask the user to check in a real browser.
3. In a real browser, confirm:
   - streets and labels render in the theme colors
   - the marker sits exactly on the address
   - the popup opens with the right colors
   - the page scrolls normally over the map
   - resizing to mobile keeps the marker centered
4. Check the browser console. `Expected value to be of type number, but found null` warnings come from the base style's expressions and are harmless. `401`/`403` errors on tiles mean the style URL is wrong.

---

## Gotchas

- **`[lng, lat]` order.** Swapping it puts the marker in the ocean or Antarctica.
- **Zero-height container** means an invisible map. Give it an explicit height or aspect-ratio.
- **Recolor in `style.load`, not `load`.** `load` waits for tiles, which causes a flash of default colors.
- **`map.getLayer(id)` guard.** Layer ids vary by style and version, so never call `setPaintProperty` on an id you haven't checked.
- **Hidden containers** (tabs, modals, accordions) render blank until `map.resize()`. The ResizeObserver above handles it.
- **Attribution is required** by OpenStreetMap/OpenMapTiles licensing. Restyle it, but keep it visible.
- **Pin the MapLibre version** (`@4.7.1`). An unpinned CDN URL can break when a major version ships.
- **High-traffic production sites** should self-host tiles or use a paid provider (MapTiler, Stadia, Mapbox). OpenFreeMap is free but donation-funded with no SLA.
