/**
 * LIGEIA — O ATRIBUTO DO NÍVEL (Livro do Jogador)
 * ===========================================================================
 * Pedido de 27/12 (11:57): quando o personagem SOBE DE NÍVEL PELO XP DE
 * PROGRESSO, aparece uma caixa para subir UM atributo em +1. Nenhum atributo
 * passa de 5. O sistema acerta o nível sozinho quando o XP cruza a marca da
 * tabela (100, 210, 330, 460, 600).
 *
 * Cada nível ganho dá um aumento. Quem pula dois níveis de uma vez escolhe
 * duas vezes, uma caixa depois da outra, e pode subir o mesmo atributo.
 *
 * COMO O MÓDULO CONTA (flags.ligeia-livro-do-jogador.atributosDoNivel):
 *  - nivel: até que nível os aumentos já foram dados (usados ou não);
 *  - pendentes: quantos aumentos ainda esperam a escolha.
 *
 * A conta é feita na atualização que muda o XP. Ela roda em preUpdateActor,
 * no cliente de quem mudou o XP, e vai na mesma atualização. O nível que
 * conta é o que o XP dá pela tabela do sistema (a conta do levelForXp), o de
 * antes e o de depois — não depende da ordem dos ganchos. Então:
 *  - o nível subiu acima da marca: +1 aumento por nível, e a marca sobe;
 *  - o XP desceu (um engano corrigido): os aumentos ainda não usados saem,
 *    até o nível novo. Os já usados ficam, e a marca não desce abaixo
 *    deles — voltar a subir não dá outro aumento pelo mesmo nível;
 *  - ficha de antes desta versão (sem a marca): a conta parte do nível que
 *    o XP dela dá. Os níveis ganhos antes não dão aumento.
 * O nível corrigido à mão pelo Mestre não dá nem tira aumento: é o XP que
 * manda.
 *
 * QUEM ESCOLHE: só uma tela abre a caixa.
 *  - O jogador dono da ficha que está conectado (o que tem a ficha como
 *    personagem dele, primeiro).
 *  - Se a ficha tem jogador dono, mas ele está fora, a escolha espera: a
 *    caixa abre quando ele entrar.
 *  - Ficha sem jogador dono: o Mestre.
 * "Agora não" guarda o aumento. O botão ↑ na barra da ficha mostra quantos
 * aumentos esperam e abre a caixa de novo, para quem é dono da ficha (o
 * Mestre também).
 *
 * Com todos os atributos em 5 não há o que subir: o aumento se perde, com o
 * aviso.
 *
 * As funções exportadas não dependem do Foundry (testes em Node).
 */

import { ATRIBUTOS, ATRIBUTO_MAX } from "./criacao.mjs";
import { tabelaDeNiveis } from "./evolucao.mjs";

const MODULE_ID = "ligeia-livro-do-jogador";
/** O nome da flag da marca. */
export const CAMPO_DO_NIVEL = "atributosDoNivel";
const CAMINHO = `flags.${MODULE_ID}.${CAMPO_DO_NIVEL}`;

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Lê um caminho com ponto (no objeto expandido ou na chave achatada). */
function lerCaminho(o, caminho) {
  if (o && Object.prototype.hasOwnProperty.call(o, caminho)) return o[caminho];
  return caminho.split(".").reduce((x, k) => (x === undefined || x === null ? undefined : x[k]), o);
}
const temCaminho = (o, caminho) => lerCaminho(o, caminho) !== undefined;
/** Escreve um caminho com ponto (como o foundry.utils.setProperty). */
function escreverCaminho(o, caminho, valor) {
  const f = globalThis.foundry?.utils?.setProperty;
  if (typeof f === "function") return f(o, caminho, valor);
  const partes = caminho.split(".");
  let alvo = o;
  for (const p of partes.slice(0, -1)) alvo = (alvo[p] ??= {});
  alvo[partes.at(-1)] = valor;
  return true;
}

/** O nível que o XP de progresso dá, pela tabela do sistema (a conta do levelForXp). */
export function nivelDoXp(xp) {
  const pontos = Math.max(0, Number(xp) || 0);
  const tabela = tabelaDeNiveis();
  if (!tabela.length) return 1;
  let nivel = tabela[0][0];
  for (const [n, exigido] of tabela) if (pontos >= exigido) nivel = n;
  return nivel;
}

/** A marca da ficha: { nivel, pendentes } — ou null, na ficha de antes desta versão. */
export function marcaDoNivel(actor) {
  const f = actor?.flags?.[MODULE_ID]?.[CAMPO_DO_NIVEL];
  if (!f || typeof f !== "object") return null;
  return {
    nivel: Math.max(1, Math.floor(Number(f.nivel) || 1)),
    pendentes: Math.max(0, Math.floor(Number(f.pendentes) || 0)),
  };
}

/** Quantos aumentos de atributo esperam a escolha. */
export const aumentosPendentes = (actor) => marcaDoNivel(actor)?.pendentes ?? 0;

/**
 * A marca nova depois de uma mudança no XP: { nivel, pendentes } — ou null,
 * quando nada muda (não é personagem, o XP não veio na mudança, o XP não
 * cruzou marca nenhuma da tabela). Os níveis são os que o XP dá, antes e
 * depois — o nível corrigido à mão pelo Mestre não entra na conta.
 */
export function marcaDepoisDoXp(actor, changes) {
  if (actor?.type !== "personagem") return null;
  if (!temCaminho(changes, "system.details.xp")) return null;
  const antes = nivelDoXp(actor.system?.details?.xp);
  const depois = nivelDoXp(lerCaminho(changes, "system.details.xp"));
  if (depois === antes) return null;
  const atual = marcaDoNivel(actor);
  const marca = atual?.nivel ?? antes;
  const pendentes = atual?.pendentes ?? 0;
  if (depois > marca) return { nivel: depois, pendentes: pendentes + (depois - marca) };
  if (depois < marca) {
    // O XP desceu: saem os aumentos ainda não usados (até o nível novo); os usados ficam contados.
    const tirar = Math.min(pendentes, marca - depois);
    // Sem a marca ainda, ela passa a guardar o nível de agora: subir de novo até ele não dá aumento.
    if (tirar > 0 || !atual) return { nivel: marca - tirar, pendentes: pendentes - tirar };
  }
  return null;
}

/**
 * O gancho preUpdateActor: põe a marca nova na própria mudança (uma
 * atualização só). Roda no cliente de quem mudou o XP.
 */
export function marcarNaMudanca(actor, changes) {
  const nova = marcaDepoisDoXp(actor, changes);
  if (nova) escreverCaminho(changes, CAMINHO, nova);
  return nova;
}

/** É dono da ficha? (o testUserPermission do Foundry; nos testes, a ownership). */
function eDono(actor, user) {
  if (!user) return false;
  if (typeof actor?.testUserPermission === "function") return actor.testUserPermission(user, "OWNER");
  const nivel = actor?.ownership?.[user.id] ?? actor?.ownership?.default ?? 0;
  return !!user.isGM || nivel >= 3;
}

/**
 * Quem escolhe o atributo — um só, para a caixa não abrir em duas telas:
 *  - um jogador dono da ficha que está conectado (primeiro, o que a tem como
 *    personagem dele);
 *  - se a ficha tem jogador dono, mas nenhum está conectado, ninguém por
 *    ora: a caixa abre quando ele entrar;
 *  - ficha sem jogador dono: o Mestre conectado.
 */
export function quemEscolhe(actor, users, { eu = null } = {}) {
  const lista = [...(users ?? [])];
  // Quem está nesta tela conta como conectado (na entrada no mundo, a marca de conectado pode chegar depois).
  const ativo = (u) => !!u?.active || (!!eu && u?.id === eu);
  const jogadores = lista.filter((u) => !u.isGM && eDono(actor, u));
  if (jogadores.length) {
    const ativos = jogadores.filter(ativo);
    const id = actor?.id ?? actor?._id;
    return ativos.find((u) => u.character && (u.character === actor || u.character.id === id)) ?? ativos[0] ?? null;
  }
  return lista.find((u) => u.isGM && ativo(u)) ?? null;
}

/** Os atributos da ficha: chave, nome, para que serve, o valor e se ainda sobe (abaixo de 5). */
export function atributosDaFicha(actor) {
  return ATRIBUTOS.map(([k, nome, uso]) => {
    const valor = Math.floor(Number(actor?.system?.attributes?.[k]?.value) || 0);
    return { k, nome, uso, valor, sobe: valor < ATRIBUTO_MAX };
  });
}

/** O conteúdo da caixa: um botão de rádio por atributo; os que estão em 5, apagados. */
export function conteudoDaCaixa(actor) {
  const pendentes = aumentosPendentes(actor);
  const nivel = Number(actor?.system?.details?.level) || 1;
  const attrs = atributosDaFicha(actor);
  const primeiro = attrs.find((a) => a.sobe)?.k;
  const linhas = attrs.map((a) => `
      <label class="ligeia-nivel-attr ${a.sobe ? "" : "no-maximo"}" style="display:flex;gap:8px;align-items:center;padding:3px 0;${a.sobe ? "" : "opacity:0.5;"}">
        <input type="radio" name="atributo" value="${a.k}" ${a.sobe ? "" : "disabled"} ${a.k === primeiro ? "checked" : ""}>
        <span style="flex:1"><b>${esc(a.nome)}</b> <small>— ${esc(a.uso)}</small></span>
        <span>${a.sobe ? `${a.valor} → <b>${a.valor + 1}</b>` : `${a.valor} <small>(no máximo)</small>`}</span>
      </label>`).join("");
  return `<div class="ligeia-nivel-caixa">
      <p><b>${esc(actor?.name)}</b> chegou ao <b>nível ${nivel}</b>! Suba um atributo em +1 — nenhum passa de ${ATRIBUTO_MAX}.</p>
      ${pendentes > 1 ? `<p><em>${pendentes} aumentos por escolher (um por nível ganho): depois deste, vem o próximo.</em></p>` : ""}
      ${linhas}
      <p class="cr-dica" style="opacity:0.75;font-size:0.9em"><em>"Agora não" guarda o aumento: o botão ↑ na barra da ficha abre esta caixa de novo.</em></p>
    </div>`;
}

/**
 * Sobe o atributo em +1 e gasta um aumento (uma atualização só), com a
 * mensagem no chat. Recusa acima de 5, sem aumento pendente ou atributo que
 * não existe: null.
 */
export async function aplicarAumento(actor, k) {
  const a = atributosDaFicha(actor).find((x) => x.k === k);
  const marca = marcaDoNivel(actor);
  if (!a || !a.sobe || !marca || marca.pendentes <= 0) return null;
  await actor.update({
    [`system.attributes.${k}.value`]: a.valor + 1,
    [CAMINHO]: { nivel: marca.nivel, pendentes: marca.pendentes - 1 },
  });
  const nivel = Number(actor.system?.details?.level) || marca.nivel;
  globalThis.ui?.notifications?.info?.(`${actor.name}: ${a.nome} ${a.valor} → ${a.valor + 1}.`);
  const CM = globalThis.ChatMessage;
  if (typeof CM?.create === "function") {
    await CM.create({
      speaker: CM.getSpeaker?.({ actor }) ?? { alias: actor.name },
      content: `<div class="ligeia-nivel-msg"><b>${esc(actor.name)}</b> subiu para o <b>nível ${nivel}</b>: ${esc(a.nome)} ${a.valor} → <b>${a.valor + 1}</b>.</div>`,
    });
  }
  return { k, de: a.valor, para: a.valor + 1 };
}

/**
 * A caixa de UM aumento. Com todos os atributos em 5, não abre: o aumento
 * se perde (com o aviso). "Agora não" (ou fechar): null, e o aumento fica.
 */
export async function perguntarAtributo(actor, { DialogV2 = globalThis.foundry?.applications?.api?.DialogV2 } = {}) {
  const marca = marcaDoNivel(actor);
  if (!marca || marca.pendentes <= 0) return null;
  if (!atributosDaFicha(actor).some((a) => a.sobe)) {
    await actor.update({ [CAMINHO]: { nivel: marca.nivel, pendentes: 0 } });
    globalThis.ui?.notifications?.warn?.(`${actor.name}: todos os atributos já estão em ${ATRIBUTO_MAX} — o aumento do nível não tem onde entrar.`);
    return null;
  }
  if (typeof DialogV2?.wait !== "function") return null;
  const escolhido = (button, dialog) => button?.form?.elements?.atributo?.value
    || (dialog?.element ?? dialog)?.querySelector?.('input[name="atributo"]:checked')?.value || null;
  const k = await DialogV2.wait({
    window: { title: `${actor.name} subiu de nível`, icon: "fa-solid fa-circle-up" },
    content: conteudoDaCaixa(actor),
    buttons: [
      { action: "subir", label: "Subir", icon: "fa-solid fa-arrow-up", default: true, callback: (ev, button, dialog) => escolhido(button, dialog) },
      { action: "depois", label: "Agora não", icon: "fa-solid fa-clock", callback: () => null },
    ],
    rejectClose: false,
    close: () => null,
  }).catch(() => null);
  if (!k) return null;
  return aplicarAumento(actor, k);
}

/** As fichas com a caixa aberta nesta tela (a mesma ficha não abre duas). */
const ABERTAS = new Set();
const chaveDa = (actor) => actor?.uuid ?? actor?.id ?? actor;

/**
 * Abre as caixas da ficha, uma depois da outra, enquanto houver aumento e a
 * pessoa escolher. Com quem: so = "quemEscolhe" (o gancho e a entrada no
 * mundo — só a tela de quem escolhe abre); "eu" (o botão da ficha — quem
 * clicou).
 */
export async function abrirCaixasDoNivel(actor, { so = "quemEscolhe", g = globalThis.game, DialogV2 } = {}) {
  if (!actor || actor.type !== "personagem" || aumentosPendentes(actor) <= 0) return 0;
  if (so === "quemEscolhe") {
    const quem = quemEscolhe(actor, g?.users, { eu: g?.user?.id });
    if (!quem || quem.id !== g?.user?.id) return 0;
  }
  const chave = chaveDa(actor);
  if (ABERTAS.has(chave)) return 0;
  ABERTAS.add(chave);
  let feitos = 0;
  try {
    while (aumentosPendentes(actor) > 0) {
      const r = await perguntarAtributo(actor, DialogV2 ? { DialogV2 } : undefined);
      if (!r) break;
      feitos += 1;
    }
  } finally {
    ABERTAS.delete(chave);
  }
  return feitos;
}

/** O gancho updateActor: a marca mudou com aumento por escolher — a tela de quem escolhe abre a caixa. */
export function aoAtualizarFicha(actor, changes, g = globalThis.game) {
  if (!temCaminho(changes, CAMINHO) || aumentosPendentes(actor) <= 0) return null;
  return abrirCaixasDoNivel(actor, { g });
}

/** Ao entrar no mundo: as fichas com aumento por escolher, desta pessoa, uma de cada vez. */
export async function aoEntrarNoMundo(g = globalThis.game) {
  let feitos = 0;
  for (const actor of [...(g?.actors ?? [])]) {
    if (actor?.type === "personagem" && aumentosPendentes(actor) > 0) feitos += await abrirCaixasDoNivel(actor, { g });
  }
  return feitos;
}

/** O botão ↑ na barra da ficha do personagem, com quantos aumentos esperam (só com algum, e para quem é dono). */
export function inserirBotaoDoNivel(app, html) {
  const doc = app?.actor ?? app?.document;
  if (!doc || doc.documentName !== "Actor" || doc.type !== "personagem" || !doc.isOwner) return null;
  const el = html instanceof (globalThis.HTMLElement ?? class {}) ? html : html?.[0] ?? html;
  const header = el?.closest?.(".app, .application")?.querySelector?.(".window-header")
    ?? el?.querySelector?.(".window-header")
    ?? app.element?.querySelector?.(".window-header");
  if (!header) return null;
  header.querySelector?.(".ligeia-nivel-btn")?.remove?.();
  const n = aumentosPendentes(doc);
  if (n <= 0) return null;
  const btn = globalThis.document.createElement("button");
  btn.type = "button";
  btn.className = "header-control ligeia-nivel-btn";
  btn.title = `${n === 1 ? "1 aumento de atributo" : `${n} aumentos de atributo`} do nível por escolher (Livro do Jogador)`;
  btn.innerHTML = `<i class="fa-solid fa-circle-up"></i> ${n}`;
  btn.style.cssText = "flex:0; min-width:24px; white-space:nowrap; color: var(--color-warm-1, #e8a33d);";
  btn.addEventListener?.("click", (ev) => { ev?.preventDefault?.(); abrirCaixasDoNivel(doc, { so: "eu" }); });
  const antesDe = header.querySelector?.(".ligeia-evolucao-btn, .ligeia-criacao-btn, [data-action=\"close\"], .close");
  if (antesDe) header.insertBefore(btn, antesDe);
  else header.appendChild(btn);
  return btn;
}

globalThis.Hooks?.on?.("preUpdateActor", (actor, changes) => { marcarNaMudanca(actor, changes); });
globalThis.Hooks?.on?.("updateActor", (actor, changes) => { aoAtualizarFicha(actor, changes); });
globalThis.Hooks?.once?.("ready", () => { aoEntrarNoMundo(); });
globalThis.Hooks?.on?.("renderActorSheet", inserirBotaoDoNivel);
globalThis.Hooks?.on?.("renderActorSheetV2", inserirBotaoDoNivel);
