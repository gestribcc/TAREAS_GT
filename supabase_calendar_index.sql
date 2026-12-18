-- ============================================================================
-- TAREAS_GT v2.0 — Índice opcional para acelerar consultas del Calendario
-- Las tareas y sus fechas fin ya existen en `public.items` (`assignee`, `due_date`),
-- por lo que el calendario funciona de inmediato sin crear tablas nuevas.
-- Ejecutar este índice en Supabase SQL Editor mejora el rendimiento por miembro y fecha.
-- ============================================================================

create index if not exists idx_items_assignee_due_date
  on public.items (assignee, due_date);
