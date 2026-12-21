/**
 * @file app.js
 * @description Controlador principal de TeamFlow (Fase 1).
 *
 * Toda la persistencia de registros, perfiles de equipo y configuración
 * se realiza exclusivamente a través de las funciones asíncronas de storage.js.
 */

import {
  storage,
  ORG_STRUCTURE,
  MAX_ATTACHMENT_BYTES,
  NOTE_COLORS,
  PROJECT_STATUSES,
  PROJECT_DOC_CATEGORIES,
  PROJECT_LOG_TYPES,
} from './storage.js';
import {
  buildUserPdfReport,
  buildSectionPdfReport,
  buildProjectPdfReport,
  buildProjectsPortfolioPdfReport,
  filterItemsForPdf,
  triggerBlobDownload,
  openPdfPreviewTab,
} from './pdf-reports.js';

const STATUS_CONFIG = Object.freeze({
  pendiente: { label: 'Pendiente', order: 0 },
  en_progreso: { label: 'En progreso', order: 1 },
  en_revision: { label: 'En revisión', order: 2 },
  resuelto: { label: 'Resuelto', order: 3 },
});

const PRIORITY_CONFIG = Object.freeze({
  critica: { label: 'Crítica', weight: 4 },
  alta: { label: 'Alta', weight: 3 },
  media: { label: 'Media', weight: 2 },
  baja: { label: 'Baja', weight: 1 },
});

const TYPE_CONFIG = Object.freeze({
  tarea: { label: 'Tarea' },
  incidencia: { label: 'Incidencia' },
});

const PHASE_COLORS = Object.freeze({
  pendiente: 'var(--status-pendiente)',
  en_progreso: 'var(--status-en_progreso)',
  en_revision: 'var(--status-en_revision)',
  resuelto: 'var(--status-resuelto)',
});

const THEME_META = Object.freeze({
  'esmeralda-nordica': { label: 'Esmeralda Nórdica', mode: 'light' },
  'pizarra-suave': { label: 'Pizarra Suave', mode: 'dark' },
  'arena-editorial': { label: 'Arena Editorial', mode: 'light' },
  obsidiana: { label: 'Obsidiana', mode: 'dark' },
});

const ORG_LEVEL_META = Object.freeze({
  jefe_servicio: { label: 'Jefe de Servicio', order: 0 },
  jefe_seccion: { label: 'Jefe de Sección', order: 1 },
  jefe_negociado: { label: 'Jefe de Negociado', order: 2 },
  administrativo: { label: 'Personal Administrativo', order: 3 },
});

const ASSIGNMENT_MODE_META = Object.freeze({
  titular: { label: 'Titular / Fijo' },
  itinerante: { label: 'Itinerante' },
  colaboracion: { label: 'Colaboración multi-sección' },
});

const ORG_SECTION_ORDER = Object.freeze([
  'Dirección del Servicio',
  'Gestión Tributaria',
  'Inspección',
  'Catastro',
  'Apoyo transversal',
]);

const ENTITY_CATEGORY_META = Object.freeze({
  ayuntamiento: { label: 'Ayuntamiento' },
  elm: { label: 'E.L.M.' },
  mancomunidad: { label: 'Mancomunidad' },
  regantes: { label: 'Com. de Regantes' },
  organismo: { label: 'Organismo / Adm.' },
});

const NOTE_CATEGORY_META = Object.freeze({
  general: { label: 'General' },
  recordatorio: { label: 'Recordatorio' },
  llamada: { label: 'Llamada' },
  reunion: { label: 'Reunión' },
  idea: { label: 'Idea' },
});

const NOTE_COLOR_META = Object.freeze({
  amarillo: { label: 'Amarillo' },
  menta: { label: 'Menta' },
  cielo: { label: 'Cielo' },
  rosa: { label: 'Rosa' },
  lavanda: { label: 'Lavanda' },
  melocoton: { label: 'Melocotón' },
});

const PROJECT_STATUS_META = Object.freeze({
  planificacion: { label: 'Planificación' },
  en_curso: { label: 'En curso' },
  en_pausa: { label: 'En pausa' },
  completado: { label: 'Completado' },
  cancelado: { label: 'Cancelado' },
});

const PROJECT_LOG_META = Object.freeze({
  avance: { label: 'Avance' },
  decision: { label: 'Decisión' },
  reunion: { label: 'Reunión' },
  riesgo: { label: 'Riesgo / Bloqueo' },
});

const PROJECT_DOC_CATEGORY_META = Object.freeze({
  pliego: { label: 'Pliego / Memoria' },
  acta: { label: 'Acta' },
  informe: { label: 'Informe' },
  tecnico: { label: 'Técnico' },
  otro: { label: 'General' },
});

const SECTION_META = Object.freeze({
  resumen: {
    eyebrow: 'ESPACIO OPERATIVO · PANEL DE CONTROL',
    title: 'Resumen del equipo',
    subtitle: 'Indicadores agregados en tiempo real, evolución de tareas e incidencias por fase y accesos rápidos.',
    ctaLabel: 'Nuevo registro',
  },
  tablero: {
    eyebrow: 'EXPLORAR · TABLERO UNIFICADO',
    title: 'Tablero de trabajo',
    subtitle: 'Vista híbrida Kanban y Lista con todas las tareas e incidencias, filtros combinados y arrastrar y soltar.',
    ctaLabel: 'Nuevo registro',
  },
  tareas: {
    eyebrow: 'EXPLORAR · PLANIFICACIÓN',
    title: 'Gestión de tareas',
    subtitle: 'Seguimiento dedicado a entregables, documentación y tareas vinculadas a entidades delegantes.',
    ctaLabel: 'Nueva tarea',
  },
  incidencias: {
    eyebrow: 'EXPLORAR · ESTABILIDAD Y BUGS',
    title: 'Centro de incidencias',
    subtitle: 'Priorización de errores críticos, seguimiento de resolución y control de fechas límite.',
    ctaLabel: 'Nueva incidencia',
  },
  notas: {
    eyebrow: 'EXPLORAR · CORCHO DE NOTAS RÁPIDAS',
    title: 'Notas Post-it',
    subtitle: 'Apuntes rápidos, recordatorios, llamadas y borradores que puedes fijar, colorear, reordenar o convertir en tarea.',
    ctaLabel: 'Nueva nota',
  },
  calendario: {
    eyebrow: 'EXPLORAR · PLANIFICACIÓN DE VENCIMIENTOS',
    title: 'Calendario del equipo',
    subtitle: 'Visualiza las tareas asignadas a cada miembro en su fecha fin, reprograma arrastrando o crea nuevas entregas.',
    ctaLabel: 'Nueva tarea',
  },
  estadisticas: {
    eyebrow: 'EXPLORAR · ANALÍTICA DEL SERVICIO',
    title: 'Estadísticas y gráficos',
    subtitle: 'Evolución por fases, estado de plazos, distribución por prioridad, carga del equipo, secciones, entidades y notas.',
    ctaLabel: 'Nuevo registro',
  },
  proyectos: {
    eyebrow: 'EXPLORAR · DIRECCIÓN DE PROYECTOS',
    title: 'Gestor de proyectos',
    subtitle: 'Planificación estratégica con responsables, objetivos, hitos, tareas vinculadas, seguimiento, gestión documental e informes PDF.',
    ctaLabel: 'Nuevo proyecto',
  },
  chat: {
    eyebrow: 'EXPLORAR · MENSAJERÍA EN EQUIPO',
    title: 'Chat del equipo',
    subtitle: 'Conversaciones tipo WhatsApp con cualquier miembro, directas o vinculadas a una tarea.',
    ctaLabel: 'Nuevo chat',
  },
  equipo: {
    eyebrow: 'ORGANIZACIÓN · CARGA INDIVIDUAL',
    title: 'Fichas de equipos',
    subtitle: 'Consulta la ficha individual de cada miembro con sus tareas asignadas, avance y cambio rápido de estado.',
    ctaLabel: 'Nuevo registro',
  },
  colaboradores: {
    eyebrow: 'ORGANIZACIÓN · DIRECTORIO Y CAPACIDAD',
    title: 'Colaboradores',
    subtitle: 'Directorio de miembros internos y colaboradores externos con distribución de carga activa.',
    ctaLabel: 'Nuevo registro',
  },
  entidades: {
    eyebrow: 'ORGANIZACIÓN · ADMINISTRACIONES DELEGANTES',
    title: 'Entidades',
    subtitle: 'Ayuntamientos y organismos que delegan la gestión de sus impuestos, vinculables directamente desde cada tarea.',
    ctaLabel: 'Nueva tarea',
  },
  configuracion: {
    eyebrow: 'SISTEMA · PERSISTENCIA Y PREFERENCIAS',
    title: 'Configuración',
    subtitle: 'Personaliza el espacio de trabajo, gestiona copias JSON y revisa la arquitectura desacoplada.',
    ctaLabel: 'Nuevo registro',
  },
});

const AVATAR_PALETTE_DARK = [
  { bg: 'rgba(30, 215, 96, 0.18)', fg: '#4ade80' },
  { bg: 'rgba(56, 189, 248, 0.18)', fg: '#7dd3fc' },
  { bg: 'rgba(250, 204, 21, 0.18)', fg: '#fde047' },
  { bg: 'rgba(244, 114, 182, 0.18)', fg: '#f9a8d4' },
  { bg: 'rgba(45, 212, 191, 0.18)', fg: '#5eead4' },
  { bg: 'rgba(251, 146, 60, 0.18)', fg: '#fdba74' },
];

const AVATAR_PALETTE_LIGHT = [
  { bg: 'rgba(5, 150, 105, 0.14)', fg: '#047857' },
  { bg: 'rgba(2, 132, 199, 0.14)', fg: '#0369a1' },
  { bg: 'rgba(202, 138, 4, 0.15)', fg: '#a16207' },
  { bg: 'rgba(219, 39, 119, 0.13)', fg: '#be185d' },
  { bg: 'rgba(15, 118, 110, 0.14)', fg: '#0f766e' },
  { bg: 'rgba(234, 88, 12, 0.14)', fg: '#c2410c' },
];

const _nowCalInit = new Date();

const state = {
  items: [],
  profiles: [],
  entities: [],
  notes: [],
  settings: {
    defaultView: 'kanban',
    workspaceName: 'TeamFlow',
    workspaceTagline: 'Gestión operativa de equipo',
    compactCards: false,
    theme: 'esmeralda-nordica',
  },
  section: 'resumen',
  view: 'kanban',
  chartType: 'all',
  chartRange: 14,
  chartPhases: {
    pendiente: true,
    en_progreso: true,
    en_revision: true,
    resuelto: true,
  },
  statsSectionFilter: 'all',
  statsTypeFilter: 'all',
  filters: {
    query: '',
    type: 'all',
    assignee: 'all',
    entity: 'all',
    priority: 'all',
    status: 'all',
  },
  noteSearch: '',
  noteScope: 'active',
  noteCategoryFilter: 'all',
  noteColorFilter: 'all',
  quickNoteColor: 'amarillo',
  quickNotePinned: false,
  editingNoteId: null,
  draggedNoteId: null,
  calendarMember: null,
  calendarMode: 'month',
  calendarFocusDate: `${_nowCalInit.getFullYear()}-${String(_nowCalInit.getMonth() + 1).padStart(2, '0')}-${String(_nowCalInit.getDate()).padStart(2, '0')}`,
  calendarStatusFilter: 'all',
  calendarTypeFilter: 'all',
  memberCalendarMode: 'month',
  memberCalendarFocusDate: `${_nowCalInit.getFullYear()}-${String(_nowCalInit.getMonth() + 1).padStart(2, '0')}-${String(_nowCalInit.getDate()).padStart(2, '0')}`,
  teamSearch: '',
  teamFilterSection: 'all',
  teamFilterLevel: 'all',
  teamFilterMode: 'all',
  collabFilter: 'all',
  collabSearch: '',
  collabFilterSection: 'all',
  entitySearch: '',
  entityFilter: 'with_tasks',
  memberDetailName: null,
  memberDetailTaskFilter: 'all',
  memberDetailView: 'list',
  editingId: null,
  editingProfileId: null,
  editingEntityId: null,
  editingSubtask: null,
  draftSubtasks: [],
  draftAttachments: [],
  removedAttachmentKeys: [],
  previewDocUrl: null,
  previewDocMeta: null,
  pdfReportMode: 'user',
  chatMessages: [],
  chatLoadError: null,
  chatActiveThread: null,
  chatSearch: '',
  chatFilter: 'all',
  chatMobileView: 'list',
  chatUnsubscribe: null,
  projects: [],
  projectsLoadError: null,
  activeProjectId: null,
  projectDetailTab: 'overview',
  projectSearch: '',
  projectFilterStatus: 'all',
  projectFilterEntityScope: 'all',
  projectFilterLead: 'all',
  editingProjectId: null,
  pendingProjectLinkId: null,
  confirmAction: null,
  draggedItemId: null,
};

const $ = (id) => document.getElementById(id);

const dom = {
  appLayout: $('appLayout'),
  sidebar: $('sidebar'),
  sidebarOverlay: $('sidebarOverlay'),
  sidebarWorkspaceName: $('sidebarWorkspaceName'),
  sidebarWorkspaceTagline: $('sidebarWorkspaceTagline'),
  sidebarThemeName: $('sidebarThemeName'),
  btnOpenSidebar: $('btnOpenSidebar'),
  btnCloseSidebar: $('btnCloseSidebar'),
  navCountResumen: $('navCountResumen'),
  navCountTareas: $('navCountTareas'),
  navCountIncidencias: $('navCountIncidencias'),
  navCountNotas: $('navCountNotas'),
  navCountCalendario: $('navCountCalendario'),
  navCountProyectos: $('navCountProyectos'),
  navCountChat: $('navCountChat'),
  navCountEquipo: $('navCountEquipo'),
  navCountColaboradores: $('navCountColaboradores'),
  navCountEntidades: $('navCountEntidades'),
  navEstadisticas: $('navEstadisticas'),
  navProyectos: $('navProyectos'),
  navGroupSistema: $('navGroupSistema'),
  navConfiguracion: $('navConfiguracion'),

  // Cabecera
  pageEyebrow: $('pageEyebrow'),
  pageTitle: $('pageTitle'),
  pageSubtitle: $('pageSubtitle'),
  btnNewItem: $('btnNewItem'),
  btnNewItemLabel: $('btnNewItemLabel'),
  btnQuickImport: $('btnQuickImport'),
  btnQuickExport: $('btnQuickExport'),
  importFileInput: $('importFileInput'),

  // Secciones
  sectionResumen: $('sectionResumen'),
  sectionBoard: $('sectionBoard'),
  sectionNotas: $('sectionNotas'),
  sectionCalendario: $('sectionCalendario'),
  sectionEstadisticas: $('sectionEstadisticas'),
  sectionProyectos: $('sectionProyectos'),
  sectionChat: $('sectionChat'),
  sectionEquipo: $('sectionEquipo'),
  sectionColaboradores: $('sectionColaboradores'),
  sectionEntidades: $('sectionEntidades'),
  sectionConfiguracion: $('sectionConfiguracion'),

  // Sección Proyectos
  projectsSetupBanner: $('projectsSetupBanner'),
  projectsSetupBannerMsg: $('projectsSetupBannerMsg'),
  btnRetryProjectsLoad: $('btnRetryProjectsLoad'),
  projectsPortfolioView: $('projectsPortfolioView'),
  projectDetailView: $('projectDetailView'),
  projMetricTotal: $('projMetricTotal'),
  projMetricTotalMeta: $('projMetricTotalMeta'),
  projMetricActive: $('projMetricActive'),
  projMetricActiveMeta: $('projMetricActiveMeta'),
  projMetricMilestones: $('projMetricMilestones'),
  projMetricMilestonesMeta: $('projMetricMilestonesMeta'),
  projMetricCompleted: $('projMetricCompleted'),
  projMetricCompletedMeta: $('projMetricCompletedMeta'),
  projectSearchInput: $('projectSearchInput'),
  projectFilterStatus: $('projectFilterStatus'),
  projectFilterEntityScope: $('projectFilterEntityScope'),
  projectFilterLead: $('projectFilterLead'),
  btnProjectsPortfolioPdf: $('btnProjectsPortfolioPdf'),
  btnNewProject: $('btnNewProject'),
  projectsGrid: $('projectsGrid'),
  btnBackToProjects: $('btnBackToProjects'),
  projectDetailTopActions: $('projectDetailTopActions'),
  projectDetailHeader: $('projectDetailHeader'),
  projectDetailTabs: $('projectDetailTabs'),
  projectDetailBody: $('projectDetailBody'),
  projTabCountObj: $('projTabCountObj'),
  projTabCountMilestones: $('projTabCountMilestones'),
  projTabCountTasks: $('projTabCountTasks'),
  projTabCountLog: $('projTabCountLog'),
  projTabCountDocs: $('projTabCountDocs'),

  // Modal Proyecto
  projectModalBackdrop: $('projectModalBackdrop'),
  projectModalTitle: $('projectModalTitle'),
  projectModalSubtitle: $('projectModalSubtitle'),
  btnCloseProjectModal: $('btnCloseProjectModal'),
  projectForm: $('projectForm'),
  projectId: $('projectId'),
  projectName: $('projectName'),
  projectNameError: $('projectNameError'),
  projectStatus: $('projectStatus'),
  projectPriority: $('projectPriority'),
  projectLead: $('projectLead'),
  projectEntityPicker: $('projectEntityPicker'),
  projectEntityCode: $('projectEntityCode'),
  projectEntitySearch: $('projectEntitySearch'),
  projectEntityDropdown: $('projectEntityDropdown'),
  btnClearProjectEntity: $('btnClearProjectEntity'),
  projectEntityHint: $('projectEntityHint'),
  projectStartDate: $('projectStartDate'),
  projectTargetDate: $('projectTargetDate'),
  projectTeamMembersGrid: $('projectTeamMembersGrid'),
  projectDescription: $('projectDescription'),
  btnDeleteProjectModal: $('btnDeleteProjectModal'),
  btnCancelProjectModal: $('btnCancelProjectModal'),
  btnSubmitProject: $('btnSubmitProject'),

  // Sección Resumen (Dashboard + Gráfica de líneas)
  dashTotal: $('dashTotal'),
  dashTotalMeta: $('dashTotalMeta'),
  dashCriticalCard: $('dashCriticalCard'),
  dashCritical: $('dashCritical'),
  dashCriticalMeta: $('dashCriticalMeta'),
  dashActive: $('dashActive'),
  dashActiveMeta: $('dashActiveMeta'),
  dashResolutionPct: $('dashResolutionPct'),
  dashCompleted: $('dashCompleted'),
  dashProgressBar: $('dashProgressBar'),
  dashProgressFill: $('dashProgressFill'),
  dashSubtasksMeta: $('dashSubtasksMeta'),
  btnDashNewTask: $('btnDashNewTask'),
  btnDashNewBug: $('btnDashNewBug'),
  btnDashNewNote: $('btnDashNewNote'),
  dashCalendarSubtitle: $('dashCalendarSubtitle'),
  btnDashCalToday: $('btnDashCalToday'),
  btnDashCalWorkweek: $('btnDashCalWorkweek'),
  dashCalWeekStrip: $('dashCalWeekStrip'),
  dashCalUpcomingList: $('dashCalUpcomingList'),
  dashNotesSubtitle: $('dashNotesSubtitle'),
  btnDashCardNewNote: $('btnDashCardNewNote'),
  dashNotesPreview: $('dashNotesPreview'),
  chartTypeSwitch: $('chartTypeSwitch'),
  chartRangeSwitch: $('chartRangeSwitch'),
  chartPhaseLegend: $('chartPhaseLegend'),
  phaseLineChartWrap: $('phaseLineChartWrap'),
  chartTooltip: $('chartTooltip'),
  dashPhaseBars: $('dashPhaseBars'),
  dashPriorityPills: $('dashPriorityPills'),
  dashUrgentList: $('dashUrgentList'),
  dashTopLoad: $('dashTopLoad'),

  // Tablero & Vista
  btnViewKanban: $('btnViewKanban'),
  btnViewList: $('btnViewList'),
  kanbanBoard: $('kanbanBoard'),
  listView: $('listView'),
  listTableBody: $('listTableBody'),

  // Métricas
  metricTotalCard: $('metricTotalCard'),
  metricTotalLabel: $('metricTotalLabel'),
  metricTotal: $('metricTotal'),
  metricTotalMeta: $('metricTotalMeta'),
  metricCriticalCard: $('metricCriticalCard'),
  metricCritical: $('metricCritical'),
  metricCriticalMeta: $('metricCriticalMeta'),
  metricCompletedCard: $('metricCompletedCard'),
  metricCompleted: $('metricCompleted'),
  metricCompletedPct: $('metricCompletedPct'),
  metricProgressBar: $('metricProgressBar'),
  metricProgressFill: $('metricProgressFill'),

  // Filtros tablero
  searchInput: $('searchInput'),
  filterTypeGroup: $('filterTypeGroup'),
  filterType: $('filterType'),
  filterAssignee: $('filterAssignee'),
  filterEntity: $('filterEntity'),
  filterPriority: $('filterPriority'),
  btnClearFilters: $('btnClearFilters'),
  resultsCounter: $('resultsCounter'),
  statusQuickFilterBar: $('statusQuickFilterBar'),
  statusFilterCountAll: $('statusFilterCountAll'),
  statusFilterCountPendiente: $('statusFilterCountPendiente'),
  statusFilterCountEnProgreso: $('statusFilterCountEnProgreso'),
  statusFilterCountEnRevision: $('statusFilterCountEnRevision'),
  statusFilterCountResuelto: $('statusFilterCountResuelto'),
  statusFilterHint: $('statusFilterHint'),

  // Sección Equipo
  orgHierarchyBanner: $('orgHierarchyBanner'),
  teamSearchInput: $('teamSearchInput'),
  teamFilterSection: $('teamFilterSection'),
  teamFilterLevel: $('teamFilterLevel'),
  teamFilterMode: $('teamFilterMode'),
  btnAddProfileFromTeam: $('btnAddProfileFromTeam'),
  memberSheetsGrid: $('memberSheetsGrid'),

  // Sección Colaboradores
  collabTotal: $('collabTotal'),
  collabInternal: $('collabInternal'),
  collabExternal: $('collabExternal'),
  collabAvgLoad: $('collabAvgLoad'),
  collabSearchInput: $('collabSearchInput'),
  collabFilterSection: $('collabFilterSection'),
  collabList: $('collabList'),
  btnAddProfileFromCollab: $('btnAddProfileFromCollab'),

  // Sección Entidades
  entTotal: $('entTotal'),
  entMunicipal: $('entMunicipal'),
  entMunicipalMeta: $('entMunicipalMeta'),
  entOtherAdm: $('entOtherAdm'),
  entOtherAdmMeta: $('entOtherAdmMeta'),
  entWithTasks: $('entWithTasks'),
  entWithTasksMeta: $('entWithTasksMeta'),
  entitiesResultsCounter: $('entitiesResultsCounter'),
  btnAddEntity: $('btnAddEntity'),
  entitySearchInput: $('entitySearchInput'),
  entitiesTableBody: $('entitiesTableBody'),

  // Sección Configuración
  settingsForm: $('settingsForm'),
  settingWorkspaceName: $('settingWorkspaceName'),
  settingWorkspaceTagline: $('settingWorkspaceTagline'),
  settingDefaultView: $('settingDefaultView'),
  settingCompactCards: $('settingCompactCards'),
  chatAdminSettingsForm: $('chatAdminSettingsForm'),
  settingAdminEmails: $('settingAdminEmails'),
  settingAdminEmailsHint: $('settingAdminEmailsHint'),
  settingsAdminRoleBadge: $('settingsAdminRoleBadge'),
  btnAddMyAdminEmail: $('btnAddMyAdminEmail'),
  btnSaveAdminEmails: $('btnSaveAdminEmails'),
  settingsItemsCount: $('settingsItemsCount'),
  settingsProfilesCount: $('settingsProfilesCount'),
  settingsEntitiesCount: $('settingsEntitiesCount'),
  settingsNotesCount: $('settingsNotesCount'),
  btnSettingsDownloadHtml: $('btnSettingsDownloadHtml'),
  btnSettingsExport: $('btnSettingsExport'),
  btnSettingsImport: $('btnSettingsImport'),
  btnSettingsClearAll: $('btnSettingsClearAll'),
  btnSettingsReset: $('btnSettingsReset'),

  // Sección Notas Post-it
  noteQuickForm: $('noteQuickForm'),
  noteQuickTitle: $('noteQuickTitle'),
  noteQuickContent: $('noteQuickContent'),
  noteQuickCategory: $('noteQuickCategory'),
  noteQuickColorGroup: $('noteQuickColorGroup'),
  btnNoteQuickPin: $('btnNoteQuickPin'),
  btnOpenFullNoteModal: $('btnOpenFullNoteModal'),
  noteSearchInput: $('noteSearchInput'),
  noteScopeSwitch: $('noteScopeSwitch'),
  noteCategoryFilter: $('noteCategoryFilter'),
  noteColorFilterGroup: $('noteColorFilterGroup'),
  notesResultsCounter: $('notesResultsCounter'),
  notesPinnedBlock: $('notesPinnedBlock'),
  notesPinnedCount: $('notesPinnedCount'),
  notesPinnedGrid: $('notesPinnedGrid'),
  notesOtherBlock: $('notesOtherBlock'),
  notesOtherHeader: $('notesOtherHeader'),
  notesOtherLabel: $('notesOtherLabel'),
  notesOtherCount: $('notesOtherCount'),
  notesGrid: $('notesGrid'),
  notesEmptyState: $('notesEmptyState'),
  notesEmptyTitle: $('notesEmptyTitle'),
  notesEmptyDesc: $('notesEmptyDesc'),

  // Modal Nota Post-it
  noteModalBackdrop: $('noteModalBackdrop'),
  noteModal: $('noteModal'),
  noteModalTitle: $('noteModalTitle'),
  noteModalSubtitle: $('noteModalSubtitle'),
  noteForm: $('noteForm'),
  noteId: $('noteId'),
  noteColorInput: $('noteColorInput'),
  noteTitleInput: $('noteTitleInput'),
  noteContentInput: $('noteContentInput'),
  noteContentError: $('noteContentError'),
  noteModalColorGroup: $('noteModalColorGroup'),
  noteCategoryInput: $('noteCategoryInput'),
  noteEntityPicker: $('noteEntityPicker'),
  noteEntityCode: $('noteEntityCode'),
  noteEntitySearch: $('noteEntitySearch'),
  noteEntityDropdown: $('noteEntityDropdown'),
  noteEntityHint: $('noteEntityHint'),
  btnClearNoteEntity: $('btnClearNoteEntity'),
  notePinnedInput: $('notePinnedInput'),
  noteArchivedToggleWrap: $('noteArchivedToggleWrap'),
  noteArchivedInput: $('noteArchivedInput'),
  btnCloseNoteModal: $('btnCloseNoteModal'),
  btnCancelNoteModal: $('btnCancelNoteModal'),
  btnDeleteNoteModal: $('btnDeleteNoteModal'),
  btnConvertNoteToTask: $('btnConvertNoteToTask'),
  btnSubmitNote: $('btnSubmitNote'),

  // Modal Item
  itemModalBackdrop: $('itemModalBackdrop'),
  itemModalTitle: $('itemModalTitle'),
  itemModalSubtitle: $('itemModalSubtitle'),
  itemForm: $('itemForm'),
  itemId: $('itemId'),
  typeTarea: $('typeTarea'),
  typeIncidencia: $('typeIncidencia'),
  itemTitle: $('itemTitle'),
  itemTitleError: $('itemTitleError'),
  itemDescription: $('itemDescription'),
  itemAssignee: $('itemAssignee'),
  itemAssigneeError: $('itemAssigneeError'),
  btnToggleInlineMember: $('btnToggleInlineMember'),
  inlineMemberBox: $('inlineMemberBox'),
  inlineMemberInput: $('inlineMemberInput'),
  btnSaveInlineMember: $('btnSaveInlineMember'),
  itemEntityCombobox: $('itemEntityCombobox'),
  itemEntityCode: $('itemEntityCode'),
  itemEntitySearch: $('itemEntitySearch'),
  itemEntityDropdown: $('itemEntityDropdown'),
  itemEntityHint: $('itemEntityHint'),
  btnClearItemEntity: $('btnClearItemEntity'),
  itemPriority: $('itemPriority'),
  itemStatus: $('itemStatus'),
  itemDueDate: $('itemDueDate'),
  modalSubtasksList: $('modalSubtasksList'),
  modalSubtaskInput: $('modalSubtaskInput'),
  modalSubtaskComment: $('modalSubtaskComment'),
  modalSubtaskStatus: $('modalSubtaskStatus'),
  modalSubtaskDueDate: $('modalSubtaskDueDate'),
  modalSubtaskCount: $('modalSubtaskCount'),
  btnAddModalSubtask: $('btnAddModalSubtask'),
  modalAttachmentCount: $('modalAttachmentCount'),
  modalAttachmentsBox: $('modalAttachmentsBox'),
  attachmentDropzone: $('attachmentDropzone'),
  itemAttachmentInput: $('itemAttachmentInput'),
  btnAddAttachments: $('btnAddAttachments'),
  modalAttachmentsList: $('modalAttachmentsList'),
  btnCloseItemModal: $('btnCloseItemModal'),
  btnCancelItemModal: $('btnCancelItemModal'),
  btnDeleteFromModal: $('btnDeleteFromModal'),
  btnSubmitItem: $('btnSubmitItem'),

  // Modal Perfil
  profileModalBackdrop: $('profileModalBackdrop'),
  profileModalTitle: $('profileModalTitle'),
  profileForm: $('profileForm'),
  profileId: $('profileId'),
  profileName: $('profileName'),
  profileEmployeeCode: $('profileEmployeeCode'),
  profileRole: $('profileRole'),
  profileKind: $('profileKind'),
  profileSpecialty: $('profileSpecialty'),
  profileEmail: $('profileEmail'),
  profilePhone: $('profilePhone'),
  profileExtension: $('profileExtension'),
  profilePositionLevel: $('profilePositionLevel'),
  profileSectionUnit: $('profileSectionUnit'),
  profileNegociadoUnit: $('profileNegociadoUnit'),
  profileAssignmentMode: $('profileAssignmentMode'),
  profileReportsTo: $('profileReportsTo'),
  profileCollabSections: $('profileCollabSections'),
  btnCloseProfileModal: $('btnCloseProfileModal'),
  btnCancelProfileModal: $('btnCancelProfileModal'),
  btnDeleteProfile: $('btnDeleteProfile'),

  // Sección Calendario
  calendarMemberSelect: $('calendarMemberSelect'),
  btnCalendarMyTasks: $('btnCalendarMyTasks'),
  calendarStatusSwitch: $('calendarStatusSwitch'),
  calendarTypeFilter: $('calendarTypeFilter'),
  btnExportCalendarIcs: $('btnExportCalendarIcs'),
  calendarKpisStrip: $('calendarKpisStrip'),
  calendarBoardContainer: $('calendarBoardContainer'),

  // Sección Estadísticas
  statsSectionFilter: $('statsSectionFilter'),
  statsTypeSwitch: $('statsTypeSwitch'),
  statsScopeCounter: $('statsScopeCounter'),
  btnStatsPdfReport: $('btnStatsPdfReport'),
  btnExportStatsCsv: $('btnExportStatsCsv'),
  statsKpisGrid: $('statsKpisGrid'),
  statsStatusDonut: $('statsStatusDonut'),
  statsPriorityAndDue: $('statsPriorityAndDue'),
  statsMemberBars: $('statsMemberBars'),
  statsSectionBars: $('statsSectionBars'),
  statsTopEntities: $('statsTopEntities'),
  statsSubtasksAndNotes: $('statsSubtasksAndNotes'),

  // Accesos PDF adicionales y Modal Informes PDF
  btnDashOpenPdfModal: $('btnDashOpenPdfModal'),
  btnTeamPdfReport: $('btnTeamPdfReport'),
  btnMemberDetailPdf: $('btnMemberDetailPdf'),
  pdfReportModalBackdrop: $('pdfReportModalBackdrop'),
  pdfReportForm: $('pdfReportForm'),
  pdfReportModeSwitch: $('pdfReportModeSwitch'),
  pdfReportTargetLabel: $('pdfReportTargetLabel'),
  pdfReportTargetSelect: $('pdfReportTargetSelect'),
  pdfReportStatusFilter: $('pdfReportStatusFilter'),
  pdfReportTypeFilter: $('pdfReportTypeFilter'),
  pdfReportOrientation: $('pdfReportOrientation'),
  pdfReportIncludeDesc: $('pdfReportIncludeDesc'),
  pdfReportIncludeSubtasks: $('pdfReportIncludeSubtasks'),
  pdfReportIncludeEmptyWrap: $('pdfReportIncludeEmptyWrap'),
  pdfReportIncludeEmpty: $('pdfReportIncludeEmpty'),
  pdfReportIncludeEmptyLabel: $('pdfReportIncludeEmptyLabel'),
  pdfReportSummaryBox: $('pdfReportSummaryBox'),
  btnClosePdfReportModal: $('btnClosePdfReportModal'),
  btnCancelPdfReport: $('btnCancelPdfReport'),
  btnPreviewPdfReport: $('btnPreviewPdfReport'),
  btnDownloadPdfReport: $('btnDownloadPdfReport'),

  // Sección Chat tipo WhatsApp y Modal Nuevo Chat
  chatSetupBanner: $('chatSetupBanner'),
  chatSetupBannerMsg: $('chatSetupBannerMsg'),
  btnRetryChatLoad: $('btnRetryChatLoad'),
  chatAppShell: $('chatAppShell'),
  chatAdminModeBadge: $('chatAdminModeBadge'),
  btnRefreshChat: $('btnRefreshChat'),
  btnNewChat: $('btnNewChat'),
  btnNewChatFromEmpty: $('btnNewChatFromEmpty'),
  chatSearchInput: $('chatSearchInput'),
  chatFilterSwitch: $('chatFilterSwitch'),
  chatThreadList: $('chatThreadList'),
  chatEmptyState: $('chatEmptyState'),
  chatActivePane: $('chatActivePane'),
  chatWindowHeader: $('chatWindowHeader'),
  chatTaskBanner: $('chatTaskBanner'),
  chatMessagesContainer: $('chatMessagesContainer'),
  chatQuickReplies: $('chatQuickReplies'),
  chatComposerForm: $('chatComposerForm'),
  chatMessageInput: $('chatMessageInput'),
  btnSendChatMessage: $('btnSendChatMessage'),
  btnItemOpenChat: $('btnItemOpenChat'),
  btnMemberDetailChat: $('btnMemberDetailChat'),
  newChatModalBackdrop: $('newChatModalBackdrop'),
  newChatForm: $('newChatForm'),
  newChatMemberSelect: $('newChatMemberSelect'),
  newChatTaskSelect: $('newChatTaskSelect'),
  btnCloseNewChatModal: $('btnCloseNewChatModal'),
  btnCancelNewChatModal: $('btnCancelNewChatModal'),

  // Modal Ficha Detallada Miembro
  memberDetailBackdrop: $('memberDetailBackdrop'),
  memberDetailAvatar: $('memberDetailAvatar'),
  memberDetailName: $('memberDetailName'),
  memberDetailEmployeeCode: $('memberDetailEmployeeCode'),
  memberDetailLevelBadge: $('memberDetailLevelBadge'),
  memberDetailKind: $('memberDetailKind'),
  memberDetailMeta: $('memberDetailMeta'),
  memberDetailContact: $('memberDetailContact'),
  memberDetailKpis: $('memberDetailKpis'),
  memberDetailList: $('memberDetailList'),
  btnMemberViewList: $('btnMemberViewList'),
  btnMemberViewKanban: $('btnMemberViewKanban'),
  btnMemberViewCalendar: $('btnMemberViewCalendar'),
  btnCloseMemberDetail: $('btnCloseMemberDetail'),
  btnDoneMemberDetail: $('btnDoneMemberDetail'),
  btnAssignToMemberDetail: $('btnAssignToMemberDetail'),
  btnEditMemberFromDetail: $('btnEditMemberFromDetail'),

  // Modal Editar Subtarea
  subtaskModalBackdrop: $('subtaskModalBackdrop'),
  subtaskModalTitle: $('subtaskModalTitle'),
  subtaskModalSubtitle: $('subtaskModalSubtitle'),
  subtaskEditForm: $('subtaskEditForm'),
  subtaskEditTitle: $('subtaskEditTitle'),
  subtaskEditComment: $('subtaskEditComment'),
  subtaskEditStatus: $('subtaskEditStatus'),
  subtaskEditDueDate: $('subtaskEditDueDate'),
  btnCloseSubtaskModal: $('btnCloseSubtaskModal'),
  btnCancelSubtaskModal: $('btnCancelSubtaskModal'),
  btnDeleteSubtaskFromModal: $('btnDeleteSubtaskFromModal'),

  // Modal Descargar / Copiar HTML
  htmlExportModalBackdrop: $('htmlExportModalBackdrop'),
  htmlExportFilename: $('htmlExportFilename'),
  htmlExportSize: $('htmlExportSize'),
  htmlExportStats: $('htmlExportStats'),
  htmlExportLines: $('htmlExportLines'),
  htmlExportCode: $('htmlExportCode'),
  htmlExportStatus: $('htmlExportStatus'),
  btnCloseHtmlExportModal: $('btnCloseHtmlExportModal'),
  btnDoneHtmlExportModal: $('btnDoneHtmlExportModal'),
  btnSaveHtmlFile: $('btnSaveHtmlFile'),
  btnCopyHtmlCode: $('btnCopyHtmlCode'),
  btnCopyHtmlCodeLabel: $('btnCopyHtmlCodeLabel'),
  btnSelectAllHtmlCode: $('btnSelectAllHtmlCode'),

  // Modal Crear / Editar Entidad
  entityModalBackdrop: $('entityModalBackdrop'),
  entityModalTitle: $('entityModalTitle'),
  entityModalSubtitle: $('entityModalSubtitle'),
  entityForm: $('entityForm'),
  entityEditId: $('entityEditId'),
  entityCodeInput: $('entityCodeInput'),
  entityCategoryInput: $('entityCategoryInput'),
  entityNameInput: $('entityNameInput'),
  entityNotesInput: $('entityNotesInput'),
  entityActiveInput: $('entityActiveInput'),
  entityFormError: $('entityFormError'),
  btnCloseEntityModal: $('btnCloseEntityModal'),
  btnCancelEntityModal: $('btnCancelEntityModal'),
  btnDeleteEntity: $('btnDeleteEntity'),
  btnSubmitEntity: $('btnSubmitEntity'),

  // Modal Visor de Documento Adjunto
  docPreviewBackdrop: $('docPreviewBackdrop'),
  docPreviewTitle: $('docPreviewTitle'),
  docPreviewMeta: $('docPreviewMeta'),
  docPreviewBody: $('docPreviewBody'),
  btnDownloadPreviewDoc: $('btnDownloadPreviewDoc'),
  btnCloseDocPreview: $('btnCloseDocPreview'),
  btnDoneDocPreview: $('btnDoneDocPreview'),

  // Modal Confirmación
  confirmModalBackdrop: $('confirmModalBackdrop'),
  confirmModalTitle: $('confirmModalTitle'),
  confirmModalText: $('confirmModalText'),
  btnCancelConfirm: $('btnCancelConfirm'),
  btnApproveConfirm: $('btnApproveConfirm'),

  toastRegion: $('toastRegion'),
};

/* ==========================================================================
   Utilidades
   ========================================================================== */

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function normalizeSearchText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function getEntityByCode(code) {
  if (!code) return null;
  const clean = String(code).trim().toLowerCase();
  return state.entities.find((e) => e.code.toLowerCase() === clean) || null;
}

function getEntityCategoryLabel(catKey) {
  return ENTITY_CATEGORY_META[catKey]?.label || 'Entidad';
}

function getItemEntityDisplay(item) {
  if (!item?.entityCode && !item?.entityName) return null;
  const match = item.entityCode ? getEntityByCode(item.entityCode) : null;
  const code = match?.code || item.entityCode || '';
  const name = match?.name || item.entityName || '';
  if (!code && !name) return null;
  return { code, name };
}

function buildEntityChipHtml(item, { extraClass = '' } = {}) {
  const ent = getItemEntityDisplay(item);
  if (!ent) return '';
  const label = ent.code ? `${ent.code} · ${ent.name}` : ent.name;
  return `
    <span class="entity-chip ${extraClass}" title="Entidad vinculada: ${escapeHtml(label)}">
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0">
        <line x1="3" y1="22" x2="21" y2="22"></line>
        <line x1="6" y1="18" x2="6" y2="11"></line>
        <line x1="10" y1="18" x2="10" y2="11"></line>
        <line x1="14" y1="18" x2="14" y2="11"></line>
        <line x1="18" y1="18" x2="18" y2="11"></line>
        <polygon points="12 2 20 7 4 7"></polygon>
      </svg>
      ${ent.code ? `<span class="entity-chip__code">${escapeHtml(ent.code)}</span>` : ''}
      <span class="entity-chip__name">${escapeHtml(ent.name)}</span>
    </span>
  `;
}

function syncEntityFilterSelect() {
  if (!dom.filterEntity) return;
  const current = state.filters.entity || 'all';
  const taskCounts = new Map();
  for (const item of state.items) {
    if (item.entityCode) {
      taskCounts.set(item.entityCode, (taskCounts.get(item.entityCode) || 0) + 1);
    }
  }

  const linkedEntities = state.entities.filter((e) => taskCounts.has(e.code));
  const otherEntities = state.entities.filter((e) => !taskCounts.has(e.code));

  const options = [
    '<option value="all">Entidad: Todas</option>',
    '<option value="__with__">Con entidad vinculada</option>',
    '<option value="__none__">Sin entidad (generales)</option>',
  ];

  if (linkedEntities.length > 0) {
    options.push(
      `<optgroup label="Con tareas vinculadas (${linkedEntities.length})">${linkedEntities
        .map(
          (e) =>
            `<option value="${escapeHtml(e.code)}">${escapeHtml(e.code)} · ${escapeHtml(e.name)} (${taskCounts.get(e.code)})</option>`
        )
        .join('')}</optgroup>`
    );
  }

  if (otherEntities.length > 0) {
    options.push(
      `<optgroup label="Resto del catálogo (${otherEntities.length})">${otherEntities
        .map((e) => `<option value="${escapeHtml(e.code)}">${escapeHtml(e.code)} · ${escapeHtml(e.name)}</option>`)
        .join('')}</optgroup>`
    );
  }

  dom.filterEntity.innerHTML = options.join('');
  const exists =
    current === 'all' ||
    current === '__with__' ||
    current === '__none__' ||
    state.entities.some((e) => e.code === current);
  state.filters.entity = exists ? current : 'all';
  dom.filterEntity.value = state.filters.entity;
}

function getTodayIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function getDefaultDueDateIso(daysFromNow = 7) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function isOverdue(item) {
  return Boolean(item.dueDate) && item.status !== 'resuelto' && item.dueDate < getTodayIso();
}

function getInitials(name) {
  const parts = String(name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function isLightThemeActive() {
  const activeKey = state.settings.theme || 'esmeralda-nordica';
  return THEME_META[activeKey]?.mode === 'light';
}

function getAvatarColors(name) {
  const palette = isLightThemeActive() ? AVATAR_PALETTE_LIGHT : AVATAR_PALETTE_DARK;
  let hash = 0;
  for (const ch of String(name ?? '')) {
    hash = (hash * 31 + ch.charCodeAt(0)) % palette.length;
  }
  return palette[Math.abs(hash) % palette.length];
}

function showToast(message, { variant = 'default' } = {}) {
  const toast = document.createElement('div');
  toast.className = `toast ${variant === 'error' ? 'toast--error' : ''}`;
  toast.textContent = message;
  dom.toastRegion.appendChild(toast);
  const durationMs = variant === 'error' ? 6500 : 2800;
  window.setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(6px)';
    toast.style.transition = 'opacity 160ms ease, transform 160ms ease';
    window.setTimeout(() => toast.remove(), 170);
  }, durationMs);
}

function sortItems(items) {
  return [...items].sort((a, b) => {
    const prioDiff = (PRIORITY_CONFIG[b.priority]?.weight ?? 0) - (PRIORITY_CONFIG[a.priority]?.weight ?? 0);
    if (prioDiff !== 0) return prioDiff;
    const dateA = a.dueDate || '9999-12-31';
    const dateB = b.dueDate || '9999-12-31';
    if (dateA !== dateB) return dateA.localeCompare(dateB);
    return String(b.updatedAt ?? '').localeCompare(String(a.updatedAt ?? ''));
  });
}

function buildStatusOptionsHtml(currentStatus) {
  return Object.entries(STATUS_CONFIG)
    .map(
      ([value, meta]) =>
        `<option value="${value}" ${value === currentStatus ? 'selected' : ''}>${escapeHtml(meta.label)}</option>`
    )
    .join('');
}

function getCombinedProfiles() {
  const map = new Map();
  for (const p of state.profiles) {
    map.set(p.name.toLowerCase(), { ...p });
  }
  for (const item of state.items) {
    if (item.assignee && !map.has(item.assignee.toLowerCase())) {
      map.set(item.assignee.toLowerCase(), {
        id: `auto-${item.assignee}`,
        name: item.assignee,
        role: 'Personal Administrativo',
        kind: 'equipo',
        email: '',
        specialty: 'General',
        positionLevel: 'administrativo',
        sectionUnit: 'Apoyo transversal',
        negociadoUnit: 'Itinerante entre varias secciones',
        assignmentMode: 'itinerante',
        collaboratingSections: [],
        reportsTo: 'Jefatura de Sección',
      });
    }
  }
  return [...map.values()].sort((a, b) => {
    // 1. Jefe de Servicio siempre en cabecera
    const aServ = a.positionLevel === 'jefe_servicio' ? 0 : 1;
    const bServ = b.positionLevel === 'jefe_servicio' ? 0 : 1;
    if (aServ !== bServ) return aServ - bServ;

    // 2. Personal administrativo al final del organigrama
    const aAdmin = a.positionLevel === 'administrativo' ? 1 : 0;
    const bAdmin = b.positionLevel === 'administrativo' ? 1 : 0;
    if (aAdmin !== bAdmin) return aAdmin - bAdmin;

    // 3. Agrupar por Sección según el orden orgánico
    const secA = ORG_SECTION_ORDER.indexOf(a.sectionUnit);
    const secB = ORG_SECTION_ORDER.indexOf(b.sectionUnit);
    const normSecA = secA === -1 ? 99 : secA;
    const normSecB = secB === -1 ? 99 : secB;
    if (normSecA !== normSecB) return normSecA - normSecB;

    // 4. Dentro de la sección, Jefe de Sección antes que Jefes de Negociado
    const lvlA = ORG_LEVEL_META[a.positionLevel]?.order ?? 9;
    const lvlB = ORG_LEVEL_META[b.positionLevel]?.order ?? 9;
    if (lvlA !== lvlB) return lvlA - lvlB;

    return a.name.localeCompare(b.name, 'es');
  });
}

/* ==========================================================================
   Navegación Sidebar, Temas & Preferencias
   ========================================================================== */

function applyTheme(themeKey) {
  const resolved = THEME_META[themeKey] ? themeKey : 'esmeralda-nordica';
  document.documentElement.dataset.theme = resolved;

  if (dom.sidebarThemeName) {
    dom.sidebarThemeName.textContent = THEME_META[resolved].label;
  }

  document.querySelectorAll('[data-theme-select]').forEach((btn) => {
    const active = btn.dataset.themeSelect === resolved;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

async function handleThemeSelect(themeKey) {
  if (!THEME_META[themeKey] || state.settings.theme === themeKey) return;
  try {
    state.settings = await storage.saveSettings({ theme: themeKey });
    applyTheme(state.settings.theme);
    renderAll();
    showToast(`Tema cambiado a ${THEME_META[state.settings.theme].label}`);
  } catch (error) {
    showToast(error.message || 'No se pudo guardar el tema.', { variant: 'error' });
  }
}

function applySettingsToUi() {
  applyTheme(state.settings.theme);
  dom.sidebarWorkspaceName.textContent = (state.settings.workspaceName || 'TeamFlow').toUpperCase();
  dom.sidebarWorkspaceTagline.textContent = (state.settings.workspaceTagline || 'GESTIÓN OPERATIVA DE EQUIPO').toUpperCase();
  dom.appLayout.classList.toggle('is-compact', Boolean(state.settings.compactCards));

  dom.settingWorkspaceName.value = state.settings.workspaceName || 'TeamFlow';
  dom.settingWorkspaceTagline.value = state.settings.workspaceTagline || '';
  dom.settingDefaultView.value = state.settings.defaultView || 'kanban';
  dom.settingCompactCards.checked = Boolean(state.settings.compactCards);

  const adminList = Array.isArray(state.settings.adminEmails) ? state.settings.adminEmails : [];
  const loggedEmail = getLoggedInEmailClean();
  const isAdmin = isCurrentUserChatAdmin();
  const canEdit = canEditAdminEmailsSetting();

  if (dom.settingAdminEmails) {
    dom.settingAdminEmails.value = adminList.join('\n');
    dom.settingAdminEmails.disabled = !canEdit;
  }
  if (dom.btnAddMyAdminEmail) {
    dom.btnAddMyAdminEmail.disabled = !canEdit || !loggedEmail;
    dom.btnAddMyAdminEmail.hidden = !canEdit;
  }
  if (dom.btnSaveAdminEmails) {
    dom.btnSaveAdminEmails.disabled = !canEdit;
    dom.btnSaveAdminEmails.hidden = !canEdit;
  }
  if (dom.settingsAdminRoleBadge) {
    dom.settingsAdminRoleBadge.textContent =
      adminList.length === 0
        ? 'Sin configurar'
        : isAdmin
          ? `Administrador (${adminList.length})`
          : 'Solo tus datos privados';
  }
  if (dom.settingAdminEmailsHint) {
    if (adminList.length === 0) {
      dom.settingAdminEmailsHint.textContent = loggedEmail
        ? `Sesión actual: ${loggedEmail}. Aún no hay administradores configurados: añade tu correo para activar el modo administrador y ver todos los chats, notas y calendarios.`
        : 'Aún no hay administradores configurados. Añade al menos un correo administrador.';
    } else if (isAdmin) {
      dom.settingAdminEmailsHint.textContent = `Sesión actual: ${loggedEmail} (Administrador). Puedes ver todos los chats, notas y calendarios del equipo y editar esta lista.`;
    } else {
      dom.settingAdminEmailsHint.textContent = `Sesión actual: ${loggedEmail || 'usuario autenticado'}. Solo verás tu propio calendario, tus notas y los chats en los que intervienes. Solo un administrador configurado puede modificar esta lista.`;
    }
  }
}

function syncEntityFilterPills() {
  document.querySelectorAll('[data-entity-filter]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.entityFilter === state.entityFilter);
  });
}

function isCurrentUserServiceChief() {
  const email = getLoggedInEmailClean();
  if (!email) return false;
  const profiles = getCombinedProfiles();
  return profiles.some(
    (p) =>
      p.positionLevel === 'jefe_servicio' &&
      String(p.email || '').trim().toLowerCase() === email
  );
}

function canCurrentUserAccessProjects() {
  return isCurrentUserServiceChief() || isCurrentUserChatAdmin();
}

function getPersonalOrChiefItems() {
  if (isCurrentUserServiceChief()) return state.items;
  const myName = resolveLoggedInMemberName();
  if (!myName) return [];
  const cleanMe = myName.toLowerCase();
  return state.items.filter((i) => String(i.assignee || '').trim().toLowerCase() === cleanMe);
}

function updateSettingsNavVisibility() {
  const isChief = isCurrentUserServiceChief();
  const canProjects = canCurrentUserAccessProjects();
  if (dom.navGroupSistema) dom.navGroupSistema.hidden = !isChief;
  if (dom.navConfiguracion) dom.navConfiguracion.hidden = !isChief;
  if (dom.navEstadisticas) dom.navEstadisticas.hidden = !isChief;
  if (dom.navProyectos) dom.navProyectos.hidden = !canProjects;
  if (dom.btnQuickImport) dom.btnQuickImport.hidden = !isChief;
  if (dom.btnQuickExport) dom.btnQuickExport.hidden = !isChief;
  if (dom.btnSettingsImport) dom.btnSettingsImport.hidden = !isChief;
  if (dom.btnSettingsExport) dom.btnSettingsExport.hidden = !isChief;
  if (!isChief && (state.section === 'configuracion' || state.section === 'estadisticas')) {
    setActiveSection('resumen');
  } else if (!canProjects && state.section === 'proyectos') {
    setActiveSection('resumen');
  }
}

function setActiveSection(sectionKey) {
  if (!SECTION_META[sectionKey]) return;
  // La página de Tablero está oculta para todos los usuarios; redirigir a Tareas o Incidencias
  if (sectionKey === 'tablero') {
    sectionKey = state.filters.type === 'incidencia' ? 'incidencias' : 'tareas';
  }
  if (sectionKey === 'configuracion' && !isCurrentUserServiceChief()) {
    showToast('Solo el Jefe de Servicio puede acceder a la pantalla de Configuración.', { variant: 'error' });
    if (state.section === 'configuracion') {
      sectionKey = 'resumen';
    } else {
      return;
    }
  }
  if (sectionKey === 'estadisticas' && !isCurrentUserServiceChief()) {
    showToast('Solo el Jefe de Servicio puede acceder a la pantalla de Estadísticas.', { variant: 'error' });
    if (state.section === 'estadisticas') {
      sectionKey = 'resumen';
    } else {
      return;
    }
  }
  if (sectionKey === 'proyectos' && !canCurrentUserAccessProjects()) {
    showToast('Solo el Jefe de Servicio y los administradores pueden acceder a Proyectos.', { variant: 'error' });
    if (state.section === 'proyectos') {
      sectionKey = 'resumen';
    } else {
      return;
    }
  }
  const prevSection = state.section;
  state.section = sectionKey;

  // Al acceder a Entidades desde otra sección, activar por defecto el filtro "Con tareas"
  if (sectionKey === 'entidades' && prevSection !== 'entidades') {
    state.entityFilter = 'with_tasks';
    state.entitySearch = '';
    if (dom.entitySearchInput) dom.entitySearchInput.value = '';
    syncEntityFilterPills();
  }

  // Cerrar sidebar en móvil al navegar
  closeMobileSidebar();

  // Actualizar estado activo en navegación lateral
  document.querySelectorAll('.nav-item[data-section]').forEach((btn) => {
    const active = btn.dataset.section === sectionKey;
    btn.classList.toggle('is-active', active);
    if (active) {
      btn.setAttribute('aria-current', 'page');
    } else {
      btn.removeAttribute('aria-current');
    }
  });

  // Actualizar cabecera contextual
  const meta = SECTION_META[sectionKey];
  if (dom.pageEyebrow) dom.pageEyebrow.textContent = meta.eyebrow;
  if (dom.pageTitle) dom.pageTitle.textContent = meta.title;
  if (dom.pageSubtitle) dom.pageSubtitle.textContent = meta.subtitle;
  if (dom.btnNewItemLabel) dom.btnNewItemLabel.textContent = meta.ctaLabel;

  // Mostrar/ocultar secciones
  dom.sectionResumen.hidden = sectionKey !== 'resumen';
  const isBoardSection = ['tablero', 'tareas', 'incidencias'].includes(sectionKey);
  dom.sectionBoard.hidden = !isBoardSection;
  if (dom.sectionNotas) dom.sectionNotas.hidden = sectionKey !== 'notas';
  if (dom.sectionCalendario) dom.sectionCalendario.hidden = sectionKey !== 'calendario';
  if (dom.sectionEstadisticas) {
    dom.sectionEstadisticas.hidden = sectionKey !== 'estadisticas' || !isCurrentUserServiceChief();
  }
  if (dom.sectionProyectos) {
    dom.sectionProyectos.hidden = sectionKey !== 'proyectos' || !canCurrentUserAccessProjects();
  }
  if (dom.sectionChat) dom.sectionChat.hidden = sectionKey !== 'chat';
  dom.sectionEquipo.hidden = sectionKey !== 'equipo';
  dom.sectionColaboradores.hidden = sectionKey !== 'colaboradores';
  dom.sectionEntidades.hidden = sectionKey !== 'entidades';
  dom.sectionConfiguracion.hidden = sectionKey !== 'configuracion' || !isCurrentUserServiceChief();

  // Ocultar filtro redundante de tipo cuando ya estamos dentro de Tareas o Incidencias
  dom.filterTypeGroup.hidden = sectionKey !== 'tablero';

  renderAll();
  if (sectionKey === 'chat') {
    refreshChatMessages({ silent: true });
  } else if (sectionKey === 'proyectos' && canCurrentUserAccessProjects()) {
    refreshProjects({ silent: true });
  }
}

function openMobileSidebar() {
  dom.sidebar.classList.add('is-open');
  dom.sidebarOverlay.hidden = false;
}

function closeMobileSidebar() {
  dom.sidebar.classList.remove('is-open');
  dom.sidebarOverlay.hidden = true;
}

function updateSidebarCounts() {
  const visibleItems = getPersonalOrChiefItems();
  const total = visibleItems.length;
  const openTasks = visibleItems.filter((i) => i.type === 'tarea' && i.status !== 'resuelto').length;
  const openBugs = visibleItems.filter((i) => i.type === 'incidencia' && i.status !== 'resuelto').length;
  const critOpen = visibleItems.filter(
    (i) => i.type === 'incidencia' && i.priority === 'critica' && i.status !== 'resuelto'
  ).length;
  const activeNotesCount = getVisibleNotes().filter((n) => !n.archived).length;
  const myMemberName = resolveLoggedInMemberName();
  const isAdmin = isCurrentUserChatAdmin();
  const calDatedOpenCount =
    !isAdmin && !myMemberName
      ? 0
      : state.items.filter(
          (i) =>
            i.dueDate &&
            i.status !== 'resuelto' &&
            (myMemberName
              ? String(i.assignee || '').toLowerCase() === myMemberName.toLowerCase()
              : isAdmin)
        ).length;
  const unreadChatCount = getUnreadChatCount();
  const profiles = getCombinedProfiles();
  const visibleTeamProfiles = getVisibleTeamProfiles();
  const externalCount = profiles.filter((p) => p.kind === 'colaborador').length;

  dom.navCountResumen.textContent = String(total);
  dom.navCountTareas.textContent = String(openTasks);
  dom.navCountIncidencias.textContent = String(openBugs);
  dom.navCountIncidencias.classList.toggle('has-alert', critOpen > 0);
  if (dom.navCountNotas) dom.navCountNotas.textContent = String(activeNotesCount);
  if (dom.navCountCalendario) dom.navCountCalendario.textContent = String(calDatedOpenCount);
  if (dom.navCountProyectos) {
    dom.navCountProyectos.textContent = String(
      canCurrentUserAccessProjects() ? state.projects.length : 0
    );
  }
  if (dom.navCountChat) {
    dom.navCountChat.textContent = String(unreadChatCount);
    dom.navCountChat.classList.toggle('has-unread', unreadChatCount > 0);
  }
  dom.navCountEquipo.textContent = String(visibleTeamProfiles.length);
  dom.navCountColaboradores.textContent = String(externalCount);
  if (dom.navCountEntidades) dom.navCountEntidades.textContent = String(state.entities.length);
}

/* ==========================================================================
   Filtros, Métricas y Tablero (Tablero / Tareas / Incidencias)
   ========================================================================== */

function getScopedBoardItems() {
  const base = getPersonalOrChiefItems();
  if (state.section === 'tareas') {
    return base.filter((i) => i.type === 'tarea');
  }
  if (state.section === 'incidencias') {
    return base.filter((i) => i.type === 'incidencia');
  }
  return base;
}

function hasActiveBoardFilters() {
  const { query, type, assignee, entity, priority, status } = state.filters;
  const typeActive = state.section === 'tablero' && type !== 'all';
  return (
    Boolean(query.trim()) ||
    typeActive ||
    assignee !== 'all' ||
    entity !== 'all' ||
    priority !== 'all' ||
    status !== 'all'
  );
}

function getBoardItemsWithoutStatusFilter() {
  const scoped = getScopedBoardItems();
  const query = normalizeSearchText(state.filters.query);

  return scoped.filter((item) => {
    if (state.section === 'tablero' && state.filters.type !== 'all' && item.type !== state.filters.type) {
      return false;
    }
    if (state.filters.assignee !== 'all' && item.assignee !== state.filters.assignee) {
      return false;
    }
    if (state.filters.entity === '__with__' && !item.entityCode) {
      return false;
    }
    if (state.filters.entity === '__none__' && item.entityCode) {
      return false;
    }
    if (
      state.filters.entity !== 'all' &&
      state.filters.entity !== '__with__' &&
      state.filters.entity !== '__none__' &&
      item.entityCode !== state.filters.entity
    ) {
      return false;
    }
    if (state.filters.priority !== 'all' && item.priority !== state.filters.priority) {
      return false;
    }
    if (query) {
      const ent = getItemEntityDisplay(item);
      const haystack = normalizeSearchText(
        `${item.code} ${item.title} ${item.description} ${item.assignee} ${ent ? `${ent.code} ${ent.name}` : ''}`
      );
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

function getFilteredBoardItems() {
  const base = getBoardItemsWithoutStatusFilter();
  if (state.filters.status && state.filters.status !== 'all') {
    return base.filter((item) => item.status === state.filters.status);
  }
  return base;
}

function renderStatusFilterBar(itemsBeforeStatus) {
  if (!dom.statusQuickFilterBar) return;

  const counts = {
    all: itemsBeforeStatus.length,
    pendiente: 0,
    en_progreso: 0,
    en_revision: 0,
    resuelto: 0,
  };
  const breakdown = {
    all: { t: 0, b: 0 },
    pendiente: { t: 0, b: 0 },
    en_progreso: { t: 0, b: 0 },
    en_revision: { t: 0, b: 0 },
    resuelto: { t: 0, b: 0 },
  };

  for (const item of itemsBeforeStatus) {
    const isTask = item.type === 'tarea';
    breakdown.all[isTask ? 't' : 'b'] += 1;
    if (item.status in counts) {
      counts[item.status] += 1;
      breakdown[item.status][isTask ? 't' : 'b'] += 1;
    }
  }

  dom.statusFilterCountAll.textContent = String(counts.all);
  dom.statusFilterCountPendiente.textContent = String(counts.pendiente);
  dom.statusFilterCountEnProgreso.textContent = String(counts.en_progreso);
  dom.statusFilterCountEnRevision.textContent = String(counts.en_revision);
  dom.statusFilterCountResuelto.textContent = String(counts.resuelto);

  const activeStatus = state.filters.status || 'all';
  dom.statusQuickFilterBar.querySelectorAll('[data-status-filter]').forEach((btn) => {
    const key = btn.dataset.statusFilter;
    const isActive = key === activeStatus;
    btn.classList.toggle('is-active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));
    const bd = breakdown[key] || { t: 0, b: 0 };
    btn.title = `${bd.t} ${bd.t === 1 ? 'tarea' : 'tareas'} · ${bd.b} ${bd.b === 1 ? 'incidencia' : 'incidencias'}`;
  });

  if (dom.statusFilterHint) {
    if (activeStatus !== 'all' && STATUS_CONFIG[activeStatus]) {
      dom.statusFilterHint.textContent = `Filtrado por estado: ${STATUS_CONFIG[activeStatus].label} (${counts[activeStatus]})`;
    } else {
      dom.statusFilterHint.textContent = 'Pulsa un estado para desplegar su lista filtrada';
    }
  }
}

function renderMetrics() {
  const scoped = getScopedBoardItems();
  const personalBase = getPersonalOrChiefItems();
  const total = scoped.length;
  const tasksCount = scoped.filter((i) => i.type === 'tarea').length;
  const bugsCount = scoped.filter((i) => i.type === 'incidencia').length;
  const criticalOpen = personalBase.filter(
    (i) => i.type === 'incidencia' && i.priority === 'critica' && i.status !== 'resuelto'
  ).length;
  const completed = scoped.filter((i) => i.status === 'resuelto').length;
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

  if (state.section === 'tareas') {
    dom.metricTotalLabel.textContent = 'Total de tareas';
    dom.metricTotalMeta.textContent = `${total - completed} abiertas · ${completed} resueltas`;
  } else if (state.section === 'incidencias') {
    dom.metricTotalLabel.textContent = 'Total de incidencias';
    dom.metricTotalMeta.textContent = `${total - completed} abiertas · ${completed} resueltas`;
  } else {
    dom.metricTotalLabel.textContent = 'Total de registros';
    dom.metricTotalMeta.textContent = `${tasksCount} ${tasksCount === 1 ? 'tarea' : 'tareas'} · ${bugsCount} ${bugsCount === 1 ? 'incidencia' : 'incidencias'}`;
  }

  dom.metricTotal.textContent = String(total);
  dom.metricCritical.textContent = String(criticalOpen);
  dom.metricCriticalCard.classList.toggle('has-alert', criticalOpen > 0);
  dom.metricCriticalMeta.textContent =
    criticalOpen > 0
      ? `${criticalOpen === 1 ? 'Requiere' : 'Requieren'} atención prioritaria`
      : 'Sin incidencias críticas abiertas';

  dom.metricCompleted.textContent = String(completed);
  dom.metricCompletedPct.textContent = `${pct}%`;
  dom.metricProgressFill.style.width = `${pct}%`;
  dom.metricProgressBar.setAttribute('aria-valuenow', String(pct));

  // Resaltar tarjeta KPI según filtro activo en el tablero
  const isCriticalFilter =
    state.filters.priority === 'critica' &&
    (state.section !== 'tablero' || state.filters.type === 'incidencia');
  const isResolvedFilter = state.filters.status === 'resuelto';
  const isAllFilter = !hasActiveBoardFilters();
  if (dom.metricTotalCard) dom.metricTotalCard.classList.toggle('is-active-filter', isAllFilter);
  if (dom.metricCriticalCard) dom.metricCriticalCard.classList.toggle('is-active-filter', isCriticalFilter);
  if (dom.metricCompletedCard) dom.metricCompletedCard.classList.toggle('is-active-filter', isResolvedFilter);
}

function syncBoardAssigneeFilterUi() {
  if (!dom.filterAssignee) return;
  const isChief = isCurrentUserServiceChief();
  const profiles = getCombinedProfiles();
  const names = profiles.map((p) => p.name);

  if (isChief) {
    const prevFilter = state.filters.assignee || dom.filterAssignee.value || 'all';
    dom.filterAssignee.innerHTML = '<option value="all">Responsable: Todos</option>';
    for (const name of names) {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = name;
      dom.filterAssignee.appendChild(opt);
    }
    dom.filterAssignee.disabled = false;
    if (names.includes(prevFilter)) {
      dom.filterAssignee.value = prevFilter;
      state.filters.assignee = prevFilter;
    } else {
      dom.filterAssignee.value = 'all';
      state.filters.assignee = 'all';
    }
  } else {
    const myName = resolveLoggedInMemberName();
    const label = myName ? `Responsable: ${myName} (Tú)` : 'Responsable: Solo tus tareas';
    dom.filterAssignee.innerHTML = `<option value="all">${escapeHtml(label)}</option>`;
    dom.filterAssignee.value = 'all';
    dom.filterAssignee.disabled = true;
    state.filters.assignee = 'all';
  }
}

function syncAssigneeSelects(selectedInModal = null) {
  const profiles = getCombinedProfiles();
  const names = profiles.map((p) => p.name);

  syncBoardAssigneeFilterUi();

  const targetModalVal = selectedInModal ?? dom.itemAssignee.value;
  dom.itemAssignee.innerHTML = '';
  if (names.length === 0) {
    const emptyOpt = document.createElement('option');
    emptyOpt.value = '';
    emptyOpt.textContent = 'Añade un miembro primero...';
    dom.itemAssignee.appendChild(emptyOpt);
  } else {
    for (const name of names) {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = name;
      dom.itemAssignee.appendChild(opt);
    }
    if (targetModalVal && names.includes(targetModalVal)) {
      dom.itemAssignee.value = targetModalVal;
    }
  }
}

function getSubtaskSummary(item) {
  const list = Array.isArray(item.subtasks) ? item.subtasks : [];
  const total = list.length;
  const done = list.filter((s) => s.done).length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  return { list, total, done, pct };
}

function buildSubtaskPillHtml(item) {
  const { total, done } = getSubtaskSummary(item);
  if (total === 0) return '';
  const complete = done === total;
  return `<span class="subtask-pill ${complete ? 'subtask-pill--complete' : ''}" title="Subtareas completadas">${done}/${total} sub</span>`;
}

function getAttachmentsList(item) {
  return Array.isArray(item?.attachments) ? item.attachments : [];
}

function formatFileSize(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(n < 10 * 1024 ? 1 : 0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function getFileBadgeVariant(ext) {
  const e = String(ext || '').toLowerCase();
  if (e === 'pdf') return 'pdf';
  if (['xls', 'xlsx', 'ods', 'csv'].includes(e)) return 'excel';
  if (['doc', 'docx', 'odt', 'rtf'].includes(e)) return 'word';
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(e)) return 'img';
  return 'other';
}

function buildAttachmentPillHtml(item) {
  const count = getAttachmentsList(item).length;
  if (count === 0) return '';
  const label = count === 1 ? '1 archivo adjunto' : `${count} archivos adjuntos`;
  return `<span class="attachment-pill" title="${escapeHtml(label)}">📎 ${count}</span>`;
}

function createKanbanCardElement(item) {
  const card = document.createElement('article');
  card.className = 'card';
  card.draggable = true;
  card.dataset.id = item.id;

  const avatarColor = getAvatarColors(item.assignee);
  const overdue = isOverdue(item);
  const typeLabel = TYPE_CONFIG[item.type]?.label ?? item.type;
  const prioLabel = PRIORITY_CONFIG[item.priority]?.label ?? item.priority;
  const sub = getSubtaskSummary(item);
  const attPill = buildAttachmentPillHtml(item);

  card.innerHTML = `
    <div class="card__top">
      <div class="card__left-tags">
        <span class="code-chip">${escapeHtml(item.code)}</span>
        <span class="badge badge--${escapeHtml(item.type)}">${escapeHtml(typeLabel)}</span>
      </div>
      <span class="prio-badge prio-badge--${escapeHtml(item.priority)}">${escapeHtml(prioLabel)}</span>
    </div>

    <h3 class="card__title" data-action="edit" data-id="${escapeHtml(item.id)}">${escapeHtml(item.title)}</h3>
    ${buildEntityChipHtml(item, { extraClass: 'entity-chip--card' })}
    ${item.description ? `<p class="card__desc">${escapeHtml(item.description)}</p>` : ''}
    ${
      sub.total > 0
        ? `<div class="card__subtask-bar">
             ${buildSubtaskPillHtml(item)}
             <div class="progress-bar"><div class="progress-bar__fill" style="width:${sub.pct}%"></div></div>
           </div>`
        : ''
    }

    <div class="card__meta">
      <button type="button" class="assignee-chip" data-open-member="${escapeHtml(item.assignee)}" title="Abrir ficha de ${escapeHtml(item.assignee)}">
        <span class="avatar" style="background:${avatarColor.bg};color:${avatarColor.fg}" aria-hidden="true">${escapeHtml(getInitials(item.assignee))}</span>
        <span class="assignee-chip__name">${escapeHtml(item.assignee)}</span>
      </button>
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:flex-end">
        ${attPill}
        ${
          item.dueDate
            ? `<span class="due-date ${overdue ? 'due-date--overdue' : ''}" title="${overdue ? 'Fecha límite vencida' : 'Fecha límite (ISO)'}">
                 ${escapeHtml(item.dueDate)}
               </span>`
            : ''
        }
      </div>
    </div>

    <div class="card__footer">
      <select class="status-select" data-action="status" data-id="${escapeHtml(item.id)}" aria-label="Cambiar estado de ${escapeHtml(item.code)}">
        ${buildStatusOptionsHtml(item.status)}
      </select>
      <div class="card__actions">
        <button type="button" class="icon-btn icon-btn--subtle" data-action="edit" data-id="${escapeHtml(item.id)}" aria-label="Editar ${escapeHtml(item.code)}" title="Editar">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 20h9"></path>
            <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
          </svg>
        </button>
        <button type="button" class="icon-btn icon-btn--subtle icon-btn--danger" data-action="delete" data-id="${escapeHtml(item.id)}" aria-label="Eliminar ${escapeHtml(item.code)}" title="Eliminar">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="3 6 5 6 21 6"></polyline>
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
            <path d="M10 11v6"></path>
            <path d="M14 11v6"></path>
          </svg>
        </button>
      </div>
    </div>
  `;

  card.addEventListener('dragstart', (event) => {
    state.draggedItemId = item.id;
    card.classList.add('is-dragging');
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', item.id);
  });

  card.addEventListener('dragend', () => {
    state.draggedItemId = null;
    card.classList.remove('is-dragging');
    document.querySelectorAll('.kanban-column.is-drag-over').forEach((c) => c.classList.remove('is-drag-over'));
  });

  return card;
}

function renderKanban(filteredItems) {
  for (const status of Object.keys(STATUS_CONFIG)) {
    const colBody = $(`col-${status}`);
    const countEl = $(`count-${status}`);
    const columnItems = sortItems(filteredItems.filter((item) => item.status === status));

    countEl.textContent = String(columnItems.length);
    colBody.innerHTML = '';

    if (columnItems.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'column-empty';
      empty.textContent = hasActiveBoardFilters()
        ? 'Sin coincidencias en esta columna'
        : 'Arrastra aquí una tarjeta o pulsa +';
      colBody.appendChild(empty);
      continue;
    }

    const fragment = document.createDocumentFragment();
    for (const item of columnItems) {
      fragment.appendChild(createKanbanCardElement(item));
    }
    colBody.appendChild(fragment);
  }
}

function renderListView(filteredItems) {
  const sorted = sortItems(filteredItems);
  dom.listTableBody.innerHTML = '';

  if (sorted.length === 0) {
    dom.listTableBody.innerHTML = `
      <tr>
        <td colspan="9" class="table-empty">No se encontraron registros con los filtros aplicados.</td>
      </tr>
    `;
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const item of sorted) {
    const tr = document.createElement('tr');
    const avatarColor = getAvatarColors(item.assignee);
    const overdue = isOverdue(item);
    const typeLabel = TYPE_CONFIG[item.type]?.label ?? item.type;
    const prioLabel = PRIORITY_CONFIG[item.priority]?.label ?? item.priority;

    const entityCellHtml = buildEntityChipHtml(item) || '<span class="table-desc">—</span>';

    tr.innerHTML = `
      <td><span class="code-chip">${escapeHtml(item.code)}</span></td>
      <td><span class="badge badge--${escapeHtml(item.type)}">${escapeHtml(typeLabel)}</span></td>
      <td>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <div class="table-title" data-action="edit" data-id="${escapeHtml(item.id)}">${escapeHtml(item.title)}</div>
          ${buildSubtaskPillHtml(item)}
          ${buildAttachmentPillHtml(item)}
        </div>
        ${item.description ? `<div class="table-desc">${escapeHtml(item.description)}</div>` : ''}
      </td>
      <td>${entityCellHtml}</td>
      <td><span class="prio-badge prio-badge--${escapeHtml(item.priority)}">${escapeHtml(prioLabel)}</span></td>
      <td>
        <button type="button" class="assignee-chip" data-open-member="${escapeHtml(item.assignee)}" title="Ver ficha de ${escapeHtml(item.assignee)}">
          <span class="avatar" style="background:${avatarColor.bg};color:${avatarColor.fg}" aria-hidden="true">${escapeHtml(getInitials(item.assignee))}</span>
          <span class="assignee-chip__name">${escapeHtml(item.assignee)}</span>
        </button>
      </td>
      <td>${item.dueDate ? `<span class="due-date ${overdue ? 'due-date--overdue' : ''}">${escapeHtml(item.dueDate)}</span>` : '<span class="code-chip">—</span>'}</td>
      <td>
        <select class="status-select" data-action="status" data-id="${escapeHtml(item.id)}" aria-label="Estado de ${escapeHtml(item.code)}">
          ${buildStatusOptionsHtml(item.status)}
        </select>
      </td>
      <td class="col-actions">
        <button type="button" class="icon-btn icon-btn--subtle" data-action="edit" data-id="${escapeHtml(item.id)}" title="Editar">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 20h9"></path>
            <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
          </svg>
        </button>
        <button type="button" class="icon-btn icon-btn--subtle icon-btn--danger" data-action="delete" data-id="${escapeHtml(item.id)}" title="Eliminar">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="3 6 5 6 21 6"></polyline>
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
            <path d="M10 11v6"></path>
            <path d="M14 11v6"></path>
          </svg>
        </button>
      </td>
    `;
    fragment.appendChild(tr);
  }
  dom.listTableBody.appendChild(fragment);
}

/* ==========================================================================
   SECCIÓN EQUIPO: Fichas por Miembro con sus Tareas
   ========================================================================== */

function getMemberStats(memberName) {
  const memberItems = sortItems(
    state.items.filter((i) => i.assignee.toLowerCase() === memberName.toLowerCase())
  );
  const total = memberItems.length;
  const resolved = memberItems.filter((i) => i.status === 'resuelto').length;
  const active = total - resolved;
  const criticalOpen = memberItems.filter(
    (i) => i.type === 'incidencia' && i.priority === 'critica' && i.status !== 'resuelto'
  ).length;
  const pct = total > 0 ? Math.round((resolved / total) * 100) : 0;

  let subtasksTotal = 0;
  let subtasksDone = 0;
  for (const item of memberItems) {
    const s = getSubtaskSummary(item);
    subtasksTotal += s.total;
    subtasksDone += s.done;
  }

  return { memberItems, total, resolved, active, criticalOpen, pct, subtasksTotal, subtasksDone };
}

function getOrgLevelLabel(level) {
  return ORG_LEVEL_META[level]?.label || 'Personal Administrativo';
}

function getAssignmentModeLabel(mode) {
  return ASSIGNMENT_MODE_META[mode]?.label || 'Titular / Fijo';
}

function getLoggedInUserProfile() {
  const email = getLoggedInEmailClean();
  if (!email) return null;
  return (
    getCombinedProfiles().find(
      (p) => String(p.email || '').trim().toLowerCase() === email
    ) || null
  );
}

function getLoggedInUserSections() {
  const prof = getLoggedInUserProfile();
  if (!prof) return [];
  const sections = [];
  const main = String(prof.sectionUnit || '').trim();
  if (main && main !== 'Apoyo transversal' && main !== 'Sin sección') {
    sections.push(main);
  }
  if (Array.isArray(prof.collaboratingSections)) {
    for (const s of prof.collaboratingSections) {
      const clean = String(s || '').trim();
      if (clean && clean !== 'Apoyo transversal' && clean !== 'Sin sección' && !sections.includes(clean)) {
        sections.push(clean);
      }
    }
  }
  return sections;
}

function getVisibleTeamProfiles() {
  const allProfiles = getCombinedProfiles();
  if (isCurrentUserServiceChief()) return allProfiles;
  const userSections = getLoggedInUserSections();
  if (userSections.length === 0) return [];
  return allProfiles.filter((profile) => {
    if (profile.positionLevel === 'jefe_servicio') return false;
    const inMain = userSections.includes(String(profile.sectionUnit || '').trim());
    const inCollab =
      Array.isArray(profile.collaboratingSections) &&
      profile.collaboratingSections.some((s) => userSections.includes(String(s || '').trim()));
    return inMain || inCollab;
  });
}

function renderOrgHierarchyBanner(allProfiles) {
  if (!dom.orgHierarchyBanner) return;
  if (!isCurrentUserServiceChief()) {
    dom.orgHierarchyBanner.hidden = true;
    dom.orgHierarchyBanner.innerHTML = '';
    return;
  }
  dom.orgHierarchyBanner.hidden = false;

  const serviceChief = allProfiles.find((p) => p.positionLevel === 'jefe_servicio');
  const countInSection = (sec) =>
    allProfiles.filter(
      (p) =>
        p.positionLevel !== 'jefe_servicio' &&
        (p.sectionUnit === sec || (Array.isArray(p.collaboratingSections) && p.collaboratingSections.includes(sec)))
    ).length;
  const adminCount = allProfiles.filter((p) => p.positionLevel === 'administrativo').length;
  const hasOrgFilter =
    state.teamFilterSection !== 'all' || state.teamFilterLevel !== 'all' || state.teamFilterMode !== 'all';
  const chiefActive = state.teamFilterLevel === 'jefe_servicio';

  const branches = [
    {
      section: 'Gestión Tributaria',
      title: 'Sección de Gestión Tributaria',
      units: ['Jefe de Negociado de Tributos', 'Jefe de Negociado de Tasas Medioambientales'],
    },
    {
      section: 'Inspección',
      title: 'Sección de Inspección',
      units: ['Jefe de Negociado de Inspección', 'Jefe de Negociado de Procedimientos'],
    },
    {
      section: 'Catastro',
      title: 'Sección de Catastro',
      units: ['Jefe de Negociado de Inmuebles'],
    },
  ];

  dom.orgHierarchyBanner.innerHTML = `
    <div class="org-tree__top">
      <button type="button" class="org-tree__root-btn${chiefActive ? ' is-selected' : ''}" data-org-filter-level="jefe_servicio" title="Ver ficha y tareas del Jefe de Servicio" aria-pressed="${chiefActive}">
        <span class="org-level-badge org-level-badge--jefe_servicio">Jefe de Servicio</span>
        <span>${escapeHtml(serviceChief ? serviceChief.name : 'Sin titular asignado')}</span>
      </button>
      ${
        hasOrgFilter
          ? `<button type="button" class="btn btn--ghost btn--sm" data-org-reset>Ver toda la plantilla (${allProfiles.length})</button>`
          : `<span class="metric-card__meta">Pulsa cualquier sección o nivel para filtrar las fichas · ${allProfiles.length} puestos registrados</span>`
      }
    </div>

    <div class="org-tree__sections">
      ${branches
        .map((branch) => {
          const active = state.teamFilterSection === branch.section;
          return `
            <button type="button" class="org-branch ${active ? 'is-selected' : ''}" data-org-filter-section="${escapeHtml(branch.section)}">
              <div class="org-branch__head">
                <span class="org-branch__title">${escapeHtml(branch.title)}</span>
                <span class="org-branch__count">${countInSection(branch.section)}</span>
              </div>
              <div class="org-branch__units">
                ${branch.units.map((u) => `<span class="org-branch__unit">— ${escapeHtml(u)}</span>`).join('')}
              </div>
            </button>
          `;
        })
        .join('')}
    </div>

    <div class="org-tree__admin-bar">
      <span>
        <strong style="color:var(--text-primary)">Personal Administrativo (${adminCount}):</strong>
        dependencia itinerante por jefatura/negociado o colaboración transversal entre secciones.
      </span>
      <button type="button" class="btn btn--ghost btn--sm" data-org-filter-level="administrativo">
        Filtrar personal administrativo →
      </button>
    </div>
  `;
}

function renderTeamSheets() {
  const allProfiles = getCombinedProfiles();
  const isChief = isCurrentUserServiceChief();
  renderOrgHierarchyBanner(allProfiles);

  if (dom.teamFilterSection) {
    dom.teamFilterSection.hidden = !isChief;
    if (!isChief) {
      state.teamFilterSection = 'all';
      dom.teamFilterSection.value = 'all';
    }
  }
  if (dom.teamFilterLevel) {
    const chiefOpt = dom.teamFilterLevel.querySelector('option[value="jefe_servicio"]');
    if (chiefOpt) chiefOpt.hidden = !isChief;
    if (!isChief && state.teamFilterLevel === 'jefe_servicio') {
      state.teamFilterLevel = 'all';
      dom.teamFilterLevel.value = 'all';
    }
  }

  const baseProfiles = getVisibleTeamProfiles();
  const query = state.teamSearch.trim().toLowerCase();
  const sectionFilter = isChief ? state.teamFilterSection : 'all';
  const levelFilter = state.teamFilterLevel;
  const mode = state.teamFilterMode;

  const profiles = baseProfiles.filter((profile) => {
    // La ficha y tareas del Jefe de Servicio solo se muestran al pulsar su botón específico
    if (profile.positionLevel === 'jefe_servicio') {
      if (!isChief || levelFilter !== 'jefe_servicio') return false;
    }

    const stats = getMemberStats(profile.name);
    if (sectionFilter !== 'all') {
      const inMain = profile.sectionUnit === sectionFilter;
      const inCollab =
        Array.isArray(profile.collaboratingSections) &&
        profile.collaboratingSections.includes(sectionFilter);
      if (!inMain && !inCollab) return false;
    }
    if (levelFilter !== 'all' && profile.positionLevel !== levelFilter) return false;
    if (mode === 'itinerante' && profile.assignmentMode === 'titular') return false;
    if (mode === 'active' && stats.active === 0) return false;
    if (mode === 'critical' && stats.criticalOpen === 0) return false;
    if (query) {
      const collabText = Array.isArray(profile.collaboratingSections)
        ? profile.collaboratingSections.join(' ')
        : '';
      const hay = `${profile.employeeCode || ''} ${profile.name} ${profile.role} ${profile.specialty} ${profile.email} ${profile.phone || ''} ${profile.extension || ''} ${profile.sectionUnit} ${profile.negociadoUnit} ${profile.reportsTo} ${collabText} ${getOrgLevelLabel(profile.positionLevel)}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  dom.memberSheetsGrid.innerHTML = '';

  if (profiles.length === 0) {
    const emptyMsg = !isChief && getLoggedInUserSections().length === 0
      ? 'No tienes ninguna sección asignada en tu ficha, por lo que no hay fichas de equipo visibles.'
      : 'No se encontraron fichas de miembros con los filtros actuales.';
    dom.memberSheetsGrid.innerHTML = `
      <div class="panel-card" style="grid-column: 1 / -1; padding: 36px; text-align: center; color: var(--text-muted);">
        ${escapeHtml(emptyMsg)}
      </div>
    `;
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const profile of profiles) {
    const stats = getMemberStats(profile.name);
    const colors = getAvatarColors(profile.name);

    const card = document.createElement('article');
    card.className = 'member-sheet';

    const tasksHtml =
      stats.memberItems.length === 0
        ? '<div class="column-empty">Sin tareas ni incidencias asignadas actualmente.</div>'
        : stats.memberItems
            .map((item) => {
              const overdue = isOverdue(item);
              const prioLabel = PRIORITY_CONFIG[item.priority]?.label ?? item.priority;
              const typeLabel = TYPE_CONFIG[item.type]?.label ?? item.type;
              return `
                <div class="sheet-task-row">
                  <div class="sheet-task-row__main">
                    <div class="sheet-task-row__tags">
                      <span class="code-chip">${escapeHtml(item.code)}</span>
                      <span class="badge badge--${escapeHtml(item.type)}">${escapeHtml(typeLabel)}</span>
                      <span class="prio-badge prio-badge--${escapeHtml(item.priority)}">${escapeHtml(prioLabel)}</span>
                      ${
                        item.dueDate
                          ? `<span class="due-date ${overdue ? 'due-date--overdue' : ''}">${escapeHtml(item.dueDate)}</span>`
                          : ''
                      }
                    </div>
                    <div class="sheet-task-row__title" data-action="edit" data-id="${escapeHtml(item.id)}" title="${escapeHtml(item.title)}">
                      ${escapeHtml(item.title)}
                    </div>
                  </div>
                  <div class="sheet-task-row__controls">
                    <select class="status-select" data-action="status" data-id="${escapeHtml(item.id)}" aria-label="Estado de ${escapeHtml(item.code)}">
                      ${buildStatusOptionsHtml(item.status)}
                    </select>
                  </div>
                </div>
              `;
            })
            .join('');

    const kindLabel = profile.kind === 'colaborador' ? 'Colaborador' : 'Equipo';
    const empCodeHtml = profile.employeeCode
      ? `<span class="code-chip" title="Código identificativo">${escapeHtml(profile.employeeCode)}</span>`
      : '';

    card.innerHTML = `
      <header class="member-sheet__header">
        <div class="member-sheet__identity">
          <span class="avatar avatar--md" style="background:${colors.bg};color:${colors.fg}" aria-hidden="true">${escapeHtml(getInitials(profile.name))}</span>
          <div style="min-width:0">
            <div class="member-sheet__name-row">
              <h3 class="member-sheet__name" data-open-member="${escapeHtml(profile.name)}">${escapeHtml(profile.name)}</h3>
              ${empCodeHtml}
              <span class="kind-pill kind-pill--${escapeHtml(profile.kind)}">${kindLabel}</span>
            </div>
            <p class="member-sheet__role">${escapeHtml(profile.role)}${profile.specialty ? ` · ${escapeHtml(profile.specialty)}` : ''}</p>
          </div>
        </div>
        <button type="button" class="icon-btn" data-edit-profile="${escapeHtml(profile.id)}" title="Editar ficha individual">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 20h9"></path>
            <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
          </svg>
        </button>
      </header>

      <div class="member-sheet__stats">
        <div class="mini-stat">
          <span class="mini-stat__label">Asignadas</span>
          <span class="mini-stat__val">${stats.total}</span>
        </div>
        <div class="mini-stat">
          <span class="mini-stat__label">Activas</span>
          <span class="mini-stat__val">${stats.active}</span>
        </div>
        <div class="mini-stat">
          <span class="mini-stat__label">Críticas</span>
          <span class="mini-stat__val ${stats.criticalOpen > 0 ? 'mini-stat__val--danger' : ''}">${stats.criticalOpen}</span>
        </div>
        <div class="mini-stat">
          <span class="mini-stat__label">Resueltas</span>
          <span class="mini-stat__val mini-stat__val--emerald">${stats.resolved}</span>
        </div>
      </div>

      <div class="member-sheet__progress">
        <div class="progress-bar" role="progressbar" aria-label="Avance de ${escapeHtml(profile.name)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${stats.pct}" style="margin-top:0;flex:1">
          <div class="progress-bar__fill" style="width:${stats.pct}%"></div>
        </div>
        <span class="member-sheet__progress-label">${stats.pct}% completado</span>
      </div>

      <div class="member-sheet__tasks">${tasksHtml}</div>

      <footer class="member-sheet__footer">
        <button type="button" class="btn btn--emerald-ghost btn--sm" data-assign-member="${escapeHtml(profile.name)}">
          + Asignar tarea
        </button>
        <div class="member-sheet__footer-links">
          <button type="button" class="btn btn--secondary btn--sm" data-open-member-chat="${escapeHtml(profile.name)}" title="Abrir chat tipo WhatsApp con ${escapeHtml(profile.name)}">
            💬 Chat
          </button>
          <button type="button" class="btn btn--secondary btn--sm" data-member-pdf="${escapeHtml(profile.name)}" title="Descargar informe PDF de las tareas de ${escapeHtml(profile.name)}">
            📄 PDF
          </button>
          ${
            canCurrentUserViewCalendarFor(profile.name)
              ? `<button type="button" class="btn btn--secondary btn--sm" data-open-member-calendar="${escapeHtml(profile.name)}" title="Abrir calendario de tareas asignadas">📅 Calendario</button>`
              : ''
          }
          <button type="button" class="btn btn--ghost btn--sm" data-open-member="${escapeHtml(profile.name)}">
            Ver ficha →
          </button>
        </div>
      </footer>
    `;

    fragment.appendChild(card);
  }

  dom.memberSheetsGrid.appendChild(fragment);
}

/* ==========================================================================
   SECCIÓN COLABORADORES: Directorio y Barras de Carga
   ========================================================================== */

function renderCollaboratorsSection() {
  const allProfiles = getCombinedProfiles();
  const internalCount = allProfiles.filter((p) => p.kind === 'equipo').length;
  const externalCount = allProfiles.filter((p) => p.kind === 'colaborador').length;
  const totalOpen = state.items.filter((i) => i.status !== 'resuelto').length;
  const avgLoad = allProfiles.length > 0 ? (totalOpen / allProfiles.length).toFixed(1) : '0';

  dom.collabTotal.textContent = String(allProfiles.length);
  dom.collabInternal.textContent = String(internalCount);
  dom.collabExternal.textContent = String(externalCount);
  dom.collabAvgLoad.textContent = String(avgLoad);

  document.querySelectorAll('#collabMetrics [data-kpi-action]').forEach((card) => {
    const act = card.dataset.kpiAction;
    const isAct =
      (act === 'collab:all' && state.collabFilter === 'all') ||
      (act === 'collab:equipo' && state.collabFilter === 'equipo') ||
      (act === 'collab:colaborador' && state.collabFilter === 'colaborador');
    card.classList.toggle('is-active-filter', isAct);
  });

  const collabQuery = normalizeSearchText(state.collabSearch);
  const collabSection = state.collabFilterSection;

  const filtered = allProfiles
    .filter((p) => {
      if (state.collabFilter !== 'all' && p.kind !== state.collabFilter) return false;
      if (collabSection !== 'all') {
        const inMain = p.sectionUnit === collabSection;
        const inCollab =
          Array.isArray(p.collaboratingSections) && p.collaboratingSections.includes(collabSection);
        if (!inMain && !inCollab) return false;
      }
      if (collabQuery) {
        const collabText = Array.isArray(p.collaboratingSections)
          ? p.collaboratingSections.join(' ')
          : '';
        const hay = normalizeSearchText(
          `${p.employeeCode || ''} ${p.name} ${p.role} ${p.specialty} ${p.email} ${p.phone || ''} ${p.extension || ''} ${p.sectionUnit} ${p.negociadoUnit} ${p.reportsTo} ${collabText} ${getOrgLevelLabel(p.positionLevel)}`
        );
        if (!hay.includes(collabQuery)) return false;
      }
      return true;
    })
    .map((p) => ({ profile: p, stats: getMemberStats(p.name) }))
    .sort((a, b) => b.stats.active - a.stats.active || b.stats.total - a.stats.total);

  const maxLoad = Math.max(1, ...filtered.map((x) => x.stats.total));
  dom.collabList.innerHTML = '';

  if (filtered.length === 0) {
    dom.collabList.innerHTML = '<div class="table-empty">No se encontraron personas con los filtros aplicados.</div>';
    return;
  }

  const fragment = document.createDocumentFragment();
  filtered.forEach(({ profile, stats }, idx) => {
    const colors = getAvatarColors(profile.name);
    const barWidth = Math.round((stats.total / maxLoad) * 100);
    const levelKey = profile.positionLevel || 'administrativo';
    const row = document.createElement('div');
    row.className = 'collab-row';

    row.innerHTML = `
      <div class="collab-row__top">
        <div class="collab-row__person">
          <span class="collab-row__rank">${String(idx + 1).padStart(2, '0')}</span>
          <span class="avatar avatar--md" style="background:${colors.bg};color:${colors.fg}" aria-hidden="true">${escapeHtml(getInitials(profile.name))}</span>
          <div>
            <div class="member-sheet__name-row">
              <span class="collab-row__name" data-open-member="${escapeHtml(profile.name)}">${escapeHtml(profile.name)}</span>
              ${profile.employeeCode ? `<span class="code-chip" title="Código identificativo">${escapeHtml(profile.employeeCode)}</span>` : ''}
              <span class="org-level-badge org-level-badge--${escapeHtml(levelKey)}">${escapeHtml(getOrgLevelLabel(levelKey))}</span>
              ${
                profile.assignmentMode && profile.assignmentMode !== 'titular'
                  ? `<span class="org-mode-pill org-mode-pill--${escapeHtml(profile.assignmentMode)}">${escapeHtml(getAssignmentModeLabel(profile.assignmentMode))}</span>`
                  : ''
              }
            </div>
            <div class="collab-row__sub">
              ${escapeHtml(profile.sectionUnit || '')}${profile.negociadoUnit ? ` · ${escapeHtml(profile.negociadoUnit)}` : ''}${profile.role ? ` · ${escapeHtml(profile.role)}` : ''}
            </div>
          </div>
        </div>

        <div class="collab-row__right">
          <span class="collab-row__load-text">${stats.active} activas / ${stats.total} totales</span>
          <button type="button" class="btn btn--emerald-ghost btn--sm" data-open-member="${escapeHtml(profile.name)}">
            Ver ficha
          </button>
          <button type="button" class="icon-btn" data-edit-profile="${escapeHtml(profile.id)}" title="Editar perfil">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 20h9"></path>
              <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
            </svg>
          </button>
        </div>
      </div>
      <div class="collab-row__bar">
        <div class="progress-bar" style="margin-top:0">
          <div class="progress-bar__fill" style="width:${barWidth}%"></div>
        </div>
      </div>
    `;
    fragment.appendChild(row);
  });

  dom.collabList.appendChild(fragment);
}

/* ==========================================================================
   SECCIÓN RESUMEN (Estadísticas Agregadas y Gráfica de Líneas por Fases)
   ========================================================================== */

function buildDateRange(days) {
  const result = [];
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  for (let offset = days - 1; offset >= 0; offset--) {
    const d = new Date(today);
    d.setDate(today.getDate() - offset);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    result.push(iso);
  }
  return result;
}

function formatShortDateEs(isoDate) {
  const [, month, day] = String(isoDate).split('-');
  return `${day}/${month}`;
}

function formatFullDateEs(isoDate) {
  const [year, month, day] = String(isoDate).split('-');
  return `${day}/${month}/${year}`;
}

function computePhaseSeries(days, typeFilter, sourceItems = null) {
  const dates = buildDateRange(days);
  const today = dates[dates.length - 1];
  const base = Array.isArray(sourceItems) ? sourceItems : state.items;
  const filteredItems =
    typeFilter === 'all' ? base : base.filter((i) => i.type === typeFilter);

  const daily = dates.map((dateStr) => {
    const counts = { pendiente: 0, en_progreso: 0, en_revision: 0, resuelto: 0 };

    for (const item of filteredItems) {
      const history =
        Array.isArray(item.statusHistory) && item.statusHistory.length > 0
          ? item.statusHistory
          : [{ date: String(item.createdAt || '').slice(0, 10) || today, status: item.status }];

      if (history[0].date > dateStr) continue;

      let statusOnDate = history[0].status;
      for (const entry of history) {
        if (entry.date <= dateStr) {
          statusOnDate = entry.status;
        } else {
          break;
        }
      }
      if (dateStr === today && STATUS_CONFIG[item.status]) {
        statusOnDate = item.status;
      }
      if (statusOnDate in counts) {
        counts[statusOnDate] += 1;
      }
    }

    return { date: dateStr, counts };
  });

  return { dates, daily, totalItems: filteredItems.length };
}

function buildSmoothLinePath(points) {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const dx = (p1.x - p0.x) * 0.42;
    d += ` C ${(p0.x + dx).toFixed(1)} ${p0.y.toFixed(1)}, ${(p1.x - dx).toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

function renderPhaseLineChart(sourceItems = null) {
  if (!dom.phaseLineChartWrap) return;
  const scoped = Array.isArray(sourceItems) ? sourceItems : getStatsBaseItemsBySection();
  const { dates, daily } = computePhaseSeries(state.chartRange, state.chartType, scoped);
  const phaseKeys = Object.keys(STATUS_CONFIG);

  // Actualizar contadores actuales en la leyenda
  const latestCounts = daily[daily.length - 1]?.counts || {
    pendiente: 0,
    en_progreso: 0,
    en_revision: 0,
    resuelto: 0,
  };
  for (const key of phaseKeys) {
    const el = document.getElementById(`legendCount-${key}`);
    if (el) el.textContent = String(latestCounts[key] ?? 0);
  }

  const activePhases = phaseKeys.filter((p) => state.chartPhases[p]);

  // Calcular escala Y entera limpia
  let maxVal = 0;
  for (const day of daily) {
    for (const p of activePhases) {
      if (day.counts[p] > maxVal) maxVal = day.counts[p];
    }
  }
  const rawMax = Math.max(4, maxVal);
  const yStep = rawMax <= 6 ? 1 : rawMax <= 12 ? 2 : Math.ceil(rawMax / 5);
  const maxY = Math.ceil(rawMax / yStep) * yStep;

  const W = 1120;
  const H = 265;
  const padL = 34;
  const padR = 16;
  const padT = 16;
  const padB = 32;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const xAt = (idx) => (dates.length > 1 ? padL + (idx / (dates.length - 1)) * plotW : padL + plotW / 2);
  const yAt = (val) => padT + plotH - (val / maxY) * plotH;

  // Líneas horizontales y eje Y
  let gridHtml = '';
  for (let v = 0; v <= maxY; v += yStep) {
    const y = yAt(v);
    gridHtml += `
      <line class="chart-grid-line" x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" />
      <text class="chart-axis-text" x="${padL - 10}" y="${(y + 4).toFixed(1)}" text-anchor="end">${v}</text>
    `;
  }

  // Etiquetas eje X
  const tickInterval = state.chartRange <= 7 ? 1 : state.chartRange <= 14 ? 2 : 5;
  let xAxisHtml = '';
  dates.forEach((iso, idx) => {
    const isLast = idx === dates.length - 1;
    const isTick = idx % tickInterval === 0 || isLast;
    if (!isTick) return;
    // Evitar solapamiento si el penúltimo tick está muy cerca del último
    if (!isLast && idx === dates.length - 2 && tickInterval > 1) return;
    const x = xAt(idx);
    xAxisHtml += `
      <text class="chart-axis-text" x="${x.toFixed(1)}" y="${H - 10}" text-anchor="${idx === 0 ? 'start' : isLast ? 'end' : 'middle'}">${formatShortDateEs(iso)}</text>
    `;
  });

  // Curvas y puntos por fase activa
  let areaHtml = '';
  let linesHtml = '';
  let dotsHtml = '';
  const baseR = state.chartRange > 20 ? 2.8 : 3.8;

  if (activePhases.length === 0) {
    linesHtml = `<text class="chart-axis-text" x="${(W / 2).toFixed(1)}" y="${(padT + plotH / 2).toFixed(1)}" text-anchor="middle">Activa al menos una fase en la leyenda superior para ver la evolución.</text>`;
  } else {
    for (const phase of activePhases) {
      const color = PHASE_COLORS[phase];
      const pts = daily.map((day, idx) => ({
        x: xAt(idx),
        y: yAt(day.counts[phase]),
        val: day.counts[phase],
        idx,
      }));
      const linePath = buildSmoothLinePath(pts);

      if (phase === 'resuelto' && pts.length > 1) {
        const baselineY = (padT + plotH).toFixed(1);
        const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${baselineY} L ${pts[0].x.toFixed(1)} ${baselineY} Z`;
        areaHtml += `<path d="${areaPath}" fill="url(#emeraldAreaGrad)" opacity="0.9" />`;
      }

      linesHtml += `<path class="chart-line-path" d="${linePath}" stroke="${color}" />`;

      for (const pt of pts) {
        dotsHtml += `
          <circle
            class="chart-dot"
            data-day-idx="${pt.idx}"
            data-base-r="${baseR}"
            cx="${pt.x.toFixed(1)}"
            cy="${pt.y.toFixed(1)}"
            r="${baseR}"
            fill="var(--chart-dot-fill)"
            stroke="${color}"
            stroke-width="2"
          />
        `;
      }
    }
  }

  // Bandas interactivas invisibles para tooltip por día
  const colStep = dates.length > 1 ? plotW / (dates.length - 1) : plotW;
  let hitColsHtml = '';
  dates.forEach((_, idx) => {
    const cx = xAt(idx);
    const rectX = Math.max(padL - 6, cx - colStep / 2);
    const rectW = Math.min(W - padR + 6 - rectX, idx === 0 || idx === dates.length - 1 ? colStep / 2 + 6 : colStep);
    hitColsHtml += `
      <rect
        class="chart-hit-col"
        data-day-idx="${idx}"
        x="${rectX.toFixed(1)}"
        y="${padT}"
        width="${Math.max(8, rectW).toFixed(1)}"
        height="${plotH}"
        fill="transparent"
        style="cursor: crosshair"
      />
    `;
  });

  // Limpiar SVG anterior manteniendo #chartTooltip intacto
  const existingSvg = dom.phaseLineChartWrap.querySelector('svg.line-chart-svg');
  if (existingSvg) existingSvg.remove();
  dom.chartTooltip.hidden = true;

  const svgMarkup = `
    <svg class="line-chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfica de líneas de evolución diaria por fase">
      <defs>
        <linearGradient id="emeraldAreaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--status-resuelto)" stop-opacity="0.22" />
          <stop offset="100%" stop-color="var(--status-resuelto)" stop-opacity="0.0" />
        </linearGradient>
      </defs>
      <g class="chart-grid">${gridHtml}</g>
      <g class="chart-xaxis">${xAxisHtml}</g>
      <g class="chart-areas">${areaHtml}</g>
      <line class="chart-hover-guide" id="chartHoverGuide" x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" style="opacity:0" />
      <g class="chart-lines">${linesHtml}</g>
      <g class="chart-dots">${dotsHtml}</g>
      <g class="chart-hits">${hitColsHtml}</g>
    </svg>
  `;

  dom.phaseLineChartWrap.insertAdjacentHTML('afterbegin', svgMarkup);

  const svgEl = dom.phaseLineChartWrap.querySelector('svg.line-chart-svg');
  const hoverGuide = svgEl.querySelector('#chartHoverGuide');
  const allDots = svgEl.querySelectorAll('.chart-dot');

  const showDayTooltip = (dayIdx) => {
    const dayData = daily[dayIdx];
    if (!dayData) return;
    const xSvg = xAt(dayIdx);
    hoverGuide.setAttribute('x1', xSvg.toFixed(1));
    hoverGuide.setAttribute('x2', xSvg.toFixed(1));
    hoverGuide.style.opacity = '1';

    allDots.forEach((dot) => {
      const match = Number(dot.dataset.dayIdx) === dayIdx;
      dot.setAttribute('r', match ? '5.4' : dot.dataset.baseR);
    });

    const totalDay = Object.values(dayData.counts).reduce((acc, v) => acc + v, 0);
    const typeLabel =
      state.chartType === 'tarea'
        ? 'Tareas'
        : state.chartType === 'incidencia'
          ? 'Incidencias'
          : 'Total';

    dom.chartTooltip.innerHTML = `
      <div class="chart-tooltip__date">${formatFullDateEs(dayData.date)} · ${typeLabel}: ${totalDay}</div>
      ${phaseKeys
        .map((phase) => {
          const dim = !state.chartPhases[phase] ? 'style="opacity:0.45"' : '';
          return `
            <div class="chart-tooltip__row" ${dim}>
              <span class="chart-tooltip__left">
                <span class="status-dot status-dot--${phase}"></span>
                <span>${escapeHtml(STATUS_CONFIG[phase].label)}</span>
              </span>
              <strong>${dayData.counts[phase]}</strong>
            </div>
          `;
        })
        .join('')}
    `;
    dom.chartTooltip.hidden = false;

    // Posicionar tooltip dentro de los límites de .chart-stage
    const wrapRect = dom.phaseLineChartWrap.getBoundingClientRect();
    const svgRect = svgEl.getBoundingClientRect();
    const pxX = ((xSvg / W) * svgRect.width) + (svgRect.left - wrapRect.left);
    const tipWidth = dom.chartTooltip.offsetWidth || 195;
    const placeLeft = pxX > wrapRect.width * 0.62;
    const targetLeft = placeLeft ? pxX - tipWidth - 14 : pxX + 14;
    const clampedLeft = Math.max(12, Math.min(wrapRect.width - tipWidth - 12, targetLeft));
    dom.chartTooltip.style.left = `${clampedLeft}px`;
    dom.chartTooltip.style.top = '16px';
  };

  const hideTooltip = () => {
    hoverGuide.style.opacity = '0';
    dom.chartTooltip.hidden = true;
    allDots.forEach((dot) => dot.setAttribute('r', dot.dataset.baseR));
  };

  svgEl.querySelectorAll('.chart-hit-col').forEach((col) => {
    col.addEventListener('mouseenter', () => showDayTooltip(Number(col.dataset.dayIdx)));
  });
  svgEl.addEventListener('mouseleave', hideTooltip);
}

function formatUpcomingDueBadge(isoDate, todayIso, overdue) {
  if (overdue) return { label: `Vencida · ${formatShortDateEs(isoDate)}`, cls: 'dash-due-pill--overdue' };
  if (isoDate === todayIso) return { label: 'Hoy', cls: 'dash-due-pill--today' };
  const today = parseLocalIsoDate(todayIso);
  const tomorrowIso = formatLocalIsoDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1));
  if (isoDate === tomorrowIso) return { label: 'Mañana', cls: 'dash-due-pill--soon' };
  return { label: formatShortDateEs(isoDate), cls: '' };
}

function renderResumenCalendarWidget() {
  if (!dom.dashCalWeekStrip || !dom.dashCalUpcomingList) return;

  const todayIso = getTodayIso();
  const todayDate = parseLocalIsoDate(todayIso);
  const monday = getMondayOfWeek(todayDate);
  const myName = resolveLoggedInMemberName();
  const isAdmin = isCurrentUserChatAdmin();
  const scopedItems = myName
    ? state.items.filter((i) => String(i.assignee || '').toLowerCase() === myName.toLowerCase())
    : isAdmin
      ? state.items
      : [];

  const datedOpen = scopedItems.filter(
    (i) => i.status !== 'resuelto' && /^\d{4}-\d{2}-\d{2}$/.test(String(i.dueDate || ''))
  );
  const dueTodayCount = datedOpen.filter((i) => i.dueDate === todayIso).length;

  if (dom.dashCalendarSubtitle) {
    const scopeLabel = myName
      ? `Tu semana (L–V) · ${myName}`
      : isAdmin
        ? 'Semana laborable del equipo (L–V)'
        : 'Tu calendario privado (vincula tu correo en Equipo)';
    dom.dashCalendarSubtitle.textContent =
      dueTodayCount > 0
        ? `${scopeLabel} · ${dueTodayCount} ${dueTodayCount === 1 ? 'vence hoy' : 'vencen hoy'}`
        : `${scopeLabel} · sin vencimientos hoy`;
  }

  // Franja Lunes–Viernes clicable
  dom.dashCalWeekStrip.innerHTML = Array.from({ length: 5 }, (_, idx) => {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
    const iso = formatLocalIsoDate(d);
    const isToday = iso === todayIso;
    const dayItems = scopedItems.filter((i) => i.dueDate === iso);
    const openOnDay = dayItems.filter((i) => i.status !== 'resuelto');
    const hasOverdue = openOnDay.some((i) => isOverdue(i));
    return `
      <button
        type="button"
        class="dash-cal-day${isToday ? ' is-today' : ''}${hasOverdue ? ' has-overdue' : ''}"
        data-dash-cal-day="${iso}"
        title="Abrir ${CALENDAR_WEEKDAYS_FULL_ES[idx]} ${d.getDate()} en Calendario (${dayItems.length} ${dayItems.length === 1 ? 'tarea' : 'tareas'})"
      >
        <span class="dash-cal-day__dow">${CALENDAR_WEEKDAYS_ES[idx]}</span>
        <span class="dash-cal-day__num">${d.getDate()}</span>
        <span class="dash-cal-day__badge${dayItems.length > 0 ? ' has-items' : ''}${hasOverdue ? ' is-overdue' : ''}">
          ${dayItems.length}
        </span>
      </button>
    `;
  }).join('');

  // Próximos vencimientos abiertos (hasta 4)
  const upcoming = [...datedOpen]
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 4);

  if (upcoming.length === 0) {
    dom.dashCalUpcomingList.innerHTML =
      '<div class="column-empty" style="padding:16px 12px">Sin próximos vencimientos pendientes en el calendario.</div>';
    return;
  }

  dom.dashCalUpcomingList.innerHTML = upcoming
    .map((item) => {
      const overdue = isOverdue(item);
      const dueBadge = formatUpcomingDueBadge(item.dueDate, todayIso, overdue);
      const assigneePart = !myName && item.assignee ? `<span class="dash-cal-row__assignee">${escapeHtml(item.assignee)}</span>` : '';
      return `
        <button type="button" class="dash-cal-row${overdue ? ' is-overdue' : ''}" data-dash-open-item="${escapeHtml(item.id)}" title="Abrir ${escapeHtml(item.code)}">
          <span class="status-dot status-dot--${escapeHtml(item.status)}"></span>
          <span class="code-chip">${escapeHtml(item.code)}</span>
          <span class="dash-cal-row__title">${escapeHtml(item.title)}</span>
          ${assigneePart}
          <span class="dash-due-pill ${dueBadge.cls}">${escapeHtml(dueBadge.label)}</span>
        </button>
      `;
    })
    .join('');
}

function renderResumenNotesWidget() {
  if (!dom.dashNotesPreview) return;

  const activeNotes = getVisibleNotes().filter((n) => !n.archived);
  const pinnedCount = activeNotes.filter((n) => n.pinned).length;

  if (dom.dashNotesSubtitle) {
    dom.dashNotesSubtitle.textContent =
      activeNotes.length > 0
        ? `${activeNotes.length} ${activeNotes.length === 1 ? 'nota activa' : 'notas activas'} · ${pinnedCount} ${pinnedCount === 1 ? 'fijada' : 'fijadas'}`
        : 'Crea apuntes rápidos, llamadas o recordatorios en Supabase.';
  }

  if (activeNotes.length === 0) {
    dom.dashNotesPreview.innerHTML = `
      <div class="dash-notes-empty">
        <p class="dash-notes-empty__text">Aún no tienes notas Post-it activas.</p>
        <button type="button" class="btn btn--emerald-ghost btn--sm" data-dash-create-note="1">
          + Crear primer Post-it
        </button>
      </div>
    `;
    return;
  }

  const featured = activeNotes.slice(0, 4);
  dom.dashNotesPreview.innerHTML = featured
    .map((note) => {
      const catLabel = NOTE_CATEGORY_META[note.category]?.label || 'General';
      const titleText = note.title || (note.content ? note.content.split('\n')[0].slice(0, 56) : 'Nota sin título');
      const bodySnippet = note.title ? note.content : note.content.split('\n').slice(1).join(' ');
      const entityPart = note.entityCode
        ? `<span class="dash-postit__entity">🏛 ${escapeHtml(note.entityCode)} · ${escapeHtml(note.entityName || note.entityCode)}</span>`
        : '';
      return `
        <button
          type="button"
          class="dash-postit"
          data-note-color="${escapeHtml(note.color || 'amarillo')}"
          data-dash-open-note="${escapeHtml(note.id)}"
          title="Haz clic para abrir o editar esta nota"
        >
          <span class="dash-postit__head">
            <span class="dash-postit__cat">${escapeHtml(catLabel)}</span>
            ${note.pinned ? '<span class="dash-postit__pin" title="Fijada">📌</span>' : ''}
          </span>
          <strong class="dash-postit__title">${escapeHtml(titleText)}</strong>
          ${bodySnippet ? `<span class="dash-postit__text">${escapeHtml(bodySnippet)}</span>` : ''}
          ${entityPart}
          <span class="dash-postit__time">${escapeHtml(formatNoteTimestampEs(note.updatedAt || note.createdAt))}</span>
        </button>
      `;
    })
    .join('');
}

function renderResumenSection() {
  const visibleItems = getPersonalOrChiefItems();
  const isChief = isCurrentUserServiceChief();
  const myName = resolveLoggedInMemberName();
  const total = visibleItems.length;
  const tasksCount = visibleItems.filter((i) => i.type === 'tarea').length;
  const bugsCount = visibleItems.filter((i) => i.type === 'incidencia').length;
  const criticalOpen = visibleItems.filter(
    (i) => i.type === 'incidencia' && i.priority === 'critica' && i.status !== 'resuelto'
  ).length;
  const overdueTotal = visibleItems.filter((i) => isOverdue(i)).length;
  const inProgressCount = visibleItems.filter((i) => i.status === 'en_progreso').length;
  const inReviewCount = visibleItems.filter((i) => i.status === 'en_revision').length;
  const completedCount = visibleItems.filter((i) => i.status === 'resuelto').length;
  const pct = total > 0 ? Math.round((completedCount / total) * 100) : 0;

  let subTotal = 0;
  let subDone = 0;
  for (const item of visibleItems) {
    const s = getSubtaskSummary(item);
    subTotal += s.total;
    subDone += s.done;
  }

  // 1. KPIs agregados
  dom.dashTotal.textContent = String(total);
  dom.dashTotalMeta.textContent = `${tasksCount} ${tasksCount === 1 ? 'tarea' : 'tareas'} · ${bugsCount} ${bugsCount === 1 ? 'incidencia' : 'incidencias'}`;

  dom.dashCritical.textContent = String(criticalOpen);
  dom.dashCriticalCard.classList.toggle('has-alert', criticalOpen > 0);
  dom.dashCriticalMeta.textContent =
    overdueTotal > 0
      ? `${overdueTotal} ${overdueTotal === 1 ? 'registro vencido' : 'registros vencidos'} en total`
      : 'Sin fechas límite vencidas';

  dom.dashActive.textContent = String(inProgressCount + inReviewCount);
  dom.dashActiveMeta.textContent = `${inProgressCount} en curso · ${inReviewCount} en revisión`;

  dom.dashCompleted.textContent = String(completedCount);
  dom.dashResolutionPct.textContent = `${pct}%`;
  dom.dashProgressFill.style.width = `${pct}%`;
  dom.dashProgressBar.setAttribute('aria-valuenow', String(pct));
  dom.dashSubtasksMeta.textContent = `${subDone}/${subTotal} subtareas completadas`;

  // 1B. Tarjetas destacadas: Agenda (Calendario) y Notas Post-it
  renderResumenCalendarWidget();
  renderResumenNotesWidget();

  // 2. Distribución por fase
  dom.dashPhaseBars.innerHTML = Object.entries(STATUS_CONFIG)
    .map(([statusKey, meta]) => {
      const count = visibleItems.filter((i) => i.status === statusKey).length;
      const barPct = total > 0 ? Math.round((count / total) * 100) : 0;
      const color = PHASE_COLORS[statusKey];
      return `
        <div class="phase-bar-row">
          <div class="phase-bar-row__head">
            <span class="phase-bar-row__name">
              <span class="status-dot status-dot--${statusKey}"></span>
              <span>${escapeHtml(meta.label)}</span>
            </span>
            <span class="phase-bar-row__stat">${count} (${barPct}%)</span>
          </div>
          <div class="progress-bar" style="margin-top:0">
            <div class="progress-bar__fill" style="width:${barPct}%; background:${color}; box-shadow:none;"></div>
          </div>
        </div>
      `;
    })
    .join('');

  // 4. Botones de prioridad clicables
  dom.dashPriorityPills.innerHTML = Object.entries(PRIORITY_CONFIG)
    .map(([prioKey, meta]) => {
      const countAll = visibleItems.filter((i) => i.priority === prioKey).length;
      const countOpen = visibleItems.filter((i) => i.priority === prioKey && i.status !== 'resuelto').length;
      return `
        <button type="button" class="priority-stat-btn" data-filter-priority="${prioKey}" title="Abrir tablero filtrado por prioridad ${escapeHtml(meta.label)}">
          <span class="prio-badge prio-badge--${prioKey}">${escapeHtml(meta.label)}</span>
          <span class="priority-stat-btn__val">${countAll}</span>
          <span class="metric-card__meta">${countOpen} abiertas</span>
        </button>
      `;
    })
    .join('');

  // 5. Atención prioritaria (críticas / vencidas / alta prioridad abiertas)
  const urgentItems = [...visibleItems]
    .filter((i) => i.status !== 'resuelto')
    .sort((a, b) => {
      const aScore = (isOverdue(a) ? 20 : 0) + (a.priority === 'critica' ? 12 : PRIORITY_CONFIG[a.priority].weight * 2) + (a.type === 'incidencia' ? 2 : 0);
      const bScore = (isOverdue(b) ? 20 : 0) + (b.priority === 'critica' ? 12 : PRIORITY_CONFIG[b.priority].weight * 2) + (b.type === 'incidencia' ? 2 : 0);
      if (bScore !== aScore) return bScore - aScore;
      return (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31');
    })
    .slice(0, 4);

  if (urgentItems.length === 0) {
    dom.dashUrgentList.innerHTML = `<div class="column-empty" style="padding:18px 12px">Todo resuelto: no hay incidencias ni tareas abiertas pendientes de atención.</div>`;
  } else {
    dom.dashUrgentList.innerHTML = urgentItems
      .map((item) => {
        const overdue = isOverdue(item);
        return `
          <div class="urgent-row" data-action="edit" data-id="${escapeHtml(item.id)}" role="button" tabindex="0">
            <div class="urgent-row__main">
              <div class="urgent-row__title">${escapeHtml(item.title)}</div>
              <div class="urgent-row__meta">
                <span class="code-chip">${escapeHtml(item.code)}</span>
                <span class="badge badge--${escapeHtml(item.type)}">${escapeHtml(TYPE_CONFIG[item.type].label)}</span>
                <span class="prio-badge prio-badge--${escapeHtml(item.priority)}">${escapeHtml(PRIORITY_CONFIG[item.priority].label)}</span>
                <span class="metric-card__meta">${escapeHtml(item.assignee)}</span>
              </div>
            </div>
            ${
              item.dueDate
                ? `<span class="due-date ${overdue ? 'due-date--overdue' : ''}">${overdue ? 'Vencida · ' : ''}${escapeHtml(item.dueDate)}</span>`
                : `<span class="code-chip">${escapeHtml(STATUS_CONFIG[item.status].label)}</span>`
            }
          </div>
        `;
      })
      .join('');
  }

  // 6. Carga activa por miembro (Top 4 para Jefe de Servicio; solo propia para el resto)
  const profiles = getCombinedProfiles();
  const scopedProfiles = isChief
    ? profiles
    : myName
      ? profiles.filter((p) => String(p.name || '').toLowerCase() === myName.toLowerCase())
      : [];
  const loadRows = scopedProfiles
    .map((profile) => {
      const openCount = visibleItems.filter(
        (i) => String(i.assignee || '').toLowerCase() === profile.name.toLowerCase() && i.status !== 'resuelto'
      ).length;
      return { name: profile.name, openCount };
    })
    .sort((a, b) => b.openCount - a.openCount || a.name.localeCompare(b.name, 'es'))
    .slice(0, 4);

  if (loadRows.length === 0) {
    dom.dashTopLoad.innerHTML = `<div class="column-empty" style="padding:12px">${
      isChief
        ? 'Sin miembros registrados todavía. Añade tu equipo desde el apartado Equipo.'
        : 'Vincula tu correo a tu ficha en Equipo para ver aquí tu carga activa.'
    }</div>`;
  } else {
    const maxLoad = Math.max(1, ...loadRows.map((r) => r.openCount));
    dom.dashTopLoad.innerHTML = loadRows
      .map((row) => {
        const widthPct = Math.round((row.openCount / maxLoad) * 100);
        return `
          <div class="dash-load-row">
            <button type="button" class="dash-load-row__name" data-open-member="${escapeHtml(row.name)}" style="background:none;border:none;padding:0;text-align:left;" title="Abrir ficha de ${escapeHtml(row.name)}">
              ${escapeHtml(row.name)}
            </button>
            <div class="dash-load-row__bar">
              <div class="progress-bar" style="margin-top:0">
                <div class="progress-bar__fill" style="width:${widthPct}%"></div>
              </div>
            </div>
            <span class="dash-load-row__count">${row.openCount} ${row.openCount === 1 ? 'activa' : 'activas'}</span>
          </div>
        `;
      })
      .join('');
  }
}

/* ==========================================================================
   SECCIÓN ENTIDADES (Ayuntamientos y Administraciones delegantes)
   ========================================================================== */

function getEntityTaskStatsMap() {
  const stats = new Map();
  for (const item of state.items) {
    if (!item.entityCode) continue;
    const prev = stats.get(item.entityCode) || { total: 0, open: 0 };
    prev.total += 1;
    if (item.status !== 'resuelto') prev.open += 1;
    stats.set(item.entityCode, prev);
  }
  return stats;
}

function renderEntitiesSection() {
  const all = state.entities;
  const statsMap = getEntityTaskStatsMap();

  const totalCount = all.length;
  const muniCount = all.filter((e) => e.category === 'ayuntamiento' || e.category === 'elm').length;
  const elmCount = all.filter((e) => e.category === 'elm').length;
  const mancCount = all.filter((e) => e.category === 'mancomunidad').length;
  const regCount = all.filter((e) => e.category === 'regantes').length;
  const orgCount = all.filter((e) => e.category === 'organismo').length;
  const withTasksCount = all.filter((e) => (statsMap.get(e.code)?.total || 0) > 0).length;
  const totalLinkedItems = state.items.filter((i) => Boolean(i.entityCode)).length;

  dom.entTotal.textContent = String(totalCount);
  dom.entMunicipal.textContent = String(muniCount);
  dom.entMunicipalMeta.textContent = `${muniCount - elmCount} ayunt. · ${elmCount} E.L.M.`;
  dom.entOtherAdm.textContent = String(mancCount + regCount + orgCount);
  dom.entOtherAdmMeta.textContent = `${mancCount} manc. · ${regCount} reg. · ${orgCount} org.`;
  dom.entWithTasks.textContent = String(withTasksCount);
  dom.entWithTasksMeta.textContent = `${totalLinkedItems} ${totalLinkedItems === 1 ? 'vínculo' : 'vínculos'}`;

  document.querySelectorAll('#entityMetrics [data-kpi-action]').forEach((card) => {
    const act = card.dataset.kpiAction;
    const isAct =
      (act === 'ent:all' && state.entityFilter === 'all') ||
      (act === 'ent:municipal' && ['municipal', 'ayuntamiento', 'elm'].includes(state.entityFilter)) ||
      (act === 'ent:other_adm' && ['other_adm', 'mancomunidad', 'regantes', 'organismo'].includes(state.entityFilter)) ||
      (act === 'ent:with_tasks' && state.entityFilter === 'with_tasks');
    card.classList.toggle('is-active-filter', isAct);
  });

  const q = normalizeSearchText(state.entitySearch);
  const filtered = all.filter((ent) => {
    if (state.entityFilter === 'with_tasks') {
      if ((statsMap.get(ent.code)?.total || 0) === 0) return false;
    } else if (state.entityFilter === 'municipal') {
      if (ent.category !== 'ayuntamiento' && ent.category !== 'elm') return false;
    } else if (state.entityFilter === 'other_adm') {
      if (!['mancomunidad', 'regantes', 'organismo'].includes(ent.category)) return false;
    } else if (state.entityFilter !== 'all' && ent.category !== state.entityFilter) {
      return false;
    }
    if (q) {
      const hay = normalizeSearchText(`${ent.code} ${ent.name} ${ent.notes || ''}`);
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  dom.entitiesResultsCounter.textContent = `Mostrando ${filtered.length} de ${totalCount}`;

  if (filtered.length === 0) {
    const emptyMsg =
      state.entityFilter === 'with_tasks' && !q
        ? `No hay ninguna entidad con tareas vinculadas todavía. <button type="button" class="link-btn" data-entity-show-all="1" style="margin-left:6px">Ver las ${totalCount} entidades</button>`
        : 'No se encontraron entidades con el filtro aplicado.';
    dom.entitiesTableBody.innerHTML = `
      <tr>
        <td colspan="5" class="table-empty">${emptyMsg}</td>
      </tr>
    `;
    return;
  }

  dom.entitiesTableBody.innerHTML = filtered
    .map((ent) => {
      const st = statsMap.get(ent.code) || { total: 0, open: 0 };
      const catLabel = getEntityCategoryLabel(ent.category);
      const taskPillHtml =
        st.total > 0
          ? `<button type="button" class="entity-task-pill" data-entity-view-tasks="${escapeHtml(ent.code)}" title="Ver tareas vinculadas a ${escapeHtml(ent.name)}">
               <span>${st.total} ${st.total === 1 ? 'tarea' : 'tareas'}</span>
               ${st.open > 0 ? `<span style="opacity:0.8">(${st.open} ab.)</span>` : ''}
             </button>`
          : '<span class="entity-task-pill entity-task-pill--zero">Sin tareas</span>';

      return `
        <tr>
          <td><span class="code-chip">${escapeHtml(ent.code)}</span></td>
          <td>
            <div class="entity-name-cell">
              <div class="entity-name-cell__main">
                <span>${escapeHtml(ent.name)}</span>
                ${!ent.active ? '<span class="entity-inactive-tag">No usar</span>' : ''}
              </div>
              ${ent.notes ? `<span class="entity-name-cell__notes">${escapeHtml(ent.notes)}</span>` : ''}
            </div>
          </td>
          <td><span class="entity-cat-badge entity-cat-badge--${escapeHtml(ent.category)}">${escapeHtml(catLabel)}</span></td>
          <td>${taskPillHtml}</td>
          <td class="col-actions">
            <div class="entity-row-actions">
              <button type="button" class="btn btn--emerald-ghost btn--xs" data-entity-new-task="${escapeHtml(ent.code)}" title="Crear nueva tarea para ${escapeHtml(ent.name)}">
                + Tarea
              </button>
              <button type="button" class="btn btn--secondary btn--xs" data-entity-edit="${escapeHtml(ent.id)}" title="Editar datos de la entidad">
                Editar
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');
}

/* ==========================================================================
   SECCIÓN NOTAS (TABLERO POST-IT v2.0)
   ========================================================================== */

function formatNoteTimestampEs(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) return `Hoy · ${hh}:${mm}`;

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();
  if (isYesterday) return `Ayer · ${hh}:${mm}`;

  const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  return `${date.getDate()} ${months[date.getMonth()]} · ${hh}:${mm}`;
}

function isNoteOwnedByMe(note) {
  const me = getCurrentChatIdentity();
  const rawAuthor = String(note?.author || '').trim();
  if (!rawAuthor) return false;
  if (me.email && rawAuthor.toLowerCase() === me.email) return true;
  if (me.name && normalizeSearchText(rawAuthor) === normalizeSearchText(me.name)) return true;
  return false;
}

function canCurrentUserSeeNote(note) {
  if (!note) return false;
  if (isCurrentUserChatAdmin()) return true;
  return isNoteOwnedByMe(note);
}

function getVisibleNotes() {
  return state.notes.filter((n) => canCurrentUserSeeNote(n));
}

function getNoteAuthorDisplayName(note) {
  const raw = String(note?.author || '').trim();
  if (!raw) return 'Sin autor';
  const prof = getProfileByNameOrEmail(raw, raw.includes('@') ? raw : '');
  return prof?.name || raw;
}

function getFilteredNotes() {
  const q = normalizeSearchText(state.noteSearch);
  return getVisibleNotes().filter((note) => {
    if (state.noteScope === 'archived') {
      if (!note.archived) return false;
    } else if (state.noteScope === 'pinned') {
      if (note.archived || !note.pinned) return false;
    } else {
      if (note.archived) return false;
    }

    if (state.noteCategoryFilter !== 'all' && note.category !== state.noteCategoryFilter) {
      return false;
    }

    if (state.noteColorFilter !== 'all' && note.color !== state.noteColorFilter) {
      return false;
    }

    if (q) {
      const authorLabel = getNoteAuthorDisplayName(note);
      const haystack = normalizeSearchText(
        `${note.title} ${note.content} ${note.entityCode} ${note.entityName} ${note.author || ''} ${authorLabel} ${NOTE_CATEGORY_META[note.category]?.label || ''}`
      );
      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

function buildPostitCardHtml(note) {
  const catLabel = NOTE_CATEGORY_META[note.category]?.label || 'General';
  const isAdminOtherOwner = isCurrentUserChatAdmin() && !isNoteOwnedByMe(note);
  const ownerBadgeHtml = isAdminOtherOwner
    ? `<span class="postit-card__owner" title="Nota privada de ${escapeHtml(getNoteAuthorDisplayName(note))}">👤 ${escapeHtml(getNoteAuthorDisplayName(note))}</span>`
    : '';
  const titleHtml = note.title
    ? `<h3 class="postit-card__title">${escapeHtml(note.title)}</h3>`
    : '';
  const bodyHtml = note.content
    ? `<p class="postit-card__text">${escapeHtml(note.content)}</p>`
    : '';
  const entityHtml = note.entityCode
    ? `<span class="postit-card__entity" title="${escapeHtml(`${note.entityCode} · ${note.entityName || note.entityCode}`)}">🏛 ${escapeHtml(note.entityCode)} · ${escapeHtml(note.entityName || note.entityCode)}</span>`
    : '';
  const swatchesHtml = NOTE_COLORS.map(
    (c) =>
      `<button type="button" class="note-swatch note-swatch--${c}${note.color === c ? ' is-active' : ''}" data-note-recolor="${c}" data-note-id="${escapeHtml(note.id)}" title="Cambiar a ${NOTE_COLOR_META[c]?.label || c}" aria-label="Cambiar color a ${NOTE_COLOR_META[c]?.label || c}"></button>`
  ).join('');

  return `
    <article class="postit-card" data-note-card="${escapeHtml(note.id)}" data-note-color="${escapeHtml(note.color || 'amarillo')}" draggable="true">
      <div class="postit-card__band">
        <span class="postit-card__cat">${escapeHtml(catLabel)}</span>
        <div class="postit-card__top-actions">
          <button type="button" class="note-icon-btn${note.pinned ? ' is-pinned' : ''}" data-note-pin="${escapeHtml(note.id)}" title="${note.pinned ? 'Desfijar nota' : 'Fijar nota arriba'}" aria-label="${note.pinned ? 'Desfijar nota' : 'Fijar nota arriba'}">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="${note.pinned ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 17v5"></path>
              <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"></path>
            </svg>
          </button>
          <button type="button" class="note-icon-btn" data-note-duplicate="${escapeHtml(note.id)}" title="Duplicar nota" aria-label="Duplicar nota">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
            </svg>
          </button>
          <button type="button" class="note-icon-btn" data-note-archive="${escapeHtml(note.id)}" title="${note.archived ? 'Restaurar nota' : 'Archivar nota'}" aria-label="${note.archived ? 'Restaurar nota' : 'Archivar nota'}">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="21 8 21 21 3 21 3 8"></polyline>
              <rect x="1" y="3" width="22" height="5"></rect>
              <line x1="10" y1="12" x2="14" y2="12"></line>
            </svg>
          </button>
          <button type="button" class="note-icon-btn note-icon-btn--danger" data-note-delete="${escapeHtml(note.id)}" title="Eliminar nota" aria-label="Eliminar nota">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="3 6 5 6 21 6"></polyline>
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
              <path d="M10 11v6"></path>
              <path d="M14 11v6"></path>
            </svg>
          </button>
        </div>
      </div>

      <div class="postit-card__body" data-note-edit="${escapeHtml(note.id)}" role="button" tabindex="0" title="Haz clic para editar esta nota">
        ${ownerBadgeHtml}
        ${titleHtml}
        ${bodyHtml}
        ${entityHtml}
      </div>

      <div class="postit-card__palette" aria-label="Cambiar color rápido">
        ${swatchesHtml}
      </div>

      <footer class="postit-card__footer">
        <span class="postit-card__meta">${escapeHtml(formatNoteTimestampEs(note.updatedAt || note.createdAt))}</span>
        <div class="postit-card__actions">
          <button type="button" class="postit-card__task-btn" data-note-to-task="${escapeHtml(note.id)}" title="Convertir esta nota en una tarea formal">
            → Tarea
          </button>
        </div>
      </footer>
    </article>
  `;
}

function renderNotesSection() {
  if (!dom.sectionNotas) return;

  const visibleNotes = getVisibleNotes();
  const filtered = getFilteredNotes();
  const totalInScope = visibleNotes.filter((n) =>
    state.noteScope === 'archived'
      ? n.archived
      : state.noteScope === 'pinned'
      ? !n.archived && n.pinned
      : !n.archived
  ).length;

  if (dom.notesResultsCounter) {
    dom.notesResultsCounter.textContent =
      filtered.length === totalInScope
        ? `${filtered.length} ${filtered.length === 1 ? 'nota' : 'notas'}`
        : `Mostrando ${filtered.length} de ${totalInScope}`;
  }

  if (filtered.length === 0) {
    dom.notesPinnedBlock.hidden = true;
    dom.notesOtherBlock.hidden = true;
    dom.notesEmptyState.hidden = false;
    const hasFilter =
      Boolean(state.noteSearch.trim()) ||
      state.noteCategoryFilter !== 'all' ||
      state.noteColorFilter !== 'all';
    if (hasFilter) {
      dom.notesEmptyTitle.textContent = 'No hay notas que coincidan con los filtros';
      dom.notesEmptyDesc.textContent = 'Prueba a limpiar el buscador o seleccionar otra etiqueta o color.';
    } else if (state.noteScope === 'archived') {
      dom.notesEmptyTitle.textContent = 'No tienes notas archivadas';
      dom.notesEmptyDesc.textContent = 'Cuando archives un post-it desde el tablero aparecerá aquí para consulta o restauración.';
    } else if (state.noteScope === 'pinned') {
      dom.notesEmptyTitle.textContent = 'Aún no hay notas fijadas';
      dom.notesEmptyDesc.textContent = 'Pulsa el icono de chincheta en cualquier post-it para mantenerlo siempre arriba.';
    } else {
      dom.notesEmptyTitle.textContent = 'Tu corcho de Post-its está vacío';
      dom.notesEmptyDesc.textContent =
        'Escribe arriba tu primera nota rápida o pulsa «Nueva nota» para fijar recordatorios, llamadas o ideas del servicio.';
    }
    return;
  }

  dom.notesEmptyState.hidden = true;

  if (state.noteScope === 'active') {
    const pinned = filtered.filter((n) => n.pinned);
    const others = filtered.filter((n) => !n.pinned);

    if (pinned.length > 0) {
      dom.notesPinnedBlock.hidden = false;
      dom.notesPinnedCount.textContent = String(pinned.length);
      dom.notesPinnedGrid.innerHTML = pinned.map(buildPostitCardHtml).join('');
    } else {
      dom.notesPinnedBlock.hidden = true;
      dom.notesPinnedGrid.innerHTML = '';
    }

    if (others.length > 0) {
      dom.notesOtherBlock.hidden = false;
      dom.notesOtherHeader.hidden = pinned.length === 0;
      dom.notesOtherLabel.textContent = 'OTRAS NOTAS';
      dom.notesOtherCount.textContent = String(others.length);
      dom.notesGrid.innerHTML = others.map(buildPostitCardHtml).join('');
    } else {
      dom.notesOtherBlock.hidden = true;
      dom.notesGrid.innerHTML = '';
    }
  } else {
    dom.notesPinnedBlock.hidden = true;
    dom.notesPinnedGrid.innerHTML = '';
    dom.notesOtherBlock.hidden = false;
    dom.notesOtherHeader.hidden = false;
    dom.notesOtherLabel.textContent = state.noteScope === 'archived' ? 'ARCHIVADAS' : 'FIJADAS';
    dom.notesOtherCount.textContent = String(filtered.length);
    dom.notesGrid.innerHTML = filtered.map(buildPostitCardHtml).join('');
  }
}

function setQuickNoteColor(color) {
  const safeColor = NOTE_COLORS.includes(color) ? color : 'amarillo';
  state.quickNoteColor = safeColor;
  if (dom.noteQuickForm) dom.noteQuickForm.dataset.noteColor = safeColor;
  if (dom.noteQuickColorGroup) {
    dom.noteQuickColorGroup.querySelectorAll('[data-quick-color]').forEach((btn) => {
      const active = btn.dataset.quickColor === safeColor;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', String(active));
    });
  }
}

function setQuickNotePinned(pinned) {
  state.quickNotePinned = Boolean(pinned);
  if (dom.btnNoteQuickPin) {
    dom.btnNoteQuickPin.classList.toggle('is-pinned', state.quickNotePinned);
    dom.btnNoteQuickPin.setAttribute('aria-pressed', String(state.quickNotePinned));
  }
}

function setNoteModalColor(color) {
  const safeColor = NOTE_COLORS.includes(color) ? color : 'amarillo';
  if (dom.noteColorInput) dom.noteColorInput.value = safeColor;
  if (dom.noteModal) dom.noteModal.dataset.noteColor = safeColor;
  if (dom.noteModalColorGroup) {
    dom.noteModalColorGroup.querySelectorAll('[data-modal-note-color]').forEach((btn) => {
      const active = btn.dataset.modalNoteColor === safeColor;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', String(active));
    });
  }
}

function setNoteModalEntity(entityCode, fallbackName = '') {
  const cleanCode = String(entityCode || '').trim();
  if (!cleanCode) {
    dom.noteEntityCode.value = '';
    dom.noteEntitySearch.value = '';
    dom.noteEntityHint.textContent = 'Sin entidad vinculada.';
    dom.btnClearNoteEntity.hidden = true;
    return;
  }
  const ent = getEntityByCode(cleanCode);
  const code = ent?.code || cleanCode;
  const name = ent?.name || fallbackName || cleanCode;
  dom.noteEntityCode.value = code;
  dom.noteEntitySearch.value = `${code} · ${name}`;
  dom.noteEntityHint.textContent = `Vinculada a ${code} · ${name}.`;
  dom.btnClearNoteEntity.hidden = false;
}

function closeNoteEntityDropdown() {
  if (dom.noteEntityDropdown) dom.noteEntityDropdown.hidden = true;
}

function renderNoteEntityDropdown(query = '') {
  if (!dom.noteEntityDropdown) return;
  const q = normalizeSearchText(query);
  const currentCode = dom.noteEntityCode.value.trim();
  const activeEntities = state.entities.filter((e) => e.active !== false);
  const matches = q
    ? activeEntities.filter((e) => normalizeSearchText(`${e.code} ${e.name}`).includes(q))
    : activeEntities;
  const sliced = matches.slice(0, 35);

  if (sliced.length === 0) {
    dom.noteEntityDropdown.innerHTML =
      '<div class="entity-combobox__empty">Sin coincidencias en el catálogo de entidades.</div>';
  } else {
    dom.noteEntityDropdown.innerHTML = sliced
      .map(
        (ent) => `
          <button type="button" class="entity-combobox__option${ent.code === currentCode ? ' is-selected' : ''}" data-note-entity-opt="${escapeHtml(ent.code)}" role="option">
            <span class="entity-combobox__option-main">
              <span class="entity-code-chip">${escapeHtml(ent.code)}</span>
              <span class="entity-combobox__option-name">${escapeHtml(ent.name)}</span>
            </span>
          </button>
        `
      )
      .join('');
  }
  dom.noteEntityDropdown.hidden = false;
}

function openCreateNoteModal(prefill = {}) {
  state.editingNoteId = null;
  dom.noteForm.reset();
  dom.noteId.value = '';
  dom.noteContentError.hidden = true;
  dom.noteTitleInput.value = prefill.title || '';
  dom.noteContentInput.value = prefill.content || '';
  dom.noteCategoryInput.value = prefill.category || state.quickNoteCategory || 'general';
  dom.notePinnedInput.checked = Boolean(prefill.pinned ?? state.quickNotePinned);
  dom.noteArchivedInput.checked = false;
  dom.noteArchivedToggleWrap.hidden = true;
  setNoteModalColor(prefill.color || state.quickNoteColor || 'amarillo');
  setNoteModalEntity(prefill.entityCode || '', prefill.entityName || '');
  closeNoteEntityDropdown();

  dom.noteModalTitle.textContent = 'Nueva nota Post-it';
  dom.noteModalSubtitle.textContent = 'Guarda un apunte rápido, elige color y opcionalmente vincúlalo a una entidad.';
  dom.btnSubmitNote.textContent = 'Pegar nota';
  dom.btnDeleteNoteModal.hidden = true;
  dom.btnConvertNoteToTask.hidden = true;

  dom.noteModalBackdrop.hidden = false;
  dom.noteTitleInput.focus();
}

function openEditNoteModal(noteId) {
  const note = state.notes.find((n) => n.id === noteId);
  if (!note || !canCurrentUserSeeNote(note)) return;

  state.editingNoteId = note.id;
  dom.noteForm.reset();
  dom.noteId.value = note.id;
  dom.noteContentError.hidden = true;
  dom.noteTitleInput.value = note.title || '';
  dom.noteContentInput.value = note.content || '';
  dom.noteCategoryInput.value = note.category || 'general';
  dom.notePinnedInput.checked = Boolean(note.pinned);
  dom.noteArchivedInput.checked = Boolean(note.archived);
  dom.noteArchivedToggleWrap.hidden = false;
  setNoteModalColor(note.color || 'amarillo');
  setNoteModalEntity(note.entityCode || '', note.entityName || '');
  closeNoteEntityDropdown();

  dom.noteModalTitle.textContent = 'Editar nota Post-it';
  dom.noteModalSubtitle.textContent = note.updatedAt
    ? `Última edición: ${formatNoteTimestampEs(note.updatedAt)}`
    : 'Actualiza el contenido, color o entidad vinculada.';
  dom.btnSubmitNote.textContent = 'Guardar cambios';
  dom.btnDeleteNoteModal.hidden = false;
  dom.btnConvertNoteToTask.hidden = false;

  dom.noteModalBackdrop.hidden = false;
  dom.noteContentInput.focus();
}

function closeNoteModal() {
  if (!dom.noteModalBackdrop) return;
  dom.noteModalBackdrop.hidden = true;
  closeNoteEntityDropdown();
  state.editingNoteId = null;
}

async function handleSaveNoteForm(event) {
  event.preventDefault();
  const title = dom.noteTitleInput.value.trim();
  const content = dom.noteContentInput.value.trim();
  if (!title && !content) {
    dom.noteContentError.hidden = false;
    dom.noteContentInput.focus();
    return;
  }
  dom.noteContentError.hidden = true;

  const existing = state.editingNoteId
    ? state.notes.find((n) => n.id === state.editingNoteId)
    : null;
  const entityCode = dom.noteEntityCode.value.trim();
  const matchedEntity = entityCode ? getEntityByCode(entityCode) : null;

  const payload = {
    ...(existing || {}),
    title,
    content,
    color: dom.noteColorInput.value || 'amarillo',
    category: dom.noteCategoryInput.value || 'general',
    pinned: dom.notePinnedInput.checked,
    archived: existing ? dom.noteArchivedInput.checked : false,
    entityCode,
    entityName: matchedEntity?.name || (entityCode ? existing?.entityName || '' : ''),
    position: existing ? existing.position : 0,
  };

  try {
    const saved = await storage.saveNote(payload);
    if (existing) {
      state.notes = state.notes.map((n) => (n.id === saved.id ? saved : n));
      showToast('Nota actualizada');
    } else {
      state.notes = [saved, ...state.notes];
      showToast('Post-it añadido al tablero');
    }
    closeNoteModal();
    renderAll();
  } catch (error) {
    showToast(error.message || 'No se pudo guardar la nota.', { variant: 'error' });
  }
}

async function handleQuickNoteSubmit(event) {
  event.preventDefault();
  const title = dom.noteQuickTitle.value.trim();
  const content = dom.noteQuickContent.value.trim();
  if (!title && !content) {
    dom.noteQuickContent.focus();
    showToast('Escribe un título o contenido para crear la nota.', { variant: 'error' });
    return;
  }

  try {
    const saved = await storage.saveNote({
      title,
      content,
      color: state.quickNoteColor,
      category: dom.noteQuickCategory.value || 'general',
      pinned: state.quickNotePinned,
      archived: false,
      position: 0,
    });
    state.notes = [saved, ...state.notes];
    dom.noteQuickTitle.value = '';
    dom.noteQuickContent.value = '';
    setQuickNotePinned(false);
    if (state.noteScope === 'archived') {
      state.noteScope = 'active';
      dom.noteScopeSwitch?.querySelectorAll('[data-note-scope]').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.noteScope === 'active');
      });
    }
    renderAll();
    showToast('Post-it pegado en el tablero');
  } catch (error) {
    showToast(error.message || 'No se pudo crear la nota.', { variant: 'error' });
  }
}

async function handlePatchNote(noteId, patch, toastMessage = '') {
  const existing = state.notes.find((n) => n.id === noteId);
  if (!existing || !canCurrentUserSeeNote(existing)) return;
  try {
    const saved = await storage.saveNote({ ...existing, ...patch });
    state.notes = state.notes.map((n) => (n.id === saved.id ? saved : n));
    renderAll();
    if (toastMessage) showToast(toastMessage);
  } catch (error) {
    showToast(error.message || 'No se pudo actualizar la nota.', { variant: 'error' });
  }
}

async function handleDuplicateNote(noteId) {
  const existing = state.notes.find((n) => n.id === noteId);
  if (!existing || !canCurrentUserSeeNote(existing)) return;
  try {
    const copy = await storage.saveNote({
      title: existing.title ? `${existing.title} (copia)` : '',
      content: existing.content,
      color: existing.color,
      category: existing.category,
      pinned: existing.pinned,
      archived: false,
      entityCode: existing.entityCode,
      entityName: existing.entityName,
      position: existing.position,
    });
    state.notes = [copy, ...state.notes];
    renderAll();
    showToast('Nota duplicada');
  } catch (error) {
    showToast(error.message || 'No se pudo duplicar la nota.', { variant: 'error' });
  }
}

function handleDeleteNote(noteId) {
  const existing = state.notes.find((n) => n.id === noteId);
  if (!existing || !canCurrentUserSeeNote(existing)) return;
  openConfirmDialog({
    title: 'Eliminar nota Post-it',
    text: `¿Seguro que deseas eliminar ${existing.title ? `«${existing.title}»` : 'esta nota'} de forma permanente?`,
    buttonLabel: 'Eliminar',
    onConfirm: async () => {
      await storage.deleteNote(noteId);
      state.notes = state.notes.filter((n) => n.id !== noteId);
      closeNoteModal();
      renderAll();
      showToast('Nota eliminada');
    },
  });
}

function handleConvertNoteToTask(noteId) {
  const note = state.notes.find((n) => n.id === noteId);
  if (!note || !canCurrentUserSeeNote(note)) return;
  closeNoteModal();
  const fallbackTitle = note.content
    ? note.content.split('\n')[0].slice(0, 90)
    : 'Tarea desde nota Post-it';
  openCreateModal({
    defaultType: 'tarea',
    defaultEntityCode: note.entityCode || null,
    defaultTitle: note.title || fallbackTitle,
    defaultDescription: note.content || '',
  });
  showToast('Datos de la nota cargados en el formulario de tarea');
}

async function handleNoteReorder(sourceId, targetId) {
  if (!sourceId || !targetId || sourceId === targetId) return;
  const sourceNote = state.notes.find((n) => n.id === sourceId);
  const targetNote = state.notes.find((n) => n.id === targetId);
  if (!sourceNote || !targetNote || !canCurrentUserSeeNote(sourceNote) || !canCurrentUserSeeNote(targetNote)) return;

  // Si se arrastra entre fijadas y no fijadas, alinear el estado de fijado con el destino
  if (Boolean(sourceNote.pinned) !== Boolean(targetNote.pinned)) {
    sourceNote.pinned = Boolean(targetNote.pinned);
    await storage.saveNote(sourceNote);
  }

  const ordered = getVisibleNotes().filter((n) => n.id !== sourceId);
  const targetIdx = ordered.findIndex((n) => n.id === targetId);
  if (targetIdx < 0) return;
  ordered.splice(targetIdx, 0, sourceNote);

  try {
    state.notes = await storage.reorderNotes(ordered.map((n) => n.id));
    renderAll();
  } catch (error) {
    showToast(error.message || 'No se pudo reordenar la nota.', { variant: 'error' });
  }
}

/* ==========================================================================
   SECCIÓN CALENDARIO (Tareas por fecha fin para cada miembro del equipo)
   ========================================================================== */

const CALENDAR_MONTH_NAMES_ES = Object.freeze([
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
]);

const CALENDAR_MONTH_SHORT_ES = Object.freeze([
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
]);

const CALENDAR_WEEKDAYS_ES = Object.freeze(['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']);
const CALENDAR_WEEKDAYS_FULL_ES = Object.freeze([
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
  'Domingo',
]);

function formatLocalIsoDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseLocalIsoDate(iso) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return new Date();
  return new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
}

function getMondayOfWeek(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const offset = (d.getDay() + 6) % 7; // Lun=0 ... Dom=6
  d.setDate(d.getDate() - offset);
  return d;
}

function getIsoWeekNumber(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}

function resolveLoggedInMemberName() {
  const email = String(storage.getCurrentUserEmail?.() || '').trim().toLowerCase();
  if (!email) return null;
  const profiles = getCombinedProfiles();
  const match = profiles.find((p) => String(p.email || '').trim().toLowerCase() === email);
  return match ? match.name : null;
}

const CALENDAR_UNLINKED_SENTINEL = '__unlinked__';

function canCurrentUserViewCalendarFor(memberName) {
  if (isCurrentUserChatAdmin()) return true;
  const target = String(memberName || '').trim();
  if (!target || target === 'all' || target === CALENDAR_UNLINKED_SENTINEL) return false;
  const myName = resolveLoggedInMemberName();
  if (!myName) return false;
  return myName.toLowerCase() === target.toLowerCase();
}

function ensureCalendarMemberSelection() {
  const profiles = getCombinedProfiles();
  const names = profiles.map((p) => p.name);
  const myName = resolveLoggedInMemberName();
  const isAdmin = isCurrentUserChatAdmin();

  if (!isAdmin) {
    if (myName && names.includes(myName)) {
      state.calendarMember = myName;
    } else if (myName) {
      state.calendarMember = myName;
    } else {
      state.calendarMember = CALENDAR_UNLINKED_SENTINEL;
    }
    return state.calendarMember;
  }

  if (state.calendarMember && (state.calendarMember === 'all' || names.includes(state.calendarMember))) {
    return state.calendarMember;
  }
  if (myName && names.includes(myName)) {
    state.calendarMember = myName;
  } else if (names.length > 0) {
    state.calendarMember = names[0];
  } else {
    state.calendarMember = 'all';
  }
  return state.calendarMember;
}

function rerenderCalendarScope(scope) {
  if (scope === 'member') {
    if (state.memberDetailName) renderMemberDetailModalContent(state.memberDetailName);
  } else {
    renderCalendarSection();
  }
}

function setCalendarMode(scope, mode) {
  const safeMode = ['month', 'workweek', 'day'].includes(mode) ? mode : 'month';
  if (scope === 'member') state.memberCalendarMode = safeMode;
  else state.calendarMode = safeMode;
  rerenderCalendarScope(scope);
}

function setCalendarFocusDate(scope, isoDate, switchMode = null) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(isoDate || ''))) return;
  if (scope === 'member') {
    state.memberCalendarFocusDate = isoDate;
    if (switchMode) state.memberCalendarMode = switchMode;
  } else {
    state.calendarFocusDate = isoDate;
    if (switchMode) state.calendarMode = switchMode;
  }
  rerenderCalendarScope(scope);
}

function shiftCalendarPeriod(scope, delta) {
  const isMember = scope === 'member';
  const mode = isMember ? state.memberCalendarMode : state.calendarMode;
  const focus = parseLocalIsoDate(isMember ? state.memberCalendarFocusDate : state.calendarFocusDate);
  let next;
  if (mode === 'day') {
    next = new Date(focus.getFullYear(), focus.getMonth(), focus.getDate() + delta);
  } else if (mode === 'workweek') {
    next = new Date(focus.getFullYear(), focus.getMonth(), focus.getDate() + delta * 7);
  } else {
    next = new Date(focus.getFullYear(), focus.getMonth() + delta, 1);
  }
  setCalendarFocusDate(scope, formatLocalIsoDate(next));
}

function jumpCalendarToToday(scope) {
  setCalendarFocusDate(scope, getTodayIso());
}

async function handleDueDateChange(itemId, newDueDate) {
  const existing = state.items.find((i) => i.id === itemId);
  if (!existing || existing.dueDate === newDueDate) return;
  try {
    const updated = await storage.update(itemId, { dueDate: newDueDate });
    state.items = state.items.map((item) => (item.id === itemId ? updated : item));
    renderAll();
    showToast(`${updated.code} reprogramada al ${formatShortDateEs(newDueDate)}`);
  } catch (error) {
    showToast(error.message || 'No se pudo actualizar la fecha fin en Supabase.', { variant: 'error' });
    renderAll();
  }
}

function escapeIcsText(value) {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function exportCalendarToIcs(items, label = 'equipo') {
  const dated = items.filter((i) => /^\d{4}-\d{2}-\d{2}$/.test(String(i.dueDate || '')));
  if (dated.length === 0) {
    showToast('No hay tareas con fecha fin para exportar en este filtro.', { variant: 'error' });
    return;
  }

  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//TAREAS_GT//Calendario Gestion Tributaria//ES',
    'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${escapeIcsText(`TAREAS_GT - ${label}`)}`,
  ];

  for (const item of dated) {
    const startDigits = item.dueDate.replace(/-/g, '');
    const [yy, mm, dd] = item.dueDate.split('-').map((n) => parseInt(n, 10));
    const endDate = new Date(yy, mm - 1, dd + 1);
    const endDigits = formatLocalIsoDate(endDate).replace(/-/g, '');
    const statusLabel = STATUS_CONFIG[item.status]?.label || item.status;
    const prioLabel = PRIORITY_CONFIG[item.priority]?.label || item.priority;
    const entityLine = item.entityCode ? `\nEntidad: ${item.entityCode} - ${item.entityName || ''}` : '';
    const desc = `${item.description || 'Sin descripción'}\n\nCódigo: ${item.code}\nResponsable: ${item.assignee || 'Sin asignar'}\nEstado: ${statusLabel}\nPrioridad: ${prioLabel}${entityLine}`;

    lines.push(
      'BEGIN:VEVENT',
      `UID:${escapeIcsText(item.id)}@tareas-gt`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${startDigits}`,
      `DTEND;VALUE=DATE:${endDigits}`,
      `SUMMARY:${escapeIcsText(`[${item.code}] ${item.title}`)}`,
      `DESCRIPTION:${escapeIcsText(desc)}`,
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const slug = normalizeSearchText(label).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'equipo';
  const a = document.createElement('a');
  a.href = url;
  a.download = `calendario-${slug}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast(`Calendario exportado (${dated.length} ${dated.length === 1 ? 'tarea' : 'tareas'})`);
}

function groupCalendarItems(items) {
  const itemsByDate = new Map();
  const undatedItems = [];
  for (const item of items) {
    const d = String(item.dueDate || '').trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) {
      if (!itemsByDate.has(d)) itemsByDate.set(d, []);
      itemsByDate.get(d).push(item);
    } else {
      undatedItems.push(item);
    }
  }

  for (const list of itemsByDate.values()) {
    list.sort((a, b) => {
      const aDone = a.status === 'resuelto' ? 1 : 0;
      const bDone = b.status === 'resuelto' ? 1 : 0;
      if (aDone !== bDone) return aDone - bDone;
      return (PRIORITY_CONFIG[b.priority]?.weight || 0) - (PRIORITY_CONFIG[a.priority]?.weight || 0);
    });
  }
  return { itemsByDate, undatedItems };
}

function buildCalendarUndatedHtml(undatedItems) {
  if (!undatedItems.length) return '';
  return `
    <div class="cal-undated">
      <div class="cal-undated__head">
        <span class="cal-undated__title">Tareas sin fecha fin (${undatedItems.length})</span>
        <span class="cal-undated__hint">Arrastra cualquiera sobre un día del calendario para asignarle fecha fin en Supabase.</span>
      </div>
      <div class="cal-undated__list">
        ${undatedItems
          .map(
            (item) => `
              <button
                type="button"
                class="cal-task-pill cal-task-pill--undated cal-task-pill--prio-${escapeHtml(item.priority || 'media')}${item.status === 'resuelto' ? ' is-resolved' : ''}"
                draggable="true"
                data-cal-item-id="${escapeHtml(item.id)}"
                data-action="edit"
                data-id="${escapeHtml(item.id)}"
                title="Haz clic para editar o arrastra sobre un día del calendario"
              >
                <span class="status-dot status-dot--${escapeHtml(item.status)}"></span>
                <span class="cal-task-pill__code">${escapeHtml(item.code)}</span>
                <span class="cal-task-pill__title">${escapeHtml(item.title)}</span>
              </button>
            `
          )
          .join('')}
      </div>
    </div>
  `;
}

function buildCalendarHtml({ focusDateIso, mode = 'month', items, assigneeName = null, scope = 'main' }) {
  const safeMode = ['month', 'workweek', 'day'].includes(mode) ? mode : 'month';
  const focusDate = parseLocalIsoDate(focusDateIso);
  const year = focusDate.getFullYear();
  const month = focusDate.getMonth();
  const todayIso = getTodayIso();
  const { itemsByDate, undatedItems } = groupCalendarItems(items);
  const showAssigneeBadge = !assigneeName || assigneeName === 'all';
  const defaultAddAssignee = assigneeName && assigneeName !== 'all' ? assigneeName : '';

  let periodTitle = '';
  let periodBadge = '';
  let bodyHtml = '';

  if (safeMode === 'workweek') {
    const monday = getMondayOfWeek(focusDate);
    const friday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 4);
    const weekNum = getIsoWeekNumber(monday);
    const sameMonth = monday.getMonth() === friday.getMonth();
    periodTitle = sameMonth
      ? `${monday.getDate()} – ${friday.getDate()} ${CALENDAR_MONTH_SHORT_ES[friday.getMonth()]} ${friday.getFullYear()}`
      : `${monday.getDate()} ${CALENDAR_MONTH_SHORT_ES[monday.getMonth()]} – ${friday.getDate()} ${CALENDAR_MONTH_SHORT_ES[friday.getMonth()]} ${friday.getFullYear()}`;

    let workweekCount = 0;
    let colsHtml = '';

    for (let i = 0; i < 5; i += 1) {
      const dayDate = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      const iso = formatLocalIsoDate(dayDate);
      const isToday = iso === todayIso;
      const dayItems = itemsByDate.get(iso) || [];
      workweekCount += dayItems.length;

      const cardsHtml =
        dayItems.length === 0
          ? `<div class="cal-week-col__empty">Sin vencimientos</div>`
          : dayItems
              .map((item) => {
                const overdue = isOverdue(item);
                const resolved = item.status === 'resuelto';
                const subSummary = getSubtaskSummary(item);
                const subHtml =
                  subSummary.total > 0
                    ? `<span class="cal-week-card__sub">${subSummary.done}/${subSummary.total} subtareas</span>`
                    : '';
                const assigneeHtml =
                  showAssigneeBadge && item.assignee
                    ? `<span class="cal-week-card__assignee">${escapeHtml(item.assignee)}</span>`
                    : '';
                return `
                  <article
                    class="cal-week-card cal-week-card--prio-${escapeHtml(item.priority || 'media')}${overdue ? ' is-overdue' : ''}${resolved ? ' is-resolved' : ''}"
                    draggable="true"
                    data-cal-item-id="${escapeHtml(item.id)}"
                  >
                    <div class="cal-week-card__top">
                      <span class="code-chip">${escapeHtml(item.code)}</span>
                      <span class="prio-badge prio-badge--${escapeHtml(item.priority)}">${escapeHtml(PRIORITY_CONFIG[item.priority]?.label || item.priority)}</span>
                      ${overdue ? '<span class="cal-overdue-mini">Vencida</span>' : ''}
                    </div>
                    <h4 class="cal-week-card__title" data-action="edit" data-id="${escapeHtml(item.id)}" role="button" tabindex="0" title="Abrir tarea">
                      ${escapeHtml(item.title)}
                    </h4>
                    ${buildEntityChipHtml(item, { extraClass: 'entity-chip--card' })}
                    ${subHtml}
                    ${assigneeHtml}
                    <div class="cal-week-card__footer">
                      <select class="status-select status-select--xs" data-action="status" data-id="${escapeHtml(item.id)}" aria-label="Estado de ${escapeHtml(item.code)}">
                        ${buildStatusOptionsHtml(item.status)}
                      </select>
                      <button type="button" class="icon-btn icon-btn--subtle" data-action="edit" data-id="${escapeHtml(item.id)}" title="Abrir tarea">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                          <path d="M12 20h9"></path>
                          <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
                        </svg>
                      </button>
                    </div>
                  </article>
                `;
              })
              .join('');

      colsHtml += `
        <section class="cal-week-col cal-day${isToday ? ' is-today' : ''}" data-cal-drop-date="${iso}" data-cal-scope="${scope}">
          <header class="cal-week-col__head">
            <button type="button" class="cal-week-col__day-btn" data-cal-open-day="${iso}" data-cal-scope="${scope}" title="Ver detalle del día ${iso}">
              <span class="cal-week-col__dow">${CALENDAR_WEEKDAYS_FULL_ES[i]}</span>
              <span class="cal-week-col__date">${dayDate.getDate()} ${CALENDAR_MONTH_SHORT_ES[dayDate.getMonth()]}</span>
            </button>
            ${isToday ? '<span class="cal-day__today-tag">Hoy</span>' : ''}
            <span class="cal-week-col__count">${dayItems.length}</span>
            <button
              type="button"
              class="cal-day__add-btn"
              data-cal-add-date="${iso}"
              data-cal-add-assignee="${escapeHtml(defaultAddAssignee)}"
              title="Añadir tarea con fecha fin ${iso}"
              aria-label="Añadir tarea con fecha fin ${iso}"
            >+</button>
          </header>
          <div class="cal-week-col__body">${cardsHtml}</div>
        </section>
      `;
    }

    // Comprobar si hay tareas en sábado o domingo de esa misma semana para avisar sin perderlas
    const satDate = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 5);
    const sunDate = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
    const satIso = formatLocalIsoDate(satDate);
    const sunIso = formatLocalIsoDate(sunDate);
    const satItems = itemsByDate.get(satIso) || [];
    const sunItems = itemsByDate.get(sunIso) || [];
    const weekendNotice =
      satItems.length + sunItems.length > 0
        ? `
          <div class="cal-weekend-note">
            <span>También hay <strong>${satItems.length + sunItems.length}</strong> ${satItems.length + sunItems.length === 1 ? 'tarea' : 'tareas'} con fecha fin en fin de semana:</span>
            ${satItems.length > 0 ? `<button type="button" class="btn btn--ghost btn--xs" data-cal-open-day="${satIso}" data-cal-scope="${scope}">Sáb ${satDate.getDate()} (${satItems.length})</button>` : ''}
            ${sunItems.length > 0 ? `<button type="button" class="btn btn--ghost btn--xs" data-cal-open-day="${sunIso}" data-cal-scope="${scope}">Dom ${sunDate.getDate()} (${sunItems.length})</button>` : ''}
          </div>
        `
        : '';

    periodBadge = `Sem. ${weekNum} · ${workweekCount} ${workweekCount === 1 ? 'vencimiento' : 'vencimientos'} (L–V)`;
    bodyHtml = `<div class="cal-workweek-grid">${colsHtml}</div>${weekendNotice}`;
  } else if (safeMode === 'day') {
    const iso = formatLocalIsoDate(focusDate);
    const dowIndex = (focusDate.getDay() + 6) % 7;
    const isToday = iso === todayIso;
    const dayItems = itemsByDate.get(iso) || [];

    periodTitle = `${CALENDAR_WEEKDAYS_FULL_ES[dowIndex]}, ${focusDate.getDate()} de ${CALENDAR_MONTH_NAMES_ES[month].toLowerCase()} de ${year}`;
    periodBadge = `${dayItems.length} ${dayItems.length === 1 ? 'tarea' : 'tareas'} para este día`;

    // Mini franja semanal (Lun–Dom) clicable y con soporte drop para reprogramar rápido
    const monday = getMondayOfWeek(focusDate);
    const miniStripHtml = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      const dIso = formatLocalIsoDate(d);
      const count = (itemsByDate.get(dIso) || []).length;
      const isSelected = dIso === iso;
      const isStripToday = dIso === todayIso;
      const isWknd = i >= 5;
      return `
        <button
          type="button"
          class="cal-mini-day cal-day${isSelected ? ' is-selected' : ''}${isStripToday ? ' is-today' : ''}${isWknd ? ' is-weekend' : ''}"
          data-cal-open-day="${dIso}"
          data-cal-drop-date="${dIso}"
          data-cal-scope="${scope}"
          title="${CALENDAR_WEEKDAYS_FULL_ES[i]} ${d.getDate()} (${count} ${count === 1 ? 'tarea' : 'tareas'})"
        >
          <span class="cal-mini-day__dow">${CALENDAR_WEEKDAYS_ES[i]}</span>
          <span class="cal-mini-day__num">${d.getDate()}</span>
          <span class="cal-mini-day__count${count > 0 ? ' has-items' : ''}">${count}</span>
        </button>
      `;
    }).join('');

    const agendaCardsHtml =
      dayItems.length === 0
        ? `
          <div class="cal-day-empty">
            <p class="cal-day-empty__title">No hay tareas con fecha fin el ${escapeHtml(CALENDAR_WEEKDAYS_FULL_ES[dowIndex].toLowerCase())} ${focusDate.getDate()} de ${escapeHtml(CALENDAR_MONTH_NAMES_ES[month].toLowerCase())}.</p>
            <p class="cal-day-empty__desc">Puedes crear una nueva entrega para este día o arrastrar una tarea sin fecha sobre cualquiera de los días de la semana superior.</p>
            <button
              type="button"
              class="btn btn--primary btn--sm"
              data-cal-add-date="${iso}"
              data-cal-add-assignee="${escapeHtml(defaultAddAssignee)}"
            >+ Nueva tarea para este día</button>
          </div>
        `
        : dayItems
            .map((item) => {
              const overdue = isOverdue(item);
              const resolved = item.status === 'resuelto';
              const subSummary = getSubtaskSummary(item);
              const subBadge =
                subSummary.total > 0
                  ? `<span class="code-chip">${subSummary.done}/${subSummary.total} subtareas</span>`
                  : '';
              const assigneeTag =
                showAssigneeBadge && item.assignee
                  ? `<span class="code-chip">👤 ${escapeHtml(item.assignee)}</span>`
                  : '';
              return `
                <article
                  class="cal-agenda-card cal-agenda-card--prio-${escapeHtml(item.priority || 'media')}${overdue ? ' is-overdue' : ''}${resolved ? ' is-resolved' : ''}"
                  draggable="true"
                  data-cal-item-id="${escapeHtml(item.id)}"
                >
                  <div class="cal-agenda-card__main">
                    <div class="sheet-task-row__tags">
                      <span class="code-chip">${escapeHtml(item.code)}</span>
                      <span class="badge badge--${escapeHtml(item.type)}">${escapeHtml(TYPE_CONFIG[item.type]?.label || item.type)}</span>
                      <span class="prio-badge prio-badge--${escapeHtml(item.priority)}">${escapeHtml(PRIORITY_CONFIG[item.priority]?.label || item.priority)}</span>
                      ${overdue ? '<span class="cal-overdue-mini">Vencida</span>' : ''}
                      ${buildEntityChipHtml(item)}
                      ${buildAttachmentPillHtml(item)}
                      ${subBadge}
                      ${assigneeTag}
                    </div>
                    <h4 class="cal-agenda-card__title" data-action="edit" data-id="${escapeHtml(item.id)}" role="button" tabindex="0">
                      ${escapeHtml(item.title)}
                    </h4>
                    ${item.description ? `<p class="cal-agenda-card__desc">${escapeHtml(item.description)}</p>` : ''}
                  </div>
                  <div class="cal-agenda-card__controls">
                    <select class="status-select" data-action="status" data-id="${escapeHtml(item.id)}" aria-label="Estado de ${escapeHtml(item.code)}">
                      ${buildStatusOptionsHtml(item.status)}
                    </select>
                    <button type="button" class="btn btn--secondary btn--sm" data-action="edit" data-id="${escapeHtml(item.id)}">
                      Abrir tarea →
                    </button>
                  </div>
                </article>
              `;
            })
            .join('');

    bodyHtml = `
      <div class="cal-day-view">
        <div class="cal-mini-week-strip" role="navigation" aria-label="Días de la semana">${miniStripHtml}</div>
        <div class="cal-day-toolbar">
          <div class="cal-day-toolbar__left">
            ${isToday ? '<span class="cal-day__today-tag">HOY</span>' : ''}
            <label class="cal-date-jump">
              <span>Ir a fecha:</span>
              <input type="date" class="input input--xs" value="${iso}" data-cal-date-picker="${scope}" aria-label="Seleccionar fecha" />
            </label>
          </div>
          <button
            type="button"
            class="btn btn--emerald-ghost btn--sm"
            data-cal-add-date="${iso}"
            data-cal-add-assignee="${escapeHtml(defaultAddAssignee)}"
          >+ Añadir tarea este día</button>
        </div>
        <div class="cal-agenda-list">${agendaCardsHtml}</div>
      </div>
    `;
  } else {
    // Vista Mensual (Mes)
    const firstOfMonth = new Date(year, month, 1);
    const startOffset = (firstOfMonth.getDay() + 6) % 7;
    const gridStart = new Date(year, month, 1 - startOffset);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

    periodTitle = `${CALENDAR_MONTH_NAMES_ES[month]} ${year}`;
    const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}-`;
    const monthCount = items.filter((i) => String(i.dueDate || '').startsWith(monthPrefix)).length;
    periodBadge = `${monthCount} ${monthCount === 1 ? 'vencimiento' : 'vencimientos'} este mes`;

    let cellsHtml = '';
    for (let i = 0; i < totalCells; i += 1) {
      const cellDate = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
      const iso = formatLocalIsoDate(cellDate);
      const isOutside = cellDate.getMonth() !== month;
      const isToday = iso === todayIso;
      const isWeekend = cellDate.getDay() === 0 || cellDate.getDay() === 6;
      const dayItems = itemsByDate.get(iso) || [];

      const pillsHtml = dayItems
        .map((item) => {
          const overdue = isOverdue(item);
          const resolved = item.status === 'resuelto';
          const statusLabel = STATUS_CONFIG[item.status]?.label || item.status;
          const prioLabel = PRIORITY_CONFIG[item.priority]?.label || item.priority;
          const entitySuffix = item.entityCode ? ` · Entidad: ${item.entityCode} ${item.entityName || ''}` : '';
          const tooltip = `${item.code} · ${item.title} (${statusLabel} · Prioridad ${prioLabel}${item.assignee ? ` · ${item.assignee}` : ''}${entitySuffix})`;
          const initials =
            showAssigneeBadge && item.assignee
              ? `<span class="cal-pill__assignee" title="${escapeHtml(item.assignee)}">${escapeHtml(getInitials(item.assignee))}</span>`
              : '';
          return `
            <button
              type="button"
              class="cal-task-pill cal-task-pill--prio-${escapeHtml(item.priority || 'media')}${overdue ? ' is-overdue' : ''}${resolved ? ' is-resolved' : ''}"
              draggable="true"
              data-cal-item-id="${escapeHtml(item.id)}"
              data-action="edit"
              data-id="${escapeHtml(item.id)}"
              title="${escapeHtml(tooltip)}"
            >
              <span class="cal-task-pill__top">
                <span class="status-dot status-dot--${escapeHtml(item.status)}"></span>
                <span class="cal-task-pill__code">${escapeHtml(item.code)}</span>
                ${initials}
              </span>
              <span class="cal-task-pill__title">${escapeHtml(item.title)}</span>
            </button>
          `;
        })
        .join('');

      cellsHtml += `
        <div
          class="cal-day${isOutside ? ' is-outside' : ''}${isToday ? ' is-today' : ''}${isWeekend ? ' is-weekend' : ''}"
          data-cal-drop-date="${iso}"
          data-cal-scope="${scope}"
        >
          <div class="cal-day__head">
            <button type="button" class="cal-day__num-btn" data-cal-open-day="${iso}" data-cal-scope="${scope}" title="Ver vista diaria del ${iso}">
              ${cellDate.getDate()}
            </button>
            ${isToday ? '<span class="cal-day__today-tag">Hoy</span>' : ''}
            <button
              type="button"
              class="cal-day__add-btn"
              data-cal-add-date="${iso}"
              data-cal-add-assignee="${escapeHtml(defaultAddAssignee)}"
              title="Añadir tarea con fecha fin ${iso}"
              aria-label="Añadir tarea con fecha fin ${iso}"
            >+</button>
          </div>
          <div class="cal-day__items">${pillsHtml}</div>
        </div>
      `;
    }

    bodyHtml = `
      <div class="cal-weekdays" aria-hidden="true">
        ${CALENDAR_WEEKDAYS_ES.map((d) => `<div class="cal-weekday">${d}</div>`).join('')}
      </div>
      <div class="cal-grid">
        ${cellsHtml}
      </div>
    `;
  }

  const exportMemberBtn =
    scope === 'member'
      ? `<button type="button" class="btn btn--secondary btn--xs" data-cal-export-member="${escapeHtml(assigneeName || '')}" title="Descargar .ics de este miembro">↓ .ics</button>`
      : '';

  const prevLabel = safeMode === 'day' ? 'Día anterior' : safeMode === 'workweek' ? 'Semana anterior' : 'Mes anterior';
  const nextLabel = safeMode === 'day' ? 'Día siguiente' : safeMode === 'workweek' ? 'Semana siguiente' : 'Mes siguiente';

  return `
    <div class="cal-shell" data-cal-root="${scope}" data-cal-mode-active="${safeMode}">
      <div class="cal-header">
        <div class="cal-header__nav">
          <button type="button" class="icon-btn" data-cal-nav="prev" data-cal-scope="${scope}" title="${prevLabel}" aria-label="${prevLabel}">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
          </button>
          <h3 class="cal-header__month">${escapeHtml(periodTitle)}</h3>
          <button type="button" class="icon-btn" data-cal-nav="next" data-cal-scope="${scope}" title="${nextLabel}" aria-label="${nextLabel}">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
          </button>
          <button type="button" class="btn btn--secondary btn--xs" data-cal-nav="today" data-cal-scope="${scope}">Hoy</button>
          <span class="cal-header__badge">${escapeHtml(periodBadge)}</span>
        </div>

        <div class="cal-header__right">
          <div class="view-switch cal-mode-switch" role="group" aria-label="Formato del calendario">
            <button type="button" class="view-switch__btn${safeMode === 'month' ? ' is-active' : ''}" data-cal-mode="month" data-cal-scope="${scope}" aria-pressed="${safeMode === 'month'}">Mes</button>
            <button type="button" class="view-switch__btn${safeMode === 'workweek' ? ' is-active' : ''}" data-cal-mode="workweek" data-cal-scope="${scope}" aria-pressed="${safeMode === 'workweek'}" title="Semana laborable (Lunes a Viernes)">L–V</button>
            <button type="button" class="view-switch__btn${safeMode === 'day' ? ' is-active' : ''}" data-cal-mode="day" data-cal-scope="${scope}" aria-pressed="${safeMode === 'day'}">Día</button>
          </div>
          ${exportMemberBtn}
        </div>
      </div>

      <div class="cal-header__legend cal-legend-bar">
        <span class="cal-legend-item"><span class="status-dot status-dot--pendiente"></span>Pendiente</span>
        <span class="cal-legend-item"><span class="status-dot status-dot--en_progreso"></span>En curso</span>
        <span class="cal-legend-item"><span class="status-dot status-dot--en_revision"></span>Revisión</span>
        <span class="cal-legend-item"><span class="status-dot status-dot--resuelto"></span>Resuelto</span>
        <span class="cal-legend-item cal-legend-item--overdue">Vencida</span>
      </div>

      ${bodyHtml}

      ${buildCalendarUndatedHtml(undatedItems)}
    </div>
  `;
}

function getCalendarScopedItems() {
  const member = ensureCalendarMemberSelection();
  if (member === CALENDAR_UNLINKED_SENTINEL) return [];
  if (!isCurrentUserChatAdmin() && !canCurrentUserViewCalendarFor(member)) return [];
  return state.items.filter((item) => {
    if (member && member !== 'all') {
      if (String(item.assignee || '').toLowerCase() !== member.toLowerCase()) return false;
    }
    if (state.calendarTypeFilter !== 'all' && item.type !== state.calendarTypeFilter) {
      return false;
    }
    if (state.calendarStatusFilter === 'open' && item.status === 'resuelto') return false;
    if (state.calendarStatusFilter === 'resuelto' && item.status !== 'resuelto') return false;
    if (state.calendarStatusFilter === 'overdue' && !isOverdue(item)) return false;
    return true;
  });
}

function renderCalendarSection() {
  if (!dom.sectionCalendario) return;

  const profiles = getCombinedProfiles();
  const selectedMember = ensureCalendarMemberSelection();
  const myName = resolveLoggedInMemberName();
  const isAdmin = isCurrentUserChatAdmin();
  const isUnlinked = selectedMember === CALENDAR_UNLINKED_SENTINEL;

  if (dom.calendarMemberSelect) {
    if (isAdmin) {
      const options = [
        '<option value="all">Todo el equipo (vista conjunta)</option>',
        ...profiles.map((p) => {
          const isMe = myName && p.name.toLowerCase() === myName.toLowerCase();
          const rolePart = p.sectionUnit ? ` · ${p.sectionUnit}` : p.role ? ` · ${p.role}` : '';
          return `<option value="${escapeHtml(p.name)}">${escapeHtml(p.name)}${isMe ? ' (Tú)' : ''}${escapeHtml(rolePart)}</option>`;
        }),
      ];
      dom.calendarMemberSelect.innerHTML = options.join('');
      dom.calendarMemberSelect.disabled = false;
      dom.calendarMemberSelect.value = selectedMember;
    } else {
      const myProf = myName ? profiles.find((p) => p.name.toLowerCase() === myName.toLowerCase()) : null;
      const rolePart = myProf?.sectionUnit ? ` · ${myProf.sectionUnit}` : myProf?.role ? ` · ${myProf.role}` : '';
      const label = isUnlinked
        ? `Calendario privado (${getLoggedInEmailClean() || 'sin ficha vinculada'})`
        : `${selectedMember} (Tu calendario privado)${rolePart}`;
      dom.calendarMemberSelect.innerHTML = `<option value="${escapeHtml(selectedMember)}">${escapeHtml(label)}</option>`;
      dom.calendarMemberSelect.value = selectedMember;
      dom.calendarMemberSelect.disabled = true;
    }
  }

  if (dom.btnCalendarMyTasks) {
    dom.btnCalendarMyTasks.hidden = !isAdmin || !myName || selectedMember === myName;
  }

  const allMemberItems = isUnlinked
    ? []
    : state.items.filter(
        (item) =>
          selectedMember === 'all' ||
          String(item.assignee || '').toLowerCase() === String(selectedMember || '').toLowerCase()
      );
  const datedTotal = allMemberItems.filter((i) => /^\d{4}-\d{2}-\d{2}$/.test(String(i.dueDate || ''))).length;
  const openCount = allMemberItems.filter((i) => i.status !== 'resuelto').length;
  const overdueCount = allMemberItems.filter((i) => isOverdue(i)).length;
  const resolvedCount = allMemberItems.filter((i) => i.status === 'resuelto').length;
  const undatedCount = allMemberItems.length - datedTotal;

  if (dom.calendarKpisStrip) {
    const whoLabel = isUnlinked
      ? 'Sin ficha vinculada'
      : selectedMember === 'all'
        ? 'Todo el equipo'
        : selectedMember;
    const f = state.calendarStatusFilter;
    dom.calendarKpisStrip.innerHTML = `
      <div class="cal-kpi cal-kpi--interactive${f === 'all' ? ' is-active-filter' : ''}" data-cal-kpi-filter="all" role="button" tabindex="0" title="Mostrar todas las tareas del calendario">
        <span class="cal-kpi__label">Mostrando</span>
        <strong class="cal-kpi__val">${escapeHtml(whoLabel)}</strong>
      </div>
      <div class="cal-kpi cal-kpi--interactive${f === 'all' ? ' is-active-filter' : ''}" data-cal-kpi-filter="all" role="button" tabindex="0" title="Ver todas las tareas con fecha fin">
        <span class="cal-kpi__label">Con fecha fin</span>
        <strong class="cal-kpi__val">${datedTotal}</strong>
      </div>
      <div class="cal-kpi cal-kpi--interactive${f === 'open' ? ' is-active-filter' : ''}" data-cal-kpi-filter="open" role="button" tabindex="0" title="Filtrar solo tareas abiertas">
        <span class="cal-kpi__label">Abiertas</span>
        <strong class="cal-kpi__val">${openCount}</strong>
      </div>
      <div class="cal-kpi cal-kpi--interactive${f === 'overdue' ? ' is-active-filter' : ''}" data-cal-kpi-filter="overdue" role="button" tabindex="0" title="Filtrar solo tareas vencidas">
        <span class="cal-kpi__label">Vencidas</span>
        <strong class="cal-kpi__val${overdueCount > 0 ? ' cal-kpi__val--danger' : ''}">${overdueCount}</strong>
      </div>
      <div class="cal-kpi cal-kpi--interactive${f === 'resuelto' ? ' is-active-filter' : ''}" data-cal-kpi-filter="resuelto" role="button" tabindex="0" title="Filtrar solo tareas resueltas">
        <span class="cal-kpi__label">Resueltas</span>
        <strong class="cal-kpi__val cal-kpi__val--emerald">${resolvedCount}</strong>
      </div>
      <div class="cal-kpi cal-kpi--interactive" data-cal-kpi-filter="undated" role="button" tabindex="0" title="Ir al bloque de tareas sin fecha fin">
        <span class="cal-kpi__label">Sin fecha</span>
        <strong class="cal-kpi__val">${undatedCount}</strong>
      </div>
    `;
  }

  if (isUnlinked && dom.calendarBoardContainer) {
    const email = getLoggedInEmailClean();
    dom.calendarBoardContainer.innerHTML = `
      <div class="notes-empty-state" style="padding:36px 24px">
        <div class="notes-empty-state__icon" aria-hidden="true">🔒</div>
        <h3 class="notes-empty-state__title">Tu calendario es privado</h3>
        <p class="notes-empty-state__desc">
          El correo de sesión <strong>${escapeHtml(email || 'actual')}</strong> aún no está asociado a ninguna ficha del equipo. Pide al administrador que añada tu correo en tu ficha de <strong>Equipo</strong> para ver tus tareas en el calendario.
        </p>
      </div>
    `;
    return;
  }

  const filteredItems = getCalendarScopedItems();
  if (dom.calendarBoardContainer) {
    dom.calendarBoardContainer.innerHTML = buildCalendarHtml({
      focusDateIso: state.calendarFocusDate,
      mode: state.calendarMode,
      items: filteredItems,
      assigneeName: selectedMember,
      scope: 'main',
    });
  }
}

/* ==========================================================================
   SECCIÓN ESTADÍSTICAS (Analítica completa con gráficos SVG interactivos)
   ========================================================================== */

function getAssigneeSectionUnit(assigneeName) {
  const clean = String(assigneeName || '').trim().toLowerCase();
  if (!clean) return 'Sin asignar';
  const profiles = getCombinedProfiles();
  const match = profiles.find((p) => String(p.name || '').trim().toLowerCase() === clean);
  return match?.sectionUnit || 'Sin sección';
}

function getStatsBaseItemsBySection() {
  if (state.statsSectionFilter === 'all') return state.items;
  return state.items.filter((item) => getAssigneeSectionUnit(item.assignee) === state.statsSectionFilter);
}

function getStatsScopedItems() {
  const bySection = getStatsBaseItemsBySection();
  if (state.statsTypeFilter === 'all') return bySection;
  return bySection.filter((item) => item.type === state.statsTypeFilter);
}

function buildSvgRingMarkup(segments, { size = 168, radius = 62, strokeWidth = 18, centerMain = '0%', centerSub = 'Resuelto' } = {}) {
  const cx = size / 2;
  const cy = size / 2;
  const circ = 2 * Math.PI * radius;
  const total = segments.reduce((acc, s) => acc + s.value, 0);

  let offset = 0;
  const arcsHtml =
    total === 0
      ? `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="var(--tint-medium)" stroke-width="${strokeWidth}" />`
      : segments
          .filter((s) => s.value > 0)
          .map((seg) => {
            const len = (seg.value / total) * circ;
            const dash = `${Math.max(0, len - 1.5).toFixed(2)} ${circ.toFixed(2)}`;
            const arc = `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="${seg.color}" stroke-width="${strokeWidth}" stroke-dasharray="${dash}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})" stroke-linecap="butt"><title>${escapeHtml(seg.label)}: ${seg.value} (${Math.round((seg.value / total) * 100)}%)</title></circle>`;
            offset += len;
            return arc;
          })
          .join('');

  return `
    <svg class="stats-donut-svg" viewBox="0 0 ${size} ${size}" role="img" aria-label="${escapeHtml(centerSub)}: ${escapeHtml(centerMain)}">
      <circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="var(--tint-subtle)" stroke-width="${strokeWidth}" />
      ${arcsHtml}
      <text x="${cx}" y="${cy - 4}" text-anchor="middle" class="stats-donut-svg__val">${escapeHtml(centerMain)}</text>
      <text x="${cx}" y="${cy + 15}" text-anchor="middle" class="stats-donut-svg__sub">${escapeHtml(centerSub)}</text>
    </svg>
  `;
}

function buildPriorityGroupedBarSvg(items) {
  const prioOrder = ['critica', 'alta', 'media', 'baja'];
  const prioColors = {
    critica: 'var(--prio-critica-dot)',
    alta: 'var(--prio-alta-dot)',
    media: 'var(--prio-media-dot)',
    baja: 'var(--prio-baja-dot)',
  };

  const rows = prioOrder.map((key) => ({
    key,
    label: PRIORITY_CONFIG[key].label,
    color: prioColors[key],
    open: items.filter((i) => i.priority === key && i.status !== 'resuelto').length,
    resolved: items.filter((i) => i.priority === key && i.status === 'resuelto').length,
  }));

  const maxVal = Math.max(4, ...rows.map((r) => Math.max(r.open, r.resolved)));
  const W = 420;
  const H = 164;
  const padTop = 20;
  const padBottom = 30;
  const padLeft = 28;
  const padRight = 14;
  const plotH = H - padTop - padBottom;
  const plotW = W - padLeft - padRight;
  const groupW = plotW / rows.length;
  const barW = 24;
  const gap = 8;

  const gridLines = [0, 0.5, 1]
    .map((ratio) => {
      const y = padTop + plotH * (1 - ratio);
      const val = Math.round(maxVal * ratio);
      return `
        <line x1="${padLeft}" y1="${y.toFixed(1)}" x2="${W - padRight}" y2="${y.toFixed(1)}" stroke="var(--chart-grid)" stroke-dasharray="3 3" />
        <text x="${padLeft - 6}" y="${(y + 3).toFixed(1)}" text-anchor="end" class="stats-svg-axis">${val}</text>
      `;
    })
    .join('');

  const barsHtml = rows
    .map((r, idx) => {
      const cx = padLeft + groupW * idx + groupW / 2;
      const xOpen = cx - barW - gap / 2;
      const xRes = cx + gap / 2;
      const hOpen = (r.open / maxVal) * plotH;
      const hRes = (r.resolved / maxVal) * plotH;
      const yOpen = padTop + plotH - hOpen;
      const yRes = padTop + plotH - hRes;
      return `
        <g>
          <rect x="${xOpen.toFixed(1)}" y="${yOpen.toFixed(1)}" width="${barW}" height="${Math.max(2, hOpen).toFixed(1)}" rx="5" fill="${r.color}">
            <title>${escapeHtml(r.label)} · Abiertas: ${r.open}</title>
          </rect>
          <text x="${(xOpen + barW / 2).toFixed(1)}" y="${(yOpen - 5).toFixed(1)}" text-anchor="middle" class="stats-svg-val">${r.open}</text>

          <rect x="${xRes.toFixed(1)}" y="${yRes.toFixed(1)}" width="${barW}" height="${Math.max(2, hRes).toFixed(1)}" rx="5" fill="var(--status-resuelto)" opacity="0.65">
            <title>${escapeHtml(r.label)} · Resueltas: ${r.resolved}</title>
          </rect>
          <text x="${(xRes + barW / 2).toFixed(1)}" y="${(yRes - 5).toFixed(1)}" text-anchor="middle" class="stats-svg-val stats-svg-val--muted">${r.resolved}</text>

          <text x="${cx.toFixed(1)}" y="${H - 9}" text-anchor="middle" class="stats-svg-label">${escapeHtml(r.label)}</text>
        </g>
      `;
    })
    .join('');

  return `
    <div class="stats-bar-svg-wrap">
      <div class="stats-mini-legend">
        <span><i class="stats-mini-swatch" style="background:var(--prio-alta-dot)"></i>Abiertas (color por prioridad)</span>
        <span><i class="stats-mini-swatch" style="background:var(--status-resuelto);opacity:0.75"></i>Resueltas</span>
      </div>
      <svg class="stats-bar-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de barras por prioridad">
        ${gridLines}
        ${barsHtml}
      </svg>
    </div>
  `;
}

function handleExportStatsCsv() {
  const items = getStatsScopedItems();
  const headers = ['Código', 'Tipo', 'Título', 'Responsable', 'Sección', 'Estado', 'Prioridad', 'Fecha fin', 'Entidad', 'Subtareas'];
  const csvEscape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = items.map((item) => {
    const sub = getSubtaskSummary(item);
    return [
      item.code,
      TYPE_CONFIG[item.type]?.label || item.type,
      item.title,
      item.assignee || '',
      getAssigneeSectionUnit(item.assignee),
      STATUS_CONFIG[item.status]?.label || item.status,
      PRIORITY_CONFIG[item.priority]?.label || item.priority,
      item.dueDate || '',
      item.entityCode ? `${item.entityCode} - ${item.entityName || ''}` : '',
      `${sub.done}/${sub.total}`,
    ]
      .map(csvEscape)
      .join(';');
  });

  const csvContent = `\uFEFF${headers.map(csvEscape).join(';')}\r\n${rows.join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `estadisticas-tareas-gt-${getTodayIso()}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast(`CSV exportado (${items.length} ${items.length === 1 ? 'registro' : 'registros'})`);
}

function renderEstadisticasSection() {
  if (!dom.sectionEstadisticas) return;
  if (!isCurrentUserServiceChief()) {
    dom.sectionEstadisticas.hidden = true;
    return;
  }

  const sectionItems = getStatsBaseItemsBySection();
  const items = getStatsScopedItems();
  const total = items.length;
  const tasksCount = items.filter((i) => i.type === 'tarea').length;
  const bugsCount = items.filter((i) => i.type === 'incidencia').length;
  const pendingCount = items.filter((i) => i.status === 'pendiente').length;
  const inProgressCount = items.filter((i) => i.status === 'en_progreso').length;
  const inReviewCount = items.filter((i) => i.status === 'en_revision').length;
  const resolvedCount = items.filter((i) => i.status === 'resuelto').length;
  const openCount = total - resolvedCount;
  const resPct = total > 0 ? Math.round((resolvedCount / total) * 100) : 0;

  const todayIso = getTodayIso();
  const todayDate = parseLocalIsoDate(todayIso);
  const plus7Iso = formatLocalIsoDate(new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate() + 7));

  const datedItems = items.filter((i) => /^\d{4}-\d{2}-\d{2}$/.test(String(i.dueDate || '')));
  const overdueItems = items.filter((i) => isOverdue(i));
  const dueTodayOpen = items.filter((i) => i.status !== 'resuelto' && i.dueDate === todayIso);
  const dueSoonOpen = items.filter(
    (i) => i.status !== 'resuelto' && i.dueDate > todayIso && i.dueDate <= plus7Iso
  );
  const onTrackOpen = items.filter((i) => i.status !== 'resuelto' && i.dueDate > plus7Iso);
  const noDateOpen = items.filter((i) => i.status !== 'resuelto' && !/^\d{4}-\d{2}-\d{2}$/.test(String(i.dueDate || '')));

  const onTimePct =
    datedItems.length > 0
      ? Math.round(((datedItems.length - overdueItems.length) / datedItems.length) * 100)
      : 100;

  const distinctEntities = new Set(items.map((i) => i.entityCode).filter(Boolean)).size;
  const visibleNotes = getVisibleNotes();
  const activeNotes = visibleNotes.filter((n) => !n.archived);
  const pinnedNotes = activeNotes.filter((n) => n.pinned).length;
  const archivedNotes = visibleNotes.length - activeNotes.length;

  let subTotal = 0;
  let subDone = 0;
  for (const item of items) {
    const s = getSubtaskSummary(item);
    subTotal += s.total;
    subDone += s.done;
  }
  const subPct = subTotal > 0 ? Math.round((subDone / subTotal) * 100) : 0;

  if (dom.statsScopeCounter) {
    const scopeText = state.statsSectionFilter === 'all' ? 'todo el servicio' : state.statsSectionFilter;
    dom.statsScopeCounter.textContent = `${total} ${total === 1 ? 'registro analizado' : 'registros analizados'} · ${scopeText}`;
  }

  // 1. 6 KPIs ejecutivos (compactos e interactivos)
  if (dom.statsKpisGrid) {
    dom.statsKpisGrid.innerHTML = `
      <article class="stats-kpi-card stats-kpi-card--interactive" data-kpi-action="stats:all" role="button" tabindex="0" title="Abrir tablero con estos registros">
        <span class="stats-kpi-card__label">Total registros</span>
        <strong class="stats-kpi-card__val">${total}</strong>
        <span class="stats-kpi-card__meta">${tasksCount} tareas · ${bugsCount} incidencias</span>
      </article>
      <article class="stats-kpi-card stats-kpi-card--interactive" data-kpi-action="stats:resolved" role="button" tabindex="0" title="Ver registros resueltos en el tablero">
        <span class="stats-kpi-card__label">Tasa de resolución</span>
        <strong class="stats-kpi-card__val stats-kpi-card__val--emerald">${resPct}%</strong>
        <span class="stats-kpi-card__meta">${resolvedCount} resueltas · ${openCount} abiertas</span>
      </article>
      <article class="stats-kpi-card stats-kpi-card--interactive" data-kpi-action="stats:due" role="button" tabindex="0" title="Abrir calendario filtrado por vencimientos">
        <span class="stats-kpi-card__label">Cumplimiento de plazo</span>
        <strong class="stats-kpi-card__val${overdueItems.length > 0 ? ' stats-kpi-card__val--danger' : ' stats-kpi-card__val--emerald'}">${onTimePct}%</strong>
        <span class="stats-kpi-card__meta">${overdueItems.length} ${overdueItems.length === 1 ? 'vencida' : 'vencidas'} · ${dueTodayOpen.length} hoy</span>
      </article>
      <article class="stats-kpi-card stats-kpi-card--interactive" data-kpi-action="stats:wip" role="button" tabindex="0" title="Ver trabajo en curso en el tablero">
        <span class="stats-kpi-card__label">Trabajo en curso (WIP)</span>
        <strong class="stats-kpi-card__val">${inProgressCount + inReviewCount}</strong>
        <span class="stats-kpi-card__meta">${inProgressCount} en progreso · ${inReviewCount} en revisión</span>
      </article>
      <article class="stats-kpi-card stats-kpi-card--interactive" data-kpi-action="stats:entities" role="button" tabindex="0" title="Ver entidades delegantes con tareas">
        <span class="stats-kpi-card__label">Entidades activas</span>
        <strong class="stats-kpi-card__val">${distinctEntities}</strong>
        <span class="stats-kpi-card__meta">de ${state.entities.length} en catálogo</span>
      </article>
      <article class="stats-kpi-card stats-kpi-card--interactive" data-kpi-action="stats:notes" role="button" tabindex="0" title="Abrir tablero de Notas Post-it">
        <span class="stats-kpi-card__label">Notas Post-it</span>
        <strong class="stats-kpi-card__val">${activeNotes.length}</strong>
        <span class="stats-kpi-card__meta">${pinnedNotes} fijadas · ${archivedNotes} archivadas</span>
      </article>
    `;
  }

  // 2. Evolución por fases (gráfica SVG de líneas)
  renderPhaseLineChart(sectionItems);

  // 3. Donut por estado + comparativa Tareas vs Incidencias
  if (dom.statsStatusDonut) {
    const statusSegments = [
      { key: 'pendiente', label: 'Pendiente', value: pendingCount, color: 'var(--status-pendiente)' },
      { key: 'en_progreso', label: 'En progreso', value: inProgressCount, color: 'var(--status-en_progreso)' },
      { key: 'en_revision', label: 'En revisión', value: inReviewCount, color: 'var(--status-en_revision)' },
      { key: 'resuelto', label: 'Resuelto', value: resolvedCount, color: 'var(--status-resuelto)' },
    ];
    const taskPct = total > 0 ? Math.round((tasksCount / total) * 100) : 0;
    const bugPct = total > 0 ? 100 - taskPct : 0;

    dom.statsStatusDonut.innerHTML = `
      <div class="stats-donut-layout">
        ${buildSvgRingMarkup(statusSegments, { centerMain: `${resPct}%`, centerSub: 'Resueltas' })}
        <div class="stats-donut-legend">
          ${statusSegments
            .map((seg) => {
              const p = total > 0 ? Math.round((seg.value / total) * 100) : 0;
              return `
                <div class="stats-legend-row">
                  <span class="stats-legend-row__left">
                    <span class="status-dot status-dot--${seg.key}"></span>
                    <span>${escapeHtml(seg.label)}</span>
                  </span>
                  <span class="stats-legend-row__right">
                    <strong>${seg.value}</strong>
                    <span class="stats-pct-tag">${p}%</span>
                  </span>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>

      <div class="stats-type-split">
        <div class="stats-type-split__head">
          <span>Tareas: <strong>${tasksCount}</strong> (${taskPct}%)</span>
          <span>Incidencias: <strong>${bugsCount}</strong> (${bugPct}%)</span>
        </div>
        <div class="stats-stacked-track">
          <div class="stats-stacked-seg" style="width:${taskPct}%;background:var(--emerald);" title="Tareas: ${tasksCount}"></div>
          <div class="stats-stacked-seg" style="width:${bugPct}%;background:var(--danger);" title="Incidencias: ${bugsCount}"></div>
        </div>
      </div>
    `;
  }

  // 4. Prioridad (barras verticales agrupadas SVG) + Salud de vencimientos
  if (dom.statsPriorityAndDue) {
    const dueBuckets = [
      { label: 'Vencidas', count: overdueItems.length, color: 'var(--danger)' },
      { label: 'Hoy', count: dueTodayOpen.length, color: 'var(--status-en_revision)' },
      { label: 'Próx. 7 días', count: dueSoonOpen.length, color: 'var(--status-en_progreso)' },
      { label: 'En plazo', count: onTrackOpen.length, color: 'var(--status-resuelto)' },
      { label: 'Sin fecha', count: noDateOpen.length, color: 'var(--status-pendiente)' },
    ];
    const openTotal = Math.max(1, openCount);
    const dueTrackHtml = dueBuckets
      .filter((b) => b.count > 0)
      .map(
        (b) =>
          `<div class="stats-stacked-seg" style="width:${((b.count / openTotal) * 100).toFixed(1)}%;background:${b.color};" title="${b.label}: ${b.count}"></div>`
      )
      .join('');

    dom.statsPriorityAndDue.innerHTML = `
      ${buildPriorityGroupedBarSvg(items)}
      <div class="stats-due-health">
        <div class="stats-due-health__title">Salud de vencimientos (registros abiertos: ${openCount})</div>
        <div class="stats-stacked-track">${dueTrackHtml || '<div class="stats-stacked-seg" style="width:100%;background:var(--tint-medium)"></div>'}</div>
        <div class="stats-due-pills">
          ${dueBuckets
            .map(
              (b) => `
                <span class="stats-due-chip">
                  <i class="stats-mini-swatch" style="background:${b.color}"></i>
                  <span>${b.label}</span>
                  <strong>${b.count}</strong>
                </span>
              `
            )
            .join('')}
        </div>
      </div>
    `;
  }

  // 5. Carga apilada por miembro del equipo
  if (dom.statsMemberBars) {
    const byMember = new Map();
    for (const item of items) {
      const name = String(item.assignee || '').trim() || 'Sin asignar';
      if (!byMember.has(name)) {
        byMember.set(name, { name, pendiente: 0, en_progreso: 0, en_revision: 0, resuelto: 0, overdue: 0, total: 0 });
      }
      const row = byMember.get(name);
      row[item.status] = (row[item.status] || 0) + 1;
      row.total += 1;
      if (isOverdue(item)) row.overdue += 1;
    }
    const sortedMembers = [...byMember.values()].sort((a, b) => b.total - a.total).slice(0, 10);
    const maxMemberTotal = Math.max(1, ...sortedMembers.map((m) => m.total));

    if (sortedMembers.length === 0) {
      dom.statsMemberBars.innerHTML = '<div class="column-empty">No hay registros asignados en este filtro.</div>';
    } else {
      dom.statsMemberBars.innerHTML = `
        <div class="stats-horiz-list">
          ${sortedMembers
            .map((m) => {
              const barWidth = Math.round((m.total / maxMemberTotal) * 100);
              const pctDone = Math.round((m.resuelto / m.total) * 100);
              const pPend = (m.pendiente / m.total) * 100;
              const pProg = (m.en_progreso / m.total) * 100;
              const pRev = (m.en_revision / m.total) * 100;
              const pRes = (m.resuelto / m.total) * 100;
              const canOpen = m.name !== 'Sin asignar';
              return `
                <div class="stats-horiz-row">
                  <div class="stats-horiz-row__head">
                    ${
                      canOpen
                        ? `<button type="button" class="stats-row-link" data-open-member="${escapeHtml(m.name)}">${escapeHtml(m.name)}</button>`
                        : `<span class="stats-row-link stats-row-link--static">${escapeHtml(m.name)}</span>`
                    }
                    <span class="stats-horiz-row__meta">
                      ${m.overdue > 0 ? `<span class="cal-overdue-mini">${m.overdue} venc.</span>` : ''}
                      <strong>${m.total}</strong>
                      <span class="stats-pct-tag">${pctDone}% res.</span>
                    </span>
                  </div>
                  <div class="stats-horiz-track">
                    <div class="stats-horiz-bar-shell" style="width:${barWidth}%">
                      <div class="stats-stacked-seg" style="width:${pPend}%;background:var(--status-pendiente)" title="Pendiente: ${m.pendiente}"></div>
                      <div class="stats-stacked-seg" style="width:${pProg}%;background:var(--status-en_progreso)" title="En progreso: ${m.en_progreso}"></div>
                      <div class="stats-stacked-seg" style="width:${pRev}%;background:var(--status-en_revision)" title="En revisión: ${m.en_revision}"></div>
                      <div class="stats-stacked-seg" style="width:${pRes}%;background:var(--status-resuelto)" title="Resuelto: ${m.resuelto}"></div>
                    </div>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      `;
    }
  }

  // 6. Actividad por sección orgánica
  if (dom.statsSectionBars) {
    const secMap = new Map();
    for (const sec of ORG_SECTION_ORDER) {
      secMap.set(sec, { name: sec, open: 0, resolved: 0, total: 0 });
    }
    for (const item of items) {
      const sec = getAssigneeSectionUnit(item.assignee);
      if (!secMap.has(sec)) secMap.set(sec, { name: sec, open: 0, resolved: 0, total: 0 });
      const entry = secMap.get(sec);
      entry.total += 1;
      if (item.status === 'resuelto') entry.resolved += 1;
      else entry.open += 1;
    }
    const sections = [...secMap.values()].filter((s) => s.total > 0).sort((a, b) => b.total - a.total);
    const maxSec = Math.max(1, ...sections.map((s) => s.total));

    if (sections.length === 0) {
      dom.statsSectionBars.innerHTML = '<div class="column-empty">Sin datos por sección en este filtro.</div>';
    } else {
      dom.statsSectionBars.innerHTML = `
        <div class="stats-horiz-list">
          ${sections
            .map((s) => {
              const barW = Math.round((s.total / maxSec) * 100);
              const openPct = (s.open / s.total) * 100;
              const resP = (s.resolved / s.total) * 100;
              return `
                <div class="stats-horiz-row">
                  <div class="stats-horiz-row__head">
                    <span class="stats-row-link stats-row-link--static">${escapeHtml(s.name)}</span>
                    <span class="stats-horiz-row__meta">
                      <span>${s.open} abiertas · ${s.resolved} resueltas</span>
                      <strong>${s.total}</strong>
                    </span>
                  </div>
                  <div class="stats-horiz-track">
                    <div class="stats-horiz-bar-shell" style="width:${barW}%">
                      <div class="stats-stacked-seg" style="width:${openPct}%;background:var(--status-en_progreso)" title="Abiertas: ${s.open}"></div>
                      <div class="stats-stacked-seg" style="width:${resP}%;background:var(--status-resuelto)" title="Resueltas: ${s.resolved}"></div>
                    </div>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      `;
    }
  }

  // 7. Top Entidades delegantes
  if (dom.statsTopEntities) {
    const entMap = new Map();
    for (const item of items) {
      if (!item.entityCode) continue;
      if (!entMap.has(item.entityCode)) {
        entMap.set(item.entityCode, {
          code: item.entityCode,
          name: item.entityName || getEntityByCode(item.entityCode)?.name || item.entityCode,
          open: 0,
          resolved: 0,
          total: 0,
        });
      }
      const row = entMap.get(item.entityCode);
      row.total += 1;
      if (item.status === 'resuelto') row.resolved += 1;
      else row.open += 1;
    }
    const topEntities = [...entMap.values()].sort((a, b) => b.total - a.total).slice(0, 8);
    const maxEnt = Math.max(1, ...topEntities.map((e) => e.total));

    if (topEntities.length === 0) {
      dom.statsTopEntities.innerHTML =
        '<div class="column-empty">Aún no hay tareas vinculadas a entidades delegantes en este filtro.</div>';
    } else {
      dom.statsTopEntities.innerHTML = `
        <div class="stats-horiz-list">
          ${topEntities
            .map((e) => {
              const barW = Math.round((e.total / maxEnt) * 100);
              const openP = (e.open / e.total) * 100;
              const resP = (e.resolved / e.total) * 100;
              return `
                <div class="stats-horiz-row">
                  <div class="stats-horiz-row__head">
                    <button type="button" class="stats-row-link" data-stats-entity-code="${escapeHtml(e.code)}" title="Ver tareas de ${escapeHtml(e.name)} en el tablero">
                      <span class="code-chip">${escapeHtml(e.code)}</span> ${escapeHtml(e.name)}
                    </button>
                    <span class="stats-horiz-row__meta">
                      <span>${e.open} ab. · ${e.resolved} res.</span>
                      <strong>${e.total}</strong>
                    </span>
                  </div>
                  <div class="stats-horiz-track">
                    <div class="stats-horiz-bar-shell" style="width:${barW}%">
                      <div class="stats-stacked-seg" style="width:${openP}%;background:var(--prio-alta-dot)" title="Abiertas: ${e.open}"></div>
                      <div class="stats-stacked-seg" style="width:${resP}%;background:var(--status-resuelto)" title="Resueltas: ${e.resolved}"></div>
                    </div>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      `;
    }
  }

  // 8. Subtareas (anillo SVG) y Notas Post-it por color y etiqueta
  if (dom.statsSubtasksAndNotes) {
    const subSegments = [
      { label: 'Completadas', value: subDone, color: 'var(--status-resuelto)' },
      { label: 'Pendientes', value: Math.max(0, subTotal - subDone), color: 'var(--status-pendiente)' },
    ];

    const noteColorHex = {
      amarillo: '#eab308',
      menta: '#10b981',
      cielo: '#38bdf8',
      rosa: '#f472b6',
      lavanda: '#a78bfa',
      melocoton: '#fb923c',
    };
    const colorCounts = NOTE_COLORS.map((c) => ({
      color: c,
      label: NOTE_COLOR_META[c]?.label || c,
      hex: noteColorHex[c] || '#eab308',
      count: activeNotes.filter((n) => n.color === c).length,
    }));
    const maxColorCount = Math.max(1, ...colorCounts.map((c) => c.count));

    const catCounts = Object.entries(NOTE_CATEGORY_META).map(([k, meta]) => ({
      key: k,
      label: meta.label,
      count: activeNotes.filter((n) => n.category === k).length,
    }));

    dom.statsSubtasksAndNotes.innerHTML = `
      <div class="stats-sub-notes-layout">
        <div class="stats-sub-ring-box">
          ${buildSvgRingMarkup(subSegments, { size: 132, radius: 48, strokeWidth: 14, centerMain: `${subPct}%`, centerSub: `${subDone}/${subTotal}` })}
          <span class="stats-sub-ring-label">Avance de subtareas</span>
        </div>

        <div class="stats-notes-breakdown">
          <div class="stats-due-health__title">Notas Post-it activas por color (${activeNotes.length})</div>
          <div class="stats-color-bars">
            ${colorCounts
              .map(
                (c) => `
                  <div class="stats-color-bar-row">
                    <span class="stats-color-bar-row__label">
                      <i class="stats-mini-swatch" style="background:${c.hex}"></i>
                      ${escapeHtml(c.label)}
                    </span>
                    <div class="stats-horiz-track stats-horiz-track--sm">
                      <div class="stats-horiz-bar-shell" style="width:${c.count > 0 ? Math.max(8, Math.round((c.count / maxColorCount) * 100)) : 0}%;background:${c.hex}"></div>
                    </div>
                    <strong class="stats-color-bar-row__val">${c.count}</strong>
                  </div>
                `
              )
              .join('')}
          </div>

          <div class="stats-due-pills" style="margin-top:8px">
            ${catCounts
              .map(
                (cat) => `
                  <span class="stats-due-chip">
                    <span>${escapeHtml(cat.label)}</span>
                    <strong>${cat.count}</strong>
                  </span>
                `
              )
              .join('')}
          </div>
        </div>
      </div>
    `;
  }
}

/* ==========================================================================
   SECCIÓN CHAT TIPO WHATSAPP (Directo con miembro o vinculado a una tarea)
   ========================================================================== */

function getLoggedInEmailClean() {
  return String(storage.getCurrentUserEmail?.() || '').trim().toLowerCase();
}

function isCurrentUserChatAdmin() {
  const email = getLoggedInEmailClean();
  if (!email) return false;
  const admins = Array.isArray(state.settings?.adminEmails) ? state.settings.adminEmails : [];
  return admins.some((a) => String(a || '').trim().toLowerCase() === email);
}

function canEditAdminEmailsSetting() {
  const admins = Array.isArray(state.settings?.adminEmails) ? state.settings.adminEmails : [];
  if (admins.length === 0) return true;
  return isCurrentUserChatAdmin();
}

function getCurrentChatIdentity() {
  const email = getLoggedInEmailClean();
  const matchedName = resolveLoggedInMemberName();
  if (matchedName) {
    const prof = getCombinedProfiles().find(
      (p) => String(p.name || '').toLowerCase() === matchedName.toLowerCase()
    );
    return {
      name: prof?.name || matchedName,
      email: String(prof?.email || email || '').trim().toLowerCase(),
    };
  }
  const fallbackName = email ? email.split('@')[0] : 'Yo';
  return { name: fallbackName, email };
}

function getProfileByNameOrEmail(name, email = '') {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanName = String(name || '').trim().toLowerCase();
  const normName = normalizeSearchText(name || '');
  const profiles = getCombinedProfiles();
  if (cleanEmail) {
    const byEmail = profiles.find((p) => String(p.email || '').trim().toLowerCase() === cleanEmail);
    if (byEmail) return byEmail;
  }
  if (cleanName) {
    const byName = profiles.find(
      (p) =>
        String(p.name || '').trim().toLowerCase() === cleanName ||
        (normName && normalizeSearchText(p.name || '') === normName)
    );
    if (byName) return byName;
  }
  return null;
}

function resolveCanonicalParticipant(name, email = '') {
  const prof = getProfileByNameOrEmail(name, email);
  if (prof) {
    return {
      name: prof.name,
      email: String(prof.email || email || '').trim().toLowerCase(),
    };
  }
  return {
    name: String(name || '').trim() || 'Usuario',
    email: String(email || '').trim().toLowerCase(),
  };
}

function normalizeChatKeyToken(name, email = '') {
  const resolved = resolveCanonicalParticipant(name, email);
  if (resolved.email) return resolved.email;
  return normalizeSearchText(resolved.name || 'usuario').replace(/\s+/g, '_');
}

function buildChatThreadKey(memberA, memberB, itemId = null) {
  const kA = normalizeChatKeyToken(memberA?.name, memberA?.email);
  const kB = normalizeChatKeyToken(memberB?.name, memberB?.email);
  const pair = [kA, kB].sort().join('|');
  return itemId ? `task:${String(itemId)}::${pair}` : `dm:${pair}`;
}

function getCanonicalConversationKey(msg) {
  const pA = resolveCanonicalParticipant(msg.senderName, msg.senderEmail);
  const pB = resolveCanonicalParticipant(msg.recipientName, msg.recipientEmail);
  return buildChatThreadKey(pA, pB, msg.itemId || null);
}

function isSameChatPerson(personA, personB) {
  const a = resolveCanonicalParticipant(personA?.name, personA?.email);
  const b = resolveCanonicalParticipant(personB?.name, personB?.email);
  if (a.email && b.email && a.email === b.email) return true;
  const na = normalizeSearchText(a.name || '');
  const nb = normalizeSearchText(b.name || '');
  return Boolean(na && nb && na === nb);
}

function isChatMessageFromMe(msg) {
  const me = getCurrentChatIdentity();
  return isSameChatPerson(me, { name: msg.senderName, email: msg.senderEmail });
}

function isChatMessageForMe(msg) {
  const me = getCurrentChatIdentity();
  return isSameChatPerson(me, { name: msg.recipientName, email: msg.recipientEmail });
}

function canCurrentUserSeeMessage(msg) {
  if (isCurrentUserChatAdmin()) return true;
  return isChatMessageFromMe(msg) || isChatMessageForMe(msg);
}

function getMessagesForActiveThread(active) {
  if (!active) return [];
  const isAdmin = isCurrentUserChatAdmin();
  if (active.isSupervision && !isAdmin) return [];

  const keySet = new Set([active.threadKey, ...(active.allThreadKeys || [])].filter(Boolean));
  const canonicalSet = new Set([active.canonicalKey, ...(active.allCanonicalKeys || [])].filter(Boolean));
  const activeItemId = active.itemId ? String(active.itemId) : '';
  const me = getCurrentChatIdentity();
  const peer = { name: active.memberName, email: active.memberEmail || '' };

  const matched = state.chatMessages.filter((m) => {
    if (!canCurrentUserSeeMessage(m)) return false;
    if (m.threadKey && keySet.has(m.threadKey)) return true;
    const msgItemId = m.itemId ? String(m.itemId) : '';
    if (msgItemId !== activeItemId) return false;
    const msgCanonical = getCanonicalConversationKey(m);
    if (msgCanonical && canonicalSet.has(msgCanonical)) return true;
    if (!active.isSupervision) {
      const sender = { name: m.senderName, email: m.senderEmail };
      const recipient = { name: m.recipientName, email: m.recipientEmail };
      const directMatch =
        (isSameChatPerson(sender, me) && isSameChatPerson(recipient, peer)) ||
        (isSameChatPerson(sender, peer) && isSameChatPerson(recipient, me));
      if (directMatch) return true;
    }
    return false;
  });

  return matched.sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
}

function getUnreadChatCount() {
  return state.chatMessages.filter((m) => !isChatMessageFromMe(m) && isChatMessageForMe(m) && !m.readAt).length;
}

function formatChatTimeShort(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function formatChatListTimestamp(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) return formatChatTimeShort(iso);

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYest =
    d.getFullYear() === yesterday.getFullYear() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getDate() === yesterday.getDate();
  if (isYest) return 'Ayer';

  const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  return `${d.getDate()} ${months[d.getMonth()]}`;
}

function formatChatDateDivider(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) return 'Hoy';

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYest =
    d.getFullYear() === yesterday.getFullYear() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getDate() === yesterday.getDate();
  if (isYest) return 'Ayer';

  const months = [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
  ];
  return `${d.getDate()} de ${months[d.getMonth()]} de ${d.getFullYear()}`;
}

function buildChatThreadsList() {
  const threadMap = new Map();
  const aliasToGroup = new Map();
  const isAdmin = isCurrentUserChatAdmin();

  const visibleMsgs = state.chatMessages
    .filter((msg) => canCurrentUserSeeMessage(msg))
    .sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));

  for (const msg of visibleMsgs) {
    const fromMe = isChatMessageFromMe(msg);
    const forMe = isChatMessageForMe(msg);
    const senderResolved = resolveCanonicalParticipant(msg.senderName, msg.senderEmail);
    const recipientResolved = resolveCanonicalParticipant(msg.recipientName, msg.recipientEmail);
    const peerResolved = fromMe ? recipientResolved : senderResolved;

    const canonicalKey = getCanonicalConversationKey(msg);
    const rawKey = String(msg.threadKey || '').trim();
    const existingGroupKey =
      (rawKey && aliasToGroup.get(`t:${rawKey}`)) ||
      (canonicalKey && aliasToGroup.get(`c:${canonicalKey}`)) ||
      null;
    const groupKey = existingGroupKey || canonicalKey || rawKey;
    if (!groupKey) continue;

    if (rawKey) aliasToGroup.set(`t:${rawKey}`, groupKey);
    if (canonicalKey) aliasToGroup.set(`c:${canonicalKey}`, groupKey);

    if (!threadMap.has(groupKey)) {
      const liveItem = msg.itemId ? state.items.find((i) => i.id === msg.itemId) : null;
      threadMap.set(groupKey, {
        canonicalKey: canonicalKey || groupKey,
        threadKey: rawKey || canonicalKey || groupKey,
        threadKeys: new Set(rawKey ? [rawKey] : []),
        canonicalKeys: new Set(canonicalKey ? [canonicalKey] : []),
        memberName: peerResolved.name || 'Miembro',
        memberEmail: peerResolved.email || '',
        participantA: senderResolved,
        participantB: recipientResolved,
        displayName: peerResolved.name || 'Miembro',
        itemId: msg.itemId || null,
        itemCode: liveItem?.code || msg.itemCode || '',
        itemTitle: liveItem?.title || msg.itemTitle || '',
        messages: [],
        unreadCount: 0,
        lastMessage: null,
        participating: false,
        isSupervision: false,
      });
    }

    const thread = threadMap.get(groupKey);
    thread.messages.push(msg);
    thread.lastMessage = msg;
    if (rawKey) {
      thread.threadKey = rawKey;
      thread.threadKeys.add(rawKey);
    }
    if (canonicalKey) {
      thread.canonicalKeys.add(canonicalKey);
    }
    if (fromMe || forMe) {
      thread.participating = true;
      const currentIsProfile = Boolean(getProfileByNameOrEmail(thread.memberName, thread.memberEmail));
      const nextIsProfile = Boolean(getProfileByNameOrEmail(peerResolved.name, peerResolved.email));
      if (peerResolved.name && peerResolved.name.toLowerCase() !== 'yo' && (!currentIsProfile || nextIsProfile)) {
        thread.memberName = peerResolved.name;
        if (peerResolved.email) thread.memberEmail = peerResolved.email;
      }
    }
    if (!fromMe && forMe && !msg.readAt) {
      thread.unreadCount += 1;
    }
  }

  // Etiquetar hilos supervisados por administrador donde el admin no interviene
  for (const thread of threadMap.values()) {
    if (!thread.participating) {
      thread.isSupervision = true;
      const nameA = thread.participantA?.name || 'Usuario';
      const nameB = thread.participantB?.name || 'Usuario';
      thread.displayName = nameA.toLowerCase() === nameB.toLowerCase() ? nameA : `${nameA} ↔ ${nameB}`;
    } else {
      thread.isSupervision = false;
      thread.displayName = thread.memberName;
    }
  }

  // Asegurar que el hilo actualmente abierto (aunque aún no tenga mensajes) aparezca arriba
  if (state.chatActiveThread && (!state.chatActiveThread.isSupervision || isAdmin)) {
    const active = state.chatActiveThread;
    const matchedGroup =
      (active.threadKey && aliasToGroup.get(`t:${active.threadKey}`)) ||
      (active.canonicalKey && aliasToGroup.get(`c:${active.canonicalKey}`)) ||
      null;
    const activeGroupKey = matchedGroup || active.canonicalKey || active.threadKey;
    if (activeGroupKey && !threadMap.has(activeGroupKey)) {
      const liveItem = active.itemId ? state.items.find((i) => i.id === active.itemId) : null;
      threadMap.set(activeGroupKey, {
        canonicalKey: activeGroupKey,
        threadKey: active.threadKey,
        threadKeys: new Set([active.threadKey].filter(Boolean)),
        canonicalKeys: new Set([activeGroupKey].filter(Boolean)),
        memberName: active.memberName,
        memberEmail: active.memberEmail || '',
        participantA: active.participantA || null,
        participantB: active.participantB || null,
        displayName: active.displayName || active.memberName,
        itemId: active.itemId || null,
        itemCode: liveItem?.code || active.itemCode || '',
        itemTitle: liveItem?.title || active.itemTitle || '',
        messages: [],
        unreadCount: 0,
        lastMessage: null,
        participating: !active.isSupervision,
        isSupervision: Boolean(active.isSupervision),
      });
    }
  }

  const allThreads = [...threadMap.values()];
  // Regla de privacidad: solo los administradores ven todos los chats; el resto solo los suyos
  const threads = isAdmin ? allThreads : allThreads.filter((t) => t.participating);
  threads.sort((a, b) => {
    const ta = a.lastMessage?.createdAt || '9999-12-31T23:59:59Z';
    const tb = b.lastMessage?.createdAt || '9999-12-31T23:59:59Z';
    return tb.localeCompare(ta);
  });
  return threads;
}

async function markActiveThreadRead() {
  if (!state.chatActiveThread || state.chatActiveThread.isSupervision) return;
  const threadMsgs = getMessagesForActiveThread(state.chatActiveThread);
  const unreadIds = threadMsgs
    .filter((m) => !isChatMessageFromMe(m) && isChatMessageForMe(m) && !m.readAt)
    .map((m) => m.id);
  if (unreadIds.length === 0) return;

  const now = new Date().toISOString();
  state.chatMessages = state.chatMessages.map((m) =>
    unreadIds.includes(m.id) ? { ...m, readAt: now } : m
  );
  updateSidebarCounts();

  try {
    await storage.markChatMessagesRead(unreadIds);
  } catch {
    // No interrumpir la lectura si falla el acuse silencioso
  }
}

function openChatConversation({ memberName, memberEmail = '', itemId = null, threadKey = '', canonicalKey = '' } = {}) {
  const me = getCurrentChatIdentity();
  const peer = resolveCanonicalParticipant(memberName, memberEmail);
  const liveItem = itemId ? state.items.find((i) => i.id === itemId) : null;
  const resolvedItemId = liveItem ? liveItem.id : itemId || null;
  const computedCanonical = canonicalKey || buildChatThreadKey(me, peer, resolvedItemId);

  // Reutilizar el hilo existente si ya hay mensajes entre ambos para esa tarea (o directo)
  const existingThread = buildChatThreadsList().find(
    (t) =>
      (threadKey && (t.threadKey === threadKey || t.threadKeys?.has(threadKey))) ||
      (canonicalKey && (t.canonicalKey === canonicalKey || t.canonicalKeys?.has(canonicalKey))) ||
      t.canonicalKey === computedCanonical ||
      t.canonicalKeys?.has(computedCanonical) ||
      (t.participating &&
        String(t.itemId || '') === String(resolvedItemId || '') &&
        isSameChatPerson({ name: t.memberName, email: t.memberEmail }, peer))
  );

  const isSupervision = Boolean(existingThread && existingThread.isSupervision);
  if (isSupervision && !isCurrentUserChatAdmin()) {
    showToast('Solo un administrador puede consultar conversaciones en las que no interviene.', { variant: 'error' });
    return;
  }

  const finalThreadKey = existingThread?.threadKey || threadKey || computedCanonical;
  const finalCanonicalKey = existingThread?.canonicalKey || computedCanonical;
  const allThreadKeys = new Set([finalThreadKey, threadKey, ...(existingThread?.threadKeys || [])].filter(Boolean));
  const allCanonicalKeys = new Set(
    [finalCanonicalKey, canonicalKey, computedCanonical, ...(existingThread?.canonicalKeys || [])].filter(Boolean)
  );

  state.chatActiveThread = {
    threadKey: finalThreadKey,
    canonicalKey: finalCanonicalKey,
    allThreadKeys: [...allThreadKeys],
    allCanonicalKeys: [...allCanonicalKeys],
    memberName: existingThread?.memberName || peer.name,
    memberEmail: existingThread?.memberEmail || peer.email,
    participantA: existingThread?.participantA || null,
    participantB: existingThread?.participantB || null,
    displayName: existingThread?.displayName || peer.name,
    isSupervision,
    itemId: resolvedItemId,
    itemCode: liveItem?.code || existingThread?.itemCode || '',
    itemTitle: liveItem?.title || existingThread?.itemTitle || '',
  };
  state.chatMobileView = 'thread';

  if (state.section !== 'chat') {
    setActiveSection('chat');
  } else {
    renderChatSection();
  }

  markActiveThreadRead();
  if (!isSupervision) {
    setTimeout(() => dom.chatMessageInput?.focus(), 40);
  }
}

function renderChatSidebar() {
  if (!dom.chatThreadList) return;
  const isAdmin = isCurrentUserChatAdmin();
  if (dom.chatAdminModeBadge) {
    dom.chatAdminModeBadge.hidden = !isAdmin;
  }

  const allThreads = buildChatThreadsList();
  const q = normalizeSearchText(state.chatSearch);

  const filtered = allThreads.filter((t) => {
    if (state.chatFilter === 'direct' && t.itemId) return false;
    if (state.chatFilter === 'task' && !t.itemId) return false;
    if (state.chatFilter === 'unread' && t.unreadCount === 0) return false;
    if (q) {
      const hay = normalizeSearchText(
        `${t.displayName || t.memberName} ${t.memberName} ${t.itemCode} ${t.itemTitle} ${t.lastMessage?.body || ''}`
      );
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const activeCanonical = state.chatActiveThread?.canonicalKey || '';
  const activeKey = state.chatActiveThread?.threadKey || '';

  let html = '';
  if (filtered.length > 0) {
    html += filtered
      .map((t) => {
        const shownName = t.displayName || t.memberName;
        const colors = getAvatarColors(t.memberName);
        const isActive =
          (activeCanonical && (t.canonicalKey === activeCanonical || t.canonicalKeys?.has(activeCanonical))) ||
          (activeKey && (t.threadKey === activeKey || t.threadKeys?.has(activeKey)));
        const preview = t.lastMessage
          ? `${isChatMessageFromMe(t.lastMessage) ? 'Tú: ' : t.isSupervision ? `${t.lastMessage.senderName}: ` : ''}${t.lastMessage.body}`
          : t.itemId
            ? `Nuevo chat sobre ${t.itemCode}`
            : 'Sin mensajes aún · escribe el primero';
        const timeStr = t.lastMessage ? formatChatListTimestamp(t.lastMessage.createdAt) : 'Ahora';
        const taskTag = t.itemId
          ? `<span class="chat-thread__task-tag" title="${escapeHtml(`${t.itemCode} · ${t.itemTitle}`)}">📋 ${escapeHtml(t.itemCode || 'Tarea')}</span>`
          : '<span class="chat-thread__direct-tag">Directo</span>';
        const supervisionTag = t.isSupervision
          ? '<span class="chat-thread__supervision-tag" title="Conversación entre otros miembros del equipo">Supervisión</span>'
          : '';
        const unreadPill =
          t.unreadCount > 0
            ? `<span class="chat-unread-badge">${t.unreadCount}</span>`
            : '';

        return `
          <button
            type="button"
            class="chat-thread-item${isActive ? ' is-active' : ''}${t.unreadCount > 0 ? ' has-unread' : ''}"
            data-chat-thread-key="${escapeHtml(t.threadKey)}"
            data-chat-canonical-key="${escapeHtml(t.canonicalKey)}"
            data-chat-member="${escapeHtml(t.memberName)}"
            data-chat-member-email="${escapeHtml(t.memberEmail || '')}"
            data-chat-item-id="${escapeHtml(t.itemId || '')}"
            role="listitem"
          >
            <span class="avatar avatar--sm" style="background:${colors.bg};color:${colors.fg}" aria-hidden="true">${escapeHtml(getInitials(t.memberName))}</span>
            <div class="chat-thread-item__body">
              <div class="chat-thread-item__top">
                <strong class="chat-thread-item__name">${escapeHtml(shownName)}</strong>
                <span class="chat-thread-item__time">${escapeHtml(timeStr)}</span>
              </div>
              <div class="chat-thread-item__tags">${taskTag}${supervisionTag}</div>
              <div class="chat-thread-item__bottom">
                <span class="chat-thread-item__preview">${escapeHtml(preview)}</span>
                ${unreadPill}
              </div>
            </div>
          </button>
        `;
      })
      .join('');
  } else {
    html += `<div class="chat-sidebar-empty">${isAdmin ? 'No hay conversaciones con este filtro.' : 'Aún no tienes conversaciones en este filtro. Elige a un miembro del equipo abajo para iniciar un chat.'}</div>`;
  }

  // Contactos rápidos del equipo para abrir un chat directo en 1 clic
  const me = getCurrentChatIdentity();
  const profiles = getCombinedProfiles().filter((p) => {
    if (isSameChatPerson(me, p)) return false;
    if (q) {
      return normalizeSearchText(`${p.name} ${p.role || ''} ${p.sectionUnit || ''}`).includes(q);
    }
    return true;
  });

  if (state.chatFilter === 'all' || state.chatFilter === 'direct') {
    if (profiles.length > 0) {
      html += `<div class="chat-contacts-divider">Equipo disponible · chat directo</div>`;
      html += profiles
        .map((p) => {
          const colors = getAvatarColors(p.name);
          const roleSub = p.sectionUnit || p.role || 'Equipo';
          return `
            <button
              type="button"
              class="chat-contact-row"
              data-chat-quick-member="${escapeHtml(p.name)}"
              title="Iniciar chat directo con ${escapeHtml(p.name)}"
            >
              <span class="avatar avatar--xs" style="background:${colors.bg};color:${colors.fg}" aria-hidden="true">${escapeHtml(getInitials(p.name))}</span>
              <span class="chat-contact-row__info">
                <strong>${escapeHtml(p.name)}</strong>
                <span>${escapeHtml(roleSub)}</span>
              </span>
              <span class="chat-contact-row__cta">Chat →</span>
            </button>
          `;
        })
        .join('');
    }
  }

  dom.chatThreadList.innerHTML = html;
}

function renderChatWindow() {
  if (!dom.chatEmptyState || !dom.chatActivePane) return;
  let active = state.chatActiveThread;
  const isAdmin = isCurrentUserChatAdmin();

  if (active && active.isSupervision && !isAdmin) {
    state.chatActiveThread = null;
    active = null;
  }

  if (dom.chatAppShell) {
    dom.chatAppShell.classList.toggle('is-mobile-thread', Boolean(active) && state.chatMobileView === 'thread');
  }

  if (!active) {
    dom.chatEmptyState.hidden = false;
    dom.chatActivePane.hidden = true;
    return;
  }

  dom.chatEmptyState.hidden = true;
  dom.chatActivePane.hidden = false;

  const isSupervision = Boolean(active.isSupervision);
  const peerProf = getProfileByNameOrEmail(active.memberName, active.memberEmail);
  const colors = getAvatarColors(active.memberName);
  const peerRole = isSupervision
    ? 'Modo supervisión (administrador · solo lectura)'
    : [peerProf?.role, peerProf?.sectionUnit].filter(Boolean).join(' · ') || 'Miembro del equipo';
  const liveItem = active.itemId ? state.items.find((i) => i.id === active.itemId) : null;

  if (dom.chatQuickReplies) dom.chatQuickReplies.hidden = isSupervision;
  if (dom.chatComposerForm) dom.chatComposerForm.hidden = isSupervision;

  if (dom.chatWindowHeader) {
    const headerTitle = active.displayName || active.memberName;
    const actionsHtml = isSupervision
      ? `
        ${active.participantA?.name ? `<button type="button" class="btn btn--secondary btn--xs" data-chat-switch-direct="${escapeHtml(active.participantA.name)}" title="Abrir tu chat directo con ${escapeHtml(active.participantA.name)}">💬 ${escapeHtml(active.participantA.name.split(' ')[0])}</button>` : ''}
        ${active.participantB?.name && active.participantB.name !== active.participantA?.name ? `<button type="button" class="btn btn--secondary btn--xs" data-chat-switch-direct="${escapeHtml(active.participantB.name)}" title="Abrir tu chat directo con ${escapeHtml(active.participantB.name)}">💬 ${escapeHtml(active.participantB.name.split(' ')[0])}</button>` : ''}
      `
      : `
        ${
          active.itemId
            ? `<button type="button" class="btn btn--secondary btn--xs" data-chat-switch-direct="${escapeHtml(active.memberName)}" title="Cambiar al chat directo general con ${escapeHtml(active.memberName)}">💬 Chat directo</button>`
            : `<button type="button" class="btn btn--emerald-ghost btn--xs" data-chat-link-task="${escapeHtml(active.memberName)}" title="Abrir un chat con ${escapeHtml(active.memberName)} vinculado a una tarea">+ Vincular tarea</button>`
        }
        <button type="button" class="btn btn--ghost btn--xs" data-open-member="${escapeHtml(active.memberName)}" title="Abrir ficha de ${escapeHtml(active.memberName)}">
          Ver ficha
        </button>
      `;

    const deleteThreadBtn = isAdmin
      ? `<button type="button" class="btn btn--danger-ghost btn--xs" data-chat-delete-thread="1" title="Eliminar toda esta conversación (solo administrador)">🗑 Borrar conversación</button>`
      : '';

    dom.chatWindowHeader.innerHTML = `
      <div class="chat-window__peer">
        <button type="button" class="icon-btn chat-back-mobile" data-chat-mobile-back="1" aria-label="Volver a conversaciones">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
        </button>
        <span class="avatar avatar--sm" style="background:${colors.bg};color:${colors.fg}" aria-hidden="true">${escapeHtml(getInitials(active.memberName))}</span>
        <div class="chat-window__peer-info">
          <strong class="chat-window__peer-name">${escapeHtml(headerTitle)}</strong>
          <span class="chat-window__peer-meta">${escapeHtml(peerRole)}</span>
        </div>
      </div>
      <div class="chat-window__actions">
        ${actionsHtml}
        ${deleteThreadBtn}
      </div>
    `;
  }

  if (dom.chatTaskBanner) {
    if (active.itemId) {
      const code = liveItem?.code || active.itemCode || 'TAREA';
      const title = liveItem?.title || active.itemTitle || 'Tarea vinculada';
      const statusMeta = liveItem ? STATUS_CONFIG[liveItem.status] : null;
      dom.chatTaskBanner.hidden = false;
      dom.chatTaskBanner.innerHTML = `
        <div class="chat-task-banner__left">
          <span class="code-chip">${escapeHtml(code)}</span>
          <strong class="chat-task-banner__title">${escapeHtml(title)}</strong>
          ${statusMeta ? `<span class="chat-task-banner__status"><span class="status-dot status-dot--${escapeHtml(liveItem.status)}"></span>${escapeHtml(statusMeta.label)}</span>` : ''}
        </div>
        ${liveItem ? `<button type="button" class="btn btn--secondary btn--xs" data-action="edit" data-id="${escapeHtml(liveItem.id)}">Abrir tarea →</button>` : ''}
      `;
    } else {
      dom.chatTaskBanner.hidden = true;
      dom.chatTaskBanner.innerHTML = '';
    }
  }

  if (dom.chatMessagesContainer) {
    const msgs = getMessagesForActiveThread(active);
    if (msgs.length === 0) {
      const hintText = active.itemId
        ? `Conversación privada con ${active.memberName} sobre ${liveItem?.code || active.itemCode}. Escribe abajo el primer mensaje.`
        : `Chat directo con ${active.memberName} (sin tarea vinculada). Escribe abajo tu primer mensaje.`;
      dom.chatMessagesContainer.innerHTML = `
        <div class="chat-thread-welcome">
          <span>🔒 Mensajes privados guardados en Supabase</span>
          <p>${escapeHtml(hintText)}</p>
        </div>
      `;
    } else {
      let lastDateKey = '';
      const htmlParts = [];
      const firstSenderRef = isSupervision ? { name: msgs[0].senderName, email: msgs[0].senderEmail } : null;

      for (const m of msgs) {
        const dKey = String(m.createdAt || '').slice(0, 10);
        if (dKey && dKey !== lastDateKey) {
          lastDateKey = dKey;
          htmlParts.push(`<div class="chat-date-divider"><span>${escapeHtml(formatChatDateDivider(m.createdAt))}</span></div>`);
        }
        const mine = isChatMessageFromMe(m);
        const alignRight = isSupervision
          ? !isSameChatPerson(firstSenderRef, { name: m.senderName, email: m.senderEmail })
          : mine;
        const timeText = formatChatTimeShort(m.createdAt);
        const tickHtml = mine
          ? `<span class="chat-bubble__ticks${m.readAt ? ' is-read' : ''}" title="${m.readAt ? 'Leído' : 'Enviado'}">${m.readAt ? '✓✓' : '✓'}</span>`
          : '';
        const canDelete = isAdmin;
        const deleteBtn = canDelete
          ? `<button type="button" class="chat-bubble__del" data-chat-delete="${escapeHtml(m.id)}" title="Eliminar mensaje (solo administrador)" aria-label="Eliminar mensaje">×</button>`
          : '';
        const formattedBody = escapeHtml(m.body).replace(/\n/g, '<br>');
        const showSenderHeader = isSupervision || !mine;

        htmlParts.push(`
          <div class="chat-msg-row ${alignRight ? 'is-mine' : 'is-theirs'}">
            <div class="chat-bubble ${alignRight ? 'chat-bubble--mine' : 'chat-bubble--theirs'}">
              ${showSenderHeader ? `<div class="chat-bubble__sender">${escapeHtml(m.senderName)}</div>` : ''}
              <div class="chat-bubble__text">${formattedBody}</div>
              <div class="chat-bubble__meta">
                ${deleteBtn}
                <span class="chat-bubble__time">${escapeHtml(timeText)}</span>
                ${tickHtml}
              </div>
            </div>
          </div>
        `);
      }
      dom.chatMessagesContainer.innerHTML = htmlParts.join('');
      dom.chatMessagesContainer.scrollTop = dom.chatMessagesContainer.scrollHeight;
      requestAnimationFrame(() => {
        if (dom.chatMessagesContainer) {
          dom.chatMessagesContainer.scrollTop = dom.chatMessagesContainer.scrollHeight;
        }
      });
    }
  }
}

function renderChatSection() {
  if (!dom.sectionChat) return;
  if (dom.chatSetupBanner) {
    dom.chatSetupBanner.hidden = !state.chatLoadError;
    if (state.chatLoadError && dom.chatSetupBannerMsg) {
      dom.chatSetupBannerMsg.textContent = state.chatLoadError;
    }
  }
  renderChatSidebar();
  renderChatWindow();
  markActiveThreadRead();
}

async function refreshChatMessages({ silent = false } = {}) {
  try {
    state.chatMessages = await storage.getChatMessages();
    state.chatLoadError = null;
    updateSidebarCounts();
    if (state.section === 'chat') renderChatSection();
    if (!silent) showToast('Chat actualizado');
  } catch (err) {
    state.chatLoadError = err.message || 'No se pudieron cargar los mensajes del chat.';
    if (state.section === 'chat') renderChatSection();
    if (!silent) showToast(state.chatLoadError, { variant: 'error' });
  }
}

let chatPollTimerId = null;
function startChatAutoRefresh() {
  if (chatPollTimerId) clearInterval(chatPollTimerId);
  chatPollTimerId = setInterval(() => {
    if (document.hidden || state.chatLoadError) return;
    if (state.section === 'chat') {
      refreshChatMessages({ silent: true });
    }
  }, 6000);
}

function setupChatRealtime() {
  if (typeof state.chatUnsubscribe === 'function') {
    state.chatUnsubscribe();
    state.chatUnsubscribe = null;
  }
  startChatAutoRefresh();
  state.chatUnsubscribe = storage.subscribeChatMessages(async (payload) => {
    try {
      const prevIds = new Set(state.chatMessages.map((m) => m.id));
      state.chatMessages = await storage.getChatMessages();
      state.chatLoadError = null;
      updateSidebarCounts();

      if (payload?.eventType === 'INSERT' && payload?.new?.id && !prevIds.has(payload.new.id)) {
        const added = state.chatMessages.find((m) => m.id === payload.new.id);
        if (added && !isChatMessageFromMe(added) && isChatMessageForMe(added) && state.section !== 'chat') {
          showToast(`💬 ${added.senderName}: ${added.body.slice(0, 60)}`);
        }
      }

      if (state.section === 'chat') {
        renderChatSection();
      }
    } catch {
      // Silenciar errores transitorios de red en tiempo real
    }
  });
}

async function handleSendChatMessage(textOverride = null) {
  if (!state.chatActiveThread || state.chatActiveThread.isSupervision) return;
  const raw = textOverride !== null ? String(textOverride) : dom.chatMessageInput?.value || '';
  const body = raw.trim();
  if (!body) return;

  const me = getCurrentChatIdentity();
  const active = state.chatActiveThread;
  const peer = resolveCanonicalParticipant(active.memberName, active.memberEmail);
  const liveItem = active.itemId ? state.items.find((i) => i.id === active.itemId) : null;

  if (textOverride === null && dom.chatMessageInput) {
    dom.chatMessageInput.value = '';
    dom.chatMessageInput.style.height = 'auto';
  }

  try {
    const saved = await storage.sendChatMessage({
      threadKey: active.threadKey,
      senderName: me.name,
      senderEmail: me.email,
      recipientName: peer.name || active.memberName,
      recipientEmail: peer.email || active.memberEmail || '',
      itemId: active.itemId || null,
      itemCode: liveItem?.code || active.itemCode || '',
      itemTitle: liveItem?.title || active.itemTitle || '',
      body,
    });
    state.chatLoadError = null;
    if (saved.threadKey) {
      active.allThreadKeys = Array.from(new Set([...(active.allThreadKeys || []), active.threadKey, saved.threadKey]));
    }
    const savedCanonical = getCanonicalConversationKey(saved);
    if (savedCanonical) {
      active.allCanonicalKeys = Array.from(
        new Set([...(active.allCanonicalKeys || []), active.canonicalKey, savedCanonical].filter(Boolean))
      );
    }
    if (!state.chatMessages.some((m) => m.id === saved.id)) {
      state.chatMessages.push(saved);
    }
    updateSidebarCounts();
    renderChatSection();
  } catch (err) {
    if (textOverride === null && dom.chatMessageInput) {
      dom.chatMessageInput.value = body;
    }
    state.chatLoadError = err.message || 'No se pudo enviar el mensaje.';
    renderChatSection();
    showToast(state.chatLoadError, { variant: 'error' });
  }
}

async function handleDeleteChatMessage(msgId) {
  if (!msgId) return;
  if (!isCurrentUserChatAdmin()) {
    showToast('Solo un usuario administrador puede eliminar mensajes del chat.', { variant: 'error' });
    return;
  }
  try {
    await storage.deleteChatMessage(msgId);
    state.chatMessages = state.chatMessages.filter((m) => m.id !== msgId);
    updateSidebarCounts();
    renderChatSection();
    showToast('Mensaje eliminado');
  } catch (err) {
    showToast(err.message || 'No se pudo eliminar el mensaje.', { variant: 'error' });
  }
}

function handleDeleteChatConversation() {
  const active = state.chatActiveThread;
  if (!active) return;
  if (!isCurrentUserChatAdmin()) {
    showToast('Solo un usuario administrador puede eliminar conversaciones del chat.', { variant: 'error' });
    return;
  }
  const msgs = getMessagesForActiveThread(active);
  const titleLabel = active.displayName || active.memberName || 'esta conversación';
  const taskSuffix = active.itemCode ? ` (${active.itemCode})` : '';

  if (msgs.length === 0) {
    state.chatActiveThread = null;
    state.chatMobileView = 'list';
    renderChatSection();
    showToast('Conversación cerrada');
    return;
  }

  openConfirmDialog({
    title: 'Eliminar conversación de chat',
    text: `¿Seguro que deseas borrar definitivamente la conversación con ${titleLabel}${taskSuffix}? Se eliminarán ${msgs.length} ${msgs.length === 1 ? 'mensaje' : 'mensajes'} de Supabase y no se podrán recuperar.`,
    buttonLabel: 'Borrar conversación',
    onConfirm: async () => {
      try {
        const ids = msgs.map((m) => m.id);
        await storage.deleteChatThread(ids);
        const idSet = new Set(ids);
        state.chatMessages = state.chatMessages.filter((m) => !idSet.has(m.id));
        state.chatActiveThread = null;
        state.chatMobileView = 'list';
        updateSidebarCounts();
        renderChatSection();
        showToast('Conversación eliminada');
      } catch (err) {
        showToast(err.message || 'No se pudo eliminar la conversación.', { variant: 'error' });
      }
    },
  });
}

function openNewChatModal({ defaultMember = '', defaultItemId = '' } = {}) {
  if (!dom.newChatModalBackdrop) return;
  const me = getCurrentChatIdentity();
  const profiles = getCombinedProfiles();

  if (dom.newChatMemberSelect) {
    const candidates = profiles.filter((p) => {
      const isMe =
        (me.email && p.email && p.email.toLowerCase() === me.email) ||
        (me.name && p.name.toLowerCase() === me.name.toLowerCase());
      return !isMe;
    });
    const list = candidates.length > 0 ? candidates : profiles;
    dom.newChatMemberSelect.innerHTML = list
      .map((p) => {
        const sub = p.sectionUnit ? ` · ${p.sectionUnit}` : '';
        return `<option value="${escapeHtml(p.name)}">${escapeHtml(p.name)}${escapeHtml(sub)}</option>`;
      })
      .join('');
    if (defaultMember && [...dom.newChatMemberSelect.options].some((o) => o.value === defaultMember)) {
      dom.newChatMemberSelect.value = defaultMember;
    }
  }

  if (dom.newChatTaskSelect) {
    const sortedTasks = [...state.items].sort((a, b) => {
      const aOpen = a.status !== 'resuelto' ? 0 : 1;
      const bOpen = b.status !== 'resuelto' ? 0 : 1;
      if (aOpen !== bOpen) return aOpen - bOpen;
      return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
    });
    dom.newChatTaskSelect.innerHTML = [
      '<option value="">Sin vincular — Chat directo general</option>',
      ...sortedTasks.map((i) => {
        const who = i.assignee ? ` (${i.assignee})` : '';
        return `<option value="${escapeHtml(i.id)}">${escapeHtml(i.code)} · ${escapeHtml(i.title.slice(0, 56))}${escapeHtml(who)}</option>`;
      }),
    ].join('');
    dom.newChatTaskSelect.value = defaultItemId || '';
  }

  dom.newChatModalBackdrop.hidden = false;
  dom.newChatMemberSelect?.focus();
}

function closeNewChatModal() {
  if (dom.newChatModalBackdrop) dom.newChatModalBackdrop.hidden = true;
}

/* ==========================================================================
   INFORMES PDF (Por Usuario y por Sección orgánica)
   ========================================================================== */

function getPdfAvailableSections() {
  const sections = [...ORG_SECTION_ORDER];
  for (const item of state.items) {
    const sec = getAssigneeSectionUnit(item.assignee);
    if (sec && !sections.includes(sec)) sections.push(sec);
  }
  return sections;
}

function getPdfWorkspaceBranding() {
  return {
    workspaceName: state.settings?.workspaceName || 'TEAMFLOW',
    workspaceTagline: state.settings?.workspaceTagline || 'GESTIÓN TRIBUTARIA V2.0',
  };
}

function populatePdfReportTargets(preferredTarget = 'all') {
  if (!dom.pdfReportTargetSelect) return;
  const mode = state.pdfReportMode === 'section' ? 'section' : 'user';
  const profiles = getCombinedProfiles();

  if (mode === 'user') {
    if (dom.pdfReportTargetLabel) dom.pdfReportTargetLabel.textContent = 'Usuario seleccionado';
    if (dom.pdfReportIncludeEmptyLabel) {
      dom.pdfReportIncludeEmptyLabel.textContent = 'Incluir usuarios sin tareas en el informe completo';
    }
    const memberOpts = profiles.map((p) => {
      const count = state.items.filter(
        (i) => String(i.assignee || '').toLowerCase() === String(p.name || '').toLowerCase()
      ).length;
      const secPart = p.sectionUnit ? ` · ${p.sectionUnit}` : '';
      return `<option value="${escapeHtml(p.name)}">${escapeHtml(p.name)}${escapeHtml(secPart)} (${count})</option>`;
    });
    // Incluir posibles asignados que no tengan ficha de perfil
    const knownNames = new Set(profiles.map((p) => String(p.name || '').toLowerCase()));
    const extraAssignees = new Set();
    for (const item of state.items) {
      const a = String(item.assignee || '').trim();
      if (a && !knownNames.has(a.toLowerCase())) extraAssignees.add(a);
    }
    for (const a of [...extraAssignees].sort((x, y) => x.localeCompare(y, 'es'))) {
      const count = state.items.filter((i) => String(i.assignee || '').toLowerCase() === a.toLowerCase()).length;
      memberOpts.push(`<option value="${escapeHtml(a)}">${escapeHtml(a)} (${count})</option>`);
    }

    dom.pdfReportTargetSelect.innerHTML = [
      `<option value="all">Todos los usuarios (informe completo · ${state.items.length} registros)</option>`,
      ...memberOpts,
    ].join('');
  } else {
    if (dom.pdfReportTargetLabel) dom.pdfReportTargetLabel.textContent = 'Sección orgánica seleccionada';
    if (dom.pdfReportIncludeEmptyLabel) {
      dom.pdfReportIncludeEmptyLabel.textContent = 'Incluir secciones sin tareas en el informe completo';
    }
    const sections = getPdfAvailableSections();
    const secOpts = sections.map((sec) => {
      const count = state.items.filter((i) => getAssigneeSectionUnit(i.assignee) === sec).length;
      return `<option value="${escapeHtml(sec)}">${escapeHtml(sec)} (${count})</option>`;
    });
    dom.pdfReportTargetSelect.innerHTML = [
      `<option value="all">Todas las secciones orgánicas (informe completo · ${state.items.length} registros)</option>`,
      ...secOpts,
    ].join('');
  }

  const validValues = new Set([...dom.pdfReportTargetSelect.options].map((o) => o.value));
  dom.pdfReportTargetSelect.value = validValues.has(preferredTarget) ? preferredTarget : 'all';
}

function renderPdfReportSummary() {
  if (!dom.pdfReportSummaryBox || !dom.pdfReportTargetSelect) return;
  const mode = state.pdfReportMode === 'section' ? 'section' : 'user';
  const target = dom.pdfReportTargetSelect.value || 'all';
  const statusFilter = dom.pdfReportStatusFilter?.value || 'all';
  const typeFilter = dom.pdfReportTypeFilter?.value || 'all';

  if (dom.pdfReportIncludeEmptyWrap) {
    dom.pdfReportIncludeEmptyWrap.hidden = target !== 'all';
  }

  const filtered = filterItemsForPdf(state.items, { statusFilter, typeFilter });
  let scoped = filtered;
  if (mode === 'user' && target !== 'all') {
    scoped = filtered.filter((i) => String(i.assignee || '').toLowerCase() === target.toLowerCase());
  } else if (mode === 'section' && target !== 'all') {
    scoped = filtered.filter((i) => getAssigneeSectionUnit(i.assignee) === target);
  }

  const openCount = scoped.filter((i) => i.status !== 'resuelto').length;
  const resolvedCount = scoped.length - openCount;
  const overdueCount = scoped.filter((i) => isOverdue(i)).length;
  const scopeLabel =
    target === 'all'
      ? mode === 'user'
        ? 'Todos los usuarios'
        : 'Todas las secciones orgánicas'
      : target;

  dom.pdfReportSummaryBox.innerHTML = `
    <div class="pdf-preview-stat">
      <span class="pdf-preview-stat__label">Alcance del informe</span>
      <strong class="pdf-preview-stat__val">${escapeHtml(scopeLabel)}</strong>
    </div>
    <div class="pdf-preview-pills">
      <span class="stats-due-chip"><span>Registros</span><strong>${scoped.length}</strong></span>
      <span class="stats-due-chip"><span>Abiertas</span><strong>${openCount}</strong></span>
      <span class="stats-due-chip"><span>Resueltas</span><strong>${resolvedCount}</strong></span>
      <span class="stats-due-chip"><span>Vencidas</span><strong${overdueCount > 0 ? ' style="color:var(--danger)"' : ''}>${overdueCount}</strong></span>
    </div>
  `;
}

function setPdfReportMode(mode, preferredTarget = 'all') {
  state.pdfReportMode = mode === 'section' ? 'section' : 'user';
  if (dom.pdfReportModeSwitch) {
    dom.pdfReportModeSwitch.querySelectorAll('[data-pdf-mode]').forEach((btn) => {
      const active = btn.dataset.pdfMode === state.pdfReportMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }
  populatePdfReportTargets(preferredTarget);
  renderPdfReportSummary();
}

function openPdfReportModal({
  mode = 'user',
  target = 'all',
  statusFilter = 'all',
  typeFilter = 'all',
} = {}) {
  if (!dom.pdfReportModalBackdrop) return;
  if (dom.pdfReportStatusFilter) dom.pdfReportStatusFilter.value = statusFilter;
  if (dom.pdfReportTypeFilter) dom.pdfReportTypeFilter.value = typeFilter;
  setPdfReportMode(mode, target);
  dom.pdfReportModalBackdrop.hidden = false;
  dom.pdfReportTargetSelect?.focus();
}

function closePdfReportModal() {
  if (dom.pdfReportModalBackdrop) dom.pdfReportModalBackdrop.hidden = true;
}

function buildPdfFromModalConfig() {
  const { workspaceName, workspaceTagline } = getPdfWorkspaceBranding();
  const mode = state.pdfReportMode === 'section' ? 'section' : 'user';
  const target = dom.pdfReportTargetSelect?.value || 'all';
  const common = {
    workspaceName,
    workspaceTagline,
    profiles: getCombinedProfiles(),
    items: state.items,
    statusFilter: dom.pdfReportStatusFilter?.value || 'all',
    typeFilter: dom.pdfReportTypeFilter?.value || 'all',
    includeDescriptions: dom.pdfReportIncludeDesc ? dom.pdfReportIncludeDesc.checked : true,
    includeSubtasks: dom.pdfReportIncludeSubtasks ? dom.pdfReportIncludeSubtasks.checked : true,
    includeEmpty: dom.pdfReportIncludeEmpty ? dom.pdfReportIncludeEmpty.checked : false,
    orientation: 'portrait',
  };

  if (mode === 'section') {
    return buildSectionPdfReport({
      ...common,
      sectionTarget: target,
      sectionOrder: [...ORG_SECTION_ORDER],
      getAssigneeSectionUnit,
    });
  }
  return buildUserPdfReport({
    ...common,
    userTarget: target,
  });
}

function handleDownloadPdfFromModal(event) {
  if (event) event.preventDefault();
  try {
    const result = buildPdfFromModalConfig();
    triggerBlobDownload(result.blob, result.filename);
    closePdfReportModal();
    showToast(
      `PDF descargado: ${result.filename} (${result.pageCount} ${result.pageCount === 1 ? 'página' : 'páginas'})`
    );
  } catch (error) {
    showToast(`No se pudo generar el PDF: ${error.message || error}`, { variant: 'error' });
  }
}

function handlePreviewPdfFromModal() {
  try {
    const result = buildPdfFromModalConfig();
    const opened = openPdfPreviewTab(result.blob);
    if (!opened) {
      triggerBlobDownload(result.blob, result.filename);
      showToast('El navegador bloqueó la pestaña emergente; se ha descargado el PDF directamente.');
    } else {
      showToast(`Vista previa PDF abierta (${result.pageCount} ${result.pageCount === 1 ? 'página' : 'páginas'})`);
    }
  } catch (error) {
    showToast(`No se pudo previsualizar el PDF: ${error.message || error}`, { variant: 'error' });
  }
}

function handleQuickMemberPdf(memberName, statusFilter = 'all') {
  if (!memberName) return;
  try {
    const { workspaceName, workspaceTagline } = getPdfWorkspaceBranding();
    const result = buildUserPdfReport({
      workspaceName,
      workspaceTagline,
      userTarget: memberName,
      profiles: getCombinedProfiles(),
      items: state.items,
      statusFilter,
      typeFilter: 'all',
      includeDescriptions: true,
      includeSubtasks: true,
      orientation: 'portrait',
    });
    triggerBlobDownload(result.blob, result.filename);
    showToast(
      `PDF de ${memberName} descargado (${result.itemCount} ${result.itemCount === 1 ? 'registro' : 'registros'})`
    );
  } catch (error) {
    showToast(`No se pudo generar el PDF de ${memberName}: ${error.message || error}`, { variant: 'error' });
  }
}

/* ==========================================================================
   SECCIÓN CONFIGURACIÓN
   ========================================================================== */

function renderSettingsSection() {
  if (!isCurrentUserServiceChief()) {
    if (dom.sectionConfiguracion) dom.sectionConfiguracion.hidden = true;
    return;
  }
  dom.settingsItemsCount.textContent = String(state.items.length);
  dom.settingsProfilesCount.textContent = String(getCombinedProfiles().length);
  if (dom.settingsEntitiesCount) dom.settingsEntitiesCount.textContent = String(state.entities.length);
  if (dom.settingsNotesCount) dom.settingsNotesCount.textContent = String(getVisibleNotes().length);
}

/* ==========================================================================
   Sección Proyectos (Jefe de Servicio y Administradores)
   ========================================================================== */

function createProjectSubId(prefix = 'p') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function getProjectById(projectId) {
  return state.projects.find((p) => p.id === projectId) || null;
}

function getLinkedItemsForProject(project) {
  if (!project) return [];
  const idSet = new Set(Array.isArray(project.linkedItemIds) ? project.linkedItemIds : []);
  return state.items.filter((i) => idSet.has(i.id));
}

function computeProjectProgress(project) {
  const objectives = Array.isArray(project?.objectives) ? project.objectives : [];
  const milestones = Array.isArray(project?.milestones) ? project.milestones : [];
  const linkedItems = getLinkedItemsForProject(project);

  const objDone = objectives.filter((o) => o.done).length;
  const milDone = milestones.filter((m) => m.status === 'completado').length;
  const tasksDone = linkedItems.filter((i) => i.status === 'resuelto').length;

  let pctSum = 0;
  let buckets = 0;
  if (objectives.length > 0) {
    pctSum += (objDone / objectives.length) * 100;
    buckets += 1;
  }
  if (milestones.length > 0) {
    pctSum += (milDone / milestones.length) * 100;
    buckets += 1;
  }
  if (linkedItems.length > 0) {
    pctSum += (tasksDone / linkedItems.length) * 100;
    buckets += 1;
  }

  const pct =
    buckets > 0
      ? Math.round(pctSum / buckets)
      : project?.status === 'completado'
        ? 100
        : 0;

  return {
    pct,
    objTotal: objectives.length,
    objDone,
    milTotal: milestones.length,
    milDone,
    tasksTotal: linkedItems.length,
    tasksDone,
    docsTotal: Array.isArray(project?.documents) ? project.documents.length : 0,
    logTotal: Array.isArray(project?.trackingLog) ? project.trackingLog.length : 0,
  };
}

async function refreshProjects({ silent = false } = {}) {
  if (!canCurrentUserAccessProjects()) {
    state.projects = [];
    state.projectsLoadError = null;
    return;
  }
  try {
    state.projects = await storage.getProjects();
    state.projectsLoadError = null;
  } catch (err) {
    state.projects = [];
    state.projectsLoadError =
      err?.message || 'Ejecuta supabase_projects.sql en el SQL Editor de Supabase para activar Proyectos.';
    if (!silent) {
      showToast(state.projectsLoadError, { variant: 'error' });
    }
  }
  if (state.activeProjectId && !getProjectById(state.activeProjectId)) {
    state.activeProjectId = null;
  }
  renderAll();
}

function getFilteredProjects() {
  const q = normalizeSearchText(state.projectSearch);
  return state.projects.filter((proj) => {
    if (state.projectFilterStatus !== 'all' && proj.status !== state.projectFilterStatus) {
      return false;
    }
    if (state.projectFilterEntityScope === 'with_entity' && !proj.entityCode) {
      return false;
    }
    if (state.projectFilterEntityScope === 'internal' && proj.entityCode) {
      return false;
    }
    if (state.projectFilterLead !== 'all') {
      const leadClean = String(proj.leadName || '').trim().toLowerCase();
      if (leadClean !== state.projectFilterLead.toLowerCase()) return false;
    }
    if (q) {
      const haystack = normalizeSearchText(
        `${proj.code} ${proj.name} ${proj.description} ${proj.leadName} ${proj.entityCode} ${proj.entityName} ${(proj.teamMembers || []).join(' ')}`
      );
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

function syncProjectLeadFilters() {
  if (!dom.projectFilterLead) return;
  const leads = new Set();
  state.projects.forEach((p) => {
    if (p.leadName) leads.add(p.leadName);
  });
  const sorted = Array.from(leads).sort((a, b) => a.localeCompare(b, 'es'));
  const current = state.projectFilterLead || 'all';
  dom.projectFilterLead.innerHTML = [
    '<option value="all">Responsable: Todos</option>',
    ...sorted.map((name) => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`),
  ].join('');
  if (current !== 'all' && sorted.includes(current)) {
    dom.projectFilterLead.value = current;
  } else {
    state.projectFilterLead = 'all';
    dom.projectFilterLead.value = 'all';
  }
}

function renderProjectsSection() {
  if (!dom.sectionProyectos) return;
  if (!canCurrentUserAccessProjects()) {
    dom.sectionProyectos.hidden = true;
    return;
  }

  if (dom.projectsSetupBanner) {
    dom.projectsSetupBanner.hidden = !state.projectsLoadError;
    if (state.projectsLoadError && dom.projectsSetupBannerMsg) {
      dom.projectsSetupBannerMsg.textContent = state.projectsLoadError;
    }
  }

  const activeProject = state.activeProjectId ? getProjectById(state.activeProjectId) : null;
  if (activeProject) {
    if (dom.projectsPortfolioView) dom.projectsPortfolioView.hidden = true;
    if (dom.projectDetailView) dom.projectDetailView.hidden = false;
    renderProjectDetail(activeProject);
  } else {
    state.activeProjectId = null;
    if (dom.projectsPortfolioView) dom.projectsPortfolioView.hidden = false;
    if (dom.projectDetailView) dom.projectDetailView.hidden = true;
    renderProjectsPortfolio();
  }
}

function renderProjectsPortfolio() {
  syncProjectLeadFilters();
  const all = state.projects;
  const today = getTodayIso();

  const withEntity = all.filter((p) => Boolean(p.entityCode)).length;
  const internalCount = all.length - withEntity;
  const activeCount = all.filter((p) => p.status === 'en_curso').length;
  const planCount = all.filter((p) => p.status === 'planificacion').length;
  const completedCount = all.filter((p) => p.status === 'completado').length;
  const completedPct = all.length > 0 ? Math.round((completedCount / all.length) * 100) : 0;

  let totalMilestones = 0;
  let doneMilestones = 0;
  let overdueMilestones = 0;
  all.forEach((p) => {
    (p.milestones || []).forEach((m) => {
      totalMilestones += 1;
      if (m.status === 'completado') {
        doneMilestones += 1;
      } else if (m.dueDate && m.dueDate < today) {
        overdueMilestones += 1;
      }
    });
  });

  if (dom.projMetricTotal) dom.projMetricTotal.textContent = String(all.length);
  if (dom.projMetricTotalMeta) {
    dom.projMetricTotalMeta.textContent = `${withEntity} con entidad · ${internalCount} internos`;
  }
  if (dom.projMetricActive) dom.projMetricActive.textContent = String(activeCount);
  if (dom.projMetricActiveMeta) {
    dom.projMetricActiveMeta.textContent = `${planCount} en planificación`;
  }
  if (dom.projMetricMilestones) {
    dom.projMetricMilestones.textContent = `${doneMilestones}/${totalMilestones}`;
  }
  if (dom.projMetricMilestonesMeta) {
    dom.projMetricMilestonesMeta.textContent =
      overdueMilestones > 0 ? `${overdueMilestones} vencidos` : 'Todos en plazo';
  }
  if (dom.projMetricCompleted) dom.projMetricCompleted.textContent = String(completedCount);
  if (dom.projMetricCompletedMeta) {
    dom.projMetricCompletedMeta.textContent = `${completedPct}% de la cartera`;
  }

  const filtered = getFilteredProjects();
  if (!dom.projectsGrid) return;

  if (filtered.length === 0) {
    dom.projectsGrid.innerHTML = `
      <div class="projects-empty-state" style="grid-column:1 / -1">
        <div class="projects-empty-state__icon" aria-hidden="true">📂</div>
        <h3 class="projects-empty-state__title">${
          all.length === 0
            ? 'Aún no hay proyectos creados'
            : 'Ningún proyecto coincide con los filtros'
        }</h3>
        <p class="projects-empty-state__desc">${
          all.length === 0
            ? 'Crea tu primer proyecto vinculado a una entidad delegante o como iniciativa interna del servicio, con responsables, objetivos, hitos, tareas vinculadas, seguimiento y gestión documental.'
            : 'Ajusta el buscador o limpia los filtros de estado, ámbito o responsable para ver otros proyectos.'
        }</p>
        ${
          all.length === 0
            ? '<button type="button" class="btn btn--primary btn--sm" data-proj-create-empty="1">+ Crear primer proyecto</button>'
            : '<button type="button" class="btn btn--secondary btn--sm" data-proj-clear-filters="1">Limpiar filtros</button>'
        }
      </div>
    `;
    return;
  }

  dom.projectsGrid.innerHTML = filtered
    .map((proj) => {
      const progress = computeProjectProgress(proj);
      const stMeta = PROJECT_STATUS_META[proj.status] || PROJECT_STATUS_META.planificacion;
      const prMeta = PRIORITY_CONFIG[proj.priority] || PRIORITY_CONFIG.media;
      const scopeLabel = proj.entityCode
        ? `🏛 ${proj.entityName || proj.entityCode}`
        : '🏢 Proyecto interno';
      const teamExtra =
        Array.isArray(proj.teamMembers) && proj.teamMembers.length > 0
          ? ` +${proj.teamMembers.length}`
          : '';
      const dateSpan =
        proj.startDate || proj.targetDate
          ? `${proj.startDate || '—'} → ${proj.targetDate || '—'}`
          : 'Sin fechas definidas';

      return `
        <article class="project-card" data-project-open="${escapeHtml(proj.id)}">
          <div class="project-card__top">
            <div class="project-card__code-row">
              <span class="project-code-badge">${escapeHtml(proj.code)}</span>
              <span class="project-status-pill project-status-pill--${escapeHtml(proj.status)}">${escapeHtml(stMeta.label)}</span>
            </div>
            <span class="priority-badge priority-badge--${escapeHtml(proj.priority)}">${escapeHtml(prMeta.label)}</span>
          </div>

          <div>
            <h3 class="project-card__title">${escapeHtml(proj.name)}</h3>
            ${
              proj.description
                ? `<p class="project-card__desc">${escapeHtml(proj.description)}</p>`
                : ''
            }
          </div>

          <div class="project-card__meta-tags">
            <span class="project-scope-tag${proj.entityCode ? ' project-scope-tag--entity' : ''}">${escapeHtml(scopeLabel)}</span>
            <span class="project-scope-tag">📅 ${escapeHtml(dateSpan)}</span>
          </div>

          <div class="project-progress-row">
            <div class="project-progress-row__head">
              <span>Avance global</span>
              <span class="project-progress-row__pct">${progress.pct}%</span>
            </div>
            <div class="project-progress-track">
              <div class="project-progress-fill" style="width:${progress.pct}%"></div>
            </div>
          </div>

          <div class="project-card__stats">
            <div class="project-mini-stat">
              <span class="project-mini-stat__val">${progress.objDone}/${progress.objTotal}</span>
              <span class="project-mini-stat__lbl">Objetivos</span>
            </div>
            <div class="project-mini-stat">
              <span class="project-mini-stat__val">${progress.milDone}/${progress.milTotal}</span>
              <span class="project-mini-stat__lbl">Hitos</span>
            </div>
            <div class="project-mini-stat">
              <span class="project-mini-stat__val">${progress.tasksDone}/${progress.tasksTotal}</span>
              <span class="project-mini-stat__lbl">Tareas</span>
            </div>
            <div class="project-mini-stat">
              <span class="project-mini-stat__val">${progress.docsTotal}</span>
              <span class="project-mini-stat__lbl">Docs</span>
            </div>
          </div>

          <div class="project-card__footer">
            <div class="project-card__lead">
              <span class="avatar avatar--xs">${escapeHtml(getInitials(proj.leadName || 'PR'))}</span>
              <span class="project-card__lead-name" title="${escapeHtml(proj.leadName || 'Sin responsable')}">${escapeHtml(proj.leadName || 'Sin responsable')}${escapeHtml(teamExtra)}</span>
            </div>
            <div class="project-card__actions">
              <button type="button" class="btn btn--ghost btn--xs" data-project-pdf="${escapeHtml(proj.id)}" title="Descargar informe PDF del proyecto">📄 PDF</button>
              <button type="button" class="btn btn--secondary btn--xs" data-project-edit="${escapeHtml(proj.id)}">Editar</button>
              <button type="button" class="btn btn--primary btn--xs" data-project-open-btn="${escapeHtml(proj.id)}">Abrir →</button>
            </div>
          </div>
        </article>
      `;
    })
    .join('');
}

function renderProjectDetail(project) {
  const progress = computeProjectProgress(project);
  const prMeta = PRIORITY_CONFIG[project.priority] || PRIORITY_CONFIG.media;
  const scopeText = project.entityCode
    ? `🏛 ${project.entityName || project.entityCode} (${project.entityCode})`
    : '🏢 Proyecto interno del servicio (sin entidad)';

  if (dom.projectDetailTopActions) {
    dom.projectDetailTopActions.innerHTML = `
      <button type="button" class="btn btn--emerald-ghost btn--sm" data-proj-detail-pdf="1">
        📄 Informe PDF
      </button>
      <button type="button" class="btn btn--secondary btn--sm" data-proj-detail-edit="1">
        ✎ Editar proyecto
      </button>
      <button type="button" class="btn btn--danger-ghost btn--sm" data-proj-detail-delete="1">
        Eliminar
      </button>
    `;
  }

  const teamChipsHtml =
    Array.isArray(project.teamMembers) && project.teamMembers.length > 0
      ? project.teamMembers
          .map((m) => `<span class="project-team-chip">${escapeHtml(m)}</span>`)
          .join('')
      : '<span style="color:var(--text-muted);font-size:0.8rem">Solo responsable principal</span>';

  if (dom.projectDetailHeader) {
    dom.projectDetailHeader.innerHTML = `
      <div class="project-detail-hero">
        <div class="project-detail-hero__top">
          <div class="project-detail-hero__title-wrap">
            <div class="project-card__code-row">
              <span class="project-code-badge">${escapeHtml(project.code)}</span>
              <span class="priority-badge priority-badge--${escapeHtml(project.priority)}">Prioridad ${escapeHtml(prMeta.label)}</span>
              <span class="project-scope-tag${project.entityCode ? ' project-scope-tag--entity' : ''}">${escapeHtml(scopeText)}</span>
            </div>
            <h2 class="project-detail-hero__title">${escapeHtml(project.name)}</h2>
          </div>

          <div class="project-detail-hero__actions">
            <label style="font-size:0.74rem;font-weight:700;color:var(--text-muted)">Estado:</label>
            <select class="select select--sm" id="projectDetailQuickStatus" aria-label="Cambiar estado del proyecto">
              ${PROJECT_STATUSES.map(
                (st) =>
                  `<option value="${st}"${project.status === st ? ' selected' : ''}>${escapeHtml(
                    PROJECT_STATUS_META[st]?.label || st
                  )}</option>`
              ).join('')}
            </select>
          </div>
        </div>

        <div class="project-progress-row">
          <div class="project-progress-row__head">
            <span>Progreso integrado (Objetivos ${progress.objDone}/${progress.objTotal} · Hitos ${progress.milDone}/${progress.milTotal} · Tareas ${progress.tasksDone}/${progress.tasksTotal})</span>
            <span class="project-progress-row__pct">${progress.pct}%</span>
          </div>
          <div class="project-progress-track">
            <div class="project-progress-fill" style="width:${progress.pct}%"></div>
          </div>
        </div>

        <div class="project-detail-meta-strip">
          <div class="project-meta-cell">
            <span class="project-meta-cell__label">Responsable principal</span>
            <span class="project-meta-cell__value">${escapeHtml(project.leadName || 'Sin asignar')}</span>
          </div>
          <div class="project-meta-cell">
            <span class="project-meta-cell__label">Fecha inicio</span>
            <span class="project-meta-cell__value">${escapeHtml(project.startDate || 'Sin definir')}</span>
          </div>
          <div class="project-meta-cell">
            <span class="project-meta-cell__label">Fecha objetivo</span>
            <span class="project-meta-cell__value">${escapeHtml(project.targetDate || 'Sin definir')}</span>
          </div>
          <div class="project-meta-cell">
            <span class="project-meta-cell__label">Equipo colaborador</span>
            <div class="project-team-chips">${teamChipsHtml}</div>
          </div>
        </div>
      </div>
    `;
  }

  if (dom.projTabCountObj) dom.projTabCountObj.textContent = `${progress.objDone}/${progress.objTotal}`;
  if (dom.projTabCountMilestones) {
    dom.projTabCountMilestones.textContent = `${progress.milDone}/${progress.milTotal}`;
  }
  if (dom.projTabCountTasks) dom.projTabCountTasks.textContent = String(progress.tasksTotal);
  if (dom.projTabCountLog) dom.projTabCountLog.textContent = String(progress.logTotal);
  if (dom.projTabCountDocs) dom.projTabCountDocs.textContent = String(progress.docsTotal);

  if (dom.projectDetailTabs) {
    dom.projectDetailTabs.querySelectorAll('[data-project-tab]').forEach((btn) => {
      const active = btn.dataset.projectTab === state.projectDetailTab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });
  }

  if (!dom.projectDetailBody) return;
  if (state.projectDetailTab === 'overview') {
    renderProjectOverviewTab(project);
  } else if (state.projectDetailTab === 'milestones') {
    renderProjectMilestonesTab(project);
  } else if (state.projectDetailTab === 'tasks') {
    renderProjectTasksTab(project);
  } else if (state.projectDetailTab === 'tracking') {
    renderProjectTrackingTab(project);
  } else if (state.projectDetailTab === 'documents') {
    renderProjectDocumentsTab(project);
  }
}

function renderProjectOverviewTab(project) {
  const objectives = Array.isArray(project.objectives) ? project.objectives : [];
  const upcomingMilestones = (project.milestones || [])
    .filter((m) => m.status !== 'completado')
    .sort((a, b) => String(a.dueDate || '9999').localeCompare(String(b.dueDate || '9999')))
    .slice(0, 4);
  const recentLogs = [...(project.trackingLog || [])]
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
    .slice(0, 3);
  const today = getTodayIso();

  dom.projectDetailBody.innerHTML = `
    <div class="project-detail-grid-2">
      <article class="panel-card">
        <header class="panel-card__header">
          <div>
            <h3 class="panel-card__title">Objetivos del proyecto</h3>
            <p class="panel-card__subtitle">Define metas medibles y marca su cumplimiento a medida que avanza el proyecto.</p>
          </div>
        </header>
        <div class="panel-card__body">
          <form class="project-inline-form" id="projectObjectiveForm" autocomplete="off">
            <input type="text" id="projObjTitleInput" class="input" placeholder="Nuevo objetivo (ej. Migrar 100% del padrón de IBI)..." maxlength="200" required />
            <input type="text" id="projObjMetricInput" class="input" placeholder="Indicador / meta opcional (ej. 100%, < 5 días)" maxlength="80" style="max-width:210px" />
            <button type="submit" class="btn btn--primary btn--sm">+ Añadir</button>
          </form>

          <div class="project-list">
            ${
              objectives.length === 0
                ? '<p style="color:var(--text-muted);font-size:0.84rem;margin:6px 0">Todavía no hay objetivos registrados. Añade el primero arriba.</p>'
                : objectives
                    .map(
                      (obj) => `
                  <div class="project-obj-item${obj.done ? ' is-done' : ''}">
                    <input type="checkbox" class="project-obj-item__check" data-proj-obj-toggle="${escapeHtml(obj.id)}"${obj.done ? ' checked' : ''} aria-label="Marcar objetivo completado" />
                    <div class="project-obj-item__body">
                      <span class="project-obj-item__title">${escapeHtml(obj.title)}</span>
                      ${
                        obj.targetMetric
                          ? `<span class="project-obj-item__metric">Meta: ${escapeHtml(obj.targetMetric)}</span>`
                          : ''
                      }
                    </div>
                    <button type="button" class="btn btn--ghost btn--xs" data-proj-obj-delete="${escapeHtml(obj.id)}" title="Eliminar objetivo">✕</button>
                  </div>
                `
                    )
                    .join('')
            }
          </div>
        </div>
      </article>

      <div class="section-stack">
        <article class="panel-card">
          <header class="panel-card__header">
            <h3 class="panel-card__title">Descripción y alcance</h3>
          </header>
          <div class="panel-card__body">
            <p style="margin:0;font-size:0.86rem;line-height:1.55;color:var(--text-secondary);white-space:pre-wrap">${escapeHtml(
              project.description || 'Sin descripción registrada. Pulsa «Editar proyecto» para añadir el alcance.'
            )}</p>
          </div>
        </article>

        <article class="panel-card">
          <header class="panel-card__header">
            <h3 class="panel-card__title">Próximos hitos pendientes</h3>
            <button type="button" class="btn btn--ghost btn--xs" data-proj-jump-tab="milestones">Gestionar →</button>
          </header>
          <div class="panel-card__body">
            ${
              upcomingMilestones.length === 0
                ? '<p style="color:var(--text-muted);font-size:0.82rem;margin:0">Sin hitos pendientes.</p>'
                : `<div class="project-list">${upcomingMilestones
                    .map((m) => {
                      const overdue = m.dueDate && m.dueDate < today;
                      return `
                        <div class="project-milestone-item${overdue ? ' is-overdue' : ''}" style="padding:9px 11px">
                          <div class="project-milestone-item__info">
                            <span class="project-milestone-item__title" style="font-size:0.84rem">${escapeHtml(m.title)}</span>
                            <span class="project-milestone-item__meta">
                              <span>📅 ${escapeHtml(m.dueDate || 'Sin fecha')}</span>
                              ${overdue ? '<span class="cal-overdue-mini">Vencido</span>' : ''}
                            </span>
                          </div>
                        </div>
                      `;
                    })
                    .join('')}</div>`
            }
          </div>
        </article>

        <article class="panel-card">
          <header class="panel-card__header">
            <h3 class="panel-card__title">Últimos apuntes de seguimiento</h3>
            <button type="button" class="btn btn--ghost btn--xs" data-proj-jump-tab="tracking">Ver todo →</button>
          </header>
          <div class="panel-card__body">
            ${
              recentLogs.length === 0
                ? '<p style="color:var(--text-muted);font-size:0.82rem;margin:0">Sin notas de seguimiento todavía.</p>'
                : `<div class="project-list">${recentLogs
                    .map(
                      (l) => `
                  <div class="project-log-entry project-log-entry--${escapeHtml(l.type || 'avance')}" style="padding:8px 11px">
                    <div class="project-log-entry__head">
                      <strong>${escapeHtml(PROJECT_LOG_META[l.type]?.label || 'Avance')} · ${escapeHtml(l.date || '')}</strong>
                      <span>${escapeHtml(l.author || '')}</span>
                    </div>
                    <p class="project-log-entry__note" style="font-size:0.82rem">${escapeHtml(l.note)}</p>
                  </div>
                `
                    )
                    .join('')}</div>`
            }
          </div>
        </article>
      </div>
    </div>
  `;
}

function renderProjectMilestonesTab(project) {
  const milestones = [...(project.milestones || [])].sort((a, b) =>
    String(a.dueDate || '9999').localeCompare(String(b.dueDate || '9999'))
  );
  const today = getTodayIso();

  dom.projectDetailBody.innerHTML = `
    <article class="panel-card">
      <header class="panel-card__header">
        <div>
          <h3 class="panel-card__title">Hitos del proyecto</h3>
          <p class="panel-card__subtitle">Planifica entregables clave, fechas límite y controla su estado de ejecución.</p>
        </div>
      </header>
      <div class="panel-card__body">
        <form class="project-inline-form" id="projectMilestoneForm" autocomplete="off">
          <input type="text" id="projMilTitleInput" class="input" placeholder="Título del hito (ej. Aprobación de pliego técnico)..." maxlength="160" required />
          <input type="date" id="projMilDateInput" class="input" style="max-width:170px" aria-label="Fecha prevista del hito" />
          <input type="text" id="projMilNotesInput" class="input" placeholder="Observaciones (opcional)" maxlength="240" />
          <button type="submit" class="btn btn--primary btn--sm">+ Añadir hito</button>
        </form>

        <div class="project-list">
          ${
            milestones.length === 0
              ? '<p style="color:var(--text-muted);font-size:0.84rem;margin:6px 0">No hay hitos planificados en este proyecto.</p>'
              : milestones
                  .map((m) => {
                    const isDone = m.status === 'completado';
                    const isOverdue = !isDone && m.dueDate && m.dueDate < today;
                    return `
                <div class="project-milestone-item${isDone ? ' is-completed' : ''}${isOverdue ? ' is-overdue' : ''}">
                  <div class="project-milestone-item__info">
                    <span class="project-milestone-item__title">${escapeHtml(m.title)}</span>
                    <div class="project-milestone-item__meta">
                      <span>📅 Fecha prevista: <strong>${escapeHtml(m.dueDate || 'Sin fecha')}</strong></span>
                      ${isOverdue ? '<span class="cal-overdue-mini">Vencido</span>' : ''}
                    </div>
                    ${
                      m.notes
                        ? `<p style="margin:2px 0 0;font-size:0.8rem;color:var(--text-secondary)">${escapeHtml(m.notes)}</p>`
                        : ''
                    }
                  </div>
                  <div class="project-milestone-item__controls">
                    <select class="select select--sm" data-proj-mil-status="${escapeHtml(m.id)}" aria-label="Estado del hito">
                      <option value="pendiente"${m.status === 'pendiente' ? ' selected' : ''}>Pendiente</option>
                      <option value="en_curso"${m.status === 'en_curso' ? ' selected' : ''}>En curso</option>
                      <option value="completado"${m.status === 'completado' ? ' selected' : ''}>Completado</option>
                    </select>
                    <button type="button" class="btn btn--ghost btn--xs" data-proj-mil-delete="${escapeHtml(m.id)}" title="Eliminar hito">✕</button>
                  </div>
                </div>
              `;
                  })
                  .join('')
          }
        </div>
      </div>
    </article>
  `;
}

function renderProjectTasksTab(project) {
  const linkedIds = new Set(Array.isArray(project.linkedItemIds) ? project.linkedItemIds : []);
  const linkedItems = getLinkedItemsForProject(project);
  const availableItems = state.items.filter((i) => !linkedIds.has(i.id));

  dom.projectDetailBody.innerHTML = `
    <article class="panel-card">
      <header class="panel-card__header">
        <div>
          <h3 class="panel-card__title">Tareas, incidencias y subtareas vinculadas</h3>
          <p class="panel-card__subtitle">Vincula tareas existentes del servicio o crea nuevas tareas directamente asociadas a este proyecto.</p>
        </div>
        <button type="button" class="btn btn--primary btn--sm" data-proj-create-task="1">
          + Nueva tarea del proyecto
        </button>
      </header>
      <div class="panel-card__body">
        <form class="project-inline-form" id="projectLinkTaskForm">
          <select id="projLinkTaskSelect" class="select" aria-label="Seleccionar tarea existente para vincular">
            <option value="">Selecciona una tarea o incidencia existente para vincular...</option>
            ${availableItems
              .map((item) => {
                const typeTag = item.type === 'incidencia' ? '[INC]' : '[TAR]';
                return `<option value="${escapeHtml(item.id)}">${escapeHtml(item.code)} ${typeTag} · ${escapeHtml(item.title)} (${escapeHtml(item.assignee || 'Sin asignar')})</option>`;
              })
              .join('')}
          </select>
          <button type="submit" class="btn btn--secondary btn--sm" ${availableItems.length === 0 ? 'disabled' : ''}>
            🔗 Vincular existente
          </button>
        </form>

        <div class="project-list">
          ${
            linkedItems.length === 0
              ? '<p style="color:var(--text-muted);font-size:0.84rem;margin:6px 0">Todavía no hay tareas vinculadas a este proyecto. Vincula una existente o crea una nueva con el botón superior.</p>'
              : linkedItems
                  .map((item) => {
                    const subInfo = getSubtaskSummary(item);
                    const prMeta = PRIORITY_CONFIG[item.priority] || PRIORITY_CONFIG.media;
                    return `
                <div class="project-task-card">
                  <div class="project-task-card__head">
                    <div class="project-task-card__title-block">
                      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                        <span class="project-task-card__code${item.type === 'incidencia' ? ' project-task-card__code--incidencia' : ''}">${escapeHtml(item.code)}</span>
                        <span class="priority-badge priority-badge--${escapeHtml(item.priority)}">${escapeHtml(prMeta.label)}</span>
                        <span style="font-size:0.76rem;color:var(--text-secondary)">👤 ${escapeHtml(item.assignee || 'Sin asignar')}</span>
                        ${item.dueDate ? `<span style="font-size:0.76rem;color:var(--text-secondary)">📅 ${escapeHtml(item.dueDate)}</span>` : ''}
                      </div>
                      <span class="project-task-card__title">${escapeHtml(item.title)}</span>
                    </div>

                    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                      <select class="select select--sm" data-proj-task-status="${escapeHtml(item.id)}" aria-label="Estado de la tarea">
                        ${Object.entries(STATUS_CONFIG)
                          .map(
                            ([k, v]) =>
                              `<option value="${k}"${item.status === k ? ' selected' : ''}>${escapeHtml(v.label)}</option>`
                          )
                          .join('')}
                      </select>
                      <button type="button" class="btn btn--secondary btn--xs" data-proj-task-edit="${escapeHtml(item.id)}">Editar / Subtareas</button>
                      <button type="button" class="btn btn--ghost btn--xs" data-proj-task-unlink="${escapeHtml(item.id)}" title="Desvincular del proyecto (no borra la tarea)">Desvincular</button>
                    </div>
                  </div>

                  ${
                    subInfo.total > 0
                      ? `
                    <div class="project-task-card__subtasks">
                      <span style="font-size:0.72rem;font-weight:700;color:var(--text-muted)">SUBTAREAS (${subInfo.done}/${subInfo.total})</span>
                      ${subInfo.list
                        .map(
                          (sub) => `
                        <label class="project-subtask-row${sub.done ? ' is-done' : ''}">
                          <input type="checkbox" data-proj-subtask-toggle="${escapeHtml(item.id)}::${escapeHtml(sub.id)}"${sub.done ? ' checked' : ''} />
                          <span>${escapeHtml(sub.title)}${sub.dueDate ? ` · (${escapeHtml(sub.dueDate)})` : ''}</span>
                        </label>
                      `
                        )
                        .join('')}
                    </div>
                  `
                      : ''
                  }
                </div>
              `;
                  })
                  .join('')
          }
        </div>
      </div>
    </article>
  `;
}

function renderProjectTrackingTab(project) {
  const logs = [...(project.trackingLog || [])].sort((a, b) =>
    String(b.date || '').localeCompare(String(a.date || ''))
  );
  const today = getTodayIso();

  dom.projectDetailBody.innerHTML = `
    <article class="panel-card">
      <header class="panel-card__header">
        <div>
          <h3 class="panel-card__title">Bitácora de seguimiento del proyecto</h3>
          <p class="panel-card__subtitle">Registra avances, decisiones clave, actas de reunión y riesgos o bloqueos cronológicamente.</p>
        </div>
      </header>
      <div class="panel-card__body">
        <form class="project-inline-form" id="projectLogForm" autocomplete="off" style="flex-direction:column;align-items:stretch">
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <select id="projLogTypeInput" class="select" style="max-width:190px" aria-label="Tipo de seguimiento">
              ${PROJECT_LOG_TYPES.map(
                (t) => `<option value="${t}">${escapeHtml(PROJECT_LOG_META[t]?.label || t)}</option>`
              ).join('')}
            </select>
            <input type="date" id="projLogDateInput" class="input" value="${escapeHtml(today)}" style="max-width:170px" aria-label="Fecha del apunte" />
            <button type="submit" class="btn btn--primary btn--sm" style="margin-left:auto">+ Registrar apunte</button>
          </div>
          <textarea id="projLogNoteInput" class="textarea" rows="2" placeholder="Describe el avance, acuerdo tomado en reunión o riesgo detectado..." maxlength="1500" required></textarea>
        </form>

        <div class="project-list">
          ${
            logs.length === 0
              ? '<p style="color:var(--text-muted);font-size:0.84rem;margin:6px 0">Aún no hay apuntes en el seguimiento de este proyecto.</p>'
              : logs
                  .map(
                    (entry) => `
                <div class="project-log-entry project-log-entry--${escapeHtml(entry.type || 'avance')}">
                  <div class="project-log-entry__head">
                    <span>
                      <strong>${escapeHtml(PROJECT_LOG_META[entry.type]?.label || 'Avance')}</strong>
                      · 📅 ${escapeHtml(entry.date || '')}
                      ${entry.author ? ` · 👤 ${escapeHtml(entry.author)}` : ''}
                    </span>
                    <button type="button" class="btn btn--ghost btn--xs" data-proj-log-delete="${escapeHtml(entry.id)}" title="Eliminar apunte">✕</button>
                  </div>
                  <p class="project-log-entry__note">${escapeHtml(entry.note)}</p>
                </div>
              `
                  )
                  .join('')
          }
        </div>
      </div>
    </article>
  `;
}

function renderProjectDocumentsTab(project) {
  const docs = Array.isArray(project.documents) ? project.documents : [];

  dom.projectDetailBody.innerHTML = `
    <article class="panel-card">
      <header class="panel-card__header">
        <div>
          <h3 class="panel-card__title">Gestión documental del proyecto</h3>
          <p class="panel-card__subtitle">Sube pliegos, actas, informes o documentación técnica (máx. 20 MB por archivo, almacenado en Supabase Storage).</p>
        </div>
      </header>
      <div class="panel-card__body">
        <form class="project-inline-form" id="projectDocUploadForm">
          <select id="projDocCategorySelect" class="select" style="max-width:190px" aria-label="Categoría del documento">
            ${PROJECT_DOC_CATEGORIES.map(
              (c) => `<option value="${c}">${escapeHtml(PROJECT_DOC_CATEGORY_META[c]?.label || c)}</option>`
            ).join('')}
          </select>
          <div class="project-file-picker">
            <input type="file" id="projDocFileInput" class="project-file-picker__input" multiple aria-label="Seleccionar archivos del proyecto" />
            <label for="projDocFileInput" class="btn btn--primary btn--sm project-file-picker__btn">
              📎 Elegir documentos
            </label>
            <span class="project-file-picker__status" id="projDocFileLabel">Ningún archivo seleccionado</span>
          </div>
          <button type="submit" id="btnUploadProjectDoc" class="btn btn--primary btn--sm">↑ Subir documento</button>
        </form>

        <div class="project-list">
          ${
            docs.length === 0
              ? '<p style="color:var(--text-muted);font-size:0.84rem;margin:6px 0">No hay documentos adjuntos en este proyecto todavía.</p>'
              : docs
                  .map((doc) => {
                    const ext = String(doc.extension || 'file').toLowerCase();
                    const variant = getFileBadgeVariant(ext);
                    const catLabel = PROJECT_DOC_CATEGORY_META[doc.category]?.label || 'General';
                    const dateStr = String(doc.uploadedAt || '').slice(0, 10);
                    return `
                <div class="project-doc-row">
                  <div class="project-doc-row__info">
                    <span class="file-ext-badge file-ext-badge--${escapeHtml(variant)}">${escapeHtml(ext.toUpperCase())}</span>
                    <div style="min-width:0">
                      <div class="project-doc-row__name">${escapeHtml(doc.name)}</div>
                      <div class="project-doc-row__meta">
                        <span class="project-scope-tag" style="padding:1px 6px;font-size:0.68rem">${escapeHtml(catLabel)}</span>
                        · ${escapeHtml(formatFileSize(doc.size || 0))}
                        ${dateStr ? ` · ${escapeHtml(dateStr)}` : ''}
                        ${doc.uploadedBy ? ` · ${escapeHtml(doc.uploadedBy)}` : ''}
                      </div>
                    </div>
                  </div>
                  <div class="project-doc-row__actions">
                    <button type="button" class="btn btn--secondary btn--xs" data-proj-doc-preview="${escapeHtml(doc.id)}">👁 Ver</button>
                    <button type="button" class="btn btn--ghost btn--xs" data-proj-doc-download="${escapeHtml(doc.id)}">↓ Descargar</button>
                    <button type="button" class="btn btn--danger-ghost btn--xs" data-proj-doc-delete="${escapeHtml(doc.id)}">Eliminar</button>
                  </div>
                </div>
              `;
                  })
                  .join('')
          }
        </div>
      </div>
    </article>
  `;
}

async function persistProjectUpdate(project, patch, successMsg = '') {
  if (!canCurrentUserAccessProjects() || !project) return null;
  try {
    const saved = await storage.saveProject({ ...project, ...patch, id: project.id });
    state.projects = state.projects.map((p) => (p.id === saved.id ? saved : p));
    renderAll();
    if (successMsg) showToast(successMsg);
    return saved;
  } catch (err) {
    showToast(err?.message || 'No se pudo guardar el proyecto.', { variant: 'error' });
    return null;
  }
}

async function handleProjectDocUpload(project, files, category) {
  if (!project || !files || files.length === 0) {
    showToast('Selecciona al menos un archivo para subir.', { variant: 'error' });
    return;
  }
  const uploader = getCurrentChatIdentity()?.name || getLoggedInEmailClean() || 'Usuario';
  const newDocs = [...(project.documents || [])];
  let uploadedCount = 0;
  const rejected = [];

  for (const file of Array.from(files)) {
    if (file.size > MAX_ATTACHMENT_BYTES) {
      rejected.push(file.name);
      continue;
    }
    const dotIdx = file.name.lastIndexOf('.');
    const ext =
      dotIdx > 0 && dotIdx < file.name.length - 1
        ? file.name.slice(dotIdx + 1).toLowerCase().slice(0, 12)
        : '';
    const docId = createProjectSubId('pdoc');
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 80);
    const storageKey = `projects/${project.id}/${docId}-${safeName}`;
    try {
      await storage.saveAttachmentBlob(storageKey, file);
      newDocs.unshift({
        id: docId,
        name: file.name,
        category: PROJECT_DOC_CATEGORIES.includes(category) ? category : 'otro',
        mimeType: file.type || 'application/octet-stream',
        size: file.size || 0,
        extension: ext,
        storageKey,
        uploadedAt: new Date().toISOString(),
        uploadedBy: uploader,
      });
      uploadedCount += 1;
    } catch (uploadErr) {
      showToast(`Error subiendo ${file.name}: ${uploadErr.message}`, { variant: 'error' });
    }
  }

  if (rejected.length > 0) {
    showToast(`Superan el límite de 20 MB: ${rejected.join(', ')}`, { variant: 'error' });
  }
  if (uploadedCount > 0) {
    await persistProjectUpdate(
      project,
      { documents: newDocs },
      uploadedCount === 1 ? 'Documento subido al proyecto' : `${uploadedCount} documentos subidos al proyecto`
    );
  }
}

function exportSingleProjectPdf(projectId) {
  const project = getProjectById(projectId);
  if (!project) return;
  try {
    const result = buildProjectPdfReport({
      workspaceName: state.settings.workspaceName || 'TeamFlow',
      workspaceTagline: state.settings.workspaceTagline || '',
      project,
      items: state.items,
      orientation: 'portrait',
    });
    triggerBlobDownload(result.blob, result.filename);
    showToast(`Informe PDF de ${project.code} descargado (${result.pageCount} pág.)`);
  } catch (err) {
    showToast(err?.message || 'No se pudo generar el informe PDF del proyecto.', { variant: 'error' });
  }
}

function exportPortfolioProjectsPdf() {
  const list = getFilteredProjects();
  if (list.length === 0) {
    showToast('No hay proyectos visibles para incluir en el informe PDF.', { variant: 'error' });
    return;
  }
  try {
    const result = buildProjectsPortfolioPdfReport({
      workspaceName: state.settings.workspaceName || 'TeamFlow',
      workspaceTagline: state.settings.workspaceTagline || '',
      projects: list,
      items: state.items,
      orientation: 'portrait',
    });
    triggerBlobDownload(result.blob, result.filename);
    showToast(`Informe PDF de cartera descargado (${list.length} proyectos)`);
  } catch (err) {
    showToast(err?.message || 'No se pudo generar el informe PDF de cartera.', { variant: 'error' });
  }
}

function setProjectModalEntity(entityCode, fallbackName = '') {
  const cleanCode = String(entityCode || '').trim();
  if (!cleanCode) {
    if (dom.projectEntityCode) dom.projectEntityCode.value = '';
    if (dom.projectEntitySearch) dom.projectEntitySearch.value = '';
    if (dom.projectEntityHint) {
      dom.projectEntityHint.textContent = 'Proyecto interno del servicio (sin entidad vinculada).';
    }
    if (dom.btnClearProjectEntity) dom.btnClearProjectEntity.hidden = true;
    return;
  }
  const ent = getEntityByCode(cleanCode);
  const code = ent?.code || cleanCode;
  const name = ent?.name || fallbackName || cleanCode;
  if (dom.projectEntityCode) dom.projectEntityCode.value = code;
  if (dom.projectEntitySearch) dom.projectEntitySearch.value = `${code} · ${name}`;
  if (dom.projectEntityHint) dom.projectEntityHint.textContent = `Vinculado a la entidad ${code} · ${name}.`;
  if (dom.btnClearProjectEntity) dom.btnClearProjectEntity.hidden = false;
}

function closeProjectEntityDropdown() {
  if (dom.projectEntityDropdown) dom.projectEntityDropdown.hidden = true;
}

function renderProjectEntityDropdown(query = '') {
  if (!dom.projectEntityDropdown) return;
  const q = normalizeSearchText(query);
  const currentCode = dom.projectEntityCode?.value.trim() || '';
  const activeEntities = state.entities.filter((e) => e.active !== false);
  const matches = q
    ? activeEntities.filter((e) => normalizeSearchText(`${e.code} ${e.name}`).includes(q))
    : activeEntities;
  const sliced = matches.slice(0, 35);

  if (sliced.length === 0) {
    dom.projectEntityDropdown.innerHTML =
      '<div class="entity-combobox__empty">Sin coincidencias en el catálogo de entidades.</div>';
  } else {
    dom.projectEntityDropdown.innerHTML = sliced
      .map(
        (ent) => `
          <button type="button" class="entity-combobox__option${ent.code === currentCode ? ' is-selected' : ''}" data-proj-entity-opt="${escapeHtml(ent.code)}" role="option">
            <span class="entity-combobox__option-main">
              <span class="entity-code-chip">${escapeHtml(ent.code)}</span>
              <span class="entity-combobox__option-name">${escapeHtml(ent.name)}</span>
            </span>
          </button>
        `
      )
      .join('');
  }
  dom.projectEntityDropdown.hidden = false;
}

function populateProjectModalPeople(selectedLead = '', selectedTeam = []) {
  const profiles = getCombinedProfiles().filter((p) => p.active !== false);
  const names = Array.from(new Set(profiles.map((p) => p.name).filter(Boolean))).sort((a, b) =>
    a.localeCompare(b, 'es')
  );
  if (selectedLead && !names.includes(selectedLead)) names.unshift(selectedLead);

  if (dom.projectLead) {
    dom.projectLead.innerHTML = [
      '<option value="">Sin responsable principal</option>',
      ...names.map(
        (name) =>
          `<option value="${escapeHtml(name)}"${name === selectedLead ? ' selected' : ''}>${escapeHtml(name)}</option>`
      ),
    ].join('');
  }

  if (dom.projectTeamMembersGrid) {
    const selectedSet = new Set(Array.isArray(selectedTeam) ? selectedTeam : []);
    dom.projectTeamMembersGrid.innerHTML =
      names.length === 0
        ? '<span style="font-size:0.8rem;color:var(--text-muted)">No hay perfiles de equipo disponibles.</span>'
        : names
            .map(
              (name) => `
          <label class="project-team-option">
            <input type="checkbox" name="projectTeamMember" value="${escapeHtml(name)}"${selectedSet.has(name) ? ' checked' : ''} />
            <span>${escapeHtml(name)}</span>
          </label>
        `
            )
            .join('');
  }
}

function openCreateProjectModal() {
  if (!canCurrentUserAccessProjects()) {
    showToast('Solo el Jefe de Servicio y los administradores pueden crear proyectos.', { variant: 'error' });
    return;
  }
  state.editingProjectId = null;
  if (dom.projectForm) dom.projectForm.reset();
  if (dom.projectId) dom.projectId.value = '';
  if (dom.projectNameError) dom.projectNameError.hidden = true;
  if (dom.projectStatus) dom.projectStatus.value = 'planificacion';
  if (dom.projectPriority) dom.projectPriority.value = 'media';
  if (dom.projectStartDate) dom.projectStartDate.value = getTodayIso();
  if (dom.projectTargetDate) dom.projectTargetDate.value = '';
  const defaultLead = resolveLoggedInMemberName() || '';
  populateProjectModalPeople(defaultLead, []);
  setProjectModalEntity('', '');
  closeProjectEntityDropdown();

  if (dom.projectModalTitle) dom.projectModalTitle.textContent = 'Nuevo proyecto';
  if (dom.projectModalSubtitle) {
    dom.projectModalSubtitle.textContent =
      'Define responsable, equipo colaborador, alcance (entidad o interno) y fechas clave.';
  }
  if (dom.btnSubmitProject) dom.btnSubmitProject.textContent = 'Crear proyecto';
  if (dom.btnDeleteProjectModal) dom.btnDeleteProjectModal.hidden = true;
  if (dom.projectModalBackdrop) dom.projectModalBackdrop.hidden = false;
  dom.projectName?.focus();
}

function openEditProjectModal(projectId) {
  if (!canCurrentUserAccessProjects()) return;
  const project = getProjectById(projectId);
  if (!project) return;
  state.editingProjectId = project.id;
  if (dom.projectId) dom.projectId.value = project.id;
  if (dom.projectNameError) dom.projectNameError.hidden = true;
  if (dom.projectName) dom.projectName.value = project.name || '';
  if (dom.projectStatus) dom.projectStatus.value = project.status || 'planificacion';
  if (dom.projectPriority) dom.projectPriority.value = project.priority || 'media';
  if (dom.projectStartDate) dom.projectStartDate.value = project.startDate || '';
  if (dom.projectTargetDate) dom.projectTargetDate.value = project.targetDate || '';
  if (dom.projectDescription) dom.projectDescription.value = project.description || '';
  populateProjectModalPeople(project.leadName || '', project.teamMembers || []);
  setProjectModalEntity(project.entityCode || '', project.entityName || '');
  closeProjectEntityDropdown();

  if (dom.projectModalTitle) dom.projectModalTitle.textContent = `Editar ${project.code}`;
  if (dom.projectModalSubtitle) {
    dom.projectModalSubtitle.textContent = 'Actualiza los datos generales del proyecto.';
  }
  if (dom.btnSubmitProject) dom.btnSubmitProject.textContent = 'Guardar cambios';
  if (dom.btnDeleteProjectModal) dom.btnDeleteProjectModal.hidden = false;
  if (dom.projectModalBackdrop) dom.projectModalBackdrop.hidden = false;
  dom.projectName?.focus();
}

function closeProjectModal() {
  closeProjectEntityDropdown();
  state.editingProjectId = null;
  if (dom.projectModalBackdrop) dom.projectModalBackdrop.hidden = true;
}

async function handleSaveProjectForm(event) {
  event.preventDefault();
  if (!canCurrentUserAccessProjects()) return;
  if (dom.projectNameError) dom.projectNameError.hidden = true;

  const name = String(dom.projectName?.value || '').trim();
  if (!name) {
    if (dom.projectNameError) {
      dom.projectNameError.textContent = 'Introduce un nombre descriptivo para el proyecto.';
      dom.projectNameError.hidden = false;
    }
    dom.projectName?.focus();
    return;
  }

  const entityCode = String(dom.projectEntityCode?.value || '').trim();
  const ent = entityCode ? getEntityByCode(entityCode) : null;
  const entityName = entityCode ? ent?.name || entityCode : '';
  const leadName = String(dom.projectLead?.value || '').trim();
  const teamMembers = Array.from(
    dom.projectTeamMembersGrid?.querySelectorAll('input[name="projectTeamMember"]:checked') || []
  )
    .map((el) => el.value)
    .filter((n) => n && n !== leadName);

  const existing = state.editingProjectId ? getProjectById(state.editingProjectId) : null;
  const payload = {
    ...(existing || {}),
    name,
    status: dom.projectStatus?.value || 'planificacion',
    priority: dom.projectPriority?.value || 'media',
    leadName,
    teamMembers,
    entityCode,
    entityName,
    startDate: dom.projectStartDate?.value.trim() || '',
    targetDate: dom.projectTargetDate?.value.trim() || '',
    description: dom.projectDescription?.value.trim() || '',
  };

  if (dom.btnSubmitProject) dom.btnSubmitProject.disabled = true;
  try {
    const saved = await storage.saveProject(payload);
    if (existing) {
      state.projects = state.projects.map((p) => (p.id === saved.id ? saved : p));
      showToast(`${saved.code} actualizado correctamente`);
    } else {
      state.projects = [saved, ...state.projects];
      state.activeProjectId = saved.id;
      state.projectDetailTab = 'overview';
      showToast(`Proyecto ${saved.code} creado correctamente`);
    }
    closeProjectModal();
    renderAll();
  } catch (err) {
    showToast(err?.message || 'Error al guardar el proyecto.', { variant: 'error' });
  } finally {
    if (dom.btnSubmitProject) dom.btnSubmitProject.disabled = false;
  }
}

function confirmDeleteProject(projectId) {
  const project = getProjectById(projectId);
  if (!project) return;
  openConfirmDialog({
    title: 'Eliminar proyecto',
    text: `¿Seguro que deseas eliminar ${project.code} ("${project.name}") y sus documentos adjuntos? Las tareas del servicio vinculadas NO se borrarán.`,
    buttonLabel: 'Eliminar proyecto',
    onConfirm: async () => {
      await storage.deleteProject(project.id);
      state.projects = state.projects.filter((p) => p.id !== project.id);
      if (state.activeProjectId === project.id) state.activeProjectId = null;
      closeProjectModal();
      renderAll();
      showToast(`Proyecto ${project.code} eliminado`);
    },
  });
}

/* ==========================================================================
   Renderizado Global
   ========================================================================== */

function renderAll() {
  updateSidebarCounts();
  updateSettingsNavVisibility();

  if (state.section === 'resumen') {
    renderResumenSection();
  } else if (['tablero', 'tareas', 'incidencias'].includes(state.section)) {
    syncBoardAssigneeFilterUi();
    const scoped = getScopedBoardItems();
    const itemsBeforeStatus = getBoardItemsWithoutStatusFilter();
    const filtered =
      state.filters.status && state.filters.status !== 'all'
        ? itemsBeforeStatus.filter((item) => item.status === state.filters.status)
        : itemsBeforeStatus;
    renderMetrics();
    renderStatusFilterBar(itemsBeforeStatus);
    dom.btnClearFilters.hidden = !hasActiveBoardFilters();
    dom.resultsCounter.textContent = `Mostrando ${filtered.length} de ${scoped.length}`;

    if (state.view === 'kanban') {
      dom.kanbanBoard.hidden = false;
      dom.listView.hidden = true;
      renderKanban(filtered);
    } else {
      dom.kanbanBoard.hidden = true;
      dom.listView.hidden = false;
      renderListView(filtered);
    }
  } else if (state.section === 'notas') {
    renderNotesSection();
  } else if (state.section === 'calendario') {
    renderCalendarSection();
  } else if (state.section === 'estadisticas') {
    renderEstadisticasSection();
  } else if (state.section === 'proyectos') {
    renderProjectsSection();
  } else if (state.section === 'chat') {
    renderChatSection();
  } else if (state.section === 'equipo') {
    renderTeamSheets();
  } else if (state.section === 'colaboradores') {
    renderCollaboratorsSection();
  } else if (state.section === 'entidades') {
    renderEntitiesSection();
  } else if (state.section === 'configuracion') {
    renderSettingsSection();
  }

  // Si la ficha modal detallada de un miembro está abierta, mantenerla sincronizada
  if (!dom.memberDetailBackdrop.hidden && state.memberDetailName) {
    renderMemberDetailModalContent(state.memberDetailName);
  }
}

/* ==========================================================================
   Operaciones Asíncronas (storage.js)
   ========================================================================== */

async function loadInitialData() {
  try {
    const [items, profiles, entities, settings] = await Promise.all([
      storage.getAll(),
      storage.getTeamProfiles(),
      storage.getEntities(),
      storage.getSettings(),
    ]);
    state.items = items;
    state.profiles = profiles;
    state.entities = entities;
    state.settings = settings;
    state.view = settings.defaultView || 'kanban';
    updateViewSwitchButtons();
    applySettingsToUi();
    syncAssigneeSelects();
    syncEntityFilterSelect();

    try {
      state.notes = await storage.getNotes();
    } catch (notesErr) {
      state.notes = [];
      showToast(`Error cargando notas: ${notesErr.message}`, { variant: 'error' });
    }

    try {
      state.chatMessages = await storage.getChatMessages();
      state.chatLoadError = null;
      setupChatRealtime();
    } catch (chatErr) {
      state.chatMessages = [];
      state.chatLoadError = chatErr.message || 'Ejecuta supabase_chat.sql en Supabase para activar el chat.';
    }

    if (canCurrentUserAccessProjects()) {
      try {
        state.projects = await storage.getProjects();
        state.projectsLoadError = null;
      } catch (projErr) {
        state.projects = [];
        state.projectsLoadError =
          projErr.message || 'Ejecuta supabase_projects.sql en Supabase para activar Proyectos.';
      }
    } else {
      state.projects = [];
      state.projectsLoadError = null;
    }

    renderAll();
  } catch (error) {
    showToast(`Error cargando datos: ${error.message}`, { variant: 'error' });
  }
}

async function handleStatusChange(itemId, newStatus) {
  const existing = state.items.find((i) => i.id === itemId);
  if (!existing || existing.status === newStatus) return;

  try {
    const updated = await storage.update(itemId, { status: newStatus });
    state.items = state.items.map((item) => (item.id === itemId ? updated : item));
    renderAll();
    showToast(`${updated.code} movido a ${STATUS_CONFIG[newStatus].label}`);
  } catch (error) {
    showToast(error.message || 'No se pudo actualizar el estado.', { variant: 'error' });
    renderAll();
  }
}

function isSubtaskOverdue(sub) {
  return Boolean(sub.dueDate) && sub.status !== 'resuelto' && sub.dueDate < getTodayIso();
}

async function handleAddSubtask(itemId, subtaskData) {
  const cleanTitle = String(subtaskData?.title ?? '').trim();
  if (!cleanTitle) return;
  try {
    const updated = await storage.addSubtask(itemId, {
      title: cleanTitle,
      comment: String(subtaskData?.comment ?? '').trim(),
      status: subtaskData?.status || 'pendiente',
      dueDate: String(subtaskData?.dueDate ?? '').trim(),
    });
    state.items = state.items.map((item) => (item.id === itemId ? updated : item));
    renderAll();
    showToast(`Subtarea añadida a ${updated.code}`);
  } catch (error) {
    showToast(error.message || 'No se pudo añadir la subtarea.', { variant: 'error' });
  }
}

async function handleUpdateSubtask(itemId, subtaskId, patch, { silent = false } = {}) {
  try {
    const updated = await storage.updateSubtask(itemId, subtaskId, patch);
    state.items = state.items.map((item) => (item.id === itemId ? updated : item));
    renderAll();
    if (!silent) showToast(`Subtarea actualizada en ${updated.code}`);
  } catch (error) {
    showToast(error.message || 'No se pudo actualizar la subtarea.', { variant: 'error' });
  }
}

async function handleToggleSubtask(itemId, subtaskId) {
  try {
    const updated = await storage.toggleSubtask(itemId, subtaskId);
    state.items = state.items.map((item) => (item.id === itemId ? updated : item));
    renderAll();
  } catch (error) {
    showToast(error.message || 'No se pudo actualizar la subtarea.', { variant: 'error' });
  }
}

async function handleDeleteSubtask(itemId, subtaskId) {
  try {
    const updated = await storage.deleteSubtask(itemId, subtaskId);
    state.items = state.items.map((item) => (item.id === itemId ? updated : item));
    renderAll();
    showToast(`Subtarea eliminada de ${updated.code}`);
  } catch (error) {
    showToast(error.message || 'No se pudo eliminar la subtarea.', { variant: 'error' });
  }
}

async function handleSaveItemForm(event) {
  event.preventDefault();
  dom.itemTitleError.hidden = true;
  dom.itemAssigneeError.hidden = true;

  // Si el usuario escribió una subtarea pendiente en el compositor sin pulsar Añadir, incluirla automáticamente
  const pendingDraftSub = dom.modalSubtaskInput.value.trim();
  if (pendingDraftSub) {
    const stVal = dom.modalSubtaskStatus.value || 'pendiente';
    state.draftSubtasks.push({
      id: `sub-draft-${Date.now()}`,
      title: pendingDraftSub,
      comment: dom.modalSubtaskComment.value.trim(),
      status: stVal,
      dueDate: dom.modalSubtaskDueDate.value.trim(),
      done: stVal === 'resuelto',
    });
    dom.modalSubtaskInput.value = '';
    dom.modalSubtaskComment.value = '';
    dom.modalSubtaskStatus.value = 'pendiente';
    dom.modalSubtaskDueDate.value = '';
  }

  const payload = {
    type: dom.typeIncidencia.checked ? 'incidencia' : 'tarea',
    title: dom.itemTitle.value.trim(),
    description: dom.itemDescription.value.trim(),
    assignee: dom.itemAssignee.value.trim(),
    entityCode: dom.itemEntityCode.value.trim(),
    priority: dom.itemPriority.value,
    status: dom.itemStatus.value,
    dueDate: dom.itemDueDate.value.trim(),
    subtasks: state.draftSubtasks,
  };

  let isValid = true;
  if (!payload.title) {
    dom.itemTitleError.textContent = 'Introduce un título descriptivo.';
    dom.itemTitleError.hidden = false;
    dom.itemTitle.focus();
    isValid = false;
  }
  if (!payload.assignee) {
    dom.itemAssigneeError.textContent = 'Selecciona o añade un responsable.';
    dom.itemAssigneeError.hidden = false;
    if (isValid) dom.itemAssignee.focus();
    isValid = false;
  }
  if (!isValid) return;

  dom.btnSubmitItem.disabled = true;
  try {
    const cleanAttachments = [];
    for (const att of state.draftAttachments) {
      let provider = att.storageProvider || 'indexeddb';
      if (att._pendingFile) {
        const res = await storage.saveAttachmentBlob(att.storageKey, att._pendingFile);
        provider = res.storageProvider || provider;
      }
      cleanAttachments.push({
        id: att.id,
        name: att.name,
        mimeType: att.mimeType,
        size: att.size,
        extension: att.extension,
        uploadedAt: att.uploadedAt,
        storageProvider: provider,
        storageKey: att.storageKey,
      });
    }
    payload.attachments = cleanAttachments;

    const removedKeys = [...state.removedAttachmentKeys];

    if (state.editingId) {
      const updated = await storage.update(state.editingId, payload);
      if (removedKeys.length > 0) {
        await Promise.all(removedKeys.map((k) => storage.deleteAttachmentBlob(k)));
      }
      state.items = state.items.map((i) => (i.id === updated.id ? updated : i));
      state.profiles = await storage.getTeamProfiles();
      syncAssigneeSelects();
      syncEntityFilterSelect();
      closeItemModal();
      renderAll();
      showToast(`${updated.code} actualizado correctamente`);
    } else {
      const created = await storage.create(payload);
      if (removedKeys.length > 0) {
        await Promise.all(removedKeys.map((k) => storage.deleteAttachmentBlob(k)));
      }
      state.items = [created, ...state.items];
      const pendingProjId = state.pendingProjectLinkId;
      let linkedProjCode = '';
      if (pendingProjId) {
        const targetProj = getProjectById(pendingProjId);
        if (targetProj && canCurrentUserAccessProjects()) {
          const nextLinked = Array.from(new Set([...(targetProj.linkedItemIds || []), created.id]));
          try {
            const savedProj = await storage.saveProject({ ...targetProj, linkedItemIds: nextLinked });
            state.projects = state.projects.map((p) => (p.id === savedProj.id ? savedProj : p));
            linkedProjCode = savedProj.code;
          } catch {
            // Si falla la vinculación silenciosa, la tarea igual queda creada
          }
        }
        state.pendingProjectLinkId = null;
      }
      state.profiles = await storage.getTeamProfiles();
      syncAssigneeSelects();
      syncEntityFilterSelect();
      closeItemModal();
      renderAll();
      showToast(
        linkedProjCode
          ? `${created.code} creado y vinculado a ${linkedProjCode}`
          : `${created.code} creado en ${STATUS_CONFIG[created.status].label}`
      );
    }
  } catch (error) {
    showToast(error.message || 'Error guardando el registro.', { variant: 'error' });
  } finally {
    dom.btnSubmitItem.disabled = false;
  }
}

async function handleExportJson() {
  if (!isCurrentUserServiceChief()) {
    showToast('Solo el Jefe de Servicio puede exportar copias JSON.', { variant: 'error' });
    return;
  }
  try {
    const snapshot = await storage.exportSnapshot();
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `teamflow-backup-${getTodayIso()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Respaldo JSON exportado');
  } catch (error) {
    showToast(`No se pudo exportar: ${error.message}`, { variant: 'error' });
  }
}

let cachedStandaloneHtml = '';
let cachedStandaloneFilename = '';
let copyResetTimer = null;

async function buildStandaloneHtmlBundle() {
  const snapshot = await storage.exportSnapshot();
  const cloneRoot = document.documentElement.cloneNode(true);
  const closeScriptRegex = new RegExp('<' + '/script', 'gi');

  // 1. Limpiar enlaces externos (Google Fonts) y snapshots embebidos previos
  cloneRoot
    .querySelectorAll('link[href*="fonts.googleapis.com"], link[href*="fonts.gstatic.com"]')
    .forEach((el) => el.remove());
  cloneRoot.querySelector('#teamflowEmbeddedSnapshot')?.remove();

  // 2. Restaurar estado visual inicial limpio en el clon (Resumen activo, sin toasts, modales ni código duplicado)
  cloneRoot.dataset.theme = state.settings.theme || 'esmeralda-nordica';
  const toastRegion = cloneRoot.querySelector('#toastRegion');
  if (toastRegion) toastRegion.innerHTML = '';

  const exportTextarea = cloneRoot.querySelector('#htmlExportCode');
  if (exportTextarea) {
    exportTextarea.textContent = '';
    exportTextarea.value = '';
  }

  cloneRoot.querySelectorAll('.modal-backdrop').forEach((el) => el.setAttribute('hidden', ''));
  const overlay = cloneRoot.querySelector('#sidebarOverlay');
  if (overlay) overlay.setAttribute('hidden', '');
  cloneRoot.querySelector('#sidebar')?.classList.remove('is-open');

  const sectionIds = [
    'sectionResumen',
    'sectionBoard',
    'sectionNotas',
    'sectionCalendario',
    'sectionEstadisticas',
    'sectionProyectos',
    'sectionChat',
    'sectionEquipo',
    'sectionColaboradores',
    'sectionEntidades',
    'sectionConfiguracion',
  ];
  for (const sid of sectionIds) {
    const secEl = cloneRoot.querySelector(`#${sid}`);
    if (!secEl) continue;
    if (sid === 'sectionResumen') secEl.removeAttribute('hidden');
    else secEl.setAttribute('hidden', '');
  }

  cloneRoot.querySelectorAll('.nav-item[data-section]').forEach((navBtn) => {
    const isResumen = navBtn.dataset.section === 'resumen';
    navBtn.classList.toggle('is-active', isResumen);
    if (isResumen) navBtn.setAttribute('aria-current', 'page');
    else navBtn.removeAttribute('aria-current');
  });

  // Vaciar contenedores dinámicos que se repueblan al arrancar
  cloneRoot.querySelectorAll('.kanban-column__body').forEach((el) => {
    el.innerHTML = '';
  });
  const dynamicIds = [
    'listTableBody',
    'memberSheetsGrid',
    'collabList',
    'entitiesTableBody',
    'notesPinnedGrid',
    'notesGrid',
    'calendarKpisStrip',
    'calendarBoardContainer',
    'dashCalWeekStrip',
    'dashCalUpcomingList',
    'dashNotesPreview',
    'statsKpisGrid',
    'statsStatusDonut',
    'statsPriorityAndDue',
    'statsMemberBars',
    'statsSectionBars',
    'statsTopEntities',
    'statsSubtasksAndNotes',
    'chatThreadList',
    'chatWindowHeader',
    'chatTaskBanner',
    'chatMessagesContainer',
    'orgHierarchyBanner',
    'modalAttachmentsList',
    'docPreviewBody',
  ];
  for (const did of dynamicIds) {
    const el = cloneRoot.querySelector(`#${did}`);
    if (el) el.innerHTML = '';
  }
  cloneRoot.querySelector('#phaseLineChartWrap svg.line-chart-svg')?.remove();
  const chartTip = cloneRoot.querySelector('#chartTooltip');
  if (chartTip) chartTip.setAttribute('hidden', '');

  // 3. Si estamos en versión modular (styles.css + app.js), empaquetar inline para que sea 100% autocontenido
  const cssLink = cloneRoot.querySelector('link[rel="stylesheet"][href="styles.css"]');
  const moduleScript = cloneRoot.querySelector('script[type="module"][src="app.js"]');

  if (cssLink) {
    const cssResp = await fetch('./styles.css', { cache: 'no-store' });
    if (!cssResp.ok) throw new Error('No se pudo leer styles.css para empaquetar la aplicación.');
    const cssText = await cssResp.text();
    const styleEl = document.createElement('style');
    styleEl.textContent = cssText;
    cssLink.replaceWith(styleEl);
  }

  let mainScriptNode = moduleScript;
  if (moduleScript) {
    const [storageResp, pdfResp, appResp] = await Promise.all([
      fetch('./storage.js', { cache: 'no-store' }),
      fetch('./pdf-reports.js', { cache: 'no-store' }),
      fetch('./app.js', { cache: 'no-store' }),
    ]);
    if (!storageResp.ok || !pdfResp.ok || !appResp.ok) {
      throw new Error('No se pudieron leer storage.js, pdf-reports.js y app.js para empaquetar la aplicación.');
    }
    const [storageCode, pdfCode, appCode] = await Promise.all([
      storageResp.text(),
      pdfResp.text(),
      appResp.text(),
    ]);
    const storageClean = storageCode
      .replace(/^export\s+default\s+storage;\s*$/gm, '')
      .replace(/^export\s+(?=(?:const|async\s+function|function)\b)/gm, '');
    const pdfClean = pdfCode.replace(/^export\s+(?=(?:const|async\s+function|function|class)\b)/gm, '');
    const appClean = appCode
      .replace(/^import\s+\{[^}]+\}\s+from\s+['"]\.\/storage\.js['"];\s*$/gm, '')
      .replace(/^import\s+\{[^}]+\}\s+from\s+['"]\.\/pdf-reports\.js['"];\s*$/gm, '');
    const bundledJs = `(() => {\n'use strict';\n${storageClean}\n\n${pdfClean}\n\n${appClean}\n})();\n`.replace(
      closeScriptRegex,
      '<\\/script'
    );

    const inlineScript = document.createElement('script');
    inlineScript.textContent = bundledJs;
    moduleScript.replaceWith(inlineScript);
    mainScriptNode = inlineScript;
  } else {
    const bodyScripts = cloneRoot.querySelectorAll('body script');
    mainScriptNode = bodyScripts[bodyScripts.length - 1] || null;
  }

  // 4. Embeber snapshot actual como semilla inicial si se abre en otro navegador sin localStorage previo
  const safeSnapshotJson = JSON.stringify(snapshot).replace(/</g, '\\u003c');
  const snapshotScript = document.createElement('script');
  snapshotScript.id = 'teamflowEmbeddedSnapshot';
  snapshotScript.textContent = `window.__TEAMFLOW_EMBEDDED_SNAPSHOT__ = ${safeSnapshotJson};`;

  const cloneBody = cloneRoot.querySelector('body');
  if (mainScriptNode && mainScriptNode.parentNode) {
    mainScriptNode.parentNode.insertBefore(snapshotScript, mainScriptNode);
  } else if (cloneBody) {
    cloneBody.appendChild(snapshotScript);
  }

  const html = `<!DOCTYPE html>\n${cloneRoot.outerHTML}`;
  const filename = `teamflow-app-${getTodayIso()}.html`;
  const byteSize = new Blob([html], { type: 'text/html;charset=utf-8' }).size;
  const lineCount = html.split('\n').length;

  return { html, filename, byteSize, lineCount, snapshot };
}

async function handleDownloadStandaloneHtml() {
  const btn = dom.btnSettingsDownloadHtml;
  const originalLabel = btn ? btn.textContent : '';
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Generando HTML...';
  }

  try {
    const bundle = await buildStandaloneHtmlBundle();
    cachedStandaloneHtml = bundle.html;
    cachedStandaloneFilename = bundle.filename;

    const kb = (bundle.byteSize / 1024).toFixed(1);
    const themeLabel = THEME_META[state.settings.theme]?.label || state.settings.theme;
    dom.htmlExportFilename.textContent = bundle.filename;
    dom.htmlExportSize.textContent = `${kb} KB`;
    dom.htmlExportStats.textContent = `${bundle.snapshot.items.length} registros · ${bundle.snapshot.profiles.length} perfiles · ${themeLabel}`;
    dom.htmlExportLines.textContent = `${bundle.lineCount.toLocaleString('es-ES')} líneas`;
    dom.htmlExportCode.value = bundle.html;
    dom.htmlExportCode.scrollTop = 0;
    dom.btnCopyHtmlCodeLabel.textContent = 'Copiar código HTML';
    dom.htmlExportStatus.textContent =
      'Código HTML autocontenido listo. Elige "Guardar archivo HTML..." o "Copiar código HTML".';

    dom.htmlExportModalBackdrop.hidden = false;
  } catch (error) {
    showToast(error.message || 'No se pudo generar el archivo HTML.', { variant: 'error' });
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = originalLabel || '↓ Descargar aplicación HTML';
    }
  }
}

function closeHtmlExportModal() {
  dom.htmlExportModalBackdrop.hidden = true;
}

async function saveGeneratedHtmlToDisk() {
  if (!cachedStandaloneHtml) return;
  const filename = cachedStandaloneFilename || `teamflow-app-${getTodayIso()}.html`;

  // 1. Intentar diálogo nativo "Guardar como..." (pregunta dónde guardar el fichero)
  if (typeof window.showSaveFilePicker === 'function') {
    try {
      const fileHandle = await window.showSaveFilePicker({
        suggestedName: filename,
        types: [
          {
            description: 'Aplicación web HTML autocontenida',
            accept: { 'text/html': ['.html', '.htm'] },
          },
        ],
      });
      const writable = await fileHandle.createWritable();
      await writable.write(new Blob([cachedStandaloneHtml], { type: 'text/html;charset=utf-8' }));
      await writable.close();
      dom.htmlExportStatus.textContent = `Archivo guardado correctamente como "${fileHandle.name || filename}".`;
      showToast(`Guardado: ${fileHandle.name || filename}`);
      return;
    } catch (error) {
      if (error && error.name === 'AbortError') {
        dom.htmlExportStatus.textContent = 'Guardado cancelado. Puedes reintentarlo o copiar el código HTML.';
        return;
      }
      // Si el visor/iframe bloquea showSaveFilePicker (SecurityError), continuamos con el fallback Blob
    }
  }

  // 2. Fallback estándar mediante descarga Blob (<a download>)
  try {
    const blob = new Blob([cachedStandaloneHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(url);
    }, 5000);
    dom.htmlExportStatus.textContent =
      'Descarga lanzada. Si tu visor o navegador la bloquea, utiliza "Copiar código HTML".';
    showToast('Descarga iniciada · Si se bloquea, usa "Copiar código HTML"');
  } catch {
    dom.htmlExportStatus.textContent =
      'Este entorno bloquea descargas directas. Pulsa "Copiar código HTML" para copiar todo el código.';
    showToast('Usa "Copiar código HTML" en este visor', { variant: 'error' });
  }
}

async function copyGeneratedHtmlToClipboard() {
  const code = cachedStandaloneHtml || dom.htmlExportCode.value;
  if (!code) return;

  let copied = false;

  // 1. Clipboard API moderna
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(code);
      copied = true;
    } catch {
      copied = false;
    }
  }

  // 2. Fallback fiable dentro de iframes/visores mediante textarea.select() + execCommand('copy')
  if (!copied) {
    try {
      dom.htmlExportCode.focus();
      dom.htmlExportCode.select();
      dom.htmlExportCode.setSelectionRange(0, code.length);
      copied = document.execCommand('copy');
    } catch {
      copied = false;
    }
  }

  if (copied) {
    dom.btnCopyHtmlCodeLabel.textContent = '✓ ¡Código HTML copiado!';
    dom.htmlExportStatus.textContent =
      'Código HTML copiado al portapapeles. Pégalo en un archivo teamflow.html y ábrelo en tu navegador.';
    showToast('Código HTML copiado al portapapeles');
    window.clearTimeout(copyResetTimer);
    copyResetTimer = window.setTimeout(() => {
      dom.btnCopyHtmlCodeLabel.textContent = 'Copiar código HTML';
    }, 2600);
  } else {
    selectAllGeneratedHtml();
    showToast('Código seleccionado: pulsa Ctrl+C para copiarlo', { variant: 'error' });
  }
}

function selectAllGeneratedHtml() {
  const len = dom.htmlExportCode.value.length;
  dom.htmlExportCode.focus();
  dom.htmlExportCode.select();
  dom.htmlExportCode.setSelectionRange(0, len);
  dom.htmlExportStatus.textContent =
    'Todo el código HTML está seleccionado. Pulsa Ctrl+C (o Cmd+C en Mac) para copiarlo.';
}

async function handleImportJsonFile(file) {
  if (!isCurrentUserServiceChief()) {
    if (dom.importFileInput) dom.importFileInput.value = '';
    showToast('Solo el Jefe de Servicio puede importar copias JSON.', { variant: 'error' });
    return;
  }
  if (!file) return;
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const result = await storage.importSnapshot(parsed);
    state.items = result.items;
    state.profiles = result.profiles;
    state.entities = result.entities || (await storage.getEntities());
    state.notes = result.notes || (await storage.getNotes());
    state.settings = result.settings;
    applySettingsToUi();
    syncAssigneeSelects();
    syncEntityFilterSelect();
    renderAll();
    showToast(`Importados ${result.items.length} registros correctamente`);
  } catch (error) {
    showToast(error.message || 'Archivo JSON inválido.', { variant: 'error' });
  } finally {
    dom.importFileInput.value = '';
  }
}

/* ==========================================================================
   Selector buscable de Entidad dentro del Modal de Tareas (y Modal Entidad)
   ========================================================================== */

function setItemModalEntity(entityCode, fallbackName = '') {
  const cleanCode = String(entityCode || '').trim();
  if (!cleanCode) {
    dom.itemEntityCode.value = '';
    dom.itemEntitySearch.value = '';
    dom.itemEntityHint.textContent = 'Sin entidad vinculada (tarea general del servicio).';
    dom.btnClearItemEntity.hidden = true;
    return;
  }
  const ent = getEntityByCode(cleanCode);
  const code = ent?.code || cleanCode;
  const name = ent?.name || fallbackName || cleanCode;
  const catLabel = ent ? getEntityCategoryLabel(ent.category) : 'Entidad';
  dom.itemEntityCode.value = code;
  dom.itemEntitySearch.value = `${code} · ${name}`;
  dom.itemEntityHint.textContent = `Vinculada a ${code} · ${name} (${catLabel}).`;
  dom.btnClearItemEntity.hidden = false;
}

function closeItemEntityDropdown() {
  if (!dom.itemEntityDropdown) return;
  dom.itemEntityDropdown.hidden = true;
  dom.itemEntitySearch?.setAttribute('aria-expanded', 'false');
}

function renderItemEntityDropdown(queryText = '') {
  const q = normalizeSearchText(queryText);
  const currentCode = dom.itemEntityCode.value.trim();

  // Si el usuario tiene el texto exacto ya seleccionado ("10037 · CACERES"), mostrar las primeras entidades + activa
  const currentEnt = currentCode ? getEntityByCode(currentCode) : null;
  const isExactSelectedText =
    currentEnt && normalizeSearchText(`${currentEnt.code} · ${currentEnt.name}`) === q;

  const matches = (isExactSelectedText || !q
    ? state.entities
    : state.entities.filter((e) =>
        normalizeSearchText(`${e.code} ${e.name} ${getEntityCategoryLabel(e.category)}`).includes(q)
      )
  ).slice(0, 45);

  const noneOption = `
    <button type="button" class="entity-combobox__option ${!currentCode ? 'is-selected' : ''}" data-pick-entity="" role="option">
      <span class="entity-combobox__option-main">
        <span class="entity-combobox__option-name" style="color:var(--text-muted);font-weight:500">— Sin entidad vinculada (tarea general)</span>
      </span>
    </button>
  `;

  if (matches.length === 0) {
    dom.itemEntityDropdown.innerHTML =
      noneOption + '<div class="entity-combobox__empty">No hay coincidencias en el catálogo de entidades.</div>';
  } else {
    dom.itemEntityDropdown.innerHTML =
      noneOption +
      matches
        .map((e) => {
          const selected = e.code === currentCode;
          return `
            <button type="button" class="entity-combobox__option ${selected ? 'is-selected' : ''}" data-pick-entity="${escapeHtml(e.code)}" role="option">
              <span class="entity-combobox__option-main">
                <span class="code-chip">${escapeHtml(e.code)}</span>
                <span class="entity-combobox__option-name">${escapeHtml(e.name)}</span>
              </span>
              <span class="entity-cat-badge entity-cat-badge--${escapeHtml(e.category)}">${escapeHtml(getEntityCategoryLabel(e.category))}</span>
            </button>
          `;
        })
        .join('');
  }

  dom.itemEntityDropdown.hidden = false;
  dom.itemEntitySearch.setAttribute('aria-expanded', 'true');
}

function openEntityModal(entityId = null) {
  dom.entityFormError.hidden = true;
  dom.entityForm.reset();

  if (entityId) {
    const ent = state.entities.find((e) => e.id === entityId);
    if (!ent) return;
    state.editingEntityId = ent.id;
    dom.entityEditId.value = ent.id;
    dom.entityCodeInput.value = ent.code;
    dom.entityCategoryInput.value = ent.category || 'ayuntamiento';
    dom.entityNameInput.value = ent.name;
    dom.entityNotesInput.value = ent.notes || '';
    dom.entityActiveInput.checked = ent.active !== false;
    dom.entityModalTitle.textContent = `Editar entidad ${ent.code}`;
    dom.entityModalSubtitle.textContent = 'Los cambios en el código o nombre se sincronizan en las tareas vinculadas.';
    dom.btnSubmitEntity.textContent = 'Guardar cambios';
    dom.btnDeleteEntity.hidden = false;
  } else {
    state.editingEntityId = null;
    dom.entityEditId.value = '';
    dom.entityCategoryInput.value = 'ayuntamiento';
    dom.entityActiveInput.checked = true;
    dom.entityModalTitle.textContent = 'Nueva entidad';
    dom.entityModalSubtitle.textContent = 'Ayuntamiento o administración con gestión tributaria delegada.';
    dom.btnSubmitEntity.textContent = 'Guardar entidad';
    dom.btnDeleteEntity.hidden = true;
  }

  dom.entityModalBackdrop.hidden = false;
  dom.entityCodeInput.focus();
}

function closeEntityModal() {
  dom.entityModalBackdrop.hidden = true;
  state.editingEntityId = null;
}

async function handleSaveEntityForm(event) {
  event.preventDefault();
  dom.entityFormError.hidden = true;

  const code = dom.entityCodeInput.value.trim();
  const name = dom.entityNameInput.value.trim();
  if (!code || !name) {
    dom.entityFormError.textContent = 'Introduce el código y el nombre de la entidad.';
    dom.entityFormError.hidden = false;
    return;
  }

  try {
    const saved = await storage.saveEntity({
      id: state.editingEntityId || undefined,
      code,
      name,
      category: dom.entityCategoryInput.value,
      active: dom.entityActiveInput.checked,
      notes: dom.entityNotesInput.value.trim(),
    });
    const [entities, items] = await Promise.all([storage.getEntities(), storage.getAll()]);
    state.entities = entities;
    state.items = items;
    syncEntityFilterSelect();
    closeEntityModal();
    renderAll();
    showToast(`Entidad ${saved.code} · ${saved.name} guardada`);
  } catch (error) {
    dom.entityFormError.textContent = error.message || 'No se pudo guardar la entidad.';
    dom.entityFormError.hidden = false;
  }
}

/* ==========================================================================
   Modales (Registro, Subtarea, Perfil, Ficha Detallada, Confirmación)
   ========================================================================== */

function resetModalSubtaskComposer() {
  dom.modalSubtaskInput.value = '';
  dom.modalSubtaskComment.value = '';
  dom.modalSubtaskStatus.value = 'pendiente';
  dom.modalSubtaskDueDate.value = '';
}

function renderModalSubtasks() {
  const total = state.draftSubtasks.length;
  const done = state.draftSubtasks.filter((s) => s.status === 'resuelto' || s.done).length;
  dom.modalSubtaskCount.textContent =
    total === 0 ? '0 subtareas' : `${done}/${total} completadas`;

  if (total === 0) {
    dom.modalSubtasksList.innerHTML =
      '<li class="subtask-empty">Sin subtareas derivadas todavía.</li>';
    return;
  }

  dom.modalSubtasksList.innerHTML = state.draftSubtasks
    .map((sub, idx) => {
      const status = sub.status || (sub.done ? 'resuelto' : 'pendiente');
      const isDone = status === 'resuelto';
      const overdue = isSubtaskOverdue({ ...sub, status });
      return `
        <li class="subtask-item ${isDone ? 'is-done' : ''}">
          <div class="subtask-item__main">
            <input type="checkbox" class="subtask-item__checkbox" data-draft-toggle="${idx}" ${isDone ? 'checked' : ''} aria-label="Completar subtarea" />
            <div class="subtask-item__content">
              <div class="subtask-item__title-row">
                <span class="subtask-item__text" data-draft-edit="${idx}" title="Pulsa para editar subtarea">${escapeHtml(sub.title)}</span>
                ${
                  sub.dueDate
                    ? `<span class="due-date ${overdue ? 'due-date--overdue' : ''}" title="${overdue ? 'Subtarea vencida' : 'Fecha límite ISO'}">${escapeHtml(sub.dueDate)}</span>`
                    : ''
                }
              </div>
              ${sub.comment ? `<p class="subtask-item__comment">${escapeHtml(sub.comment)}</p>` : ''}
            </div>
          </div>
          <div class="subtask-item__controls">
            <select class="status-select subtask-status-select" data-draft-status="${idx}" aria-label="Estado de la subtarea">
              ${buildStatusOptionsHtml(status)}
            </select>
            <button type="button" class="icon-btn icon-btn--subtle" data-draft-edit="${idx}" aria-label="Editar subtarea" title="Editar subtarea">
              ✎
            </button>
            <button type="button" class="icon-btn icon-btn--subtle icon-btn--danger" data-draft-remove="${idx}" aria-label="Quitar subtarea" title="Quitar subtarea">
              ✕
            </button>
          </div>
        </li>
      `;
    })
    .join('');
}

function renderModalAttachments() {
  if (!dom.modalAttachmentsList || !dom.modalAttachmentCount) return;
  const list = state.draftAttachments;
  const total = list.length;
  dom.modalAttachmentCount.textContent =
    total === 1 ? '1 archivo' : `${total} archivos`;

  if (total === 0) {
    dom.modalAttachmentsList.innerHTML =
      '<li class="subtask-empty">Sin documentación adjunta todavía.</li>';
    return;
  }

  dom.modalAttachmentsList.innerHTML = list
    .map((att, idx) => {
      const ext = (att.extension || 'file').toUpperCase().slice(0, 5);
      const variant = getFileBadgeVariant(att.extension);
      const dateStr = String(att.uploadedAt || '').slice(0, 10);
      const pendingTag = att._pendingFile ? ' · pendiente de guardar' : '';
      return `
        <li class="attachment-item">
          <span class="file-ext-badge file-ext-badge--${escapeHtml(variant)}">${escapeHtml(ext)}</span>
          <div class="attachment-item__info">
            <button type="button" class="attachment-item__name" data-att-preview="${idx}" title="Abrir vista previa de ${escapeHtml(att.name)}">
              ${escapeHtml(att.name)}
            </button>
            <span class="attachment-item__meta">${escapeHtml(formatFileSize(att.size))}${dateStr ? ` · ${escapeHtml(dateStr)}` : ''}${pendingTag}</span>
          </div>
          <div class="attachment-item__actions">
            <button type="button" class="btn btn--ghost btn--xs" data-att-preview="${idx}" title="Vista previa">
              Ver
            </button>
            <button type="button" class="icon-btn icon-btn--subtle" data-att-download="${idx}" aria-label="Descargar ${escapeHtml(att.name)}" title="Descargar">
              ↓
            </button>
            <button type="button" class="icon-btn icon-btn--subtle icon-btn--danger" data-att-remove="${idx}" aria-label="Quitar ${escapeHtml(att.name)}" title="Quitar archivo">
              ✕
            </button>
          </div>
        </li>
      `;
    })
    .join('');
}

function queueDraftAttachments(fileList) {
  const files = Array.from(fileList || []);
  if (files.length === 0) return;

  let added = 0;
  const rejected = [];

  for (const file of files) {
    if (file.size > MAX_ATTACHMENT_BYTES) {
      rejected.push(file.name);
      continue;
    }
    const dotIdx = file.name.lastIndexOf('.');
    const ext =
      dotIdx > 0 && dotIdx < file.name.length - 1
        ? file.name.slice(dotIdx + 1).toLowerCase().slice(0, 12)
        : '';
    const key = `att-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    state.draftAttachments.push({
      id: key,
      name: file.name,
      mimeType: file.type || 'application/octet-stream',
      size: file.size || 0,
      extension: ext,
      uploadedAt: new Date().toISOString(),
      storageProvider: 'indexeddb',
      storageKey: key,
      _pendingFile: file,
    });
    added += 1;
  }

  renderModalAttachments();

  if (rejected.length > 0) {
    showToast(`Superan el límite de 20 MB: ${rejected.join(', ')}`, { variant: 'error' });
  }
  if (added > 0) {
    showToast(
      added === 1
        ? '1 archivo adjuntado (guarda el registro para confirmarlo)'
        : `${added} archivos adjuntados (guarda el registro para confirmarlos)`
    );
  }
}

async function resolveAttachmentBlob(att) {
  if (!att) return null;
  if (att._pendingFile) return att._pendingFile;
  return storage.getAttachmentBlob(att.storageKey);
}

async function downloadAttachment(att) {
  if (!att) return;
  const blob = await resolveAttachmentBlob(att);
  if (!blob) {
    showToast(
      `El archivo "${att.name}" no está guardado en este navegador (en Fase 2 se descargará desde la base de datos/nube).`,
      { variant: 'error' }
    );
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = att.name || 'documento';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function closeDocPreviewModal() {
  if (state.previewDocUrl) {
    URL.revokeObjectURL(state.previewDocUrl);
    state.previewDocUrl = null;
  }
  state.previewDocMeta = null;
  if (dom.docPreviewBody) dom.docPreviewBody.innerHTML = '';
  if (dom.docPreviewBackdrop) dom.docPreviewBackdrop.hidden = true;
}

async function openDocPreviewModal(att) {
  if (!att || !dom.docPreviewBackdrop) return;
  closeDocPreviewModal();

  state.previewDocMeta = att;
  dom.docPreviewTitle.textContent = att.name;
  const dateStr = String(att.uploadedAt || '').slice(0, 10);
  const extUpper = (att.extension || 'ARCHIVO').toUpperCase();
  dom.docPreviewMeta.textContent = `${extUpper} · ${formatFileSize(att.size)}${dateStr ? ` · Subido el ${dateStr}` : ''}`;

  const blob = await resolveAttachmentBlob(att);
  if (!blob) {
    dom.docPreviewBody.innerHTML = `
      <div class="doc-preview-fallback">
        <span class="file-ext-badge file-ext-badge--${escapeHtml(getFileBadgeVariant(att.extension))}" style="height:34px;padding:0 12px;font-size:12px">${escapeHtml(extUpper)}</span>
        <strong style="font-size:15px">${escapeHtml(att.name)}</strong>
        <p style="margin:0;color:var(--text-secondary);font-size:13px">
          Los metadatos de este documento están registrados, pero su contenido binario no está en el almacenamiento local de este navegador. En Fase 2 se servirá directamente desde SharePoint / Cloud Storage.
        </p>
      </div>
    `;
    dom.docPreviewBackdrop.hidden = false;
    return;
  }

  const ext = String(att.extension || '').toLowerCase();
  const mime = String(att.mimeType || blob.type || '').toLowerCase();
  const isPdf = ext === 'pdf' || mime.includes('pdf');
  const isText =
    ['txt', 'csv', 'log', 'json', 'md', 'xml'].includes(ext) || mime.startsWith('text/');
  const isImage =
    ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext) || mime.startsWith('image/');

  if (isText) {
    const rawText = await blob.text();
    const maxChars = 300000;
    const displayText =
      rawText.length > maxChars
        ? `${rawText.slice(0, maxChars)}\n\n... [Vista previa truncada; descarga el archivo para ver el contenido completo]`
        : rawText;
    dom.docPreviewBody.innerHTML = `<pre class="doc-preview-text">${escapeHtml(displayText)}</pre>`;
  } else if (isPdf) {
    const pdfBlob =
      blob.type === 'application/pdf'
        ? blob
        : new Blob([blob], { type: 'application/pdf' });
    const url = URL.createObjectURL(pdfBlob);
    state.previewDocUrl = url;
    dom.docPreviewBody.innerHTML = `<iframe class="doc-preview-iframe" src="${url}" title="${escapeHtml(att.name)}"></iframe>`;
  } else if (isImage) {
    const url = URL.createObjectURL(blob);
    state.previewDocUrl = url;
    dom.docPreviewBody.innerHTML = `<img class="doc-preview-image" src="${url}" alt="${escapeHtml(att.name)}" />`;
  } else {
    const variant = getFileBadgeVariant(ext);
    dom.docPreviewBody.innerHTML = `
      <div class="doc-preview-fallback">
        <span class="file-ext-badge file-ext-badge--${escapeHtml(variant)}" style="height:36px;padding:0 14px;font-size:13px">${escapeHtml(extUpper)}</span>
        <strong style="font-size:15px;word-break:break-word">${escapeHtml(att.name)}</strong>
        <p style="margin:0;color:var(--text-secondary);font-size:13px">
          Los archivos ${escapeHtml(extUpper)} no tienen visor nativo en el navegador offline. Puedes descargarlo para abrirlo directamente con Excel, Word o tu aplicación habitual.
        </p>
        <button type="button" class="btn btn--primary" data-preview-download="1">
          ↓ Descargar archivo (${escapeHtml(formatFileSize(att.size))})
        </button>
      </div>
    `;
  }

  dom.docPreviewBackdrop.hidden = false;
}

function openCreateModal({
  defaultStatus = 'pendiente',
  defaultType = null,
  defaultAssignee = null,
  defaultEntityCode = null,
  defaultTitle = '',
  defaultDescription = '',
  defaultDueDate = null,
} = {}) {
  state.editingId = null;
  state.draftSubtasks = [];
  state.draftAttachments = [];
  state.removedAttachmentKeys = [];
  dom.itemTitleError.hidden = true;
  dom.itemAssigneeError.hidden = true;
  dom.itemForm.reset();
  dom.itemId.value = '';
  if (dom.itemAttachmentInput) dom.itemAttachmentInput.value = '';
  if (defaultTitle) dom.itemTitle.value = defaultTitle;
  if (defaultDescription) dom.itemDescription.value = defaultDescription;

  const resolvedType =
    defaultType || (state.section === 'incidencias' ? 'incidencia' : 'tarea');
  dom.typeTarea.checked = resolvedType === 'tarea';
  dom.typeIncidencia.checked = resolvedType === 'incidencia';
  dom.itemPriority.value = resolvedType === 'incidencia' ? 'alta' : 'media';
  dom.itemStatus.value = defaultStatus;
  dom.itemDueDate.value = defaultDueDate || getDefaultDueDateIso(7);
  dom.inlineMemberBox.hidden = true;
  dom.inlineMemberInput.value = '';
  closeItemEntityDropdown();
  setItemModalEntity(defaultEntityCode || '');
  resetModalSubtaskComposer();
  renderModalSubtasks();
  renderModalAttachments();

  const fallbackMember = state.profiles[0]?.name ?? null;
  syncAssigneeSelects(defaultAssignee ?? fallbackMember);

  dom.itemModalTitle.textContent = resolvedType === 'incidencia' ? 'Nueva incidencia' : 'Nuevo registro';
  dom.itemModalSubtitle.textContent = 'Crea una tarea o incidencia, vincúlala a una entidad, añade subtareas y adjunta documentación.';
  dom.btnSubmitItem.textContent = 'Crear registro';
  dom.btnDeleteFromModal.hidden = true;
  if (dom.btnItemOpenChat) dom.btnItemOpenChat.hidden = true;

  dom.itemModalBackdrop.hidden = false;
  dom.itemTitle.focus();
}

function openEditModal(itemId) {
  const item = state.items.find((i) => i.id === itemId);
  if (!item) return;

  state.editingId = item.id;
  state.draftSubtasks = getSubtaskSummary(item).list.map((s) => ({
    ...s,
    status: s.status || (s.done ? 'resuelto' : 'pendiente'),
    comment: s.comment || '',
    dueDate: s.dueDate || '',
  }));
  state.draftAttachments = getAttachmentsList(item).map((a) => ({ ...a }));
  state.removedAttachmentKeys = [];
  dom.itemTitleError.hidden = true;
  dom.itemAssigneeError.hidden = true;
  dom.itemId.value = item.id;
  if (dom.itemAttachmentInput) dom.itemAttachmentInput.value = '';
  dom.typeTarea.checked = item.type === 'tarea';
  dom.typeIncidencia.checked = item.type === 'incidencia';
  dom.itemTitle.value = item.title;
  dom.itemDescription.value = item.description || '';
  dom.itemPriority.value = item.priority;
  dom.itemStatus.value = item.status;
  dom.itemDueDate.value = item.dueDate || '';
  dom.inlineMemberBox.hidden = true;
  dom.inlineMemberInput.value = '';
  closeItemEntityDropdown();
  setItemModalEntity(item.entityCode || '', item.entityName || '');
  resetModalSubtaskComposer();
  renderModalSubtasks();
  renderModalAttachments();

  syncAssigneeSelects(item.assignee);

  dom.itemModalTitle.textContent = `Editar ${item.code}`;
  dom.itemModalSubtitle.textContent = `Creado el ${String(item.createdAt || '').slice(0, 10)}`;
  dom.btnSubmitItem.textContent = 'Guardar cambios';
  dom.btnDeleteFromModal.hidden = false;
  if (dom.btnItemOpenChat) dom.btnItemOpenChat.hidden = false;

  dom.itemModalBackdrop.hidden = false;
  dom.itemTitle.focus();
}

function closeItemModal() {
  closeItemEntityDropdown();
  dom.itemModalBackdrop.hidden = true;
  state.editingId = null;
  state.pendingProjectLinkId = null;
  state.draftSubtasks = [];
  state.draftAttachments = [];
  state.removedAttachmentKeys = [];
  if (dom.itemAttachmentInput) dom.itemAttachmentInput.value = '';
}

function openSubtaskModal({ mode, itemId = null, subtaskId = null, draftIndex = null }) {
  let sub = null;
  let parentCode = '';

  if (mode === 'draft') {
    sub = state.draftSubtasks[draftIndex];
    parentCode = state.editingId
      ? state.items.find((i) => i.id === state.editingId)?.code || 'Registro actual'
      : 'Nuevo registro';
  } else {
    const parent = state.items.find((i) => i.id === itemId);
    if (!parent) return;
    parentCode = parent.code;
    sub = getSubtaskSummary(parent).list.find((s) => s.id === subtaskId);
  }

  if (!sub) return;

  state.editingSubtask = { mode, itemId, subtaskId, draftIndex };
  dom.subtaskModalTitle.textContent = 'Editar subtarea';
  dom.subtaskModalSubtitle.textContent = `Derivada de ${parentCode}`;
  dom.subtaskEditTitle.value = sub.title || '';
  dom.subtaskEditComment.value = sub.comment || '';
  dom.subtaskEditStatus.value = sub.status || (sub.done ? 'resuelto' : 'pendiente');
  dom.subtaskEditDueDate.value = sub.dueDate || '';

  dom.subtaskModalBackdrop.hidden = false;
  dom.subtaskEditTitle.focus();
}

function closeSubtaskModal() {
  dom.subtaskModalBackdrop.hidden = true;
  state.editingSubtask = null;
}

function suggestReportsTo(level, section) {
  if (level === 'jefe_servicio') return 'Dirección General';
  if (level === 'jefe_seccion') return 'Jefe de Servicio';
  if (level === 'jefe_negociado') {
    return section && section !== 'Dirección del Servicio' && section !== 'Apoyo transversal'
      ? `Jefe de Sección de ${section}`
      : 'Jefatura de Sección';
  }
  return 'Jefatura de Sección / Negociados asignados';
}

function syncProfileNegociadoOptions(sectionUnit, selectedUnit = null) {
  const options = ORG_STRUCTURE[sectionUnit] || ['Apoyo itinerante de Sección'];
  dom.profileNegociadoUnit.innerHTML = '';
  for (const unit of options) {
    const opt = document.createElement('option');
    opt.value = unit;
    opt.textContent = unit;
    dom.profileNegociadoUnit.appendChild(opt);
  }
  if (selectedUnit && options.includes(selectedUnit)) {
    dom.profileNegociadoUnit.value = selectedUnit;
  } else if (selectedUnit) {
    const customOpt = document.createElement('option');
    customOpt.value = selectedUnit;
    customOpt.textContent = selectedUnit;
    dom.profileNegociadoUnit.appendChild(customOpt);
    dom.profileNegociadoUnit.value = selectedUnit;
  }
}

function openProfileModal(profileId = null, defaultKind = 'equipo') {
  const profile = profileId ? state.profiles.find((p) => p.id === profileId) : null;
  state.editingProfileId = profile ? profile.id : null;

  dom.profileForm.reset();
  dom.profileId.value = profile ? profile.id : '';
  dom.profileName.value = profile ? profile.name : '';
  dom.profileEmployeeCode.value = profile?.employeeCode || '';
  dom.profileRole.value = profile ? profile.role : '';
  dom.profileKind.value = profile ? profile.kind : defaultKind;
  dom.profileSpecialty.value = profile ? profile.specialty : '';
  dom.profileEmail.value = profile ? profile.email : '';
  dom.profilePhone.value = profile?.phone || '';
  dom.profileExtension.value = profile?.extension || '';

  const level = profile?.positionLevel || (defaultKind === 'colaborador' ? 'administrativo' : 'administrativo');
  const section =
    profile?.sectionUnit ||
    (level === 'jefe_servicio'
      ? 'Dirección del Servicio'
      : defaultKind === 'colaborador'
        ? 'Apoyo transversal'
        : 'Gestión Tributaria');
  const mode = profile?.assignmentMode || (level === 'administrativo' ? 'itinerante' : 'titular');

  dom.profilePositionLevel.value = level;
  dom.profileSectionUnit.value = section;
  syncProfileNegociadoOptions(section, profile?.negociadoUnit || null);
  dom.profileAssignmentMode.value = mode;
  dom.profileReportsTo.value = profile?.reportsTo || suggestReportsTo(level, section);

  const collabList = Array.isArray(profile?.collaboratingSections) ? profile.collaboratingSections : [];
  dom.profileCollabSections.querySelectorAll('input[name="collabSection"]').forEach((cb) => {
    cb.checked = collabList.includes(cb.value);
  });

  dom.profileModalTitle.textContent = profile ? `Editar ficha · ${profile.name}` : 'Nuevo perfil';
  dom.btnDeleteProfile.hidden = !profile;
  dom.profileModalBackdrop.hidden = false;
  dom.profileName.focus();
}

function closeProfileModal() {
  dom.profileModalBackdrop.hidden = true;
  state.editingProfileId = null;
}

function renderMemberDetailModalContent(memberName) {
  const profile =
    getCombinedProfiles().find((p) => p.name.toLowerCase() === memberName.toLowerCase()) || {
      id: '',
      employeeCode: '',
      name: memberName,
      role: 'Personal Administrativo',
      kind: 'equipo',
      email: '',
      phone: '',
      extension: '',
      specialty: '',
      positionLevel: 'administrativo',
      sectionUnit: 'Apoyo transversal',
      negociadoUnit: 'Itinerante entre varias secciones',
      assignmentMode: 'itinerante',
      collaboratingSections: [],
      reportsTo: 'Jefatura de Sección',
    };

  const stats = getMemberStats(profile.name);
  const colors = getAvatarColors(profile.name);
  const levelKey = profile.positionLevel || 'administrativo';
  const levelLabel = getOrgLevelLabel(levelKey);
  const modeKey = profile.assignmentMode || 'titular';
  const modeLabel = getAssignmentModeLabel(modeKey);

  dom.memberDetailAvatar.textContent = getInitials(profile.name);
  dom.memberDetailAvatar.style.background = colors.bg;
  dom.memberDetailAvatar.style.color = colors.fg;
  dom.memberDetailName.textContent = profile.name;
  if (dom.memberDetailEmployeeCode) {
    const code = String(profile.employeeCode || '').trim();
    dom.memberDetailEmployeeCode.textContent = code;
    dom.memberDetailEmployeeCode.hidden = !code;
  }
  dom.memberDetailLevelBadge.textContent = levelLabel;
  dom.memberDetailLevelBadge.className = `org-level-badge org-level-badge--${levelKey}`;
  dom.memberDetailKind.textContent = modeLabel;
  dom.memberDetailKind.className = `org-mode-pill org-mode-pill--${modeKey}`;
  dom.memberDetailMeta.textContent = [profile.role, profile.specialty]
    .filter(Boolean)
    .join(' · ');

  const emailChip = profile.email
    ? `<a class="contact-chip" href="mailto:${escapeHtml(profile.email)}" title="Enviar correo">
         <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"></rect><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"></path></svg>
         <span>${escapeHtml(profile.email)}</span>
       </a>`
    : `<span class="contact-chip"><span class="contact-chip__label">Correo:</span> <span>—</span></span>`;

  const phoneClean = String(profile.phone || '').replace(/[^\d+]/g, '');
  const phoneChip = profile.phone
    ? `<a class="contact-chip contact-chip--mono" href="tel:${escapeHtml(phoneClean)}" title="Llamar al teléfono">
         <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
         <span>${escapeHtml(profile.phone)}</span>
       </a>`
    : `<span class="contact-chip contact-chip--mono"><span class="contact-chip__label">Tel:</span> <span>—</span></span>`;

  const extChip = `<span class="contact-chip contact-chip--mono" title="Extensión interna">
      <span class="contact-chip__label">Ext.</span>
      <span>${escapeHtml(profile.extension || '—')}</span>
    </span>`;

  dom.memberDetailContact.innerHTML = `${emailChip}${phoneChip}${extChip}`;

  dom.memberDetailKpis.innerHTML = `
    <div class="member-detail-kpi-box">
      <div class="mini-stat__label">Asignadas</div>
      <div class="mini-stat__val">${stats.total}</div>
    </div>
    <div class="member-detail-kpi-box">
      <div class="mini-stat__label">Activas</div>
      <div class="mini-stat__val">${stats.active}</div>
    </div>
    <div class="member-detail-kpi-box">
      <div class="mini-stat__label">Críticas abiertas</div>
      <div class="mini-stat__val ${stats.criticalOpen > 0 ? 'mini-stat__val--danger' : ''}">${stats.criticalOpen}</div>
    </div>
    <div class="member-detail-kpi-box">
      <div class="mini-stat__label">Subtareas</div>
      <div class="mini-stat__val">${stats.subtasksDone}/${stats.subtasksTotal}</div>
    </div>
    <div class="member-detail-kpi-box">
      <div class="mini-stat__label">Completado</div>
      <div class="mini-stat__val mini-stat__val--emerald">${stats.pct}%</div>
    </div>
  `;

  const visibleItems = stats.memberItems.filter((item) => {
    if (state.memberDetailTaskFilter === 'open') return item.status !== 'resuelto';
    if (state.memberDetailTaskFilter === 'resuelto') return item.status === 'resuelto';
    return true;
  });

  const canSeeMemberCal = canCurrentUserViewCalendarFor(profile.name);
  if (state.memberDetailView === 'calendar' && !canSeeMemberCal) {
    state.memberDetailView = 'list';
  }
  updateMemberDetailViewButtons();

  if (state.memberDetailView === 'calendar') {
    dom.memberDetailList.innerHTML = buildCalendarHtml({
      focusDateIso: state.memberCalendarFocusDate,
      mode: state.memberCalendarMode,
      items: visibleItems,
      assigneeName: profile.name,
      scope: 'member',
    });
  } else if (state.memberDetailView === 'kanban') {
    const statuses = Object.keys(STATUS_CONFIG);
    dom.memberDetailList.innerHTML = `
      <div class="member-kanban-board">
        ${statuses
          .map((statusKey) => {
            const colItems = visibleItems.filter((item) => item.status === statusKey);
            const cardsHtml =
              colItems.length === 0
                ? '<div class="column-empty" style="padding:18px 8px">Sin tareas</div>'
                : colItems
                    .map((item) => {
                      const overdue = isOverdue(item);
                      return `
                        <article class="member-kanban-card" draggable="true" data-id="${escapeHtml(item.id)}">
                          <div class="sheet-task-row__tags">
                            <span class="code-chip">${escapeHtml(item.code)}</span>
                            <span class="badge badge--${escapeHtml(item.type)}">${escapeHtml(TYPE_CONFIG[item.type].label)}</span>
                            <span class="prio-badge prio-badge--${escapeHtml(item.priority)}">${escapeHtml(PRIORITY_CONFIG[item.priority].label)}</span>
                            ${buildAttachmentPillHtml(item)}
                          </div>
                          <h4 class="member-kanban-card__title" data-action="edit" data-id="${escapeHtml(item.id)}" title="Abrir tarea y ver subtareas">
                            ${escapeHtml(item.title)}
                          </h4>
                          ${buildEntityChipHtml(item, { extraClass: 'entity-chip--card' })}
                          ${
                            item.dueDate
                              ? `<span class="due-date ${overdue ? 'due-date--overdue' : ''}" style="align-self:flex-start">${escapeHtml(item.dueDate)}</span>`
                              : ''
                          }
                          <div class="member-kanban-card__footer">
                            <select class="status-select" data-action="status" data-id="${escapeHtml(item.id)}" aria-label="Estado de ${escapeHtml(item.code)}">
                              ${buildStatusOptionsHtml(item.status)}
                            </select>
                            <button type="button" class="icon-btn icon-btn--subtle" data-action="edit" data-id="${escapeHtml(item.id)}" title="Abrir tarea y subtareas">
                              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M12 20h9"></path>
                                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
                              </svg>
                            </button>
                          </div>
                        </article>
                      `;
                    })
                    .join('');

            return `
              <section class="member-kanban-col" data-member-kanban-status="${statusKey}">
                <header class="member-kanban-col__head">
                  <span class="member-kanban-col__title">
                    <span class="status-dot status-dot--${statusKey}"></span>
                    <span>${escapeHtml(STATUS_CONFIG[statusKey].label)}</span>
                  </span>
                  <span class="code-chip">${colItems.length}</span>
                </header>
                <div class="member-kanban-col__body">${cardsHtml}</div>
              </section>
            `;
          })
          .join('')}
      </div>
    `;
  } else if (visibleItems.length === 0) {
    dom.memberDetailList.innerHTML =
      '<div class="column-empty">No hay registros en este filtro para este miembro.</div>';
  } else {
    dom.memberDetailList.innerHTML = visibleItems
      .map((item) => {
        const overdue = isOverdue(item);
        return `
          <article class="detail-task-card">
            <header class="detail-task-card__header">
              <div class="detail-task-card__info">
                <div class="sheet-task-row__tags">
                  <span class="code-chip">${escapeHtml(item.code)}</span>
                  <span class="badge badge--${escapeHtml(item.type)}">${escapeHtml(TYPE_CONFIG[item.type].label)}</span>
                  <span class="prio-badge prio-badge--${escapeHtml(item.priority)}">${escapeHtml(PRIORITY_CONFIG[item.priority].label)}</span>
                  ${buildEntityChipHtml(item)}
                  ${buildAttachmentPillHtml(item)}
                  ${
                    item.dueDate
                      ? `<span class="due-date ${overdue ? 'due-date--overdue' : ''}">${escapeHtml(item.dueDate)}</span>`
                      : ''
                  }
                </div>
                <h3 class="detail-task-card__title" data-action="edit" data-id="${escapeHtml(item.id)}" title="Pulsa para abrir la tarea y gestionar sus subtareas">
                  ${escapeHtml(item.title)}
                </h3>
                ${item.description ? `<p class="detail-task-card__desc">${escapeHtml(item.description)}</p>` : ''}
                <div>
                  <button type="button" class="detail-task-card__link" data-action="edit" data-id="${escapeHtml(item.id)}">
                    Abrir tarea y subtareas →
                  </button>
                </div>
              </div>
              <div class="detail-task-card__controls">
                <select class="status-select" data-action="status" data-id="${escapeHtml(item.id)}" aria-label="Estado de ${escapeHtml(item.code)}">
                  ${buildStatusOptionsHtml(item.status)}
                </select>
                <button type="button" class="icon-btn" data-action="edit" data-id="${escapeHtml(item.id)}" title="Abrir tarea">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M12 20h9"></path>
                    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
                  </svg>
                </button>
              </div>
            </header>
          </article>
        `;
      })
      .join('');
  }

  dom.btnEditMemberFromDetail.dataset.profileId = profile.id;
}

function updateMemberDetailViewButtons() {
  const canSeeCal = canCurrentUserViewCalendarFor(state.memberDetailName);
  const mode = ['list', 'kanban', 'calendar'].includes(state.memberDetailView)
    ? state.memberDetailView === 'calendar' && !canSeeCal
      ? 'list'
      : state.memberDetailView
    : 'list';
  if (dom.btnMemberViewList) {
    dom.btnMemberViewList.classList.toggle('is-active', mode === 'list');
    dom.btnMemberViewList.setAttribute('aria-pressed', String(mode === 'list'));
  }
  if (dom.btnMemberViewKanban) {
    dom.btnMemberViewKanban.classList.toggle('is-active', mode === 'kanban');
    dom.btnMemberViewKanban.setAttribute('aria-pressed', String(mode === 'kanban'));
  }
  if (dom.btnMemberViewCalendar) {
    dom.btnMemberViewCalendar.hidden = !canSeeCal;
    dom.btnMemberViewCalendar.classList.toggle('is-active', mode === 'calendar');
    dom.btnMemberViewCalendar.setAttribute('aria-pressed', String(mode === 'calendar'));
  }
}

function openMemberDetailModal(memberName, initialView = null) {
  state.memberDetailName = memberName;
  state.memberDetailTaskFilter = 'all';
  if (initialView && ['list', 'kanban', 'calendar'].includes(initialView)) {
    state.memberDetailView =
      initialView === 'calendar' && !canCurrentUserViewCalendarFor(memberName) ? 'list' : initialView;
  } else if (state.memberDetailView === 'calendar' && !canCurrentUserViewCalendarFor(memberName)) {
    state.memberDetailView = 'list';
  }
  document
    .querySelectorAll('[data-member-task-filter]')
    .forEach((b) => b.classList.toggle('is-active', b.dataset.memberTaskFilter === 'all'));
  updateMemberDetailViewButtons();
  renderMemberDetailModalContent(memberName);
  dom.memberDetailBackdrop.hidden = false;
}

function closeMemberDetailModal() {
  dom.memberDetailBackdrop.hidden = true;
  state.memberDetailName = null;
}

function openConfirmDialog({ title, text, buttonLabel = 'Eliminar', onConfirm }) {
  dom.confirmModalTitle.textContent = title;
  dom.confirmModalText.textContent = text;
  dom.btnApproveConfirm.textContent = buttonLabel;
  state.confirmAction = onConfirm;
  dom.confirmModalBackdrop.hidden = false;
  dom.btnApproveConfirm.focus();
}

function closeConfirmModal() {
  dom.confirmModalBackdrop.hidden = true;
  state.confirmAction = null;
}

/* ==========================================================================
   Eventos y Drag & Drop
   ========================================================================== */

function updateViewSwitchButtons() {
  dom.btnViewKanban.classList.toggle('is-active', state.view === 'kanban');
  dom.btnViewKanban.setAttribute('aria-pressed', String(state.view === 'kanban'));
  dom.btnViewList.classList.toggle('is-active', state.view === 'list');
  dom.btnViewList.setAttribute('aria-pressed', String(state.view === 'list'));
}

function setupKanbanDropZones() {
  document.querySelectorAll('.kanban-column').forEach((column) => {
    const targetStatus = column.dataset.status;

    column.addEventListener('dragover', (event) => {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      column.classList.add('is-drag-over');
    });

    column.addEventListener('dragleave', (event) => {
      if (!column.contains(event.relatedTarget)) {
        column.classList.remove('is-drag-over');
      }
    });

    column.addEventListener('drop', async (event) => {
      event.preventDefault();
      column.classList.remove('is-drag-over');
      const droppedId = event.dataTransfer.getData('text/plain') || state.draggedItemId;
      if (!droppedId) return;
      await handleStatusChange(droppedId, targetStatus);
    });
  });
}

function bindEvents() {
  // Navegación sidebar
  document.querySelectorAll('.nav-item[data-section]').forEach((btn) => {
    btn.addEventListener('click', () => setActiveSection(btn.dataset.section));
  });

  // Selector de temas (sidebar y Configuración)
  document.querySelectorAll('[data-theme-select]').forEach((btn) => {
    btn.addEventListener('click', () => handleThemeSelect(btn.dataset.themeSelect));
  });

  dom.btnOpenSidebar.addEventListener('click', openMobileSidebar);
  dom.btnCloseSidebar.addEventListener('click', closeMobileSidebar);
  dom.sidebarOverlay.addEventListener('click', closeMobileSidebar);

  // Acciones rápidas y controles de la sección Resumen
  dom.btnDashNewTask.addEventListener('click', () => openCreateModal({ defaultType: 'tarea' }));
  dom.btnDashNewBug.addEventListener('click', () => openCreateModal({ defaultType: 'incidencia' }));
  if (dom.btnDashNewNote) dom.btnDashNewNote.addEventListener('click', () => openCreateNoteModal());
  if (dom.btnDashCardNewNote) dom.btnDashCardNewNote.addEventListener('click', () => openCreateNoteModal());

  if (dom.btnDashCalToday) {
    dom.btnDashCalToday.addEventListener('click', () => {
      state.calendarFocusDate = getTodayIso();
      state.calendarMode = 'day';
      setActiveSection('calendario');
    });
  }
  if (dom.btnDashCalWorkweek) {
    dom.btnDashCalWorkweek.addEventListener('click', () => {
      state.calendarFocusDate = getTodayIso();
      state.calendarMode = 'workweek';
      setActiveSection('calendario');
    });
  }
  if (dom.dashCalWeekStrip) {
    dom.dashCalWeekStrip.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-dash-cal-day]');
      if (!btn) return;
      state.calendarFocusDate = btn.dataset.dashCalDay;
      state.calendarMode = 'day';
      setActiveSection('calendario');
    });
  }
  if (dom.dashCalUpcomingList) {
    dom.dashCalUpcomingList.addEventListener('click', (e) => {
      const row = e.target.closest('[data-dash-open-item]');
      if (!row) return;
      openEditModal(row.dataset.dashOpenItem);
    });
  }
  if (dom.dashNotesPreview) {
    dom.dashNotesPreview.addEventListener('click', (e) => {
      if (e.target.closest('[data-dash-create-note]')) {
        openCreateNoteModal();
        return;
      }
      const noteBtn = e.target.closest('[data-dash-open-note]');
      if (!noteBtn) return;
      openEditNoteModal(noteBtn.dataset.dashOpenNote);
    });
  }

  document.querySelectorAll('[data-jump-section]').forEach((btn) => {
    btn.addEventListener('click', () => setActiveSection(btn.dataset.jumpSection));
  });

  dom.chartTypeSwitch.querySelectorAll('[data-chart-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.chartType = btn.dataset.chartType;
      dom.chartTypeSwitch
        .querySelectorAll('[data-chart-type]')
        .forEach((b) => b.classList.toggle('is-active', b === btn));
      renderPhaseLineChart();
    });
  });

  dom.chartRangeSwitch.querySelectorAll('[data-chart-range]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.chartRange = Number.parseInt(btn.dataset.chartRange, 10) || 14;
      dom.chartRangeSwitch
        .querySelectorAll('[data-chart-range]')
        .forEach((b) => b.classList.toggle('is-active', b === btn));
      renderPhaseLineChart();
    });
  });

  dom.chartPhaseLegend.querySelectorAll('[data-chart-phase]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const phase = btn.dataset.chartPhase;
      state.chartPhases[phase] = !state.chartPhases[phase];
      btn.classList.toggle('is-active', state.chartPhases[phase]);
      renderPhaseLineChart();
    });
  });

  // ========================================================================
  // Eventos Sección Estadísticas
  // ========================================================================
  if (dom.statsSectionFilter) {
    dom.statsSectionFilter.addEventListener('change', () => {
      state.statsSectionFilter = dom.statsSectionFilter.value || 'all';
      renderEstadisticasSection();
    });
  }
  if (dom.statsTypeSwitch) {
    dom.statsTypeSwitch.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-stats-type]');
      if (!btn) return;
      state.statsTypeFilter = btn.dataset.statsType || 'all';
      dom.statsTypeSwitch.querySelectorAll('[data-stats-type]').forEach((b) => {
        b.classList.toggle('is-active', b === btn);
      });
      // Sincronizar también el selector de tipo de la gráfica de líneas
      state.chartType = state.statsTypeFilter;
      if (dom.chartTypeSwitch) {
        dom.chartTypeSwitch.querySelectorAll('[data-chart-type]').forEach((b) => {
          b.classList.toggle('is-active', b.dataset.chartType === state.chartType);
        });
      }
      renderEstadisticasSection();
    });
  }
  if (dom.btnStatsPdfReport) {
    dom.btnStatsPdfReport.addEventListener('click', () => {
      openPdfReportModal({
        mode: 'section',
        target: state.statsSectionFilter || 'all',
        typeFilter: state.statsTypeFilter || 'all',
      });
    });
  }
  if (dom.btnExportStatsCsv) {
    dom.btnExportStatsCsv.addEventListener('click', handleExportStatsCsv);
  }
  if (dom.btnDashOpenPdfModal) {
    dom.btnDashOpenPdfModal.addEventListener('click', () => {
      openPdfReportModal({ mode: 'user', target: 'all' });
    });
  }
  if (dom.btnTeamPdfReport) {
    dom.btnTeamPdfReport.addEventListener('click', () => {
      const hasSection = state.teamFilterSection && state.teamFilterSection !== 'all';
      openPdfReportModal({
        mode: hasSection ? 'section' : 'user',
        target: hasSection ? state.teamFilterSection : 'all',
      });
    });
  }
  if (dom.btnMemberDetailPdf) {
    dom.btnMemberDetailPdf.addEventListener('click', () => {
      if (state.memberDetailName) {
        handleQuickMemberPdf(state.memberDetailName, state.memberDetailTaskFilter || 'all');
      }
    });
  }
  if (dom.statsMemberBars) {
    dom.statsMemberBars.addEventListener('click', (e) => {
      const openMember = e.target.closest('[data-open-member]');
      if (!openMember) return;
      openMemberDetailModal(openMember.dataset.openMember);
    });
  }
  if (dom.statsTopEntities) {
    dom.statsTopEntities.addEventListener('click', (e) => {
      const entBtn = e.target.closest('[data-stats-entity-code]');
      if (!entBtn) return;
      const code = entBtn.dataset.statsEntityCode;
      state.filters = { query: '', type: 'all', assignee: 'all', entity: code, priority: 'all', status: 'all' };
      dom.searchInput.value = '';
      dom.filterType.value = 'all';
      dom.filterAssignee.value = 'all';
      dom.filterPriority.value = 'all';
      syncEntityFilterSelect();
      if (dom.filterEntity) dom.filterEntity.value = code;
      setActiveSection('tablero');
    });
  }

  dom.sectionResumen.addEventListener('click', (event) => {
    const prioBtn = event.target.closest('[data-filter-priority]');
    if (prioBtn) {
      const prio = prioBtn.dataset.filterPriority;
      state.filters = { query: '', type: 'all', assignee: 'all', entity: 'all', priority: prio, status: 'all' };
      dom.searchInput.value = '';
      dom.filterType.value = 'all';
      dom.filterAssignee.value = 'all';
      if (dom.filterEntity) dom.filterEntity.value = 'all';
      dom.filterPriority.value = prio;
      setActiveSection('tablero');
      return;
    }

    const openMember = event.target.closest('[data-open-member]');
    if (openMember) {
      openMemberDetailModal(openMember.dataset.openMember);
      return;
    }

    const editEl = event.target.closest('[data-action="edit"]');
    if (editEl) {
      openEditModal(editEl.dataset.id);
    }
  });

  dom.sectionResumen.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const urgentRow = event.target.closest('.urgent-row[data-action="edit"]');
    if (!urgentRow) return;
    event.preventDefault();
    openEditModal(urgentRow.dataset.id);
  });

  // Cambio de vista Kanban / Lista
  [dom.btnViewKanban, dom.btnViewList].forEach((btn) => {
    btn.addEventListener('click', () => {
      state.view = btn.dataset.view;
      updateViewSwitchButtons();
      renderAll();
    });
  });

  // Filtros tablero
  dom.searchInput.addEventListener('input', (e) => {
    state.filters.query = e.target.value;
    renderAll();
  });
  dom.filterType.addEventListener('change', (e) => {
    state.filters.type = e.target.value;
    renderAll();
  });
  dom.filterAssignee.addEventListener('change', (e) => {
    if (!isCurrentUserServiceChief()) {
      state.filters.assignee = 'all';
      syncBoardAssigneeFilterUi();
      renderAll();
      return;
    }
    state.filters.assignee = e.target.value;
    renderAll();
  });
  if (dom.filterEntity) {
    dom.filterEntity.addEventListener('change', (e) => {
      state.filters.entity = e.target.value;
      renderAll();
    });
  }
  dom.filterPriority.addEventListener('change', (e) => {
    state.filters.priority = e.target.value;
    renderAll();
  });
  if (dom.statusQuickFilterBar) {
    dom.statusQuickFilterBar.querySelectorAll('[data-status-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextStatus = btn.dataset.statusFilter || 'all';
        state.filters.status = nextStatus;
        if (nextStatus !== 'all') {
          state.view = 'list';
          updateViewSwitchButtons();
        }
        renderAll();
      });
    });
  }
  dom.btnClearFilters.addEventListener('click', () => {
    state.filters = { query: '', type: 'all', assignee: 'all', entity: 'all', priority: 'all', status: 'all' };
    dom.searchInput.value = '';
    dom.filterType.value = 'all';
    dom.filterAssignee.value = 'all';
    if (dom.filterEntity) dom.filterEntity.value = 'all';
    dom.filterPriority.value = 'all';
    renderAll();
  });

  // Sección Entidades: búsqueda, filtros por categoría y acciones por fila
  dom.entitySearchInput.addEventListener('input', (e) => {
    state.entitySearch = e.target.value;
    renderEntitiesSection();
  });

  document.querySelectorAll('[data-entity-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.entityFilter = btn.dataset.entityFilter;
      syncEntityFilterPills();
      renderEntitiesSection();
    });
  });

  dom.btnAddEntity.addEventListener('click', () => openEntityModal(null));

  dom.entitiesTableBody.addEventListener('click', (event) => {
    const showAllBtn = event.target.closest('[data-entity-show-all]');
    if (showAllBtn) {
      state.entityFilter = 'all';
      syncEntityFilterPills();
      renderEntitiesSection();
      return;
    }
    const newTaskBtn = event.target.closest('[data-entity-new-task]');
    if (newTaskBtn) {
      openCreateModal({ defaultType: 'tarea', defaultEntityCode: newTaskBtn.dataset.entityNewTask });
      return;
    }
    const viewTasksBtn = event.target.closest('[data-entity-view-tasks]');
    if (viewTasksBtn) {
      const code = viewTasksBtn.dataset.entityViewTasks;
      state.filters = { query: '', type: 'all', assignee: 'all', entity: code, priority: 'all', status: 'all' };
      dom.searchInput.value = '';
      dom.filterType.value = 'all';
      dom.filterAssignee.value = 'all';
      dom.filterPriority.value = 'all';
      syncEntityFilterSelect();
      setActiveSection('tablero');
      return;
    }
    const editBtn = event.target.closest('[data-entity-edit]');
    if (editBtn) {
      openEntityModal(editBtn.dataset.entityEdit);
    }
  });

  // Filtros sección Equipo y organigrama interactivo
  dom.teamSearchInput.addEventListener('input', (e) => {
    state.teamSearch = e.target.value;
    renderTeamSheets();
  });
  dom.teamFilterSection.addEventListener('change', (e) => {
    state.teamFilterSection = e.target.value;
    renderTeamSheets();
  });
  dom.teamFilterLevel.addEventListener('change', (e) => {
    state.teamFilterLevel = e.target.value;
    renderTeamSheets();
  });
  dom.teamFilterMode.addEventListener('change', (e) => {
    state.teamFilterMode = e.target.value;
    renderTeamSheets();
  });
  dom.orgHierarchyBanner.addEventListener('click', (event) => {
    const resetBtn = event.target.closest('[data-org-reset]');
    if (resetBtn) {
      state.teamFilterSection = 'all';
      state.teamFilterLevel = 'all';
      state.teamFilterMode = 'all';
      dom.teamFilterSection.value = 'all';
      dom.teamFilterLevel.value = 'all';
      dom.teamFilterMode.value = 'all';
      renderTeamSheets();
      return;
    }

    const secBtn = event.target.closest('[data-org-filter-section]');
    if (secBtn) {
      const targetSec = secBtn.dataset.orgFilterSection;
      state.teamFilterSection = state.teamFilterSection === targetSec ? 'all' : targetSec;
      state.teamFilterLevel = 'all';
      dom.teamFilterSection.value = state.teamFilterSection;
      dom.teamFilterLevel.value = 'all';
      renderTeamSheets();
      return;
    }

    const lvlBtn = event.target.closest('[data-org-filter-level]');
    if (lvlBtn) {
      const targetLvl = lvlBtn.dataset.orgFilterLevel;
      state.teamFilterLevel = state.teamFilterLevel === targetLvl ? 'all' : targetLvl;
      state.teamFilterSection = 'all';
      dom.teamFilterLevel.value = state.teamFilterLevel;
      dom.teamFilterSection.value = 'all';
      renderTeamSheets();
    }
  });
  dom.btnAddProfileFromTeam.addEventListener('click', () => openProfileModal(null, 'equipo'));

  // Filtros sección Colaboradores
  if (dom.collabSearchInput) {
    dom.collabSearchInput.addEventListener('input', (e) => {
      state.collabSearch = e.target.value;
      renderCollaboratorsSection();
    });
  }
  if (dom.collabFilterSection) {
    dom.collabFilterSection.addEventListener('change', (e) => {
      state.collabFilterSection = e.target.value;
      renderCollaboratorsSection();
    });
  }
  document.querySelectorAll('[data-collab-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.collabFilter = btn.dataset.collabFilter;
      document
        .querySelectorAll('[data-collab-filter]')
        .forEach((b) => b.classList.toggle('is-active', b === btn));
      renderCollaboratorsSection();
    });
  });
  dom.btnAddProfileFromCollab.addEventListener('click', () => openProfileModal(null, 'colaborador'));

  // Delegación global para interacciones en tarjetas, tablas, fichas, calendario y modal de detalle
  const interactiveContainers = [
    dom.kanbanBoard,
    dom.listView,
    dom.memberSheetsGrid,
    dom.collabList,
    dom.memberDetailList,
    dom.calendarBoardContainer,
  ].filter(Boolean);

  interactiveContainers.forEach((container) => {
    container.addEventListener('click', (event) => {
      const quickAdd = event.target.closest('[data-quick-add]');
      if (quickAdd) {
        openCreateModal({ defaultStatus: quickAdd.dataset.quickAdd });
        return;
      }

      const memberChatBtn = event.target.closest('[data-open-member-chat]');
      if (memberChatBtn) {
        openChatConversation({ memberName: memberChatBtn.dataset.openMemberChat, itemId: null });
        return;
      }

      const memberPdfBtn = event.target.closest('[data-member-pdf]');
      if (memberPdfBtn) {
        handleQuickMemberPdf(memberPdfBtn.dataset.memberPdf, 'all');
        return;
      }

      const openMemberCal = event.target.closest('[data-open-member-calendar]');
      if (openMemberCal) {
        openMemberDetailModal(openMemberCal.dataset.openMemberCalendar, 'calendar');
        return;
      }

      const openMember = event.target.closest('[data-open-member]');
      if (openMember) {
        openMemberDetailModal(openMember.dataset.openMember);
        return;
      }

      const assignMember = event.target.closest('[data-assign-member]');
      if (assignMember) {
        openCreateModal({ defaultAssignee: assignMember.dataset.assignMember });
        return;
      }

      const editProfile = event.target.closest('[data-edit-profile]');
      if (editProfile) {
        openProfileModal(editProfile.dataset.editProfile);
        return;
      }

      const actionEl = event.target.closest('[data-action]');
      if (!actionEl) return;
      const { action, id, subtaskId } = actionEl.dataset;
      if (action === 'edit') {
        openEditModal(id);
      } else if (action === 'edit-subtask') {
        openSubtaskModal({ mode: 'persisted', itemId: id, subtaskId });
      } else if (action === 'delete-subtask') {
        handleDeleteSubtask(id, subtaskId);
      } else if (action === 'delete') {
        const target = state.items.find((i) => i.id === id);
        if (!target) return;
        openConfirmDialog({
          title: 'Eliminar registro',
          text: `¿Seguro que deseas eliminar ${target.code} ("${target.title}")? Esta acción no se puede deshacer.`,
          buttonLabel: 'Eliminar',
          onConfirm: async () => {
            await storage.delete(id);
            state.items = state.items.filter((i) => i.id !== id);
            closeItemModal();
            syncAssigneeSelects();
            renderAll();
            showToast(`${target.code} eliminado`);
          },
        });
      }
    });

    container.addEventListener('change', (event) => {
      const sel = event.target.closest('select[data-action="status"]');
      if (sel) {
        handleStatusChange(sel.dataset.id, sel.value);
        return;
      }
      const subSel = event.target.closest('select[data-action="subtask-status"]');
      if (subSel) {
        handleUpdateSubtask(
          subSel.dataset.id,
          subSel.dataset.subtaskId,
          { status: subSel.value },
          { silent: true }
        );
        return;
      }
      const subToggle = event.target.closest('input[data-action="toggle-subtask"]');
      if (subToggle) {
        handleToggleSubtask(subToggle.dataset.id, subToggle.dataset.subtaskId);
      }
    });
  });

  // Creación inline de subtareas (título, comentario, estado y fecha) dentro de la ficha ampliada
  dom.memberDetailList.addEventListener('submit', async (event) => {
    const form = event.target.closest('form[data-subtask-form]');
    if (!form) return;
    event.preventDefault();
    const itemId = form.dataset.subtaskForm;
    const titleInput = form.querySelector('input[name="subtaskTitle"]');
    const commentInput = form.querySelector('input[name="subtaskComment"]');
    const statusSelect = form.querySelector('select[name="subtaskStatus"]');
    const dueInput = form.querySelector('input[name="subtaskDueDate"]');

    const title = titleInput?.value.trim();
    if (!title) return;

    const payload = {
      title,
      comment: commentInput?.value.trim() || '',
      status: statusSelect?.value || 'pendiente',
      dueDate: dueInput?.value.trim() || '',
    };

    form.reset();
    await handleAddSubtask(itemId, payload);
  });

  // Botones cabecera
  dom.btnNewItem.addEventListener('click', () => {
    if (state.section === 'notas') {
      openCreateNoteModal();
    } else if (state.section === 'proyectos') {
      openCreateProjectModal();
    } else if (state.section === 'chat') {
      openNewChatModal();
    } else if (
      state.section === 'calendario' &&
      state.calendarMember &&
      state.calendarMember !== 'all' &&
      state.calendarMember !== CALENDAR_UNLINKED_SENTINEL
    ) {
      openCreateModal({ defaultAssignee: state.calendarMember });
    } else {
      openCreateModal();
    }
  });
  dom.btnQuickExport.addEventListener('click', handleExportJson);
  dom.btnQuickImport.addEventListener('click', () => {
    if (!isCurrentUserServiceChief()) {
      showToast('Solo el Jefe de Servicio puede importar copias JSON.', { variant: 'error' });
      return;
    }
    dom.importFileInput.click();
  });
  dom.importFileInput.addEventListener('change', (e) => handleImportJsonFile(e.target.files?.[0]));

  // Configuración
  dom.settingsForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!isCurrentUserServiceChief()) {
      showToast('Solo el Jefe de Servicio puede modificar la configuración.', { variant: 'error' });
      return;
    }
    try {
      state.settings = await storage.saveSettings({
        workspaceName: dom.settingWorkspaceName.value.trim() || 'TeamFlow',
        workspaceTagline: dom.settingWorkspaceTagline.value.trim() || 'Gestión operativa de equipo',
        defaultView: dom.settingDefaultView.value,
        compactCards: dom.settingCompactCards.checked,
      });
      state.view = state.settings.defaultView;
      updateViewSwitchButtons();
      applySettingsToUi();
      showToast('Preferencias guardadas');
    } catch (error) {
      showToast(error.message, { variant: 'error' });
    }
  });

  if (dom.btnAddMyAdminEmail) {
    dom.btnAddMyAdminEmail.addEventListener('click', () => {
      if (!isCurrentUserServiceChief()) return;
      const myEmail = getLoggedInEmailClean();
      if (!myEmail || !dom.settingAdminEmails) return;
      const existing = dom.settingAdminEmails.value
        .split(/[\s,;]+/)
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      if (!existing.includes(myEmail)) {
        existing.push(myEmail);
        dom.settingAdminEmails.value = existing.join('\n');
      }
      dom.settingAdminEmails.focus();
    });
  }

  if (dom.chatAdminSettingsForm) {
    dom.chatAdminSettingsForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!isCurrentUserServiceChief() || !canEditAdminEmailsSetting()) {
        showToast('Solo el Jefe de Servicio puede modificar los administradores.', { variant: 'error' });
        return;
      }
      const raw = dom.settingAdminEmails?.value || '';
      const emails = raw
        .split(/[\s,;]+/)
        .map((s) => s.trim().toLowerCase())
        .filter((s) => s && s.includes('@'));
      try {
        state.settings = await storage.saveSettings({ adminEmails: emails });
        applySettingsToUi();
        await refreshChatMessages({ silent: true });
        await refreshProjects({ silent: true });
        try {
          state.notes = await storage.getNotes();
        } catch {
          // Mantener notas actuales si falla el refresco silencioso
        }
        renderAll();
        showToast(
          emails.length > 0
            ? `Administradores guardados (${emails.length}) · aplicado a Chat, Notas, Calendario y Proyectos`
            : 'Lista de administradores vaciada'
        );
      } catch (error) {
        showToast(error.message || 'No se pudieron guardar los administradores.', { variant: 'error' });
      }
    });
  }

  dom.btnSettingsDownloadHtml.addEventListener('click', handleDownloadStandaloneHtml);
  dom.btnSettingsExport.addEventListener('click', handleExportJson);
  dom.btnSettingsImport.addEventListener('click', () => {
    if (!isCurrentUserServiceChief()) {
      showToast('Solo el Jefe de Servicio puede importar copias JSON.', { variant: 'error' });
      return;
    }
    dom.importFileInput.click();
  });
  dom.btnSettingsClearAll.addEventListener('click', () => {
    openConfirmDialog({
      title: 'Borrar datos y empezar de cero',
      text: 'Se eliminarán todas las tareas, incidencias, subtareas y fichas de equipo de ejemplo para dejar la aplicación limpia (se conservarán tu catálogo de Entidades, el tema visual y el nombre del espacio). Podrás restaurar los datos demo cuando quieras.',
      buttonLabel: 'Vaciar aplicación',
      onConfirm: async () => {
        await storage.clearAllData();
        closeMemberDetailModal();
        await loadInitialData();
        showToast('Aplicación limpiada: lista para empezar de cero');
      },
    });
  });
  dom.btnSettingsReset.addEventListener('click', () => {
    openConfirmDialog({
      title: 'Restaurar datos demo',
      text: 'Se reemplazarán los registros, perfiles y configuración actuales por el conjunto de demostración inicial.',
      buttonLabel: 'Restaurar',
      onConfirm: async () => {
        await storage.resetDemoData();
        closeMemberDetailModal();
        await loadInitialData();
        showToast('Datos de ejemplo restaurados');
      },
    });
  });

  // Modal Item
  dom.itemForm.addEventListener('submit', handleSaveItemForm);
  dom.btnCloseItemModal.addEventListener('click', closeItemModal);
  dom.btnCancelItemModal.addEventListener('click', closeItemModal);
  dom.itemModalBackdrop.addEventListener('click', (e) => {
    if (e.target === dom.itemModalBackdrop) closeItemModal();
  });
  dom.btnDeleteFromModal.addEventListener('click', () => {
    const id = state.editingId;
    const target = state.items.find((i) => i.id === id);
    if (!target) return;
    openConfirmDialog({
      title: 'Eliminar registro',
      text: `¿Seguro que deseas eliminar ${target.code} ("${target.title}")?`,
      buttonLabel: 'Eliminar',
      onConfirm: async () => {
        await storage.delete(id);
        state.items = state.items.filter((i) => i.id !== id);
        closeItemModal();
        syncAssigneeSelects();
        renderAll();
        showToast(`${target.code} eliminado`);
      },
    });
  });

  // Editor de subtareas dentro del modal Crear/Editar tarea
  function addDraftSubtaskFromModal() {
    const title = dom.modalSubtaskInput.value.trim();
    if (!title) return;
    const status = dom.modalSubtaskStatus.value || 'pendiente';
    state.draftSubtasks.push({
      id: `sub-draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      comment: dom.modalSubtaskComment.value.trim(),
      status,
      dueDate: dom.modalSubtaskDueDate.value.trim(),
      done: status === 'resuelto',
    });
    resetModalSubtaskComposer();
    renderModalSubtasks();
    dom.modalSubtaskInput.focus();
  }

  dom.btnAddModalSubtask.addEventListener('click', addDraftSubtaskFromModal);
  [dom.modalSubtaskInput, dom.modalSubtaskComment].forEach((inputEl) => {
    inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addDraftSubtaskFromModal();
      }
    });
  });
  dom.modalSubtasksList.addEventListener('change', (e) => {
    const toggle = e.target.closest('input[data-draft-toggle]');
    if (toggle) {
      const idx = Number.parseInt(toggle.dataset.draftToggle, 10);
      if (state.draftSubtasks[idx]) {
        state.draftSubtasks[idx].done = toggle.checked;
        state.draftSubtasks[idx].status = toggle.checked ? 'resuelto' : 'pendiente';
        renderModalSubtasks();
      }
      return;
    }
    const sel = e.target.closest('select[data-draft-status]');
    if (sel) {
      const idx = Number.parseInt(sel.dataset.draftStatus, 10);
      if (state.draftSubtasks[idx]) {
        state.draftSubtasks[idx].status = sel.value;
        state.draftSubtasks[idx].done = sel.value === 'resuelto';
        renderModalSubtasks();
      }
    }
  });
  dom.modalSubtasksList.addEventListener('click', (e) => {
    const editBtn = e.target.closest('[data-draft-edit]');
    if (editBtn) {
      const idx = Number.parseInt(editBtn.dataset.draftEdit, 10);
      openSubtaskModal({ mode: 'draft', draftIndex: idx });
      return;
    }
    const rem = e.target.closest('button[data-draft-remove]');
    if (!rem) return;
    const idx = Number.parseInt(rem.dataset.draftRemove, 10);
    state.draftSubtasks.splice(idx, 1);
    renderModalSubtasks();
  });

  // Modal Editar Subtarea (compatible con modo borrador y modo persistido)
  dom.btnCloseSubtaskModal.addEventListener('click', closeSubtaskModal);
  dom.btnCancelSubtaskModal.addEventListener('click', closeSubtaskModal);
  dom.subtaskModalBackdrop.addEventListener('click', (e) => {
    if (e.target === dom.subtaskModalBackdrop) closeSubtaskModal();
  });

  dom.subtaskEditForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const ctx = state.editingSubtask;
    if (!ctx) return;

    const title = dom.subtaskEditTitle.value.trim();
    if (!title) {
      dom.subtaskEditTitle.focus();
      return;
    }

    const patch = {
      title,
      comment: dom.subtaskEditComment.value.trim(),
      status: dom.subtaskEditStatus.value,
      dueDate: dom.subtaskEditDueDate.value.trim(),
      done: dom.subtaskEditStatus.value === 'resuelto',
    };

    if (ctx.mode === 'draft') {
      if (state.draftSubtasks[ctx.draftIndex]) {
        state.draftSubtasks[ctx.draftIndex] = {
          ...state.draftSubtasks[ctx.draftIndex],
          ...patch,
        };
        renderModalSubtasks();
      }
      closeSubtaskModal();
      showToast('Subtarea actualizada');
    } else {
      await handleUpdateSubtask(ctx.itemId, ctx.subtaskId, patch);
      closeSubtaskModal();
    }
  });

  dom.btnDeleteSubtaskFromModal.addEventListener('click', async () => {
    const ctx = state.editingSubtask;
    if (!ctx) return;
    if (ctx.mode === 'draft') {
      state.draftSubtasks.splice(ctx.draftIndex, 1);
      renderModalSubtasks();
      closeSubtaskModal();
      showToast('Subtarea eliminada');
    } else {
      await handleDeleteSubtask(ctx.itemId, ctx.subtaskId);
      closeSubtaskModal();
    }
  });

  // Selector editable inline
  dom.btnToggleInlineMember.addEventListener('click', () => {
    dom.inlineMemberBox.hidden = !dom.inlineMemberBox.hidden;
    if (!dom.inlineMemberBox.hidden) dom.inlineMemberInput.focus();
  });

  async function saveInlineMember() {
    const name = dom.inlineMemberInput.value.trim();
    if (!name) return;
    try {
      await storage.addTeamMember(name);
      state.profiles = await storage.getTeamProfiles();
      syncAssigneeSelects(name);
      dom.inlineMemberInput.value = '';
      dom.inlineMemberBox.hidden = true;
      dom.itemAssigneeError.hidden = true;
      renderAll();
      showToast(`Miembro "${name}" añadido al equipo`);
    } catch (error) {
      showToast(error.message, { variant: 'error' });
    }
  }
  dom.btnSaveInlineMember.addEventListener('click', saveInlineMember);
  dom.inlineMemberInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      saveInlineMember();
    }
  });

  // Modal Perfil
  dom.btnCloseProfileModal.addEventListener('click', closeProfileModal);
  dom.btnCancelProfileModal.addEventListener('click', closeProfileModal);
  dom.profileModalBackdrop.addEventListener('click', (e) => {
    if (e.target === dom.profileModalBackdrop) closeProfileModal();
  });

  dom.profileSectionUnit.addEventListener('change', () => {
    const sec = dom.profileSectionUnit.value;
    syncProfileNegociadoOptions(sec);
    dom.profileReportsTo.value = suggestReportsTo(dom.profilePositionLevel.value, sec);
  });

  dom.profilePositionLevel.addEventListener('change', () => {
    const lvl = dom.profilePositionLevel.value;
    if (lvl === 'jefe_servicio') {
      dom.profileSectionUnit.value = 'Dirección del Servicio';
      dom.profileAssignmentMode.value = 'titular';
    } else if (lvl === 'jefe_seccion' && dom.profileSectionUnit.value === 'Dirección del Servicio') {
      dom.profileSectionUnit.value = 'Gestión Tributaria';
      dom.profileAssignmentMode.value = 'titular';
    } else if (lvl === 'administrativo' && dom.profileAssignmentMode.value === 'titular') {
      dom.profileAssignmentMode.value = 'itinerante';
    }
    const sec = dom.profileSectionUnit.value;
    syncProfileNegociadoOptions(sec);
    if (lvl === 'jefe_seccion') {
      dom.profileNegociadoUnit.value = 'Jefatura de Sección';
    } else if (lvl === 'jefe_negociado') {
      const firstNeg = (ORG_STRUCTURE[sec] || []).find((u) => u.startsWith('Negociado'));
      if (firstNeg) dom.profileNegociadoUnit.value = firstNeg;
    }
    dom.profileReportsTo.value = suggestReportsTo(lvl, sec);
  });

  dom.profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = dom.profileName.value.trim();
    if (!name) return;
    const collaboratingSections = Array.from(
      dom.profileCollabSections.querySelectorAll('input[name="collabSection"]:checked')
    ).map((cb) => cb.value);

    try {
      await storage.saveTeamProfile({
        id: state.editingProfileId || undefined,
        employeeCode: dom.profileEmployeeCode.value.trim(),
        name,
        role: dom.profileRole.value.trim(),
        kind: dom.profileKind.value,
        specialty: dom.profileSpecialty.value.trim(),
        email: dom.profileEmail.value.trim(),
        phone: dom.profilePhone.value.trim(),
        extension: dom.profileExtension.value.trim(),
        positionLevel: dom.profilePositionLevel.value,
        sectionUnit: dom.profileSectionUnit.value,
        negociadoUnit: dom.profileNegociadoUnit.value,
        assignmentMode: dom.profileAssignmentMode.value,
        reportsTo: dom.profileReportsTo.value.trim(),
        collaboratingSections,
      });
      state.profiles = await storage.getTeamProfiles();
      state.items = await storage.getAll();
      syncAssigneeSelects();
      closeProfileModal();
      renderAll();
      showToast(`Ficha de "${name}" guardada`);
    } catch (error) {
      showToast(error.message, { variant: 'error' });
    }
  });

  dom.btnDeleteProfile.addEventListener('click', () => {
    const id = state.editingProfileId;
    const profile = state.profiles.find((p) => p.id === id);
    if (!profile) return;
    openConfirmDialog({
      title: 'Eliminar perfil',
      text: `¿Eliminar a "${profile.name}" del directorio? Sus tareas históricas permanecerán en el tablero.`,
      buttonLabel: 'Eliminar',
      onConfirm: async () => {
        state.profiles = await storage.deleteTeamProfile(profile.id);
        closeProfileModal();
        closeMemberDetailModal();
        syncAssigneeSelects();
        renderAll();
        showToast(`Perfil de "${profile.name}" eliminado`);
      },
    });
  });

  // Modal Ficha Detallada Miembro
  dom.btnCloseMemberDetail.addEventListener('click', closeMemberDetailModal);
  dom.btnDoneMemberDetail.addEventListener('click', closeMemberDetailModal);
  dom.memberDetailBackdrop.addEventListener('click', (e) => {
    if (e.target === dom.memberDetailBackdrop) closeMemberDetailModal();
  });
  dom.btnAssignToMemberDetail.addEventListener('click', () => {
    const targetName = state.memberDetailName;
    openCreateModal({ defaultAssignee: targetName });
  });
  dom.btnEditMemberFromDetail.addEventListener('click', () => {
    const pid = dom.btnEditMemberFromDetail.dataset.profileId;
    const profile = state.profiles.find((p) => p.id === pid);
    if (profile) {
      openProfileModal(profile.id);
    } else if (state.memberDetailName) {
      openProfileModal(null, 'equipo');
      dom.profileName.value = state.memberDetailName;
    }
  });
  document.querySelectorAll('[data-member-task-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.memberDetailTaskFilter = btn.dataset.memberTaskFilter;
      document
        .querySelectorAll('[data-member-task-filter]')
        .forEach((b) => b.classList.toggle('is-active', b === btn));
      if (state.memberDetailName) renderMemberDetailModalContent(state.memberDetailName);
    });
  });

  document.querySelectorAll('[data-member-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextView = btn.dataset.memberView;
      if (nextView === 'calendar' && !canCurrentUserViewCalendarFor(state.memberDetailName)) {
        showToast('Solo el propio usuario o un administrador puede consultar este calendario.', { variant: 'error' });
        return;
      }
      state.memberDetailView = ['list', 'kanban', 'calendar'].includes(nextView) ? nextView : 'list';
      updateMemberDetailViewButtons();
      if (state.memberDetailName) renderMemberDetailModalContent(state.memberDetailName);
    });
  });

  // ========================================================================
  // Eventos Sección Calendario y Calendario Individual en Ficha
  // ========================================================================
  if (dom.calendarMemberSelect) {
    dom.calendarMemberSelect.addEventListener('change', () => {
      if (!isCurrentUserChatAdmin()) {
        renderCalendarSection();
        return;
      }
      state.calendarMember = dom.calendarMemberSelect.value;
      renderCalendarSection();
    });
  }
  if (dom.btnCalendarMyTasks) {
    dom.btnCalendarMyTasks.addEventListener('click', () => {
      const myName = resolveLoggedInMemberName();
      if (myName) {
        state.calendarMember = myName;
        renderCalendarSection();
      }
    });
  }
  if (dom.calendarStatusSwitch) {
    dom.calendarStatusSwitch.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cal-status]');
      if (!btn) return;
      state.calendarStatusFilter = btn.dataset.calStatus;
      dom.calendarStatusSwitch.querySelectorAll('[data-cal-status]').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.calStatus === state.calendarStatusFilter);
      });
      renderCalendarSection();
    });
  }
  if (dom.calendarTypeFilter) {
    dom.calendarTypeFilter.addEventListener('change', () => {
      state.calendarTypeFilter = dom.calendarTypeFilter.value;
      renderCalendarSection();
    });
  }
  if (dom.btnExportCalendarIcs) {
    dom.btnExportCalendarIcs.addEventListener('click', () => {
      const member = ensureCalendarMemberSelection();
      if (member === CALENDAR_UNLINKED_SENTINEL) {
        showToast('Vincula tu correo a tu ficha de Equipo para exportar tu calendario.', { variant: 'error' });
        return;
      }
      const label = member === 'all' ? 'equipo' : member;
      exportCalendarToIcs(getCalendarScopedItems(), label);
    });
  }

  // Navegación, cambio de vista (Mes / L-V / Día), alta rápida, exportación y Drag & Drop en Supabase
  [dom.calendarBoardContainer, dom.memberDetailList].filter(Boolean).forEach((calHost) => {
    calHost.addEventListener('click', (event) => {
      const modeBtn = event.target.closest('[data-cal-mode]');
      if (modeBtn) {
        const scope = modeBtn.dataset.calScope || 'main';
        setCalendarMode(scope, modeBtn.dataset.calMode);
        return;
      }

      const openDayBtn = event.target.closest('[data-cal-open-day]');
      if (openDayBtn) {
        const scope = openDayBtn.dataset.calScope || 'main';
        setCalendarFocusDate(scope, openDayBtn.dataset.calOpenDay, 'day');
        return;
      }

      const navBtn = event.target.closest('[data-cal-nav]');
      if (navBtn) {
        const scope = navBtn.dataset.calScope || 'main';
        const dir = navBtn.dataset.calNav;
        if (dir === 'prev') shiftCalendarPeriod(scope, -1);
        else if (dir === 'next') shiftCalendarPeriod(scope, 1);
        else if (dir === 'today') jumpCalendarToToday(scope);
        return;
      }

      const addDateBtn = event.target.closest('[data-cal-add-date]');
      if (addDateBtn) {
        const dateIso = addDateBtn.dataset.calAddDate;
        const assignee = addDateBtn.dataset.calAddAssignee || null;
        openCreateModal({ defaultAssignee: assignee, defaultDueDate: dateIso });
        return;
      }

      const exportMemberBtn = event.target.closest('[data-cal-export-member]');
      if (exportMemberBtn) {
        const name = exportMemberBtn.dataset.calExportMember || state.memberDetailName || 'miembro';
        const memberItems = state.items.filter(
          (i) => String(i.assignee || '').toLowerCase() === String(name).toLowerCase()
        );
        exportCalendarToIcs(memberItems, name);
      }
    });

    calHost.addEventListener('change', (event) => {
      const picker = event.target.closest('[data-cal-date-picker]');
      if (!picker || !picker.value) return;
      const scope = picker.dataset.calDatePicker || 'main';
      setCalendarFocusDate(scope, picker.value, 'day');
    });

    calHost.addEventListener('dragstart', (event) => {
      const draggableItem = event.target.closest('[data-cal-item-id]');
      if (!draggableItem) return;
      state.draggedItemId = draggableItem.dataset.calItemId;
      draggableItem.classList.add('is-dragging');
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', draggableItem.dataset.calItemId);
      }
    });

    calHost.addEventListener('dragend', (event) => {
      const draggableItem = event.target.closest('[data-cal-item-id]');
      if (draggableItem) draggableItem.classList.remove('is-dragging');
      calHost.querySelectorAll('.cal-day.is-drag-over').forEach((cell) => cell.classList.remove('is-drag-over'));
      state.draggedItemId = null;
    });

    calHost.addEventListener('dragover', (event) => {
      const dayCell = event.target.closest('[data-cal-drop-date]');
      if (!dayCell || !state.draggedItemId) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
      dayCell.classList.add('is-drag-over');
    });

    calHost.addEventListener('dragleave', (event) => {
      const dayCell = event.target.closest('[data-cal-drop-date]');
      if (!dayCell) return;
      if (!dayCell.contains(event.relatedTarget)) {
        dayCell.classList.remove('is-drag-over');
      }
    });

    calHost.addEventListener('drop', async (event) => {
      const dayCell = event.target.closest('[data-cal-drop-date]');
      if (!dayCell) return;
      event.preventDefault();
      dayCell.classList.remove('is-drag-over');
      const targetDate = dayCell.dataset.calDropDate;
      const droppedId = event.dataTransfer?.getData('text/plain') || state.draggedItemId;
      state.draggedItemId = null;
      if (!droppedId || !targetDate) return;
      await handleDueDateChange(droppedId, targetDate);
    });
  });

  // Drag & Drop en el modo Kanban dentro de la ficha individual del miembro
  dom.memberDetailList.addEventListener('dragstart', (event) => {
    const card = event.target.closest('.member-kanban-card');
    if (!card) return;
    state.draggedItemId = card.dataset.id;
    card.classList.add('is-dragging');
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', card.dataset.id);
    }
  });

  dom.memberDetailList.addEventListener('dragend', (event) => {
    const card = event.target.closest('.member-kanban-card');
    if (card) card.classList.remove('is-dragging');
    dom.memberDetailList
      .querySelectorAll('.member-kanban-col.is-drag-over')
      .forEach((col) => col.classList.remove('is-drag-over'));
    state.draggedItemId = null;
  });

  dom.memberDetailList.addEventListener('dragover', (event) => {
    const col = event.target.closest('.member-kanban-col[data-member-kanban-status]');
    if (!col) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    col.classList.add('is-drag-over');
  });

  dom.memberDetailList.addEventListener('dragleave', (event) => {
    const col = event.target.closest('.member-kanban-col[data-member-kanban-status]');
    if (!col) return;
    if (!col.contains(event.relatedTarget)) {
      col.classList.remove('is-drag-over');
    }
  });

  dom.memberDetailList.addEventListener('drop', async (event) => {
    const col = event.target.closest('.member-kanban-col[data-member-kanban-status]');
    if (!col) return;
    event.preventDefault();
    col.classList.remove('is-drag-over');
    const targetStatus = col.dataset.memberKanbanStatus;
    const droppedId = event.dataTransfer?.getData('text/plain') || state.draggedItemId;
    if (!droppedId || !targetStatus) return;
    await handleStatusChange(droppedId, targetStatus);
  });

  // Modal Descargar / Copiar HTML
  dom.btnCloseHtmlExportModal.addEventListener('click', closeHtmlExportModal);
  dom.btnDoneHtmlExportModal.addEventListener('click', closeHtmlExportModal);
  dom.htmlExportModalBackdrop.addEventListener('click', (e) => {
    if (e.target === dom.htmlExportModalBackdrop) closeHtmlExportModal();
  });
  dom.btnSaveHtmlFile.addEventListener('click', saveGeneratedHtmlToDisk);
  dom.btnCopyHtmlCode.addEventListener('click', copyGeneratedHtmlToClipboard);
  dom.btnSelectAllHtmlCode.addEventListener('click', selectAllGeneratedHtml);

  // Combobox buscable de Entidad dentro del Modal de Tareas
  dom.itemEntitySearch.addEventListener('focus', () => {
    renderItemEntityDropdown(dom.itemEntitySearch.value);
  });
  dom.itemEntitySearch.addEventListener('input', () => {
    const val = dom.itemEntitySearch.value.trim();
    if (!val) {
      dom.itemEntityCode.value = '';
      dom.itemEntityHint.textContent = 'Sin entidad vinculada (tarea general del servicio).';
      dom.btnClearItemEntity.hidden = true;
    }
    renderItemEntityDropdown(val);
  });
  dom.itemEntitySearch.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !dom.itemEntityDropdown.hidden) {
      event.stopPropagation();
      closeItemEntityDropdown();
      return;
    }
    if (event.key === 'Enter' && !dom.itemEntityDropdown.hidden) {
      const firstMatch = dom.itemEntityDropdown.querySelector('.entity-combobox__option[data-pick-entity]:not([data-pick-entity=""])');
      if (firstMatch) {
        event.preventDefault();
        setItemModalEntity(firstMatch.dataset.pickEntity);
        closeItemEntityDropdown();
      }
    }
  });
  dom.itemEntityDropdown.addEventListener('mousedown', (event) => {
    const opt = event.target.closest('[data-pick-entity]');
    if (!opt) return;
    event.preventDefault();
    setItemModalEntity(opt.dataset.pickEntity);
    closeItemEntityDropdown();
  });
  dom.btnClearItemEntity.addEventListener('click', () => {
    setItemModalEntity('');
    closeItemEntityDropdown();
    dom.itemEntitySearch.focus();
  });
  document.addEventListener('click', (event) => {
    if (dom.itemEntityDropdown.hidden) return;
    if (!dom.itemEntityCombobox.contains(event.target)) {
      // Restaurar texto si el usuario escribió algo sin elegir
      setItemModalEntity(dom.itemEntityCode.value);
      closeItemEntityDropdown();
    }
  });

  // Modal Crear / Editar Entidad
  dom.entityForm.addEventListener('submit', handleSaveEntityForm);
  dom.btnCloseEntityModal.addEventListener('click', closeEntityModal);
  dom.btnCancelEntityModal.addEventListener('click', closeEntityModal);
  dom.entityModalBackdrop.addEventListener('click', (e) => {
    if (e.target === dom.entityModalBackdrop) closeEntityModal();
  });
  dom.btnDeleteEntity.addEventListener('click', () => {
    const ent = state.entities.find((e) => e.id === state.editingEntityId);
    if (!ent) return;
    const linkedCount = state.items.filter((i) => i.entityCode === ent.code).length;
    openConfirmDialog({
      title: `Eliminar entidad ${ent.code}`,
      text:
        linkedCount > 0
          ? `¿Eliminar "${ent.code} · ${ent.name}"? Se desvinculará de ${linkedCount} ${linkedCount === 1 ? 'tarea asociada' : 'tareas asociadas'} (las tareas se conservarán).`
          : `¿Seguro que deseas eliminar "${ent.code} · ${ent.name}" del catálogo de Entidades?`,
      buttonLabel: 'Eliminar',
      onConfirm: async () => {
        state.entities = await storage.deleteEntity(ent.id);
        state.items = await storage.getAll();
        syncEntityFilterSelect();
        closeEntityModal();
        renderAll();
        showToast(`Entidad ${ent.code} eliminada`);
      },
    });
  });

  // Documentación adjunta en Modal de Tarea/Incidencia
  if (dom.btnAddAttachments && dom.itemAttachmentInput) {
    dom.btnAddAttachments.addEventListener('click', (e) => {
      e.stopPropagation();
      dom.itemAttachmentInput.click();
    });
  }
  if (dom.attachmentDropzone && dom.itemAttachmentInput) {
    dom.attachmentDropzone.addEventListener('click', (e) => {
      if (e.target === dom.itemAttachmentInput) return;
      dom.itemAttachmentInput.click();
    });
    dom.attachmentDropzone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        dom.itemAttachmentInput.click();
      }
    });
    dom.attachmentDropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
      dom.attachmentDropzone.classList.add('is-drag-over');
    });
    dom.attachmentDropzone.addEventListener('dragleave', (e) => {
      if (!dom.attachmentDropzone.contains(e.relatedTarget)) {
        dom.attachmentDropzone.classList.remove('is-drag-over');
      }
    });
    dom.attachmentDropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dom.attachmentDropzone.classList.remove('is-drag-over');
      if (e.dataTransfer?.files?.length) {
        queueDraftAttachments(e.dataTransfer.files);
      }
    });
    dom.itemAttachmentInput.addEventListener('change', () => {
      if (dom.itemAttachmentInput.files?.length) {
        queueDraftAttachments(dom.itemAttachmentInput.files);
      }
      dom.itemAttachmentInput.value = '';
    });
  }
  if (dom.modalAttachmentsList) {
    dom.modalAttachmentsList.addEventListener('click', async (e) => {
      const previewBtn = e.target.closest('[data-att-preview]');
      if (previewBtn) {
        const idx = Number.parseInt(previewBtn.dataset.attPreview, 10);
        const att = state.draftAttachments[idx];
        if (att) await openDocPreviewModal(att);
        return;
      }
      const downloadBtn = e.target.closest('[data-att-download]');
      if (downloadBtn) {
        const idx = Number.parseInt(downloadBtn.dataset.attDownload, 10);
        const att = state.draftAttachments[idx];
        if (att) await downloadAttachment(att);
        return;
      }
      const removeBtn = e.target.closest('[data-att-remove]');
      if (removeBtn) {
        const idx = Number.parseInt(removeBtn.dataset.attRemove, 10);
        const [removed] = state.draftAttachments.splice(idx, 1);
        if (removed && !removed._pendingFile && removed.storageKey) {
          state.removedAttachmentKeys.push(removed.storageKey);
        }
        renderModalAttachments();
        if (removed) {
          showToast(`"${removed.name}" quitado (guarda el registro para confirmar)`);
        }
      }
    });
  }

  // Modal Visor de Documento Adjunto
  if (dom.btnCloseDocPreview) dom.btnCloseDocPreview.addEventListener('click', closeDocPreviewModal);
  if (dom.btnDoneDocPreview) dom.btnDoneDocPreview.addEventListener('click', closeDocPreviewModal);
  if (dom.docPreviewBackdrop) {
    dom.docPreviewBackdrop.addEventListener('click', (e) => {
      if (e.target === dom.docPreviewBackdrop) closeDocPreviewModal();
    });
  }
  if (dom.btnDownloadPreviewDoc) {
    dom.btnDownloadPreviewDoc.addEventListener('click', async () => {
      if (state.previewDocMeta) await downloadAttachment(state.previewDocMeta);
    });
  }
  if (dom.docPreviewBody) {
    dom.docPreviewBody.addEventListener('click', async (e) => {
      if (e.target.closest('[data-preview-download]') && state.previewDocMeta) {
        await downloadAttachment(state.previewDocMeta);
      }
    });
  }

  // Modal Confirmación
  dom.btnCancelConfirm.addEventListener('click', closeConfirmModal);
  dom.confirmModalBackdrop.addEventListener('click', (e) => {
    if (e.target === dom.confirmModalBackdrop) closeConfirmModal();
  });
  dom.btnApproveConfirm.addEventListener('click', async () => {
    const fn = state.confirmAction;
    closeConfirmModal();
    if (typeof fn === 'function') {
      try {
        await fn();
      } catch (error) {
        showToast(error.message || 'Error ejecutando la acción.', { variant: 'error' });
      }
    }
  });

  // ========================================================================
  // Eventos Sección Notas Post-it
  // ========================================================================
  if (dom.noteQuickForm) {
    dom.noteQuickForm.addEventListener('submit', handleQuickNoteSubmit);
  }
  if (dom.noteQuickContent) {
    dom.noteQuickContent.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        dom.noteQuickForm?.requestSubmit();
      }
    });
  }
  if (dom.noteQuickColorGroup) {
    dom.noteQuickColorGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-quick-color]');
      if (!btn) return;
      setQuickNoteColor(btn.dataset.quickColor);
    });
  }
  if (dom.btnNoteQuickPin) {
    dom.btnNoteQuickPin.addEventListener('click', () => {
      setQuickNotePinned(!state.quickNotePinned);
    });
  }
  if (dom.btnOpenFullNoteModal) {
    dom.btnOpenFullNoteModal.addEventListener('click', () => {
      openCreateNoteModal({
        title: dom.noteQuickTitle?.value.trim() || '',
        content: dom.noteQuickContent?.value.trim() || '',
        color: state.quickNoteColor,
        category: dom.noteQuickCategory?.value || 'general',
        pinned: state.quickNotePinned,
      });
    });
  }

  if (dom.noteSearchInput) {
    dom.noteSearchInput.addEventListener('input', () => {
      state.noteSearch = dom.noteSearchInput.value;
      renderNotesSection();
    });
  }
  if (dom.noteScopeSwitch) {
    dom.noteScopeSwitch.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-note-scope]');
      if (!btn) return;
      state.noteScope = btn.dataset.noteScope;
      dom.noteScopeSwitch.querySelectorAll('[data-note-scope]').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.noteScope === state.noteScope);
      });
      renderNotesSection();
    });
  }
  if (dom.noteCategoryFilter) {
    dom.noteCategoryFilter.addEventListener('change', () => {
      state.noteCategoryFilter = dom.noteCategoryFilter.value;
      renderNotesSection();
    });
  }
  if (dom.noteColorFilterGroup) {
    dom.noteColorFilterGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-note-color-filter]');
      if (!btn) return;
      state.noteColorFilter = btn.dataset.noteColorFilter;
      dom.noteColorFilterGroup.querySelectorAll('[data-note-color-filter]').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.noteColorFilter === state.noteColorFilter);
      });
      renderNotesSection();
    });
  }

  // Delegación de acciones y Drag & Drop sobre las cuadrículas de Post-its
  [dom.notesPinnedGrid, dom.notesGrid].filter(Boolean).forEach((grid) => {
    grid.addEventListener('click', (e) => {
      const recolorBtn = e.target.closest('[data-note-recolor]');
      if (recolorBtn) {
        handlePatchNote(recolorBtn.dataset.noteId, { color: recolorBtn.dataset.noteRecolor });
        return;
      }

      const pinBtn = e.target.closest('[data-note-pin]');
      if (pinBtn) {
        const note = state.notes.find((n) => n.id === pinBtn.dataset.notePin);
        if (note) {
          handlePatchNote(note.id, { pinned: !note.pinned }, note.pinned ? 'Nota desfijada' : 'Nota fijada arriba');
        }
        return;
      }

      const dupBtn = e.target.closest('[data-note-duplicate]');
      if (dupBtn) {
        handleDuplicateNote(dupBtn.dataset.noteDuplicate);
        return;
      }

      const archBtn = e.target.closest('[data-note-archive]');
      if (archBtn) {
        const note = state.notes.find((n) => n.id === archBtn.dataset.noteArchive);
        if (note) {
          handlePatchNote(
            note.id,
            { archived: !note.archived, pinned: note.archived ? note.pinned : false },
            note.archived ? 'Nota restaurada' : 'Nota archivada'
          );
        }
        return;
      }

      const delBtn = e.target.closest('[data-note-delete]');
      if (delBtn) {
        handleDeleteNote(delBtn.dataset.noteDelete);
        return;
      }

      const toTaskBtn = e.target.closest('[data-note-to-task]');
      if (toTaskBtn) {
        handleConvertNoteToTask(toTaskBtn.dataset.noteToTask);
        return;
      }

      const editBody = e.target.closest('[data-note-edit]');
      if (editBody) {
        openEditNoteModal(editBody.dataset.noteEdit);
      }
    });

    grid.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const editBody = e.target.closest('[data-note-edit]');
      if (!editBody) return;
      e.preventDefault();
      openEditNoteModal(editBody.dataset.noteEdit);
    });

    grid.addEventListener('dragstart', (e) => {
      const card = e.target.closest('[data-note-card]');
      if (!card) return;
      state.draggedNoteId = card.dataset.noteCard;
      card.classList.add('is-dragging');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', state.draggedNoteId);
      }
    });

    grid.addEventListener('dragend', (e) => {
      const card = e.target.closest('[data-note-card]');
      if (card) card.classList.remove('is-dragging');
      document.querySelectorAll('.postit-card.is-drag-over').forEach((el) => el.classList.remove('is-drag-over'));
      state.draggedNoteId = null;
    });

    grid.addEventListener('dragover', (e) => {
      const card = e.target.closest('[data-note-card]');
      if (!card || !state.draggedNoteId || card.dataset.noteCard === state.draggedNoteId) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      card.classList.add('is-drag-over');
    });

    grid.addEventListener('dragleave', (e) => {
      const card = e.target.closest('[data-note-card]');
      if (card && !card.contains(e.relatedTarget)) {
        card.classList.remove('is-drag-over');
      }
    });

    grid.addEventListener('drop', (e) => {
      const card = e.target.closest('[data-note-card]');
      if (!card || !state.draggedNoteId) return;
      e.preventDefault();
      card.classList.remove('is-drag-over');
      const sourceId = state.draggedNoteId;
      const targetId = card.dataset.noteCard;
      state.draggedNoteId = null;
      handleNoteReorder(sourceId, targetId);
    });
  });

  // Modal Nota Post-it
  if (dom.noteForm) dom.noteForm.addEventListener('submit', handleSaveNoteForm);
  if (dom.btnCloseNoteModal) dom.btnCloseNoteModal.addEventListener('click', closeNoteModal);
  if (dom.btnCancelNoteModal) dom.btnCancelNoteModal.addEventListener('click', closeNoteModal);
  if (dom.noteModalBackdrop) {
    dom.noteModalBackdrop.addEventListener('click', (e) => {
      if (e.target === dom.noteModalBackdrop) closeNoteModal();
    });
  }
  if (dom.noteModalColorGroup) {
    dom.noteModalColorGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-modal-note-color]');
      if (!btn) return;
      setNoteModalColor(btn.dataset.modalNoteColor);
    });
  }
  if (dom.btnDeleteNoteModal) {
    dom.btnDeleteNoteModal.addEventListener('click', () => {
      if (state.editingNoteId) handleDeleteNote(state.editingNoteId);
    });
  }
  if (dom.btnConvertNoteToTask) {
    dom.btnConvertNoteToTask.addEventListener('click', () => {
      if (state.editingNoteId) handleConvertNoteToTask(state.editingNoteId);
    });
  }
  if (dom.noteEntitySearch) {
    dom.noteEntitySearch.addEventListener('focus', () => {
      renderNoteEntityDropdown(dom.noteEntitySearch.value);
    });
    dom.noteEntitySearch.addEventListener('input', () => {
      if (!dom.noteEntitySearch.value.trim()) {
        dom.noteEntityCode.value = '';
        dom.noteEntityHint.textContent = 'Sin entidad vinculada.';
        dom.btnClearNoteEntity.hidden = true;
      }
      renderNoteEntityDropdown(dom.noteEntitySearch.value);
    });
  }
  if (dom.noteEntityDropdown) {
    dom.noteEntityDropdown.addEventListener('click', (e) => {
      const opt = e.target.closest('[data-note-entity-opt]');
      if (!opt) return;
      setNoteModalEntity(opt.dataset.noteEntityOpt);
      closeNoteEntityDropdown();
    });
  }
  if (dom.btnClearNoteEntity) {
    dom.btnClearNoteEntity.addEventListener('click', () => {
      setNoteModalEntity('');
      closeNoteEntityDropdown();
      dom.noteEntitySearch.focus();
    });
  }
  document.addEventListener('click', (e) => {
    if (dom.noteEntityPicker && !dom.noteEntityPicker.contains(e.target)) {
      closeNoteEntityDropdown();
    }
  });

  // Modal Generador de Informes PDF
  if (dom.pdfReportForm) dom.pdfReportForm.addEventListener('submit', handleDownloadPdfFromModal);
  if (dom.btnPreviewPdfReport) dom.btnPreviewPdfReport.addEventListener('click', handlePreviewPdfFromModal);
  if (dom.btnClosePdfReportModal) dom.btnClosePdfReportModal.addEventListener('click', closePdfReportModal);
  if (dom.btnCancelPdfReport) dom.btnCancelPdfReport.addEventListener('click', closePdfReportModal);
  if (dom.pdfReportModalBackdrop) {
    dom.pdfReportModalBackdrop.addEventListener('click', (e) => {
      if (e.target === dom.pdfReportModalBackdrop) closePdfReportModal();
    });
  }
  if (dom.pdfReportModeSwitch) {
    dom.pdfReportModeSwitch.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pdf-mode]');
      if (!btn) return;
      setPdfReportMode(btn.dataset.pdfMode, 'all');
    });
  }
  [dom.pdfReportTargetSelect, dom.pdfReportStatusFilter, dom.pdfReportTypeFilter].filter(Boolean).forEach((el) => {
    el.addEventListener('change', renderPdfReportSummary);
  });

  // ========================================================================
  // Paneles KPI interactivos en todas las pantallas
  // ========================================================================
  const applyBoardFilterAndNavigate = ({ section = null, type = 'all', priority = 'all', status = 'all', view = null } = {}) => {
    state.filters = { query: '', type, assignee: 'all', entity: 'all', priority, status };
    if (dom.searchInput) dom.searchInput.value = '';
    if (dom.filterType) dom.filterType.value = type;
    if (dom.filterAssignee) dom.filterAssignee.value = 'all';
    if (dom.filterEntity) dom.filterEntity.value = 'all';
    if (dom.filterPriority) dom.filterPriority.value = priority;
    if (view) {
      state.view = view;
      updateViewSwitchButtons();
    } else if (status !== 'all') {
      state.view = 'list';
      updateViewSwitchButtons();
    }
    if (section && state.section !== section) {
      setActiveSection(section);
    } else {
      renderAll();
    }
  };

  const handleKpiCardAction = (action) => {
    if (!action) return;

    // 1. Resumen
    if (action === 'resumen:all') {
      applyBoardFilterAndNavigate({ section: 'tablero', view: 'kanban' });
      return;
    }
    if (action === 'resumen:critical') {
      applyBoardFilterAndNavigate({ section: 'tablero', type: 'incidencia', priority: 'critica', view: 'list' });
      showToast('Filtrado: incidencias críticas');
      return;
    }
    if (action === 'resumen:active') {
      const hasInProg = state.items.some((i) => i.status === 'en_progreso');
      const hasInRev = state.items.some((i) => i.status === 'en_revision');
      const nextStatus = hasInProg ? 'en_progreso' : hasInRev ? 'en_revision' : 'all';
      applyBoardFilterAndNavigate({
        section: 'tablero',
        status: nextStatus,
        view: nextStatus === 'all' ? 'kanban' : 'list',
      });
      if (nextStatus !== 'all') {
        showToast(`Filtrado: ${STATUS_CONFIG[nextStatus]?.label || nextStatus}`);
      }
      return;
    }
    if (action === 'resumen:resolved') {
      applyBoardFilterAndNavigate({ section: 'tablero', status: 'resuelto', view: 'list' });
      showToast('Filtrado: registros resueltos');
      return;
    }

    // 2. Tablero / Tareas / Incidencias
    if (action === 'board:all') {
      applyBoardFilterAndNavigate({ type: 'all', priority: 'all', status: 'all' });
      return;
    }
    if (action === 'board:critical') {
      const isAlreadyCritical =
        state.filters.priority === 'critica' &&
        (state.section !== 'tablero' || state.filters.type === 'incidencia');
      if (isAlreadyCritical) {
        applyBoardFilterAndNavigate({ type: 'all', priority: 'all', status: 'all' });
      } else {
        applyBoardFilterAndNavigate({
          type: state.section === 'tablero' ? 'incidencia' : 'all',
          priority: 'critica',
          status: 'all',
          view: 'list',
        });
      }
      return;
    }
    if (action === 'board:resolved') {
      const nextStatus = state.filters.status === 'resuelto' ? 'all' : 'resuelto';
      applyBoardFilterAndNavigate({
        type: state.filters.type,
        priority: 'all',
        status: nextStatus,
        view: nextStatus === 'resuelto' ? 'list' : state.view,
      });
      return;
    }

    // 3. Colaboradores
    if (action === 'collab:all' || action === 'collab:equipo' || action === 'collab:colaborador') {
      const targetFilter = action.split(':')[1];
      state.collabFilter = targetFilter;
      document
        .querySelectorAll('[data-collab-filter]')
        .forEach((b) => b.classList.toggle('is-active', b.dataset.collabFilter === targetFilter));
      renderCollaboratorsSection();
      return;
    }
    if (action === 'collab:active') {
      state.teamFilterMode = 'active';
      if (dom.teamFilterMode) dom.teamFilterMode.value = 'active';
      setActiveSection('equipo');
      showToast('Mostrando miembros con tareas abiertas');
      return;
    }

    // 4. Entidades
    if (action.startsWith('ent:')) {
      const targetEnt = action.split(':')[1];
      state.entityFilter = targetEnt;
      syncEntityFilterPills();
      renderEntitiesSection();
      return;
    }

    // 5. Estadísticas
    if (action === 'stats:all') {
      applyBoardFilterAndNavigate({
        section: 'tablero',
        type: state.statsTypeFilter || 'all',
        view: 'kanban',
      });
      return;
    }
    if (action === 'stats:resolved') {
      applyBoardFilterAndNavigate({
        section: 'tablero',
        type: state.statsTypeFilter || 'all',
        status: 'resuelto',
        view: 'list',
      });
      return;
    }
    if (action === 'stats:due') {
      const hasOverdue = state.items.some((i) => isOverdue(i));
      state.calendarStatusFilter = hasOverdue ? 'overdue' : 'open';
      if (dom.calendarStatusSwitch) {
        dom.calendarStatusSwitch.querySelectorAll('[data-cal-status]').forEach((b) => {
          b.classList.toggle('is-active', b.dataset.calStatus === state.calendarStatusFilter);
        });
      }
      setActiveSection('calendario');
      return;
    }
    if (action === 'stats:wip') {
      const hasInProg = state.items.some((i) => i.status === 'en_progreso');
      const hasInRev = state.items.some((i) => i.status === 'en_revision');
      const nextStatus = hasInProg ? 'en_progreso' : hasInRev ? 'en_revision' : 'all';
      applyBoardFilterAndNavigate({
        section: 'tablero',
        type: state.statsTypeFilter || 'all',
        status: nextStatus,
        view: nextStatus === 'all' ? 'kanban' : 'list',
      });
      return;
    }
    if (action === 'stats:entities') {
      state.entityFilter = 'with_tasks';
      syncEntityFilterPills();
      setActiveSection('entidades');
      return;
    }
    if (action === 'stats:notes') {
      setActiveSection('notas');
    }
  };

  const handleCalendarKpiFilter = (filterKey) => {
    if (!filterKey) return;
    if (filterKey === 'undated') {
      const undatedEl = dom.calendarBoardContainer?.querySelector('.cal-undated');
      if (undatedEl) {
        undatedEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else {
        showToast('No hay tareas sin fecha fin en este calendario');
      }
      return;
    }
    state.calendarStatusFilter = filterKey;
    if (dom.calendarStatusSwitch) {
      dom.calendarStatusSwitch.querySelectorAll('[data-cal-status]').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.calStatus === filterKey);
      });
    }
    renderCalendarSection();
  };

  document.addEventListener('click', (e) => {
    const kpiCard = e.target.closest('[data-kpi-action]');
    if (kpiCard) {
      handleKpiCardAction(kpiCard.dataset.kpiAction);
      return;
    }
    const calKpi = e.target.closest('[data-cal-kpi-filter]');
    if (calKpi) {
      handleCalendarKpiFilter(calKpi.dataset.calKpiFilter);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const kpiCard = e.target.closest('[data-kpi-action]');
    if (kpiCard) {
      e.preventDefault();
      handleKpiCardAction(kpiCard.dataset.kpiAction);
      return;
    }
    const calKpi = e.target.closest('[data-cal-kpi-filter]');
    if (calKpi) {
      e.preventDefault();
      handleCalendarKpiFilter(calKpi.dataset.calKpiFilter);
    }
  });

  // ========================================================================
  // Eventos Sección Chat tipo WhatsApp y Modal Nuevo Chat
  // ========================================================================
  if (dom.btnRefreshChat) {
    dom.btnRefreshChat.addEventListener('click', () => refreshChatMessages({ silent: false }));
  }
  if (dom.btnRetryChatLoad) {
    dom.btnRetryChatLoad.addEventListener('click', () => {
      refreshChatMessages({ silent: false });
      setupChatRealtime();
    });
  }
  if (dom.btnNewChat) {
    dom.btnNewChat.addEventListener('click', () => openNewChatModal());
  }
  if (dom.btnNewChatFromEmpty) {
    dom.btnNewChatFromEmpty.addEventListener('click', () => openNewChatModal());
  }
  if (dom.chatSearchInput) {
    dom.chatSearchInput.addEventListener('input', () => {
      state.chatSearch = dom.chatSearchInput.value;
      renderChatSidebar();
    });
  }
  if (dom.chatFilterSwitch) {
    dom.chatFilterSwitch.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-chat-filter]');
      if (!btn) return;
      state.chatFilter = btn.dataset.chatFilter || 'all';
      dom.chatFilterSwitch.querySelectorAll('[data-chat-filter]').forEach((b) => {
        b.classList.toggle('is-active', b === btn);
      });
      renderChatSidebar();
    });
  }
  if (dom.chatThreadList) {
    dom.chatThreadList.addEventListener('click', (e) => {
      const threadBtn = e.target.closest('[data-chat-thread-key]');
      if (threadBtn) {
        openChatConversation({
          threadKey: threadBtn.dataset.chatThreadKey || '',
          canonicalKey: threadBtn.dataset.chatCanonicalKey || '',
          memberName: threadBtn.dataset.chatMember,
          memberEmail: threadBtn.dataset.chatMemberEmail || '',
          itemId: threadBtn.dataset.chatItemId || null,
        });
        return;
      }
      const quickMemberBtn = e.target.closest('[data-chat-quick-member]');
      if (quickMemberBtn) {
        openChatConversation({
          memberName: quickMemberBtn.dataset.chatQuickMember,
          itemId: null,
        });
      }
    });
  }
  if (dom.chatWindowHeader) {
    dom.chatWindowHeader.addEventListener('click', (e) => {
      if (e.target.closest('[data-chat-mobile-back]')) {
        state.chatMobileView = 'list';
        renderChatWindow();
        return;
      }
      const switchDirect = e.target.closest('[data-chat-switch-direct]');
      if (switchDirect) {
        openChatConversation({ memberName: switchDirect.dataset.chatSwitchDirect, itemId: null });
        return;
      }
      const linkTask = e.target.closest('[data-chat-link-task]');
      if (linkTask) {
        openNewChatModal({ defaultMember: linkTask.dataset.chatLinkTask, defaultItemId: '' });
        return;
      }
      const openMember = e.target.closest('[data-open-member]');
      if (openMember) {
        openMemberDetailModal(openMember.dataset.openMember);
        return;
      }
      if (e.target.closest('[data-chat-delete-thread]')) {
        handleDeleteChatConversation();
      }
    });
  }
  if (dom.chatTaskBanner) {
    dom.chatTaskBanner.addEventListener('click', (e) => {
      const editBtn = e.target.closest('[data-action="edit"]');
      if (editBtn) openEditModal(editBtn.dataset.id);
    });
  }
  if (dom.chatMessagesContainer) {
    dom.chatMessagesContainer.addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-chat-delete]');
      if (delBtn) {
        handleDeleteChatMessage(delBtn.dataset.chatDelete);
      }
    });
  }
  if (dom.chatQuickReplies) {
    dom.chatQuickReplies.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-chat-quick]');
      if (!chip) return;
      handleSendChatMessage(chip.dataset.chatQuick);
    });
  }
  if (dom.chatComposerForm) {
    dom.chatComposerForm.addEventListener('submit', (e) => {
      e.preventDefault();
      handleSendChatMessage();
    });
  }
  if (dom.chatMessageInput) {
    dom.chatMessageInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSendChatMessage();
      }
    });
    dom.chatMessageInput.addEventListener('input', () => {
      dom.chatMessageInput.style.height = 'auto';
      dom.chatMessageInput.style.height = `${Math.min(120, dom.chatMessageInput.scrollHeight)}px`;
    });
  }

  // Botón Chat de tarea desde Modal de Tarea / Incidencia
  if (dom.btnItemOpenChat) {
    dom.btnItemOpenChat.addEventListener('click', () => {
      const itemId = state.editingId;
      const item = state.items.find((i) => i.id === itemId);
      if (!item) return;
      const me = getCurrentChatIdentity();
      const assignee = String(item.assignee || '').trim();
      const isSelf =
        assignee &&
        me.name &&
        assignee.toLowerCase() === me.name.toLowerCase();
      closeItemModal();
      if (assignee && !isSelf) {
        openChatConversation({ memberName: assignee, itemId: item.id });
      } else {
        openNewChatModal({ defaultMember: '', defaultItemId: item.id });
      }
    });
  }

  // Botón Chat desde Ficha Individual de Miembro
  if (dom.btnMemberDetailChat) {
    dom.btnMemberDetailChat.addEventListener('click', () => {
      const name = state.memberDetailName;
      if (!name) return;
      closeMemberDetailModal();
      openChatConversation({ memberName: name, itemId: null });
    });
  }

  // Modal Nuevo Chat
  if (dom.newChatForm) {
    dom.newChatForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const memberName = dom.newChatMemberSelect?.value || '';
      const itemId = dom.newChatTaskSelect?.value || null;
      if (!memberName) return;
      closeNewChatModal();
      openChatConversation({ memberName, itemId: itemId || null });
    });
  }
  if (dom.btnCloseNewChatModal) dom.btnCloseNewChatModal.addEventListener('click', closeNewChatModal);
  if (dom.btnCancelNewChatModal) dom.btnCancelNewChatModal.addEventListener('click', closeNewChatModal);
  if (dom.newChatModalBackdrop) {
    dom.newChatModalBackdrop.addEventListener('click', (e) => {
      if (e.target === dom.newChatModalBackdrop) closeNewChatModal();
    });
  }

  // =========================================================================
  // Sección Proyectos (Cartera, Detalle, Tabs, Documentos y Modal)
  // =========================================================================
  if (dom.btnRetryProjectsLoad) {
    dom.btnRetryProjectsLoad.addEventListener('click', () => refreshProjects({ silent: false }));
  }

  document.querySelectorAll('[data-proj-kpi]').forEach((card) => {
    const activateKpi = () => {
      const mode = card.dataset.projKpi;
      if (mode === 'all' || mode === 'milestones') {
        state.projectFilterStatus = 'all';
      } else {
        state.projectFilterStatus = state.projectFilterStatus === mode ? 'all' : mode;
      }
      if (dom.projectFilterStatus) dom.projectFilterStatus.value = state.projectFilterStatus;
      renderProjectsPortfolio();
    };
    card.addEventListener('click', activateKpi);
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        activateKpi();
      }
    });
  });

  if (dom.projectSearchInput) {
    dom.projectSearchInput.addEventListener('input', () => {
      state.projectSearch = dom.projectSearchInput.value;
      renderProjectsPortfolio();
    });
  }
  if (dom.projectFilterStatus) {
    dom.projectFilterStatus.addEventListener('change', () => {
      state.projectFilterStatus = dom.projectFilterStatus.value;
      renderProjectsPortfolio();
    });
  }
  if (dom.projectFilterEntityScope) {
    dom.projectFilterEntityScope.addEventListener('change', () => {
      state.projectFilterEntityScope = dom.projectFilterEntityScope.value;
      renderProjectsPortfolio();
    });
  }
  if (dom.projectFilterLead) {
    dom.projectFilterLead.addEventListener('change', () => {
      state.projectFilterLead = dom.projectFilterLead.value;
      renderProjectsPortfolio();
    });
  }
  if (dom.btnProjectsPortfolioPdf) {
    dom.btnProjectsPortfolioPdf.addEventListener('click', exportPortfolioProjectsPdf);
  }
  if (dom.btnNewProject) {
    dom.btnNewProject.addEventListener('click', openCreateProjectModal);
  }

  if (dom.projectsGrid) {
    dom.projectsGrid.addEventListener('click', (e) => {
      const createEmpty = e.target.closest('[data-proj-create-empty]');
      if (createEmpty) {
        openCreateProjectModal();
        return;
      }
      const clearFilters = e.target.closest('[data-proj-clear-filters]');
      if (clearFilters) {
        state.projectSearch = '';
        state.projectFilterStatus = 'all';
        state.projectFilterEntityScope = 'all';
        state.projectFilterLead = 'all';
        if (dom.projectSearchInput) dom.projectSearchInput.value = '';
        if (dom.projectFilterStatus) dom.projectFilterStatus.value = 'all';
        if (dom.projectFilterEntityScope) dom.projectFilterEntityScope.value = 'all';
        if (dom.projectFilterLead) dom.projectFilterLead.value = 'all';
        renderProjectsPortfolio();
        return;
      }
      const pdfBtn = e.target.closest('[data-project-pdf]');
      if (pdfBtn) {
        e.stopPropagation();
        exportSingleProjectPdf(pdfBtn.dataset.projectPdf);
        return;
      }
      const editBtn = e.target.closest('[data-project-edit]');
      if (editBtn) {
        e.stopPropagation();
        openEditProjectModal(editBtn.dataset.projectEdit);
        return;
      }
      const openBtn = e.target.closest('[data-project-open-btn], [data-project-open]');
      if (openBtn) {
        const pid = openBtn.dataset.projectOpenBtn || openBtn.dataset.projectOpen;
        if (pid) {
          state.activeProjectId = pid;
          state.projectDetailTab = 'overview';
          renderProjectsSection();
        }
      }
    });
  }

  if (dom.btnBackToProjects) {
    dom.btnBackToProjects.addEventListener('click', () => {
      state.activeProjectId = null;
      renderProjectsSection();
    });
  }

  if (dom.projectDetailTopActions) {
    dom.projectDetailTopActions.addEventListener('click', (e) => {
      if (!state.activeProjectId) return;
      if (e.target.closest('[data-proj-detail-pdf]')) {
        exportSingleProjectPdf(state.activeProjectId);
      } else if (e.target.closest('[data-proj-detail-edit]')) {
        openEditProjectModal(state.activeProjectId);
      } else if (e.target.closest('[data-proj-detail-delete]')) {
        confirmDeleteProject(state.activeProjectId);
      }
    });
  }

  if (dom.projectDetailHeader) {
    dom.projectDetailHeader.addEventListener('change', async (e) => {
      if (e.target.id === 'projectDetailQuickStatus') {
        const project = getProjectById(state.activeProjectId);
        if (!project) return;
        const newStatus = e.target.value;
        await persistProjectUpdate(
          project,
          { status: newStatus },
          `Estado actualizado a ${PROJECT_STATUS_META[newStatus]?.label || newStatus}`
        );
      }
    });
  }

  if (dom.projectDetailTabs) {
    dom.projectDetailTabs.addEventListener('click', (e) => {
      const tabBtn = e.target.closest('[data-project-tab]');
      if (!tabBtn) return;
      state.projectDetailTab = tabBtn.dataset.projectTab;
      const project = getProjectById(state.activeProjectId);
      if (project) renderProjectDetail(project);
    });
  }

  if (dom.projectDetailBody) {
    dom.projectDetailBody.addEventListener('submit', async (e) => {
      const project = getProjectById(state.activeProjectId);
      if (!project) return;

      if (e.target.id === 'projectObjectiveForm') {
        e.preventDefault();
        const titleEl = document.getElementById('projObjTitleInput');
        const metricEl = document.getElementById('projObjMetricInput');
        const title = String(titleEl?.value || '').trim();
        if (!title) return;
        const nextObjectives = [
          ...(project.objectives || []),
          {
            id: createProjectSubId('pobj'),
            title,
            targetMetric: String(metricEl?.value || '').trim(),
            done: false,
          },
        ];
        await persistProjectUpdate(project, { objectives: nextObjectives }, 'Objetivo añadido');
        return;
      }

      if (e.target.id === 'projectMilestoneForm') {
        e.preventDefault();
        const titleEl = document.getElementById('projMilTitleInput');
        const dateEl = document.getElementById('projMilDateInput');
        const notesEl = document.getElementById('projMilNotesInput');
        const title = String(titleEl?.value || '').trim();
        if (!title) return;
        const nextMilestones = [
          ...(project.milestones || []),
          {
            id: createProjectSubId('pmil'),
            title,
            dueDate: String(dateEl?.value || '').trim(),
            status: 'pendiente',
            notes: String(notesEl?.value || '').trim(),
          },
        ];
        await persistProjectUpdate(project, { milestones: nextMilestones }, 'Hito añadido al proyecto');
        return;
      }

      if (e.target.id === 'projectLinkTaskForm') {
        e.preventDefault();
        const selectEl = document.getElementById('projLinkTaskSelect');
        const itemId = String(selectEl?.value || '').trim();
        if (!itemId) return;
        const nextLinked = Array.from(new Set([...(project.linkedItemIds || []), itemId]));
        await persistProjectUpdate(project, { linkedItemIds: nextLinked }, 'Tarea vinculada al proyecto');
        return;
      }

      if (e.target.id === 'projectLogForm') {
        e.preventDefault();
        const typeEl = document.getElementById('projLogTypeInput');
        const dateEl = document.getElementById('projLogDateInput');
        const noteEl = document.getElementById('projLogNoteInput');
        const note = String(noteEl?.value || '').trim();
        if (!note) return;
        const author = getCurrentChatIdentity()?.name || getLoggedInEmailClean() || 'Usuario';
        const nextLogs = [
          {
            id: createProjectSubId('plog'),
            type: typeEl?.value || 'avance',
            date: String(dateEl?.value || '').trim() || getTodayIso(),
            author,
            note,
          },
          ...(project.trackingLog || []),
        ];
        await persistProjectUpdate(project, { trackingLog: nextLogs }, 'Apunte de seguimiento registrado');
        return;
      }

      if (e.target.id === 'projectDocUploadForm') {
        e.preventDefault();
        const fileInput = document.getElementById('projDocFileInput');
        const catSelect = document.getElementById('projDocCategorySelect');
        const submitBtn = document.getElementById('btnUploadProjectDoc');
        if (!fileInput?.files || fileInput.files.length === 0) {
          showToast('Selecciona uno o varios archivos antes de subir.', { variant: 'error' });
          return;
        }
        if (submitBtn) submitBtn.disabled = true;
        try {
          await handleProjectDocUpload(project, fileInput.files, catSelect?.value || 'otro');
        } finally {
          if (submitBtn) submitBtn.disabled = false;
        }
      }
    });

    dom.projectDetailBody.addEventListener('change', async (e) => {
      if (e.target.id === 'projDocFileInput') {
        const label = document.getElementById('projDocFileLabel');
        if (label) {
          const files = e.target.files;
          if (!files || files.length === 0) {
            label.textContent = 'Ningún archivo seleccionado';
            label.classList.remove('has-files');
          } else if (files.length === 1) {
            label.textContent = files[0].name;
            label.classList.add('has-files');
          } else {
            label.textContent = `${files.length} archivos seleccionados`;
            label.classList.add('has-files');
          }
        }
        return;
      }

      const project = getProjectById(state.activeProjectId);
      if (!project) return;

      const objCheck = e.target.closest('[data-proj-obj-toggle]');
      if (objCheck) {
        const objId = objCheck.dataset.projObjToggle;
        const nextObjectives = (project.objectives || []).map((o) =>
          o.id === objId ? { ...o, done: objCheck.checked } : o
        );
        await persistProjectUpdate(project, { objectives: nextObjectives });
        return;
      }

      const milSelect = e.target.closest('[data-proj-mil-status]');
      if (milSelect) {
        const milId = milSelect.dataset.projMilStatus;
        const nextMilestones = (project.milestones || []).map((m) =>
          m.id === milId ? { ...m, status: milSelect.value } : m
        );
        await persistProjectUpdate(project, { milestones: nextMilestones }, 'Estado del hito actualizado');
        return;
      }

      const taskStatusSelect = e.target.closest('[data-proj-task-status]');
      if (taskStatusSelect) {
        await handleStatusChange(taskStatusSelect.dataset.projTaskStatus, taskStatusSelect.value);
        return;
      }

      const subCheck = e.target.closest('[data-proj-subtask-toggle]');
      if (subCheck) {
        const [itemId, subtaskId] = String(subCheck.dataset.projSubtaskToggle || '').split('::');
        if (itemId && subtaskId) {
          await handleToggleSubtask(itemId, subtaskId);
        }
      }
    });

    dom.projectDetailBody.addEventListener('click', async (e) => {
      const project = getProjectById(state.activeProjectId);
      if (!project) return;

      const jumpTab = e.target.closest('[data-proj-jump-tab]');
      if (jumpTab) {
        state.projectDetailTab = jumpTab.dataset.projJumpTab;
        renderProjectDetail(project);
        return;
      }

      const delObj = e.target.closest('[data-proj-obj-delete]');
      if (delObj) {
        const objId = delObj.dataset.projObjDelete;
        const nextObjectives = (project.objectives || []).filter((o) => o.id !== objId);
        await persistProjectUpdate(project, { objectives: nextObjectives }, 'Objetivo eliminado');
        return;
      }

      const delMil = e.target.closest('[data-proj-mil-delete]');
      if (delMil) {
        const milId = delMil.dataset.projMilDelete;
        const nextMilestones = (project.milestones || []).filter((m) => m.id !== milId);
        await persistProjectUpdate(project, { milestones: nextMilestones }, 'Hito eliminado');
        return;
      }

      const createTaskBtn = e.target.closest('[data-proj-create-task]');
      if (createTaskBtn) {
        state.pendingProjectLinkId = project.id;
        openCreateModal({
          defaultType: 'tarea',
          defaultAssignee: project.leadName || null,
          defaultEntityCode: project.entityCode || null,
        });
        return;
      }

      const editTaskBtn = e.target.closest('[data-proj-task-edit]');
      if (editTaskBtn) {
        openEditModal(editTaskBtn.dataset.projTaskEdit);
        return;
      }

      const unlinkTaskBtn = e.target.closest('[data-proj-task-unlink]');
      if (unlinkTaskBtn) {
        const itemId = unlinkTaskBtn.dataset.projTaskUnlink;
        const nextLinked = (project.linkedItemIds || []).filter((id) => id !== itemId);
        await persistProjectUpdate(project, { linkedItemIds: nextLinked }, 'Tarea desvinculada del proyecto');
        return;
      }

      const delLog = e.target.closest('[data-proj-log-delete]');
      if (delLog) {
        const logId = delLog.dataset.projLogDelete;
        const nextLogs = (project.trackingLog || []).filter((l) => l.id !== logId);
        await persistProjectUpdate(project, { trackingLog: nextLogs }, 'Apunte eliminado');
        return;
      }

      const previewDoc = e.target.closest('[data-proj-doc-preview]');
      if (previewDoc) {
        const doc = (project.documents || []).find((d) => d.id === previewDoc.dataset.projDocPreview);
        if (doc) await openDocPreviewModal(doc);
        return;
      }

      const downloadDoc = e.target.closest('[data-proj-doc-download]');
      if (downloadDoc) {
        const doc = (project.documents || []).find((d) => d.id === downloadDoc.dataset.projDocDownload);
        if (doc) await downloadAttachment(doc);
        return;
      }

      const delDoc = e.target.closest('[data-proj-doc-delete]');
      if (delDoc) {
        const doc = (project.documents || []).find((d) => d.id === delDoc.dataset.projDocDelete);
        if (!doc) return;
        openConfirmDialog({
          title: 'Eliminar documento del proyecto',
          text: `¿Seguro que deseas eliminar "${doc.name}" de este proyecto?`,
          buttonLabel: 'Eliminar',
          onConfirm: async () => {
            if (doc.storageKey) {
              try {
                await storage.deleteAttachmentBlob(doc.storageKey);
              } catch {
                // Continuar aunque el binario ya no exista
              }
            }
            const nextDocs = (project.documents || []).filter((d) => d.id !== doc.id);
            await persistProjectUpdate(project, { documents: nextDocs }, 'Documento eliminado');
          },
        });
      }
    });
  }

  // Modal Proyecto
  if (dom.projectForm) dom.projectForm.addEventListener('submit', handleSaveProjectForm);
  if (dom.btnCloseProjectModal) dom.btnCloseProjectModal.addEventListener('click', closeProjectModal);
  if (dom.btnCancelProjectModal) dom.btnCancelProjectModal.addEventListener('click', closeProjectModal);
  if (dom.projectModalBackdrop) {
    dom.projectModalBackdrop.addEventListener('click', (e) => {
      if (e.target === dom.projectModalBackdrop) closeProjectModal();
    });
  }
  if (dom.btnDeleteProjectModal) {
    dom.btnDeleteProjectModal.addEventListener('click', () => {
      if (state.editingProjectId) confirmDeleteProject(state.editingProjectId);
    });
  }
  if (dom.projectEntitySearch) {
    dom.projectEntitySearch.addEventListener('focus', () => {
      renderProjectEntityDropdown(dom.projectEntitySearch.value);
    });
    dom.projectEntitySearch.addEventListener('input', () => {
      if (!dom.projectEntitySearch.value.trim()) {
        setProjectModalEntity('', '');
      }
      renderProjectEntityDropdown(dom.projectEntitySearch.value);
    });
  }
  if (dom.projectEntityDropdown) {
    dom.projectEntityDropdown.addEventListener('click', (e) => {
      const opt = e.target.closest('[data-proj-entity-opt]');
      if (!opt) return;
      setProjectModalEntity(opt.dataset.projEntityOpt);
      closeProjectEntityDropdown();
    });
  }
  if (dom.btnClearProjectEntity) {
    dom.btnClearProjectEntity.addEventListener('click', () => {
      setProjectModalEntity('', '');
      closeProjectEntityDropdown();
    });
  }
  document.addEventListener('click', (e) => {
    if (dom.projectEntityPicker && !dom.projectEntityPicker.contains(e.target)) {
      closeProjectEntityDropdown();
    }
  });

  // Atajos de teclado
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!dom.confirmModalBackdrop.hidden) closeConfirmModal();
      else if (dom.projectModalBackdrop && !dom.projectModalBackdrop.hidden) closeProjectModal();
      else if (dom.newChatModalBackdrop && !dom.newChatModalBackdrop.hidden) closeNewChatModal();
      else if (dom.pdfReportModalBackdrop && !dom.pdfReportModalBackdrop.hidden) closePdfReportModal();
      else if (dom.docPreviewBackdrop && !dom.docPreviewBackdrop.hidden) closeDocPreviewModal();
      else if (dom.noteModalBackdrop && !dom.noteModalBackdrop.hidden) closeNoteModal();
      else if (!dom.htmlExportModalBackdrop.hidden) closeHtmlExportModal();
      else if (!dom.entityModalBackdrop.hidden) closeEntityModal();
      else if (!dom.subtaskModalBackdrop.hidden) closeSubtaskModal();
      else if (!dom.itemModalBackdrop.hidden) closeItemModal();
      else if (!dom.profileModalBackdrop.hidden) closeProfileModal();
      else if (!dom.memberDetailBackdrop.hidden) closeMemberDetailModal();
      else closeMobileSidebar();
      return;
    }

    const modalOpen =
      (dom.projectModalBackdrop && !dom.projectModalBackdrop.hidden) ||
      (dom.newChatModalBackdrop && !dom.newChatModalBackdrop.hidden) ||
      (dom.pdfReportModalBackdrop && !dom.pdfReportModalBackdrop.hidden) ||
      (dom.docPreviewBackdrop && !dom.docPreviewBackdrop.hidden) ||
      (dom.noteModalBackdrop && !dom.noteModalBackdrop.hidden) ||
      !dom.htmlExportModalBackdrop.hidden ||
      !dom.entityModalBackdrop.hidden ||
      !dom.subtaskModalBackdrop.hidden ||
      !dom.itemModalBackdrop.hidden ||
      !dom.profileModalBackdrop.hidden ||
      !dom.memberDetailBackdrop.hidden ||
      !dom.confirmModalBackdrop.hidden;
    const isTyping = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
    if (modalOpen || isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

    if (e.key.toLowerCase() === 'n') {
      e.preventDefault();
      if (state.section === 'notas') openCreateNoteModal();
      else if (state.section === 'proyectos') openCreateProjectModal();
      else if (state.section === 'chat') openNewChatModal();
      else openCreateModal();
    } else if (e.key === '/' && ['tablero', 'tareas', 'incidencias'].includes(state.section)) {
      e.preventDefault();
      dom.searchInput.focus();
    } else if (e.key === '/' && state.section === 'notas') {
      e.preventDefault();
      dom.noteSearchInput?.focus();
    } else if (e.key === '/' && state.section === 'proyectos' && !state.activeProjectId) {
      e.preventDefault();
      dom.projectSearchInput?.focus();
    } else if (e.key === '/' && state.section === 'chat') {
      e.preventDefault();
      dom.chatSearchInput?.focus();
    } else if (e.key === '/' && state.section === 'equipo') {
      e.preventDefault();
      dom.teamSearchInput.focus();
    } else if (e.key === '/' && state.section === 'colaboradores') {
      e.preventDefault();
      dom.collabSearchInput.focus();
    } else if (e.key === '/' && state.section === 'entidades') {
      e.preventDefault();
      dom.entitySearchInput.focus();
    }
  });

  setupKanbanDropZones();
}

bindEvents();
loadInitialData();
