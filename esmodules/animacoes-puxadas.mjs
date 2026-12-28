/**
 * LIGEIA — A ANIMAÇÃO PADRÃO E A PUXADA (pedido de 22/12)
 * ===========================================================================
 * Cada lugar de animação decide sozinho — a animação de cada ação e o visual
 * de cada efeito que ela aplica:
 *
 *   - com uma animação PUXADA do item (🎞️ Puxar / ↻ na ficha do item), toca a
 *     puxada, com o som que estiver configurado nela;
 *   - sem puxada, toca a PADRÃO, a que este módulo cria (com o som do PSFX,
 *     o visual de área, a cúpula da barreira, a aparição da invocação);
 *   - com a caixa "Sem animação" marcada, não toca nada — nem a puxada, nem
 *     a padrão, nem a animação do menu do Automated Animations do item.
 *
 * A padrão nunca se perde. Puxar por cima dela a guarda debaixo da puxada
 * (na nota do módulo, dentro da própria configuração — ela acompanha a ação
 * para onde ela for); tirar a puxada (✕, ou o "limpar animações" do
 * cabeçalho) a devolve. Num item do módulo puxado antes desta versão, a
 * padrão é refeita na hora pelas regras do módulo. O ✕ não tira a padrão
 * (ela existe sempre que não houver puxada): para calar, a caixa. E um lugar
 * vazio de um item do módulo — a padrão apagada numa versão antiga — ganha o
 * botão "↺ Usar a animação padrão".
 *
 * Configurar a animação no menu do Automated Animations do item não muda
 * nada sozinho: só vale quando é puxada para a ação ou para o efeito.
 *
 * Onde: as trocas são acertadas antes de gravar (preUpdateItem — ação e
 * efeitos de ação; preUpdateActor — os efeitos ativos na ficha, pelo fxId);
 * a caixa e os rótulos entram na ficha do item (renderItemSheetV2); o
 * silêncio é interrompido no gancho do Automated Animations
 * (visuais-de-area.mjs); a cúpula e a aparição só tocam com a padrão valendo
 * (padraoAtivo, em animacoes.mjs).
 */

import {
  MODULE_ID, NOME_DO_SILENCIO, animarItem, criarVerificador, chaveSegura, trocaNoLugar, marcarSemAnimacao,
  semAnimacao, ehSilencio, ehPadrao, ehPuxada, padraoGuardado, comNota, semNota, gatilhosDoItem,
} from "./animacoes.mjs";

/** As atualizações deste arquivo passam com esta opção (o gancho não mexe nelas). */
export const OPCAO = "ligeiaAnimacoes";

const temCfg = (c) => !!(c && typeof c === "object" && Object.keys(c).length > 0);
const clonar = (x) => (x == null ? x : JSON.parse(JSON.stringify(x)));

/* ------------------------------------------------------------------ */
/*  Qual item tem padrão                                               */
/* ------------------------------------------------------------------ */

/**
 * O item é do módulo — veio do compêndio dele, foi criado na Criação de
 * Magias, é um traço da Criação de Criatura — ou já tem uma padrão em algum
 * lugar? Só esses têm animação padrão para devolver; num item seu, tirar a
 * puxada deixa o lugar vazio, como sempre.
 */
export function ehItemDoModulo(dados) {
  if (!dados || typeof dados !== "object") return false;
  const f = dados.flags?.[MODULE_ID] ?? {};
  if (f.receita || f.criatura) return true;
  const fonte = String(dados._stats?.compendiumSource ?? dados.flags?.core?.sourceId ?? "");
  if (fonte.startsWith(`Compendium.${MODULE_ID}.`)) return true;
  return (dados.system?.actions ?? []).some((a) => ehPadrao(a?.aaConfig) || !!padraoGuardado(a?.aaConfig)
    || (a?.appliesEffects ?? []).some((e) => ehPadrao(e?.fxAaConfig) || !!padraoGuardado(e?.fxAaConfig)));
}

/**
 * As padrões que as regras do módulo dão a cada lugar do item — com `acoes`
 * no lugar das ações dele, se vier: { acoes: [{config, nome}|null],
 * efeitos: [[{config, nome}|null]] }. Um lugar com caminho digitado no
 * "Avançado" não tem padrão (o módulo nunca pôs animação ali).
 */
export function padroesDoItem(dados, acoes = dados?.system?.actions, { existe = null } = {}) {
  const copia = clonar({ ...(dados ?? {}), system: { ...(dados?.system ?? {}), actions: acoes ?? [] } });
  for (const a of copia.system.actions ?? []) {
    if (!a || typeof a !== "object") continue;
    a.aaConfig = null;
    for (const e of a.appliesEffects ?? []) if (e && typeof e === "object") e.fxAaConfig = null;
  }
  let verifica = existe;
  if (!verifica) { try { verifica = criarVerificador(); } catch (e) { verifica = chaveSegura; } }
  try { animarItem(copia, { existe: verifica }); } catch (e) { /* sem regras para este item */ }
  const de = (cfg, nome) => (ehPadrao(cfg) ? { config: semNota(cfg), nome: nome ?? "" } : null);
  return {
    acoes: (copia.system.actions ?? []).map((a) => de(a?.aaConfig, a?.aaName)),
    efeitos: (copia.system.actions ?? []).map((a) => (a?.appliesEffects ?? []).map((e) => de(e?.fxAaConfig, e?.fxAaName))),
  };
}

/* ------------------------------------------------------------------ */
/*  As trocas antes de gravar                                          */
/* ------------------------------------------------------------------ */

/**
 * Acerta as trocas de animação numa atualização das ações de um item
 * (mutação em `novas`): em cada ação que segue no mesmo lugar (o mesmo
 * rótulo) e em cada efeito dela (o mesmo rótulo), aplica trocaNoLugar —
 * puxar guarda a padrão, tirar a puxada a devolve, a padrão e o silêncio
 * não saem, a caixa "Sem animação" acompanha.
 * @param {object[]} antigas as ações gravadas
 * @param {object[]} novas as ações que vão ser gravadas
 * @param {object} [o]
 * @param {(i:number, j:number|null) => ({config, nome}|null)} [o.calcular] a padrão de um lugar sem a guardada
 * @returns {number} quantos lugares mudaram
 */
export function acertarTrocas(antigas, novas, { calcular = null } = {}) {
  if (!Array.isArray(antigas) || !Array.isArray(novas) || antigas.length !== novas.length) return 0;
  let n = 0;
  novas.forEach((b, i) => {
    const a = antigas[i];
    if (!a || !b || typeof b !== "object" || (a.label ?? "") !== (b.label ?? "")) return;
    const r = trocaNoLugar(a.aaConfig, b.aaConfig ?? null, { nomeAntes: a.aaName ?? "", calcular: calcular ? () => calcular(i, null) : null });
    if (r) { b.aaConfig = r.cfg; if (r.nome !== null) b.aaName = r.nome; n++; }
    const ea = Array.isArray(a.appliesEffects) ? a.appliesEffects : [];
    const eb = b.appliesEffects;
    if (!Array.isArray(eb) || eb.length !== ea.length) return;
    eb.forEach((fb, j) => {
      const fa = ea[j];
      if (!fa || !fb || typeof fb !== "object" || (fa.label ?? "") !== (fb.label ?? "")) return;
      const rf = trocaNoLugar(fa.fxAaConfig, fb.fxAaConfig ?? null, { nomeAntes: fa.fxAaName ?? "", calcular: calcular ? () => calcular(i, j) : null });
      if (rf) { fb.fxAaConfig = rf.cfg; if (rf.nome !== null) fb.fxAaName = rf.nome; n++; }
    });
  });
  return n;
}

/**
 * O mesmo nos efeitos ativos da ficha (system.appliedEffects), casados pelo
 * fxId: o efeito leva para o alvo a configuração da ação — a padrão, ou a
 * puxada com a padrão guardada —, e tirar a puxada dele a devolve.
 */
export function acertarTrocasNosEfeitos(antigos, novos) {
  if (!Array.isArray(antigos) || !Array.isArray(novos)) return 0;
  const porId = new Map(antigos.filter((x) => x && x.fxId).map((x) => [x.fxId, x]));
  let n = 0;
  for (const fb of novos) {
    const fa = fb && typeof fb === "object" && fb.fxId ? porId.get(fb.fxId) : null;
    if (!fa) continue;
    const r = trocaNoLugar(fa.fxAaConfig, fb.fxAaConfig ?? null, { nomeAntes: fa.fxAaName ?? "" });
    if (r) { fb.fxAaConfig = r.cfg; if (r.nome !== null) fb.fxAaName = r.nome; n++; }
  }
  return n;
}

/** A calculadora das padrões de um item do módulo (uma conta só por atualização). */
function calculadoraDoItem(dados, novas, existe) {
  if (!ehItemDoModulo(dados)) return null;
  let cache = null;
  return (i, j) => {
    cache ??= padroesDoItem(dados, novas, { existe });
    const p = j == null ? cache.acoes[i] : cache.efeitos[i]?.[j];
    return p ? { config: p.config, nome: p.nome } : null;
  };
}

/** O valor que vai ser gravado num caminho (a atualização vem achatada ou aberta). */
function doUpdate(changes, caminho) {
  if (!changes || typeof changes !== "object") return undefined;
  if (caminho in changes) return changes[caminho];
  return caminho.split(".").reduce((o, k) => (o && typeof o === "object" ? o[k] : undefined), changes);
}

/** preUpdateItem: acerta as trocas nas ações que vão ser gravadas. */
export function aoAtualizarItem(item, changes, options = {}, { existe = null } = {}) {
  if (options?.[OPCAO]) return 0;
  const novas = doUpdate(changes, "system.actions");
  if (!Array.isArray(novas)) return 0;
  const dados = item?.toObject?.() ?? item;
  const antigas = dados?.system?.actions ?? [];
  return acertarTrocas(antigas, novas, { calcular: calculadoraDoItem(dados, novas, existe) });
}

/** preUpdateActor: acerta as trocas nos efeitos ativos que vão ser gravados. */
export function aoAtualizarAtor(ator, changes, options = {}) {
  if (options?.[OPCAO]) return 0;
  const novos = doUpdate(changes, "system.appliedEffects");
  if (!Array.isArray(novos)) return 0;
  const dados = ator?.toObject?.() ?? ator;
  return acertarTrocasNosEfeitos(dados?.system?.appliedEffects ?? [], novos);
}

/* ------------------------------------------------------------------ */
/*  A caixa e o botão                                                  */
/* ------------------------------------------------------------------ */

/** Marca ou desmarca "Sem animação" na ação `i` (ou no efeito `j` dela). */
export async function alternarSemAnimacao(item, i, j, ligado) {
  const acoes = clonar(item?.toObject?.()?.system?.actions ?? []);
  const a = acoes[i];
  if (!a) return false;
  if (j == null) {
    const r = marcarSemAnimacao(a.aaConfig, a.aaName, ligado);
    a.aaConfig = r.cfg;
    a.aaName = r.nome;
    if (ligado) a.aaEnabled = true;
  } else {
    const e = a.appliesEffects?.[j];
    if (!e) return false;
    const r = marcarSemAnimacao(e.fxAaConfig, e.fxAaName, ligado);
    e.fxAaConfig = r.cfg;
    e.fxAaName = r.nome;
  }
  await item.update({ "system.actions": acoes }, { [OPCAO]: true });
  return true;
}

/** Põe de volta a animação padrão num lugar vazio da ação `i` (ou do efeito `j`). */
export async function restaurarPadrao(item, i, j, { existe = null } = {}) {
  const dados = item?.toObject?.();
  if (!dados) return false;
  const p = padroesDoItem(dados, dados.system?.actions, { existe });
  const alvo = j == null ? p.acoes[i] : p.efeitos[i]?.[j];
  if (!alvo) return false;
  const acoes = clonar(dados.system.actions);
  if (j == null) {
    const a = acoes[i];
    if (ehPuxada(a.aaConfig)) return false;
    a.aaConfig = comNota(alvo.config, { semAnimacao: semAnimacao(a.aaConfig) });
    a.aaName = alvo.nome;
    a.aaEnabled = true;
  } else {
    const e = acoes[i]?.appliesEffects?.[j];
    if (!e || ehPuxada(e.fxAaConfig)) return false;
    e.fxAaConfig = comNota(alvo.config, { semAnimacao: semAnimacao(e.fxAaConfig) });
    e.fxAaName = alvo.nome;
  }
  await item.update({ "system.actions": acoes }, { [OPCAO]: true });
  return true;
}

/* ------------------------------------------------------------------ */
/*  Na ficha do item                                                   */
/* ------------------------------------------------------------------ */

/**
 * A dica a mais numa ação de uma CADEIA (sistema de 28/12, 17:22): cada ação
 * do item toca a sua animação, também em cadeia — antes, a segunda não
 * tocava enquanto a primeira estava no alvo.
 */
export const DICA_DA_CADEIA = "Esta ação está numa cadeia: cada ação toca a sua animação. Para dar uma diferente a cada uma, "
  + "configure o item no Automated Animations e puxe (↻) para esta; reconfigure e puxe para a outra.";

/**
 * O que a ficha mostra num lugar: o tipo, o rótulo, a dica, o ✕, a caixa e
 * o botão de restaurar. `efeito` muda as palavras; `temPadrao` diz se a
 * regra do módulo dá uma padrão ao lugar (para o ✕ de uma puxada antiga e o
 * botão do lugar vazio); `cadeia`, que a ação dispara outra do item ou é
 * disparada por uma (a dica da cadeia).
 */
export function estadoDoLugar(cfg, nome, { efeito = false, temPadrao = false, cadeia = false } = {}) {
  const e = estadoSemCadeia(cfg, nome, { efeito, temPadrao });
  if (cadeia && !efeito && (e.tipo === "padrao" || e.tipo === "puxada") && !e.calado) {
    e.dica = e.dica ? `${e.dica} ${DICA_DA_CADEIA}` : DICA_DA_CADEIA;
  }
  return e;
}

function estadoSemCadeia(cfg, nome, { efeito = false, temPadrao = false } = {}) {
  const calado = semAnimacao(cfg);
  const oQue = efeito ? "este efeito" : "esta ação";
  const nomeLimpo = String(nome ?? "").replace(/\s*\(automática\)\s*$/, "");
  if (ehSilencio(cfg)) {
    return { tipo: "silencio", rotulo: "🔇 Sem animação", calado: true, tirar: false, alternar: false, restaurar: false,
             dica: `${efeito ? "Este efeito" : "Esta ação"} não toca animação nenhuma${efeito ? "" : " — nem a do menu do Automated Animations do item"}. Desmarque “Sem animação” para voltar.` };
  }
  if (ehPadrao(cfg)) {
    return { tipo: "padrao", calado, tirar: false, alternar: !calado, restaurar: false,
             rotulo: `${calado ? "🔇" : "🎞️"} ${efeito ? `Visual padrão do módulo${nomeLimpo ? `: ${nomeLimpo}` : ""}` : "Animação padrão do módulo"}${calado ? " — calada" : ""}`,
             puxar: `Puxar a animação do item para ${oQue} (a padrão fica guardada e volta quando você tirar a puxada)`,
             dica: calado ? `“Sem animação” marcada: ${oQue} não toca nada. A padrão continua guardada.`
               : `A animação padrão do módulo, com o som. Para trocá-la, configure o item no Automated Animations e puxe (↻): a padrão fica guardada e volta quando você tirar a puxada. Para não tocar nada, marque “Sem animação”.` };
  }
  if (ehPuxada(cfg)) {
    const guardada = !!padraoGuardado(cfg) || temPadrao;
    return { tipo: "puxada", calado, tirar: true, alternar: !calado, restaurar: false,
             rotulo: `${calado ? "🔇" : "🎞️"} Animação puxada do item${efeito && nome ? `: ${nome}` : ""}${calado ? " — calada" : ""}`,
             tirarTitulo: guardada ? "Tirar a animação puxada (a padrão do módulo volta)" : "Remover a animação puxada",
             dica: guardada ? `A cópia da animação do item toca no lugar da padrão do módulo, que fica guardada: ✕ tira a puxada e a padrão volta.`
               : null };
  }
  return { tipo: "vazio", calado: false, tirar: false, alternar: false, restaurar: !!temPadrao, rotulo: null, dica: null };
}

/** O controle "Sem animação" (e o botão de restaurar) de um lugar. */
function controles(estado, i, j, editavel, doc) {
  const div = doc.createElement("div");
  div.className = "ligeia-anim-lugar";
  const ref = `${i}${j == null ? "" : `|${j}`}`;
  if (estado.restaurar && editavel) {
    const botao = doc.createElement("button");
    botao.setAttribute("type", "button");
    botao.className = "lig-mini-btn";
    botao.setAttribute("data-ligeia-restaurar", ref);
    botao.title = `As regras do módulo dão ${j == null ? "uma animação padrão a esta ação" : "um visual padrão a este efeito"}: põe de volta`;
    botao.textContent = `↺ Usar ${j == null ? "a animação padrão" : "o visual padrão"}`;
    div.append(botao, " ");
  }
  const rotulo = doc.createElement("label");
  rotulo.className = "lig-inline-check";
  rotulo.title = `Não toca nem a animação puxada nem a padrão — nem o som${j == null ? ", nem a animação do menu do Automated Animations do item" : ""}.`;
  const caixa = doc.createElement("input");
  caixa.setAttribute("type", "checkbox");
  caixa.setAttribute("data-ligeia-sem-animacao", ref);
  caixa.checked = !!estado.calado;
  caixa.disabled = !editavel;
  rotulo.append(caixa, " Sem animação");
  div.append(rotulo);
  return div;
}

/**
 * Arruma um lugar já desenhado pelo sistema (o rótulo, a dica, o ✕, o ●/○).
 * Com "Sem animação", o ●/○ some: desligado (○), o sistema cairia na
 * animação do menu do Automated Animations do item.
 */
function arrumar(linha, dica, estado) {
  const nome = linha?.querySelector?.(".lig-macro-name");
  if (nome && estado.rotulo) nome.textContent = estado.rotulo;
  const tirar = linha?.querySelector?.('[data-action="clearAnim"], [data-action="clearFxAnim"]');
  if (tirar) {
    if (!estado.tirar) tirar.style.display = "none";
    else if (estado.tirarTitulo) tirar.title = estado.tirarTitulo;
  }
  const puxar = linha?.querySelector?.('[data-action="pullAnim"], [data-action="pullFxAnim"]');
  if (puxar && estado.puxar) puxar.title = estado.puxar;
  const alternar = linha?.querySelector?.('[data-action="toggleAnim"]');
  if (alternar && !estado.alternar) alternar.style.display = "none";
  if (dica && estado.dica) dica.textContent = estado.dica;
}

/** A dica do sistema logo depois de um elemento (o parágrafo .lig-hint). */
function dicaDepois(el) {
  let x = el?.nextElementSibling ?? null;
  return x && x.classList?.contains?.("lig-hint") ? x : null;
}

/**
 * Enfeita a ficha do item: os rótulos padrão / puxada / sem animação, a
 * caixa "Sem animação" em cada ação e em cada efeito, o botão de restaurar
 * a padrão nos lugares vazios de um item do módulo.
 * @returns {number} quantos lugares foram enfeitados (para os testes)
 */
export function enfeitarFicha(app, html, { g = globalThis, existe = null } = {}) {
  const item = app?.document;
  const el = html?.querySelectorAll ? html : html?.[0];
  const doc = g.document ?? el?.ownerDocument;
  if (!item || !el?.querySelectorAll || !doc?.createElement) return 0;
  if (g.game?.modules?.get?.("autoanimations")?.active === false) return 0;
  const dados = item.toObject?.() ?? item;
  const acoes = dados?.system?.actions ?? [];
  const editavel = app.isEditable !== false;
  let padroes = null;
  const temPadrao = (i, j) => {
    padroes ??= ehItemDoModulo(dados) ? padroesDoItem(dados, acoes, { existe }) : { acoes: [], efeitos: [] };
    return !!(j == null ? padroes.acoes[i] : padroes.efeitos[i]?.[j]);
  };
  // As ações de uma cadeia do próprio item (quem dispara e quem é disparada).
  const naCadeia = new Set();
  for (const [b, de] of gatilhosDoItem(dados)) { naCadeia.add(b); for (const a of de) naCadeia.add(a); }
  let n = 0;
  // A animação de cada ação: a seção dela tem um botão de puxar (o ↻ ou o "Puxar").
  for (const btn of el.querySelectorAll('[data-action="pullAnim"][data-action-index]')) {
    const secao = btn.closest?.(".lig-aa-section");
    if (!secao || secao.querySelector?.(".ligeia-anim-lugar")) continue;
    const i = Number(btn.dataset.actionIndex);
    const a = acoes[i];
    if (!a) continue;
    const estado = estadoDoLugar(a.aaConfig, a.aaName, { temPadrao: temCfg(a.aaConfig) ? ehPuxada(a.aaConfig) && temPadrao(i, null) : temPadrao(i, null),
                                                        cadeia: naCadeia.has(i) });
    const linha = btn.closest?.(".lig-macro-bound");
    const ancora = linha ?? btn;
    const dica = dicaDepois(ancora);
    if (linha) arrumar(linha, dica, estado);
    (dica ?? ancora).after?.(controles(estado, i, null, editavel, doc));
    n++;
  }
  // O visual de cada efeito aplicável (os botões com o índice da ação e o do efeito).
  for (const btn of el.querySelectorAll('[data-action="pullFxAnim"][data-action-index][data-index]')) {
    const i = Number(btn.dataset.actionIndex);
    const j = Number(btn.dataset.index);
    const e = acoes[i]?.appliesEffects?.[j];
    if (!e) continue;
    const linha = btn.closest?.(".lig-macro-bound");
    const ancora = linha ?? btn;
    if (ancora.parentElement?.querySelector?.(`[data-ligeia-sem-animacao="${i}|${j}"]`)) continue;
    const estado = estadoDoLugar(e.fxAaConfig, e.fxAaName, { efeito: true, temPadrao: temCfg(e.fxAaConfig) ? ehPuxada(e.fxAaConfig) && temPadrao(i, j) : temPadrao(i, j) });
    const dica = dicaDepois(ancora);
    if (linha) arrumar(linha, dica, estado);
    (dica ?? ancora).after?.(controles(estado, i, j, editavel, doc));
    n++;
  }
  if (!editavel) return n;
  // As mudanças da caixa não passam pelo formulário da ficha (ele regravaria as ações).
  for (const caixa of el.querySelectorAll("[data-ligeia-sem-animacao]")) {
    caixa.addEventListener("change", (ev) => {
      ev.stopPropagation();
      const [i, j] = String(caixa.dataset.ligeiaSemAnimacao).split("|");
      alternarSemAnimacao(item, Number(i), j === undefined ? null : Number(j), !!caixa.checked)
        .catch((err) => console.warn(`${MODULE_ID} | "Sem animação":`, err));
    });
  }
  for (const botao of el.querySelectorAll("[data-ligeia-restaurar]")) {
    botao.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const [i, j] = String(botao.dataset.ligeiaRestaurar).split("|");
      restaurarPadrao(item, Number(i), j === undefined ? null : Number(j), { existe })
        .catch((err) => console.warn(`${MODULE_ID} | restaurar a animação padrão:`, err));
    });
  }
  return n;
}

/* ------------------------------------------------------------------ */
/*  Ganchos                                                            */
/* ------------------------------------------------------------------ */

globalThis.Hooks?.on?.("preUpdateItem", (item, changes, options) => {
  try { aoAtualizarItem(item, changes, options); }
  catch (e) { console.warn(`${MODULE_ID} | animação padrão e puxada:`, e); }
});
globalThis.Hooks?.on?.("preUpdateActor", (ator, changes, options) => {
  try { aoAtualizarAtor(ator, changes, options); }
  catch (e) { console.warn(`${MODULE_ID} | animação padrão e puxada (efeitos ativos):`, e); }
});
globalThis.Hooks?.on?.("renderItemSheetV2", (app, html) => {
  try { enfeitarFicha(app, html); }
  catch (e) { console.warn(`${MODULE_ID} | animação padrão e puxada (ficha):`, e); }
});

export { NOME_DO_SILENCIO };
