# TAREAS_GT (v2.0) — Gestión de Tareas, Incidencias, Equipo, Entidades y Notas Post-it

Aplicación web estática (*zero-build*, HTML5 + CSS Vanilla + ES Modules) con **selector de 4 temas visuales** (`Esmeralda Nórdica`, `Pizarra Suave`, `Arena Editorial` y `Obsidiana`), panel lateral izquierdo, dashboard analítico con gráfica de líneas por fases, tablero Kanban/Lista, fichas ampliadas por miembro del equipo con subtareas y adjuntos, catálogo de **316 entidades delegantes**, **tablero de Notas tipo Post-it** y persistencia en la nube con **Supabase**.

## Novedades en la versión 2.0

- **Nueva pestaña lateral `Notas` (Tablero de Notas tipo Post-it)**:
  - **Compositor rápido inline**: escribe un apunte, elige entre **6 colores Post-it** (*Amarillo*, *Menta*, *Cielo*, *Rosa*, *Lavanda* y *Melocotón*), asigna etiqueta (*General*, *Recordatorio*, *Llamada*, *Reunión*, *Idea*) y fija la nota en un clic (compatible con `Ctrl+Enter` / `Cmd+Enter`).
  - **Paleta adaptativa a los 4 temas**: papel pastel clásico con tinta oscura en temas claros (`Esmeralda Nórdica`, `Arena Editorial`) y tonos oscuros tintados de alto contraste en temas oscuros (`Pizarra Suave`, `Obsidiana`).
  - **Organización avanzada**: fijar notas arriba (`Fijadas` / `Otras notas`), cambio rápido de color desde la propia tarjeta, duplicar, archivar/restaurar, búsqueda instantánea sin distinción de tildes (`/`), filtros por estado, etiqueta y color, y **reordenación por arrastrar y soltar (Drag & Drop)**.
  - **Integración con el flujo tributario**: vinculación opcional de cada nota a cualquiera de las **316 entidades delegantes** y acción **`→ Tarea`** para convertir cualquier Post-it en una tarea formal pre-rellenada con un solo clic.
  - **Persistencia inteligente en Supabase + respaldo local automático**: guarda las notas en la tabla `public.notes` de Supabase; si aún no se ha creado la tabla en tu panel, funciona automáticamente en modo respaldo local (`localStorage`) y ofrece un botón para copiar el SQL y sincronizar en 1 clic.

## Estructura del proyecto

```text
TAREAS_GT/
├── index.html          # Shell principal con sidebar (Resumen, Tablero, Tareas, Incidencias, Notas, Equipo, Colaboradores, Entidades, Configuración)
├── styles.css          # Sistema de diseño multi-tema por variables CSS + estilos Post-it adaptativos
├── storage.js          # Capa de persistencia asíncrona en Supabase (items, profiles, entities, notes, settings y Storage attachments)
├── app.js              # Controlador UI (dashboard analítico, Kanban/Lista, Post-its, fichas, subtareas y visor de adjuntos)
├── supabase_notes.sql  # Script SQL para crear la tabla `public.notes` y sus políticas RLS en Supabase
└── README.md           # Documentación del proyecto
```

## Activar sincronización en la nube para Notas Post-it en Supabase

La aplicación funciona desde el primer momento (usando respaldo local si la tabla `notes` todavía no existe). Para activar la sincronización en la nube entre dispositivos:

1. Abre el **SQL Editor** en tu proyecto de Supabase.
2. Ejecuta el contenido de [`supabase_notes.sql`](./supabase_notes.sql) (también puedes copiarlo directamente desde el botón **Copiar SQL** dentro de la pestaña **Notas**).
3. Pulsa **Sincronizar con Supabase** en el aviso de la pestaña **Notas** para subir las notas locales y activar la sincronización permanente.

## Funcionalidades heredadas y consolidadas

- **Panel inicial `Resumen`**: 4 KPIs en tiempo real, gráfica SVG interactiva por fases (`7D` / `14D` / `30D`), desglose operativo y accesos rápidos.
- **Tablero híbrido Kanban / Lista**: arrastrar y soltar entre fases, filtros combinados (texto, tipo, asignado, entidad, prioridad, estado) y atajos de teclado (`N` para crear, `/` para buscar, `Esc` para cerrar).
- **Subtareas y documentación adjunta**: gestión de subtareas y carga/visor integrado de adjuntos (`PDF`, texto, imágenes y formatos Office) en Supabase Storage.
- **Organigrama y Fichas individuales**: estructura orgánica completa del Servicio de Gestión Tributaria, Inspección y Catastro, fichas ampliadas con vista Lista/Kanban y directorio de colaboradores.
- **Catálogo de 316 Entidades delegantes**: precarga automática, buscador instantáneo, CRUD completo y vinculación directa desde tareas y notas.
- **Respaldo y portabilidad (esquema v10)**: exportación/importación JSON (incluyendo notas Post-it) y generación de copia HTML autocontenida desde **Configuración**.
