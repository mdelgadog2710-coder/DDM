// =====================================================================
// Generador de datos INVENTADOS · Librería Guindalera
//
// Fase 4 de la guía técnica. Produce:
//   data/web_altas.csv, data/web_pedidos.csv, data/tpv_tickets.csv,
//   data/eventos_inscripciones.csv, data/libros.csv, data/eventos.csv
//   data/verdad.json   -> a qué persona real pertenece cada fila (la "verdad")
//   data/defectos.md   -> qué defectos se han metido y cuántos, CONTADOS por el
//                         propio script (no declarados a mano)
//
// Todo es inventado:
//   - Emails solo en dominios reservados para ejemplos (example.com/.org/.net,
//     RFC 2606): no existe ningún buzón real detrás.
//   - Nombres: combinaciones aleatorias de nombres y apellidos comunes.
//   - Teléfonos: 9 cifras aleatorias. No proceden de ninguna persona; la web
//     no llama ni escribe a nadie.
//   - Libros, autores y eventos: inventados.
//
// Semilla fija: ejecutarlo dos veces produce exactamente los mismos archivos.
// Uso: node scripts/generar-datos.mjs
// =====================================================================
import { mkdirSync, writeFileSync } from "node:fs";

const SEMILLA = 2027;
const FECHA_REF = new Date(Date.UTC(2026, 11, 1)); // 2026-12-01: el "hoy" del CRM
const INICIO = new Date(Date.UTC(2024, 0, 1));
const FIN = new Date(Date.UTC(2026, 10, 30));

// ---------- azar reproducible ----------
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(SEMILLA);
const azar = (p) => rnd() < p;
const entero = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const elegir = (arr) => arr[Math.floor(rnd() * arr.length)];
const barajar = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const DIA = 86400000;
const fechaEntre = (a, b) => new Date(a.getTime() + Math.floor(rnd() * ((b.getTime() - a.getTime()) / DIA + 1)) * DIA);
const sumarDias = (d, n) => new Date(d.getTime() + n * DIA);
const restarMeses = (d, m) => { const x = new Date(d); x.setUTCMonth(x.getUTCMonth() - m); return x; };
const min = (a, b) => (a < b ? a : b);

// ---------- formatos de fecha (cada fuente usa el suyo) ----------
const p2 = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`;
const dmy = (d) => `${p2(d.getUTCDate())}/${p2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
const isoHora = (d) => `${iso(d)} ${p2(entero(10, 20))}:${p2(entero(0, 59))}`;

// ---------- vocabulario inventado ----------
const NOMBRES_F = ["María", "Carmen", "Lucía", "Ana", "Laura", "Marta", "Elena", "Sara", "Paula", "Isabel", "Cristina", "Beatriz", "Raquel", "Nuria", "Irene", "Silvia", "Pilar", "Rocío", "Inés", "Julia", "Alba", "Clara", "Noelia", "Teresa"];
const NOMBRES_M = ["José", "Antonio", "Manuel", "Javier", "David", "Daniel", "Carlos", "Miguel", "Alejandro", "Pablo", "Sergio", "Jorge", "Alberto", "Rubén", "Iván", "Andrés", "Óscar", "Raúl", "Víctor", "Diego", "Álvaro", "Hugo", "Gonzalo", "Tomás"];
const APELLIDOS = ["García", "Fernández", "González", "Rodríguez", "López", "Martínez", "Sánchez", "Pérez", "Gómez", "Martín", "Jiménez", "Ruiz", "Hernández", "Díaz", "Moreno", "Muñoz", "Álvarez", "Romero", "Alonso", "Gutiérrez", "Navarro", "Torres", "Domínguez", "Vázquez", "Ramos", "Gil", "Ramírez", "Serrano", "Blanco", "Molina", "Morales", "Suárez", "Ortega", "Delgado", "Castro", "Ortiz", "Rubio", "Marín", "Sanz", "Iglesias", "Núñez", "Medina", "Garrido", "Cortés", "Castillo", "Santos", "Lozano", "Guerrero", "Cano", "Prieto"];
const DOMINIOS = ["example.com", "example.org", "example.net"];
const GENEROS = ["Novela negra", "Ensayo", "Fantasía", "Novela histórica", "Infantil", "Poesía", "Ciencia ficción", "Romántica", "Biografía"];
const AUTORES = ["Adela Quintanar", "Bruno Escalante", "Celia Montoro", "Damián Urquiza", "Elvira Sotomayor", "Fermín Albacete", "Gloria Ibarrola", "Héctor Valcárcel", "Irene Lasheras", "Joaquín Berrocal", "Lorena Aguirrebeña", "Mateo Carrascal", "Nerea Villalbilla", "Olegario Ruescas", "Pilar Zurbano"];
const PAL_A = ["La sombra", "El silencio", "La casa", "El último verano", "La memoria", "El faro", "La ciudad", "El jardín", "La noche", "El viaje", "La carta", "El mapa", "La isla", "El invierno", "La herida", "El eco"];
const PAL_B = ["del relojero", "de las mareas", "sin nombre", "de los vencidos", "de cristal", "en la niebla", "del norte", "de papel", "junto al río", "de la Guindalera", "de los tejados", "bajo la lluvia", "del último tren", "de sal", "de ceniza", "entre líneas"];

// ---------- catálogo ----------
function isbn13(n) {
  const base = `97884${String(9000 + Math.floor(n / 1000))}${String(n % 1000).padStart(3, "0")}`; // 12 cifras + control
  let s = 0;
  for (let i = 0; i < 12; i++) s += Number(base[i]) * (i % 2 ? 3 : 1);
  return base + ((10 - (s % 10)) % 10);
}
const libros = [];
const titulosUsados = new Set();
let nLibro = 1;
function tituloNuevo() {
  for (;;) {
    const t = `${elegir(PAL_A)} ${elegir(PAL_B)}`;
    if (!titulosUsados.has(t)) { titulosUsados.add(t); return t; }
  }
}
// Sagas: 5, con 3-5 tomos. En 2 de ellas el siguiente tomo sale después de la
// fecha de referencia (lo que dispara el journey "sale el siguiente tomo").
const SAGAS = [
  { saga: "Crónicas del Relojero", autor: "Héctor Valcárcel", genero: "Fantasía", tomos: 4, proximo: "2026-12-15" },
  { saga: "Inspectora Lasheras", autor: "Irene Lasheras", genero: "Novela negra", tomos: 5, proximo: "2027-01-20" },
  { saga: "La Casa de las Mareas", autor: "Celia Montoro", genero: "Novela histórica", tomos: 3, proximo: null },
  { saga: "Estación Órbita", autor: "Damián Urquiza", genero: "Ciencia ficción", tomos: 4, proximo: null },
  { saga: "Los Tejados de Madrid", autor: "Nerea Villalbilla", genero: "Infantil", tomos: 3, proximo: null },
];
for (const s of SAGAS) {
  let f = fechaEntre(new Date(Date.UTC(2022, 0, 1)), new Date(Date.UTC(2023, 5, 1)));
  for (let t = 1; t <= s.tomos; t++) {
    libros.push({ isbn: isbn13(nLibro++), titulo: `${s.saga} ${t}`, autor: s.autor, genero: s.genero, saga: s.saga, tomo: t, fecha_publicacion: iso(f) });
    f = sumarDias(f, entero(160, 260));
  }
  if (s.proximo) libros.push({ isbn: isbn13(nLibro++), titulo: `${s.saga} ${s.tomos + 1}`, autor: s.autor, genero: s.genero, saga: s.saga, tomo: s.tomos + 1, fecha_publicacion: s.proximo });
}
while (libros.length < 110) {
  const autor = elegir(AUTORES);
  libros.push({ isbn: isbn13(nLibro++), titulo: tituloNuevo(), autor, genero: elegir(GENEROS), saga: null, tomo: null, fecha_publicacion: iso(fechaEntre(new Date(Date.UTC(2019, 0, 1)), new Date(Date.UTC(2026, 9, 30)))) });
}
const publicadoEn = (l, d) => l.fecha_publicacion <= iso(d);
const librosDisponibles = (d) => libros.filter((l) => publicadoEn(l, d));
const precio = () => (entero(890, 2490) / 100).toFixed(2);

// ---------- eventos ----------
const eventos = [];
for (let i = 1; i <= 28; i++) {
  const fecha = fechaEntre(new Date(Date.UTC(2024, 1, 1)), new Date(Date.UTC(2026, 10, 20)));
  const tipo = elegir(["presentacion", "presentacion", "firma", "club"]);
  const autor = elegir(AUTORES);
  eventos.push({ evento_id: `EV${String(i).padStart(3, "0")}`, tipo, titulo: `${tipo === "club" ? "Club de lectura" : tipo === "firma" ? "Firma" : "Presentación"} · ${autor}`, autor, fecha });
}
eventos.sort((a, b) => a.fecha - b.fecha);

// ---------- personas (la verdad) ----------
const quitarTildes = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");
const nombresUsados = new Set();
const telefonosUsados = new Set();
const emailsUsados = new Set();
function telefonoNuevo() {
  for (;;) {
    const t = `${elegir(["6", "6", "6", "7"])}${String(entero(0, 99999999)).padStart(8, "0")}`;
    if (!telefonosUsados.has(t)) { telefonosUsados.add(t); return t; }
  }
}
function emailNuevo(nombre, apellido) {
  for (;;) {
    const base = quitarTildes(`${nombre}.${apellido}`).toLowerCase().replace(/\s+/g, "");
    const e = `${base}${azar(0.5) ? entero(1, 99) : ""}@${elegir(DOMINIOS)}`;
    if (!emailsUsados.has(e)) { emailsUsados.add(e); return e; }
  }
}
function nombreNuevo(forzado) {
  for (;;) {
    const f = azar(0.5);
    const nombre = forzado?.nombre ?? elegir(f ? NOMBRES_F : NOMBRES_M);
    const a1 = forzado?.a1 ?? elegir(APELLIDOS);
    const a2 = forzado?.a2 ?? elegir(APELLIDOS);
    const completo = `${nombre} ${a1} ${a2}`;
    const clave = quitarTildes(completo).toLowerCase();
    if (forzado || !nombresUsados.has(clave)) { nombresUsados.add(clave); return { nombre, a1, a2, completo }; }
  }
}

const N_PERSONAS = 520;
const personas = [];
for (let i = 1; i <= N_PERSONAS; i++) {
  const n = nombreNuevo();
  const perfil = (() => {
    const r = rnd();
    if (r < 0.18) return "habitual";
    if (r < 0.43) return "ocasional";
    if (r < 0.68) return "unica";
    if (r < 0.78) return "dormido";
    return "potencial";
  })();
  const p = {
    id: `P${String(i).padStart(4, "0")}`,
    ...n,
    email: azar(0.85) ? emailNuevo(n.nombre, n.a1) : null,
    email2: null,
    telefono: azar(0.9) ? telefonoNuevo() : null,
    telefonoEventos: null, // si da otro teléfono en eventos
    cuentaWeb: azar(0.45),
    tarjeta: azar(0.55),
    vaAEventos: azar(0.22),
    perfil,
    trampas: [],
  };
  if (perfil === "potencial") {
    p.tarjeta = false; // sin compras: una tarjeta sin tickets no aparecería en ninguna fuente
    if (!p.cuentaWeb && !p.vaAEventos) {
      if (azar(0.5)) p.cuentaWeb = true;
      else p.vaAEventos = true;
    }
  }
  if (p.cuentaWeb && !p.email) p.email = emailNuevo(n.nombre, n.a1); // una cuenta web exige email
  if (p.tarjeta && !p.telefono) p.telefono = telefonoNuevo(); // la tarjeta se da de alta con móvil
  if (p.vaAEventos && !p.telefono) p.telefono = telefonoNuevo(); // la inscripción pide teléfono
  personas.push(p);
}

// ---------- trampas de identidad, metidas a propósito ----------
const libresDe = (filtro) => barajar(personas.filter((p) => p.trampas.length === 0 && filtro(p)));

// D1: 12 personas con dos emails y el mismo teléfono (misma persona: se debe fusionar).
for (const p of libresDe((p) => p.email && p.telefono && p.perfil !== "potencial").slice(0, 12)) {
  p.email2 = emailNuevo(p.nombre, p.a2);
  p.vaAEventos = true;
  p.cuentaWeb = true;
  p.altaConTelefono = true; // el teléfono aparece junto al primer email (alta) y junto al segundo (evento)
  p.trampas.push("dos_emails_mismo_telefono");
}
// D2: 4 parejas de personas DISTINTAS que comparten un teléfono familiar.
//     La segunda da el móvil de la primera en eventos, con su propio email.
{
  const candidatas = libresDe((p) => p.telefono && p.email && p.perfil !== "potencial");
  for (let k = 0; k < 4; k++) {
    const a = candidatas[2 * k], b = candidatas[2 * k + 1];
    b.telefonoEventos = a.telefono;
    b.vaAEventos = true;
    b.tarjeta = false;
    a.tarjeta = true; // el teléfono de a consta en el sistema por su tarjeta
    a.cuentaWeb = true;
    a.altaConTelefono = true; // y junto a su email, en el alta web
    b.emailSiempreEnEventos = true; // b da su propio email con el móvil de a
    a.trampas.push(`telefono_compartido_con:${b.id}`);
    b.trampas.push(`telefono_compartido_con:${a.id}`);
  }
}
// D3: 3 parejas de personas DISTINTAS que comparten email (cuenta familiar).
{
  const candidatas = libresDe((p) => p.email && p.perfil !== "potencial");
  for (let k = 0; k < 3; k++) {
    const a = candidatas[2 * k], b = candidatas[2 * k + 1];
    b.emailPedidos = a.email; // b compra online con el email de a
    b.cuentaWeb = false;
    a.cuentaWeb = true;
    a.trampas.push(`email_compartido_con:${b.id}`);
    b.trampas.push(`email_compartido_con:${a.id}`);
  }
}
// D4: 8 personas que cambiaron de móvil: en tienda usan el antiguo (tarjeta) y en
//     eventos el nuevo, sin email. Solo el nombre las une -> cola de revisión.
for (const p of libresDe((p) => p.perfil !== "potencial").slice(0, 8)) {
  p.tarjeta = true;
  if (!p.telefono) p.telefono = telefonoNuevo();
  p.telefonoEventos = telefonoNuevo();
  p.vaAEventos = true;
  p.sinEmailEnEventos = true;
  p.cuentaWeb = false;
  p.email = null;
  p.email2 = null;
  p.nombreCompletoEnEventos = true;
  p.trampas.push("cambio_de_telefono");
}
// D5: 5 parejas de HOMÓNIMOS: personas distintas con el mismo nombre completo.
{
  const candidatas = libresDe(() => true);
  for (let k = 0; k < 5; k++) {
    const a = candidatas[2 * k], b = candidatas[2 * k + 1];
    Object.assign(b, nombreNuevo({ nombre: a.nombre, a1: a.a1, a2: a.a2 }));
    if (!b.telefono) b.telefono = telefonoNuevo();
    b.tarjeta = true; // aparece en tienda con su nombre
    a.tarjeta = true;
    if (!a.telefono) a.telefono = telefonoNuevo();
    b.nombreCompletoEnEventos = true;
    a.nombreCompletoEnEventos = true;
    a.trampas.push(`homonimo_de:${b.id}`);
    b.trampas.push(`homonimo_de:${a.id}`);
  }
}

// ---------- variantes al escribir (los "defectos de formato") ----------
function variantePhone(t) {
  if (!t) return "";
  const f = entero(0, 5);
  if (f === 0) return t;
  if (f === 1) return `+34 ${t.slice(0, 3)} ${t.slice(3, 6)} ${t.slice(6)}`;
  if (f === 2) return `${t.slice(0, 3)}-${t.slice(3, 5)}-${t.slice(5, 7)}-${t.slice(7)}`;
  if (f === 3) return `0034${t}`;
  if (f === 4) return `(+34) ${t}`;
  return `${t.slice(0, 3)} ${t.slice(3, 5)} ${t.slice(5, 7)} ${t.slice(7)}`;
}
function varianteEmail(e) {
  let x = e;
  if (azar(0.2)) x = x.replace(/^./, (c) => c.toUpperCase()).replace(/@.*/, (d) => d.toUpperCase());
  if (azar(0.1)) x = x + " ";
  if (azar(0.05)) x = " " + x;
  return x;
}
function varianteNombre(p, fuente) {
  let n = p.completo;
  if (fuente === "evento" && !p.nombreCompletoEnEventos && azar(0.4)) n = `${p.nombre} ${p.a1}`; // sin segundo apellido
  if (n.startsWith("María ") && azar(0.3)) n = n.replace("María ", "Mª ");
  const f = entero(0, 4);
  if (f === 1) n = n.toUpperCase();
  if (f === 2) n = quitarTildes(n);
  if (f === 3) n = quitarTildes(n).toUpperCase();
  if (f === 4 && fuente === "evento") n = n.toLowerCase();
  if (azar(0.08)) n = n.replace(" ", "  ");
  if (azar(0.05)) n = n + " ";
  return n;
}

// ---------- fuentes ----------
const altas = [], pedidos = [], tickets = [], inscripciones = [];
const verdad = { generado_con_semilla: SEMILLA, fecha_referencia: iso(FECHA_REF), filas: {}, personas: {} };
const marcar = (fuente, id, persona, etiquetas = []) => { verdad.filas[`${fuente}:${id}`] = { persona, etiquetas: [...etiquetas] }; }; // copia: cada fila tiene sus propias etiquetas
let nAlta = 1, nPedido = 1, nLineaWeb = 1, nTicket = 1, nLineaTpv = 1, nInsc = 1;

function lineas(fecha) {
  const disp = librosDisponibles(fecha);
  return Array.from({ length: entero(1, 3) }, () => elegir(disp));
}

function compraWeb(p, fecha, email, etiquetas = []) {
  const pedido = `PW${String(nPedido++).padStart(5, "0")}`;
  for (const l of lineas(fecha)) {
    const id = `LW${String(nLineaWeb++).padStart(6, "0")}`;
    pedidos.push({ linea_id: id, pedido_id: pedido, email: varianteEmail(email), fecha: dmy(fecha), isbn: l.isbn, importe: precio().replace(".", ","), es_regalo: azar(0.12) ? "si" : "no" });
    marcar("web_pedido", id, p ? p.id : null, etiquetas);
  }
}
function compraTienda(p, fecha, conTarjeta, etiquetas = []) {
  const ticket = `TK${String(nTicket++).padStart(6, "0")}`;
  const momento = isoHora(fecha);
  for (const l of lineas(fecha)) {
    const id = `LT${String(nLineaTpv++).padStart(6, "0")}`;
    tickets.push({
      linea_id: id, ticket_id: ticket,
      num_tarjeta: conTarjeta ? p.numTarjeta : "",
      nombre_titular: conTarjeta ? varianteNombre(p, "tpv") : "",
      telefono_titular: conTarjeta ? variantePhone(p.telefono) : "",
      fecha: momento, isbn: l.isbn, importe: precio(),
    });
    marcar("tpv_ticket", id, conTarjeta ? p.id : null, conTarjeta ? etiquetas : ["venta_anonima", ...etiquetas]);
  }
}

let nTarjeta = 100001;
for (const p of personas) {
  if (p.tarjeta) p.numTarjeta = `LG-${nTarjeta++}`;

  // Fechas de compra según el perfil
  const compras = [];
  const hace6m = restarMeses(FECHA_REF, 6), hace9m = restarMeses(FECHA_REF, 9);
  if (p.perfil === "habitual") {
    for (let k = 0; k < entero(3, 5); k++) compras.push(fechaEntre(hace6m, FIN));
    for (let k = 0; k < entero(1, 6); k++) compras.push(fechaEntre(INICIO, hace6m));
  } else if (p.perfil === "ocasional") {
    for (let k = 0; k < entero(2, 4); k++) compras.push(fechaEntre(INICIO, FIN));
  } else if (p.perfil === "unica") {
    compras.push(fechaEntre(INICIO, FIN));
  } else if (p.perfil === "dormido") {
    for (let k = 0; k < entero(3, 6); k++) compras.push(fechaEntre(INICIO, sumarDias(hace9m, -20)));
  }
  compras.sort((a, b) => a - b);
  const primera = compras[0] ?? fechaEntre(INICIO, FIN);

  // Alta en la web (antes de su primera compra)
  if (p.cuentaWeb) {
    const id = `CW${String(nAlta++).padStart(5, "0")}`;
    const fecha = fechaEntre(INICIO, primera);
    altas.push({ cuenta_id: id, email: varianteEmail(p.email), nombre: varianteNombre(p, "web"), telefono: p.altaConTelefono || azar(0.4) ? variantePhone(p.telefono) : "", fecha_alta: iso(fecha), acepta_boletin: azar(0.55) ? "si" : "no" });
    marcar("web_alta", id, p.id);
  }

  // Compras
  const puedeWeb = Boolean(p.email || p.emailPedidos);
  for (const f of compras) {
    const web = puedeWeb && (!p.tarjeta || azar(0.5)) && (p.cuentaWeb || p.emailPedidos || azar(0.6));
    if (web) {
      let email = p.emailPedidos ?? p.email;
      const etiquetas = [];
      if (p.emailPedidos) etiquetas.push("email_compartido");
      if (p.email2 && azar(0.4)) { email = p.email2; etiquetas.push("segundo_email"); }
      compraWeb(p, f, email, etiquetas);
    } else if (p.tarjeta) {
      const olvido = azar(0.15);
      compraTienda(p, f, !olvido, olvido ? ["olvido_tarjeta"] : []);
    } else {
      compraTienda(p, f, false, ["cliente_sin_tarjeta"]);
    }
  }

  // Eventos
  if (p.vaAEventos) {
    const n = entero(1, 4);
    const ev = barajar(eventos).slice(0, n);
    for (const e of ev) {
      const id = `IN${String(nInsc++).padStart(5, "0")}`;
      let email = "";
      const etiquetas = [];
      if (p.email2) { email = p.email2; etiquetas.push("segundo_email"); }
      else if (!p.sinEmailEnEventos && p.email && (p.emailSiempreEnEventos || azar(0.45))) email = p.email;
      const tel = p.telefonoEventos ?? p.telefono;
      if (p.telefonoEventos && p.trampas.some((t) => t.startsWith("telefono_compartido"))) etiquetas.push("telefono_de_otra_persona");
      if (p.trampas.includes("cambio_de_telefono")) etiquetas.push("telefono_nuevo");
      const asistio = azar(0.8);
      inscripciones.push({ inscripcion_id: id, evento_id: e.evento_id, nombre: varianteNombre(p, "evento"), telefono: variantePhone(tel), email: email ? varianteEmail(email) : "", fecha_inscripcion: dmy(sumarDias(e.fecha, -entero(1, 20))), asistio: asistio ? "si" : "no", acepta_avisos: azar(0.6) ? "si" : "no" });
      marcar("evento_inscripcion", id, p.id, etiquetas);
      // Quien asiste a veces compra después un libro del autor
      if (asistio && azar(0.35) && (p.email || p.tarjeta)) {
        const delAutor = libros.filter((l) => l.autor === e.autor && publicadoEn(l, e.fecha));
        if (delAutor.length) {
          const f = min(sumarDias(e.fecha, entero(1, 30)), FIN);
          if (p.tarjeta) compraTienda(p, f, true, ["compra_tras_evento"]);
          else compraWeb(p, f, p.emailPedidos ?? p.email, ["compra_tras_evento"]);
        }
      }
    }
  }
  verdad.personas[p.id] = { nombre: p.completo, perfil: p.perfil, trampas: p.trampas };
}

// Ventas de paso: clientes que la librería no conoce (sin tarjeta, sin email).
for (let k = 0; k < 300; k++) {
  const ticket = `TK${String(nTicket++).padStart(6, "0")}`;
  const f = fechaEntre(INICIO, FIN);
  const momento = isoHora(f);
  for (const l of lineas(f)) {
    const id = `LT${String(nLineaTpv++).padStart(6, "0")}`;
    tickets.push({ linea_id: id, ticket_id: ticket, num_tarjeta: "", nombre_titular: "", telefono_titular: "", fecha: momento, isbn: l.isbn, importe: precio() });
    marcar("tpv_ticket", id, null, ["venta_anonima", "cliente_de_paso"]);
  }
}

// ---------- defectos de datos sueltos ----------
// No se aplican a personas con trampa de identidad, para que cada trampa se
// pueda comprobar por separado.
const conTrampa = new Set(personas.filter((p) => p.trampas.length).map((p) => p.id));
const sinTrampa = (fuente, idCol) => (r) => !conTrampa.has(verdad.filas[`${fuente}:${r[idCol]}`].persona);
const contar = {};
const anotar = (k, n = 1) => (contar[k] = (contar[k] ?? 0) + n);

// Emails rotos en altas (6 con teléfono, 4 sin teléfono -> sin forma de identificarlas)
for (const a of barajar(altas.filter((a) => a.telefono).filter(sinTrampa("web_alta", "cuenta_id"))).slice(0, 6)) { a.email = a.email.trim().replace(/@.*/, "@"); verdad.filas[`web_alta:${a.cuenta_id}`].etiquetas.push("email_roto"); anotar("email_roto_alta_con_telefono"); }
for (const a of barajar(altas.filter((a) => !a.telefono).filter(sinTrampa("web_alta", "cuenta_id"))).slice(0, 4)) { a.email = a.email.trim().replace("@", "."); verdad.filas[`web_alta:${a.cuenta_id}`].etiquetas.push("email_roto"); anotar("email_roto_alta_sin_telefono"); }
// Emails rotos en pedidos (5 líneas)
for (const l of barajar(pedidos.filter(sinTrampa("web_pedido", "linea_id"))).slice(0, 5)) { l.email = l.email.trim().replace(/\.(com|org|net)$/i, ""); l.email = l.email.replace(/@.*/, "@"); verdad.filas[`web_pedido:${l.linea_id}`].etiquetas.push("email_roto"); anotar("email_roto_pedido"); }
// Teléfono escrito en el campo nombre (8 líneas de caja)
const conTrampaDeNombre = new Set(personas.filter((p) => p.trampas.some((x) => x === "cambio_de_telefono" || x.startsWith("homonimo_de"))).map((p) => p.id));
for (const t of barajar(tickets.filter((t) => t.num_tarjeta && !conTrampaDeNombre.has(verdad.filas[`tpv_ticket:${t.linea_id}`].persona))).slice(0, 8)) { t.nombre_titular = t.telefono_titular.replace(/\D/g, ""); verdad.filas[`tpv_ticket:${t.linea_id}`].etiquetas.push("telefono_en_nombre"); anotar("telefono_en_campo_nombre"); }
// Teléfono incompleto en inscripciones sin email (6)
for (const ins of barajar(inscripciones.filter((i) => !i.email).filter(sinTrampa("evento_inscripcion", "inscripcion_id"))).slice(0, 6)) { ins.telefono = ins.telefono.replace(/(\d\D*){3}$/, "").trim(); verdad.filas[`evento_inscripcion:${ins.inscripcion_id}`].etiquetas.push("telefono_incompleto"); anotar("telefono_incompleto_sin_email"); }
// Fechas imposibles (3 en pedidos, 2 en inscripciones)
for (const l of barajar(pedidos).slice(0, 3)) { l.fecha = "31/02/2026"; verdad.filas[`web_pedido:${l.linea_id}`].etiquetas.push("fecha_imposible"); anotar("fecha_imposible_pedido"); }
for (const ins of barajar(inscripciones).slice(0, 2)) { ins.fecha_inscripcion = "31/02/2026"; verdad.filas[`evento_inscripcion:${ins.inscripcion_id}`].etiquetas.push("fecha_imposible"); anotar("fecha_imposible_inscripcion"); }
// Inscripciones duplicadas: misma persona, mismo evento, otro nº de inscripción (10)
for (const ins of barajar(inscripciones).slice(0, 10)) {
  const id = `IN${String(nInsc++).padStart(5, "0")}`;
  inscripciones.push({ ...ins, inscripcion_id: id });
  const orig = verdad.filas[`evento_inscripcion:${ins.inscripcion_id}`];
  marcar("evento_inscripcion", id, orig.persona, [...orig.etiquetas, `duplicado_de:${ins.inscripcion_id}`]);
  anotar("inscripcion_duplicada");
}

// ---------- escribir ----------
const csv = (filas, cols) => [cols.join(","), ...filas.map((f) => cols.map((c) => {
  const v = f[c] ?? "";
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}).join(","))].join("\n") + "\n";

mkdirSync("data", { recursive: true });
const ordenarPor = (k) => (a, b) => (a[k] < b[k] ? -1 : 1);
writeFileSync("data/web_altas.csv", csv(altas.sort(ordenarPor("cuenta_id")), ["cuenta_id", "email", "nombre", "telefono", "fecha_alta", "acepta_boletin"]));
writeFileSync("data/web_pedidos.csv", csv(pedidos.sort(ordenarPor("linea_id")), ["linea_id", "pedido_id", "email", "fecha", "isbn", "importe", "es_regalo"]));
writeFileSync("data/tpv_tickets.csv", csv(tickets.sort(ordenarPor("linea_id")), ["linea_id", "ticket_id", "num_tarjeta", "nombre_titular", "telefono_titular", "fecha", "isbn", "importe"]));
writeFileSync("data/eventos_inscripciones.csv", csv(inscripciones.sort(ordenarPor("inscripcion_id")), ["inscripcion_id", "evento_id", "nombre", "telefono", "email", "fecha_inscripcion", "asistio", "acepta_avisos"]));
writeFileSync("data/libros.csv", csv(libros, ["isbn", "titulo", "autor", "genero", "saga", "tomo", "fecha_publicacion"]));
writeFileSync("data/eventos.csv", csv(eventos.map((e) => ({ ...e, fecha: `${iso(e.fecha)} 19:00` })), ["evento_id", "tipo", "titulo", "autor", "fecha"]));
writeFileSync("data/verdad.json", JSON.stringify(verdad, null, 1) + "\n");

// ---------- defectos.md: todo contado sobre los archivos generados ----------
const filas = Object.values(verdad.filas);
const conEtiqueta = (e) => filas.filter((f) => f.etiquetas.some((x) => x === e || x.startsWith(e))).length;
const personasCon = (t) => personas.filter((p) => p.trampas.some((x) => x.startsWith(t))).length;
const apareceEn = {};
for (const [k, f] of Object.entries(verdad.filas)) if (f.persona) (apareceEn[f.persona] ??= new Set()).add(k.split(":")[0]);
const visibles = Object.keys(apareceEn).length;
const enVarias = Object.values(apareceEn).filter((s) => s.size > 1).length;
const tpvAnon = tickets.filter((t) => !t.num_tarjeta).length;

const md = `# Defectos inyectados · datos inventados

Generado por \`scripts/generar-datos.mjs\` con semilla ${SEMILLA}. **Todas las cifras
las cuenta el propio script sobre los archivos que escribe**; no son una
declaración hecha a mano. Fecha de referencia del CRM: ${iso(FECHA_REF)}.

## Volumen

| Archivo | Filas |
|---|---|
| web_altas.csv | ${altas.length} |
| web_pedidos.csv (líneas) | ${pedidos.length} |
| tpv_tickets.csv (líneas) | ${tickets.length} |
| eventos_inscripciones.csv | ${inscripciones.length} |
| libros.csv | ${libros.length} |
| eventos.csv | ${eventos.length} |

- Personas reales en la verdad: **${personas.length}**; visibles en alguna fuente identificable: **${visibles}**.
- Personas que aparecen en **más de una fuente**: **${enVarias}**.
- Líneas de caja **anónimas** (sin tarjeta de lector): **${tpvAnon}** de ${tickets.length}
  (${conEtiqueta("cliente_de_paso")} de clientes de paso, ${conEtiqueta("olvido_tarjeta")} de socios que olvidaron la tarjeta,
  ${conEtiqueta("cliente_sin_tarjeta")} de clientes conocidos sin tarjeta).

## Trampas de identidad (por persona)

| Trampa | Personas | Qué debería hacer la regla |
|---|---|---|
| Dos emails, mismo teléfono (misma persona) | ${personasCon("dos_emails_mismo_telefono")} | Pasada 3: fusionar y marcar |
| Teléfono familiar compartido (personas distintas) | ${personasCon("telefono_compartido_con")} (${personasCon("telefono_compartido_con") / 2} parejas) | Pasada 3 las fusionará **por error**; quedan marcadas para revisar |
| Email familiar compartido (personas distintas) | ${personasCon("email_compartido_con")} (${personasCon("email_compartido_con") / 2} parejas) | Pasada 1 las fusionará **por error y sin marca**: límite conocido de la regla |
| Cambio de móvil (misma persona, solo coincide el nombre) | ${personasCon("cambio_de_telefono")} | Pasada 4: no fusionar; cola de revisión |
| Homónimos (personas distintas, mismo nombre) | ${personasCon("homonimo_de")} (${personasCon("homonimo_de") / 2} parejas) | Pasada 4: no fusionar; cola de revisión |

## Defectos de datos (por fila)

| Defecto | Filas |
|---|---|
| Email roto en altas web, con teléfono | ${contar.email_roto_alta_con_telefono ?? 0} |
| Email roto en altas web, sin teléfono (no identificables) | ${contar.email_roto_alta_sin_telefono ?? 0} |
| Email roto en pedidos web (no identificables) | ${contar.email_roto_pedido ?? 0} |
| Teléfono escrito en el campo nombre (caja) | ${contar.telefono_en_campo_nombre ?? 0} |
| Teléfono incompleto en inscripciones sin email | ${contar.telefono_incompleto_sin_email ?? 0} |
| Fecha imposible (31/02) en pedidos | ${contar.fecha_imposible_pedido ?? 0} |
| Fecha imposible (31/02) en inscripciones | ${contar.fecha_imposible_inscripcion ?? 0} |
| Inscripción duplicada (mismo evento, otro nº) | ${contar.inscripcion_duplicada ?? 0} |

## Defectos de formato (en todas las fuentes, sin recuento exacto)

- Emails con mayúsculas y espacios delante o detrás.
- Teléfonos en seis formatos: \`612345678\`, \`+34 612 345 678\`, \`612-34-56-78\`,
  \`0034612345678\`, \`(+34) 612345678\`, \`612 34 56 78\`.
- Nombres en mayúsculas, sin tildes, en minúsculas, con dobles espacios, con "Mª",
  y en eventos a veces sin segundo apellido.
- Fechas en tres formatos según la fuente: \`yyyy-mm-dd\` (altas),
  \`dd/mm/yyyy\` (pedidos, inscripciones), \`yyyy-mm-dd hh:mm\` (caja).
- Importes con coma decimal en pedidos web y con punto en caja.
`;
writeFileSync("data/defectos.md", md);
console.log(md);
