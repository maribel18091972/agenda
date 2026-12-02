// Referencias al formulario, al listado y al almacenamiento local.
const formulario = document.querySelector("#formulario");
const nombre = document.querySelector("#nombre");
const lista = document.querySelector("#eventos");
const estadoVacio = document.querySelector("#sin-eventos");
const mensaje = document.querySelector("#mensaje");
const clave = "agenda.eventos";
const formatoFecha = new Intl.DateTimeFormat("es-PE", {
  dateStyle: "long",
  timeZone: "UTC",
});

let eventos = [];
try {
  const guardados = JSON.parse(localStorage.getItem(clave));
  if (Array.isArray(guardados)) eventos = guardados;
} catch {
  mensaje.textContent = "No se pudieron recuperar los eventos guardados.";
}

// Las acciones comparten el mismo almacenamiento y aviso.
function guardarEventos(confirmacion) {
  try {
    localStorage.setItem(clave, JSON.stringify(eventos));
    mensaje.textContent = confirmacion;
  } catch {
    mensaje.textContent = "Cambio aplicado para esta sesión. El navegador no pudo guardarlo.";
  }
}

function crearBoton(icono, etiqueta, tipo = "button") {
  const boton = document.createElement("button");
  boton.type = tipo;
  boton.className = "boton-icono";
  boton.textContent = icono;
  boton.title = etiqueta;
  boton.setAttribute("aria-label", etiqueta);
  return boton;
}

// Mueve la fila existente para conservar sus controles y su estado de edición.
function moverFila(item, destino) {
  if (!destino || destino === item) return;

  const filas = Array.from(lista.children);
  const origen = filas.indexOf(item);
  const posicion = filas.indexOf(destino);
  const [evento] = eventos.splice(origen, 1);
  eventos.splice(posicion, 0, evento);
  lista.insertBefore(item, posicion > origen ? destino.nextElementSibling : destino);
  guardarEventos(`Evento movido a la posición ${posicion + 1} de ${eventos.length}.`);
}

// El asa admite arrastre con ratón o táctil y flechas al recibir el foco.
function configurarAsa(asa, item) {
  let puntero = null;
  let destino = null;

  function marcarDestino(y) {
    destino?.classList.remove("destino-evento");
    const filas = Array.from(lista.children);
    destino = filas.find((fila) => y < fila.getBoundingClientRect().bottom) || filas.at(-1);
    if (destino !== item) destino.classList.add("destino-evento");
  }

  function limpiarArrastre() {
    puntero = null;
    destino?.classList.remove("destino-evento");
    destino = null;
    item.classList.remove("arrastrando");
  }

  asa.addEventListener("pointerdown", (accion) => {
    if (!accion.isPrimary || accion.button !== 0 || eventos.length < 2) return;
    puntero = accion.pointerId;
    asa.setPointerCapture(puntero);
    item.classList.add("arrastrando");
  });

  asa.addEventListener("pointermove", (accion) => {
    if (accion.pointerId === puntero) marcarDestino(accion.clientY);
  });

  asa.addEventListener("pointerup", (accion) => {
    if (accion.pointerId !== puntero) return;
    if (destino) marcarDestino(accion.clientY);
    const filaDestino = destino;
    limpiarArrastre();
    moverFila(item, filaDestino);
    asa.focus();
  });

  asa.addEventListener("pointercancel", limpiarArrastre);
  asa.addEventListener("lostpointercapture", limpiarArrastre);

  asa.addEventListener("keydown", (accion) => {
    if (accion.key !== "ArrowUp" && accion.key !== "ArrowDown") return;
    accion.preventDefault();
    const vecino = accion.key === "ArrowUp" ? item.previousElementSibling : item.nextElementSibling;
    moverFila(item, vecino);
    asa.focus();
  });
}

// Cada fila administra su edición sin reconstruir las demás.
function agregarFila(evento) {
  const item = document.createElement("li");
  item.className = "evento";
  const fila = document.createElement("form");
  fila.className = "fila-evento";
  const titulo = document.createElement("h3");
  titulo.textContent = evento.nombre;
  const editor = document.createElement("input");
  editor.required = true;
  editor.maxLength = nombre.maxLength;
  editor.setAttribute("aria-label", "Nombre del evento");

  const asa = crearBoton("⠿", "Reordenar evento. Arrastra o usa las flechas arriba y abajo.");
  asa.classList.add("asa-evento");
  configurarAsa(asa, item);
  const editar = crearBoton("✏️", "Editar evento");
  const guardar = crearBoton("💾", "Guardar cambios", "submit");
  const eliminar = crearBoton("🗑️", "Eliminar evento");

  editar.addEventListener("click", () => {
    editor.value = evento.nombre;
    editor.setCustomValidity("");
    fila.replaceChildren(asa, editor, guardar, eliminar);
    editor.focus();
    editor.select();
  });

  editor.addEventListener("input", () => editor.setCustomValidity(""));
  fila.addEventListener("submit", (accion) => {
    accion.preventDefault();
    const nuevoNombre = validarNombre(editor);
    if (!nuevoNombre) return;

    evento.nombre = nuevoNombre;
    titulo.textContent = nuevoNombre;
    guardarEventos("Evento actualizado.");
    fila.replaceChildren(asa, titulo, editar, eliminar);
    editar.focus();
  });

  eliminar.addEventListener("click", () => {
    const vecino = item.nextElementSibling || item.previousElementSibling;
    eventos.splice(eventos.indexOf(evento), 1);
    item.remove();
    estadoVacio.hidden = eventos.length > 0;
    guardarEventos("Evento eliminado.");
    (vecino?.querySelector("button") || nombre).focus();
  });

  fila.append(asa, titulo, editar, eliminar);
  item.append(fila);

  // Los eventos anteriores conservan los datos registrados con el formulario original.
  if (evento.fecha) {
    const fecha = document.createElement("time");
    fecha.dateTime = evento.hora ? evento.fecha + "T" + evento.hora : evento.fecha;
    fecha.textContent = formatoFecha.format(new Date(evento.fecha + "T00:00:00Z"));
    if (evento.hora) fecha.textContent += " · " + evento.hora;

    item.append(fecha);
  }
  if (evento.descripcion) {
    const descripcion = document.createElement("p");
    descripcion.textContent = evento.descripcion;
    item.append(descripcion);
  }
  lista.append(item);
  estadoVacio.hidden = true;
}

// El alta y la edición rechazan también los nombres que solo contienen espacios.
function validarNombre(campo) {
  const valor = campo.value.trim();
  if (!valor) {
    campo.setCustomValidity("Escribe el nombre del evento.");
    campo.reportValidity();
  }
  return valor;
}

nombre.addEventListener("input", () => nombre.setCustomValidity(""));

formulario.addEventListener("submit", (accion) => {
  accion.preventDefault();
  const nombreEvento = validarNombre(nombre);
  if (!nombreEvento) return;

  const evento = { nombre: nombreEvento };
  eventos.push(evento);
  guardarEventos("Evento agregado.");
  agregarFila(evento);
  formulario.reset();
  nombre.focus();
});

eventos.forEach(agregarFila);
