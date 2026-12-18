-- Modelo de datos del Formulario CTP (PostgreSQL)
-- Esquema estrella: `traslados` es la tabla de hechos; personas, funcionarios y catálogos son dimensiones.

-- ============ Catálogos ============
CREATE TABLE tipos_documento    (id SMALLSERIAL PRIMARY KEY, nombre TEXT NOT NULL UNIQUE);
CREATE TABLE nacionalidades     (id SMALLSERIAL PRIMARY KEY, nombre TEXT NOT NULL UNIQUE);
CREATE TABLE niveles_academicos (id SMALLSERIAL PRIMARY KEY, nombre TEXT NOT NULL UNIQUE);
CREATE TABLE municipios         (id SMALLSERIAL PRIMARY KEY, nombre TEXT NOT NULL UNIQUE);
CREATE TABLE estaciones         (id SMALLSERIAL PRIMARY KEY, nombre TEXT NOT NULL UNIQUE);
CREATE TABLE cuadrantes (
  id          SERIAL PRIMARY KEY,
  codigo      TEXT NOT NULL UNIQUE,                 -- ej. MEVALMNVCCD01
  estacion_id SMALLINT REFERENCES estaciones(id)
);
CREATE TABLE articulos          (id SMALLSERIAL PRIMARY KEY, codigo TEXT NOT NULL UNIQUE, descripcion TEXT NOT NULL);
CREATE TABLE motivos            (id SMALLSERIAL PRIMARY KEY, nombre TEXT NOT NULL UNIQUE);  -- causales del Art. 155
CREATE TABLE enfoques           (id SMALLSERIAL PRIMARY KEY, nombre TEXT NOT NULL UNIQUE);  -- adulto mayor, indígena...
CREATE TABLE vinculos           (id SMALLSERIAL PRIMARY KEY, nombre TEXT NOT NULL UNIQUE);
CREATE TABLE condiciones_retiro (id SMALLSERIAL PRIMARY KEY, nombre TEXT NOT NULL UNIQUE,
                                 exige_familiar BOOLEAN NOT NULL DEFAULT FALSE);

-- ============ Personas trasladadas ============
-- Solo datos estables. Lo que cambia entre visitas (edad, ocupación, residencia) va en `traslados`.
CREATE TABLE personas (
  id                SERIAL PRIMARY KEY,
  tipo_documento_id SMALLINT NOT NULL REFERENCES tipos_documento(id),
  documento         TEXT NOT NULL,
  nombres           TEXT NOT NULL,
  nacionalidad_id   SMALLINT REFERENCES nacionalidades(id),
  fecha_nacimiento  DATE,
  genero            CHAR(1) CHECK (genero IN ('M', 'F')),
  UNIQUE (tipo_documento_id, documento)
);

-- ============ Funcionarios del CTP ============
CREATE TABLE funcionarios (
  id     SERIAL PRIMARY KEY,
  nombre TEXT NOT NULL,
  rol    TEXT NOT NULL CHECK (rol IN ('JEFE_TURNO', 'VEEDOR', 'DIGITADOR')),
  activo BOOLEAN NOT NULL DEFAULT TRUE
);

-- ============ Traslados (tabla de hechos) ============
CREATE TABLE traslados (
  id                    SERIAL PRIMARY KEY,
  formato               INTEGER NOT NULL UNIQUE,      -- consecutivo del CTP
  comparendo            TEXT,                         -- 05-001-6-AAAA-número (RNMC)
  persona_id            INTEGER NOT NULL REFERENCES personas(id),

  -- Ingreso y procedimiento
  hora_comparendo       TIME,
  ingreso_en            TIMESTAMPTZ NOT NULL,
  estacion_id           SMALLINT NOT NULL REFERENCES estaciones(id),
  cuadrante_id          INTEGER REFERENCES cuadrantes(id),
  articulo_id           SMALLINT NOT NULL REFERENCES articulos(id),
  motivo_id             SMALLINT NOT NULL REFERENCES motivos(id),
  direccion_procedencia TEXT,
  hechos                TEXT NOT NULL,
  foto_ingreso_url      TEXT,                         -- objeto en S3

  -- Datos de la persona al momento del traslado
  edad                  SMALLINT CHECK (edad BETWEEN 0 AND 110),
  ocupacion             TEXT,
  nivel_academico_id    SMALLINT REFERENCES niveles_academicos(id),
  direccion_residencia  TEXT,
  municipio_id          SMALLINT REFERENCES municipios(id),
  familiar_nombre       TEXT,
  vinculo_id            SMALLINT REFERENCES vinculos(id),
  telefono_contacto     TEXT,

  -- Policía y funcionarios
  policia_nombre        TEXT,
  policia_celular       TEXT,
  jefe_turno_id         INTEGER REFERENCES funcionarios(id),
  veedor_id             INTEGER REFERENCES funcionarios(id),
  digitador_id          INTEGER REFERENCES funcionarios(id),

  -- Salida (NULL mientras la persona sigue en el CTP)
  salida_en             TIMESTAMPTZ,
  condicion_retiro_id   SMALLINT REFERENCES condiciones_retiro(id),
  entregado_a           TEXT,
  foto_salida_url       TEXT,

  creado_en             TIMESTAMPTZ NOT NULL DEFAULT now(),
  actualizado_en        TIMESTAMPTZ NOT NULL DEFAULT now(),

  CHECK (salida_en IS NULL OR salida_en >= ingreso_en),
  CHECK ((salida_en IS NULL) = (condicion_retiro_id IS NULL))
);

-- Enfoque diferencial: un traslado puede tener varios (muchos a muchos)
CREATE TABLE traslado_enfoque (
  traslado_id INTEGER  NOT NULL REFERENCES traslados(id) ON DELETE CASCADE,
  enfoque_id  SMALLINT NOT NULL REFERENCES enfoques(id),
  PRIMARY KEY (traslado_id, enfoque_id)
);

-- Índices para las consultas del día a día
CREATE INDEX idx_traslados_activos ON traslados (ingreso_en) WHERE salida_en IS NULL;  -- pestaña Activos
CREATE INDEX idx_traslados_persona ON traslados (persona_id);                          -- reincidencia
CREATE INDEX idx_traslados_ingreso ON traslados (ingreso_en);

-- Vista: personas que siguen en el CTP, la de más tiempo primero
CREATE VIEW activos AS
SELECT t.formato, p.nombres, p.documento, t.ingreso_en,
       now() - t.ingreso_en AS tiempo, m.nombre AS motivo
FROM traslados t
JOIN personas p ON p.id = t.persona_id
JOIN motivos  m ON m.id = t.motivo_id
WHERE t.salida_en IS NULL
ORDER BY t.ingreso_en;
