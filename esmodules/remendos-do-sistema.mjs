/**
 * LIGEIA — REMENDOS DO SISTEMA (pedido de 23/12, 16:17)
 * ===========================================================================
 * A ficha de item do sistema (ligeia-rpg, 23/12) não abria nenhum item cuja
 * ação aplica uma CONDIÇÃO ou um TAMANHO — a Lentidão, o Diminuir, as
 * armadilhas, os venenos:
 *
 *   effect-ui.mjs:136 ReferenceError: condChoices is not defined
 *     at alvosDoTipo → targetsForType (item-sheets.mjs:694)
 *
 * `alvosDoTipo` (module/helpers/effect-ui.mjs) devolve `condChoices` para o
 * tipo "condition" e `sizeTargets` para "size", mas esses dois nomes só
 * existem DENTRO de `conjuntosDeAlvo()`, a função de cima. A correção no
 * sistema é trocar as duas linhas por:
 *
 *     case "condition": return TARGETS.condition;
 *     case "size": return TARGETS.size;
 *
 * Até lá, o módulo põe os dois nomes no escopo global (window), calculados
 * do CONFIG do sistema na hora em que são lidos — os mesmos que a ficha do
 * item monta para os efeitos do item (o nome de cada condição e tamanho). Num módulo ES, um nome que não existe em
 * nenhum escopo cai no objeto global: com eles lá, a linha do sistema acha o
 * que procurava e a ficha abre. Quando o sistema for corrigido, os nomes
 * globais ficam sem uso (e nunca passam por cima de um que já exista).
 */

const MODULE_ID = "ligeia-livro-do-jogador";

/** As condições, como o seletor do sistema as mostra: id → nome. */
export function escolhasDeCondicao(g = globalThis) {
  const defs = g.CONFIG?.LIGEIA?.conditions || {};
  return Object.fromEntries(Object.entries(defs).map(([id, d]) => [id, d?.label ?? id]));
}

/** Os alvos do efeito de tamanho: mover categorias ou fixar uma delas (na ordem, pelo nome — como a ficha do item os monta). */
export function alvosDeTamanho(g = globalThis) {
  const defs = g.CONFIG?.LIGEIA?.sizes || {};
  return {
    shift: "Aumentar/Diminuir categorias (usa o valor)",
    ...Object.fromEntries(Object.entries(defs).sort((a, b) => (a[1]?.order ?? 0) - (b[1]?.order ?? 0))
      .map(([id, d]) => [id, (d && typeof d === "object" ? d.label : d) || id])),
  };
}

/**
 * Põe `condChoices` e `sizeTargets` no escopo global, se ainda não existirem.
 * @returns {string[]} os nomes que pôs
 */
export function remendarAlvosDoSistema(g = globalThis) {
  const postos = [];
  const por = (nome, calcular) => {
    if (Object.prototype.hasOwnProperty.call(g, nome)) return;
    try {
      Object.defineProperty(g, nome, { configurable: true, enumerable: false, get: () => calcular(g) });
      postos.push(nome);
    } catch (e) { /* um global que não aceita: fica como está */ }
  };
  por("condChoices", escolhasDeCondicao);
  por("sizeTargets", alvosDeTamanho);
  if (postos.length && g.CONFIG) {
    console.info(`${MODULE_ID} | remendo da ficha de item do sistema: ${postos.join(" e ")} (effect-ui.mjs, alvosDoTipo).`);
  }
  return postos;
}

// No carregamento do módulo — antes de qualquer ficha de item abrir.
if (globalThis.Hooks) remendarAlvosDoSistema(globalThis);
