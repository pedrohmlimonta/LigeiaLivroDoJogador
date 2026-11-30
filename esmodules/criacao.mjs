/**
 * LIGEIA — CRIAÇÃO RÁPIDA DE PERSONAGEM (Livro do Jogador)
 * ===========================================================================
 * Um botão na ficha do personagem abre uma janela em cinco passos, na ordem
 * da Sessão 3 do livro:
 *
 *   1. ORIGEM — raça, vocação, herança (opcional: custa XP de criação) e
 *      nação ou organização (opcional).
 *   2. ATRIBUTOS — 15 pontos, cada atributo entre 2 e 5, e o dado de
 *      melhoria da raça.
 *   3. HABILIDADES E COMPLICAÇÃO — lado a lado: as habilidades das listas do
 *      personagem, as complicações (uma só, como no Avulso 09) e as
 *      habilidades fora das listas, com busca. Cada compra diz de que bolso
 *      sai — XP de criação ou XP de raça — e mostra o preço em cada um.
 *   4. EQUIPAMENTOS — 100 PO para gastar no compêndio de Equipamentos.
 *   5. RESUMO — e "Criar personagem": a ficha recebe a raça, a herança, a
 *      vocação e a nação (com os traços e a habilidade-chave, como o arraste
 *      faz), os atributos, as habilidades com o bolso de cada uma, a
 *      complicação, os equipamentos, a bolsa com o troco e as magias menores
 *      das Palavras Arcanas.
 *
 * O PREÇO DAS HABILIDADES é a conta do sistema build 37 (helpers/xp.mjs),
 * refeita aqui para a janela mostrar quanto custa ANTES de a habilidade
 * entrar na ficha:
 *  - fora de todas as listas: o dobro no XP de criação; no da raça, não;
 *  - da Lista de Progressão da vocação: o dobro no XP de criação;
 *  - o maior dos motivos vale, não a soma (nunca o quádruplo);
 *  - a habilidade-chave da vocação é de graça;
 *  - o Avançado custa a diferença para o Básico, do mesmo bolso.
 * O XP de criação é 60 + o da complicação − o custo da herança; o XP de raça
 * é o que a raça carrega (Humano 20, Meio-elfo 10).
 *
 * MAGIAS MENORES: além da criação, um personagem que ganha a habilidade
 * Palavra Arcana [x] — arrastada, comprada, como for — recebe na ficha as
 * magias menores dessa palavra do compêndio, sem repetir as que já tem.
 *
 * As funções exportadas não dependem do Foundry (testes em Node).
 */

import { custoDoItem, emCobre, emOuro, rotuloDasMoedas, rotuloEmOuro } from "./moedas.mjs";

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
export const PASSOS = [
  [1, "Origem"], [2, "Atributos"], [3, "Habilidades e complicação"], [4, "Equipamentos"], [5, "Resumo"],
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
/*  Listas e preço das habilidades (a conta do sistema build 37)       */
/* ------------------------------------------------------------------ */

/** As definições escolhidas, como entradas do catálogo. */
export function definicoesEscolhidas(estado, cat) {
  const out = {};
  for (const [tipo] of DEFINICOES) out[tipo] = estado?.[tipo] ? cat.porChave.get(estado[tipo]) ?? null : null;
  return out;
}

/**
 * As listas de acesso do personagem: as habilidades de todas as definições
 * (as duas listas da vocação), as de progressão e as chaves — e, para a
 * janela, de qual definição vem cada uma.
 */
export function contextoDasListas(defs) {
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
  for (const [tipo] of DEFINICOES) {
    const d = defs?.[tipo];
    if (!d) continue;
    for (const n of d.system?.skillList ?? []) marcar(n, d.name);
    for (const n of d.system?.progressionList ?? []) marcar(n, `${d.name} · progressão`);
    if (tipo === "vocacao") {
      for (const n of d.system?.progressionList ?? []) progressao.add(normalizarNome(n));
      for (const k of d.system?.keySkills ?? []) if (k?.name) chaves.add(normalizarNome(k.name));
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
 * O custo de cada degrau até o nível, pago todo com um bolso — a regra de
 * skillStepCosts do sistema.
 * @param {object} hab  entrada do catálogo (ou item) de habilidade
 * @param {object} ctx  contextoDasListas
 * @param {"creation"|"race"|""} bolso
 * @param {"B"|"A"} nivel
 */
export function passosDeCusto(hab, ctx, bolso, nivel = "B") {
  const nome = normalizarNome(hab?.name);
  const naLista = ctx.acesso.has(nome);
  const deProgressao = ctx.progressao.has(nome);
  const chave = ctx.chaves.has(nome);
  const dobro = regrasDeXp().offListMultiplier;
  const ate = Math.max(0, NIVEIS.indexOf(nivel));
  const out = [];
  let anterior = 0;
  for (let i = 0; i <= ate; i++) {
    const lv = NIVEIS[i];
    const base = custoDoNivel(hab, lv);
    const incremento = Math.max(0, base - anterior);
    anterior = base;
    const fora = !naLista && bolso !== "race";
    const progCriacao = deProgressao && bolso === "creation";
    const mult = chave ? 0 : (fora || progCriacao) ? dobro : 1;
    const motivo = chave ? "chave" : fora && progCriacao ? "fora da lista e de progressão"
      : fora ? "fora das listas" : progCriacao ? "de progressão, na criação" : "";
    out.push({ nivel: lv, base, incremento, mult, total: incremento * mult, motivo });
  }
  return out;
}

/** O custo total da habilidade até o nível, pago com um bolso. */
export function custoDaHabilidade(hab, ctx, bolso, nivel = "B") {
  return passosDeCusto(hab, ctx, bolso, nivel).reduce((t, p) => t + p.total, 0);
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
 * Os dois bolsos da criação, com o que já saiu de cada um.
 *  - XP de criação: 60 + a complicação − a herança − as habilidades pagas com ele;
 *  - XP de raça: o da raça − as habilidades pagas com ele.
 */
export function bolsosDaCriacao(estado, cat) {
  const defs = definicoesEscolhidas(estado, cat);
  const ctx = contextoDasListas(defs);
  const comp = estado?.complicacao ? cat.porChave.get(estado.complicacao) : null;
  const xpComp = comp ? xpDaComplicacao(comp) : 0;
  const heranca = defs.heranca ? custoDaHeranca(defs.heranca) : 0;
  const raca = defs.raca ? xpDaRaca(defs.raca) : 0;
  let gastoC = 0;
  let gastoR = 0;
  const linhas = [];
  for (const e of estado?.habilidades ?? []) {
    const h = cat.porChave.get(e.chave);
    if (!h || ctx.chaves.has(normalizarNome(h.name))) continue;
    const total = custoDaHabilidade(h, ctx, e.bolso, e.nivel);
    if (e.bolso === "race") gastoR += total;
    else gastoC += total;
    linhas.push({ ...e, hab: h, total, passos: passosDeCusto(h, ctx, e.bolso, e.nivel) });
  }
  const base = regrasDeXp().creationXp;
  return {
    ctx, linhas, defs,
    criacao: { base, complicacao: xpComp, heranca, max: base + xpComp, gasto: heranca + gastoC, habilidades: gastoC,
      resta: base + xpComp - heranca - gastoC },
    raca: { max: raca, gasto: gastoR, resta: raca - gastoR },
  };
}

/** As habilidades que a criação oferece, separadas em "das listas" e "fora das listas". */
export function habilidadesDisponiveis(estado, cat, { jaTem = new Set() } = {}) {
  const { ctx } = bolsosDaCriacao(estado, cat);
  const escolhidas = new Set((estado?.habilidades ?? []).map((e) => normalizarNome(cat.porChave.get(e.chave)?.name)));
  const listas = [];
  const fora = [];
  for (const h of cat.habilidades ?? []) {
    if (soEpica(h)) continue;
    const n = normalizarNome(h.name);
    if (ctx.chaves.has(n) || escolhidas.has(n) || jaTem.has(n)) continue;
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

/** Sobe (+1) ou desce (−1) um atributo, nunca fora de 2–5 nem além dos 15 pontos. */
export function mudarAtributo(attrs, chave, delta) {
  const atual = Number(attrs?.[chave]) || ATRIBUTO_MIN;
  const novo = atual + Math.sign(delta);
  if (novo < ATRIBUTO_MIN || novo > ATRIBUTO_MAX) return attrs;
  if (delta > 0 && pontosRestantes(attrs) <= 0) return attrs;
  return { ...attrs, [chave]: novo };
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
    atributos: atributosIniciais(), dadoDeMelhoria: "",
    habilidades: [], complicacao: "", equipamentos: [],
    busca: { listas: "", complicacoes: "", fora: "", loja: "" },
    limpar: !!fichaComItens(actor),
  };
  if (actor && cat) {
    for (const [tipo, pack] of DEFINICOES) {
      const tem = [...(actor.items ?? [])].find((i) => i.type === tipo);
      const achado = tem && (cat[pack] ?? []).find((d) => normalizarNome(d.name) === normalizarNome(tem.name));
      if (achado) e[tipo] = achado.chave;
    }
  }
  return e;
}

/** O que a ficha já tem (o que "começar do zero" apagaria). */
export function fichaComItens(actor) {
  return [...(actor?.items ?? [])].length;
}

/** Problemas que impedem criar (a lista vazia = pronto). */
export function problemasDaCriacao(estado, cat, actor = null) {
  const out = [];
  const { criacao, raca, defs } = bolsosDaCriacao(estado, cat);
  if (!defs.raca) out.push("Escolha a raça.");
  if (!defs.vocacao) out.push("Escolha a vocação.");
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
  const comp = estado.complicacao ? cat.porChave.get(estado.complicacao) : null;
  const palavra = palavraDoPreRequisito(comp);
  if (palavra && !palavrasDaCriacao(estado, cat, actor).has(palavra)) {
    out.push(`${comp.name} pede a Palavra Arcana [${palavra}].`);
  }
  const sobra = orcamentoEmCobre() - gastoNaLoja(estado, cat);
  if (sobra < 0) out.push(`Os equipamentos passam do dinheiro em ${rotuloEmOuro(-sobra)}.`);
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
export function montarCriacao(estado, cat, actor = null) {
  const { defs, linhas } = bolsosDaCriacao(estado, cat);
  const manter = actor && !estado.limpar;
  const jaTem = new Set(manter ? [...actor.items].map((i) => `${i.type}|${String(i.name).trim().toLowerCase()}`) : []);
  const atualizacao = {};
  for (const [k] of ATRIBUTOS) {
    atualizacao[`system.attributes.${k}.value`] = estado.atributos[k];
    atualizacao[`system.attributes.${k}.dice`] = estado.dadoDeMelhoria === k ? 1 : 0;
  }
  // A bolsa em ouro, prata e cobre, como o livro conta (58 PO, não 5 PL e 8 PO).
  atualizacao["system.coins"] = emOuro(orcamentoEmCobre() - gastoNaLoja(estado, cat));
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
    itens.push(dadosParaCriar(d));
  }
  itens.push(...concedidosPelasDefinicoes(defs, jaTem));
  for (const l of linhas) {
    const dados = dadosParaCriar(l.hab);
    dados.system = { ...(dados.system ?? {}), level: l.nivel, xpSource: l.bolso, xpSourceA: "inherit", xpSourceE: "inherit" };
    itens.push(dados);
  }
  const comp = estado.complicacao ? cat.porChave.get(estado.complicacao) : null;
  if (comp) itens.push(dadosParaCriar(comp));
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
    // as que a ficha tinha saem, mesmo a herança que ficou sem escolha.
    const ids = [...actor.items].filter((i) => ["raca", "heranca", "vocacao"].includes(i.type)).map((i) => i.id);
    if (ids.length) await actor.deleteEmbeddedDocuments("Item", ids);
  }
  await actor.update(plano.atualizacao);
  // ligeiaConfirmedReplace: a troca da raça/herança/vocação já foi feita aqui
  // (o sistema pararia para perguntar); ligeiaCriacao: as magias das palavras
  // já vão no plano (o gancho das palavras não as repete).
  await actor.createEmbeddedDocuments("Item", plano.itens, { ligeiaConfirmedReplace: true, ligeiaCriacao: true });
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

  get title() { return `Criação Rápida de Personagem — ${this.actor?.name ?? ""}`; }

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
      if (!xpDaRaca(this.catalogo.porChave.get(s.raca))) for (const h of s.habilidades) h.bolso = "creation";
    }
    return this.render();
  }

  mudarAtributo(chave, delta) {
    this.criacao.atributos = mudarAtributo(this.criacao.atributos, chave, delta);
    return this.render();
  }

  escolherDado(chave) { this.criacao.dadoDeMelhoria = chave; return this.render(); }

  /** Compra uma habilidade com um bolso — se ele dá conta. */
  adicionarHabilidade(chave, bolso = "creation") {
    const s = this.criacao;
    const h = this.catalogo.porChave.get(chave);
    if (!h || s.habilidades.some((e) => e.chave === chave)) return this.render();
    const b = bolsosDaCriacao(s, this.catalogo);
    const custo = custoDaHabilidade(h, b.ctx, bolso, "B");
    const resta = bolso === "race" ? b.raca.resta : b.criacao.resta;
    if (custo > resta) {
      globalThis.ui?.notifications?.warn?.(`${h.name} custa ${custo} de ${BOLSOS[bolso]} e restam ${resta}.`);
      return this.render();
    }
    s.habilidades.push({ chave, bolso, nivel: "B" });
    return this.render();
  }

  removerHabilidade(chave) {
    this.criacao.habilidades = this.criacao.habilidades.filter((e) => e.chave !== chave);
    return this.render();
  }

  /** Troca o nível (Básico/Avançado) de uma habilidade escolhida — se o bolso dela dá conta da diferença. */
  mudarNivel(chave, nivel) {
    const e = this.criacao.habilidades.find((x) => x.chave === chave);
    const h = this.catalogo.porChave.get(chave);
    if (!e || !h || (nivel === "A" && !temAvancado(h))) return this.render();
    const antes = e.nivel;
    e.nivel = nivel === "A" ? "A" : "B";
    const b = bolsosDaCriacao(this.criacao, this.catalogo);
    if ((e.bolso === "race" ? b.raca.resta : b.criacao.resta) < 0) {
      e.nivel = antes;
      globalThis.ui?.notifications?.warn?.(`O ${BOLSOS[e.bolso]} não dá conta do Avançado de ${h.name}.`);
    }
    return this.render();
  }

  /** Troca o bolso de uma habilidade escolhida — se o novo dá conta. */
  mudarBolso(chave, bolso) {
    const e = this.criacao.habilidades.find((x) => x.chave === chave);
    if (!e || !BOLSOS[bolso]) return this.render();
    const antes = e.bolso;
    e.bolso = bolso;
    const b = bolsosDaCriacao(this.criacao, this.catalogo);
    if ((bolso === "race" ? b.raca.resta : b.criacao.resta) < 0) {
      e.bolso = antes;
      globalThis.ui?.notifications?.warn?.(`O ${BOLSOS[bolso]} não dá conta de ${this.catalogo.porChave.get(chave)?.name ?? "a habilidade"}.`);
    }
    return this.render();
  }

  /** Uma complicação só (Avulso 09): escolher outra troca; escolher a mesma tira. */
  escolherComplicacao(chave) {
    this.criacao.complicacao = this.criacao.complicacao === chave ? "" : chave;
    return this.render();
  }

  adicionarEquipamento(chave) {
    const s = this.criacao;
    const eq = this.catalogo.porChave.get(chave);
    if (!eq) return this.render();
    const sobra = orcamentoEmCobre() - gastoNaLoja(s, this.catalogo);
    if (precoEmCobre(eq) > sobra) {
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
        content: `<p>Apagar os ${n} itens que <b>${esc(this.actor.name)}</b> tem agora e criar o personagem do zero?</p>`,
        rejectClose: false,
      }) : true;
      if (!ok) return;
    }
    const plano = await aplicarCriacao(this.actor, this.criacao, this.catalogo);
    const nMagias = plano.magias.length;
    globalThis.ui?.notifications?.info?.(`${this.actor.name} criado: ${plano.defs.raca?.name} ${plano.defs.vocacao?.name}`
      + `${plano.defs.heranca ? ` (${plano.defs.heranca.name})` : ""} — ${plano.itens.length} itens na ficha`
      + `${nMagias ? `, ${nMagias} magia${nMagias > 1 ? "s" : ""} menor${nMagias > 1 ? "es" : ""} das Palavras Arcanas` : ""}.`);
    await this.close();
    this.actor?.sheet?.render?.(true);
    return plano;
  }

  /* ---------------- desenho ---------------- */

  async _renderHTML() {
    await this.#preparar();
    const s = this.criacao;
    const cat = this.catalogo;
    const b = bolsosDaCriacao(s, cat);
    const el = globalThis.document?.createElement?.("div") ?? { innerHTML: "" };
    el.className = "criacao-raiz";
    const corpo = [this.#passo1, this.#passo2, this.#passo3, this.#passo4, this.#passo5][s.passo - 1].call(this, b);
    el.innerHTML = `${ESTILO}
      <nav class="cr-passos">${PASSOS.map(([n, nome]) => `<button type="button" data-acao="passo" data-valor="${n}"
        class="${n === s.passo ? "atual" : ""}">${n} · ${esc(nome)}</button>`).join("")}</nav>
      ${this.#barraDeBolsos(b)}
      <section class="cr-corpo" data-rolagem="corpo">${corpo}</section>
      <footer class="cr-rodape">
        <button type="button" data-acao="cancelar">Cancelar</button>
        <span class="cr-espaco"></span>
        ${s.passo > 1 ? `<button type="button" data-acao="passo" data-valor="${s.passo - 1}"><i class="fa-solid fa-chevron-left"></i> Voltar</button>` : ""}
        ${s.passo < 5 ? `<button type="button" data-acao="passo" data-valor="${s.passo + 1}">Avançar <i class="fa-solid fa-chevron-right"></i></button>`
          : `<button type="button" class="cr-criar" data-acao="criar" ${problemasDaCriacao(s, cat, this.actor).length ? "disabled" : ""}>
             <i class="fa-solid fa-user-check"></i> Criar personagem</button>`}
      </footer>`;
    return el;
  }

  #barraDeBolsos(b) {
    const s = this.criacao;
    const c = b.criacao;
    const partes = [`${c.base}`];
    if (c.complicacao) partes.push(`+ ${c.complicacao} (complicação)`);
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
    const chaves = (sys.keySkills ?? []).map((k) => k.name);
    const desc = semTags(sys.description);
    return `<div class="cr-def">
      <p>${esc(desc.length > 420 ? `${desc.slice(0, 420)}…` : desc)}</p>
      ${extra}
      ${tracos.length ? `<p><b>Traços:</b> ${esc(tracos.join(", "))}</p>` : ""}
      ${chaves.length ? `<p><b>Habilidade-chave:</b> ${esc(chaves.join(", "))} (de graça)</p>` : ""}
      <p class="cr-dica">Lista: ${(sys.skillList ?? []).length} habilidade(s)${(sys.progressionList ?? []).length ? ` · Lista de Progressão: ${sys.progressionList.length}` : ""}</p>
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
        ${s.limpar ? "" : "<br><em>Sem começar do zero, a raça, a herança e a vocação são trocadas e o resto fica — e o XP mostrado aqui não conta o que a ficha já tem.</em>"}</div>` : ""}
      <div class="cr-grade2">
        <fieldset><legend>Raça</legend>${this.#seletor("raca", "racas", "Raça", false)}
          ${this.#fichaDaDefinicao(raca, raca ? `<p><b>Dado de melhoria:</b> ${esc(dadosEmPalavras(permitidos))}${xpDaRaca(raca) ? ` · <b>XP de raça:</b> ${xpDaRaca(raca)}` : ""}</p>` : "")}</fieldset>
        <fieldset><legend>Vocação</legend>${this.#seletor("vocacao", "vocacoes", "Vocação", false)}
          ${this.#fichaDaDefinicao(vocacao, vocacao ? `<p><b>PV:</b> +${esc(vocacao.system.hpBonus ?? 0)} · <b>PM:</b> +${esc(vocacao.system.mpBonus ?? 0)}</p>` : "")}</fieldset>
        <fieldset><legend>Herança <em>(opcional)</em></legend>${this.#seletor("heranca", "herancas", "Herança", true)}
          ${heranca ? this.#fichaDaDefinicao(heranca, `<p><b>Custo:</b> ${custoDaHeranca(heranca)} de XP de criação</p>`)
            : `<p class="cr-dica">Uma herança custa XP de criação (Celestial e Entrópico 20; Draconiano, Infernal e Psiônico 30) e traz traços e mais uma lista.</p>`}</fieldset>
        <fieldset><legend>Nação ou organização <em>(opcional)</em></legend>${this.#seletor("organizacao", "organizacoes", "Nação ou organização", true)}
          ${organizacao ? this.#fichaDaDefinicao(organizacao) : `<p class="cr-dica">A nação dá acesso às Habilidades Regionais dela.</p>`}</fieldset>
      </div>`;
  }

  #passo2(b) {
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

  #linhaDeCompra(h, b, { fora = false } = {}) {
    const ctx = b.ctx;
    const n = normalizarNome(h.name);
    const cC = custoDaHabilidade(h, ctx, "creation", "B");
    const cR = custoDaHabilidade(h, ctx, "race", "B");
    const base = custoDoNivel(h, "B");
    const dobro = cC > base;
    const deProg = ctx.progressao.has(n);
    const origem = (ctx.origem.get(n) ?? []).join(" · ");
    const busca = semAcento(`${h.name} ${h.system?.lists ?? ""} ${origem}`);
    const titulo = [h.system?.lists ? `Listas no livro: ${semTags(h.system.lists)}` : "",
      h.system?.prereq ? `Pré-requisito: ${h.system.prereq}` : "",
      temAvancado(h) ? `Básico ${custoDoNivel(h, "B")} / Avançado ${custoDoNivel(h, "A")}` : `Custo ${base}`].filter(Boolean).join(" — ");
    const botaoC = `<button type="button" data-acao="comprar" data-chave="${esc(h.chave)}" data-bolso="creation"
      ${cC > b.criacao.resta ? "disabled" : ""} title="Pagar com o XP de criação">+ criação <b>${cC}</b>${dobro ? " <em>(dobro)</em>" : ""}</button>`;
    const botaoR = b.raca.max ? `<button type="button" data-acao="comprar" data-chave="${esc(h.chave)}" data-bolso="race"
      ${cR > b.raca.resta ? "disabled" : ""} title="Pagar com o XP de raça (nunca custa o dobro)">+ raça <b>${cR}</b></button>` : "";
    const info = [!fora && origem ? origem : "", h.system?.prereq ? `Pré-requisito: ${h.system.prereq}` : ""].filter(Boolean).join(" · ");
    return `<div class="cr-linha" data-busca="${esc(busca)}" title="${esc(titulo)}">
      <span class="nome">${esc(h.name)}${deProg ? ' <span class="tag">progressão</span>' : ""}</span>
      <span class="sub"><small>${esc(info)}</small><span class="botoes">${botaoC}${botaoR}</span></span></div>`;
  }

  #passo3(b) {
    const s = this.criacao;
    const cat = this.catalogo;
    const { listas, fora } = habilidadesDisponiveis(s, cat, { jaTem: this.#jaTem() });
    const chaves = (b.defs.vocacao?.system?.keySkills ?? []).map((k) => k.name);
    const escolhidas = b.linhas.map((l) => {
      const h = l.hab;
      const motivo = l.passos.map((p) => p.motivo).filter(Boolean)[0];
      return `<tr>
        <td>${esc(h.name)}</td>
        <td>${temAvancado(h) ? `<select data-nivel="${esc(h.chave)}"><option value="B" ${l.nivel === "B" ? "selected" : ""}>Básico</option>
          <option value="A" ${l.nivel === "A" ? "selected" : ""}>Avançado</option></select>` : NOME_DO_NIVEL[l.nivel]}</td>
        <td>${b.raca.max ? `<select data-bolso="${esc(h.chave)}">${Object.entries(BOLSOS).map(([k, r]) => `<option value="${k}" ${l.bolso === k ? "selected" : ""}>${r}</option>`).join("")}</select>` : BOLSOS.creation}</td>
        <td class="num"><b>${l.total}</b>${motivo ? ` <small>(${esc(motivo)})</small>` : ""}</td>
        <td><button type="button" data-acao="remover" data-chave="${esc(h.chave)}" title="Tirar">✕</button></td></tr>`;
    }).join("");
    const comps = complicacoesPossiveis(s, cat, this.actor).map((c) => {
      const marcada = c.chave === s.complicacao;
      const efeito = semTags(c.system?.descBasic).split(/Concede \d+ de XP|Regra:/)[0];
      return `<div class="cr-linha ${marcada ? "marcada" : ""}" data-busca="${esc(semAcento(`${c.name} ${efeito}`))}" title="${esc(efeito)}">
        <span class="nome">${esc(c.name)}</span>
        <span class="sub"><small>${c.system?.prereq ? `Pré-requisito: ${esc(c.system.prereq)}` : ""}</small><span class="botoes">
          <button type="button" data-acao="complicacao" data-chave="${esc(c.chave)}" class="${marcada ? "ativo" : ""}">
          ${marcada ? "✓ " : ""}+${xpDaComplicacao(c)} XP de criação</button></span></span></div>`;
    }).join("");
    const busca = (qual, ph) => `<input type="search" class="cr-busca" data-busca-de="${qual}" placeholder="${esc(ph)}" value="${esc(s.busca[qual] ?? "")}">`;
    return `
      <div class="cr-escolhidas">
        <b>Habilidades escolhidas</b>
        ${chaves.length ? `<span class="tag chave">${esc(chaves.join(", "))} — chave, de graça</span>` : ""}
        ${b.linhas.length ? `<table><thead><tr><th>Habilidade</th><th>Nível</th><th>Pago com</th><th class="num">XP</th><th></th></tr></thead><tbody>${escolhidas}</tbody></table>`
          : `<p class="cr-dica">Nenhuma ainda: compre nas colunas abaixo, escolhendo o bolso de cada uma.</p>`}
      </div>
      <div class="cr-colunas">
        <div class="cr-coluna" data-coluna="listas"><h3>Das suas listas <small>(${listas.length})</small></h3>${busca("listas", "Buscar habilidade…")}
          <div class="cr-rolar" data-rolagem="listas">${listas.map((h) => this.#linhaDeCompra(h, b)).join("") || '<p class="cr-dica">Escolha a raça e a vocação.</p>'}</div></div>
        <div class="cr-coluna" data-coluna="complicacoes"><h3>Complicações <small>(uma só)</small></h3>${busca("complicacoes", "Buscar complicação…")}
          <div class="cr-rolar" data-rolagem="complicacoes">${comps}</div></div>
        <div class="cr-coluna" data-coluna="fora"><h3>Fora das listas <small>(${fora.length})</small></h3>${busca("fora", "Buscar habilidade…")}
          <p class="cr-dica">No XP de criação custam o dobro; no XP de raça, o preço normal.</p>
          <div class="cr-rolar" data-rolagem="fora">${fora.map((h) => this.#linhaDeCompra(h, b, { fora: true })).join("")}</div></div>
      </div>`;
  }

  #passo4() {
    const s = this.criacao;
    const cat = this.catalogo;
    const sobra = orcamentoEmCobre() - gastoNaLoja(s, cat);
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
      <div class="cr-coluna"><h3>Comprados</h3>
        <p>Dinheiro inicial: <b>${esc(rotuloEmOuro(orcamentoEmCobre(), { zero: "0" }))}</b> · gasto <b>${esc(rotuloEmOuro(gastoNaLoja(s, cat), { zero: "0" }))}</b>
          · resta <b class="${sobra < 0 ? "neg" : ""}">${esc(rotuloEmOuro(sobra, { zero: "0" }))}</b></p>
        ${carrinho ? `<table><tbody>${carrinho}</tbody></table>` : `<p class="cr-dica">Nada comprado ainda. O que sobrar fica na bolsa (com o troco).</p>`}
      </div></div>`;
  }

  #passo5(b) {
    const s = this.criacao;
    const cat = this.catalogo;
    const problemas = problemasDaCriacao(s, cat, this.actor);
    const plano = montarCriacao(s, cat, this.actor);
    const { raca, heranca, vocacao, organizacao } = b.defs;
    const tracos = plano.itens.filter((i) => i.type === "traco").map((i) => i.name);
    const comp = s.complicacao ? cat.porChave.get(s.complicacao) : null;
    const n = fichaComItens(this.actor);
    return `
      ${problemas.length ? `<div class="cr-problemas"><b>Falta resolver:</b><ul>${problemas.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div>`
        : `<div class="cr-pronto">Tudo certo: é só criar.</div>`}
      <div class="cr-grade2">
        <fieldset><legend>Origem</legend>
          <p><b>Raça:</b> ${esc(raca?.name ?? "—")}${s.dadoDeMelhoria ? ` (+1D em ${esc(NOME_DO_ATRIBUTO[s.dadoDeMelhoria])})` : ""}</p>
          <p><b>Vocação:</b> ${esc(vocacao?.name ?? "—")}</p>
          <p><b>Herança:</b> ${esc(heranca?.name ?? "nenhuma")}${heranca ? ` (${custoDaHeranca(heranca)} de XP de criação)` : ""}</p>
          <p><b>Nação ou organização:</b> ${esc(organizacao?.name ?? "nenhuma")}</p>
          ${tracos.length ? `<p><b>Traços:</b> ${esc(tracos.join(", "))}</p>` : ""}
        </fieldset>
        <fieldset><legend>Atributos</legend>
          <p>${ATRIBUTOS.map(([k, nome]) => `${esc(nome)} <b>${s.atributos[k]}</b>${s.dadoDeMelhoria === k ? " +1D" : ""}`).join(" · ")}</p>
        </fieldset>
        <fieldset><legend>Habilidades e complicação</legend>
          <p>${(vocacao?.system?.keySkills ?? []).map((k) => `${esc(k.name)} (chave)`).concat(b.linhas.map((l) =>
            `${esc(l.hab.name)}${l.nivel === "A" ? " (Avançado)" : ""} — ${l.total} de ${esc(BOLSOS[l.bolso])}`)).join("<br>") || "—"}</p>
          <p><b>Complicação:</b> ${comp ? `${esc(comp.name)} (+${xpDaComplicacao(comp)} XP de criação)` : "nenhuma"}</p>
          <p><b>XP de criação:</b> resta ${b.criacao.resta}${b.raca.max ? ` · <b>XP de raça:</b> resta ${b.raca.resta}` : ""}</p>
        </fieldset>
        <fieldset><legend>Equipamentos e magias</legend>
          <p>${s.equipamentos.map((x) => `${esc(cat.porChave.get(x.chave)?.name ?? "?")}${x.qtd > 1 ? ` ×${x.qtd}` : ""}`).join(", ") || "nenhum"}</p>
          <p><b>Bolsa:</b> ${esc(rotuloDasMoedas(plano.atualizacao["system.coins"], { zero: "vazia" }))}</p>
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
      const { acao, chave, valor, bolso } = b.dataset;
      switch (acao) {
        case "passo": return this.irPara(valor);
        case "cancelar": return this.close();
        case "criar": return this.criar();
        case "atributo": return this.mudarAtributo(chave, Number(valor));
        case "comprar": return this.adicionarHabilidade(chave, bolso);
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
      if (t?.dataset?.dado) return this.escolherDado(t.dataset.dado);
      if (t?.dataset?.nivel) return this.mudarNivel(t.dataset.nivel, t.value);
      if (t?.dataset?.bolso && t.tagName === "SELECT") return this.mudarBolso(t.dataset.bolso, t.value);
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

const ESTILO = `<style>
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
  @media (max-width: 760px) { .ligeia-criacao .cr-colunas, .ligeia-criacao .cr-loja { grid-template-columns: minmax(0, 1fr); } }
</style>`;

/* ------------------------------------------------------------------ */
/*  Abrir, botão na ficha, magias das palavras                         */
/* ------------------------------------------------------------------ */

export function abrirCriacaoDePersonagem(actor) {
  actor ??= globalThis.canvas?.tokens?.controlled?.[0]?.actor ?? globalThis.game?.user?.character;
  if (!actor || actor.type !== "personagem") return globalThis.ui?.notifications?.warn?.("Abra a ficha de um personagem (não de um NPC).");
  const app = new CriacaoPersonagemApp(actor);
  app.render({ force: true });
  return app;
}

function inserirBotao(app, html) {
  const doc = app.actor ?? app.document;
  if (!doc || doc.documentName !== "Actor" || doc.type !== "personagem" || !doc.isOwner) return;
  const el = html instanceof HTMLElement ? html : html?.[0];
  const header = el?.closest?.(".app, .application")?.querySelector(".window-header")
    ?? el?.querySelector?.(".window-header")
    ?? app.element?.querySelector?.(".window-header");
  if (!header || header.querySelector(".ligeia-criacao-btn")) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "header-control ligeia-criacao-btn";
  btn.title = "Criação Rápida de Personagem (Livro do Jogador)";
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
 * (ligeiaCriacao), e o Mestre pode desligar nas configurações do módulo.
 */
export async function magiasDaPalavraNova(item, options = {}, userId = null, g = globalThis.game) {
  if (userId && g?.user?.id && userId !== g.user.id) return [];
  if (options?.ligeiaCriacao || options?.ligeiaMagiasDaPalavra) return [];
  const actor = item?.parent;
  if (actor?.documentName !== "Actor" || actor.type !== "personagem" || item.type !== "habilidade") return [];
  const palavra = palavraDaHabilidade(item.name);
  if (!palavra) return [];
  try { if (g?.settings?.get?.(MODULE_ID, "magiasDaPalavra") === false) return []; } catch (e) { /* sem configuração: ligado */ }
  const jaTem = new Set([...(actor.items ?? [])].filter((i) => i.type === "magia").map((i) => normalizarNome(i.name)));
  const novas = (await magiasMenoresDaPalavra(palavra, g)).filter((m) => !jaTem.has(normalizarNome(m.name)));
  if (!novas.length) return [];
  await actor.createEmbeddedDocuments("Item", novas.map(dadosParaCriar), { ligeiaMagiasDaPalavra: true });
  globalThis.ui?.notifications?.info?.(`${actor.name}: magias menores de ${palavra} na ficha — ${novas.map((m) => m.name).join(", ")}.`);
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
