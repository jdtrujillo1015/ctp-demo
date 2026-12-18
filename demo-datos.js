// Datos 100% inventados para el demo. Se cargan la primera vez que se abre la página.
window.FUNCIONARIOS = {
  jefesTurno: ['ANA MARÍA DEMO RESTREPO', 'JORGE IVÁN EJEMPLO SALAZAR', 'PAULA ANDREA PRUEBA OSORIO'],
  veedores: ['CAMILO ESTEBAN FICTICIO ZAPATA', 'LAURA SOFÍA MUESTRA HENAO'],
  digitadores: ['DIEGO ALEJANDRO ENSAYO TORO', 'NATALIA DEMO VÉLEZ', 'SANTIAGO EJEMPLO ARANGO'],
};

(() => {
  const CLAVE = 'ctp.registros.v1';
  const iso = (d) => new Date(d - d.getTimezoneOffset() * 60000).toISOString();
  const est = window.CATALOGOS.estaciones;
  const F = window.FUNCIONARIOS;
  const motivos = window.CATALOGOS.motivos;
  const retiros = window.CATALOGOS.condicionesRetiro;

  // [minutos desde el ingreso, nombre, edad, género, índice de motivo, minutos de permanencia o null si sigue activo]
  const base = [
    [700, 'CARLOS ANDRÉS PRUEBA GÓMEZ', 34, 'M', 1, null],
    [550, 'JUAN DAVID EJEMPLO RÍOS', 27, 'M', 0, null],
    [360, 'MARÍA FERNANDA DEMO LÓPEZ', 41, 'F', 2, null],
    [150, 'LUIS ALBERTO FICTICIO MESA', 63, 'M', 3, null],
    [15, 'ANDRÉS FELIPE ENSAYO CANO', 22, 'M', 4, null],
    [1500, 'SEBASTIÁN MUESTRA PÉREZ', 19, 'M', 1, 240],
    [1620, 'DANIELA ALEJANDRA DEMO RUIZ', 25, 'F', 0, 380],
    [1800, 'OSCAR HERNÁN EJEMPLO DUQUE', 52, 'M', 3, 600],
    [2900, 'VALENTINA PRUEBA MARÍN', 30, 'F', 2, 120],
    [3100, 'JHON FREDY FICTICIO CARDONA', 45, 'M', 0, 455],
  ];

  function sembrar() {
    let n = 0;
    const rs = base.map(([min, nombre, edad, g, im, perm]) => {
      const ing = new Date(Date.now() - min * 60000), comp = new Date(ing - 40 * 60000);
      const sal = perm == null ? null : new Date(ing.getTime() + perm * 60000);
      n++;
      const retiro = sal ? retiros[n % retiros.length] : '';
      return {
        id: crypto.randomUUID(), formato: String(n), fecha: iso(ing).slice(0, 10),
        horaComparendo: iso(comp).slice(11, 16), horaIngreso: iso(ing).slice(11, 16),
        estacion: est[(n * 7) % est.length], cuadrante: 'MEVALMNVCCD0' + String(n).padStart(2, '0'), articulo: '155',
        comparendo: `05-001-6-2026-${String(90000 + n)}`, tipoDocumento: 'CEDULA DE CIUDADANIA',
        documento: String(1000000000 + n), nombres: nombre, nacionalidad: 'COLOMBIA', fechaNacimiento: 'NO APORTA',
        edad: String(edad), genero: g, ocupacion: 'INDEPENDIENTE', nivelAcademico: 'BACHILLER',
        adultoMayor: edad >= 60 ? 'X' : '', afrocolombiano: '', capacidadesDiversas: '', poblacionDiversa: '', habitanteCalle: '', indigena: '',
        motivo: motivos[im], direccionProcedencia: 'CALLE 00 # 00-00 (DIRECCIÓN DE EJEMPLO)',
        hechos: 'Registro inventado para el demo del formulario CTP.', direccionResidencia: 'NO APORTA', municipio: 'MEDELLIN',
        familiar: '', vinculo: 'NO APORTA', telefonoContacto: '', celularPolicia: '3000000000', policia: 'PT. AGENTE DE EJEMPLO',
        jefeTurno: F.jefesTurno[n % 3], veedor: F.veedores[n % 2], digitador: F.digitadores[n % 3],
        horaRetiro: sal ? iso(sal).slice(11, 16) : '', condicionRetiro: retiro,
        familiarEntrega: retiro === 'SE RETIRA EN COMPAÑÍA DE FAMILIAR' ? 'FAMILIAR DE EJEMPLO' : '',
        fotoIngreso: '', creado: ing.toISOString(), actualizado: (sal || ing).toISOString(),
      };
    });
    localStorage.setItem(CLAVE, JSON.stringify(rs));
  }

  if (!localStorage.getItem(CLAVE)) sembrar();
  window.restablecerDemo = () => { sembrar(); location.reload(); };
})();
