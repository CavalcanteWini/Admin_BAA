// ============================================================================
// Autenticação do Corpo de Alunos — BAA Osório (Brigada Militar RS)
// Página de Login e Registro (Direciona para dashboard.html após o login)
// ============================================================================

import {
  auth,
  doc,
  db,
  COLLECTIONS,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  updateDoc,
  deleteField,
  buildCorpoAlunosEmail,
  buildAdminLegacyEmail,
  buildAlunoEmail,
  isValidGraduacao,
  isValidMatricula,
  isValidNumericPassword,
  assertOnlineConnection,
  persistCorpoDeAlunosAccountInFirestore,
  fetchAndVerifyCorpoDeAlunosProfile
} from './firebase-config.js';

// Elementos DOM
const dom = {
  offlineBanner: document.getElementById('offline-banner'),
  tabLoginBtn: document.getElementById('tab-login-btn'),
  tabRegisterBtn: document.getElementById('tab-register-btn'),
  loginFormPanel: document.getElementById('login-form-panel'),
  registerFormPanel: document.getElementById('register-form-panel'),
  authAlert: document.getElementById('auth-alert'),

  loginForm: document.getElementById('login-form'),
  loginMatricula: document.getElementById('login-matricula'),
  loginPassword: document.getElementById('login-password'),
  toggleLoginPassword: document.getElementById('toggle-login-password'),
  loginSubmitBtn: document.getElementById('login-submit-btn'),

  registerForm: document.getElementById('register-form'),
  regPosto: document.getElementById('reg-posto'),
  regNomeGuerra: document.getElementById('reg-nome-guerra'),
  regMatricula: document.getElementById('reg-matricula'),
  regPassword: document.getElementById('reg-password'),
  toggleRegPassword: document.getElementById('toggle-reg-password'),
  registerSubmitBtn: document.getElementById('register-submit-btn')
};

let isAuthenticating = false;

function updateOnlineBannerState() {
  if (dom.offlineBanner) {
    dom.offlineBanner.hidden = navigator.onLine !== false;
  }
}

function showAuthAlert(message, type = 'error') {
  if (!message) {
    dom.authAlert.hidden = true;
    dom.authAlert.textContent = '';
    return;
  }
  dom.authAlert.className = `alert-box ${type === 'success' ? 'alert-success' : 'alert-error'}`;
  dom.authAlert.textContent = message;
  dom.authAlert.hidden = false;
}

function setupPasswordToggle(buttonEl, inputEl) {
  if (!buttonEl || !inputEl) return;
  buttonEl.addEventListener('click', () => {
    const isPassword = inputEl.type === 'password';
    inputEl.type = isPassword ? 'text' : 'password';
    buttonEl.textContent = isPassword ? 'Ocultar' : 'Mostrar';
    buttonEl.setAttribute('aria-pressed', String(isPassword));
  });
}

function enforceNumericInput(inputEl, maxLen = null) {
  if (!inputEl) return;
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

async function handleLoginSubmit(event) {
  event.preventDefault();
  showAuthAlert('');

  const matricula = dom.loginMatricula.value.replace(/\D/g, '').trim();
  const password = dom.loginPassword.value.replace(/\D/g, '').trim();

  if (!isValidMatricula(matricula)) {
    showAuthAlert('A matrícula deve conter apenas números e ter obrigatoriamente 7 dígitos.');
    dom.loginMatricula.focus();
    return;
  }

  if (!isValidNumericPassword(password)) {
    showAuthAlert('A senha deve conter apenas números e ter no mínimo 6 dígitos.');
    dom.loginPassword.focus();
    return;
  }

  try {
    assertOnlineConnection();
  } catch (err) {
    showAuthAlert(err.message);
    return;
  }

  isAuthenticating = true;
  dom.loginSubmitBtn.disabled = true;
  dom.loginSubmitBtn.textContent = 'AUTENTICANDO NO BANCO DE DADOS...';

  try {
    let userCredential = null;
    const candidateEmails = [
      buildCorpoAlunosEmail(matricula),
      buildAdminLegacyEmail(matricula),
      buildAlunoEmail(matricula)
    ];

    let lastError = null;
    for (const candidateEmail of candidateEmails) {
      try {
        userCredential = await signInWithEmailAndPassword(auth, candidateEmail, password);
        break;
      } catch (err) {
        lastError = err;
      }
    }

    if (!userCredential) {
      throw lastError || new Error('Credenciais inválidas.');
    }

    const adminProfile = await fetchAndVerifyCorpoDeAlunosProfile(userCredential.user, matricula);
    if (!adminProfile) {
      showAuthAlert(
        'Acesso negado: esta matrícula não possui conta de administrador do Corpo de Alunos. Utilize a aba "Registro — Novo Cadastro".'
      );
      return;
    }

    try {
      await updateDoc(doc(db, COLLECTIONS.ADMINS, adminProfile.uid), {
        lastLoginAt: Date.now(),
        email: deleteField()
      });
      await updateDoc(doc(db, COLLECTIONS.USERS, adminProfile.uid), {
        lastLoginAt: Date.now(),
        email: deleteField()
      });
    } catch {
      // Metadado complementar
    }

    // Redireciona o usuário para o painel principal da aplicação
    window.location.replace('dashboard.html');
  } catch (err) {
    const code = String(err?.code || '');
    if (
      code.includes('invalid-credential') ||
      code.includes('wrong-password') ||
      code.includes('user-not-found') ||
      code.includes('invalid-email')
    ) {
      showAuthAlert('Matrícula ou senha incorretos. Verifique os 7 números da matrícula e sua senha.');
    } else if (code.includes('network-request-failed')) {
      showAuthAlert('Sem conexão com a internet. A aplicação opera exclusivamente online.');
    } else {
      showAuthAlert(`Erro ao autenticar: ${err?.message || 'Tente novamente.'}`);
    }
  } finally {
    isAuthenticating = false;
    dom.loginSubmitBtn.disabled = false;
    dom.loginSubmitBtn.textContent = 'ENTRAR NO CORPO DE ALUNOS';
  }
}

async function handleRegisterSubmit(event) {
  event.preventDefault();
  showAuthAlert('');

  const postoGraduacao = dom.regPosto.value.trim().toUpperCase();
  const nomeDeGuerra = dom.regNomeGuerra.value.trim().toUpperCase();
  const matricula = dom.regMatricula.value.replace(/\D/g, '').trim();
  const password = dom.regPassword.value.replace(/\D/g, '').trim();

  if (!isValidGraduacao(postoGraduacao)) {
    showAuthAlert('Selecione uma graduação válida: SD, SG, TEN, CAP, MAJ, TCEL ou CEL.');
    dom.regPosto.focus();
    return;
  }

  if (!nomeDeGuerra) {
    showAuthAlert('Informe o Nome de Guerra.');
    dom.regNomeGuerra.focus();
    return;
  }

  if (!isValidMatricula(matricula)) {
    showAuthAlert('A matrícula deve conter apenas números e possuir obrigatoriamente 7 dígitos.');
    dom.regMatricula.focus();
    return;
  }

  if (!isValidNumericPassword(password)) {
    showAuthAlert('A senha deve conter apenas números e possuir no mínimo 6 dígitos.');
    dom.regPassword.focus();
    return;
  }

  try {
    assertOnlineConnection();
  } catch (err) {
    showAuthAlert(err.message);
    return;
  }

  isAuthenticating = true;
  dom.registerSubmitBtn.disabled = true;
  dom.registerSubmitBtn.textContent = 'REGISTRANDO NO BANCO DE DADOS...';

  const corpoAlunosEmail = buildCorpoAlunosEmail(matricula);

  try {
    let userCredential = null;
    try {
      userCredential = await createUserWithEmailAndPassword(auth, corpoAlunosEmail, password);
    } catch (createErr) {
      const errCode = String(createErr?.code || '');
      if (errCode.includes('email-already-in-use')) {
        userCredential = await signInWithEmailAndPassword(auth, corpoAlunosEmail, password);
      } else {
        throw createErr;
      }
    }

    await persistCorpoDeAlunosAccountInFirestore({
      uid: userCredential.user.uid,
      matricula,
      nomeDeGuerra,
      postoGraduacao
    });

    // Redireciona para o painel principal da aplicação
    window.location.replace('dashboard.html');
  } catch (err) {
    const code = String(err?.code || '');
    if (code.includes('email-already-in-use') || code.includes('invalid-credential')) {
      showAuthAlert('Esta matrícula de 7 dígitos já está cadastrada.');
    } else if (code.includes('weak-password')) {
      showAuthAlert('A senha numérica deve conter no mínimo 6 dígitos.');
    } else if (code.includes('network-request-failed')) {
      showAuthAlert('Sem conexão com a internet. O cadastro exige comunicação online.');
    } else {
      showAuthAlert(`Erro ao registrar: ${err?.message || 'Tente novamente.'}`);
    }
  } finally {
    isAuthenticating = false;
    dom.registerSubmitBtn.disabled = false;
    dom.registerSubmitBtn.textContent = 'REGISTRAR CONTA NO BANCO DE DADOS';
  }
}

function setupEventListeners() {
  window.addEventListener('online', updateOnlineBannerState);
  window.addEventListener('offline', updateOnlineBannerState);
  updateOnlineBannerState();

  // Alternância de abas Login / Registro
  dom.tabLoginBtn.addEventListener('click', () => {
    dom.tabLoginBtn.classList.add('active');
    dom.tabLoginBtn.setAttribute('aria-selected', 'true');
    dom.tabRegisterBtn.classList.remove('active');
    dom.tabRegisterBtn.setAttribute('aria-selected', 'false');
    dom.loginFormPanel.hidden = false;
    dom.registerFormPanel.hidden = true;
    showAuthAlert('');
  });

  dom.tabRegisterBtn.addEventListener('click', () => {
    dom.tabRegisterBtn.classList.add('active');
    dom.tabRegisterBtn.setAttribute('aria-selected', 'true');
    dom.tabLoginBtn.classList.remove('active');
    dom.tabLoginBtn.setAttribute('aria-selected', 'false');
    dom.registerFormPanel.hidden = false;
    dom.loginFormPanel.hidden = true;
    showAuthAlert('');
  });

  setupPasswordToggle(dom.toggleLoginPassword, dom.loginPassword);
  setupPasswordToggle(dom.toggleRegPassword, dom.regPassword);

  enforceNumericInput(dom.loginMatricula, 7);
  enforceNumericInput(dom.regMatricula, 7);
  enforceNumericInput(dom.loginPassword);
  enforceNumericInput(dom.regPassword);

  dom.regNomeGuerra.addEventListener('input', () => {
    dom.regNomeGuerra.value = dom.regNomeGuerra.value.toUpperCase();
  });

  dom.loginForm.addEventListener('submit', handleLoginSubmit);
  dom.registerForm.addEventListener('submit', handleRegisterSubmit);

  // Se já estiver logado, redireciona diretamente para dashboard.html
  onAuthStateChanged(auth, async (user) => {
    if (isAuthenticating) return;
    if (user && navigator.onLine !== false) {
      try {
        const adminProfile = await fetchAndVerifyCorpoDeAlunosProfile(user);
        if (adminProfile) {
          window.location.replace('dashboard.html');
        }
      } catch {
        // Mantém na tela de login se houver erro
      }
    }
  });
}

setupEventListeners();

