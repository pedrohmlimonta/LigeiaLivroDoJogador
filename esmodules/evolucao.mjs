/**
 * LIGEIA — EVOLUÇÃO: COMPRAR HABILIDADES COM O XP DE PROGRESSO (Livro do Jogador)
 * ===========================================================================
 * Um botão na ficha do personagem (ao lado do da Criação Rápida) abre uma
 * janela como a da criação, para a evolução do personagem: comprar
 * habilidades novas e subir o nível das que a ficha já tem, com o XP de
 * PROGRESSO — o da ficha (details.xp), menos o que já saiu dele.
 *
 *   - NA SUA FICHA: as habilidades que o personagem tem, com o nível e os
 *     botões de subir (Avançado, Épico), cada um com o preço;
 *   - DAS SUAS LISTAS: as das listas da raça, da herança, da vocação — a
 *     lista inicial E a Lista de Progressão: com o XP de progresso, a de
 *     progressão tem o preço normal — e da nação ou organização;
 *   - FORA DAS LISTAS: o resto, pelo dobro.
 * Sem complicações: elas só dão XP de criação, que é da criação.
 *
 * As compras e as subidas vão para uma lista (como a das escolhidas na
 * criação), com o total e o que sobra; "Comprar" põe na ficha:
 *   - a habilidade nova no nível escolhido, paga com o XP de progresso em
 *     todos os níveis (xpSource "", e o Avançado e o Épico herdando);
 *   - a subida, com o XP de progresso no degrau novo (xpSourceA/xpSourceE "")
 *     — sem a pergunta de bolso que o sistema faz ao subir o nível na ficha,
 *     porque aqui o bolso já foi escolhido (ver dispensarPerguntaDoBolso).
 *
 * O PREÇO é a conta do sistema (helpers/xp.mjs: skillStepCosts) no bolso de
 * progresso: cada nível custa o seu preço cheio e os níveis somam; fora de
 * todas as listas, o dobro; a habilidade-chave da vocação: o Básico de
 * graça, o Avançado e o Épico pelo preço de uma habilidade da lista (o
 * sistema de 27/12 — antes, nível nenhum dela custava); a habilidade
 * concedida por um efeito não se compra nem sobe. O XP de progresso que já
 * saiu é a soma, nas habilidades da ficha, dos degraus pagos com ele — como
 * computeXpSpent.
 *
 * A ESCOLA ARCANA se compra várias vezes, uma por palavra (27/12): a chave
 * do Mago é uma; as outras, da lista do Mago, pelo preço normal — e cada uma
 * pede a Palavra Arcana dela, na ficha ou na mesma compra (no NPC, só o
 * aviso). As outras chaves de escolha (Pacto, Primeiro Aspecto, Juramento,
 * Presa de Caça), uma vez só.
 *
 * NA FICHA DE NPC (o sistema não dá XP a NPCs), a mesma janela não tem
 * limite: os preços aparecem como referência — o que um personagem pagaria
 * com o XP de progresso —, nada fica apagado e nada é desfeito; a barra
 * mostra o custo de referência da compra e quanto valem as habilidades que o
 * NPC já tem.
 *
 * As funções exportadas não dependem do Foundry (testes em Node).
 */

import { aspectoDe, carregarCatalogo, custoDoNivel, dadosParaCriar, ehNpc, ESTILO, FICHAS_COM_CRIACAO, normalizarNome, palavraDaHabilidade, regrasDeXp, soEpica, temAvancado } from "./criacao.mjs";
import { aplicarEscolhaDaChave, daFamilia, eChaveDeEscolha, familiaDaChave, familiaJaTomada, familiasDeUmaSo, subgrupoDe } from "./chaves.mjs";

const MODULE_ID = "ligeia-livro-do-jogador";

/** Os degraus, na ordem em que se sobem. */
export const NIVEIS = ["B", "A", "E"];
export const NOME_DO_NIVEL = { B: "Básico", A: "Avançado", E: "Épico" };
/** As definições cujas listas dão acesso (collectAccessLists do sistema: a carreira não entra). */
const TIPOS_DE_LISTA = ["raca", "heranca", "vocacao", "organizacao"];
/** O nome curto de cada bolso, como a ficha mostra. */
export const BOLSO_CURTO = { "": "progresso", creation: "criação", race: "raça" };

const esc = (s) => (globalThis.foundry?.utils?.escapeHTML ? globalThis.foundry.utils.escapeHTML(String(s ?? "")) : String(s ?? "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"));
const semAcento = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const semTags = (h) => String(h ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

/** Os itens de uma ficha (Collection do Foundry ou lista). */
export const itensDe = (actor) => [...(actor?.items ?? [])];
/** Um item da ficha pelo id. */
export const itemDaFicha = (actor, id) => actor?.items?.get?.(id) ?? itensDe(actor).find((i) => i.id === id) ?? null;

/* ------------------------------------------------------------------ */
/*  As listas e o preço (a conta do sistema, no bolso de progresso)    */
/* ------------------------------------------------------------------ */

/**
 * As listas da FICHA: o acesso (a lista inicial de cada definição e a Lista
 * de Progressão da vocação — o que o sistema lê em collectAccessLists), as de
 * progressão, as chaves das vocações e, para a janela, de onde vem cada uma.
 */
export function contextoDaFicha(actor) {
  const acesso = new Set();
  const progressao = new Set();
  const chaves = new Set();
  // As chaves por escolher: a vocação ainda guarda a genérica ("Pacto [Único]").
  const abertas = new Set();
  const origem = new Map();
  const marcar = (nome, rotulo) => {
    const n = normalizarNome(nome);
    if (!n) return;
    acesso.add(n);
    if (!origem.has(n)) origem.set(n, []);
    if (!origem.get(n).includes(rotulo)) origem.get(n).push(rotulo);
  };
  for (const d of itensDe(actor)) {
    if (!TIPOS_DE_LISTA.includes(d.type)) continue;
    for (const n of d.system?.skillList ?? []) marcar(n, d.name);
    for (const n of d.system?.progressionList ?? []) marcar(n, `${d.name} · progressão`);
    if (d.type !== "vocacao") continue;
    for (const n of d.system?.progressionList ?? []) progressao.add(normalizarNome(n));
    for (const k of d.system?.keySkills ?? []) {
      if (!k?.name) continue;
      chaves.add(normalizarNome(k.name));
      const familia = familiaDaChave(k.name);
      if (familia) abertas.add(familia);
    }
  }
  return { acesso, progressao, chaves, abertas, origem };
}

/**
 * A família da chave por escolher de que a habilidade é uma opção ("Pacto
 * [Abissal]" com o Bruxo ainda em "Pacto [Único]" → "Pacto"), ou "". A
 * primeira opção comprada vira a chave da vocação — de graça, como quando se
 * arrasta a opção para a ficha.
 */
export function chaveAbertaDe(hab, ctx) {
  for (const f of ctx?.abertas ?? []) if (daFamilia(hab?.name, f)) return f;
  return "";
}

/**
 * O preço de UM degrau pago com um bolso — a regra de skillStepCosts: o
 * preço cheio do nível; o dobro fora de todas as listas (menos no XP de
 * raça) e, no XP de criação, na de progressão. A chave (ou a opção que vira
 * a chave: comoChave): o Básico de graça; o Avançado e o Épico, o preço de
 * uma habilidade da lista — ela conta como da lista, nunca dobra por "fora"
 * (o sistema de 27/12).
 */
export function precoDoDegrau(hab, ctx, nivel, bolso = "", { comoChave = false } = {}) {
  const n = normalizarNome(hab?.name);
  const base = custoDoNivel(hab, nivel);
  const chave = comoChave || ctx.chaves.has(n);
  if (chave && nivel === "B") return { nivel, bolso, base, mult: 0, total: 0, motivo: comoChave ? "vira a chave" : "chave" };
  const fora = !chave && !ctx.acesso.has(n) && bolso !== "race";
  const progCriacao = ctx.progressao.has(n) && bolso === "creation";
  const mult = fora || progCriacao ? regrasDeXp().offListMultiplier : 1;
  const motivo = fora ? "fora das listas" : progCriacao ? "de progressão, na criação" : "";
  return { nivel, bolso, base, mult, total: base * mult, motivo };
}

/** De qual bolso saiu um degrau de uma habilidade da ficha (xpSourceOfStep do sistema). */
export function bolsoDoDegrau(item, nivel) {
  const s = item?.system ?? {};
  const base = s.xpSource || "";
  if (nivel === "B") return base;
  const bruto = nivel === "A" ? s.xpSourceA : s.xpSourceE;
  if (bruto === undefined || bruto === null || bruto === "inherit") return base;
  return bruto || "";
}

/** O que as habilidades da ficha já tiraram de cada bolso (computeXpSpent do sistema). */
export function gastoDaFicha(actor, ctx = contextoDaFicha(actor)) {
  const porBolso = { "": 0, creation: 0, race: 0 };
  for (const item of itensDe(actor)) {
    if (item.type !== "habilidade" || item.system?.granted?.enabled) continue;
    const ate = Math.max(0, NIVEIS.indexOf(item.system?.level || "B"));
    for (let i = 0; i <= ate; i++) {
      const lv = NIVEIS[i];
      const bolso = bolsoDoDegrau(item, lv);
      porBolso[bolso] = (porBolso[bolso] ?? 0) + precoDoDegrau(item, ctx, lv, bolso).total;
    }
  }
  return porBolso;
}

/** O XP de progresso da ficha: o total (o da ficha), o que já saiu e o que resta. */
export function xpDeProgresso(actor, ctx = contextoDaFicha(actor)) {
  const total = Number(actor?.system?.details?.xp) || 0;
  const gasto = gastoDaFicha(actor, ctx)[""] || 0;
  return { total, gasto, resta: total - gasto };
}

/** O que as habilidades da ficha valem em XP, somados os bolsos (a referência de um NPC). */
export function valorDasHabilidades(actor, ctx = contextoDaFicha(actor)) {
  return Object.values(gastoDaFicha(actor, ctx)).reduce((t, v) => t + (Number(v) || 0), 0);
}

/** A tabela de níveis do sistema (CONFIG.LIGEIA.xpTable), em pares [nível, XP]. */
export function tabelaDeNiveis() {
  const t = globalThis.CONFIG?.LIGEIA?.xpTable ?? { 1: 0, 2: 100, 3: 210, 4: 330, 5: 460, 6: 600 };
  return Object.entries(t).map(([n, x]) => [Number(n), Number(x)])
    .filter(([n, x]) => Number.isFinite(n) && Number.isFinite(x)).sort((a, b) => a[1] - b[1]);
}

/** O próximo nível pelo XP de progresso (null no último). */
export function proximoNivel(xp) {
  const pontos = Math.max(0, Number(xp) || 0);
  for (const [nivel, em] of tabelaDeNiveis()) if (pontos < em) return { nivel, em, falta: em - pontos };
  return null;
}

/** A habilidade tem um Épico de verdade (com texto e preço)? */
export function temEpico(hab) {
  const texto = semTags(hab?.system?.descSpecial);
  return !!texto && texto !== "—" && texto !== "-" && custoDoNivel(hab, "E") > 0;
}

/**
 * Os níveis em que a habilidade existe: o Básico; o Avançado, se ela tem um;
 * o Épico, se tem um (depois do Avançado). A que só existe no Épico (as das
 * carreiras) só se compra nele.
 */
export function niveisDe(hab) {
  if (soEpica(hab)) return ["E"];
  const out = ["B"];
  if (temAvancado(hab)) {
    out.push("A");
    if (temEpico(hab)) out.push("E");
  }
  return out;
}

/** O nível em que um botão de compra compra: o pedido, ou o mais alto que a habilidade tem abaixo dele. */
export function nivelDaCompraPara(hab, pedido = "B") {
  const niveis = niveisDe(hab);
  if (niveis.includes(pedido)) return pedido;
  const ate = NIVEIS.indexOf(pedido);
  const abaixo = niveis.filter((n) => NIVEIS.indexOf(n) <= ate);
  return abaixo.length ? abaixo[abaixo.length - 1] : niveis[0];
}

/**
 * Comprar uma habilidade nova até o nível, com o XP de progresso: os degraus
 * e o total. comoChave: a opção que vira a chave da vocação — o Básico de
 * graça; o Avançado e o Épico, o preço da lista.
 */
export function custoDaCompra(hab, ctx, nivel = "B", { comoChave = false } = {}) {
  const ate = Math.max(0, NIVEIS.indexOf(nivel));
  const passos = NIVEIS.slice(0, ate + 1).map((lv) => precoDoDegrau(hab, ctx, lv, "", { comoChave }));
  return { passos, total: passos.reduce((t, p) => t + p.total, 0) };
}

/** Os degraus novos de uma subida: os de cima do nível atual até o pedido. */
export function degrausDaSubida(item, para) {
  const de = NIVEIS.indexOf(item?.system?.level || "B");
  const ate = NIVEIS.indexOf(para);
  return de < 0 || ate <= de ? [] : NIVEIS.slice(de + 1, ate + 1);
}

/** Subir uma habilidade da ficha até o nível, com o XP de progresso: os degraus novos e o total. */
export function custoDaSubida(item, ctx, para) {
  const passos = degrausDaSubida(item, para).map((lv) => precoDoDegrau(item, ctx, lv, ""));
  return { passos, total: passos.reduce((t, p) => t + p.total, 0) };
}

/** Os níveis a que uma habilidade da ficha ainda sobe (nenhum, se concedida ou se é a chave por escolher). */
export function proximosNiveis(item) {
  if (item?.system?.granted?.enabled || eChaveDeEscolha(item?.name)) return [];
  const niveis = niveisDe(item);
  const i = niveis.indexOf(item?.system?.level || "B");
  return i < 0 ? [] : niveis.slice(i + 1);
}

/* ------------------------------------------------------------------ */
/*  O que a janela oferece                                             */
/* ------------------------------------------------------------------ */

/** "Primeiro Aspecto", "Segundo Aspecto", "Terceiro Aspecto": um de cada. */
const ASPECTO = /^(primeiro|segundo|terceiro) aspecto$/;

/**
 * As famílias de que o personagem tem UMA só: as chaves de escolha das
 * vocações (o Pacto, o Primeiro Aspecto, o Juramento, a Presa de Caça — a do
 * compêndio e a da ficha; a Escola Arcana não, que se compra uma por
 * palavra: ver escolhaUnica) e o Segundo e o Terceiro Aspecto.
 */
export function familiasUnicas(cat, actor = null) {
  return familiasDeUmaSo([...(cat?.vocacoes ?? []), ...itensDe(actor).filter((i) => i.type === "vocacao")]);
}

/** O estado novo da janela: o carrinho vazio. */
export function estadoDaEvolucao() {
  return {
    compras: [], // { chave, nivel }
    subidas: [], // { itemId, para }
    nivelDaCompra: "B",
    busca: { ficha: "", listas: "", fora: "" },
  };
}

/**
 * As habilidades que a evolução oferece, separadas em "das listas" e "fora
 * das listas". Ficam de fora as que a ficha tem e as que já estão na compra,
 * as chaves da vocação, as outras opções de uma família de uma só (outro
 * Pacto, outro Primeiro Aspecto, outro Juramento, outra Presa de Caça — a
 * Escola Arcana não: as outras escolas ficam) e um aspecto que o personagem
 * já tem (não se repete no Segundo nem no Terceiro).
 */
export function habilidadesParaEvoluir(actor, cat, estado, ctx = contextoDaFicha(actor)) {
  const daFicha = itensDe(actor).filter((i) => i.type === "habilidade").map((i) => i.name);
  const doCarrinho = (estado?.compras ?? []).map((c) => cat.porChave.get(c.chave)?.name).filter(Boolean);
  const nomes = [...daFicha, ...doCarrinho];
  const tem = new Set(nomes.map(normalizarNome));
  const aspectos = new Set(nomes.map(aspectoDe).filter(Boolean));
  const tomadas = [...familiasUnicas(cat, actor)].filter((f) => nomes.some((n) => daFamilia(n, f)));
  const listas = [];
  const fora = [];
  for (const h of cat.habilidades ?? []) {
    const n = normalizarNome(h.name);
    if (tem.has(n) || ctx.chaves.has(n)) continue;
    if (tomadas.some((f) => daFamilia(h.name, f))) continue;
    if (aspectoDe(h.name) && aspectos.has(aspectoDe(h.name))) continue;
    (ctx.acesso.has(n) ? listas : fora).push(h);
  }
  return { listas, fora };
}

/**
 * A conta do carrinho: o XP de progresso da ficha, cada compra e cada subida
 * com o preço, o total e o que sobra.
 */
export function contaDaEvolucao(actor, cat, estado) {
  const ctx = contextoDaFicha(actor);
  const xp = xpDeProgresso(actor, ctx);
  // A primeira opção de cada chave por escolher vira a chave (o Básico de graça); as outras pagam.
  const fechadas = new Set();
  const compras = (estado?.compras ?? []).map((c) => {
    const hab = cat.porChave.get(c.chave);
    if (!hab) return null;
    const familia = chaveAbertaDe(hab, ctx);
    const viraChave = familia && !fechadas.has(familia) ? familia : "";
    if (viraChave) fechadas.add(viraChave);
    return { ...c, hab, viraChave, ...custoDaCompra(hab, ctx, c.nivel, { comoChave: !!viraChave }) };
  }).filter(Boolean);
  const subidas = (estado?.subidas ?? []).map((s) => {
    const item = itemDaFicha(actor, s.itemId);
    return item && degrausDaSubida(item, s.para).length ? { ...s, item, ...custoDaSubida(item, ctx, s.para) } : null;
  }).filter(Boolean);
  const total = [...compras, ...subidas].reduce((t, x) => t + x.total, 0);
  return { ctx, xp, compras, subidas, total, resta: xp.resta - total };
}

/**
 * As Escolas Arcanas da compra cuja Palavra Arcana o personagem não tem —
 * nem na ficha, nem na mesma compra (27/12): [{ nome, palavra }].
 */
export function escolasSemPalavra(actor, cat, estado) {
  const palavras = new Set();
  for (const i of itensDe(actor)) if (i.type === "habilidade") { const p = palavraDaHabilidade(i.name); if (p) palavras.add(p); }
  const compradas = (estado?.compras ?? []).map((c) => cat?.porChave?.get(c.chave)).filter(Boolean);
  for (const h of compradas) { const p = palavraDaHabilidade(h.name); if (p) palavras.add(p); }
  return compradas.filter((h) => /^escola arcana \[/.test(semAcento(h.name)))
    .filter((h) => { const p = semAcento(subgrupoDe(h.name)); return p && !palavras.has(p); })
    .map((h) => ({ nome: h.name, palavra: subgrupoDe(h.name) }));
}

/** O que impede comprar (vazio = pode). No NPC, a palavra que falta é só aviso (avisosDaEvolucao). */
export function problemasDaEvolucao(actor, cat, estado) {
  const conta = contaDaEvolucao(actor, cat, estado);
  const out = [];
  if (!conta.compras.length && !conta.subidas.length) out.push("Escolha o que comprar ou subir.");
  // NPC: sem XP, nada a faltar (os preços são referência).
  if (conta.resta < 0 && !ehNpc(actor)) out.push(`O XP de progresso não dá conta: faltam ${-conta.resta} (resta ${conta.xp.resta}, a compra custa ${conta.total}).`);
  if (!ehNpc(actor)) out.push(...avisosDasPalavras(actor, cat, estado));
  return out;
}

/** "Escola Arcana [energio] pede a Palavra Arcana [energio]…", uma por escola sem a palavra. */
const avisosDasPalavras = (actor, cat, estado) => escolasSemPalavra(actor, cat, estado)
  .map((e) => `${e.nome} pede a Palavra Arcana [${e.palavra}] — compre-a também (ou tenha-a na ficha).`);

/** O que não impede, mas a janela avisa: na ficha de NPC, a Escola Arcana sem a palavra. */
export function avisosDaEvolucao(actor, cat, estado) {
  return ehNpc(actor) ? avisosDasPalavras(actor, cat, estado) : [];
}

/**
 * O plano: as habilidades novas (com o nível e o XP de progresso em todos os
 * degraus) e as atualizações das que sobem (o nível e o bolso de progresso no
 * degrau novo; os de baixo ficam como estavam).
 */
export function montarEvolucao(actor, cat, estado) {
  const conta = contaDaEvolucao(actor, cat, estado);
  const novos = conta.compras.map((c) => {
    const dados = dadosParaCriar(c.hab);
    dados.system = { ...(dados.system ?? {}), level: c.nivel, xpSource: "", xpSourceA: "inherit", xpSourceE: "inherit" };
    return dados;
  });
  const subidas = conta.subidas.map((s) => {
    const upd = { _id: s.item.id, "system.level": s.para };
    for (const lv of degrausDaSubida(s.item, s.para)) upd[`system.xpSource${lv}`] = "";
    return upd;
  });
  // As opções que viram a chave da vocação: { nome, familia }.
  const chaves = conta.compras.filter((c) => c.viraChave).map((c) => ({ nome: c.hab.name, familia: c.viraChave }));
  return { conta, novos, subidas, chaves };
}

/** A vocação da ficha que ainda guarda a chave genérica da família, e o nome da genérica. */
function vocacaoComAberta(actor, familia) {
  for (const v of itensDe(actor)) {
    if (v.type !== "vocacao") continue;
    for (const k of v.system?.keySkills ?? []) {
      if (normalizarNome(familiaDaChave(k?.name)) === normalizarNome(familia)) return { vocacao: v, generica: k.name };
    }
  }
  return null;
}

/**
 * Põe o plano na ficha: sobe as da ficha e cria as novas. A opção que vira a
 * chave troca a genérica da vocação aqui mesmo, em ordem (o gancho da chave
 * de escolha fica de fora deste lote, para não trocar duas vezes).
 */
export async function aplicarEvolucao(actor, cat, estado) {
  const plano = montarEvolucao(actor, cat, estado);
  for (const upd of plano.subidas) {
    const { _id, ...mudancas } = upd;
    const item = itemDaFicha(actor, _id);
    // ligeiaEvolucao: o bolso já foi escolhido aqui (o sistema não pergunta).
    if (item?.update) await item.update(mudancas, { ligeiaEvolucao: true });
  }
  if (!plano.novos.length) return plano;
  const criados = await actor.createEmbeddedDocuments("Item", plano.novos, { ligeiaEvolucao: true, ligeiaChaveEscolhida: true });
  for (const { nome, familia } of plano.chaves) {
    const achada = vocacaoComAberta(actor, familia);
    const criado = [...(criados ?? []), ...itensDe(actor)].find((i) => i?.type === "habilidade" && normalizarNome(i.name) === normalizarNome(nome));
    if (achada && criado) await aplicarEscolhaDaChave(actor, achada.vocacao, achada.generica, criado, { criar: false });
  }
  return plano;
}

/**
 * Subir o nível de uma habilidade na ficha faz o sistema perguntar de qual
 * bolso sai o degrau novo (o gancho dele no updateItem, armado no
 * preUpdateItem com options.ligeiaNivelAntes). A subida da janela já vem com
 * o bolso — o XP de progresso —, então este gancho, que roda depois do do
 * sistema, desarma a pergunta.
 */
export function dispensarPerguntaDoBolso(item, changes, options) {
  if (options?.ligeiaEvolucao) delete options.ligeiaNivelAntes;
}

/* ------------------------------------------------------------------ */
/*  A janela                                                           */
/* ------------------------------------------------------------------ */

const ApplicationV2 = globalThis.foundry?.applications?.api?.ApplicationV2 ?? class {};

/** As janelas abertas: redesenham quando a ficha muda (o XP, as habilidades, a vocação). */
const ABERTAS = new Set();

export class EvolucaoApp extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "ligeia-evolucao-{id}",
    classes: ["ligeia-criacao", "ligeia-evolucao"],
    window: { title: "Evolução — comprar com o XP de progresso", icon: "fa-solid fa-arrow-trend-up", resizable: true },
    position: { width: 1060, height: 780 },
  };

  constructor(actor, options = {}) {
    super(options);
    this.actor = actor;
    this.catalogo = options.catalogo ?? null;
    this.evolucao = null;
    this.rolagens = {};
  }

  get title() { return `Evolução${ehNpc(this.actor) ? " (NPC)" : ""} — ${this.actor?.name ?? ""}`; }

  /** Ficha de NPC: sem XP — os preços são referência, nada barra. */
  #livre() { return ehNpc(this.actor); }

  async close(options) {
    ABERTAS.delete(this);
    clearTimeout(this.redesenho);
    return super.close?.(options);
  }

  /** Redesenha daqui a pouco (várias mudanças seguidas na ficha, um desenho só). */
  redesenhar() {
    clearTimeout(this.redesenho);
    this.redesenho = setTimeout(() => { if (ABERTAS.has(this) && !this.aplicando) this.render(); }, 60);
  }

  async #preparar() {
    if (!this.catalogo) this.catalogo = await carregarCatalogo();
    if (!this.evolucao) this.evolucao = estadoDaEvolucao();
  }

  #conta() { return contaDaEvolucao(this.actor, this.catalogo, this.evolucao); }

  /** O carrinho deixou o XP negativo (ou mais negativo do que estava)? Desfaz e avisa. */
  #conferir(antes, desfazer, oque) {
    if (this.#livre()) return true; // NPC: sem XP, nada a desfazer
    const resta = this.#conta().resta;
    if (resta < 0 && resta < antes) {
      desfazer();
      globalThis.ui?.notifications?.warn?.(`${oque}: o XP de progresso não dá conta (restam ${antes}).`);
      return false;
    }
    return true;
  }

  /* ---------------- ações (chamadas pelos botões e nos testes) ---------------- */

  /** O nível em que os botões compram: Básico, Avançado ou Épico (o mais alto que cada uma tiver). */
  mudarNivelDaCompra(nivel) {
    this.evolucao.nivelDaCompra = NIVEIS.includes(nivel) ? nivel : "B";
    return this.render();
  }

  /** Põe uma habilidade nova na compra, no nível pedido (o da janela, se não vier). */
  comprar(chave, nivel = null) {
    const s = this.evolucao;
    const h = this.catalogo.porChave.get(chave);
    if (!h || s.compras.some((c) => c.chave === chave)) return this.render();
    // Uma família de uma só (outro Pacto, outro Juramento, outra Presa de Caça...): não se compra a segunda.
    const nomes = [...itensDe(this.actor).filter((i) => i.type === "habilidade").map((i) => i.name),
      ...s.compras.map((c) => this.catalogo.porChave.get(c.chave)?.name)];
    const tomada = familiaJaTomada(h.name, nomes, familiasUnicas(this.catalogo, this.actor));
    if (tomada) {
      globalThis.ui?.notifications?.warn?.(`${h.name}: ${tomada} é uma só — o personagem já tem (ou já leva) outra.`);
      return this.render();
    }
    const nv = nivelDaCompraPara(h, nivel ?? s.nivelDaCompra);
    const antes = this.#conta().resta;
    s.compras.push({ chave, nivel: nv });
    this.#conferir(antes, () => s.compras.pop(), `${h.name}${nv === "B" ? "" : ` (${NOME_DO_NIVEL[nv]})`}`);
    return this.render();
  }

  /** Troca o nível de uma habilidade nova na compra. */
  mudarNivel(chave, nivel) {
    const s = this.evolucao;
    const c = s.compras.find((x) => x.chave === chave);
    const h = this.catalogo.porChave.get(chave);
    if (!c || !h || !niveisDe(h).includes(nivel)) return this.render();
    const antes = this.#conta().resta;
    const era = c.nivel;
    c.nivel = nivel;
    this.#conferir(antes, () => { c.nivel = era; }, `${h.name} (${NOME_DO_NIVEL[nivel]})`);
    return this.render();
  }

  tirar(chave) {
    this.evolucao.compras = this.evolucao.compras.filter((c) => c.chave !== chave);
    return this.render();
  }

  /** Põe na compra a subida de uma habilidade da ficha (até o nível pedido; sem ele, o próximo). */
  subir(itemId, para = null) {
    const s = this.evolucao;
    const item = itemDaFicha(this.actor, itemId);
    const proximos = proximosNiveis(item);
    const alvo = para && proximos.includes(para) ? para : proximos[0];
    if (!item || !alvo) return this.render();
    const antes = this.#conta().resta;
    const atual = s.subidas.find((x) => x.itemId === itemId);
    const era = atual?.para;
    if (atual) atual.para = alvo;
    else s.subidas.push({ itemId, para: alvo });
    this.#conferir(antes, () => {
      if (atual) atual.para = era;
      else s.subidas = s.subidas.filter((x) => x.itemId !== itemId);
    }, `${item.name} → ${NOME_DO_NIVEL[alvo]}`);
    return this.render();
  }

  tirarSubida(itemId) {
    this.evolucao.subidas = this.evolucao.subidas.filter((x) => x.itemId !== itemId);
    return this.render();
  }

  /** Compra tudo o que está na lista: as subidas e as novas vão para a ficha. */
  async confirmar() {
    if (this.aplicando) return null; // um clique só (o duplo não compra duas vezes)
    const problemas = problemasDaEvolucao(this.actor, this.catalogo, this.evolucao);
    if (problemas.length) {
      globalThis.ui?.notifications?.warn?.(problemas[0]);
      return this.render();
    }
    this.aplicando = true;
    let plano;
    try {
      plano = await aplicarEvolucao(this.actor, this.catalogo, this.evolucao);
    } finally {
      this.aplicando = false;
    }
    const partes = [
      ...plano.conta.compras.map((c) => `${c.hab.name}${c.nivel === "B" ? "" : ` (${NOME_DO_NIVEL[c.nivel]})`}${c.viraChave ? " — a chave da vocação" : ""}`),
      ...plano.conta.subidas.map((x) => `${x.item.name} → ${NOME_DO_NIVEL[x.para]}`),
    ];
    globalThis.ui?.notifications?.info?.(this.#livre()
      ? `${this.actor.name} (NPC): ${partes.join(", ")} — custo de referência ${plano.conta.total} de XP.`
      : `${this.actor.name}: ${partes.join(", ")} — ${plano.conta.total} de XP de progresso (restam ${plano.conta.resta}).`);
    this.evolucao = { ...estadoDaEvolucao(), nivelDaCompra: this.evolucao.nivelDaCompra, busca: this.evolucao.busca };
    await this.render();
    return plano;
  }

  /* ---------------- desenho ---------------- */

  async _renderHTML() {
    await this.#preparar();
    ABERTAS.add(this);
    const s = this.evolucao;
    const conta = this.#conta();
    const el = globalThis.document?.createElement?.("div") ?? { innerHTML: "" };
    el.className = "criacao-raiz";
    const vazio = !conta.compras.length && !conta.subidas.length;
    const pode = !problemasDaEvolucao(this.actor, this.catalogo, s).length;
    el.innerHTML = `${ESTILO}${ESTILO_EVOLUCAO}
      ${this.#livre() ? this.#barraLivre(conta) : this.#barra(conta)}
      <section class="cr-corpo" data-rolagem="corpo">${this.#corpo(conta)}</section>
      <footer class="cr-rodape">
        <button type="button" data-acao="fechar">Fechar</button>
        <span class="cr-espaco"></span>
        <button type="button" class="cr-criar" data-acao="confirmar" ${pode ? "" : "disabled"}>
          <i class="fa-solid fa-cart-shopping"></i> ${this.#livre()
            ? (vazio ? "Pôr no NPC" : `Pôr no NPC — ${conta.compras.length + conta.subidas.length} (referência: ${conta.total} de XP)`)
            : (vazio ? "Comprar" : `Comprar — ${conta.compras.length + conta.subidas.length} por ${conta.total} de XP`)}</button>
      </footer>`;
    return el;
  }

  #barra(conta) {
    const { xp } = conta;
    const nivel = Number(this.actor?.system?.details?.level) || 1;
    const prox = proximoNivel(xp.total);
    return `<div class="cr-bolsos">
      <span title="O XP da ficha (o que faz o personagem subir de nível) menos o que as habilidades já tiraram dele.">
        <b>XP de progresso</b> ${xp.total} · gasto ${xp.gasto} · resta <b class="${xp.resta < 0 ? "neg" : ""}">${xp.resta}</b></span>
      <span class="${conta.resta < 0 ? "neg" : ""}"><b>Nesta compra</b> ${conta.total} · sobra <b>${conta.resta}</b></span>
      <span><b>Nível</b> ${nivel}${prox ? ` <small>(nível ${prox.nivel} com ${prox.em} de XP — faltam ${prox.falta})</small>` : " <small>(o último)</small>"}</span>
    </div>`;
  }

  /**
   * A barra da ficha de NPC: sem XP, o custo de referência da compra (o que
   * um personagem pagaria com o XP de progresso) e quanto valem as
   * habilidades que o NPC já tem.
   */
  #barraLivre(conta) {
    const nivel = Number(this.actor?.system?.details?.level) || 1;
    return `<div class="cr-bolsos">
      <span title="NPCs não têm XP: os preços são o que um personagem pagaria com o XP de progresso. Nada barra a compra."><b>NPC</b> · sem XP — os preços são referência</span>
      <span><b>Nesta compra</b> ${conta.total} de XP</span>
      <span title="O que as habilidades da ficha custariam a um personagem, nível por nível (as concedidas e as chaves não contam)."><b>As habilidades da ficha</b> valem ${valorDasHabilidades(this.actor, conta.ctx)}</span>
      <span><b>Nível</b> ${nivel}</span>
    </div>`;
  }

  /** A célula do nível de uma compra: um seletor com o preço de cada nível. */
  #nivelDaCompra(c, ctx) {
    const niveis = niveisDe(c.hab);
    if (niveis.length < 2) return NOME_DO_NIVEL[c.nivel];
    return `<select data-nivel-da-compra="${esc(c.chave)}">${niveis.map((lv) => {
      const preco = custoDaCompra(c.hab, ctx, lv, { comoChave: !!c.viraChave }).total;
      return `<option value="${lv}" ${c.nivel === lv ? "selected" : ""}>${NOME_DO_NIVEL[lv]} (${preco})</option>`;
    }).join("")}</select>`;
  }

  /** A célula de uma subida: até que nível, com o preço de cada um. */
  #nivelDaSubida(x, ctx) {
    const proximos = proximosNiveis(x.item);
    const de = NOME_DO_NIVEL[x.item.system?.level || "B"];
    if (proximos.length < 2) return `${de} → ${NOME_DO_NIVEL[x.para]}`;
    return `${de} → <select data-subida="${esc(x.item.id)}">${proximos.map((lv) => {
      const preco = custoDaSubida(x.item, ctx, lv).total;
      return `<option value="${lv}" ${x.para === lv ? "selected" : ""}>${NOME_DO_NIVEL[lv]} (+${preco})</option>`;
    }).join("")}</select>`;
  }

  #corpo(conta) {
    const s = this.evolucao;
    const cat = this.catalogo;
    const { ctx } = conta;
    const { listas, fora } = habilidadesParaEvoluir(this.actor, cat, s, ctx);
    const motivoDe = (passos) => passos.map((p) => p.motivo).filter(Boolean)[0];
    // A Escola Arcana sem a palavra (27/12): a marca na linha; o PC não compra, o NPC só é avisado.
    const faltaPalavra = new Map(escolasSemPalavra(this.actor, cat, s).map((e) => [normalizarNome(e.nome), e.palavra]));
    const palavrasQueFaltam = [...faltaPalavra.keys()].length
      ? `<p class="cr-dica ${this.#livre() ? "" : "neg"}">${esc((this.#livre() ? avisosDaEvolucao(this.actor, cat, s) : avisosDasPalavras(this.actor, cat, s)).join(" "))}${this.#livre() ? " (No NPC, só o aviso.)" : ""}</p>` : "";
    const linhas = [
      ...conta.compras.map((c) => {
        const motivo = motivoDe(c.passos);
        // Os níveis que custam (a só Épica não tem Básico nem Avançado a somar).
        const degraus = c.passos.filter((p) => p.base > 0);
        const somas = degraus.length > 1 ? `<small class="cr-conta">${degraus.map((p) => `${p.nivel} ${p.total}`).join(" + ")}</small> ` : "";
        const chave = c.viraChave ? ` <span class="tag chave" title="A vocação ainda espera a escolha de ${esc(c.viraChave)}: esta vira a chave — o Básico de graça.">vira a chave</span>` : "";
        const semPalavra = faltaPalavra.get(normalizarNome(c.hab.name));
        const palavra = semPalavra ? ` <span class="tag falta" title="A Escola Arcana é de uma Palavra Arcana que o personagem tenha aprendido.">pede a Palavra Arcana [${esc(semPalavra)}]</span>` : "";
        return `<tr><td>${esc(c.hab.name)} <span class="tag">nova</span>${chave}${palavra}</td><td>${this.#nivelDaCompra(c, ctx)}</td>
          <td class="num">${somas}<b>${c.total}</b>${motivo ? ` <small>(${esc(motivo)})</small>` : ""}</td>
          <td><button type="button" data-acao="tirar" data-chave="${esc(c.chave)}" title="Tirar">✕</button></td></tr>`;
      }),
      ...conta.subidas.map((x) => {
        const motivo = motivoDe(x.passos);
        return `<tr><td>${esc(x.item.name)} <span class="tag">da ficha</span></td><td>${this.#nivelDaSubida(x, ctx)}</td>
          <td class="num"><b>${x.total}</b>${motivo ? ` <small>(${esc(motivo)})</small>` : ""}</td>
          <td><button type="button" data-acao="tirar-subida" data-item="${esc(x.item.id)}" title="Tirar">✕</button></td></tr>`;
      }),
    ].join("");
    const nivelCompra = NIVEIS.includes(s.nivelDaCompra) ? s.nivelDaCompra : "B";
    const seletorDeNivel = `<div class="cr-nivel-compra" role="group" aria-label="Nível da compra">
      <span>Comprar no nível:</span>
      ${NIVEIS.map((lv) => `<button type="button" data-acao="nivel-compra" data-valor="${lv}" class="${nivelCompra === lv ? "ativo" : ""}" aria-pressed="${nivelCompra === lv}">${NOME_DO_NIVEL[lv]}</button>`).join("")}
      <small>${nivelCompra === "B" ? "Para gastar mais numa habilidade só, compre já no Avançado ou no Épico — os níveis somam (20 + 40 = 60)."
        : `Os botões compram até o ${NOME_DO_NIVEL[nivelCompra]} — ou o mais alto que a habilidade tiver; os níveis somam.`}</small>
    </div>`;
    const busca = (qual, ph) => `<input type="search" class="cr-busca" data-busca-de="${qual}" placeholder="${esc(ph)}" value="${esc(s.busca[qual] ?? "")}">`;
    const daFicha = itensDe(this.actor).filter((i) => i.type === "habilidade").sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    return `
      <div class="cr-escolhidas">
        <b>Para comprar</b> <small class="cr-dica">— ${this.#livre() ? "NPCs não têm XP: o preço é só referência, e nada é barrado; “Pôr no NPC” põe tudo na ficha."
          : "com o XP de progresso; “Comprar” põe tudo na ficha."}</small>
        ${linhas ? `<table><thead><tr><th>Habilidade</th><th>Nível</th><th class="num">${this.#livre() ? "XP (referência)" : "XP"}</th><th></th></tr></thead><tbody>${linhas}</tbody></table>`
          : `<p class="cr-dica">Nada ainda: suba as da sua ficha ou compre nas listas, nas colunas abaixo.</p>`}
        ${palavrasQueFaltam}
      </div>
      ${seletorDeNivel}
      <div class="cr-colunas">
        <div class="cr-coluna" data-coluna="ficha"><h3>Na sua ficha <small>(${daFicha.length})</small></h3>${busca("ficha", "Buscar na ficha…")}
          <div class="cr-rolar" data-rolagem="ficha">${daFicha.map((i) => this.#linhaDaFicha(i, conta)).join("") || '<p class="cr-dica">A ficha ainda não tem habilidades.</p>'}</div></div>
        <div class="cr-coluna" data-coluna="listas"><h3>Das suas listas <small>(${listas.length})</small></h3>${busca("listas", "Buscar habilidade…")}
          <p class="cr-dica">A Lista de Progressão da vocação entra aqui: com o XP de progresso, ela tem o preço normal.</p>
          <div class="cr-rolar" data-rolagem="listas">${listas.map((h) => this.#linhaDeCompra(h, conta)).join("") || '<p class="cr-dica">A ficha não tem raça, vocação, herança nem nação com lista.</p>'}</div></div>
        <div class="cr-coluna" data-coluna="fora"><h3>Fora das listas <small>(${fora.length})</small></h3>${busca("fora", "Buscar habilidade…")}
          <p class="cr-dica">${this.#livre() ? "Preço de referência: o dobro, como no XP de progresso de um personagem." : "Com o XP de progresso, custam o dobro."}</p>
          <div class="cr-rolar" data-rolagem="fora">${fora.map((h) => this.#linhaDeCompra(h, conta, { fora: true })).join("")}</div></div>
      </div>`;
  }

  /** Uma habilidade da ficha: o nível, de onde saiu o XP e os botões de subir. */
  #linhaDaFicha(item, conta) {
    const { ctx } = conta;
    const nivel = item.system?.level || "B";
    const n = normalizarNome(item.name);
    const concedida = !!item.system?.granted?.enabled;
    const chave = ctx.chaves.has(n);
    const familia = familiaDaChave(item.name);
    const naCompra = this.evolucao.subidas.find((x) => x.itemId === item.id);
    const pagos = concedida ? "concedida por um efeito — não se compra nem sobe"
      : familia ? `chave por escolher — compre uma opção de ${familia} nas listas: ela vira a chave, o Básico de graça`
        : NIVEIS.slice(0, NIVEIS.indexOf(nivel) + 1).map((lv) => {
          // A chave: o Básico de graça (veio com a vocação); o Avançado e o Épico, o preço da lista.
          if (chave && lv === "B") return "Básico de graça (chave da vocação)";
          const bolso = bolsoDoDegrau(item, lv);
          // No NPC, sem os bolsos (ele não tem XP): só o valor de cada nível.
          const valor = precoDoDegrau(item, ctx, lv, bolso).total;
          return this.#livre() ? `${NOME_DO_NIVEL[lv]} ${valor}` : `${NOME_DO_NIVEL[lv]} ${valor} (${BOLSO_CURTO[bolso] ?? bolso})`;
        }).join(" + ");
    const sobra = conta.resta;
    const botoes = naCompra ? `<span class="tag av">→ ${NOME_DO_NIVEL[naCompra.para]} na compra</span>`
      : proximosNiveis(item).map((lv) => {
        const preco = custoDaSubida(item, ctx, lv).total;
        return `<button type="button" data-acao="subir" data-item="${esc(item.id)}" data-valor="${lv}" ${!this.#livre() && preco > sobra ? "disabled" : ""}
          title="Subir para o ${NOME_DO_NIVEL[lv]} com o XP de progresso">↑ ${NOME_DO_NIVEL[lv]} <b>${preco}</b></button>`;
      }).join("");
    const topo = !concedida && !familia && !naCompra && !proximosNiveis(item).length && niveisDe(item).length > 1 ? '<small class="cr-dica">no nível mais alto</small>' : "";
    return `<div class="cr-linha ${naCompra ? "marcada" : ""}" data-busca="${esc(semAcento(item.name))}">
      <span class="nome">${esc(item.name)} <span class="tag nv-${nivel}">${NOME_DO_NIVEL[nivel] ?? nivel}</span>${familia ? ' <span class="tag chave">por escolher</span>' : chave ? ' <span class="tag chave">chave</span>' : ""}${concedida ? ' <span class="tag">concedida</span>' : ""}</span>
      <span class="sub"><small>${esc(pagos)}</small><span class="botoes">${botoes}${topo}</span></span></div>`;
  }

  /** Uma habilidade das listas (ou de fora): o botão de compra no nível da janela, com o preço. */
  #linhaDeCompra(h, conta, { fora = false } = {}) {
    const { ctx } = conta;
    const n = normalizarNome(h.name);
    const nv = nivelDaCompraPara(h, this.evolucao.nivelDaCompra);
    // A opção de uma chave por escolher (se nenhuma outra da família já está na compra) vira a chave.
    const familia = chaveAbertaDe(h, ctx);
    const viraChave = !!familia && !conta.compras.some((c) => c.viraChave === familia);
    const { total, passos } = custoDaCompra(h, ctx, nv, { comoChave: viraChave });
    const dobro = passos.some((p) => p.mult > 1);
    const origem = (ctx.origem.get(n) ?? []).join(" · ");
    const deProg = ctx.progressao.has(n);
    const niveis = niveisDe(h);
    const titulo = [h.system?.lists ? `Listas no livro: ${semTags(h.system.lists)}` : "",
      h.system?.prereq ? `Pré-requisito: ${h.system.prereq}` : "",
      niveis.map((lv) => `${NOME_DO_NIVEL[lv]} ${custoDoNivel(h, lv)}`).join(" + ") + (niveis.length > 1 ? " (os níveis somam)" : "")]
      .filter(Boolean).join(" — ");
    // O nível da compra, quando não é o Básico — ou quando a habilidade não chega ao pedido.
    const pedido = this.evolucao.nivelDaCompra;
    const nivelTag = soEpica(h) ? ' <span class="tag nv-E">só Épico</span>'
      : nv !== pedido ? ` <span class="tag nv-${nv}">${nv === "B" ? "só Básico" : `até o ${NOME_DO_NIVEL[nv]}`}</span>`
        : nv !== "B" ? ` <span class="tag nv-${nv}">${NOME_DO_NIVEL[nv]}</span>` : "";
    const info = [!fora && origem ? origem : "", h.system?.prereq ? `Pré-requisito: ${h.system.prereq}` : ""].filter(Boolean).join(" · ");
    const busca = semAcento(`${h.name} ${h.system?.lists ?? ""} ${origem}`);
    const tagChave = viraChave ? ` <span class="tag chave" title="A vocação ainda espera a escolha de ${esc(familia)}: a primeira opção comprada vira a chave, de graça.">vira a chave</span>` : "";
    return `<div class="cr-linha" data-busca="${esc(busca)}" title="${esc(titulo)}">
      <span class="nome">${esc(h.name)}${deProg ? ' <span class="tag">progressão</span>' : ""}${tagChave}${nivelTag}</span>
      <span class="sub"><small>${esc(info)}</small><span class="botoes">
        <button type="button" data-acao="comprar" data-chave="${esc(h.chave)}" data-nivel="${nv}" ${!this.#livre() && total > conta.resta ? "disabled" : ""}
          title="Comprar com o XP de progresso${nv === "B" ? "" : ` (até o ${NOME_DO_NIVEL[nv]})`}">+ <b>${total}</b>${dobro ? " <em>(dobro)</em>" : ""}</button>
      </span></span></div>`;
  }

  _replaceHTML(result, content) {
    // As colunas que rolam voltam onde estavam (a janela se redesenha a cada clique).
    for (const r of content.querySelectorAll?.("[data-rolagem]") ?? []) {
      if (r?.dataset?.rolagem) this.rolagens[r.dataset.rolagem] = r.scrollTop;
    }
    content.replaceChildren(result);
    for (const r of content.querySelectorAll?.("[data-rolagem]") ?? []) {
      const y = this.rolagens[r?.dataset?.rolagem];
      if (y) r.scrollTop = y;
    }
    this.#aplicarBusca(content);
    this.#ligar(result);
  }

  /** A busca filtra as linhas sem redesenhar (o campo não perde o foco). */
  #aplicarBusca(root) {
    for (const campo of root.querySelectorAll?.("input[data-busca-de]") ?? []) {
      const qual = campo?.dataset?.buscaDe;
      if (!qual) continue;
      const termos = semAcento(campo.value).split(/\s+/).filter(Boolean);
      const coluna = root.querySelector(`[data-coluna="${qual}"]`);
      for (const linha of coluna?.querySelectorAll?.("[data-busca]") ?? []) {
        const ok = termos.every((t) => String(linha?.dataset?.busca ?? "").includes(t));
        if (linha.style) linha.style.display = ok ? "" : "none";
      }
    }
  }

  #ligar(root) {
    if (!root?.addEventListener) return;
    root.addEventListener("click", (ev) => {
      const b = ev.target?.closest?.("[data-acao]");
      if (!b || b.disabled) return;
      ev.preventDefault();
      const { acao, chave, valor, nivel, item } = b.dataset;
      switch (acao) {
        case "fechar": return this.close();
        case "confirmar": return this.confirmar();
        case "nivel-compra": return this.mudarNivelDaCompra(valor);
        case "comprar": return this.comprar(chave, nivel || null);
        case "tirar": return this.tirar(chave);
        case "subir": return this.subir(item, valor || null);
        case "tirar-subida": return this.tirarSubida(item);
        default: return null;
      }
    });
    root.addEventListener("change", (ev) => {
      const t = ev.target;
      if (t?.dataset?.nivelDaCompra && t.tagName === "SELECT") return this.mudarNivel(t.dataset.nivelDaCompra, t.value);
      if (t?.dataset?.subida && t.tagName === "SELECT") return this.subir(t.dataset.subida, t.value);
      return null;
    });
    root.addEventListener("input", (ev) => {
      const t = ev.target;
      if (!t?.dataset?.buscaDe) return;
      this.evolucao.busca[t.dataset.buscaDe] = t.value;
      this.#aplicarBusca(root);
    });
  }
}

const ESTILO_EVOLUCAO = `<style>
  .ligeia-evolucao .tag.nv-A { background: rgba(200,140,0,0.25); }
  .ligeia-evolucao .tag.nv-E { background: rgba(160,70,200,0.28); }
  .ligeia-evolucao .cr-escolhidas p.cr-dica.neg { color: var(--color-level-error, #c33); opacity: 1; }
  .ligeia-evolucao .cr-escolhidas small.cr-dica { font-style: italic; }
  .ligeia-evolucao .cr-bolsos small { opacity: 0.75; }
  /* As três colunas ocupam o que sobra da janela (e rolam por dentro); com a lista de compra grande, o corpo rola. */
  .ligeia-evolucao .cr-corpo { display: flex; flex-direction: column; }
  .ligeia-evolucao .cr-corpo > * { flex: 0 0 auto; }
  .ligeia-evolucao .cr-corpo > .cr-colunas { flex: 1 1 auto; min-height: 340px; grid-template-rows: minmax(0, 1fr); }
  .ligeia-evolucao .cr-coluna { min-height: 0; }
  .ligeia-evolucao .cr-rolar { flex: 1 1 0; max-height: none; min-height: 0; }
  @media (max-width: 760px) {
    .ligeia-evolucao .cr-corpo > .cr-colunas { grid-template-rows: none; }
    .ligeia-evolucao .cr-rolar { flex: none; max-height: 400px; min-height: 120px; }
  }
</style>`;

/* ------------------------------------------------------------------ */
/*  Abrir e o botão na ficha                                           */
/* ------------------------------------------------------------------ */

export function abrirEvolucao(actor) {
  actor ??= globalThis.canvas?.tokens?.controlled?.[0]?.actor ?? globalThis.game?.user?.character;
  if (!actor || !FICHAS_COM_CRIACAO.includes(actor.type)) return globalThis.ui?.notifications?.warn?.("Abra a ficha de um personagem ou de um NPC.");
  const app = new EvolucaoApp(actor);
  app.render({ force: true });
  return app;
}

function inserirBotao(app, html) {
  const doc = app.actor ?? app.document;
  if (!doc || doc.documentName !== "Actor" || !FICHAS_COM_CRIACAO.includes(doc.type) || !doc.isOwner) return;
  const el = html instanceof HTMLElement ? html : html?.[0];
  const header = el?.closest?.(".app, .application")?.querySelector(".window-header")
    ?? el?.querySelector?.(".window-header")
    ?? app.element?.querySelector?.(".window-header");
  if (!header || header.querySelector(".ligeia-evolucao-btn")) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "header-control ligeia-evolucao-btn";
  btn.title = ehNpc(doc) ? "Evolução do NPC — habilidades novas e níveis, sem limite (Livro do Jogador)"
    : "Evolução — comprar habilidades com o XP de progresso (Livro do Jogador)";
  btn.innerHTML = '<i class="fa-solid fa-arrow-trend-up"></i>';
  btn.style.cssText = "flex:0; min-width:24px;";
  btn.addEventListener("click", (ev) => { ev.preventDefault(); abrirEvolucao(doc); });
  // Antes do botão da Criação Rápida (e do de fechar).
  const antesDe = header.querySelector(".ligeia-criacao-btn, [data-action=\"close\"], .close");
  antesDe ? header.insertBefore(btn, antesDe) : header.appendChild(btn);
}

/** A ficha da janela mudou (o XP dado pelo Mestre, uma habilidade arrastada): redesenha. */
export function aoMudarFicha(actor) {
  if (!actor) return;
  for (const app of ABERTAS) {
    if (app.actor === actor || (app.actor?.uuid && app.actor.uuid === actor.uuid)) app.redesenhar();
  }
}
const doItem = (item) => { if (item?.parent?.documentName === "Actor") aoMudarFicha(item.parent); };

globalThis.Hooks?.on?.("renderActorSheet", inserirBotao);
globalThis.Hooks?.on?.("renderActorSheetV2", inserirBotao);
globalThis.Hooks?.on?.("updateActor", (actor) => aoMudarFicha(actor));
globalThis.Hooks?.on?.("createItem", doItem);
globalThis.Hooks?.on?.("updateItem", doItem);
globalThis.Hooks?.on?.("deleteItem", doItem);
// No init, quando todos os scripts já carregaram: este gancho roda depois do
// do sistema (que arma a pergunta do bolso), qualquer que seja a ordem.
globalThis.Hooks?.once?.("init", () => globalThis.Hooks.on("preUpdateItem", dispensarPerguntaDoBolso));
globalThis.Hooks?.once?.("ready", () => {
  const mod = globalThis.game.modules.get(MODULE_ID);
  if (mod) mod.api = Object.assign(mod.api ?? {}, { abrirEvolucao });
});
