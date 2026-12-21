/**
 * @file storage.js
 * @description Capa de persistencia en la nube con Supabase + Autenticación (v2.0) para TAREAS_GT / TeamFlow.
 * Todas las entidades (items, profiles, entities, notes, settings y Storage attachments)
 * se almacenan directamente en Supabase.
 */

// ============================================================================
// 1. CONFIGURACIÓN DE SUPABASE (Rellena estos dos valores con los de tu panel)
// ============================================================================
const SUPABASE_URL = 'https://wdqvbpviqfumhrrnziyb.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_thv03ttdNHlK3UexQw15dg_f6uANg1C';

const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ============================================================================
// 2. CONSTANTES DE DOMINIO (Exportadas para app.js)
// ============================================================================
export const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024;
export const ITEM_TYPES = Object.freeze(['tarea', 'incidencia']);
export const ITEM_PRIORITIES = Object.freeze(['baja', 'media', 'alta', 'critica']);
export const ITEM_STATUSES = Object.freeze(['pendiente', 'en_progreso', 'en_revision', 'resuelto']);
export const MEMBER_KINDS = Object.freeze(['equipo', 'colaborador']);
export const ENTITY_CATEGORIES = Object.freeze(['ayuntamiento', 'elm', 'mancomunidad', 'regantes', 'organismo']);
export const APP_THEMES = Object.freeze(['esmeralda-nordica', 'pizarra-suave', 'arena-editorial', 'obsidiana']);
export const NOTE_COLORS = Object.freeze(['amarillo', 'menta', 'cielo', 'rosa', 'lavanda', 'melocoton']);
export const NOTE_CATEGORIES = Object.freeze(['general', 'recordatorio', 'llamada', 'reunion', 'idea']);
export const PROJECT_STATUSES = Object.freeze(['planificacion', 'en_curso', 'en_pausa', 'completado', 'cancelado']);
export const PROJECT_DOC_CATEGORIES = Object.freeze(['pliego', 'acta', 'informe', 'tecnico', 'otro']);
export const PROJECT_LOG_TYPES = Object.freeze(['avance', 'decision', 'reunion', 'riesgo']);
export const ORG_LEVELS = Object.freeze(['jefe_servicio', 'jefe_seccion', 'jefe_negociado', 'administrativo']);
export const ORG_SECTIONS = Object.freeze([
  'Dirección del Servicio',
  'Gestión Tributaria',
  'Inspección',
  'Catastro',
  'Apoyo transversal',
]);
export const ORG_ASSIGNMENT_MODES = Object.freeze(['titular', 'itinerante', 'colaboracion']);

export const ORG_STRUCTURE = Object.freeze({
  'Dirección del Servicio': ['Jefatura del Servicio'],
  'Gestión Tributaria': [
    'Jefatura de Sección',
    'Negociado de Tributos',
    'Negociado de Tasas Medioambientales',
    'Apoyo itinerante de Sección',
  ],
  Inspección: [
    'Jefatura de Sección',
    'Negociado de Inspección',
    'Negociado de Procedimientos',
    'Apoyo itinerante de Sección',
  ],
  Catastro: [
    'Jefatura de Sección',
    'Negociado de Inmuebles',
    'Apoyo itinerante de Sección',
  ],
  'Apoyo transversal': ['Itinerante entre varias secciones'],
});

const DEFAULT_SETTINGS = Object.freeze({
  defaultView: 'kanban',
  workspaceName: 'TeamFlow',
  workspaceTagline: 'Gestión operativa de equipo',
  compactCards: false,
  theme: 'esmeralda-nordica',
  adminEmails: [],
});

// ============================================================================
// 3. CATÁLOGO BASE DE ENTIDADES (Precarga inicial si la tabla en nube está vacía)
// ============================================================================
const ENTITY_ORG_KEYWORDS = [
  'DIPU.', 'JUNTA ', 'COLEGIO', 'COLEG.', 'CON.VIV', 'INST.CULT', 'TESORERIA',
  'ASO.', 'SEPEI', 'A.E.A.T', 'GER. TERRIT', 'CORREOS', 'DIR. GENERAL',
  'CONSORCIO', 'ADISGATA', 'ASAMBLEA', 'UNIVERSIDAD', 'MASMEDIO', 'O.A.R.',
  'OARGT', 'FITEX', 'BUFETE', 'GESTORES', 'PATRONATO', 'CAMARA ',
];

function inferEntityCategory(code, name) {
  const upper = String(name || '').toUpperCase();
  if (upper.startsWith('E.L.M.') || upper.includes(' E.L.M.')) return 'elm';
  if (upper.startsWith('MAN.') || upper.startsWith('MANCOMUNIDAD')) return 'mancomunidad';
  if (upper.startsWith('C.REG') || upper.startsWith('C. REG')) return 'regantes';
  if (String(code) === '99999' || ENTITY_ORG_KEYWORDS.some((kw) => upper.includes(kw))) {
    return 'organismo';
  }
  return 'ayuntamiento';
}

const DEFAULT_ENTITIES_RAW = [
  ["10001", "ABADIA"], ["10002", "ABERTURA"], ["10003", "ACEBO"], ["10004", "ACEHUCHE"],
  ["10005", "ACEITUNA"], ["10006", "AHIGAL"], ["10007", "ALBALA"], ["10008", "ALCANTARA"],
  ["10009", "ALCOLLARIN"], ["10010", "ALCUESCAR"], ["10011", "ALDEACENTENERA"], ["10012", "ALDEA DEL CANO"],
  ["10013", "ALDEA DEL OBISPO"], ["10014", "ALDEANUEVA DE LA VERA"], ["10015", "ALDEANUEVA DEL CAMINO"], ["10016", "ALDEHUELA DEL JERTE"],
  ["10017", "ALIA"], ["10018", "ALISEDA"], ["10019", "ALMARAZ"], ["10020", "ALMOHARIN"],
  ["10021", "ARROYO DE LA LUZ"], ["10022", "ARROYOMOLINOS DE VERA"], ["10023", "ARROYOMOLINOS"], ["10024", "BAÑOS DE MONTEMAYOR"],
  ["10025", "BARRADO"], ["10026", "BELVIS DE MONROY"], ["10027", "BENQUERENCIA"], ["10028", "BERROCALEJO"],
  ["10029", "BERZOCANA"], ["10030", "BOHONAL DE IBOR"], ["10031", "BOTIJA"], ["10032", "BROZAS"],
  ["10033", "CABAÑAS DEL CASTILLO"], ["10034", "CABEZABELLOSA"], ["10035", "CABEZUELA DEL VALLE"], ["10036", "CABRERO"],
  ["10037", "CACERES"], ["10038", "CACHORRILLA"], ["10039", "CADALSO"], ["10040", "CALZADILLA"],
  ["10041", "CAMINOMORISCO"], ["10042", "CAMPILLO DE DELEITOSA"], ["10043", "CAMPO LUGAR"], ["10044", "CAÑAMERO"],
  ["10045", "CAÑAVERAL"], ["10046", "CARBAJO"], ["10047", "CARCABOSO"], ["10048", "CARRASCALEJO"],
  ["10049", "CASAR DE CACERES"], ["10050", "CASAR DE PALOMERO"], ["10051", "CASARES DE LAS HURDES"], ["10052", "CASAS DE DON ANTONIO"],
  ["10053", "CASAS DE DON GOMEZ"], ["10054", "CASAS DEL CASTAÑAR"], ["10055", "CASAS DEL MONTE"], ["10056", "CASAS DE MILLAN"],
  ["10057", "CASAS DE MIRAVETE"], ["10058", "CASATEJADA"], ["10059", "CASILLAS DE CORIA"], ["10060", "CASTAÑAR DE IBOR"],
  ["10061", "CECLAVIN"], ["10062", "CEDILLO"], ["10063", "CEREZO"], ["10064", "CILLEROS"],
  ["10065", "COLLADO"], ["10066", "CONQUISTA DE LA SIERRA"], ["10067", "CORIA"], ["10068", "CUACOS DE YUSTE"],
  ["10069", "LA CUMBRE"], ["10070", "DELEITOSA"], ["10071", "DESCARGAMARIA"], ["10072", "ELJAS"],
  ["10073", "ESCURIAL"], ["10075", "FRESNEDOSO DE IBOR"], ["10076", "GALISTEO"], ["10077", "GARCIAZ"],
  ["10078", "LA GARGANTA"], ["10079", "GARGANTA LA OLLA"], ["10080", "GARGANTILLA"], ["10081", "GARGUERA"],
  ["10082", "GARROVILLAS ALCONETAR"], ["10083", "GARVIN"], ["10084", "GATA"], ["10085", "EL GORDO"],
  ["10086", "LA GRANJA"], ["10087", "GUADALUPE"], ["10088", "GUIJO DE CORIA"], ["10089", "GUIJO DE GALISTEO"],
  ["10090", "GUIJO DE GRANADILLA"], ["10091", "GUIJO DE SANTA BARBARA"], ["10092", "HERGUIJUELA"], ["10093", "HERNAN-PEREZ"],
  ["10094", "HERRERA DE ALCANTARA"], ["10095", "HERRERUELA"], ["10096", "HERVAS"], ["10097", "HIGUERA"],
  ["10098", "HINOJAL"], ["10099", "HOLGUERA"], ["10100", "HOYOS"], ["10101", "HUELAGA"],
  ["10102", "IBAHERNANDO"], ["10103", "JARAICEJO"], ["10104", "JARAIZ DE LA VERA"], ["10105", "JARANDILLA DE LA VERA"],
  ["10106", "JARILLA"], ["10107", "JERTE"], ["10108", "LADRILLAR"], ["10109", "LOGROSAN"],
  ["10110", "LOSAR DE LA VERA"], ["10111", "MADRIGAL DE LA VERA"], ["10112", "MADRIGALEJO"], ["10113", "MADROÑERA"],
  ["10114", "MAJADAS"], ["10115", "MALPARTIDA DE CACERES"], ["10116", "MALPARTIDA DE PLASENCIA"], ["10117", "MARCHAGAZ"],
  ["10118", "MATA DE ALCANTARA"], ["10119", "MEMBRIO"], ["10120", "MESAS DE IBOR"], ["10121", "MIAJADAS"],
  ["10122", "MILLANES"], ["10123", "MIRABEL"], ["10124", "MOHEDAS DE GRANADILLA"], ["10125", "MONROY"],
  ["10126", "MONTANCHEZ"], ["10127", "MONTEHERMOSO"], ["10128", "MORALEJA"], ["10129", "MORCILLO"],
  ["10130", "NAVACONCEJO"], ["10131", "NAVALMORAL DE LA MATA"], ["10132", "NAVALVILLAR DE IBOR"], ["10133", "NAVAS DEL MADROÑO"],
  ["10134", "NAVEZUELAS"], ["10135", "NUÑOMORAL"], ["10136", "OLIVA DE PLASENCIA"], ["10137", "PALOMERO"],
  ["10138", "PASARON DE LA VERA"], ["10139", "PEDROSO DE ACIM"], ["10140", "PERALEDA DE LA MATA"], ["10141", "PERALEDA DE SAN ROMAN"],
  ["10142", "PERALES DEL PUERTO"], ["10143", "PESCUEZA"], ["10144", "LA PESGA"], ["10145", "PIEDRAS ALBAS"],
  ["10146", "PINOFRANQUEADO"], ["10147", "PIORNAL"], ["10148", "PLASENCIA"], ["10149", "PLASENZUELA"],
  ["10150", "PORTAJE"], ["10151", "PORTEZUELO"], ["10152", "POZUELO DE ZARZON"], ["10153", "PUERTO DE SANTA CRUZ"],
  ["10154", "REBOLLAR"], ["10155", "RIOLOBOS"], ["10156", "ROBLEDILLO DE GATA"], ["10157", "ROBLEDILLO DE LA VERA"],
  ["10158", "ROBLEDILLO DE TRUJILLO"], ["10159", "ROBLEDOLLANO"], ["10160", "ROMANGORDO"], ["10161", "RUANES"],
  ["10162", "SALORINO"], ["10163", "SALVATIERRA DE SANTIAGO"], ["10164", "SAN MARTIN DE TREVEJO"], ["10165", "SANTA ANA"],
  ["10166", "SANTA CRUZ DE LA SIERRA"], ["10167", "SANTA CRUZ DE PANIAGUA"], ["10168", "SANTA MARTA DE MAGASCA"], ["10169", "SANTIAGO DE ALCANTARA"],
  ["10170", "SANTIAGO DEL CAMPO"], ["10171", "SANTIBAÑEZ EL ALTO"], ["10172", "SANTIBAÑEZ EL BAJO"], ["10173", "SAUCEDILLA"],
  ["10174", "SEGURA DE TORO"], ["10175", "SERRADILLA"], ["10176", "SERREJON"], ["10177", "SIERRA DE FUENTES"],
  ["10178", "TALAVAN"], ["10179", "TALAVERUELA"], ["10180", "TALAYUELA"], ["10181", "TEJEDA DE TIETAR"],
  ["10182", "TORIL"], ["10183", "TORNAVACAS"], ["10184", "EL TORNO"], ["10185", "TORRECILLA LOS ANGELES"],
  ["10186", "TORRECILLAS DE LA TIESA"], ["10187", "TORRE DE DON MIGUEL"], ["10188", "TORRE DE SANTA MARIA"], ["10189", "TORREJONCILLO"],
  ["10190", "TORREJON EL RUBIO"], ["10191", "TORREMENGA"], ["10192", "TORREMOCHA"], ["10193", "TORREORGAZ"],
  ["10194", "TORREQUEMADA"], ["10195", "TRUJILLO"], ["10196", "VALDASTILLAS"], ["10197", "VALDECAÑAS DE TAJO"],
  ["10198", "VALDEFUENTES"], ["10199", "VALDEHUNCAR"], ["10200", "VALDELACASA DE TAJO"], ["10201", "VALDEMORALES"],
  ["10202", "VALDEOBISPO"], ["10203", "VALENCIA DE ALCANTARA"], ["10204", "VALVERDE DE LA VERA"], ["10205", "VALVERDE DEL FRESNO"],
  ["10206", "VIANDAR DE LA VERA"], ["10207", "VILLA DEL CAMPO"], ["10208", "VILLA DEL REY"], ["10209", "VILLAMESIAS"],
  ["10210", "VILLAMIEL"], ["10211", "VILLANUEVA DE LA SIERRA"], ["10212", "VILLANUEVA DE LA VERA"], ["10213", "VILLAR DEL PEDROSO"],
  ["10214", "VILLAR DE PLASENCIA"], ["10215", "VILLASBUENAS DE GATA"], ["10216", "ZARZA DE GRANADILLA"], ["10217", "ZARZA DE MONTANCHEZ"],
  ["10218", "ZARZA LA MAYOR"], ["10219", "ZORITA"], ["10220", "EXCMA. DIPU. TOLEDO"], ["10221", "EXCMA. DIPU. SALAMANCA"],
  ["10222", "HERGUIJUELA LA SIERRA"], ["10223", "SOTOSERRANO"], ["10224", "PUENTE DEL ARZOBISPO"], ["10225", "OROPESA"],
  ["10226", "VALDEVERDEJA"], ["10227", "ALCOLEA DEL TAJO"], ["10228", "TORRICO"], ["10229", "JUNTA DE EXTREMADURA"],
  ["10230", "EXCMA. DIPU. CACERES"], ["10231", "COLEGIO SECRET. E INT."], ["10232", "MAN. PASTOS PE S ROMAN"], ["10233", "ROSALEJO"],
  ["10234", "CON.VIV URB. Y TRANSP."], ["10235", "MANCOMUNIDAD LAS HURDES"], ["10236", "INST.CULT. EL BROCENSE"], ["10237", "PLASENCIA TESORERIA"],
  ["10238", "C.REGANTES CANAL ORELLANA"], ["10239", "C.REGANTES GARGANTA ANCHA"], ["10240", "C.REGANTES DE PIORNAL"], ["10241", "MANCOMUNIDAD VALLE DEL JERTE"],
  ["10242", "C.REGANTES EL TORNO"], ["10243", "C.REGANTES GARGANTA MADRIGALA"], ["10244", "VEGAVIANA"], ["10245", "ASO. MUNICIP.HIDROELEC"],
  ["10246", "MANCOMUNIDAD LAS VILLUERCAS"], ["10247", "MAN. SIERRA SAN PEDRO"], ["10248", "MAN. SIERRA MONTANCHEZ"], ["10249", "MAN. VALLE DEL AMBROZ"],
  ["10250", "E.L.M. AZABAL"], ["10251", "MAN. ZONA CENTRO"], ["10252", "SEPEI"], ["10253", "C.REGANTES ALARDOS MADRIG.VERA"],
  ["10254", "C.REGANTES GARGANTILLA"], ["10255", "ALAGON DEL RIO"], ["10256", "MAN. DEL TAMUJA"], ["10257", "C.REGANTES MARGEN IZQ ROSARITO"],
  ["10258", "C.REGANTES MARGEN DCH ROSARITO"], ["10259", "C.REGANTES MARGEN DCH ALAGON"], ["10260", "C.REGANTES PRESA LAS FRAGUAS"], ["10261", "MAN. SIERRA DE GATA"],
  ["10262", "MAN. VALLE DEL ALAGON"], ["10263", "A.E.A.T."], ["10264", "GER. TERRIT. CATASTRO"], ["10265", "CORREOS"],
  ["10266", "DIR. GENERAL TRAFICO"], ["10267", "CONSORCIO MEDIO XXI"], ["10268", "ADISGATA"], ["10269", "MAN. DE LA VERA"],
  ["10270", "C.REGANTES S.JORGE NAVACONCEJO"], ["10271", "MAN. CAMPO ARAÑUELO"], ["10272", "C.REGANTES EMBALSE BORBOLLON"], ["10273", "C.REGANTES MARGEN DCHA JERTE"],
  ["10274", "MAN. COMARCA TRUJILLO"], ["10275", "ASAMBLEA DE EXTREMADURA"], ["10276", "E.L.M. VALDEIÑIGOS"], ["10277", "TIETAR"],
  ["10278", "MAN. RIVEROS DEL TAJO"], ["10279", "MAN. RIVERA FRESNEDOSA"], ["10280", "C.REGANTES RIO AYUELA"], ["10281", "UNIVERSIDAD DE EXTREMADURA"],
  ["10282", "MANCOMUNIDAD TRASIERRA-GRANADI"], ["10283", "C.REGANTES SIERRA CABRERA"], ["10284", "PUEBLONUEVO DE MIRAMONTES"], ["10285", "C.REGANTES PINOS ALTOS"],
  ["10286", "C.REGANTES LOS OCHO CAÑOS"], ["10287", "C.REG.CASCARONES Y PEDRO CHATE"], ["10288", "PRADOCHANO"], ["10289", "SAN GIL"],
  ["10290", "C.REG. GUIJO DE SANTA BARBARA"], ["10291", "MAN. DE AGUAS LAS TRES TORRES"], ["10292", "C.REGANTES VALDEIÑIGOS"], ["10293", "C.REGANTES VALDASTILLAS"],
  ["10294", "E.L.M. LA MOHEDA DE GATA"], ["10295", "E.L.M. NAVATRASIERRA"], ["10296", "MASMEDIO"], ["10297", "C. REGANTES DEL JERTE"],
  ["10298", "COLEG. NOTARIAL DE EXTREMADURA"], ["10299", "O.A.R. BADAJOZ"], ["10900", "O.A.R.G.T."], ["10901", "(No Usar) ROSALEJO"],
  ["10902", "(No Usar) VEGAVIANA"], ["10903", "(No Usar) ALAGON DEL RIO"], ["10904", "(No Usar) TIETAR"], ["10988", "FITEX ILUNION"],
  ["10989", "BUFETE ASESORIA"], ["10990", "GESTORES ADMINISTRATIVOS"], ["10991", "PATRONATO DE LA VIVIENDA"], ["10992", "C.REGANTES VALDECAÑAS"],
  ["10993", "C.REGANTES NAVEZUELAS"], ["10994", "C.REGANTES MARGEN IZDA ALAGON"], ["10995", "JUNTA COMPENSACION LAS ARENAS"], ["10996", "CAMARA DE LA PROPIEDAD"],
  ["10997", "TESORERIA TERR.SEG. SOCIAL"], ["10998", "CAMARA DE COMERCIO"], ["10999", "C.REGANTES EL ROBLEDO"], ["99999", "OARGT (Contabilidad)"],
];

const DEFAULT_ENTITIES = DEFAULT_ENTITIES_RAW.map(([code, name]) => ({
  id: `ent-${code}`,
  code,
  name,
  category: inferEntityCategory(code, name),
  active: !name.toUpperCase().startsWith('(NO USAR)'),
  notes: '',
}));

// ============================================================================
// 4. GESTIÓN DE SESIÓN Y PANTALLA DE LOGIN
// ============================================================================
let authPromise = null;
let currentAuthEmail = '';

export function getCurrentUserEmail() {
  return currentAuthEmail;
}

function updateAuthUI(user) {
  const overlay = document.getElementById('supabaseAuthOverlay');
  const emailLabel = document.getElementById('authUserEmail');
  const logoutBtn = document.getElementById('btnLogoutSupabase');

  if (user) {
    currentAuthEmail = user.email || '';
    if (overlay) overlay.style.display = 'none';
    if (emailLabel) emailLabel.textContent = `Sesión: ${user.email}`;
    if (logoutBtn) {
      logoutBtn.hidden = false;
      logoutBtn.onclick = async () => {
        await supabase.auth.signOut();
        window.location.reload();
      };
    }
  } else {
    currentAuthEmail = '';
    if (overlay) overlay.style.display = 'flex';
    if (logoutBtn) logoutBtn.hidden = true;
  }
}

async function requireAuth() {
  const { data: { session } } = await supabase.auth.getSession();
  if (session?.user) {
    updateAuthUI(session.user);
    return session.user;
  }

  updateAuthUI(null);

  if (!authPromise) {
    authPromise = new Promise((resolve) => {
      const form = document.getElementById('supabaseLoginForm');
      const errorBox = document.getElementById('supaLoginError');
      const submitBtn = document.getElementById('btnSupaLoginSubmit');

      if (!form) return;

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (errorBox) errorBox.hidden = true;
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Verificando...';
        }

        const email = document.getElementById('supaLoginEmail').value.trim();
        const password = document.getElementById('supaLoginPassword').value;

        const { data, error } = await supabase.auth.signInWithPassword({ email, password });

        if (error) {
          if (errorBox) {
            errorBox.textContent = 'Credenciales incorrectas o usuario no autorizado.';
            errorBox.hidden = false;
          }
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Entrar al espacio';
          }
          return;
        }

        updateAuthUI(data.user);
        resolve(data.user);
      });
    });
  }

  return authPromise;
}

// ============================================================================
// 5. UTILIDADES Y MAPEO DE COLUMNAS (camelCase <-> snake_case)
// ============================================================================
function generateId(prefix = 'item') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function todayIsoDate() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function mapItemFromDb(row) {
  return {
    id: row.id,
    code: row.code,
    type: row.type,
    title: row.title,
    description: row.description || '',
    assignee: row.assignee,
    priority: row.priority || 'media',
    status: row.status || 'pendiente',
    dueDate: row.due_date || '',
    entityCode: row.entity_code || '',
    entityName: row.entity_name || '',
    subtasks: Array.isArray(row.subtasks) ? row.subtasks : [],
    attachments: Array.isArray(row.attachments) ? row.attachments : [],
    statusHistory: Array.isArray(row.status_history) ? row.status_history : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapItemToDb(item) {
  const out = {};
  if ('id' in item) out.id = item.id;
  if ('code' in item) out.code = item.code;
  if ('type' in item) out.type = item.type;
  if ('title' in item) out.title = item.title;
  if ('description' in item) out.description = item.description;
  if ('assignee' in item) out.assignee = item.assignee;
  if ('priority' in item) out.priority = item.priority;
  if ('status' in item) out.status = item.status;
  if ('dueDate' in item) out.due_date = item.dueDate;
  if ('entityCode' in item) out.entity_code = item.entityCode;
  if ('entityName' in item) out.entity_name = item.entityName;
  if ('subtasks' in item) out.subtasks = item.subtasks;
  if ('attachments' in item) out.attachments = item.attachments;
  if ('statusHistory' in item) out.status_history = item.statusHistory;
  if ('createdAt' in item) out.created_at = item.createdAt;
  if ('updatedAt' in item) out.updated_at = item.updatedAt;
  return out;
}

function mapProfileFromDb(row) {
  return {
    id: row.id,
    employeeCode: row.employee_code || '',
    name: row.name,
    role: row.role || '',
    kind: row.kind || 'equipo',
    email: row.email || '',
    phone: row.phone || '',
    extension: row.extension || '',
    specialty: row.specialty || '',
    positionLevel: row.position_level || 'administrativo',
    sectionUnit: row.section_unit || '',
    negociadoUnit: row.negociado_unit || '',
    assignmentMode: row.assignment_mode || 'titular',
    collaboratingSections: Array.isArray(row.collaborating_sections) ? row.collaborating_sections : [],
    reportsTo: row.reports_to || '',
  };
}

function mapProfileToDb(p) {
  return {
    id: p.id || generateId('mem'),
    employee_code: p.employeeCode || '',
    name: p.name,
    role: p.role || '',
    kind: p.kind || 'equipo',
    email: p.email || '',
    phone: p.phone || '',
    extension: p.extension || '',
    specialty: p.specialty || '',
    position_level: p.positionLevel || 'administrativo',
    section_unit: p.sectionUnit || '',
    negociado_unit: p.negociadoUnit || '',
    assignment_mode: p.assignmentMode || 'titular',
    collaborating_sections: Array.isArray(p.collaboratingSections) ? p.collaboratingSections : [],
    reports_to: p.reportsTo || '',
  };
}

function mapEntityFromDb(row) {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    category: row.category || 'ayuntamiento',
    active: row.active !== false,
    notes: row.notes || '',
  };
}

function mapEntityToDb(e) {
  return {
    id: e.id || (e.code ? `ent-${e.code}` : generateId('ent')),
    code: e.code,
    name: e.name,
    category: e.category || 'ayuntamiento',
    active: e.active !== false,
    notes: e.notes || '',
  };
}

// ============================================================================
// 6. OPERACIONES CRUD DE REGISTROS (TAREAS E INCIDENCIAS)
// ============================================================================
export async function getAll() {
  await requireAuth();
  const { data, error } = await supabase
    .from('items')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data || []).map(mapItemFromDb);
}

export async function create(itemData) {
  await requireAuth();
  const { data: existing } = await supabase.from('items').select('code');
  const maxSeq = (existing || []).reduce((acc, row) => {
    const m = String(row.code || '').match(/-(\d+)$/);
    return m ? Math.max(acc, parseInt(m[1], 10)) : acc;
  }, 110);

  let resolvedEntityName = itemData.entityName || '';
  if (itemData.entityCode && !resolvedEntityName) {
    const entities = await getEntities();
    const match = entities.find((e) => e.code === itemData.entityCode);
    if (match) resolvedEntityName = match.name;
  }

  const prefix = itemData.type === 'incidencia' ? 'INC' : 'TAR';
  const now = new Date().toISOString();
  const newItem = {
    id: generateId('item'),
    code: `${prefix}-${maxSeq + 1}`,
    type: itemData.type,
    title: String(itemData.title || '').trim(),
    description: String(itemData.description || '').trim(),
    assignee: String(itemData.assignee || '').trim(),
    priority: itemData.priority || 'media',
    status: itemData.status || 'pendiente',
    dueDate: itemData.dueDate || '',
    entityCode: itemData.entityCode || '',
    entityName: resolvedEntityName,
    subtasks: Array.isArray(itemData.subtasks) ? itemData.subtasks : [],
    attachments: Array.isArray(itemData.attachments) ? itemData.attachments : [],
    statusHistory: [{ date: todayIsoDate(), status: itemData.status || 'pendiente' }],
    createdAt: now,
    updatedAt: now,
  };

  const { data, error } = await supabase.from('items').insert(mapItemToDb(newItem)).select().single();
  if (error) throw new Error(error.message);

  const profiles = await getTeamProfiles();
  if (newItem.assignee && !profiles.some((p) => p.name.toLowerCase() === newItem.assignee.toLowerCase())) {
    await saveTeamProfile({ name: newItem.assignee });
  }

  return mapItemFromDb(data);
}

export async function update(id, updates) {
  await requireAuth();
  const { data: currentRow, error: fetchErr } = await supabase.from('items').select('*').eq('id', id).single();
  if (fetchErr || !currentRow) throw new Error('No se encontró el registro.');

  const current = mapItemFromDb(currentRow);
  const patch = { ...updates, updatedAt: new Date().toISOString() };

  if ('entityCode' in patch && !('entityName' in patch)) {
    if (!patch.entityCode) {
      patch.entityName = '';
    } else {
      const entities = await getEntities();
      const match = entities.find((e) => e.code === patch.entityCode);
      patch.entityName = match ? match.name : '';
    }
  }

  if (patch.type && patch.type !== current.type && current.code) {
    const [, num] = current.code.split('-');
    if (num) patch.code = `${patch.type === 'incidencia' ? 'INC' : 'TAR'}-${num}`;
  }

  if (patch.status && patch.status !== current.status) {
    const today = todayIsoDate();
    const history = [...current.statusHistory];
    if (history.length > 0 && history[history.length - 1].date === today) {
      history[history.length - 1] = { date: today, status: patch.status };
    } else {
      history.push({ date: today, status: patch.status });
    }
    patch.statusHistory = history;
  }

  const { data, error } = await supabase
    .from('items')
    .update(mapItemToDb(patch))
    .eq('id', id)
    .select()
    .single();

  if (error) throw new Error(error.message);
  return mapItemFromDb(data);
}

export async function deleteItem(id) {
  await requireAuth();
  const { data: currentRow } = await supabase.from('items').select('attachments').eq('id', id).single();
  if (currentRow && Array.isArray(currentRow.attachments)) {
    const keys = currentRow.attachments.map((a) => a.storageKey || a.id).filter(Boolean);
    if (keys.length > 0) {
      await supabase.storage.from('attachments').remove(keys);
    }
  }
  const { error } = await supabase.from('items').delete().eq('id', id);
  if (error) throw new Error(error.message);
  return { deleted: true, id };
}

// ============================================================================
// 7. SUBTAREAS
// ============================================================================
export async function addSubtask(itemId, subtaskData) {
  await requireAuth();
  const { data: row } = await supabase.from('items').select('subtasks').eq('id', itemId).single();
  const subtasks = Array.isArray(row?.subtasks) ? row.subtasks : [];
  const status = subtaskData.status || (subtaskData.done ? 'resuelto' : 'pendiente');
  subtasks.push({
    id: generateId('sub'),
    title: String(subtaskData.title || '').trim(),
    comment: String(subtaskData.comment || '').trim(),
    status,
    dueDate: String(subtaskData.dueDate || '').trim(),
    done: status === 'resuelto',
  });
  return update(itemId, { subtasks });
}

export async function updateSubtask(itemId, subtaskId, patch) {
  await requireAuth();
  const { data: row } = await supabase.from('items').select('subtasks').eq('id', itemId).single();
  const subtasks = (row?.subtasks || []).map((s) => {
    if (s.id !== subtaskId) return s;
    const merged = { ...s, ...patch };
    if ('status' in patch && !('done' in patch)) merged.done = patch.status === 'resuelto';
    if ('done' in patch && !('status' in patch)) merged.status = patch.done ? 'resuelto' : 'pendiente';
    return merged;
  });
  return update(itemId, { subtasks });
}

export async function toggleSubtask(itemId, subtaskId) {
  await requireAuth();
  const { data: row } = await supabase.from('items').select('subtasks').eq('id', itemId).single();
  const subtasks = (row?.subtasks || []).map((s) => {
    if (s.id !== subtaskId) return s;
    const nextDone = !s.done;
    return { ...s, done: nextDone, status: nextDone ? 'resuelto' : 'pendiente' };
  });
  return update(itemId, { subtasks });
}

export async function deleteSubtask(itemId, subtaskId) {
  await requireAuth();
  const { data: row } = await supabase.from('items').select('subtasks').eq('id', itemId).single();
  const subtasks = (row?.subtasks || []).filter((s) => s.id !== subtaskId);
  return update(itemId, { subtasks });
}

// ============================================================================
// 8. ADJUNTOS EN SUPABASE STORAGE (BUCKET: 'attachments')
// ============================================================================
export async function saveAttachmentBlob(storageKey, fileOrBlob) {
  await requireAuth();
  if (fileOrBlob.size > MAX_ATTACHMENT_BYTES) {
    throw new Error('El archivo supera el límite máximo permitido de 20 MB.');
  }
  const { error } = await supabase.storage.from('attachments').upload(storageKey, fileOrBlob, { upsert: true });
  if (error) throw new Error(`Error al subir archivo: ${error.message}`);
  return { storageKey, storageProvider: 'supabase' };
}

export async function getAttachmentBlob(storageKey) {
  await requireAuth();
  const { data, error } = await supabase.storage.from('attachments').download(storageKey);
  if (error) return null;
  return data;
}

export async function deleteAttachmentBlob(storageKey) {
  await requireAuth();
  if (!storageKey) return;
  await supabase.storage.from('attachments').remove([storageKey]);
}

// ============================================================================
// 9. PERFILES DE EQUIPO Y COLABORADORES
// ============================================================================
export async function getTeamProfiles() {
  await requireAuth();
  const { data, error } = await supabase.from('profiles').select('*').order('name');
  if (error) throw new Error(error.message);
  return (data || []).map(mapProfileFromDb);
}

export async function saveTeamProfile(profileData) {
  await requireAuth();
  const payload = mapProfileToDb(profileData);
  const { data, error } = await supabase.from('profiles').upsert(payload).select().single();
  if (error) throw new Error(error.message);
  return mapProfileFromDb(data);
}

export async function deleteTeamProfile(idOrName) {
  await requireAuth();
  await supabase.from('profiles').delete().or(`id.eq.${idOrName},name.eq.${idOrName}`);
  return getTeamProfiles();
}

export async function getTeamMembers() {
  const profiles = await getTeamProfiles();
  return profiles.map((p) => p.name);
}

export async function addTeamMember(name, extra = {}) {
  await saveTeamProfile({ name, ...extra });
  return getTeamMembers();
}

export async function removeTeamMember(name) {
  await deleteTeamProfile(name);
  return getTeamMembers();
}

// ============================================================================
// 10. ENTIDADES Y ADMINISTRACIONES
// ============================================================================
export async function getEntities() {
  await requireAuth();
  const { data, error } = await supabase.from('entities').select('*').order('code');
  if (error) throw new Error(error.message);

  // Si la tabla está vacía la primera vez, precargar el catálogo de 316 entidades
  if (!data || data.length === 0) {
    const seedRows = DEFAULT_ENTITIES.map(mapEntityToDb);
    const { data: inserted } = await supabase.from('entities').upsert(seedRows).select();
    return (inserted || seedRows).map(mapEntityFromDb).sort((a, b) => a.code.localeCompare(b.code, 'es', { numeric: true }));
  }

  return data.map(mapEntityFromDb).sort((a, b) => a.code.localeCompare(b.code, 'es', { numeric: true }));
}

export async function saveEntity(entityData) {
  await requireAuth();
  const payload = mapEntityToDb(entityData);
  const { data, error } = await supabase.from('entities').upsert(payload).select().single();
  if (error) throw new Error(error.message);
  return mapEntityFromDb(data);
}

export async function deleteEntity(idOrCode) {
  await requireAuth();
  await supabase.from('entities').delete().or(`id.eq.${idOrCode},code.eq.${idOrCode}`);
  return getEntities();
}

export async function resetEntitiesCatalog() {
  await requireAuth();
  const seedRows = DEFAULT_ENTITIES.map(mapEntityToDb);
  await supabase.from('entities').upsert(seedRows);
  return getEntities();
}

// ============================================================================
// 10B. NOTAS TIPO POST-IT (Exclusivamente en Supabase, tabla `public.notes`)
// ============================================================================
function normalizeNote(raw = {}) {
  const now = new Date().toISOString();
  const color = NOTE_COLORS.includes(raw.color) ? raw.color : 'amarillo';
  const category = NOTE_CATEGORIES.includes(raw.category) ? raw.category : 'general';
  return {
    id: raw.id || generateId('note'),
    title: String(raw.title || '').trim(),
    content: String(raw.content || ''),
    color,
    pinned: Boolean(raw.pinned),
    archived: Boolean(raw.archived),
    category,
    entityCode: String(raw.entityCode ?? raw.entity_code ?? '').trim(),
    entityName: String(raw.entityName ?? raw.entity_name ?? '').trim(),
    author: String(raw.author || currentAuthEmail || '').trim().toLowerCase(),
    position: Number.isFinite(Number(raw.position)) ? Number(raw.position) : 0,
    createdAt: raw.createdAt || raw.created_at || now,
    updatedAt: raw.updatedAt || raw.updated_at || now,
  };
}

function mapNoteFromDb(row) {
  return normalizeNote({
    id: row.id,
    title: row.title,
    content: row.content,
    color: row.color,
    pinned: row.pinned,
    archived: row.archived,
    category: row.category,
    entityCode: row.entity_code,
    entityName: row.entity_name,
    author: row.author,
    position: row.position,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });
}

function mapNoteToDb(note) {
  const n = normalizeNote(note);
  return {
    id: n.id,
    title: n.title,
    content: n.content,
    color: n.color,
    pinned: n.pinned,
    archived: n.archived,
    category: n.category,
    entity_code: n.entityCode,
    entity_name: n.entityName,
    author: n.author,
    position: n.position,
    created_at: n.createdAt,
    updated_at: n.updatedAt,
  };
}

function sortNotes(list) {
  return [...list].sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
    if ((a.position ?? 0) !== (b.position ?? 0)) return (a.position ?? 0) - (b.position ?? 0);
    return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
  });
}

function formatSupabaseNotesError(error) {
  console.error('[TAREAS_GT] Error Supabase (notes):', error);
  const code = error?.code ? `[${error.code}] ` : '';
  return `Supabase (notes): ${code}${error?.message || 'Error desconocido'}`;
}

export async function getNotes() {
  await requireAuth();
  const { data, error } = await supabase
    .from('notes')
    .select('*')
    .order('pinned', { ascending: false })
    .order('position', { ascending: true })
    .order('updated_at', { ascending: false });

  if (error) throw new Error(formatSupabaseNotesError(error));
  return sortNotes((data || []).map(mapNoteFromDb));
}

export async function saveNote(noteData) {
  await requireAuth();
  const now = new Date().toISOString();
  const isUpdate = Boolean(noteData && noteData.id);
  let resolvedEntityName = String(noteData.entityName || '').trim();
  const cleanEntityCode = String(noteData.entityCode || '').trim();
  if (cleanEntityCode && !resolvedEntityName) {
    const entities = await getEntities();
    const match = entities.find((e) => e.code === cleanEntityCode);
    if (match) resolvedEntityName = match.name;
  } else if (!cleanEntityCode) {
    resolvedEntityName = '';
  }

  const normalized = normalizeNote({
    ...noteData,
    author: isUpdate
      ? String(noteData.author || currentAuthEmail || '').trim().toLowerCase()
      : String(currentAuthEmail || noteData.author || '').trim().toLowerCase(),
    entityCode: cleanEntityCode,
    entityName: resolvedEntityName,
    updatedAt: now,
  });

  const dbRow = mapNoteToDb(normalized);
  const query = isUpdate
    ? supabase.from('notes').update(dbRow).eq('id', normalized.id).select().single()
    : supabase.from('notes').insert(dbRow).select().single();

  const { data, error } = await query;

  if (error) throw new Error(formatSupabaseNotesError(error));
  return mapNoteFromDb(data);
}

export async function deleteNote(id) {
  await requireAuth();
  const { data, error } = await supabase.from('notes').delete().eq('id', id).select('id');
  if (error) throw new Error(formatSupabaseNotesError(error));
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error('No tienes permiso para eliminar esta nota.');
  }
  return { deleted: true, id };
}

export async function reorderNotes(orderedIds) {
  await requireAuth();
  if (!Array.isArray(orderedIds) || orderedIds.length === 0) return getNotes();

  const current = await getNotes();
  const posMap = new Map(orderedIds.map((id, index) => [id, index]));
  const updated = current.map((n) =>
    posMap.has(n.id) ? { ...n, position: posMap.get(n.id) } : n
  );

  const rows = updated.filter((n) => posMap.has(n.id)).map(mapNoteToDb);
  const { error } = await supabase.from('notes').upsert(rows);
  if (error) throw new Error(formatSupabaseNotesError(error));
  return sortNotes(updated);
}

// ============================================================================
// 10B. CHAT TIPO WHATSAPP EN EQUIPO (Supabase `public.chat_messages`)
// ============================================================================

function formatSupabaseChatError(error) {
  if (!error) return 'Error desconocido en Supabase (chat_messages).';
  const code = String(error.code || '');
  const msg = String(error.message || '');
  if (
    code === '42P01' ||
    code === 'PGRST205' ||
    (msg.toLowerCase().includes('chat_messages') && msg.toLowerCase().includes('not'))
  ) {
    return 'La tabla "chat_messages" aún no existe en Supabase. Ejecuta el archivo supabase_chat.sql en el SQL Editor de Supabase.';
  }
  if (code === '42501') {
    return 'Permiso denegado en "chat_messages". Ejecuta supabase_chat.sql en el SQL Editor de Supabase para conceder permisos.';
  }
  return `Supabase (chat_messages): ${code ? `[${code}] ` : ''}${msg || 'error inesperado'}`;
}

function mapChatFromDb(row) {
  return {
    id: String(row.id),
    threadKey: String(row.thread_key || ''),
    senderName: String(row.sender_name || ''),
    senderEmail: String(row.sender_email || ''),
    recipientName: String(row.recipient_name || ''),
    recipientEmail: String(row.recipient_email || ''),
    itemId: row.item_id ? String(row.item_id) : null,
    itemCode: String(row.item_code || ''),
    itemTitle: String(row.item_title || ''),
    body: String(row.body || ''),
    readAt: row.read_at || null,
    createdAt: row.created_at || new Date().toISOString(),
  };
}

function mapChatToDb(msg) {
  return {
    id: msg.id,
    thread_key: msg.threadKey,
    sender_name: msg.senderName,
    sender_email: msg.senderEmail || '',
    recipient_name: msg.recipientName,
    recipient_email: msg.recipientEmail || '',
    item_id: msg.itemId || null,
    item_code: msg.itemCode || '',
    item_title: msg.itemTitle || '',
    body: msg.body,
    read_at: msg.readAt || null,
    created_at: msg.createdAt || new Date().toISOString(),
  };
}

export async function getChatMessages() {
  await requireAuth();
  const { data, error } = await supabase
    .from('chat_messages')
    .select('*')
    .order('created_at', { ascending: true })
    .limit(2000);
  if (error) throw new Error(formatSupabaseChatError(error));
  return (data || []).map(mapChatFromDb);
}

export async function sendChatMessage(messageData) {
  await requireAuth();
  const body = String(messageData?.body || '').trim();
  if (!body) throw new Error('Escribe un mensaje antes de enviar.');
  const now = new Date().toISOString();
  const normalized = {
    id: messageData.id || generateId('msg'),
    threadKey: String(messageData.threadKey || '').trim(),
    senderName: String(messageData.senderName || '').trim() || 'Equipo',
    senderEmail: String(messageData.senderEmail || '').trim().toLowerCase(),
    recipientName: String(messageData.recipientName || '').trim() || 'Equipo',
    recipientEmail: String(messageData.recipientEmail || '').trim().toLowerCase(),
    itemId: messageData.itemId ? String(messageData.itemId) : null,
    itemCode: String(messageData.itemCode || '').trim(),
    itemTitle: String(messageData.itemTitle || '').trim(),
    body,
    readAt: null,
    createdAt: now,
  };
  const { data, error } = await supabase
    .from('chat_messages')
    .insert(mapChatToDb(normalized))
    .select()
    .single();
  if (error) throw new Error(formatSupabaseChatError(error));
  return mapChatFromDb(data);
}

export async function markChatMessagesRead(messageIds) {
  await requireAuth();
  if (!Array.isArray(messageIds) || messageIds.length === 0) return [];
  const now = new Date().toISOString();
  const { error } = await supabase
    .from('chat_messages')
    .update({ read_at: now })
    .in('id', messageIds);
  if (error) throw new Error(formatSupabaseChatError(error));
  return messageIds;
}

export async function deleteChatMessage(id) {
  await requireAuth();
  const { data, error } = await supabase.from('chat_messages').delete().eq('id', id).select('id');
  if (error) throw new Error(formatSupabaseChatError(error));
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error('Solo un usuario administrador puede eliminar mensajes del chat.');
  }
  return { deleted: true, id };
}

export async function deleteChatThread(messageIds) {
  await requireAuth();
  const ids = Array.isArray(messageIds) ? messageIds.filter(Boolean) : [];
  if (ids.length === 0) return { deleted: true, count: 0 };
  const { data, error } = await supabase.from('chat_messages').delete().in('id', ids).select('id');
  if (error) throw new Error(formatSupabaseChatError(error));
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error('Solo un usuario administrador puede eliminar conversaciones del chat.');
  }
  return { deleted: true, count: data.length, ids: data.map((r) => String(r.id)) };
}

export function subscribeChatMessages(onChange) {
  if (!supabase || typeof supabase.channel !== 'function') return () => {};
  try {
    const channel = supabase
      .channel('teamflow-chat-messages')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'chat_messages' },
        (payload) => {
          if (typeof onChange === 'function') onChange(payload);
        }
      )
      .subscribe();
    return () => {
      try {
        supabase.removeChannel(channel);
      } catch {
        // Ignorar limpieza de canal
      }
    };
  } catch {
    return () => {};
  }
}

// ============================================================================
// 10C. GESTOR DE PROYECTOS (Supabase `public.projects`)
// ============================================================================

function formatSupabaseProjectsError(error) {
  if (!error) return 'Error desconocido en Supabase (projects).';
  const code = String(error.code || '');
  const msg = String(error.message || '');
  if (
    code === '42P01' ||
    code === 'PGRST205' ||
    (msg.toLowerCase().includes('projects') && msg.toLowerCase().includes('not'))
  ) {
    return 'La tabla "projects" aún no existe en Supabase. Ejecuta el archivo supabase_projects.sql en el SQL Editor de Supabase.';
  }
  if (code === '42501') {
    return 'Acceso restringido en "projects". Solo el Jefe de Servicio y los administradores configurados pueden gestionar proyectos.';
  }
  return `Supabase (projects): ${code ? `[${code}] ` : ''}${msg || 'error inesperado'}`;
}

function normalizeProject(raw) {
  const now = new Date().toISOString();
  const status = PROJECT_STATUSES.includes(raw?.status) ? raw.status : 'planificacion';
  const priority = ITEM_PRIORITIES.includes(raw?.priority) ? raw.priority : 'media';
  const safeArray = (val) => (Array.isArray(val) ? val : []);
  return {
    id: String(raw?.id || generateId('prj')),
    code: String(raw?.code || '').trim(),
    name: String(raw?.name || '').trim(),
    description: String(raw?.description || '').trim(),
    status,
    priority,
    leadName: String(raw?.leadName ?? raw?.lead_name ?? '').trim(),
    teamMembers: safeArray(raw?.teamMembers ?? raw?.team_members)
      .map((m) => String(m || '').trim())
      .filter(Boolean),
    entityCode: String(raw?.entityCode ?? raw?.entity_code ?? '').trim(),
    entityName: String(raw?.entityName ?? raw?.entity_name ?? '').trim(),
    startDate: String(raw?.startDate ?? raw?.start_date ?? '').trim(),
    targetDate: String(raw?.targetDate ?? raw?.target_date ?? '').trim(),
    objectives: safeArray(raw?.objectives).map((o) => ({
      id: String(o?.id || generateId('obj')),
      title: String(o?.title || '').trim(),
      targetMetric: String(o?.targetMetric || '').trim(),
      done: Boolean(o?.done),
      createdAt: o?.createdAt || now,
    })),
    milestones: safeArray(raw?.milestones).map((m) => ({
      id: String(m?.id || generateId('mil')),
      title: String(m?.title || '').trim(),
      dueDate: String(m?.dueDate ?? m?.targetDate ?? '').trim(),
      status: ['pendiente', 'en_curso', 'completado'].includes(m?.status) ? m.status : 'pendiente',
      notes: String(m?.notes || '').trim(),
    })),
    linkedItemIds: Array.from(
      new Set(
        safeArray(raw?.linkedItemIds ?? raw?.linked_item_ids)
          .map((id) => String(id || '').trim())
          .filter(Boolean)
      )
    ),
    trackingLog: safeArray(raw?.trackingLog ?? raw?.tracking_log).map((t) => ({
      id: String(t?.id || generateId('trk')),
      date: String(t?.date || now.slice(0, 10)).trim(),
      author: String(t?.author || '').trim(),
      type: PROJECT_LOG_TYPES.includes(t?.type) ? t.type : 'avance',
      note: String(t?.note || '').trim(),
      createdAt: t?.createdAt || now,
    })),
    documents: safeArray(raw?.documents).map((d) => {
      const name = String(d?.name || 'Documento').trim();
      const dotIdx = name.lastIndexOf('.');
      const inferredExt =
        dotIdx > 0 && dotIdx < name.length - 1 ? name.slice(dotIdx + 1).toLowerCase().slice(0, 12) : '';
      return {
        id: String(d?.id || generateId('pdoc')),
        name,
        category: PROJECT_DOC_CATEGORIES.includes(d?.category) ? d.category : 'otro',
        size: Number(d?.size || 0),
        mimeType: String(d?.mimeType || 'application/octet-stream'),
        extension: String(d?.extension || inferredExt || '').toLowerCase(),
        storageKey: String(d?.storageKey || ''),
        uploadedBy: String(d?.uploadedBy || '').trim(),
        uploadedAt: d?.uploadedAt || now,
      };
    }),
    createdBy: String(raw?.createdBy ?? raw?.created_by ?? currentAuthEmail ?? '').trim().toLowerCase(),
    createdAt: raw?.createdAt || raw?.created_at || now,
    updatedAt: raw?.updatedAt || raw?.updated_at || now,
  };
}

function mapProjectFromDb(row) {
  return normalizeProject(row);
}

function mapProjectToDb(prj) {
  const n = normalizeProject(prj);
  return {
    id: n.id,
    code: n.code,
    name: n.name,
    description: n.description,
    status: n.status,
    priority: n.priority,
    lead_name: n.leadName,
    team_members: n.teamMembers,
    entity_code: n.entityCode,
    entity_name: n.entityName,
    start_date: n.startDate,
    target_date: n.targetDate,
    objectives: n.objectives,
    milestones: n.milestones,
    linked_item_ids: n.linkedItemIds,
    tracking_log: n.trackingLog,
    documents: n.documents,
    created_by: n.createdBy,
    created_at: n.createdAt,
    updated_at: n.updatedAt,
  };
}

export async function getProjects() {
  await requireAuth();
  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .order('updated_at', { ascending: false });
  if (error) throw new Error(formatSupabaseProjectsError(error));
  return (data || []).map(mapProjectFromDb);
}

export async function saveProject(projectData) {
  await requireAuth();
  const now = new Date().toISOString();
  const isUpdate = Boolean(projectData && projectData.id);
  const cleanName = String(projectData?.name || '').trim();
  if (!cleanName) throw new Error('El proyecto necesita un nombre.');

  let code = String(projectData?.code || '').trim();
  if (!code) {
    const existing = await getProjects().catch(() => []);
    let maxNum = 0;
    for (const p of existing) {
      const m = String(p.code || '').match(/(\d+)$/);
      if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
    }
    code = `PRY-${String(maxNum + 1).padStart(3, '0')}`;
  }

  let resolvedEntityName = String(projectData?.entityName || '').trim();
  const cleanEntityCode = String(projectData?.entityCode || '').trim();
  if (cleanEntityCode && !resolvedEntityName) {
    const entities = await getEntities();
    const match = entities.find((e) => e.code === cleanEntityCode);
    if (match) resolvedEntityName = match.name;
  } else if (!cleanEntityCode) {
    resolvedEntityName = '';
  }

  const normalized = normalizeProject({
    ...projectData,
    code,
    name: cleanName,
    entityCode: cleanEntityCode,
    entityName: resolvedEntityName,
    createdBy: isUpdate
      ? String(projectData.createdBy || currentAuthEmail || '').trim().toLowerCase()
      : String(currentAuthEmail || '').trim().toLowerCase(),
    updatedAt: now,
  });

  const dbRow = mapProjectToDb(normalized);
  const query = isUpdate
    ? supabase.from('projects').update(dbRow).eq('id', normalized.id).select().single()
    : supabase.from('projects').insert(dbRow).select().single();

  const { data, error } = await query;
  if (error) throw new Error(formatSupabaseProjectsError(error));
  return mapProjectFromDb(data);
}

export async function deleteProject(id) {
  await requireAuth();
  const { data: currentRow } = await supabase.from('projects').select('documents').eq('id', id).single();
  if (currentRow && Array.isArray(currentRow.documents)) {
    const keys = currentRow.documents.map((d) => d.storageKey).filter(Boolean);
    if (keys.length > 0) {
      await supabase.storage.from('attachments').remove(keys);
    }
  }
  const { data, error } = await supabase.from('projects').delete().eq('id', id).select('id');
  if (error) throw new Error(formatSupabaseProjectsError(error));
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error('No tienes permiso para eliminar este proyecto.');
  }
  return { deleted: true, id };
}

// ============================================================================
// 11. CONFIGURACIÓN Y EXPORTACIÓN / IMPORTACIÓN JSON
// ============================================================================
function normalizeAdminEmails(raw) {
  const list = Array.isArray(raw)
    ? raw
    : String(raw || '')
        .split(/[\s,;]+/)
        .filter(Boolean);
  const seen = new Set();
  const clean = [];
  for (const entry of list) {
    const email = String(entry || '').trim().toLowerCase();
    if (!email || !email.includes('@') || seen.has(email)) continue;
    seen.add(email);
    clean.push(email);
  }
  return clean;
}

export async function getSettings() {
  await requireAuth();
  const { data, error } = await supabase.from('settings').select('*').eq('id', 1).single();
  if (error || !data) return { ...DEFAULT_SETTINGS, adminEmails: [] };
  return {
    defaultView: data.default_view || 'kanban',
    workspaceName: data.workspace_name || 'TeamFlow',
    workspaceTagline: data.workspace_tagline || 'Gestión operativa de equipo',
    compactCards: Boolean(data.compact_cards),
    theme: APP_THEMES.includes(data.theme) ? data.theme : 'esmeralda-nordica',
    adminEmails: normalizeAdminEmails(data.admin_emails),
  };
}

export async function saveSettings(patch) {
  await requireAuth();
  const current = await getSettings();
  const wantsAdminUpdate = Object.prototype.hasOwnProperty.call(patch || {}, 'adminEmails');
  const merged = {
    ...current,
    ...patch,
    adminEmails: wantsAdminUpdate ? normalizeAdminEmails(patch.adminEmails) : current.adminEmails,
  };
  const basePayload = {
    id: 1,
    default_view: merged.defaultView,
    workspace_name: merged.workspaceName,
    workspace_tagline: merged.workspaceTagline,
    compact_cards: merged.compactCards,
    theme: merged.theme,
  };
  const fullPayload = {
    ...basePayload,
    admin_emails: merged.adminEmails,
  };

  const { error } = await supabase.from('settings').upsert(fullPayload);
  if (error) {
    const code = String(error.code || '');
    const msg = String(error.message || '').toLowerCase();
    const missingAdminCol = code === '42703' || code === 'PGRST204' || msg.includes('admin_emails');
    if (missingAdminCol) {
      if (wantsAdminUpdate) {
        throw new Error(
          'Falta actualizar Supabase para guardar administradores. Ejecuta el archivo supabase_chat.sql actualizado en el SQL Editor de Supabase.'
        );
      }
      const { error: fallbackErr } = await supabase.from('settings').upsert(basePayload);
      if (fallbackErr) throw new Error(fallbackErr.message || 'No se pudieron guardar las preferencias.');
    } else {
      throw new Error(error.message || 'No se pudieron guardar las preferencias.');
    }
  }
  return merged;
}

export async function exportSnapshot() {
  const [settings, profiles, entities, items, notes] = await Promise.all([
    getSettings(),
    getTeamProfiles(),
    getEntities(),
    getAll(),
    getNotes(),
  ]);
  return {
    schemaVersion: 10,
    exportedAt: new Date().toISOString(),
    settings,
    profiles,
    entities,
    items,
    notes,
  };
}

export async function importSnapshot(snapshot) {
  await requireAuth();
  if (!snapshot || !Array.isArray(snapshot.items)) {
    throw new Error('El archivo JSON no contiene un formato válido de TeamFlow.');
  }

  if (Array.isArray(snapshot.entities) && snapshot.entities.length > 0) {
    await supabase.from('entities').upsert(snapshot.entities.map(mapEntityToDb));
  }
  if (Array.isArray(snapshot.profiles) && snapshot.profiles.length > 0) {
    await supabase.from('profiles').upsert(snapshot.profiles.map(mapProfileToDb));
  }
  if (snapshot.items.length > 0) {
    const mappedItems = snapshot.items.map((raw, idx) =>
      mapItemToDb({
        id: raw.id || generateId('item'),
        code: raw.code || `${raw.type === 'incidencia' ? 'INC' : 'TAR'}-${200 + idx}`,
        type: raw.type || 'tarea',
        title: raw.title,
        description: raw.description || '',
        assignee: raw.assignee,
        priority: raw.priority || 'media',
        status: raw.status || 'pendiente',
        dueDate: raw.dueDate || '',
        entityCode: raw.entityCode || '',
        entityName: raw.entityName || '',
        subtasks: raw.subtasks || [],
        attachments: raw.attachments || [],
        statusHistory: raw.statusHistory || [{ date: todayIsoDate(), status: raw.status || 'pendiente' }],
        createdAt: raw.createdAt || new Date().toISOString(),
        updatedAt: raw.updatedAt || new Date().toISOString(),
      })
    );
    await supabase.from('items').upsert(mappedItems);
  }
  if (Array.isArray(snapshot.notes) && snapshot.notes.length > 0) {
    const { error } = await supabase.from('notes').upsert(snapshot.notes.map(mapNoteToDb));
    if (error) throw new Error(formatSupabaseNotesError(error));
  }
  if (snapshot.settings) {
    await saveSettings(snapshot.settings);
  }

  return {
    items: await getAll(),
    profiles: await getTeamProfiles(),
    entities: await getEntities(),
    notes: await getNotes(),
    settings: await getSettings(),
  };
}

export async function clearAllData() {
  await requireAuth();
  await supabase.from('items').delete().neq('id', '');
  await supabase.from('profiles').delete().neq('id', '');
  const { error } = await supabase.from('notes').delete().neq('id', '');
  if (error) throw new Error(formatSupabaseNotesError(error));
  return {
    items: [],
    profiles: [],
    notes: [],
    entities: await getEntities(),
    settings: await getSettings(),
  };
}

export async function resetDemoData() {
  return getAll();
}

export const storage = Object.freeze({
  getCurrentUserEmail,
  getAll,
  create,
  update,
  delete: deleteItem,
  addSubtask,
  updateSubtask,
  toggleSubtask,
  deleteSubtask,
  saveAttachmentBlob,
  getAttachmentBlob,
  deleteAttachmentBlob,
  getTeamMembers,
  addTeamMember,
  removeTeamMember,
  getTeamProfiles,
  saveTeamProfile,
  deleteTeamProfile,
  getEntities,
  saveEntity,
  deleteEntity,
  resetEntitiesCatalog,
  getNotes,
  saveNote,
  deleteNote,
  reorderNotes,
  getChatMessages,
  sendChatMessage,
  markChatMessagesRead,
  deleteChatMessage,
  deleteChatThread,
  subscribeChatMessages,
  getProjects,
  saveProject,
  deleteProject,
  getSettings,
  saveSettings,
  exportSnapshot,
  importSnapshot,
  clearAllData,
  resetDemoData,
});

export default storage;
