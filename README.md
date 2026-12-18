# Formulario CTP — demo

Registro de ingresos y salidas del **Centro de Traslado por Protección (CTP)** de Medellín, desarrollado para el SISC (Alcaldía de Medellín).

> Demo con datos 100 % inventados. Los registros se guardan solo en tu navegador.

**Ver en vivo:** https://jdtrujillo1015.github.io/ctp-demo/

## Qué hace
- **Nuevo ingreso:** formulario con listas, validaciones y cálculo automático de la edad. Marca adulto mayor desde los 60 años y avisa si el documento ya ingresó ese día.
- **Activos:** personas que siguen en el CTP, ordenadas por tiempo. Se marcan en amarillo desde 8 h y en rojo desde 11 h, porque el límite es de 12 h.
- **Salida:** panel con los datos de la persona y la condición del retiro.
- **Registros:** historial con búsqueda y exportación a CSV con las columnas del formato original.

## Stack
HTML, CSS y JavaScript sin dependencias. En producción: AWS (S3 + CloudFront, API Gateway + Lambda, RDS PostgreSQL, Cognito) con integración al RNMC para autollenado.
