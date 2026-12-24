/**
 * LIGEIA — CRIAÇÃO DE ARMADILHAS: as regras (pedido de 22/12)
 * ===========================================================================
 * O Guia de Armadilhas (Dinho Reis — Playtest 1.54, 29/01/2019) em funções
 * puras, sem nada do Foundry: os testes as usam direto.
 *
 *   1. o DESAFIO decide a rolagem de ataque, o dano e as dificuldades para
 *      perceber, desarmar e interagir (Características das Armadilhas por
 *      Desafio);
 *   2. o TIPO — mecânica, mágica ou ameaça natural — decide os danos, as
 *      defesas, as habilidades que valem para perceber, desarmar e preparar,
 *      e o atributo de desarmar;
 *   3. a FREQUÊNCIA: ação única (age uma vez) ou contínua (a cada rodada);
 *   4. a DEFESA que o ataque mira; 5. o tipo de DANO (ou sem dano);
 *      6. ALVO ou ÁREA (o dano da tabela muda);
 *   7. CONDIÇÕES E EFEITOS (opcional): duram até o fim da cena, e um
 *      atributo os anula — ou duram além da cena (só cuidados médicos ou
 *      magia);
 *   8. o TEMPO de preparo, pelo Desafio, e as habilidades da rolagem (a
 *      ameaça natural não se prepara); 9. o CUSTO: o material e, na mágica,
 *      os PMs.
 *
 * O XP do guia (o "Desafio de XP") ficou de fora a pedido (23/12): a mesa
 * distribui o XP de outro jeito. A armadilha vira um EQUIPAMENTO (categoria "Armadilha") com
 * a ficha dela na descrição — no formato da Lista de Armadilhas do guia — e
 * as ações: o ataque da armadilha (o bônus fixo, sem atributo de quem a
 * tem), preparar (armar), desarmar e colocar no mapa (pedido de 23/12: a
 * armadilha fica no mapa e quem entra rola Percepção — armadilhas-mapa.mjs).
 *
 * PLANTAR (pedidos de 24/12, 01:03 a 01:05): pôr a armadilha no mapa pede
 * uma rolagem — o atributo de preparar, com as mesmas habilidades — contra
 * uma dificuldade fixa que parte da de PERCEBER do Desafio (o que é difícil
 * de achar é difícil de esconder). A ÁREA mexe nas duas, em sentidos
 * opostos — +1 para plantar e −1 para perceber (grande, é mais difícil de
 * esconder e mais fácil de notar) —: no CÍRCULO, a cada 3m inteiros de
 * raio; no RETÂNGULO, a cada 6 m² inteiros (01:32; na 0.44.0 eram os m² de
 * verdade, a cada 3 m², nos dois). DUAS DEFESAS tiram 1 da de plantar. Na
 * falha, ela vai para o mapa À VISTA DE TODOS (armadilhas-mapa.mjs). A
 * ameaça natural ninguém planta: vai sem rolagem. A de plantar parte da
 * própria de Perceber do Desafio — 9 no Desafio 1–3 (02:29; de 01:49 a
 * 02:17, 2 abaixo dela: 7) —, e cada
 * CONDIÇÃO E EFEITO soma, pelo quão forte é (como o preço dos efeitos do
 * veneno): +1 (Lento, Surdo, Abalado...) a +5 (Dominado, Transforma) — e o
 * Inconsciente, +10 (02:17); o que dura além da cena, +1 a mais. O DANO se
 * escolhe (02:15): de 1 até o da tabela, ou sem dano; cada ponto a menos
 * tira 1 da de plantar (sem dano, o da tabela inteiro). DESARMAR (02:43) é
 * sempre a mesma de plantar — e armar (preparar), que o guia põe contra a
 * de desarmar, também; a ameaça natural, que ninguém planta, fica com a de
 * desarmar da tabela.
 */

import { novaAcao, novoApplies } from "./spellforge.mjs";
import { classificarItem } from "./classes.mjs";
import { vincularItem } from "./vinculos.mjs";
import { MECANISMOS_DE_ARMADILHA } from "./animacoes.mjs";

const MODULE_ID = "ligeia-livro-do-jogador";

/* ------------------------------------------------------------------ */
/*  As tabelas do guia                                                 */
/* ------------------------------------------------------------------ */

/**
 * Características das Armadilhas por Desafio: dificuldade para perceber,
 * desarmar e interagir; o dano da ação única e da contínua, em alvo e em
 * área; a faixa da rolagem de ataque.
 */
export const CARACTERISTICAS = Object.freeze([
  { de: 1, ate: 3, perceber: 9, desarmar: 8, interagir: 10, unica: { alvo: 3, area: 2 }, continua: { alvo: 1, area: 0 }, ataque: [3, 5] },
  { de: 4, ate: 5, perceber: 10, desarmar: 10, interagir: 11, unica: { alvo: 4, area: 3 }, continua: { alvo: 2, area: 1 }, ataque: [6, 7] },
  { de: 6, ate: 7, perceber: 11, desarmar: 11, interagir: 12, unica: { alvo: 4, area: 3 }, continua: { alvo: 2, area: 1 }, ataque: [8, 9] },
  { de: 8, ate: 9, perceber: 12, desarmar: 12, interagir: 14, unica: { alvo: 5, area: 4 }, continua: { alvo: 3, area: 2 }, ataque: [9, 10] },
  { de: 10, ate: 11, perceber: 13, desarmar: 13, interagir: 15, unica: { alvo: 5, area: 4 }, continua: { alvo: 3, area: 2 }, ataque: [10, 11] },
  { de: 12, ate: 13, perceber: 14, desarmar: 14, interagir: 17, unica: { alvo: 6, area: 5 }, continua: { alvo: 4, area: 3 }, ataque: [11, 12] },
  { de: 14, ate: 16, perceber: 15, desarmar: 15, interagir: 18, unica: { alvo: 6, area: 5 }, continua: { alvo: 4, area: 3 }, ataque: [12, 13] },
  { de: 17, ate: 20, perceber: 16, desarmar: 16, interagir: 20, unica: { alvo: 7, area: 6 }, continua: { alvo: 5, area: 4 }, ataque: [14, 15] },
  { de: 21, ate: Infinity, perceber: 17, desarmar: 17, interagir: 21, unica: { alvo: 7, area: 6 }, continua: { alvo: 5, area: 4 }, ataque: [16, 16] },
]);

/** Custos de Preparação de Armadilhas: o material (em Vo, moedas de ouro) e os PMs (só nas mágicas). */
export const CUSTOS = Object.freeze([
  { de: 1, ate: 3, vo: 50, pm: 1 }, { de: 4, ate: 5, vo: 150, pm: 2 }, { de: 6, ate: 7, vo: 500, pm: 3 },
  { de: 8, ate: 9, vo: 1500, pm: 4 }, { de: 10, ate: 11, vo: 3000, pm: 5 }, { de: 12, ate: 13, vo: 5000, pm: 6 },
  { de: 14, ate: 16, vo: 7500, pm: 7 }, { de: 17, ate: 20, vo: 12000, pm: 8 }, { de: 21, ate: Infinity, vo: 20000, pm: 9 },
]);

/** O Desafio vai de 1 a 21 na janela: a tabela do guia para na linha 21+ (pedido de 23/12). */
export const DESAFIO_MIN = 1;
export const DESAFIO_MAX = 21;

/**
 * As formas da área: o CÍRCULO (o raio) e o RETÂNGULO (largura ×
 * comprimento — a linha personalizada do sistema, que, com 1,5m de largura,
 * é uma linha e, mais larga, um piso ou um corredor). Até a 0.34.0 o
 * retângulo se chamava "linha" (comprimento e largura): a receita antiga é
 * lida como retângulo.
 */
export const FORMAS_DA_AREA = Object.freeze({ circulo: "Círculo", retangulo: "Retângulo" });
export const formaValida = (f) => (f === "retangulo" || f === "linha" ? "retangulo" : "circulo");

export const ROTULO_DO_DANO = Object.freeze({
  acido: "Ácido", concussao: "Concussão", corte: "Corte", energia: "Energia", fogo: "Fogo", frio: "Frio",
  necrotico: "Necrótico", perfuracao: "Perfuração", psiquico: "Psíquico", radiante: "Radiante", raio: "Raio",
  sonico: "Sônico", veneno: "Veneno",
});
export const ROTULO_DO_ATRIBUTO = Object.freeze({
  forca: "Força", agilidade: "Agilidade", vigor: "Vigor", mente: "Mente", percepcao: "Percepção",
});
export const ROTULO_DA_DEFESA = Object.freeze({
  esquiva: "Esquiva", bloqueio: "Bloqueio", mente: "Mente", vigor: "Vigor", percepcao: "Percepção",
});

/**
 * Os TIPOS: os danos e as defesas que cada um pode usar, as habilidades que
 * valem para perceber, desarmar e preparar, o atributo de desarmar e o de
 * preparar (os da Lista de Armadilhas do guia).
 */
export const TIPOS = Object.freeze({
  mecanica: {
    nome: "Mecânica", icone: "icons/svg/hazard.svg", natureza: "natural",
    descricao: "Dispositivos de aço, cordas e madeira: disparam projéteis, movem chão, teto ou paredes, lançam lâminas ou bolas de ferro.",
    danos: ["concussao", "corte", "perfuracao"],
    defesas: ["esquiva", "bloqueio"],
    perceber: ["Alerta (A)", "Lidar com Armadilhas", "Explorador [Subterrâneos] (masmorras)"],
    desarmar: { atributos: ["agilidade"], habilidades: ["Lidar com Armadilhas", "Ofícios", "Explorador [Subterrâneos] (masmorras)"] },
    preparar: { atributo: "agilidade", habilidades: ["Lidar com Armadilhas", "Ofícios", "Explorador [Subterrâneos] (masmorras)"], pm: false },
    peso: 1,
    gatilho: "Entrar no espaço ocupado pela armadilha.",
  },
  magica: {
    nome: "Mágica", icone: "icons/svg/aura.svg", natureza: "magical",
    descricao: "Dispositivos únicos: estátuas encantadas, portas marcadas magicamente, pedestais com inscrições rúnicas.",
    danos: ["acido", "energia", "fogo", "frio", "necrotico", "psiquico", "radiante", "raio", "sonico", "veneno", "corte", "concussao", "perfuracao"],
    defesas: ["esquiva", "bloqueio", "mente", "vigor", "percepcao"],
    perceber: ["Alerta (A)", "Lidar com Armadilhas", "Conhecimento [Arcano]"],
    desarmar: { atributos: ["mente"], habilidades: ["Lidar com Armadilhas", "Conhecimento [Arcano]"] },
    preparar: { atributo: "mente", habilidades: ["Lidar com Armadilhas", "Conhecimento [Arcano]"], pm: true },
    peso: 1,
    gatilho: "Tocar o objeto encantado.",
  },
  natural: {
    nome: "Ameaça Natural", icone: "icons/svg/poison.svg", natureza: "natural",
    descricao: "Efeitos naturais de um lugar: fungos nocivos numa parede, um barranco prestes a desabar, uma árvore apodrecida prestes a cair.",
    danos: ["acido", "fogo", "frio", "raio", "sonico", "veneno", "corte", "concussao", "perfuracao"],
    defesas: ["esquiva", "bloqueio", "vigor", "percepcao"],
    perceber: ["Alerta (A)", "Lidar com Armadilhas", "Sobrevivência", "Conhecimento [Natureza]"],
    desarmar: { atributos: ["agilidade", "mente"], habilidades: ["Lidar com Armadilhas", "Sobrevivência", "Explorador [do terreno]"] },
    // Ameaças naturais não se preparam: são criadas pelo próprio ambiente.
    preparar: null,
    peso: 0,
    gatilho: "Entrar no espaço ocupado pela ameaça.",
  },
});

/**
 * Condições e Efeitos para Armadilhas. `magica` = só para armadilhas mágicas (¹ no guia); `cond`
 * = a condição do sistema que a armadilha aplica; `bonus` = a penalidade que
 * ela aplica (−1 por vez, "cada"); sem nenhum dos dois, o efeito fica no
 * texto da armadilha. `anula` = o atributo que a anula, por padrão.
 */
export const EFEITOS = Object.freeze([
  { id: "abalado", nome: "Abalado", cond: "abalado", anula: "mente" },
  { id: "agarrado", nome: "Agarrado", cond: "agarrado", anula: "forca" },
  { id: "atordoado", nome: "Atordoado", cond: "atordoado", anula: "mente" },
  { id: "caido", nome: "Caído", cond: "caido", anula: "", ateSeLevantar: true },
  { id: "cego", nome: "Cego", cond: "cego", anula: "vigor" },
  { id: "dano_continuo", nome: "Dano Contínuo", cond: "dano_continuo", anula: "vigor" },
  { id: "dominado", nome: "Dominado", cond: "dominado", anula: "mente", magica: true },
  { id: "enfeiticado", nome: "Enfeitiçado", cond: "enfeiticado", anula: "mente", magica: true },
  { id: "enfraquecido", nome: "Enfraquecido", cond: "enfraquecido", anula: "vigor", magica: true },
  { id: "exausto", nome: "Exausto", cond: "exausto", anula: "vigor" },
  { id: "imobilizado", nome: "Imobilizado", cond: "imobilizado", anula: "forca" },
  { id: "inconsciente", nome: "Inconsciente", cond: "inconsciente", anula: "vigor" },
  { id: "lento", nome: "Lento", cond: "lento", anula: "vigor" },
  { id: "paralisado", nome: "Paralisado", cond: "paralisado", anula: "vigor" },
  { id: "pasmo", nome: "Pasmo", cond: "pasmo", anula: "mente" },
  { id: "surdo", nome: "Surdo", cond: "surdo", anula: "vigor" },
  { id: "invoca", nome: "Invoca uma criatura", magica: true, anula: "" },
  { id: "ilusao", nome: "Cria uma ilusão de criatura", magica: true, anula: "" },
  { id: "anula_magia", nome: "Anula a magia na área", magica: true, anula: "" },
  { id: "obstaculos", nome: "Cria obstáculos de movimento", anula: "" },
  { id: "corrupcao", nome: "Aumenta a Corrupção", magica: true, anula: "" },
  { id: "cura_inimigos", nome: "Cura os inimigos", magica: true, anula: "" },
  { id: "alarme", nome: "Aciona um alarme", anula: "" },
  { id: "teleporta", nome: "Teleporta o alvo para outra área", magica: true, anula: "" },
  { id: "menos_ataque", nome: "−1 no ataque", magica: true, cada: true, bonus: "attack", anula: "mente" },
  { id: "menos_defesas", nome: "−1 nas defesas", magica: true, cada: true, bonus: "defense", anula: "mente" },
  { id: "copia", nome: "Cria uma cópia do alvo", magica: true, anula: "" },
  { id: "transforma", nome: "Transforma o alvo numa criatura de desafio igual ao nível dele", magica: true, anula: "" },
]);
export const EFEITO = Object.freeze(Object.fromEntries(EFEITOS.map((e) => [e.id, e])));

/**
 * As HABILIDADES que valem nas rolagens contra a armadilha, para a conta
 * automática (armadilhas-mapa.mjs): cada uma que a ficha tiver dá +1D —
 * "Você recebe 1D em rolagens para lidar com armadilhas" (Lidar com
 * Armadilhas), "1D em rolagens para perceber armadilhas" (Alerta, só no
 * Avançado). `prefixo` casa qualquer uma da família ("Explorador [do
 * terreno]": o terreno é o da ameaça). Os nomes de `TIPOS` são os da ficha
 * da armadilha; estes, os das habilidades do compêndio.
 */
export const PERICIAS = Object.freeze({
  // Plantar (24/12) vale as mesmas de preparar: quem sabe armar sabe esconder.
  mecanica: {
    perceber: [{ nome: "Alerta", nivel: "A" }, { nome: "Lidar com Armadilhas" }, { nome: "Explorador [Subterrâneos]" }],
    desarmar: [{ nome: "Lidar com Armadilhas" }, { nome: "Ofícios" }, { nome: "Explorador [Subterrâneos]" }],
    preparar: [{ nome: "Lidar com Armadilhas" }, { nome: "Ofícios" }, { nome: "Explorador [Subterrâneos]" }],
  },
  magica: {
    perceber: [{ nome: "Alerta", nivel: "A" }, { nome: "Lidar com Armadilhas" }, { nome: "Conhecimento [Arcano]" }],
    desarmar: [{ nome: "Lidar com Armadilhas" }, { nome: "Conhecimento [Arcano]" }],
    preparar: [{ nome: "Lidar com Armadilhas" }, { nome: "Conhecimento [Arcano]" }],
  },
  natural: {
    perceber: [{ nome: "Alerta", nivel: "A" }, { nome: "Lidar com Armadilhas" }, { nome: "Sobrevivência" }, { nome: "Conhecimento [Natureza]" }],
    desarmar: [{ nome: "Lidar com Armadilhas" }, { nome: "Sobrevivência" }, { prefixo: "Explorador [" }],
  },
});

/** Os tempos das interações (o "Ação:", "Rodada:" da Lista de Armadilhas). */
export const TEMPOS = Object.freeze({
  livre: "Livre", movimento: "Movimento", acao: "Ação", rodada: "Rodada", cena: "Cena", hora: "1 hora",
});

/* ------------------------------------------------------------------ */
/*  As contas                                                          */
/* ------------------------------------------------------------------ */

const inteiro = (v, padrao) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? n : padrao; };
/** O Desafio dentro dos limites da janela. */
export const desafioValido = (d) => Math.min(DESAFIO_MAX, Math.max(DESAFIO_MIN, inteiro(d, DESAFIO_MIN)));

/** A linha de Características das Armadilhas por Desafio. */
export function linhaDoDesafio(d) {
  const v = desafioValido(d);
  return CARACTERISTICAS.find((l) => v >= l.de && v <= l.ate) ?? CARACTERISTICAS.at(-1);
}

/** A faixa da rolagem de ataque do Desafio: os valores que a tabela permite. */
export function faixaDoAtaque(d) {
  const [min, max] = linhaDoDesafio(d).ataque;
  return Array.from({ length: max - min + 1 }, (_, i) => min + i);
}

/**
 * O ataque sugerido no Desafio: a faixa da tabela distribuída pela faixa de
 * Desafio (1 → +3, 2 → +4, 3 → +5; 14 → +12, 15 → +13; 21+ → +16).
 */
export function ataquePadrao(d) {
  const v = desafioValido(d);
  const l = linhaDoDesafio(v);
  const [min, max] = l.ataque;
  if (!Number.isFinite(l.ate) || l.ate === l.de) return min;
  return min + Math.round(((v - l.de) * (max - min)) / (l.ate - l.de));
}

/** O ataque da armadilha: o escolhido, se estiver na faixa do Desafio; senão, o sugerido. */
export function ataqueDaArmadilha(estado) {
  const escolhido = inteiro(estado?.ataque, null);
  return escolhido != null && faixaDoAtaque(estado?.desafio).includes(escolhido) ? escolhido : ataquePadrao(estado?.desafio);
}

/** O dano da TABELA no Desafio (mesmo sem dano escolhido): ação única ou contínua, alvo ou área. */
export function danoDaTabela(estado) {
  const l = linhaDoDesafio(estado?.desafio);
  return l[estado?.frequencia === "continua" ? "continua" : "unica"][estado?.alcance === "area" ? "area" : "alvo"];
}

/**
 * O dano da armadilha (0 sem dano): o ESCOLHIDO (pedido de 24/12, 02:15) —
 * de 1 até o da tabela; acima dele, ou sem escolha, o da tabela. Cada ponto
 * a menos tira 1 da dificuldade de plantar; sem dano, o da tabela inteiro.
 */
export function danoDaArmadilha(estado) {
  if (!estado?.dano) return 0;
  const tabela = danoDaTabela(estado);
  const v = danoEscolhido(estado.danoValor);
  return v == null || v >= tabela ? tabela : Math.max(1, v);
}

/** O dano escolhido, como número (null = nenhum: o da tabela). O inteiro() leria null e "" como 0. */
function danoEscolhido(v) { return v == null || v === "" ? null : inteiro(v, null); }

/** O custo de preparo do Desafio: { vo, pm } (os PMs só valem nas mágicas). */
export function custoDoPreparo(d) {
  const v = desafioValido(d);
  return CUSTOS.find((c) => v >= c.de && v <= c.ate) ?? CUSTOS.at(-1);
}

/** O tempo de preparo pelo Desafio (até 6, até 12, até 18, acima de 18). */
export function tempoDePreparo(d) {
  const v = desafioValido(d);
  if (v <= 6) return "de uma rodada a uma cena";
  if (v <= 12) return "de uma cena a uma hora";
  if (v <= 18) return "de uma hora a um dia";
  return "dias";
}

/** O nome da dificuldade, como na Lista de Armadilhas ("Normal - 10", "Épica - 17"). */
export function rotuloDaDificuldade(cd) {
  const n = inteiro(cd, 0);
  if (n <= 6) return "Muito Fácil";
  if (n <= 8) return "Fácil";
  if (n <= 11) return "Normal";
  if (n <= 13) return "Difícil";
  if (n <= 16) return "Muito Difícil";
  if (n <= 19) return "Épica";
  return "Extrema";
}

/** As condições e efeitos que valem no tipo (os ¹ só nas mágicas). */
export const efeitosDoTipo = (tipo) => EFEITOS.filter((e) => !e.magica || tipo === "magica");

/* ------------------------------------------------------------------ */
/*  Plantar e perceber: a área, as condições e as defesas (24/12)      */
/* ------------------------------------------------------------------ */

/** O lado de um espaço (a armadilha de alvo ocupa um: 1,5m × 1,5m = 2,25 m²). */
export const METROS_POR_ESPACO = 1.5;
/** No CÍRCULO, a cada 3m inteiros de raio: +1 para plantar e −1 para perceber (01:32). */
export const METROS_DE_RAIO_POR_PASSO = 3;
/** No RETÂNGULO, a cada 6 m² inteiros (largura × comprimento): +1 para plantar e −1 para perceber (01:32). */
export const METROS_QUADRADOS_POR_PASSO = 6;
/** Duas defesas em vez de uma: a dificuldade de plantar cai 1 (01:05). */
export const DUAS_DEFESAS_NO_PLANTAR = 1;
/** A dificuldade de perceber não cai abaixo de 1. */
export const PERCEBER_MIN = 1;
/**
 * Quanto a de plantar parte abaixo da de Perceber do Desafio: nada — 9 no
 * Desafio 1–3, 17 no 21+ (02:29). Na 0.46.0 e na 0.47.0 (01:49), 2 abaixo: 7.
 */
export const PLANTAR_ABAIXO_DE_PERCEBER = 0;
const ABAIXO_DA_046 = 2;

/**
 * O PESO DE CADA CONDIÇÃO E EFEITO NA DIFICULDADE DE PLANTAR (01:49): como o
 * preço dos efeitos do veneno, pelo quão forte ele é — o que é mais forte é
 * mais difícil de montar e esconder. As penalidades (−1 no ataque, −1 nas
 * defesas) pesam por ponto; o que dura além da cena pesa +1 a mais.
 */
export const PESO_NO_PLANTAR = Object.freeze({
  abalado: 1, agarrado: 1, imobilizado: 1, lento: 1, surdo: 1, dano_continuo: 1, alarme: 1, obstaculos: 1, ilusao: 1,
  menos_ataque: 1, menos_defesas: 1,
  caido: 2, enfraquecido: 2, exausto: 2, pasmo: 2, anula_magia: 2, corrupcao: 2, cura_inimigos: 2,
  cego: 3, enfeiticado: 3, invoca: 3, teleporta: 3,
  atordoado: 4, paralisado: 4, copia: 4,
  dominado: 5, transforma: 5,
  // O Inconsciente, sozinho: +10 (pedido de 24/12, 02:17; na 0.46.0, +5).
  inconsciente: 10,
});
/** Os pesos da 0.46.0 (o Inconsciente com +5): a migração precisa deles para achar o que ela escreveu. */
const PESO_DA_046 = Object.freeze({ ...PESO_NO_PLANTAR, inconsciente: 5 });
/** O que dura além da cena: +1 a mais. */
export const ALEM_DA_CENA_NO_PLANTAR = 1;

const numero = (v) => Math.max(0, Number(String(v ?? "").replace(",", ".")) || 0);

/** A área em m² (estado já acertado): o círculo (π r²), o retângulo (largura × comprimento) ou um espaço. */
function areaDe(s) {
  if (s.alcance !== "area") return METROS_POR_ESPACO ** 2;
  if (formaValida(s.forma) === "retangulo") return numero(s.largura) * numero(s.tamanho);
  return Math.PI * numero(s.tamanho) ** 2;
}

/** Os m² em palavras: "2,25", "7,07", "9", "13,5". */
export const metrosQuadrados = (a) => String(Number((Number(a) || 0).toFixed(2))).replace(".", ",");

/** O peso de um efeito escolhido: o dele (por ponto, nas penalidades), +1 se dura além da cena. */
function pesoDe(sel, pesos = PESO_NO_PLANTAR) {
  const def = EFEITO[sel?.id];
  if (!def) return 0;
  const pontos = def.cada ? Math.max(1, inteiro(sel.quantos, 1)) : 1;
  return (pesos[sel.id] ?? 1) * pontos + (sel.duradouro ? ALEM_DA_CENA_NO_PLANTAR : 0);
}
/** Quanto as condições e os efeitos somam (estado acertado). */
function pesoDosEfeitos(s, pesos = PESO_NO_PLANTAR) { return (s.efeitos ?? []).reduce((t, e) => t + pesoDe(e, pesos), 0); }
/** Quanto de dano ela deixa de causar (o da tabela menos o escolhido; sem dano, o da tabela inteiro). */
function danoAMenos(s) { return Math.max(0, danoDaTabela(s) - danoDaArmadilha(s)); }
/** O nome do efeito na conta: "Inconsciente", "−2 nas defesas", "Lento além da cena". */
function nomeNaConta(sel) {
  const def = EFEITO[sel.id];
  const nome = def.cada ? `−${Math.max(1, inteiro(sel.quantos, 1))} ${def.bonus === "attack" ? "no ataque" : "nas defesas"}` : def.nome;
  return `${nome}${sel.duradouro ? " além da cena" : ""}`;
}

/** Os passos da área de agora: no círculo, o raio a cada 3m; no retângulo, a cada 6 m²; um espaço, nada. O 1e-9 segura o 5,9999... */
const passosAtuais = (s) => (s.alcance !== "area" ? 0 : formaValida(s.forma) === "retangulo"
  ? Math.floor(areaDe(s) / METROS_QUADRADOS_POR_PASSO + 1e-9)
  : Math.floor(numero(s.tamanho) / METROS_DE_RAIO_POR_PASSO + 1e-9));
const medidaAtual = (s) => (formaValida(s.forma) === "retangulo" ? `${metrosQuadrados(areaDe(s))} m²` : `${metros(s.tamanho)}m de raio`);

/**
 * As regras de plantar. A de AGORA: a de Perceber do Desafio, a área (o raio
 * no círculo, a cada 6 m² no retângulo), as condições e os efeitos (o
 * Inconsciente com +10), o dano a menos e as duas defesas. As de antes —
 * que a migração precisa para achar o que cada versão escreveu —: a da
 * 0.47.0 (2 abaixo da de Perceber), a da 0.46.0 (além disso, sem o dano a
 * menos; o Inconsciente com +5), a da 0.45.0 (a de Perceber, sem as
 * condições) e a da 0.44.0 (além disso, a área nos m² de verdade, um passo
 * a cada 3 m²).
 */
const REGRAS_DE_PLANTAR = Object.freeze({
  atual: { passos: passosAtuais, medida: medidaAtual, abaixo: PLANTAR_ABAIXO_DE_PERCEBER, pesos: PESO_NO_PLANTAR, dano: true },
  "0.47.0": { passos: passosAtuais, medida: medidaAtual, abaixo: ABAIXO_DA_046, pesos: PESO_NO_PLANTAR, dano: true },
  "0.46.0": { passos: passosAtuais, medida: medidaAtual, abaixo: ABAIXO_DA_046, pesos: PESO_DA_046, dano: false },
  "0.45.0": { passos: passosAtuais, medida: medidaAtual, abaixo: 0, pesos: null, dano: false },
  "0.44.0": { passos: (s) => Math.floor(areaDe(s) / 3 + 1e-9), medida: (s) => `${metrosQuadrados(areaDe(s))} m²`, abaixo: 0, pesos: null, dano: false },
});
const ATUAL = REGRAS_DE_PLANTAR.atual;

/** Quantos passos a área dá. */
function passosDe(s, r = ATUAL) { return r.passos(s); }
/** A dificuldade de perceber: a do Desafio, −1 por passo da área (no mínimo 1). As condições não mexem nela. */
function perceberDe(s, r = ATUAL) { return Math.max(PERCEBER_MIN, linhaDoDesafio(s.desafio).perceber - passosDe(s, r)); }
/**
 * A de plantar: a de Perceber do Desafio, +1 por passo da área, + as
 * condições, − o dano a menos, −1 com duas defesas (null: a ameaça natural
 * ninguém planta). Nunca abaixo de 1.
 */
function plantarDe(s, r = ATUAL) {
  if (!TIPOS[s.tipo]?.preparar) return null;
  return Math.max(1, linhaDoDesafio(s.desafio).perceber - r.abaixo + passosDe(s, r) + (r.pesos ? pesoDosEfeitos(s, r.pesos) : 0)
    - (r.dano ? danoAMenos(s) : 0) - (s.defesa2 ? DUAS_DEFESAS_NO_PLANTAR : 0));
}

/**
 * A de DESARMAR (02:43): sempre a mesma de plantar — e a de preparar
 * (armar), que o guia põe contra a de desarmar. A ameaça natural, que
 * ninguém planta, fica com a da tabela. Até a 0.48.0, era sempre a da tabela.
 */
function desarmarDe(s) { return plantarDe(s) ?? linhaDoDesafio(s.desafio).desarmar; }

/** A área da armadilha em m² (a de alvo: um espaço, 2,25 m²). */
export const areaEmMetrosQuadrados = (estado) => areaDe(acertarEstado(estado));
/** Quantos passos a área dá (0 num espaço; no círculo, o raio ÷ 3m; no retângulo, os m² ÷ 6 — sempre inteiros). */
export const passosDaArea = (estado) => passosDe(acertarEstado(estado));
/** A medida que conta na área: "4,5m de raio" no círculo, "13,5 m²" no retângulo. */
export const medidaDaArea = (estado) => ATUAL.medida(acertarEstado(estado));
/** A dificuldade de PERCEBER a armadilha: a do Desafio, menos a área. */
export const dificuldadeDePerceber = (estado) => perceberDe(acertarEstado(estado));
/** A dificuldade de PLANTAR a armadilha no mapa (null na ameaça natural). */
export const dificuldadeDePlantar = (estado) => plantarDe(acertarEstado(estado));
/** A dificuldade de DESARMAR (e de armar): a de plantar; na ameaça natural, a da tabela. */
export const dificuldadeDeDesarmar = (estado) => desarmarDe(acertarEstado(estado));
/** O peso de uma condição ou efeito escolhido ({ id, duradouro, quantos }) na dificuldade de plantar. */
export const pesoDoEfeitoNoPlantar = (sel) => pesoDe(sel);
/** Quanto as condições e os efeitos da armadilha somam na dificuldade de plantar. */
export const pesoDosEfeitosNoPlantar = (estado) => pesoDosEfeitos(acertarEstado(estado));
/** Quanto o dano a menos tira da dificuldade de plantar (o da tabela menos o escolhido; sem dano, o da tabela). */
export const danoAMenosNoPlantar = (estado) => danoAMenos(acertarEstado(estado));

/**
 * De onde sai a de plantar (estado acertado): "a de Perceber do Desafio
 * (9), +1 pela área (3m de raio), +11 pelas condições e efeitos
 * (Inconsciente +10, Lento +1), −5 pelo dano menor (+1 em vez de +6), −1
 * pelas duas defesas" — nas regras de antes, como elas escreviam (na 0.46.0
 * e na 0.47.0, "a de Perceber do Desafio menos 2 (7)").
 */
function contaDoPlantarDe(s, r = ATUAL) {
  if (plantarDe(s, r) == null) return "";
  const b = linhaDoDesafio(s.desafio).perceber;
  const partes = [r.abaixo ? `a de Perceber do Desafio menos ${r.abaixo} (${b - r.abaixo})` : `a de Perceber do Desafio (${b})`];
  const n = passosDe(s, r);
  if (n) partes.push(`+${n} pela área (${r.medida(s)})`);
  const ef = r.pesos ? pesoDosEfeitos(s, r.pesos) : 0;
  if (ef) {
    partes.push(`+${ef} pelas condições e efeitos (${s.efeitos.filter((e) => pesoDe(e, r.pesos))
      .map((e) => `${nomeNaConta(e)} +${pesoDe(e, r.pesos)}`).join(", ")})`);
  }
  const menos = r.dano ? danoAMenos(s) : 0;
  if (menos) {
    partes.push(s.dano ? `−${menos} pelo dano menor (+${danoDaArmadilha(s)} em vez de +${danoDaTabela(s)})`
      : `−${menos} por não causar dano (a tabela daria +${danoDaTabela(s)})`);
  }
  if (s.defesa2) partes.push(`−${DUAS_DEFESAS_NO_PLANTAR} pelas duas defesas`);
  return partes.join(", ");
}
/** De onde sai a de plantar, em palavras ("" na ameaça natural). */
export const contaDoPlantar = (estado) => contaDoPlantarDe(acertarEstado(estado));

/** De onde sai a de perceber: "a do Desafio (9), −1 pela área (3m de raio)" — ou só "a do Desafio (9)". */
export function contaDoPerceber(estado) {
  const s = acertarEstado(estado);
  const n = passosDe(s);
  const base = `a do Desafio (${linhaDoDesafio(s.desafio).perceber})`;
  if (!n) return base;
  const tirou = linhaDoDesafio(s.desafio).perceber - perceberDe(s);
  return `${base}, −${tirou} pela área (${ATUAL.medida(s)})${tirou < n ? `; não fica abaixo de ${PERCEBER_MIN}` : ""}`;
}

/* ------------------------------------------------------------------ */
/*  O estado da janela                                                 */
/* ------------------------------------------------------------------ */

/** Uma armadilha em branco: mecânica, Desafio 1, ação única num alvo, Perfuração contra Esquiva. */
export function estadoInicial(extra = {}) {
  return {
    nome: "", descricao: "", tipo: "mecanica", desafio: 1, ataque: null,
    frequencia: "unica", defesa: "esquiva", defesa2: "", dano: "perfuracao", danoValor: null,
    alcance: "alvo", forma: "circulo", tamanho: "1.5", largura: "1.5", soInimigos: false,
    efeitos: [], desarmarAttr: "", prepararAttr: "",
    perceberExtras: [], interacoes: [],
    // A animação: o que ela faz (MECANISMOS_DE_ARMADILHA); "" = a sugerida.
    animacao: "",
    gatilho: TIPOS.mecanica.gatilho, peso: TIPOS.mecanica.peso, pagar: true,
    ...extra,
  };
}

/**
 * Acerta o estado depois de uma troca: o tipo leva junto o dano, as defesas
 * e os efeitos que ele não permite; o ataque escolhido fora da faixa do
 * Desafio volta ao sugerido; a forma, o tamanho e "só inimigos" só valem na
 * área (o último, só na mágica).
 */
export function acertarEstado(estado) {
  const s = { ...estadoInicial(), ...(estado ?? {}) };
  const tipo = TIPOS[s.tipo] ? s.tipo : "mecanica";
  s.tipo = tipo;
  const t = TIPOS[tipo];
  s.desafio = desafioValido(s.desafio);
  if (s.ataque != null && !faixaDoAtaque(s.desafio).includes(inteiro(s.ataque, -99))) s.ataque = null;
  s.frequencia = s.frequencia === "continua" ? "continua" : "unica";
  if (s.dano && !t.danos.includes(s.dano)) s.dano = t.danos.includes("perfuracao") ? "perfuracao" : t.danos[0];
  if (!t.defesas.includes(s.defesa)) s.defesa = t.defesas[0];
  if (s.defesa2 && (!t.defesas.includes(s.defesa2) || s.defesa2 === s.defesa)) s.defesa2 = "";
  s.alcance = s.alcance === "area" ? "area" : "alvo";
  s.forma = formaValida(s.forma);
  // O dano escolhido (02:15): de 1 até o da tabela; o da tabela (ou sem dano) fica null — e segue o Desafio.
  const escolhido = s.dano ? danoEscolhido(s.danoValor) : null;
  s.danoValor = escolhido == null || escolhido >= danoDaTabela(s) ? null : Math.max(1, escolhido);
  if (tipo !== "magica") s.soInimigos = false;
  const permitidos = new Set(efeitosDoTipo(tipo).map((e) => e.id));
  s.efeitos = (s.efeitos ?? []).filter((e) => permitidos.has(e?.id)).map((e) => ({
    id: e.id, anula: e.anula ?? EFEITO[e.id].anula ?? "", duradouro: !!e.duradouro,
    quantos: EFEITO[e.id].cada ? Math.max(1, inteiro(e.quantos, 1)) : 1,
    tipoContinuo: e.id === "dano_continuo" ? (t.danos.includes(e.tipoContinuo) ? e.tipoContinuo : (s.dano || t.danos[0])) : "",
  }));
  if (!t.desarmar.atributos.includes(s.desarmarAttr)) s.desarmarAttr = "";
  if (!t.preparar) s.prepararAttr = "";
  else if (!ROTULO_DO_ATRIBUTO[s.prepararAttr]) s.prepararAttr = t.preparar.atributo;
  s.perceberExtras = (s.perceberExtras ?? []).map((p) => ({ texto: String(p?.texto ?? ""), cd: Math.max(1, inteiro(p?.cd, perceberDe(s) + 2)) }));
  s.interacoes = (s.interacoes ?? []).map((x) => ({
    atributo: ROTULO_DO_ATRIBUTO[x?.atributo] ? x.atributo : "agilidade",
    dificuldade: ["interagir", "desarmar", "perceber", "facil"].includes(x?.dificuldade) ? x.dificuldade : "interagir",
    tempo: TEMPOS[x?.tempo] ? x.tempo : "acao",
    texto: String(x?.texto ?? ""),
  }));
  s.peso = Math.max(0, Number(s.peso) || 0);
  s.animacao = MECANISMOS_DE_ARMADILHA[s.animacao] ? s.animacao : "";
  // O XP de antes da 0.33.0 não volta a ser gravado.
  delete s.desafioXP;
  return s;
}

/** O que impede salvar a armadilha (vazio = pode salvar). */
export function problemasDaArmadilha(estado) {
  const s = acertarEstado(estado);
  const p = [];
  if (!String(s.nome ?? "").trim()) p.push("Dê um nome à armadilha.");
  if (s.alcance === "area" && s.forma === "retangulo" && !(Number(String(s.largura).replace(",", ".")) > 0)) p.push("Diga a largura do retângulo (em metros).");
  if (s.alcance === "area" && !(Number(String(s.tamanho).replace(",", ".")) > 0)) p.push(s.forma === "retangulo" ? "Diga o comprimento do retângulo (em metros)." : "Diga o raio da área (em metros).");
  for (const x of s.interacoes) if (!x.texto.trim()) p.push("Descreva cada interação (ou tire a que ficou em branco).");
  for (const x of s.perceberExtras) if (!x.texto.trim()) p.push("Descreva o que mais se percebe (ou tire a linha em branco).");
  return [...new Set(p)];
}

/* ------------------------------------------------------------------ */
/*  Os textos                                                          */
/* ------------------------------------------------------------------ */

const metros = (v) => String(Number(String(v ?? "").replace(",", ".")) || 0).replace(".", ",");
const lista = (xs) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} e ${xs.at(-1)}`);
const dificuldade = (cd) => `${rotuloDaDificuldade(cd)} - ${cd}`;
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** As defesas da armadilha em palavras ("Esquiva ou Bloqueio"). */
export const defesasEmPalavras = (s) => [s.defesa, s.defesa2].filter(Boolean).map((d) => ROTULO_DA_DEFESA[d]).join(" ou ");

/** A área em palavras ("1,5m de raio", "retângulo de 3m × 6m" — largura × comprimento). */
export const areaEmPalavras = (s) => (formaValida(s.forma) === "retangulo"
  ? `retângulo de ${metros(s.largura)}m × ${metros(s.tamanho)}m` : `${metros(s.tamanho)}m de raio`);

/** O cabeçalho do ataque, como na Lista de Armadilhas: "Reação - Ação Única - Alvo". */
export const cabecalhoDoAtaque = (s) => `Reação - ${s.frequencia === "continua" ? "Ação Contínua" : "Ação Única"} - ${s.alcance === "area" ? "Área" : "Alvo"}`;

/** A linha do ataque: "6 espaços, Ataque +6 (Esquiva), Perfuração +1". */
export function linhaDoAtaque(estado) {
  const s = acertarEstado(estado);
  const partes = [];
  if (s.alcance === "area") partes.push(areaEmPalavras(s));
  if (s.soInimigos) partes.push("Apenas Inimigos");
  partes.push(`Ataque +${ataqueDaArmadilha(s)} (${defesasEmPalavras(s)})`);
  if (s.dano) partes.push(`${ROTULO_DO_DANO[s.dano]} +${danoDaArmadilha(s)}`);
  else partes.push("sem dano");
  return partes.join(", ");
}

/** "até o fim da cena (Vigor anula)", "até se levantar", "além da cena (só cuidados médicos ou magia)". */
function duracaoDoEfeito(sel) {
  const def = EFEITO[sel.id];
  if (sel.duradouro) return "além da cena — só cuidados médicos ou uma magia o anulam";
  if (def.ateSeLevantar && !sel.anula) return "até se levantar";
  return `até o fim da cena${sel.anula ? ` (${ROTULO_DO_ATRIBUTO[sel.anula]} anula)` : ""}`;
}

/** Um efeito escolhido em palavras ("fica agarrado até o fim da cena (Força anula)"). */
export function efeitoEmPalavras(sel, estado) {
  const def = EFEITO[sel.id];
  if (!def) return "";
  if (def.cond === "dano_continuo") return `sofre dano contínuo de ${ROTULO_DO_DANO[sel.tipoContinuo] ?? ""} ${duracaoDoEfeito(sel)}`.replace(/\s+/g, " ");
  if (def.cond) return `fica ${def.nome.toLowerCase()} ${duracaoDoEfeito(sel)}`;
  if (def.bonus) {
    const n = Math.max(1, inteiro(sel.quantos, 1));
    return `sofre −${n} ${def.bonus === "attack" ? "no ataque" : "nas defesas"} ${duracaoDoEfeito(sel)}`;
  }
  return `${def.nome.charAt(0).toLowerCase()}${def.nome.slice(1)}${sel.duradouro ? " (dura além da cena)" : ""}`;
}

/** O atributo de cada rolagem de desarmar: os do tipo (a ameaça natural: Mente ou Agilidade). */
export function atributosDeDesarmar(estado) {
  const s = acertarEstado(estado);
  const t = TIPOS[s.tipo];
  return s.desarmarAttr ? [s.desarmarAttr] : [...t.desarmar.atributos];
}

/** O texto da primeira linha de Perceber (a migração da 0.44.0 a procura assim). */
const ACHAR = (s) => (s.tipo === "natural" ? "O personagem encontra a ameaça." : "O personagem encontra a armadilha.");

/** As linhas de Perceber: a armadilha (a dificuldade do Desafio, menos a área) e o que mais se nota. */
export function linhasDePerceber(estado) {
  const s = acertarEstado(estado);
  return [
    { cd: perceberDe(s), texto: ACHAR(s) },
    ...s.perceberExtras.map((x) => ({ cd: x.cd, texto: x.texto.trim() })),
  ];
}

/**
 * As linhas de Interagir: desarmar, armar e as que você acrescentou. "Perceber"
 * é a da armadilha (com a área); desarmar e armar, a de plantar (02:43).
 * `cdDesarmar`: a de desarmar a usar (a migração pede a da tabela, como as
 * versões de antes escreviam).
 */
function linhasDeInteragirDe(s, cdDesarmar = desarmarDe(s)) {
  const l = linhaDoDesafio(s.desafio);
  const t = TIPOS[s.tipo];
  const cdDe = { interagir: l.interagir, desarmar: cdDesarmar, perceber: perceberDe(s), facil: 8 };
  const out = atributosDeDesarmar(s).map((attr) => ({
    atributo: attr, cd: cdDesarmar, tempo: "Ação",
    texto: s.tipo === "natural" ? "Remover ou neutralizar a ameaça sem acioná-la." : "Desarmar a armadilha.",
  }));
  if (t.preparar) {
    out.push({ atributo: s.prepararAttr, cd: cdDesarmar, tempo: tempoDePreparo(s.desafio).replace(/^./, (c) => c.toUpperCase()),
               texto: "Armar a armadilha." });
  }
  for (const x of s.interacoes) out.push({ atributo: x.atributo, cd: cdDe[x.dificuldade], tempo: TEMPOS[x.tempo], texto: x.texto.trim() });
  return out;
}
export const linhasDeInteragir = (estado) => linhasDeInteragirDe(acertarEstado(estado));
/** Uma linha de Interagir na ficha: "Agilidade (Normal - 10), Ação: Desarmar a armadilha." */
const linhaDeInteragirNaFicha = (x) => `<p>${ROTULO_DO_ATRIBUTO[x.atributo]} (${dificuldade(x.cd)}), ${esc(x.tempo)}: ${esc(x.texto)}</p>`;

/** O parágrafo de preparar na ficha: o tempo, a rolagem contra a de desarmar, as habilidades, o material. */
function paragrafoDePreparar(s, cd = desarmarDe(s)) {
  const t = TIPOS[s.tipo];
  if (!t.preparar) return "<p>Ameaças naturais não podem ser preparadas: são criadas pelo próprio ambiente onde se encontram.</p>";
  const custo = custoDoPreparo(s.desafio);
  return `<p>Leva ${tempoDePreparo(s.desafio)}. Rolagem de ${ROTULO_DO_ATRIBUTO[s.prepararAttr]} contra ${cd}; `
    + `valem ${lista(t.preparar.habilidades)}. A cada falha, o armadilheiro perde de uma rodada até uma hora. `
    + `Material: ${custo.vo.toLocaleString("pt-BR")} Vo${t.preparar.pm ? `; ${custo.pm} PM${custo.pm > 1 ? "s" : ""} a cada preparo` : ""}.</p>`;
}

/** O resumo de uma linha (as notas do equipamento na ficha). */
export function resumoDaArmadilha(estado) {
  const s = acertarEstado(estado);
  return `Armadilha ${TIPOS[s.tipo].nome.toLowerCase()} · Desafio ${s.desafio} · ${s.frequencia === "continua" ? "ação contínua" : "ação única"} · `
    + `${s.alcance === "area" ? "área" : "alvo"}`;
}

/**
 * A ficha da armadilha em HTML, no formato da Lista de Armadilhas do guia:
 * tipo, preço e peso; a descrição; Desafio; Perceber; Ataque; Interagir;
 * Efeito; Gatilho — e a preparação, que o guia ensina a contar.
 */
export function fichaDaArmadilha(estado) {
  const s = acertarEstado(estado);
  const t = TIPOS[s.tipo];
  const custo = custoDoPreparo(s.desafio);
  // A ameaça natural não tem preço (não se prepara): como no guia, só o tipo e o peso.
  const preco = s.tipo === "natural" ? "" : ` — Preço ${custo.vo.toLocaleString("pt-BR")} Vo`;
  const p = (x) => `<p>${x}</p>`;
  const efeitos = s.efeitos.map((e) => efeitoEmPalavras(e, s)).filter(Boolean);
  const partes = [
    p(`<strong>${esc(t.nome)}</strong>${preco} — Peso ${String(s.peso).replace(".", ",")}`),
    s.descricao.trim() ? p(`<em>${esc(s.descricao.trim())}</em>`) : "",
    p(`<strong>${esc(s.nome.trim() || "Armadilha")}</strong> — Desafio ${s.desafio}`),
    "<h3>Perceber</h3>",
    ...linhasDePerceber(s).map((x) => p(`Resultado ${x.cd} - ${esc(x.texto)}`)),
    `<h3>Ataque (${cabecalhoDoAtaque(s)})</h3>`,
    p(esc(linhaDoAtaque(s)) + (s.frequencia === "continua" ? " — a cada rodada em que o alvo permanecer na área de ação." : "")),
    "<h3>Interagir</h3>",
    ...linhasDeInteragirDe(s).map(linhaDeInteragirNaFicha),
    "<h3>Efeito</h3>",
    p(efeitos.length ? `O alvo atingido ${esc(lista(efeitos))}.` : "-"),
    "<h3>Gatilho</h3>",
    p(esc(String(s.gatilho ?? "").trim() || "-")),
    "<h3>Preparação</h3>",
    paragrafoDePreparar(s),
    paragrafoDePlantar(s),
    notaDasHabilidades(s),
  ];
  return partes.filter(Boolean).join("\n");
}

/** PLANTAR NO MAPA na ficha (24/12): a rolagem, de onde sai a dificuldade e o que a falha faz ("" na ameaça natural). */
function paragrafoDePlantar(s, r = ATUAL) {
  const t = TIPOS[s.tipo];
  const cd = plantarDe(s, r);
  if (!t.preparar || cd == null) return "";
  return `<p>Plantar no mapa: rolagem de ${ROTULO_DO_ATRIBUTO[s.prepararAttr]} contra ${cd} — ${contaDoPlantarDe(s, r)}; `
    + `valem ${lista(t.preparar.habilidades)}. Na falha, ela vai para o mapa à vista de todos: quem passa a vê e para antes.</p>`;
}

/** A nota do fim da ficha: as habilidades de perceber e de desarmar — e o quanto a área tira de Perceber (`r` null: sem a área, como na 0.43.0). */
function notaDasHabilidades(s, r = ATUAL) {
  const t = TIPOS[s.tipo];
  const area = r && passosDe(s, r)
    ? `; a área — ${r.medida(s)} — tira ${linhaDoDesafio(s.desafio).perceber - perceberDe(s, r)} da dificuldade` : "";
  return `<p><em>Perceber: valem ${lista(t.perceber)} (rolagem de Percepção${area}). Desarmar: valem ${lista(t.desarmar.habilidades)}.</em></p>`;
}

/**
 * A ficha salva antes com as regras de plantar de agora (a migração,
 * armadilhas-mapa.mjs) — a da 0.43.0 (sem plantar), a da 0.44.0 (a área
 * nos m² de verdade, um passo a cada 3 m²), a da 0.45.0 (plantar a partir
 * da de Perceber, sem as condições), a da 0.46.0 (2 abaixo da de Perceber,
 * sem o dano a menos, o Inconsciente com +5) e a da 0.47.0 (2 abaixo da de
 * Perceber): a dificuldade de Perceber com a área —
 * na linha da armadilha e no que se faz contra ela —, a nota da área e o
 * parágrafo de plantar depois do de preparar. Troca só o que achar como
 * aquelas versões escreviam: o que foi mudado à mão fica.
 */
export function fichaComAsRegrasDePlantar(html, estado) {
  const s = acertarEstado(estado);
  const l = linhaDoDesafio(s.desafio);
  const r44 = REGRAS_DE_PLANTAR["0.44.0"];
  const agora = perceberDe(s);
  let out = String(html ?? "");
  const achar = ACHAR(s);
  // A de perceber que o texto pode ter: a da 0.44.0 (com os m²) e a da 0.43.0 (a do Desafio).
  for (const antes of [perceberDe(s, r44), l.perceber]) {
    if (antes === agora) continue;
    out = out.replace(`<p>Resultado ${antes} - ${achar}</p>`, `<p>Resultado ${agora} - ${achar}</p>`);
    for (const x of s.interacoes.filter((y) => y.dificuldade === "perceber")) {
      const linha = (cd) => `<p>${ROTULO_DO_ATRIBUTO[x.atributo]} (${dificuldade(cd)}), ${esc(TEMPOS[x.tempo])}: ${esc(x.texto.trim())}</p>`;
      out = out.replace(linha(antes), linha(agora));
    }
  }
  const nota = notaDasHabilidades(s);
  for (const antes of [notaDasHabilidades(s, r44), notaDasHabilidades(s, null)]) if (antes !== nota) out = out.replace(antes, nota);
  const plantar = paragrafoDePlantar(s);
  for (const r of [r44, REGRAS_DE_PLANTAR["0.45.0"], REGRAS_DE_PLANTAR["0.46.0"], REGRAS_DE_PLANTAR["0.47.0"]]) {
    const antes = paragrafoDePlantar(s, r);
    if (plantar && antes && antes !== plantar) out = out.replace(antes, plantar);
  }
  // Desarmar e armar (02:43): contra a de plantar; as versões de antes escreviam a da tabela.
  const desAntes = l.desarmar;
  const desAgora = desarmarDe(s);
  if (desAntes !== desAgora) {
    const velhas = linhasDeInteragirDe(s, desAntes);
    const novas = linhasDeInteragirDe(s, desAgora);
    velhas.forEach((x, i) => { if (x.cd !== novas[i].cd) out = out.replace(linhaDeInteragirNaFicha(x), linhaDeInteragirNaFicha(novas[i])); });
    out = out.replace(paragrafoDePreparar(s, desAntes), paragrafoDePreparar(s, desAgora));
  }
  if (plantar && !out.includes("<p>Plantar no mapa:")) {
    out = out.replace(/(<h3>Preparação<\/h3>\n<p>[^\n]*?<\/p>)/, (m) => `${m}\n${plantar}`);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/*  O item                                                             */
/* ------------------------------------------------------------------ */

/** Os efeitos que o ataque aplica nos alvos atingidos (as condições e as penalidades; o resto fica no texto). */
export function efeitosDoAtaque(estado) {
  const s = acertarEstado(estado);
  const natureza = TIPOS[s.tipo].natureza;
  const out = [];
  for (const sel of s.efeitos) {
    const def = EFEITO[sel.id];
    if (!def.cond && !def.bonus) continue;
    const resiste = !sel.duradouro && !!sel.anula;
    const comum = {
      durationMode: sel.duradouro ? "permanent" : "scene",
      resist: resiste, resistAttr: sel.anula || "vigor", resistVsCast: true, resistDc: "0",
      fxPolarity: "negative", fxNature: natureza,
    };
    const fim = sel.duradouro ? " (até cuidados médicos ou magia)" : def.ateSeLevantar && !sel.anula ? " (até se levantar)"
      : sel.anula ? ` (${ROTULO_DO_ATRIBUTO[sel.anula]} anula)` : "";
    if (def.cond === "dano_continuo") {
      out.push(novoApplies(`Dano contínuo de ${ROTULO_DO_DANO[sel.tipoContinuo]}${fim}`, {
        ...comum, fxType: "condition", fxTarget: "dano_continuo", tickAmount: "1", tickType: sel.tipoContinuo,
      }));
    } else if (def.cond) {
      out.push(novoApplies(`${def.nome}${fim}`, { ...comum, fxType: "condition", fxTarget: def.cond }));
    } else {
      const n = Math.max(1, inteiro(sel.quantos, 1));
      out.push(novoApplies(`−${n} ${def.bonus === "attack" ? "no ataque" : "nas defesas"}${fim}`, {
        ...comum, fxType: "bonus", fxTarget: def.bonus, fxValue: String(-n),
      }));
    }
  }
  return out;
}

/** O começo do rótulo da ação que põe a armadilha no mapa (armadilhas-mapa.mjs a reconhece por ele). */
export const ROTULO_COLOCAR = "Colocar no mapa";

/** É a ação que põe a armadilha no mapa? */
export const ehAcaoDeColocar = (acao) => String(acao?.label ?? "").startsWith(ROTULO_COLOCAR);

/** É o ataque da armadilha? */
export const ehAtaqueDaArmadilha = (acao) => /^Ataque da armadilha\b/.test(String(acao?.label ?? ""));

/**
 * COLOCAR NO MAPA (pedido de 23/12): a armadilha fica no mapa — a área dela,
 * ou um espaço na de alvo — até alguém desarmá-la ou o Mestre tirá-la; quem
 * entra rola Percepção. Antes, quem a põe rola para PLANTÁ-LA (24/12): o
 * atributo de preparar contra a dificuldade de plantar; na falha, ela fica
 * à vista de todos. Na ficha é um botão como os outros; quem a põe no mapa
 * — e rola — é o módulo (armadilhas-mapa.mjs): sem ele, a ação não faz nada.
 */
/** O rótulo do "Colocar no mapa" pela regra de plantar (a de agora ou uma de antes). */
function rotuloDoColocar(s, r = ATUAL) {
  const onde = s.alcance === "area" ? areaEmPalavras(s) : "um espaço";
  const cd = plantarDe(s, r);
  const plantar = cd == null ? "" : `plantar: ${ROTULO_DO_ATRIBUTO[s.prepararAttr]} contra ${cd} — na falha, à vista de todos; `;
  return `${ROTULO_COLOCAR} (${onde}; ${plantar}quem entra rola Percepção contra ${perceberDe(s, r)})`;
}

export function acaoDeColocar(estado) {
  return novaAcao(rotuloDoColocar(acertarEstado(estado)), {
    canRoll: false, targetMode: "none", includeSelf: false, defenseAttr: "", actionCost: "none",
  });
}

/**
 * Os rótulos que as versões de antes davam ao "Colocar no mapa" — o da
 * 0.43.0 (sem plantar), o da 0.44.0 (a área nos m², um passo a cada 3 m²),
 * o da 0.45.0 (sem as condições), o da 0.46.0 (sem o dano a menos; o
 * Inconsciente com +5) e o da 0.47.0 (2 abaixo da de Perceber): a migração
 * só troca o que ainda é um deles.
 */
export function rotulosAntigosDoColocar(estado) {
  const s = acertarEstado(estado);
  const onde = s.alcance === "area" ? areaEmPalavras(s) : "um espaço";
  return [`${ROTULO_COLOCAR} (${onde}; quem entra rola Percepção contra ${linhaDoDesafio(s.desafio).perceber})`,
    ...["0.44.0", "0.45.0", "0.46.0", "0.47.0"].map((v) => rotuloDoColocar(s, REGRAS_DE_PLANTAR[v]))];
}

/** O rótulo de preparar (armar) contra `cd`. */
const rotuloDePreparar = (s, cd) => `Preparar a armadilha (${ROTULO_DO_ATRIBUTO[s.prepararAttr]} contra ${cd} — ${tempoDePreparo(s.desafio)}; `
  + `valem ${lista(TIPOS[s.tipo].preparar.habilidades)}; cada falha perde de uma rodada a uma hora)`;
/** O rótulo de desarmar com `attr` contra `cd`. */
const rotuloDeDesarmar = (s, attr, cd) => `Desarmar a armadilha (${ROTULO_DO_ATRIBUTO[attr]} contra ${cd}; valem ${lista(TIPOS[s.tipo].desarmar.habilidades)})`;

/**
 * Preparar e desarmar das armadilhas salvas antes da 0.49.0 (a migração,
 * armadilhas-mapa.mjs): as que ainda têm o rótulo de antes (contra a de
 * desarmar da tabela) passam a rolar contra a de plantar — o rótulo e a
 * dificuldade; o resto da ação fica. Devolve as ações novas, ou null se
 * nada mudou.
 */
export function acoesComDesarmarDeAgora(acoes, estado) {
  const s = acertarEstado(estado);
  const antes = linhaDoDesafio(s.desafio).desarmar;
  const agora = desarmarDe(s);
  if (antes === agora || !Array.isArray(acoes)) return null;
  const troca = new Map();
  if (TIPOS[s.tipo].preparar) troca.set(rotuloDePreparar(s, antes), rotuloDePreparar(s, agora));
  for (const attr of atributosDeDesarmar(s)) troca.set(rotuloDeDesarmar(s, attr, antes), rotuloDeDesarmar(s, attr, agora));
  let mudou = false;
  const novas = acoes.map((a) => {
    const rotulo = troca.get(a?.label);
    if (!rotulo || String(a.fixedDifficulty) !== String(antes)) return a;
    mudou = true;
    return { ...JSON.parse(JSON.stringify(a)), label: rotulo, fixedDifficulty: String(agora) };
  });
  return mudou ? novas : null;
}

/**
 * As ações do equipamento: o ataque da armadilha (o bônus fixo da tabela —
 * a rolagem não soma atributo de quem a tem), preparar (armar: a rolagem
 * contra a dificuldade de desarmar, gastando os PMs na mágica), desarmar e
 * colocar no mapa.
 *
 * O ataque é uma rolagem só, mesmo na ação contínua em área: a área que
 * fica no mapa e ataca a cada rodada quem continua dentro é a do Colocar no
 * mapa (até a 0.31.0, o próprio ataque deixava uma área até o fim da cena).
 */
export function acoesDaArmadilha(estado) {
  const s = acertarEstado(estado);
  const t = TIPOS[s.tipo];
  const l = linhaDoDesafio(s.desafio);
  const custo = custoDoPreparo(s.desafio);
  const area = s.alcance === "area";
  const continua = s.frequencia === "continua";
  // O retângulo é a linha personalizada do sistema: o comprimento no raio da área, a largura na da linha.
  const modo = !area ? "target" : s.forma === "retangulo" ? "lineCustom" : "area";
  const ataque = novaAcao(`Ataque da armadilha (${cabecalhoDoAtaque(s)}): ${linhaDoAtaque(s)}${continua ? " — a cada rodada" : ""}`, {
    canRoll: true, rollAttr: "nenhum", rollBonus: String(ataqueDaArmadilha(s)), rollDice: "0",
    targetMode: modo, includeSelf: false, areaFilter: s.soInimigos ? "enemies" : "all",
    range: area ? "0" : "", area: area ? String(Number(String(s.tamanho).replace(",", ".")) || 0) : "",
    lineWidth: area && s.forma === "retangulo" ? String(Number(String(s.largura).replace(",", ".")) || 1.5) : "1.5",
    defenseAttr: s.defesa, defenseAttr2: s.defesa2 || "",
    damage: s.dano ? String(danoDaArmadilha(s)) : "", damageType: s.dano || "", scalingDamage: false,
    appliesEffects: efeitosDoAtaque(s),
    // A armadilha age sozinha: não gasta a ação de quem a tem.
    actionCost: "none", isWeapon: false, isMelee: false,
  });
  const acoes = [ataque];
  // Preparar e desarmar: contra a de plantar (02:43; na ameaça natural, a da tabela).
  const cd = desarmarDe(s);
  if (t.preparar) {
    acoes.push(novaAcao(rotuloDePreparar(s, cd), {
      canRoll: false, vsDifficulty: true, fixedDifficulty: String(cd), difficultyAttr: "nenhum",
      rollAttr: s.prepararAttr, targetMode: "self", includeSelf: true, defenseAttr: "",
      costMp: t.preparar.pm ? String(custo.pm) : "0", actionCost: "none",
    }));
  }
  for (const attr of atributosDeDesarmar(s)) {
    acoes.push(novaAcao(rotuloDeDesarmar(s, attr, cd), {
      canRoll: false, vsDifficulty: true, fixedDifficulty: String(cd), difficultyAttr: "nenhum",
      rollAttr: attr, targetMode: "self", includeSelf: true, defenseAttr: "", actionCost: "standard",
    }));
  }
  // Por último: quem já tinha a armadilha recebe esta ação no fim da lista
  // (migracoes.mjs), e os índices das outras não mudam.
  acoes.push(acaoDeColocar(s));
  return acoes;
}

/**
 * O EQUIPAMENTO da armadilha (dados para criar na ficha): categoria
 * "Armadilha", o preço do material em moedas de ouro (a ameaça natural não
 * tem preço), o peso, a ficha na descrição, as ações — e a receita, para a
 * janela abrir a armadilha de novo.
 */
export function itemDaArmadilha(estado) {
  const s = acertarEstado(estado);
  const t = TIPOS[s.tipo];
  const custo = custoDoPreparo(s.desafio);
  const dados = {
    name: s.nome.trim() || "Armadilha",
    type: "equipamento",
    img: t.icone,
    system: {
      category: "Armadilha",
      tags: [],
      qty: 1,
      weight: s.peso,
      cost: { platina: 0, ouro: s.tipo === "natural" ? 0 : custo.vo, prata: 0, cobre: 0 },
      price: "",
      notes: resumoDaArmadilha(s),
      description: fichaDaArmadilha(s),
      actions: acoesDaArmadilha(s),
    },
    flags: { [MODULE_ID]: { armadilha: { ...s, versao: 1 } } },
  };
  classificarItem(dados.system, t.natureza);
  // Efeitos vinculados: o que o ataque aplica de uma vez e acaba de uma vez
  // (Caído e −2 nas defesas, que saem na mesma rolagem) vira um efeito só.
  return vincularItem(dados);
}
