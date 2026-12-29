/**
 * LIGEIA — CRIAÇÃO DE CRIATURA (Livro do Jogador)
 * ===========================================================================
 * Na ficha de um NPC, um botão abre a criação de uma criatura pelo "Guia de
 * Criação de Monstros" (dados em criaturas-dados.mjs), numa janela como a da
 * Criação Rápida, em seis passos:
 *
 *   1. DESAFIO E NATUREZA — o desafio (1 a 25) dá os pontos de atributo e o
 *      máximo por atributo, o NÍVEL (o da tabela, que passa do 6 só pela
 *      tabela: chega a 6 no desafio 11), os pontos de habilidade e os de
 *      traço; o TIPO dá os PV e os PM bônus e os traços de graça; a ORIGEM; o
 *      TAMANHO custa pontos de traço (os negativos dão pontos) e muda o
 *      deslocamento (bípede ou quadrúpede), os PV, o bônus das armas e o
 *      alcance. O humanoide escolhe a vocação (os PV e PM são os dela).
 *   2. ATRIBUTOS — os pontos do desafio, cada atributo de 0 ao máximo.
 *   3. HABILIDADES — os pontos de habilidade, pelo preço normal (os níveis
 *      somam); o humanoide paga o triplo fora das listas da vocação.
 *   4. ATAQUES — as armas naturais pelo tamanho (punhos, presas, garras,
 *      ferrões), com Força ou Agilidade. Cada ataque vai para a ficha como
 *      EQUIPAMENTO (pedido de 28/12): a arma natural com as tipagens do
 *      compêndio (Naturais, Desarmado, Corpo a Corpo), para as habilidades
 *      de arma (Usar Armas [Naturais]...) valerem nela — e a janela de
 *      Encantamento de Itens, que só encanta equipamentos.
 *   5. TRAÇOS — os pontos de traço (os do desafio, menos o tamanho), os do
 *      tipo de graça, e o catálogo do guia: cada traço com os níveis e as
 *      escolhas (tipos de dano, condições, palavra, ataque vinculado...).
 *   6. RESUMO — os PV, PM e PH, os deslocamentos, o tesouro, e "Criar
 *      criatura".
 *
 * O que vai para a ficha: os atributos, o nível (o desafio 1 é nível 0 no
 * guia; a ficha não aceita 0 — fica 1, sem o PV, o PM e o PH dele), o tipo de
 * criatura do sistema, um traço com o tipo (os PV e PM bônus) e outro com o
 * tamanho (a categoria e, no quadrúpede, o deslocamento a mais), os traços
 * (com o que o sistema automatiza: imunidades, Proteção, vulnerabilidade,
 * deslocamento, bônus), os ataques como equipamentos (as armas naturais e o
 * do Ataque Especial — o traço fica, com o texto), as habilidades, a vocação
 * do humanoide e as magias menores das palavras (a Palavra Arcana e o
 * Vínculo Arcano).
 *
 * As fichas de antes da 0.53.0 (os ataques como traços) são convertidas
 * pelo Mestre ao abrir o mundo: ver ataquesParaEquipamentos.
 *
 * As funções exportadas não dependem do Foundry (testes em Node).
 */

import {
  ARMAS_NATURAIS, ATRIBUTOS_DA_CRIATURA, CONDICOES_DO_SISTEMA, DANOS_FISICOS, DESAFIO_MAX, DESAFIO_MIN,
  DESAFIO_POR_NIVEL, ELEMENTOS_DO_DRAGAO, GRUPOS_DE_TRACOS, ORIGENS, PALAVRAS_DA_FADA, ROTULO_DO_ATRIBUTO,
  ROTULO_DO_DANO, ROTULO_DO_TIPO, TAMANHO_PADRAO, TAMANHOS, TIPOS, TRACO, TRACOS, efeito, linhaDoDesafio,
  poderDoValor, rotuloDe, ATRIBUTOS_DE_ATAQUE, auraNoMapa,
} from "./criaturas-dados.mjs";
import {
  carregarCatalogo, chaveDeEscolha, concedidosPelasDefinicoes, custoDoNivel, dadosParaCriar, definicoesParaCriar,
  ehNpc, ESTILO, fichaComItens, magiasDasPalavras, normalizarNome, palavraDaHabilidade, valorDe,
} from "./criacao.mjs";
import { familiasUnicas, NIVEIS, NOME_DO_NIVEL, niveisDe, nivelDaCompraPara } from "./evolucao.mjs";
import { daFamilia, familiaDaChave, subgrupoDe } from "./chaves.mjs";
import { classificarItem } from "./classes.mjs";
import { animarItem } from "./animacoes.mjs";
import { vincularItem } from "./vinculos.mjs";
import { normalizarAutoRefs, novoIdDocumento } from "./referencias.mjs";
import { migracaoDoMundo } from "./migracoes.mjs";

const MODULE_ID = "ligeia-livro-do-jogador";
/** Os passos da janela. */
export const PASSOS_DA_CRIATURA = [
  [1, "Desafio e natureza"], [2, "Atributos"], [3, "Habilidades"], [4, "Ataques"], [5, "Traços"], [6, "Resumo"],
];
/** Fora das listas da vocação, o humanoide paga o triplo. */
export const MULT_HUMANOIDE = 3;
/** Cada Aptidões Inferiores tira 30 pontos de habilidade. */
export const PONTOS_POR_APTIDAO = 30;
/** O desconto de Atributos Inferiores. */
export const MENOS_DE_ATRIBUTOS_INFERIORES = 2;

const clone = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const esc = (s) => (globalThis.foundry?.utils?.escapeHTML ? globalThis.foundry.utils.escapeHTML(String(s ?? "")) : String(s ?? "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"));
const semAcento = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const semTags = (h) => String(h ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const comSinal = (n) => (Number(n) > 0 ? `+${n}` : `${n}`);
const pts = (n) => `${n} ponto${Math.abs(n) === 1 ? "" : "s"}`;

/* ------------------------------------------------------------------ */
/*  O estado                                                           */
/* ------------------------------------------------------------------ */

/** O estado novo da janela. */
export function estadoDaCriatura(actor = null) {
  return {
    passo: 1, desafio: 1, tipo: "", origem: "", tamanho: TAMANHO_PADRAO, locomocao: "bipede",
    // Dragão: o elemento (a imunidade e o vínculo); fada: a palavra do vínculo.
    escolhaDoTipo: "",
    // Humanoide: a vocação e a chave de escolha dela.
    vocacao: "", chaveEscolhida: "",
    atributos: Object.fromEntries(ATRIBUTOS_DA_CRIATURA.map((k) => [k, 0])),
    habilidades: [], // { chave, nivel }
    nivelDaCompra: "B",
    ataques: [], // { uid, arma, nome, atributo }
    tracos: [], // { uid, id, nivel, ...escolhas }
    busca: { habilidades: "", fora: "", tracos: "", desvantagens: "" },
    limpar: !!fichaComItens(actor),
    seq: 0,
  };
}

/** Um id novo para um ataque ou traço da janela. */
export const novoUid = (estado) => `c${++estado.seq}`;

/* ------------------------------------------------------------------ */
/*  Atributos e contexto                                               */
/* ------------------------------------------------------------------ */

/** Os pontos de atributo: o total do desafio, o máximo, o gasto e o que resta. */
export function contaDosAtributos(estado) {
  const l = linhaDoDesafio(estado.desafio);
  const gasto = ATRIBUTOS_DA_CRIATURA.reduce((t, k) => t + (Number(estado.atributos?.[k]) || 0), 0);
  return { total: l.atributos, max: l.max, gasto, resta: l.atributos - gasto };
}

/** Sobe ou desce um atributo, de 0 ao máximo do desafio. */
export function mudarAtributoDaCriatura(attrs, chave, delta, max) {
  if (!ROTULO_DO_ATRIBUTO[chave]) return attrs;
  const novo = (Number(attrs?.[chave]) || 0) + Math.sign(delta);
  return novo < 0 || novo > max ? attrs : { ...attrs, [chave]: novo };
}

/** O valor digitado num atributo (inteiro, de 0 ao máximo). */
export function definirAtributoDaCriatura(attrs, chave, valor, max) {
  if (!ROTULO_DO_ATRIBUTO[chave] || String(valor ?? "").trim() === "") return attrs;
  const n = Math.floor(Number(valor));
  return Number.isFinite(n) && n >= 0 && n <= max ? { ...attrs, [chave]: n } : attrs;
}

/** Os atributos que vão para a ficha: os distribuídos, menos os de Atributos Inferiores (nunca abaixo de 0). */
export function atributosFinais(estado) {
  const out = Object.fromEntries(ATRIBUTOS_DA_CRIATURA.map((k) => [k, Number(estado.atributos?.[k]) || 0]));
  for (const t of estado.tracos ?? []) {
    if (t.id === "atributos-inferiores" && out[t.atributo] !== undefined) {
      out[t.atributo] = Math.max(0, out[t.atributo] - MENOS_DE_ATRIBUTOS_INFERIORES);
    }
  }
  return out;
}

/** O que os textos dos traços usam: o nível, o tamanho, os deslocamentos e os atributos finais. */
export function contextoDaCriatura(estado) {
  const l = linhaDoDesafio(estado.desafio);
  const t = TAMANHOS[estado.tamanho] ?? TAMANHOS[TAMANHO_PADRAO];
  return { nivel: l.nivel, tamanho: estado.tamanho, tamanhoLabel: t.label, bipede: t.bipede, quadrupede: t.quadrupede, ...atributosFinais(estado) };
}

/* ------------------------------------------------------------------ */
/*  Traços                                                             */
/* ------------------------------------------------------------------ */

/** O nível de um traço (o índice, preso aos que existem). */
export function nivelDoTraco(def, idx) {
  const n = def?.niveis ?? [];
  return n[Math.min(n.length - 1, Math.max(0, Number(idx) || 0))] ?? { custo: 0, texto: "" };
}

/** A lista de uma escolha no nível (o nível pode trocar a lista: as condições leves ou graves...). */
export const listaDaEscolha = (esc, nv) => (esc?.tipo === "multi" || esc?.tipo === "um"
  ? (nv?.listas?.[esc.campo] ?? nv?.lista ?? esc.lista ?? []) : []);

/** Quantos se escolhem (multi: o n do nível; senão 1). */
export const limiteDaEscolha = (esc, nv) => (esc?.tipo === "multi" ? (nv?.n ?? listaDaEscolha(esc, nv).length) : 1);

/** Os traços que o tipo dá de graça (com as escolhas dele). */
export function tracosDoTipo(estado) {
  const tipo = TIPOS[estado.tipo];
  return (tipo?.tracos?.(estado.escolhaDoTipo) ?? []).map((t, i) => ({ ...t, uid: `tipo-${i}`, doTipo: true }));
}

/**
 * Os pontos de traço: os do desafio, menos o custo do tamanho (o negativo dá
 * pontos), menos os traços escolhidos (os negativos dão pontos). Os do tipo
 * são de graça.
 */
export function contaDosTracos(estado) {
  const l = linhaDoDesafio(estado.desafio);
  const tam = TAMANHOS[estado.tamanho] ?? TAMANHOS[TAMANHO_PADRAO];
  const linhas = (estado.tracos ?? []).map((sel) => {
    const def = TRACO[sel.id];
    if (!def) return null;
    const nv = nivelDoTraco(def, sel.nivel);
    return { sel, def, nv, custo: nv.custo };
  }).filter(Boolean);
  const escolhidos = linhas.reduce((t, x) => t + x.custo, 0);
  return { base: l.tracos, tamanho: tam.custo, escolhidos, linhas, resta: l.tracos - tam.custo - escolhidos };
}

/** O que falta escolher num traço (vazio = pronto). */
export function faltasDoTraco(sel) {
  const def = TRACO[sel?.id];
  if (!def) return ["traço desconhecido"];
  const nv = nivelDoTraco(def, sel.nivel);
  const out = [];
  for (const e of def.escolhas ?? []) {
    if (e.opcional || e.tipo === "ataque" || e.opcionalSe?.(sel, nv)) continue;
    const v = sel[e.campo];
    if (e.tipo === "multi") {
      const n = limiteDaEscolha(e, nv);
      if (!Array.isArray(v) || !v.length) out.push(`${e.rotulo.toLowerCase()} (até ${n})`);
      else if (v.length > n) out.push(`no máximo ${n} ${e.rotulo.toLowerCase()}`);
    } else if (e.tipo === "um") {
      if (!v || !listaDaEscolha(e, nv).includes(v)) out.push(e.rotulo.toLowerCase());
    } else if (!String(v ?? "").trim()) out.push(e.rotulo.toLowerCase());
  }
  return out;
}

/** O nome do traço na ficha: "Imunidade a Dano (Fogo, Frio)". */
export function nomeDoTraco(sel, ctx) {
  const def = TRACO[sel.id];
  const nv = nivelDoTraco(def, sel.nivel);
  const r = def.rotulo?.(sel, nv, ctx);
  return r ? `${def.nome} (${r})` : def.nome;
}

/* ------------------------------------------------------------------ */
/*  Ataques                                                            */
/* ------------------------------------------------------------------ */

/** O dano base de uma arma natural no tamanho. */
export const danoNatural = (arma, tamanho) => ARMAS_NATURAIS[arma]?.dano?.[tamanho] ?? ARMAS_NATURAIS[arma]?.dano?.[TAMANHO_PADRAO] ?? 0;

/**
 * Os ataques da criatura: as armas naturais (passo 4) e os Ataques Especiais
 * (traços). É a lista que os traços de ataque vinculam (pelo uid).
 */
export function ataquesDaCriatura(estado) {
  const tam = TAMANHOS[estado.tamanho] ?? TAMANHOS[TAMANHO_PADRAO];
  const naturais = (estado.ataques ?? []).map((a) => {
    const arma = ARMAS_NATURAIS[a.arma];
    if (!arma) return null;
    return { uid: a.uid, tipo: "natural", nome: a.nome || arma.nomes[0], arma: a.arma, atributo: a.atributo || "forca",
      dano: danoNatural(a.arma, estado.tamanho), danoTipo: arma.tipo, alcance: tam.alcance, corpoACorpo: true };
  }).filter(Boolean);
  const especiais = (estado.tracos ?? []).filter((t) => t.id === "ataque-especial").map((t) => {
    const nv = nivelDoTraco(TRACO["ataque-especial"], t.nivel);
    return { uid: t.uid, tipo: "especial", nome: t.nomeAtaque || "Ataque Especial", atributo: t.atributo || "",
      dano: "ceil(@nivel/2)", danoTipo: t.dano || "", alcance: nv.alcance, corpoACorpo: !nv.alcance };
  });
  return [...naturais, ...especiais];
}

/** Uma ação de ataque no formato do sistema (a de uma arma do compêndio, sem a animação). */
export function acaoDeAtaque({ label, rollAttr = "forca", damage = "0", damageType = "", range = "0", isMelee = true }) {
  return {
    label, level: "all", canRoll: true, rollAttr, rollBonus: "0", rollDice: "0", vsDifficulty: false, fixedDifficulty: "8",
    difficultyAttr: "nenhum", targetMode: "target", includeSelf: false, areaFilter: "all", defenseAttr: "esquiva",
    defenseAttr2: "bloqueio", damage: String(damage), damageType, damageResource: "hp", scalingDamage: true, heal: "",
    healResource: "hp", scalingHeal: false, tempStack: false, skipRollDialog: true, extraDamage: [],
    movement: { enabled: false, kind: "push", who: "targets", distance: "0", lateralSide: "right", ignoreWalls: false, snap: true },
    preActivations: [], drain: { enabled: false, resource: "mp", from: "both", ratio: "1" }, removesEffects: [], chainActions: [],
    showInSheet: false, appliesEffects: [], lineWidth: "1.5", coneAngle: "45",
    // A arma natural já traz o tamanho no dano (a tabela do guia): sem o bônus de arma do sistema.
    isWeapon: false, isMelee, range: String(range), area: "0", macroUuid: "", macroName: "", macroEnabled: true,
    aaConfig: null, aaName: "", aaEnabled: true, animFile: "", animPlacement: "target", animScale: "1", animEnabled: true,
    animAttach: false, costMp: "0", costHp: "0", costHeroic: "0", persistArea: false, persistRounds: "1",
    persistAffectsSelf: false, persistRerollAttack: false, persistTrigger: "both",
    variableCost: { enabled: false, resource: "mp", min: "1", max: "", label: "", damageBonus: "", healBonus: "", areaBonus: "", rangeBonus: "", rollBonus: "" },
    summons: [], summonCount: "1", persistSustain: "none", applyAllEffects: true, transforms: [], transformRounds: "0",
    transformKeepHp: false, transformDurationMode: "rounds", persistDurationMode: "rounds", actionCost: "standard",
  };
}

/**
 * A ação de texto de um traço (como as dos traços do compêndio): não rola,
 * só mostra no chat o que o traço faz.
 */
export function acaoDeTexto(label) {
  return { ...acaoDeAtaque({ label, damage: "", isMelee: false }), canRoll: false, targetMode: "none", defenseAttr2: "",
    scalingDamage: false, actionCost: "none" };
}

/** "Nome — o começo do texto" (o rótulo da ação de texto). */
const rotuloDeTexto = (nome, texto) => {
  const t = semTags(texto).replace(/\.$/, "");
  return `${nome} — ${t.length > 90 ? `${t.slice(0, 90)}…` : t}`;
};

/** Os traços (escolhidos e do tipo) vinculados a um ataque. */
const vinculadosA = (uid, tracos) => tracos.filter((t) => t.ataque && String(t.ataque) === String(uid));

/** A ação de um ataque, com o que os traços vinculados mudam nela (área, custo, defesa, dano extra, alcance...). */
export function acaoDoAtaque(atq, tracos, ctx) {
  const acao = acaoDeAtaque({
    label: `Ataque — ${atq.nome}`, rollAttr: atq.atributo || "forca", damage: atq.dano, damageType: atq.danoTipo,
    range: atq.corpoACorpo ? "0" : String(atq.alcance || 0), isMelee: atq.corpoACorpo,
  });
  for (const sel of vinculadosA(atq.uid, tracos)) {
    const def = TRACO[sel.id];
    const nv = nivelDoTraco(def, sel.nivel);
    def?.noAtaque?.(acao, sel, ctx, nv);
    // Aumentar Alcance: o dobro (ou o triplo) do alcance — no corpo a corpo, o da categoria de tamanho.
    if (sel.id === "aumentar-alcance") {
      const base = atq.corpoACorpo ? (atq.alcance || 1.5) : (atq.alcance || 0);
      acao.range = String(base * (nv.vezes || 1));
    }
  }
  return acao;
}

/* ------------------------------------------------------------------ */
/*  Habilidades                                                        */
/* ------------------------------------------------------------------ */

/** As listas do humanoide (a vocação e a chave) — ou nenhuma lista (as criaturas pagam o preço normal). */
export function contextoDasHabilidades(estado, cat) {
  const humanoide = !!TIPOS[estado.tipo]?.vocacao;
  const acesso = new Set();
  const chaves = new Set();
  const voc = humanoide && estado.vocacao ? cat.porChave.get(estado.vocacao) ?? null : null;
  const escolha = voc ? chaveDeEscolha({ vocacao: estado.vocacao, chaveEscolhida: estado.chaveEscolhida }, cat) : null;
  if (voc) {
    for (const n of [...(voc.system?.skillList ?? []), ...(voc.system?.progressionList ?? [])]) acesso.add(normalizarNome(n));
    for (const k of voc.system?.keySkills ?? []) {
      if (!k?.name) continue;
      if (familiaDaChave(k.name)) { if (escolha?.escolhida) chaves.add(normalizarNome(escolha.escolhida.name)); }
      else chaves.add(normalizarNome(k.name));
    }
  }
  return { humanoide, vocacao: voc, escolha, acesso, chaves };
}

/** O preço de uma habilidade até o nível: os níveis somam; o humanoide paga o triplo fora da vocação; a chave, nada. */
export function precoDaHabilidadeDaCriatura(hab, nivel, ctxH) {
  const n = normalizarNome(hab?.name);
  const ate = Math.max(0, NIVEIS.indexOf(nivel));
  const chave = ctxH.chaves.has(n);
  const fora = ctxH.humanoide && !ctxH.acesso.has(n);
  const passos = NIVEIS.slice(0, ate + 1).map((lv) => {
    const base = custoDoNivel(hab, lv);
    const mult = chave ? 0 : fora ? MULT_HUMANOIDE : 1;
    return { nivel: lv, base, mult, total: base * mult, motivo: chave ? "chave" : fora ? "fora da vocação: o triplo" : "" };
  });
  return { passos, total: passos.reduce((t, p) => t + p.total, 0) };
}

/** Os pontos de habilidade: os do desafio (menos as Aptidões Inferiores), as escolhidas, o que resta. */
export function contaDasHabilidades(estado, cat) {
  const l = linhaDoDesafio(estado.desafio);
  const aptidoes = (estado.tracos ?? []).filter((t) => t.id === "aptidoes-inferiores").length;
  const total = l.habilidades - PONTOS_POR_APTIDAO * aptidoes;
  const ctxH = contextoDasHabilidades(estado, cat);
  const linhas = (estado.habilidades ?? []).map((c) => {
    const hab = cat.porChave.get(c.chave);
    return hab ? { ...c, hab, ...precoDaHabilidadeDaCriatura(hab, c.nivel, ctxH) } : null;
  }).filter(Boolean);
  const gasto = linhas.reduce((t, x) => t + x.total, 0);
  return { base: l.habilidades, aptidoes, total, gasto, resta: total - gasto, linhas, ctxH };
}

/**
 * As habilidades que a janela oferece: todas (as criaturas pagam o preço
 * normal) — o humanoide, separadas em "da vocação" e "fora". Sem as já
 * escolhidas, a chave e as outras opções de uma família de uma só (outro
 * Pacto, outro Juramento, outra Presa de Caça) já escolhida — a Escola
 * Arcana se repete, uma por palavra (27/12).
 */
export function habilidadesParaCriatura(estado, cat) {
  const ctxH = contextoDasHabilidades(estado, cat);
  const nomes = (estado.habilidades ?? []).map((c) => cat.porChave.get(c.chave)?.name).filter(Boolean);
  if (ctxH.escolha?.escolhida) nomes.push(ctxH.escolha.escolhida.name);
  const tem = new Set(nomes.map(normalizarNome));
  const tomadas = [...familiasUnicas(cat)].filter((f) => nomes.some((n) => daFamilia(n, f)));
  const listas = [];
  const fora = [];
  for (const h of cat.habilidades ?? []) {
    const n = normalizarNome(h.name);
    if (tem.has(n) || ctxH.chaves.has(n)) continue;
    if (tomadas.some((f) => daFamilia(h.name, f))) continue;
    (!ctxH.humanoide || ctxH.acesso.has(n) ? listas : fora).push(h);
  }
  return { listas, fora, ctxH };
}

/* ------------------------------------------------------------------ */
/*  PV, PM, tesouro, problemas                                         */
/* ------------------------------------------------------------------ */

/** PV = Vigor + tamanho + tipo + nível; PM = Mente + tipo + nível; PH = nível (o do guia). */
export function recursosDaCriatura(estado, cat) {
  const l = linhaDoDesafio(estado.desafio);
  const fin = atributosFinais(estado);
  const tam = TAMANHOS[estado.tamanho] ?? TAMANHOS[TAMANHO_PADRAO];
  const tipo = TIPOS[estado.tipo];
  let pvTipo = tipo?.pv ?? 0;
  let pmTipo = tipo?.pm ?? 0;
  if (tipo?.vocacao) {
    const voc = estado.vocacao ? cat?.porChave?.get(estado.vocacao) : null;
    pvTipo = valorDe(voc?.system?.hpBonus);
    pmTipo = valorDe(voc?.system?.mpBonus);
  }
  return {
    pv: fin.vigor + tam.pv + pvTipo + l.nivel, pm: fin.mente + pmTipo + l.nivel, ph: l.nivel,
    partes: { vigor: fin.vigor, mente: fin.mente, tamanho: tam.pv, pvTipo, pmTipo, nivel: l.nivel },
  };
}

/**
 * As rolagens adicionais de tesouro: Vigor ou Percepção acima de um quarto
 * (para cima) dos pontos distribuídos → Bens; Força ou Agilidade →
 * Consumíveis Mágicos; Mente, com a Palavra Arcana → Equipamentos Mágicos; e
 * o especial do tipo (por criatura no encontro).
 */
export function tesouroDaCriatura(estado, cat) {
  const a = estado.atributos ?? {};
  const distribuidos = ATRIBUTOS_DA_CRIATURA.reduce((t, k) => t + (Number(a[k]) || 0), 0);
  const quarto = Math.ceil(distribuidos / 4);
  const acima = (k) => (Number(a[k]) || 0) > quarto;
  const palavra = (estado.habilidades ?? []).some((c) => palavraDaHabilidade(cat?.porChave?.get(c.chave)?.name));
  const porAtributos = [];
  if (acima("vigor") || acima("percepcao")) porAtributos.push("Bens");
  if (acima("forca") || acima("agilidade")) porAtributos.push("Consumíveis Mágicos");
  if (acima("mente") && palavra) porAtributos.push("Equipamentos Mágicos");
  const doTipo = TIPOS[estado.tipo]?.tesouro ?? [];
  return { quarto, porAtributos, doTipo, padrao: !porAtributos.length && !doTipo.length };
}

/** As palavras dos Vínculos Arcanos (os do tipo e os escolhidos). */
export function palavrasDosVinculos(estado) {
  return [...tracosDoTipo(estado), ...(estado.tracos ?? [])].filter((t) => t.id === "vinculo-arcano" && t.palavra).map((t) => t.palavra);
}

/** O que impede criar (vazio = pronto). */
export function problemasDaCriatura(estado, cat) {
  const out = [];
  const tipo = TIPOS[estado.tipo];
  if (!tipo) out.push("Escolha o tipo da criatura (passo 1).");
  if (!ORIGENS[estado.origem]) out.push("Escolha a origem da criatura (passo 1).");
  if (tipo?.escolha === "elemento" && !ELEMENTOS_DO_DRAGAO[estado.escolhaDoTipo]) out.push("Escolha o elemento do dragão (passo 1).");
  if (tipo?.escolha === "palavra" && !PALAVRAS_DA_FADA.includes(estado.escolhaDoTipo)) out.push("Escolha a palavra arcana da fada (passo 1).");
  if (tipo?.vocacao) {
    const ctxH = contextoDasHabilidades(estado, cat);
    if (!ctxH.vocacao) out.push("Escolha a vocação do humanoide (passo 1).");
    else if (ctxH.escolha && !ctxH.escolha.escolhida) out.push(`Escolha a habilidade-chave de ${ctxH.vocacao.name}: ${ctxH.escolha.familia} (passo 1).`);
  }
  const at = contaDosAtributos(estado);
  if (at.resta > 0) out.push(`Distribua os ${at.total} pontos de atributo (faltam ${at.resta}).`);
  if (at.resta < 0) out.push(`Pontos de atributo demais (${-at.resta} acima de ${at.total}).`);
  if (ATRIBUTOS_DA_CRIATURA.some((k) => (Number(estado.atributos?.[k]) || 0) > at.max)) out.push(`Nenhum atributo passa de ${at.max} no desafio ${linhaDoDesafio(estado.desafio).desafio}.`);
  const hb = contaDasHabilidades(estado, cat);
  if (hb.resta < 0) out.push(`As habilidades passam dos pontos de habilidade em ${-hb.resta}.`);
  const tr = contaDosTracos(estado);
  if (tr.resta < 0) out.push(`O tamanho e os traços passam dos pontos de traço em ${-tr.resta}.`);
  for (const sel of estado.tracos ?? []) {
    const f = faltasDoTraco(sel);
    if (f.length) out.push(`${TRACO[sel.id]?.nome ?? sel.id}: escolha ${f.join(", ")} (passo 5).`);
  }
  const palavras = palavrasDosVinculos(estado);
  if (new Set(palavras).size < palavras.length) out.push("Cada Vínculo Arcano é de uma palavra arcana diferente.");
  // Proteção e vulnerabilidade ao mesmo tipo de dano: não pode.
  const todos = [...tracosDoTipo(estado), ...(estado.tracos ?? [])];
  const protegidos = new Set();
  for (const t of todos) {
    if (t.id === "protecao-natural") (t.danos ?? []).forEach((d) => protegidos.add(d));
    if (t.id === "armadura-natural") DANOS_FISICOS.forEach((d) => protegidos.add(d));
  }
  const vulneraveis = todos.filter((t) => t.id === "vulnerabilidade" || t.id === "vulnerabilidade-maior").flatMap((t) => t.danos ?? []);
  const ambos = [...new Set(vulneraveis.filter((d) => protegidos.has(d)))];
  if (ambos.length) out.push(`Não se tem Proteção e Vulnerabilidade ao mesmo tipo de dano (${ambos.map(rotuloDe).join(", ")}).`);
  return out;
}

/* ------------------------------------------------------------------ */
/*  O que vai para a ficha                                             */
/* ------------------------------------------------------------------ */

const IMG_TRACO = "icons/svg/aura.svg";
const IMG_ATAQUE = "icons/svg/sword.svg";

/** O texto de um traço na ficha: a descrição, o nível escolhido, as escolhas e as contas. */
export function htmlDoTraco(sel, ctx, { doTipo = "", ataques = [] } = {}) {
  const def = TRACO[sel.id];
  const nv = nivelDoTraco(def, sel.nivel);
  const escolhas = (def.escolhas ?? []).filter((e) => e.tipo !== "ataque").map((e) => {
    const v = sel[e.campo];
    // Uma escolha que não vale no nível escolhido (a barreira no nível de 2 pontos) não aparece.
    if (e.tipo === "um" && v && !listaDaEscolha(e, nv).includes(v)) return "";
    const txt = Array.isArray(v) ? v.map(rotuloDe).join(", ") : (e.tipo === "texto" ? v : rotuloDe(v));
    return txt ? `<p><b>${esc(e.rotulo)}:</b> ${esc(txt)}</p>` : "";
  }).join("");
  const atq = sel.ataque ? ataques.find((a) => String(a.uid) === String(sel.ataque)) : null;
  const extra = def.extra?.(sel, ctx, nv);
  return `<p>${esc(def.desc)}</p>
    <p><b>${esc(pts(nv.custo))}:</b> ${esc(nv.texto)}</p>
    ${escolhas}${atq ? `<p><b>Ataque vinculado:</b> ${esc(atq.nome)}</p>` : ""}${extra ? `<p>${esc(extra)}</p>` : ""}
    <p><em>${doTipo ? `Traço do tipo (${esc(doTipo)}): de graça.` : `Criação de Criatura: ${esc(pts(nv.custo))} de traço.`}</em></p>`;
}

/**
 * A AURA DE EFEITO no mapa (sistema de 20/12): a aura que só os inimigos
 * sentem — o atributo da aura contra o mesmo atributo deles, ao erguê-la, ao
 * entrar e no começo do turno — e quem falha é empurrado para fora dela pelo
 * movimento da ação. Na barreira repulsora, a mesma área é também a BARREIRA
 * do sistema, que protege só os aliados (a criatura conta como aliada de si
 * mesma): quem ataca de fora precisa superar a rolagem da aura. O alcance é o
 * do guia: o dobro do nível. A aura fica a cena.
 * @returns {object[]|null} as ações, ou null (só o texto)
 */
export function acoesDaAura(sel, { nome, nv }) {
  const modo = auraNoMapa(sel, nv);
  if (modo !== "repulsao" && modo !== "barreira") return null;
  const attr = ATRIBUTOS_DE_ATAQUE.includes(sel.atributo) ? sel.atributo : "forca";
  const rot = ROTULO_DO_ATRIBUTO[attr] ?? attr;
  const barreira = modo === "barreira";
  const aura = {
    ...acaoDeAtaque({ label: `${nome} — aura de 2 × Nível m: ${rot} contra ${rot} dos inimigos (ao erguê-la, ao entrar e no começo do turno) — quem falha é empurrado para fora`
      + (barreira ? "; quem ataca a criatura e os aliados lá dentro, de fora, precisa superar a rolagem da aura" : ""),
      rollAttr: attr, damage: "", isMelee: false }),
    targetMode: "aura", area: "2*@nivel", includeSelf: false, isMelee: false, range: "0", scalingDamage: false,
    defenseAttr2: "", persistArea: true, persistRounds: "0", persistDurationMode: "rounds", persistTrigger: "both",
    areaFilter: "enemies", canRoll: true, defenseAttr: attr, appliesEffects: [],
    movement: { enabled: true, kind: "outOfArea", who: "targets", distance: "0", lateralSide: "right", ignoreWalls: false, snap: true },
    // A aura é passiva: erguê-la (no começo da cena) não gasta ação.
    actionCost: "none",
    ...(barreira ? { isBarrier: true, barrierAll: false, barrierAllies: true, barrierEnemies: false } : {}),
  };
  return [aura];
}

/** O item de um traço (escolhido ou do tipo). */
export function itemDoTraco(sel, ctx, { doTipo = "", ataques = [], tracos = [] } = {}) {
  const def = TRACO[sel.id];
  const nv = nivelDoTraco(def, sel.nivel);
  const system = {
    source: "other", description: htmlDoTraco(sel, ctx, { doTipo, ataques }), isWeapon: false, actions: [],
    effects: clone(def.efeitos?.(sel, ctx, nv) ?? []),
    // O Territorial se liga na ficha quando ela defende o território.
    // (a Condição Circunstancial, quando é a Regeneração: liga quando a situação acontece).
    mode: (typeof def.ativavel === "function" ? def.ativavel(sel) : def.ativavel) ? "active" : "passive", active: false,
  };
  const nome = nomeDoTraco(sel, ctx);
  // O Ataque Especial: o ataque vai para os equipamentos (itemDoAtaqueEspecial); o traço fica com o texto.
  if (def.ataque) {
    const atq = ataques.find((a) => String(a.uid) === String(sel.uid));
    if (atq) {
      system.actions = [acaoDeTexto(`${nome} — o ataque (${atq.nome}) está nos equipamentos da ficha`)];
      system.description += `<p><em>O ataque deste traço está nos equipamentos da ficha: <b>${esc(atq.nome)}</b>.</em></p>`;
    }
  }
  // A Aura de Efeito no mapa (20/12): a repulsão e, na barreira, a casca.
  const daAura = def.id === "aura-efeito" ? acoesDaAura(sel, { nome, nv }) : null;
  if (daAura) system.actions = daAura;
  if (!system.actions.length) system.actions = [acaoDeTexto(rotuloDeTexto(nome, def.extra?.(sel, ctx, nv) || nv.texto))];
  classificarItem(system, "natural");
  return {
    name: nome, type: "traco", img: def.ataque ? IMG_ATAQUE : IMG_TRACO, system,
    flags: { [MODULE_ID]: { criatura: { traco: def.id, nivel: sel.nivel, custo: doTipo ? 0 : nv.custo, doTipo: !!doTipo } } },
  };
}

/**
 * As tipagens das armas naturais da criatura — as mesmas das do compêndio
 * (Garras, Presas, Cauda...): Usar Armas [Naturais], [Desarmado] e [Corpo a
 * Corpo] valem nelas.
 */
export const TIPAGENS_DA_ARMA_NATURAL = Object.freeze(["naturais", "desarmado", "corpo_a_corpo"]);
/** As categorias dos equipamentos de ataque da criatura. */
export const CATEGORIA_DA_ARMA_NATURAL = "Arma Natural";
export const CATEGORIA_DO_ATAQUE_ESPECIAL = "Ataque Especial";
const SEM_CUSTO = Object.freeze({ platina: 0, ouro: 0, prata: 0, cobre: 0 });
const NOTA_DA_ARMA_NATURAL = "Grupo: Naturais / Desarmado (Corpo a Corpo) — as habilidades de arma desses grupos (Usar Armas [Naturais]...) valem neste ataque.";
const NOTA_DO_ATAQUE_ESPECIAL = "O guia: um ataque incomum, que não é arma comum nem arma natural — sem tipagem de arma (as habilidades de arma só valem se você marcar uma tipagem aqui).";

/**
 * Um ataque da criatura como EQUIPAMENTO (pedido de 28/12): o tipo de item
 * que carrega as tipagens de arma — as habilidades de arma (Usar Armas
 * [Naturais]...) valem nele; um traço não tem tipagem. E a janela de
 * Encantamento de Itens só encanta equipamentos.
 * Passivo, de graça, sem peso, como as armas naturais do compêndio.
 */
export function equipamentoDeAtaque({ nome, categoria, tags = [], notas = "", description = "", actions = [], flags = {}, img = IMG_ATAQUE }) {
  const system = {
    category: categoria, tags: [...tags], tagsExtra: "", qty: 1, weight: 0, price: "", notes: notas,
    cost: { ...SEM_CUSTO }, description, actions, effects: [], mode: "passive", active: false,
  };
  classificarItem(system, "natural");
  return { name: nome, type: "equipamento", img, system, flags };
}

/** O item de uma arma natural: o equipamento com o ataque (as tipagens Naturais, Desarmado e Corpo a Corpo). */
export function itemDoAtaqueNatural(atq, estado, ctx, tracos) {
  const arma = ARMAS_NATURAIS[atq.arma];
  const tam = TAMANHOS[estado.tamanho] ?? TAMANHOS[TAMANHO_PADRAO];
  const vinc = vinculadosA(atq.uid, tracos).map((t) => nomeDoTraco(t, ctx));
  return equipamentoDeAtaque({
    nome: atq.nome, categoria: CATEGORIA_DA_ARMA_NATURAL, tags: TIPAGENS_DA_ARMA_NATURAL, notas: "Arma natural",
    description: `<p><b>Arma natural</b> (${esc(arma.label)}): ${esc(ROTULO_DO_DANO[arma.tipo])} ${esc(comSinal(atq.dano))} no tamanho ${esc(tam.label)} — `
      + `ataque com ${esc(ROTULO_DO_ATRIBUTO[atq.atributo] ?? "Força")}, alcance ${tam.alcance ? `${tam.alcance}m` : "adjacente"}.</p>`
      + `<p><em>O dano da tabela de armas naturais já conta o tamanho: a ação não soma o bônus de arma do tamanho.</em></p>`
      + `<p><em>${esc(NOTA_DA_ARMA_NATURAL)}</em></p>`
      + (vinc.length ? `<p><b>Traços neste ataque:</b> ${esc(vinc.join(", "))}</p>` : ""),
    actions: [acaoDoAtaque(atq, tracos, ctx)],
    flags: { [MODULE_ID]: { criatura: { arma: atq.arma } } },
  });
}

/**
 * O item do Ataque Especial: o equipamento com o ataque (o traço fica com o
 * texto). Sem tipagem de arma: o guia diz que ele não é arma comum nem arma
 * natural — as habilidades de arma não valem nele (a menos que se marque
 * uma tipagem na ficha).
 */
export function itemDoAtaqueEspecial(atq, sel, ctx, tracos) {
  const tam = TAMANHOS[ctx?.tamanho] ?? null;
  const vinc = vinculadosA(atq.uid, tracos).map((t) => nomeDoTraco(t, ctx));
  const alcance = atq.corpoACorpo ? (tam?.alcance ? `corpo a corpo (${tam.alcance}m)` : "corpo a corpo") : `${atq.alcance}m`;
  return equipamentoDeAtaque({
    nome: atq.nome, categoria: CATEGORIA_DO_ATAQUE_ESPECIAL, tags: [], notas: "Ataque especial",
    description: `<p><b>Ataque Especial</b>${sel ? ` (o traço ${esc(nomeDoTraco(sel, ctx))})` : ""}: ataque com ${esc(rotuloDe(atq.atributo) || "Força")}, `
      + `${esc(rotuloDe(atq.danoTipo) || "dano")} de metade do nível (para cima), alcance ${esc(alcance)}.</p>`
      + `<p><em>${esc(NOTA_DO_ATAQUE_ESPECIAL)}</em></p>`
      + (vinc.length ? `<p><b>Traços neste ataque:</b> ${esc(vinc.join(", "))}</p>` : ""),
    actions: [acaoDoAtaque(atq, tracos, ctx)],
    flags: { [MODULE_ID]: { criatura: { ataque: "especial" } } },
  });
}

/** O traço do tipo: os PV e os PM bônus, a origem, o desafio, o tesouro (e o nível 0 do desafio 1). */
export function itemDoTipo(estado, cat) {
  const tipo = TIPOS[estado.tipo];
  const l = linhaDoDesafio(estado.desafio);
  const origem = ORIGENS[estado.origem];
  const tes = tesouroDaCriatura(estado, cat);
  const effects = [];
  if (!tipo.vocacao) {
    if (tipo.pv) effects.push(efeito("stat", "hp", tipo.pv, `${ROTULO_DO_TIPO[estado.tipo]}: +${tipo.pv} PV`));
    if (tipo.pm) effects.push(efeito("stat", "mp", tipo.pm, `${ROTULO_DO_TIPO[estado.tipo]}: +${tipo.pm} PM`));
  }
  // Nível 0 (desafio 1): a ficha não aceita 0 e conta 1 — sem o PV, o PM e o PH que ele daria.
  if (l.nivel < 1) {
    for (const [k, r] of [["hp", "PV"], ["mp", "PM"], ["heroic", "PH"]]) effects.push(efeito("stat", k, -1, `Nível 0 (desafio 1): −1 ${r}`));
  }
  const tesouro = tes.padrao ? "Padrão" : [...tes.porAtributos.map((r) => `+1 rolagem de ${r}`), ...tes.doTipo.map((r) => `+1 rolagem de ${r} (do tipo, por criatura no encontro)`)].join("; ");
  const resumo = `${tipo.vocacao ? "PV e PM da vocação" : `+${tipo.pv} PV, +${tipo.pm} PM`}; origem ${origem?.label ?? "—"}; desafio ${l.desafio} (${l.desafio} de XP)`;
  const system = {
    source: "other", isWeapon: false, mode: "passive", active: false, effects,
    actions: [acaoDeTexto(`${ROTULO_DO_TIPO[estado.tipo]} — ${resumo}`)],
    description: `<p><b>${esc(tipo.label)}.</b> ${esc(tipo.desc)}</p>
      <p><b>Desafio ${l.desafio}</b> — nível ${l.nivel}${l.nivel < 1 ? " (a ficha conta 1, com −1 PV, PM e PH)" : ""}; derrotá-la dá ${l.desafio} de XP ao grupo.</p>
      <p><b>Origem:</b> ${esc(origem?.label ?? "—")}${origem ? ` — ${esc(origem.desc)}` : ""}</p>
      <p><b>PV e PM bônus:</b> ${tipo.vocacao ? "os da vocação" : `+${tipo.pv} PV, +${tipo.pm} PM`}.</p>
      ${tipo.especial ? `<p><b>Especial:</b> ${esc(tipo.especial)}</p>` : ""}
      <p><b>Tesouro:</b> ${esc(tesouro)}.</p>
      ${atributosFinais(estado).mente <= 1 ? "<p><em>Criaturas com Mente 1 (ou menos) normalmente são incapazes de falar idiomas.</em></p>" : ""}
      <p><em>Criação de Criatura (Guia de Criação de Monstros).</em></p>`,
  };
  classificarItem(system, "natural");
  const tesFlag = { porAtributos: tes.porAtributos, doTipo: tes.doTipo };
  return {
    name: `${ROTULO_DO_TIPO[estado.tipo]} (desafio ${l.desafio})`, type: "traco", img: IMG_TRACO, system,
    flags: { [MODULE_ID]: { criatura: { tipo: estado.tipo, origem: estado.origem, desafio: l.desafio, nivel: l.nivel, tesouro: tesFlag } } },
  };
}

/** O traço do tamanho: a categoria (o sistema tira dela os PV, o alcance e o bônus de arma) e o quadrúpede. */
export function itemDoTamanho(estado) {
  const tam = TAMANHOS[estado.tamanho] ?? TAMANHOS[TAMANHO_PADRAO];
  const quad = estado.locomocao === "quadrupede";
  const effects = [efeito("size", estado.tamanho, "0", `Tamanho: ${tam.label}`)];
  // O sistema soma o deslocamento do bípede; o quadrúpede tem a diferença a mais.
  if (quad && tam.quadrupede !== tam.bipede) effects.push(efeito("stat", "deslocamento", tam.quadrupede - tam.bipede, `Quadrúpede: +${tam.quadrupede - tam.bipede}m de deslocamento`));
  const system = {
    source: "other", isWeapon: false, mode: "passive", active: false, effects,
    actions: [acaoDeTexto(`Tamanho ${tam.label} — deslocamento +${quad ? tam.quadrupede : tam.bipede}m, alcance ${tam.alcance ? `${tam.alcance}m` : "adjacente"}, PV ${comSinal(tam.pv)}, armas ${comSinal(tam.armas)}`)],
    description: `<p><b>${esc(tam.label)}</b> (${quad ? "quadrúpede" : "bípede"}) — ${esc(pts(tam.custo))} de traço${tam.custo < 0 ? " (dá pontos)" : ""}.</p>
      <p>Deslocamento +${quad ? tam.quadrupede : tam.bipede}m (bípede +${tam.bipede}m, quadrúpede +${tam.quadrupede}m) · PV ${comSinal(tam.pv)} · armas ${comSinal(tam.armas)} no dano · alcance corpo a corpo ${tam.alcance ? `${tam.alcance}m` : "adjacente"}.</p>`,
  };
  classificarItem(system, "natural");
  return { name: `Tamanho: ${tam.label} (${quad ? "quadrúpede" : "bípede"})`, type: "traco", img: IMG_TRACO, system,
    flags: { [MODULE_ID]: { criatura: { tamanho: estado.tamanho, locomocao: estado.locomocao } } } };
}

/**
 * O plano da criatura: a atualização da ficha e os itens, na ordem — o tipo,
 * o tamanho, os traços do tipo e os escolhidos, as armas naturais, a vocação
 * do humanoide (e a chave), as habilidades e as magias menores.
 */
export function montarCriatura(estado, cat, actor = null) {
  const l = linhaDoDesafio(estado.desafio);
  const ctx = contextoDaCriatura(estado);
  const fin = atributosFinais(estado);
  const manter = actor && !estado.limpar;
  const doTipo = tracosDoTipo(estado);
  const escolhidos = estado.tracos ?? [];
  const todos = [...doTipo, ...escolhidos];
  const ataques = ataquesDaCriatura(estado);
  const atualizacao = {
    "system.details.level": Math.max(1, l.nivel),
    "system.details.creatureType": estado.tipo,
  };
  for (const k of ATRIBUTOS_DA_CRIATURA) {
    atualizacao[`system.attributes.${k}.value`] = fin[k];
    atualizacao[`system.attributes.${k}.dice`] = 0;
  }
  // As palavras dos Vínculos Arcanos entram nas palavras conhecidas.
  const palavras = palavrasDosVinculos(estado);
  if (palavras.length) {
    const antes = manter ? [...(actor.system?.magic?.knownWords ?? [])] : [];
    atualizacao["system.magic.knownWords"] = [...new Set([...antes, ...palavras])];
  }
  // Condição Constante: a condição marcada na ficha (as que o sistema tem).
  const constantes = escolhidos.filter((t) => t.id === "condicao-constante" && CONDICOES_DO_SISTEMA.has(t.condicao)).map((t) => t.condicao);
  if (constantes.length) {
    const antes = manter ? [...(actor.system?.conditions ?? [])] : [];
    atualizacao["system.conditions"] = [...new Set([...antes, ...constantes])];
  }
  const itens = [itemDoTipo(estado, cat), itemDoTamanho(estado)];
  const rotuloDoTipo = ROTULO_DO_TIPO[estado.tipo] ?? "";
  for (const sel of doTipo) itens.push(itemDoTraco(sel, ctx, { doTipo: rotuloDoTipo, ataques, tracos: todos }));
  for (const sel of escolhidos) itens.push(itemDoTraco(sel, ctx, { ataques, tracos: todos }));
  for (const atq of ataques.filter((a) => a.tipo === "natural")) itens.push(itemDoAtaqueNatural(atq, estado, ctx, todos));
  for (const atq of ataques.filter((a) => a.tipo === "especial")) {
    itens.push(itemDoAtaqueEspecial(atq, escolhidos.find((t) => String(t.uid) === String(atq.uid)), ctx, todos));
  }
  // O humanoide: a vocação (com a chave escolhida no lugar da genérica) e a chave.
  const ctxH = contextoDasHabilidades(estado, cat);
  if (ctxH.humanoide && ctxH.vocacao) {
    const defs = definicoesParaCriar({ vocacao: ctxH.vocacao }, ctxH.escolha);
    const dados = dadosParaCriar(defs.vocacao);
    if (defs.vocacao !== ctxH.vocacao) {
      dados.system = { ...(dados.system ?? {}), keySkills: clone(defs.vocacao.system.keySkills), progressionList: clone(defs.vocacao.system.progressionList) };
    }
    itens.push(dados);
    const jaTem = new Set(manter ? [...actor.items].map((i) => `${i.type}|${String(i.name).trim().toLowerCase()}`) : []);
    itens.push(...concedidosPelasDefinicoes({ vocacao: defs.vocacao }, jaTem));
  }
  for (const c of contaDasHabilidades(estado, cat).linhas) {
    const dados = dadosParaCriar(c.hab);
    dados.system = { ...(dados.system ?? {}), level: c.nivel, xpSource: "", xpSourceA: "inherit", xpSourceE: "inherit" };
    itens.push(dados);
  }
  // As magias menores das palavras: a Palavra Arcana comprada e o Vínculo Arcano.
  const daFicha = new Set(manter ? [...actor.items].filter((i) => i.type === "magia").map((i) => normalizarNome(i.name)) : []);
  const dasPalavras = new Set([...contaDasHabilidades(estado, cat).linhas.map((c) => palavraDaHabilidade(c.hab.name)).filter(Boolean), ...palavras]);
  const magias = magiasDasPalavras(dasPalavras, cat.magias ?? [], daFicha);
  for (const m of magias) itens.push(dadosParaCriar(m));
  // Efeitos vinculados: o que uma ação aplica de uma vez e acaba de uma vez
  // vira um efeito só no alvo (vinculos.mjs; os do compêndio já vêm assim).
  for (const d of itens) vincularItem(d);
  return { atualizacao, itens, magias, linha: l, recursos: recursosDaCriatura(estado, cat) };
}

/**
 * Aplica o plano na ficha do NPC. Com "começar do zero", apaga antes os itens
 * que ela tem; sem, só troca a vocação (o humanoide).
 */
export async function aplicarCriatura(actor, estado, cat) {
  const plano = montarCriatura(estado, cat, actor);
  // Animações das armas naturais e dos ataques especiais (removíveis na ficha).
  for (const d of plano.itens) {
    if (["traco", "equipamento"].includes(d.type) && d.system?.actions?.length) {
      try { animarItem(d); } catch (e) { /* sem animação, o ataque funciona igual */ }
    }
  }
  if (estado.limpar) {
    const ids = [...actor.items].map((i) => i.id);
    if (ids.length) await actor.deleteEmbeddedDocuments("Item", ids);
  } else if (plano.itens.some((i) => i.type === "vocacao")) {
    const ids = [...actor.items].filter((i) => i.type === "vocacao").map((i) => i.id);
    if (ids.length) await actor.deleteEmbeddedDocuments("Item", ids);
  }
  await actor.update(plano.atualizacao);
  // ligeiaConfirmedReplace: a vocação já foi trocada aqui; ligeiaCriacao: as
  // magias das palavras e a chave já vão no plano (os ganchos não repetem).
  await actor.createEmbeddedDocuments("Item", plano.itens, { ligeiaConfirmedReplace: true, ligeiaCriacao: true });
  // Começa com os PV, os PM e os Pontos Heróicos cheios.
  const r = actor.system?.resources ?? {};
  const cheio = {};
  for (const k of ["hp", "mp", "heroic"]) if (Number.isFinite(Number(r[k]?.max))) cheio[`system.resources.${k}.value`] = Number(r[k].max);
  if (Object.keys(cheio).length) await actor.update(cheio);
  return plano;
}

/* ------------------------------------------------------------------ */
/*  As fichas de antes da 0.53.0: os ataques eram traços               */
/* ------------------------------------------------------------------ */

/** A ação é um ataque (o golpe que rola contra a defesa)? */
const ehAcaoDeAtaque = (a) => !!a && a.canRoll === true && (a.isWeapon === true || /^Ataque\b/.test(String(a.label ?? "")));
/** "Ataque — Sopro" → "Sopro". */
const nomeDaAcaoDeAtaque = (a) => String(a?.label ?? "").replace(/^Ataque\s*[—–-]\s*/, "").trim();
/** Os campos que só o traço tem (o equipamento não os guarda). */
const SO_DO_TRACO = ["source", "isWeapon"];

/**
 * O que muda numa ficha cujos ataques de criatura ainda são traços (a
 * Criação de Criatura até a 0.52.0): { criar, atualizar, tirar, n }.
 *  - a arma natural (o traço com flags.criatura.arma) vira o equipamento de
 *    mesmo nome — as ações, os efeitos, os encantamentos e as animações como
 *    estão —, com a categoria e as tipagens das armas naturais; o traço sai;
 *  - o Ataque Especial (o traço com o ataque): os ataques vão para um
 *    equipamento com o nome do ataque (e os encantamentos deles junto); o
 *    traço fica, com a ação de texto.
 * Só os itens marcados pela Criação de Criatura: um traço feito à mão fica.
 * As referências das ações para o próprio item passam para o id novo.
 */
export function ataquesParaEquipamentos(itens, { novoId = novoIdDocumento } = {}) {
  const criar = [];
  const atualizar = [];
  const tirar = [];
  for (const it of itens ?? []) {
    const d = typeof it?.toObject === "function" ? it.toObject() : clone(it);
    if (!d || d.type !== "traco") continue;
    const marca = d.flags?.[MODULE_ID]?.criatura ?? {};
    const sys = d.system ?? {};
    if (marca.arma) {
      const id = novoId();
      const system = clone(sys);
      for (const k of SO_DO_TRACO) delete system[k];
      normalizarAutoRefs({ system }, { id, nome: d.name, ids: [d._id ?? it?.id], nomes: [d.name] });
      Object.assign(system, {
        category: CATEGORIA_DA_ARMA_NATURAL, tags: [...TIPAGENS_DA_ARMA_NATURAL], tagsExtra: "", qty: 1, weight: 0, price: "",
        notes: "Arma natural", cost: { ...SEM_CUSTO },
        description: `${system.description ?? ""}<p><em>${esc(NOTA_DA_ARMA_NATURAL)}</em></p>`,
      });
      criar.push({ _id: id, name: d.name, type: "equipamento", img: d.img, system, flags: clone(d.flags ?? {}),
        effects: clone(d.effects ?? []), sort: d.sort ?? 0 });
      tirar.push(d._id ?? it?.id);
      continue;
    }
    if (marca.traco === "ataque-especial") {
      const acoes = sys.actions ?? [];
      const ataques = acoes.filter(ehAcaoDeAtaque);
      if (!ataques.length) continue;
      const id = novoId();
      const nome = nomeDaAcaoDeAtaque(ataques[0]) || "Ataque Especial";
      const moverAcoes = clone(ataques);
      // As referências do traço para ele mesmo, nas ações que vão: o equipamento novo.
      normalizarAutoRefs({ system: { actions: moverAcoes } }, { id, nome, ids: [d._id ?? it?.id], nomes: [d.name] });
      const ficam = acoes.filter((a) => !ehAcaoDeAtaque(a));
      criar.push(equipamentoDeAtaque({
        nome, categoria: CATEGORIA_DO_ATAQUE_ESPECIAL, tags: [], notas: "Ataque especial", img: d.img,
        description: `<p><b>Ataque Especial</b> (o traço ${esc(d.name)}).</p><p><em>${esc(NOTA_DO_ATAQUE_ESPECIAL)}</em></p>`,
        actions: moverAcoes, flags: { [MODULE_ID]: { criatura: { ataque: "especial" } } },
      }));
      Object.assign(criar.at(-1), { _id: id });
      // Os encantamentos do traço estavam nos ataques: vão junto.
      if ((sys.enchantments ?? []).length) criar.at(-1).system.enchantments = clone(sys.enchantments);
      atualizar.push({
        _id: d._id ?? it?.id, "system.isWeapon": false, "system.enchantments": [],
        "system.actions": ficam.length ? ficam : [acaoDeTexto(`${d.name} — o ataque (${nome}) está nos equipamentos da ficha`)],
        "system.description": `${sys.description ?? ""}<p><em>O ataque deste traço está nos equipamentos da ficha: <b>${esc(nome)}</b>.</em></p>`,
      });
    }
  }
  return { criar, atualizar, tirar, n: criar.length };
}

/**
 * A conversão do mundo (o Mestre, ao abrir — depois da migração do mundo):
 * as fichas de criatura com ataques ainda como traços. Só os atores do
 * mundo (os tokens sem vínculo seguem o ator, a menos que tenham mexido nos
 * itens). Cria antes e tira depois: se algo falhar, nada se perde.
 */
export async function converterAtaquesDasCriaturas(g = globalThis.game) {
  const gm = g?.users?.activeGM;
  if (!g?.user?.isGM || (gm && gm.id !== g.user.id)) return 0;
  let n = 0;
  let fichas = 0;
  for (const actor of g.actors ?? []) {
    const { criar, atualizar, tirar } = ataquesParaEquipamentos(actor.items ?? []);
    if (!criar.length) continue;
    try {
      await actor.createEmbeddedDocuments("Item", criar, { keepId: true, ligeiaAnimacoes: true, ligeiaCriacao: true });
      if (atualizar.length) await actor.updateEmbeddedDocuments("Item", atualizar, { ligeiaAnimacoes: true });
      if (tirar.length) await actor.deleteEmbeddedDocuments("Item", tirar);
      n += criar.length;
      fichas += 1;
    } catch (e) {
      console.warn(`Ligeia — Livro do Jogador | não consegui passar os ataques de ${actor.name} para os equipamentos:`, e);
    }
  }
  if (n) {
    globalThis.ui?.notifications?.info?.(`Livro do Jogador: ${n} ataque(s) de criatura em ${fichas} ficha(s) viraram equipamentos (as armas naturais, com as tipagens Naturais, Desarmado e Corpo a Corpo) — as habilidades de arma (Usar Armas [Naturais]...) passam a valer neles.`);
  }
  return n;
}

/* ------------------------------------------------------------------ */
/*  A janela                                                           */
/* ------------------------------------------------------------------ */

const ApplicationV2 = globalThis.foundry?.applications?.api?.ApplicationV2 ?? class {};

export class CriacaoCriaturaApp extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "ligeia-criatura-{id}",
    classes: ["ligeia-criacao", "ligeia-criatura"],
    window: { title: "Criação de Criatura", icon: "fa-solid fa-dragon", resizable: true },
    position: { width: 1100, height: 800 },
  };

  constructor(actor, options = {}) {
    super(options);
    this.actor = actor;
    this.catalogo = options.catalogo ?? null;
    this.criatura = null;
    this.rolagens = {};
  }

  get title() { return `Criação de Criatura — ${this.actor?.name ?? ""}`; }

  async #preparar() {
    if (!this.catalogo) this.catalogo = await carregarCatalogo();
    if (!this.criatura) this.criatura = estadoDaCriatura(this.actor);
  }

  #aviso(m) { globalThis.ui?.notifications?.warn?.(m); }

  /* ---------------- ações (botões e testes) ---------------- */

  irPara(passo) { this.criatura.passo = Math.min(6, Math.max(1, Number(passo) || 1)); return this.render(); }

  mudarDesafio(delta) {
    const s = this.criatura;
    s.desafio = Math.min(DESAFIO_MAX, Math.max(DESAFIO_MIN, (Number(s.desafio) || 1) + Math.sign(delta)));
    return this.render();
  }

  /** desafio, tipo, origem, tamanho, locomoção, a escolha do tipo, a vocação e a chave. */
  escolher(campo, valor) {
    const s = this.criatura;
    if (campo === "desafio") s.desafio = linhaDoDesafio(valor).desafio;
    else if (campo === "tipo") {
      s.tipo = TIPOS[valor] ? valor : "";
      s.escolhaDoTipo = "";
      // Todos os constructos são de origem Artificial; todas as fadas, de Faérian.
      if (TIPOS[s.tipo]?.origem) s.origem = TIPOS[s.tipo].origem;
      if (!TIPOS[s.tipo]?.vocacao) { s.vocacao = ""; s.chaveEscolhida = ""; }
    } else if (campo === "origem") {
      if (!TIPOS[s.tipo]?.origem) s.origem = ORIGENS[valor] ? valor : "";
    } else if (campo === "tamanho") s.tamanho = TAMANHOS[valor] ? valor : TAMANHO_PADRAO;
    else if (campo === "locomocao") s.locomocao = valor === "quadrupede" ? "quadrupede" : "bipede";
    else if (campo === "escolhaDoTipo") s.escolhaDoTipo = String(valor ?? "");
    else if (campo === "vocacao") { s.vocacao = valor || ""; s.chaveEscolhida = ""; }
    else if (campo === "chaveEscolhida") {
      s.chaveEscolhida = valor || "";
      // A escolhida é a chave, de graça: se estava entre as compradas, sai de lá.
      s.habilidades = s.habilidades.filter((c) => c.chave !== s.chaveEscolhida);
    }
    return this.render();
  }

  mudarAtributo(chave, delta) {
    const s = this.criatura;
    s.atributos = mudarAtributoDaCriatura(s.atributos, chave, delta, linhaDoDesafio(s.desafio).max);
    return this.render();
  }

  definirAtributo(chave, valor) {
    const s = this.criatura;
    const max = linhaDoDesafio(s.desafio).max;
    const antes = s.atributos;
    s.atributos = definirAtributoDaCriatura(s.atributos, chave, valor, max);
    if (s.atributos === antes && String(valor ?? "").trim() !== "") this.#aviso(`${ROTULO_DO_ATRIBUTO[chave] ?? chave}: de 0 a ${max} no desafio ${s.desafio}.`);
    return this.render();
  }

  mudarNivelDaCompra(nivel) {
    this.criatura.nivelDaCompra = NIVEIS.includes(nivel) ? nivel : "B";
    return this.render();
  }

  /** Compra uma habilidade com os pontos de habilidade (no nível pedido, ou o da janela). */
  comprarHabilidade(chave, nivel = null) {
    const s = this.criatura;
    const h = this.catalogo.porChave.get(chave);
    if (!h || s.habilidades.some((c) => c.chave === chave)) return this.render();
    const nv = nivelDaCompraPara(h, nivel ?? s.nivelDaCompra);
    const antes = contaDasHabilidades(s, this.catalogo).resta;
    s.habilidades.push({ chave, nivel: nv });
    const depois = contaDasHabilidades(s, this.catalogo).resta;
    if (depois < 0 && depois < antes) {
      s.habilidades.pop();
      this.#aviso(`${h.name}${nv === "B" ? "" : ` (${NOME_DO_NIVEL[nv]})`}: os pontos de habilidade não dão conta (restam ${antes}).`);
    }
    return this.render();
  }

  mudarNivelDaHabilidade(chave, nivel) {
    const s = this.criatura;
    const c = s.habilidades.find((x) => x.chave === chave);
    const h = this.catalogo.porChave.get(chave);
    if (!c || !h || !niveisDe(h).includes(nivel)) return this.render();
    const antes = contaDasHabilidades(s, this.catalogo).resta;
    const era = c.nivel;
    c.nivel = nivel;
    const depois = contaDasHabilidades(s, this.catalogo).resta;
    if (depois < 0 && depois < antes) {
      c.nivel = era;
      this.#aviso(`${h.name} (${NOME_DO_NIVEL[nivel]}): os pontos de habilidade não dão conta (restam ${antes}).`);
    }
    return this.render();
  }

  tirarHabilidade(chave) {
    this.criatura.habilidades = this.criatura.habilidades.filter((c) => c.chave !== chave);
    return this.render();
  }

  /** Uma arma natural nova (punhos, presas, garras, ferrões). */
  adicionarAtaque(arma) {
    const s = this.criatura;
    if (!ARMAS_NATURAIS[arma]) return this.render();
    s.ataques.push({ uid: novoUid(s), arma, nome: ARMAS_NATURAIS[arma].nomes[0], atributo: "forca" });
    return this.render();
  }

  mudarAtaque(uid, campo, valor) {
    const a = this.criatura.ataques.find((x) => x.uid === uid);
    if (a && ["nome", "atributo"].includes(campo)) a[campo] = String(valor ?? "").trim() || (campo === "nome" ? ARMAS_NATURAIS[a.arma].nomes[0] : "forca");
    return this.render();
  }

  tirarAtaque(uid) {
    const s = this.criatura;
    s.ataques = s.ataques.filter((x) => x.uid !== uid);
    // Os traços que estavam neste ataque ficam sem ele.
    for (const t of s.tracos) if (t.ataque === uid) t.ataque = "";
    return this.render();
  }

  /** Um traço do catálogo, no nível pedido (se os pontos de traço dão conta). */
  adicionarTraco(id, nivel = 0) {
    const s = this.criatura;
    const def = TRACO[id];
    if (!def) return this.render();
    if (!def.repetivel && s.tracos.some((t) => t.id === id)) return this.render();
    const nv = nivelDoTraco(def, nivel);
    const resta = contaDosTracos(s).resta;
    if (nv.custo > 0 && nv.custo > resta) {
      this.#aviso(`${def.nome} (${pts(nv.custo)}): os pontos de traço não dão conta (restam ${resta}).`);
      return this.render();
    }
    const sel = { uid: novoUid(s), id, nivel: def.niveis.indexOf(nv) };
    for (const e of def.escolhas ?? []) {
      if (e.tipo === "multi") sel[e.campo] = [];
      else if (e.tipo === "um") { const l = listaDaEscolha(e, nv); sel[e.campo] = l.length === 1 ? l[0] : ""; }
      else sel[e.campo] = "";
    }
    s.tracos.push(sel);
    return this.render();
  }

  /** Outro nível do traço (as escolhas que não cabem no novo saem). */
  mudarNivelDoTraco(uid, nivel) {
    const s = this.criatura;
    const sel = s.tracos.find((t) => t.uid === uid);
    const def = TRACO[sel?.id];
    if (!sel || !def) return this.render();
    const antes = contaDosTracos(s).resta;
    const era = sel.nivel;
    sel.nivel = Math.min(def.niveis.length - 1, Math.max(0, Number(nivel) || 0));
    const depois = contaDosTracos(s).resta;
    if (depois < 0 && depois < antes) {
      sel.nivel = era;
      this.#aviso(`${def.nome}: os pontos de traço não dão conta (restam ${antes}).`);
      return this.render();
    }
    const nv = nivelDoTraco(def, sel.nivel);
    for (const e of def.escolhas ?? []) {
      const l = listaDaEscolha(e, nv);
      if (e.tipo === "multi") sel[e.campo] = (sel[e.campo] ?? []).filter((v) => l.includes(v)).slice(0, limiteDaEscolha(e, nv));
      else if (e.tipo === "um" && !l.includes(sel[e.campo])) sel[e.campo] = l.length === 1 ? l[0] : "";
    }
    return this.render();
  }

  /** Marca ou desmarca um valor de uma escolha múltipla (nunca além do limite do nível). */
  marcarEscolha(uid, campo, valor, marcado) {
    const sel = this.criatura.tracos.find((t) => t.uid === uid);
    const def = TRACO[sel?.id];
    const e = def?.escolhas?.find((x) => x.campo === campo);
    if (!sel || !e || e.tipo !== "multi") return this.render();
    const nv = nivelDoTraco(def, sel.nivel);
    const atuais = new Set(sel[campo] ?? []);
    if (marcado) {
      if (!atuais.has(valor) && atuais.size >= limiteDaEscolha(e, nv)) {
        this.#aviso(`${def.nome}: no nível ${pts(nv.custo)}, até ${limiteDaEscolha(e, nv)} ${e.rotulo.toLowerCase()}.`);
        return this.render();
      }
      atuais.add(valor);
    } else atuais.delete(valor);
    sel[campo] = listaDaEscolha(e, nv).filter((v) => atuais.has(v));
    return this.render();
  }

  /** Uma escolha simples (lista, texto ou o ataque vinculado). */
  definirEscolha(uid, campo, valor) {
    const sel = this.criatura.tracos.find((t) => t.uid === uid);
    if (sel) sel[campo] = String(valor ?? "");
    return this.render();
  }

  tirarTraco(uid) {
    const s = this.criatura;
    s.tracos = s.tracos.filter((t) => t.uid !== uid);
    for (const t of s.tracos) if (t.ataque === uid) t.ataque = "";
    return this.render();
  }

  async criar() {
    const problemas = problemasDaCriatura(this.criatura, this.catalogo);
    if (problemas.length) {
      this.#aviso(problemas[0]);
      this.criatura.passo = 6;
      return this.render();
    }
    const n = fichaComItens(this.actor);
    if (this.criatura.limpar && n) {
      const DialogV2 = globalThis.foundry?.applications?.api?.DialogV2;
      const ok = DialogV2 ? await DialogV2.confirm({
        window: { title: "Começar do zero" },
        content: `<p>Apagar os ${n} itens que <b>${esc(this.actor.name)}</b> tem agora e criar a criatura do zero?</p>`,
        rejectClose: false,
      }) : true;
      if (!ok) return null;
    }
    const plano = await aplicarCriatura(this.actor, this.criatura, this.catalogo);
    const s = this.criatura;
    globalThis.ui?.notifications?.info?.(`${this.actor.name}: ${ROTULO_DO_TIPO[s.tipo]} ${TAMANHOS[s.tamanho].label.toLowerCase()}, desafio ${plano.linha.desafio} (nível ${plano.linha.nivel})`
      + ` — ${plano.itens.length} itens na ficha; PV ${plano.recursos.pv}, PM ${plano.recursos.pm}.`);
    await this.close();
    this.actor?.sheet?.render?.(true);
    return plano;
  }

  /* ---------------- desenho ---------------- */

  async _renderHTML() {
    await this.#preparar();
    const s = this.criatura;
    const el = globalThis.document?.createElement?.("div") ?? { innerHTML: "" };
    el.className = "criacao-raiz";
    const corpo = [this.#passo1, this.#passo2, this.#passo3, this.#passo4, this.#passo5, this.#passo6][s.passo - 1].call(this);
    const prontos = !problemasDaCriatura(s, this.catalogo).length;
    el.innerHTML = `${ESTILO}${ESTILO_CRIATURA}
      <nav class="cr-passos">${PASSOS_DA_CRIATURA.map(([n, nome]) => `<button type="button" data-acao="passo" data-valor="${n}"
        class="${n === s.passo ? "atual" : ""}">${n} · ${esc(nome)}</button>`).join("")}</nav>
      ${this.#barra()}
      <section class="cr-corpo" data-rolagem="corpo">${corpo}</section>
      <footer class="cr-rodape">
        <button type="button" data-acao="cancelar">Cancelar</button>
        <span class="cr-espaco"></span>
        ${s.passo > 1 ? `<button type="button" data-acao="passo" data-valor="${s.passo - 1}"><i class="fa-solid fa-chevron-left"></i> Voltar</button>` : ""}
        ${s.passo < 6 ? `<button type="button" data-acao="passo" data-valor="${s.passo + 1}">Avançar <i class="fa-solid fa-chevron-right"></i></button>`
          : `<button type="button" class="cr-criar" data-acao="criar" ${prontos ? "" : "disabled"}><i class="fa-solid fa-dragon"></i> Criar criatura</button>`}
      </footer>`;
    return el;
  }

  #barra() {
    const s = this.criatura;
    const l = linhaDoDesafio(s.desafio);
    const at = contaDosAtributos(s);
    const hb = contaDasHabilidades(s, this.catalogo);
    const tr = contaDosTracos(s);
    const rec = recursosDaCriatura(s, this.catalogo);
    const neg = (v) => (v < 0 ? "neg" : "");
    return `<div class="cr-bolsos">
      <span><b>Desafio ${l.desafio}</b> · nível ${l.nivel}</span>
      <span class="${neg(at.resta)}"><b>Atributos</b> resta <b>${at.resta}</b> <small>(máx. ${at.max})</small></span>
      <span class="${neg(hb.resta)}"><b>Habilidades</b> resta <b>${hb.resta}</b></span>
      <span class="${neg(tr.resta)}"><b>Traços</b> resta <b>${tr.resta}</b></span>
      <span><b>PV</b> ${rec.pv} · <b>PM</b> ${rec.pm} · <b>PH</b> ${rec.ph}</span>
    </div>`;
  }

  /** Um seletor de uma lista { id: { label } } (ou de pares). */
  #seletor(campo, opcoes, atual, vazio, extra = "") {
    return `<select data-escolher="${campo}" ${extra}>${vazio ? `<option value="">${esc(vazio)}</option>` : ""}${opcoes
      .map(([v, r]) => `<option value="${esc(v)}" ${String(v) === String(atual) ? "selected" : ""}>${esc(r)}</option>`).join("")}</select>`;
  }

  #passo1() {
    const s = this.criatura;
    const cat = this.catalogo;
    const l = linhaDoDesafio(s.desafio);
    const tipo = TIPOS[s.tipo];
    const tam = TAMANHOS[s.tamanho] ?? TAMANHOS[TAMANHO_PADRAO];
    const origem = ORIGENS[s.origem];
    const n = fichaComItens(this.actor);
    const ctx = contextoDaCriatura(s);
    const gratis = tracosDoTipo(s).map((t) => nomeDoTraco(t, ctx));
    let escolhaDoTipo = "";
    if (tipo?.escolha === "elemento") {
      escolhaDoTipo = `<label class="cr-campo-linha"><b>Elemento do dragão</b> (a imunidade e o vínculo arcano):
        ${this.#seletor("escolhaDoTipo", Object.entries(ELEMENTOS_DO_DRAGAO).map(([k, e]) => [k, e.label]), s.escolhaDoTipo, "— escolha —")}</label>`;
    } else if (tipo?.escolha === "palavra") {
      escolhaDoTipo = `<label class="cr-campo-linha"><b>Vínculo Arcano da fada</b>:
        ${this.#seletor("escolhaDoTipo", PALAVRAS_DA_FADA.map((p) => [p, p]), s.escolhaDoTipo, "— escolha a palavra —")}</label>`;
    }
    let humanoide = "";
    if (tipo?.vocacao) {
      const ctxH = contextoDasHabilidades(s, cat);
      const e = ctxH.escolha;
      humanoide = `<label class="cr-campo-linha"><b>Vocação</b> (obrigatória; os PV e PM são os dela):
          ${this.#seletor("vocacao", (cat.vocacoes ?? []).map((v) => [v.chave, v.name]), s.vocacao, "— escolha —")}</label>
        ${e ? `<label class="cr-campo-linha"><b>Habilidade-chave — ${esc(e.familia)}:</b>
          ${this.#seletor("chaveEscolhida", e.variantes.map((v) => [v.chave, subgrupoDe(v.name) || v.name]), e.escolhida?.chave ?? "", `— escolha ${e.familia} —`)}</label>` : ""}
        ${ctxH.vocacao ? `<p class="cr-dica">PV +${esc(ctxH.vocacao.system?.hpBonus ?? 0)} · PM +${esc(ctxH.vocacao.system?.mpBonus ?? 0)}. Fora das listas da vocação, as habilidades custam o triplo.</p>` : ""}`;
    }
    return `
      ${n ? `<label class="cr-aviso"><input type="checkbox" data-alternar="limpar" ${s.limpar ? "checked" : ""}>
        Começar do zero: apagar os ${n} itens que a ficha tem agora ao criar a criatura</label>` : ""}
      <div class="cr-grade2">
        <fieldset><legend>Desafio</legend>
          <div class="crt-desafio">
            <button type="button" data-acao="desafio" data-valor="-1" ${l.desafio <= DESAFIO_MIN ? "disabled" : ""}>−</button>
            <input type="number" data-escolher="desafio" value="${l.desafio}" min="${DESAFIO_MIN}" max="${DESAFIO_MAX}" aria-label="Desafio">
            <button type="button" data-acao="desafio" data-valor="1" ${l.desafio >= DESAFIO_MAX ? "disabled" : ""}>+</button>
            <span class="cr-dica">de 1 a 25 — derrotá-la dá ${l.desafio} de XP ao grupo</span>
          </div>
          <table class="crt-tabela"><thead><tr><th>Atributos</th><th>Máx.</th><th>Nível</th><th>Habilidades</th><th>Traços</th></tr></thead>
            <tbody><tr><td>${l.atributos} pts</td><td>${l.max}</td><td>${l.nivel}${l.nivel < 1 ? "*" : ""}</td><td>${l.habilidades} pts</td><td>${l.tracos} pts</td></tr></tbody></table>
          ${l.nivel < 1 ? `<p class="cr-dica">* Nível 0 no guia: a ficha não aceita 0 — fica 1, com −1 PV, PM e PH.</p>` : ""}
          <p class="cr-dica">Desafio por nível de personagem: ${DESAFIO_POR_NIVEL.map(([nv, d, ex]) => `nível ${nv} ≈ desafio ${d} (${ex})`).join("; ")}.</p>
        </fieldset>
        <fieldset><legend>Tipo</legend>
          ${this.#seletor("tipo", Object.entries(TIPOS).map(([k, t]) => [k, t.label]), s.tipo, "— escolha o tipo —")}
          ${tipo ? `<div class="cr-def"><p>${esc(tipo.desc)}</p>
            <p><b>PV e PM bônus:</b> ${tipo.vocacao ? "os da vocação" : `+${tipo.pv} PV, +${tipo.pm} PM`}</p>
            ${gratis.length ? `<p><b>Traços de graça:</b> ${esc(gratis.join(", "))}</p>` : tipo.nota ? `<p>${esc(tipo.nota)}</p>` : ""}
            ${tipo.especial ? `<p><b>Especial:</b> ${esc(tipo.especial)}</p>` : ""}</div>` : `<p class="cr-dica">O tipo dá os PV e os PM bônus e traços que vêm de graça.</p>`}
          ${escolhaDoTipo}${humanoide}
        </fieldset>
        <fieldset><legend>Tamanho</legend>
          ${this.#seletor("tamanho", Object.entries(TAMANHOS).sort((a, b) => a[1].ordem - b[1].ordem)
            .map(([k, t]) => [k, `${t.label} (${t.custo > 0 ? `${t.custo} pts de traço` : t.custo < 0 ? `dá ${-t.custo} pts de traço` : "0 pts"})`]), s.tamanho, "")}
          <div class="crt-loco">
            <label><input type="radio" name="locomocao" data-escolher="locomocao" value="bipede" ${s.locomocao !== "quadrupede" ? "checked" : ""}> Bípede</label>
            <label><input type="radio" name="locomocao" data-escolher="locomocao" value="quadrupede" ${s.locomocao === "quadrupede" ? "checked" : ""}> Quadrúpede</label>
          </div>
          <p class="cr-def">Deslocamento +${s.locomocao === "quadrupede" ? tam.quadrupede : tam.bipede}m (bípede +${tam.bipede}m / quadrúpede +${tam.quadrupede}m)
            · PV ${comSinal(tam.pv)} · armas ${comSinal(tam.armas)} · alcance ${tam.alcance ? `${tam.alcance}m` : "adjacente"}</p>
          <p class="cr-dica">O custo sai dos pontos de traço; os tamanhos com custo negativo dão pontos.</p>
        </fieldset>
        <fieldset><legend>Origem</legend>
          ${this.#seletor("origem", Object.entries(ORIGENS).map(([k, o]) => [k, o.label]), s.origem, "— escolha a origem —", tipo?.origem ? "disabled" : "")}
          ${origem ? `<p class="cr-def">${esc(origem.desc)}</p>` : ""}
          ${tipo?.origem ? `<p class="cr-dica">Todos os ${esc(tipo.label.toLowerCase())} são de origem ${esc(ORIGENS[tipo.origem].label)}.</p>` : ""}
        </fieldset>
      </div>`;
  }

  #passo2() {
    const s = this.criatura;
    const at = contaDosAtributos(s);
    const fin = atributosFinais(s);
    const tes = tesouroDaCriatura(s, this.catalogo);
    const rec = recursosDaCriatura(s, this.catalogo);
    const linhas = ATRIBUTOS_DA_CRIATURA.map((k) => {
      const v = Number(s.atributos[k]) || 0;
      const p = poderDoValor(fin[k]);
      return `<div class="cr-atributo crt-atributo">
        <span class="nome"><b>${esc(ROTULO_DO_ATRIBUTO[k])}</b><br><small>${esc(p.poder)}, ${esc(p.exemplo)}${fin[k] !== v ? ` — fica ${fin[k]} (Atributos Inferiores)` : ""}</small></span>
        <button type="button" data-acao="atributo" data-chave="${k}" data-valor="-1" ${v <= 0 ? "disabled" : ""}>−</button>
        <input type="number" class="valor" data-atributo="${k}" value="${v}" min="0" max="${at.max}" aria-label="${esc(ROTULO_DO_ATRIBUTO[k])}">
        <button type="button" data-acao="atributo" data-chave="${k}" data-valor="1" ${v >= at.max || at.resta <= 0 ? "disabled" : ""}>+</button>
      </div>`;
    }).join("");
    return `<div class="cr-restam ${at.resta === 0 ? "ok" : at.resta < 0 ? "neg" : ""}">Pontos restantes: <b>${at.resta}</b> de ${at.total}
        <small>(cada atributo de 0 a ${at.max})</small></div>
      <div class="cr-atributos">${linhas}</div>
      <p class="cr-dica">PV ${rec.pv} = Vigor ${rec.partes.vigor} ${comSinal(rec.partes.tamanho)} do tamanho ${comSinal(rec.partes.pvTipo)} do tipo + nível ${rec.partes.nivel};
        PM ${rec.pm} = Mente ${rec.partes.mente} ${comSinal(rec.partes.pmTipo)} do tipo + nível ${rec.partes.nivel} (antes das habilidades e dos traços).</p>
      <p class="cr-dica">Tesouro: acima de ${tes.quarto} (um quarto dos pontos), Vigor ou Percepção dão +1 rolagem de Bens; Força ou Agilidade, de Consumíveis Mágicos;
        Mente, com a Palavra Arcana, de Equipamentos Mágicos. Agora: ${esc(tes.porAtributos.length ? tes.porAtributos.join(", ") : "nenhuma")}.</p>`;
  }

  #nivelDaHabilidade(c, ctxH) {
    const niveis = niveisDe(c.hab);
    if (niveis.length < 2) return NOME_DO_NIVEL[c.nivel];
    return `<select data-nivel-habilidade="${esc(c.chave)}">${niveis.map((lv) =>
      `<option value="${lv}" ${c.nivel === lv ? "selected" : ""}>${NOME_DO_NIVEL[lv]} (${precoDaHabilidadeDaCriatura(c.hab, lv, ctxH).total})</option>`).join("")}</select>`;
  }

  #linhaDeHabilidade(h, conta) {
    const nv = nivelDaCompraPara(h, this.criatura.nivelDaCompra);
    const { total, passos } = precoDaHabilidadeDaCriatura(h, nv, conta.ctxH);
    const triplo = passos.some((p) => p.mult > 1);
    const pedido = this.criatura.nivelDaCompra;
    const tag = h.system?.level === "E" ? ' <span class="tag nv-E">só Épico</span>'
      : nv !== pedido ? ` <span class="tag">${nv === "B" ? "só Básico" : `até o ${NOME_DO_NIVEL[nv]}`}</span>`
        : nv !== "B" ? ` <span class="tag nv-${nv}">${NOME_DO_NIVEL[nv]}</span>` : "";
    const busca = semAcento(`${h.name} ${h.system?.lists ?? ""}`);
    return `<div class="cr-linha" data-busca="${esc(busca)}" title="${esc(h.system?.prereq ? `Pré-requisito: ${h.system.prereq}` : semTags(h.system?.descBasic).slice(0, 300))}">
      <span class="nome">${esc(h.name)}${tag}</span>
      <span class="sub"><small>${esc(h.system?.prereq ? `Pré-requisito: ${h.system.prereq}` : "")}</small><span class="botoes">
        <button type="button" data-acao="comprar" data-chave="${esc(h.chave)}" data-nivel="${nv}" ${total > conta.resta ? "disabled" : ""}>+ <b>${total}</b>${triplo ? " <em>(triplo)</em>" : ""}</button>
      </span></span></div>`;
  }

  #passo3() {
    const s = this.criatura;
    const cat = this.catalogo;
    const conta = contaDasHabilidades(s, cat);
    const { listas, fora } = habilidadesParaCriatura(s, cat);
    const humanoide = conta.ctxH.humanoide;
    const linhas = conta.linhas.map((c) => {
      const degraus = c.passos.filter((p) => p.base > 0);
      const somas = degraus.length > 1 ? `<small class="cr-conta">${degraus.map((p) => `${p.nivel} ${p.total}`).join(" + ")}</small> ` : "";
      const motivo = c.passos.map((p) => p.motivo).filter(Boolean)[0];
      return `<tr><td>${esc(c.hab.name)}</td><td>${this.#nivelDaHabilidade(c, conta.ctxH)}</td>
        <td class="num">${somas}<b>${c.total}</b>${motivo ? ` <small>(${esc(motivo)})</small>` : ""}</td>
        <td><button type="button" data-acao="tirar-habilidade" data-chave="${esc(c.chave)}" title="Tirar">✕</button></td></tr>`;
    }).join("");
    const nivelCompra = s.nivelDaCompra;
    const busca = (qual, ph) => `<input type="search" class="cr-busca" data-busca-de="${qual}" placeholder="${esc(ph)}" value="${esc(s.busca[qual] ?? "")}">`;
    const chave = conta.ctxH.escolha?.escolhida?.name ?? (conta.ctxH.vocacao?.system?.keySkills ?? []).map((k) => k.name).filter((nm) => !familiaDaChave(nm)).join(", ");
    return `
      <div class="cr-escolhidas">
        <b>Habilidades escolhidas</b> <small class="cr-dica">— ${conta.total} pontos de habilidade (desafio ${linhaDoDesafio(s.desafio).desafio}${conta.aptidoes ? `, −${PONTOS_POR_APTIDAO * conta.aptidoes} das Aptidões Inferiores` : ""}); os níveis somam.</small>
        ${humanoide && chave ? `<span class="tag chave">${esc(chave)} — chave, de graça</span>` : ""}
        ${linhas ? `<table><thead><tr><th>Habilidade</th><th>Nível</th><th class="num">Pontos</th><th></th></tr></thead><tbody>${linhas}</tbody></table>`
          : `<p class="cr-dica">Nenhuma ainda: compre nas colunas abaixo.</p>`}
      </div>
      <div class="cr-nivel-compra" role="group" aria-label="Nível da compra"><span>Comprar no nível:</span>
        ${NIVEIS.map((lv) => `<button type="button" data-acao="nivel-compra" data-valor="${lv}" class="${nivelCompra === lv ? "ativo" : ""}" aria-pressed="${nivelCompra === lv}">${NOME_DO_NIVEL[lv]}</button>`).join("")}
        <small>${humanoide ? `Fora das listas da vocação, o triplo.` : "As criaturas pagam o preço normal de qualquer habilidade."} Os botões compram até o nível escolhido (ou o mais alto que a habilidade tiver).</small>
      </div>
      <div class="cr-colunas crt-colunas-${humanoide ? 2 : 1}">
        <div class="cr-coluna" data-coluna="habilidades"><h3>${humanoide ? "Das listas da vocação" : "Habilidades"} <small>(${listas.length})</small></h3>${busca("habilidades", "Buscar habilidade…")}
          <div class="cr-rolar ${humanoide ? "" : "crt-duas"}" data-rolagem="habilidades">${listas.map((h) => this.#linhaDeHabilidade(h, conta)).join("") || `<p class="cr-dica">${humanoide ? "Escolha a vocação no passo 1." : ""}</p>`}</div></div>
        ${humanoide ? `<div class="cr-coluna" data-coluna="fora"><h3>Fora da vocação <small>(${fora.length}, o triplo)</small></h3>${busca("fora", "Buscar habilidade…")}
          <div class="cr-rolar" data-rolagem="fora">${fora.map((h) => this.#linhaDeHabilidade(h, conta)).join("")}</div></div>` : ""}
      </div>`;
  }

  #passo4() {
    const s = this.criatura;
    const tam = TAMANHOS[s.tamanho] ?? TAMANHOS[TAMANHO_PADRAO];
    const ctx = contextoDaCriatura(s);
    const ataques = ataquesDaCriatura(s);
    const todos = [...tracosDoTipo(s), ...s.tracos];
    const tabela = Object.entries(ARMAS_NATURAIS).map(([k, a]) => `<tr><td>${esc(a.label)}</td><td>${esc(ROTULO_DO_DANO[a.tipo])} ${esc(comSinal(danoNatural(k, s.tamanho)))}</td>
      <td><button type="button" data-acao="ataque" data-valor="${k}">+ Adicionar</button></td></tr>`).join("");
    const linhas = ataques.map((a) => {
      const vinc = vinculadosA(a.uid, todos).map((t) => nomeDoTraco(t, ctx));
      if (a.tipo === "especial") {
        return `<tr><td>${esc(a.nome)} <span class="tag">Ataque Especial</span></td><td>${esc(rotuloDe(a.atributo) || "—")}</td>
          <td>${esc(rotuloDe(a.danoTipo) || "—")} (metade do nível, para cima)</td><td>${a.corpoACorpo ? (tam.alcance ? `${tam.alcance}m` : "adjacente") : `${a.alcance}m`}</td>
          <td>${esc(vinc.join(", "))}</td><td><small class="cr-dica">no passo 5</small></td></tr>`;
      }
      const arma = ARMAS_NATURAIS[a.arma];
      return `<tr><td><select data-ataque="${a.uid}" data-campo="nome">${arma.nomes.map((nm) => `<option ${nm === a.nome ? "selected" : ""}>${esc(nm)}</option>`).join("")}</select></td>
        <td><select data-ataque="${a.uid}" data-campo="atributo">${["forca", "agilidade"].map((k) => `<option value="${k}" ${a.atributo === k ? "selected" : ""}>${ROTULO_DO_ATRIBUTO[k]}</option>`).join("")}</select></td>
        <td>${esc(ROTULO_DO_DANO[a.danoTipo])} ${esc(comSinal(a.dano))}</td><td>${tam.alcance ? `${tam.alcance}m` : "adjacente"}</td>
        <td>${esc(vinc.join(", "))}</td>
        <td><button type="button" data-acao="tirar-ataque" data-valor="${a.uid}" title="Tirar">✕</button></td></tr>`;
    }).join("");
    return `<div class="cr-grade2 crt-ataques">
      <fieldset><legend>Armas naturais — ${esc(tam.label)}</legend>
        <table><thead><tr><th>Arma</th><th>Dano base</th><th></th></tr></thead><tbody>${tabela}</tbody></table>
        <p class="cr-dica">Os ataques padrão rolam Força ou Agilidade. O dano da tabela já conta o tamanho; uma arma comum (do compêndio de Equipamentos)
          recebe do sistema o bônus de arma do tamanho (${esc(comSinal(tam.armas))}).</p>
        <p class="cr-dica">Cada ataque vai para a ficha como <b>equipamento</b> (Arma Natural, com as tipagens Naturais, Desarmado e Corpo a Corpo):
          as habilidades de arma (Usar Armas [Naturais], [Desarmado]...) valem nele, e ele pode ser encantado (Encantamento de Itens).</p>
      </fieldset>
      <fieldset><legend>Os ataques da criatura</legend>
        ${linhas ? `<table><thead><tr><th>Ataque</th><th>Atributo</th><th>Dano</th><th>Alcance</th><th>Traços</th><th></th></tr></thead><tbody>${linhas}</tbody></table>`
          : `<p class="cr-dica">Nenhum ainda. O Ataque Especial (outro atributo, outro tipo de dano, à distância) é um traço, no passo 5 — o ataque dele também vai para os equipamentos (sem tipagem de arma: o guia diz que não é arma comum nem natural).</p>`}
        <p class="cr-dica">Os traços de ataque (Impor Condição, Dano Adicional, Ataque em Área, Limite de Poder...) se vinculam a estes ataques no passo 5.</p>
      </fieldset></div>`;
  }

  /** Os editores das escolhas de um traço escolhido. */
  #editores(sel, def, nv, ataques) {
    return (def.escolhas ?? []).map((e) => {
      const rot = `<span class="crt-rotulo">${esc(e.rotulo)}${e.tipo === "multi" ? ` (até ${limiteDaEscolha(e, nv)})` : ""}:</span>`;
      if (e.tipo === "multi") {
        const marcados = new Set(sel[e.campo] ?? []);
        return `<div class="crt-escolha">${rot}<span class="crt-marcas">${listaDaEscolha(e, nv).map((v) => `<label><input type="checkbox"
          data-escolha-multi="${sel.uid}" data-campo="${e.campo}" value="${esc(v)}" ${marcados.has(v) ? "checked" : ""}> ${esc(rotuloDe(v))}</label>`).join("")}</span></div>`;
      }
      if (e.tipo === "um") {
        return `<div class="crt-escolha">${rot}<select data-escolha="${sel.uid}" data-campo="${e.campo}"><option value="">—</option>${listaDaEscolha(e, nv)
          .map((v) => `<option value="${esc(v)}" ${sel[e.campo] === v ? "selected" : ""}>${esc(rotuloDe(v))}</option>`).join("")}</select></div>`;
      }
      if (e.tipo === "ataque") {
        const opcoes = ataques.filter((a) => a.uid !== sel.uid);
        return `<div class="crt-escolha">${rot}<select data-escolha="${sel.uid}" data-campo="${e.campo}"><option value="">— nenhum (só o texto) —</option>${opcoes
          .map((a) => `<option value="${a.uid}" ${String(sel[e.campo]) === String(a.uid) ? "selected" : ""}>${esc(a.nome)}</option>`).join("")}</select></div>`;
      }
      return `<div class="crt-escolha">${rot}<input type="text" data-escolha="${sel.uid}" data-campo="${e.campo}" value="${esc(sel[e.campo] ?? "")}"></div>`;
    }).join("");
  }

  #linhaDoCatalogo(def, conta, s) {
    const tem = s.tracos.some((t) => t.id === def.id);
    const bloqueado = tem && !def.repetivel;
    const botoes = def.niveis.map((nv, i) => `<button type="button" data-acao="traco" data-valor="${def.id}" data-nivel="${i}" title="${esc(nv.texto)}"
      ${bloqueado || (nv.custo > 0 && nv.custo > conta.resta) ? "disabled" : ""}>${nv.custo > 0 ? `+${nv.custo}` : nv.custo < 0 ? `−${-nv.custo}` : "0"}</button>`).join("");
    const busca = semAcento(`${def.nome} ${def.desc} ${def.grupo}`);
    return `<div class="cr-linha ${tem ? "marcada" : ""}" data-busca="${esc(busca)}" title="${esc(def.desc)}">
      <span class="nome">${esc(def.nome)}${tem ? ` <span class="tag">${def.repetivel ? "escolhido (pode repetir)" : "escolhido"}</span>` : ""}</span>
      <span class="sub"><small>${esc(def.desc.length > 120 ? `${def.desc.slice(0, 120)}…` : def.desc)}</small><span class="botoes">${botoes}</span></span></div>`;
  }

  #passo5() {
    const s = this.criatura;
    const conta = contaDosTracos(s);
    const ctx = contextoDaCriatura(s);
    const ataques = ataquesDaCriatura(s);
    const tam = TAMANHOS[s.tamanho] ?? TAMANHOS[TAMANHO_PADRAO];
    const doTipo = tracosDoTipo(s).map((t) => nomeDoTraco(t, ctx));
    const escolhidos = conta.linhas.map(({ sel, def, nv }) => {
      const faltas = faltasDoTraco(sel);
      const extra = def.extra?.(sel, ctx, nv);
      return `<div class="cr-linha crt-escolhido ${faltas.length ? "crt-falta" : ""}">
        <span class="crt-topo"><b>${esc(nomeDoTraco(sel, ctx))}</b>
          <select data-traco-nivel="${sel.uid}">${def.niveis.map((x, i) => `<option value="${i}" ${i === Number(sel.nivel) ? "selected" : ""}>${esc(pts(x.custo))} — ${esc(x.texto.length > 70 ? `${x.texto.slice(0, 70)}…` : x.texto)}</option>`).join("")}</select>
          <span class="crt-custo" title="${nv.custo > 0 ? "Gasta" : "Dá"} pontos de traço">${nv.custo > 0 ? "−" : "+"}${esc(pts(Math.abs(nv.custo)))}</span>
          <button type="button" data-acao="tirar-traco" data-valor="${sel.uid}" title="Tirar">✕</button></span>
        ${this.#editores(sel, def, nv, ataques)}
        ${extra ? `<small class="cr-dica">${esc(extra)}</small>` : ""}
        ${faltas.length ? `<small class="neg">Falta escolher: ${esc(faltas.join(", "))}.</small>` : ""}
      </div>`;
    }).join("");
    const busca = (qual, ph) => `<input type="search" class="cr-busca" data-busca-de="${qual}" placeholder="${esc(ph)}" value="${esc(s.busca[qual] ?? "")}">`;
    const vantagens = GRUPOS_DE_TRACOS.filter((g) => g !== "Desvantagem").map((g) => {
      const defs = TRACOS.filter((d) => d.grupo === g);
      return `<h4 data-cabecalho="1">${esc(g)}</h4>${defs.map((d) => this.#linhaDoCatalogo(d, conta, s)).join("")}`;
    }).join("");
    const desvantagens = TRACOS.filter((d) => d.grupo === "Desvantagem").map((d) => this.#linhaDoCatalogo(d, conta, s)).join("");
    return `
      <div class="cr-escolhidas">
        <b>Pontos de traço:</b> ${conta.base} do desafio ${tam.custo ? `${tam.custo > 0 ? "−" : "+"} ${Math.abs(tam.custo)} do tamanho (${esc(tam.label)})` : ""}
          ${conta.escolhidos ? `${conta.escolhidos > 0 ? "−" : "+"} ${Math.abs(conta.escolhidos)} dos traços` : ""} = <b class="${conta.resta < 0 ? "neg" : ""}">${conta.resta}</b>
        ${doTipo.length ? `<p class="cr-dica"><b>Do tipo, de graça:</b> ${esc(doTipo.join(", "))}.</p>` : ""}
        <div class="crt-lista">${escolhidos || `<p class="cr-dica">Nenhum traço escolhido: os botões do catálogo mostram o custo de cada nível (os negativos dão pontos).</p>`}</div>
      </div>
      <div class="cr-colunas crt-colunas-2">
        <div class="cr-coluna" data-coluna="tracos"><h3>Traços</h3>${busca("tracos", "Buscar traço…")}
          <div class="cr-rolar" data-rolagem="tracos">${vantagens}</div></div>
        <div class="cr-coluna" data-coluna="desvantagens"><h3>Desvantagens <small>(dão pontos)</small></h3>${busca("desvantagens", "Buscar…")}
          <div class="cr-rolar" data-rolagem="desvantagens">${desvantagens}</div></div>
      </div>`;
  }

  #passo6() {
    const s = this.criatura;
    const cat = this.catalogo;
    const problemas = problemasDaCriatura(s, cat);
    const l = linhaDoDesafio(s.desafio);
    const tipo = TIPOS[s.tipo];
    const tam = TAMANHOS[s.tamanho] ?? TAMANHOS[TAMANHO_PADRAO];
    const ctx = contextoDaCriatura(s);
    const fin = atributosFinais(s);
    const rec = recursosDaCriatura(s, cat);
    const tes = tesouroDaCriatura(s, cat);
    const hb = contaDasHabilidades(s, cat);
    const ataques = ataquesDaCriatura(s);
    const plano = problemas.length ? null : montarCriatura(s, cat, this.actor);
    const n = fichaComItens(this.actor);
    const desloc = fin.agilidade + (s.locomocao === "quadrupede" ? tam.quadrupede : tam.bipede);
    return `
      ${problemas.length ? `<div class="cr-problemas"><b>Falta resolver:</b><ul>${problemas.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div>`
        : `<div class="cr-pronto">Tudo certo: é só criar.</div>`}
      <div class="cr-grade2">
        <fieldset><legend>Natureza</legend>
          <p><b>Tipo:</b> ${esc(tipo?.label ?? "—")}${tipo?.escolha === "elemento" && ELEMENTOS_DO_DRAGAO[s.escolhaDoTipo] ? ` — ${esc(ELEMENTOS_DO_DRAGAO[s.escolhaDoTipo].label)}`
            : tipo?.escolha === "palavra" && s.escolhaDoTipo ? ` — vínculo com ${esc(s.escolhaDoTipo)}` : ""} · <b>Origem:</b> ${esc(ORIGENS[s.origem]?.label ?? "—")}</p>
          <p><b>Desafio ${l.desafio}</b> · nível ${l.nivel}${l.nivel < 1 ? " (a ficha conta 1)" : ""} · ${l.desafio} de XP ao grupo</p>
          <p><b>Tamanho:</b> ${esc(tam.label)} (${s.locomocao === "quadrupede" ? "quadrúpede" : "bípede"}) · alcance ${tam.alcance ? `${tam.alcance}m` : "adjacente"} · deslocamento ${desloc}m</p>
          <p><b>Tesouro:</b> ${esc(tes.padrao ? "Padrão" : [...tes.porAtributos, ...tes.doTipo.map((r) => `${r} (do tipo)`)].join(", "))}</p>
        </fieldset>
        <fieldset><legend>Atributos e recursos</legend>
          <p>${ATRIBUTOS_DA_CRIATURA.map((k) => `${esc(ROTULO_DO_ATRIBUTO[k])} <b>${fin[k]}</b>`).join(" · ")}</p>
          <p><b>PV</b> ${rec.pv} · <b>PM</b> ${rec.pm} · <b>PH</b> ${rec.ph} <small>(antes das habilidades e dos traços)</small></p>
        </fieldset>
        <fieldset><legend>Habilidades</legend>
          <p>${hb.linhas.map((c) => `${esc(c.hab.name)}${c.nivel === "B" ? "" : ` (${NOME_DO_NIVEL[c.nivel]})`} — ${c.total}`).join("<br>") || "nenhuma"}</p>
          <p><small>${hb.gasto} de ${hb.total} pontos</small></p>
        </fieldset>
        <fieldset><legend>Traços e ataques</legend>
          <p><b>Do tipo:</b> ${esc(tracosDoTipo(s).map((t) => nomeDoTraco(t, ctx)).join(", ") || "nenhum")}</p>
          <p><b>Escolhidos:</b> ${esc(s.tracos.map((t) => nomeDoTraco(t, ctx)).join(", ") || "nenhum")}</p>
          <p><b>Ataques (equipamentos):</b> ${esc(ataques.map((a) => `${a.nome} (${a.tipo === "natural" ? `${rotuloDe(a.danoTipo)} ${comSinal(a.dano)}` : rotuloDe(a.danoTipo) || "especial"})`).join(", ") || "nenhum")}</p>
          ${plano?.magias?.length ? `<p><b>Magias menores:</b> ${esc(plano.magias.map((m) => m.name).join(", "))}</p>` : ""}
        </fieldset>
      </div>
      ${n ? `<label class="cr-aviso"><input type="checkbox" data-alternar="limpar" ${s.limpar ? "checked" : ""}>
        Começar do zero: apagar os ${n} itens que a ficha tem agora</label>` : ""}`;
  }

  _replaceHTML(result, content) {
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

  /** A busca filtra as linhas sem redesenhar. */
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
      const { acao, chave, valor, nivel } = b.dataset;
      switch (acao) {
        case "passo": return this.irPara(valor);
        case "cancelar": return this.close();
        case "criar": return this.criar();
        case "desafio": return this.mudarDesafio(Number(valor));
        case "atributo": return this.mudarAtributo(chave, Number(valor));
        case "nivel-compra": return this.mudarNivelDaCompra(valor);
        case "comprar": return this.comprarHabilidade(chave, nivel || null);
        case "tirar-habilidade": return this.tirarHabilidade(chave);
        case "ataque": return this.adicionarAtaque(valor);
        case "tirar-ataque": return this.tirarAtaque(valor);
        case "traco": return this.adicionarTraco(valor, Number(nivel) || 0);
        case "tirar-traco": return this.tirarTraco(valor);
        default: return null;
      }
    });
    root.addEventListener("change", (ev) => {
      const t = ev.target;
      const d = t?.dataset ?? {};
      if (d.escolher) return this.escolher(d.escolher, t.value);
      if (d.atributo) return this.definirAtributo(d.atributo, t.value);
      if (d.nivelHabilidade) return this.mudarNivelDaHabilidade(d.nivelHabilidade, t.value);
      if (d.ataque) return this.mudarAtaque(d.ataque, d.campo, t.value);
      if (d.tracoNivel) return this.mudarNivelDoTraco(d.tracoNivel, t.value);
      if (d.escolhaMulti) return this.marcarEscolha(d.escolhaMulti, d.campo, t.value, !!t.checked);
      if (d.escolha) return this.definirEscolha(d.escolha, d.campo, t.value);
      if (d.alternar === "limpar") { this.criatura.limpar = !!t.checked; return this.render(); }
      return null;
    });
    root.addEventListener("input", (ev) => {
      const t = ev.target;
      if (!t?.dataset?.buscaDe) return;
      this.criatura.busca[t.dataset.buscaDe] = t.value;
      this.#aplicarBusca(root);
    });
  }
}

const ESTILO_CRIATURA = `<style>
  .ligeia-criatura .crt-desafio { display: flex; align-items: center; gap: 6px; margin-bottom: 6px; }
  .ligeia-criatura .crt-desafio button { flex: 0 0 34px; font-weight: bold; }
  .ligeia-criatura .crt-desafio input { flex: 0 0 64px; text-align: center; font-size: 1.3em; font-weight: bold; }
  .ligeia-criatura .crt-tabela { width: 100%; border-collapse: collapse; margin: 4px 0; }
  .ligeia-criatura .crt-tabela td, .ligeia-criatura .crt-tabela th { text-align: center; }
  .ligeia-criatura .crt-loco { display: flex; gap: 14px; margin: 6px 0; }
  .ligeia-criatura .crt-loco label { display: flex; align-items: center; gap: 4px; }
  .ligeia-criatura .crt-loco input { width: auto; height: auto; }
  .ligeia-criatura .crt-atributo { grid-template-columns: 1fr 34px 54px 34px; }
  .ligeia-criatura .crt-atributo input.valor { width: 100%; height: 30px; padding: 0; text-align: center; font-size: 1.3em; font-weight: bold; }
  .ligeia-criatura .crt-colunas-1 { grid-template-columns: minmax(0, 1fr); }
  .ligeia-criatura .crt-colunas-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ligeia-criatura .crt-lista { display: flex; flex-direction: column; gap: 4px; margin-top: 4px; max-height: 300px; overflow-y: auto; }
  .ligeia-criatura .crt-escolhido { border: 1px solid var(--color-border-light-primary, #8884); border-radius: 6px; padding: 4px 6px; }
  .ligeia-criatura .crt-escolhido.crt-falta { border-color: var(--color-level-error, #c33); }
  .ligeia-criatura .crt-topo { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .ligeia-criatura .crt-topo b { flex: 1 1 200px; }
  .ligeia-criatura .crt-topo select { flex: 1 1 260px; width: auto; min-width: 0; }
  .ligeia-criatura .crt-topo button { flex: 0 0 auto; width: auto; padding: 0 8px; }
  .ligeia-criatura .crt-custo { flex: 0 0 auto; font-weight: bold; opacity: 0.85; }
  .ligeia-criatura .crt-escolha { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-top: 3px; font-size: 0.9em; }
  .ligeia-criatura .crt-escolha select, .ligeia-criatura .crt-escolha input[type=text] { flex: 1 1 200px; width: auto; min-width: 0; }
  .ligeia-criatura .crt-rotulo { opacity: 0.8; }
  .ligeia-criatura .crt-marcas { display: flex; flex-wrap: wrap; gap: 2px 10px; }
  .ligeia-criatura .crt-marcas label { display: flex; align-items: center; gap: 3px; white-space: nowrap; }
  .ligeia-criatura .crt-marcas input { width: auto; height: auto; margin: 0; }
  .ligeia-criatura .crt-ataques table { width: 100%; border-collapse: collapse; }
  .ligeia-criatura .crt-ataques td select { width: auto; max-width: 140px; }
  .ligeia-criatura .crt-duas { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 14px; align-content: start; }
  /* As colunas ocupam o que sobra da janela (e rolam por dentro); com muito em cima, o corpo rola. */
  .ligeia-criatura .cr-corpo { display: flex; flex-direction: column; }
  .ligeia-criatura .cr-corpo > * { flex: 0 0 auto; }
  .ligeia-criatura .cr-corpo > .cr-colunas { flex: 1 1 auto; min-height: 340px; grid-template-rows: minmax(0, 1fr); }
  .ligeia-criatura .cr-coluna { min-height: 0; }
  .ligeia-criatura .cr-colunas .cr-rolar { flex: 1 1 0; max-height: none; min-height: 0; }
  @media (max-width: 760px) {
    .ligeia-criatura .cr-corpo > .cr-colunas { grid-template-rows: none; }
    .ligeia-criatura .cr-colunas .cr-rolar { flex: none; max-height: 400px; min-height: 120px; }
    .ligeia-criatura .crt-duas { grid-template-columns: minmax(0, 1fr); }
  }
  .ligeia-criatura .tag.nv-A { background: rgba(200,140,0,0.25); }
  .ligeia-criatura .tag.nv-E { background: rgba(160,70,200,0.28); }
</style>`;

/* ------------------------------------------------------------------ */
/*  Abrir e o botão na ficha de NPC                                    */
/* ------------------------------------------------------------------ */

export function abrirCriacaoDeCriatura(actor) {
  actor ??= globalThis.canvas?.tokens?.controlled?.[0]?.actor;
  if (!actor || !ehNpc(actor)) return globalThis.ui?.notifications?.warn?.("Abra a ficha de um NPC: a criatura é criada nela.");
  const app = new CriacaoCriaturaApp(actor);
  app.render({ force: true });
  return app;
}

function inserirBotao(app, html) {
  const doc = app.actor ?? app.document;
  if (!doc || doc.documentName !== "Actor" || !ehNpc(doc) || !doc.isOwner) return;
  const el = html instanceof HTMLElement ? html : html?.[0];
  const header = el?.closest?.(".app, .application")?.querySelector(".window-header")
    ?? el?.querySelector?.(".window-header")
    ?? app.element?.querySelector?.(".window-header");
  if (!header || header.querySelector(".ligeia-criatura-btn")) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "header-control ligeia-criatura-btn";
  btn.title = "Criação de Criatura — pelo Guia de Criação de Monstros (Livro do Jogador)";
  btn.innerHTML = '<i class="fa-solid fa-dragon"></i>';
  btn.style.cssText = "flex:0; min-width:24px;";
  btn.addEventListener("click", (ev) => { ev.preventDefault(); abrirCriacaoDeCriatura(doc); });
  const antesDe = header.querySelector(".ligeia-evolucao-btn, .ligeia-criacao-btn, [data-action=\"close\"], .close");
  antesDe ? header.insertBefore(btn, antesDe) : header.appendChild(btn);
}

globalThis.Hooks?.on?.("renderActorSheet", inserirBotao);
globalThis.Hooks?.on?.("renderActorSheetV2", inserirBotao);
globalThis.Hooks?.once?.("ready", () => {
  const mod = globalThis.game.modules.get(MODULE_ID);
  if (mod) mod.api = Object.assign(mod.api ?? {}, { abrirCriacaoDeCriatura });
  // Os ataques de criatura de antes da 0.53.0 (traços) viram equipamentos — depois da migração do mundo.
  migracaoDoMundo().then(() => converterAtaquesDasCriaturas())
    .catch((e) => console.error("Ligeia — Livro do Jogador | ataques das criaturas:", e));
});
