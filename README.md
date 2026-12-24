# BAA - Osório | Aplicação Web do Corpo de Alunos (`BAA_Admin`)

Aplicação web oficial do **Corpo de Alunos** para auditoria de **Boletins de Atendimento do Aluno (BAA - Osório)** e gerenciamento de **Veículos Adicionados**, integrada ao aplicativo Android `BMmob_alunos` (`BAA_alunos`) e operando **100% online no Firebase** (projeto `baa---alunos`, sem modo offline).

---

## 1. Arquitetura de Telas Separadas

A aplicação possui separação completa entre a tela de acesso e a área de trabalho da aplicação:

1. **Página de Login e Cadastro (`index.html` / `login.html`)**:
   - Tela limpa e focada exclusivamente na autenticação e no cadastro dos militares do Corpo de Alunos.
   - Scripts dedicados em `src/auth.js`.
   - **Redirecionamento Automático**: Logo após o login ou registro bem-sucedido (ou se já houver uma sessão ativa de administrador), o usuário é imediatamente redirecionado para a página do painel (`dashboard.html`).
2. **Página do Painel da Aplicação (`dashboard.html`)**:
   - Contém toda a interface de trabalho da aplicação (Ocorrências Cadastradas, Gerenciamento de Veículos Adicionados, modais, impressão A4).
   - Scripts dedicados em `src/app.js`.
   - **Proteção de Rota**: Se um usuário não autenticado tentar acessar diretamente `dashboard.html` ou ao clicar em **"Sair"**, o sistema redireciona imediatamente de volta para a página de login (`index.html`).

---

## 2. Principais Funcionalidades

1. **Autenticação e Registro do Corpo de Alunos no Firebase (Sem Modo Offline)**:
   - **Função de Registro no Firebase**: Formulário de cadastro que exige:
     - **Graduação**: `SD`, `SG`, `TEN`, `CAP`, `MAJ`, `TCEL` ou `CEL`.
     - **Nome de Guerra**: Nome militar (convertido automaticamente para letras maiúsculas).
     - **Matrícula**: Apenas números, com **exatamente 7 dígitos obrigatórios** (`^\d{7}$`).
     - **Senha**: Apenas números, com **mínimo de 6 dígitos** (`^\d{6,}$`).
   - **Armazenamento no Firebase**: Ao registrar ou autenticar um integrante do Corpo de Alunos, o sistema autentica a conta no **Firebase Authentication** e grava no **Cloud Firestore** nas coleções `admins/{uid}`, `admins_by_matricula/{matricula}`, `users/{uid}` e `users_by_matricula/{matricula}` estritamente com os dados solicitados (`graduacao`, `postoGraduacao`, `nomeDeGuerra`, `matricula`, `isAdmin: true`, `contaAdministrador: true`, `corpoDeAlunos: true`, `role: "admin"` e `tipoConta: "corpo_de_alunos"`). O sistema não cria nem armazena campo de `email` nos documentos do Firestore, e limpa ativamente resíduos anteriores via `deleteField()`.
2. **Página de Ocorrências Cadastradas (`occurrences`)**:
   - Lista em tempo real todos os relatórios enviados pelo aplicativo `BAA_alunos` na coleção `occurrences` do Firebase, ordenados por padrão do **mais recente ao mais antigo** (`createdAt DESC`).
   - **Pesquisa por Data ou Numeração**: Pesquisa exata ou parcial pelo número do relatório (`00001`, `1`, `BA_00001`) ou pela data (`dd/mm/aaaa`).
   - **Revisão de Relatórios (`Revisado`, `Indeferido`, `Não Revisado`)**: Permite marcar o relatório como **Revisado** ou **Indeferido** (ou manter **Não Revisado** caso nenhuma opção seja escolhida).
   - **Edição de Informações do BA com Dupla Confirmação de Senha**:
     - Disponível tanto na tabela de ocorrências (botão `✏️ Editar`) quanto no modal de detalhes (`✏️ Editar Documento`).
     - **Confirmação de Senha ao Iniciar Edição**: Exige a senha numérica do administrador antes de abrir o formulário para edição.
     - **Campos Editáveis Estritos**: Permite modificar apenas os campos de dados gerados/preenchidos pelo militar criador da ocorrência (Fato/Natureza, Forma, Detalhamento da Forma, Violência Doméstica, Datas e Horários, Forma de Recebimento, Localidade Completa, Pessoas Atendidas e Documentos, Providências Adotadas, Prefixo e Modelo de Viatura, Outros Atendentes, Histórico Completo Circunstanciado e Veículos Abordados Vinculados).
     - **Editor de Histórico com Atalhos e Preservação de Cursor**: Suporte a atalhos de teclado `Ctrl+B` (negrito) e `Ctrl+I` (itálico) com preservação exata da posição do cursor e do scroll (sem salto para a última linha).
     - **Seleção e Busca de Veículos Registrados na Edição**: Na seção de Veículos Abordados Vinculados, permite listar e pesquisar veículos cadastrados na base (por placa, modelo, marca, aluno ou pelotão) e vinculá-los automaticamente com 1 clique, sem necessidade de digitação manual, além de permitir preenchimento de cards já abertos ou inserção manual.
     - **Gerenciamento e Compactação de Imagens da Ocorrência**: Permite adicionar, visualizar e remover fotos comprobatórias do relatório. As imagens são automaticamente redimensionadas para resolução máxima de 800px, convertidas para JPEG e compactadas progressivamente em Base64 (respeitando o orçamento de ~65 KB binário por foto e teto de segurança de 500 KB por relatório), mantendo 100% de compatibilidade e interoperabilidade com o aplicativo Android `BMmob_alunos` (`OccurrenceImageUtils.kt`).
     - **Preservação de Textos Padrão e Autoria**: O número sequencial oficial (`numeroIdentificacao`), o tipo (`BA`), a unidade oficial (`EsFHEP – Osório`), a autoria militar original e os carimbos temporais permanecem estritamente preservados e fixos (exibidos em destaque informativo bloqueado).
     - **Confirmação de Senha ao Salvar no Firebase**: Ao clicar em salvar, exige novamente a senha de administrador antes de efetuar a gravação no Cloud Firestore (`occurrences/{id}`), registrando campos de auditoria (`editadoPor`, `editadoEm` e `syncTimestamp`).
   - **Exclusão com Confirmação de Senha**: Permite selecionar relatórios e exige confirmação com a senha numérica do usuário antes de excluí-los do Firestore.
3. **Página de Veículos Adicionados (`veiculos`)**:
   - **Visualizar Lista de Veículos**: Lista em tempo real todos os veículos cadastrados na coleção `veiculos` do Firebase Cloud Firestore, com busca por placa, nome, número, marca ou modelo, filtro por pelotão e ordenação.
   - **Visualizar Mais Detalhadamente**: Modal completo de detalhes do veículo (Identificação do Proprietário/Aluno e Dados Técnicos do Veículo).
   - **Adicionar Novos Veículos**: Cadastro direto na coleção `veiculos/{placa}` do Firebase com **preenchimento obrigatório de todos os 7 campos**:
     - `nome` (Nome do Proprietário / Aluno)
     - `numero` (Número do Aluno)
     - `placa` (Placa do Veículo)
     - `marca` (Marca)
     - `modelo` (Modelo)
     - `cor` (Cor)
     - `pelotao` (Pelotão)
   - **Editar Veículos**: Permite editar qualquer informação de um veículo cadastrado (inclusive atualizando o documento no Firestore caso a placa seja corrigida).
   - **Excluir Veículos**: Modal de confirmação para remoção permanente do veículo da coleção `veiculos` no Firebase.

---

## 3. Como Executar Localmente

No Windows, basta dar dois cliques em **`run_admin.bat`** ou executar no PowerShell:

```powershell
.\run_admin.ps1
```

Ou diretamente com o Node.js:

```powershell
& "C:\Program Files\nodejs\node.exe" server.mjs
```

Acesse a página de login em: **http://localhost:3000** (ou diretamente `http://localhost:3000/index.html`). Após autenticar-se, você será direcionado automaticamente para **http://localhost:3000/dashboard.html**.
