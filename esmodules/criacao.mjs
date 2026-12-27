/**
 * LIGEIA — CRIAÇÃO RÁPIDA DE PERSONAGEM (Livro do Jogador)
 * ===========================================================================
 * Um botão na ficha do personagem abre uma janela em cinco passos, na ordem
 * da Sessão 3 do livro:
 *
 *   1. ORIGEM — raça, vocação, herança (opcional: custa XP de criação) e
 *      nação ou organização (opcional). Quando a habilidade-chave da vocação
 *      é uma ESCOLHA (o Pacto do Bruxo, o Primeiro Aspecto do Clérigo, a
 *      Escola Arcana do Mago, o Juramento do Paladino, a Presa de Caça do
 *      Patrulheiro), a janela pergunta qual — ver chaves.mjs.
 *   2. ATRIBUTOS — 15 pontos, cada atributo entre 2 e 5, e o dado de
 *      melhoria da raça.
 *   3. HABILIDADES E COMPLICAÇÃO — lado a lado: as habilidades das listas do
 *      personagem, as complicações (quantas quiser: o XP de todas soma no
 *      bolso da criação) e as
 *      habilidades fora das listas, com busca. Cada compra diz de que bolso
 *      sai — XP de criação ou XP de raça — e mostra o preço em cada um, no
 *      nível escolhido: o Básico ou o Avançado de uma vez (mais pontos numa
 *      habilidade só, em vez de várias). Na tabela das escolhidas, cada nível
 *      tem o seu bolso: o Básico comprado com um XP sobe para o Avançado
 *      com o outro (o seletor "Avançado — subir com" mostra o preço em cada).
 *      A primeira linha é a habilidade-chave: o Básico vem de graça, e o
 *      Avançado dela se compra ali, pelo preço da lista (27/12).
 *   4. EQUIPAMENTOS — 100 PO para gastar no compêndio de Equipamentos.
 *   5. RESUMO — e "Criar personagem": a ficha recebe a raça, a herança, a
 *      vocação e a nação (com os traços e a habilidade-chave, como o arraste
 *      faz), os atributos, as habilidades com o bolso de cada nível, a
 *      complicação, os equipamentos, a bolsa com o troco e as magias menores
 *      das Palavras Arcanas.
 *
 * O PREÇO DAS HABILIDADES é a conta do sistema build 38 (helpers/xp.mjs),
 * refeita aqui para a janela mostrar quanto custa ANTES de a habilidade
 * entrar na ficha:
 *  - fora de todas as listas: o dobro no XP de criação; no da raça, não;
 *  - da Lista de Progressão da vocação: o dobro no XP de criação — só quando
 *    ela é a ÚNICA lista em que a habilidade está; na lista inicial de outra
 *    definição (a raça, a herança, a nação), o preço normal (ver
 *    progressao.mjs, que acerta a lista que o sistema lê na ficha);
 *  - o maior dos motivos vale, não a soma (nunca o quádruplo);
 *  - a habilidade-chave da vocação: o Básico é de graça; o Avançado e o
 *    Épico, o preço normal de uma habilidade da lista — a chave conta como
 *    da lista, nunca dobra por "fora" (o sistema de 27/12). O Avançado da
 *    chave se compra já na criação (pedido de 27/12), na linha dela na
 *    tabela das escolhidas, com o XP de criação ou o de raça;
 *  - a ESCOLA ARCANA se compra várias vezes, uma por palavra (27/12): a
 *    chave do Mago é a primeira; as outras, da lista do Mago, pelo preço
 *    normal — e cada uma pede a Palavra Arcana dela, como a chave;
 *  - cada nível custa o seu preço CHEIO e os níveis SOMAM: Básico 10 e
 *    Avançado 30 dão 40 no Avançado. Cada nível sai de um bolso, e a regra
 *    de dobrar é a do bolso daquele nível (o Básico pode sair do XP de raça
 *    e o Avançado do de criação).
 * O XP de criação é 60 + o da complicação − o custo da herança; o XP de raça
 * é o que a raça carrega (Humano 20, Meio-elfo 10).
 *
 * MAGIAS MENORES: além da criação, um personagem que ganha a habilidade
 * Palavra Arcana [x] — arrastada, comprada, como for — recebe na ficha as
 * magias menores dessa palavra do compêndio, sem repetir as que já tem.
 *
 * NA FICHA DE NPC (o sistema não dá XP a NPCs), a mesma janela é livre: os
 * preços aparecem como referência — o que um personagem pagaria —, sem
 * barrar nada; os atributos vão de 0 para cima, sem os 15 pontos nem o teto
 * 5 (o dado de melhoria é opcional); a loja não cobra, e a bolsa do NPC fica
 * como está. Só a raça, a vocação e a chave de escolha são obrigatórias; o
 * que um personagem não poderia ter aparece como aviso, sem impedir.
 *
 * As funções exportadas não dependem do Foundry (testes em Node).
 */

import { custoDoItem, emCobre, emOuro, rotuloDasMoedas, rotuloEmOuro } from "./moedas.mjs";
import { chaveGenericaDa, daFamilia, escolhaUnica, familiaDaChave, familiaJaTomada, familiasDeUmaSo, snapshotDaHabilidade, subgrupoDe, trocarChave, variantesDaFamilia } from "./chaves.mjs";
import { progressaoEfetiva, sincronizarProgressao } from "./progressao.mjs";

const MODULE_ID = "ligeia-livro-do-jogador";
const PACK = (nome) => `${MODULE_ID}.${nome}`;

export const ATRIBUTOS = [
  ["forca", "Força", "Bloqueio e ataques corpo a corpo"],
  ["agilidade", "Agilidade", "Esquiva, ataques à distância e deslocamento"],
  ["vigor", "Vigor", "Pontos de Vida"],
  ["mente", "Mente", "Conjuração e Pontos de Magia"],
  ["percepcao", "Percepção", "Iniciativa e atenção ao redor"],
];
const NOME_DO_ATRIBUTO = Object.fromEntries(ATRIBUTOS.map(([k, n]) => [k, n]));
export const PONTOS_DE_ATRIBUTO = 15;
export const ATRIBUTO_MIN = 2;
export const ATRIBUTO_MAX = 5;
export const DINHEIRO_INICIAL_PO = 100;
const NIVEIS = ["B", "A", "E"];
const NOME_DO_NIVEL = { B: "Básico", A: "Avançado", E: "Épico" };
export const BOLSOS = { creation: "XP de criação", race: "XP de raça" };
/**
 * A FICHA DE NPC: o sistema não dá XP a NPCs (o NPC não tem o campo de XP, e
 * a ficha esconde os custos). Nela a criação é LIVRE: o preço de cada
 * habilidade aparece como referência — o que um personagem pagaria —, mas
 * nada é barrado; os atributos vão de 0 para cima, sem os 15 pontos nem o
 * teto 5; a loja não tem limite de dinheiro, e a bolsa do NPC fica como está.
 */
export const ehNpc = (actor) => actor?.type === "npc";
/** As fichas em que a Criação Rápida e a Evolução abrem (o veículo, não). */
export const FICHAS_COM_CRIACAO = ["personagem", "npc"];
/** O menor valor de um atributo na ficha de NPC (o do sistema). */
export const ATRIBUTO_MIN_LIVRE = 0;
export const PASSOS = [
  [1, "Origem"], [2, "Atributos"], [3, "Habilidades e complicações"], [4, "Equipamentos"], [5, "Resumo"],
];
/** Os tipos de definição que a janela escolhe, na ordem em que entram na ficha. */
export const DEFINICOES = [["raca", "racas"], ["heranca", "herancas"], ["vocacao", "vocacoes"], ["organizacao", "organizacoes"]];
/** Categorias de equipamento que não se compram na criação. */
const FORA_DA_LOJA = new Set(["Serviço"]);

/* ------------------------------------------------------------------ */
/*  Ferramentas                                                        */
/* ------------------------------------------------------------------ */

const clone = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const esc = (s) => (globalThis.foundry?.utils?.escapeHTML ? globalThis.foundry.utils.escapeHTML(String(s ?? "")) : String(s ?? "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"));
const semAcento = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const semTags = (h) => String(h ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

/** O nome como o sistema compara (sem acento, sem caixa, sem o "(...)" final). */
export function normalizarNome(s) {
  return semAcento(s).replace(/\s*\([^)]*\)\s*$/, "").replace(/\s+/g, " ");
}

/** As regras de XP do sistema (CONFIG.LIGEIA), com os padrões do build 37. */
export function regrasDeXp() {
  const L = globalThis.CONFIG?.LIGEIA ?? {};
  return {
    creationXp: Number.isFinite(Number(L.creationXp)) ? Number(L.creationXp) : 60,
    complicationXp: Number.isFinite(Number(L.complicationXp)) ? Number(L.complicationXp) : 20,
    offListMultiplier: Number(L.offListMultiplier) || 2,
    skillCost: L.skillCost ?? { B: 20, A: 40, E: 80 },
  };
}

/** Um valor numérico de um campo que aceita fórmula (sem @variáveis na criação: vale 0). */
export function valorDe(bruto) {
  if (bruto === null || bruto === undefined || String(bruto).trim() === "") return 0;
  const n = Number(bruto);
  if (Number.isFinite(n)) return n;
  try {
    const R = globalThis.Roll;
    const v = R?.safeEval?.(R.replaceFormulaData(String(bruto), {}, { missing: "0", warn: false }));
    return Number.isFinite(v) ? v : 0;
  } catch (e) {
    return 0;
  }
}

/* ------------------------------------------------------------------ */
/*  Catálogo: o que a janela oferece                                   */
/* ------------------------------------------------------------------ */

/** Uma entrada do catálogo a partir de um documento (do compêndio ou do mundo). */
export function entrada(doc, origem = "compêndio") {
  const o = typeof doc?.toObject === "function" ? doc.toObject() : clone(doc);
  return {
    chave: doc?.uuid ?? `${origem}:${o?._id ?? ""}:${o?.name ?? ""}`,
    origem, doc, name: o?.name ?? "", type: o?.type ?? "", img: o?.img ?? "",
    system: o?.system ?? {}, flags: o?.flags ?? {},
  };
}

/**
 * Lê os compêndios do módulo e os itens do mundo. Raças, vocações, heranças
 * e organizações vêm dos dois (o Mestre pode ter as suas); habilidades e
 * complicações também — a do mundo vale no lugar da do compêndio de mesmo
 * nome; equipamentos e magias, só do compêndio (a loja é a do livro).
 * @param {object} g  o `game` do Foundry
 */
export async function carregarCatalogo(g = globalThis.game) {
  const docsDoPack = async (nome) => {
    const pack = g?.packs?.get?.(PACK(nome));
    if (!pack) return [];
    try { return await pack.getDocuments(); } catch (e) { console.warn(`Ligeia — Livro do Jogador | não li ${PACK(nome)}:`, e); return []; }
  };
  const doMundo = (tipo) => [...(g?.items ?? [])].filter((i) => i.type === tipo).map((i) => entrada(i, "mundo"));
  const juntar = (comp, mundo) => {
    const porNome = new Map();
    for (const e of comp) porNome.set(normalizarNome(e.name), e);
    for (const e of mundo) porNome.set(normalizarNome(e.name), e);
    return [...porNome.values()].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  };
  const cat = {};
  for (const [tipo, pack] of [...DEFINICOES, ["habilidade", "habilidades"], ["complicacao", "complicacoes"]]) {
    const comp = (await docsDoPack(pack)).filter((d) => d.type === tipo).map((d) => entrada(d));
    cat[pack] = juntar(comp, doMundo(tipo));
  }
  cat.equipamentos = (await docsDoPack("equipamentos")).filter((d) => d.type === "equipamento").map((d) => entrada(d));
  cat.magias = (await docsDoPack("magias")).filter((d) => d.type === "magia").map((d) => entrada(d));
  return indexarCatalogo(cat);
}

/** Acrescenta ao catálogo o índice por chave. */
export function indexarCatalogo(cat) {
  cat.porChave = new Map();
  for (const lista of Object.values(cat)) {
    if (!Array.isArray(lista)) continue;
    for (const e of lista) cat.porChave.set(e.chave, e);
  }
  return cat;
}

/* ------------------------------------------------------------------ */
/*  Listas e preço das habilidades (a conta do sistema build 38)       */
/* ------------------------------------------------------------------ */

/** As definições escolhidas, como entradas do catálogo. */
export function definicoesEscolhidas(estado, cat) {
  const out = {};
  for (const [tipo] of DEFINICOES) out[tipo] = estado?.[tipo] ? cat.porChave.get(estado[tipo]) ?? null : null;
  return out;
}

/**
 * A habilidade-chave de ESCOLHA da vocação (ver chaves.mjs): a genérica que
 * a vocação traz, a família, as opções do catálogo e a escolhida — ou null,
 * quando a chave da vocação é uma habilidade só (a Fúria do Bárbaro).
 */
export function chaveDeEscolha(estado, cat) {
  const voc = estado?.vocacao ? cat.porChave.get(estado.vocacao) : null;
  const generica = chaveGenericaDa(voc);
  if (!generica) return null;
  const familia = familiaDaChave(generica.name);
  const variantes = variantesDaFamilia(familia, cat.habilidades ?? []);
  const escolhida = estado?.chaveEscolhida ? cat.porChave.get(estado.chaveEscolhida) ?? null : null;
  return {
    generica, familia, variantes, unica: escolhaUnica(generica.name),
    escolhida: escolhida && daFamilia(escolhida.name, familia) ? escolhida : null,
  };
}

/**
 * As listas de acesso do personagem: as habilidades de todas as definições
 * (as duas listas da vocação), as de progressão e as chaves — e, para a
 * janela, de qual definição vem cada uma. Com a chave de escolha feita, a
 * chave é a escolhida, e não a genérica.
 *
 * "De progressão" (o dobro no XP de criação) é só o que está APENAS na Lista
 * de Progressão: o que também está na lista inicial de outra definição tem o
 * preço normal.
 */
export function contextoDasListas(defs, escolha = null) {
  const acesso = new Set();
  const progressao = new Set();
  const chaves = new Set();
  const origem = new Map();
  const marcar = (nome, rotulo) => {
    const n = normalizarNome(nome);
    if (!n) return;
    acesso.add(n);
    if (!origem.has(n)) origem.set(n, []);
    if (!origem.get(n).includes(rotulo)) origem.get(n).push(rotulo);
  };
  const base = new Set();
  for (const [tipo] of DEFINICOES) {
    for (const n of defs?.[tipo]?.system?.skillList ?? []) base.add(normalizarNome(n));
  }
  for (const [tipo] of DEFINICOES) {
    const d = defs?.[tipo];
    if (!d) continue;
    for (const n of d.system?.skillList ?? []) marcar(n, d.name);
    for (const n of d.system?.progressionList ?? []) marcar(n, `${d.name} · progressão`);
    if (tipo === "vocacao") {
      for (const n of d.system?.progressionList ?? []) if (!base.has(normalizarNome(n))) progressao.add(normalizarNome(n));
      for (const k of d.system?.keySkills ?? []) {
        if (!k?.name) continue;
        const generica = !!familiaDaChave(k.name);
        if (generica && escolha?.escolhida) chaves.add(normalizarNome(escolha.escolhida.name));
        else chaves.add(normalizarNome(k.name));
      }
    }
  }
  return { acesso, progressao, chaves, origem };
}

/** O custo do nível (o total do nível, não a diferença): o do item, ou a tabela do sistema. */
export function custoDoNivel(hab, nivel) {
  const s = hab?.system ?? {};
  const bruto = { B: s.costBasic, A: s.costAdvanced, E: s.costSpecial }[nivel];
  if (bruto === undefined || bruto === null || String(bruto).trim() === "") return regrasDeXp().skillCost[nivel] ?? 0;
  return Math.max(0, valorDe(bruto));
}

/** A habilidade tem um Avançado de verdade (com texto e mais caro que o Básico)? */
export function temAvancado(hab) {
  const s = hab?.system ?? {};
  if ((s.level || "B") === "E") return false;
  const texto = semTags(s.descAdvanced);
  return !!texto && texto !== "—" && texto !== "-" && custoDoNivel(hab, "A") > custoDoNivel(hab, "B");
}

/** Habilidade que só existe no Épico (as das carreiras): fora da criação. */
export const soEpica = (hab) => (hab?.system?.level || "B") === "E";

/**
 * O custo de cada degrau até o nível — a regra de skillStepCosts do sistema
 * build 38: cada nível custa o seu preço CHEIO (os níveis somam: 10 no
 * Básico e 30 no Avançado são 40 no Avançado) e sai de um bolso, com a regra
 * de dobrar daquele bolso.
 * @param {object} hab  entrada do catálogo (ou item) de habilidade
 * @param {object} ctx  contextoDasListas
 * @param {"creation"|"race"|""} bolso  o bolso do Básico
 * @param {"B"|"A"} nivel
 * @param {"creation"|"race"|""|null} bolsoA  o bolso do Avançado (null = o mesmo do Básico)
 */
export function passosDeCusto(hab, ctx, bolso, nivel = "B", bolsoA = null) {
  const nome = normalizarNome(hab?.name);
  const chave = ctx.chaves.has(nome);
  // A chave conta como da lista (o sistema de 27/12): nunca dobra por "fora".
  const naLista = ctx.acesso.has(nome) || chave;
  const deProgressao = ctx.progressao.has(nome);
  const dobro = regrasDeXp().offListMultiplier;
  const ate = Math.max(0, NIVEIS.indexOf(nivel));
  const out = [];
  for (let i = 0; i <= ate; i++) {
    const lv = NIVEIS[i];
    const doDegrau = lv === "B" ? bolso : (bolsoA ?? bolso);
    const base = custoDoNivel(hab, lv);
    // O preço CHEIO do nível: nada é descontado do que o de baixo custou.
    const incremento = base;
    const fora = !naLista && doDegrau !== "race";
    const progCriacao = deProgressao && doDegrau === "creation";
    // Só o Básico da chave é de graça (o sistema de 27/12); o Avançado e o Épico, o preço da lista.
    const gratis = chave && lv === "B";
    const mult = gratis ? 0 : (fora || progCriacao) ? dobro : 1;
    const motivo = gratis ? "chave" : fora && progCriacao ? "fora da lista e de progressão"
      : fora ? "fora das listas" : progCriacao ? "de progressão, na criação" : "";
    out.push({ nivel: lv, bolso: doDegrau, base, incremento, mult, total: incremento * mult, motivo });
  }
  return out;
}

/** O custo total da habilidade até o nível (com o bolso do Básico e, se diferente, o do Avançado). */
export function custoDaHabilidade(hab, ctx, bolso, nivel = "B", bolsoA = null) {
  return passosDeCusto(hab, ctx, bolso, nivel, bolsoA).reduce((t, p) => t + p.total, 0);
}

/** O XP que a complicação concede (vazio = o padrão do sistema). */
export function xpDaComplicacao(comp) {
  const bruto = comp?.system?.xp;
  if (bruto === undefined || bruto === null || String(bruto).trim() === "") return Math.max(0, regrasDeXp().complicationXp);
  return Math.max(0, valorDe(bruto));
}

/** O custo da herança em XP de criação. */
export const custoDaHeranca = (her) => Math.max(0, valorDe(her?.system?.cost));
/** O XP de raça que a raça carrega. */
export const xpDaRaca = (raca) => Math.max(0, valorDe(raca?.system?.creationXp));

/**
 * As complicações escolhidas, como entradas do catálogo (sem repetir). Lê a
 * lista `complicacoes` e — de antes de poder escolher várias — `complicacao`.
 */
export function complicacoesEscolhidas(estado, cat) {
  const chaves = [...(estado?.complicacoes ?? []), ...(estado?.complicacao ? [estado.complicacao] : [])];
  return [...new Set(chaves)].map((k) => cat.porChave.get(k)).filter(Boolean);
}

/**
 * As habilidades-chave da vocação como entram na ficha: a de escolha já
 * feita no lugar da genérica (a ainda por escolher fica de fora). [{ nome,
 * hab }] — hab é a escolhida do catálogo ou o retrato que a vocação guarda
 * (com os custos e o texto do Avançado).
 */
export function chavesDaCriacao(estado, cat, escolha = chaveDeEscolha(estado, cat)) {
  const voc = estado?.vocacao ? cat.porChave.get(estado.vocacao) : null;
  const out = [];
  for (const k of voc?.system?.keySkills ?? []) {
    if (!k?.name) continue;
    if (familiaDaChave(k.name)) {
      if (escolha?.escolhida && !out.some((x) => x.hab === escolha.escolhida)) out.push({ nome: escolha.escolhida.name, hab: escolha.escolhida });
      continue;
    }
    out.push({ nome: k.name, hab: k });
  }
  return out;
}

/**
 * Os dois bolsos da criação, com o que já saiu de cada um.
 *  - XP de criação: 60 + as complicações − a herança − as habilidades pagas com ele;
 *  - XP de raça: o da raça − as habilidades pagas com ele.
 * O Avançado da chave comprado na criação (estado.chavesNoAvancado) sai do
 * bolso escolhido para ele: o Básico vem de graça com a vocação.
 */
export function bolsosDaCriacao(estado, cat) {
  const defs = definicoesEscolhidas(estado, cat);
  const escolha = chaveDeEscolha(estado, cat);
  const ctx = contextoDasListas(defs, escolha);
  const comps = complicacoesEscolhidas(estado, cat);
  // O XP de todas soma no bolso da criação, como o computeXpGained do sistema.
  const xpComp = comps.reduce((t, c) => t + xpDaComplicacao(c), 0);
  const heranca = defs.heranca ? custoDaHeranca(defs.heranca) : 0;
  const raca = defs.raca ? xpDaRaca(defs.raca) : 0;
  let gastoC = 0;
  let gastoR = 0;
  const linhas = [];
  for (const e of estado?.habilidades ?? []) {
    const h = cat.porChave.get(e.chave);
    if (!h || ctx.chaves.has(normalizarNome(h.name))) continue;
    const passos = passosDeCusto(h, ctx, e.bolso, e.nivel, e.bolsoA ?? null);
    // Cada nível desconta do bolso que o pagou.
    for (const p of passos) {
      if (p.bolso === "race") gastoR += p.total;
      else gastoC += p.total;
    }
    linhas.push({ ...e, hab: h, total: passos.reduce((t, p) => t + p.total, 0), passos });
  }
  // O Avançado da chave (27/12): o preço da lista (a chave nunca dobra por "fora"), do bolso da subida.
  const chavesNoAvancado = [];
  for (const k of chavesDaCriacao(estado, cat, escolha)) {
    const bolsoA = estado?.chavesNoAvancado?.[normalizarNome(k.nome)];
    if (!BOLSOS[bolsoA] || !temAvancado(k.hab)) continue;
    const passos = passosDeCusto(k.hab, ctx, bolsoA, "A");
    for (const p of passos) {
      if (p.bolso === "race") gastoR += p.total;
      else gastoC += p.total;
    }
    chavesNoAvancado.push({ nome: k.nome, hab: k.hab, bolsoA, passos, total: passos.reduce((t, p) => t + p.total, 0) });
  }
  const base = regrasDeXp().creationXp;
  return {
    ctx, linhas, defs, escolha, chavesNoAvancado,
    complicacoes: comps,
    criacao: { base, complicacao: xpComp, heranca, max: base + xpComp, gasto: heranca + gastoC, habilidades: gastoC,
      resta: base + xpComp - heranca - gastoC },
    raca: { max: raca, gasto: gastoR, resta: raca - gastoR },
  };
}

/**
 * O que um texto tem de PRÓPRIO entre os textos das opções da mesma família:
 * tira o começo que todas repetem (o texto geral do Pacto, do Aspecto), até
 * o fim da última frase em comum — é o que a janela mostra da opção.
 */
export function parteEspecifica(texto, textos) {
  const lista = (textos ?? []).filter(Boolean);
  if (lista.length < 2) return texto;
  let n = 0;
  const menor = Math.min(...lista.map((t) => t.length));
  while (n < menor && lista.every((t) => t[n] === lista[0][n])) n++;
  const corte = lista[0].lastIndexOf(". ", n - 1);
  return corte > 0 ? texto.slice(corte + 2).trim() : texto;
}

/** "Segundo Aspecto [Fogo]" → "fogo": o aspecto de uma habilidade de Aspecto (ou ""). */
export function aspectoDe(nome) {
  return /^(primeiro|segundo|terceiro) aspecto \[/.test(semAcento(nome)) ? semAcento(subgrupoDe(nome)) : "";
}

/**
 * As habilidades que a criação oferece, separadas em "das listas" e "fora
 * das listas". Ficam de fora a chave, as já escolhidas, as que a ficha já
 * tem, as só Épicas — e, numa chave de escolha ÚNICA (um Pacto, um Primeiro
 * Aspecto, um Juramento, uma Presa de Caça), as outras opções dela; e um
 * aspecto que o personagem já tem não se repete no Segundo nem no Terceiro
 * Aspecto. As outras Escolas Arcanas ficam (27/12): se compram pelo preço
 * normal, da lista do Mago.
 */
export function habilidadesDisponiveis(estado, cat, { jaTem = new Set() } = {}) {
  const { ctx, escolha } = bolsosDaCriacao(estado, cat);
  const nomesEscolhidos = (estado?.habilidades ?? []).map((e) => cat.porChave.get(e.chave)?.name).filter(Boolean);
  const escolhidas = new Set(nomesEscolhidos.map(normalizarNome));
  const aspectos = new Set([...nomesEscolhidos, escolha?.escolhida?.name, ...[...jaTem]].map(aspectoDe).filter(Boolean));
  // As famílias de uma só que o personagem já tem ou já leva: a outra opção some (a Escola Arcana se repete).
  const tem = [...nomesEscolhidos, escolha?.escolhida?.name, ...[...jaTem]].filter(Boolean);
  const tomadas = [...familiasDeUmaSo(cat.vocacoes)].filter((f) => tem.some((n) => daFamilia(n, f)));
  const listas = [];
  const fora = [];
  for (const h of cat.habilidades ?? []) {
    if (soEpica(h)) continue;
    const n = normalizarNome(h.name);
    if (ctx.chaves.has(n) || escolhidas.has(n) || jaTem.has(n)) continue;
    if (escolha && escolha.unica && daFamilia(h.name, escolha.familia)) continue;
    if (tomadas.some((f) => daFamilia(h.name, f))) continue;
    if (aspectoDe(h.name) && aspectos.has(aspectoDe(h.name))) continue;
    (ctx.acesso.has(n) ? listas : fora).push(h);
  }
  return { listas, fora, ctx };
}

/* ------------------------------------------------------------------ */
/*  Atributos                                                          */
/* ------------------------------------------------------------------ */

export const atributosIniciais = () => Object.fromEntries(ATRIBUTOS.map(([k]) => [k, ATRIBUTO_MIN]));
export const pontosGastos = (attrs) => ATRIBUTOS.reduce((t, [k]) => t + (Number(attrs?.[k]) || 0), 0);
export const pontosRestantes = (attrs) => PONTOS_DE_ATRIBUTO - pontosGastos(attrs);

/**
 * Sobe (+1) ou desce (−1) um atributo, nunca fora de 2–5 nem além dos 15
 * pontos. Livre (NPC): de 0 para cima, sem teto e sem os pontos.
 */
export function mudarAtributo(attrs, chave, delta, { livre = false } = {}) {
  if (livre) {
    const v = Number(attrs?.[chave]);
    const novo = (Number.isFinite(v) ? v : ATRIBUTO_MIN) + Math.sign(delta);
    return novo < ATRIBUTO_MIN_LIVRE ? attrs : { ...attrs, [chave]: novo };
  }
  const atual = Number(attrs?.[chave]) || ATRIBUTO_MIN;
  const novo = atual + Math.sign(delta);
  if (novo < ATRIBUTO_MIN || novo > ATRIBUTO_MAX) return attrs;
  if (delta > 0 && pontosRestantes(attrs) <= 0) return attrs;
  return { ...attrs, [chave]: novo };
}

/** Na ficha de NPC: o atributo com o valor digitado (inteiro, de 0 para cima). */
export function definirAtributo(attrs, chave, valor) {
  if (!NOME_DO_ATRIBUTO[chave] || String(valor ?? "").trim() === "") return attrs;
  const n = Math.floor(Number(valor));
  if (!Number.isFinite(n) || n < ATRIBUTO_MIN_LIVRE) return attrs;
  return { ...attrs, [chave]: n };
}

/**
 * Os atributos que a raça deixa receber o dado de melhoria: a marca do
 * compêndio, ou o texto "Dado de Melhoria: Vigor ou Força." da descrição.
 */
export function dadosDeMelhoria(raca) {
  const marcados = raca?.flags?.[MODULE_ID]?.dadoDeMelhoria;
  if (Array.isArray(marcados) && marcados.length) return marcados.filter((k) => NOME_DO_ATRIBUTO[k]);
  const m = semTags(raca?.system?.description).match(/Dado de Melhoria:\s*([^.]+)\./i);
  const texto = semAcento(m?.[1] ?? "");
  if (!texto) return [];
  if (texto.includes("escolha")) return ATRIBUTOS.map(([k]) => k);
  const porNome = { forca: "forca", agilidade: "agilidade", vigor: "vigor", mente: "mente", percepcao: "percepcao" };
  return texto.split(/,| ou /).map((p) => porNome[p.trim()]).filter(Boolean);
}

/** Os atributos do dado de melhoria em palavras: "Vigor ou Força"; os cinco, "qualquer atributo". */
export function dadosEmPalavras(chaves) {
  if (chaves.length >= ATRIBUTOS.length) return "qualquer atributo";
  const nomes = chaves.map((k) => NOME_DO_ATRIBUTO[k]);
  return nomes.length > 1 ? `${nomes.slice(0, -1).join(", ")} ou ${nomes.at(-1)}` : (nomes[0] ?? "—");
}

/* ------------------------------------------------------------------ */
/*  Complicações e magias das palavras                                 */
/* ------------------------------------------------------------------ */

/** "Palavra Arcana [ignis]" → "ignis" (ou ""). */
export function palavraDaHabilidade(nome) {
  const m = String(nome ?? "").match(/^Palavra Arcana\s*[[(]\s*([^\])]+?)\s*[\])]$/i);
  return m ? semAcento(m[1]) : "";
}

/** As palavras arcanas que o personagem terá: as habilidades escolhidas, a chave e (sem limpar) as da ficha. */
export function palavrasDaCriacao(estado, cat, actor = null) {
  const out = new Set();
  const { defs } = bolsosDaCriacao(estado, cat);
  for (const e of estado?.habilidades ?? []) {
    const p = palavraDaHabilidade(cat.porChave.get(e.chave)?.name);
    if (p) out.add(p);
  }
  for (const k of defs.vocacao?.system?.keySkills ?? []) {
    const p = palavraDaHabilidade(k?.name);
    if (p) out.add(p);
  }
  if (actor && !estado?.limpar) {
    for (const i of actor.items ?? []) if (i.type === "habilidade") {
      const p = palavraDaHabilidade(i.name);
      if (p) out.add(p);
    }
  }
  return out;
}

/** A palavra que o pré-requisito da complicação pede ("Palavra Arcana [ignis]" → "ignis"). */
export const palavraDoPreRequisito = (comp) => palavraDaHabilidade(comp?.system?.prereq);

/** As complicações possíveis: as que não pedem palavra, e as da palavra que o personagem terá. */
export function complicacoesPossiveis(estado, cat, actor = null) {
  const palavras = palavrasDaCriacao(estado, cat, actor);
  return (cat.complicacoes ?? []).filter((c) => {
    const p = palavraDoPreRequisito(c);
    return !p || palavras.has(p);
  });
}

/** As magias menores das palavras (do compêndio), sem as que a ficha já tem. */
export function magiasDasPalavras(palavras, magias, jaTem = new Set()) {
  return (magias ?? []).filter((m) => (m.system?.tier || "Menor") === "Menor"
    && palavras.has(semAcento(m.system?.wordId)) && !jaTem.has(normalizarNome(m.name)))
    .sort((a, b) => semAcento(a.system?.wordId).localeCompare(semAcento(b.system?.wordId)) || a.name.localeCompare(b.name, "pt-BR"));
}

/* ------------------------------------------------------------------ */
/*  Loja                                                               */
/* ------------------------------------------------------------------ */

/** O orçamento da criação, em cobre (100 PO = 10.000). */
export function orcamentoEmCobre() {
  let po = DINHEIRO_INICIAL_PO;
  try {
    const v = Number(globalThis.game?.settings?.get?.(MODULE_ID, "dinheiroInicial"));
    if (Number.isFinite(v) && v >= 0) po = v;
  } catch (e) { /* configuração ainda não registrada */ }
  return Math.round(po * 100);
}

/** O preço de um equipamento do catálogo, em cobre. */
export const precoEmCobre = (eq) => emCobre(custoDoItem(eq?.system));

/** O que a loja oferece: o compêndio de Equipamentos, sem os serviços e sem o que não tem preço. */
export function itensDaLoja(cat) {
  return (cat.equipamentos ?? []).filter((e) => !FORA_DA_LOJA.has(e.system?.category) && precoEmCobre(e) > 0)
    .sort((a, b) => String(a.system?.category).localeCompare(String(b.system?.category), "pt-BR") || a.name.localeCompare(b.name, "pt-BR"));
}

/** O que a criação já gastou na loja, em cobre. */
export function gastoNaLoja(estado, cat) {
  return (estado?.equipamentos ?? []).reduce((t, e) => t + precoEmCobre(cat.porChave.get(e.chave)) * Math.max(0, e.qtd || 0), 0);
}

/* ------------------------------------------------------------------ */
/*  O estado da janela                                                 */
/* ------------------------------------------------------------------ */

/** Um estado novo; com a ficha, já começa na raça, herança, vocação e nação que ela tem. */
export function estadoInicial(actor = null, cat = null) {
  const e = {
    passo: 1, raca: "", heranca: "", vocacao: "", organizacao: "",
    chaveEscolhida: "",
    atributos: atributosIniciais(), dadoDeMelhoria: "",
    habilidades: [], complicacoes: [], equipamentos: [],
    // O nível em que os botões de compra compram: o Básico, ou o Avançado de uma vez.
    nivelDaCompra: "B",
    // O Avançado da habilidade-chave comprado já na criação: { nome normalizado da chave: bolso da subida }.
    chavesNoAvancado: {},
    busca: { listas: "", complicacoes: "", fora: "", loja: "" },
    limpar: !!fichaComItens(actor),
    // Ficha de NPC: os preços são referência, os atributos e o dinheiro, livres.
    livre: ehNpc(actor),
  };
  if (actor && cat) {
    for (const [tipo, pack] of DEFINICOES) {
      const tem = [...(actor.items ?? [])].find((i) => i.type === tipo);
      const achado = tem && (cat[pack] ?? []).find((d) => normalizarNome(d.name) === normalizarNome(tem.name));
      if (achado) e[tipo] = achado.chave;
    }
    // A chave de escolha que a vocação da ficha já fez (Pacto [Abissal]...).
    const escolha = chaveDeEscolha(e, cat);
    const vocDaFicha = [...(actor.items ?? [])].find((i) => i.type === "vocacao");
    if (escolha && vocDaFicha) {
      for (const k of vocDaFicha.system?.keySkills ?? []) {
        const v = escolha.variantes.find((x) => normalizarNome(x.name) === normalizarNome(k?.name));
        if (v) { e.chaveEscolhida = v.chave; break; }
      }
    }
  }
  return e;
}

/** O que a ficha já tem (o que "começar do zero" apagaria). */
export function fichaComItens(actor) {
  return [...(actor?.items ?? [])].length;
}

/**
 * As palavras que faltam: a Escola Arcana é de uma Palavra Arcana que o
 * personagem tenha aprendido — a da chave e cada uma das compradas a mais
 * (27/12) —, e o Efeito Colateral de uma palavra pede a palavra.
 */
export function palavrasQueFaltam(estado, cat, actor = null) {
  const escola = [];
  const complicacoes = [];
  const { escolha } = bolsosDaCriacao(estado, cat);
  const palavras = palavrasDaCriacao(estado, cat, actor);
  const escolas = [escolha?.escolhida, ...(estado?.habilidades ?? []).map((e) => cat.porChave.get(e.chave))]
    .filter((h) => h && /^escola arcana \[/.test(semAcento(h.name)));
  for (const h of [...new Map(escolas.map((x) => [normalizarNome(x.name), x])).values()]) {
    const palavra = semAcento(subgrupoDe(h.name));
    if (palavra && !palavras.has(palavra)) escola.push(`${h.name} pede a Palavra Arcana [${subgrupoDe(h.name)}] (compre no passo 3).`);
  }
  for (const comp of complicacoesEscolhidas(estado, cat)) {
    const palavra = palavraDoPreRequisito(comp);
    if (palavra && !palavras.has(palavra)) complicacoes.push(`${comp.name} pede a Palavra Arcana [${palavra}].`);
  }
  return { escola, complicacoes };
}

/**
 * O custo de REFERÊNCIA (a ficha de NPC): o que as habilidades e a herança
 * custariam a um personagem e o XP que ele teria para elas (60, as
 * complicações e o XP de raça).
 */
export function referenciaDaCriacao(estado, cat) {
  const b = bolsosDaCriacao(estado, cat);
  return {
    custo: b.criacao.gasto + b.raca.gasto,
    habilidades: b.criacao.habilidades + b.raca.gasto,
    heranca: b.criacao.heranca,
    teria: b.criacao.max + b.raca.max,
    base: b.criacao.base, complicacoes: b.criacao.complicacao, raca: b.raca.max,
  };
}

/**
 * Problemas que impedem criar (a lista vazia = pronto). Na ficha de NPC, só
 * a raça, a vocação e a chave de escolha dela: o resto é referência (ver
 * avisosDaCriacao).
 */
export function problemasDaCriacao(estado, cat, actor = null) {
  const out = [];
  const { criacao, raca, defs, escolha } = bolsosDaCriacao(estado, cat);
  if (!defs.raca) out.push("Escolha a raça.");
  if (!defs.vocacao) out.push("Escolha a vocação.");
  if (escolha && !escolha.escolhida) out.push(`Escolha a habilidade-chave de ${defs.vocacao.name}: ${escolha.familia} (passo 1).`);
  if (estado?.livre) return out;
  // A Escola Arcana é de uma Palavra Arcana que o personagem tenha aprendido.
  const faltam = palavrasQueFaltam(estado, cat, actor);
  out.push(...faltam.escola);
  const resta = pontosRestantes(estado.atributos);
  if (resta > 0) out.push(`Distribua os ${PONTOS_DE_ATRIBUTO} pontos de atributo (faltam ${resta}).`);
  if (resta < 0) out.push(`Pontos de atributo demais (${-resta} acima de ${PONTOS_DE_ATRIBUTO}).`);
  if (ATRIBUTOS.some(([k]) => estado.atributos[k] < ATRIBUTO_MIN || estado.atributos[k] > ATRIBUTO_MAX)) {
    out.push(`Cada atributo fica entre ${ATRIBUTO_MIN} e ${ATRIBUTO_MAX}.`);
  }
  const permitidos = dadosDeMelhoria(defs.raca);
  if (defs.raca && permitidos.length && !permitidos.includes(estado.dadoDeMelhoria)) {
    out.push(`Escolha o dado de melhoria da raça (${dadosEmPalavras(permitidos)}).`);
  }
  if (criacao.resta < 0) out.push(`O XP de criação ficou negativo (${criacao.resta}).`);
  if (raca.resta < 0) out.push(`O XP de raça ficou negativo (${raca.resta}).`);
  out.push(...faltam.complicacoes);
  const sobra = orcamentoEmCobre() - gastoNaLoja(estado, cat);
  if (sobra < 0) out.push(`Os equipamentos passam do dinheiro em ${rotuloEmOuro(-sobra)}.`);
  return out;
}

/**
 * Na ficha de NPC, o que um personagem não poderia ter — e o NPC pode: os
 * atributos fora da regra, o XP de referência acima do de um personagem, a
 * palavra que a Escola Arcana ou a complicação pede. Não impede criar.
 */
export function avisosDaCriacao(estado, cat, actor = null) {
  if (!estado?.livre) return [];
  const out = [];
  const soma = pontosGastos(estado.atributos);
  if (soma !== PONTOS_DE_ATRIBUTO) out.push(`Os atributos somam ${soma} (um personagem distribui ${PONTOS_DE_ATRIBUTO}).`);
  if (ATRIBUTOS.some(([k]) => estado.atributos[k] < ATRIBUTO_MIN || estado.atributos[k] > ATRIBUTO_MAX)) {
    out.push(`Há atributo fora de ${ATRIBUTO_MIN} a ${ATRIBUTO_MAX}, o limite de um personagem.`);
  }
  const ref = referenciaDaCriacao(estado, cat);
  if (ref.custo > ref.teria) out.push(`As habilidades e a herança custariam ${ref.custo} de XP a um personagem — ${ref.custo - ref.teria} a mais do que ele teria (${ref.teria}).`);
  const faltam = palavrasQueFaltam(estado, cat, actor);
  out.push(...faltam.escola, ...faltam.complicacoes);
  return out;
}

/* ------------------------------------------------------------------ */
/*  O que vai para a ficha                                             */
/* ------------------------------------------------------------------ */

/** Os dados de um item do catálogo para criar na ficha (com a origem do compêndio). */
export function dadosParaCriar(e) {
  const g = globalThis.game;
  let dados;
  if (e.origem === "compêndio" && e.doc && typeof g?.items?.fromCompendium === "function") {
    dados = g.items.fromCompendium(e.doc, { clearFolder: true });
    delete dados.folder;
  } else {
    dados = clone(typeof e.doc?.toObject === "function" ? e.doc.toObject() : e.doc ?? {
      name: e.name, type: e.type, img: e.img, system: e.system, flags: e.flags,
    });
    delete dados._id;
    delete dados.folder;
    delete dados.sort;
    delete dados.ownership;
  }
  if (e.origem === "compêndio" && /^Compendium\./.test(e.chave)) {
    dados._stats = { ...(dados._stats ?? {}), compendiumSource: e.chave };
  }
  return dados;
}

/** Os traços e a habilidade-chave das definições, como o arraste delas cria. */
export function concedidosPelasDefinicoes(defs, jaTem = new Set()) {
  const itens = [];
  const vistos = new Set(jaTem);
  for (const [tipo] of DEFINICOES) {
    const d = defs[tipo];
    if (!d) continue;
    for (const t of d.system?.grantedTraits ?? []) {
      const n = `traco|${String(t?.name ?? "").trim().toLowerCase()}`;
      if (!t?.name || vistos.has(n)) continue;
      vistos.add(n);
      itens.push({ name: t.name, type: "traco", img: t.img || "icons/svg/aura.svg", system: clone(t.system ?? {}),
        ...(t.sourceUuid ? { _stats: { compendiumSource: t.sourceUuid } } : {}) });
    }
    for (const k of d.system?.keySkills ?? []) {
      const n = `habilidade|${String(k?.name ?? "").trim().toLowerCase()}`;
      if (!k?.name || vistos.has(n)) continue;
      vistos.add(n);
      itens.push({ name: k.name, type: "habilidade", img: k.img || "icons/svg/book.svg", system: clone(k.system ?? {}),
        ...(k.sourceUuid ? { _stats: { compendiumSource: k.sourceUuid } } : {}) });
    }
  }
  return itens;
}

/**
 * O plano da criação: a atualização da ficha e os itens a criar, na ordem —
 * definições, traços e chave, habilidades (com o bolso e o nível),
 * complicação, equipamentos e magias menores.
 */
/**
 * As definições como vão para a ficha:
 *  - com a chave de escolha feita, a vocação leva no keySkills a habilidade
 *    escolhida no lugar da genérica (é o que a deixa de graça, e é ela que
 *    entra na ficha);
 *  - a Lista de Progressão da vocação sem o que está na lista inicial da
 *    raça, da herança ou da nação (é o que o sistema lê para dobrar; ver
 *    progressao.mjs), com o que saiu guardado nas flags.
 */
export function definicoesParaCriar(defs, escolha) {
  if (!defs?.vocacao) return defs;
  const voc = defs.vocacao;
  let system = voc.system;
  let flags = voc.flags;
  if (escolha?.escolhida) {
    const snap = snapshotDaHabilidade(escolha.escolhida);
    system = { ...system, keySkills: trocarChave(system?.keySkills, escolha.generica.name, snap) };
  }
  const outras = DEFINICOES.map(([t]) => defs[t]).filter((d) => d && d !== voc);
  const efetiva = progressaoEfetiva({ system, flags }, outras);
  if (efetiva.mudou) {
    system = { ...system, progressionList: efetiva.progressao };
    flags = { ...(flags ?? {}), [MODULE_ID]: { ...(flags?.[MODULE_ID] ?? {}), foraDaProgressao: efetiva.tiradas } };
  }
  if (system === voc.system && flags === voc.flags) return defs;
  return { ...defs, vocacao: { ...voc, system, flags } };
}

export function montarCriacao(estado, cat, actor = null) {
  const b = bolsosDaCriacao(estado, cat);
  const { linhas } = b;
  const defs = definicoesParaCriar(b.defs, b.escolha);
  const manter = actor && !estado.limpar;
  const jaTem = new Set(manter ? [...actor.items].map((i) => `${i.type}|${String(i.name).trim().toLowerCase()}`) : []);
  const atualizacao = {};
  for (const [k] of ATRIBUTOS) {
    atualizacao[`system.attributes.${k}.value`] = estado.atributos[k];
    atualizacao[`system.attributes.${k}.dice`] = estado.dadoDeMelhoria === k ? 1 : 0;
  }
  // A bolsa em ouro, prata e cobre, como o livro conta (58 PO, não 5 PL e 8 PO).
  // No NPC, a loja não cobra: a bolsa fica como está.
  if (!estado.livre) atualizacao["system.coins"] = emOuro(orcamentoEmCobre() - gastoNaLoja(estado, cat));
  atualizacao["system.details.race"] = defs.raca?.name ?? "";
  atualizacao["system.details.heritage"] = defs.heranca?.name ?? "";
  atualizacao["system.details.vocation"] = defs.vocacao?.name ?? "";
  if (defs.organizacao) {
    // As organizações do compêndio são as Nações de Ligeia (Sessão 7).
    atualizacao[defs.organizacao.origem === "compêndio" ? "system.details.nation" : "system.details.organizations"] = defs.organizacao.name;
  }
  const itens = [];
  for (const [tipo] of DEFINICOES) {
    const d = defs[tipo];
    if (!d) continue;
    if (tipo === "organizacao" && jaTem.has(`organizacao|${d.name.trim().toLowerCase()}`)) continue;
    const dados = dadosParaCriar(d);
    // A chave escolhida no lugar da genérica (o compêndio ainda traz a
    // genérica) e a Lista de Progressão sem o que tem preço normal por outra
    // lista.
    if (tipo === "vocacao" && d !== b.defs.vocacao) {
      dados.system = { ...(dados.system ?? {}), keySkills: clone(d.system.keySkills), progressionList: clone(d.system.progressionList) };
      if (d.flags?.[MODULE_ID]) dados.flags = { ...(dados.flags ?? {}), [MODULE_ID]: { ...(dados.flags?.[MODULE_ID] ?? {}), ...clone(d.flags[MODULE_ID]) } };
    }
    itens.push(dados);
  }
  itens.push(...concedidosPelasDefinicoes(defs, jaTem));
  // O Avançado da chave comprado na criação: ela nasce no Avançado, com o bolso da subida
  // (o Básico, de graça, não tira de bolso nenhum). A chave que a ficha já tem fica como está.
  for (const k of b.chavesNoAvancado) {
    const item = itens.find((i) => i.type === "habilidade" && normalizarNome(i.name) === normalizarNome(k.nome));
    if (item) item.system = { ...(item.system ?? {}), level: "A", xpSource: k.bolsoA, xpSourceA: k.bolsoA, xpSourceE: "inherit" };
  }
  for (const l of linhas) {
    const dados = dadosParaCriar(l.hab);
    // O bolso de cada nível: o do Básico em xpSource; o do Avançado em
    // xpSourceA ("inherit" = o mesmo do Básico, como o sistema entende).
    const bolsoA = l.nivel === "A" && l.bolsoA && l.bolsoA !== l.bolso ? l.bolsoA : "inherit";
    dados.system = { ...(dados.system ?? {}), level: l.nivel, xpSource: l.bolso, xpSourceA: bolsoA, xpSourceE: "inherit" };
    itens.push(dados);
  }
  for (const comp of complicacoesEscolhidas(estado, cat)) itens.push(dadosParaCriar(comp));
  for (const e of estado.equipamentos ?? []) {
    const eq = cat.porChave.get(e.chave);
    if (!eq || !(e.qtd > 0)) continue;
    const dados = dadosParaCriar(eq);
    dados.system = { ...(dados.system ?? {}), qty: Math.max(1, Math.floor(Number(dados.system?.qty) || 1)) * e.qtd };
    itens.push(dados);
  }
  const magiasDaFicha = new Set(manter ? [...actor.items].filter((i) => i.type === "magia").map((i) => normalizarNome(i.name)) : []);
  const magias = magiasDasPalavras(palavrasDaCriacao(estado, cat, actor), cat.magias, magiasDaFicha);
  for (const m of magias) itens.push(dadosParaCriar(m));
  return { atualizacao, itens, magias, defs };
}

/**
 * Aplica o plano na ficha. Com "começar do zero", apaga antes os itens que
 * ela tem; sem, troca só a raça, a herança e a vocação (o sistema não deixa
 * duas) e mantém o resto.
 */
export async function aplicarCriacao(actor, estado, cat) {
  const plano = montarCriacao(estado, cat, actor);
  if (estado.limpar) {
    const ids = [...actor.items].map((i) => i.id);
    if (ids.length) await actor.deleteEmbeddedDocuments("Item", ids);
  } else {
    // A janela decide a raça, a herança e a vocação (começou com as da ficha):
    // as que a ficha tinha saem, mesmo a herança que ficou sem escolha — e,
    // com elas, a chave genérica que esperava a escolha ("Pacto [Único]"; a
    // "Primeiro Aspecto" das versões antigas, se a escolha agora é dessa família).
    const familia = semAcento(bolsosDaCriacao(estado, cat).escolha?.familia ?? "");
    const lugarDaChave = (i) => i.type === "habilidade" && !!familiaDaChave(i.name)
      && (/\[\s*(único|unico|qualquer)\s*\]\s*$/i.test(i.name) || semAcento(familiaDaChave(i.name)) === familia);
    const ids = [...actor.items].filter((i) => ["raca", "heranca", "vocacao"].includes(i.type) || lugarDaChave(i)).map((i) => i.id);
    if (ids.length) await actor.deleteEmbeddedDocuments("Item", ids);
  }
  await actor.update(plano.atualizacao);
  // ligeiaConfirmedReplace: a troca da raça/herança/vocação já foi feita aqui
  // (o sistema pararia para perguntar); ligeiaCriacao: as magias das palavras
  // já vão no plano (o gancho das palavras não as repete).
  await actor.createEmbeddedDocuments("Item", plano.itens, { ligeiaConfirmedReplace: true, ligeiaCriacao: true });
  // A Lista de Progressão com o que a ficha ficou de fato (sem "começar do
  // zero", uma definição que ela já tinha, como a nação, também conta).
  await sincronizarProgressao(actor);
  // Começa com os PV, os PM e os Pontos Heróicos cheios.
  const r = actor.system?.resources ?? {};
  const cheio = {};
  for (const k of ["hp", "mp", "heroic"]) if (Number.isFinite(Number(r[k]?.max))) cheio[`system.resources.${k}.value`] = Number(r[k].max);
  if (Object.keys(cheio).length) await actor.update(cheio);
  return plano;
}

/* ------------------------------------------------------------------ */
/*  A janela                                                           */
/* ------------------------------------------------------------------ */

const ApplicationV2 = globalThis.foundry?.applications?.api?.ApplicationV2 ?? class {};

export class CriacaoPersonagemApp extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "ligeia-criacao-{id}",
    classes: ["ligeia-criacao"],
    window: { title: "Criação Rápida de Personagem", icon: "fa-solid fa-user-plus", resizable: true },
    position: { width: 1060, height: 780 },
  };

  constructor(actor, options = {}) {
    super(options);
    this.actor = actor;
    this.catalogo = options.catalogo ?? null;
    this.criacao = null;
    this.rolagens = {};
  }

  get title() { return `Criação Rápida de ${ehNpc(this.actor) ? "NPC" : "Personagem"} — ${this.actor?.name ?? ""}`; }

  /** Ficha de NPC: os preços são referência; os atributos e o dinheiro, livres. */
  #livre() { return !!this.criacao?.livre; }

  async #preparar() {
    if (!this.catalogo) this.catalogo = await carregarCatalogo();
    if (!this.criacao) this.criacao = estadoInicial(this.actor, this.catalogo);
  }

  /** As habilidades que a ficha já tem e ficam (sem "começar do zero"). */
  #jaTem() {
    if (this.criacao?.limpar) return new Set();
    return new Set([...(this.actor?.items ?? [])].filter((i) => i.type === "habilidade").map((i) => normalizarNome(i.name)));
  }

  /* ---------------- ações (chamadas pelos botões e nos testes) ---------------- */

  irPara(passo) { this.criacao.passo = Math.min(5, Math.max(1, Number(passo) || 1)); return this.render(); }

  escolher(tipo, chave) {
    const s = this.criacao;
    s[tipo] = chave || "";
    if (tipo === "raca") {
      const permitidos = dadosDeMelhoria(this.catalogo.porChave.get(s.raca));
      if (!permitidos.includes(s.dadoDeMelhoria)) s.dadoDeMelhoria = permitidos.length === 1 ? permitidos[0] : "";
      // Sem raça que carregue XP, o que estava no bolso da raça passa para o da criação.
      if (!xpDaRaca(this.catalogo.porChave.get(s.raca))) {
        for (const h of s.habilidades) { h.bolso = "creation"; if (h.bolsoA) h.bolsoA = "creation"; }
        for (const n of Object.keys(s.chavesNoAvancado ?? {})) s.chavesNoAvancado[n] = "creation";
      }
    }
    // Outra vocação: a chave escolhida só fica se for da família da nova.
    if (tipo === "vocacao" && !chaveDeEscolha(s, this.catalogo)?.escolhida) s.chaveEscolhida = "";
    return this.render();
  }

  /** A habilidade-chave de escolha da vocação (Pacto [Abissal], Primeiro Aspecto [Fogo]...). */
  escolherChave(chave) {
    const s = this.criacao;
    const antes = chaveDeEscolha(s, this.catalogo)?.escolhida;
    s.chaveEscolhida = chave || "";
    const escolhida = chaveDeEscolha(s, this.catalogo)?.escolhida;
    // O Avançado comprado para a chave vai com ela para a nova escolha (o preço é o mesmo na família).
    const m = s.chavesNoAvancado ?? {};
    if (antes && escolhida && antes !== escolhida && m[normalizarNome(antes.name)]) {
      m[normalizarNome(escolhida.name)] = m[normalizarNome(antes.name)];
      delete m[normalizarNome(antes.name)];
    }
    // A escolhida é a chave, de graça: se ela estava entre as compradas, sai de lá.
    if (escolhida) s.habilidades = s.habilidades.filter((e) => e.chave !== escolhida.chave);
    return this.render();
  }

  /** O nível em que os botões de compra compram: "B" (Básico) ou "A" (o Avançado de uma vez). */
  mudarNivelDaCompra(nivel) {
    this.criacao.nivelDaCompra = nivel === "A" ? "A" : "B";
    return this.render();
  }

  mudarAtributo(chave, delta) {
    this.criacao.atributos = mudarAtributo(this.criacao.atributos, chave, delta, { livre: this.#livre() });
    return this.render();
  }

  /** Ficha de NPC: o valor digitado no atributo. */
  definirAtributo(chave, valor) {
    if (this.#livre()) this.criacao.atributos = definirAtributo(this.criacao.atributos, chave, valor);
    return this.render();
  }

  /** O dado de melhoria da raça ("" = nenhum: só na ficha de NPC). */
  escolherDado(chave) {
    if (chave || this.#livre()) this.criacao.dadoDeMelhoria = chave || "";
    return this.render();
  }

  /**
   * Compra uma habilidade com um bolso, no nível pedido (o da janela, se não
   * vier: Básico ou Avançado) — se o bolso dá conta. No Avançado, os dois
   * níveis saem do mesmo bolso; a tabela das escolhidas deixa separar.
   */
  adicionarHabilidade(chave, bolso = "creation", nivel = null) {
    const s = this.criacao;
    const h = this.catalogo.porChave.get(chave);
    if (!h || s.habilidades.some((e) => e.chave === chave)) return this.render();
    // Uma família de uma só (outro Pacto, outro Juramento, outra Presa de Caça...): não se compra a segunda.
    const escolhida = chaveDeEscolha(s, this.catalogo)?.escolhida;
    const nomes = [...s.habilidades.map((e) => this.catalogo.porChave.get(e.chave)?.name), escolhida?.name,
      ...(this.actor?.items ?? []).filter((i) => i.type === "habilidade" && !s.limpar).map((i) => i.name)];
    const tomada = familiaJaTomada(h.name, nomes, familiasDeUmaSo(this.catalogo.vocacoes));
    if (tomada) {
      globalThis.ui?.notifications?.warn?.(`${h.name}: ${tomada} é uma só — o personagem já tem (ou já leva) outra.`);
      return this.render();
    }
    const nv = (nivel ?? s.nivelDaCompra) === "A" && temAvancado(h) ? "A" : "B";
    // NPC: o preço é referência (o do XP de criação); nada barra a compra.
    if (this.#livre()) {
      s.habilidades.push({ chave, bolso: "creation", nivel: nv, bolsoA: null });
      return this.render();
    }
    const b = bolsosDaCriacao(s, this.catalogo);
    const custo = custoDaHabilidade(h, b.ctx, bolso, nv);
    const resta = bolso === "race" ? b.raca.resta : b.criacao.resta;
    if (custo > resta) {
      // No Avançado, cada nível pode sair de um XP: o Básico deste e a subida do outro.
      const dica = nv === "A" && b.raca.max > 0 && custoDaHabilidade(h, b.ctx, bolso, "B") <= resta
        ? " Compre no Básico e suba o Avançado com o outro XP, na tabela das escolhidas." : "";
      globalThis.ui?.notifications?.warn?.(`${h.name}${nv === "A" ? " (Avançado)" : ""} custa ${custo} de ${BOLSOS[bolso]} e restam ${resta}.${dica}`);
      return this.render();
    }
    s.habilidades.push({ chave, bolso, nivel: nv, bolsoA: null });
    return this.render();
  }

  removerHabilidade(chave) {
    this.criacao.habilidades = this.criacao.habilidades.filter((e) => e.chave !== chave);
    return this.render();
  }

  /** O que resta em cada bolso agora. */
  #restos() {
    const b = bolsosDaCriacao(this.criacao, this.catalogo);
    return { criacao: b.criacao.resta, raca: b.raca.resta };
  }

  /** A mudança deixou um bolso negativo (ou mais negativo do que já estava)? */
  #estourou(antes) {
    const d = this.#restos();
    return (d.criacao < 0 && d.criacao < antes.criacao) || (d.raca < 0 && d.raca < antes.raca);
  }

  /** Os bolsos que existem para este personagem (o da raça, só com uma raça que carrega XP). */
  #bolsosDisponiveis() {
    const b = bolsosDaCriacao(this.criacao, this.catalogo);
    return Object.keys(BOLSOS).filter((k) => k !== "race" || b.raca.max > 0);
  }

  /**
   * Troca o nível (Básico/Avançado) de uma habilidade escolhida. Subir para
   * o Avançado é uma compra à parte, com o bolso dela: `bolsoA` escolhe de
   * qual XP sai (o Básico pago com o XP de raça pode subir com o de criação);
   * sem ele, sai do bolso do Básico — ou, se ele não der conta, do outro.
   */
  mudarNivel(chave, nivel, bolsoA = null) {
    const e = this.criacao.habilidades.find((x) => x.chave === chave);
    const h = this.catalogo.porChave.get(chave);
    if (!e || !h || (nivel === "A" && !temAvancado(h))) return this.render();
    if (this.#livre()) {
      e.nivel = nivel === "A" ? "A" : "B";
      e.bolsoA = null;
      return this.render();
    }
    if (nivel !== "A") {
      // Descer devolve o XP do Avançado ao bolso que o pagou: sempre cabe.
      e.nivel = "B";
      e.bolsoA = null;
      return this.render();
    }
    const antes = { nivel: e.nivel, bolsoA: e.bolsoA };
    const restos = this.#restos();
    const disponiveis = this.#bolsosDisponiveis();
    const candidatos = bolsoA ? [bolsoA].filter((k) => disponiveis.includes(k))
      : [e.bolso, ...disponiveis.filter((k) => k !== e.bolso)];
    e.nivel = "A";
    for (const k of candidatos) {
      e.bolsoA = k === e.bolso ? null : k;
      if (!this.#estourou(restos)) return this.render();
    }
    Object.assign(e, antes);
    const ctx = bolsosDaCriacao(this.criacao, this.catalogo).ctx;
    const custo = (k) => passosDeCusto(h, ctx, e.bolso, "A", k)[1]?.total ?? custoDoNivel(h, "A");
    const resta = (k) => (k === "race" ? restos.raca : restos.criacao);
    globalThis.ui?.notifications?.warn?.(bolsoA
      ? `O ${BOLSOS[bolsoA] ?? bolsoA} não dá conta do Avançado de ${h.name} (${custo(bolsoA)} a mais; restam ${resta(bolsoA)}).`
      : `Nenhum XP dá conta do Avançado de ${h.name}: ${candidatos.map((k) => `${custo(k)} do ${BOLSOS[k]} (restam ${resta(k)})`).join(" ou ")}.`);
    return this.render();
  }

  /**
   * O Avançado da habilidade-chave, comprado já na criação (pedido de
   * 27/12): "" = só o Básico (o de graça, que vem com a vocação); um bolso =
   * a chave entra no Avançado, pagando com ele o preço da lista (a chave
   * nunca dobra por "fora"). No NPC, o bolso é o da criação (referência). A
   * chave que a ficha já tem (sem começar do zero) sobe na Evolução.
   */
  mudarChaveNoAvancado(nome, bolso) {
    const s = this.criacao;
    const n = normalizarNome(nome);
    const k = chavesDaCriacao(s, this.catalogo).find((x) => normalizarNome(x.nome) === n);
    if (!k || !temAvancado(k.hab)) return this.render();
    s.chavesNoAvancado ??= {};
    if (!bolso) {
      delete s.chavesNoAvancado[n];
      return this.render();
    }
    if (this.#jaTem().has(n)) {
      globalThis.ui?.notifications?.warn?.(`A ficha já tem ${k.nome}: sem começar do zero, ela fica como está — suba-a na Evolução.`);
      return this.render();
    }
    if (this.#livre()) {
      s.chavesNoAvancado[n] = "creation";
      return this.render();
    }
    if (!this.#bolsosDisponiveis().includes(bolso)) return this.render();
    const antes = s.chavesNoAvancado[n];
    const restos = this.#restos();
    s.chavesNoAvancado[n] = bolso;
    if (this.#estourou(restos)) {
      if (antes) s.chavesNoAvancado[n] = antes;
      else delete s.chavesNoAvancado[n];
      const b = bolsosDaCriacao(s, this.catalogo);
      const custo = passosDeCusto(k.hab, b.ctx, bolso, "A")[1]?.total ?? custoDoNivel(k.hab, "A");
      globalThis.ui?.notifications?.warn?.(`O ${BOLSOS[bolso]} não dá conta do Avançado de ${k.nome} (${custo}; restam ${bolso === "race" ? restos.raca : restos.criacao}).`);
    }
    return this.render();
  }

  /** O Avançado da chave só vale para a chave da vocação de agora, que tenha Avançado e que a ficha ainda não tenha. */
  #acertarChavesNoAvancado() {
    const s = this.criacao;
    if (!s) return;
    s.chavesNoAvancado ??= {};
    const validas = new Set(chavesDaCriacao(s, this.catalogo).filter((k) => temAvancado(k.hab)).map((k) => normalizarNome(k.nome)));
    const jaTem = this.#jaTem();
    for (const n of Object.keys(s.chavesNoAvancado)) {
      if (!validas.has(n) || jaTem.has(n) || !BOLSOS[s.chavesNoAvancado[n]]) delete s.chavesNoAvancado[n];
      else if (this.#livre()) s.chavesNoAvancado[n] = "creation";
    }
  }

  /** O seletor do Avançado de uma escolhida: "" = só o Básico; um bolso = sobe pagando com ele. */
  mudarAvancado(chave, bolso) {
    return bolso ? this.mudarNivel(chave, "A", bolso) : this.mudarNivel(chave, "B");
  }

  /**
   * Troca o bolso de um nível de uma habilidade escolhida — o do Básico
   * ("B") ou o do Avançado ("A"); cada um fica onde está quando o outro muda
   * — se os bolsos dão conta.
   */
  mudarBolso(chave, bolso, degrau = "B") {
    const e = this.criacao.habilidades.find((x) => x.chave === chave);
    if (!e || !BOLSOS[bolso]) return this.render();
    const antes = { bolso: e.bolso, bolsoA: e.bolsoA };
    const restos = this.#restos();
    if (degrau === "A") e.bolsoA = bolso;
    else {
      // O Avançado continua no bolso em que estava.
      if (e.nivel === "A" && !e.bolsoA) e.bolsoA = e.bolso;
      e.bolso = bolso;
    }
    if (e.bolsoA === e.bolso) e.bolsoA = null;
    if (this.#estourou(restos)) {
      Object.assign(e, antes);
      globalThis.ui?.notifications?.warn?.(`O ${BOLSOS[bolso]} não dá conta de ${this.catalogo.porChave.get(chave)?.name ?? "a habilidade"}${degrau === "A" ? " (Avançado)" : ""}.`);
    }
    return this.render();
  }

  /**
   * Marca ou desmarca uma complicação — quantas quiser: o XP de criação de
   * todas soma. Desmarcar uma que o XP já gastou deixa o bolso negativo (e o
   * Resumo avisa), como tirar a complicação da ficha faria.
   */
  escolherComplicacao(chave) {
    const s = this.criacao;
    const atuais = complicacoesEscolhidas(s, this.catalogo).map((c) => c.chave);
    s.complicacoes = atuais.includes(chave) ? atuais.filter((k) => k !== chave) : [...atuais, chave];
    delete s.complicacao;
    return this.render();
  }

  adicionarEquipamento(chave) {
    const s = this.criacao;
    const eq = this.catalogo.porChave.get(chave);
    if (!eq) return this.render();
    const sobra = orcamentoEmCobre() - gastoNaLoja(s, this.catalogo);
    if (!this.#livre() && precoEmCobre(eq) > sobra) {
      globalThis.ui?.notifications?.warn?.(`${eq.name} custa ${rotuloDasMoedas(custoDoItem(eq.system))} e restam ${rotuloEmOuro(sobra, { zero: "0" })}.`);
      return this.render();
    }
    const tem = s.equipamentos.find((e) => e.chave === chave);
    if (tem) tem.qtd += 1;
    else s.equipamentos.push({ chave, qtd: 1 });
    return this.render();
  }

  mudarQuantidade(chave, delta) {
    const s = this.criacao;
    const tem = s.equipamentos.find((e) => e.chave === chave);
    if (!tem) return this.render();
    if (delta > 0) return this.adicionarEquipamento(chave);
    tem.qtd -= 1;
    if (tem.qtd <= 0) s.equipamentos = s.equipamentos.filter((e) => e !== tem);
    return this.render();
  }

  removerEquipamento(chave) {
    this.criacao.equipamentos = this.criacao.equipamentos.filter((e) => e.chave !== chave);
    return this.render();
  }

  async criar() {
    const problemas = problemasDaCriacao(this.criacao, this.catalogo, this.actor);
    if (problemas.length) {
      globalThis.ui?.notifications?.warn?.(problemas[0]);
      this.criacao.passo = 5;
      return this.render();
    }
    const n = fichaComItens(this.actor);
    if (this.criacao.limpar && n) {
      const DialogV2 = globalThis.foundry?.applications?.api?.DialogV2;
      const ok = DialogV2 ? await DialogV2.confirm({
        window: { title: "Começar do zero" },
        content: `<p>Apagar os ${n} itens que <b>${esc(this.actor.name)}</b> tem agora e criar ${this.#livre() ? "o NPC" : "o personagem"} do zero?</p>`,
        rejectClose: false,
      }) : true;
      if (!ok) return;
    }
    const plano = await aplicarCriacao(this.actor, this.criacao, this.catalogo);
    const nMagias = plano.magias.length;
    globalThis.ui?.notifications?.info?.(`${this.actor.name} ${this.#livre() ? "(NPC) " : ""}criado: ${plano.defs.raca?.name} ${plano.defs.vocacao?.name}`
      + `${plano.defs.heranca ? ` (${plano.defs.heranca.name})` : ""} — ${plano.itens.length} itens na ficha`
      + `${nMagias ? `, ${nMagias} magia${nMagias > 1 ? "s" : ""} menor${nMagias > 1 ? "es" : ""} das Palavras Arcanas` : ""}.`);
    await this.close();
    this.actor?.sheet?.render?.(true);
    return plano;
  }

  /* ---------------- desenho ---------------- */

  async _renderHTML() {
    await this.#preparar();
    this.#acertarChavesNoAvancado();
    const s = this.criacao;
    const cat = this.catalogo;
    const b = bolsosDaCriacao(s, cat);
    const el = globalThis.document?.createElement?.("div") ?? { innerHTML: "" };
    el.className = "criacao-raiz";
    const corpo = [this.#passo1, this.#passo2, this.#passo3, this.#passo4, this.#passo5][s.passo - 1].call(this, b);
    el.innerHTML = `${ESTILO}
      <nav class="cr-passos">${PASSOS.map(([n, nome]) => `<button type="button" data-acao="passo" data-valor="${n}"
        class="${n === s.passo ? "atual" : ""}">${n} · ${esc(nome)}</button>`).join("")}</nav>
      ${this.#livre() ? this.#barraLivre(b) : this.#barraDeBolsos(b)}
      <section class="cr-corpo" data-rolagem="corpo">${corpo}</section>
      <footer class="cr-rodape">
        <button type="button" data-acao="cancelar">Cancelar</button>
        <span class="cr-espaco"></span>
        ${s.passo > 1 ? `<button type="button" data-acao="passo" data-valor="${s.passo - 1}"><i class="fa-solid fa-chevron-left"></i> Voltar</button>` : ""}
        ${s.passo < 5 ? `<button type="button" data-acao="passo" data-valor="${s.passo + 1}">Avançar <i class="fa-solid fa-chevron-right"></i></button>`
          : `<button type="button" class="cr-criar" data-acao="criar" ${problemasDaCriacao(s, cat, this.actor).length ? "disabled" : ""}>
             <i class="fa-solid fa-user-check"></i> ${this.#livre() ? "Criar NPC" : "Criar personagem"}</button>`}
      </footer>`;
    return el;
  }

  #barraDeBolsos(b) {
    const s = this.criacao;
    const c = b.criacao;
    const partes = [`${c.base}`];
    if (c.complicacao) partes.push(`+ ${c.complicacao} (${b.complicacoes.length > 1 ? `${b.complicacoes.length} complicações` : "complicação"})`);
    if (c.heranca) partes.push(`− ${c.heranca} (herança)`);
    const sobra = orcamentoEmCobre() - gastoNaLoja(s, this.catalogo);
    const resta = pontosRestantes(s.atributos);
    return `<div class="cr-bolsos">
      <span class="${c.resta < 0 ? "neg" : ""}" title="XP de criação: ${esc(partes.join(" "))}; pago em habilidades: ${c.habilidades}">
        <b>XP de criação</b> ${esc(partes.join(" "))} · resta <b>${c.resta}</b></span>
      ${b.raca.max ? `<span class="${b.raca.resta < 0 ? "neg" : ""}" title="O XP de raça nunca custa o dobro, nem fora das listas."><b>XP de raça</b> ${b.raca.max} · resta <b>${b.raca.resta}</b></span>` : ""}
      <span class="${resta < 0 ? "neg" : ""}"><b>Atributos</b> restam <b>${resta}</b></span>
      <span class="${sobra < 0 ? "neg" : ""}"><b>Bolsa</b> resta <b>${esc(rotuloEmOuro(sobra, { zero: "0" }))}</b></span>
    </div>`;
  }

  /**
   * A barra da ficha de NPC: o custo de referência (o que as habilidades e a
   * herança custariam a um personagem, e o XP que ele teria), a soma dos
   * atributos e o total da loja — nada disso barra.
   */
  #barraLivre(b) {
    const s = this.criacao;
    const ref = referenciaDaCriacao(s, this.catalogo);
    const partes = [`${ref.base}`];
    if (ref.complicacoes) partes.push(`+ ${ref.complicacoes} (complicações)`);
    if (ref.raca) partes.push(`+ ${ref.raca} (raça)`);
    return `<div class="cr-bolsos">
      <span title="NPCs não têm XP: é o que as habilidades e a herança custariam a um personagem. Nada barra a compra.">
        <b>NPC</b> · custo de referência <b class="${ref.custo > ref.teria ? "neg" : ""}">${ref.custo}</b> de XP
        <small>(um personagem teria ${ref.teria}: ${esc(partes.join(" "))})</small></span>
      <span><b>Atributos</b> soma <b>${pontosGastos(s.atributos)}</b> <small>(livres)</small></span>
      <span><b>Equipamento</b> ${esc(rotuloEmOuro(gastoNaLoja(s, this.catalogo), { zero: "0" }))} <small>(sem limite)</small></span>
    </div>`;
  }

  #seletor(tipo, pack, rotulo, opcional) {
    const s = this.criacao;
    const lista = this.catalogo[pack] ?? [];
    const opts = [`<option value="">${opcional ? "— nenhuma —" : "— escolha —"}</option>`]
      .concat(lista.map((d) => `<option value="${esc(d.chave)}" ${d.chave === s[tipo] ? "selected" : ""}>${esc(d.name)}${d.origem === "mundo" ? " (do mundo)" : ""}</option>`));
    return `<label class="cr-campo"><span>${esc(rotulo)}</span><select data-escolher="${tipo}">${opts.join("")}</select></label>`;
  }

  #fichaDaDefinicao(d, extra = "") {
    if (!d) return `<p class="cr-dica">Nada escolhido.</p>`;
    const sys = d.system ?? {};
    const tracos = (sys.grantedTraits ?? []).map((t) => t.name);
    // A chave genérica (de escolha) é perguntada à parte, logo abaixo.
    const chaves = (sys.keySkills ?? []).map((k) => k.name).filter((n) => !familiaDaChave(n));
    const desc = semTags(sys.description);
    return `<div class="cr-def">
      <p>${esc(desc.length > 420 ? `${desc.slice(0, 420)}…` : desc)}</p>
      ${extra}
      ${tracos.length ? `<p><b>Traços:</b> ${esc(tracos.join(", "))}</p>` : ""}
      ${chaves.length ? `<p><b>Habilidade-chave:</b> ${esc(chaves.join(", "))} (de graça no Básico; o Avançado se compra no passo 3, pelo preço da lista)</p>` : ""}
      <p class="cr-dica">Lista: ${(sys.skillList ?? []).length} habilidade(s)${(sys.progressionList ?? []).length ? ` · Lista de Progressão: ${sys.progressionList.length}` : ""}</p>
    </div>`;
  }

  /** A escolha da habilidade-chave da vocação, quando ela é uma escolha. */
  #escolhaDaChave(b) {
    const e = b.escolha;
    if (!e) return "";
    const opts = [`<option value="">— escolha ${esc(e.familia)} —</option>`]
      .concat(e.variantes.map((v) => `<option value="${esc(v.chave)}" ${e.escolhida?.chave === v.chave ? "selected" : ""}>${esc(subgrupoDe(v.name) || v.name)}${v.origem === "mundo" ? " (do mundo)" : ""}</option>`));
    const resumo = e.escolhida
      ? parteEspecifica(semTags(e.escolhida.system?.descBasic), e.variantes.map((v) => semTags(v.system?.descBasic))) : "";
    const escola = /^escola arcana$/.test(semAcento(e.familia));
    return `<div class="cr-chave ${e.escolhida ? "" : "falta"}">
      <label class="cr-campo-linha"><b>Habilidade-chave — ${esc(e.familia)}:</b>
        <select data-escolher-chave="1">${opts.join("")}</select></label>
      ${e.escolhida ? `<p class="cr-dica">${esc(resumo.length > 360 ? `${resumo.slice(0, 360)}…` : resumo)}</p>`
        : `<p class="cr-dica">A chave da vocação é uma escolha: a escolhida entra na ficha de graça (o Básico; o Avançado se compra no passo 3, pelo preço da lista).</p>`}
      ${escola && e.escolhida ? `<p class="cr-dica">Pede a <b>Palavra Arcana [${esc(subgrupoDe(e.escolhida.name))}]</b> — compre no passo 3.</p>` : ""}
      ${escola ? `<p class="cr-dica">Outras escolas (de outras palavras) se compram no passo 3, pelo preço normal — cada uma pede a Palavra Arcana dela.</p>` : ""}
    </div>`;
  }

  #passo1(b) {
    const s = this.criacao;
    const { raca, heranca, vocacao, organizacao } = b.defs;
    const n = fichaComItens(this.actor);
    const permitidos = dadosDeMelhoria(raca);
    return `
      ${n ? `<div class="cr-aviso">A ficha já tem ${n} item(ns).
        <label><input type="checkbox" data-alternar="limpar" ${s.limpar ? "checked" : ""}> Começar do zero (apagar o que ela tem ao criar)</label>
        ${s.limpar ? "" : `<br><em>Sem começar do zero, a raça, a herança e a vocação são trocadas e o resto fica${this.#livre() ? "." : " — e o XP mostrado aqui não conta o que a ficha já tem."}</em>`}</div>` : ""}
      ${this.#livre() ? `<div class="cr-aviso cr-npc"><b>Ficha de NPC:</b> NPCs não têm XP. Os preços aparecem como referência — o que um personagem pagaria —, mas nada é barrado: os atributos são livres, a loja não cobra (a bolsa do NPC fica como está) e o Épico se compra depois, na Evolução.</div>` : ""}
      <div class="cr-grade2">
        <fieldset><legend>Raça</legend>${this.#seletor("raca", "racas", "Raça", false)}
          ${this.#fichaDaDefinicao(raca, raca ? `<p><b>Dado de melhoria:</b> ${esc(dadosEmPalavras(permitidos))}${xpDaRaca(raca) ? ` · <b>XP de raça:</b> ${xpDaRaca(raca)}` : ""}</p>` : "")}</fieldset>
        <fieldset><legend>Vocação</legend>${this.#seletor("vocacao", "vocacoes", "Vocação", false)}
          ${this.#escolhaDaChave(b)}
          ${this.#fichaDaDefinicao(vocacao, vocacao ? `<p><b>PV:</b> +${esc(vocacao.system.hpBonus ?? 0)} · <b>PM:</b> +${esc(vocacao.system.mpBonus ?? 0)}</p>` : "")}</fieldset>
        <fieldset><legend>Herança <em>(opcional)</em></legend>${this.#seletor("heranca", "herancas", "Herança", true)}
          ${heranca ? this.#fichaDaDefinicao(heranca, `<p><b>Custo${this.#livre() ? " de referência" : ""}:</b> ${custoDaHeranca(heranca)} de XP de criação</p>`)
            : `<p class="cr-dica">Uma herança custa XP de criação (Celestial e Entrópico 20; Draconiano, Infernal e Psiônico 30) e traz traços e mais uma lista.</p>`}</fieldset>
        <fieldset><legend>Nação ou organização <em>(opcional)</em></legend>${this.#seletor("organizacao", "organizacoes", "Nação ou organização", true)}
          ${organizacao ? this.#fichaDaDefinicao(organizacao) : `<p class="cr-dica">A nação dá acesso às Habilidades Regionais dela.</p>`}</fieldset>
      </div>`;
  }

  #passo2(b) {
    if (this.#livre()) return this.#passo2Livre(b);
    const s = this.criacao;
    const resta = pontosRestantes(s.atributos);
    const permitidos = dadosDeMelhoria(b.defs.raca);
    const voc = b.defs.vocacao?.system ?? {};
    const tamanho = globalThis.CONFIG?.LIGEIA?.sizes?.[b.defs.raca?.system?.size || "medio"]?.hp ?? 0;
    const dado = (k) => (s.dadoDeMelhoria === k ? 1 : 0);
    const pv = s.atributos.vigor + dado("vigor") + valorDe(voc.hpBonus) + tamanho + 1;
    const pm = s.atributos.mente + dado("mente") + valorDe(voc.mpBonus) + 1;
    const linhas = ATRIBUTOS.map(([k, nome, dica]) => {
      const v = s.atributos[k];
      const pode = permitidos.includes(k);
      return `<div class="cr-atributo">
        <span class="nome"><b>${esc(nome)}</b><br><small>${esc(dica)}</small></span>
        <button type="button" data-acao="atributo" data-chave="${k}" data-valor="-1" ${v <= ATRIBUTO_MIN ? "disabled" : ""} title="−1">−</button>
        <span class="valor">${v}</span>
        <button type="button" data-acao="atributo" data-chave="${k}" data-valor="1" ${v >= ATRIBUTO_MAX || resta <= 0 ? "disabled" : ""} title="+1">+</button>
        <label class="dado ${pode ? "" : "fora"}" title="${pode ? "O dado de melhoria da raça: +1D neste atributo" : "A raça não dá o dado de melhoria neste atributo"}">
          <input type="radio" name="dadoDeMelhoria" data-dado="${k}" ${s.dadoDeMelhoria === k ? "checked" : ""} ${pode ? "" : "disabled"}> +1D</label>
      </div>`;
    }).join("");
    return `<div class="cr-restam ${resta === 0 ? "ok" : resta < 0 ? "neg" : ""}">Pontos restantes: <b>${resta}</b> de ${PONTOS_DE_ATRIBUTO}
        <small>(cada atributo entre ${ATRIBUTO_MIN} e ${ATRIBUTO_MAX})</small></div>
      <div class="cr-atributos">${linhas}</div>
      <p class="cr-dica">${b.defs.raca ? `Dado de melhoria (${esc(b.defs.raca.name)}): ${esc(dadosEmPalavras(permitidos))}.`
        : "Escolha a raça para o dado de melhoria."}
        ${b.defs.vocacao ? ` PV iniciais: <b>${pv}</b> · PM iniciais: <b>${pm}</b> (antes dos traços e das habilidades).` : ""}</p>`;
  }

  /** Os atributos da ficha de NPC: de 0 para cima, sem os 15 pontos nem o teto 5 (digita-se o valor ou usa-se − e +). */
  #passo2Livre(b) {
    const s = this.criacao;
    const permitidos = dadosDeMelhoria(b.defs.raca);
    const voc = b.defs.vocacao?.system ?? {};
    const tamanho = globalThis.CONFIG?.LIGEIA?.sizes?.[b.defs.raca?.system?.size || "medio"]?.hp ?? 0;
    const dado = (k) => (s.dadoDeMelhoria === k ? 1 : 0);
    const pv = s.atributos.vigor + dado("vigor") + valorDe(voc.hpBonus) + tamanho + 1;
    const pm = s.atributos.mente + dado("mente") + valorDe(voc.mpBonus) + 1;
    const linhas = ATRIBUTOS.map(([k, nome, dica]) => {
      const v = s.atributos[k];
      const pode = permitidos.includes(k);
      return `<div class="cr-atributo">
        <span class="nome"><b>${esc(nome)}</b><br><small>${esc(dica)}</small></span>
        <button type="button" data-acao="atributo" data-chave="${k}" data-valor="-1" ${v <= ATRIBUTO_MIN_LIVRE ? "disabled" : ""} title="−1">−</button>
        <input type="number" class="valor" data-atributo="${k}" value="${v}" min="${ATRIBUTO_MIN_LIVRE}" step="1" aria-label="${esc(nome)}">
        <button type="button" data-acao="atributo" data-chave="${k}" data-valor="1" title="+1">+</button>
        <label class="dado ${pode ? "" : "fora"}" title="${pode ? "O dado de melhoria da raça: +1D neste atributo" : "A raça não dá o dado de melhoria neste atributo"}">
          <input type="radio" name="dadoDeMelhoria" data-dado="${k}" ${s.dadoDeMelhoria === k ? "checked" : ""} ${pode ? "" : "disabled"}> +1D</label>
      </div>`;
    }).join("");
    const soma = pontosGastos(s.atributos);
    return `<div class="cr-restam">Atributos livres — soma <b>${soma}</b>
        <small>(um personagem distribui ${PONTOS_DE_ATRIBUTO}, cada um entre ${ATRIBUTO_MIN} e ${ATRIBUTO_MAX})</small></div>
      <div class="cr-atributos">${linhas}
        <label class="cr-sem-dado"><input type="radio" name="dadoDeMelhoria" data-dado="" ${s.dadoDeMelhoria ? "" : "checked"}> Sem o dado de melhoria</label></div>
      <p class="cr-dica">${b.defs.raca ? `Dado de melhoria (${esc(b.defs.raca.name)}): ${esc(dadosEmPalavras(permitidos))} — opcional no NPC.`
        : "Escolha a raça para o dado de melhoria."}
        ${b.defs.vocacao ? ` PV iniciais: <b>${pv}</b> · PM iniciais: <b>${pm}</b> (antes dos traços e das habilidades).` : ""}</p>`;
  }

  #linhaDeCompra(h, b, { fora = false } = {}) {
    const ctx = b.ctx;
    const n = normalizarNome(h.name);
    // O nível da compra: o da janela, se a habilidade tem Avançado.
    const avancado = this.criacao.nivelDaCompra === "A" && temAvancado(h);
    const nv = avancado ? "A" : "B";
    const cC = custoDaHabilidade(h, ctx, "creation", nv);
    const cR = custoDaHabilidade(h, ctx, "race", nv);
    const preco = custoDaHabilidade(h, { ...ctx, acesso: new Set([n]), progressao: new Set(), chaves: new Set() }, "", nv);
    const dobro = cC > preco;
    const deProg = ctx.progressao.has(n);
    const origem = (ctx.origem.get(n) ?? []).join(" · ");
    const busca = semAcento(`${h.name} ${h.system?.lists ?? ""} ${origem}`);
    const titulo = [h.system?.lists ? `Listas no livro: ${semTags(h.system.lists)}` : "",
      h.system?.prereq ? `Pré-requisito: ${h.system.prereq}` : "",
      temAvancado(h) ? `Básico ${custoDoNivel(h, "B")} + Avançado ${custoDoNivel(h, "A")} = ${custoDoNivel(h, "B") + custoDoNivel(h, "A")} no Avançado`
        : `Custo ${custoDoNivel(h, "B")} (só Básico)`].filter(Boolean).join(" — ");
    const sufixo = avancado ? " · Avançado" : "";
    const livre = this.#livre();
    const botaoC = livre
      ? `<button type="button" data-acao="comprar" data-chave="${esc(h.chave)}" data-bolso="creation" data-nivel="${nv}"
          title="Pôr no NPC${sufixo} — o preço é o que um personagem pagaria com o XP de criação (referência)">+ <b>${cC}</b>${dobro ? " <em>(dobro)</em>" : ""}</button>`
      : `<button type="button" data-acao="comprar" data-chave="${esc(h.chave)}" data-bolso="creation" data-nivel="${nv}"
      ${cC > b.criacao.resta ? "disabled" : ""} title="Pagar com o XP de criação${sufixo}">+ criação <b>${cC}</b>${dobro ? " <em>(dobro)</em>" : ""}</button>`;
    const botaoR = !livre && b.raca.max ? `<button type="button" data-acao="comprar" data-chave="${esc(h.chave)}" data-bolso="race" data-nivel="${nv}"
      ${cR > b.raca.resta ? "disabled" : ""} title="Pagar com o XP de raça (nunca custa o dobro)${sufixo}">+ raça <b>${cR}</b></button>` : "";
    const nivelTag = this.criacao.nivelDaCompra === "A"
      ? (avancado ? ' <span class="tag av">Avançado</span>' : ' <span class="tag">só Básico</span>') : "";
    const info = [!fora && origem ? origem : "", h.system?.prereq ? `Pré-requisito: ${h.system.prereq}` : ""].filter(Boolean).join(" · ");
    return `<div class="cr-linha" data-busca="${esc(busca)}" title="${esc(titulo)}">
      <span class="nome">${esc(h.name)}${deProg ? ' <span class="tag">progressão</span>' : ""}${nivelTag}</span>
      <span class="sub"><small>${esc(info)}</small><span class="botoes">${botaoC}${botaoR}</span></span></div>`;
  }

  /** O Básico de uma escolhida: o bolso que o pagou (um seletor, quando há XP de raça). */
  #celulaDoBasico(l, b) {
    const h = l.hab;
    if (!b.raca.max) return BOLSOS.creation;
    return `<select data-bolso="${esc(h.chave)}" data-degrau="B">${Object.entries(BOLSOS)
      .map(([k, r]) => `<option value="${k}" ${l.bolso === k ? "selected" : ""}>${r}</option>`).join("")}</select>`;
  }

  /**
   * O Avançado de uma escolhida: subir (ou não) e de qual XP sai a subida —
   * cada opção com o preço do Avançado naquele bolso.
   */
  #celulaDoAvancado(l, b) {
    const h = l.hab;
    if (!temAvancado(h)) return `<span class="cr-dica">—</span>`;
    const bolsos = Object.keys(BOLSOS).filter((k) => k !== "race" || b.raca.max > 0);
    const atual = l.nivel === "A" ? (l.bolsoA || l.bolso) : "";
    const opcoes = [`<option value="" ${atual ? "" : "selected"}>— só o Básico —</option>`].concat(bolsos.map((k) => {
      const passo = passosDeCusto(h, b.ctx, l.bolso, "A", k)[1];
      return `<option value="${k}" ${atual === k ? "selected" : ""}>${BOLSOS[k]} (+${passo?.total ?? custoDoNivel(h, "A")}${passo?.mult > 1 ? ", dobro" : ""})</option>`;
    }));
    return `<select data-avancado="${esc(h.chave)}">${opcoes.join("")}</select>`;
  }

  /**
   * O Avançado da habilidade-chave (27/12): "só o Básico" (o de graça) ou
   * subir pagando o preço da lista com um bolso — cada opção com o preço; no
   * NPC, Básico ou Avançado (referência). A chave que a ficha já tem (sem
   * começar do zero) sobe na Evolução.
   */
  #celulaDaChaveAvancada(hab, b, noAvancado, naFicha) {
    if (!temAvancado(hab)) return `<span class="cr-dica">—</span>`;
    if (naFicha) return `<small class="cr-dica">a ficha já tem — suba-a na Evolução</small>`;
    if (this.#livre()) {
      const preco = custoDaHabilidade(hab, b.ctx, "creation", "A");
      return `<select data-chave-avancado="${esc(hab.name)}"><option value="" ${noAvancado ? "" : "selected"}>Básico (0)</option>
        <option value="creation" ${noAvancado ? "selected" : ""}>Avançado (${preco})</option></select>`;
    }
    const bolsos = Object.keys(BOLSOS).filter((k) => k !== "race" || b.raca.max > 0);
    const opcoes = [`<option value="" ${noAvancado ? "" : "selected"}>— só o Básico —</option>`].concat(bolsos.map((k) => {
      const passo = passosDeCusto(hab, b.ctx, k, "A")[1];
      return `<option value="${k}" ${noAvancado?.bolsoA === k ? "selected" : ""}>${BOLSOS[k]} (+${passo?.total ?? custoDoNivel(hab, "A")}${passo?.mult > 1 ? ", dobro" : ""})</option>`;
    }));
    return `<select data-chave-avancado="${esc(hab.name)}">${opcoes.join("")}</select>`;
  }

  /** O nível de uma escolhida na ficha de NPC: Básico ou Avançado, com o preço de referência de cada. */
  #celulaDoNivelLivre(l, b) {
    const h = l.hab;
    if (!temAvancado(h)) return "Básico";
    return `<select data-nivel-livre="${esc(h.chave)}">${["B", "A"].map((lv) =>
      `<option value="${lv}" ${l.nivel === lv ? "selected" : ""}>${NOME_DO_NIVEL[lv]} (${custoDaHabilidade(h, b.ctx, "creation", lv)})</option>`).join("")}</select>`;
  }

  #passo3(b) {
    const s = this.criacao;
    const cat = this.catalogo;
    const livre = this.#livre();
    const jaTem = this.#jaTem();
    const { listas, fora } = habilidadesDisponiveis(s, cat, { jaTem });
    // A chave da vocação, na primeira linha da tabela: o Básico vem de graça; o Avançado se compra
    // ali mesmo, pelo preço da lista (27/12). A de escolha ainda por escolher, só o lembrete.
    const linhasDaChave = (b.defs.vocacao?.system?.keySkills ?? []).map((k) => {
      const familia = familiaDaChave(k.name);
      const hab = familia ? b.escolha?.escolhida : k;
      if (!hab) {
        return `<tr class="cr-chave-linha"><td>${esc(`${familia} — escolha no passo 1`)} <span class="tag chave">chave</span></td>
          ${livre ? "<td>—</td>" : "<td>—</td><td>—</td>"}<td class="num"><b>0</b></td><td></td></tr>`;
      }
      const n = normalizarNome(hab.name);
      const noAvancado = b.chavesNoAvancado.find((x) => normalizarNome(x.nome) === n);
      const celulaA = this.#celulaDaChaveAvancada(hab, b, noAvancado, jaTem.has(n));
      const conta = noAvancado ? `<small class="cr-conta">${noAvancado.passos.map((p) => `${p.nivel} ${p.total}`).join(" + ")}</small> ` : "";
      return `<tr class="cr-chave-linha">
        <td>${esc(hab.name)} <span class="tag chave" title="A habilidade-chave da vocação: o Básico vem de graça; o Avançado custa o preço de uma habilidade da lista.">chave</span></td>
        ${livre ? `<td>${celulaA}</td>` : `<td><small>de graça — vem com a vocação</small></td><td>${celulaA}</td>`}
        <td class="num">${conta}<b>${noAvancado?.total ?? 0}</b>${noAvancado ? "" : " <small>(chave, de graça)</small>"}</td><td></td></tr>`;
    }).join("");
    // A Escola Arcana a mais sem a Palavra Arcana dela (27/12): a marca na linha.
    const palavras = palavrasDaCriacao(s, cat, this.actor);
    const semPalavra = (h) => {
      if (!/^escola arcana \[/.test(semAcento(h.name))) return "";
      const p = subgrupoDe(h.name);
      return p && !palavras.has(semAcento(p)) ? p : "";
    };
    const escolhidas = b.linhas.map((l) => {
      const h = l.hab;
      const motivo = l.passos.map((p) => p.motivo).filter(Boolean)[0];
      const conta = l.passos.length > 1 ? `<small class="cr-conta">${l.passos.map((p) => `${p.nivel} ${p.total}`).join(" + ")}</small> ` : "";
      const falta = semPalavra(h);
      return `<tr>
        <td>${esc(h.name)}${falta ? ` <span class="tag falta" title="A Escola Arcana é de uma Palavra Arcana que o personagem tenha aprendido.">pede a Palavra Arcana [${esc(falta)}]</span>` : ""}</td>
        ${livre ? `<td>${this.#celulaDoNivelLivre(l, b)}</td>` : `<td>${this.#celulaDoBasico(l, b)}</td>
        <td>${this.#celulaDoAvancado(l, b)}</td>`}
        <td class="num">${conta}<b>${l.total}</b>${motivo ? ` <small>(${esc(motivo)})</small>` : ""}</td>
        <td><button type="button" data-acao="remover" data-chave="${esc(h.chave)}" title="Tirar">✕</button></td></tr>`;
    }).join("");
    const nivelCompra = s.nivelDaCompra === "A" ? "A" : "B";
    const seletorDeNivel = `<div class="cr-nivel-compra" role="group" aria-label="Nível da compra">
      <span>Comprar no nível:</span>
      <button type="button" data-acao="nivel-compra" data-valor="B" class="${nivelCompra === "B" ? "ativo" : ""}" aria-pressed="${nivelCompra === "B"}">Básico</button>
      <button type="button" data-acao="nivel-compra" data-valor="A" class="${nivelCompra === "A" ? "ativo" : ""}" aria-pressed="${nivelCompra === "A"}">Avançado</button>
      <small>${livre ? "No Avançado, os botões põem a habilidade já nos dois níveis (o preço de referência soma os dois); o Épico vem depois, na Evolução."
        : nivelCompra === "A" ? "Os botões compram o Básico e o Avançado de uma vez — os níveis somam (10 + 30 = 40)."
        : "Para gastar mais pontos numa habilidade só, compre já no Avançado — ou suba depois na tabela acima, escolhendo de qual XP sai o Avançado."}</small>
    </div>`;
    const marcadas = new Set(b.complicacoes.map((c) => c.chave));
    const comps = complicacoesPossiveis(s, cat, this.actor).map((c) => {
      const marcada = marcadas.has(c.chave);
      const efeito = semTags(c.system?.descBasic).split(/Concede \d+ de XP|Regra:/)[0];
      return `<div class="cr-linha ${marcada ? "marcada" : ""}" data-busca="${esc(semAcento(`${c.name} ${efeito}`))}" title="${esc(efeito)}">
        <span class="nome">${esc(c.name)}</span>
        <span class="sub"><small>${[c.system?.prereq ? `Pré-requisito: ${esc(c.system.prereq)}` : "",
          livre ? `um personagem ganharia +${xpDaComplicacao(c)} de XP de criação` : ""].filter(Boolean).join(" · ")}</small><span class="botoes">
          <button type="button" data-acao="complicacao" data-chave="${esc(c.chave)}" class="${marcada ? "ativo" : ""}">
          ${livre ? (marcada ? "✓ Escolhida" : "Escolher") : `${marcada ? "✓ " : ""}+${xpDaComplicacao(c)} XP de criação`}</button></span></span></div>`;
    }).join("");
    const busca = (qual, ph) => `<input type="search" class="cr-busca" data-busca-de="${qual}" placeholder="${esc(ph)}" value="${esc(s.busca[qual] ?? "")}">`;
    return `
      <div class="cr-escolhidas">
        <b>Habilidades escolhidas</b>
        ${linhasDaChave || b.linhas.length ? `<table><thead><tr><th>Habilidade</th>${livre ? "<th>Nível</th>" : "<th>Básico — pago com</th><th>Avançado — subir com</th>"}<th class="num">${livre ? "XP (referência)" : "XP"}</th><th></th></tr></thead><tbody>${linhasDaChave}${escolhidas}</tbody></table>` : ""}
        ${b.linhas.length ? "" : `<p class="cr-dica">${livre ? "Nenhuma ainda: escolha nas colunas abaixo — o preço é só referência." : "Nenhuma ainda: compre nas colunas abaixo, escolhendo o bolso de cada uma."}</p>`}
      </div>
      ${seletorDeNivel}
      <div class="cr-colunas">
        <div class="cr-coluna" data-coluna="listas"><h3>Das suas listas <small>(${listas.length})</small></h3>${busca("listas", "Buscar habilidade…")}
          <div class="cr-rolar" data-rolagem="listas">${listas.map((h) => this.#linhaDeCompra(h, b)).join("") || '<p class="cr-dica">Escolha a raça e a vocação.</p>'}</div></div>
        <div class="cr-coluna" data-coluna="complicacoes"><h3>Complicações <small>(${marcadas.size ? (livre ? `${marcadas.size}` : `${marcadas.size} · +${b.criacao.complicacao} XP`) : "quantas quiser"})</small></h3>${busca("complicacoes", "Buscar complicação…")}
          <div class="cr-rolar" data-rolagem="complicacoes">${comps}</div></div>
        <div class="cr-coluna" data-coluna="fora"><h3>Fora das listas <small>(${fora.length})</small></h3>${busca("fora", "Buscar habilidade…")}
          <p class="cr-dica">${livre ? "Preço de referência: o dobro, como no XP de criação de um personagem." : "No XP de criação custam o dobro; no XP de raça, o preço normal."}</p>
          <div class="cr-rolar" data-rolagem="fora">${fora.map((h) => this.#linhaDeCompra(h, b, { fora: true })).join("")}</div></div>
      </div>`;
  }

  #passo4() {
    const s = this.criacao;
    const cat = this.catalogo;
    const livre = this.#livre();
    // NPC: a loja não cobra — o "resta" nunca apaga um botão.
    const sobra = livre ? Infinity : orcamentoEmCobre() - gastoNaLoja(s, cat);
    let categoria = "";
    const loja = itensDaLoja(cat).map((e) => {
      const cab = e.system?.category !== categoria ? `<h4 data-cabecalho="1">${esc(categoria = e.system?.category ?? "")}</h4>` : "";
      const preco = precoEmCobre(e);
      return `${cab}<div class="cr-linha" data-busca="${esc(semAcento(`${e.name} ${e.system?.category ?? ""}`))}">
        <span class="nome">${esc(e.name)}</span>
        <span class="botoes"><button type="button" data-acao="loja" data-chave="${esc(e.chave)}" ${preco > sobra ? "disabled" : ""}>
          + <b>${esc(rotuloDasMoedas(custoDoItem(e.system)))}</b></button></span></div>`;
    }).join("");
    const carrinho = s.equipamentos.map((x) => {
      const e = cat.porChave.get(x.chave);
      if (!e) return "";
      return `<tr><td>${esc(e.name)}</td>
        <td class="qtd"><button type="button" data-acao="qtd" data-chave="${esc(e.chave)}" data-valor="-1">−</button> ${x.qtd}
          <button type="button" data-acao="qtd" data-chave="${esc(e.chave)}" data-valor="1" ${precoEmCobre(e) > sobra ? "disabled" : ""}>+</button></td>
        <td class="num">${esc(rotuloEmOuro(precoEmCobre(e) * x.qtd))}</td>
        <td><button type="button" data-acao="tirar" data-chave="${esc(e.chave)}" title="Tirar">✕</button></td></tr>`;
    }).join("");
    return `<div class="cr-loja">
      <div class="cr-coluna" data-coluna="loja"><h3>Equipamentos <small>(Sessão 10)</small></h3>
        <input type="search" class="cr-busca" data-busca-de="loja" placeholder="Buscar equipamento…" value="${esc(s.busca.loja ?? "")}">
        <div class="cr-rolar" data-rolagem="loja">${loja}</div></div>
      <div class="cr-coluna"><h3>${livre ? "Do NPC" : "Comprados"}</h3>
        ${livre ? `<p>Sem limite: o NPC não paga, e a bolsa dele fica como está. Total de referência: <b>${esc(rotuloEmOuro(gastoNaLoja(s, cat), { zero: "0" }))}</b>.</p>`
          : `<p>Dinheiro inicial: <b>${esc(rotuloEmOuro(orcamentoEmCobre(), { zero: "0" }))}</b> · gasto <b>${esc(rotuloEmOuro(gastoNaLoja(s, cat), { zero: "0" }))}</b>
          · resta <b class="${sobra < 0 ? "neg" : ""}">${esc(rotuloEmOuro(sobra, { zero: "0" }))}</b></p>`}
        ${carrinho ? `<table><tbody>${carrinho}</tbody></table>` : `<p class="cr-dica">${livre ? "Nada ainda." : "Nada comprado ainda. O que sobrar fica na bolsa (com o troco)."}</p>`}
      </div></div>`;
  }

  #passo5(b) {
    const s = this.criacao;
    const cat = this.catalogo;
    const problemas = problemasDaCriacao(s, cat, this.actor);
    const avisos = avisosDaCriacao(s, cat, this.actor);
    const livre = this.#livre();
    const plano = montarCriacao(s, cat, this.actor);
    const { raca, heranca, vocacao, organizacao } = b.defs;
    const tracos = plano.itens.filter((i) => i.type === "traco").map((i) => i.name);
    const n = fichaComItens(this.actor);
    const ref = livre ? referenciaDaCriacao(s, cat) : null;
    return `
      ${problemas.length ? `<div class="cr-problemas"><b>Falta resolver:</b><ul>${problemas.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div>`
        : `<div class="cr-pronto">Tudo certo: é só criar.</div>`}
      ${avisos.length ? `<div class="cr-aviso"><b>Para saber</b> (um personagem não poderia; o NPC pode — não impede criar):<ul>${avisos.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div>` : ""}
      <div class="cr-grade2">
        <fieldset><legend>Origem</legend>
          <p><b>Raça:</b> ${esc(raca?.name ?? "—")}${s.dadoDeMelhoria ? ` (+1D em ${esc(NOME_DO_ATRIBUTO[s.dadoDeMelhoria])})` : ""}</p>
          <p><b>Vocação:</b> ${esc(vocacao?.name ?? "—")}</p>
          <p><b>Herança:</b> ${esc(heranca?.name ?? "nenhuma")}${heranca ? ` (${custoDaHeranca(heranca)} de XP de criação${livre ? ", referência" : ""})` : ""}</p>
          <p><b>Nação ou organização:</b> ${esc(organizacao?.name ?? "nenhuma")}</p>
          ${tracos.length ? `<p><b>Traços:</b> ${esc(tracos.join(", "))}</p>` : ""}
        </fieldset>
        <fieldset><legend>Atributos</legend>
          <p>${ATRIBUTOS.map(([k, nome]) => `${esc(nome)} <b>${s.atributos[k]}</b>${s.dadoDeMelhoria === k ? " +1D" : ""}`).join(" · ")}</p>
        </fieldset>
        <fieldset><legend>Habilidades e complicações</legend>
          <p>${(plano.defs.vocacao?.system?.keySkills ?? []).map((k) => {
            if (familiaDaChave(k.name)) return `${esc(k.name)} (por escolher) (chave)`;
            const a = b.chavesNoAvancado.find((x) => normalizarNome(x.nome) === normalizarNome(k.name));
            if (!a) return `${esc(k.name)} (chave)`;
            return `${esc(k.name)} (chave, Avançado) — ${livre ? `${a.total} de XP (referência)` : `${a.total} de ${esc(BOLSOS[a.bolsoA])}; o Básico de graça`}`;
          })
            .concat(b.linhas.map((l) => {
              if (livre) return `${esc(l.hab.name)}${l.nivel === "A" ? " (Avançado)" : ""} — ${l.total} de XP (referência)`;
              const bolsos = new Set(l.passos.map((p) => p.bolso));
              const pago = bolsos.size > 1
                ? l.passos.map((p) => `${NOME_DO_NIVEL[p.nivel]} ${p.total} de ${BOLSOS[p.bolso]}`).join(" + ")
                : `${l.total} de ${BOLSOS[l.bolso]}`;
              return `${esc(l.hab.name)}${l.nivel === "A" ? " (Avançado)" : ""} — ${esc(pago)}`;
            })).join("<br>") || "—"}</p>
          <p><b>Complicações:</b> ${b.complicacoes.length ? (livre ? esc(b.complicacoes.map((c) => c.name).join(", "))
            : `${b.complicacoes.map((c) => `${esc(c.name)} (+${xpDaComplicacao(c)})`).join(", ")} — +${b.criacao.complicacao} XP de criação`) : "nenhuma"}</p>
          ${livre ? `<p><b>Custo de referência:</b> ${ref.custo} de XP (um personagem teria ${ref.teria})</p>`
            : `<p><b>XP de criação:</b> resta ${b.criacao.resta}${b.raca.max ? ` · <b>XP de raça:</b> resta ${b.raca.resta}` : ""}</p>`}
        </fieldset>
        <fieldset><legend>Equipamentos e magias</legend>
          <p>${s.equipamentos.map((x) => `${esc(cat.porChave.get(x.chave)?.name ?? "?")}${x.qtd > 1 ? ` ×${x.qtd}` : ""}`).join(", ") || "nenhum"}</p>
          <p><b>Bolsa:</b> ${livre ? "fica como está (o NPC não paga a loja)" : esc(rotuloDasMoedas(plano.atualizacao["system.coins"], { zero: "vazia" }))}</p>
          <p><b>Magias menores das Palavras Arcanas:</b> ${esc(plano.magias.map((m) => m.name).join(", ") || "nenhuma")}</p>
        </fieldset>
      </div>
      ${n ? `<label class="cr-aviso"><input type="checkbox" data-alternar="limpar" ${s.limpar ? "checked" : ""}>
        Começar do zero: apagar os ${n} itens que a ficha tem agora</label>` : ""}`;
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
    // Os ouvintes vão no conteúdo NOVO (trocado a cada desenho), não na
    // moldura da janela — nela, cada desenho somaria mais um, e um clique
    // compraria a habilidade duas, três vezes.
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
      for (const cab of coluna?.querySelectorAll?.("[data-cabecalho]") ?? []) if (cab.style) cab.style.display = termos.length ? "none" : "";
    }
  }

  #ligar(root) {
    if (!root?.addEventListener) return;
    root.addEventListener("click", (ev) => {
      const b = ev.target?.closest?.("[data-acao]");
      if (!b || b.disabled) return;
      ev.preventDefault();
      const { acao, chave, valor, bolso, nivel } = b.dataset;
      switch (acao) {
        case "passo": return this.irPara(valor);
        case "cancelar": return this.close();
        case "criar": return this.criar();
        case "atributo": return this.mudarAtributo(chave, Number(valor));
        case "comprar": return this.adicionarHabilidade(chave, bolso, nivel || null);
        case "nivel-compra": return this.mudarNivelDaCompra(valor);
        case "remover": return this.removerHabilidade(chave);
        case "complicacao": return this.escolherComplicacao(chave);
        case "loja": return this.adicionarEquipamento(chave);
        case "qtd": return this.mudarQuantidade(chave, Number(valor));
        case "tirar": return this.removerEquipamento(chave);
        default: return null;
      }
    });
    root.addEventListener("change", (ev) => {
      const t = ev.target;
      if (t?.dataset?.escolher) return this.escolher(t.dataset.escolher, t.value);
      if (t?.dataset?.escolherChave) return this.escolherChave(t.value);
      // O "sem o dado de melhoria" (NPC) tem data-dado vazio.
      if (t?.dataset && t.dataset.dado !== undefined && t.type === "radio") return this.escolherDado(t.dataset.dado);
      if (t?.dataset?.atributo) return this.definirAtributo(t.dataset.atributo, t.value);
      if (t?.dataset?.nivelLivre && t.tagName === "SELECT") return this.mudarNivel(t.dataset.nivelLivre, t.value);
      if (t?.dataset?.avancado && t.tagName === "SELECT") return this.mudarAvancado(t.dataset.avancado, t.value);
      if (t?.dataset?.chaveAvancado && t.tagName === "SELECT") return this.mudarChaveNoAvancado(t.dataset.chaveAvancado, t.value);
      if (t?.dataset?.bolso && t.tagName === "SELECT") return this.mudarBolso(t.dataset.bolso, t.value, t.dataset.degrau || "B");
      if (t?.dataset?.alternar === "limpar") { this.criacao.limpar = !!t.checked; return this.render(); }
      return null;
    });
    root.addEventListener("input", (ev) => {
      const t = ev.target;
      if (!t?.dataset?.buscaDe) return;
      this.criacao.busca[t.dataset.buscaDe] = t.value;
      this.#aplicarBusca(root);
    });
  }
}

/** O estilo da janela (a da Evolução usa o mesmo: ver evolucao.mjs). */
export const ESTILO = `<style>
  .ligeia-criacao .window-content { padding: 0; }
  .ligeia-criacao .criacao-raiz { display: flex; flex-direction: column; height: 100%; min-height: 0; }
  .ligeia-criacao .cr-passos { display: flex; gap: 2px; padding: 6px 8px 0; flex-wrap: wrap; }
  .ligeia-criacao .cr-passos button { flex: 1 1 0; border-radius: 6px 6px 0 0; opacity: 0.75; white-space: nowrap; }
  .ligeia-criacao .cr-passos button.atual { opacity: 1; font-weight: bold; border-bottom: 2px solid var(--color-warm-1, #c9593f); }
  .ligeia-criacao .cr-bolsos { display: flex; gap: 6px 18px; flex-wrap: wrap; padding: 6px 12px; margin: 0 8px;
    background: rgba(120,120,160,0.14); border-radius: 0 0 6px 6px; font-size: 0.95em; }
  .ligeia-criacao .neg { color: var(--color-level-error, #c33); }
  .ligeia-criacao .cr-corpo { flex: 1 1 auto; overflow-y: auto; padding: 8px 12px; min-height: 0; }
  .ligeia-criacao .cr-rodape { display: flex; gap: 8px; padding: 8px 12px; border-top: 1px solid var(--color-border-light-primary, #8884); }
  .ligeia-criacao .cr-rodape .cr-espaco { flex: 1; }
  .ligeia-criacao .cr-rodape button { flex: 0 0 auto; width: auto; padding: 0 14px; }
  .ligeia-criacao .cr-criar:not([disabled]) { font-weight: bold; }
  .ligeia-criacao fieldset { border: 1px solid var(--color-border-light-primary, #888); border-radius: 6px; margin: 0; padding: 6px 10px; min-width: 0; }
  .ligeia-criacao legend { font-weight: bold; padding: 0 6px; }
  .ligeia-criacao .cr-grade2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(400px, 1fr)); gap: 10px; }
  .ligeia-criacao .cr-campo { display: flex; flex-direction: column; gap: 2px; margin-bottom: 4px; }
  .ligeia-criacao .cr-campo > span { display: none; }
  .ligeia-criacao .cr-def p { margin: 4px 0; font-size: 0.92em; }
  .ligeia-criacao .cr-dica { opacity: 0.75; font-style: italic; font-size: 0.9em; margin: 4px 0; }
  .ligeia-criacao .cr-aviso { display: block; background: rgba(200,140,0,0.15); border-radius: 6px; padding: 6px 10px; margin-bottom: 8px; }
  .ligeia-criacao .cr-problemas { background: rgba(200,50,50,0.12); border-radius: 6px; padding: 6px 10px; margin-bottom: 8px; }
  .ligeia-criacao .cr-problemas ul { margin: 2px 0 0 18px; }
  .ligeia-criacao .cr-pronto { background: rgba(60,160,80,0.15); border-radius: 6px; padding: 6px 10px; margin-bottom: 8px; font-weight: bold; }
  .ligeia-criacao .cr-restam { font-size: 1.25em; text-align: center; margin: 6px 0 12px; }
  .ligeia-criacao .cr-restam.ok b { color: var(--color-level-success, #3a3); }
  .ligeia-criacao .cr-atributos { display: flex; flex-direction: column; gap: 6px; max-width: 560px; margin: 0 auto; }
  .ligeia-criacao .cr-atributo { display: grid; grid-template-columns: 1fr 34px 42px 34px 70px; align-items: center; gap: 8px;
    padding: 4px 8px; border: 1px solid var(--color-border-light-primary, #8884); border-radius: 6px; }
  .ligeia-criacao .cr-atributo small { opacity: 0.7; }
  .ligeia-criacao .cr-atributo .valor { font-size: 1.5em; font-weight: bold; text-align: center; }
  .ligeia-criacao .cr-atributo button { font-size: 1.2em; font-weight: bold; line-height: 1; height: 30px; }
  .ligeia-criacao .cr-atributo .dado { display: flex; align-items: center; gap: 2px; white-space: nowrap; }
  .ligeia-criacao .cr-atributo .dado.fora { opacity: 0.35; }
  .ligeia-criacao .cr-atributo input.valor { width: 100%; height: 30px; padding: 0; text-align: center; font-size: 1.3em; font-weight: bold; }
  .ligeia-criacao .cr-sem-dado { align-self: flex-end; font-size: 0.9em; opacity: 0.85; display: flex; align-items: center; gap: 4px; }
  .ligeia-criacao .cr-aviso ul { margin: 2px 0 0 18px; }
  .ligeia-criacao .cr-npc { background: rgba(90,120,200,0.15); }
  .ligeia-criacao .cr-escolhidas { border: 1px solid var(--color-border-light-primary, #888); border-radius: 6px; padding: 6px 10px; margin-bottom: 8px; }
  .ligeia-criacao .cr-escolhidas table, .ligeia-criacao .cr-loja table { width: 100%; border-collapse: collapse; margin-top: 4px; }
  .ligeia-criacao td, .ligeia-criacao th { padding: 2px 6px; text-align: left; }
  .ligeia-criacao td.num, .ligeia-criacao th.num { text-align: right; white-space: nowrap; }
  .ligeia-criacao td select { width: auto; }
  .ligeia-criacao td button { width: auto; padding: 0 6px; line-height: 1.4; }
  .ligeia-criacao td.qtd { white-space: nowrap; }
  .ligeia-criacao .cr-colunas { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
  .ligeia-criacao .cr-loja { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: 8px; }
  .ligeia-criacao .cr-coluna { display: flex; flex-direction: column; min-width: 0; border: 1px solid var(--color-border-light-primary, #888);
    border-radius: 6px; padding: 6px 8px; }
  .ligeia-criacao .cr-coluna h3 { margin: 0 0 4px; font-size: 1.05em; border: none; }
  .ligeia-criacao .cr-coluna h4 { margin: 8px 0 2px; font-size: 0.95em; opacity: 0.8; border-bottom: 1px solid var(--color-border-light-primary, #8884); }
  .ligeia-criacao .cr-busca { margin-bottom: 4px; }
  .ligeia-criacao .cr-rolar { overflow-y: auto; max-height: 400px; min-height: 120px; }
  .ligeia-criacao .cr-loja .cr-rolar { max-height: 540px; }
  .ligeia-criacao .cr-linha { display: flex; flex-direction: column; gap: 1px; padding: 4px 2px;
    border-bottom: 1px solid var(--color-border-light-primary, #8882); }
  .ligeia-criacao .cr-loja .cr-linha { flex-direction: row; align-items: center; justify-content: space-between; gap: 6px; }
  .ligeia-criacao .cr-linha .sub { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
  .ligeia-criacao .cr-linha .sub small { opacity: 0.7; font-size: 0.82em; min-width: 0; }
  .ligeia-criacao .cr-linha.marcada { background: rgba(60,160,80,0.15); }
  .ligeia-criacao .cr-linha .nome { min-width: 0; overflow-wrap: anywhere; }
  .ligeia-criacao .cr-linha .botoes { display: flex; gap: 4px; flex: 0 0 auto; }
  .ligeia-criacao .cr-linha .botoes button { width: auto; padding: 0 6px; line-height: 1.5; height: auto; font-size: 0.86em; white-space: nowrap; }
  .ligeia-criacao .cr-linha .botoes button em { font-size: 0.9em; opacity: 0.85; }
  .ligeia-criacao .cr-linha .botoes button.ativo { font-weight: bold; }
  .ligeia-criacao .tag { display: inline-block; font-size: 0.75em; padding: 0 5px; border-radius: 8px; background: rgba(120,120,160,0.25); }
  .ligeia-criacao .tag.chave { background: rgba(60,160,80,0.2); margin-left: 6px; }
  .ligeia-criacao .tag.falta { background: rgba(200,60,60,0.25); margin-left: 6px; }
  .ligeia-criacao tr.cr-chave-linha td { background: rgba(60,160,80,0.08); }
  .ligeia-criacao .tag.av { background: rgba(200,140,0,0.25); }
  .ligeia-criacao .cr-nivel-compra { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 8px; margin: 0 0 8px; }
  .ligeia-criacao .cr-nivel-compra button { flex: 0 0 auto; width: auto; padding: 0 12px; line-height: 1.6; }
  .ligeia-criacao .cr-nivel-compra button.ativo { font-weight: bold; box-shadow: inset 0 -2px 0 var(--color-warm-1, #c9593f); }
  .ligeia-criacao .cr-nivel-compra small { opacity: 0.75; font-size: 0.86em; flex: 1 1 260px; }
  .ligeia-criacao .cr-chave { margin: 4px 0 6px; padding: 4px 8px; border-radius: 6px; background: rgba(60,160,80,0.12); }
  .ligeia-criacao .cr-chave.falta { background: rgba(200,140,0,0.15); }
  .ligeia-criacao .cr-campo-linha { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .ligeia-criacao .cr-campo-linha select { flex: 1 1 160px; min-width: 0; }
  .ligeia-criacao .cr-conta { opacity: 0.7; }
  @media (max-width: 760px) { .ligeia-criacao .cr-colunas, .ligeia-criacao .cr-loja { grid-template-columns: minmax(0, 1fr); } }
</style>`;

/* ------------------------------------------------------------------ */
/*  Abrir, botão na ficha, magias das palavras                         */
/* ------------------------------------------------------------------ */

export function abrirCriacaoDePersonagem(actor) {
  actor ??= globalThis.canvas?.tokens?.controlled?.[0]?.actor ?? globalThis.game?.user?.character;
  if (!actor || !FICHAS_COM_CRIACAO.includes(actor.type)) return globalThis.ui?.notifications?.warn?.("Abra a ficha de um personagem ou de um NPC.");
  const app = new CriacaoPersonagemApp(actor);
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
  if (!header || header.querySelector(".ligeia-criacao-btn")) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "header-control ligeia-criacao-btn";
  btn.title = ehNpc(doc) ? "Criação Rápida de NPC — os preços como referência, sem limite (Livro do Jogador)"
    : "Criação Rápida de Personagem (Livro do Jogador)";
  btn.innerHTML = '<i class="fa-solid fa-user-plus"></i>';
  btn.style.cssText = "flex:0; min-width:24px;";
  btn.addEventListener("click", (ev) => { ev.preventDefault(); abrirCriacaoDePersonagem(doc); });
  const fechar = header.querySelector('[data-action="close"], .close');
  fechar ? header.insertBefore(btn, fechar) : header.appendChild(btn);
}

/** As magias menores de uma palavra, no compêndio de Magias. */
export async function magiasMenoresDaPalavra(palavra, g = globalThis.game) {
  const pack = g?.packs?.get?.(PACK("magias"));
  if (!pack) return [];
  const docs = await pack.getDocuments();
  return magiasDasPalavras(new Set([palavra]), docs.filter((d) => d.type === "magia").map((d) => entrada(d)));
}

/**
 * Personagem que ganha Palavra Arcana [x] recebe as magias menores da
 * palavra — sem repetir as que já tem. A Criação Rápida já as põe junto
 * (ligeiaCriacao), e o Mestre pode desligar nas configurações do módulo. No
 * NPC, só a palavra comprada na Evolução (ligeiaEvolucao): a arrastada para
 * a ficha de NPC fica como sempre ficou.
 */
export async function magiasDaPalavraNova(item, options = {}, userId = null, g = globalThis.game) {
  if (userId && g?.user?.id && userId !== g.user.id) return [];
  if (options?.ligeiaCriacao || options?.ligeiaMagiasDaPalavra) return [];
  const actor = item?.parent;
  if (actor?.documentName !== "Actor" || item.type !== "habilidade") return [];
  if (actor.type !== "personagem" && !(ehNpc(actor) && options?.ligeiaEvolucao)) return [];
  const palavra = palavraDaHabilidade(item.name);
  if (!palavra) return [];
  try { if (g?.settings?.get?.(MODULE_ID, "magiasDaPalavra") === false) return []; } catch (e) { /* sem configuração: ligado */ }
  const jaTem = new Set([...(actor.items ?? [])].filter((i) => i.type === "magia").map((i) => normalizarNome(i.name)));
  const novas = (await magiasMenoresDaPalavra(palavra, g)).filter((m) => !jaTem.has(normalizarNome(m.name)));
  if (!novas.length) return [];
  // Palavra EMPRESTADA (concedida por um efeito, como o ritual do Pacto): as
  // magias vêm concedidas também e saem junto com ela (ver concessoes.mjs).
  const emprestada = !!item.system?.granted?.enabled;
  const dados = novas.map((m) => {
    const d = dadosParaCriar(m);
    if (emprestada) {
      d.system = { ...(d.system ?? {}), granted: { enabled: true, source: item.name, permanent: false } };
      d.flags = { ...(d.flags ?? {}), [MODULE_ID]: { ...(d.flags?.[MODULE_ID] ?? {}), daPalavra: item.id } };
    }
    return d;
  });
  await actor.createEmbeddedDocuments("Item", dados, { ligeiaMagiasDaPalavra: true });
  globalThis.ui?.notifications?.info?.(`${actor.name}: magias menores de ${palavra} na ficha${emprestada ? ` (enquanto durar ${item.name})` : ""} — ${novas.map((m) => m.name).join(", ")}.`);
  return novas;
}

globalThis.Hooks?.on?.("renderActorSheet", inserirBotao);
globalThis.Hooks?.on?.("renderActorSheetV2", inserirBotao);
globalThis.Hooks?.on?.("createItem", (item, options, userId) => {
  magiasDaPalavraNova(item, options, userId).catch((e) => console.error("Ligeia — Livro do Jogador | magias da palavra:", e));
});
globalThis.Hooks?.once?.("init", () => {
  globalThis.game.settings.register(MODULE_ID, "dinheiroInicial", {
    name: "Dinheiro inicial da Criação Rápida (peças de ouro)",
    hint: "Quanto o personagem novo tem para comprar equipamentos na Criação Rápida de Personagem. O livro dá 100 valares de ouro; o que sobra vai para a bolsa, com o troco.",
    scope: "world", config: true, type: Number, default: DINHEIRO_INICIAL_PO,
  });
  globalThis.game.settings.register(MODULE_ID, "magiasDaPalavra", {
    name: "Magias menores com a Palavra Arcana",
    hint: "Um personagem que ganha a habilidade Palavra Arcana [x] recebe na ficha as magias menores dessa palavra do compêndio de Magias (sem repetir as que já tem).",
    scope: "world", config: true, type: Boolean, default: true,
  });
});
globalThis.Hooks?.once?.("ready", () => {
  const mod = globalThis.game.modules.get(MODULE_ID);
  mod.api = Object.assign(mod.api ?? {}, { abrirCriacaoDePersonagem });
});
