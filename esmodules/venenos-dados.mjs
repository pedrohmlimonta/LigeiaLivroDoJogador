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
 *   4. o MANUSEIO é a dificuldade base do tipo, +1 a cada 500 Vo do preço
 *      final (pedido de 24/12, 00:04: era a cada 300);
 *   5. o EFEITO SECUNDÁRIO: o que acontece de imediato e a cada falha no
 *      Vigor (a 1ª, a 2ª, a 3ª) — como os venenos da Lista de Venenos do
 *      guia: a aranha deixa lento, depois imobilizado, depois paralisado. Os
 *      efeitos ficam até o veneno ser anulado. Cada um CUSTA (pedido de
 *      24/12, 00:04): pelo quão forte é (PRECO_DA_CONDICAO, o dano contínuo,
 *      a força do que fica no texto) e pelo momento em que entra — quanto
 *      mais cedo, mais caro (MULTIPLICADOR_DA_ATIVACAO).
 *
 * O VENENO É UM EFEITO DO SISTEMA (sistema de 23/12, com o escalonamento):
 * a condição Dano Contínuo, o dano contínuo de veneno (o Dano do veneno, no
 * começo de cada turno), a resistência por rodada (Vigor contra a
 * dificuldade, logo depois do dano: passou, o veneno sai — e tudo o que ele
 * causou) e os DEGRAUS do escalonamento — o que entra JUNTO com ele (o
 * degrau 0, sistema de 23/12, 13:38: o que acontece de imediato) e o que
 * entra na 1ª, na 2ª e na 3ª falha. Um efeito só na ficha. O sistema marca
 * uma condição por efeito: a do veneno é o Dano Contínuo (a âncora no degrau
 * 0 a segura), e a de um degrau ("Lento") a mesa marca num efeito ao lado,
 * com o nome do veneno na frente ("☠ Veneno de Aranha · Lento"), que sai com
 * ele (venenos-mesa.mjs). Quem é contaminado ainda rola Vigor ao ser
 * atingido: passou, nada sofre (as escolhas da mesa, 23/12).
 *
 * NA ARMA (sistema de 23/12, 21:37 — o ENCANTAMENTO que faz as ações de
 * um item aplicarem um efeito): "Aplicar na arma" é uma ação do sistema em
 * você mesmo — Agilidade contra o manuseio (a CD fixa da ação); passou, o
 * sistema abre a caixa com os seus itens, você escolhe a arma (e em quais
 * ações dela) e o efeito do veneno vai para ela, num encantamento: os
 * ataques dela o aplicam em quem acertarem. Cada aplicação é uma dose; o
 * encantamento tem os USOS do sistema (uma dose, um uso; cada acerto gasta
 * um, e no zero ele acaba) e dura a cena (uma hora no relógio do mundo — o
 * sistema a conta —, ou o fim do combate). A falha perde a dose — e, no
 * veneno de contato, a ação encadeada na falha põe o veneno em quem o
 * manuseava. O que o sistema não faz, venenos-mesa.mjs faz: junta as doses
 * do mesmo veneno numa arma (até 3), deixa um veneno por arma e põe o
 * encantamento só nos ataques que o aceitam. O de contato e o de inalação
 * podem ser arremessados (o frasco no alvo; a nuvem onde ele quebra); o de
 * ingestão vai na comida; o de ferimento, na arma ou na ferida.
 *
 * O veneno vira um EQUIPAMENTO (categoria "Veneno") com as doses, o preço,
 * a ficha no formato da Lista de Venenos e as ações. Quem age na mesa — o
 * Vigor do acerto, o que vai ao lado, as doses na arma — é venenos-mesa.mjs.
 */

import { novaAcao, novoApplies } from "./spellforge.mjs";
import { classificarItem } from "./classes.mjs";
import { ROTULO_DO_DANO } from "./armadilhas-dados.mjs";
import { refAcao } from "./referencias.mjs";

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
/** +1 na dificuldade de manuseio a cada tantos Vo do preço final (pedido de 24/12, 00:04: era 300). */
export const MANUSEIO_A_CADA = 500;
/** Quantas doses cabem numa arma. */
export const DOSES_NA_ARMA = 3;
/**
 * O encantamento do veneno na arma (sistema de 23/12, 21:37): dura a cena —
 * uma hora no relógio do mundo, que o sistema conta (e o fim do combate, que
 * a mesa conta) —, e cada dose é um uso, gasto quando o ataque ACERTA.
 */
export const ENCANTAMENTO_NA_ARMA = Object.freeze({ durMode: "hour", durRounds: "1", spendOn: "hit", usos: 1 });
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
 * O que o SISTEMA ainda não faz e a janela mostra travado (pedido de 23/12,
 * 12:38): somar 2 na dificuldade a cada nova dose (a aranha) e, depois da
 * última falha, o Vigor deixar de anular ("só sai com..."). Quando o sistema
 * tiver as duas mecânicas, é ligar aqui.
 */
export const NO_SISTEMA = Object.freeze({ acumula: false, trava: false });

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

/* ---- O preço dos efeitos secundários (pedido de 24/12, 00:04) ---- */

/**
 * O PREÇO DE CADA EFEITO SECUNDÁRIO, em Vo, pelo quão forte ele é — o valor
 * da tabela é o do efeito quando ele entra na 3ª falha, a mais tardia (e a
 * menos provável: o envenenado tem de falhar no Vigor do acerto e em mais
 * três seguidos). Quanto mais cedo ele entra, mais caro
 * (MULTIPLICADOR_DA_ATIVACAO). As condições, pelo que fazem no sistema:
 */
export const PRECO_DA_CONDICAO = Object.freeze({
  surdo: 25,          // −1D na Conjuração e no que exige audição
  lento: 25,          // o Deslocamento pela metade
  abalado: 75,        // não se aproxima nem ataca quem o envenenou
  imobilizado: 75,    // não sai do lugar
  enfraquecido: 150,  // causa metade do dano
  exausto: 150,       // −1D em tudo, e Lento
  indefeso: 150,      // quem o ataca tem vantagem; sem Bloqueio, −3 na Esquiva
  pasmo: 150,         // uma ação por turno
  caido: 200,         // −1D em tudo, Lento e Indefeso
  cego: 300,          // não escolhe alvos, −1D no que exige visão, Indefeso
  enfeiticado: 300,   // trata quem o envenenou como amigo e o protege
  atordoado: 500,     // sem ações, sem ciência dos arredores, Indefeso
  paralisado: 500,    // sem ações, Indefeso
  dominado: 750,      // age como quem o dominou quer (e Pasmo)
  inconsciente: 750,  // sem ações nem reações, Indefeso
});
/** O dano contínuo de um tipo (1 por turno, além do dano do veneno), na 3ª falha. */
export const PRECO_DO_CONTINUO = 50;
/**
 * O que fica no texto (sem mecânica no sistema): quem cria diz a força dele,
 * e o preço vem dela — as mesmas faixas das condições.
 */
export const FORCAS = Object.freeze({
  leve: { nome: "Leve", preco: 25, exemplo: "como Lento ou Surdo" },
  moderado: { nome: "Moderado", preco: 75, exemplo: "como Abalado ou Imobilizado" },
  forte: { nome: "Forte", preco: 150, exemplo: "como Enfraquecido, Pasmo ou Indefeso" },
  muitoForte: { nome: "Muito forte", preco: 300, exemplo: "como Cego ou Enfeitiçado" },
  incapacitante: { nome: "Incapacitante", preco: 500, exemplo: "como Atordoado ou Paralisado" },
  extremo: { nome: "Extremo", preco: 750, exemplo: "como Dominado ou Inconsciente" },
});
export const FORCA_PADRAO = "moderado";
/**
 * QUANTO MAIS CEDO, MAIS CARO: o preço do efeito se multiplica pelo momento
 * em que ele entra — cada falha a menos dobra (3ª ×1, 2ª ×2, 1ª ×4), e o de
 * imediato, que vem junto com o próprio veneno sem esperar falha nenhuma,
 * vale 8 vezes. ("0", "1", "2": a 1ª, a 2ª e a 3ª falha.)
 */
export const MULTIPLICADOR_DA_ATIVACAO = Object.freeze({ imediato: 8, 0: 4, 1: 2, 2: 1 });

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
    // De imediato (ao ser envenenado) e na 1ª, 2ª e 3ª falha no Vigor do começo do turno.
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
  if (e.tipo === "texto") return { tipo: "texto", texto: String(e.texto ?? ""), forca: FORCAS[e.forca] ? e.forca : FORCA_PADRAO };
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
  // Travadas enquanto o sistema não as tiver (NO_SISTEMA).
  s.acumula = NO_SISTEMA.acumula && !!s.acumula;
  s.trava = NO_SISTEMA.trava && !!s.trava;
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

/** O preço de um efeito secundário (Vo) quando entra na 3ª falha — pelo quão forte ele é. */
export function precoDoEfeito(e) {
  const x = acertarEfeito(e);
  if (!x) return 0;
  if (x.tipo === "condicao") return PRECO_DA_CONDICAO[x.id] ?? FORCAS[FORCA_PADRAO].preco;
  if (x.tipo === "continuo") return PRECO_DO_CONTINUO;
  return FORCAS[x.forca]?.preco ?? FORCAS[FORCA_PADRAO].preco;
}

/** O preço de um efeito no momento em que ele entra ("imediato", ou a falha: "0", "1", "2"). */
export function precoDoEfeitoEm(e, momento) {
  return precoDoEfeito(e) * (MULTIPLICADOR_DA_ATIVACAO[momento] ?? 1);
}

/** O preço dos efeitos secundários de uma dose (Vo): cada um pela força e pelo momento. */
export function precoDosEfeitos(estado) {
  const s = acertarEstado(estado);
  return s.imediato.reduce((t, e) => t + precoDoEfeitoEm(e, "imediato"), 0)
    + s.falhas.reduce((t, f, i) => t + f.reduce((u, e) => u + precoDoEfeitoEm(e, String(i)), 0), 0);
}

/** O preço de uma dose sem os efeitos secundários (Vo): o base, mais cada ponto de dano e de dificuldade a mais. */
export function precoDaBase(estado) {
  const s = acertarEstado(estado);
  const c = CONTAMINACOES[s.contaminacao];
  return c.preco + s.danoExtra * c.passoDano + s.dificuldadeExtra * c.passoDificuldade;
}

/**
 * O preço final de uma dose (Vo): o base, cada ponto de dano e de dificuldade
 * a mais e os efeitos secundários (pela força e pelo momento em que entram).
 */
export function precoDoVeneno(estado) {
  return precoDaBase(estado) + precoDosEfeitos(estado);
}

/** A dificuldade de manuseio: a base do tipo, +1 a cada 500 Vo do preço final. */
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

/**
 * O efeito secundário em prosa, como nos venenos da Lista de Venenos — do
 * jeito que o sistema o faz agir: o dano contínuo de veneno e o Vigor no
 * começo de cada turno, com o que entra a cada falha.
 */
export function textoDoEfeito(estado) {
  const s = acertarEstado(estado);
  const cd = dificuldadeDoVeneno(s);
  const dano = danoDoVeneno(s);
  const frases = [];
  const imediato = s.imediato.map(efeitoEmPalavras).filter(Boolean);
  frases.push(`Quem é contaminado rola Vigor contra ${cd}: passando, nada sofre; falhando, fica envenenado`
    + (imediato.length ? ` e, de imediato, ${lista(imediato)}.` : "."));
  const falhas = falhasUsadas(s.falhas);
  let depois = `Envenenado, sofre ${dano} de dano de veneno no começo de cada turno (dano contínuo) e, logo depois, rola Vigor contra ${cd}: um sucesso anula o veneno e tudo o que ele causou`;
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
    p(`${dano} ${dano === 1 ? "Ponto" : "Pontos"} de Dano de Veneno, no começo de cada turno (dano contínuo).`),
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
/*  A receita que viaja (a ação, a arma, a migração)                   */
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
/*  O efeito do sistema: o veneno no alvo                              */
/* ------------------------------------------------------------------ */

/**
 * O rótulo do veneno na ficha de quem ele pegou: "☠ Veneno de Aranha" — e,
 * se o nome não diz "veneno", "☠ Veneno: Lótus Negra" (é pelo nome que a
 * imunidade a efeitos de veneno o recusa, como a da Marca da Mácula). Até a
 * 0.39 o da arma levava o nome dela ("☠ Veneno de Aranha (Adaga)": era por
 * ele que a mesa sabia de qual arma saía a dose); desde a 0.40 o veneno mora
 * no encantamento da arma, e as doses são os usos dele.
 */
export function rotuloDoVeneno(nome, arma = "") {
  const n = String(nome ?? "").trim() || "Veneno";
  const base = semAcento(n).includes("veneno") ? `☠ ${n}` : `☠ Veneno: ${n}`;
  const a = String(arma ?? "").trim();
  return a ? `${base} (${a})` : base;
}

/**
 * A condição que o veneno causa (de imediato ou numa falha) é marcada na
 * ficha num efeito AO LADO do veneno, com o nome dele na frente: "☠ Veneno de
 * Aranha · Lento" (o sistema marca UMA condição por efeito, e a do veneno é
 * o Dano Contínuo). Sai junto com ele.
 */
export const SEPARADOR = " · ";
export const ehRotuloDeVeneno = (label) => String(label ?? "").startsWith("☠ ");
/** O efeito principal do veneno numa ficha (o dano contínuo de veneno com a resistência)? */
export const ehVenenoNoAlvo = (ae) => ehRotuloDeVeneno(ae?.label) && !String(ae?.label).includes(SEPARADOR)
  && ae?.tickDamage?.type === "veneno";
/** Um efeito que acompanha um veneno ("☠ … · …")? */
export const ehAcompanhante = (ae) => ehRotuloDeVeneno(ae?.label) && String(ae?.label).includes(SEPARADOR);
/** O rótulo do veneno que um acompanhante segue. */
export const principalDe = (label) => String(label ?? "").split(SEPARADOR)[0];

/** Um efeito comum (o formato dos degraus do escalonamento, que são efeitos de item). */
function efeitoComum(type, target, label, extra = {}) {
  return { type, target, value: "0", label, enabled: true, level: "all", damageType: "", rerollAll: false,
    vulnPercent: false, enchant: false, polarity: "negative", nature: "natural", fromEscalation: "", ...extra };
}

/**
 * Um degrau do escalonamento: o efeito que entra na `falha`ª falha — ou, no
 * degrau 0, junto com o veneno (o que acontece de imediato; sistema de 23/12,
 * 13:38). A condição é a do sistema; o dano contínuo de outro tipo e o texto
 * vão como "informação" — o dano contínuo leva o tipo, e a mesa põe ao lado o
 * efeito que fere (os degraus do sistema não têm dano por turno).
 */
export function degrauDoVeneno(e, falha) {
  const extra = { failure: String(falha) };
  if (e?.tipo === "condicao") return efeitoComum("condition", e.id, CONDICAO_DO_VENENO[e.id] ?? e.id, extra);
  if (e?.tipo === "continuo") return efeitoComum("info", "all", `${nomeDoEfeito(e)} (1 por turno)`, { ...extra, damageType: e.dano });
  return efeitoComum("info", "all", String(e?.texto ?? "").trim(), extra);
}

/**
 * A ÂNCORA: o Dano Contínuo como o primeiro degrau 0. O sistema marca, de
 * cada efeito, a PRIMEIRA condição da lista dele — sem a âncora, a condição
 * de um degrau ("Lento" de imediato, "Paralisado" na 3ª falha) tomaria o
 * lugar do Dano Contínuo. Com ela, a condição do veneno fica, e a mesa marca
 * as dos degraus ao lado (venenos-mesa.mjs).
 */
export const ROTULO_DA_ANCORA = "Dano Contínuo";
export const ancoraDoVeneno = () => efeitoComum("condition", "dano_continuo", ROTULO_DA_ANCORA, { failure: "0" });
export const ehAncora = (d) => d?.type === "condition" && d?.target === "dano_continuo" && (parseInt(d?.failure, 10) || 0) === 0;

/**
 * Os degraus do veneno: a âncora (havendo condição em algum degrau), o que
 * entra de imediato (degrau 0) e o que entra em cada falha (a 1ª, a 2ª, a
 * 3ª). `imediato: false` deixa de fora o de imediato (o envenenado da 0.34,
 * que já o tem ao lado).
 */
export function degrausDoVeneno(receita, { imediato = true } = {}) {
  const ja = imediato ? (receita?.imediato ?? []).map((e) => degrauDoVeneno(e, 0)) : [];
  const depois = (receita?.falhas ?? []).flatMap((f, i) => (Array.isArray(f) ? f : []).map((e) => degrauDoVeneno(e, i + 1)));
  const todos = [...ja, ...depois];
  return todos.some((d) => d.type === "condition") ? [ancoraDoVeneno(), ...todos] : todos;
}

/**
 * O EFEITO DO VENENO, como efeito aplicável de uma ação (o golpe da arma
 * envenenada, o frasco, a nuvem, a comida, a ferida): a condição Dano
 * Contínuo; o dano contínuo de veneno — o Dano do veneno no começo de cada
 * turno; a resistência por rodada — Vigor contra a dificuldade, logo depois
 * do dano (passou, ele sai, com tudo o que causou); e os degraus — o que
 * entra junto com ele (o degrau 0) e a cada falha. Permanente: só sai
 * anulado. Um efeito só: o que acontece de imediato vai dentro dele.
 */
export function efeitoDoVeneno(receita, { rotulo = null, visual = null } = {}) {
  const r = lerReceita(receita) ?? receita;
  return novoApplies(rotulo ?? rotuloDoVeneno(r?.nome), {
    fxType: "condition", fxTarget: "dano_continuo", fxValue: "0",
    durationMode: "permanent", durationRounds: "1",
    resist: true, resistAttr: "vigor", resistVsCast: false, resistDc: String(r?.cd ?? DIFICULDADE_BASE), resistReroll: false,
    tickAmount: String(r?.dano ?? 1), tickType: "veneno", tickResource: "hp",
    escalation: degrausDoVeneno(r),
    fxPolarity: "negative", fxNature: "natural",
    ...(visual ? { fxAaConfig: visual.fxAaConfig, fxAaName: visual.fxAaName } : {}),
  });
}

/** O veneno como efeitos aplicáveis de uma ação: um só, com o de imediato no degrau 0. */
export function efeitosDoVeneno(receita, { rotulo = null, visual = null } = {}) {
  const r = lerReceita(receita) ?? receita;
  return [efeitoDoVeneno(r, { rotulo: rotulo ?? rotuloDoVeneno(r?.nome), visual })];
}

/**
 * O efeito do veneno que vai para a ARMA (a ação "Aplicar na arma"): o mesmo
 * efeito, com as duas caixas do encantamento do sistema — "Encantar um item
 * do alvo" e "Aplicar pelas ações do item encantado" (no mesmo efeito: ele
 * encanta e é o que os ataques passam a aplicar) —, a duração do
 * encantamento (a cena) e os usos (uma dose, gasta ao acertar).
 */
export function efeitoDoVenenoNaArma(receita, opcoes = {}) {
  return {
    ...efeitoDoVeneno(receita, opcoes),
    fxEnchant: true, fxViaEnchant: true, fxEnchantCount: "1",
    fxEnchantDurMode: ENCANTAMENTO_NA_ARMA.durMode, fxEnchantDurRounds: ENCANTAMENTO_NA_ARMA.durRounds,
    fxEnchantUses: String(ENCANTAMENTO_NA_ARMA.usos), fxEnchantSpendOn: ENCANTAMENTO_NA_ARMA.spendOn,
  };
}

/** Um encantamento (da ficha de um item) que leva o veneno da Criação de Venenos? */
export const ehEncantamentoDeVeneno = (ench) => (ench?.appliesEffects ?? []).some((ap) => ehEfeitoDeVeneno(ap));
/** O rótulo do veneno de um encantamento ("☠ Veneno de Aranha"). */
export const rotuloDoEncantamento = (ench) => (ench?.appliesEffects ?? []).find((ap) => ehEfeitoDeVeneno(ap))?.label ?? null;

/** Um efeito aplicável do veneno numa ação (o principal — ou um que ia ao lado, na 0.36)? */
export const ehEfeitoDeVeneno = (ap) => ehRotuloDeVeneno(ap?.label)
  && (ap?.tickType === "veneno" || String(ap?.label).includes(SEPARADOR));

/**
 * O tipo do dano contínuo de um degrau: o damageType dele — ou, se ele foi
 * regravado na janela de degraus do sistema (que não guarda o damageType de
 * uma "informação"), o tipo pelo nome ("Dano contínuo de ácido (1 por
 * turno)"). Null = não é dano contínuo.
 */
export function tipoDoContinuo(e) {
  if (e?.type !== "info") return null;
  if (e.damageType) return String(e.damageType);
  const nome = String(e.label ?? "").replace(/\s*\(1 por turno\)\s*$/, "").trim();
  if (!/^Dano contínuo /.test(nome)) return null;
  return Object.keys(ROTULO_DO_DANO).find((t) => nomeDoEfeito({ tipo: "continuo", dano: t }) === nome) ?? null;
}

/**
 * O que vai AO LADO de um veneno na ficha, pelo que está dentro dele (os
 * degraus que já entraram): cada condição que não é a dele ("☠ Veneno de
 * Aranha · Lento") e cada dano contínuo de outro tipo, que fere 1 por turno
 * ("☠ Lótus Negra · Dano contínuo psíquico"). Como efeitos aplicáveis.
 */
export function aoLadoDoVeneno(ae) {
  const out = [];
  for (const e of ae?.effects ?? []) {
    if (!e || e.enabled === false) continue;
    if (e.type === "condition" && e.target && e.target !== (ae.conditionId || "dano_continuo")) {
      out.push(novoApplies(`${ae.label}${SEPARADOR}${CONDICAO_DO_VENENO[e.target] ?? e.label ?? e.target}`, {
        fxType: "condition", fxTarget: e.target, durationMode: "permanent", durationRounds: "1",
        fxPolarity: "negative", fxNature: "natural",
      }));
    } else if (tipoDoContinuo(e)) {
      const tipo = tipoDoContinuo(e);
      out.push(novoApplies(`${ae.label}${SEPARADOR}${nomeDoEfeito({ tipo: "continuo", dano: tipo })}`, {
        fxType: "condition", fxTarget: "dano_continuo", tickAmount: "1", tickType: tipo,
        durationMode: "permanent", durationRounds: "1", fxPolarity: "negative", fxNature: "natural",
      }));
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/*  A marca da 0.34.0 (só para reconhecer e trocar)                    */
/* ------------------------------------------------------------------ */

/**
 * Até a 0.34.0, a ação que levava veneno carregava uma MARCA ("+1 nas
 * rolagens do item ☠veneno|...", inofensiva) que a mesa trocava pelo veneno.
 * Desde a 0.36.0 a ação leva o próprio efeito do sistema; a marca só é
 * reconhecida para ser trocada (venenos-mesa.mjs, a migração).
 */
export const PREFIXO_DA_MARCA = "item:☠veneno|";
export const ehMarcaDeVeneno = (ap) => String(ap?.fxTarget ?? "").startsWith(PREFIXO_DA_MARCA);

/* ------------------------------------------------------------------ */
/*  As ações do equipamento                                            */
/* ------------------------------------------------------------------ */

/** O começo do rótulo da ação de aplicar na arma. */
export const ROTULO_APLICAR = "Aplicar na arma";
export const ehAcaoDeAplicar = (acao) => String(acao?.label ?? "").startsWith(ROTULO_APLICAR);
/** A ação encadeada na falha do de contato: o veneno em quem o manuseava. */
export const ROTULO_CONTAMINACAO = "↳ Contaminado ao manusear — o veneno tocou a pele";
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
 * com o efeito do veneno em quem ela alcançar.
 *
 * APLICAR NA ARMA é uma ação do sistema (23/12, 21:37): em você mesmo,
 * Agilidade contra o manuseio (a CD fixa; a caixa da rolagem abre, para o
 * +1D de Lidar com Venenos); passou, o efeito do veneno encanta a arma que
 * você escolher na caixa do sistema (efeitoDoVenenoNaArma). "(consumível)":
 * cada aplicação gasta uma dose do frasco (consumiveis.mjs). No de contato,
 * a falha encadeia a contaminação de quem manuseava (o veneno em você).
 * `id`: o do item, para a cadeia apontar para ele (sem ele, a cadeia acha o
 * item pelo nome, e o módulo acerta o id quando ele chega à ficha);
 * `nomeDoItem`: o nome do item, quando não é o do veneno (o frasco renomeado
 * na ficha, refeito pela migração) — é por ele que a cadeia o acha.
 */
export function acoesDoVeneno(estado, { id = "", nomeDoItem = "" } = {}) {
  const s = acertarEstado(estado);
  const c = CONTAMINACOES[s.contaminacao];
  const r = receitaDoVeneno(s);
  const nome = String(nomeDoItem ?? "").trim() || s.nome.trim() || "Veneno";
  const acoes = [];
  let aplicar = null;
  if (c.arma) {
    const onde = c.arma === "todas" ? "qualquer arma" : "arma de corte ou perfuração";
    const m = manuseioDoVeneno(s);
    aplicar = novaAcao(`${ROTULO_APLICAR} — ${onde}: Agilidade contra ${m} (+1D com Lidar com Venenos); uma dose por vez, até ${DOSES_NA_ARMA} na arma; cada acerto gasta uma; dura a cena (consumível)`, {
      canRoll: false, vsDifficulty: true, rollAttr: "agilidade", fixedDifficulty: String(m), difficultyAttr: "nenhum",
      skipRollDialog: false, targetMode: "self", includeSelf: true, defenseAttr: "", actionCost: "none",
      appliesEffects: [efeitoDoVenenoNaArma(r)],
    });
    acoes.push(aplicar);
  }
  const marca = () => efeitosDoVeneno(r);
  if (c.uso === "frasco") {
    acoes.push(novaAcao(ROTULO_DO_USO.frasco, {
      canRoll: true, rollAttr: "agilidade", defenseAttr: "esquiva", targetMode: "target", includeSelf: false,
      range: String(ALCANCE_DO_FRASCO), actionCost: "standard", appliesEffects: marca(),
    }));
  } else if (c.uso === "nuvem") {
    acoes.push(novaAcao(ROTULO_DO_USO.nuvem, {
      canRoll: false, targetMode: "area", includeSelf: false, areaFilter: "all", defenseAttr: "",
      range: String(ALCANCE_DO_FRASCO), area: String(RAIO_DA_NUVEM), actionCost: "standard", appliesEffects: marca(),
    }));
  } else if (c.uso === "comida") {
    acoes.push(novaAcao(ROTULO_DO_USO.comida, {
      canRoll: false, targetMode: "target", includeSelf: false, defenseAttr: "", actionCost: "none", appliesEffects: marca(),
    }));
  } else if (c.uso === "ferida") {
    acoes.push(novaAcao(ROTULO_DO_USO.ferida, {
      canRoll: false, targetMode: "target", includeSelf: false, defenseAttr: "", isMelee: true,
      actionCost: "standard", appliesEffects: marca(),
    }));
  }
  // O de contato que escapa da mão: a falha em "Aplicar na arma" encadeia o
  // veneno em quem o manuseava (e o Vigor do acerto vem a seguir).
  if (aplicar && s.contaminacao === "contato") {
    const i = acoes.length;
    acoes.push(novaAcao(ROTULO_CONTAMINACAO, {
      canRoll: false, targetMode: "self", includeSelf: true, defenseAttr: "", actionCost: "none", showInSheet: false,
      appliesEffects: marca(),
    }));
    aplicar.chainActions = [{ ref: refAcao(id, i, nome), when: "miss", targets: "own", enabled: true }];
  }
  return acoes;
}

/**
 * A versão do equipamento de veneno: 2 desde a 0.36.0 (o efeito do sistema
 * nas ações); 3 desde a 0.37.0 (o de imediato no degrau 0, um efeito só); 4
 * desde a 0.40.0 (aplicar na arma pelo encantamento do sistema).
 */
export const VERSAO_DO_VENENO = 4;

/**
 * O EQUIPAMENTO do veneno (dados para criar na ficha): categoria "Veneno",
 * as doses na quantidade, o preço de uma dose em moedas de ouro, a ficha na
 * descrição, as ações — e a receita, para a janela e a mesa.
 */
export function itemDoVeneno(estado, { id = "", nomeDoItem = "" } = {}) {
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
      actions: acoesDoVeneno(s, { id, nomeDoItem }),
      // O frasco não aparece na caixa de "qual item encantar" (é a arma que
      // recebe o veneno).
      noEnchant: true,
    },
    // `consumivel`: o uso direto e cada aplicação na arma gastam uma dose
    // (consumiveis.mjs). versao 4: aplicar na arma pelo encantamento do
    // sistema (0.40.0); a 3, o de imediato no degrau 0 (0.37.0); a 2, o
    // efeito do sistema com o de imediato ao lado (0.36.0); a 1 levava a marca.
    flags: { [MODULE_ID]: { veneno: { ...s, receita: receitaDoVeneno(s), versao: VERSAO_DO_VENENO }, consumivel: true } },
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
