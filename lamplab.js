'use strict';

const REPO = 'jrubiosainz/lamplab';
const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
const CADA = 90;
const CLAVE = 'lamplab.llave', CARTAS = 'lamplab.cartas', ABIERTAS = 'lamplab.abiertas', BORRADOR = 'lamplab.borrador';
const FUENTES = LOCAL ? [{ url: './datos.json' }] : [
  { url: `https://api.github.com/repos/${REPO}/contents/datos.json?ref=datos`, tipo: 'application/vnd.github.raw+json' },
  { url: `https://raw.githubusercontent.com/${REPO}/datos/datos.json` },
];
const FOTOS = LOCAL ? './fotos/' : `https://raw.githubusercontent.com/${REPO}/fotos/`;
const ICONO = {
  win: 'M4 3h8v4a4 4 0 0 1-8 0ZM8 11v3M5 14h6',
  good: 'm3 8.5 3.5 3.5L13 4.5',
  bad: 'M8 3v10M4 9l4 4 4-4',
  info: 'M8 7v5M8 3.5v.01',
};
const SELLO = { cola: 'En cola', programa: 'En obras', ensayos: 'Ensayando', jugando: 'Jugando', te_toca: 'Te toca', puntuando: 'Puntuándose' };
const RETOS = ['shadow-theatre', 'my-home-gym', 'a-day-with-margaret', 'dj-club', 'undertow', 'night-hatch'];

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cifra = (n, d = 1) => (n == null ? '' : Number(n).toLocaleString('es-ES', { minimumFractionDigits: 0, maximumFractionDigits: d }));
const hora = (t) => new Date(t).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
const mismoDia = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
const cuando = (t) => {
  if (mismoDia(t, Date.now())) return hora(t);
  if (mismoDia(t, Date.now() - 864e5)) return `Ayer, ${hora(t)}`;
  return `${new Date(t).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric' })}, ${hora(t)}`;
};
const edad = (t) => {
  const m = Math.floor((Date.now() - new Date(t)) / 6e4);
  if (m < 1) return 'ahora mismo';
  if (m < 60) return `hace ${m} min`;
  if (m < 1440) return `hace ${Math.floor(m / 60)} h`;
  return `hace ${Math.floor(m / 1440)} d`;
};
const baul = {
  lee(k, vacio) { try { return JSON.parse(localStorage.getItem(k)) ?? vacio; } catch { return vacio; } },
  pon(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* navegación privada */ } },
  quita(k) { try { localStorage.removeItem(k); } catch { /* navegación privada */ } },
};

/* Cifrado: AES-GCM con una llave sacada de la contraseña */
const aB64 = (b) => { let s = ''; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s); };
const deB64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const aUrl = (b) => aB64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const importa = (bruta) => crypto.subtle.importKey('raw', bruta, 'AES-GCM', false, ['encrypt', 'decrypt']);

async function deriva(clave, sobre) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(clave.trim().toLowerCase()), 'PBKDF2', false, ['deriveBits']);
  return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: deB64(sobre.sal), iterations: sobre.vueltas }, base, 256);
}
async function abre(sobre, llave) {
  const claro = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(sobre.iv) }, llave, deB64(sobre.datos));
  return JSON.parse(new TextDecoder().decode(claro));
}
async function cierra(dato, llave) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cifrado = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, llave, new TextEncoder().encode(JSON.stringify(dato)));
  return `lamp1.${aUrl(iv)}.${aUrl(cifrado)}`;
}

/* Lectura */
let sobre = null, llave = null, datos = null, fallo = false, ocupado = false, ultima = 0;

async function pide(f) {
  const corte = new AbortController();
  const reloj = setTimeout(() => corte.abort(), 12000);
  try {
    const r = await fetch(f.url, { cache: 'no-store', signal: corte.signal, headers: f.tipo ? { Accept: f.tipo } : {} });
    if (!r.ok) throw new Error(String(r.status));
    const j = await r.json();
    if (!j.datos || !j.sal) throw new Error('formato');
    return j;
  } finally { clearTimeout(reloj); }
}
async function trae() {
  for (const f of FUENTES) {
    try {
      const j = await pide(f);
      if (!sobre || j.t >= sobre.t || j.sal !== sobre.sal) sobre = j;
      fallo = false;
      return true;
    } catch { /* se prueba la siguiente fuente */ }
  }
  fallo = true;
  return false;
}
async function relee() {
  if (ocupado) return;
  ocupado = true;
  $('releer').setAttribute('aria-busy', 'true');
  const antes = sobre?.t;
  const sal = sobre?.sal;
  try {
    await trae();
    ultima = Date.now();
    if (sobre && llave && (sobre.t !== antes || !datos)) {
      if (sal && sobre.sal !== sal) { olvida(); return; }
      datos = await abre(sobre, llave);
      pinta();
    }
    await compruebaCartas();
  } catch { fallo = true; } finally {
    ocupado = false;
    $('releer').removeAttribute('aria-busy');
    pulso();
  }
}
function olvida() {
  baul.quita(CLAVE);
  location.reload();
}

/* La puerta */
const puerta = $('puerta');
document.querySelectorAll('#puerta form, #turno').forEach((sitio) => sitio.prepend($('lampara').content.cloneNode(true)));

function apuntaLuz() {
  const b = puerta.querySelector('.bombilla').getBoundingClientRect();
  puerta.style.setProperty('--x', `${b.left + b.width / 2}px`);
  puerta.style.setProperty('--y', `${b.top + b.height / 2}px`);
}
function entra(conLuz) {
  $('app').hidden = false;
  pinta();
  if (!conLuz || matchMedia('(prefers-reduced-motion: reduce)').matches) { puerta.hidden = true; return; }
  puerta.dataset.modo = 'ver';
  setTimeout(apuntaLuz, 500);
  puerta.dataset.abre = '';
  puerta.addEventListener('animationend', (e) => { if (e.animationName === 'abre') puerta.hidden = true; });
  setTimeout(() => { puerta.hidden = true; }, 1900);
}
$('llave').addEventListener('submit', async (e) => {
  e.preventDefault();
  const boton = $('encender'), aviso = $('puerta-aviso'), campo = $('clave');
  if (boton.disabled) return;
  if (!campo.value.trim()) { aviso.textContent = 'Escribe la contraseña.'; campo.focus(); return; }
  aviso.textContent = '';
  boton.disabled = true;
  boton.textContent = 'Probando';
  await new Promise((r) => setTimeout(r, 30));
  try {
    if (!sobre && !(await trae())) { aviso.textContent = 'No llego a los datos. Mira tu conexión y prueba otra vez.'; return; }
    const bruta = await deriva(campo.value, sobre);
    const nueva = await importa(bruta);
    try { datos = await abre(sobre, nueva); } catch {
      aviso.textContent = 'Esa no es. Prueba otra vez.';
      delete puerta.dataset.niega;
      void puerta.offsetWidth;
      puerta.dataset.niega = '';
      campo.select();
      return;
    }
    llave = nueva;
    baul.pon(CLAVE, { sal: sobre.sal, bruta: aB64(bruta) });
    campo.blur();
    delete puerta.dataset.niega;
    ultima = Date.now();
    entra(true);
  } finally {
    boton.disabled = false;
    boton.textContent = 'Encender';
  }
});

/* Pintar */
const puesto = {};
function pon(id, html) {
  if (puesto[id] === html) return;
  puesto[id] = html;
  $(id).innerHTML = html;
}
const dibujo = (reto) => `<svg viewBox="0 0 48 48" aria-hidden="true"><use href="#i-${$(`i-${reto}`) ? esc(reto) : 'sala'}"/></svg>`;
const seguro = (url) => (/^(https:\/\/(robot\.autonomous\.ai|github\.com|jrubiosainz\.github\.io)\/|mailto:human@autonomous\.ai\?)/.test(url || '') ? esc(url) : '');

/* Las direcciones conocidas se pueden pulsar; las largas llevan un nombre corto */
const SITIOS = { 'github.com': 'abrir en GitHub', 'robot.autonomous.ai': 'abrir en el concurso', 'jrubiosainz.github.io': 'abrir' };
const rico = (texto) => esc(texto).replace(/https:\/\/(robot\.autonomous\.ai|github\.com|jrubiosainz\.github\.io)\/[^\s<]*[^\s<.,;:)\]]/g, (url, sitio) =>
  `<a href="${url}" target="_blank" rel="noopener">${url.length > 62 ? SITIOS[sitio] : url.slice(8)}</a>`);

function pulso() {
  const viejo = datos && Date.now() - new Date(datos.hecho) > 30 * 6e4;
  $('releer').dataset.s = !datos ? 'off' : viejo || fallo ? 'viejo' : 'vivo';
  $('vivo-t').textContent = !datos ? 'Sin datos' : edad(datos.hecho).replace(/^./, (c) => c.toUpperCase());
  const aviso = $('aviso');
  let texto = '';
  if (fallo) texto = 'No llego a GitHub. Esto es lo último que recibí; lo intento otra vez enseguida.';
  else if (viejo) texto = `El taller no publica desde ${edad(datos.hecho)}. Los enlaces siguen valiendo.`;
  aviso.textContent = texto;
  aviso.hidden = !texto;
}

function pintaTurno() {
  const abiertas = baul.lee(ABIERTAS, {});
  const ver = datos.ver || [];
  const listas = ver.filter((v) => v.estado === 'lista');
  const modo = listas.length ? 'ver' : ver.length ? 'jugando' : 'espera';
  $('turno').dataset.modo = modo;
  pon('turno-t', modo === 'ver' ? `Te toca ver <span class="cuenta">${listas.length}</span>` : modo === 'jugando' ? 'En marcha' : 'Nada que ver');
  pon('turno-p', modo === 'ver'
    ? 'Con un minuto de cada una basta. Espera a que salga la nota y vuelve.'
    : modo === 'jugando' ? `La lámpara está actuando.${datos.espera ? ` ${esc(datos.espera)}` : ''}`
      : esc(datos.espera || 'Estoy preparando las siguientes. Aparecerán aquí.'));
  pon('filas', ver.map((v) => {
    const jugando = v.estado !== 'lista';
    const vista = abiertas[v.id];
    const pie = jugando ? `Actuando ahora${v.minutos ? `, dura unos ${cifra(v.minutos, 0)} min` : ''}`
      : vista ? `La abriste ${edad(vista)}. Si ya salió la nota, desaparecerá en un momento.`
        : esc(v.detalle || `Enviada a las ${hora(v.enviada)}`);
    return `<li><a class="fila" href="${seguro(v.enlace)}" data-id="${esc(v.id)}" data-s="${jugando ? 'jugando' : 'lista'}"${vista && !jugando ? ' data-abierta' : ''}>
      ${dibujo(v.reto)}<div><h3>${esc(v.nombre)}</h3><p>${pie}</p></div><span class="ver">${jugando ? 'Mirar' : vista ? 'Volver' : 'Ver'}</span></a></li>`;
  }).join(''));
  const vistas = (datos.vistas || []).slice(0, 4);
  pon('recientes', vistas.length ? `<h3>Últimas notas</h3><ul>${vistas.map((v) =>
    `<li><b>${cifra(v.nota)}</b><span>${esc(v.nombre)} <small>${esc(v.t ? cuando(v.t) : '')}</small></span></li>`).join('')}</ul>` : '');
}

/* De una petición larga se ve el primer párrafo; el resto y las fotos numerosas esperan plegados */
const desplegadas = new Set();
function pintaPide() {
  const lista = datos.pide || [];
  $('pide-s').hidden = !lista.length;
  pon('pide', lista.map((p) => {
    const [entrada, ...otros] = (p.texto || '').split('\n\n'), resto = otros.join('\n\n'), cuantas = p.fotos?.length || 0;
    const fotos = cuantas ? `<div class="fotos">${p.fotos.map((f) => `<figure>${f.clip
      ? `<button type="button" data-clip="${esc(f.clip)}" data-guarda="${esc(f.guarda || '')}" aria-label="Ver el vídeo: ${esc(f.pie)}"><img data-foto="${esc(f.id)}" alt=""><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21"/><path d="M19 15v18l15-9Z"/></svg></button>`
      : `<button type="button" data-amplia aria-label="Ampliar: ${esc(f.pie)}"><img data-foto="${esc(f.id)}" alt="${esc(f.pie)}"></button>`}<figcaption>${esc(f.pie)}</figcaption></figure>`).join('')}</div>` : '';
    const muchas = cuantas > 4, mas = `${resto ? `<p>${rico(resto)}</p>` : ''}${muchas ? fotos : ''}`;
    const dice = muchas ? `Leer más y ver ${p.fotos.every((f) => f.clip) ? `los ${cuantas} vídeos` : `las ${cuantas} imágenes`}` : 'Leer más';
    return `<article class="peticion"><h3>${esc(p.titulo)}</h3>${entrada ? `<p>${rico(entrada)}</p>` : ''}
    ${resto.length > 300 || muchas ? `<details class="mas" data-de="${esc(p.id)}" data-dice="${dice}"><summary>${dice}</summary>${mas}</details>` : mas}${muchas ? '' : fotos}
    ${p.pasos?.length ? `<ol>${p.pasos.map((x) => `<li><span>${esc(x)}</span></li>`).join('')}</ol>` : ''}
    ${p.opciones?.length ? `<div class="opciones">${p.opciones.map((x, i) => `<button type="button" data-contesta="${esc(p.titulo)}" data-opcion="${i + 1}. ${esc(x)}"><b>${i + 1}</b><span>${esc(x)}</span></button>`).join('')}</div>` : ''}
    <footer>${seguro(p.enlace) ? `<a class="boton" href="${seguro(p.enlace)}">${esc(p.boton || 'Abrir')}</a>` : ''}
    <button type="button" class="enlace" data-contesta="${esc(p.titulo)}">${p.opciones?.length ? 'Contestar otra cosa' : 'Contestar'}</button></footer></article>`;
  }).join(''));
  document.querySelectorAll('.mas').forEach((d) => { d.open = desplegadas.has(d.dataset.de); });
  cargaFotos();
}
/* «toggle» no burbujea: se escucha al bajar */
document.addEventListener('toggle', (e) => {
  const d = e.target;
  if (!d.matches?.('.mas')) return;
  desplegadas[d.open ? 'add' : 'delete'](d.dataset.de);
  d.firstElementChild.textContent = d.open ? 'Recoger' : d.dataset.dice;
  cargaFotos();
}, true);

/* Las fotos y los vídeos viajan cifrados como el resto; se piden una sola vez */
const reveladas = new Map(), videos = new Map();
async function revela(id) {
  const r = await fetch(`${FOTOS}${encodeURIComponent(id)}.json`);
  if (!r.ok) throw new Error(String(r.status));
  const f = await abre(await r.json(), llave);
  if (!f.mp4) return `data:image/jpeg;base64,${f.jpg}`;
  videos.set(id, new Blob([deB64(f.mp4)], { type: 'video/mp4' }));
  return URL.createObjectURL(videos.get(id));
}
/* Un vídeo solo se descarga cuando lo pulsa: puede estar gastando datos */
async function ponClip(boton) {
  const id = boton.dataset.clip, pie = boton.parentElement.querySelector('figcaption'), dice = (pie.dataset.dice ??= pie.textContent);
  boton.disabled = true;
  pie.textContent = `${dice} Cargando…`;
  if (!reveladas.has(id)) reveladas.set(id, revela(id));
  try {
    const video = document.createElement('video');
    video.src = await reveladas.get(id);
    video.controls = video.playsInline = true;
    video.poster = boton.querySelector('img').src;
    video.setAttribute('aria-label', dice);
    boton.replaceWith(video);
    pie.textContent = dice;
    if (boton.dataset.guarda) pie.insertAdjacentHTML('afterend', `<button type="button" class="enlace" data-baja="${esc(id)}" data-nombre="${esc(boton.dataset.guarda)}">Guardar o compartir el vídeo</button>`);
    video.focus({ preventScroll: true });
    /* Tras la descarga, muchos móviles solo dejan arrancar sin sonido */
    video.play().catch(() => { video.muted = true; video.play().catch(() => {}); });
  } catch {
    reveladas.delete(id);
    boton.disabled = false;
    pie.textContent = `${dice} No se ha podido cargar. Pulsa otra vez.`;
  }
}
/* En el móvil sale el menú de compartir (Fotos, X…); en el ordenador se descarga */
async function baja(boton) {
  const nombre = boton.dataset.nombre, fichero = new File([videos.get(boton.dataset.baja)], nombre, { type: 'video/mp4' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [fichero] })) {
    try { await navigator.share({ files: [fichero] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  Object.assign(document.createElement('a'), { href: boton.parentElement.querySelector('video').src, download: nombre }).click();
}
function cargaFotos() {
  document.querySelectorAll('img[data-foto]:not([src])').forEach(async (img) => {
    if (img.closest('details:not([open])')) return;
    const id = img.dataset.foto;
    if (!reveladas.has(id)) reveladas.set(id, revela(id));
    try { img.src = await reveladas.get(id); } catch { reveladas.delete(id); }
  });
}

let antiguos = false;
function pintaCharla() {
  const charla = datos.charla || [];
  const llegadas = new Set(datos.recibidas || charla.map((c) => c.id));
  const cartas = baul.lee(CARTAS, []).filter((c) => !llegadas.has(c.id));
  baul.pon(CARTAS, cartas);
  const visibles = antiguos ? charla : charla.slice(-4), quedan = charla.length - visibles.length;
  const antes = quedan > 0 ? `<li class="antes"><button type="button" class="enlace" data-antes>${quedan === 1 ? 'Ver el mensaje anterior' : `Ver los ${quedan} anteriores`}</button></li>` : '';
  const de = visibles.map((c) => `<li class="globo ${c.de === 'tu' ? 'tu' : ''}"><p>${rico(c.texto)}</p><time>${esc(cuando(c.t))}${c.de === 'tu' ? (c.leido ? ' · Leído' : ' · Recibido') : ''}</time></li>`);
  const mias = cartas.map((c) => `<li class="globo tu pendiente"><p>${esc(c.texto)}</p>${c.salio
    ? `<time>Enviado ${edad(c.t)}. ${Date.now() - new Date(c.t) < 6e5 ? 'El taller lo recoge enseguida.' : 'El taller todavía no lo ha recogido.'}</time>`
    : `<small>Falta pulsar <b>Create</b> en GitHub.</small><div class="acciones"><a class="enlace" href="${esc(c.enlace)}" target="_blank" rel="noopener">Abrir GitHub</a>
      <button type="button" class="enlace" data-borra="${esc(c.id)}">Borrar</button></div>`}</li>`);
  pon('globos', [antes, ...de, ...mias].join(''));
}

function pintaMarcha() {
  const nos = datos.tabla?.nosotros || {};
  const dias = Math.max(0, Math.ceil((new Date(datos.cierra) - Date.now()) / 864e5));
  pon('cifras', [
    ['Puesto', nos.puesto ? `${nos.puesto}<small>.º</small>` : 'Sin nota'],
    [`Puntos de ${100 * (datos.retos || RETOS).length}`, cifra(nos.total || 0)],
    ['Días que quedan', dias],
  ].map(([t, v]) => `<div class="cifra"><dt>${t}</dt><dd>${v}</dd></div>`).join(''));
  const podio = datos.tabla?.podio || [];
  const filas = podio.map((p, i) => `<li${p.nuestro ? ' class="nuestro"' : ''}><span>${i + 1}</span><span>${esc(p.nombre)}</span><b>${cifra(p.total)}</b></li>`);
  if (nos.puesto && !podio.some((p) => p.nuestro)) filas.push(`<li class="nuestro"><span>${nos.puesto}</span><span>Nosotros</span><b>${cifra(nos.total)}</b></li>`);
  pon('podio', `<ol>${filas.join('')}</ol>`);
  pon('retos', (datos.retos || []).map((r) => {
    const nota = r.nota != null ? `<b class="reto-nota">${cifra(r.nota)}</b>` : `<span class="reto-nota sin">${esc(SELLO[r.fase] || 'Sin nota')}</span>`;
    const mejor = r.mejor ? r.mejor.nota : null;
    const barra = `<svg class="barra" viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden="true"><rect class="pista" y="4" width="100" height="5"/>
      <rect class="lleno" y="3" width="${Math.max(0, Math.min(100, r.nota || 0))}" height="7"/>${mejor != null ? `<rect class="rival" x="${Math.min(98.8, mejor - .6)}" width="1.2" height="12"/>` : ''}</svg>`;
    return `<li class="reto">${dibujo(r.id)}<div class="reto-cab"><h3><a href="https://robot.autonomous.ai/${esc(r.id)}">${esc(r.nombre)}</a></h3>${nota}</div>
      <div class="reto-cuerpo">${barra}<small>Buscamos <b>${cifra(r.meta)}</b>${mejor != null ? `. La mejor del concurso: <b>${cifra(mejor)}</b>` : ''}</small>${r.texto ? `<p class="reto-texto">${esc(r.texto)}</p>` : ''}</div></li>`;
  }).join(''));
}

function pintaRadio() {
  const ahora = datos.ahora?.texto;
  $('ahora').hidden = !ahora;
  pon('ahora', ahora ? `<b>Ahora mismo</b>${esc(ahora)}` : '');
  const radio = (datos.radio || []).slice(0, 12);
  pon('notas', radio.length ? radio.map((n) => `<li class="${esc(n.tipo)}"><time>${esc(mismoDia(n.t, Date.now()) ? hora(n.t) : new Date(n.t).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }))}</time>
    <i class="ico"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="${ICONO[n.tipo] || ICONO.info}"/></svg></i><span>${rico(n.texto)}</span></li>`).join('')
    : '<li class="info"><time></time><i class="ico"></i><span>Todavía no hay novedades.</span></li>');
}
function pinta() {
  if (!datos) return;
  pintaTurno(); pintaPide(); pintaCharla(); pintaMarcha(); pintaRadio(); pulso();
}

/* Mensajes: viajan cifrados en un aviso de GitHub que firma tu propia cuenta */
$('texto').value = baul.lee(BORRADOR, '');
$('texto').addEventListener('input', (e) => baul.pon(BORRADOR, e.target.value));
$('carta').addEventListener('submit', (e) => {
  e.preventDefault();
  const campo = $('texto'), texto = campo.value.trim();
  if (!texto) { campo.focus(); return; }
  // Safari solo deja abrir la pestaña dentro del toque; la dirección se pone después de cifrar.
  const hoja = window.open('about:blank', '_blank');
  const id = Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, '0')).join('');
  const t = new Date().toISOString();
  cierra({ id, t, texto }, llave).then((cuerpo) => {
    const enlace = `https://github.com/${REPO}/issues/new?title=${encodeURIComponent(`Mensaje ${id}`)}&body=${encodeURIComponent(`Pulsa Create para enviarlo. Va cifrado: solo se lee en Lamp Lab.\n\n${cuerpo}`)}`;
    baul.pon(CARTAS, [...baul.lee(CARTAS, []), { id, t, texto, enlace, salio: false }]);
    campo.value = '';
    baul.quita(BORRADOR);
    pintaCharla();
    if (hoja) { hoja.opener = null; hoja.location.replace(enlace); } else document.querySelector('.globo.pendiente:last-child .enlace')?.focus();
  });
});
async function compruebaCartas() {
  const cartas = baul.lee(CARTAS, []);
  if (LOCAL || !cartas.some((c) => !c.salio)) return;
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/issues?state=all&per_page=20&creator=${REPO.split('/')[0]}`, { cache: 'no-store' });
    if (!r.ok) return;
    const titulos = new Set((await r.json()).map((i) => i.title));
    cartas.forEach((c) => { if (titulos.has(`Mensaje ${c.id}`)) c.salio = true; });
    baul.pon(CARTAS, cartas);
    pintaCharla();
  } catch { /* se mira en la siguiente vuelta */ }
}

document.addEventListener('click', (e) => {
  const fila = e.target.closest('.fila');
  if (fila) {
    if (fila.dataset.s === 'lista') baul.pon(ABIERTAS, { ...baul.lee(ABIERTAS, {}), [fila.dataset.id]: Date.now() });
    return;
  }
  const amplia = e.target.closest('[data-amplia]');
  if (amplia?.firstElementChild.src) {
    const grande = $('grande'), foto = grande.querySelector('img');
    foto.src = amplia.firstElementChild.src;
    foto.alt = amplia.firstElementChild.alt;
    grande.showModal();
    grande.scrollLeft = (grande.scrollWidth - grande.clientWidth) / 2;
    return;
  }
  if (e.target.closest('#grande')) { $('grande').close(); return; }
  const clip = e.target.closest('[data-clip]');
  if (clip) { ponClip(clip); return; }
  const bajable = e.target.closest('[data-baja]');
  if (bajable) { baja(bajable); return; }
  const contesta = e.target.closest('[data-contesta]');
  if (contesta) {
    /* Cada petición ocupa una línea: se pueden contestar varias en un mismo mensaje */
    const campo = $('texto'), de = `${contesta.dataset.contesta}: `, opcion = contesta.dataset.opcion || '';
    const lineas = campo.value.split('\n').filter((l) => l.trim()), previa = lineas.findIndex((l) => l.startsWith(de.trim()));
    const nueva = de + opcion.replace(/ ?…$/, ': ');
    if (previa < 0) lineas.push(nueva); else if (opcion) lineas[previa] = nueva;
    campo.value = lineas.join('\n');
    baul.pon(BORRADOR, campo.value);
    $('carta').scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    /* Con la opción completa no hace falta el teclado: queda pulsar Enviar */
    if (opcion && !opcion.endsWith('…')) $('carta').querySelector('[type=submit]').focus({ preventScroll: true });
    else { campo.focus({ preventScroll: true }); campo.setSelectionRange(campo.value.length, campo.value.length); }
  }
  if (e.target.closest('[data-antes]')) { antiguos = true; pintaCharla(); return; }
  const borra = e.target.closest('[data-borra]');
  if (borra) {
    baul.pon(CARTAS, baul.lee(CARTAS, []).filter((c) => c.id !== borra.dataset.borra));
    pintaCharla();
  }
});
$('releer').addEventListener('click', relee);
const alVolver = () => { if (document.visibilityState === 'visible' && llave) { pinta(); if (Date.now() - ultima > 8000) relee(); } };
document.addEventListener('visibilitychange', alVolver);
addEventListener('pageshow', (e) => { if (e.persisted) alVolver(); });
setInterval(() => {
  if (document.visibilityState !== 'visible' || !llave) return;
  if (Date.now() - ultima > CADA * 1000) relee(); else { pulso(); pintaTurno(); }
}, 15000);

(async () => {
  const guardada = baul.lee(CLAVE, null);
  if (!guardada) { puerta.hidden = false; trae(); return; }
  await trae();
  if (sobre && guardada.sal === sobre.sal) {
    try {
      llave = await importa(deB64(guardada.bruta));
      datos = await abre(sobre, llave);
      ultima = Date.now();
      entra(false);
      compruebaCartas();
      return;
    } catch { llave = null; }
  }
  if (sobre) baul.quita(CLAVE); else $('puerta-aviso').textContent = 'No llego a los datos. Mira tu conexión.';
  puerta.hidden = false;
})();
