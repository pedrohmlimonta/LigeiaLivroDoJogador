/**
 * LIGEIA — EFEITOS VINCULADOS NA MESA (pedido de 23/12, 13:38)
 * ===========================================================================
 * As regras do vínculo moram em vinculos.mjs (puras; o compêndio, a Criação
 * de Magias, o Encantamento, a Criação de Criaturas e as Armadilhas as usam),
 * e as do nome dos efeitos, em nomes.mjs. Aqui ficam a MIGRAÇÃO dos itens do
 * mundo (acertarVinculos), o NOME QUE ACOMPANHA o item quando ele é
 * renomeado e a PROTEÇÃO DOS DEGRAUS: a ficha do item do sistema refaz as
 * ações a partir do formulário a cada campo mudado, e os degraus do
 * escalonamento (desenhados fechados, sem campos) não vêm nele — a gravação
 * os apagaria. Antes de gravar, o efeito que chegou sem a lista a recebe de
 * volta do item como estava (guardarDegraus). Quando o sistema passar a
 * preservá-los, isto não acha nada a fazer.
 */

import { guardarDegraus, vincularItem, desvincularItem, desjuntarSustentados } from "./vinculos.mjs";
import { renomearEfeitos } from "./nomes.mjs";
import { registrarMigracaoDeItem } from "./migracoes.mjs";

const MODULE_ID = "ligeia-livro-do-jogador";
const clonar = (x) => JSON.parse(JSON.stringify(x ?? null));

/** A versão dos vínculos (e dos nomes) gravada no item migrado. */
export const VERSAO_VINCULOS = "0.39.0";

/** O tipo de dano no nome de uma Proteção ("RD corte", "RD perfuração"). */
const TIPO_NO_NOME = [[/\bcorte\b/i, "corte"], [/\bperfura[çc][ãa]o\b/i, "perfuracao"], [/\bconcuss[ãa]o\b/i, "concussao"]];

/**
 * A MIGRAÇÃO DOS VÍNCULOS E DOS NOMES (0.38.0, pedido de 23/12, 16:17; 0.39.0,
 * pedido de 23/12, 16:47) — os itens do módulo que já estão no mundo e nas
 * fichas ficam como os do compêndio: os efeitos vinculados e com o nome do
 * item. Desvincula o que a 0.37.0 e a 0.38.0 vincularam (com as regras de
 * antes), devolve a cada efeito sustentado o nome dele (antes, todos os de
 * uma ação sustentada tinham o mesmo), vincula de novo e põe o nome do item
 * nos efeitos. De passagem, o Combater sem Armadura (A) ganha a Proteção de
 * corte, a de perfuração e a de concussão (eram três contra todo dano).
 * Null = nada a mudar.
 * @param {object} dados item.toObject()
 */
export function acertarVinculos(dados) {
  const acoes = dados?.system?.actions;
  if (!Array.isArray(acoes) || dados?.flags?.[MODULE_ID]?.vinculos === VERSAO_VINCULOS) return null;
  const item = desvincularItem({ name: dados.name, system: { actions: clonar(acoes) } });
  item.system.actions = item.system.actions.map((a) => {
    if (!a || !Array.isArray(a.appliesEffects)) return a;
    const aps = a.appliesEffects.map((ap) => {
      if (dados.name !== "Combater sem Armadura" || !["rd", "vuln"].includes(ap?.fxType) || !["all", ""].includes(String(ap.fxTarget ?? ""))) return ap;
      const tipo = TIPO_NO_NOME.find(([re]) => re.test(String(ap.label ?? "")))?.[1];
      return tipo ? { ...ap, fxTarget: tipo } : ap;
    });
    desjuntarSustentados(aps);
    return { ...a, appliesEffects: aps };
  });
  vincularItem(item);
  const novas = item.system.actions;
  if (JSON.stringify(novas) === JSON.stringify(acoes)) return null;
  return { "system.actions": novas, [`flags.${MODULE_ID}.vinculos`]: VERSAO_VINCULOS };
}

registrarMigracaoDeItem({
  acertar: acertarVinculos,
  aviso: (n) => `Livro do Jogador: ${n} item(ns) das fichas e do mundo passaram a ter os efeitos vinculados e com o nome do item — o que uma ação aplica de uma vez e acaba de uma vez é um efeito só no alvo, com o nome da magia, da habilidade ou do item de onde veio (a Armadura Arcana, a Fúria...).`,
});

/**
 * preUpdateItem: devolve os degraus que a gravação do formulário deixaria
 * para trás — e, se o item muda de nome, os efeitos que levavam o nome velho
 * passam a levar o novo (a magia renomeada na ficha aparece com o nome novo
 * em quem a recebe). @returns {number} quantas listas de degraus voltaram
 */
export function aoPreAtualizarItem(item, changes) {
  let n = 0;
  try {
    const novas = changes?.system?.actions ?? changes?.["system.actions"];
    if (Array.isArray(novas)) {
      const atuais = clonar(item?._source?.system?.actions ?? item?.system?.actions ?? []);
      n = guardarDegraus(atuais, novas);
      if (n) console.info(`${MODULE_ID} | ${item?.name ?? "item"}: ${n} lista(s) de degraus preservada(s) na gravação da ficha.`);
    }
    const nome = typeof changes?.name === "string" ? changes.name.trim() : "";
    const velho = String(item?._source?.name ?? item?.name ?? "").trim();
    if (nome && velho && nome !== velho) {
      const alvo = Array.isArray(novas) ? novas : clonar(item?._source?.system?.actions ?? item?.system?.actions ?? []);
      const r = renomearEfeitos(alvo, velho, nome);
      if (r && !Array.isArray(novas)) {
        if ("system.actions" in changes) changes["system.actions"] = alvo;
        else { changes.system ??= {}; changes.system.actions = alvo; }
      }
      if (r) console.info(`${MODULE_ID} | ${velho} → ${nome}: ${r} efeito(s) com o nome novo.`);
    }
  } catch (e) {
    console.warn(`${MODULE_ID} | proteção dos degraus e nome dos efeitos:`, e);
  }
  return n;
}

globalThis.Hooks?.on?.("preUpdateItem", (item, changes) => { aoPreAtualizarItem(item, changes); });
