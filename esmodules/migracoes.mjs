/**
 * LIGEIA — MIGRAÇÕES DO MUNDO (Livro do Jogador)
 * ===========================================================================
 * Ao abrir o mundo, o Mestre ativo acerta os itens que vieram deste módulo —
 * do compêndio, da Criação de Magias ou do Encantamento de Itens — e ficaram
 * como uma versão anterior os deixou. Item que já está em dia não muda, e
 * item que não é do módulo nunca é tocado.
 *
 *   0.9.1 — CD FIXA OU DEFESA. Uma ação contra dificuldade fixa não rola
 *           também a defesa do alvo: o sistema rola a defesa sempre que
 *           `canRoll` está ligado e, com a CD marcada junto, exigia as duas
 *           (o Curar contra CD 10 E a Esquiva de quem recebe a cura). Fica a
 *           CD — o sistema rola quando há CD, mesmo sem `canRoll`.
 *
 *  0.10.0 — AS DUAS LISTAS E O XP DE RAÇA (sistema build 36). A vocação que
 *           veio de uma versão anterior tinha as duas tabelas do livro numa
 *           lista só: o que é de progressão sai da lista inicial e vai para
 *           a Lista de Progressão (que custa o dobro quando paga com o XP de
 *           criação). O Humano e o Meio-elfo recebem o XP de raça (20 e 10),
 *           e raças, heranças e vocações, o Idioma Adicional que o livro põe
 *           na lista e faltava. O que o Mestre acrescentou à mão numa lista
 *           fica. Uma vez só por item — marcado em flags, para que nada
 *           tirado de propósito depois volte na abertura seguinte. (As
 *           complicações o próprio sistema converte para o XP único.)
 *
 *  0.12.0 — AS HABILIDADES DE SUBGRUPO (sistema build 38). O Primeiro, o
 *           Segundo e o Terceiro Aspecto, a Escola Arcana e a Presa de Caça
 *           dos humanoides viraram uma habilidade por opção ("Segundo Aspecto
 *           [Fogo]", "Escola Arcana [ignis]", "Presa de Caça [Humanoides —
 *           Elfos]"). As vocações e carreiras do mundo recebem nas listas as
 *           opções novas que o compêndio põe nelas — sem isso, a opção sairia
 *           pelo dobro, como fora da lista. Nada é tirado (a habilidade
 *           genérica de antes continua valendo onde está), e a chave que a
 *           vocação já tem fica: a escolha é feita arrastando a opção para a
 *           ficha (ver chaves.mjs). Uma vez só por item.
 *
 *  0.11.0 — O PREÇO EM MOEDAS (sistema build 37). O equipamento passou a ter
 *           um custo nas quatro peças — o que a ficha cobra ao arrastá-lo — e
 *           o preço em texto livre virou "preço antigo". Os equipamentos do
 *           módulo que ainda não têm custo (os do compêndio, os itens mágicos,
 *           os encantados) recebem o do texto ("24 Vo" → 24 PO; "3 Vn" → 15 PC)
 *           e o texto sai. As heranças do módulo recebem o custo em XP de
 *           criação que o compêndio dá (20 ou 30), uma vez só por item.
 *
 *  0.21.0 — O EFEITO COLATERAL À ESPREITA (sistema de 07/12, 12:40). As
 *           complicações "Efeito Colateral [palavra]" das fichas recebem as
 *           ações do compêndio, com o gatilho por rolagem: o efeito dispara
 *           sozinho quando a Conjuração de uma magia com a palavra sai 12 ou
 *           menos. Uma vez só por item — quem desligar o gatilho depois não o
 *           vê voltar.
 *
 *  0.24.0 — OS SONS DAS ANIMAÇÕES (sistema de 14/12). As animações automáticas
 *           que os itens das fichas trouxeram de uma versão anterior ganham o
 *           som do PSFX que combina com elas (sons.mjs) — a animação fica a
 *           mesma; as que você puxou ou configurou à mão não são tocadas. Uma
 *           vez só por item.
 *
 *  0.25.0 — AÇÕES EXTRAS E TURNOS (sistema de 14/12, 12:00). O que vale "neste
 *           turno" passa a durar 1 TURNO (acaba quando a vez passa), não 1
 *           rodada: o Mirando, o Atirador, o Desengajar, a Investida feroz,
 *           o Guia Divino, as Manobras com armas, a Caçada de Sangue, o
 *           Sentido Divino (Destruição), o Voando das Asas e o bônus do
 *           Replicar e do Simular. As ações a mais do próprio turno (o Impulso
 *           de Combate, o Veloz, o Movimento Rápido) também — a reação a mais
 *           continua a rodada; a Aceleração vira +1 padrão, +1 movimento e +1
 *           rápida neste turno e +1 reação nesta rodada. O Inspirado dura 2
 *           rodadas (com 1, acabava no começo do turno do aliado). O Replicar
 *           devolve a ação padrão que a criatura gastou (Recuperação de
 *           recurso). Só o que veio do módulo e está como a versão anterior
 *           deixou — o que você mudou à mão (outra duração) fica.
 *
 *  0.26.0 — TODA MAGIA ROLA (Sessão 11). A ação que conjura uma magia e não
 *           rola nada — nem contra a defesa dos alvos, nem a CD do texto —
 *           passa a rolar a Conjuração contra 10. O que a magia dispara
 *           sozinha (↳, em cadeia, antes) não rola de novo. Uma vez só por
 *           magia.
 *
 *  0.27.0 — OS PV E PM DAS CARREIRAS (sistema de 16/12). A carreira concede
 *           PV e PM como a vocação: os Bônus de PV/PM do compêndio vão para
 *           os campos da carreira, e o traço "Característica do <carreira>",
 *           que levava o bônus até aqui, sai da lista dos concedidos e — na
 *           ficha que tem a carreira — da ficha (senão o bônus contaria duas
 *           vezes). O campo que alguém já preencheu fica, e o traço numa
 *           ficha sem a carreira também. Uma vez só por carreira.
 *
 *  0.28.0 — BARREIRAS E EMPURRAR PARA FORA (sistema de 20/12). A Barreira
 *           Arcana das fichas (a do compêndio e as criadas na oficina) vira a
 *           nova: a área "no seu espaço" vira a aura que acompanha você, os
 *           inimigos rolam ao entrar e no começo do turno, quem falha é
 *           empurrado para fora, e ela ergue em cadeia a barreira que protege
 *           você e os aliados (quem ataca de fora precisa superar a sua
 *           Conjuração). As metamagias "em você" passam a valer também nos
 *           aliados dentro da barreira. O Empurrão Cinético troca o empurrão
 *           de 2m pelo empurrar para fora da emanação (com a Dimensional, até
 *           o dobro da distância da borda). A animação que você puxou fica.
 *           Uma vez só por magia.
 *
 * Este arquivo não depende do Foundry nas funções exportadas (testes em Node).
 */

import { custoDoTexto, emCobre } from "./moedas.mjs";
import { somarSonsAutomaticos, animarMagia, animacaoAutomatica } from "./animacoes.mjs";
import { conjuracaoContra10 } from "./classes.mjs";
import { acoesDisparadas, lerRef, refAcao } from "./referencias.mjs";
import { espelharCasca, margemDoEmpurrao, MODOS_DE_AREA, ehPrincipal } from "./barreiras.mjs";

const MODULE_ID = "ligeia-livro-do-jogador";
const ORIGEM = `Compendium.${MODULE_ID}.`;
export const VERSAO_LISTAS = "0.10.0";
export const VERSAO_SUBGRUPOS = "0.12.0";
export const VERSAO_COLATERAL = "0.21.0";
export const VERSAO_SONS = "0.24.0";
export const VERSAO_TURNOS = "0.25.0";
export const VERSAO_CONJURACAO = "0.26.0";
export const VERSAO_RECURSOS_CARREIRA = "0.27.0";
export const VERSAO_AREAS = "0.28.0";

/* ------------------------------------------------------------------ */
/*  0.25.0: ações extras e turnos                                      */
/* ------------------------------------------------------------------ */

/** Os efeitos (pelo rótulo) que valem neste turno: de 1 rodada para 1 turno. */
const PARA_UM_TURNO = [
  /^Mirando \(\+\d+ no próximo ataque à distância\)$/,
  /^Atirador: sem reações de ataque à distância neste turno$/,
  /^Atirador \(A\): \+1 dado à distância$/,
  /^Desengajando: sem reações de ataque neste movimento$/,
  /^Investida feroz( \(A\))?: /,
  /^Guia Divino( \(A\))?: .*re-rolagem$/,
  /^Caçada de Sangue \(1D no ataque\)$/,
  /^Sentido Divino \(Destruição\): /,
  /^Voando \(correr sem a ação padrão\)$/,
  /na ação repetida \(Replicar\)$/,
  /na ação copiada \(Simular\)$/,
];
const ROTULO_ACAO_EXTRA = { standard: "ação padrão", movement: "ação de movimento", simple: "ação rápida", reaction: "reação" };
const umaRodada = (e) => (e?.durationMode ?? "rounds") === "rounds" && String(e?.durationRounds ?? "1").trim() === "1";

/**
 * As ações de um item, acertadas para a 0.25.0 (cópia). `mudou` diz se algo
 * mudou. Exportada para os testes.
 */
export function turnosNasAcoes(acoes) {
  let mudou = false;
  const out = [];
  for (const a0 of acoes ?? []) {
    const a = JSON.parse(JSON.stringify(a0));
    const manobra = /^Manobra: /.test(a.label ?? "");
    const efeitos = [];
    for (const e of a.appliesEffects ?? []) {
      const r = String(e.label ?? "");
      if (umaRodada(e) && (manobra || PARA_UM_TURNO.some((re) => re.test(r)))) {
        efeitos.push({ ...e, durationMode: "turns", durationRounds: "1" }); mudou = true; continue;
      }
      const impulso = r.match(/^(Impulso de Combate: \+1 ação padrão — \d+º ataque extra) \(nesta rodada\)$/);
      if (impulso && umaRodada(e)) {
        efeitos.push({ ...e, label: `${impulso[1]} (neste turno)`, durationMode: "turns", durationRounds: "1" }); mudou = true; continue;
      }
      if (/^Inspirado: /.test(r) && umaRodada(e)) {
        efeitos.push({ ...e, durationRounds: "2" }); mudou = true; continue;
      }
      // As do Encantamento: a ação a mais do próprio turno dura o turno.
      const extra = e.fxType === "action" && r.match(/^(.+): \+1 (ação padrão|ação de movimento|ação rápida) nesta rodada$/);
      if (extra && umaRodada(e)) {
        efeitos.push({ ...e, label: `${extra[1]}: +1 ${extra[2]} neste turno`, durationMode: "turns", durationRounds: "1" }); mudou = true; continue;
      }
      // A Aceleração (um turno a mais): as três do turno e a reação da rodada.
      const turno = e.fxType === "action" && e.fxTarget === "acao:turno" && r.match(/^(.+): \+1 turno \(\+1 de cada ação\) nesta rodada$/);
      if (turno && umaRodada(e)) {
        for (const t of ["standard", "movement", "simple"]) {
          efeitos.push({ ...e, label: `${turno[1]}: +1 ${ROTULO_ACAO_EXTRA[t]} neste turno`, fxTarget: `acao:${t}`, durationMode: "turns", durationRounds: "1" });
        }
        efeitos.push({ ...e, label: `${turno[1]}: +1 reação nesta rodada`, fxTarget: "acao:reaction", durationMode: "rounds", durationRounds: "1" });
        mudou = true; continue;
      }
      efeitos.push(e);
    }
    if (a.appliesEffects) a.appliesEffects = efeitos;
    if (/^Impulso de Combate \(1 PH\) — ataques extras nesta rodada/.test(a.label ?? "")) {
      a.label = a.label.replace("ataques extras nesta rodada", "ataques extras neste turno"); mudou = true;
    }
    // O Replicar devolve a ação padrão que a criatura gastou.
    if (/a criatura repete a ação que engatilhou a magia/.test(a.label ?? "") && !(a.appliesEffects ?? []).some((e) => e.fxType === "restore")) {
      a.label = a.label.replace("a criatura repete a ação que engatilhou a magia", "a criatura repete a ação: a ação padrão que ela gastou volta");
      a.appliesEffects = [...(a.appliesEffects ?? []), {
        label: "Replicar: a ação padrão volta (a criatura repete a ação)", fxType: "restore", fxTarget: "standard", fxValue: "1",
        fxAll: false, durationMode: "turns", durationRounds: "1", resist: false, resistAttr: "vigor", resistVsCast: true,
        resistDc: "0", resistReroll: false, tickAmount: "0", tickType: "", tickResource: "hp", tickHealAmount: "0",
        tickHealResource: "hp", fxFile: "", fxScale: "1", fxAaConfig: null, fxAaName: "", fxAaPersist: true, fxEnchant: false,
        grantTempHp: "0", fxSustain: "none", fxPolarity: "positive", fxNature: "magical",
      }];
      mudou = true;
    }
    out.push(a);
  }
  return { acoes: out, mudou };
}

/**
 * 0.25.0: as durações de turno e as ações extras (uma vez por item). Vale
 * nas ações do item e nas das habilidades-chave de uma vocação.
 * @returns {object|null} a atualização (as ações e a marca), ou null
 */
export function acertarTurnos(dados) {
  if (dados?.flags?.[MODULE_ID]?.turnos) return null;
  const sys = dados?.system;
  if (!sys) return null;
  const upd = {};
  if (Array.isArray(sys.actions)) {
    const r = turnosNasAcoes(sys.actions);
    if (r.mudou) upd["system.actions"] = r.acoes;
  }
  if (Array.isArray(sys.keySkills)) {
    let algum = false;
    const chaves = sys.keySkills.map((k) => {
      const r = turnosNasAcoes(k?.system?.actions);
      if (!r.mudou) return k;
      algum = true;
      return { ...k, system: { ...k.system, actions: r.acoes } };
    });
    if (algum) upd["system.keySkills"] = chaves;
  }
  if (!Object.keys(upd).length) return null;
  upd[`flags.${MODULE_ID}.turnos`] = VERSAO_TURNOS;
  return upd;
}

/** O traço que levava o bônus de PV/PM da carreira até a 0.26.0. */
export const tracoDaCarreira = (nome) => `Característica do ${nome}`;

/**
 * 0.27.0: a carreira concede PV e PM como a vocação (sistema de 16/12) — os
 * Bônus de PV/PM do compêndio vão para os campos dela, e o traço
 * "Característica do <carreira>", que levava o bônus até a 0.26.0, sai da
 * lista dos concedidos. O campo que alguém já preencheu fica. Uma vez só
 * por carreira.
 * @param {object} dados  item.toObject()
 * @param {object} [comp] o system da carreira de mesmo nome no compêndio
 * @returns {object|null} a atualização, ou null
 */
export function acertarRecursosDaCarreira(dados, comp) {
  if (dados?.type !== "carreira" || !comp || dados?.flags?.[MODULE_ID]?.recursos) return null;
  const s = dados.system ?? {};
  const vazio = (v) => ["", "0"].includes(String(v ?? "").trim());
  const upd = {};
  for (const campo of ["hpBonus", "mpBonus"]) {
    const doCompendio = String(comp[campo] ?? "0").trim();
    if (!vazio(doCompendio) && vazio(s[campo])) upd[`system.${campo}`] = doCompendio;
  }
  const traco = tracoDaCarreira(dados.name);
  const concedidos = Array.isArray(s.grantedTraits) ? s.grantedTraits : [];
  if (concedidos.some((t) => t?.name === traco)) {
    upd["system.grantedTraits"] = concedidos.filter((t) => t?.name !== traco);
  }
  if (!Object.keys(upd).length) return null;
  upd[`flags.${MODULE_ID}.recursos`] = VERSAO_RECURSOS_CARREIRA;
  return upd;
}

/**
 * 0.26.0: toda magia se conjura com uma rolagem (Sessão 11: "rolar
 * Conjuração contra um alvo 10 ou oposta a uma rolagem específica dos
 * alvos"). A ação que conjura e não rola nada — nem contra a defesa dos
 * alvos, nem a CD do texto — passa a rolar a Conjuração contra 10, uma vez
 * por magia (a do compêndio, a criada na oficina, a vinculada a um item). O
 * que a magia dispara sozinha (↳, em cadeia, antes) não rola de novo.
 * @returns {object|null} a atualização (as ações e a marca), ou null
 */
export function acertarConjuracao(dados) {
  if (dados?.type !== "magia" || dados?.flags?.[MODULE_ID]?.conjuracao) return null;
  const acoes = dados?.system?.actions;
  if (!Array.isArray(acoes) || !acoes.length) return null;
  const copia = JSON.parse(JSON.stringify(acoes));
  const internas = acoesDisparadas({ system: { actions: copia } }, { id: dados._id, nome: dados.name });
  if (!conjuracaoContra10(copia, internas)) return null;
  return { "system.actions": copia, [`flags.${MODULE_ID}.conjuracao`]: VERSAO_CONJURACAO };
}

/* ------------------------------------------------------------------ */
/*  0.28.0: a Barreira Arcana e o Empurrão Cinético (sistema de 20/12)  */
/* ------------------------------------------------------------------ */

/** As magias que a 0.28.0 refaz, pelo nome no compêndio. */
export const MAGIAS_DAS_AREAS = ["Barreira Arcana", "Empurrão Cinético"];

/** A magia de base: a da receita (criada na oficina) ou a própria. */
export const baseDaMagia = (dados) => String(dados?.flags?.[MODULE_ID]?.receita?.base ?? dados?.name ?? "");

const clonar = (x) => JSON.parse(JSON.stringify(x));
const limparNome = (n) => String(n ?? "").replace(/\|/g, "/");
const doItem = (r, quem) => r?.tipo === "action" && (r.id === quem.id || r.nome === limparNome(quem.nome));

/** O parêntese antigo do rótulo da Barreira Arcana (o do compêndio e o da peculiaridade Alcance (Aura)). */
const ROTULO_ANTIGO_DA_BARREIRA = /\(Conjuração vs Mente — (?:emanação: ponha a área no seu espaço|aura: acompanha você)\)/;

/**
 * A Barreira Arcana de antes — a área "no seu espaço", a rolagem só no começo
 * do turno, nada acontecendo a quem falha — vira a de 20/12, a do compêndio:
 * aura que acompanha você (a área posta longe por uma metamagia fica onde
 * está), os inimigos rolam ao entrar e no começo do turno, quem falha é
 * empurrado para fora, e depois dela vem a casca — a barreira que protege
 * você e os aliados, do mesmo tamanho, que o módulo ergue junto com a área
 * (barreiras.mjs). As metamagias "em você" passam a ir nos aliados dentro da
 * barreira (o livro): em cadeia da casca, que roda uma vez. Mutação in-place.
 * @returns {boolean} mudou?
 */
function refazerBarreira(acoes, modelo, quem) {
  const mPrincipal = modelo.find((a) => a?.persistArea && a.canRoll && !a.isBarrier);
  const mCasca = modelo.find((a) => a?.isBarrier && a.persistArea && !a.canRoll);
  const mEfeito = mPrincipal?.appliesEffects?.find((e) => e?.fxType === "pushOut");
  if (!mPrincipal || !mCasca || !mEfeito || acoes.some((a) => a?.isBarrier)) return false;
  const p = acoes.findIndex((a) => a?.persistArea && a.canRoll && a.areaFilter === "enemies"
    && String(a.label ?? "").startsWith("Barreira Arcana") && MODOS_DE_AREA.includes(a.targetMode));
  if (p < 0) return false;
  const principal = acoes[p];
  // A área no seu espaço vira a aura que acompanha você.
  if (principal.targetMode === "area" && String(principal.range ?? "").trim() === "1") {
    principal.targetMode = "aura";
    principal.range = mPrincipal.range ?? "0";
  }
  const novo = principal.targetMode === "aura" && String(principal.area ?? "").trim() === String(mPrincipal.area ?? "").trim()
    ? mPrincipal.label.slice(mPrincipal.label.indexOf("("))
    : `(${principal.targetMode === "aura" ? "aura em volta de você — " : ""}Conjuração vs Mente dos inimigos: quem falha é empurrado para fora)`;
  principal.label = String(principal.label).replace(ROTULO_ANTIGO_DA_BARREIRA, novo);
  // Quem tenta entrar também rola (o livro).
  if (principal.persistTrigger === "turn") principal.persistTrigger = mPrincipal.persistTrigger ?? "both";
  if (!(principal.appliesEffects ?? []).some((e) => e?.fxType === "pushOut")) {
    principal.appliesEffects = [...(principal.appliesEffects ?? []), clonar(mEfeito)];
  }
  // A casca, com a área da principal, logo depois dela (é a principal que
  // vem antes que a ergue, barreiras.mjs): as referências às ações de depois
  // andam uma casa.
  const casca = espelharCasca(principal, clonar(mCasca));
  casca.chainActions = [];
  casca.preActivations = [];
  for (const a of acoes) {
    for (const elo of [...(a?.chainActions ?? []), ...(a?.preActivations ?? [])]) {
      const r = lerRef(elo?.ref);
      if (doItem(r, quem) && r.indice > p) elo.ref = refAcao(quem.id, r.indice + 1, quem.nome);
    }
  }
  acoes.splice(p + 1, 0, casca);
  // "Metamagias que afetarem você também afetam seus aliados dentro da
  // barreira": o que ia em você sai da principal e vai em quem a casca protege.
  const ficam = [];
  for (const elo of principal.chainActions ?? []) {
    const r = lerRef(elo?.ref);
    const alvo = doItem(r, quem) ? acoes[r.indice] : null;
    if (alvo && alvo !== casca && alvo.targetMode === "self" && / \(você\): /.test(alvo.label ?? "")) {
      alvo.targetMode = "target";
      alvo.includeSelf = true;
      alvo.label = alvo.label.replace(" (você): ", " (você e os aliados na barreira): ");
      casca.chainActions.push({ ref: refAcao(quem.id, r.indice, quem.nome), when: "always", targets: "same", enabled: elo.enabled !== false });
    } else ficam.push(elo);
  }
  principal.chainActions = ficam;
  return true;
}

/** "o dobro", "o triplo", "4×". */
const vezesDaBorda = (n) => (n === 2 ? "o dobro" : n === 3 ? "o triplo" : `${n}×`);

/**
 * O Empurrão Cinético de antes (empurrava 2m — a Dimensional dobrava) passa a
 * empurrar para FORA da emanação, como o do compêndio: encostados na borda;
 * com a Dimensional, até o dobro (o triplo...) da distância da borda. Só a
 * ação que ainda põe a emanação (a "viram alvo" fica como está). In-place.
 * @returns {boolean} mudou?
 */
function refazerEmpurrao(acoes, modelo) {
  const mEfeito = modelo.flatMap((a) => a?.appliesEffects ?? []).find((e) => e?.fxType === "pushOut");
  if (!mEfeito) return false;
  let mudou = false;
  for (const a of acoes) {
    if (!a || !String(a.label ?? "").startsWith("Empurrão Cinético") || !MODOS_DE_AREA.includes(a.targetMode)) continue;
    const mv = a.movement;
    if (!mv?.enabled || mv.kind !== "push" || mv.who !== "targets") continue;
    if ((a.appliesEffects ?? []).some((e) => e?.fxType === "pushOut")) continue;
    // A distância de antes: 2m, e cada Dimensional somava mais 2 (4m, 6m...).
    const n = Math.max(0, Math.round((Number(mv.distance) || 2) / 2) - 1);
    const efeito = clonar(mEfeito);
    efeito.fxValue = margemDoEmpurrao(a.area, mEfeito.fxValue ?? "0", n);
    a.appliesEffects = [...(a.appliesEffects ?? []), efeito];
    a.movement = { ...mv, enabled: false, distance: "0" };
    a.label = String(a.label).replace("— empurra)", "— empurra para fora da emanação)")
      .replace(/(— |; )empurra até [^;]+/, (_, sep) => `${sep}empurra para fora até ${vezesDaBorda(n + 1)} da distância da borda`);
    mudou = true;
  }
  return mudou;
}

/**
 * 0.28.0: a Barreira Arcana e o Empurrão Cinético das fichas (o do compêndio
 * e os criados na oficina) com as mecânicas novas do sistema de 20/12 — a
 * barreira e o empurrar para fora da área. A animação automática da Barreira
 * acompanha (a que você puxou fica). Uma vez só por magia.
 * @param {object} dados  item.toObject()
 * @param {object} [comp] o system da magia de base no compêndio (a nova)
 * @returns {object|null} a atualização (as ações e a marca), ou null
 */
export function acertarAreas(dados, comp) {
  if (dados?.type !== "magia" || dados?.flags?.[MODULE_ID]?.areas) return null;
  const base = baseDaMagia(dados);
  if (!MAGIAS_DAS_AREAS.includes(base) || !Array.isArray(comp?.actions)) return null;
  const acoes = dados?.system?.actions;
  if (!Array.isArray(acoes) || !acoes.length) return null;
  const copia = clonar(acoes);
  const quem = { id: dados._id ?? "", nome: dados.name ?? "" };
  // A animação de antes de cada ação (a casca nova não estava lá).
  const eraAutomatica = new Map(copia.map((a) => [a, animacaoAutomatica(a?.aaConfig)]));
  const mudou = base === "Barreira Arcana" ? refazerBarreira(copia, comp.actions, quem) : refazerEmpurrao(copia, comp.actions);
  if (!mudou) return null;
  // A animação automática da ação que ergue a barreira passa a ser a nova
  // (o pulso que repele; a cúpula é a de barreiras.mjs). As outras ficam (as
  // das metamagias vieram da oficina, com a palavra de cada uma).
  const automaticas = copia.map((a) => base === "Barreira Arcana" && ehPrincipal(a)
    && String(a?.label ?? "").startsWith("Barreira Arcana") && !!eraAutomatica.get(a));
  if (automaticas.some(Boolean)) {
    const animada = clonar({ ...dados, system: { ...dados.system, actions: copia } });
    animarMagia(animada);
    copia.forEach((a, i) => {
      if (!automaticas[i]) return;
      for (const campo of ["aaConfig", "aaName", "aaEnabled"]) a[campo] = animada.system.actions[i][campo];
    });
  }
  return { "system.actions": copia, [`flags.${MODULE_ID}.areas`]: VERSAO_AREAS };
}

/**
 * 0.24.0: o som nas animações automáticas que ainda não têm (uma vez por item).
 * @returns {object|null} a atualização (as ações e a marca), ou null
 */
export function somarSons(dados) {
  if (dados?.flags?.[MODULE_ID]?.sons || !Array.isArray(dados?.system?.actions)) return null;
  const copia = JSON.parse(JSON.stringify({ name: dados.name, type: dados.type, flags: dados.flags ?? {}, system: dados.system }));
  if (!somarSonsAutomaticos(copia)) return null;
  return { "system.actions": copia.system.actions, [`flags.${MODULE_ID}.sons`]: VERSAO_SONS };
}
/** As definições cujas listas o compêndio refaz na 0.10.0. */
const DEFINICOES = ["vocacao", "raca", "heranca"];
/** As que recebem as opções de subgrupo na 0.12.0 (e de onde o compêndio é lido). */
const DEFINICOES_SUBGRUPOS = ["vocacao", "carreira"];
const LIDAS_DO_COMPENDIO = [...new Set([...DEFINICOES, ...DEFINICOES_SUBGRUPOS, "complicacao"])];
/** As famílias que viraram uma habilidade por opção na 0.12.0. */
const FAMILIA_NOVA = /^((primeiro|segundo|terceiro) aspecto|escola arcana|presa de caca) \[/;
/** A frase das vocações antigas e a que a substitui. */
const FRASE_LISTA_UNICA = "A lista inclui as habilidades iniciais e as de progressão.";
const FRASE_DUAS_LISTAS = "Duas listas, como no livro: as Habilidades Iniciais, compradas na criação ou "
  + "depois pelo custo normal, e a Lista de Progressão, que dá acesso como a outra mas custa o dobro "
  + "quando paga com o XP de criação de personagem (com XP de progresso, o custo normal).";

/**
 * O item veio deste módulo? Pela origem no compêndio (o Foundry guarda de
 * onde o item foi arrastado), pela marca do módulo (magias criadas, itens
 * encantados) ou pelo nome e tipo de um item do compêndio (`nomes`, como
 * "magia|Curar" — o que o sistema cria a partir dos traços embutidos).
 */
export function doModulo(item, nomes = null) {
  const fonte = item?._stats?.compendiumSource ?? item?.flags?.core?.sourceId ?? "";
  if (String(fonte).startsWith(ORIGEM)) return true;
  if (item?.flags?.[MODULE_ID]) return true;
  return !!nomes?.has?.(`${item?.type}|${item?.name}`);
}

/**
 * A atualização que tira a defesa das ações contra CD fixa (ou null, se não
 * há o que mudar).
 * @param {object} dados  item.toObject()
 */
export function corrigirRolagemDupla(dados) {
  const acoes = dados?.system?.actions;
  // O ataque que também precisa da CD (com dano: a Criar e arremessar) fica.
  const dupla = (a) => a?.vsDifficulty && a?.canRoll && !String(a?.damage ?? "").trim();
  if (!Array.isArray(acoes) || !acoes.some(dupla)) return null;
  return { "system.actions": acoes.map((a) => (dupla(a) ? { ...a, canRoll: false } : a)) };
}

/** A complicação Efeito Colateral [palavra]? */
export const ehColateral = (dados) => dados?.type === "complicacao" && /^Efeito Colateral \[/.test(String(dados?.name ?? ""));

/**
 * 0.21.0: a complicação Efeito Colateral recebe as ações do compêndio, com o
 * gatilho por rolagem (ou null, se não há o que mudar).
 * @param {object} dados  item.toObject()
 * @param {object} comp   o system da mesma complicação no compêndio
 */
export function armarColateral(dados, comp) {
  if (!ehColateral(dados) || dados.flags?.[MODULE_ID]?.colateral) return null;
  const marca = { [`flags.${MODULE_ID}.colateral`]: VERSAO_COLATERAL };
  // Já à espreita (posta à mão ou arrastada de novo): só a marca.
  if ((dados.system?.actions ?? []).some((a) => a?.rollTrigger?.enabled)) return marca;
  const acoes = comp?.actions;
  if (!Array.isArray(acoes) || !acoes.some((a) => a?.rollTrigger?.enabled)) return null;
  return { "system.actions": JSON.parse(JSON.stringify(acoes)), ...marca };
}

const nomesDe = (x) => (Array.isArray(x) ? x.filter((n) => typeof n === "string" && n) : []);
const semXp = (v) => ["", "0"].includes(String(v ?? "").trim());
const temIdioma = (l) => l.some((n) => n.startsWith("Idioma Adicional"));

/**
 * A definição do mundo ainda está como as versões anteriores a deixaram?
 *  - vocação: sem Lista de Progressão (as duas tabelas numa lista só);
 *  - raça: sem o XP de raça que o compêndio dá (Humano, Meio-elfo);
 *  - qualquer uma: sem o Idioma Adicional que o livro põe na lista.
 */
function definicaoAntiga(dados, comp) {
  const s = dados.system ?? {};
  if (dados.type === "vocacao" && !nomesDe(s.progressionList).length && nomesDe(comp.progressionList).length) return true;
  if (dados.type === "raca" && semXp(s.creationXp) && !semXp(comp.creationXp)) return true;
  return temIdioma(nomesDe(comp.skillList)) && !temIdioma(nomesDe(s.skillList));
}

/**
 * A atualização que põe numa vocação, raça ou herança do mundo as listas (e
 * o XP de raça) do compêndio — ou null, se não há o que mudar.
 * @param {object} dados  item.toObject()
 * @param {object} comp   o `system` do item de mesmo tipo e nome no compêndio
 */
export function atualizarDefinicao(dados, comp) {
  if (!comp || !DEFINICOES.includes(dados?.type)) return null;
  if (dados?.flags?.[MODULE_ID]?.listas) return null;
  if (!definicaoAntiga(dados, comp)) return null;
  const s = dados.system ?? {};
  const iniciais = nomesDe(comp.skillList);
  const progressao = dados.type === "vocacao" ? nomesDe(comp.progressionList) : [];
  // Comparados como o sistema compara (sem acento nem caixa): a 0.9.3 tinha
  // "Magia sem Gestos" no Bruxo, e a habilidade é "Magia Sem Gestos".
  const chave = (n) => n.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim().replace(/\s+/g, " ");
  const doLivro = new Set([...iniciais, ...progressao].map(chave));
  // O que o Mestre pôs à mão: o que não está em nenhuma das tabelas do livro.
  const aMao = (l) => nomesDe(l).filter((n) => !doLivro.has(chave(n)));
  const upd = {
    "system.skillList": [...new Set([...iniciais, ...aMao(s.skillList)])],
    [`flags.${MODULE_ID}.listas`]: VERSAO_LISTAS,
  };
  if (dados.type === "vocacao") {
    upd["system.progressionList"] = [...new Set([...progressao, ...aMao(s.progressionList)])];
    const desc = String(s.description ?? "");
    if (desc.includes(FRASE_LISTA_UNICA)) upd["system.description"] = desc.replace(FRASE_LISTA_UNICA, FRASE_DUAS_LISTAS);
  }
  if (dados.type === "raca" && semXp(s.creationXp) && !semXp(comp.creationXp)) {
    upd["system.creationXp"] = String(comp.creationXp);
  }
  return upd;
}

/**
 * As opções de subgrupo da 0.12.0 que o compêndio põe nas listas da vocação
 * ou da carreira e que a do mundo ainda não tem — ou null. Só acrescenta.
 * @param {object} dados  item.toObject()
 * @param {object} comp   o `system` do item de mesmo tipo e nome no compêndio
 */
export function acrescentarSubgrupos(dados, comp) {
  if (!comp || !DEFINICOES_SUBGRUPOS.includes(dados?.type)) return null;
  if (dados?.flags?.[MODULE_ID]?.subgrupos) return null;
  const chave = (n) => n.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim().replace(/\s+/g, " ");
  const s = dados.system ?? {};
  const upd = {};
  for (const campo of ["skillList", "progressionList"]) {
    if (campo === "progressionList" && dados.type !== "vocacao") continue;
    const tem = new Set([...nomesDe(s.skillList), ...nomesDe(s.progressionList)].map(chave));
    // As opções; a genérica ("[Único]", "[Qualquer]") é só o lugar da chave.
    const novas = nomesDe(comp[campo]).filter((n) => FAMILIA_NOVA.test(chave(n)) && !/\[(unico|qualquer)\]$/.test(chave(n))
      && !tem.has(chave(n)));
    if (novas.length) upd[`system.${campo}`] = [...nomesDe(s[campo]), ...novas];
  }
  if (!Object.keys(upd).length) return null;
  upd[`flags.${MODULE_ID}.subgrupos`] = VERSAO_SUBGRUPOS;
  return upd;
}

/**
 * A atualização que põe no equipamento do mundo o custo em moedas do preço
 * em texto que ele ainda tem (ou null). O texto sem moeda ("1000") fica, para
 * nada se perder; o "—" das armas naturais sai (custo zero é um preço).
 * @param {object} dados  item.toObject()
 */
export function precificarEquipamento(dados) {
  if (dados?.type !== "equipamento") return null;
  const s = dados.system ?? {};
  const texto = String(s.price ?? "").trim();
  if (!texto || emCobre(s.cost) > 0) return null;
  if (texto === "—" || texto === "-") return { "system.price": "" };
  const custo = custoDoTexto(texto);
  if (!emCobre(custo)) return null;
  return { "system.cost": custo, "system.price": "" };
}

/**
 * O custo da herança em XP de criação (sistema build 37), o do compêndio, na
 * herança do mundo que ainda não o tem — ou null. Uma vez só por item.
 */
export function custoDaHeranca(dados, comp) {
  if (dados?.type !== "heranca" || !comp) return null;
  if (dados?.flags?.[MODULE_ID]?.custoHeranca) return null;
  if (!semXp(dados.system?.cost) || semXp(comp.cost)) return null;
  return { "system.cost": String(comp.cost), [`flags.${MODULE_ID}.custoHeranca`]: "0.11.0" };
}

/**
 * "tipo|nome" de todos os itens dos compêndios deste módulo, e os compêndios
 * que guardam vocações, raças ou heranças.
 */
async function lerCompendio(g) {
  const nomes = new Set();
  const comDefinicoes = [];
  // As magias que a 0.28.0 refaz: onde estão no compêndio (lidas só se preciso).
  const magias = new Map();
  for (const pack of g?.packs ?? []) {
    const dono = pack?.metadata?.packageName ?? pack?.metadata?.package;
    if (dono !== MODULE_ID || pack?.documentName !== "Item") continue;
    try {
      let temDef = false;
      for (const e of await pack.getIndex({ fields: ["type"] })) {
        nomes.add(`${e.type}|${e.name}`);
        if (LIDAS_DO_COMPENDIO.includes(e.type)) temDef = true;
        if (e.type === "magia" && MAGIAS_DAS_AREAS.includes(e.name) && !magias.has(e.name)) magias.set(e.name, { pack, id: e._id });
      }
      if (temDef) comDefinicoes.push(pack);
    } catch (e) {
      console.warn(`Ligeia — Livro do Jogador | não consegui ler o índice de ${pack?.collection}:`, e);
    }
  }
  return { nomes, comDefinicoes, magias };
}

/** nome → system, das magias do compêndio que a 0.28.0 refaz. */
async function magiasDoCompendio(onde) {
  const mapa = new Map();
  for (const [nome, { pack, id }] of onde) {
    try {
      const d = await pack.getDocument(id);
      const o = typeof d?.toObject === "function" ? d.toObject() : d;
      if (o?.system) mapa.set(nome, o.system);
    } catch (e) {
      console.warn(`Ligeia — Livro do Jogador | não consegui ler ${nome} no compêndio:`, e);
    }
  }
  return mapa;
}

/** "tipo|nome" → system, das vocações, carreiras, raças e heranças do compêndio. */
async function definicoesDoCompendio(packs) {
  const mapa = new Map();
  for (const pack of packs) {
    try {
      for (const d of await pack.getDocuments()) {
        if (!LIDAS_DO_COMPENDIO.includes(d?.type)) continue;
        const o = typeof d.toObject === "function" ? d.toObject() : d;
        mapa.set(`${o.type}|${o.name}`, o.system ?? {});
      }
    } catch (e) {
      console.warn(`Ligeia — Livro do Jogador | não consegui ler ${pack?.collection}:`, e);
    }
  }
  return mapa;
}

/**
 * Passa as migrações pelos itens do mundo e das fichas (só o Mestre ativo).
 * @returns {Promise<number>} quantos itens mudaram
 */
export async function migrarMundo(g = globalThis.game) {
  const gm = g?.users?.activeGM;
  if (!g?.user?.isGM || (gm && gm.id !== g.user.id)) return 0;
  const itens = [];
  for (const actor of g.actors ?? []) for (const it of actor.items ?? []) itens.push(it);
  for (const it of g.items ?? []) itens.push(it);
  const { nomes, comDefinicoes, magias } = await lerCompendio(g);
  const doMod = itens.filter((it) => doModulo(it, nomes));
  // As vocações, raças e heranças do compêndio só são lidas quando há no
  // mundo uma definição do módulo que ainda não passou pela 0.10.0.
  const marca = (it) => it.flags?.[MODULE_ID] ?? {};
  const precisaDefs = doMod.some((it) => (DEFINICOES.includes(it.type)
    && (!marca(it).listas || (it.type === "heranca" && !marca(it).custoHeranca)))
    || (DEFINICOES_SUBGRUPOS.includes(it.type) && !marca(it).subgrupos)
    || (it.type === "carreira" && !marca(it).recursos)
    || (ehColateral(it) && !marca(it).colateral));
  const defs = precisaDefs ? await definicoesDoCompendio(comDefinicoes) : new Map();
  // A Barreira Arcana e o Empurrão Cinético novos (0.28.0), só se houver o que refazer.
  const precisaAreas = doMod.some((it) => it.type === "magia" && !marca(it).areas && MAGIAS_DAS_AREAS.includes(baseDaMagia(it)));
  const dasAreas = precisaAreas ? await magiasDoCompendio(magias) : new Map();
  let nAreas = 0;
  let nCd = 0;
  let nListas = 0;
  let nSub = 0;
  let nPreco = 0;
  let nColateral = 0;
  let nSons = 0;
  let nTurnos = 0;
  let nConjuracao = 0;
  let nCarreiras = 0;
  // Os traços "Característica do <carreira>" das fichas que têm a carreira:
  // saem depois da passada (o bônus passou para a carreira).
  const tracosVelhos = new Set();
  for (const it of doMod) {
    const dados = typeof it.toObject === "function" ? it.toObject() : it;
    const comp = defs.get(`${dados.type}|${dados.name}`);
    const cd = corrigirRolagemDupla(dados);
    const listas = atualizarDefinicao(dados, comp);
    // As opções de subgrupo vão por cima das listas que a 0.10.0 acabou de pôr.
    const comListas = listas ? { ...dados, system: { ...dados.system,
      skillList: listas["system.skillList"] ?? dados.system?.skillList,
      progressionList: listas["system.progressionList"] ?? dados.system?.progressionList } } : dados;
    const subgrupos = acrescentarSubgrupos(comListas, comp);
    const preco = precificarEquipamento(dados) ?? custoDaHeranca(dados, comp);
    const colateral = armarColateral(dados, comp);
    // Os sons vão por cima das ações que a 0.21.0 acabou de pôr.
    const sons = somarSons(colateral?.["system.actions"]
      ? { ...dados, system: { ...dados.system, actions: colateral["system.actions"] } } : dados);
    // Os turnos vão por cima das ações que as de antes acabaram de pôr.
    const acoesAgora = sons?.["system.actions"] ?? colateral?.["system.actions"];
    const turnos = acertarTurnos(acoesAgora ? { ...dados, system: { ...dados.system, actions: acoesAgora } } : dados);
    // A Conjuração contra 10 vai por cima de tudo o que acabou de mudar nas ações.
    const acoesDepois = turnos?.["system.actions"] ?? acoesAgora ?? cd?.["system.actions"];
    const conjuracao = acertarConjuracao(acoesDepois ? { ...dados, system: { ...dados.system, actions: acoesDepois } } : dados);
    const carreira = acertarRecursosDaCarreira(dados, comp);
    // A barreira e o empurrar para fora (0.28.0), por cima de tudo o que mudou nas ações.
    const acoesFinais = conjuracao?.["system.actions"] ?? acoesDepois;
    const areas = acertarAreas(acoesFinais ? { ...dados, system: { ...dados.system, actions: acoesFinais } } : dados,
      dasAreas.get(baseDaMagia(dados)));
    if (!cd && !listas && !preco && !subgrupos && !colateral && !sons && !turnos && !conjuracao && !carreira && !areas) continue;
    try {
      await it.update({ ...(cd ?? {}), ...(listas ?? {}), ...(subgrupos ?? {}), ...(preco ?? {}), ...(colateral ?? {}), ...(sons ?? {}), ...(turnos ?? {}), ...(conjuracao ?? {}), ...(carreira ?? {}), ...(areas ?? {}) });
      if (areas) nAreas++;
      if (carreira) {
        nCarreiras++;
        const traco = tracoDaCarreira(dados.name);
        for (const t of it.parent?.items ?? []) if (t?.type === "traco" && t?.name === traco) tracosVelhos.add(t);
      }
      if (conjuracao) nConjuracao++;
      if (turnos) nTurnos++;
      if (sons) nSons++;
      if (colateral?.["system.actions"]) nColateral++;
      if (cd) nCd++;
      if (listas) nListas++;
      if (subgrupos) nSub++;
      if (preco) nPreco++;
    } catch (e) {
      console.warn(`Ligeia — Livro do Jogador | não consegui acertar ${it.name}:`, e);
    }
  }
  if (nCd) {
    globalThis.ui?.notifications?.info(`Livro do Jogador: ${nCd} item(ns) com ação contra CD fixa deixaram de rolar também a defesa do alvo (Curar, Medicina...).`);
  }
  if (nListas) {
    globalThis.ui?.notifications?.info(`Livro do Jogador: ${nListas} vocação(ões), raça(s) e herança(s) do mundo receberam as listas do sistema build 36 — a Lista de Progressão da vocação, o XP de raça e o Idioma Adicional que faltava.`);
  }
  if (nSub) {
    globalThis.ui?.notifications?.info(`Livro do Jogador: ${nSub} vocação(ões) e carreira(s) do mundo receberam nas listas as habilidades de subgrupo da 0.12.0 — um Aspecto por aspecto, uma Escola Arcana por palavra, a Presa de Caça por raça.`);
  }
  if (nPreco) {
    globalThis.ui?.notifications?.info(`Livro do Jogador: ${nPreco} equipamento(s) e herança(s) do mundo receberam o custo do sistema build 37 — em moedas (PL, PO, PP, PC) e, nas heranças, em XP de criação.`);
  }
  if (nColateral) {
    globalThis.ui?.notifications?.info(`Livro do Jogador: ${nColateral} Efeito(s) Colateral(is) das fichas passaram a disparar sozinhos — quando a Conjuração de uma magia com a palavra sai 12 ou menos.`);
  }
  if (nSons) {
    globalThis.ui?.notifications?.info(`Livro do Jogador: ${nSons} item(ns) das fichas ganharam os sons do PSFX nas animações automáticas (a animação ficou a mesma).`);
  }
  if (nTurnos) {
    globalThis.ui?.notifications?.info(`Livro do Jogador: ${nTurnos} item(ns) das fichas passaram a usar a duração em turnos (o que vale "neste turno": Mirar, Atirador, Manobras...) e as ações extras do sistema de 14/12.`);
  }
  if (nConjuracao) {
    globalThis.ui?.notifications?.info(`Livro do Jogador: ${nConjuracao} magia(s) das fichas passaram a rolar a Conjuração contra 10 para conjurar (as que não rolam contra os alvos — Míssil Mágico, Armadura Arcana, Luz...).`);
  }
  let nTracos = 0;
  for (const t of tracosVelhos) {
    try {
      await t.delete();
      nTracos++;
    } catch (e) {
      console.warn(`Ligeia — Livro do Jogador | não consegui tirar ${t?.name} da ficha:`, e);
    }
  }
  if (nCarreiras) {
    globalThis.ui?.notifications?.info(`Livro do Jogador: ${nCarreiras} carreira(s) passaram a conceder os PV e PM pelos campos dela, como a vocação (Arquimago +2 PM, Legionário +3 PV...)${nTracos ? ` — e ${nTracos} traço(s) "Característica do ..." saíram das fichas, para o bônus não contar duas vezes` : ""}.`);
  }
  if (nAreas) {
    globalThis.ui?.notifications?.info(`Livro do Jogador: ${nAreas} magia(s) das fichas passaram a usar a barreira e o empurrar para fora do sistema de 20/12 — a Barreira Arcana vira aura que empurra os inimigos e protege você e os aliados; o Empurrão Cinético joga para fora da emanação.`);
  }
  return nCd + nListas + nSub + nPreco + nColateral + nSons + nTurnos + nConjuracao + nCarreiras + nTracos + nAreas;
}

globalThis.Hooks?.once?.("ready", () => {
  migrarMundo().catch((e) => console.error("Ligeia — Livro do Jogador | migração do mundo:", e));
});
