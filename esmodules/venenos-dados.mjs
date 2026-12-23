/**
 * LIGEIA — CRIAÇÃO DE VENENOS: as regras (pedido de 23/12)
 * ===========================================================================
 * O Guia de Venenos (Dinho Reis, playtest compatível com a 1.55) ensina a
 * criar um veneno em poucos passos — e este arquivo os traduz, sem Foundry
 * (os testes o usam direto):
 *
 *   1. a CONTAMINAÇÃO — contato, ferimento, ingestão ou inalação — decide o
 *      preço base, o dano causado, quanto custa cada ponto a mais de dano e
 *      de dificuldade, e a dificuldade base de manuseio (Preço e Desafio dos
 *      Venenos);
 *   2. o DANO CAUSADO é sempre de veneno; dá para aumentá-lo, pelo preço da
 *      tabela;
 *   3. a DIFICULDADE DO EFEITO (a de anulação) é sempre 10, e também sobe
 *      pelo preço da tabela;
 *   4. o MANUSEIO é a dificuldade base do tipo, +1 a cada 300 Vo do preço
 *      final;
 *   5. o EFEITO SECUNDÁRIO: o que acontece ao sofrer o dano e a cada falha no
 *      Vigor do fim do turno (a 1ª, a 2ª, a 3ª) — como os venenos da Lista
 *      de Venenos do guia: a aranha deixa lento, depois imobilizado, depois
 *      paralisado. Os efeitos ficam até o veneno ser anulado.
 *
 * Como o veneno age (as escolhas da mesa, 23/12): quem é contaminado rola
 * VIGOR contra a dificuldade do efeito; passou, nada acontece; falhou, sofre
 * o dano de veneno e o efeito começa. No fim de cada turno, Vigor de novo:
 * um sucesso anula o veneno, cada falha o faz avançar. Na arma, cada dose
 * vale um acerto (até 3 doses, por uma cena); aplicar cada dose pede
 * Agilidade contra o manuseio, e a falha perde a dose — no veneno de
 * contato, quem o manuseia ainda rola Vigor contra ele. O de contato e o de
 * inalação podem ser arremessados (o frasco no alvo; a nuvem onde ele
 * quebra); o de ingestão vai na comida; o de ferimento, na arma ou na ferida.
 *
 * O veneno vira um EQUIPAMENTO (categoria "Veneno") com as doses, o preço,
 * a ficha no formato da Lista de Venenos e as ações. Quem age na mesa — a
 * arma envenenada, o Vigor, as falhas — é venenos-mesa.mjs.
 */

import { novaAcao, novoApplies } from "./spellforge.mjs";
import { classificarItem } from "./classes.mjs";
import { ROTULO_DO_DANO } from "./armadilhas-dados.mjs";

const MODULE_ID = "ligeia-livro-do-jogador";

/* ------------------------------------------------------------------ */
/*  As tabelas do guia                                                 */
/* ------------------------------------------------------------------ */

/**
 * Preço e Desafio dos Venenos, por contaminação: o preço base (Vo), o dano
 * causado e quanto custa cada +1 de dano e de dificuldade do efeito, e a
 * dificuldade base de manuseio. `arma`: em que arma ele vale ("todas" — o de
 * contato, em quaisquer armas ou munições; "corte-perfuracao" — o de
 * ferimento, só em armas de corte ou perfuração); `uso`: como se usa direto.
 * (A tabela do guia chama a ingestão de "Digestão".)
 */
export const CONTAMINACOES = Object.freeze({
  contato: {
    nome: "Contato", preco: 300, dano: 1, passoDano: 500, passoDificuldade: 400, manuseio: 12,
    arma: "todas", uso: "frasco",
    texto: "O mais perigoso de manusear: um mero contato com a pele já exige Vigor. Vai em quaisquer armas ou munições, ou num frasco arremessado.",
  },
  ferimento: {
    nome: "Ferimento", preco: 200, dano: 1, passoDano: 500, passoDificuldade: 400, manuseio: 10,
    arma: "corte-perfuracao", uso: "ferida",
    texto: "Dos mais seguros de manusear, e os mais caros. Age quando chega a uma ferida: numa arma de corte ou perfuração, ou direto na ferida.",
  },
  ingestao: {
    nome: "Ingestão", preco: 50, dano: 3, passoDano: 200, passoDificuldade: 200, manuseio: 8,
    arma: null, uso: "comida",
    texto: "O mais seguro de manusear. Vai na comida ou na bebida de quem o ingerir.",
  },
  inalacao: {
    nome: "Inalação", preco: 100, dano: 2, passoDano: 400, passoDificuldade: 300, manuseio: 11,
    arma: null, uso: "nuvem",
    texto: "O segundo mais perigoso de manusear. O frasco arremessado quebra e vira uma nuvem: quem estiver nela o inala.",
  },
});

/** A dificuldade do efeito (a de anulação) antes do que se paga a mais. */
export const DIFICULDADE_BASE = 10;
/** +1 na dificuldade de manuseio a cada tantos Vo do preço final. */
export const MANUSEIO_A_CADA = 300;
/** Quantas doses cabem numa arma. */
export const DOSES_NA_ARMA = 3;
/** Quanto cada nova dose num envenenado soma na dificuldade (a aranha: "+2 a cada nova picada ou dose"). */
export const ACUMULO_POR_DOSE = 2;
/** O frasco arremessado: o alcance (m, como as bombas) e o raio da nuvem da inalação (m). */
export const ALCANCE_DO_FRASCO = 10;
export const RAIO_DA_NUVEM = 1.5;
/** Limites da janela. */
export const PASSOS_MAX = 30;
export const DOSES_MAX = 99;
export const FALHAS = 3;

/**
 * As condições que um veneno pode causar (as do sistema que fazem sentido
 * num veneno), na ordem da janela.
 */
export const CONDICOES_DO_VENENO = Object.freeze([
  ["abalado", "Abalado"], ["atordoado", "Atordoado"], ["caido", "Caído"], ["cego", "Cego"],
  ["dominado", "Dominado"], ["enfeiticado", "Enfeitiçado"], ["enfraquecido", "Enfraquecido"], ["exausto", "Exausto"],
  ["imobilizado", "Imobilizado"], ["inconsciente", "Inconsciente"], ["indefeso", "Indefeso"], ["lento", "Lento"],
  ["paralisado", "Paralisado"], ["pasmo", "Pasmo"], ["surdo", "Surdo"],
]);
export const CONDICAO_DO_VENENO = Object.freeze(Object.fromEntries(CONDICOES_DO_VENENO));
/** Os tipos do dano contínuo. */
export const TIPOS_DE_CONTINUO = Object.freeze(Object.keys(ROTULO_DO_DANO));

const inteiro = (v, padrao) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? n : padrao; };
const entre = (v, min, max, padrao = min) => Math.min(max, Math.max(min, inteiro(v, padrao)));
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const lista = (xs) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} e ${xs.at(-1)}`);
const vo = (n) => `${Number(n).toLocaleString("pt-BR")} Vo`;
const semAcento = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** A chave de um veneno: o mesmo nome é o mesmo veneno (as doses se somam no envenenado). */
export const chaveDoVeneno = (nome) => semAcento(nome).replace(/\s+/g, " ");

/* ------------------------------------------------------------------ */
/*  O estado da janela                                                 */
/* ------------------------------------------------------------------ */

/**
 * Um efeito do veneno:
 *   { tipo: "condicao", id }     — uma condição do sistema
 *   { tipo: "continuo", dano }   — dano contínuo (1 por turno) do tipo
 *   { tipo: "texto", texto }     — o que não tem mecânica (fica no texto)
 */
export function estadoInicial(extra = {}) {
  return {
    nome: "", descricao: "", contaminacao: "ferimento",
    danoExtra: 0, dificuldadeExtra: 0,
    // Ao sofrer o dano (de imediato) e na 1ª, 2ª e 3ª falha no Vigor do fim do turno.
    imediato: [], falhas: [[], [], []],
    acumula: false,
    // Depois da última falha, o Vigor não anula mais: só `cura` (a aranha: "uma magia composta por Restaurar").
    trava: false, cura: "",
    doses: 1, pagar: true,
    ...extra,
  };
}

/** Acerta um efeito (ou null, se não for um efeito que exista). */
export function acertarEfeito(e) {
  if (!e || typeof e !== "object") return null;
  if (e.tipo === "condicao") return CONDICAO_DO_VENENO[e.id] ? { tipo: "condicao", id: e.id } : null;
  if (e.tipo === "continuo") return { tipo: "continuo", dano: ROTULO_DO_DANO[e.dano] ? e.dano : "veneno" };
  if (e.tipo === "texto") return { tipo: "texto", texto: String(e.texto ?? "") };
  return null;
}

/** Acerta o estado depois de uma troca: o que não existe sai; os números ficam nos limites. */
export function acertarEstado(estado) {
  const s = { ...estadoInicial(), ...(estado ?? {}) };
  s.nome = String(s.nome ?? "");
  s.descricao = String(s.descricao ?? "");
  s.contaminacao = CONTAMINACOES[s.contaminacao] ? s.contaminacao : "ferimento";
  s.danoExtra = entre(s.danoExtra, 0, PASSOS_MAX, 0);
  s.dificuldadeExtra = entre(s.dificuldadeExtra, 0, PASSOS_MAX, 0);
  s.imediato = (Array.isArray(s.imediato) ? s.imediato : []).map(acertarEfeito).filter(Boolean);
  const falhas = Array.isArray(s.falhas) ? s.falhas : [];
  s.falhas = Array.from({ length: FALHAS }, (_, i) => (Array.isArray(falhas[i]) ? falhas[i] : []).map(acertarEfeito).filter(Boolean));
  s.acumula = !!s.acumula;
  s.trava = !!s.trava;
  s.cura = String(s.cura ?? "");
  s.doses = entre(s.doses, 1, DOSES_MAX, 1);
  s.pagar = !!s.pagar;
  return s;
}

/* ------------------------------------------------------------------ */
/*  As contas                                                          */
/* ------------------------------------------------------------------ */

export function danoDoVeneno(estado) {
  const s = acertarEstado(estado);
  return CONTAMINACOES[s.contaminacao].dano + s.danoExtra;
}
export const dificuldadeDoVeneno = (s) => DIFICULDADE_BASE + acertarEstado(s).dificuldadeExtra;

/** O preço final de uma dose (Vo): o base, mais cada ponto de dano e de dificuldade a mais. */
export function precoDoVeneno(estado) {
  const s = acertarEstado(estado);
  const c = CONTAMINACOES[s.contaminacao];
  return c.preco + s.danoExtra * c.passoDano + s.dificuldadeExtra * c.passoDificuldade;
}

/** A dificuldade de manuseio: a base do tipo, +1 a cada 300 Vo do preço final. */
export function manuseioDoVeneno(estado) {
  const s = acertarEstado(estado);
  return CONTAMINACOES[s.contaminacao].manuseio + Math.floor(precoDoVeneno(s) / MANUSEIO_A_CADA);
}

/** As falhas que fazem alguma coisa (as vazias do fim não contam). */
export function falhasUsadas(falhas) {
  const out = (falhas ?? []).map((f) => (Array.isArray(f) ? f : []));
  while (out.length && !out.at(-1).length) out.pop();
  return out;
}

/** O que impede salvar (vazio = pode salvar). */
export function problemasDoVeneno(estado) {
  const s = acertarEstado(estado);
  const out = [];
  if (!s.nome.trim()) out.push("Dê um nome ao veneno.");
  const todos = [...s.imediato, ...s.falhas.flat()];
  if (todos.some((e) => e.tipo === "texto" && !e.texto.trim())) out.push("Escreva o efeito que ficou em branco (ou tire-o).");
  if (s.trava && !falhasUsadas(s.falhas).length) out.push("Para o efeito só sair de outro jeito depois da última falha, ponha o que acontece em alguma falha.");
  if (s.trava && !s.cura.trim()) out.push("Diga o que tira o efeito depois da última falha (ex.: uma magia composta por Restaurar).");
  return out;
}

/* ------------------------------------------------------------------ */
/*  Em palavras                                                        */
/* ------------------------------------------------------------------ */

/** O dano contínuo em palavras: "de ácido", "psíquico" (como no guia: "dano contínuo psíquico"). */
export const CONTINUO_EM_PALAVRAS = Object.freeze({
  acido: "de ácido", concussao: "de concussão", corte: "de corte", energia: "de energia", fogo: "de fogo", frio: "de frio",
  necrotico: "necrótico", perfuracao: "de perfuração", psiquico: "psíquico", radiante: "radiante", raio: "de raio",
  sonico: "sônico", veneno: "de veneno",
});

/** "fica lento", "sofre dano contínuo de ácido", ou o texto. */
export function efeitoEmPalavras(e) {
  if (!e) return "";
  if (e.tipo === "condicao") return `fica ${(CONDICAO_DO_VENENO[e.id] ?? e.id).toLowerCase()}`;
  if (e.tipo === "continuo") return `sofre dano contínuo ${CONTINUO_EM_PALAVRAS[e.dano] ?? `de ${e.dano}`}`;
  return String(e.texto ?? "").trim();
}

/** O nome curto de um efeito (para o rótulo na ficha do envenenado). */
export function nomeDoEfeito(e) {
  if (!e) return "";
  if (e.tipo === "condicao") return CONDICAO_DO_VENENO[e.id] ?? e.id;
  if (e.tipo === "continuo") return `Dano contínuo ${CONTINUO_EM_PALAVRAS[e.dano] ?? `de ${e.dano}`}`;
  return String(e.texto ?? "").trim();
}

const ORDINAL = ["1ª", "2ª", "3ª", "4ª", "5ª"];

/** O efeito secundário em prosa, como nos venenos da Lista de Venenos. */
export function textoDoEfeito(estado) {
  const s = acertarEstado(estado);
  const cd = dificuldadeDoVeneno(s);
  const frases = [];
  const imediato = s.imediato.map(efeitoEmPalavras).filter(Boolean);
  frases.push(`Quem é contaminado rola Vigor contra ${cd}: passando, nada sofre; falhando, sofre o dano do veneno`
    + (imediato.length ? ` e, de imediato, ${lista(imediato)}.` : "."));
  const falhas = falhasUsadas(s.falhas);
  let depois = `Depois, rola Vigor contra ${cd} no fim de cada turno: um sucesso anula o veneno`;
  if (falhas.length) {
    const etapas = falhas.map((f, i) => {
      const o = f.map(efeitoEmPalavras).filter(Boolean);
      return `na ${ORDINAL[i]} falha, ${o.length ? lista(o) : "nada muda ainda"}`;
    });
    depois += `; ${etapas.join("; ")}`;
    if (s.trava && s.cura.trim()) depois += ` — e, a partir daí, o efeito só sai com ${s.cura.trim().replace(/\.$/, "")}`;
  } else {
    depois += "; uma falha o mantém agindo";
  }
  frases.push(`${depois}.`);
  if (s.acumula) frases.push(`Cada nova dose em quem já está envenenado soma ${ACUMULO_POR_DOSE} na dificuldade.`);
  frases.push("Os efeitos ficam até o veneno ser anulado.");
  return frases.join(" ");
}

/** Como se usa este veneno, em palavras. */
export function usoEmPalavras(estado) {
  const s = acertarEstado(estado);
  const c = CONTAMINACOES[s.contaminacao];
  const partes = [];
  if (c.arma === "todas") partes.push("aplicado em quaisquer armas (Agilidade contra o manuseio, por dose; até 3 doses, por uma cena; cada acerto gasta uma)");
  if (c.arma === "corte-perfuracao") partes.push("aplicado em armas de corte ou perfuração (Agilidade contra o manuseio, por dose; até 3 doses, por uma cena; cada acerto gasta uma)");
  if (c.uso === "frasco") partes.push(`arremessado num frasco (até ${ALCANCE_DO_FRASCO}m; contra a Esquiva)`);
  if (c.uso === "nuvem") partes.push(`arremessado num frasco que vira uma nuvem de ${String(RAIO_DA_NUVEM).replace(".", ",")}m de raio onde quebra (até ${ALCANCE_DO_FRASCO}m)`);
  if (c.uso === "comida") partes.push("na comida ou na bebida de quem o ingerir");
  if (c.uso === "ferida") partes.push("direto na ferida de uma criatura, ao alcance do toque");
  return `${partes.map((p, i) => (i ? p : p[0].toUpperCase() + p.slice(1))).join("; ou ")}.`;
}

/** O resumo das notas do equipamento. */
export function resumoDoVeneno(estado) {
  const s = acertarEstado(estado);
  return `Veneno de ${CONTAMINACOES[s.contaminacao].nome.toLowerCase()} · Dano ${danoDoVeneno(s)} · Efeito (Dificuldade ${dificuldadeDoVeneno(s)}) · Manuseio ${manuseioDoVeneno(s)}`;
}

/**
 * A FICHA do veneno, no formato da Lista de Venenos do guia: o nome e o
 * preço; a contaminação e a descrição; o dano; o efeito (com a dificuldade);
 * o manuseio — e como se usa.
 */
export function fichaDoVeneno(estado) {
  const s = acertarEstado(estado);
  const c = CONTAMINACOES[s.contaminacao];
  const dano = danoDoVeneno(s);
  const p = (x) => `<p>${x}</p>`;
  const partes = [
    p(`<strong>${esc(s.nome.trim() || "Veneno")}</strong> — ${vo(precoDoVeneno(s))}`),
    p(`<strong>${c.nome}</strong>`),
    s.descricao.trim() ? p(`<em>${esc(s.descricao.trim())}</em>`) : "",
    "<h3>Dano</h3>",
    p(`${dano} ${dano === 1 ? "Ponto" : "Pontos"} de Dano de Veneno.`),
    `<h3>Efeito (Dificuldade ${dificuldadeDoVeneno(s)}${s.acumula ? ` +${ACUMULO_POR_DOSE} a cada nova dose` : ""})</h3>`,
    p(esc(textoDoEfeito(s))),
    "<h3>Manuseio</h3>",
    p(`Dificuldade ${manuseioDoVeneno(s)}`),
    "<h3>Uso</h3>",
    p(esc(usoEmPalavras(s))),
  ];
  return partes.filter(Boolean).join("\n");
}

/* ------------------------------------------------------------------ */
/*  A receita que viaja (a marca nas ações, a arma, o envenenado)      */
/* ------------------------------------------------------------------ */

/**
 * O que a mesa precisa saber do veneno para fazê-lo agir: o nome (e a chave
 * que junta as doses), a contaminação, o dano, a dificuldade, o efeito de
 * imediato e o de cada falha, o acúmulo e a trava.
 */
export function receitaDoVeneno(estado) {
  const s = acertarEstado(estado);
  const r = {
    id: chaveDoVeneno(s.nome.trim() || "veneno"), nome: s.nome.trim() || "Veneno", contaminacao: s.contaminacao,
    dano: danoDoVeneno(s), cd: dificuldadeDoVeneno(s),
    imediato: s.imediato.filter((e) => e.tipo !== "texto" || e.texto.trim()),
    falhas: falhasUsadas(s.falhas).map((f) => f.filter((e) => e.tipo !== "texto" || e.texto.trim())),
  };
  if (s.acumula) r.acumula = true;
  if (s.trava && r.falhas.length && s.cura.trim()) { r.trava = true; r.cura = s.cura.trim(); }
  return r;
}

/** A receita lida de volta (do item, da marca, da arma), acertada. */
export function lerReceita(r) {
  if (!r || typeof r !== "object" || !CONTAMINACOES[r.contaminacao]) return null;
  const out = {
    id: String(r.id || chaveDoVeneno(r.nome || "veneno")), nome: String(r.nome || "Veneno"), contaminacao: r.contaminacao,
    dano: Math.max(0, inteiro(r.dano, CONTAMINACOES[r.contaminacao].dano)),
    cd: Math.max(1, inteiro(r.cd, DIFICULDADE_BASE)),
    imediato: (r.imediato ?? []).map(acertarEfeito).filter(Boolean),
    falhas: (r.falhas ?? []).slice(0, 5).map((f) => (Array.isArray(f) ? f : []).map(acertarEfeito).filter(Boolean)),
  };
  if (r.acumula) out.acumula = true;
  if (r.trava && r.cura) { out.trava = true; out.cura = String(r.cura); }
  return out;
}

/* ------------------------------------------------------------------ */
/*  A marca: o efeito que avisa a mesa que o veneno chegou             */
/* ------------------------------------------------------------------ */

/**
 * O sistema aplica os efeitos de uma ação só em quem ela ACERTA. Uma ação
 * que leva veneno (o golpe da arma envenenada, o frasco, a comida) carrega
 * uma MARCA — um efeito "+1 nas rolagens do item ☠veneno|..." que nenhum item
 * tem, inofensivo — e, quando ela cai num alvo, a mesa (o Mestre) a tira e
 * faz o veneno agir nele (venenos-mesa.mjs). O alvo do efeito guarda de onde
 * veio o veneno — a arma (pela dose dela) ou a própria receita.
 */
export const PREFIXO_DA_MARCA = "item:☠veneno|";

/** O alvo da marca: `item:☠veneno|<origem>|<instância>[|<receita>]`. */
export function codigoDaMarca(origem, instancia = "", receita = null) {
  return `${PREFIXO_DA_MARCA}${origem}|${instancia ?? ""}${receita ? `|${encodeURIComponent(JSON.stringify(receita))}` : ""}`;
}

/** Lê o alvo de uma marca: { origem, instancia, receita } (ou null). */
export function lerMarca(alvo) {
  const t = String(alvo ?? "");
  if (!t.startsWith(PREFIXO_DA_MARCA)) return null;
  const [origem, instancia = "", ...resto] = t.slice(PREFIXO_DA_MARCA.length).split("|");
  let receita = null;
  if (resto.length) {
    try { receita = lerReceita(JSON.parse(decodeURIComponent(resto.join("|")))); } catch (e) { receita = null; }
  }
  return origem ? { origem, instancia, receita } : null;
}

/** É uma marca de veneno (o efeito aplicável de uma ação)? */
export const ehMarcaDeVeneno = (ap) => String(ap?.fxTarget ?? "").startsWith(PREFIXO_DA_MARCA);

/** O rótulo da marca: "☠ Veneno: <nome>" (é por ele que a imunidade a "veneno" a recusa). */
export const rotuloDaMarca = (nome) => `☠ Veneno: ${nome}`;

/**
 * A marca, como efeito aplicável de uma ação. Dura um turno, por via das
 * dúvidas: a mesa a tira assim que a vê.
 */
export function marcaDoVeneno(receita, origem, instancia = "", { comReceita = true } = {}) {
  return novoApplies(rotuloDaMarca(receita?.nome ?? "Veneno"), {
    fxType: "bonus", fxTarget: codigoDaMarca(origem, instancia, comReceita ? receita : null), fxValue: "1",
    durationMode: "turns", durationRounds: "1",
    fxPolarity: "negative", fxNature: "natural",
  });
}

/* ------------------------------------------------------------------ */
/*  As ações do equipamento                                            */
/* ------------------------------------------------------------------ */

/** O começo do rótulo da ação de aplicar na arma (venenos-mesa.mjs a reconhece por ele). */
export const ROTULO_APLICAR = "Aplicar na arma";
export const ehAcaoDeAplicar = (acao) => String(acao?.label ?? "").startsWith(ROTULO_APLICAR);
/** Os rótulos do uso direto (terminam em "(consumível)": o uso gasta uma dose, consumiveis.mjs). */
export const ROTULO_DO_USO = Object.freeze({
  frasco: "Arremessar o frasco — contato em quem ele acertar (consumível)",
  nuvem: `Arremessar o frasco — nuvem de ${String(RAIO_DA_NUVEM).replace(".", ",")}m onde ele quebrar (consumível)`,
  comida: "Na comida ou na bebida — em quem a ingerir (consumível)",
  ferida: "Na ferida — numa criatura ferida, ao alcance do toque (consumível)",
});

/**
 * As ações do veneno: aplicar na arma (contato e ferimento) e o uso direto
 * de cada contaminação — o frasco, a nuvem, a comida, a ferida —, cada uma
 * com a marca que faz o veneno agir em quem ela alcançar.
 */
export function acoesDoVeneno(estado) {
  const s = acertarEstado(estado);
  const c = CONTAMINACOES[s.contaminacao];
  const r = receitaDoVeneno(s);
  const acoes = [];
  if (c.arma) {
    const onde = c.arma === "todas" ? "qualquer arma" : "arma de corte ou perfuração";
    acoes.push(novaAcao(`${ROTULO_APLICAR} (${onde}; Agilidade contra ${manuseioDoVeneno(s)} por dose; até ${DOSES_NA_ARMA} doses; dura a cena)`, {
      canRoll: false, targetMode: "none", includeSelf: false, defenseAttr: "", actionCost: "none",
    }));
  }
  const marca = (origem) => [marcaDoVeneno(r, origem)];
  if (c.uso === "frasco") {
    acoes.push(novaAcao(ROTULO_DO_USO.frasco, {
      canRoll: true, rollAttr: "agilidade", defenseAttr: "esquiva", targetMode: "target", includeSelf: false,
      range: String(ALCANCE_DO_FRASCO), actionCost: "standard", appliesEffects: marca("frasco"),
    }));
  } else if (c.uso === "nuvem") {
    acoes.push(novaAcao(ROTULO_DO_USO.nuvem, {
      canRoll: false, targetMode: "area", includeSelf: false, areaFilter: "all", defenseAttr: "",
      range: String(ALCANCE_DO_FRASCO), area: String(RAIO_DA_NUVEM), actionCost: "standard", appliesEffects: marca("nuvem"),
    }));
  } else if (c.uso === "comida") {
    acoes.push(novaAcao(ROTULO_DO_USO.comida, {
      canRoll: false, targetMode: "target", includeSelf: false, defenseAttr: "", actionCost: "none", appliesEffects: marca("comida"),
    }));
  } else if (c.uso === "ferida") {
    acoes.push(novaAcao(ROTULO_DO_USO.ferida, {
      canRoll: false, targetMode: "target", includeSelf: false, defenseAttr: "", isMelee: true,
      actionCost: "standard", appliesEffects: marca("ferida"),
    }));
  }
  return acoes;
}

/**
 * O EQUIPAMENTO do veneno (dados para criar na ficha): categoria "Veneno",
 * as doses na quantidade, o preço de uma dose em moedas de ouro, a ficha na
 * descrição, as ações — e a receita, para a janela e a mesa.
 */
export function itemDoVeneno(estado) {
  const s = acertarEstado(estado);
  const dados = {
    name: s.nome.trim() || "Veneno",
    type: "equipamento",
    img: "icons/svg/poison.svg",
    system: {
      category: "Veneno",
      tags: [],
      qty: s.doses,
      weight: 0,
      cost: { platina: 0, ouro: precoDoVeneno(s), prata: 0, cobre: 0 },
      price: "",
      notes: resumoDoVeneno(s),
      description: fichaDoVeneno(s),
      actions: acoesDoVeneno(s),
    },
    // `consumivel`: o uso direto gasta uma dose (consumiveis.mjs).
    flags: { [MODULE_ID]: { veneno: { ...s, receita: receitaDoVeneno(s), versao: 1 }, consumivel: true } },
  };
  classificarItem(dados.system, "natural");
  return dados;
}

/** A receita guardada num equipamento de veneno (ou null). */
export function receitaDoItem(item) {
  const v = item?.flags?.[MODULE_ID]?.veneno;
  if (!v) return null;
  return lerReceita(v.receita ?? receitaDoVeneno(v));
}

/** A dificuldade de manuseio de um equipamento de veneno (ou null). */
export function manuseioDoItem(item) {
  const v = item?.flags?.[MODULE_ID]?.veneno;
  return v ? manuseioDoVeneno(v) : null;
}

/* ------------------------------------------------------------------ */
/*  As armas que aceitam o veneno                                      */
/* ------------------------------------------------------------------ */

/** Uma ação de ataque de arma (o golpe que rola contra a defesa; as versões ✦ do Encantamento também)? */
export function ehAtaqueDeArma(a) {
  if (!a || a.canRoll !== true) return false;
  return a.isWeapon === true || /(^|\s)Ataque\b/.test(String(a.label ?? ""));
}

/**
 * Os índices das ações de um item onde o veneno vale: os ataques de arma — e,
 * no de ferimento, só os de corte ou perfuração.
 */
export function ataquesQueAceitam(acoes, contaminacao) {
  const c = CONTAMINACOES[contaminacao];
  if (!c?.arma) return [];
  const out = [];
  (acoes ?? []).forEach((a, i) => {
    if (!ehAtaqueDeArma(a)) return;
    if (c.arma === "corte-perfuracao" && !["corte", "perfuracao"].includes(String(a.damageType ?? ""))) return;
    out.push(i);
  });
  return out;
}
