/**
 * LIGEIA — INVOCAÇÃO DE CRIATURAS (Livro do Jogador)
 * ===========================================================================
 * Desde o build 30, uma ação do sistema pode invocar criaturas: arrasta-se a
 * ficha para a ação, na ficha do item, e ao usar a ação escolhe-se no mapa,
 * dentro do alcance, onde cada token aparece.
 *
 * As magias e itens do compêndio que invocam (Invocar Animais, Invocar
 * Plantas, Invocar, a estatueta de Invocação Animal) não têm como saber QUAL
 * ficha é a sua: a ação vem com um MARCADOR — uma entrada sem ficha cujo nome
 * diz o que cabe ali ("Fera pequena, Desafio até 2× Nível — arraste a ficha
 * abaixo"), já com a quantidade, a atitude e a duração certas (a Criação de
 * Magias ajusta tudo isso: tamanho, Desafio, Replicante, "não é amigável a
 * ninguém"...). Este arquivo:
 *
 *   1. quando uma ficha é arrastada para uma ação que tem marcador, põe a
 *      ficha NO marcador (a soltura do sistema acrescentaria uma entrada nova,
 *      com quantidade 1 e atitude padrão, e o marcador ficaria sobrando);
 *   2. ao usar, na ficha do personagem, uma ação que só tem marcadores, avisa
 *      que falta arrastar a ficha da criatura (sem ela o sistema não invoca
 *      nada);
 *   3. CONJURÁVEL: o botão 🐾 no cabeçalho da ficha de uma criatura (para o
 *      Narrador ou o dono) a marca como conjurável — ela passa a aparecer no
 *      cardápio da Criação de Magias de qualquer conjurador, junto das fichas
 *      que o jogador já possui.
 *   4. APARIÇÃO (14/12): a criatura que a Invocar (krucigon) traz chega
 *      envolta na névoa do Passo Nebuloso (Misty Step, JB2A), tocada no token
 *      assim que ele aparece — em cada tela que mostra a cena dele.
 *
 * EQUIPAMENTOS (sistema de 07/12): a ação também conjura equipamentos — na
 * ficha de quem conjurou, na do alvo ou no chão. O compêndio não sabe QUAL
 * objeto a Criar faz, nem qual lâmina a bainha das Lâminas Infinitas tira: a
 * entrada vem como MARCADOR (sem código, o nome diz o que cabe ali — "Objeto
 * médio — arraste o equipamento para esta ação"), já com o lugar e a duração.
 * O equipamento arrastado ocupa o marcador, e a ação que só tem marcadores
 * (ou dispara, em cadeia, uma que só tem) avisa que falta o equipamento.
 *
 * Desde o build 31 a lista de criaturas de uma ação é um CARDÁPIO: a ação
 * conjura UMA delas (escolhida na hora), na quantidade do número geral da
 * ação (summonCount) — Múltipla e Replicante aumentam esse número. Cada
 * criatura ganha ficha própria na pasta "Conjurados" e, se a magia é
 * sustentável, todas entram num vínculo só.
 */

import { aparicaoDaInvocacao, caminhosDaAparicao, existeNoSequencer } from "./animacoes.mjs";
import { SONS, sonsLigados, psfxPresente } from "./sons.mjs";

const MODULE_ID = "ligeia-livro-do-jogador";

/** Entrada de invocação sem ficha: o marcador do que cabe ali. */
export const ehMarcador = (x) => !!x && !String(x.actorUuid ?? "").trim();

/** A ação só tem marcadores (ligados) — nenhuma ficha para invocar ainda? */
export function faltaFicha(acao) {
  const ligadas = (acao?.summons ?? []).filter((x) => x && x.enabled !== false);
  return ligadas.length > 0 && ligadas.every(ehMarcador);
}

/** "Fera pequena, Desafio até 2× Nível — arraste a ficha abaixo" → "Fera pequena, Desafio até 2× Nível". */
export const requisitoDoMarcador = (x) => String(x?.actorName ?? "").replace(/\s+—\s+arraste a ficha.*$/i, "").trim();

/** Entrada de equipamento sem código: o marcador do que cabe ali. */
export const ehMarcadorDeItem = (x) => !!x && !String(x.itemUuid ?? "").trim();

/** A ação só tem marcadores de equipamento (ligados) — nada para conjurar ainda? */
export function faltaEquipamento(acao) {
  const ligadas = (acao?.itemSummons ?? []).filter((x) => x && x.enabled !== false);
  return ligadas.length > 0 && ligadas.every(ehMarcadorDeItem);
}

/** "Objeto médio — arraste o equipamento para esta ação" → "Objeto médio". */
export const requisitoDoEquipamento = (x) => String(x?.itemName ?? "").replace(/\s+—\s+arraste o equipamento.*$/i, "").trim();

/** O nome da ação sem o "— arraste o equipamento para esta ação". */
export const semPedidoDeEquipamento = (rotulo) => String(rotulo ?? "").replace(/\s+—\s+arraste o equipamento para esta ação/gi, "");

/**
 * Encaixa nos marcadores as fichas que a soltura do sistema acrescentou.
 *
 * A soltura grava a lista de ações inteira com UMA entrada a mais no fim das
 * invocações da ação. Se essa ação tinha um marcador, a ficha nova vai para o
 * primeiro marcador (que mantém a quantidade, a atitude, a duração, o
 * controle e o "oculta" dele) e a entrada acrescentada sai.
 *
 * @param {object[]} antes   system.actions atuais do item
 * @param {object[]} depois  system.actions da atualização (mutado no lugar)
 * @returns {string[]} nomes das fichas encaixadas
 */
export function encaixarNosMarcadores(antes, depois) {
  const encaixadas = [];
  if (!Array.isArray(antes) || !Array.isArray(depois)) return encaixadas;
  // Os equipamentos: o mesmo arranjo, com o código e o nome do item.
  depois.forEach((acao, i) => {
    const velhas = antes[i]?.itemSummons;
    const novas = acao?.itemSummons;
    if (!Array.isArray(velhas) || !Array.isArray(novas) || novas.length !== velhas.length + 1) return;
    if (!velhas.every((v, k) => String(v?.itemUuid ?? "") === String(novas[k]?.itemUuid ?? ""))) return;
    const nova = novas[novas.length - 1];
    if (!nova?.itemUuid || velhas.some((v) => v?.itemUuid === nova.itemUuid)) return;
    const k = novas.slice(0, -1).findIndex((x) => ehMarcadorDeItem(x) && x.enabled !== false);
    if (k < 0) return;
    // O marcador fica com o que é dele (onde nasce, quanto dura, quantos).
    const requisito = requisitoDoEquipamento(novas[k]);
    novas[k] = { ...novas[k], itemUuid: nova.itemUuid, itemName: nova.itemName || novas[k].itemName };
    novas.pop();
    // O bônus que mirava o marcador (o +1 do objeto do Invocar: "item:Objeto
    // encantado") passa a mirar o objeto, pelo nome — a cópia que chega na
    // ficha tem o mesmo nome.
    for (const e of acao.appliesEffects ?? []) {
      if (requisito && String(e?.fxTarget ?? "") === `item:${requisito}`) e.fxTarget = `item:${novas[k].itemName}`;
      // …e o que entra junto com ele, vinculado no degrau 0 (vinculos.mjs).
      for (const d of e?.escalation ?? []) {
        if (requisito && String(d?.target ?? "") === `item:${requisito}`) d.target = `item:${novas[k].itemName}`;
      }
    }
    // Sem marcador sobrando, a ação deixa de pedir o equipamento no nome.
    if (!novas.some((x) => ehMarcadorDeItem(x) && x.enabled !== false)) {
      acao.label = semPedidoDeEquipamento(acao.label);
    }
    encaixadas.push(nova.itemName || "equipamento");
  });
  depois.forEach((acao, i) => {
    const velhas = antes[i]?.summons;
    const novas = acao?.summons;
    if (!Array.isArray(velhas) || !Array.isArray(novas) || novas.length !== velhas.length + 1) return;
    // As primeiras são as de antes, na mesma ordem (só uma entrou, no fim).
    if (!velhas.every((v, k) => String(v?.actorUuid ?? "") === String(novas[k]?.actorUuid ?? ""))) return;
    const nova = novas[novas.length - 1];
    if (!nova?.actorUuid || velhas.some((v) => v?.actorUuid === nova.actorUuid)) return;
    // Só um marcador ligado: o desligado (○) foi posto de lado de propósito.
    const k = novas.slice(0, -1).findIndex((x) => ehMarcador(x) && x.enabled !== false);
    if (k < 0) return;
    // O marcador fica com o que é dele (quantidade, "segue o geral", ficha
    // própria, sustentação, atitude, duração); a ficha arrastada entra nele.
    novas[k] = { ...novas[k], actorUuid: nova.actorUuid, actorName: nova.actorName || novas[k].actorName };
    novas.pop();
    encaixadas.push(nova.actorName || "criatura");
  });
  return encaixadas;
}

/** Hook preUpdateItem: a ficha arrastada ocupa o marcador. */
export function aoAtualizarItem(item, mudancas) {
  const depois = mudancas?.system?.actions ?? mudancas?.["system.actions"];
  if (!Array.isArray(depois)) return;
  const antes = item?.system?.actions;
  const nomes = encaixarNosMarcadores(antes, depois);
  if (nomes.length) {
    globalThis.ui?.notifications?.info(`${nomes.join(", ")}: no lugar do marcador (quantidade, duração e o resto dele).`);
  }
}

/**
 * Ficha do personagem: usar uma ação que só tem marcadores avisa que falta
 * a ficha. A ação segue normalmente (o resto dela — custo, rolagem — vale).
 */
export function ligarNaFicha(app, html) {
  const HE = globalThis.HTMLElement;
  const el = HE && app?.element instanceof HE ? app.element : (html?.[0] ?? html);
  if (!el?.addEventListener || el.dataset?.ligeiaInvocacao) return;
  el.dataset.ligeiaInvocacao = "1";
  el.addEventListener("click", (ev) => {
    const btn = ev.target?.closest?.('[data-action="itemRoll"]');
    if (!btn) return;
    const actor = app.document ?? app.actor;
    const item = actor?.items?.get(btn.closest("[data-item-id]")?.dataset?.itemId);
    const acao = item?.system?.actions?.[Number(btn.dataset.actionIndex ?? 0)];
    if (faltaFicha(acao)) {
      const quais = acao.summons.filter((x) => x && x.enabled !== false).map(requisitoDoMarcador).join("; ");
      globalThis.ui?.notifications?.warn(
        `${item.name}: falta a ficha da criatura (${quais}). Arraste-a para a ação, na ficha do item — sem ela, nada é invocado.`,
        { permanent: false },
      );
    }
    // O equipamento: nesta ação ou numa que ela dispara em cadeia (a Criar
    // rola e, dando certo, dispara a que faz o objeto surgir).
    const vazias = equipamentosQueFaltam(item, acao);
    if (vazias.length) {
      globalThis.ui?.notifications?.warn(
        `${item.name}: falta o equipamento (${vazias.join("; ")}). Arraste-o para a ação, na ficha do item — sem ele, nada é conjurado.`,
        { permanent: false },
      );
    }
  }, true);
}

/**
 * Os marcadores de equipamento ainda vazios desta ação e das que ela dispara
 * em cadeia no mesmo item — em qualquer profundidade: a Magia Material
 * dispara o teste, e o teste dispara a ação que faz o objeto surgir.
 */
export function equipamentosQueFaltam(item, acao) {
  const acoes = item?.system?.actions ?? [];
  const vistas = new Set();
  const fila = [acao];
  while (fila.length) {
    const a = fila.shift();
    if (!a || vistas.has(a)) continue;
    vistas.add(a);
    for (const c of a.chainActions ?? []) {
      if (c?.enabled === false) continue;
      const partes = String(c?.ref ?? "").split("|");
      if (partes[0] !== "action") continue;
      // Só as do mesmo item (pelo id; pelo nome, se o id não bater).
      if (partes[1] && item?.id && partes[1] !== item.id && partes.slice(3).join("|") !== item.name) continue;
      fila.push(acoes[Number(partes[2])]);
    }
  }
  return [...vistas].filter(faltaEquipamento)
    .flatMap((a) => a.itemSummons.filter((x) => x && x.enabled !== false).map(requisitoDoEquipamento));
}

/* ------------------------------------------------------------------ */
/*  Conjurável: marcador nas fichas das criaturas                      */
/* ------------------------------------------------------------------ */

/** A ficha está marcada como conjurável? */
export const ehConjuravel = (actor) => !!(actor?.getFlag?.(MODULE_ID, "conjuravel") ?? actor?.flags?.[MODULE_ID]?.conjuravel);

/** Liga/desliga o marcador de conjurável. @returns {Promise<boolean>} o novo estado */
export async function alternarConjuravel(actor) {
  const novo = !ehConjuravel(actor);
  if (novo) await actor.setFlag(MODULE_ID, "conjuravel", true);
  else await actor.unsetFlag(MODULE_ID, "conjuravel");
  return novo;
}

/** Botão 🐾 no cabeçalho da ficha (Narrador ou dono; nunca nas cópias conjuradas). */
export function botaoConjuravel(app, html) {
  const actor = app?.actor ?? app?.document;
  if (!actor || actor.documentName !== "Actor") return;
  if (!(globalThis.game?.user?.isGM || actor.isOwner)) return;
  if (actor.getFlag?.("ligeia-rpg", "summoned")) return;
  const HE = globalThis.HTMLElement;
  const el = HE && html instanceof HE ? html : html?.[0];
  const header = el?.closest?.(".app, .application")?.querySelector(".window-header")
    ?? el?.querySelector?.(".window-header") ?? app.element?.querySelector?.(".window-header");
  if (!header) return;
  let btn = header.querySelector(".ligeia-conjuravel-btn");
  if (!btn) {
    btn = document.createElement("button");
    btn.type = "button";
    btn.className = "header-control ligeia-conjuravel-btn";
    btn.innerHTML = '<i class="fa-solid fa-paw"></i>';
    btn.style.cssText = "flex:0; min-width:24px;";
    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      const ligado = await alternarConjuravel(actor);
      globalThis.ui?.notifications?.info(ligado
        ? `${actor.name} agora é conjurável: aparece no cardápio da Criação de Magias de qualquer conjurador.`
        : `${actor.name} deixou de ser conjurável.`);
    });
    const fechar = header.querySelector('[data-action="close"], .close');
    fechar ? header.insertBefore(btn, fechar) : header.appendChild(btn);
  }
  const ligado = ehConjuravel(actor);
  btn.title = ligado ? "Conjurável (clique para desmarcar)" : "Marcar como conjurável (Criação de Magias)";
  btn.style.opacity = ligado ? "1" : "0.45";
  btn.classList.toggle("ativo", ligado);
}

/* ------------------------------------------------------------------ */
/*  Aparição: a névoa na criatura invocada (14/12)                     */
/* ------------------------------------------------------------------ */

/** A configuração "Névoa ao aparecer a criatura invocada" está ligada? */
function aparicaoLigada() {
  try { return globalThis.game.settings.get(MODULE_ID, "aparicaoDaInvocacao") !== false; }
  catch (e) { return true; } // configuração ainda não registrada
}

/**
 * O item e a ação que invocaram o token, pela marca que o sistema põe nele
 * (`flags.ligeia-rpg.summon`: quem conjurou, o nome do item, o da ação).
 */
export async function origemDaInvocacao(marca, buscar = globalThis.fromUuid) {
  if (!marca?.summonerUuid || typeof buscar !== "function") return null;
  let quem = null;
  try { quem = await buscar(marca.summonerUuid); } catch (e) { return null; }
  const ator = quem?.actor ?? quem;
  for (const item of ator?.items ?? []) {
    if (item?.name !== marca.itemName) continue;
    const acao = (item.system?.actions ?? []).find((a) => a?.label === marca.actionLabel);
    if (acao) return { ator, item, acao };
  }
  return null;
}

/**
 * Ao criar um token invocado: a névoa da aparição, em cada tela que mostra a
 * cena dele — cada cliente toca a sua (localmente), então quem olha outra
 * cena não fica com um efeito perdido, e o token escondido só o Mestre vê.
 * Sem Sequencer, sem o arquivo no JB2A, com a configuração ou a animação da
 * ação desligada: nada.
 * @returns {Promise<boolean>} tocou?
 */
export async function aparicaoAoCriarToken(doc) {
  const g = globalThis;
  // (lida direto das flags: o gancho roda em toda criação de token, e o
  // getFlag recusaria um escopo de sistema que não estivesse ativo)
  const marca = doc?.flags?.["ligeia-rpg"]?.summon;
  if (!marca || !aparicaoLigada()) return false;
  const cena = g.canvas?.scene;
  if (!cena || (doc.parent?.id && cena.id !== doc.parent.id)) return false;
  if (doc.hidden && !g.game?.user?.isGM) return false;
  const db = g.Sequencer?.Database;
  if (!db || typeof g.Sequence !== "function") return false;
  const origem = await origemDaInvocacao(marca);
  const ap = origem && aparicaoDaInvocacao(origem.item, origem.acao);
  if (!ap) return false;
  const arquivo = caminhosDaAparicao(ap).find((c) => { try { return existeNoSequencer(c, db); } catch (e) { return false; } });
  if (!arquivo) return false;
  const gs = Number(g.canvas?.grid?.size) || Number(doc.parent?.grid?.size) || 100;
  const w = (Number(doc.width) || 1) * gs;
  const h = (Number(doc.height) || 1) * gs;
  try {
    const seq = new g.Sequence();
    seq.effect()
      .file(arquivo)
      .atLocation({ x: (Number(doc.x) || 0) + w / 2, y: (Number(doc.y) || 0) + h / 2 })
      .size(Math.max(w, h) * (ap.escala ?? 1.75))
      .locally();
    // O som da névoa chegando (PSFX), no volume da ação de invocar e no geral
    // da ficha de quem invocou — como o sistema faz com as animações.
    const som = ap.som && SONS[ap.som];
    if (som && sonsLigados(g) && psfxPresente(g) && existeNoSequencer(som.caminho, db) && typeof seq.sound === "function") {
      const vol = (v, padrao) => { const n = Number(v); return v === "" || v == null || !Number.isFinite(n) ? padrao : Math.max(0, Math.min(1, n)); };
      const volume = som.volume * vol(origem.acao.animVolume, 0.8) * vol(origem.ator?.system?.animVolume, 1);
      if (volume > 0) seq.sound().file(som.caminho).volume(volume).locally();
    }
    seq.play()?.catch?.((e) => console.warn("Ligeia — Livro do Jogador | a aparição da criatura invocada falhou:", e));
    return true;
  } catch (e) {
    console.warn("Ligeia — Livro do Jogador | não foi possível tocar a aparição da criatura invocada:", e);
    return false;
  }
}

globalThis.Hooks?.once?.("init", () => {
  globalThis.game.settings.register(MODULE_ID, "aparicaoDaInvocacao", {
    name: "Névoa ao aparecer a criatura invocada (krucigon)",
    hint: "A criatura que a Invocar (krucigon) — ou uma magia criada a partir dela — traz para o mapa chega "
      + "envolta na névoa do Passo Nebuloso (Misty Step, do JB2A), assim que o token aparece. Precisa do "
      + "Sequencer e do JB2A. É parte da animação padrão da ação de invocar: na ficha da magia, desligá-la "
      + "(●/○) ou marcar \"Sem animação\" nela desliga a névoa, e com uma animação puxada do item a névoa não toca.",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
  });
});
globalThis.Hooks?.on?.("createToken", (doc) => { aparicaoAoCriarToken(doc); });
globalThis.Hooks?.on?.("preUpdateItem", (item, mudancas) => aoAtualizarItem(item, mudancas));
globalThis.Hooks?.on?.("renderActorSheetV2", botaoConjuravel);
globalThis.Hooks?.on?.("renderActorSheet", botaoConjuravel);
globalThis.Hooks?.on?.("renderActorSheetV2", ligarNaFicha);
globalThis.Hooks?.on?.("renderActorSheet", ligarNaFicha);
globalThis.Hooks?.once?.("ready", () => {
  const mod = globalThis.game?.modules?.get(MODULE_ID);
  if (mod) mod.api = Object.assign(mod.api ?? {}, { encaixarNosMarcadores, faltaFicha, faltaEquipamento, ehConjuravel, alternarConjuravel, aparicaoAoCriarToken });
});
