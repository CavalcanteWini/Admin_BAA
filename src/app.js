// ============================================================================
// Aplicação Web do Corpo de Alunos — BAA Osório (Brigada Militar RS)
// Operação 100% Online no Firebase (Login, Ocorrências e Veículos Adicionados)
// ============================================================================

import {
  auth,
  db,
  COLLECTIONS,
  signOut,
  onAuthStateChanged,
  EmailAuthProvider,
  reauthenticateWithCredential,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  buildCorpoAlunosEmail,
  buildAdminLegacyEmail,
  buildAlunoEmail,
  isValidGraduacao,
  isValidMatricula,
  isValidNumericPassword,
  ReviewStatus,
  normalizeReviewStatus,
  mapFirestoreOccurrence,
  mapFirestoreVeiculo,
  normalizeVehiclePlate,
  sanitizeVeiculoDocId,
  validateVeiculoFields,
  fetchAndVerifyCorpoDeAlunosProfile
} from './firebase-config.js';

// ============================================================================
// Estado Global da Aplicação (100% Online via Firebase)
// ============================================================================
const state = {
  currentAdmin: null,
  activePage: 'occurrences', // 'occurrences' | 'vehicles'
  allOccurrences: [],
  filteredOccurrences: [],
  registeredVehicles: [],
  filteredVehicles: [],
  selectedIds: new Set(),
  pendingDeleteIds: [],
  activeDetailOccurrenceId: null,
  activeDetailVehicleId: null,
  editingVehicleOriginalId: null,
  pendingDeleteVehicleId: null,
  editingOccurrenceId: null,
  editingOccImages: [],
  pendingSaveOccurrencePayload: null,
  unsubscribeOccurrences: null,
  unsubscribeVehicles: null,
  isAuthenticating: false
};

// ============================================================================
// Referências de Elementos DOM
// ============================================================================
const dom = {
  offlineBanner: document.getElementById('offline-banner'),
  authLoadingOverlay: document.getElementById('auth-loading-overlay'),
  dashboardView: document.getElementById('dashboard-view'),

  appBarSubtitle: document.getElementById('app-bar-subtitle'),
  adminDisplayName: document.getElementById('admin-display-name'),
  btnRefreshOccurrences: document.getElementById('btn-refresh-occurrences'),
  btnLogout: document.getElementById('btn-logout'),

  // Navegação entre páginas
  navPageOccurrences: document.getElementById('nav-page-occurrences'),
  navPageVehicles: document.getElementById('nav-page-vehicles'),
  navBadgeOccurrences: document.getElementById('nav-badge-occurrences'),
  navBadgeVehicles: document.getElementById('nav-badge-vehicles'),
  pageOccurrences: document.getElementById('page-occurrences'),
  pageVehicles: document.getElementById('page-vehicles'),

  // KPIs de Ocorrências
  statTotalCount: document.getElementById('stat-total-count'),
  statUnreviewedCount: document.getElementById('stat-unreviewed-count'),
  statReviewedCount: document.getElementById('stat-reviewed-count'),
  statRejectedCount: document.getElementById('stat-rejected-count'),
  statVehiclesCount: document.getElementById('stat-vehicles-count'),
  btnGotoVehiclesKpi: document.getElementById('btn-goto-vehicles-kpi'),

  // Filtros de Ocorrências
  filterForm: document.getElementById('filter-form'),
  searchNumero: document.getElementById('search-numero'),
  searchDatePicker: document.getElementById('search-date-picker'),
  searchDateText: document.getElementById('search-date-text'),
  filterStatus: document.getElementById('filter-status'),
  searchGeneral: document.getElementById('search-general'),
  sortOrder: document.getElementById('sort-order'),
  btnClearFilters: document.getElementById('btn-clear-filters'),

  // Seleção e Exclusão de Ocorrências
  selectAllCheckbox: document.getElementById('select-all-checkbox'),
  visibleReportsCount: document.getElementById('visible-reports-count'),
  selectedCounterBadge: document.getElementById('selected-counter-badge'),
  btnClearSelection: document.getElementById('btn-clear-selection'),
  btnDeleteSelected: document.getElementById('btn-delete-selected'),
  deleteBtnCount: document.getElementById('delete-btn-count'),

  dashboardToast: document.getElementById('dashboard-toast'),
  loadingIndicator: document.getElementById('loading-indicator'),
  emptyState: document.getElementById('empty-state'),
  emptyStateMessage: document.getElementById('empty-state-message'),
  tableRegion: document.getElementById('table-region'),
  occurrencesTbody: document.getElementById('occurrences-tbody'),

  // Página de Veículos Adicionados
  vehStatTotal: document.getElementById('veh-stat-total'),
  vehStatFiltered: document.getElementById('veh-stat-filtered'),
  vehStatPelotoes: document.getElementById('veh-stat-pelotoes'),
  btnOpenAddVehicle: document.getElementById('btn-open-add-vehicle'),
  vehicleFilterForm: document.getElementById('vehicle-filter-form'),
  searchVehicleQuery: document.getElementById('search-vehicle-query'),
  filterVehiclePelotao: document.getElementById('filter-vehicle-pelotao'),
  sortVehicleOrder: document.getElementById('sort-vehicle-order'),
  btnClearVehicleFilters: document.getElementById('btn-clear-vehicle-filters'),
  vehiclesLoadingIndicator: document.getElementById('vehicles-loading-indicator'),
  vehiclesEmptyState: document.getElementById('vehicles-empty-state'),
  vehiclesEmptyMessage: document.getElementById('vehicles-empty-message'),
  vehiclesTableRegion: document.getElementById('vehicles-table-region'),
  vehiclesTbody: document.getElementById('vehicles-tbody'),

  // Modal de Detalhes de Ocorrência
  detailDialog: document.getElementById('detail-dialog'),
  detailDialogTitle: document.getElementById('detail-dialog-title'),
  detailDialogSubtitle: document.getElementById('detail-dialog-subtitle'),
  detailCurrentStatusBadge: document.getElementById('detail-current-status-badge'),
  detailReviewedBy: document.getElementById('detail-reviewed-by'),
  btnMarkRevisado: document.getElementById('btn-mark-revisado'),
  btnMarkIndeferido: document.getElementById('btn-mark-indeferido'),
  btnMarkNaoRevisado: document.getElementById('btn-mark-nao-revisado'),
  detailDialogBody: document.getElementById('detail-dialog-body'),
  btnDeleteSingleFromDetail: document.getElementById('btn-delete-single-from-detail'),
  btnEditOccurrenceFromDetail: document.getElementById('btn-edit-occurrence-from-detail'),
  btnPrintReport: document.getElementById('btn-print-report'),

  // Modal de Autenticação para Iniciar Edição de Relatório
  authStartEditDialog: document.getElementById('auth-start-edit-dialog'),
  authStartEditForm: document.getElementById('auth-start-edit-form'),
  authStartEditBaLabel: document.getElementById('auth-start-edit-ba-label'),
  authStartEditError: document.getElementById('auth-start-edit-error'),
  authStartEditPassword: document.getElementById('auth-start-edit-password'),
  toggleAuthStartEditPassword: document.getElementById('toggle-auth-start-edit-password'),
  btnCancelAuthStartEdit: document.getElementById('btn-cancel-auth-start-edit'),
  btnConfirmAuthStartEdit: document.getElementById('btn-confirm-auth-start-edit'),

  // Modal de Edição de Ocorrência (Campos do Criador)
  editOccurrenceDialog: document.getElementById('edit-occurrence-dialog'),
  editOccurrenceForm: document.getElementById('edit-occurrence-form'),
  editOccurrenceAlert: document.getElementById('edit-occurrence-alert'),
  editOccBadgeNumero: document.getElementById('edit-occ-badge-numero'),
  editOccBadgeAutor: document.getElementById('edit-occ-badge-autor'),
  editOccBadgeCreated: document.getElementById('edit-occ-badge-created'),
  editOccBadgeStatus: document.getElementById('edit-occ-badge-status'),

  editOccFato: document.getElementById('edit-occ-fato'),
  editOccViolenciaDomestica: document.getElementById('edit-occ-violencia-domestica'),
  editOccForma: document.getElementById('edit-occ-forma'),
  editOccInformeForma: document.getElementById('edit-occ-informe-forma'),
  editOccDataPicker: document.getElementById('edit-occ-data-picker'),
  editOccData: document.getElementById('edit-occ-data'),
  editOccInicio: document.getElementById('edit-occ-inicio'),
  editOccFim: document.getElementById('edit-occ-fim'),
  editOccFormaRecebimento: document.getElementById('edit-occ-forma-recebimento'),
  editOccEspecificarForma: document.getElementById('edit-occ-especificar-forma'),
  editOccCidade: document.getElementById('edit-occ-cidade'),
  editOccLogradouro: document.getElementById('edit-occ-logradouro'),
  editOccBairro: document.getElementById('edit-occ-bairro'),
  editOccNumero: document.getElementById('edit-occ-numero'),
  editOccComplemento: document.getElementById('edit-occ-complemento'),
  editOccArea: document.getElementById('edit-occ-area'),
  editOccTipoLocal: document.getElementById('edit-occ-tipo-local'),
  editOccFinalidadeLocal: document.getElementById('edit-occ-finalidade-local'),
  editOccPontoReferencia: document.getElementById('edit-occ-ponto-referencia'),
  editOccNomePessoa: document.getElementById('edit-occ-nome-pessoa'),
  editOccDataNasc: document.getElementById('edit-occ-data-nasc'),
  editOccTipoDoc: document.getElementById('edit-occ-tipo-doc'),
  editOccDocNum: document.getElementById('edit-occ-doc-num'),
  editOccOrgaoExp: document.getElementById('edit-occ-orgao-exp'),
  editOccUf: document.getElementById('edit-occ-uf'),
  editOccCnhCat: document.getElementById('edit-occ-cnh-cat'),
  editOccCnhVal: document.getElementById('edit-occ-cnh-val'),
  editOccPassaportePais: document.getElementById('edit-occ-passaporte-pais'),
  editOccPassaporteVal: document.getElementById('edit-occ-passaporte-val'),
  editOccProvidencias: document.getElementById('edit-occ-providencias'),
  editOccViaturaNum: document.getElementById('edit-occ-viatura-num'),
  editOccViaturaMod: document.getElementById('edit-occ-viatura-mod'),
  editOccOutrosAtendentes: document.getElementById('edit-occ-outros-atendentes'),
  editOccHistorico: document.getElementById('edit-occ-historico'),
  editOccNarrativeCounter: document.getElementById('edit-occ-narrative-counter'),
  btnFormatBold: document.getElementById('btn-format-bold'),
  btnFormatItalic: document.getElementById('btn-format-italic'),
  btnFormatList: document.getElementById('btn-format-list'),
  editOccVeiculosContainer: document.getElementById('edit-occ-veiculos-container'),
  btnOpenSelectRegisteredVehicle: document.getElementById('btn-open-select-registered-vehicle'),
  btnAddVeiculoAbordado: document.getElementById('btn-add-veiculo-abordado'),
  btnCancelEditOccurrence: document.getElementById('btn-cancel-edit-occurrence'),
  btnSubmitEditOccurrence: document.getElementById('btn-submit-edit-occurrence'),

  // Modal de Seleção de Veículo Registrado
  selectRegisteredVehicleDialog: document.getElementById('select-registered-vehicle-dialog'),
  btnCloseSelectVehicleDialog: document.getElementById('btn-close-select-vehicle-dialog'),
  btnCancelSelectVehicle: document.getElementById('btn-cancel-select-vehicle'),
  btnFallbackManualAdd: document.getElementById('btn-fallback-manual-add'),
  inputSearchRegisteredVehicles: document.getElementById('input-search-registered-vehicles'),
  btnClearVehicleSearch: document.getElementById('btn-clear-vehicle-search'),
  selectVehicleCount: document.getElementById('select-vehicle-count'),
  selectVehicleList: document.getElementById('select-vehicle-list'),

  // Imagens da Ocorrência na Edição e Lightbox
  inputEditOccAddImage: document.getElementById('input-edit-occ-add-image'),
  editOccImagesContainer: document.getElementById('edit-occ-images-container'),
  editOccImagesCountBadge: document.getElementById('edit-occ-images-count-badge'),
  editOccImagesSizeBadge: document.getElementById('edit-occ-images-size-badge'),
  editOccImagesProcessingAlert: document.getElementById('edit-occ-images-processing-alert'),
  imageLightboxDialog: document.getElementById('image-lightbox-dialog'),
  lightboxImage: document.getElementById('lightbox-image'),

  // Modal de Autenticação para Salvar Edição
  authSaveEditDialog: document.getElementById('auth-save-edit-dialog'),
  authSaveEditForm: document.getElementById('auth-save-edit-form'),
  authSaveEditBaLabel: document.getElementById('auth-save-edit-ba-label'),
  authSaveEditError: document.getElementById('auth-save-edit-error'),
  authSaveEditPassword: document.getElementById('auth-save-edit-password'),
  toggleAuthSaveEditPassword: document.getElementById('toggle-auth-save-edit-password'),
  btnCancelAuthSaveEdit: document.getElementById('btn-cancel-auth-save-edit'),
  btnConfirmAuthSaveEdit: document.getElementById('btn-confirm-auth-save-edit'),

  // Modal de Exclusão de Ocorrência com Senha
  deleteConfirmDialog: document.getElementById('delete-confirm-dialog'),
  deleteConfirmForm: document.getElementById('delete-confirm-form'),
  deleteModalCount: document.getElementById('delete-modal-count'),
  deleteModalList: document.getElementById('delete-modal-list'),
  deleteAuthError: document.getElementById('delete-auth-error'),
  deleteConfirmPassword: document.getElementById('delete-confirm-password'),
  toggleDeletePassword: document.getElementById('toggle-delete-password'),
  btnCancelDeleteModal: document.getElementById('btn-cancel-delete-modal'),
  btnConfirmDeleteSubmit: document.getElementById('btn-confirm-delete-submit'),

  // Modal de Visualização Detalhada de Veículo
  vehicleDetailDialog: document.getElementById('vehicle-detail-dialog'),
  vehicleDetailTitle: document.getElementById('vehicle-detail-title'),
  vehicleDetailBody: document.getElementById('vehicle-detail-body'),
  btnEditFromVehicleDetail: document.getElementById('btn-edit-from-vehicle-detail'),
  btnDeleteFromVehicleDetail: document.getElementById('btn-delete-from-vehicle-detail'),

  // Modal de Cadastro / Edição de Veículo (7 campos obrigatórios)
  vehicleFormDialog: document.getElementById('vehicle-form-dialog'),
  vehicleFormTitle: document.getElementById('vehicle-form-title'),
  vehicleFormSubtitle: document.getElementById('vehicle-form-subtitle'),
  vehicleForm: document.getElementById('vehicle-form'),
  vehicleFormAlert: document.getElementById('vehicle-form-alert'),
  vehNome: document.getElementById('veh-nome'),
  vehNumero: document.getElementById('veh-numero'),
  vehPlaca: document.getElementById('veh-placa'),
  vehMarca: document.getElementById('veh-marca'),
  vehModelo: document.getElementById('veh-modelo'),
  vehCor: document.getElementById('veh-cor'),
  vehPelotao: document.getElementById('veh-pelotao'),
  btnCancelVehicleForm: document.getElementById('btn-cancel-vehicle-form'),
  btnSaveVehicleSubmit: document.getElementById('btn-save-vehicle-submit'),

  // Modal de Exclusão de Veículo
  vehicleDeleteDialog: document.getElementById('vehicle-delete-dialog'),
  vehicleDeleteSummary: document.getElementById('vehicle-delete-summary'),
  vehicleDeleteError: document.getElementById('vehicle-delete-error'),
  btnCancelVehicleDelete: document.getElementById('btn-cancel-vehicle-delete'),
  btnConfirmVehicleDelete: document.getElementById('btn-confirm-vehicle-delete'),

  printArea: document.getElementById('print-area')
};

// ============================================================================
// Verificação de Conectividade Obrigatória (Sem Modo Offline)
// ============================================================================

function updateOnlineBannerState() {
  if (dom.offlineBanner) {
    dom.offlineBanner.hidden = navigator.onLine !== false;
  }
}

function assertOnlineConnection() {
  updateOnlineBannerState();
  if (navigator.onLine === false) {
    throw new Error(
      'Sem conexão com a internet. Esta aplicação do Corpo de Alunos não possui modo offline e exige conexão ativa com o Firebase.'
    );
  }
}

// ============================================================================
// Utilitários de Formatação e Segurança (Sanitização XSS)
// ============================================================================

function escapeHtml(raw) {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatTimestampBr(ts) {
  if (!ts || Number.isNaN(Number(ts))) return '-';
  const d = new Date(Number(ts));
  if (Number.isNaN(d.getTime())) return '-';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} às ${hh}:${min}`;
}

function formatDateOnlyBr(ts) {
  if (!ts || Number.isNaN(Number(ts))) return '';
  const d = new Date(Number(ts));
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function convertIsoDateToBr(isoDate) {
  const clean = String(isoDate || '').trim();
  const match = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return '';
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function convertBrDateToIso(brDate) {
  const clean = String(brDate || '').trim();
  const match = clean.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return '';
  return `${match[3]}-${match[2]}-${match[1]}`;
}

function getStatusBadgeClass(status) {
  const norm = normalizeReviewStatus(status);
  if (norm === ReviewStatus.REVISADO) return 'status-badge status-reviewed';
  if (norm === ReviewStatus.INDEFERIDO) return 'status-badge status-rejected';
  return 'status-badge status-unreviewed';
}

/**
 * Converte o histórico do relato com suporte à sintaxe Markdown do BAA_alunos:
 * - *texto* -> <strong>texto</strong>
 * - _texto_ -> <em>texto</em>
 * - Linhas iniciadas por "- " -> itens de lista <ul><li>
 */
function renderFormattedNarrativeHtml(rawText) {
  const clean = String(rawText || '').trim();
  if (!clean) {
    return '<p><em>Nenhum histórico circunstanciado registrado neste relatório.</em></p>';
  }

  const formatInlineSpans = (lineText) => {
    let safe = escapeHtml(lineText);
    safe = safe.replace(/\*_(.+?)_\*/g, '<strong><em>$1</em></strong>');
    safe = safe.replace(/_\*(.+?)\*_/g, '<em><strong>$1</strong></em>');
    safe = safe.replace(/\*(.+?)\*/g, '<strong>$1</strong>');
    safe = safe.replace(/_(.+?)_/g, '<em>$1</em>');
    return safe;
  };

  const lines = clean.split(/\r?\n/);
  const htmlParts = [];
  let inList = false;

  for (const rawLine of lines) {
    const trimmedStart = rawLine.trimStart();
    if (!trimmedStart) {
      if (inList) {
        htmlParts.push('</ul>');
        inList = false;
      }
      continue;
    }

    if (trimmedStart.startsWith('- ')) {
      if (!inList) {
        htmlParts.push('<ul>');
        inList = true;
      }
      const itemContent = trimmedStart.slice(2).trimStart();
      htmlParts.push(`<li>${formatInlineSpans(itemContent)}</li>`);
    } else {
      if (inList) {
        htmlParts.push('</ul>');
        inList = false;
      }
      htmlParts.push(`<p>${formatInlineSpans(rawLine)}</p>`);
    }
  }

  if (inList) {
    htmlParts.push('</ul>');
  }

  return htmlParts.join('');
}

/**
 * Interpreta o campo nomePessoa serializado pelo BAA_alunos
 */
function parsePessoasEnvolvidas(occurrence) {
  const raw = String(occurrence.nomePessoa || '').trim();
  if (!raw) return [];

  if (raw.includes('{') && raw.includes('}')) {
    const segments = raw
      .split(/;\r?\n|;\s*/)
      .map((s) => s.trim())
      .filter(Boolean);

    return segments.map((seg, idx) => {
      const braceStart = seg.indexOf('{');
      const braceEnd = seg.lastIndexOf('}');
      const titulo = braceStart > 0 ? seg.slice(0, braceStart).trim() : `Pessoa ${idx + 1}`;
      const inner = braceStart !== -1 && braceEnd > braceStart ? seg.slice(braceStart + 1, braceEnd).trim() : '';

      const pairs = [];
      if (inner) {
        const parts = inner.split(/',\s*'|",\s*"/);
        for (const p of parts) {
          const cleanPart = p.replace(/^['"]|['"]$/g, '').trim();
          const colonIdx = cleanPart.indexOf(':');
          if (colonIdx !== -1) {
            const key = cleanPart.slice(0, colonIdx).replace(/['"]/g, '').trim();
            const val = cleanPart.slice(colonIdx + 1).replace(/['"]/g, '').trim();
            if (key) {
              pairs.push({ key, val: val || '-' });
            }
          }
        }
      }
      return { titulo, pairs, rawFallback: seg };
    });
  }

  const singlePairs = [{ key: 'Nome Completo', val: raw }];
  if (occurrence.tipoDocumento) singlePairs.push({ key: 'Tipo de Documento', val: occurrence.tipoDocumento });
  if (occurrence.documentoNumero) singlePairs.push({ key: 'Nº do Documento', val: occurrence.documentoNumero });
  if (occurrence.orgaoExpedidor || occurrence.uf) {
    singlePairs.push({
      key: 'Órgão Expedidor / UF',
      val: [occurrence.orgaoExpedidor, occurrence.uf].filter(Boolean).join(' / ')
    });
  }
  if (occurrence.dataNascimento) singlePairs.push({ key: 'Data de Nascimento', val: occurrence.dataNascimento });
  if (occurrence.cnhCategoria) {
    singlePairs.push({
      key: 'CNH / Validade',
      val: `${occurrence.cnhCategoria} (${occurrence.cnhValidade || '-'})`
    });
  }
  if (occurrence.passaportePaisEmissor) {
    singlePairs.push({
      key: 'Passaporte / Validade',
      val: `${occurrence.passaportePaisEmissor} (${occurrence.passaporteValidade || '-'})`
    });
  }

  return [{ titulo: 'Pessoa Atendida', pairs: singlePairs, rawFallback: raw }];
}

// ============================================================================
// Feedback Visual (Alertas e Toasts)
// ============================================================================

let toastTimeoutId = null;
function showToast(message) {
  if (!message) return;
  dom.dashboardToast.textContent = message;
  dom.dashboardToast.hidden = false;
  if (toastTimeoutId) clearTimeout(toastTimeoutId);
  toastTimeoutId = setTimeout(() => {
    dom.dashboardToast.hidden = true;
  }, 4500);
}

// ============================================================================
// Navegação entre Páginas (Ocorrências Cadastradas <-> Veículos Adicionados)
// ============================================================================

function switchDashboardPage(targetPage) {
  const isVehicles = targetPage === 'vehicles';
  state.activePage = isVehicles ? 'vehicles' : 'occurrences';

  dom.pageOccurrences.hidden = isVehicles;
  dom.pageVehicles.hidden = !isVehicles;

  dom.navPageOccurrences.classList.toggle('active', !isVehicles);
  if (!isVehicles) {
    dom.navPageOccurrences.setAttribute('aria-current', 'page');
    dom.navPageVehicles.removeAttribute('aria-current');
  } else {
    dom.navPageVehicles.setAttribute('aria-current', 'page');
    dom.navPageOccurrences.removeAttribute('aria-current');
  }
  dom.navPageVehicles.classList.toggle('active', isVehicles);

  if (dom.appBarSubtitle) {
    dom.appBarSubtitle.textContent = isVehicles
      ? 'GERENCIAMENTO DE VEÍCULOS ADICIONADOS (FIREBASE CLOUD FIRESTORE)'
      : 'VISUALIZAÇÃO CENTRAL DE OCORRÊNCIAS CADASTRADAS (FIREBASE CLOUD FIRESTORE)';
  }
}

// ============================================================================
// Fluxo de Logout e Encerramento de Sessão
// ============================================================================

async function handleLogout() {
  if (state.unsubscribeOccurrences) {
    state.unsubscribeOccurrences();
    state.unsubscribeOccurrences = null;
  }
  if (state.unsubscribeVehicles) {
    state.unsubscribeVehicles();
    state.unsubscribeVehicles = null;
  }
  state.currentAdmin = null;
  state.allOccurrences = [];
  state.filteredOccurrences = [];
  state.registeredVehicles = [];
  state.filteredVehicles = [];
  state.selectedIds.clear();
  try {
    await signOut(auth);
  } catch {
    // Ignora erro de signOut
  }
  window.location.replace('index.html');
}

// ============================================================================
// Inicialização do Painel e Sincronização Online com o Firebase
// (Ocorrências e Veículos Adicionados no Cloud Firestore)
// ============================================================================

function enterDashboard(adminProfile) {
  if (dom.authLoadingOverlay) {
    dom.authLoadingOverlay.style.display = 'none';
  }
  if (dom.dashboardView) {
    dom.dashboardView.hidden = false;
  }
  dom.adminDisplayName.textContent = `${adminProfile.postoGraduacao} ${adminProfile.nomeDeGuerra} • Mat: ${adminProfile.matricula}`;
  startOccurrencesRealtimeSync();
  startVehiclesRealtimeSync();
}

function startOccurrencesRealtimeSync() {
  if (state.unsubscribeOccurrences) {
    state.unsubscribeOccurrences();
    state.unsubscribeOccurrences = null;
  }

  dom.loadingIndicator.hidden = false;
  dom.tableRegion.hidden = true;
  dom.emptyState.hidden = true;

  const occurrencesRef = collection(db, COLLECTIONS.OCCURRENCES);
  state.unsubscribeOccurrences = onSnapshot(
    occurrencesRef,
    (snapshot) => {
      processFirestoreSnapshot(snapshot.docs);
    },
    (error) => {
      console.error('Erro no listener de ocorrências:', error);
      dom.loadingIndicator.hidden = true;
      showToast('Erro ao sincronizar ocorrências em tempo real. Tentando leitura direta...');
      manualFetchAllFromFirebase();
    }
  );
}

/**
 * Sincroniza em tempo real a coleção `veiculos` no Firebase Cloud Firestore.
 */
function startVehiclesRealtimeSync() {
  if (state.unsubscribeVehicles) {
    state.unsubscribeVehicles();
    state.unsubscribeVehicles = null;
  }

  dom.vehiclesLoadingIndicator.hidden = false;
  dom.vehiclesTableRegion.hidden = true;
  dom.vehiclesEmptyState.hidden = true;

  const veiculosRef = collection(db, COLLECTIONS.VEICULOS);
  state.unsubscribeVehicles = onSnapshot(
    veiculosRef,
    (snapshot) => {
      processVehiclesSnapshot(snapshot.docs);
    },
    (error) => {
      console.error('Erro no listener de veículos:', error);
      dom.vehiclesLoadingIndicator.hidden = true;
      manualFetchVehicles();
    }
  );
}

async function manualFetchAllFromFirebase() {
  try {
    assertOnlineConnection();
  } catch (err) {
    showToast(err.message);
    return;
  }

  if (state.activePage === 'vehicles') {
    await manualFetchVehicles(true);
  } else {
    dom.loadingIndicator.hidden = false;
    try {
      const [occSnap, vehSnap] = await Promise.all([
        getDocs(collection(db, COLLECTIONS.OCCURRENCES)),
        getDocs(collection(db, COLLECTIONS.VEICULOS))
      ]);
      processFirestoreSnapshot(occSnap.docs);
      processVehiclesSnapshot(vehSnap.docs);
      showToast('Ocorrências e veículos sincronizados com o Firebase Cloud Firestore.');
    } catch (err) {
      dom.loadingIndicator.hidden = true;
      showToast(`Falha ao sincronizar com o Firebase: ${err?.message || 'Verifique sua conexão.'}`);
    }
  }
}

async function manualFetchVehicles(showSuccessToast = false) {
  dom.vehiclesLoadingIndicator.hidden = false;
  try {
    const snap = await getDocs(collection(db, COLLECTIONS.VEICULOS));
    processVehiclesSnapshot(snap.docs);
    if (showSuccessToast) {
      showToast('Lista de veículos sincronizada com o Firebase Cloud Firestore.');
    }
  } catch (err) {
    dom.vehiclesLoadingIndicator.hidden = true;
    showToast(`Falha ao carregar veículos do Firebase: ${err?.message || 'Verifique sua conexão.'}`);
  }
}

function processFirestoreSnapshot(docs) {
  const byCanonicalNumber = new Map();

  for (const docSnap of docs) {
    const mapped = mapFirestoreOccurrence(docSnap.id, docSnap.data());
    const canonicalKey = mapped.numeroIdentificacao
      ? mapped.numeroIdentificacao.padStart(5, '0')
      : mapped.id;

    const existing = byCanonicalNumber.get(canonicalKey);
    if (!existing) {
      byCanonicalNumber.set(canonicalKey, mapped);
    } else {
      const currentIsCanonical = mapped.id === `BA_${canonicalKey}`;
      const existingIsCanonical = existing.id === `BA_${canonicalKey}`;
      if (currentIsCanonical && !existingIsCanonical) {
        byCanonicalNumber.set(canonicalKey, mapped);
      } else if ((mapped.syncTimestamp || mapped.createdAt) > (existing.syncTimestamp || existing.createdAt)) {
        byCanonicalNumber.set(canonicalKey, mapped);
      }
    }
  }

  state.allOccurrences = Array.from(byCanonicalNumber.values());

  const validIds = new Set(state.allOccurrences.map((o) => o.id));
  for (const id of Array.from(state.selectedIds)) {
    if (!validIds.has(id)) {
      state.selectedIds.delete(id);
    }
  }

  dom.loadingIndicator.hidden = true;
  updateStatsCards();
  applyFiltersAndRender();

  if (dom.detailDialog.open && state.activeDetailOccurrenceId) {
    const updated = state.allOccurrences.find((o) => o.id === state.activeDetailOccurrenceId);
    if (updated) {
      updateDetailModalStatusHeader(updated);
    } else {
      dom.detailDialog.close();
    }
  }
}

function updateStatsCards() {
  const total = state.allOccurrences.length;
  let unreviewed = 0;
  let reviewed = 0;
  let rejected = 0;

  for (const occ of state.allOccurrences) {
    const st = normalizeReviewStatus(occ.statusRevisao);
    if (st === ReviewStatus.REVISADO) reviewed++;
    else if (st === ReviewStatus.INDEFERIDO) rejected++;
    else unreviewed++;
  }

  dom.statTotalCount.textContent = String(total);
  dom.statUnreviewedCount.textContent = String(unreviewed);
  dom.statReviewedCount.textContent = String(reviewed);
  dom.statRejectedCount.textContent = String(rejected);
  if (dom.navBadgeOccurrences) {
    dom.navBadgeOccurrences.textContent = String(total);
  }
}

// ============================================================================
// PÁGINA DE VEÍCULOS ADICIONADOS: Listagem, Pesquisa, Detalhes, Adição, Edição e Exclusão
// ============================================================================

function processVehiclesSnapshot(docs) {
  const byId = new Map();
  for (const docSnap of docs) {
    const mapped = mapFirestoreVeiculo(docSnap.id, docSnap.data());
    if (mapped.placa || mapped.nome) {
      byId.set(mapped.id, mapped);
    }
  }

  state.registeredVehicles = Array.from(byId.values());
  dom.vehiclesLoadingIndicator.hidden = true;

  updateVehicleStatsAndPelotaoFilter();
  applyVehicleFiltersAndRender();

  if (dom.vehicleDetailDialog.open && state.activeDetailVehicleId) {
    const updatedVeh = state.registeredVehicles.find((v) => v.id === state.activeDetailVehicleId);
    if (updatedVeh) {
      dom.vehicleDetailBody.innerHTML = buildVehicleDetailHtml(updatedVeh);
    } else {
      dom.vehicleDetailDialog.close();
    }
  }
}

function updateVehicleStatsAndPelotaoFilter() {
  const totalVehicles = state.registeredVehicles.length;
  if (dom.statVehiclesCount) dom.statVehiclesCount.textContent = String(totalVehicles);
  if (dom.navBadgeVehicles) dom.navBadgeVehicles.textContent = String(totalVehicles);
  if (dom.vehStatTotal) dom.vehStatTotal.textContent = String(totalVehicles);

  const pelotoesSet = new Set();
  for (const v of state.registeredVehicles) {
    if (v.pelotao) {
      pelotoesSet.add(v.pelotao);
    }
  }

  const sortedPelotoes = Array.from(pelotoesSet).sort((a, b) =>
    a.localeCompare(b, 'pt-BR', { numeric: true })
  );

  if (dom.vehStatPelotoes) {
    dom.vehStatPelotoes.textContent = String(sortedPelotoes.length);
  }

  if (dom.filterVehiclePelotao) {
    const currentVal = dom.filterVehiclePelotao.value || 'TODOS';
    const optionsHtml = [
      '<option value="TODOS">Todos os Pelotões</option>',
      ...sortedPelotoes.map(
        (pel) => `<option value="${escapeHtml(pel)}">${escapeHtml(pel)}</option>`
      )
    ].join('');
    dom.filterVehiclePelotao.innerHTML = optionsHtml;
    if (sortedPelotoes.includes(currentVal)) {
      dom.filterVehiclePelotao.value = currentVal;
    } else {
      dom.filterVehiclePelotao.value = 'TODOS';
    }
  }
}

function applyVehicleFiltersAndRender() {
  const queryText = (dom.searchVehicleQuery?.value || '').trim().toLowerCase();
  const cleanPlateQuery = queryText.replace(/[\s-]+/g, '');
  const pelotaoFilter = dom.filterVehiclePelotao?.value || 'TODOS';
  const sortOrder = dom.sortVehicleOrder?.value || 'NOME_ASC';

  const filtered = state.registeredVehicles.filter((veh) => {
    if (pelotaoFilter && pelotaoFilter !== 'TODOS') {
      if (veh.pelotao !== pelotaoFilter) {
        return false;
      }
    }

    if (queryText) {
      const cleanVehPlate = normalizeVehiclePlate(veh.placa).toLowerCase();
      const haystack = [
        veh.nome,
        veh.numero,
        veh.placa,
        veh.marca,
        veh.modelo,
        veh.cor,
        veh.pelotao
      ]
        .join(' ')
        .toLowerCase();

      if (!haystack.includes(queryText) && !cleanVehPlate.includes(cleanPlateQuery)) {
        return false;
      }
    }

    return true;
  });

  filtered.sort((a, b) => {
    if (sortOrder === 'NUMERO_ASC') {
      const numA = Number.parseInt(a.numero, 10);
      const numB = Number.parseInt(b.numero, 10);
      if (!Number.isNaN(numA) && !Number.isNaN(numB) && numA !== numB) {
        return numA - numB;
      }
      return a.numero.localeCompare(b.numero, 'pt-BR', { numeric: true }) ||
        a.nome.localeCompare(b.nome, 'pt-BR');
    }
    if (sortOrder === 'PLACA_ASC') {
      return a.placa.localeCompare(b.placa, 'pt-BR');
    }
    if (sortOrder === 'PELOTAO_ASC') {
      const pelCmp = a.pelotao.localeCompare(b.pelotao, 'pt-BR', { numeric: true });
      if (pelCmp !== 0) return pelCmp;
      return a.numero.localeCompare(b.numero, 'pt-BR', { numeric: true }) ||
        a.nome.localeCompare(b.nome, 'pt-BR');
    }
    // NOME_ASC (Padrão)
    return a.nome.localeCompare(b.nome, 'pt-BR') || a.placa.localeCompare(b.placa, 'pt-BR');
  });

  state.filteredVehicles = filtered;
  if (dom.vehStatFiltered) {
    dom.vehStatFiltered.textContent = String(filtered.length);
  }
  renderVehiclesTable();
}

function renderVehiclesTable() {
  const list = state.filteredVehicles;

  if (list.length === 0) {
    dom.vehiclesTableRegion.hidden = true;
    dom.vehiclesEmptyState.hidden = false;
    dom.vehiclesEmptyMessage.textContent =
      state.registeredVehicles.length === 0
        ? 'Ainda não há veículos cadastrados na coleção "veiculos" do Firebase. Clique em "+ ADICIONAR NOVO VEÍCULO" para cadastrar.'
        : 'Nenhum veículo encontrado para a placa, nome, número ou pelotão pesquisado.';
    dom.vehiclesTbody.innerHTML = '';
    return;
  }

  dom.vehiclesEmptyState.hidden = true;
  dom.vehiclesTableRegion.hidden = false;

  const rowsHtml = list
    .map((veh) => {
      return `
        <tr data-veh-id="${escapeHtml(veh.id)}">
          <th scope="row">
            <span class="plate-badge">${escapeHtml(veh.placa || '-')}</span>
          </th>
          <td>
            <div class="cell-primary">${escapeHtml(veh.nome || '-')}</div>
          </td>
          <td>
            <div class="cell-primary">Nº ${escapeHtml(veh.numero || '-')}</div>
          </td>
          <td>
            <span class="pelotao-pill">${escapeHtml(veh.pelotao || '-')}</span>
          </td>
          <td>
            <div class="cell-primary">${escapeHtml(veh.marca || '-')}</div>
            <div class="cell-secondary">${escapeHtml(veh.modelo || '-')}</div>
          </td>
          <td>
            <div class="cell-primary">${escapeHtml(veh.cor || '-')}</div>
          </td>
          <td>
            <div class="row-actions">
              <button
                type="button"
                class="btn btn-primary btn-sm"
                data-veh-action="view"
                data-veh-id="${escapeHtml(veh.id)}"
              >
                Visualizar
              </button>
              <button
                type="button"
                class="btn btn-secondary btn-sm"
                data-veh-action="edit"
                data-veh-id="${escapeHtml(veh.id)}"
              >
                ✎ Editar
              </button>
              <button
                type="button"
                class="btn btn-danger-outline btn-sm"
                data-veh-action="delete"
                data-veh-id="${escapeHtml(veh.id)}"
              >
                Excluir
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');

  dom.vehiclesTbody.innerHTML = rowsHtml;
}

function buildVehicleDetailHtml(veh) {
  const marcaModelo = [veh.marca, veh.modelo].filter(Boolean).join(' • ') || 'Veículo Cadastrado';
  return `
    <div class="vehicle-hero-banner">
      <div>
        <div class="vehicle-hero-plate">${escapeHtml(veh.placa || 'SEM PLACA')}</div>
        <div class="vehicle-hero-model">${escapeHtml(marcaModelo)}</div>
      </div>
      <div>
        <span class="pelotao-pill">${escapeHtml(veh.pelotao || '-')}</span>
      </div>
    </div>

    <section class="ba-detail-section">
      <h3 class="ba-detail-section-title">1. Identificação do Proprietário / Aluno</h3>
      <div class="ba-detail-grid">
        <div class="ba-field-item">
          <span class="ba-field-label">Nome (Proprietário / Aluno)</span>
          <span class="ba-field-value">${escapeHtml(veh.nome || '-')}</span>
        </div>
        <div class="ba-field-item">
          <span class="ba-field-label">Número (Aluno)</span>
          <span class="ba-field-value">${escapeHtml(veh.numero || '-')}</span>
        </div>
        <div class="ba-field-item">
          <span class="ba-field-label">Pelotão</span>
          <span class="ba-field-value">${escapeHtml(veh.pelotao || '-')}</span>
        </div>
      </div>
    </section>

    <section class="ba-detail-section">
      <h3 class="ba-detail-section-title">2. Dados Técnicos do Veículo</h3>
      <div class="ba-detail-grid">
        <div class="ba-field-item">
          <span class="ba-field-label">Placa</span>
          <span class="ba-field-value">${escapeHtml(veh.placa || '-')}</span>
        </div>
        <div class="ba-field-item">
          <span class="ba-field-label">Marca</span>
          <span class="ba-field-value">${escapeHtml(veh.marca || '-')}</span>
        </div>
        <div class="ba-field-item">
          <span class="ba-field-label">Modelo</span>
          <span class="ba-field-value">${escapeHtml(veh.modelo || '-')}</span>
        </div>
        <div class="ba-field-item">
          <span class="ba-field-label">Cor</span>
          <span class="ba-field-value">${escapeHtml(veh.cor || '-')}</span>
        </div>
      </div>
    </section>
  `;
}

function openVehicleDetailModal(vehicleId) {
  const veh = state.registeredVehicles.find((v) => v.id === vehicleId);
  if (!veh) return;

  state.activeDetailVehicleId = veh.id;
  dom.vehicleDetailTitle.textContent = `DETALHES DO VEÍCULO — PLACA ${veh.placa}`;
  dom.vehicleDetailBody.innerHTML = buildVehicleDetailHtml(veh);

  if (!dom.vehicleDetailDialog.open) {
    dom.vehicleDetailDialog.showModal();
  }
}

function showVehicleFormAlert(message) {
  if (!message) {
    dom.vehicleFormAlert.hidden = true;
    dom.vehicleFormAlert.textContent = '';
    return;
  }
  dom.vehicleFormAlert.textContent = message;
  dom.vehicleFormAlert.hidden = false;
}

function openVehicleFormModal(vehicleId = null) {
  showVehicleFormAlert('');

  if (vehicleId) {
    const veh = state.registeredVehicles.find((v) => v.id === vehicleId);
    if (!veh) return;

    state.editingVehicleOriginalId = veh.id;
    dom.vehicleFormTitle.textContent = `EDITAR VEÍCULO — PLACA ${veh.placa}`;
    dom.vehicleFormSubtitle.textContent =
      'Atualize os dados do veículo abaixo. Todos os 7 campos são obrigatórios.';
    dom.btnSaveVehicleSubmit.textContent = 'SALVAR ALTERAÇÕES NO FIREBASE';

    dom.vehNome.value = veh.nome;
    dom.vehNumero.value = veh.numero;
    dom.vehPlaca.value = veh.placa;
    dom.vehMarca.value = veh.marca;
    dom.vehModelo.value = veh.modelo;
    dom.vehCor.value = veh.cor;
    dom.vehPelotao.value = veh.pelotao;
  } else {
    state.editingVehicleOriginalId = null;
    dom.vehicleFormTitle.textContent = 'ADICIONAR NOVO VEÍCULO';
    dom.vehicleFormSubtitle.textContent =
      'Todos os 7 campos (nome, número, placa, marca, modelo, cor e pelotão) são obrigatórios';
    dom.btnSaveVehicleSubmit.textContent = 'CADASTRAR VEÍCULO NO FIREBASE';
    dom.vehicleForm.reset();
  }

  if (!dom.vehicleFormDialog.open) {
    dom.vehicleFormDialog.showModal();
  }
  dom.vehNome.focus();
}

async function handleVehicleFormSubmit(event) {
  event.preventDefault();
  showVehicleFormAlert('');

  const rawPayload = {
    nome: dom.vehNome.value.trim().toUpperCase(),
    numero: dom.vehNumero.value.trim(),
    placa: dom.vehPlaca.value.trim().toUpperCase(),
    marca: dom.vehMarca.value.trim(),
    modelo: dom.vehModelo.value.trim().toUpperCase(),
    cor: dom.vehCor.value.trim(),
    pelotao: dom.vehPelotao.value.trim()
  };

  const validation = validateVeiculoFields(rawPayload);
  if (!validation.valid) {
    const missingNames = validation.missing.map((m) => m.label).join(', ');
    showVehicleFormAlert(
      `O preenchimento de todos os campos é obrigatório! Preencha: ${missingNames}.`
    );

    const fieldToDomMap = {
      nome: dom.vehNome,
      numero: dom.vehNumero,
      placa: dom.vehPlaca,
      marca: dom.vehMarca,
      modelo: dom.vehModelo,
      cor: dom.vehCor,
      pelotao: dom.vehPelotao
    };
    const firstMissingEl = fieldToDomMap[validation.missing[0].field];
    if (firstMissingEl) {
      firstMissingEl.focus();
    }
    return;
  }

  try {
    assertOnlineConnection();
  } catch (err) {
    showVehicleFormAlert(err.message);
    return;
  }

  const cleanData = validation.data;
  const targetDocId = sanitizeVeiculoDocId(cleanData.placa);
  if (!targetDocId) {
    showVehicleFormAlert('Informe uma placa válida.');
    dom.vehPlaca.focus();
    return;
  }

  const isEditing = Boolean(state.editingVehicleOriginalId);
  const originalDocId = state.editingVehicleOriginalId;

  // Se estiver adicionando um novo veículo (ou alterando a placa para outra existente), verifica duplicidade
  if (!isEditing || targetDocId !== originalDocId) {
    const duplicate = state.registeredVehicles.find(
      (v) =>
        normalizeVehiclePlate(v.placa) === cleanData.placa &&
        v.id !== originalDocId
    );
    if (duplicate) {
      showVehicleFormAlert(
        `Já existe um veículo cadastrado com a placa ${cleanData.placa} (Proprietário: ${duplicate.nome}).`
      );
      dom.vehPlaca.focus();
      return;
    }
  }

  dom.btnSaveVehicleSubmit.disabled = true;
  dom.btnSaveVehicleSubmit.textContent = 'SALVANDO NO FIREBASE...';

  try {
    await setDoc(doc(db, COLLECTIONS.VEICULOS, targetDocId), {
      nome: cleanData.nome,
      numero: cleanData.numero,
      placa: cleanData.placa,
      marca: cleanData.marca,
      modelo: cleanData.modelo,
      cor: cleanData.cor,
      pelotao: cleanData.pelotao
    });

    // Caso a placa tenha sido alterada na edição, remove o documento antigo no Firestore
    if (isEditing && originalDocId && originalDocId !== targetDocId) {
      await deleteDoc(doc(db, COLLECTIONS.VEICULOS, originalDocId));
    }

    if (state.activeDetailVehicleId === originalDocId) {
      state.activeDetailVehicleId = targetDocId;
    }

    dom.vehicleFormDialog.close('saved');
    showToast(
      isEditing
        ? `Veículo de placa ${cleanData.placa} atualizado com sucesso no Firebase!`
        : `Veículo de placa ${cleanData.placa} (${cleanData.nome}) adicionado com sucesso no Firebase!`
    );
  } catch (err) {
    showVehicleFormAlert(
      `Erro ao salvar veículo no Firebase: ${err?.message || 'Verifique sua conexão e tente novamente.'}`
    );
  } finally {
    dom.btnSaveVehicleSubmit.disabled = false;
    dom.btnSaveVehicleSubmit.textContent = isEditing
      ? 'SALVAR ALTERAÇÕES NO FIREBASE'
      : 'CADASTRAR VEÍCULO NO FIREBASE';
  }
}

function openVehicleDeleteModal(vehicleId) {
  const veh = state.registeredVehicles.find((v) => v.id === vehicleId);
  if (!veh) return;

  state.pendingDeleteVehicleId = veh.id;
  dom.vehicleDeleteError.hidden = true;
  dom.vehicleDeleteError.textContent = '';

  dom.vehicleDeleteSummary.innerHTML = `
    <div><strong>Placa:</strong> ${escapeHtml(veh.placa)}</div>
    <div><strong>Nome (Proprietário):</strong> ${escapeHtml(veh.nome)}</div>
    <div><strong>Número:</strong> ${escapeHtml(veh.numero)} • <strong>Pelotão:</strong> ${escapeHtml(veh.pelotao)}</div>
    <div><strong>Veículo:</strong> ${escapeHtml(`${veh.marca} ${veh.modelo} (${veh.cor})`)}</div>
  `;

  if (!dom.vehicleDeleteDialog.open) {
    dom.vehicleDeleteDialog.showModal();
  }
}

async function handleConfirmVehicleDelete() {
  const docId = state.pendingDeleteVehicleId;
  if (!docId) return;

  const veh = state.registeredVehicles.find((v) => v.id === docId);

  try {
    assertOnlineConnection();
  } catch (err) {
    dom.vehicleDeleteError.textContent = err.message;
    dom.vehicleDeleteError.hidden = false;
    return;
  }

  dom.btnConfirmVehicleDelete.disabled = true;
  dom.btnConfirmVehicleDelete.textContent = 'EXCLUINDO DO FIREBASE...';

  try {
    await deleteDoc(doc(db, COLLECTIONS.VEICULOS, docId));

    state.pendingDeleteVehicleId = null;
    dom.vehicleDeleteDialog.close('deleted');

    if (dom.vehicleDetailDialog.open && state.activeDetailVehicleId === docId) {
      dom.vehicleDetailDialog.close();
    }

    showToast(
      `Veículo de placa ${veh?.placa || docId} excluído permanentemente do Firebase.`
    );
  } catch (err) {
    dom.vehicleDeleteError.textContent = `Não foi possível excluir o veículo: ${err?.message || 'Tente novamente.'}`;
    dom.vehicleDeleteError.hidden = false;
  } finally {
    dom.btnConfirmVehicleDelete.disabled = false;
    dom.btnConfirmVehicleDelete.textContent = 'CONFIRMAR E EXCLUIR VEÍCULO';
  }
}

// ============================================================================
// Pesquisa por Data / Numeração e Ordenação de Ocorrências (Padrão: Mais Recente ao Mais Antigo)
// ============================================================================

function applyFiltersAndRender() {
  const rawNumeroQuery = dom.searchNumero.value.trim();
  const isoDateQuery = dom.searchDatePicker.value.trim();
  const brDateFromPicker = convertIsoDateToBr(isoDateQuery);
  const textDateQuery = dom.searchDateText.value.trim().toLowerCase();
  const statusFilter = dom.filterStatus.value;
  const generalQuery = dom.searchGeneral.value.trim().toLowerCase();
  const sortOrder = dom.sortOrder.value || 'DESC';

  const filtered = state.allOccurrences.filter((occ) => {
    if (rawNumeroQuery) {
      const cleanQuery = rawNumeroQuery.replace(/^ba[\s_-]*/i, '').trim();
      const queryInt = Number.parseInt(cleanQuery, 10);
      const occNumStr = String(occ.numeroIdentificacao || '').toLowerCase();
      const occIdStr = String(occ.id || '').toLowerCase();

      const matchesExactNumber =
        !Number.isNaN(queryInt) &&
        /^\d+$/.test(cleanQuery) &&
        occ.numeroSequencial === queryInt;

      const matchesSubstring =
        occNumStr.includes(cleanQuery.toLowerCase()) ||
        occIdStr.includes(rawNumeroQuery.toLowerCase());

      if (!matchesExactNumber && !matchesSubstring) {
        return false;
      }
    }

    if (brDateFromPicker) {
      const occDate = String(occ.dataOcorrencia || '').trim();
      const createdDate = formatDateOnlyBr(occ.createdAt);
      if (occDate !== brDateFromPicker && createdDate !== brDateFromPicker) {
        return false;
      }
    }

    if (textDateQuery) {
      const occDate = String(occ.dataOcorrencia || '').toLowerCase();
      const createdDate = formatDateOnlyBr(occ.createdAt).toLowerCase();
      if (!occDate.includes(textDateQuery) && !createdDate.includes(textDateQuery)) {
        return false;
      }
    }

    if (statusFilter && statusFilter !== 'TODOS') {
      if (normalizeReviewStatus(occ.statusRevisao) !== statusFilter) {
        return false;
      }
    }

    if (generalQuery) {
      const haystack = [
        occ.nomeDeGuerra,
        occ.userMatricula,
        occ.identificacaoUsuario,
        occ.fato,
        occ.cidade,
        occ.bairro,
        occ.logradouro,
        occ.nomePessoa
      ]
        .join(' ')
        .toLowerCase();

      if (!haystack.includes(generalQuery)) {
        return false;
      }
    }

    return true;
  });

  filtered.sort((a, b) => {
    if (sortOrder === 'ASC') {
      return (a.createdAt - b.createdAt) || (a.numeroSequencial - b.numeroSequencial);
    }
    if (sortOrder === 'NUM_DESC') {
      return (b.numeroSequencial - a.numeroSequencial) || (b.createdAt - a.createdAt);
    }
    if (sortOrder === 'NUM_ASC') {
      return (a.numeroSequencial - b.numeroSequencial) || (a.createdAt - b.createdAt);
    }
    return (b.createdAt - a.createdAt) || (b.numeroSequencial - a.numeroSequencial);
  });

  state.filteredOccurrences = filtered;
  renderOccurrencesTable();
  updateSelectionToolbar();
}

function renderOccurrencesTable() {
  const list = state.filteredOccurrences;
  dom.visibleReportsCount.textContent = String(list.length);

  if (list.length === 0) {
    dom.tableRegion.hidden = true;
    dom.emptyState.hidden = false;
    dom.emptyStateMessage.textContent =
      state.allOccurrences.length === 0
        ? 'Ainda não há relatórios enviados pelos alunos para o Firebase Cloud Firestore.'
        : 'Nenhum relatório encontrado para a data, numeração ou filtro informado.';
    dom.occurrencesTbody.innerHTML = '';
    return;
  }

  dom.emptyState.hidden = true;
  dom.tableRegion.hidden = false;

  const rowsHtml = list
    .map((occ) => {
      const isSelected = state.selectedIds.has(occ.id);
      const statusNorm = normalizeReviewStatus(occ.statusRevisao);
      const badgeClass = getStatusBadgeClass(statusNorm);
      const formattedNum = occ.numeroIdentificacao ? `BA Nº ${occ.numeroIdentificacao}` : occ.id;
      const horarioStr = [occ.inicioAtendimento, occ.fimAtendimento].filter(Boolean).join(' - ');
      const localStr = [occ.logradouro, occ.numero ? `Nº ${occ.numero}` : '', occ.bairro, occ.cidade]
        .filter(Boolean)
        .join(', ');

      const pessoasParsed = parsePessoasEnvolvidas(occ);
      const resumoPessoas =
        pessoasParsed.length > 1
          ? `${pessoasParsed.length} pessoas cadastradas`
          : occ.nomePessoa
          ? occ.nomePessoa.replace(/\r?\n/g, ' ').slice(0, 48)
          : 'Não informado';

      const qtdVeiculos = occ.veiculosAbordados.length;
      const qtdFotos = occ.imagensList.length;

      return `
        <tr class="${isSelected ? 'row-selected' : ''}" data-occ-id="${escapeHtml(occ.id)}">
          <td>
            <input
              type="checkbox"
              class="native-checkbox row-select-checkbox"
              data-select-id="${escapeHtml(occ.id)}"
              aria-label="Selecionar relatório ${escapeHtml(formattedNum)}"
              ${isSelected ? 'checked' : ''}
            >
          </td>
          <th scope="row">
            <span class="ba-number-badge">${escapeHtml(formattedNum)}</span>
            <div class="cell-secondary">${escapeHtml(occ.unidade)}</div>
          </th>
          <td>
            <div class="cell-primary">${escapeHtml(occ.dataOcorrencia || formatDateOnlyBr(occ.createdAt) || '-')}</div>
            <div class="cell-secondary">
              ${horarioStr ? `Atend.: ${escapeHtml(horarioStr)}` : `Envio: ${escapeHtml(formatTimestampBr(occ.createdAt))}`}
            </div>
          </td>
          <td>
            <div class="cell-primary">${escapeHtml(occ.nomeDeGuerra || 'ALUNO BM')}</div>
            <div class="cell-secondary">Matrícula: ${escapeHtml(occ.userMatricula || '-')}</div>
          </td>
          <td>
            <div class="cell-primary">${escapeHtml(occ.fato)}</div>
            <div class="cell-secondary">${escapeHtml(localStr || occ.cidade || '-')}</div>
          </td>
          <td>
            <div class="cell-primary">${escapeHtml(resumoPessoas)}</div>
            <div class="cell-secondary">
              Veículos: ${qtdVeiculos} • Fotos: ${qtdFotos}
            </div>
          </td>
          <td>
            <span class="${badgeClass}">${escapeHtml(statusNorm)}</span>
            ${
              occ.revisadoPor
                ? `<div class="cell-secondary">Por: ${escapeHtml(occ.revisadoPor)}</div>`
                : ''
            }
          </td>
          <td>
            <div class="row-actions">
              <button
                type="button"
                class="btn btn-primary btn-sm"
                data-action="view"
                data-id="${escapeHtml(occ.id)}"
              >
                Olhar / Detalhes
              </button>
              <button
                type="button"
                class="btn btn-warning btn-sm"
                data-action="edit-occurrence"
                data-id="${escapeHtml(occ.id)}"
                title="Editar informações do BA no Firebase (Requer Senha)"
              >
                ✏️ Editar
              </button>
              <button
                type="button"
                class="btn btn-success btn-sm"
                data-action="mark-revisado"
                data-id="${escapeHtml(occ.id)}"
                title="Marcar como Revisado"
              >
                ✓ Revisado
              </button>
              <button
                type="button"
                class="btn btn-danger btn-sm"
                data-action="mark-indeferido"
                data-id="${escapeHtml(occ.id)}"
                title="Marcar como Indeferido"
              >
                ✕ Indeferido
              </button>
              <button
                type="button"
                class="btn btn-danger-outline btn-sm"
                data-action="delete-single"
                data-id="${escapeHtml(occ.id)}"
                title="Selecionar para exclusão com senha"
              >
                Excluir
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');

  dom.occurrencesTbody.innerHTML = rowsHtml;
}

// ============================================================================
// Atualização de Status de Revisão (Revisado / Indeferido / Não Revisado)
// ============================================================================

async function updateOccurrenceReviewStatus(occurrenceId, newStatus) {
  const occ = state.allOccurrences.find((o) => o.id === occurrenceId);
  if (!occ) return;

  try {
    assertOnlineConnection();
  } catch (err) {
    showToast(err.message);
    return;
  }

  const normalized = normalizeReviewStatus(newStatus);
  const adminIdent = state.currentAdmin
    ? `${state.currentAdmin.postoGraduacao} ${state.currentAdmin.nomeDeGuerra} (Mat: ${state.currentAdmin.matricula})`
    : 'Corpo de Alunos';

  try {
    await updateDoc(doc(db, COLLECTIONS.OCCURRENCES, occurrenceId), {
      statusRevisao: normalized,
      status: normalized,
      revisadoPor: normalized === ReviewStatus.NAO_REVISADO ? '' : adminIdent,
      revisadoEm: normalized === ReviewStatus.NAO_REVISADO ? 0 : Date.now(),
      syncTimestamp: Date.now()
    });

    showToast(
      `Relatório BA Nº ${occ.numeroIdentificacao || occ.id} marcado como "${normalized}" no Firebase.`
    );
  } catch (err) {
    showToast(`Erro ao atualizar status do relatório no Firebase: ${err?.message || 'Tente novamente.'}`);
  }
}

// ============================================================================
// Modal de Visualização Detalhada do Relatório (Seções 1 a 9)
// ============================================================================

function openOccurrenceDetailModal(occurrenceId) {
  const occ = state.allOccurrences.find((o) => o.id === occurrenceId);
  if (!occ) return;

  state.activeDetailOccurrenceId = occ.id;

  const formattedNum = occ.numeroIdentificacao ? `BA Nº ${occ.numeroIdentificacao}` : occ.id;
  dom.detailDialogTitle.textContent = `RELATÓRIO ${formattedNum} — ${occ.fato.toUpperCase()}`;
  dom.detailDialogSubtitle.textContent = `Autor: ${occ.identificacaoUsuario} • Data do Fato: ${occ.dataOcorrencia || '-'}`;

  updateDetailModalStatusHeader(occ);
  dom.detailDialogBody.innerHTML = buildOccurrenceDetailHtml(occ);

  if (!dom.detailDialog.open) {
    dom.detailDialog.showModal();
  }
}

function updateDetailModalStatusHeader(occ) {
  const statusNorm = normalizeReviewStatus(occ.statusRevisao);
  dom.detailCurrentStatusBadge.className = getStatusBadgeClass(statusNorm);
  dom.detailCurrentStatusBadge.textContent = statusNorm;
  dom.detailReviewedBy.textContent = occ.revisadoPor
    ? `• Revisado por ${occ.revisadoPor} (${formatTimestampBr(occ.revisadoEm)})`
    : '• Caso não escolha Revisado ou Indeferido, permanecerá Não Revisado.';
}

function buildOccurrenceDetailHtml(occ) {
  const formaRec =
    occ.formaRecebimento === 'Outros' && occ.especificarFormaRecebimento
      ? `Outros (${occ.especificarFormaRecebimento})`
      : occ.formaRecebimento || '-';

  const pessoasList = parsePessoasEnvolvidas(occ);
  const pessoasHtml =
    pessoasList.length === 0
      ? '<div class="ba-detail-grid"><div class="ba-field-item"><span class="ba-field-value">Nenhuma pessoa informada</span></div></div>'
      : pessoasList
          .map(
            (p) => `
            <div class="ba-subcard">
              <strong>${escapeHtml(p.titulo)}</strong>
              <div class="ba-detail-grid">
                ${p.pairs
                  .map(
                    (pair) => `
                    <div class="ba-field-item">
                      <span class="ba-field-label">${escapeHtml(pair.key)}</span>
                      <span class="ba-field-value">${escapeHtml(pair.val)}</span>
                    </div>
                  `
                  )
                  .join('')}
              </div>
            </div>
          `
          )
          .join('');

  const veiculosHtml =
    occ.veiculosAbordados.length === 0
      ? '<div class="ba-detail-grid"><div class="ba-field-item"><span class="ba-field-value">Nenhum veículo abordado neste relatório</span></div></div>'
      : occ.veiculosAbordados
          .map(
            (v, idx) => `
            <div class="ba-subcard">
              <strong>Veículo ${idx + 1} — Placa: ${escapeHtml(v.placa || '-')}</strong>
              <div class="ba-detail-grid">
                <div class="ba-field-item">
                  <span class="ba-field-label">Proprietário / Aluno</span>
                  <span class="ba-field-value">${escapeHtml(v.nome || '-')}</span>
                </div>
                <div class="ba-field-item">
                  <span class="ba-field-label">Marca / Modelo</span>
                  <span class="ba-field-value">${escapeHtml(`${v.marca || ''} ${v.modelo || ''}`.trim() || '-')}</span>
                </div>
                <div class="ba-field-item">
                  <span class="ba-field-label">Cor</span>
                  <span class="ba-field-value">${escapeHtml(v.cor || '-')}</span>
                </div>
                <div class="ba-field-item">
                  <span class="ba-field-label">Pelotão / Nº</span>
                  <span class="ba-field-value">${escapeHtml([v.pelotao, v.numero].filter(Boolean).join(' • ') || '-')}</span>
                </div>
              </div>
            </div>
          `
          )
          .join('');

  const fotosHtml =
    occ.imagensList.length === 0
      ? '<div class="ba-detail-grid"><div class="ba-field-item"><span class="ba-field-value">Nenhuma imagem anexada</span></div></div>'
      : `
        <div class="ba-photos-grid">
          ${occ.imagensList
            .map(
              (src, idx) => `
              <figure class="ba-photo-card">
                <img src="${escapeHtml(src)}" alt="Foto ${idx + 1} da ocorrência BA ${escapeHtml(occ.numeroIdentificacao)}" loading="lazy" width="320" height="240">
              </figure>
            `
            )
            .join('')}
        </div>
      `;

  return `
    <section class="ba-detail-section">
      <h3 class="ba-detail-section-title">1. Dados Gerais do Registro e Unidade</h3>
      <div class="ba-detail-grid">
        <div class="ba-field-item">
          <span class="ba-field-label">Nº de Identificação</span>
          <span class="ba-field-value">BA Nº ${escapeHtml(occ.numeroIdentificacao || occ.id)}</span>
        </div>
        <div class="ba-field-item">
          <span class="ba-field-label">Unidade BM</span>
          <span class="ba-field-value">${escapeHtml(occ.unidade)}</span>
        </div>
        <div class="ba-field-item">
          <span class="ba-field-label">Identificação do Militar Autor</span>
          <span class="ba-field-value">${escapeHtml(occ.identificacaoUsuario)}</span>
        </div>
        <div class="ba-field-item">
          <span class="ba-field-label">Matrícula do Aluno</span>
          <span class="ba-field-value">${escapeHtml(occ.userMatricula || '-')}</span>
        </div>
        <div class="ba-field-item">
          <span class="ba-field-label">Tipo de Relatório</span>
          <span class="ba-field-value">${escapeHtml(occ.tipoRelatorio)}</span>
        </div>
        <div class="ba-field-item">
          <span class="ba-field-label">Forma de Recebimento</span>
          <span class="ba-field-value">${escapeHtml(formaRec)}</span>
        </div>
        <div class="ba-field-item">
          <span class="ba-field-label">Data da Ocorrência</span>
          <span class="ba-field-value">${escapeHtml(occ.dataOcorrencia || '-')}</span>
        </div>
        <div class="ba-field-item">
          <span class="ba-field-label">Registrado / Sincronizado em</span>
          <span class="ba-field-value">${escapeHtml(formatTimestampBr(occ.createdAt))}</span>
        </div>
        ${
          occ.editadoPor
            ? `
        <div class="ba-field-item span-2">
          <span class="ba-field-label">Última Edição / Auditoria</span>
          <span class="ba-field-value" style="color: #b45309; font-weight: 700;">
            ✏️ Alterado por ${escapeHtml(occ.editadoPor)} em ${escapeHtml(formatTimestampBr(occ.editadoEm))}
          </span>
        </div>`
            : ''
        }
      </div>
    </section>

    <section class="ba-detail-section">
      <h3 class="ba-detail-section-title">2. Natureza do Atendimento e Fato</h3>
      <div class="ba-detail-grid">
        <div class="ba-field-item">
          <span class="ba-field-label">Fato / Natureza</span>
          <span class="ba-field-value">${escapeHtml(occ.fato)}</span>
        </div>
        <div class="ba-field-item">
          <span class="ba-field-label">Forma de Execução</span>
          <span class="ba-field-value">${escapeHtml(occ.forma || '-')}</span>
        </div>
        ${
          occ.informeForma
            ? `
            <div class="ba-field-item">
              <span class="ba-field-label">Detalhamento da Forma</span>
              <span class="ba-field-value">${escapeHtml(occ.informeForma)}</span>
            </div>`
            : ''
        }
        <div class="ba-field-item">
          <span class="ba-field-label">Início do Atendimento</span>
          <span class="ba-field-value">${escapeHtml(occ.inicioAtendimento || '-')}</span>
        </div>
        <div class="ba-field-item">
          <span class="ba-field-label">Fim do Atendimento</span>
          <span class="ba-field-value">${escapeHtml(occ.fimAtendimento || '-')}</span>
        </div>
        <div class="ba-field-item">
          <span class="ba-field-label">Violência Doméstica</span>
          <span class="ba-field-value">${occ.violenciaDomestica ? 'SIM' : 'NÃO'}</span>
        </div>
      </div>
    </section>

    <section class="ba-detail-section">
      <h3 class="ba-detail-section-title">3. Localidade da Ocorrência</h3>
      <div class="ba-detail-grid">
        <div class="ba-field-item">
          <span class="ba-field-label">Cidade</span>
          <span class="ba-field-value">${escapeHtml(occ.cidade || '-')}</span>
        </div>
        <div class="ba-field-item">
          <span class="ba-field-label">Logradouro</span>
          <span class="ba-field-value">${escapeHtml(occ.logradouro || '-')}</span>
        </div>
        <div class="ba-field-item">
          <span class="ba-field-label">Bairro / Número</span>
          <span class="ba-field-value">${escapeHtml(`${occ.bairro || '-'} — Nº ${occ.numero || 'S/N'}`)}</span>
        </div>
        <div class="ba-field-item">
          <span class="ba-field-label">Complemento</span>
          <span class="ba-field-value">${escapeHtml(occ.complemento || '-')}</span>
        </div>
        <div class="ba-field-item">
          <span class="ba-field-label">Área</span>
          <span class="ba-field-value">${escapeHtml(occ.area || '-')}</span>
        </div>
        <div class="ba-field-item">
          <span class="ba-field-label">Tipo de Local</span>
          <span class="ba-field-value">${escapeHtml(occ.tipoLocal || '-')}</span>
        </div>
        ${
          occ.finalidadeLocal
            ? `
            <div class="ba-field-item">
              <span class="ba-field-label">Finalidade do Local</span>
              <span class="ba-field-value">${escapeHtml(occ.finalidadeLocal)}</span>
            </div>`
            : ''
        }
        ${
          occ.pontoReferencia
            ? `
            <div class="ba-field-item">
              <span class="ba-field-label">Ponto de Referência</span>
              <span class="ba-field-value">${escapeHtml(occ.pontoReferencia)}</span>
            </div>`
            : ''
        }
      </div>
    </section>

    <section class="ba-detail-section">
      <h3 class="ba-detail-section-title">4. Identificação das Pessoas Atendidas</h3>
      ${pessoasHtml}
    </section>

    <section class="ba-detail-section">
      <h3 class="ba-detail-section-title">5. Veículos Abordados (${occ.veiculosAbordados.length})</h3>
      ${veiculosHtml}
    </section>

    <section class="ba-detail-section">
      <h3 class="ba-detail-section-title">6. Providências Tomadas</h3>
      <div class="ba-detail-grid">
        <div class="ba-field-item">
          <span class="ba-field-label">Providências Assinaladas</span>
          <span class="ba-field-value">${escapeHtml(occ.providencias || 'Nenhuma providência informada')}</span>
        </div>
      </div>
    </section>

    <section class="ba-detail-section">
      <h3 class="ba-detail-section-title">7. Informações Complementares e Guarnição</h3>
      <div class="ba-detail-grid">
        <div class="ba-field-item">
          <span class="ba-field-label">Viatura Utilizada</span>
          <span class="ba-field-value">${
            occ.viaturaNumero
              ? escapeHtml(`Prefixo Nº ${occ.viaturaNumero} — Modelo: ${occ.viaturaModelo || '-'}`)
              : 'Não informada'
          }</span>
        </div>
        <div class="ba-field-item">
          <span class="ba-field-label">Outros Atendentes da Guarnição</span>
          <span class="ba-field-value">${escapeHtml(occ.outrosAtendentes || 'Nenhum')}</span>
        </div>
      </div>
    </section>

    <section class="ba-detail-section">
      <h3 class="ba-detail-section-title">8. Histórico Completo da Ocorrência</h3>
      <div class="ba-narrative-box">
        ${renderFormattedNarrativeHtml(occ.historicoOcorrencia)}
      </div>
    </section>

    <section class="ba-detail-section">
      <h3 class="ba-detail-section-title">9. Imagens da Ocorrência (${occ.imagensList.length})</h3>
      ${fotosHtml}
    </section>
  `;
}

// ============================================================================
// Seleção Múltipla e Exclusão de Relatórios com Confirmação de Senha
// ============================================================================

function updateSelectionToolbar() {
  const count = state.selectedIds.size;
  dom.deleteBtnCount.textContent = String(count);
  dom.btnDeleteSelected.disabled = count === 0;

  if (count > 0) {
    dom.selectedCounterBadge.hidden = false;
    dom.selectedCounterBadge.textContent =
      count === 1 ? '1 relatório selecionado' : `${count} relatórios selecionados`;
    dom.btnClearSelection.hidden = false;
  } else {
    dom.selectedCounterBadge.hidden = true;
    dom.btnClearSelection.hidden = true;
  }

  const visibleIds = state.filteredOccurrences.map((o) => o.id);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => state.selectedIds.has(id));
  dom.selectAllCheckbox.checked = allVisibleSelected;
}

function openDeleteConfirmModal(idsToDelete) {
  const validOccurrences = idsToDelete
    .map((id) => state.allOccurrences.find((o) => o.id === id))
    .filter(Boolean);

  if (validOccurrences.length === 0) {
    showToast('Selecione ao menos um relatório para excluir.');
    return;
  }

  state.pendingDeleteIds = validOccurrences.map((o) => o.id);
  dom.deleteModalCount.textContent = String(validOccurrences.length);
  dom.deleteModalList.innerHTML = validOccurrences
    .map(
      (occ) =>
        `<li>BA Nº ${escapeHtml(occ.numeroIdentificacao || occ.id)} — ${escapeHtml(occ.fato)} (Aluno: ${escapeHtml(
          occ.nomeDeGuerra || occ.userMatricula
        )}, Data: ${escapeHtml(occ.dataOcorrencia || '-')})</li>`
    )
    .join('');

  dom.deleteConfirmPassword.value = '';
  dom.deleteAuthError.hidden = true;
  dom.deleteAuthError.textContent = '';

  if (!dom.deleteConfirmDialog.open) {
    dom.deleteConfirmDialog.showModal();
  }
}

async function handleDeleteConfirmSubmit(event) {
  event.preventDefault();
  dom.deleteAuthError.hidden = true;

  const password = dom.deleteConfirmPassword.value.replace(/\D/g, '').trim();
  if (!isValidNumericPassword(password)) {
    dom.deleteAuthError.textContent =
      'Digite sua senha numérica (mínimo 6 dígitos) para confirmar a exclusão.';
    dom.deleteAuthError.hidden = false;
    dom.deleteConfirmPassword.focus();
    return;
  }

  try {
    assertOnlineConnection();
  } catch (err) {
    dom.deleteAuthError.textContent = err.message;
    dom.deleteAuthError.hidden = false;
    return;
  }

  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.email) {
    dom.deleteAuthError.textContent = 'Sessão expirada. Faça login novamente no Corpo de Alunos.';
    dom.deleteAuthError.hidden = false;
    return;
  }

  dom.btnConfirmDeleteSubmit.disabled = true;
  dom.btnConfirmDeleteSubmit.textContent = 'VERIFICANDO SENHA E EXCLUINDO...';

  try {
    const credential = EmailAuthProvider.credential(currentUser.email, password);
    await reauthenticateWithCredential(currentUser, credential);

    const ids = [...state.pendingDeleteIds];
    for (const docId of ids) {
      await deleteDoc(doc(db, COLLECTIONS.OCCURRENCES, docId));
      state.selectedIds.delete(docId);
    }

    state.pendingDeleteIds = [];
    dom.deleteConfirmPassword.value = '';
    dom.deleteConfirmDialog.close('deleted');

    if (dom.detailDialog.open && ids.includes(state.activeDetailOccurrenceId)) {
      dom.detailDialog.close();
    }

    updateSelectionToolbar();
    showToast(
      ids.length === 1
        ? 'Relatório excluído com sucesso do Firebase mediante confirmação de senha.'
        : `${ids.length} relatórios excluídos com sucesso do Firebase mediante confirmação de senha.`
    );
  } catch (err) {
    const code = String(err?.code || '');
    if (
      code.includes('wrong-password') ||
      code.includes('invalid-credential') ||
      code.includes('invalid-login-credentials')
    ) {
      dom.deleteAuthError.textContent =
        'Senha incorreta! Os relatórios não foram excluídos. Verifique sua senha do Corpo de Alunos.';
    } else {
      dom.deleteAuthError.textContent = `Não foi possível excluir: ${err?.message || 'Erro de autenticação.'}`;
    }
    dom.deleteAuthError.hidden = false;
  } finally {
    dom.btnConfirmDeleteSubmit.disabled = false;
    dom.btnConfirmDeleteSubmit.textContent = 'CONFIRMAR SENHA E EXCLUIR PERMANENTEMENTE';
  }
}

// ============================================================================
// Impressão / Exportação PDF A4 do Relatório
// ============================================================================

function handlePrintActiveOccurrence() {
  const occ = state.allOccurrences.find((o) => o.id === state.activeDetailOccurrenceId);
  if (!occ) return;

  const prevTitle = document.title;
  const cleanName = (occ.nomeDeGuerra || occ.userMatricula || 'Usuario').replace(/\s+/g, '_');
  const cleanNum = (occ.numeroIdentificacao || occ.id).padStart(5, '0');
  document.title = `${cleanName}_${cleanNum}`;

  dom.printArea.innerHTML = `
    <div class="print-header">
      <h2>BRIGADA MILITAR DO RIO GRANDE DO SUL — CORPO DE ALUNOS (EsFHEP OSÓRIO)</h2>
      <p>BOLETIM DE ATENDIMENTO (BA) Nº ${escapeHtml(occ.numeroIdentificacao || occ.id)} • STATUS: ${escapeHtml(
    normalizeReviewStatus(occ.statusRevisao)
  )}</p>
    </div>
    ${buildOccurrenceDetailHtml(occ)}
  `;

  window.print();
  document.title = prevTitle;
}

// ============================================================================
// Verificação de Segurança com Senha do Corpo de Alunos (Reautenticação Online)
// ============================================================================

async function verifyAdminPassword(password) {
  assertOnlineConnection();
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.email) {
    throw new Error('Sessão expirada. Faça login novamente no Corpo de Alunos.');
  }
  const cleanPassword = String(password || '').replace(/\D/g, '').trim();
  if (!isValidNumericPassword(cleanPassword)) {
    throw new Error('A senha deve conter apenas números e possuir no mínimo 6 dígitos.');
  }

  const candidateEmails = [
    currentUser.email,
    state.currentAdmin?.matricula ? buildCorpoAlunosEmail(state.currentAdmin.matricula) : null,
    state.currentAdmin?.matricula ? buildAdminLegacyEmail(state.currentAdmin.matricula) : null
  ].filter(Boolean);

  let lastError = null;
  let authenticated = false;

  for (const email of candidateEmails) {
    try {
      const credential = EmailAuthProvider.credential(email, cleanPassword);
      await reauthenticateWithCredential(currentUser, credential);
      authenticated = true;
      break;
    } catch (err) {
      lastError = err;
    }
  }

  if (!authenticated) {
    const code = String(lastError?.code || '');
    if (
      code.includes('wrong-password') ||
      code.includes('invalid-credential') ||
      code.includes('invalid-login-credentials')
    ) {
      throw new Error('Senha incorreta! Verifique sua senha numérica do Corpo de Alunos.');
    }
    throw lastError || new Error('Falha ao autenticar senha no Firebase.');
  }

  return true;
}

// ============================================================================
// Edição de Informações do Boletim de Atendimento (BA) — Requer Senha
// (Apenas os campos preenchidos pelo criador podem ser alterados)
// ============================================================================

function requestStartEditOccurrence(occurrenceId) {
  const occ = state.allOccurrences.find((o) => o.id === occurrenceId);
  if (!occ) {
    showToast('Ocorrência não encontrada.');
    return;
  }

  state.editingOccurrenceId = occ.id;
  const numLabel = occ.numeroIdentificacao ? `BA Nº ${occ.numeroIdentificacao}` : occ.id;
  dom.authStartEditBaLabel.textContent = `${numLabel} — ${occ.fato}`;
  dom.authStartEditPassword.value = '';
  dom.authStartEditError.hidden = true;
  dom.authStartEditError.textContent = '';

  if (!dom.authStartEditDialog.open) {
    dom.authStartEditDialog.showModal();
  }
  setTimeout(() => {
    dom.authStartEditPassword.focus();
  }, 50);
}

async function handleAuthStartEditSubmit(event) {
  event.preventDefault();
  dom.authStartEditError.hidden = true;

  const password = dom.authStartEditPassword.value.replace(/\D/g, '').trim();
  if (!isValidNumericPassword(password)) {
    dom.authStartEditError.textContent =
      'Digite sua senha numérica (mínimo 6 dígitos) para desbloquear a edição.';
    dom.authStartEditError.hidden = false;
    dom.authStartEditPassword.focus();
    return;
  }

  dom.btnConfirmAuthStartEdit.disabled = true;
  dom.btnConfirmAuthStartEdit.textContent = 'VERIFICANDO SENHA...';

  try {
    await verifyAdminPassword(password);
    dom.authStartEditPassword.value = '';
    dom.authStartEditDialog.close('authenticated');

    if (state.editingOccurrenceId) {
      openEditOccurrenceModal(state.editingOccurrenceId);
    }
  } catch (err) {
    dom.authStartEditError.textContent = err.message || 'Senha incorreta. Tente novamente.';
    dom.authStartEditError.hidden = false;
    dom.authStartEditPassword.select();
  } finally {
    dom.btnConfirmAuthStartEdit.disabled = false;
    dom.btnConfirmAuthStartEdit.textContent = '🔓 CONFIRMAR SENHA E INICIAR EDIÇÃO';
  }
}

function openEditOccurrenceModal(occurrenceId) {
  const occ = state.allOccurrences.find((o) => o.id === occurrenceId);
  if (!occ) return;

  state.editingOccurrenceId = occ.id;

  // Preenche dados informativos fixos (não alteráveis)
  const formattedNum = occ.numeroIdentificacao ? `BA Nº ${occ.numeroIdentificacao}` : occ.id;
  dom.editOccBadgeNumero.textContent = formattedNum;
  dom.editOccBadgeAutor.textContent = occ.identificacaoUsuario || `${occ.nomeDeGuerra || '-'} (Mat: ${occ.userMatricula || '-'})`;
  dom.editOccBadgeCreated.textContent = formatTimestampBr(occ.createdAt);
  dom.editOccBadgeStatus.textContent = normalizeReviewStatus(occ.statusRevisao);

  // Preenche os campos editáveis preenchidos pelo criador da ocorrência
  dom.editOccFato.value = occ.fato || '';
  dom.editOccViolenciaDomestica.value = occ.violenciaDomestica ? 'true' : 'false';
  dom.editOccForma.value = occ.forma || '';
  dom.editOccInformeForma.value = occ.informeForma || '';

  dom.editOccData.value = occ.dataOcorrencia || '';
  const dateIso = convertBrDateToIso(occ.dataOcorrencia) || (String(occ.dataOcorrencia || '').match(/^\d{4}-\d{2}-\d{2}$/) ? occ.dataOcorrencia : '');
  dom.editOccDataPicker.value = dateIso || '';

  dom.editOccInicio.value = occ.inicioAtendimento || '';
  dom.editOccFim.value = occ.fimAtendimento || '';
  dom.editOccFormaRecebimento.value = ['Pessoalmente', 'Telefone', 'Outros'].includes(occ.formaRecebimento)
    ? occ.formaRecebimento
    : 'Pessoalmente';
  dom.editOccEspecificarForma.value = occ.especificarFormaRecebimento || '';

  dom.editOccCidade.value = occ.cidade || '';
  dom.editOccLogradouro.value = occ.logradouro || '';
  dom.editOccBairro.value = occ.bairro || '';
  dom.editOccNumero.value = occ.numero || '';
  dom.editOccComplemento.value = occ.complemento || '';
  dom.editOccArea.value = occ.area || 'Urbana';
  dom.editOccTipoLocal.value = occ.tipoLocal || '';
  dom.editOccFinalidadeLocal.value = occ.finalidadeLocal || '';
  dom.editOccPontoReferencia.value = occ.pontoReferencia || '';

  dom.editOccNomePessoa.value = occ.nomePessoa || '';
  dom.editOccDataNasc.value = occ.dataNascimento || '';
  dom.editOccTipoDoc.value = occ.tipoDocumento || '';
  dom.editOccDocNum.value = occ.documentoNumero || '';
  dom.editOccOrgaoExp.value = occ.orgaoExpedidor || '';
  dom.editOccUf.value = (occ.uf || '').toUpperCase();
  dom.editOccCnhCat.value = occ.cnhCategoria || '';
  dom.editOccCnhVal.value = occ.cnhValidade || '';
  dom.editOccPassaportePais.value = occ.passaportePaisEmissor || '';
  dom.editOccPassaporteVal.value = occ.passaporteValidade || '';

  dom.editOccProvidencias.value = occ.providencias || '';
  dom.editOccViaturaNum.value = occ.viaturaNumero || '';
  dom.editOccViaturaMod.value = occ.viaturaModelo || '';
  dom.editOccOutrosAtendentes.value = occ.outrosAtendentes || '';
  dom.editOccHistorico.value = occ.historicoOcorrencia || '';
  updateNarrativeCounter();

  // Renderiza a lista de veículos abordados para edição
  renderEditVeiculosAbordados(occ.veiculosAbordados || []);

  // Inicializa e renderiza as imagens da ocorrência para edição (Base64 JPEG)
  state.editingOccImages = Array.isArray(occ.imagensList) ? [...occ.imagensList] : [];
  renderEditOccImages();

  dom.editOccurrenceAlert.hidden = true;
  dom.editOccurrenceAlert.textContent = '';

  if (!dom.editOccurrenceDialog.open) {
    dom.editOccurrenceDialog.showModal();
  }
}

function updateNarrativeCounter() {
  if (!dom.editOccNarrativeCounter || !dom.editOccHistorico) return;
  const text = dom.editOccHistorico.value || '';
  const charCount = text.length;
  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
  dom.editOccNarrativeCounter.textContent = `${charCount} caracteres • ${wordCount} palavra${wordCount === 1 ? '' : 's'}`;
}

function applyMarkdownFormatToHistorico(before, after, defaultText = '') {
  const textarea = dom.editOccHistorico;
  if (!textarea) return;

  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const scrollTop = textarea.scrollTop;
  const scrollLeft = textarea.scrollLeft;
  const currentVal = textarea.value;

  const hasSelection = start !== end;
  const selectedText = hasSelection ? currentVal.substring(start, end) : defaultText;

  let replacement;
  let newStart;
  let newEnd;

  // Toggle: se a seleção já estiver envolvida pela formatação solicitada, desfaz
  if (
    hasSelection &&
    before === after &&
    before.length > 0 &&
    selectedText.startsWith(before) &&
    selectedText.endsWith(after) &&
    selectedText.length >= before.length + after.length
  ) {
    const unwrapped = selectedText.slice(before.length, -after.length);
    replacement = unwrapped;
    newStart = start;
    newEnd = start + unwrapped.length;
  } else if (
    hasSelection &&
    before === after &&
    before.length > 0 &&
    start >= before.length &&
    end + after.length <= currentVal.length &&
    currentVal.substring(start - before.length, start) === before &&
    currentVal.substring(end, end + after.length) === after
  ) {
    const outerStart = start - before.length;
    const outerEnd = end + after.length;
    if (typeof textarea.setRangeText === 'function') {
      textarea.setRangeText(selectedText, outerStart, outerEnd, 'select');
    } else {
      textarea.value = currentVal.substring(0, outerStart) + selectedText + currentVal.substring(outerEnd);
      textarea.setSelectionRange(outerStart, outerStart + selectedText.length);
    }
    textarea.focus({ preventScroll: true });
    textarea.scrollTop = scrollTop;
    textarea.scrollLeft = scrollLeft;
    updateNarrativeCounter();
    return;
  } else {
    replacement = `${before}${selectedText}${after}`;
    newStart = start + before.length;
    newEnd = newStart + selectedText.length;
  }

  // Utiliza setRangeText nativo do HTML5 para preservar histórico de Ctrl+Z e evitar rolagem brusca
  if (typeof textarea.setRangeText === 'function') {
    textarea.setRangeText(replacement, start, end, 'preserve');
  } else {
    textarea.value = currentVal.substring(0, start) + replacement + currentVal.substring(end);
  }

  // Foca o textarea SEM rolar a página ou o elemento para a última linha
  textarea.focus({ preventScroll: true });

  // Posiciona a seleção de volta no texto formatado
  textarea.setSelectionRange(newStart, newEnd);

  // Restaura a posição exata de scroll do textarea (corrige o bug do cursor ir para a última linha)
  textarea.scrollTop = scrollTop;
  textarea.scrollLeft = scrollLeft;

  updateNarrativeCounter();
}

function showEditOccAlert(message) {
  if (!message) {
    dom.editOccurrenceAlert.hidden = true;
    dom.editOccurrenceAlert.textContent = '';
    return;
  }
  dom.editOccurrenceAlert.textContent = message;
  dom.editOccurrenceAlert.hidden = false;
  dom.editOccurrenceAlert.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

let targetCardForVehiclePopulation = null;

function removeAccents(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function highlightCard(card) {
  if (!card) return;
  card.classList.remove('highlight-added-card');
  void card.offsetWidth;
  card.classList.add('highlight-added-card');
  setTimeout(() => {
    card.classList.remove('highlight-added-card');
  }, 2000);
}

function populateVeiculoAbordadoCard(card, v = {}) {
  if (!card) return;
  const placaInput = card.querySelector('.veh-input-placa');
  const nomeInput = card.querySelector('.veh-input-nome');
  const numeroInput = card.querySelector('.veh-input-numero');
  const marcaInput = card.querySelector('.veh-input-marca');
  const modeloInput = card.querySelector('.veh-input-modelo');
  const corInput = card.querySelector('.veh-input-cor');
  const pelotaoInput = card.querySelector('.veh-input-pelotao');

  if (placaInput) placaInput.value = v.placa || '';
  if (nomeInput) nomeInput.value = v.nome || '';
  if (numeroInput) numeroInput.value = v.numero || '';
  if (marcaInput) marcaInput.value = v.marca || '';
  if (modeloInput) modeloInput.value = v.modelo || '';
  if (corInput) corInput.value = v.cor || '';
  if (pelotaoInput) pelotaoInput.value = v.pelotao || '';

  const titleSpan = card.querySelector('.veiculo-abordado-card-header span');
  if (titleSpan) {
    titleSpan.textContent = `🚗 Veículo Abordado — ${v.placa || ''} (${v.modelo || ''})`;
  }
}

function openSelectRegisteredVehicleModal(targetCard = null) {
  targetCardForVehiclePopulation = targetCard;

  if (dom.inputSearchRegisteredVehicles) {
    dom.inputSearchRegisteredVehicles.value = '';
  }
  if (dom.btnClearVehicleSearch) {
    dom.btnClearVehicleSearch.hidden = true;
  }

  // Se por ventura a lista de veículos cadastrados ainda estiver vazia, sincroniza com o Firestore
  if (!state.registeredVehicles || state.registeredVehicles.length === 0) {
    manualFetchVehicles().then(() => {
      renderSelectableRegisteredVehicles('');
    });
  } else {
    renderSelectableRegisteredVehicles('');
  }

  if (typeof dom.selectRegisteredVehicleDialog?.showModal === 'function') {
    dom.selectRegisteredVehicleDialog.showModal();
    if (dom.inputSearchRegisteredVehicles) {
      setTimeout(() => dom.inputSearchRegisteredVehicles.focus(), 60);
    }
  }
}

function renderSelectableRegisteredVehicles(queryStr = '') {
  const container = dom.selectVehicleList;
  if (!container) return;

  const queryClean = String(queryStr || '').trim().toLowerCase();
  const queryNormalized = removeAccents(queryClean);

  const allVehicles = state.registeredVehicles || [];

  const filtered = allVehicles.filter((v) => {
    if (!queryClean) return true;
    const placaClean = String(v.placa || '').toLowerCase();
    const nomeClean = removeAccents(String(v.nome || '').toLowerCase());
    const numeroClean = String(v.numero || '').toLowerCase();
    const marcaClean = removeAccents(String(v.marca || '').toLowerCase());
    const modeloClean = removeAccents(String(v.modelo || '').toLowerCase());
    const corClean = removeAccents(String(v.cor || '').toLowerCase());
    const pelotaoClean = removeAccents(String(v.pelotao || '').toLowerCase());

    return (
      placaClean.includes(queryClean) ||
      nomeClean.includes(queryNormalized) ||
      numeroClean.includes(queryClean) ||
      marcaClean.includes(queryNormalized) ||
      modeloClean.includes(queryNormalized) ||
      corClean.includes(queryNormalized) ||
      pelotaoClean.includes(queryNormalized)
    );
  });

  if (dom.selectVehicleCount) {
    dom.selectVehicleCount.textContent = `${filtered.length} veículo${filtered.length === 1 ? '' : 's'} encontrado${filtered.length === 1 ? '' : 's'}`;
  }

  if (allVehicles.length === 0) {
    container.innerHTML = `
      <div class="empty-state-card" style="padding: 2rem 1rem; text-align: center;">
        <span style="font-size: 2.2rem; display: block; margin-bottom: 0.5rem;">🚗</span>
        <h4 style="margin: 0 0 0.4rem; color: var(--bm-navy-dark);">Nenhum Veículo Cadastrado</h4>
        <p class="text-muted" style="margin: 0; font-size: 0.85rem;">
          Não há veículos registrados na base de dados. Você pode cadastrar veículos na aba <strong>"Veículos Adicionados"</strong> ou inserir os dados manualmente.
        </p>
      </div>
    `;
    return;
  }

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="empty-state-card" style="padding: 1.5rem 1rem; text-align: center;">
        <span style="font-size: 1.8rem; display: block; margin-bottom: 0.4rem;">🔍</span>
        <h4 style="margin: 0 0 0.35rem; color: var(--bm-navy-dark);">Nenhum Veículo Encontrado</h4>
        <p class="text-muted" style="margin: 0 0 0.8rem; font-size: 0.85rem;">
          Nenhum veículo corresponde à busca <strong>"${escapeHtml(queryStr)}"</strong>.
        </p>
        <button type="button" class="btn btn-secondary btn-sm" id="btn-reset-veh-search">
          Limpar Pesquisa
        </button>
      </div>
    `;
    const resetBtn = container.querySelector('#btn-reset-veh-search');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (dom.inputSearchRegisteredVehicles) {
          dom.inputSearchRegisteredVehicles.value = '';
          dom.inputSearchRegisteredVehicles.focus();
        }
        if (dom.btnClearVehicleSearch) dom.btnClearVehicleSearch.hidden = true;
        renderSelectableRegisteredVehicles('');
      });
    }
    return;
  }

  container.innerHTML = filtered
    .map(
      (v) => `
    <div class="select-vehicle-item" data-vehicle-id="${escapeHtml(v.id || v.placa)}">
      <div class="select-veh-info">
        <div class="select-veh-header">
          <span class="select-veh-plate-badge">${escapeHtml(v.placa || 'SEM PLACA')}</span>
          <span class="select-veh-title">${escapeHtml(v.marca || '')} ${escapeHtml(v.modelo || '')}</span>
          ${v.cor ? `<span class="select-veh-color">(${escapeHtml(v.cor)})</span>` : ''}
        </div>
        <div class="select-veh-meta">
          <span>👤 <strong>${escapeHtml(v.nome || 'Não informado')}</strong></span>
          ${v.numero ? `<span>• Nº: <strong>${escapeHtml(v.numero)}</strong></span>` : ''}
          ${v.pelotao ? `<span>• 🎖️ Pelotão: <strong>${escapeHtml(v.pelotao)}</strong></span>` : ''}
        </div>
      </div>
      <button type="button" class="btn btn-primary btn-sm btn-select-vehicle-action" data-placa="${escapeHtml(v.placa)}">
        ➕ Selecionar e Vincular
      </button>
    </div>
  `
    )
    .join('');
}

function handleSelectRegisteredVehicle(selectedVehicle) {
  if (!selectedVehicle) return;

  if (targetCardForVehiclePopulation) {
    populateVeiculoAbordadoCard(targetCardForVehiclePopulation, selectedVehicle);
    targetCardForVehiclePopulation.scrollIntoView({ behavior: 'smooth', block: 'center' });
    highlightCard(targetCardForVehiclePopulation);
  } else {
    const currentCount = dom.editOccVeiculosContainer.querySelectorAll('.veiculo-abordado-card').length;
    appendVeiculoAbordadoCard(selectedVehicle, currentCount);

    const cards = dom.editOccVeiculosContainer.querySelectorAll('.veiculo-abordado-card');
    const newCard = cards[cards.length - 1];
    if (newCard) {
      newCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
      highlightCard(newCard);
    }
  }

  targetCardForVehiclePopulation = null;
  if (dom.selectRegisteredVehicleDialog) {
    dom.selectRegisteredVehicleDialog.close();
  }
  showToast(`Veículo ${selectedVehicle.placa} (${selectedVehicle.modelo}) selecionado com sucesso!`);
}

function renderEditVeiculosAbordados(veiculosList) {
  const container = dom.editOccVeiculosContainer;
  container.innerHTML = '';

  if (!veiculosList || veiculosList.length === 0) {
    container.innerHTML =
      '<p class="text-muted" id="edit-occ-no-veiculos-msg"><em>Nenhum veículo abordado vinculado a esta ocorrência. Use os botões abaixo caso deseje selecionar ou adicionar.</em></p>';
    return;
  }

  veiculosList.forEach((v, index) => {
    appendVeiculoAbordadoCard(v, index);
  });
}

function appendVeiculoAbordadoCard(v = {}, index = 0) {
  const container = dom.editOccVeiculosContainer;
  const noMsg = document.getElementById('edit-occ-no-veiculos-msg');
  if (noMsg) noMsg.remove();

  const card = document.createElement('div');
  card.className = 'veiculo-abordado-card';
  card.innerHTML = `
    <div class="veiculo-abordado-card-header">
      <span>🚗 Veículo Abordado #${index + 1}${v.placa ? ` — ${escapeHtml(v.placa)}` : ''}</span>
      <div style="display: flex; gap: 6px; align-items: center;">
        <button type="button" class="btn btn-secondary-outline btn-sm btn-populate-from-registered" title="Preencher este card com dados de um veículo cadastrado">
          🔍 Preencher de Cadastrado
        </button>
        <button type="button" class="btn btn-danger-outline btn-sm btn-remove-veiculo-abordado" aria-label="Remover veículo abordado">
          ✕ Remover
        </button>
      </div>
    </div>
    <div class="form-grid-3">
      <div class="form-group">
        <label class="input-label">Placa</label>
        <input type="text" class="m2-input veh-input-placa" value="${escapeHtml(v.placa || '')}" placeholder="ABC1D23" maxlength="10" style="text-transform: uppercase;">
      </div>
      <div class="form-group">
        <label class="input-label">Proprietário / Aluno</label>
        <input type="text" class="m2-input veh-input-nome" value="${escapeHtml(v.nome || '')}" placeholder="Nome do Aluno">
      </div>
      <div class="form-group">
        <label class="input-label">Número do Aluno</label>
        <input type="text" class="m2-input veh-input-numero" value="${escapeHtml(v.numero || '')}" placeholder="Ex.: 01">
      </div>
      <div class="form-group">
        <label class="input-label">Marca</label>
        <input type="text" class="m2-input veh-input-marca" value="${escapeHtml(v.marca || '')}" placeholder="Ex.: Chevrolet">
      </div>
      <div class="form-group">
        <label class="input-label">Modelo</label>
        <input type="text" class="m2-input veh-input-modelo" value="${escapeHtml(v.modelo || '')}" placeholder="Ex.: Onix">
      </div>
      <div class="form-group">
        <label class="input-label">Cor / Pelotão</label>
        <div style="display: flex; gap: 8px;">
          <input type="text" class="m2-input veh-input-cor" value="${escapeHtml(v.cor || '')}" placeholder="Cor" style="flex: 1;">
          <input type="text" class="m2-input veh-input-pelotao" value="${escapeHtml(v.pelotao || '')}" placeholder="Pelotão" style="flex: 1;">
        </div>
      </div>
    </div>
  `;

  const placaInput = card.querySelector('.veh-input-placa');
  if (placaInput) {
    placaInput.addEventListener('input', () => {
      placaInput.value = normalizeVehiclePlate(placaInput.value);
      const titleSpan = card.querySelector('.veiculo-abordado-card-header span');
      if (titleSpan) {
        titleSpan.textContent = `🚗 Veículo Abordado #${index + 1}${placaInput.value ? ` — ${placaInput.value}` : ''}`;
      }
    });
  }

  container.appendChild(card);
  return card;
}

// ============================================================================
// COMPACTAÇÃO, CONVERSÃO JPEG E GERENCIAMENTO DE IMAGENS EM BASE64 (BA)
// Baseado nas especificações oficiais do OccurrenceImageUtils.kt (Android Kotlin):
// - Maior dimensão máxima: 800px (proporcional)
// - Formato: JPEG (image/jpeg) com fundo branco para transparências
// - Qualidade inicial: 65% (0.65), descendo progressivamente até 38% (0.38)
// - Limite alvo por foto: ~65.000 bytes binários (~87.000 caracteres Base64)
// - Orçamento total por BA: ~500 KB binário (< 1 MB limite rígido do Firestore)
// ============================================================================

const MAX_IMAGE_DIMENSION = 800;
const DEFAULT_JPEG_QUALITY = 0.65;
const MIN_JPEG_QUALITY = 0.38;
const DEFAULT_MAX_BYTES_PER_IMAGE = 65000;

function estimateBase64BinaryBytes(dataUri) {
  if (!dataUri) return 0;
  const base64Str = dataUri.includes('base64,') ? dataUri.split('base64,')[1] : dataUri;
  const len = base64Str.length;
  const padding = base64Str.endsWith('==') ? 2 : base64Str.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.round((len * 3) / 4) - padding);
}

function formatBytesKb(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

async function compressImageToJpegBase64(
  fileOrDataUrl,
  maxDimension = MAX_IMAGE_DIMENSION,
  maxBytes = DEFAULT_MAX_BYTES_PER_IMAGE,
  initialQuality = DEFAULT_JPEG_QUALITY
) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      try {
        const width = img.naturalWidth || img.width;
        const height = img.naturalHeight || img.height;

        if (!width || !height) {
          resolve(typeof fileOrDataUrl === 'string' ? fileOrDataUrl : '');
          return;
        }

        // 1. Redimensionamento proporcional (maior dimensão <= maxDimension px)
        const largestSide = Math.max(width, height);
        let targetWidth = width;
        let targetHeight = height;

        if (largestSide > maxDimension) {
          const scale = maxDimension / largestSide;
          targetWidth = Math.max(1, Math.round(width * scale));
          targetHeight = Math.max(1, Math.round(height * scale));
        }

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');

        // Preenche com fundo branco para garantir compatibilidade com PNGs e transparências
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetWidth, targetHeight);
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

        // 2. Compressão progressiva em JPEG (image/jpeg)
        let quality = Math.min(0.9, Math.max(MIN_JPEG_QUALITY, initialQuality));
        const maxBase64Chars = Math.round(maxBytes * 1.37) + 30;

        let dataUrl = canvas.toDataURL('image/jpeg', quality);

        while (dataUrl.length > maxBase64Chars && quality > MIN_JPEG_QUALITY) {
          quality = Math.max(MIN_JPEG_QUALITY, quality - 0.1);
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }

        // 3. Nível secundário de redução (540px) se a foto ainda exceder o limite (como no Kotlin)
        if (dataUrl.length > maxBase64Chars && Math.max(targetWidth, targetHeight) > 480) {
          const smallerCanvas = document.createElement('canvas');
          const secondScale = 540 / Math.max(targetWidth, targetHeight);
          smallerCanvas.width = Math.max(1, Math.round(targetWidth * secondScale));
          smallerCanvas.height = Math.max(1, Math.round(targetHeight * secondScale));
          const sCtx = smallerCanvas.getContext('2d');
          sCtx.fillStyle = '#ffffff';
          sCtx.fillRect(0, 0, smallerCanvas.width, smallerCanvas.height);
          sCtx.drawImage(canvas, 0, 0, smallerCanvas.width, smallerCanvas.height);
          dataUrl = smallerCanvas.toDataURL('image/jpeg', MIN_JPEG_QUALITY);
        }

        resolve(dataUrl);
      } catch (err) {
        reject(err);
      }
    };

    img.onerror = () => {
      reject(new Error('Falha ao decodificar arquivo de imagem.'));
    };

    if (typeof fileOrDataUrl === 'string') {
      img.src = fileOrDataUrl;
    } else if (fileOrDataUrl instanceof Blob || fileOrDataUrl instanceof File) {
      const reader = new FileReader();
      reader.onload = (e) => {
        img.src = e.target.result;
      };
      reader.onerror = () => reject(new Error('Erro ao ler arquivo da foto.'));
      reader.readAsDataURL(fileOrDataUrl);
    } else {
      reject(new Error('Entrada inválida para compactação de imagem.'));
    }
  });
}

function renderEditOccImages() {
  const container = dom.editOccImagesContainer;
  if (!container) return;

  const images = state.editingOccImages || [];
  const count = images.length;

  let totalBytes = 0;
  images.forEach((imgData) => {
    totalBytes += estimateBase64BinaryBytes(imgData);
  });

  if (dom.editOccImagesCountBadge) {
    dom.editOccImagesCountBadge.textContent = `${count} foto${count === 1 ? '' : 's'}`;
  }
  if (dom.editOccImagesSizeBadge) {
    dom.editOccImagesSizeBadge.textContent = `~${formatBytesKb(totalBytes)} total`;
    if (totalBytes > 800 * 1024) {
      dom.editOccImagesSizeBadge.className = 'badge badge-warning';
    } else {
      dom.editOccImagesSizeBadge.className = 'badge badge-secondary';
    }
  }

  if (count === 0) {
    container.innerHTML = `
      <div class="empty-state-card" style="grid-column: 1 / -1; padding: 1.5rem 1rem; text-align: center;">
        <span style="font-size: 1.8rem; display: block; margin-bottom: 0.35rem;">📷</span>
        <p class="text-muted" style="margin: 0; font-size: 0.85rem;">
          Nenhuma imagem anexada a este relatório. Use o botão <strong>"📷 Adicionar Imagens"</strong> acima para anexar fotos comprobatórias.
        </p>
      </div>
    `;
    return;
  }

  container.innerHTML = images
    .map((src, index) => {
      const bytes = estimateBase64BinaryBytes(src);
      return `
      <div class="edit-photo-card" data-photo-index="${index}">
        <div class="edit-photo-thumb-wrapper" title="Clique para ampliar esta foto">
          <img src="${escapeHtml(src)}" alt="Foto ${index + 1} da ocorrência" loading="lazy">
          <span class="edit-photo-badge">Foto #${index + 1}</span>
          <span class="edit-photo-size-badge">~${formatBytesKb(bytes)}</span>
        </div>
        <div class="edit-photo-actions">
          <button type="button" class="btn btn-secondary-outline btn-xs btn-zoom-photo" data-photo-index="${index}" title="Ampliar foto">
            🔍 Ampliar
          </button>
          <button type="button" class="btn btn-danger-outline btn-xs btn-remove-photo" data-photo-index="${index}" title="Remover esta foto">
            ✕ Excluir
          </button>
        </div>
      </div>
    `;
    })
    .join('');
}

function openImageLightbox(imageSrc) {
  if (!imageSrc || !dom.imageLightboxDialog) return;
  if (dom.lightboxImage) {
    dom.lightboxImage.src = imageSrc;
  }
  if (typeof dom.imageLightboxDialog.showModal === 'function') {
    dom.imageLightboxDialog.showModal();
  }
}

function collectEditVeiculosAbordados() {
  const cards = dom.editOccVeiculosContainer.querySelectorAll('.veiculo-abordado-card');
  const list = [];
  cards.forEach((card) => {
    const placa = normalizeVehiclePlate(card.querySelector('.veh-input-placa')?.value || '');
    const nome = (card.querySelector('.veh-input-nome')?.value || '').trim();
    const numero = (card.querySelector('.veh-input-numero')?.value || '').trim();
    const marca = (card.querySelector('.veh-input-marca')?.value || '').trim();
    const modelo = (card.querySelector('.veh-input-modelo')?.value || '').trim();
    const cor = (card.querySelector('.veh-input-cor')?.value || '').trim();
    const pelotao = (card.querySelector('.veh-input-pelotao')?.value || '').trim();

    if (placa || nome || marca || modelo) {
      list.push({ placa, nome, numero, marca, modelo, cor, pelotao });
    }
  });
  return list;
}

function handleEditOccurrenceFormSubmit(event) {
  event.preventDefault();
  showEditOccAlert('');

  const fato = dom.editOccFato.value.trim();
  if (!fato) {
    showEditOccAlert('O campo "Fato / Natureza da Ocorrência" é obrigatório.');
    dom.editOccFato.focus();
    return;
  }

  const dataOcorrencia = dom.editOccData.value.trim();
  if (!dataOcorrencia) {
    showEditOccAlert('O campo "Data da Ocorrência" é obrigatório.');
    dom.editOccData.focus();
    return;
  }

  const historico = dom.editOccHistorico.value.trim();
  if (!historico) {
    showEditOccAlert('O campo "Histórico Completo da Ocorrência" é obrigatório e não pode ficar vazio.');
    dom.editOccHistorico.focus();
    return;
  }

  try {
    assertOnlineConnection();
  } catch (err) {
    showEditOccAlert(err.message);
    return;
  }

  // Coleta apenas os campos de dados do criador da ocorrência
  const approachedVehicles = collectEditVeiculosAbordados();
  const veiculosAbordadosJson = approachedVehicles.length > 0 ? JSON.stringify(approachedVehicles) : '';
  const finalImagensList = Array.isArray(state.editingOccImages) ? [...state.editingOccImages] : [];
  const imagensOcorrencia = finalImagensList.join('|');

  state.pendingSaveOccurrencePayload = {
    fato,
    violenciaDomestica: dom.editOccViolenciaDomestica.value === 'true',
    forma: dom.editOccForma.value.trim(),
    informeForma: dom.editOccInformeForma.value.trim(),
    dataOcorrencia,
    inicioAtendimento: dom.editOccInicio.value.trim(),
    fimAtendimento: dom.editOccFim.value.trim(),
    formaRecebimento: dom.editOccFormaRecebimento.value.trim(),
    especificarFormaRecebimento: dom.editOccEspecificarForma.value.trim(),
    cidade: dom.editOccCidade.value.trim(),
    logradouro: dom.editOccLogradouro.value.trim(),
    bairro: dom.editOccBairro.value.trim(),
    numero: dom.editOccNumero.value.trim(),
    complemento: dom.editOccComplemento.value.trim(),
    area: dom.editOccArea.value.trim(),
    tipoLocal: dom.editOccTipoLocal.value.trim(),
    finalidadeLocal: dom.editOccFinalidadeLocal.value.trim(),
    pontoReferencia: dom.editOccPontoReferencia.value.trim(),
    nomePessoa: dom.editOccNomePessoa.value.trim(),
    dataNascimento: dom.editOccDataNasc.value.trim(),
    tipoDocumento: dom.editOccTipoDoc.value.trim(),
    documentoNumero: dom.editOccDocNum.value.trim(),
    orgaoExpedidor: dom.editOccOrgaoExp.value.trim(),
    uf: dom.editOccUf.value.trim().toUpperCase(),
    cnhCategoria: dom.editOccCnhCat.value.trim(),
    cnhValidade: dom.editOccCnhVal.value.trim(),
    passaportePaisEmissor: dom.editOccPassaportePais.value.trim(),
    passaporteValidade: dom.editOccPassaporteVal.value.trim(),
    providencias: dom.editOccProvidencias.value.trim(),
    viaturaNumero: dom.editOccViaturaNum.value.trim(),
    viaturaModelo: dom.editOccViaturaMod.value.trim(),
    outrosAtendentes: dom.editOccOutrosAtendentes.value.trim(),
    historicoOcorrencia: historico,
    veiculosAbordadosJson,
    imagensOcorrencia,
    imagensList: finalImagensList,
    imagens: finalImagensList
  };

  // Abre a confirmação com senha para salvar no Firebase
  const occ = state.allOccurrences.find((o) => o.id === state.editingOccurrenceId);
  const numLabel = occ?.numeroIdentificacao ? `BA Nº ${occ.numeroIdentificacao}` : state.editingOccurrenceId;
  dom.authSaveEditBaLabel.textContent = `${numLabel} — ${fato}`;
  dom.authSaveEditPassword.value = '';
  dom.authSaveEditError.hidden = true;
  dom.authSaveEditError.textContent = '';

  if (!dom.authSaveEditDialog.open) {
    dom.authSaveEditDialog.showModal();
  }
  setTimeout(() => {
    dom.authSaveEditPassword.focus();
  }, 50);
}

async function handleAuthSaveEditSubmit(event) {
  event.preventDefault();
  dom.authSaveEditError.hidden = true;

  if (!state.editingOccurrenceId || !state.pendingSaveOccurrencePayload) {
    dom.authSaveEditError.textContent = 'Nenhuma alteração pendente para salvar.';
    dom.authSaveEditError.hidden = false;
    return;
  }

  const password = dom.authSaveEditPassword.value.replace(/\D/g, '').trim();
  if (!isValidNumericPassword(password)) {
    dom.authSaveEditError.textContent =
      'Digite sua senha numérica (mínimo 6 dígitos) para confirmar o salvamento.';
    dom.authSaveEditError.hidden = false;
    dom.authSaveEditPassword.focus();
    return;
  }

  dom.btnConfirmAuthSaveEdit.disabled = true;
  dom.btnConfirmAuthSaveEdit.textContent = 'VERIFICANDO SENHA E GRAVANDO NO FIREBASE...';

  try {
    await verifyAdminPassword(password);

    const now = Date.now();
    const adminTag = state.currentAdmin
      ? `${state.currentAdmin.postoGraduacao} ${state.currentAdmin.nomeDeGuerra} (Mat: ${state.currentAdmin.matricula})`
      : 'CORPO DE ALUNOS';

    const finalPayload = {
      ...state.pendingSaveOccurrencePayload,
      editadoPor: adminTag,
      editadoEm: now,
      syncTimestamp: now
    };

    const occDocRef = doc(db, COLLECTIONS.OCCURRENCES, state.editingOccurrenceId);
    await updateDoc(occDocRef, finalPayload);

    // Atualiza localmente no state
    const targetIdx = state.allOccurrences.findIndex((o) => o.id === state.editingOccurrenceId);
    if (targetIdx !== -1) {
      state.allOccurrences[targetIdx] = {
        ...state.allOccurrences[targetIdx],
        ...finalPayload,
        veiculosAbordados: collectEditVeiculosAbordados(),
        imagensList: Array.isArray(state.editingOccImages) ? [...state.editingOccImages] : [],
        imagensOcorrencia: Array.isArray(state.editingOccImages) ? state.editingOccImages.join('|') : ''
      };
    }

    applyFiltersAndRender();

    // Se o modal de detalhes estiver aberto com essa ocorrência, atualiza sua visualização
    if (dom.detailDialog.open && state.activeDetailOccurrenceId === state.editingOccurrenceId) {
      const updatedOcc = state.allOccurrences.find((o) => o.id === state.editingOccurrenceId);
      if (updatedOcc) {
        dom.detailDialogTitle.textContent = `RELATÓRIO ${updatedOcc.numeroIdentificacao ? `BA Nº ${updatedOcc.numeroIdentificacao}` : updatedOcc.id} - ${updatedOcc.fato.toUpperCase()}`;
        dom.detailDialogSubtitle.textContent = `Autor: ${updatedOcc.identificacaoUsuario} • Data do Fato: ${updatedOcc.dataOcorrencia || '-'}`;
        dom.detailDialogBody.innerHTML = buildOccurrenceDetailHtml(updatedOcc);
      }
    }

    state.editingOccurrenceId = null;
    state.pendingSaveOccurrencePayload = null;
    dom.authSaveEditPassword.value = '';

    dom.authSaveEditDialog.close('saved');
    dom.editOccurrenceDialog.close('saved');

    showToast(`Boletim de Atendimento atualizado com sucesso no Firebase mediante confirmação de senha!`);
  } catch (err) {
    dom.authSaveEditError.textContent = err.message || 'Falha ao salvar no Firebase.';
    dom.authSaveEditError.hidden = false;
    dom.authSaveEditPassword.select();
  } finally {
    dom.btnConfirmAuthSaveEdit.disabled = false;
    dom.btnConfirmAuthSaveEdit.textContent = '💾 CONFIRMAR SENHA E GRAVAR NO FIREBASE';
  }
}

// ============================================================================
// Eventos de UI, Sanitização Numérica e Inicialização
// ============================================================================

function setupPasswordToggle(buttonEl, inputEl) {
  buttonEl.addEventListener('click', () => {
    const isPassword = inputEl.type === 'password';
    inputEl.type = isPassword ? 'text' : 'password';
    buttonEl.textContent = isPassword ? 'Ocultar' : 'Mostrar';
    buttonEl.setAttribute('aria-pressed', String(isPassword));
  });
}

function enforceNumericInput(inputEl, maxLen = null) {
  inputEl.addEventListener('input', () => {
    let digits = inputEl.value.replace(/\D/g, '');
    if (typeof maxLen === 'number' && maxLen > 0) {
      digits = digits.slice(0, maxLen);
    }
    if (inputEl.value !== digits) {
      inputEl.value = digits;
    }
  });
}

function setupEventListeners() {
  window.addEventListener('online', updateOnlineBannerState);
  window.addEventListener('offline', updateOnlineBannerState);
  updateOnlineBannerState();

  // Mostrar/ocultar senha na confirmação de exclusão e edição
  setupPasswordToggle(dom.toggleDeletePassword, dom.deleteConfirmPassword);
  setupPasswordToggle(dom.toggleAuthStartEditPassword, dom.authStartEditPassword);
  setupPasswordToggle(dom.toggleAuthSaveEditPassword, dom.authSaveEditPassword);

  // Restrição estrita: Senha de confirmação (apenas números)
  enforceNumericInput(dom.deleteConfirmPassword);
  enforceNumericInput(dom.authStartEditPassword);
  enforceNumericInput(dom.authSaveEditPassword);

  // Força maiúsculas nos campos de Placa/Nome de Veículo
  dom.vehPlaca.addEventListener('input', () => {
    dom.vehPlaca.value = normalizeVehiclePlate(dom.vehPlaca.value);
  });
  dom.vehNome.addEventListener('input', () => {
    dom.vehNome.value = dom.vehNome.value.toUpperCase();
  });

  // Navegação entre páginas (Ocorrências Cadastradas <-> Veículos Adicionados)
  dom.navPageOccurrences.addEventListener('click', () => switchDashboardPage('occurrences'));
  dom.navPageVehicles.addEventListener('click', () => switchDashboardPage('vehicles'));
  if (dom.btnGotoVehiclesKpi) {
    dom.btnGotoVehiclesKpi.addEventListener('click', () => switchDashboardPage('vehicles'));
  }

  // Botões do Topo
  dom.btnRefreshOccurrences.addEventListener('click', manualFetchAllFromFirebase);
  dom.btnLogout.addEventListener('click', handleLogout);

  // Filtros e Pesquisa de Ocorrências em Tempo Real
  const filterInputs = [
    dom.searchNumero,
    dom.searchDatePicker,
    dom.searchDateText,
    dom.filterStatus,
    dom.searchGeneral,
    dom.sortOrder
  ];
  for (const input of filterInputs) {
    input.addEventListener('input', applyFiltersAndRender);
    input.addEventListener('change', applyFiltersAndRender);
  }

  dom.filterForm.addEventListener('submit', (e) => {
    e.preventDefault();
    applyFiltersAndRender();
  });

  dom.filterForm.addEventListener('reset', () => {
    setTimeout(() => {
      applyFiltersAndRender();
    }, 0);
  });

  // Filtros e Pesquisa de Veículos Adicionados em Tempo Real
  const vehicleFilterInputs = [
    dom.searchVehicleQuery,
    dom.filterVehiclePelotao,
    dom.sortVehicleOrder
  ];
  for (const input of vehicleFilterInputs) {
    input.addEventListener('input', applyVehicleFiltersAndRender);
    input.addEventListener('change', applyVehicleFiltersAndRender);
  }

  dom.vehicleFilterForm.addEventListener('submit', (e) => {
    e.preventDefault();
    applyVehicleFiltersAndRender();
  });

  dom.vehicleFilterForm.addEventListener('reset', () => {
    setTimeout(() => {
      applyVehicleFiltersAndRender();
    }, 0);
  });

  // Ações de Veículos (Adicionar, Visualizar Detalhes, Editar, Excluir)
  dom.btnOpenAddVehicle.addEventListener('click', () => {
    openVehicleFormModal(null);
  });

  dom.vehiclesTbody.addEventListener('click', (e) => {
    const actionBtn = e.target.closest('button[data-veh-action]');
    if (!actionBtn) return;

    const action = actionBtn.getAttribute('data-veh-action');
    const vehId = actionBtn.getAttribute('data-veh-id');
    if (!vehId) return;

    if (action === 'view') {
      openVehicleDetailModal(vehId);
    } else if (action === 'edit') {
      openVehicleFormModal(vehId);
    } else if (action === 'delete') {
      openVehicleDeleteModal(vehId);
    }
  });

  dom.btnEditFromVehicleDetail.addEventListener('click', () => {
    const vehId = state.activeDetailVehicleId;
    if (vehId) {
      dom.vehicleDetailDialog.close();
      openVehicleFormModal(vehId);
    }
  });

  dom.btnDeleteFromVehicleDetail.addEventListener('click', () => {
    const vehId = state.activeDetailVehicleId;
    if (vehId) {
      openVehicleDeleteModal(vehId);
    }
  });

  dom.vehicleForm.addEventListener('submit', handleVehicleFormSubmit);

  dom.btnCancelVehicleForm.addEventListener('click', () => {
    dom.vehicleFormDialog.close('cancel');
  });

  dom.btnCancelVehicleDelete.addEventListener('click', () => {
    dom.vehicleDeleteDialog.close('cancel');
  });

  dom.btnConfirmVehicleDelete.addEventListener('click', handleConfirmVehicleDelete);

  dom.vehicleDetailDialog.addEventListener('close', () => {
    dom.vehicleDetailDialog.returnValue = '';
  });

  dom.vehicleFormDialog.addEventListener('close', () => {
    dom.vehicleFormDialog.returnValue = '';
    showVehicleFormAlert('');
  });

  dom.vehicleDeleteDialog.addEventListener('close', () => {
    dom.vehicleDeleteDialog.returnValue = '';
    dom.vehicleDeleteError.hidden = true;
  });

  // Seleção de todos os relatórios visíveis
  dom.selectAllCheckbox.addEventListener('change', () => {
    const shouldSelect = dom.selectAllCheckbox.checked;
    for (const occ of state.filteredOccurrences) {
      if (shouldSelect) {
        state.selectedIds.add(occ.id);
      } else {
        state.selectedIds.delete(occ.id);
      }
    }
    renderOccurrencesTable();
    updateSelectionToolbar();
  });

  dom.btnClearSelection.addEventListener('click', () => {
    state.selectedIds.clear();
    renderOccurrencesTable();
    updateSelectionToolbar();
  });

  dom.btnDeleteSelected.addEventListener('click', () => {
    openDeleteConfirmModal(Array.from(state.selectedIds));
  });

  // Delegação de eventos na tabela de ocorrências
  dom.occurrencesTbody.addEventListener('change', (e) => {
    const checkbox = e.target.closest('.row-select-checkbox');
    if (!checkbox) return;
    const occId = checkbox.getAttribute('data-select-id');
    if (!occId) return;

    if (checkbox.checked) {
      state.selectedIds.add(occId);
    } else {
      state.selectedIds.delete(occId);
    }
    const row = checkbox.closest('tr');
    if (row) {
      row.classList.toggle('row-selected', checkbox.checked);
    }
    updateSelectionToolbar();
  });

  dom.occurrencesTbody.addEventListener('click', (e) => {
    const actionBtn = e.target.closest('button[data-action]');
    if (!actionBtn) return;

    const action = actionBtn.getAttribute('data-action');
    const occId = actionBtn.getAttribute('data-id');
    if (!occId) return;

    if (action === 'view') {
      openOccurrenceDetailModal(occId);
    } else if (action === 'edit-occurrence') {
      requestStartEditOccurrence(occId);
    } else if (action === 'mark-revisado') {
      updateOccurrenceReviewStatus(occId, ReviewStatus.REVISADO);
    } else if (action === 'mark-indeferido') {
      updateOccurrenceReviewStatus(occId, ReviewStatus.INDEFERIDO);
    } else if (action === 'delete-single') {
      state.selectedIds.add(occId);
      renderOccurrencesTable();
      updateSelectionToolbar();
      openDeleteConfirmModal([occId]);
    }
  });

  // Ação de Editar a partir do Modal de Detalhes
  dom.btnEditOccurrenceFromDetail.addEventListener('click', () => {
    if (state.activeDetailOccurrenceId) {
      requestStartEditOccurrence(state.activeDetailOccurrenceId);
    }
  });

  // Modal de Autenticação para Iniciar Edição
  dom.authStartEditForm.addEventListener('submit', handleAuthStartEditSubmit);
  dom.btnCancelAuthStartEdit.addEventListener('click', () => {
    dom.authStartEditDialog.close('cancel');
  });
  dom.authStartEditDialog.addEventListener('close', () => {
    dom.authStartEditDialog.returnValue = '';
    dom.authStartEditPassword.value = '';
    dom.authStartEditError.hidden = true;
    dom.authStartEditError.textContent = '';
  });

  // Modal de Edição de Ocorrência
  dom.editOccurrenceForm.addEventListener('submit', handleEditOccurrenceFormSubmit);
  dom.btnCancelEditOccurrence.addEventListener('click', () => {
    dom.editOccurrenceDialog.close('cancel');
  });
  dom.editOccurrenceDialog.addEventListener('close', () => {
    dom.editOccurrenceDialog.returnValue = '';
    dom.editOccurrenceAlert.hidden = true;
    dom.editOccurrenceAlert.textContent = '';
  });

  // Atualização em tempo real do contador e formatação do histórico circunstanciado
  dom.editOccHistorico.addEventListener('input', updateNarrativeCounter);

  // Atalhos de teclado no histórico: Ctrl+B (Negrito) e Ctrl+I (Itálico)
  dom.editOccHistorico.addEventListener('keydown', (e) => {
    // Atalho Ctrl+B / Cmd+B para negrito
    if ((e.ctrlKey || e.metaKey) && (e.key === 'b' || e.key === 'B')) {
      e.preventDefault();
      applyMarkdownFormatToHistorico('*', '*', 'texto em negrito');
      return;
    }
    // Atalho Ctrl+I / Cmd+I para itálico
    if ((e.ctrlKey || e.metaKey) && (e.key === 'i' || e.key === 'I')) {
      e.preventDefault();
      applyMarkdownFormatToHistorico('_', '_', 'texto em itálico');
      return;
    }
  });

  // Previne que os botões da barra de ferramentas retirem o foco do textarea ao serem clicados
  // (Evita o bug de salto do cursor para o final do textarea)
  [dom.btnFormatBold, dom.btnFormatItalic, dom.btnFormatList].forEach((btn) => {
    if (btn) {
      btn.addEventListener('mousedown', (e) => {
        e.preventDefault();
      });
    }
  });

  if (dom.btnFormatBold) {
    dom.btnFormatBold.addEventListener('click', () => {
      applyMarkdownFormatToHistorico('*', '*', 'texto em negrito');
    });
  }
  if (dom.btnFormatItalic) {
    dom.btnFormatItalic.addEventListener('click', () => {
      applyMarkdownFormatToHistorico('_', '_', 'texto em itálico');
    });
  }
  if (dom.btnFormatList) {
    dom.btnFormatList.addEventListener('click', () => {
      applyMarkdownFormatToHistorico('\n- ', '', 'item da lista');
    });
  }

  // Sincronização entre date picker e campo texto de data
  dom.editOccDataPicker.addEventListener('change', () => {
    if (dom.editOccDataPicker.value) {
      dom.editOccData.value = convertIsoDateToBr(dom.editOccDataPicker.value);
    }
  });
  dom.editOccData.addEventListener('input', () => {
    const iso = convertBrDateToIso(dom.editOccData.value);
    if (iso) dom.editOccDataPicker.value = iso;
  });

  // Modal de Seleção de Veículos Registrados
  if (dom.btnOpenSelectRegisteredVehicle) {
    dom.btnOpenSelectRegisteredVehicle.addEventListener('click', () => {
      openSelectRegisteredVehicleModal(null);
    });
  }

  if (dom.btnCancelSelectVehicle) {
    dom.btnCancelSelectVehicle.addEventListener('click', () => {
      targetCardForVehiclePopulation = null;
      dom.selectRegisteredVehicleDialog.close();
    });
  }

  if (dom.btnFallbackManualAdd) {
    dom.btnFallbackManualAdd.addEventListener('click', () => {
      targetCardForVehiclePopulation = null;
      dom.selectRegisteredVehicleDialog.close();
      const currentCount = dom.editOccVeiculosContainer.querySelectorAll('.veiculo-abordado-card').length;
      appendVeiculoAbordadoCard({}, currentCount);
    });
  }

  // Campo de pesquisa com filtro em tempo real de veículos cadastrados
  if (dom.inputSearchRegisteredVehicles) {
    dom.inputSearchRegisteredVehicles.addEventListener('input', (e) => {
      const val = e.target.value;
      if (dom.btnClearVehicleSearch) {
        dom.btnClearVehicleSearch.hidden = !val;
      }
      renderSelectableRegisteredVehicles(val);
    });
  }

  if (dom.btnClearVehicleSearch) {
    dom.btnClearVehicleSearch.addEventListener('click', () => {
      if (dom.inputSearchRegisteredVehicles) {
        dom.inputSearchRegisteredVehicles.value = '';
        dom.inputSearchRegisteredVehicles.focus();
      }
      dom.btnClearVehicleSearch.hidden = true;
      renderSelectableRegisteredVehicles('');
    });
  }

  // Delegação de clique na lista de veículos disponíveis para vincular
  if (dom.selectVehicleList) {
    dom.selectVehicleList.addEventListener('click', (e) => {
      const btn = e.target.closest('.btn-select-vehicle-action');
      if (!btn) return;
      const placa = btn.dataset.placa;
      const vehicle = (state.registeredVehicles || []).find(
        (v) => normalizeVehiclePlate(v.placa) === normalizeVehiclePlate(placa)
      );
      if (vehicle) {
        handleSelectRegisteredVehicle(vehicle);
      }
    });
  }

  // Adicionar / Remover / Preencher veículos abordados no formulário de edição
  dom.btnAddVeiculoAbordado.addEventListener('click', () => {
    const currentCount = dom.editOccVeiculosContainer.querySelectorAll('.veiculo-abordado-card').length;
    appendVeiculoAbordadoCard({}, currentCount);
  });

  dom.editOccVeiculosContainer.addEventListener('click', (e) => {
    // Ação: Preencher este card a partir de um veículo cadastrado
    const popBtn = e.target.closest('.btn-populate-from-registered');
    if (popBtn) {
      const card = popBtn.closest('.veiculo-abordado-card');
      if (card) {
        openSelectRegisteredVehicleModal(card);
      }
      return;
    }

    // Ação: Remover este card
    const rmBtn = e.target.closest('.btn-remove-veiculo-abordado');
    if (!rmBtn) return;
    const card = rmBtn.closest('.veiculo-abordado-card');
    if (card) {
      card.remove();
      const remaining = dom.editOccVeiculosContainer.querySelectorAll('.veiculo-abordado-card');
      if (remaining.length === 0) {
        renderEditVeiculosAbordados([]);
      } else {
        remaining.forEach((c, idx) => {
          const title = c.querySelector('.veiculo-abordado-card-header span');
          const placaVal = c.querySelector('.veh-input-placa')?.value || '';
          if (title) title.textContent = `🚗 Veículo Abordado #${idx + 1}${placaVal ? ` — ${placaVal}` : ''}`;
        });
      }
    }
  });

  // Input de adição e compactação de imagens na edição de ocorrência
  if (dom.inputEditOccAddImage) {
    dom.inputEditOccAddImage.addEventListener('change', async (event) => {
      const files = Array.from(event.target.files || []);
      if (files.length === 0) return;

      if (dom.editOccImagesProcessingAlert) {
        dom.editOccImagesProcessingAlert.textContent = `⏳ Processando e compactando ${files.length} foto${files.length === 1 ? '' : 's'} em JPEG (máx. 800px)...`;
        dom.editOccImagesProcessingAlert.hidden = false;
      }

      let addedCount = 0;
      for (const file of files) {
        try {
          const compressedDataUrl = await compressImageToJpegBase64(file);
          if (compressedDataUrl) {
            state.editingOccImages.push(compressedDataUrl);
            addedCount++;
          }
        } catch (err) {
          console.error('Erro ao compactar imagem:', err);
          showToast(`Falha ao compactar "${file.name}": ${err?.message || 'Arquivo inválido'}`);
        }
      }

      event.target.value = '';

      if (dom.editOccImagesProcessingAlert) {
        dom.editOccImagesProcessingAlert.hidden = true;
      }

      renderEditOccImages();
      if (addedCount > 0) {
        showToast(`${addedCount} foto${addedCount === 1 ? '' : 's'} compactada${addedCount === 1 ? '' : 's'} e adicionada${addedCount === 1 ? '' : 's'} com sucesso!`);
      }
    });
  }

  // Delegação de cliques na grade de imagens (Excluir e Ampliar via Lightbox)
  if (dom.editOccImagesContainer) {
    dom.editOccImagesContainer.addEventListener('click', (event) => {
      const removeBtn = event.target.closest('.btn-remove-photo');
      if (removeBtn) {
        const index = Number.parseInt(removeBtn.dataset.photoIndex, 10);
        if (!Number.isNaN(index) && index >= 0 && index < state.editingOccImages.length) {
          state.editingOccImages.splice(index, 1);
          renderEditOccImages();
          showToast('Foto removida da ocorrência.');
        }
        return;
      }

      const zoomBtn = event.target.closest('.btn-zoom-photo');
      const thumb = event.target.closest('.edit-photo-thumb-wrapper');
      if (zoomBtn || thumb) {
        const card = event.target.closest('.edit-photo-card');
        const index = Number.parseInt(card?.dataset.photoIndex, 10);
        if (!Number.isNaN(index) && state.editingOccImages[index]) {
          openImageLightbox(state.editingOccImages[index]);
        }
      }
    });
  }

  // Modal de Autenticação para Salvar Edição
  dom.authSaveEditForm.addEventListener('submit', handleAuthSaveEditSubmit);
  dom.btnCancelAuthSaveEdit.addEventListener('click', () => {
    dom.authSaveEditDialog.close('cancel');
  });
  dom.authSaveEditDialog.addEventListener('close', () => {
    dom.authSaveEditDialog.returnValue = '';
    dom.authSaveEditPassword.value = '';
    dom.authSaveEditError.hidden = true;
    dom.authSaveEditError.textContent = '';
  });

  // Botões de Revisão dentro do Modal de Detalhes de Ocorrência
  dom.btnMarkRevisado.addEventListener('click', () => {
    if (state.activeDetailOccurrenceId) {
      updateOccurrenceReviewStatus(state.activeDetailOccurrenceId, ReviewStatus.REVISADO);
    }
  });

  dom.btnMarkIndeferido.addEventListener('click', () => {
    if (state.activeDetailOccurrenceId) {
      updateOccurrenceReviewStatus(state.activeDetailOccurrenceId, ReviewStatus.INDEFERIDO);
    }
  });

  dom.btnMarkNaoRevisado.addEventListener('click', () => {
    if (state.activeDetailOccurrenceId) {
      updateOccurrenceReviewStatus(state.activeDetailOccurrenceId, ReviewStatus.NAO_REVISADO);
    }
  });

  dom.btnDeleteSingleFromDetail.addEventListener('click', () => {
    if (state.activeDetailOccurrenceId) {
      state.selectedIds.add(state.activeDetailOccurrenceId);
      renderOccurrencesTable();
      updateSelectionToolbar();
      openDeleteConfirmModal([state.activeDetailOccurrenceId]);
    }
  });

  dom.btnPrintReport.addEventListener('click', handlePrintActiveOccurrence);

  dom.detailDialog.addEventListener('close', () => {
    dom.detailDialog.returnValue = '';
  });

  dom.deleteConfirmDialog.addEventListener('close', () => {
    dom.deleteConfirmDialog.returnValue = '';
    dom.deleteConfirmPassword.value = '';
    dom.deleteAuthError.hidden = true;
  });

  dom.btnCancelDeleteModal.addEventListener('click', () => {
    dom.deleteConfirmDialog.close('cancel');
  });

  dom.deleteConfirmForm.addEventListener('submit', handleDeleteConfirmSubmit);

  // Observador de sessão ativa do Firebase Auth (somente online)
  // Redireciona para index.html caso o usuário não esteja autenticado ou não seja Corpo de Alunos
  onAuthStateChanged(auth, async (user) => {
    if (user && navigator.onLine !== false) {
      try {
        const adminProfile = await fetchAndVerifyCorpoDeAlunosProfile(user);
        if (adminProfile) {
          state.currentAdmin = adminProfile;
          enterDashboard(adminProfile);
        } else {
          await signOut(auth);
          window.location.replace('index.html');
        }
      } catch (err) {
        console.error('Falha ao verificar perfil do Corpo de Alunos no Firestore:', err);
        window.location.replace('index.html');
      }
    } else {
      window.location.replace('index.html');
    }
  });
}

setupEventListeners();
