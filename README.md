# TAREAS_GT (v2.0) — Gestión de Tareas, Incidencias, Equipo, Entidades y Notas Post-it

Aplicación web estática (*zero-build*, HTML5 + CSS Vanilla + ES Modules) con **selector de 4 temas visuales** (`Esmeralda Nórdica`, `Pizarra Suave`, `Arena Editorial` y `Obsidiana`), panel lateral izquierdo, dashboard analítico con gráfica de líneas por fases, tablero Kanban/Lista, fichas ampliadas por miembro del equipo con subtareas y adjuntos, catálogo de **316 entidades delegantes**, **tablero de Notas tipo Post-it** y persistencia en la nube con **Supabase**.

## Novedades en la versión 2.0

- **Nueva pestaña lateral `Notas` (Tablero de Notas tipo Post-it)**:
  - **Compositor rápido inline**: escribe un apunte, elige entre **6 colores Post-it** (*Amarillo*, *Menta*, *Cielo*, *Rosa*, *Lavanda* y *Melocotón*), asigna etiqueta (*General*, *Recordatorio*, *Llamada*, *Reunión*, *Idea*) y fija la nota en un clic (compatible con `Ctrl+Enter` / `Cmd+Enter`).
  - **Paleta adaptativa a los 4 temas**: papel pastel clásico con tinta oscura en temas claros (`Esmeralda Nórdica`, `Arena Editorial`) y tonos oscuros tintados de alto contraste en temas oscuros (`Pizarra Suave`, `Obsidiana`).
  - **Organización avanzada**: fijar notas arriba (`Fijadas` / `Otras notas`), cambio rápido de color desde la propia tarjeta, duplicar, archivar/restaurar, búsqueda instantánea sin distinción de tildes (`/`), filtros por estado, etiqueta y color, y **reordenación por arrastrar y soltar (Drag & Drop)**.
  - **Integración con el flujo tributario**: vinculación opcional de cada nota a cualquiera de las **316 entidades delegantes** y acción **`→ Tarea`** para convertir cualquier Post-it en una tarea formal pre-rellenada con un solo clic.
  - **Persistencia 100% en Supabase**: todas las notas se leen y guardan directamente en la tabla `public.notes` de tu base de datos de Supabase (igual que `items`, `profiles`, `entities` y `settings`).
- **Calendario individual de tareas por fecha fin (`Calendario` y Ficha del miembro)**:
  - **Nueva pestaña lateral `Calendario`**: detecta automáticamente al miembro conectado (por su correo de sesión en Supabase) para abrir su calendario personal, con selector para consultar el calendario de cualquier compañero o la vista conjunta del equipo.
  - **Acceso directo desde `Equipo`**: cada tarjeta de miembro incluye un botón **📅 Calendario** y su ficha individual incorpora la vista **Calendario** junto a *Lista* y *Kanban*.
  - **3 formatos de calendario (`Mes`, `L–V` y `Día`)**: vista mensual completa, **semana laborable de Lunes a Viernes (`L–V`)** en 5 columnas con tarjetas detalladas y selector de estado directo, y **vista diaria (`Día`)** con franja semanal navegable y selector rápido de fecha.
  - **Interactivo y sincronizado con Supabase**: muestra cada tarea en su fecha fin (`due_date`), permite **reprogramar arrastrando** una tarea a otro día (incluidas tareas sin fecha fin) guardando el cambio directamente en `public.items` en Supabase, añadir nuevas tareas desde cualquier día (`+`) y exportar a **`.ics`** (Outlook / Google Calendar).

- **Nueva pantalla lateral `Estadísticas` (Analítica completa con gráficos SVG)**:
  - **Filtros globales y exportación**: filtra toda la analítica por **Sección orgánica** y por tipo (**Todos / Tareas / Incidencias**) con descarga directa en **CSV (Excel)**.
  - **6 KPIs ejecutivos**: Total de registros, Tasa de resolución, Cumplimiento de plazo, Trabajo en curso (WIP), Entidades activas y Notas Post-it.
  - **Gráficos SVG interactivos**: **Evolución por fases** (`7D` / `14D` / `30D`, movida desde Resumen), **Donut de estado** y proporción Tareas vs. Incidencias, **barras verticales agrupadas por prioridad** + **salud de vencimientos**, **carga apilada por miembro** (clic para abrir ficha), **actividad por sección orgánica**, **Top entidades delegantes** (clic para filtrar el tablero) y **anillo de subtareas + desglose de Post-its** por color y etiqueta.

- **Generador nativo de Informes PDF por Usuario y por Sección orgánica**:
  - **Descarga directa sin dependencias externas (`pdf-reports.js`)**: genera documentos PDF 1.4 en formato **Vertical A4** listos para compartir o imprimir, con cabecera corporativa, 6 KPIs, barra visual de fases, tablas paginadas, etiquetas de prioridad/estado, alertas de vencimiento, descripciones y checklist de subtareas.
  - **Informes por Usuario**: descarga las tareas de una persona concreta (también en 1 clic desde su tarjeta en `Equipo` o desde su ficha individual) o un informe consolidado con todos los usuarios y tabla comparativa inicial.
  - **Informes por Sección orgánica**: genera el informe de cualquier sección (`Dirección del Servicio`, `Gestión Tributaria`, `Inspección`, `Catastro`, `Apoyo transversal`) o de todas las secciones a la vez, incluyendo el desglose de carga por miembro de cada sección.
  - **Filtros y vista previa**: filtra por estado (*Todas / Abiertas / Vencidas / Resueltas*) y tipo (*Tareas / Incidencias*), con vista previa en pestaña nueva o descarga inmediata desde **Resumen**, **Estadísticas**, **Equipo** y cada **Ficha de miembro**.

- **Chat interno tipo WhatsApp (`Chat` en barra lateral, directo o vinculado a una tarea)**:
  - **Interfaz en dos columnas tipo WhatsApp**: lista de conversaciones con buscador, filtros (*Todos / Directos / De tareas / No leídos*), contador de mensajes sin leer y ventana de burbujas con separadores de fecha, doble check de lectura (`✓✓`) y respuestas rápidas.
  - **Con o sin tarea vinculada**: chatea directamente con cualquier miembro del equipo o abre hilos específicos vinculados a una tarea/incidencia (con barra contextual clicable para abrir la tarea al instante).
  - **Accesos integrados**: inicia chats desde **Chat**, desde las tarjetas de **Equipo**, desde la **Ficha individual** o con el botón **`💬 Chat de tarea`** dentro de cualquier tarea/incidencia.
  - **Persistencia y tiempo real en Supabase**: mensajes almacenados en `public.chat_messages` con suscripción a **Supabase Realtime** (script [`supabase_chat.sql`](./supabase_chat.sql)).

## Estructura del proyecto

```text
TAREAS_GT/
├── index.html                  # Shell principal con sidebar (Resumen, Tablero, Tareas, Incidencias, Notas, Calendario, Estadísticas, Chat, Equipo, Colaboradores, Entidades, Configuración)
├── styles.css                  # Sistema de diseño multi-tema por variables CSS + estilos Post-it, Calendario, Estadísticas, PDF y Chat
├── storage.js                  # Capa de persistencia asíncrona en Supabase (items, profiles, entities, notes, chat_messages, settings y Storage attachments)
├── pdf-reports.js              # Generador nativo de informes PDF (Vertical A4, cero dependencias) por usuario y por sección orgánica
├── app.js                      # Controlador UI (Resumen, Estadísticas SVG, Chat tipo WhatsApp, Informes PDF, Kanban/Lista, Post-its, Calendario, fichas y adjuntos)
├── supabase_notes.sql          # Script SQL para crear la tabla `public.notes`, sus permisos GRANT y políticas RLS en Supabase
├── supabase_chat.sql           # Script SQL para crear la tabla `public.chat_messages`, permisos GRANT, RLS y Supabase Realtime
├── supabase_calendar_index.sql # Índice opcional en `public.items (assignee, due_date)` para acelerar consultas del calendario
└── README.md                   # Documentación del proyecto
```

## Crear la tabla `notes` en Supabase

Para almacenar las notas Post-it en tu base de datos de Supabase:

1. Abre el **SQL Editor** en tu proyecto de Supabase.
2. Ejecuta el contenido completo de [`supabase_notes.sql`](./supabase_notes.sql).
3. Recarga la aplicación e inicia sesión para empezar a guardar tus notas directamente en Supabase.

## Funcionalidades heredadas y consolidadas

- **Panel inicial `Resumen`**: 4 KPIs en tiempo real, tarjetas destacadas de **Agenda y vencimientos** (franja L–V y próximas fechas) y **Notas Post-it** recientes, desglose por fase y prioridad, atención prioritaria y accesos rápidos.
- **Tablero híbrido Kanban / Lista**: arrastrar y soltar entre fases, filtros combinados (texto, tipo, asignado, entidad, prioridad, estado) y atajos de teclado (`N` para crear, `/` para buscar, `Esc` para cerrar).
- **Subtareas y documentación adjunta**: gestión de subtareas y carga/visor integrado de adjuntos (`PDF`, texto, imágenes y formatos Office) en Supabase Storage.
- **Organigrama y Fichas individuales**: estructura orgánica completa del Servicio de Gestión Tributaria, Inspección y Catastro, fichas ampliadas con vista Lista/Kanban/Calendario y directorio de colaboradores.
- **Catálogo de 316 Entidades delegantes**: precarga automática, buscador instantáneo, CRUD completo y vinculación directa desde tareas y notas.
- **Respaldo y portabilidad (esquema v10)**: exportación/importación JSON (incluyendo notas Post-it) y generación de copia HTML autocontenida desde **Configuración**.
