/* Carlogato · Mapa de Colombia — lógica de la página.
   Los datos (ciudades y videos) viven en /datos.js. */
(() => {
  "use strict";

  // ─── UTILIDADES ─────────────────────────────────────────────────────────
  const $ = (s, el = document) => el.querySelector(s);
  const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ESC[c]);
  const slug = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mqMobile = matchMedia("(max-width: 768px)");
  const isMobile = () => mqMobile.matches;

  const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => {
    const A = hexRgb(a), B = hexRgb(b);
    return "#" + A.map((v, i) => Math.round(B[i] + (v - B[i]) * t).toString(16).padStart(2, "0")).join("");
  };

  const pad2 = n => String(n).padStart(2, "0");
  const fmtDur = s => {
    if (!s) return "";
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    return h ? `${h}:${pad2(m)}:${pad2(x)}` : `${m}:${pad2(x)}`;
  };
  const fmtTotal = s => {
    const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60);
    return h ? `${h} h ${m} min` : `${m} min`;
  };
  const rtf = new Intl.RelativeTimeFormat("es", { numeric: "auto" });
  const fmtRel = ts => {
    const d = (ts - Date.now()) / 864e5, a = Math.abs(d);
    if (a < 1) return "hoy";
    if (a < 30) return rtf.format(Math.round(d), "day");
    if (a < 365) return rtf.format(Math.round(d / 30.44), "month");
    return rtf.format(Math.round(d / 365.25), "year");
  };
  const fmtDate = ts => new Date(ts).toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" });
  const fmtCompact = n => new Intl.NumberFormat("es-CO", { notation: "compact", maximumFractionDigits: 1 }).format(n);
  const thumb = (id, q = "mqdefault") => `https://i.ytimg.com/vi/${id}/${q}.jpg`;

  const prog = $("#prog");
  const setProgress = p => { prog.style.width = p + "%"; };
  setProgress(35);

  // ─── DATOS ──────────────────────────────────────────────────────────────
  const CANAL = window.CANAL || { nombre: "Carlogato", kick: "carlogato" };
  const CIUDADES = window.CIUDADES || {};
  const DEPTOS = window.DEPARTAMENTOS || {};
  const REGION_COLORS = {
    "Andina": "#ffbf3c", "Caribe": "#25d0e0", "Pacífica": "#5b8cff",
    "Orinoquía": "#c2e04a", "Amazonía": "#2fd38a", "Insular": "#ff8a78",
  };
  const BASE = "#101626";

  const VIDEOS = (window.VIDEOS || []).map(v => {
    const ciudades = [].concat(v.ciudad || []).filter(c => {
      if (CIUDADES[c]) return true;
      if (c) console.warn(`[datos.js] La ciudad "${c}" del video ${v.id} no existe en CIUDADES.`);
      return false;
    });
    return { ...v, ciudades, ts: v.fecha ? Date.parse(v.fecha + "T12:00:00") : 0 };
  }).filter(v => v.ciudades.length);           // los videos sin ciudad no se muestran
  const byDate = (a, b) => b.ts - a.ts;
  const videosOf = city => VIDEOS.filter(v => v.ciudades.includes(city)).sort(byDate);

  // Ciudades con al menos un video, la más reciente primero
  const cityNames = Object.keys(CIUDADES)
    .filter(c => VIDEOS.some(v => v.ciudades.includes(c)))
    .sort((a, b) => (videosOf(b)[0]?.ts || 0) - (videosOf(a)[0]?.ts || 0));

  const deptCities = {};
  cityNames.forEach(c => (deptCities[CIUDADES[c].depto] ||= []).push(c));
  Object.entries(window.DEPTOS_EXTRA || {}).forEach(([d, c]) => {
    if (cityNames.includes(c)) (deptCities[d] ||= []).push(c);
  });
  const visitedDepts = new Set(Object.keys(deptCities));
  const deptName = key => (DEPTOS[key] || [key])[0];
  const deptRegion = key => (DEPTOS[key] || [])[1] || "Andina";

  // ─── MAPA ───────────────────────────────────────────────────────────────
  const map = L.map("map", {
    zoomControl: false,
    attributionControl: false,
    zoomSnap: 0.25,
    zoomDelta: 0.5,
    wheelPxPerZoomLevel: 100,
    wheelDebounceTime: 30,
    minZoom: 4.5,
    maxZoom: 11,
    maxBounds: [[-14, -95], [22, -52]],
    maxBoundsViscosity: 0.9,
    inertiaDeceleration: 2200,
    zoomAnimation: !reduceMotion,
    fadeAnimation: !reduceMotion,
    markerZoomAnimation: !reduceMotion,
    keyboardPanDelta: 120,
  });
  map.setView([4.4, -73.5], 5.5, { animate: false });

  const mkPane = (name, z, interactive = false) => {
    const p = map.createPane(name);
    p.style.zIndex = z;
    if (!interactive) p.style.pointerEvents = "none";
    return p;
  };
  mkPane("graticule", 250);
  mkPane("extrude", 300);
  mkPane("depts", 400, true);
  mkPane("glow", 420);
  mkPane("route", 430);
  mkPane("labels", 450);

  const rGrat = L.canvas({ pane: "graticule", padding: .5 });
  const rExtr = L.canvas({ pane: "extrude", padding: .5 });
  const rDept = L.svg({ pane: "depts", padding: .5 });
  const rGlow = L.canvas({ pane: "glow", padding: .5 });
  const rRoute = L.svg({ pane: "route", padding: .5 });

  // Cuadrícula de latitud / longitud + ecuador
  const grat = [];
  for (let lat = -14; lat <= 22; lat += 2) grat.push([[lat, -95], [lat, -52]]);
  for (let lng = -94; lng <= -52; lng += 2) grat.push([[-14, lng], [22, lng]]);
  L.polyline(grat, { renderer: rGrat, interactive: false, color: "#8fb3ff", opacity: .05, weight: 1 }).addTo(map);
  L.polyline([[0, -95], [0, -52]], { renderer: rGrat, interactive: false, color: "#F0BA2D", opacity: .22, weight: 1.2, dashArray: "4 7" }).addTo(map);

  const GEO = window.COLOMBIA_GEO;
  const regColor = key => REGION_COLORS[deptRegion(key)];
  const styleFor = (key, state = "idle") => {
    const reg = regColor(key), hover = state === "hover";
    if (visitedDepts.has(key)) {
      return { fillColor: hover ? mix(reg, "#ffffff", .82) : reg, fillOpacity: 1, color: "#ffffff", opacity: hover ? 1 : .85, weight: hover ? 2.6 : 2 };
    }
    return { fillColor: mix(reg, BASE, hover ? .55 : .24), fillOpacity: 1, color: mix(reg, "#ffffff", .5), opacity: hover ? .75 : .3, weight: hover ? 2 : 1.2 };
  };
  const sideColor = key => mix(regColor(key), "#05070c", visitedDepts.has(key) ? .5 : .26);

  // Costado 3D del país: copia desplazada hacia abajo con el color de cada región oscurecido
  L.geoJSON(GEO, {
    renderer: rExtr, interactive: false,
    style: f => ({ fillColor: sideColor(f.properties.n), fillOpacity: 1, color: sideColor(f.properties.n), weight: 1.5 }),
  }).addTo(map);

  // Departamentos (SVG: cada uno se anima por separado)
  const deptLayers = {};
  const mainland = L.latLngBounds([]);
  const geoLayer = L.geoJSON(GEO, {
    renderer: rDept,
    bubblingMouseEvents: false,
    style: f => ({ ...styleFor(f.properties.n), className: "dept" + (visitedDepts.has(f.properties.n) ? " is-visited" : "") }),
    onEachFeature: (f, layer) => {
      const key = f.properties.n;
      deptLayers[key] = layer;
      if (key !== "ARCHIPIELAGO DE SAN ANDRES PROVIDENCIA Y SANTA CATALINA") mainland.extend(layer.getBounds());
      const visited = visitedDepts.has(key);
      const reg = deptRegion(key);
      const cs = deptCities[key] || [];
      const n = [...new Set(cs.flatMap(c => videosOf(c).map(v => v.id)))].length;
      layer.bindTooltip(
        `<b>${esc(deptName(key))}</b><small style="--c:${REGION_COLORS[reg]}"><i></i>${esc(reg)}</small>` +
        (visited ? `<em>${esc(cs.join(" · "))} — ${n} video${n === 1 ? "" : "s"}</em>` : `<em class="tt-dim">Aún sin visitar</em>`),
        { sticky: true, direction: "top", offset: [0, -14], className: "tt", opacity: 1 }
      );
      layer.on("mouseover", () => {
        layer.setStyle(styleFor(key, "hover"));
        layer.bringToFront();
        layer.getElement()?.classList.add("is-lifted");
        setStatus(`${deptName(key)} · ${reg}${visited ? " · visitado" : " · aún sin visitar"}`);
      });
      layer.on("mouseout", () => {
        layer.setStyle(styleFor(key));
        layer.getElement()?.classList.remove("is-lifted");
        setStatus();
      });
      layer.on("click", () => {
        const el = layer.getElement();
        el?.classList.remove("is-bounce"); void el?.getBoundingClientRect(); el?.classList.add("is-bounce");
        if (visited) {
          setFilter(cs.length > 1 ? { type: "depto", key } : { type: "city", name: cs[0] }, { fly: false });
          flyToBounds(layer.getBounds());
          if (isMobile()) openSheet();
        } else {
          flyToBounds(layer.getBounds());
          setStatus(`${deptName(key)} · aún sin visitar`);
        }
      });
    },
  }).addTo(map);

  // Entrada animada: los departamentos "caen" uno a uno, de norte a sur
  const latMax = 13, latMin = -4.3;
  Object.entries(deptLayers).forEach(([key, layer]) => {
    const el = layer.getElement();
    if (!el) return;
    el.style.setProperty("--side", sideColor(key));
    if (reduceMotion) return;
    const lat = layer.getBounds().getCenter().lat;
    el.style.setProperty("--d", (.15 + (latMax - lat) / (latMax - latMin) * .9 + Math.random() * .12).toFixed(2) + "s");
    el.classList.add("is-intro");
    el.addEventListener("animationend", e => { if (e.animationName === "deptIn") el.classList.remove("is-intro"); });
  });

  // Contorno brillante (y palpitante, ver CSS) de los departamentos visitados
  const glowLayers = {};
  L.geoJSON({ type: "FeatureCollection", features: GEO.features.filter(f => visitedDepts.has(f.properties.n)) }, {
    renderer: rGlow, interactive: false,
    style: { fill: false, color: "#fff1b8", weight: 2, opacity: .9 },
    onEachFeature: (f, l) => { glowLayers[f.properties.n] = l; },
  }).addTo(map);

  const highlightDepts = keys => {
    Object.entries(glowLayers).forEach(([k, l]) => l.setStyle(
      keys.includes(k) ? { color: "#ffffff", weight: 4, opacity: 1 } : { color: "#fff1b8", weight: 2, opacity: .9 }
    ));
  };

  // ─── RUTA DE VIAJE ─────────────────────────────────────────────────────
  // Une las ciudades en el orden de su primer video, con un avión que la recorre.
  const firstTs = c => Math.min(...videosOf(c).map(v => v.ts || Infinity));
  const routeCities = cityNames.slice().sort((a, b) => firstTs(a) - firstTs(b));
  const routePts = [];
  routeCities.forEach((c, i) => {
    const [la, lo] = CIUDADES[c].coords;
    if (!i) { routePts.push([la, lo]); return; }
    const [pa, po] = CIUDADES[routeCities[i - 1]].coords;
    const dl = la - pa, dn = lo - po, len = Math.hypot(dl, dn);
    const bend = Math.min(.9, len * .22) * (i % 2 ? 1 : -1);            // arcos alternados
    const cl = (pa + la) / 2 - dn / (len || 1) * bend, cn = (po + lo) / 2 + dl / (len || 1) * bend;
    for (let t = 1 / 24; t <= 1.0001; t += 1 / 24) {
      const u = 1 - t;
      routePts.push([u * u * pa + 2 * u * t * cl + t * t * la, u * u * po + 2 * u * t * cn + t * t * lo]);
    }
  });
  if (routePts.length > 1) {
    L.polyline(routePts, { renderer: rRoute, interactive: false, className: "route-glow", color: "#F0BA2D", weight: 10, opacity: .2, lineCap: "round", lineJoin: "round" }).addTo(map);
    const route = L.polyline(routePts, { renderer: rRoute, interactive: false, className: "route-line", color: "#ffffff", weight: 3.6, opacity: 1, dashArray: "0.1 10", lineCap: "round", lineJoin: "round" }).addTo(map);
    const path = route.getElement();
    if (path && !reduceMotion) {
      path.id = "ruta-viaje";
      const NS = "http://www.w3.org/2000/svg";
      const plane = document.createElementNS(NS, "g");
      plane.setAttribute("class", "route-plane");
      plane.innerHTML = `<g class="route-plane-body">
          <circle r="11" fill="#F0BA2D" opacity=".22"/>
          <path d="M10 0 L-5 -1.8 L-5 1.8 Z" fill="#fff"/>
          <path d="M3 0 L-2 -8.5 L-4.5 -8.5 L-1.5 0 L-4.5 8.5 L-2 8.5 Z" fill="#fff"/>
          <path d="M-4 0 L-7.5 -4 L-9 -4 L-7 0 L-9 4 L-7.5 4 Z" fill="#fff"/>
        </g>
        <animateMotion dur="${Math.max(14, routeCities.length * 2.6)}s" repeatCount="indefinite" rotate="auto" calcMode="paced">
          <mpath href="#ruta-viaje"/>
        </animateMotion>`;
      path.parentNode.appendChild(plane);
    }
  }

  // Etiquetas de departamento
  const deptLabels = GEO.features.map(f => {
    const key = f.properties.n;
    const visited = visitedDepts.has(key);
    const text = key === "ARCHIPIELAGO DE SAN ANDRES PROVIDENCIA Y SANTA CATALINA" ? "San Andrés" : deptName(key);
    const el = L.marker(f.properties.c, {
      pane: "labels", interactive: false, keyboard: false,
      icon: L.divIcon({ className: "", iconSize: [0, 0], html: `<div class="dept-lbl${visited ? " is-visited" : ""}">${esc(text)}</div>` }),
    }).addTo(map);
    return { el, key, text, visited, area: f.properties.a, latlng: L.latLng(f.properties.c) };
  });

  // San Andrés: en este zoom la isla mide pocos píxeles, así que lleva un punto fijo
  const SAI = [12.54, -81.71];
  L.marker(SAI, {
    title: "San Andrés, Providencia y Santa Catalina",
    icon: L.divIcon({ className: "", iconSize: [0, 0], html: `<div class="island-dot"></div>` }),
  }).addTo(map)
    .on("mouseover", () => setStatus("San Andrés, Providencia y Santa Catalina · Insular"))
    .on("mouseout", () => setStatus())
    .on("click", () => map.flyTo(SAI, 9, { duration: 1.2 }));

  // Marcadores de ciudad con la miniatura del video más reciente
  const pins = {};
  cityNames.forEach((name, i) => {
    const c = CIUDADES[name];
    const vids = videosOf(name);
    const html = `<div class="pin" style="--delay:${(.5 + i * .09).toFixed(2)}s">
        <span class="pin-photo"><img src="${thumb(vids[0].id)}" alt="" loading="lazy" decoding="async"><span class="pin-count">${vids.length}</span></span>
        <span class="pin-name">${esc(name)}</span>
      </div>`;
    const m = L.marker(c.coords, {
      title: `${name}: ${vids.length} video${vids.length === 1 ? "" : "s"}`,
      alt: name, riseOnHover: true, zIndexOffset: 1000 + vids.length,
      icon: L.divIcon({ className: "city-marker", iconSize: [0, 0], html }),
    }).addTo(map);
    m.on("click", () => { setFilter({ type: "city", name }); if (isMobile()) openSheet(); });
    m.on("mouseover", () => setStatus(`${name} · ${vids.length} video${vids.length === 1 ? "" : "s"}`));
    m.on("mouseout", () => setStatus());
    m.on("keydown", e => {
      if (e.originalEvent.key === "Enter" || e.originalEvent.key === " ") { e.originalEvent.preventDefault(); m.fire("click"); }
    });
    pins[name] = { m, count: vids.length, name };
  });

  // Evita que marcadores y etiquetas se monten unos sobre otros
  function declutter() {
    const boxes = [];
    const hit = b => boxes.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
    const z = map.getZoom();
    const far = z < 6.75;
    map.getContainer().classList.toggle("is-far", far);
    const size = far ? 36 : isMobile() ? 42 : 50;
    const active = currentCities();
    const ordered = Object.values(pins)
      .sort((a, b) => (active.includes(b.name) - active.includes(a.name)) || b.count - a.count);
    // 1) fotos (círculos): si se tapan con otra foto, quedan como punto
    const circles = [];
    ordered.forEach(p => {
      const pt = p.pt = map.latLngToContainerPoint(p.m.getLatLng());
      const r = size / 2 + 1;
      p.dot = circles.some(c => Math.hypot(c.x - pt.x, c.y - pt.y) < (c.r + r) * .95);
      const R = p.dot ? 10 : r;
      circles.push({ x: pt.x, y: pt.y, r: R });
      boxes.push([pt.x - R, pt.y - R, pt.x + R, pt.y + R]);
    });
    // 2) nombres: solo donde quepan
    ordered.forEach(p => {
      const { x, y } = p.pt, r = size / 2, w = (p.name.length * 7.2 + 20) / 2;
      const spots = {
        bottom: [x - w, y + r + 3, x + w, y + r + 25],
        top: [x - w, y - r - 25, x + w, y - r - 3],
        right: [x + r + 4, y - 11, x + r + 4 + 2 * w, y + 11],
        left: [x - r - 4 - 2 * w, y - 11, x - r - 4, y + 11],
      };
      const pos = p.dot ? null : Object.keys(spots).find(k => !hit(spots[k]));
      if (pos) boxes.push(spots[pos]);
      const el = p.m.getElement()?.querySelector(".pin");
      if (!el) return;
      el.classList.toggle("is-compact", p.dot);
      el.classList.toggle("no-name", !pos);
      ["top", "right", "left"].forEach(k => el.classList.toggle("pos-" + k, pos === k));
    });
    deptLabels
      .slice()
      .sort((a, b) => (b.visited - a.visited) || b.area - a.area)
      .forEach(l => {
        const pt = map.latLngToContainerPoint(l.latlng);
        const w = l.text.length * 6.2 + 10;
        const box = [pt.x - w / 2, pt.y - 9, pt.x + w / 2, pt.y + 9];
        const tooSmall = z < 5.75 && !l.visited && l.area < .5;
        const hide = tooSmall || hit(box);
        l.el.getElement()?.firstElementChild?.classList.toggle("is-hidden", hide);
        if (!hide) boxes.push(box);
      });
  }
  map.on("zoomend moveend", declutter);

  // Encuadres teniendo en cuenta el panel lateral / la hoja inferior
  const touring = () => document.body.classList.contains("is-touring");
  const tourCardH = () => (document.getElementById("tour")?.offsetHeight || 150) + 24;
  const viewPadding = () => {
    if (isMobile()) {
      const bottom = touring() ? tourCardH() : (parseFloat(getComputedStyle(panel).getPropertyValue("--peek")) || 190) + 10;
      return { paddingTopLeft: [24, 80], paddingBottomRight: [24, bottom] };
    }
    const pw = panel.getBoundingClientRect().width;
    const lw = touring() ? 60 : innerWidth > 1100 ? 250 : 40;
    return { paddingTopLeft: [lw, 60], paddingBottomRight: [pw + 60, touring() ? tourCardH() : 24] };
  };
  const visibleOffset = () => {
    if (isMobile()) {
      if (touring()) return L.point(0, (tourCardH() - 70) / 2);
      const sheet = panel.classList.contains("is-open") ? panel.getBoundingClientRect().height
        : parseFloat(getComputedStyle(panel).getPropertyValue("--peek")) || 190;
      return L.point(0, (sheet - 40) / 2);
    }
    return L.point(panel.getBoundingClientRect().width / 2, touring() ? tourCardH() / 2 - 12 : 0);
  };
  const anim = d => reduceMotion ? { animate: false } : { animate: true, duration: d };
  function flyToPoint(latlng, zoom) {
    const z = Math.max(map.getZoom(), zoom);
    const p = map.project(latlng, z).add(visibleOffset());
    map.flyTo(map.unproject(p, z), z, anim(1.1));
  }
  function flyToBounds(b) { map.flyToBounds(b, { ...viewPadding(), maxZoom: 8.5, ...anim(1.1) }); }
  function home(animate = true) {
    const opts = { ...viewPadding(), ...(animate ? anim(1.2) : { animate: false }) };
    animate ? map.flyToBounds(mainland, opts) : map.fitBounds(mainland, opts);
  }

  $("#zoomIn").onclick = () => map.zoomIn(.75);
  $("#zoomOut").onclick = () => map.zoomOut(.75);
  $("#zoomHome").onclick = () => { setFilter({ type: "all" }, { fly: false }); home(); };

  // ─── PANEL ──────────────────────────────────────────────────────────────
  const panel = $("#panel");
  const tabs = $("#tabs");
  const list = $("#panelList");
  const statusTxt = $("#statusTxt");
  const DEFAULT_STATUS = "Toca una ciudad o un departamento";
  let statusLock = null;
  function setStatus(msg) { statusTxt.textContent = msg || statusLock || DEFAULT_STATUS; }

  let filter = { type: "all" };
  let query = "";

  // Búsqueda sin tildes ni mayúsculas. `fold` conserva la longitud del texto
  // para poder resaltar la coincidencia en el título original.
  const fold = s => Array.from(String(s), ch => {
    const f = ch.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    return f.length === ch.length ? f : ch;
  }).join("");
  const queryTerms = () => fold(query).split(/\s+/).filter(Boolean);
  const matches = (v, terms) => {
    const hay = fold(`${v.titulo || ""} ${v.ciudades.join(" ")} ${v.ciudades.map(c => deptName(CIUDADES[c]?.depto || "")).join(" ")}`);
    return terms.every(t => hay.includes(t));
  };
  function highlight(text, terms) {
    if (!terms.length) return esc(text);
    const f = fold(text), marks = new Array(text.length).fill(false);
    terms.forEach(t => { for (let i = f.indexOf(t); i >= 0; i = f.indexOf(t, i + 1)) marks.fill(true, i, i + t.length); });
    let out = "", open = false;
    for (let i = 0; i < text.length; i++) {
      if (marks[i] !== open) { out += marks[i] ? "<mark>" : "</mark>"; open = marks[i]; }
      out += esc(text[i]);
    }
    return out + (open ? "</mark>" : "");
  }

  function currentCities() {
    if (filter.type === "city") return [filter.name];
    if (filter.type === "depto") return deptCities[filter.key] || [];
    return [];
  }
  function filteredVideos() {
    const terms = queryTerms();
    if (terms.length) return VIDEOS.filter(v => matches(v, terms)).sort(byDate);
    const cs = currentCities();
    return (cs.length ? VIDEOS.filter(v => v.ciudades.some(c => cs.includes(c))) : VIDEOS.slice()).sort(byDate);
  }
  const markPins = cities => Object.values(pins).forEach(p =>
    p.m.getElement()?.querySelector(".pin")?.classList.toggle("is-active", cities.includes(p.name)));
  const filterHash = f => f.type === "city" ? slug(f.name) : f.type === "depto" ? "d-" + slug(deptName(f.key)) : "";
  function filterFromHash(h) {
    h = decodeURIComponent(h.replace(/^#/, ""));
    if (!h) return { type: "all" };
    const city = cityNames.find(c => slug(c) === h);
    if (city) return { type: "city", name: city };
    const dk = Object.keys(deptCities).find(k => "d-" + slug(deptName(k)) === h);
    if (dk) return { type: "depto", key: dk };
    return { type: "all" };
  }

  function renderStats() {
    const secs = VIDEOS.reduce((a, v) => a + (v.duracion || 0), 0);
    const last = VIDEOS.slice().sort(byDate)[0];
    $("#panelMeta").textContent = [
      secs ? `${fmtTotal(secs)} de contenido` : "",
      last?.ts ? `último video ${fmtRel(last.ts)}` : "",
    ].filter(Boolean).join(" · ");
    const nums = [["#sCities", cityNames.length], ["#sVideos", VIDEOS.length], ["#sDeptos", visitedDepts.size], ["#legDeptos", visitedDepts.size]];
    nums.forEach(([sel, n]) => countUp($(sel), n));
    $("#legBar").style.width = (visitedDepts.size / 32 * 100).toFixed(1) + "%";

    const regions = {};
    Object.keys(DEPTOS).forEach(k => {
      const r = deptRegion(k);
      regions[r] ||= { total: 0, seen: 0 };
      regions[r].total++;
      if (visitedDepts.has(k)) regions[r].seen++;
    });
    $("#legRegions").innerHTML = Object.entries(REGION_COLORS).map(([r, col]) => {
      const s = regions[r] || { total: 0, seen: 0 };
      return `<li class="${s.seen ? "has-visits" : ""}"><i style="background:${col}"></i><span>${r}</span><small>${s.seen}/${s.total}</small></li>`;
    }).join("");
  }

  function countUp(el, to) {
    if (reduceMotion || !to) { el.textContent = to; return; }
    const t0 = performance.now(), dur = 1100;
    (function step(t) {
      const k = Math.min(1, (t - t0) / dur);
      el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }

  function renderTabs() {
    const all = [{ id: "", label: "Todos", n: VIDEOS.length }]
      .concat(cityNames.map(c => ({ id: c, label: c, n: videosOf(c).length })));
    tabs.innerHTML = all.map(t => {
      const sel = t.id ? filter.type === "city" && filter.name === t.id : filter.type === "all";
      return `<button type="button" class="tab" role="tab" data-city="${esc(t.id)}" aria-selected="${sel}" tabindex="${sel ? 0 : -1}">${esc(t.label)} <small>${t.n}</small></button>`;
    }).join("");
    if (!tabs.querySelector('[aria-selected="true"]')) tabs.firstElementChild.tabIndex = 0;
  }

  tabs.addEventListener("click", e => {
    const b = e.target.closest(".tab");
    if (!b) return;
    const c = b.dataset.city;
    setFilter(c ? { type: "city", name: c } : { type: "all" });
    if (isMobile()) openSheet();
  });
  tabs.addEventListener("keydown", e => {
    const items = [...tabs.children], i = items.indexOf(document.activeElement);
    if (i < 0) return;
    let j = null;
    if (e.key === "ArrowRight") j = (i + 1) % items.length;
    if (e.key === "ArrowLeft") j = (i - 1 + items.length) % items.length;
    if (e.key === "Home") j = 0;
    if (e.key === "End") j = items.length - 1;
    if (j === null) return;
    e.preventDefault();
    items[j].focus();
    items[j].click();
  });

  function renderList({ keepScroll = false } = {}) {
    const vids = filteredVideos();
    const terms = queryTerms();
    const searching = terms.length > 0;
    const cs = searching ? [] : currentCities();
    const title = searching ? "Resultados" : filter.type === "city" ? filter.name : filter.type === "depto" ? deptName(filter.key) : "Todos los videos";
    const secs = vids.reduce((a, v) => a + (v.duracion || 0), 0);
    let html = `<div class="list-head">
        <h2 class="list-title">${esc(title)}<small>${vids.length} video${vids.length === 1 ? "" : "s"}${searching ? ` para «${esc(query.trim())}»` : secs ? " · " + fmtTotal(secs) : ""}</small></h2>
        ${searching ? `<button type="button" class="list-clear" data-clear-search>Borrar ✕</button>`
        : filter.type !== "all" ? `<button type="button" class="list-clear" data-clear>Ver todos ✕</button>` : ""}
      </div>`;
    if (!vids.length) {
      html += searching
        ? `<div class="empty"><b>Sin resultados</b>No hay videos con «${esc(query.trim())}».<br><button type="button" class="empty-btn" data-surprise>Mejor sorpréndeme 🎲</button></div>`
        : `<div class="empty"><b>Pronto</b>Todavía no hay videos aquí.</div>`;
    }
    vids.forEach((v, i) => {
      const featured = i === 0 && !searching;
      const isNew = v.ts && Date.now() - v.ts < 21 * 864e5;
      const showCities = v.ciudades.filter(c => !(cs.length === 1 && cs[0] === c));
      if (i === 1 && !searching) html += `<p class="list-section">Más videos</p>`;
      html += `<a class="vid${featured ? " is-featured" : ""}" style="--i:${Math.min(i, 12)}" href="https://www.youtube.com/watch?v=${esc(v.id)}"
          target="_blank" rel="noopener" data-id="${esc(v.id)}">
        <span class="vid-thumb">
          <img src="${thumb(v.id, featured ? "hqdefault" : "mqdefault")}" alt="" loading="${i < 4 ? "eager" : "lazy"}" decoding="async">
          ${v.duracion ? `<span class="vid-dur">${fmtDur(v.duracion)}</span>` : ""}
          ${featured && isNew ? `<span class="vid-new">Nuevo</span>` : ""}
          <span class="vid-play" aria-hidden="true"><span><svg viewBox="0 0 16 16"><path d="M3 1.5v13L14 8z"/></svg></span></span>
        </span>
        <span class="vid-body">
          <span class="vid-title">${highlight(v.titulo || "Cargando título…", terms)}</span>
          <span class="vid-meta">
            ${showCities.map(c => `<span class="vid-city">${highlight(c, terms)}</span>`).join("")}
            ${v.ts ? `<time datetime="${esc(v.fecha)}" title="${fmtDate(v.ts)}">${fmtRel(v.ts)}</time>` : ""}
          </span>
        </span>
      </a>`;
    });
    list.innerHTML = html;
    if (!keepScroll) list.scrollTop = 0;
  }

  list.addEventListener("click", e => {
    if (e.target.closest("[data-clear]")) { setFilter({ type: "all" }); return; }
    if (e.target.closest("[data-clear-search]")) { clearSearch(); searchInput.focus(); return; }
    if (e.target.closest("[data-surprise]")) { surprise(); return; }
    const a = e.target.closest(".vid");
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1) return;
    e.preventDefault();
    openPlayer(VIDEOS.find(v => v.id === a.dataset.id));
  });

  function setFilter(f, { fly = true, updateHash = true, fromTour = false } = {}) {
    if (T.on && !fromTour) endTour(false);
    filter = f;
    if (query) { query = ""; searchInput.value = ""; }
    renderTabs();
    renderList();
    const cs = currentCities();
    markPins(cs);
    highlightDepts(f.type === "depto" ? [f.key] : cs.map(c => CIUDADES[c].depto));
    statusLock = f.type === "all" ? null : `Mostrando ${f.type === "city" ? f.name : deptName(f.key)}`;
    setStatus();
    const active = tabs.querySelector('[aria-selected="true"]');
    active?.scrollIntoView({ block: "nearest", inline: "center", behavior: reduceMotion ? "auto" : "smooth" });
    if (fly) {
      if (f.type === "city") flyToPoint(CIUDADES[f.name].coords, 8.5);
      else if (f.type === "depto") flyToBounds(deptLayers[f.key].getBounds());
      else home();
    }
    declutter();
    if (updateHash) {
      const h = filterHash(f);
      history.replaceState(null, "", h ? "#" + h : location.pathname + location.search);
    }
  }

  addEventListener("hashchange", () => setFilter(filterFromHash(location.hash), { updateHash: false }));

  // ─── BUSCADOR ───────────────────────────────────────────────────────────
  const searchInput = $("#search");
  let searchT;
  function runSearch() {
    query = searchInput.value;
    if (T.on && query.trim()) endTour(false);
    const terms = queryTerms();
    if (terms.length && filter.type !== "all") {
      filter = { type: "all" };
      renderTabs();
      highlightDepts([]);
      history.replaceState(null, "", location.pathname + location.search);
    }
    renderList();
    const vids = filteredVideos();
    const cities = terms.length ? [...new Set(vids.flatMap(v => v.ciudades))] : currentCities();
    markPins(cities);
    statusLock = terms.length ? `${vids.length} resultado${vids.length === 1 ? "" : "s"} para «${query.trim()}»` : null;
    setStatus();
  }
  function clearSearch() {
    if (!searchInput.value && !query) return;
    searchInput.value = "";
    runSearch();
  }
  searchInput.addEventListener("input", () => { clearTimeout(searchT); searchT = setTimeout(runSearch, 120); });
  searchInput.addEventListener("keydown", e => {
    if (e.key === "Escape" && searchInput.value) { e.preventDefault(); e.stopPropagation(); clearSearch(); }
    if (e.key === "Enter") { e.preventDefault(); list.querySelector(".vid")?.focus(); }
  });
  searchInput.addEventListener("focus", () => { if (isMobile()) openSheet(); });
  addEventListener("keydown", e => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
    if (e.key === "/" && !typing && !player.open && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      if (isMobile()) openSheet();
      searchInput.focus();
      searchInput.select();
    }
  });

  // ─── SORPRÉNDEME ────────────────────────────────────────────────────────
  const toast = $("#toast");
  let toastT, lastSurprise = null, surpriseBusy = false;
  function showToast(html) {
    toast.innerHTML = html;
    toast.classList.remove("is-on"); void toast.offsetWidth; toast.classList.add("is-on");
    clearTimeout(toastT);
    toastT = setTimeout(() => toast.classList.remove("is-on"), 2200);
  }
  function surprise(e) {
    if (surpriseBusy || !VIDEOS.length) return;
    if (T.on) endTour(false);
    surpriseBusy = true;
    const btn = e?.currentTarget;
    btn?.classList.remove("is-rolling"); void btn?.offsetWidth; btn?.classList.add("is-rolling");
    const pool = VIDEOS.length > 1 ? VIDEOS.filter(v => v.id !== lastSurprise) : VIDEOS;
    const v = pool[Math.floor(Math.random() * pool.length)];
    lastSurprise = v.id;
    const city = v.ciudades.find(c => CIUDADES[c]) || null;
    if (isMobile()) closeSheet();
    showToast(`<span class="toast-dice" aria-hidden="true">🎲</span> ¡Nos vamos a <b>${esc(city || "Colombia")}</b>!`);
    if (city) setFilter({ type: "city", name: city });
    setTimeout(() => {
      surpriseBusy = false;
      openPlayer(v);
      list.querySelector(`.vid[data-id="${CSS.escape(v.id)}"]`)?.scrollIntoView({ block: "nearest" });
    }, reduceMotion ? 300 : 1500);
  }
  $("#surprise").addEventListener("click", surprise);
  $("#surpriseFab").addEventListener("click", surprise);

  // ─── MODO RECORRIDO ─────────────────────────────────────────────────────
  // Viaja ciudad por ciudad en el orden de la ruta: el avión dibuja el tramo,
  // el mapa aterriza en la ciudad y la tarjeta muestra su primer video.
  const tourEl = $("#tour");
  const tourStartBtn = $("#tourStart");
  const STOP_MS = 7000;
  const SEG = 24;                                   // puntos por tramo de la ruta (ver RUTA DE VIAJE)
  const T = { on: false, i: 0, playing: true, timer: 0, seq: 0, line: null, plane: null, stopStart: 0, remaining: STOP_MS };
  const ICON = {
    play: `<svg viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z"/></svg>`,
    pause: `<svg viewBox="0 0 24 24"><path d="M6 4h4.5v16H6zM13.5 4H18v16h-4.5z"/></svg>`,
  };
  const flyDone = (go, max = 2600) => new Promise(res => {
    let ok = false;
    const fin = () => { if (!ok) { ok = true; res(); } };
    map.once("moveend", fin);
    go();
    setTimeout(fin, max);
  });
  function flyCentered(latlng, z, dur) {
    const p = map.project(latlng, z).add(visibleOffset());
    map.flyTo(map.unproject(p, z), z, reduceMotion ? { animate: false } : { animate: true, duration: dur });
  }
  const drawTraveled = idx => T.line?.setLatLngs(routePts.slice(0, idx + 1));

  function placePlane(head, a, b) {
    if (!T.plane) {
      T.plane = L.marker(head, {
        interactive: false, keyboard: false, zIndexOffset: 5000,
        icon: L.divIcon({ className: "", iconSize: [0, 0], html: `<div class="tour-plane"><svg viewBox="-12 -12 24 24"><path d="M10 0 L-5 -1.8 L-5 1.8 Z M3 0 L-2 -8.5 L-4.5 -8.5 L-1.5 0 L-4.5 8.5 L-2 8.5 Z M-4 0 L-7.5 -4 L-9 -4 L-7 0 L-9 4 L-7.5 4 Z"/></svg></div>` }),
      }).addTo(map);
    }
    T.plane.setLatLng(head);
    const pa = map.latLngToContainerPoint(a), pb = map.latLngToContainerPoint(b);
    T.plane.getElement()?.firstElementChild?.style.setProperty("--rot", Math.atan2(pb.y - pa.y, pb.x - pa.x) * 180 / Math.PI + "deg");
  }
  const hidePlane = () => { T.plane?.remove(); T.plane = null; };

  function growRoute(a, b, seq) {
    return new Promise(res => {
      const t0 = performance.now(), dur = 1600;
      const step = t => {
        if (seq !== T.seq) return res();
        const k = Math.min(1, (t - t0) / dur);
        const e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        const f = a + (b - a) * e, i0 = Math.floor(f), i1 = Math.min(routePts.length - 1, i0 + 1), fr = f - i0;
        const p0 = routePts[i0], p1 = routePts[i1];
        const head = [p0[0] + (p1[0] - p0[0]) * fr, p0[1] + (p1[1] - p0[1]) * fr];
        T.line?.setLatLngs(routePts.slice(0, i0 + 1).concat([head]));
        placePlane(head, p0, i1 === i0 ? routePts[Math.max(0, i0 - 1)] : p1);
        k < 1 ? requestAnimationFrame(step) : res();
      };
      requestAnimationFrame(step);
    });
  }

  function renderTourCard() {
    const name = routeCities[T.i];
    const vids = videosOf(name);
    const first = vids[vids.length - 1];
    $("#tourStep").textContent = `Parada ${T.i + 1} de ${routeCities.length}`;
    $("#tourCity").textContent = name;
    const since = first?.ts ? new Date(first.ts).toLocaleDateString("es-CO", { month: "long", year: "numeric" }) : "";
    $("#tourMeta").textContent = [since && `Desde ${since}`, `${vids.length} video${vids.length === 1 ? "" : "s"}`, deptName(CIUDADES[name].depto)].filter(Boolean).join(" · ");
    $("#tourThumbImg").src = thumb(first.id);
    $("#tourThumbTitle").textContent = first.titulo || "Ver video";
    $("#tourThumb").dataset.id = first.id;
    $("#tourProgress").innerHTML = routeCities.map((c, j) =>
      `<i class="${j < T.i ? "is-done" : j === T.i ? "is-now" : ""}" title="${esc(c)}"><b></b></i>`).join("");
    $("#tourPrev").disabled = T.i === 0;
    $("#tourNext").setAttribute("aria-label", T.i === routeCities.length - 1 ? "Terminar recorrido" : "Siguiente parada");
    tourEl.classList.remove("is-swap"); void tourEl.offsetWidth; tourEl.classList.add("is-swap");
  }
  function updateToggle() {
    const b = $("#tourToggle");
    b.innerHTML = T.playing ? ICON.pause : ICON.play;
    b.setAttribute("aria-label", T.playing ? "Pausar recorrido" : "Continuar recorrido");
    tourEl.classList.toggle("is-paused", !T.playing);
  }

  async function goStop(i, { travel = true } = {}) {
    if (!T.on) return;
    const seq = ++T.seq;
    clearTimeout(T.timer);
    tourEl.classList.remove("is-run");
    const prev = T.i;
    T.i = Math.max(0, Math.min(routeCities.length - 1, i));
    const name = routeCities[T.i], to = CIUDADES[name].coords;
    setFilter({ type: "city", name }, { fly: false, fromTour: true });
    renderTourCard();
    if (!reduceMotion && travel && T.i === prev + 1) {
      const from = CIUDADES[routeCities[prev]].coords;
      await flyDone(() => map.flyToBounds(L.latLngBounds([from, to]), { ...viewPadding(), maxZoom: 7.5, animate: true, duration: 1.1 }));
      if (seq !== T.seq) return;
      await growRoute(prev * SEG, T.i * SEG, seq);
      if (seq !== T.seq) return;
    } else {
      drawTraveled(T.i * SEG);
    }
    await flyDone(() => flyCentered(to, 8.25, 1.2));
    if (seq !== T.seq) return;
    hidePlane();
    const pinEl = pins[name]?.m.getElement()?.querySelector(".pin");
    pinEl?.classList.remove("is-land"); void pinEl?.offsetWidth; pinEl?.classList.add("is-land");
    setTimeout(() => pinEl?.classList.remove("is-land"), 900);
    tourEl.classList.add("is-run");
    T.stopStart = performance.now();
    T.remaining = STOP_MS;
    if (T.playing) T.timer = setTimeout(advance, STOP_MS);
  }
  function advance() {
    if (T.i < routeCities.length - 1) goStop(T.i + 1);
    else endTour(true);
  }
  function togglePlay() {
    T.playing = !T.playing;
    const running = tourEl.classList.contains("is-run");
    if (!T.playing) {
      clearTimeout(T.timer);
      if (running) T.remaining -= performance.now() - T.stopStart;
    } else if (running) {
      T.stopStart = performance.now();
      T.timer = setTimeout(advance, Math.max(0, T.remaining));
    }
    updateToggle();
  }

  function startTour() {
    if (T.on || routeCities.length < 2) return;
    if (player.open) player.close();
    if (searchInput.value) { searchInput.value = ""; query = ""; }
    T.on = true; T.playing = true; T.i = 0;
    closeSheet();
    document.body.classList.add("is-touring");
    tourEl.hidden = false;
    T.line = L.polyline([], {
      renderer: rRoute, interactive: false, className: "route-done",
      color: "#F0BA2D", weight: 4.5, opacity: 1, lineCap: "round", lineJoin: "round",
    }).addTo(map);
    updateToggle();
    showToast(`<span class="toast-dice" aria-hidden="true">✈️</span> ¡Despegamos! <b>${routeCities.length} paradas</b>`);
    goStop(0, { travel: false });
    $("#tourToggle").focus({ preventScroll: true });
  }
  function endTour(finished) {
    if (!T.on) return;
    const hadFocus = tourEl.contains(document.activeElement);
    T.on = false;
    T.seq++;
    clearTimeout(T.timer);
    document.body.classList.remove("is-touring");
    tourEl.hidden = true;
    tourEl.classList.remove("is-run");
    T.line?.remove(); T.line = null;
    hidePlane();
    if (finished) {
      showToast(`<span class="toast-dice" aria-hidden="true">🏁</span> ¡Recorrido completo! <b>${cityNames.length} ciudades</b> · ${visitedDepts.size} departamentos`);
      setFilter({ type: "all" });
    }
    if (hadFocus) tourStartBtn.focus({ preventScroll: true });
  }

  tourStartBtn.addEventListener("click", startTour);
  $("#tourToggle").addEventListener("click", togglePlay);
  $("#tourPrev").addEventListener("click", () => goStop(T.i - 1, { travel: false }));
  $("#tourNext").addEventListener("click", () => T.i < routeCities.length - 1 ? goStop(T.i + 1) : endTour(true));
  $("#tourClose").addEventListener("click", () => endTour(false));
  $("#tourThumb").addEventListener("click", () => {
    if (T.playing) togglePlay();
    openPlayer(VIDEOS.find(v => v.id === $("#tourThumb").dataset.id));
  });
  addEventListener("keydown", e => {
    if (!T.on || player.open || e.ctrlKey || e.metaKey || e.altKey) return;
    const el = document.activeElement;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(el?.tagName) || el?.closest?.(".tabs")) return;
    if (e.key === "Escape") { e.preventDefault(); endTour(false); }
    else if (e.key === " " && !el?.closest?.("button, a")) { e.preventDefault(); togglePlay(); }
    else if (e.key === "ArrowRight") { e.preventDefault(); $("#tourNext").click(); }
    else if (e.key === "ArrowLeft" && T.i > 0) { e.preventDefault(); goStop(T.i - 1, { travel: false }); }
  });

  // Títulos que falten en datos.js se piden a YouTube
  async function fillMissingTitles() {
    const missing = VIDEOS.filter(v => !v.titulo);
    if (!missing.length) return;
    await Promise.allSettled(missing.map(async v => {
      const r = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent("https://www.youtube.com/watch?v=" + v.id)}&format=json`,
        { signal: AbortSignal.timeout(6000) });
      if (r.ok) v.titulo = (await r.json()).title;
    }));
    missing.forEach(v => { v.titulo ||= "Ver video en YouTube"; });
    renderList();
  }

  // ─── HOJA INFERIOR (móvil) ──────────────────────────────────────────────
  const handle = $("#panelHandle");
  function measurePeek() {
    if (!isMobile()) return;
    const peek = Math.round(tabs.offsetTop + tabs.offsetHeight + 4);
    document.documentElement.style.setProperty("--peek", peek + "px");
  }
  function openSheet() {
    panel.classList.add("is-open");
    handle.setAttribute("aria-expanded", "true");
  }
  function closeSheet() {
    panel.classList.remove("is-open");
    handle.setAttribute("aria-expanded", "false");
  }
  handle.addEventListener("click", () => panel.classList.contains("is-open") ? closeSheet() : openSheet());
  map.on("click", () => { if (isMobile()) closeSheet(); });

  (function sheetDrag() {
    let y0 = null, t0 = 0, base = 0, dy = 0, h = 0, moved = false;
    const top = $(".panel-top");
    const start = e => {
      if (!isMobile() || e.target.closest("button:not(.panel-handle)")) return;
      y0 = e.clientY; t0 = performance.now(); dy = 0; moved = false;
      h = panel.getBoundingClientRect().height;
      const peek = parseFloat(getComputedStyle(panel).getPropertyValue("--peek"));
      base = panel.classList.contains("is-open") ? 0 : h - peek;
    };
    const move = e => {
      if (y0 === null) return;
      dy = e.clientY - y0;
      if (!moved && Math.abs(dy) < 6) return;
      moved = true;
      panel.classList.add("is-dragging");
      const y = Math.max(0, Math.min(h - 80, base + dy));
      panel.style.transform = `translateY(${y}px)`;
    };
    const end = () => {
      if (y0 === null) return;
      const v = dy / Math.max(1, performance.now() - t0);
      panel.classList.remove("is-dragging");
      panel.style.transform = "";
      if (moved) {
        const shouldOpen = Math.abs(v) > .4 ? v < 0 : (base + dy) < h / 2;
        shouldOpen ? openSheet() : closeSheet();
        handle.dataset.dragged = "1";
        setTimeout(() => delete handle.dataset.dragged, 50);
      }
      y0 = null;
    };
    [handle, top].forEach(el => el.addEventListener("pointerdown", start));
    addEventListener("pointermove", move, { passive: true });
    addEventListener("pointerup", end);
    addEventListener("pointercancel", end);
    handle.addEventListener("click", e => { if (handle.dataset.dragged) e.stopImmediatePropagation(); }, true);
  })();

  // ─── REPRODUCTOR ────────────────────────────────────────────────────────
  const player = $("#player");
  const frame = $("#playerFrame");
  let lastFocus = null;
  function openPlayer(v) {
    if (!v) return;
    if (typeof player.showModal !== "function") { open(`https://www.youtube.com/watch?v=${v.id}`, "_blank", "noopener"); return; }
    lastFocus = document.activeElement;
    frame.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.id)}?autoplay=1&rel=0&playsinline=1"
      title="${esc(v.titulo || "Video")}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen; web-share" allowfullscreen></iframe>`;
    $("#playerTitle").textContent = v.titulo || "";
    $("#playerMeta").textContent = [v.ciudades.join(" · "), v.ts ? fmtDate(v.ts) : "", fmtDur(v.duracion)].filter(Boolean).join("  ·  ");
    $("#playerYT").href = `https://www.youtube.com/watch?v=${v.id}`;
    player.showModal();
    $("#playerClose").focus();
  }
  player.addEventListener("close", () => { frame.innerHTML = ""; lastFocus?.focus?.(); });
  player.addEventListener("click", e => { if (e.target === player || e.target === player.firstElementChild) player.close(); });
  $("#playerClose").onclick = () => player.close();

  // ─── KICK: en vivo, seguidores y avatar ─────────────────────────────────
  const kick = {
    state: $("#kickState"), followers: $("#kickFollowers"), title: $("#kickTitle"),
    player: $("#kickPlayer"), pill: $("#livePill"), avatar: $("#brandAvatar"),
  };
  let avatarSet = false;
  async function checkKick() {
    if (document.hidden) return;
    try {
      const r = await fetch(`https://kick.com/api/v1/channels/${encodeURIComponent(CANAL.kick)}`, { signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw new Error(r.status);
      const d = await r.json();
      const live = d.livestream != null && d.livestream.is_live !== false;

      if (!avatarSet && d.user?.profile_pic) {
        const img = new Image();
        img.onload = () => { kick.avatar.style.backgroundImage = `url("${d.user.profile_pic}")`; kick.avatar.classList.add("has-img"); };
        img.src = d.user.profile_pic;
        avatarSet = true;
      }
      if (d.followersCount != null) {
        kick.followers.innerHTML = `<b>${esc(fmtCompact(d.followersCount))}</b>seguidores`;
        kick.followers.hidden = false;
      }
      kick.pill.hidden = !live;
      kick.state.classList.toggle("is-live", live);
      const viewers = d.livestream?.viewer_count;
      kick.state.lastElementChild.textContent = live ? `En vivo${viewers ? ` · ${fmtCompact(viewers)} viendo` : ""}` : "Offline";
      const cat = d.livestream?.categories?.[0]?.name;
      kick.title.textContent = live ? [d.livestream.session_title, cat].filter(Boolean).join(" — ") : "";
      kick.title.hidden = !live;
      const wantPlayer = live && !isMobile() && innerHeight > 760;
      if (wantPlayer && !kick.player.firstChild) {
        kick.player.innerHTML = `<iframe src="https://player.kick.com/${encodeURIComponent(CANAL.kick)}?muted=true&autoplay=true" title="Directo de ${esc(CANAL.nombre)} en Kick" allow="autoplay; fullscreen" allowfullscreen></iframe>`;
      } else if (!wantPlayer && kick.player.firstChild) {
        kick.player.innerHTML = "";
      }
      kick.player.hidden = !wantPlayer;
    } catch {
      kick.state.classList.remove("is-live");
      kick.state.lastElementChild.textContent = "Canal en Kick";
      kick.pill.hidden = true;
    }
  }
  setInterval(checkKick, 60000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) checkKick(); });

  // ─── ARRANQUE ───────────────────────────────────────────────────────────
  setProgress(75);
  renderStats();
  measurePeek();
  filter = filterFromHash(location.hash);
  home(false);
  setFilter(filter, { fly: filter.type !== "all", updateHash: false });
  checkKick();
  fillMissingTitles();

  // las fuentes cambian la altura de la cabecera: volver a medir al cargarlas
  document.fonts?.ready.then(() => { measurePeek(); if (isMobile() && filter.type === "all") home(false); });

  let rT;
  addEventListener("resize", () => { clearTimeout(rT); rT = setTimeout(() => { measurePeek(); declutter(); }, 150); });
  mqMobile.addEventListener?.("change", () => { measurePeek(); closeSheet(); home(false); });

  setProgress(100);
  setTimeout(() => $("#loader").classList.add("is-done"), 350);
  setTimeout(declutter, 900);
})();
