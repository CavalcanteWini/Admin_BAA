// ============================================================================
// Configuração Oficial do Firebase — BAA Osório | Corpo de Alunos
// Vinculado ao Projeto Base: baa---alunos (100% Online via Firebase Auth & Firestore)
// Armazena: Login/Administradores (Corpo de Alunos), Ocorrências e Veículos
// ============================================================================

import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js';
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  EmailAuthProvider,
  reauthenticateWithCredential
} from 'https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  onSnapshot,
  query,
  where,
  orderBy
} from 'https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js';

export const firebaseConfig = {
  apiKey: 'AIzaSyARZVMRXAhS-ETpGKPW_MrZTBQPT3NE284',
  authDomain: 'baa---alunos.firebaseapp.com',
  projectId: 'baa---alunos',
  storageBucket: 'baa---alunos.firebasestorage.app',
  messagingSenderId: '827572954824',
  appId: '1:827572954824:android:8edeaecb4a560aebfee7fd'
};

// Inicialização 100% Online (sem persistência offline local)
export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

// Coleções oficiais no Cloud Firestore
export const COLLECTIONS = Object.freeze({
  ADMINS: 'admins',
  ADMINS_BY_MATRICULA: 'admins_by_matricula',
  USERS: 'users',
  USERS_BY_MATRICULA: 'users_by_matricula',
  OCCURRENCES: 'occurrences',
  VEICULOS: 'veiculos',
  METADATA: 'metadata'
});

// Graduações oficiais permitidas no registro do Corpo de Alunos
export const GRADUACOES_CORPO_ALUNOS = Object.freeze([
  'SD',
  'SG',
  'TEN',
  'CAP',
  'MAJ',
  'TCEL',
  'CEL'
]);

export {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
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
  deleteField,
  onSnapshot,
  query,
  where,
  orderBy
};

// Domínios de e-mail para autenticação por matrícula no Firebase Auth
export const CORPO_ALUNOS_EMAIL_DOMAIN = 'bmmob.corpoalunos.bm.rs';
export const ADMIN_LEGACY_EMAIL_DOMAIN = 'bmmob.admin.bm.rs';
export const ALUNO_EMAIL_DOMAIN = 'bmmob.alunos.bm.rs';

/**
 * Converte a matrícula de 7 dígitos para o e-mail institucional do Corpo de Alunos no Firebase Auth.
 */
export function buildCorpoAlunosEmail(matricula) {
  const clean = String(matricula || '').replace(/\D/g, '').trim();
  return `${clean}@${CORPO_ALUNOS_EMAIL_DOMAIN}`;
}

export function buildAdminLegacyEmail(matricula) {
  const clean = String(matricula || '').replace(/\D/g, '').trim();
  return `${clean}@${ADMIN_LEGACY_EMAIL_DOMAIN}`;
}

export function buildAlunoEmail(matricula) {
  const clean = String(matricula || '').replace(/\D/g, '').trim();
  return `${clean}@${ALUNO_EMAIL_DOMAIN}`;
}

/**
 * Validação de conexão online obrigatória
 */
export function assertOnlineConnection() {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error(
      'Sem conexão com a internet. Esta aplicação do Corpo de Alunos não possui modo offline e exige conexão ativa com o banco de dados.'
    );
  }
}

/**
 * Validações estritas das credenciais do Corpo de Alunos:
 * - Graduação: SD, SG, TEN, CAP, MAJ, TCEL ou CEL
 * - Matrícula: Apenas números, exatamente 7 dígitos obrigatórios
 * - Senha: Apenas números, no mínimo 6 dígitos
 */
export function isValidGraduacao(graduacao) {
  return GRADUACOES_CORPO_ALUNOS.includes(String(graduacao || '').trim().toUpperCase());
}

export function isValidMatricula(matricula) {
  return /^\d{7}$/.test(String(matricula || '').trim());
}

export function isValidNumericPassword(senha) {
  return /^\d{6,}$/.test(String(senha || '').trim());
}

/**
 * Status de revisão padronizados (idênticos ao OccurrenceReviewStatus.kt do BAA_alunos).
 */
export const ReviewStatus = Object.freeze({
  NAO_REVISADO: 'Não Revisado',
  REVISADO: 'Revisado',
  INDEFERIDO: 'Indeferido'
});

export function normalizeReviewStatus(raw) {
  const cleaned = String(raw || '').trim().toLowerCase();
  if (cleaned === 'revisado' || cleaned === 'deferido' || cleaned === 'aprovado') {
    return ReviewStatus.REVISADO;
  }
  if (cleaned === 'indeferido' || cleaned === 'rejeitado' || cleaned === 'recusado') {
    return ReviewStatus.INDEFERIDO;
  }
  return ReviewStatus.NAO_REVISADO;
}

/**
 * Normaliza o número de identificação para 5 dígitos ("00001"),
 * lidando com "1", "BA_1", "00001", "BA_00001".
 */
export function normalizeNumeroIdentificacao(rawNumero, fallbackDocId = '') {
  const clean = String(rawNumero || '').trim();
  if (clean) {
    const digitsOnly = clean.replace(/^ba_/i, '').trim();
    const intVal = Number.parseInt(digitsOnly, 10);
    if (!Number.isNaN(intVal) && intVal > 0 && /^\d+$/.test(digitsOnly)) {
      return String(intVal).padStart(5, '0');
    }
    return clean;
  }
  const cleanDoc = String(fallbackDocId || '').trim();
  if (cleanDoc) {
    const digitsOnly = cleanDoc.replace(/^ba_/i, '').trim();
    const intVal = Number.parseInt(digitsOnly, 10);
    if (!Number.isNaN(intVal) && intVal > 0 && /^\d+$/.test(digitsOnly)) {
      return String(intVal).padStart(5, '0');
    }
  }
  return '';
}

/**
 * Converte data "dd/MM/yyyy" (e hora opcional "HH:mm") para timestamp numérico para ordenação.
 */
export function parseBrDateToTimestamp(dataStr, horaStr = '') {
  const cleanDate = String(dataStr || '').trim();
  const match = cleanDate.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return 0;
  const [, day, month, year] = match;
  let hours = 0;
  let minutes = 0;
  const timeMatch = String(horaStr || '').trim().match(/^(\d{1,2}):(\d{2})/);
  if (timeMatch) {
    hours = Number.parseInt(timeMatch[1], 10) || 0;
    minutes = Number.parseInt(timeMatch[2], 10) || 0;
  }
  const dt = new Date(Number(year), Number(month) - 1, Number(day), hours, minutes);
  return Number.isNaN(dt.getTime()) ? 0 : dt.getTime();
}

/**
 * Mapeia um documento do Cloud Firestore ("occurrences/{id}") para um objeto estruturado.
 */
export function mapFirestoreOccurrence(docId, data = {}) {
  const userMatricula = String(data.userMatricula || data.autorMatricula || '').trim();
  const nomeDeGuerra = String(data.nomeDeGuerra || data.autorNome || '').trim();
  const identificacaoUsuario = String(
    data.identificacaoUsuario ||
      data.autor ||
      (nomeDeGuerra && userMatricula ? `${nomeDeGuerra} (Matrícula: ${userMatricula})` : nomeDeGuerra || userMatricula)
  ).trim();

  const rawStatus = data.statusRevisao || data.status || ReviewStatus.NAO_REVISADO;
  const numeroIdentificacao = normalizeNumeroIdentificacao(data.numeroIdentificacao, docId);
  const numeroSequencial =
    Number(data.numeroSequencial) ||
    Number.parseInt(numeroIdentificacao.replace(/\D/g, ''), 10) ||
    0;

  let imagensList = [];
  const rawImgs = data.imagensOcorrencia || data.imagensBase64 || data.imagens;
  if (typeof rawImgs === 'string' && rawImgs.trim()) {
    imagensList = rawImgs
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((entry) => {
        if (entry.startsWith('data:image/')) return entry;
        if (entry.startsWith('/9j/') || entry.length > 120) {
          return `data:image/jpeg;base64,${entry}`;
        }
        return entry;
      });
  } else if (Array.isArray(rawImgs)) {
    imagensList = rawImgs
      .map((s) => String(s || '').trim())
      .filter(Boolean)
      .map((entry) => (entry.startsWith('data:image/') ? entry : `data:image/jpeg;base64,${entry}`));
  }

  let veiculosAbordados = [];
  if (typeof data.veiculosAbordadosJson === 'string' && data.veiculosAbordadosJson.trim()) {
    try {
      const parsed = JSON.parse(data.veiculosAbordadosJson);
      if (Array.isArray(parsed)) {
        veiculosAbordados = parsed;
      }
    } catch {
      veiculosAbordados = [];
    }
  }

  const createdAt =
    Number(data.createdAt) ||
    parseBrDateToTimestamp(data.dataOcorrencia, data.inicioAtendimento) ||
    Number(data.syncTimestamp) ||
    0;

  return {
    id: docId,
    remoteId: String(data.remoteId || docId),
    numeroIdentificacao: numeroIdentificacao || docId.replace(/^BA_/i, ''),
    numeroSequencial,
    statusRevisao: normalizeReviewStatus(rawStatus),
    revisadoPor: String(data.revisadoPor || ''),
    revisadoEm: Number(data.revisadoEm) || 0,
    editadoPor: String(data.editadoPor || ''),
    editadoEm: Number(data.editadoEm) || 0,
    userMatricula,
    nomeDeGuerra,
    identificacaoUsuario,
    criadoPor: String(data.criadoPor || ''),
    usuarioUid: String(data.usuarioUid || ''),
    tipoRelatorio: String(data.tipoRelatorio || 'BA'),
    unidade: String(data.unidade || 'EsFHEP – Osório'),
    formaRecebimento: String(data.formaRecebimento || ''),
    especificarFormaRecebimento: String(data.especificarFormaRecebimento || ''),
    dataOcorrencia: String(data.dataOcorrencia || ''),
    fato: String(data.fato || 'Sem natureza informada'),
    forma: String(data.forma || ''),
    informeForma: String(data.informeForma || ''),
    inicioAtendimento: String(data.inicioAtendimento || ''),
    fimAtendimento: String(data.fimAtendimento || ''),
    violenciaDomestica: Boolean(data.violenciaDomestica),
    cidade: String(data.cidade || ''),
    logradouro: String(data.logradouro || ''),
    bairro: String(data.bairro || ''),
    numero: String(data.numero || ''),
    complemento: String(data.complemento || ''),
    area: String(data.area || ''),
    tipoLocal: String(data.tipoLocal || ''),
    finalidadeLocal: String(data.finalidadeLocal || ''),
    pontoReferencia: String(data.pontoReferencia || ''),
    tipoDocumento: String(data.tipoDocumento || ''),
    documentoNumero: String(data.documentoNumero || ''),
    orgaoExpedidor: String(data.orgaoExpedidor || ''),
    uf: String(data.uf || ''),
    nomePessoa: String(data.nomePessoa || ''),
    dataNascimento: String(data.dataNascimento || ''),
    cnhCategoria: String(data.cnhCategoria || ''),
    cnhValidade: String(data.cnhValidade || ''),
    passaportePaisEmissor: String(data.passaportePaisEmissor || ''),
    passaporteValidade: String(data.passaporteValidade || ''),
    providencias: String(data.providencias || ''),
    historicoOcorrencia: String(data.historicoOcorrencia || ''),
    viaturaNumero: String(data.viaturaNumero || ''),
    viaturaModelo: String(data.viaturaModelo || ''),
    outrosAtendentes: String(data.outrosAtendentes || ''),
    imagensList,
    veiculosAbordados,
    isSent: data.isSent !== undefined ? Boolean(data.isSent) : true,
    createdAt,
    syncTimestamp: Number(data.syncTimestamp) || 0
  };
}

/**
 * Normaliza a placa do veículo (remove traços/espaços e converte para maiúsculas, ex: "IOJ1A07").
 */
export function normalizeVehiclePlate(rawPlaca) {
  return String(rawPlaca || '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '');
}

/**
 * Gera o ID de documento seguro para a coleção "veiculos/{placa}" (compatível com VeiculosRepository.kt).
 */
export function sanitizeVeiculoDocId(rawPlaca) {
  return normalizeVehiclePlate(rawPlaca).replace(/\//g, '_');
}

/**
 * Valida se todos os 7 campos obrigatórios do veículo (nome, numero, placa, marca, modelo, cor, pelotao)
 * foram devidamente preenchidos.
 */
export function validateVeiculoFields(raw = {}) {
  const nome = String(raw.nome || '').trim();
  const numero = String(raw.numero || '').trim();
  const placa = normalizeVehiclePlate(raw.placa);
  const marca = String(raw.marca || '').trim();
  const modelo = String(raw.modelo || '').trim();
  const cor = String(raw.cor || '').trim();
  const pelotao = String(raw.pelotao || '').trim();

  const missing = [];
  if (!nome) missing.push({ field: 'nome', label: 'Nome' });
  if (!numero) missing.push({ field: 'numero', label: 'Número' });
  if (!placa) missing.push({ field: 'placa', label: 'Placa' });
  if (!marca) missing.push({ field: 'marca', label: 'Marca' });
  if (!modelo) missing.push({ field: 'modelo', label: 'Modelo' });
  if (!cor) missing.push({ field: 'cor', label: 'Cor' });
  if (!pelotao) missing.push({ field: 'pelotao', label: 'Pelotão' });

  return {
    valid: missing.length === 0,
    missing,
    data: {
      nome,
      numero,
      placa,
      marca,
      modelo,
      cor,
      pelotao
    }
  };
}

/**
 * Mapeia um documento de veículo da coleção "veiculos/{placa}" no Cloud Firestore.
 */
export function mapFirestoreVeiculo(docId, data = {}) {
  const placa = String(data.placa || docId || '').trim().toUpperCase();
  return {
    id: docId,
    placa,
    nome: String(data.nome || '').trim(),
    numero: String(data.numero || '').trim(),
    marca: String(data.marca || '').trim(),
    modelo: String(data.modelo || '').trim(),
    cor: String(data.cor || '').trim(),
    pelotao: String(data.pelotao || '').trim()
  };
}

/**
 * Grava/atualiza os dados do integrante do Corpo de Alunos no Cloud Firestore
 * Não cria nem armazena campo de email no Firestore (requisito estrito).
 * Remove ativamente qualquer resíduo de email existente via deleteField().
 */
export async function persistCorpoDeAlunosAccountInFirestore({
  uid,
  matricula,
  nomeDeGuerra,
  postoGraduacao
}) {
  assertOnlineConnection();

  const now = Date.now();
  const cleanMat = String(matricula || '').replace(/\D/g, '').trim();
  const cleanNome = String(nomeDeGuerra || '').trim().toUpperCase();
  const cleanPosto = String(postoGraduacao || '').trim().toUpperCase();

  const adminPayload = {
    uid,
    matricula: cleanMat,
    nomeDeGuerra: cleanNome,
    postoGraduacao: cleanPosto,
    graduacao: cleanPosto,
    isAdmin: true,
    contaAdministrador: true,
    corpoDeAlunos: true,
    role: 'admin',
    tipoConta: 'corpo_de_alunos',
    unidade: 'EsFHEP – Osório',
    lastLoginAt: now
  };

  const adminRef = doc(db, COLLECTIONS.ADMINS, uid);
  const existingAdminSnap = await getDoc(adminRef);
  const createdAt = existingAdminSnap.exists()
    ? Number(existingAdminSnap.data()?.createdAt || now)
    : now;

  // Grava estritamente sem campo de e-mail e deleta o campo caso existisse anteriormente
  await setDoc(adminRef, { ...adminPayload, createdAt, email: deleteField() }, { merge: true });

  const userRef = doc(db, COLLECTIONS.USERS, uid);
  await setDoc(userRef, { ...adminPayload, createdAt, email: deleteField() }, { merge: true });

  if (cleanMat) {
    try {
      await setDoc(
        doc(db, COLLECTIONS.ADMINS_BY_MATRICULA, cleanMat),
        { ...adminPayload, email: deleteField() },
        { merge: true }
      );
      await setDoc(
        doc(db, COLLECTIONS.USERS_BY_MATRICULA, cleanMat),
        { ...adminPayload, email: deleteField() },
        { merge: true }
      );
    } catch {
      // Índice secundário opcional
    }
  }

  return { ...adminPayload, createdAt };
}

/**
 * Verifica online no Cloud Firestore se o usuário autenticado pertence ao Corpo de Alunos.
 * Retorna o perfil oficial de administrador sem expor ou armazenar e-mail no Firestore.
 */
export async function fetchAndVerifyCorpoDeAlunosProfile(firebaseUser, fallbackMatricula = '') {
  assertOnlineConnection();

  const uid = firebaseUser.uid;
  const userAuthEmail = firebaseUser.email || '';

  try {
    const adminSnap = await getDoc(doc(db, COLLECTIONS.ADMINS, uid));
    if (adminSnap.exists()) {
      const data = adminSnap.data() || {};
      if (data.isAdmin !== false) {
        // Se existir resíduo de e-mail no Firestore, limpa ativamente
        if (data.email !== undefined) {
          try {
            await updateDoc(doc(db, COLLECTIONS.ADMINS, uid), { email: deleteField() });
          } catch {
            // Continua
          }
        }
        return {
          uid,
          matricula: data.matricula || fallbackMatricula || userAuthEmail.split('@')[0],
          nomeDeGuerra: data.nomeDeGuerra || 'CORPO DE ALUNOS',
          postoGraduacao: data.postoGraduacao || data.graduacao || 'SD',
          isAdmin: true,
          contaAdministrador: true,
          corpoDeAlunos: true
        };
      }
    }
  } catch {
    // Continua verificação
  }

  try {
    const userSnap = await getDoc(doc(db, COLLECTIONS.USERS, uid));
    if (userSnap.exists()) {
      const data = userSnap.data() || {};
      const hasAdminField =
        data.isAdmin === true ||
        data.contaAdministrador === true ||
        data.corpoDeAlunos === true ||
        data.role === 'admin' ||
        data.tipoConta === 'administrador' ||
        data.tipoConta === 'corpo_de_alunos' ||
        userAuthEmail.endsWith('@bmmob.corpoalunos.bm.rs') ||
        userAuthEmail.endsWith('@bmmob.admin.bm.rs');

      if (hasAdminField) {
        const profile = {
          uid,
          matricula: data.matricula || fallbackMatricula || userAuthEmail.split('@')[0],
          nomeDeGuerra: data.nomeDeGuerra || 'CORPO DE ALUNOS',
          postoGraduacao: data.postoGraduacao || data.graduacao || 'SD',
          isAdmin: true,
          contaAdministrador: true,
          corpoDeAlunos: true
        };
        await persistCorpoDeAlunosAccountInFirestore(profile);
        return profile;
      }

      return null;
    }
  } catch {
    // Continua verificação
  }

  if (userAuthEmail.endsWith('@bmmob.corpoalunos.bm.rs') || userAuthEmail.endsWith('@bmmob.admin.bm.rs')) {
    const mat = fallbackMatricula || userAuthEmail.split('@')[0];
    return persistCorpoDeAlunosAccountInFirestore({
      uid,
      matricula: mat,
      nomeDeGuerra: 'CORPO DE ALUNOS',
      postoGraduacao: 'SD'
    });
  }

  return null;
}
