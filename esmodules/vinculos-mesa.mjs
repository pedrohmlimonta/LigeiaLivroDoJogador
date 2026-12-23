/**
 * LIGEIA — EFEITOS VINCULADOS NA MESA (pedido de 23/12, 13:38)
 * ===========================================================================
 * As regras do vínculo moram em vinculos.mjs (puras; o compêndio, a Criação
 * de Magias, o Encantamento, a Criação de Criaturas e as Armadilhas as usam).
 * Aqui fica só a PROTEÇÃO DOS DEGRAUS: a ficha do item do sistema refaz as
 * ações a partir do formulário a cada campo mudado, e os degraus do
 * escalonamento (desenhados fechados, sem campos) não vêm nele — a gravação
 * os apagaria. Antes de gravar, o efeito que chegou sem a lista a recebe de
 * volta do item como estava (guardarDegraus). Quando o sistema passar a
 * preservá-los, isto não acha nada a fazer.
 */

import { guardarDegraus } from "./vinculos.mjs";

const MODULE_ID = "ligeia-livro-do-jogador";
const clonar = (x) => JSON.parse(JSON.stringify(x ?? null));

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
