/* Formulario CTP v0.1 — borrador local.
 * Los registros se guardan en el navegador (localStorage) mientras no exista el backend en AWS.
 * El botón "Consultar RNMC" llama a /api/rnmc/<expediente>; si el backend no existe, avisa y no bloquea.
 */
(() => {
  const C = window.CATALOGOS;
  const F = window.FUNCIONARIOS || { jefesTurno: [], veedores: [], digitadores: [] };
  const CLAVE = 'ctp.registros.v1';
  const form = document.getElementById('form-ctp');
  const $ = (sel, raiz = document) => raiz.querySelector(sel);
  const campo = (n) => form.elements[n];

  // Columnas del Excel original, en el mismo orden, para exportar compatible.
  const COLUMNAS = [
    ['fecha', 'FECHA'], ['horaComparendo', 'HORA DE COMPARENDO'], ['horaIngreso', 'HORA DE INGRESO CTP'],
    ['formato', '# DE FORMATO'], ['estacion', 'ESTACIÓN'], ['nombres', 'NOMBRES Y APELLIDOS'],
    ['documento', 'DOCUMENTO'], ['nacionalidad', 'NACIONALIDAD'], ['fechaNacimiento', 'FECHA DE NACIMIENTO'],
    ['edad', 'EDAD'], ['genero', 'GÉNERO'], ['ocupacion', 'OCUPACIÓN'], ['nivelAcademico', 'NIVEL ACADÉMICO'],
    ['adultoMayor', 'ADULTO MAYOR'], ['afrocolombiano', 'AFROCOLOMBIANO'], ['capacidadesDiversas', 'CAPACIDADES DIVERSAS'],
    ['poblacionDiversa', 'POBLACIÓN DIVERSA'], ['habitanteCalle', 'HABITANTE DE CL.'], ['indigena', 'INDÍGENA'],
    ['motivo', 'MOTIVO DEL TRASLADO'], ['direccionResidencia', 'DIRECCIÓN DE RESIDENCIA'], ['municipio', 'MUNICIPIO'],
    ['familiar', 'FAMILIAR O ALLEGADO'], ['vinculo', 'VINCULO CON EL TRASLADADO'], ['telefonoContacto', 'TELÉFONO DE CONTACTO'],
    ['direccionProcedencia', 'DIRECCIÓN DE PROCEDENCIA'], ['distrito', 'DISTRITO'], ['cuadrante', 'CUADRANTE'],
    ['celularPolicia', 'CELULAR POLICÍA'], ['policia', 'POLICIA QUE REALIZA EL TRASLADO'],
    ['comparendo', 'COMPARENDO O EXPEDIENTE'], ['articulo', 'ARTICULO'], ['jefeTurno', 'JEFE DE TURNO'],
    ['veedor', 'FUNCIONARIO DE MINISTERIO PUBLICO VEEDOR DEL INGRESO'], ['digitador', 'DIGITADOR'], ['hechos', 'HECHOS'],
    ['horaRetiro', 'HORA DEL RETIRO'], ['condicionRetiro', 'CONDICIÓN DEL RETIRO'],
    ['familiarEntrega', 'FAMILIAR O ALLEGADO A QUIEN SE LE ENTREGA EL CIUDADANO'], ['tipoDocumento', 'TIPO DE DOCUMENTO'],
  ];
  const CHECKS = ['adultoMayor', 'afrocolombiano', 'capacidadesDiversas', 'poblacionDiversa', 'habitanteCalle', 'indigena'];
  const RETIRO_FAMILIAR = 'SE RETIRA EN COMPAÑÍA DE FAMILIAR';
  const FOTOS_ACTIVAS = false; // fotos desactivadas por ahora
  const RNMC_ACTIVO = false; // consulta RNMC desactivada temporalmente
  if (!RNMC_ACTIVO) $('#btn-rnmc').hidden = true;
  if (!FOTOS_ACTIVAS) form.querySelectorAll('.campo-foto').forEach((el) => { el.hidden = true; });

  // ---------- Listas ----------
  function llenarSelect(sel, items) {
    sel.innerHTML = '<option value="">Seleccione…</option>' + items.map((it) => {
      const [valor, texto] = Array.isArray(it) ? it : [it, it];
      return `<option value="${esc(valor)}">${esc(texto)}</option>`;
    }).join('');
  }
  document.querySelectorAll('select[data-catalogo]').forEach((s) => llenarSelect(s, C[s.dataset.catalogo] || []));
  document.querySelectorAll('select[data-funcionarios]').forEach((s) => {
    const lista = F[s.dataset.funcionarios] || [];
    llenarSelect(s, lista);
    if (!lista.length) s.insertAdjacentHTML('beforeend', '<option disabled>(sin funcionarios configurados)</option>');
  });
  const datalist = (id, items) => { $(id).innerHTML = items.map((v) => `<option value="${esc(v)}">`).join(''); };
  datalist('#lista-ocupaciones', C.ocupaciones);
  datalist('#lista-cuadrantes', C.cuadrantes);
  datalist('#lista-municipios', C.municipios);

  // ---------- Valores por defecto ----------
  function porDefecto() {
    const ahora = new Date();
    campo('fecha').value = isoFecha(ahora);
    campo('horaIngreso').value = ahora.toTimeString().slice(0, 5);
    campo('articulo').value = '155';
    campo('tipoDocumento').value = 'CEDULA DE CIUDADANIA';
    campo('nacionalidad').value = 'COLOMBIA';
    campo('vinculo').value = 'NO APORTA';
    const ultimoDigitador = localStorage.getItem('ctp.digitador');
    if (ultimoDigitador) campo('digitador').value = ultimoDigitador;
    campo('formato').value = '(se asigna al guardar)';
    actualizarDependientes();
  }

  // ---------- Reglas entre campos ----------
  function calcularEdad() {
    const fn = campo('fechaNacimiento').value;
    if (!fn) return;
    const n = new Date(fn + 'T00:00'), ref = new Date((campo('fecha').value || isoFecha(new Date())) + 'T00:00');
    let edad = ref.getFullYear() - n.getFullYear();
    if (ref < new Date(ref.getFullYear(), n.getMonth(), n.getDate())) edad--;
    campo('edad').value = edad >= 0 ? edad : '';
  }
  function actualizarDependientes() {
    const noAporta = campo('nacimientoNoAporta').checked;
    campo('fechaNacimiento').disabled = noAporta;
    if (noAporta) campo('fechaNacimiento').value = '';
    const auto = !!campo('fechaNacimiento').value;
    campo('edad').readOnly = auto;
    campo('edad').classList.toggle('solo-lectura', auto);
    $('#ayuda-edad').textContent = auto ? 'Calculada con la fecha de nacimiento' : 'Escriba la edad aproximada';
    const edad = Number(campo('edad').value);
    if (campo('edad').value !== '' && edad >= 60) campo('adultoMayor').checked = true;

    const sinRes = campo('residenciaNoAporta').checked;
    campo('direccionResidencia').disabled = sinRes;
    if (sinRes) campo('direccionResidencia').value = 'NO APORTA';
    else if (campo('direccionResidencia').value === 'NO APORTA') campo('direccionResidencia').value = '';

    // Foto de ingreso (la de salida se toma en el panel de salida)
    campo('fotoIngresoArchivo').required = FOTOS_ACTIVAS && !campo('fotoIngreso').value;
    ['fotoIngreso'].forEach((n) => {
      const img = $(`#previa-${n}`);
      img.hidden = !campo(n).value;
      if (campo(n).value) img.src = campo(n).value; else img.removeAttribute('src');
    });

    $('#conteo-hechos').textContent = campo('hechos').value.trim().length;
  }
  form.addEventListener('input', (e) => {
    if (['fechaNacimiento', 'fecha'].includes(e.target.name)) calcularEdad();
    if (e.target.classList.contains('invalido')) validarCampo(e.target);
    actualizarDependientes();
  });
  form.addEventListener('change', actualizarDependientes);

  // ---------- Fotos ----------
  // Se reducen a máx. 1280 px en JPEG para que quepan; en producción irán a S3.
  function reducirFoto(archivo) {
    return new Promise((ok, mal) => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 1280 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(img.src);
        ok(c.toDataURL('image/jpeg', 0.7));
      };
      img.onerror = mal;
      img.src = URL.createObjectURL(archivo);
    });
  }
  form.querySelectorAll('[data-foto]').forEach((inp) => inp.addEventListener('change', async () => {
    const destino = campo(inp.dataset.foto);
    if (!inp.files[0]) return;
    try { destino.value = await reducirFoto(inp.files[0]); }
    catch { destino.value = ''; avisar('No se pudo leer la imagen'); }
    actualizarDependientes();
    validarCampo(inp);
  }));

  // ---------- Validación ----------
  function mensajeError(el) {
    const v = el.validity;
    if (v.valueMissing) return 'Obligatorio';
    if (v.patternMismatch) {
      if (el.name === 'comparendo') return 'Use el formato 05-001-6-AAAA-número';
      if (el.name === 'celularPolicia') return 'Debe tener 10 dígitos';
      if (el.name === 'telefonoContacto') return 'Entre 7 y 10 dígitos';
      return 'Formato no válido';
    }
    if (v.tooShort) return `Mínimo ${el.minLength} caracteres`;
    if (v.rangeUnderflow || v.rangeOverflow) return 'Valor fuera de rango';
    return el.validationMessage;
  }
  function validarCampo(el) {
    const cont = el.closest('.campo');
    let msg = cont && cont.querySelector('.msg-error');
    const ok = el.disabled || el.checkValidity();
    el.classList.toggle('invalido', !ok);
    if (!cont) return ok;
    if (!ok) {
      if (!msg) { msg = document.createElement('span'); msg.className = 'msg-error'; cont.appendChild(msg); }
      msg.textContent = mensajeError(el);
    } else if (msg) msg.remove();
    return ok;
  }
  function validarTodo() {
    actualizarDependientes();
    const malos = [...form.elements].filter((el) => el.name && el.willValidate && !validarCampo(el));
    // Regla: documento duplicado el mismo día
    const r = leerRegistros().find((x) => x.documento === campo('documento').value.trim() && x.fecha === campo('fecha').value && x.id !== campo('id').value);
    if (r && !confirm(`Ya existe un ingreso de este documento hoy (formato ${r.formato}). ¿Guardar de todos modos?`)) return false;
    $('#resumen-errores').textContent = malos.length ? `Faltan o hay errores en ${malos.length} campo(s).` : '';
    if (malos.length) { malos[0].focus(); malos[0].scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    return malos.length === 0;
  }

  // ---------- Guardado (local por ahora) ----------
  const leerRegistros = () => JSON.parse(localStorage.getItem(CLAVE) || '[]');
  const escribirRegistros = (rs) => localStorage.setItem(CLAVE, JSON.stringify(rs));
  function siguienteFormato(rs) {
    return String(rs.reduce((m, r) => Math.max(m, Number(r.formato) || 0), 0) + 1);
  }
  function datosFormulario() {
    const d = {};
    COLUMNAS.forEach(([k]) => {
      const el = campo(k);
      if (!el) return;
      if (CHECKS.includes(k)) d[k] = el.checked ? 'X' : '';
      else d[k] = el.classList.contains('mayus') ? el.value.trim().toUpperCase() : el.value.trim();
    });
    if (campo('nacimientoNoAporta').checked) d.fechaNacimiento = 'NO APORTA';
    d.fotoIngreso = campo('fotoIngreso').value;
    d.id = campo('id').value || crypto.randomUUID();
    return d;
  }
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!validarTodo()) return;
    const rs = leerRegistros();
    const d = datosFormulario();
    const i = rs.findIndex((r) => r.id === d.id);
    if (i >= 0) { d.formato = rs[i].formato; d.creado = rs[i].creado; rs[i] = { ...rs[i], ...d }; } // conserva datos de la salida
    else { d.formato = siguienteFormato(rs); d.creado = new Date().toISOString(); rs.push(d); }
    d.actualizado = new Date().toISOString();
    try { escribirRegistros(rs); }
    catch { avisar('No hay espacio en el navegador para guardar más fotos. Exporte y libere registros.'); return; }
    localStorage.setItem('ctp.digitador', d.digitador);
    avisar(i >= 0 ? `Registro ${d.formato} actualizado` : `Ingreso guardado con formato ${d.formato}`);
    limpiar();
    pintarRegistros();
    pintarActivos();
  });
  function limpiar() {
    form.reset();
    campo('id').value = '';
    campo('fotoIngreso').value = '';
    form.querySelectorAll('.invalido').forEach((el) => el.classList.remove('invalido', 'autollenado'));
    form.querySelectorAll('.autollenado').forEach((el) => el.classList.remove('autollenado'));
    form.querySelectorAll('.msg-error').forEach((m) => m.remove());
    $('#resumen-errores').textContent = '';
    $('#estado-rnmc').textContent = 'Formato: 05-001-6-AAAA-número';
    $('#estado-rnmc').className = 'ayuda';
    $('#btn-guardar').textContent = 'Guardar ingreso';
    porDefecto();
  }
  $('#btn-limpiar').addEventListener('click', () => { if (confirm('¿Borrar lo escrito en el formulario?')) limpiar(); });

  function cargarEnFormulario(id) {
    const r = leerRegistros().find((x) => x.id === id);
    if (!r) return;
    limpiar();
    Object.entries(r).forEach(([k, v]) => {
      const el = campo(k);
      if (!el) return;
      if (CHECKS.includes(k)) el.checked = v === 'X';
      else if (k === 'fechaNacimiento' && v === 'NO APORTA') campo('nacimientoNoAporta').checked = true;
      else el.value = v;
    });
    campo('residenciaNoAporta').checked = r.direccionResidencia === 'NO APORTA';
    actualizarDependientes();
    $('#btn-guardar').textContent = `Actualizar formato ${r.formato}`;
    mostrarVista('formulario');
  }

  // ---------- RNMC ----------
  $('#btn-rnmc').addEventListener('click', async () => {
    const el = campo('comparendo');
    const estado = $('#estado-rnmc');
    if (!validarCampo(el)) return;
    const btn = $('#btn-rnmc');
    btn.disabled = true; estado.className = 'ayuda'; estado.textContent = 'Consultando RNMC…';
    try {
      const resp = await fetch(`/api/rnmc/${encodeURIComponent(el.value.trim())}`, { headers: { Accept: 'application/json' } });
      const esJson = (resp.headers.get('content-type') || '').includes('json');
      if (!esJson) throw new Error('SIN_BACKEND'); // el backend real siempre responde JSON
      if (resp.status === 404) throw new Error('El expediente no aparece en el RNMC');
      if (!resp.ok) throw new Error('El RNMC no respondió. Intente de nuevo o diligencie a mano.');
      const d = await resp.json(); // { documento, tipoDocumento, nombres, fecha, articulo }
      const mapa = { documento: d.documento, tipoDocumento: d.tipoDocumento, nombres: d.nombres, fecha: d.fecha, articulo: d.articulo };
      Object.entries(mapa).forEach(([k, v]) => { if (v) { campo(k).value = v; campo(k).classList.add('autollenado'); validarCampo(campo(k)); } });
      estado.className = 'ayuda ok'; estado.textContent = 'Datos traídos del RNMC (en verde). Verifíquelos.';
      calcularEdad(); actualizarDependientes();
    } catch (err) {
      estado.className = 'ayuda mal';
      estado.textContent = err.message === 'SIN_BACKEND' || err instanceof TypeError
        ? 'Consulta RNMC no disponible todavía (falta el backend). Diligencie a mano.'
        : err.message;
    } finally { btn.disabled = false; }
  });

  // ---------- Vista de registros ----------
  function pintarRegistros() {
    const q = $('#buscar').value.trim().toUpperCase();
    const soloPend = $('#solo-pendientes').checked;
    const rs = leerRegistros();
    const filas = rs.slice().reverse().filter((r) =>
      (!soloPend || !r.horaRetiro) && (!q || [r.documento, r.nombres, r.comparendo, r.formato].some((v) => (v || '').toUpperCase().includes(q))));
    $('#cuerpo-registros').innerHTML = filas.map((r) => `
      <tr>
        <td>${esc(r.formato)}</td><td>${esc(r.fecha)}</td><td>${esc(r.horaIngreso)}</td><td>${esc(r.documento)}</td>
        <td>${esc(r.nombres)}</td><td>${esc(r.estacion)}</td><td>${esc((r.motivo || '').slice(0, 40))}</td>
        <td>${r.horaRetiro ? `<span class="estado cerrado">${esc(r.horaRetiro)}</span>` : '<span class="estado pendiente">Pendiente</span>'}</td>
        <td><button type="button" class="secundario" data-editar="${esc(r.id)}">${r.horaRetiro ? 'Ver / editar' : 'Registrar salida'}</button></td>
      </tr>`).join('');
    $('#sin-registros').hidden = filas.length > 0;
  }
  $('#cuerpo-registros').addEventListener('click', (e) => {
    const id = e.target.dataset.editar;
    if (!id) return;
    const r = leerRegistros().find((x) => x.id === id);
    if (r && !r.horaRetiro) abrirSalida(id); else cargarEnFormulario(id);
  });

  // ---------- Activos (personas en el CTP) ----------
  const fechaIngreso = (r) => new Date(`${r.fecha}T${r.horaIngreso || '00:00'}`);
  const minutosDesde = (r) => Math.max(0, Math.floor((Date.now() - fechaIngreso(r)) / 60000));
  const fmtDuracion = (m) => `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`;
  const nivel = (m) => (m >= 11 * 60 ? 'critico' : m >= 8 * 60 ? 'alerta' : 'normal');
  function pintarActivos() {
    const activos = leerRegistros().filter((r) => !r.horaRetiro)
      .map((r) => ({ r, m: minutosDesde(r) })).sort((a, b) => b.m - a.m);
    const pill = $('#contador-activos');
    pill.hidden = !activos.length; pill.textContent = activos.length;
    pill.style.background = activos.some((a) => a.m >= 11 * 60) ? 'var(--error)' : '';
    $('#cuerpo-activos').innerHTML = activos.map(({ r, m }) => `
      <tr class="${nivel(m)}" data-salida="${esc(r.id)}">
        <td class="tiempo">${fmtDuracion(m)}</td><td>${esc(r.horaIngreso)}</td><td>${esc(r.formato)}</td>
        <td>${esc(r.nombres)}</td><td>${esc(r.documento)}</td><td>${esc((r.motivo || '').slice(0, 45))}</td>
        <td><button type="button" class="secundario" data-salida="${esc(r.id)}">Registrar salida</button></td>
      </tr>`).join('');
    $('#sin-activos').hidden = activos.length > 0;
  }
  $('#cuerpo-activos').addEventListener('click', (e) => {
    const fila = e.target.closest('[data-salida]');
    if (fila) abrirSalida(fila.dataset.salida);
  });
  setInterval(pintarActivos, 60000);

  // ---------- Panel de salida ----------
  const dlg = $('#dlg-salida'), fs = $('#form-salida');
  let idSalida = null;
  function actualizarSalida() {
    const entrega = fs.elements.condicionRetiro.value === RETIRO_FAMILIAR;
    $('#salida-entrega').hidden = !entrega;
    fs.elements.familiarEntrega.required = entrega;
    const r = leerRegistros().find((x) => x.id === idSalida);
    const p = r && minutosEntre(r.horaIngreso, fs.elements.horaRetiro.value);
    $('#salida-permanencia').textContent = p == null ? '' : `Permanencia: ${fmtDuracion(p)}` + (p > 12 * 60 ? ' — supera 12 horas, verifique' : '');
  }
  function abrirSalida(id) {
    const r = leerRegistros().find((x) => x.id === id);
    if (!r) return;
    idSalida = id;
    fs.reset();
    fs.querySelectorAll('.invalido').forEach((el) => el.classList.remove('invalido'));
    fs.querySelectorAll('.msg-error').forEach((m) => m.remove());
    fs.elements.horaRetiro.value = new Date().toTimeString().slice(0, 5);
    $('#salida-formato').textContent = `· formato ${r.formato}`;
    const foto = $('#salida-foto');
    foto.hidden = !r.fotoIngreso; if (r.fotoIngreso) foto.src = r.fotoIngreso; else foto.removeAttribute('src');
    const datos = [['Nombre', r.nombres], ['Documento', `${r.tipoDocumento || ''} ${r.documento}`], ['Edad', r.edad],
      ['Ingreso', `${r.fecha} ${r.horaIngreso}`], ['Tiempo', fmtDuracion(minutosDesde(r))], ['Motivo', r.motivo]];
    $('#salida-datos').innerHTML = datos.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('');
    actualizarSalida();
    dlg.showModal();
    fs.elements.condicionRetiro.focus();
  }
  fs.addEventListener('input', actualizarSalida);
  fs.addEventListener('change', actualizarSalida);
  $('#btn-cancelar-salida').addEventListener('click', () => dlg.close());
  fs.addEventListener('submit', (e) => {
    e.preventDefault();
    actualizarSalida();
    const malos = [...fs.elements].filter((el) => el.name && el.willValidate && !validarCampo(el));
    if (malos.length) { malos[0].focus(); return; }
    const rs = leerRegistros();
    const r = rs.find((x) => x.id === idSalida);
    if (!r) return dlg.close();
    r.horaRetiro = fs.elements.horaRetiro.value;
    r.condicionRetiro = fs.elements.condicionRetiro.value;
    r.familiarEntrega = fs.elements.familiarEntrega.required ? fs.elements.familiarEntrega.value.trim().toUpperCase() : '';
    r.actualizado = new Date().toISOString();
    escribirRegistros(rs);
    dlg.close();
    avisar(`Salida registrada: ${r.nombres}`);
    pintarActivos(); pintarRegistros();
  });
  $('#buscar').addEventListener('input', pintarRegistros);
  $('#solo-pendientes').addEventListener('change', pintarRegistros);

  $('#btn-exportar').addEventListener('click', () => {
    const rs = leerRegistros();
    if (!rs.length) return avisar('No hay registros para exportar');
    const celda = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [COLUMNAS.map(([, t]) => celda(t)).join(';'), ...rs.map((r) => COLUMNAS.map(([k]) => celda(r[k])).join(';'))].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `ctp_registros_${isoFecha(new Date())}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  });

  // ---------- Navegación ----------
  function mostrarVista(v) {
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('activo', t.dataset.vista === v));
    document.querySelectorAll('main > section[id^="vista-"]').forEach((s) => { s.hidden = s.id !== `vista-${v}`; });
    if (v === 'registros') pintarRegistros();
    if (v === 'activos') pintarActivos();
  }
  document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => mostrarVista(t.dataset.vista)));

  // ---------- Utilidades ----------
  function esc(s) { return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function isoFecha(d) { return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
  function minutosEntre(a, b) {
    if (!a || !b) return null;
    const [h1, m1] = a.split(':').map(Number), [h2, m2] = b.split(':').map(Number);
    let m = (h2 * 60 + m2) - (h1 * 60 + m1);
    if (m < 0) m += 24 * 60; // retiro al día siguiente
    return m;
  }
  let tAviso;
  function avisar(t) { const a = $('#aviso'); a.textContent = t; a.hidden = false; clearTimeout(tAviso); tAviso = setTimeout(() => { a.hidden = true; }, 3500); }

  porDefecto();
  pintarRegistros();
  pintarActivos();
})();
