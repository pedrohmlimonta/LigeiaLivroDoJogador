/**
 * LIGEIA — EFEITOS VINCULADOS NA MESA (pedido de 23/12, 13:38)
 * ===========================================================================
 * As regras do vínculo moram em vinculos.mjs (puras; o compêndio, a Criação
 * de Magias, o Encantamento, a Criação de Criaturas e as Armadilhas as usam).
 * Aqui ficam a MIGRAÇÃO dos itens do mundo (acertarVinculos) e a PROTEÇÃO
 * DOS DEGRAUS: a ficha do item do sistema refaz as
 * ações a partir do formulário a cada campo mudado, e os degraus do
 * escalonamento (desenhados fechados, sem campos) não vêm nele — a gravação
 * os apagaria. Antes de gravar, o efeito que chegou sem a lista a recebe de
 * volta do item como estava (guardarDegraus). Quando o sistema passar a
 * preservá-los, isto não acha nada a fazer.
 */

import { guardarDegraus, vincularAcoes, desvincularAcoes, desjuntarSustentados } from "./vinculos.mjs";
import { registrarMigracaoDeItem } from "./migracoes.mjs";

const MODULE_ID = "ligeia-livro-do-jogador";
const clonar = (x) => JSON.parse(JSON.stringify(x ?? null));

/** A versão dos vínculos gravada no item migrado. */
export const VERSAO_VINCULOS = "0.38.0";

/** O tipo de dano no nome de uma Proteção ("RD corte", "RD perfuração"). */
const TIPO_NO_NOME = [[/\bcorte\b/i, "corte"], [/\bperfura[çc][ãa]o\b/i, "perfuracao"], [/\bconcuss[ãa]o\b/i, "concussao"]];

/**
 * A MIGRAÇÃO DA 0.38.0 (pedido de 23/12, 16:17) — os itens do módulo que já
 * estão no mundo e nas fichas passam a ter os efeitos vinculados, como os do
 * compêndio: desvincula o que a 0.37.0 vinculou (com as regras de antes),
 * devolve a cada efeito sustentado o nome dele (antes, todos os de uma ação
 * sustentada tinham o mesmo) e vincula de novo. De passagem, o Combater sem
 * Armadura (A) ganha a Proteção de corte, a de perfuração e a de concussão
 * (eram três contra todo dano). Null = nada a mudar.
 * @param {object} dados item.toObject()
 */
export function acertarVinculos(dados) {
  const acoes = dados?.system?.actions;
  if (!Array.isArray(acoes) || dados?.flags?.[MODULE_ID]?.vinculos === VERSAO_VINCULOS) return null;
  let novas = desvincularAcoes(clonar(acoes)).map((a) => {
    if (!a || !Array.isArray(a.appliesEffects)) return a;
    const aps = a.appliesEffects.map((ap) => {
      if (dados.name !== "Combater sem Armadura" || !["rd", "vuln"].includes(ap?.fxType) || !["all", ""].includes(String(ap.fxTarget ?? ""))) return ap;
      const tipo = TIPO_NO_NOME.find(([re]) => re.test(String(ap.label ?? "")))?.[1];
      return tipo ? { ...ap, fxTarget: tipo } : ap;
    });
    desjuntarSustentados(aps);
    return { ...a, appliesEffects: aps };
  });
  novas = vincularAcoes(novas);
  if (JSON.stringify(novas) === JSON.stringify(acoes)) return null;
  return { "system.actions": novas, [`flags.${MODULE_ID}.vinculos`]: VERSAO_VINCULOS };
}

registrarMigracaoDeItem({
  acertar: acertarVinculos,
  aviso: (n) => `Livro do Jogador: ${n} item(ns) das fichas e do mundo passaram a ter os efeitos vinculados — o que uma ação aplica de uma vez e acaba de uma vez é um efeito só no alvo, com os outros dentro (a Armadura Arcana, o Diminuir, a Lentidão, a Fúria...).`,
});

/** preUpdateItem: devolve os degraus que a gravação do formulário deixaria para trás. @returns {number} */
export function aoPreAtualizarItem(item, changes) {
  try {
    const novas = changes?.system?.actions ?? changes?.["system.actions"];
    if (!Array.isArray(novas)) return 0;
    const atuais = clonar(item?._source?.system?.actions ?? item?.system?.actions ?? []);
    const n = guardarDegraus(atuais, novas);
    if (n) console.info(`${MODULE_ID} | ${item?.name ?? "item"}: ${n} lista(s) de degraus preservada(s) na gravação da ficha.`);
    return n;
  } catch (e) {
    console.warn(`${MODULE_ID} | proteção dos degraus:`, e);
    return 0;
  }
}

globalThis.Hooks?.on?.("preUpdateItem", (item, changes) => { aoPreAtualizarItem(item, changes); });
