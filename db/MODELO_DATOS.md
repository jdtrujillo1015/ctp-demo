# Modelo de datos

Esquema estrella. **`traslados`** es la tabla de hechos: cada fila es un ingreso al CTP. Alrededor están las dimensiones: personas, funcionarios y catálogos. El DDL completo está en [`schema.sql`](schema.sql).

```mermaid
erDiagram
  personas ||--o{ traslados : "tiene"
  traslados ||--o{ traslado_enfoque : ""
  enfoques ||--o{ traslado_enfoque : ""
  estaciones ||--o{ cuadrantes : ""
  estaciones ||--o{ traslados : ""
  cuadrantes |o--o{ traslados : ""
  motivos ||--o{ traslados : ""
  articulos ||--o{ traslados : ""
  condiciones_retiro |o--o{ traslados : "salida"
  funcionarios |o--o{ traslados : "jefe / veedor / digitador"
  tipos_documento ||--o{ personas : ""
  nacionalidades |o--o{ personas : ""

  personas {
    int id PK
    smallint tipo_documento_id FK
    text documento
    text nombres
    smallint nacionalidad_id FK
    date fecha_nacimiento
    char genero
  }
  traslados {
    int id PK
    int formato UK
    text comparendo
    int persona_id FK
    timestamptz ingreso_en
    smallint estacion_id FK
    int cuadrante_id FK
    smallint motivo_id FK
    smallint articulo_id FK
    text hechos
    smallint edad
    int jefe_turno_id FK
    int veedor_id FK
    int digitador_id FK
    timestamptz salida_en "NULL = activo"
    smallint condicion_retiro_id FK
    text entregado_a
  }
  funcionarios {
    int id PK
    text nombre
    text rol
  }
  traslado_enfoque {
    int traslado_id PK
    smallint enfoque_id PK
  }
```

## Decisiones
- **`personas` separada de `traslados`:** una persona puede tener muchos traslados, y así se mide la reincidencia.
- **Lo que cambia entre visitas va en `traslados`:** la edad, la ocupación, la residencia y el contacto se guardan con cada traslado.
- **La salida vive en el mismo traslado:** `salida_en` en NULL significa que la persona sigue en el CTP. Un índice parcial hace rápida la vista de Activos.
- **Enfoque diferencial como muchos a muchos:** un traslado puede tener varios enfoques, y agregar uno nuevo no exige cambiar columnas.
- **Catálogos como tablas:** motivos, estaciones, condiciones de retiro y los demás. Así los valores son consistentes y los conteos salen bien.
- **Fotos en S3:** la base solo guarda la ruta.

## Ejemplos de consulta
```sql
-- Reincidentes: personas con 3 o más traslados
SELECT p.nombres, p.documento, COUNT(*) AS traslados
FROM traslados t JOIN personas p ON p.id = t.persona_id
GROUP BY p.id HAVING COUNT(*) >= 3 ORDER BY traslados DESC;

-- Permanencia promedio por motivo
SELECT m.nombre, AVG(t.salida_en - t.ingreso_en) AS permanencia
FROM traslados t JOIN motivos m ON m.id = t.motivo_id
WHERE t.salida_en IS NOT NULL
GROUP BY m.nombre;

-- Personas en el CTP ahora
SELECT * FROM activos;
```
