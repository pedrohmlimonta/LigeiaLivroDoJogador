/**
 * LIGEIA — GUIA DE CRIAÇÃO DE MONSTROS: OS DADOS (Livro do Jogador)
 * ===========================================================================
 * As tabelas e os traços do "Guia de Criação de Monstros" (Dinho Reis,
 * playtest v0.6, CC-BY-NC-ND), que a Criação de Criatura (criaturas.mjs) usa:
 *
 *   - CARACTERÍSTICAS POR DESAFIO (1 a 25): os pontos de atributo e o máximo
 *     por atributo, o nível, os pontos de habilidade e os de traço;
 *   - DESAFIO POR NÍVEL DE PERSONAGEM e os VALORES DOS ATRIBUTOS (referência);
 *   - os TAMANHOS (o custo em pontos de traço, o deslocamento bípede e
 *     quadrúpede, os PV, o bônus das armas, o alcance) e as ARMAS NATURAIS;
 *   - os TIPOS (PV e PM bônus, os traços que vêm de graça, o especial) e as
 *     ORIGENS;
 *   - os TRAÇOS: cada um com os níveis (custo e texto), o que se escolhe (os
 *     tipos de dano, as condições, a palavra, o ataque) e o que dele o sistema
 *     automatiza (imunidades, Proteção, vulnerabilidade, deslocamento...).
 *
 * Os ids de dano, condição e tamanho são os do sistema (CONFIG.LIGEIA).
 * Este arquivo não depende do Foundry (testes em Node).
 */

import { regeneracaoDoTraco } from "./regeneracao.mjs";

/* ------------------------------------------------------------------ */
/*  Características por desafio                                        */
/* ------------------------------------------------------------------ */

/** [desafio, atributos (pts), atributo (max), nível, habilidades (pts), traços (pts)] */
export const DESAFIOS = [
  [1, 12, 4, 0, 30, 1], [2, 15, 5, 1, 60, 2], [3, 18, 6, 2, 110, 3], [4, 20, 7, 2, 160, 4], [5, 22, 8, 3, 215, 5],
  [6, 24, 8, 3, 270, 6], [7, 26, 9, 4, 330, 7], [8, 28, 9, 4, 390, 8], [9, 30, 10, 5, 455, 9], [10, 32, 10, 5, 520, 10],
  [11, 34, 11, 6, 590, 11], [12, 36, 11, 6, 660, 12], [13, 38, 12, 6, 740, 13], [14, 40, 12, 6, 820, 14],
  [15, 42, 13, 6, 910, 15], [16, 44, 13, 6, 1000, 16], [17, 46, 14, 6, 1100, 17], [18, 48, 14, 6, 1200, 18],
  [19, 50, 15, 6, 1310, 19], [20, 52, 15, 6, 1420, 20], [21, 54, 16, 6, 1540, 21], [22, 56, 16, 6, 1660, 22],
  [23, 58, 17, 6, 1790, 23], [24, 60, 17, 6, 1920, 24], [25, 62, 18, 6, 2060, 25],
];
export const DESAFIO_MIN = 1;
export const DESAFIO_MAX = 25;

/** A linha da tabela de um desafio (fora de 1–25, o mais perto). */
export function linhaDoDesafio(desafio) {
  const d = Math.min(DESAFIO_MAX, Math.max(DESAFIO_MIN, Math.round(Number(desafio) || 1)));
  const [, atributos, max, nivel, habilidades, tracos] = DESAFIOS[d - 1];
  return { desafio: d, atributos, max, nivel, habilidades, tracos };
}

/** Desafio por nível de personagem: [nível, desafio, criaturas de exemplo]. */
export const DESAFIO_POR_NIVEL = [
  [1, 2, "zumbi, lobo, gnoll"], [2, 4, "ogro, harpia, grifo"], [3, 6, "ettin, medusa, quimera"],
  [4, 8, "mantor, súcubo, delver"], [5, 10, "leonal, abolete, kraken"], [6, 12, "gigante das tempestades"],
];

/** Valores dos atributos: [de, até, poder, exemplo]. */
export const VALORES_DOS_ATRIBUTOS = [
  [0, 0, "Nulo", "a agilidade de um cubo gelatinoso"], [1, 2, "Muito baixo", "a mente de um kobold"],
  [3, 3, "Médio", "a força humana"], [4, 5, "Alto", "o vigor de um urso"],
  [6, 8, "Extraordinário", "a força de troll"], [9, 12, "Épico", "a força de um gigante"],
  [13, 15, "Lendário", "o vigor de um empírico"], [16, 18, "Extremo", "a mente de um tênue"],
];

/** O poder de um valor de atributo ("Alto, o vigor de um urso"). */
export function poderDoValor(v) {
  const n = Number(v) || 0;
  const linha = VALORES_DOS_ATRIBUTOS.find(([de, ate]) => n >= de && n <= ate) ?? VALORES_DOS_ATRIBUTOS.at(-1);
  return { poder: linha[2], exemplo: linha[3] };
}

/* ------------------------------------------------------------------ */
/*  Tamanhos e armas naturais                                          */
/* ------------------------------------------------------------------ */

/**
 * Características por categoria de tamanho (os ids e os números do sistema,
 * CONFIG.LIGEIA.sizes; o quadrúpede é do guia — o sistema só conta o bípede).
 * alcance 0 = adjacente.
 */
export const TAMANHOS = {
  minusculo: { label: "Minúsculo", ordem: 0, custo: -4, bipede: 1, quadrupede: 2, pv: -3, armas: -3, alcance: 0 },
  diminuto: { label: "Diminuto", ordem: 1, custo: -3, bipede: 2, quadrupede: 3, pv: -2, armas: -2, alcance: 0 },
  miudo: { label: "Miúdo", ordem: 2, custo: -2, bipede: 3, quadrupede: 4, pv: -1, armas: -1, alcance: 0 },
  pequeno: { label: "Pequeno", ordem: 3, custo: -1, bipede: 4, quadrupede: 5, pv: 0, armas: 0, alcance: 0 },
  medio: { label: "Médio", ordem: 4, custo: 0, bipede: 5, quadrupede: 7, pv: 0, armas: 0, alcance: 0 },
  grande: { label: "Grande", ordem: 5, custo: 2, bipede: 7, quadrupede: 9, pv: 2, armas: 1, alcance: 2 },
  enorme: { label: "Enorme", ordem: 6, custo: 4, bipede: 9, quadrupede: 11, pv: 5, armas: 2, alcance: 2 },
  imenso: { label: "Imenso", ordem: 7, custo: 6, bipede: 11, quadrupede: 13, pv: 10, armas: 3, alcance: 3 },
  colossal: { label: "Colossal", ordem: 8, custo: 8, bipede: 13, quadrupede: 15, pv: 15, armas: 4, alcance: 3 },
  continental: { label: "Continental", ordem: 9, custo: 10, bipede: 25, quadrupede: 30, pv: 30, armas: 5, alcance: 5 },
};
export const TAMANHO_PADRAO = "medio";

/** Armas naturais por categoria de tamanho: o tipo de dano e o dano base de cada uma. */
export const ARMAS_NATURAIS = {
  punhos: {
    label: "Punhos, Tentáculos ou Caudas", tipo: "concussao", nomes: ["Punhos", "Tentáculos", "Cauda"],
    dano: { minusculo: -3, diminuto: -2, miudo: -1, pequeno: 0, medio: 1, grande: 2, enorme: 3, imenso: 4, colossal: 5, continental: 6 },
  },
  presas: {
    label: "Presas ou Chifres", tipo: "perfuracao", nomes: ["Presas", "Mordida", "Chifres"],
    dano: { minusculo: -2, diminuto: -1, miudo: -1, pequeno: 1, medio: 2, grande: 3, enorme: 4, imenso: 5, colossal: 6, continental: 7 },
  },
  garras: {
    label: "Garras", tipo: "corte", nomes: ["Garras"],
    dano: { minusculo: -3, diminuto: -2, miudo: -1, pequeno: 0, medio: 1, grande: 2, enorme: 3, imenso: 4, colossal: 5, continental: 6 },
  },
  ferroes: {
    label: "Ferrões", tipo: "perfuracao", nomes: ["Ferrão", "Ferrões"],
    dano: { minusculo: -3, diminuto: -2, miudo: -2, pequeno: 0, medio: 1, grande: 2, enorme: 3, imenso: 4, colossal: 5, continental: 6 },
  },
};

/* ------------------------------------------------------------------ */
/*  Rótulos                                                            */
/* ------------------------------------------------------------------ */

export const ROTULO_DO_DANO = {
  acido: "Ácido", concussao: "Concussão", corte: "Corte", energia: "Energia", fogo: "Fogo", frio: "Frio",
  necrotico: "Necrótico", perfuracao: "Perfuração", psiquico: "Psíquico", radiante: "Radiante", raio: "Raio",
  sonico: "Sonoro", veneno: "Veneno",
};
/** Os tipos de dano "de energia" das listas do guia (Ácido... Veneno). */
export const DANOS_ENERGIA = ["acido", "energia", "fogo", "frio", "necrotico", "psiquico", "radiante", "raio", "sonico", "veneno"];
export const DANOS_FISICOS = ["corte", "concussao", "perfuracao"];
export const DANOS_TODOS = [...DANOS_FISICOS, ...DANOS_ENERGIA];

export const ROTULO_DA_CONDICAO = {
  abalado: "Abalado", agarrado: "Agarrado", caido: "Caído", cego: "Cego", exausto: "Exausto", imobilizado: "Imobilizado",
  indefeso: "Indefeso", lento: "Lento", pasmo: "Pasmo", surdo: "Surdo", atordoado: "Atordoado",
  dano_continuo: "Dano Contínuo", dominado: "Dominado", enfeiticado: "Enfeitiçado", enfraquecido: "Enfraquecido",
  inconsciente: "Inconsciente", paralisado: "Paralisado", surpreso: "Surpreso", invisivel: "Invisível",
  intangivel: "Intangível", regeneracao: "Regeneração",
};
/** As condições "leves" e "graves" das listas do guia; as boas (Invisível, Intangível, Regeneração). */
export const CONDICOES_LEVES = ["abalado", "agarrado", "caido", "cego", "exausto", "imobilizado", "indefeso", "lento", "pasmo", "surdo"];
export const CONDICOES_GRAVES = ["atordoado", "dano_continuo", "dominado", "enfeiticado", "enfraquecido", "inconsciente", "paralisado"];
export const CONDICOES_BOAS = ["invisivel", "intangivel", "regeneracao"];
/** As condições de que se pode ser imune (Imunidade a Condição). */
export const CONDICOES_IMUNIDADE = [...CONDICOES_LEVES, ...CONDICOES_GRAVES, "surpreso"];
/**
 * As condições que o sistema marca na ficha. A Regeneração não é uma delas: é
 * o efeito de regeneração do sistema (29/12) — 1 PV por rodada, sem acumular.
 */
export const CONDICOES_DO_SISTEMA = new Set([...CONDICOES_LEVES, ...CONDICOES_GRAVES, "surpreso", "invisivel", "intangivel"]);

export const ROTULO_DO_ATRIBUTO = { forca: "Força", agilidade: "Agilidade", vigor: "Vigor", mente: "Mente", percepcao: "Percepção" };
export const ATRIBUTOS_DA_CRIATURA = ["forca", "agilidade", "vigor", "mente", "percepcao"];
/** Os atributos de ataque (o Ataque Especial pode usar qualquer um). */
export const ATRIBUTOS_DE_ATAQUE = ["forca", "agilidade", "vigor", "mente", "percepcao"];

export const PALAVRAS = ["acida", "augurado", "carmo", "devena", "energio", "exitium", "forjuri", "fulgur", "glacios",
  "ignis", "iluzio", "inanis", "kreo", "krucigon", "lumo", "majesto", "menso", "mortis", "noxia", "pluribus",
  "saeculorum", "sangon", "sankta", "sonigu", "sorcdiron", "tenebrae", "traumato", "vitae"];

export const DESLOCAMENTOS = { terrestre: "Terrestre", voo: "Voo", escalada: "Escalada", natacao: "Natação", escavacao: "Escavação" };

export const ROTULO_DO_TIPO = {
  aberracao: "Aberração", besta: "Bestial", construto: "Constructo", dragao: "Dragão", extraplanar: "Extraplanar",
  fada: "Fada", fera: "Fera", inseto: "Inseto", gigante: "Gigante", humanoide: "Humanoide", morto_vivo: "Morto-Vivo",
  planta: "Planta",
};

/** O rótulo de um valor de qualquer lista de escolha. */
export function rotuloDe(v) {
  return ROTULO_DO_DANO[v] ?? ROTULO_DA_CONDICAO[v] ?? ROTULO_DO_ATRIBUTO[v] ?? DESLOCAMENTOS[v] ?? ROTULO_DO_TIPO[v]
    ?? ROTULO_DA_AURA_NO_MAPA[v] ?? String(v ?? "");
}

/**
 * O que a AURA DE EFEITO faz sozinha no mapa (sistema de 20/12). O guia deixa
 * o efeito em aberto; estas são as duas automações que as mecânicas novas do
 * sistema permitem — a área que empurra para fora e a barreira:
 *   texto     — só o texto (o Mestre aplica), como sempre;
 *   repulsao  — uma aura que só os inimigos sentem: o atributo da aura contra
 *               o mesmo atributo deles, ao erguê-la, ao entrar e no começo do
 *               turno — quem falha é empurrado para fora (efeito prejudicial);
 *   barreira  — a repulsão e, em volta da criatura e dos aliados, a barreira:
 *               quem ataca de fora precisa superar a rolagem da aura antes da
 *               defesa (benefício para si e os aliados — o nível de 3 pontos).
 */
export const AURA_NO_MAPA = ["texto", "repulsao", "barreira"];
export const ROTULO_DA_AURA_NO_MAPA = {
  texto: "Só o texto (o Mestre aplica)",
  repulsao: "Repulsão — empurra os inimigos para fora da aura",
  barreira: "Barreira repulsora — empurra os inimigos e protege a criatura e os aliados",
};
/** O nome curto da aura automática (no nome do traço, quando o efeito fica sem texto). */
export const NOME_DA_AURA_NO_MAPA = { repulsao: "Repulsão", barreira: "Barreira Repulsora" };
/** A aura automática vale no nível escolhido? (a barreira é do nível de 3 pontos) */
export const auraNoMapa = (s, nv) => ((nv?.listas?.noMapa ?? AURA_NO_MAPA).includes(s?.noMapa) && s.noMapa !== "texto" ? s.noMapa : "");

/* ------------------------------------------------------------------ */
/*  Efeitos no formato do sistema                                      */
/* ------------------------------------------------------------------ */

/** Um efeito de item (system.effects); a classe (positivo/negativo, natural) vem depois. */
export function efeito(type, target, value, label, extra = {}) {
  return { type, target, value: String(value), label, enabled: true, level: "all", damageType: "",
    rerollAll: false, vulnPercent: false, enchant: false, ...extra };
}
const imune = (balde, chave, label) => efeito("immune", `${balde}:${chave}`, "0", label);
const lista = (vs) => (vs ?? []).map(rotuloDe).join(", ");

/* ------------------------------------------------------------------ */
/*  Os traços                                                          */
/* ------------------------------------------------------------------ */

/**
 * Cada traço:
 *   id, nome, grupo, desc
 *   niveis: [{ custo, texto, n?, lista? }] — n/lista: quantos e de onde se
 *     escolhe naquele nível (sobrepõem os da escolha);
 *   escolhas: [{ campo, tipo: "multi" | "um" | "texto" | "ataque", rotulo,
 *     lista?, n?, opcional? }];
 *   efeitos(sel, ctx): os efeitos do sistema (sel = { nivel, ...campos });
 *   rotulo(sel): o que vai entre parênteses no nome;
 *   repetivel: pode entrar mais de uma vez.
 */
export const TRACOS = [
  /* ----- Defesa ----- */
  {
    id: "absorcao-magia", nome: "Absorção de Dano (magia)", grupo: "Defesa",
    desc: "Quando uma criatura com esse traço sofre dano final do tipo especificado, ela converte esse dano em pontos de magia.",
    niveis: [
      { custo: 1, texto: "Escolha um tipo de dano: Ácido, Energia, Fogo, Frio, Necrótico, Psíquico, Radiante, Raio, Sonoro e Veneno.", n: 1 },
      { custo: 2, texto: "Escolha até 3 tipos de dano, em vez de 1.", n: 3 },
      { custo: 3, texto: "Escolha até 5 tipos de dano, em vez de 1.", n: 5 },
    ],
    escolhas: [{ campo: "danos", tipo: "multi", rotulo: "Tipos de dano", lista: DANOS_ENERGIA }],
    rotulo: (s) => lista(s.danos),
  },
  {
    id: "absorcao-vida", nome: "Absorção de Dano (vida)", grupo: "Defesa",
    desc: "Quando uma criatura com esse traço sofre dano final do tipo especificado, ela converte esse dano em pontos de vida.",
    niveis: [
      { custo: 2, texto: "Escolha um tipo de dano: Ácido, Energia, Fogo, Frio, Necrótico, Psíquico, Radiante, Raio, Sonoro e Veneno.", n: 1 },
      { custo: 3, texto: "Escolha até três tipos de dano, em vez de um.", n: 3 },
      { custo: 4, texto: "Escolha até cinco tipos de dano, em vez de um.", n: 5 },
    ],
    escolhas: [{ campo: "danos", tipo: "multi", rotulo: "Tipos de dano", lista: DANOS_ENERGIA }],
    rotulo: (s) => lista(s.danos),
  },
  {
    id: "absorcao-superior-magia", nome: "Absorção de Dano Superior (magia)", grupo: "Defesa",
    desc: "Quando uma criatura com esse traço sofre dano final do tipo especificado, ela converte esse dano em pontos de magia.",
    niveis: [
      { custo: 2, texto: "Escolha um tipo de dano: Corte, Concussão ou Perfuração.", n: 1 },
      { custo: 3, texto: "Escolha dois tipos de dano, em vez de um.", n: 2 },
      { custo: 4, texto: "A criatura absorve todos os três tipos de dano.", n: 3 },
    ],
    escolhas: [{ campo: "danos", tipo: "multi", rotulo: "Tipos de dano", lista: DANOS_FISICOS }],
    rotulo: (s) => lista(s.danos),
  },
  {
    id: "absorcao-superior-vida", nome: "Absorção de Dano Superior (vida)", grupo: "Defesa",
    desc: "Quando uma criatura com esse traço sofre dano final do tipo especificado, ela converte esse dano em pontos de vida.",
    niveis: [
      { custo: 3, texto: "Escolha um tipo de dano: Corte, Concussão ou Perfuração.", n: 1 },
      { custo: 4, texto: "Escolha dois tipos de dano, em vez de um.", n: 2 },
      { custo: 5, texto: "A criatura absorve todos os três tipos de dano.", n: 3 },
    ],
    escolhas: [{ campo: "danos", tipo: "multi", rotulo: "Tipos de dano", lista: DANOS_FISICOS }],
    rotulo: (s) => lista(s.danos),
  },
  {
    id: "protecao-natural", nome: "Proteção Natural", grupo: "Defesa",
    desc: "Quando uma criatura com esse traço sofre dano bruto do tipo especificado, ela reduz uma quantidade de dano igual a metade do nível dela.",
    niveis: [
      { custo: 1, texto: "Escolha um tipo de dano: Ácido, Energia, Fogo, Frio, Necrótico, Psíquico, Radiante, Raio, Sonoro e Veneno.", n: 1 },
      { custo: 2, texto: "Escolha até três tipos de dano, em vez de um.", n: 3 },
      { custo: 3, texto: "Escolha até cinco tipos de dano, em vez de um.", n: 5 },
    ],
    escolhas: [{ campo: "danos", tipo: "multi", rotulo: "Tipos de dano", lista: DANOS_ENERGIA }],
    rotulo: (s) => lista(s.danos),
    efeitos: (s) => (s.danos ?? []).map((d) => efeito("rd", "all", "floor(@nivel/2)", `Proteção Natural: ${rotuloDe(d)} (metade do nível)`, { damageType: d })),
  },
  {
    id: "armadura-natural", nome: "Armadura Natural", grupo: "Defesa",
    desc: "Quando uma criatura com esse traço sofre dano bruto físico, ela reduz uma determinada quantidade de dano, devido a alguma proteção.",
    niveis: [
      { custo: 2, texto: "A criatura possui Proteção 1 contra Corte, Concussão ou Perfuração.", protecao: 1 },
      { custo: 3, texto: "A criatura possui Proteção 2 contra Corte, Concussão ou Perfuração.", protecao: 2 },
      { custo: 4, texto: "A criatura possui Proteção 3 contra Corte, Concussão ou Perfuração.", protecao: 3 },
    ],
    rotulo: (s, nv) => `Proteção ${nv.protecao}`,
    efeitos: (s, ctx, nv) => DANOS_FISICOS.map((d) => efeito("rd", "all", nv.protecao, `Armadura Natural: Proteção ${nv.protecao} (${rotuloDe(d).toLowerCase()})`, { damageType: d })),
  },
  {
    id: "imunidade-dano", nome: "Imunidade a Dano", grupo: "Defesa",
    desc: "Uma criatura com esse traço não sofre dano final ou contínuo do tipo especificado.",
    niveis: [
      { custo: 2, texto: "Escolha um tipo de dano: Ácido, Energia, Fogo, Frio, Necrótico, Psíquico, Radiante, Raio, Sonoro e Veneno.", n: 1 },
      { custo: 3, texto: "Escolha dois tipos de dano, em vez de um.", n: 2 },
      { custo: 4, texto: "Escolha até três tipos de dano, em vez de um.", n: 3 },
    ],
    escolhas: [{ campo: "danos", tipo: "multi", rotulo: "Tipos de dano", lista: DANOS_ENERGIA }],
    rotulo: (s) => lista(s.danos),
    efeitos: (s) => (s.danos ?? []).map((d) => imune("dano", d, `Imunidade a ${rotuloDe(d)}`)),
  },
  {
    id: "imunidade-condicao", nome: "Imunidade a Condição", grupo: "Defesa",
    desc: "Uma criatura com esse traço não pode ser afetada pelas condições especificadas.",
    niveis: [
      { custo: 1, texto: "Escolha uma condição: Abalado, Agarrado, Caído, Cego, Exausto, Imobilizado, Indefeso, Lento, Pasmo, Surdo, Atordoado, Dano Contínuo (escolha um tipo de dano), Dominado, Enfeitiçado, Enfraquecido, Inconsciente, Paralisado ou Surpreso.", n: 1 },
      { custo: 2, texto: "Escolha até três condições, em vez de uma.", n: 3 },
      { custo: 3, texto: "Escolha até cinco condições, em vez de uma.", n: 5 },
    ],
    escolhas: [{ campo: "condicoes", tipo: "multi", rotulo: "Condições", lista: CONDICOES_IMUNIDADE }],
    rotulo: (s) => lista(s.condicoes),
    efeitos: (s) => (s.condicoes ?? []).map((c) => imune("condicao", c, `Imunidade a ${rotuloDe(c)}`)),
  },
  {
    id: "imunidade-efeito", nome: "Imunidade a Efeito", grupo: "Defesa",
    desc: "A criatura não é afetada por um efeito específico ou uma determinada situação.",
    niveis: [
      { custo: 1, texto: "A criatura é imune a uma situação ou efeito raro." },
      { custo: 2, texto: "A criatura é imune a uma situação ou efeito frequente." },
    ],
    escolhas: [{ campo: "efeito", tipo: "texto", rotulo: "Efeito ou situação" }],
    rotulo: (s) => s.efeito,
    efeitos: (s) => (s.efeito ? [imune("efeito", s.efeito, `Imunidade a ${s.efeito}`)] : []),
    repetivel: true,
  },
  {
    id: "imunidade-sono", nome: "Imunidade a Sono", grupo: "Defesa",
    desc: "A criatura não pode ser posta para dormir, nem mesmo através de magia, não sente necessidade de dormir, mas talvez possa fazê-lo voluntariamente.",
    niveis: [{ custo: 1, texto: "A criatura é imune a sono de todas as formas." }],
  },
  {
    id: "imunidade-fome", nome: "Imunidade a Fome ou Sede", grupo: "Defesa",
    desc: "A criatura não sente fome ou sede.",
    niveis: [{ custo: 0, texto: "Uma criatura com esse traço não precisa se alimentar ou beber água. Ela não sofre nenhum efeito causado por fome ou sede." }],
  },
  {
    id: "anatomia-complexa", nome: "Anatomia Complexa", grupo: "Defesa",
    desc: "O corpo da criatura não segue padrões anatômicos comuns, tornando difícil identificar seus pontos vitais.",
    niveis: [{ custo: 2, texto: "A criatura é imune a dano final gerado por acertos críticos e pela habilidade Letalidade." }],
  },
  {
    id: "resistencia-implacavel", nome: "Resistência Implacável", grupo: "Defesa",
    desc: "A criatura é imune a efeitos que afetam determinado atributo dela. Muitas vezes, esse atributo para ela sequer faz sentido.",
    niveis: [
      { custo: 1, texto: "A criatura é bem sucedida automaticamente em qualquer rolagem de Percepção para evitar ou anular efeitos ou condições.", lista: ["percepcao"] },
      { custo: 2, texto: "A criatura é bem sucedida automaticamente em qualquer rolagem de Força ou Agilidade para evitar ou anular efeitos ou condições.", lista: ["forca", "agilidade"] },
      { custo: 3, texto: "A criatura é bem sucedida automaticamente em qualquer rolagem de Vigor ou Mente para evitar ou anular efeitos ou condições.", lista: ["vigor", "mente"] },
    ],
    escolhas: [{ campo: "atributo", tipo: "um", rotulo: "Atributo" }],
    rotulo: (s) => rotuloDe(s.atributo),
    repetivel: true,
  },
  {
    id: "protecao-magia", nome: "Proteção Contra Magia", grupo: "Defesa",
    desc: "A criatura possui uma resistência incomum contra magia.",
    niveis: [{ custo: 2, texto: "A criatura recebe um bônus em rolagens contra magias igual ao nível dela." }],
    efeitos: () => [efeito("bonus", "defenseMagia", "@nivel", "Proteção Contra Magia: + o nível nas defesas contra magia")],
  },
  {
    id: "alvo-escorregadio", nome: "Alvo Escorregadio", grupo: "Defesa",
    desc: "A criatura é muito rápida, se mexe muito ou tem uma anatomia difícil de acertar quando se move.",
    niveis: [{ custo: 2, texto: "Essa criatura não pode ser alvo de reações de ataque quando se desloca." }],
  },
  {
    id: "dano-reflexo", nome: "Dano Reflexo", grupo: "Defesa",
    desc: "Quando a criatura é atingida por um ataque corpo a corpo, o atacante sofre ferimentos causados pelo contato com o corpo da criatura.",
    niveis: [
      { custo: 2, texto: "O atacante sofre dano bruto igual a metade do nível da criatura. O tipo de dano é definido pelo criador da criatura." },
      { custo: 3, texto: "O atacante sofre dano final igual a metade do nível da criatura. O tipo de dano é definido pelo criador da criatura." },
    ],
    escolhas: [{ campo: "dano", tipo: "um", rotulo: "Tipo de dano", lista: DANOS_TODOS }],
    rotulo: (s) => rotuloDe(s.dano),
  },

  /* ----- Ataque ----- */
  {
    id: "impor-condicao", nome: "Impor Condição (Ataque)", grupo: "Ataque",
    desc: "Escolha um dos ataques da criatura para vincular esse traço. Se o ataque vinculado causar dano, ele irá impor uma condição até o fim da cena. Você deve definir um atributo adequado para anular a condição ao longo da cena e a dificuldade, quando não for oposta, é igual a 8 + o dobro do nível da criatura. O tipo do ataque muda de padrão para especial.",
    niveis: [
      { custo: 2, texto: "Escolha uma condição: Abalado, Agarrado, Caído, Cego, Exausto, Imobilizado, Indefeso, Lento, Pasmo ou Surdo.", lista: CONDICOES_LEVES },
      { custo: 3, texto: "Escolha uma condição: Atordoado, Dano Contínuo, Dominado, Enfeitiçado, Enfraquecido, Inconsciente ou Paralisado.", lista: CONDICOES_GRAVES },
    ],
    escolhas: [
      { campo: "condicao", tipo: "um", rotulo: "Condição" },
      { campo: "atributo", tipo: "um", rotulo: "Atributo para anular", lista: ATRIBUTOS_DA_CRIATURA },
      { campo: "ataque", tipo: "ataque", rotulo: "Ataque vinculado" },
    ],
    rotulo: (s) => rotuloDe(s.condicao),
    extra: (s, ctx) => `Dificuldade para anular (quando não for oposta): ${8 + 2 * ctx.nivel}${s.atributo ? ` — ${rotuloDe(s.atributo)}` : ""}.`,
    repetivel: true,
  },
  {
    id: "impor-efeito", nome: "Impor Efeito (Ataque)", grupo: "Ataque",
    desc: "Escolha um dos ataques da criatura para vincular esse traço. Se o ataque vinculado causar dano, ele irá impor um efeito até o fim da cena. Você deve definir um atributo adequado para anular o efeito ao longo da cena e a dificuldade, quando não for oposta, é igual a 10 + nível da criatura. O tipo do ataque muda de padrão para especial.",
    niveis: [
      { custo: 1, texto: "Um efeito leve. Ex: -1 nos ataques ou na defesa do alvo." },
      { custo: 2, texto: "Um efeito moderado. Ex: o alvo não poderá atacar a criatura." },
      { custo: 3, texto: "Um efeito pesado. Ex: o alvo se transforma em uma criatura igual a que lhe causou esse efeito se não for bem sucedido em uma rolagem." },
      { custo: 4, texto: "Um efeito mortal. Ex: caso o alvo não seja bem sucedido em uma rolagem, ele será petrificado." },
    ],
    escolhas: [
      { campo: "efeito", tipo: "texto", rotulo: "Efeito" },
      { campo: "atributo", tipo: "um", rotulo: "Atributo para anular", lista: ATRIBUTOS_DA_CRIATURA },
      { campo: "ataque", tipo: "ataque", rotulo: "Ataque vinculado" },
    ],
    rotulo: (s) => s.efeito,
    extra: (s, ctx) => `Dificuldade para anular (quando não for oposta): ${10 + ctx.nivel}${s.atributo ? ` — ${rotuloDe(s.atributo)}` : ""}.`,
    repetivel: true,
  },
  {
    id: "dano-adicional", nome: "Dano Adicional", grupo: "Ataque",
    desc: "Quando a criatura faz um ataque específico, ela causa um tipo de dano adicional quando acerta.",
    niveis: [
      { custo: 2, texto: "A criatura causa 1 ponto de dano adicional de um tipo específico.", dano: 1 },
      { custo: 3, texto: "A criatura causa 2 pontos de dano adicional de um tipo específico.", dano: 2 },
      { custo: 4, texto: "A criatura causa 3 pontos de dano adicional de um tipo específico.", dano: 3 },
    ],
    escolhas: [
      { campo: "dano", tipo: "um", rotulo: "Tipo de dano", lista: DANOS_TODOS },
      { campo: "ataque", tipo: "ataque", rotulo: "Ataque vinculado" },
    ],
    rotulo: (s, nv) => `+${nv.dano}${s.dano ? ` ${rotuloDe(s.dano).toLowerCase()}` : ""}`,
    // No ataque vinculado (se for um dos que a janela criou): a parcela extra de dano.
    noAtaque: (acao, s, ctx, nv) => {
      if (!s.dano) return;
      acao.extraDamage = [...(acao.extraDamage ?? []), { formula: String(nv.dano), type: s.dano, resource: "hp", scaling: false }];
    },
    repetivel: true,
  },
  {
    id: "ataque-area", nome: "Ataque em Área", grupo: "Ataque",
    desc: "A criatura possui um ataque em área, seja ele uma área adjacente a criatura ou de alcance, permitindo mirar em uma área em vez de um alvo. O tipo do ataque muda de padrão para especial.",
    niveis: [{ custo: 3, texto: "Escolha um dos ataques que você criou para a criatura. Esse ataque não irá ter a característica padrão \"Alvo\". Ele recebe a característica \"Área\". Desta forma, ele atinge um espaço dentro do alcance do ataque e se espalha num raio cujo alcance é igual ao nível da criatura." }],
    escolhas: [{ campo: "ataque", tipo: "ataque", rotulo: "Ataque" }],
    noAtaque: (acao) => { acao.targetMode = "area"; acao.area = "@nivel"; },
    repetivel: true,
  },
  {
    id: "ataque-emanacao", nome: "Ataque em Emanação", grupo: "Ataque",
    desc: "O ataque da criatura atinge criaturas ao redor dela.",
    niveis: [{ custo: 3, texto: "O ataque da criatura atinge todos em um raio igual ao nível dela." }],
    escolhas: [{ campo: "ataque", tipo: "ataque", rotulo: "Ataque" }],
    noAtaque: (acao) => { acao.targetMode = "aura"; acao.area = "@nivel"; acao.includeSelf = false; },
    repetivel: true,
  },
  {
    id: "ataques-multiplos", nome: "Ataques Múltiplos", grupo: "Ataque",
    desc: "A criatura pode usar sua ação para fazer ataques adicionais especificados, sem sofrer penalidades nas rolagens dos mesmos. Cada ataque adicional além do primeiro tem seu custo separado, de acordo com o tipo especificado abaixo.",
    niveis: [
      { custo: 3, texto: "Quando a criatura usa a ação dela para fazer um ataque padrão, ela pode fazer um ataque padrão adicional." },
      { custo: 4, texto: "Quando a criatura usa a ação dela para fazer um ataque padrão ou especial, ela pode fazer um ataque especial adicional." },
    ],
    repetivel: true,
  },
  {
    id: "ataque-especial", nome: "Ataque Especial", grupo: "Ataque",
    desc: "A criatura possui um ataque incomum, que não se trata de armas comuns, nem as armas naturais.",
    niveis: [
      { custo: 0, texto: "A criatura possui um ataque que pode usar um atributo diferente de Força ou Agilidade para sua rolagem, e que pode causar um tipo de dano diferente de Corte, Perfuração ou Concussão. O dano base de um ataque especial é igual a metade do nível da criatura arredondado para cima e tem alcance corpo a corpo.", alcance: 0 },
      { custo: 1, texto: "O ataque tem um alcance de até 5m.", alcance: 5 },
      { custo: 2, texto: "O ataque tem um alcance de até 10m.", alcance: 10 },
    ],
    escolhas: [
      { campo: "nomeAtaque", tipo: "texto", rotulo: "Nome do ataque", opcional: true },
      { campo: "atributo", tipo: "um", rotulo: "Atributo do ataque", lista: ATRIBUTOS_DE_ATAQUE },
      { campo: "dano", tipo: "um", rotulo: "Tipo de dano", lista: DANOS_TODOS },
    ],
    rotulo: (s, nv) => [s.nomeAtaque, nv.alcance ? `${nv.alcance}m` : "corpo a corpo"].filter(Boolean).join(", "),
    ataque: true,
    repetivel: true,
  },
  {
    id: "ataque-dreno", nome: "Ataque com Dreno", grupo: "Ataque",
    desc: "Quando a criatura acerta um ataque específico, ela drena a energia vital do alvo.",
    niveis: [{ custo: 2, texto: "Escolha um dos ataques da criatura. Quando a criatura acerta o ataque e causa dano, ela recupera pontos de vida igual a metade do nível dela." }],
    escolhas: [{ campo: "ataque", tipo: "ataque", rotulo: "Ataque" }],
    repetivel: true,
  },
  {
    id: "ataque-direto", nome: "Ataque Direto", grupo: "Ataque",
    desc: "Escolha um dos ataques da criatura. Esse ataque não será bloqueável e nem esquivável, mas atingirá direto nos atributos primários da criatura.",
    niveis: [
      { custo: 0, texto: "Escolha um dos atributos como defesa: Mente ou Vigor.", lista: ["mente", "vigor"] },
      { custo: 1, texto: "Escolha um dos atributos como defesa: Agilidade ou Força.", lista: ["agilidade", "forca"] },
      { custo: 2, texto: "O atributo de defesa será a Percepção.", lista: ["percepcao"] },
    ],
    escolhas: [
      { campo: "atributo", tipo: "um", rotulo: "Atributo de defesa" },
      { campo: "ataque", tipo: "ataque", rotulo: "Ataque" },
    ],
    rotulo: (s) => (s.atributo ? `defesa: ${rotuloDe(s.atributo)}` : ""),
    noAtaque: (acao, s) => { if (s.atributo) { acao.defenseAttr = s.atributo; acao.defenseAttr2 = ""; } },
    repetivel: true,
  },
  {
    id: "aumentar-alcance", nome: "Aumentar Alcance (Ataque)", grupo: "Ataque",
    desc: "O ataque da criatura tem um alcance maior que o normal.",
    niveis: [
      { custo: 2, texto: "Um dos ataques da criatura tem seu alcance dobrado.", vezes: 2 },
      { custo: 4, texto: "Um dos ataques da criatura tem seu alcance triplicado.", vezes: 3 },
    ],
    escolhas: [{ campo: "ataque", tipo: "ataque", rotulo: "Ataque" }],
    rotulo: (s, nv) => `×${nv.vezes}`,
    repetivel: true,
  },
  {
    id: "aumentar-area", nome: "Aumentar Área", grupo: "Ataque",
    desc: "A aura ou ataque em área da criatura tem um raio maior que o normal.",
    niveis: [
      { custo: 2, texto: "Aumenta o raio de uma aura ou de um ataque em área em uma quantidade de metros igual ao nível da criatura." },
      { custo: 4, texto: "A aura ou ataque em área alcança todos os que podem ouvir ou ver a criatura (escolha uma)." },
    ],
    escolhas: [{ campo: "alvo", tipo: "texto", rotulo: "Aura ou ataque", opcional: true }],
    rotulo: (s) => s.alvo,
    repetivel: true,
  },
  {
    id: "aura-efeito", nome: "Aura de Efeito", grupo: "Ataque",
    desc: "A criatura possui uma aura com alcance igual ao dobro do nível que causa um determinado tipo de efeito.",
    niveis: [
      { custo: 2, texto: "Efeito benéfico individual ou um efeito prejudicial leve a demais criaturas na aura.",
        listas: { noMapa: ["texto", "repulsao"] } },
      { custo: 3, texto: "Efeito benéfico para si e seus aliados ou um efeito prejudicial significativo a criaturas na aura.",
        listas: { noMapa: AURA_NO_MAPA } },
    ],
    escolhas: [
      // Com a aura automática, o texto do efeito é opcional (o efeito é o empurrão).
      { campo: "efeito", tipo: "texto", rotulo: "Efeito", opcionalSe: (s, nv) => !!auraNoMapa(s, nv) },
      // Sistema de 20/12: a aura no mapa (opcional — sem escolher, só o texto).
      { campo: "noMapa", tipo: "um", rotulo: "No mapa", lista: AURA_NO_MAPA, opcional: true },
      { campo: "atributo", tipo: "um", rotulo: "Atributo da aura (no mapa)", lista: ATRIBUTOS_DE_ATAQUE, opcional: true },
    ],
    rotulo: (s, nv) => String(s.efeito ?? "").trim() || NOME_DA_AURA_NO_MAPA[auraNoMapa(s, nv)] || "",
    extra: (s, ctx, nv) => {
      const modo = auraNoMapa(s, nv);
      if (!modo) return `Alcance da aura: ${2 * ctx.nivel}m.`;
      const at = ROTULO_DO_ATRIBUTO[s.atributo] ?? ROTULO_DO_ATRIBUTO.forca;
      return `Alcance da aura: ${2 * ctx.nivel}m. No mapa: ${at} contra ${at} dos inimigos ao erguer a aura, ao entrarem nela e no começo do turno deles — quem falha é empurrado para fora.`
        + (modo === "barreira" ? " A criatura e os aliados dentro dela ficam atrás da barreira: quem ataca de fora precisa primeiro superar a rolagem da aura." : "");
    },
    repetivel: true,
  },
  {
    id: "investida", nome: "Investida", grupo: "Ataque",
    desc: "A criatura possui um ataque mais agressivo, quando executado em movimento, em direção ao seu alvo.",
    niveis: [{ custo: 1, texto: "Se uma criatura com esse traço mover-se no mínimo 3m antes de realizar um ataque e o ataque for bem sucedido, ele causará dano bruto adicional igual ao nível dela (mínimo 1)." }],
  },
  {
    id: "acao-rapida", nome: "Ação Rápida", grupo: "Ataque",
    desc: "Escolha uma ação específica da criatura, como um ataque, por exemplo. Ela executará essa ação mais rápido que o normal.",
    niveis: [{ custo: 3, texto: "A ação escolhida levará sempre uma ação rápida para ser executada." }],
    escolhas: [{ campo: "ataque", tipo: "ataque", rotulo: "Ação (ataque)" }],
    noAtaque: (acao) => { acao.actionCost = "simple"; },
    repetivel: true,
  },
  {
    id: "efetividade-condicional", nome: "Efetividade Condicional (Ataque)", grupo: "Desvantagem",
    desc: "Escolha um dos ataques da criatura para vincular esse traço. O ataque vinculado só funciona contra alvos sob uma determinada condição ou alvo em uma determinada situação.",
    niveis: [
      { custo: -2, texto: "Uma condição muito frequente ou que a própria criatura cause." },
      { custo: -3, texto: "Uma condição muito difícil de ocorrer." },
    ],
    escolhas: [
      { campo: "situacao", tipo: "texto", rotulo: "Condição ou situação" },
      { campo: "ataque", tipo: "ataque", rotulo: "Ataque" },
    ],
    rotulo: (s) => s.situacao,
    repetivel: true,
  },
  {
    id: "limite-poder", nome: "Limite de Poder", grupo: "Desvantagem",
    desc: "O ataque mais poderoso da criatura exige mais dela que o normal.",
    niveis: [
      { custo: -1, texto: "O ataque exige o gasto de 1 ponto de magia.", recurso: "costMp" },
      { custo: -2, texto: "O ataque exige o gasto de 1 ponto de vida.", recurso: "costHp" },
      { custo: -3, texto: "O ataque exige o gasto de 1 ponto heróico.", recurso: "costHeroic" },
    ],
    escolhas: [{ campo: "ataque", tipo: "ataque", rotulo: "Ataque" }],
    rotulo: (s, nv) => ({ costMp: "1 PM", costHp: "1 PV", costHeroic: "1 PH" }[nv.recurso]),
    noAtaque: (acao, s, ctx, nv) => { acao[nv.recurso] = "1"; },
  },

  /* ----- Movimento ----- */
  {
    id: "voar", nome: "Voar", grupo: "Movimento",
    desc: "Uma criatura com esse traço pode voar usando seu Deslocamento de quadrúpede, mas precisa finalizar seu movimento em chão firme.",
    niveis: [
      { custo: 1, texto: "A criatura possui Deslocamento de voo igual ao Deslocamento de quadrúpede de uma criatura de mesmo tamanho somado a sua agilidade.", vezes: 1 },
      { custo: 2, texto: "A criatura possui Deslocamento de voo igual ao dobro do Deslocamento de quadrúpede de uma criatura de mesmo tamanho somado a sua agilidade.", vezes: 2 },
    ],
    rotulo: (s, nv, ctx) => `${nv.vezes * ctx.quadrupede + ctx.agilidade}m`,
    extra: (s, ctx, nv) => `Deslocamento de voo: ${nv.vezes * ctx.quadrupede + ctx.agilidade}m (${nv.vezes > 1 ? `2 × ${ctx.quadrupede}` : ctx.quadrupede} do quadrúpede ${ctx.tamanhoLabel} + Agilidade ${ctx.agilidade}).`,
  },
  {
    id: "escalar", nome: "Escalar", grupo: "Movimento",
    desc: "Uma criatura com esse traço pode escalar superfícies íngremes usando seu Deslocamento de quadrúpede.",
    niveis: [
      { custo: 1, texto: "A criatura possui Deslocamento de escalada igual ao Deslocamento de bípede de uma criatura de mesmo tamanho somado a sua agilidade.", coluna: "bipede" },
      { custo: 2, texto: "A criatura possui Deslocamento de escalada igual ao Deslocamento de quadrúpede de uma criatura de mesmo tamanho somado a sua agilidade.", coluna: "quadrupede" },
    ],
    rotulo: (s, nv, ctx) => `${ctx[nv.coluna] + ctx.agilidade}m`,
    extra: (s, ctx, nv) => `Deslocamento de escalada: ${ctx[nv.coluna] + ctx.agilidade}m (${ctx[nv.coluna]} do ${nv.coluna === "bipede" ? "bípede" : "quadrúpede"} ${ctx.tamanhoLabel} + Agilidade ${ctx.agilidade}).`,
  },
  {
    id: "nadar", nome: "Nadar", grupo: "Movimento",
    desc: "Uma criatura com esse traço pode nadar, usando seu Deslocamento de quadrúpede.",
    niveis: [
      { custo: 1, texto: "A criatura possui Deslocamento de natação igual ao Deslocamento de quadrúpede de uma criatura de mesmo tamanho somado a sua agilidade.", vezes: 1 },
      { custo: 2, texto: "A criatura possui Deslocamento de natação igual ao dobro do Deslocamento de quadrúpede de uma criatura de mesmo tamanho somado a sua agilidade.", vezes: 2 },
    ],
    rotulo: (s, nv, ctx) => `${nv.vezes * ctx.quadrupede + ctx.agilidade}m`,
    extra: (s, ctx, nv) => `Deslocamento de natação: ${nv.vezes * ctx.quadrupede + ctx.agilidade}m (${nv.vezes > 1 ? `2 × ${ctx.quadrupede}` : ctx.quadrupede} do quadrúpede ${ctx.tamanhoLabel} + Agilidade ${ctx.agilidade}).`,
  },
  {
    id: "escavar", nome: "Escavar", grupo: "Movimento",
    desc: "Uma criatura com esse traço pode deslocar-se escavando o solo, usando seu Deslocamento de quadrúpede.",
    niveis: [
      { custo: 1, texto: "A criatura possui Deslocamento de escavação igual ao Deslocamento de quadrúpede de uma criatura de mesmo tamanho somado a sua força.", vezes: 1 },
      { custo: 2, texto: "A criatura possui Deslocamento de escavação igual ao dobro do Deslocamento de quadrúpede de uma criatura de mesmo tamanho somado a sua força.", vezes: 2 },
    ],
    rotulo: (s, nv, ctx) => `${nv.vezes * ctx.quadrupede + ctx.forca}m`,
    extra: (s, ctx, nv) => `Deslocamento de escavação: ${nv.vezes * ctx.quadrupede + ctx.forca}m (${nv.vezes > 1 ? `2 × ${ctx.quadrupede}` : ctx.quadrupede} do quadrúpede ${ctx.tamanhoLabel} + Força ${ctx.forca}).`,
  },
  {
    id: "movimento-rapido", nome: "Movimento Rápido", grupo: "Movimento",
    desc: "A criatura consegue se mover rapidamente aumentando a distância que pode ser percorrida em um turno.",
    niveis: [{ custo: 2, texto: "A criatura pode se mover metade do deslocamento dela usando uma ação rápida." }],
  },
  {
    id: "baixa-mobilidade", nome: "Baixa Mobilidade", grupo: "Desvantagem",
    desc: "A criatura possui uma mobilidade muito ruim ou um de seus meios de deslocamento não é muito rápido.",
    niveis: [
      { custo: -1, texto: "Escolha um dos tipos de deslocamento da criatura, ela recebe -2 neste deslocamento.", menos: 2 },
      { custo: -2, texto: "A criatura recebe -5 no deslocamento escolhido.", menos: 5 },
      { custo: -3, texto: "A criatura recebe -8 no deslocamento escolhido.", menos: 8 },
    ],
    escolhas: [{ campo: "deslocamento", tipo: "um", rotulo: "Deslocamento", lista: Object.keys(DESLOCAMENTOS) }],
    rotulo: (s, nv) => `${rotuloDe(s.deslocamento)} −${nv.menos}`,
    // O terrestre é o Deslocamento da ficha; os outros, só o texto.
    efeitos: (s, ctx, nv) => (s.deslocamento === "terrestre" ? [efeito("stat", "deslocamento", -nv.menos, `Baixa Mobilidade: −${nv.menos} no deslocamento`)] : []),
    repetivel: true,
  },

  /* ----- Sentidos ----- */
  {
    id: "visao-escuro", nome: "Visão no Escuro", grupo: "Sentidos",
    desc: "Uma criatura com esse traço não precisa de fontes de luz para detectar as criaturas e objetos a seu redor. Ela é capaz de detectar criaturas mesmo em lugares escuros.",
    niveis: [
      { custo: 1, texto: "Visão no Escuro (10m).", metros: 10 },
      { custo: 2, texto: "Visão no Escuro (20m).", metros: 20 },
    ],
    rotulo: (s, nv) => `${nv.metros}m`,
    // Sistema 0.2.0: a visão no escuro de verdade no token, sempre ligada.
    efeitos: (s, ctx, nv) => [efeito("vision", "darkvision", nv.metros, `Visão no Escuro: enxerga no escuro até ${nv.metros}m`)],
  },
  {
    id: "visao-verdade", nome: "Visão da Verdade", grupo: "Sentidos",
    desc: "Uma criatura com esse traço não precisa de fontes de luz para detectar as criaturas e objetos a seu redor. Ela pode também detectar criaturas invisíveis e discernir ilusões sem ter que realizar rolagem alguma.",
    niveis: [
      { custo: 2, texto: "Visão da Verdade (10m).", metros: 10 },
      { custo: 3, texto: "Visão da Verdade (20m).", metros: 20 },
    ],
    rotulo: (s, nv) => `${nv.metros}m`,
    // Enxerga no escuro e vê o invisível (as ilusões, a mesa arbitra).
    efeitos: (s, ctx, nv) => [
      efeito("vision", "darkvision", nv.metros, `Visão da Verdade: enxerga no escuro até ${nv.metros}m`),
      efeito("condition", "vendo_invisivel", "0", "Visão da Verdade: vê o invisível"),
    ],
  },
  {
    id: "faro-agucado", nome: "Faro Aguçado", grupo: "Sentidos",
    desc: "A criatura tem um faro apurado, permitindo encontrar criaturas e objetos com mais facilidade, através de cheiros.",
    niveis: [{ custo: 1, texto: "A criatura recebe 1D em rolagens para encontrar criaturas e objetos através do faro." }],
  },
  {
    id: "sentido-sismico", nome: "Sentido Sísmico Natural", grupo: "Sentidos",
    desc: "Uma criatura com esse traço, quando em contato com uma determinada superfície, detecta automaticamente quaisquer criaturas em contato com a mesma, a uma distância igual ao dobro da sua percepção.",
    niveis: [
      { custo: 1, texto: "Tipo de superfície específica." },
      { custo: 2, texto: "Qualquer superfície sólida." },
    ],
    escolhas: [{ campo: "superficie", tipo: "texto", rotulo: "Superfície (no nível 1)", opcional: true }],
    rotulo: (s, nv) => (nv.custo === 2 ? "qualquer superfície" : s.superficie),
    extra: (s, ctx) => `Alcance: ${2 * ctx.percepcao}m (o dobro da Percepção).`,
    // Ligue quando a criatura estiver em contato com a superfície: o token
    // passa a "ver" pelo chão (o modo sísmico do Foundry), no dobro da
    // Percepção; desligado, volta à visão de antes (a mais recente manda).
    ativavel: true,
    efeitos: () => [efeito("vision", "tremorsense", "2*@percepcao", "Sentido Sísmico: percebe pelo chão até o dobro da Percepção")],
  },
  {
    id: "sentir-criaturas", nome: "Sentir Criaturas", grupo: "Sentidos",
    desc: "A criatura pode sentir outras criaturas a um determinado alcance.",
    niveis: [
      { custo: 1, texto: "Detecta um tipo de criatura específica a uma quantidade de metros igual a Nível x Percepção." },
      { custo: 2, texto: "Detecta qualquer criatura a uma quantidade de metros igual a Nível x Percepção." },
    ],
    escolhas: [{ campo: "tipoCriatura", tipo: "um", rotulo: "Tipo de criatura (no nível 1)", lista: Object.keys(ROTULO_DO_TIPO), opcional: true }],
    rotulo: (s, nv) => (nv.custo === 2 ? "qualquer criatura" : rotuloDe(s.tipoCriatura)),
    extra: (s, ctx) => `Alcance: ${Math.max(1, ctx.nivel) * ctx.percepcao}m (Nível × Percepção).`,
  },
  {
    id: "telepatia", nome: "Telepatia", grupo: "Sentidos",
    desc: "A criatura pode falar telepaticamente com outras criaturas, mas elas ainda precisam ser capazes de falar o idioma dela para entendê-la.",
    niveis: [
      { custo: 0, texto: "A criatura pode se comunicar por telepatia até 15m.", metros: 15 },
      { custo: 1, texto: "A criatura pode se comunicar por telepatia até 50m.", metros: 50 },
    ],
    rotulo: (s, nv) => `${nv.metros}m`,
  },
  {
    id: "camuflagem", nome: "Camuflagem", grupo: "Sentidos",
    desc: "A criatura possui uma aparência que se assemelha muito ao ambiente ou uma coloração que se mescla a do seu habitat.",
    niveis: [{ custo: 1, texto: "A criatura pode se esconder mesmo sem cobertura." }],
  },
  {
    id: "luz-propria", nome: "Luz Própria", grupo: "Sentidos",
    desc: "A criatura emite luz a partir de seu corpo, criando uma área iluminada ao seu redor.",
    niveis: [{ custo: 0, texto: "A criatura emite uma luz com raio de alcance igual ao dobro do seu nível. Ela recebe -4 em rolagens para se esconder." }],
    extra: (s, ctx) => `Raio da luz: ${2 * ctx.nivel}m.`,
    // A luz de verdade no token (sistema 0.2.0), que cresce com o nível.
    efeitos: () => [efeito("light", "pulse", "2*@nivel", "Luz Própria: emite luz (raio = 2 × Nível)",
      { lightDim: "", lightColor: "", lightAlpha: "0.35", lightSpeed: "2", lightIntensity: "3" })],
  },

  /* ----- Natureza ----- */
  {
    id: "territorial", nome: "Territorial", grupo: "Natureza",
    desc: "Quando a criatura luta para defender seu território, ela usa tudo de si.",
    niveis: [{ custo: 1, texto: "Quando a criatura luta para proteger seu território, ela recebe um bônus de +1 nas rolagens de ataque e defesa." }],
    // Ligado na ficha quando ela defende o território.
    ativavel: true,
    efeitos: () => [efeito("bonus", "attack", "1", "Territorial: +1 nos ataques"), efeito("bonus", "defense", "1", "Territorial: +1 nas defesas")],
  },
  {
    id: "vinculo-arcano", nome: "Vínculo Arcano", grupo: "Natureza",
    desc: "Escolha uma palavra arcana. A criatura possui uma forte ligação com a palavra arcana escolhida. Este traço pode ser aplicado mais de uma vez à mesma criatura. Cada vez que for aplicado, escolha uma palavra arcana diferente.",
    niveis: [{ custo: 2, texto: "A criatura pode conjurar magias compostas por essa palavra arcana mesmo sem possuir a habilidade necessária. Ela também não precisa de componentes gestuais, materiais ou foco quando conjura magias acima do círculo menor, compostas pela palavra escolhida." }],
    escolhas: [{ campo: "palavra", tipo: "um", rotulo: "Palavra arcana", lista: PALAVRAS }],
    rotulo: (s) => s.palavra,
    repetivel: true,
  },
  {
    id: "anfibio", nome: "Anfíbio", grupo: "Natureza",
    desc: "A criatura pode respirar embaixo d'água sem nenhuma dificuldade ou penalidade.",
    niveis: [{ custo: 0, texto: "A criatura pode ficar submersa em superfícies aquáticas sem sofrer nenhum dano." }],
  },
  {
    id: "condicao-constante", nome: "Condição Constante", grupo: "Natureza",
    desc: "A criatura está constantemente sob efeito de uma condição.",
    niveis: [
      { custo: -3, texto: "Escolha uma condição: Atordoado, Dano Contínuo, Dominado, Enfeitiçado, Enfraquecido, Inconsciente ou Paralisado.", lista: CONDICOES_GRAVES },
      { custo: -2, texto: "Escolha uma condição: Abalado, Agarrado, Caído, Cego, Exausto, Imobilizado, Indefeso, Lento, Pasmo ou Surdo.", lista: CONDICOES_LEVES },
      { custo: 2, texto: "Escolha uma condição: Invisível, Intangível ou Regeneração.", lista: CONDICOES_BOAS },
    ],
    escolhas: [{ campo: "condicao", tipo: "um", rotulo: "Condição" }],
    rotulo: (s) => rotuloDe(s.condicao),
    // A Regeneração: o efeito do sistema, sempre valendo.
    efeitos: (s) => (s.condicao === "regeneracao" ? [regeneracaoDoTraco("Condição Constante")] : []),
    repetivel: true,
  },
  {
    id: "condicao-circunstancial", nome: "Condição Circunstancial", grupo: "Natureza",
    desc: "A criatura fica sob efeito da condição escolhida quando está em uma situação específica.",
    niveis: [
      { custo: -2, texto: "Escolha uma condição: Atordoado, Dano Contínuo, Dominado, Enfeitiçado, Enfraquecido, Inconsciente ou Paralisado.", lista: CONDICOES_GRAVES },
      { custo: -1, texto: "Escolha uma condição: Abalado, Agarrado, Caído, Cego, Exausto, Imobilizado, Indefeso, Lento, Pasmo ou Surdo.", lista: CONDICOES_LEVES },
      { custo: 1, texto: "Escolha uma condição: Invisível, Intangível ou Regeneração.", lista: CONDICOES_BOAS },
    ],
    escolhas: [
      { campo: "condicao", tipo: "um", rotulo: "Condição" },
      { campo: "situacao", tipo: "texto", rotulo: "Situação" },
    ],
    rotulo: (s) => [rotuloDe(s.condicao), s.situacao].filter(Boolean).join(" — "),
    // A Regeneração: o efeito do sistema, num traço ligável — liga quando a
    // situação acontece.
    efeitos: (s) => (s.condicao === "regeneracao" ? [regeneracaoDoTraco("Condição Circunstancial")] : []),
    ativavel: (s) => s.condicao === "regeneracao",
    repetivel: true,
  },
  {
    id: "sem-vida", nome: "Sem Vida", grupo: "Natureza",
    desc: "A criatura não é realmente viva. Por isso, é impossível que ela recupere pontos de vida ou mesmo que tenha eles drenados dela.",
    niveis: [{ custo: -1, texto: "A criatura não pode recuperar pontos de vida através de cuidados médicos, descanso, remédios, magias ou itens que curam pontos de vida." }],
  },
  {
    id: "impuro", nome: "Impuro", grupo: "Natureza",
    desc: "Magias do círculo de vitae ferem a criatura.",
    niveis: [{ custo: -1, texto: "Quando a criatura é afetada pelo efeito de uma magia do círculo de vitae que cure pontos de vida, ela não recebe cura e ainda sofre dano bruto radiante equivalente aos pontos de vida que seriam curados." }],
  },
  {
    id: "destruicao-total", nome: "Destruição Total", grupo: "Natureza",
    desc: "A criatura é completamente destruída quando derrotada.",
    niveis: [{ custo: 0, texto: "A criatura não fica morrendo quando chega a 0 pontos de vida. Em vez disso, ela é completamente destruída." }],
  },

  /* ----- Desvantagens ----- */
  {
    id: "vulnerabilidade", nome: "Vulnerabilidade", grupo: "Desvantagem",
    desc: "Quando uma criatura com esse traço sofre dano bruto do tipo especificado, ela sofre dano adicional de mesmo tipo igual a 4 menos metade do seu nível. Uma criatura não pode ter proteção e vulnerabilidade ao mesmo tipo de dano.",
    niveis: [
      { custo: -1, texto: "Escolha um tipo de dano: Ácido, Energia, Fogo, Frio, Necrótico, Psíquico, Radiante, Raio, Sonoro e Veneno.", n: 1 },
      { custo: -2, texto: "Escolha até três tipos de dano, em vez de um.", n: 3 },
      { custo: -3, texto: "Escolha até cinco tipos de dano, em vez de um.", n: 5 },
    ],
    escolhas: [{ campo: "danos", tipo: "multi", rotulo: "Tipos de dano", lista: DANOS_ENERGIA }],
    rotulo: (s) => lista(s.danos),
    efeitos: (s) => (s.danos ?? []).map((d) => efeito("vuln", "all", "4-floor(@nivel/2)", `Vulnerabilidade: ${rotuloDe(d)} (4 − metade do nível)`, { damageType: d })),
  },
  {
    id: "vulnerabilidade-maior", nome: "Vulnerabilidade Maior", grupo: "Desvantagem",
    desc: "Quando uma criatura com esse traço sofre dano bruto do tipo especificado, ela sofre dano adicional de mesmo tipo igual a 4 menos metade do seu nível. Uma criatura não pode ter proteção e vulnerabilidade ao mesmo tipo de dano.",
    niveis: [
      { custo: -2, texto: "Escolha um tipo de dano: Corte, Concussão ou Perfuração.", n: 1 },
      { custo: -3, texto: "Escolha dois tipos de dano, em vez de um.", n: 2 },
      { custo: -4, texto: "A criatura é vulnerável aos três tipos de dano.", n: 3 },
    ],
    escolhas: [{ campo: "danos", tipo: "multi", rotulo: "Tipos de dano", lista: DANOS_FISICOS }],
    rotulo: (s) => lista(s.danos),
    efeitos: (s) => (s.danos ?? []).map((d) => efeito("vuln", "all", "4-floor(@nivel/2)", `Vulnerabilidade Maior: ${rotuloDe(d)} (4 − metade do nível)`, { damageType: d })),
  },
  {
    id: "atributos-inferiores", nome: "Atributos Inferiores", grupo: "Desvantagem",
    desc: "A criatura possui menos pontos de atributo que as demais de seu desafio. Essa penalidade deve ser aplicada depois de distribuídos os pontos, respeitando o limite máximo para cada atributo.",
    niveis: [
      { custo: -1, texto: "A criatura possui 2 pontos a menos de Percepção.", lista: ["percepcao"] },
      { custo: -2, texto: "A criatura possui 2 pontos a menos de Mente ou Vigor.", lista: ["mente", "vigor"] },
      { custo: -3, texto: "A criatura possui 2 pontos a menos de Força ou Agilidade.", lista: ["forca", "agilidade"] },
    ],
    escolhas: [{ campo: "atributo", tipo: "um", rotulo: "Atributo" }],
    rotulo: (s) => (s.atributo ? `${rotuloDe(s.atributo)} −2` : ""),
    repetivel: true,
  },
  {
    id: "aptidoes-inferiores", nome: "Aptidões Inferiores", grupo: "Desvantagem",
    desc: "A criatura possui menos habilidades que uma criatura de mesmo nível que ela. Você pode atribuir este traço à criatura mais de uma vez.",
    niveis: [{ custo: -1, texto: "A criatura possui 30 pontos a menos de habilidades para gastar." }],
    repetivel: true,
  },
  {
    id: "cego-sob-luz", nome: "Cego Sob a Luz", grupo: "Desvantagem",
    desc: "A criatura fica cega sob qualquer fonte de luz.",
    niveis: [
      { custo: -2, texto: "A criatura fica cega sob a luz do dia." },
      { custo: -3, texto: "A criatura fica cega sob qualquer fonte de luz." },
    ],
  },
  {
    id: "aversao-luz", nome: "Aversão à Luz do Dia", grupo: "Desvantagem",
    desc: "A criatura sofre de alguma forma quando exposta a luz do dia.",
    niveis: [
      { custo: -1, texto: "A criatura sofre um desses efeitos quando exposta a luz do dia: Cego, Enfraquecido, Pasmo.", lista: ["cego", "enfraquecido", "pasmo"] },
      { custo: -2, texto: "A criatura sofre um desses efeitos quando exposta a luz do dia: Atordoado ou Dano Contínuo Radiante.", lista: ["atordoado", "dano_continuo"] },
    ],
    escolhas: [{ campo: "condicao", tipo: "um", rotulo: "Efeito" }],
    rotulo: (s) => rotuloDe(s.condicao),
  },
  {
    id: "dependente-habitat", nome: "Dependente de Habitat", grupo: "Desvantagem",
    desc: "Defina um tipo de ambiente como habitat da criatura. Ela sofre algo ruim quando deixa o seu habitat.",
    niveis: [
      { custo: -1, texto: "A criatura não pode se mover ao deixar o habitat." },
      { custo: -2, texto: "A criatura perde 1 ponto de vida no começo de cada turno dela, ao deixar o habitat." },
      { custo: -3, texto: "A criatura é destruída se deixar o habitat." },
    ],
    escolhas: [{ campo: "habitat", tipo: "texto", rotulo: "Habitat" }],
    rotulo: (s) => s.habitat,
  },
];

/** Os traços pelo id. */
export const TRACO = Object.fromEntries(TRACOS.map((t) => [t.id, t]));

/** Os grupos, na ordem da janela. */
export const GRUPOS_DE_TRACOS = ["Defesa", "Ataque", "Movimento", "Sentidos", "Natureza", "Desvantagem"];

/* ------------------------------------------------------------------ */
/*  Tipos e origens                                                    */
/* ------------------------------------------------------------------ */

/** Dragão: o elemento escolhe a imunidade e a palavra do vínculo arcano, juntos. */
export const ELEMENTOS_DO_DRAGAO = {
  fogo: { label: "Fogo (ignis)", dano: "fogo", palavra: "ignis" },
  frio: { label: "Frio (glacios)", dano: "frio", palavra: "glacios" },
  raio: { label: "Raio (fulgur)", dano: "raio", palavra: "fulgur" },
  acido: { label: "Ácido (acida)", dano: "acido", palavra: "acida" },
  veneno: { label: "Veneno (nóxia)", dano: "veneno", palavra: "noxia" },
};
/** Fada: a palavra do vínculo arcano. */
export const PALAVRAS_DA_FADA = ["carmo", "devena", "noxia", "acida", "lumo", "traumato"];

const CONDICOES_DOS_MORTOS = ["abalado", "atordoado", "enfeiticado", "inconsciente", "exausto", "enfraquecido", "pasmo"];

/**
 * Os tipos de criatura (ids do sistema: CONFIG.LIGEIA.creatureTypes). pv/pm:
 * os bônus (o humanoide, os da vocação). tracos(escolha): os traços que o
 * tipo dá de graça — { id, nivel (índice), ...escolhas }.
 */
export const TIPOS = {
  aberracao: {
    label: "Aberrações", pv: 2, pm: 2,
    desc: "Uma criatura que possua uma anatomia bizarra, características estranhas, mente alienígena e habilidades sobrenaturais.",
    tracos: () => [{ id: "visao-escuro", nivel: 1 }, { id: "anatomia-complexa", nivel: 0 }],
  },
  besta: {
    label: "Bestiais", pv: 2, pm: 0,
    desc: "Uma criatura que possua alguma característica animal ou monstruosa, alguns são semelhantes a humanoides, mas com aspectos monstruosos evidentes. Alguns possuem habilidades mágicas.",
    tracos: () => [{ id: "visao-escuro", nivel: 0 }, { id: "territorial", nivel: 0 }],
  },
  construto: {
    label: "Constructos", pv: 3, pm: 0, origem: "artificial",
    desc: "Um objeto animado ou uma criatura inorgânica. Todos os constructos têm Origem Artificial.",
    especial: "Faça uma rolagem adicional de Equipamentos Mágicos para cada criatura deste tipo em um encontro.",
    tesouro: ["Equipamentos Mágicos"],
    tracos: () => [
      { id: "visao-escuro", nivel: 1 },
      { id: "imunidade-condicao", nivel: 2, condicoes: ["cego", "surdo", "enfraquecido", "exausto", "atordoado", "inconsciente", "pasmo"] },
      { id: "sem-vida", nivel: 0 },
      { id: "imunidade-dano", nivel: 2, danos: ["veneno", "necrotico", "radiante"] },
      { id: "imunidade-sono", nivel: 0 }, { id: "imunidade-fome", nivel: 0 }, { id: "anatomia-complexa", nivel: 0 },
      { id: "resistencia-implacavel", nivel: 2, atributo: "vigor" }, { id: "protecao-magia", nivel: 0 },
      { id: "destruicao-total", nivel: 0 },
    ],
  },
  dragao: {
    label: "Dragões", pv: 4, pm: 3, escolha: "elemento",
    desc: "Criaturas reptilianas, normalmente aladas e com capacidade de conjurar magias.",
    especial: "Faça uma rolagem adicional de Bens, Consumíveis Mágicos e Equipamentos Mágicos para cada criatura deste tipo em um encontro.",
    tesouro: ["Bens", "Consumíveis Mágicos", "Equipamentos Mágicos"],
    tracos: (escolha) => {
      const el = ELEMENTOS_DO_DRAGAO[escolha];
      return [
        { id: "visao-escuro", nivel: 1 },
        { id: "imunidade-dano", nivel: 0, danos: el ? [el.dano] : [] },
        { id: "imunidade-condicao", nivel: 0, condicoes: ["paralisado"] },
        { id: "imunidade-sono", nivel: 0 },
        { id: "vinculo-arcano", nivel: 0, palavra: el?.palavra ?? "" },
        { id: "protecao-magia", nivel: 0 },
        { id: "armadura-natural", nivel: 2 },
      ];
    },
  },
  fada: {
    label: "Fadas", pv: 1, pm: 3, origem: "faerian", escolha: "palavra",
    desc: "Criaturas semelhantes a humanoides, com habilidades arcanas e uma forte ligação com a natureza. Todas as fadas têm Origem Faérian.",
    tracos: (escolha) => [{ id: "visao-escuro", nivel: 0 }, { id: "vinculo-arcano", nivel: 0, palavra: PALAVRAS_DA_FADA.includes(escolha) ? escolha : "" }],
  },
  gigante: {
    label: "Gigantes", pv: 2, pm: 1,
    desc: "Criaturas semelhantes a humanoides, mas de tamanho muito maior e com uma força descomunal.",
    tracos: () => [{ id: "visao-escuro", nivel: 0 }, { id: "escalar", nivel: 0 }],
  },
  extraplanar: {
    label: "Extraplanares", pv: 2, pm: 2,
    desc: "São criaturas que pertencem a outro plano. Normalmente são compostas pela essência do plano de onde vieram.",
    tracos: () => [{ id: "imunidade-fome", nivel: 0 }, { id: "destruicao-total", nivel: 0 }],
  },
  fera: {
    label: "Feras", pv: 3, pm: 0,
    desc: "Seres vivos não humanoides e não mágicos, de pouco intelecto e corrupção neutra, sem capacidade de fala e de aprender idiomas.",
    tracos: () => [{ id: "territorial", nivel: 0 }],
  },
  humanoide: {
    label: "Humanoides", pv: 0, pm: 0, vocacao: true,
    desc: "Criaturas normalmente com pernas, braços e tronco, ou com braços e tronco. Raramente possuem alguma habilidade sobrenatural e costumam viver em sociedade. Humanoides possuem obrigatoriamente uma vocação e comprar habilidades fora da lista dela custa a eles o triplo do preço.",
    nota: "PV e PM bônus de acordo com a vocação. A maioria dos humanoides possui traços únicos.",
    tracos: () => [],
  },
  inseto: {
    label: "Insetos", pv: 2, pm: 0,
    desc: "Criaturas artrópodes, vermes e invertebrados similares se encaixam nesse tipo de criatura. Normalmente possuem pouco intelecto.",
    tracos: () => [{ id: "imunidade-condicao", nivel: 1, condicoes: ["abalado", "atordoado", "enfeiticado", "pasmo"] }, { id: "territorial", nivel: 0 }],
  },
  morto_vivo: {
    label: "Mortos-Vivos", pv: 4, pm: 2,
    desc: "São criaturas que eram vivas, morreram e de alguma forma retornaram ao mundo dos vivos, seja em sua forma material ou espiritual.",
    especial: "Faça uma rolagem adicional de Equipamentos Mágicos para cada criatura deste tipo em um encontro.",
    tesouro: ["Equipamentos Mágicos"],
    tracos: () => [
      { id: "sem-vida", nivel: 0 }, { id: "imunidade-dano", nivel: 1, danos: ["veneno", "necrotico"] },
      { id: "imunidade-sono", nivel: 0 }, { id: "imunidade-fome", nivel: 0 },
      { id: "resistencia-implacavel", nivel: 2, atributo: "vigor" },
      { id: "imunidade-condicao", nivel: 2, condicoes: CONDICOES_DOS_MORTOS },
      { id: "destruicao-total", nivel: 0 }, { id: "impuro", nivel: 0 },
    ],
  },
  planta: {
    label: "Plantas", pv: 2, pm: 0,
    desc: "São criaturas vegetais que possuem organismos semelhantes aos das plantas comuns. No entanto, são providas de um intelecto e capacidades que as plantas comuns não possuem.",
    tracos: () => [
      { id: "imunidade-condicao", nivel: 2, condicoes: CONDICOES_DOS_MORTOS },
      { id: "anatomia-complexa", nivel: 0 }, { id: "imunidade-dano", nivel: 0, danos: ["veneno"] },
    ],
  },
};

/** As origens das criaturas. */
export const ORIGENS = {
  aagn: { label: "Aagn", desc: "Criaturas que se originaram dos anjos destituídos. As criaturas mais comuns dessa origem são os humanos, pequeninos e dragões." },
  abissal: { label: "Abissal", desc: "Criaturas que se originaram dos anjos caídos do abismo. As criaturas mais comuns dessa origem são os demônios, algumas aberrações e alguns mortos-vivos. Criaturas de origem abissal não podem ter herança Abissal." },
  artificial: { label: "Artificial", desc: "Cuja origem não é nascida e sim criada. As criaturas mais comuns dessa origem são os constructos e mortos-vivos. Criaturas de origem artificial não podem ter herança." },
  caled: { label: "Caled", desc: "Criaturas que se originaram dos deuses titânicos caled. As criaturas mais comuns dessa origem são os gigantes, drauz e anões." },
  entropica: { label: "Entrópica", desc: "Cuja origem vem da entropia, do caos. Criaturas mais comuns desse tipo são os slaads e ishins. Criaturas de origem entrópica não podem ter herança entrópica." },
  faerian: { label: "Faérian", desc: "Criaturas que se originam dos deuses faérian. As criaturas mais comuns dessa origem são os elfos, os gnomos, algumas feras, algumas plantas e as fadas." },
  gobel: { label: "Gobel", desc: "Criaturas originadas dos deuses titânicos gobel. As criaturas mais comuns dessa origem são os goblins, hobgoblins e bugbears." },
  infernal: { label: "Infernal", desc: "Criaturas que se originam dos anjos caídos do inferno. As criaturas mais comuns dessa origem são os diabos e alguns elementais. Criaturas de origem infernal não podem ter herança infernal." },
  natural: { label: "Natural", desc: "Que tiveram sua origem em Altar, criados pela deusa da natureza. As criaturas mais comuns dessa origem são as feras e plantas." },
  primordial: { label: "Primordial", desc: "Criaturas que se originam dos deuses primordiais. As criaturas mais comuns dessa origem são os elementais e os yerazi. Criaturas de origem primordial não podem ter herança elemental." },
  solari: { label: "Solari", desc: "Criaturas que se originam dos arcanjos de Lohanost. As criaturas mais comuns dessa origem são os anjos e devas. Criaturas de origem solari não podem ter herança celestial." },
  umberham: { label: "Umberham", desc: "Criaturas que se originam dos deuses umberham. As criaturas mais comuns dessa origem são os orcs." },
  umbral: { label: "Umbral", desc: "Criaturas que se originam da escuridão da deusa Sigh. As criaturas mais comuns dessa origem são as sombras e alguns mortos-vivos. Criaturas de origem umbral não podem ter herança sombria." },
};
