/**
 * LIGEIA — CRIAÇÃO DE MAGIAS (Livro do Jogador)
 * ===========================================================================
 * Botão na ficha do personagem que abre a oficina de magias:
 *   1. Escolha o círculo (Menor 1 PM / Intermediária 2 PM / Maior 3 PM).
 *   2. Escolha a palavra arcana principal (precisa estar na ficha como
 *      habilidade "Palavra Arcana [x]", em qualquer nível) e a MAGIA MENOR
 *      base daquela palavra (compêndio do Livro do Jogador + magias do mundo).
 *   3. Marque quantas peculiaridades quiser — a soma entra como bônus (ou
 *      penalidade) fixa na rolagem de Conjuração da magia criada.
 *   4. Intermediária: segunda palavra (também na ficha) + UMA metamagia dela.
 *      Maior: terceira palavra + mais uma metamagia. As palavras podem se
 *      repetir (ignis + majesto + majesto: Ampliada e Dimensional na mesma
 *      magia); a mesma metamagia duas vezes triplica, não dobra o dobrado.
 *      Metamagia de dano sobre magia que JÁ causa dano: troca apenas o TIPO
 *      do dano (não soma). Em conflito, a metamagia da 3ª palavra prevalece.
 *
 * O resultado é um item de magia criado na ficha, com ações ajustadas
 * (bônus das peculiaridades, custo de PM do círculo, dano/condições das
 * metamagias) e a receita registrada na descrição.
 *
 * Animações: cada ação e cada condição da magia criada ganham uma animação
 * do Automated Animations que combine com o que ela ficou fazendo (ver
 * animacoes.mjs). Ficam guardadas como animação PUXADA — na ficha do item,
 * ●/○ desliga, ✕ remove e "🎞️ limpar animações" tira todas. A configuração
 * do módulo "Animações automáticas nas magias criadas" desliga o recurso.
 */

import { animarMagia, animarItem, limparAnimacoesAutomaticas, criarVerificador,
         contarAnimacoesAutomaticas, ehCascaDeBarreira, animacaoAutomatica } from "./animacoes.mjs";
import { registrarMigracaoDeItem } from "./migracoes.mjs";
import { refAcao, lerRef, novoIdDocumento, normalizarAutoRefs } from "./referencias.mjs";
import {
  margemDoEmpurrao, ehAcaoDeBarreira, acompanhantesDaBarreira, vemComABarreira, NOS_ALIADOS_DA_BARREIRA,
  RECEBE_NA_BARREIRA, MARCAS_DA_BARREIRA, RAIO_SO_VOCE, comMarcaDaBarreira, recebeDaAcao, ehGemeaDaBarreira, tonsDaCupula,
} from "./barreiras.mjs";

// A conta do empurrar para fora com a Dimensional (os testes a usam daqui).
export { margemDoEmpurrao };
import { classificarItem, regraDeAnular, rola, polaridadeAplicavel, conjura, conjuracaoContra10, CONJURACAO_CONTRA_10 } from "./classes.mjs";
import { vincularItem, desvincularItem } from "./vinculos.mjs";
import { rotuloEmVolta, RE_EM_VOLTA, ehEmVolta, ENCOSTO, CAMPOS_DA_MACRO, casasDaAcao } from "./raio-em-volta.mjs";
import { ehMarcaDeDanoNoItem, lerMarcaDeDanoNoItem, parcelaLegivel, parcelasDoEncantamento } from "./encantamentos-mesa.mjs";
import { rotuloDosDados } from "./nomes.mjs";
import { camposDaRegeneracao, rotuloDaRegeneracao, textoDaRegeneracao, ehRegeneracao, regeneracaoNasAcoes,
         regeneracaoArcanaNasAcoes, regeneracaoArcanaNosEfeitos, regeneracaoArcanaNaDescricao, regeneracaoNoTraco } from "./regeneracao.mjs";

const MODULE_ID = "ligeia-livro-do-jogador";
const PACK_MAGIAS = `${MODULE_ID}.magias`;

/* ------------------------------------------------------------------ */
/*  Catálogo de METAMAGIAS por palavra arcana (Sessão 11 do livro)     */
/*  kind:                                                              */
/*   damage {dtype}   troca o tipo do dano (ou dá dano +1/+2/+3 se a   */
/*                    base não causar dano)                            */
/*   condition {...}  alvo resiste ou recebe condição (até fim da cena)*/
/*   selfcond {...}   o CONJURADOR recebe a condição ao conjurar       */
/*   area2x | range2x | aura   alteram área/alcance/forma (a Ampliada  */
/*                    pode pôr em toque a magia em você e a emanação)  */
/*   focada {forma}   a área ou a emanação vira CONE ou LINHA saindo   */
/*                    de você (comprimento: o alcance; na emanação, o  */
/*                    raio); em magia de alvo ou pessoal, nada         */
/*   mpdrain          dreno de 4 PM (6 no Círculo Maior)               */
/*   buff {...}       aprimoramento no alvo ou em você (em cadeia)     */
/*   planar | eterea  teleporte / intangível no alvo (que resiste:     */
/*                    Conjuração vs Vigor), num aliado ou em você      */
/*   restauradora     tira uma condição (remoção de efeito do sistema) */
/*   marcador         efeito-lembrete na cena (traço alterado)         */
/*   metamorfica      TRANSFORMAÇÃO do sistema: o alvo (Conjuração vs  */
/*                    Vigor) ou você vira uma das fichas do cardápio   */
/*   telecinetica     imobilizado + ação de mover o alvo 5m            */
/*   acelerada        um passo a menos no tempo de conjuração — ou, na */
/*                    sustentável, na ação de sustentar (a escolha)    */
/*   duradoura        um passo a mais na duração (build 35: hora, dia) */
/*   invisivel        alvos indefesos antes da rolagem; depois, sai    */
/*   vampirica        dreno: o dano escalonado volta como PV           */
/*   corrente         o RAIO EM VOLTA DO ALVO: quem está adjacente a   */
/*                    quem foi atingido, sozinho (raio-em-volta.mjs)   */
/*   potencializada   dobra o dano base; você sofre o base (final)     */
/*   multipla         cópia da ação em cadeia, com o alvo escolhido na  */
/*                    hora (o dobro de alvos; duas vezes, o triplo)     */
/*   replicante       cópia em cadeia no MESMO alvo (o dobro do efeito);*/
/*                    numa área, a 2ª é reposicionada na hora           */
/*   other            registrada na receita (resolução manual)         */
/*                                                                    */
/*  alvoOuVoce: o livro deixa escolher, na criação, se a metamagia    */
/*  vale no alvo ou em você. comDano: só tem efeito em magia que causa */
/*  dano (a janela avisa).                                             */
/* ------------------------------------------------------------------ */
export const METAMAGIAS = {
  acida: [
    { name: "Magia Ácida", lvl: "Básica", kind: "damage", dtype: "acido",
      desc: "Se a base não causa dano, causa dano de Ácido +1/+2/+3 pelo círculo; se causa, o dano passa a ser de Ácido." },
    { name: "Magia Corrosiva", lvl: "Básica", kind: "condition", cond: "dano_continuo", resist: "vigor", tickType: "acido",
      desc: "Vigor oposto à Conjuração ou dano contínuo de ácido pelo resto da cena (Vigor anula)." },
  ],
  augurado: [
    { name: "Magia Clarividente", lvl: "Básica", kind: "other",
      desc: "Pode mirar alvos fora da linha de visão ou ocultos, desde que não tenham cobertura." },
    { name: "Magia Precognitiva", lvl: "Básica", kind: "other",
      desc: "Pode re-rolar a rolagem de Conjuração desta magia, uma vez por conjuração." },
  ],
  carmo: [
    { name: "Magia Aterrorizante", lvl: "Básica", kind: "condition", cond: "abalado", resist: "mente",
      desc: "Mente oposta à Conjuração ou Abalado até o fim da cena (Mente anula)." },
    { name: "Magia Atordoante", lvl: "Avançada", kind: "condition", cond: "atordoado", resist: "mente",
      desc: "Mente oposta à Conjuração ou Atordoado até o fim da cena (Mente anula)." },
    { name: "Magia Dominadora", lvl: "Avançada", kind: "condition", cond: "dominado", resist: "mente", sustenta: "simple",
      desc: "Mente oposta à Conjuração ou Dominado enquanto sustentado por ação rápida (Mente anula)." },
    { name: "Magia Estonteante", lvl: "Básica", kind: "condition", cond: "pasmo", resist: "mente",
      desc: "Mente oposta à Conjuração ou Pasmo até o fim da cena (Mente anula)." },
  ],
  devena: [
    { name: "Magia Selvagem", lvl: "Básica", kind: "other",
      desc: "Cria um efeito de Força da Natureza (pelo terreno) na área; dura uma cena e não afeta você." },
    { name: "Magia Verdejante", lvl: "Básica", kind: "other",
      desc: "Área de plantas (raio = Nível): inimigos sofrem 1 de veneno; aliados recuperam 1 PV. Sustentável (movimento)." },
    // Pedido de 14/12 (páginas do livro mandadas na conversa).
    { name: "Magia Eólica", lvl: "Básica", kind: "eolica",
      desc: "Uma corrente de ar em torno do alvo: a magia empurra ou puxa os alvos (escolha na criação) uma quantidade de metros igual a Nível × Círculo — para longe de você ou para perto. Alvo ou Área." },
    { name: "Magia Geossísmica", lvl: "Básica", kind: "geossismica",
      desc: "Um tremor de terra: a magia derruba os alvos (Caído) e causa 1 ponto de dano final de Concussão a cada um. Alvo ou Área." },
  ],
  energio: [
    { name: "Magia Energética", lvl: "Básica", kind: "damage", dtype: "energia",
      desc: "Se a base não causa dano, causa dano de Energia +1/+2/+3 pelo círculo; se causa, o dano passa a ser de Energia." },
    { name: "Magia Vórtica", lvl: "Básica", kind: "aura",
      desc: "O alcance muda para Emanação e o alvo vira Área 1m x Círculo x Nível em torno de você." },
    // Regra da mesa (pedido de 06/12): não está no livro.
    { name: "Magia Focada", lvl: "Básica", kind: "focada",
      desc: "Numa magia de área ou de emanação — a da própria magia, a da Magia Ampliada ou a da Magia Vórtica —, a forma muda para Cone ou Linha (escolha na criação), saindo de você: o comprimento é o alcance da magia (na emanação, o raio dela); o cone abre 45° e a linha tem 1,5m de largura. Quem lança não é atingido. Cada um no cone ou na linha rola a defesa da magia — a mesma da área, e a alternativa (a melhor das duas), se houver. Numa magia de alvo ou pessoal, ou que já é em linha ou cone, não tem efeito." },
  ],
  exitium: [
    { name: "Magia Potencializada", lvl: "Básica", kind: "potencializada", comDano: true,
      desc: "Dobra o dano base da magia; você sofre dano final igual ao dano base ao conjurá-la. Só em magias que causem dano." },
  ],
  forjuri: [
    { name: "Magia Protetora", lvl: "Básica", kind: "buff", buff: "rd", needs: "damageType", alvoOuVoce: true,
      desc: "O alvo (ou você) recebe Proteção 2 (3 no Círculo Maior) contra um tipo de dano, até o fim da cena." },
    { name: "Magia Defensora", lvl: "Básica", kind: "buff", buff: "bloqueio", alvoOuVoce: true,
      desc: "O alvo (ou você) recebe +1 em Bloqueio até o fim da cena." },
  ],
  fulgur: [
    { name: "Magia Chocante", lvl: "Básica", kind: "condition", cond: "imobilizado", resist: "vigor",
      desc: "Vigor oposto à Conjuração ou Imobilizado até o fim da cena (Vigor anula)." },
    { name: "Magia Corrente", lvl: "Básica", kind: "corrente",
      desc: "Causa 1 ponto de dano bruto de raio a todas as criaturas adjacentes ao alvo." },
    { name: "Magia Eletrizante", lvl: "Básica", kind: "damage", dtype: "raio",
      desc: "Se a base não causa dano, causa dano de Raio +1/+2/+3 pelo círculo; se causa, o dano passa a ser de Raio." },
  ],
  glacios: [
    { name: "Magia Glacial", lvl: "Básica", kind: "damage", dtype: "frio",
      desc: "Se a base não causa dano, causa dano de Frio +1/+2/+3 pelo círculo; se causa, o dano passa a ser de Frio." },
    { name: "Magia Congelante", lvl: "Básica", kind: "condition", cond: "lento", resist: "agilidade",
      desc: "Agilidade oposta à Conjuração ou Lento até o fim da cena (Força anula)." },
  ],
  ignis: [
    { name: "Magia Ardente", lvl: "Básica", kind: "condition", cond: "dano_continuo", resist: "vigor", tickType: "fogo",
      desc: "Vigor oposto à Conjuração ou dano contínuo de fogo pelo resto da cena (Vigor anula)." },
    { name: "Magia Flamejante", lvl: "Básica", kind: "damage", dtype: "fogo",
      desc: "Se a base não causa dano, causa dano de Fogo +1/+2/+3 pelo círculo; se causa, o dano passa a ser de Fogo." },
  ],
  iluzio: [
    { name: "Magia Ilusória", lvl: "Básica", kind: "other",
      desc: "Cria uma ilusão média adjacente a você (sem som/cheiro/tato); Percepção oposta à Conjuração para notar." },
    { name: "Magia Invisível", lvl: "Básica", kind: "invisivel",
      desc: "Os alvos são considerados indefesos para se defender desta magia (antes da rolagem ficam Indefesos; depois, o efeito sai)." },
    { name: "Magia Furtiva", lvl: "Básica", kind: "selfcond", cond: "invisivel",
      desc: "Ao conjurar, você fica invisível até o fim da cena (cessa se você atacar)." },
  ],
  inanis: [
    { name: "Magia Neutralizante (cancelamento)", lvl: "Básica", kind: "other",
      desc: "Alvos: Conjuração oposta à Conjuração ou suas magias de duração ativa são canceladas." },
    { name: "Magia Neutralizante (dreno)", lvl: "Básica", kind: "mpdrain",
      desc: "Alvos perdem 4 PM (6 no Círculo Maior). Não pode ser aplicada a Queimar Magia." },
  ],
  kreo: [
    { name: "Magia Material", lvl: "Básica", kind: "material",
      desc: "Cria um objeto médio ou menor (Conjuração vs 10 + Dureza do material), lançado junto à magia: ele surge no chão onde você escolher. Se for uma arma, causa dano escalonado com o resultado da Conjuração como ataque, e a magia fica Bloqueável e Esquivável." },
    { name: "Magia Reparadora", lvl: "Básica", kind: "other",
      desc: "Se o alvo for um objeto, recupera 2 pontos de Dureza (3 no Círculo Maior)." },
  ],
  krucigon: [
    // Em qualquer magia, também nas que causam dano (pedido de 29/12, 15:41).
    { name: "Magia Arrebatadora", lvl: "Avançada", kind: "other",
      desc: "Mente oposta à Conjuração ou o alvo é retirado de cena até o fim do turno dele; ao voltar sofre 1 de dano psíquico por círculo. Vale em qualquer magia, também nas que causam dano." },
    { name: "Magia Etérea", lvl: "Básica", kind: "eterea", alvoOuVoce: true, resist: "vigor",
      desc: "As criaturas afetadas ficam intangíveis até o fim da cena — o alvo resiste: Vigor oposto à Conjuração (Vigor anula); num aliado que aceita, sem rolagem. Pode aplicar em você." },
    { name: "Magia Planar", lvl: "Básica", kind: "planar", alvoOuVoce: true, resist: "vigor",
      desc: "Teleporta o alvo até Mente metros, para um lugar em terra firme — o alvo resiste: Vigor oposto à Conjuração; num aliado que aceita, sem rolagem. Pode aplicar em você." },
  ],
  lumo: [
    { name: "Magia Luminosa", lvl: "Básica", kind: "luminosa",
      desc: "Os alvos irradiam luz (10m x Nível) até o fim da cena — luz de verdade no token de cada um (numa magia só em você, você brilha)." },
    { name: "Magia Cromática", lvl: "Básica", kind: "other",
      desc: "Role 1d6 por alvo: Pasmo (1-2), Indefeso (3), Atordoado (4), Cego (5), Inconsciente (6) — Percepção anula." },
  ],
  majesto: [
    { name: "Magia Ampliada", lvl: "Básica", kind: "area2x",
      desc: "Dobra a área (na linha, a largura); magia de alvo vira Área (1m x Círculo x Nível). Numa magia em você ou de emanação, escolha na criação: continua (a emanação dobra a área) ou vira toque — a magia em você vai para quem você tocar, e a emanação sai dele (a aura em outra pessoa)." },
    { name: "Magia Dimensional", lvl: "Básica", kind: "range2x",
      desc: "Dobra o alcance e as distâncias (teleporte, empurrão, telecinese); toque passa a ter alcance de 3m x Círculo x Nível. Numa magia em você ou de emanação, escolha na criação: continua em você e dobra a distância (o teleporte vai o dobro), ou vira alvo a 3m x Círculo x Nível (a emanação sai do alvo)." },
    { name: "Magia Majestosa", lvl: "Básica", kind: "other",
      desc: "Invocações/criações saem uma categoria de tamanho maior (duas no Círculo Maior). Numa magia que invoca, o marcador da criatura já pede o tamanho novo." },
  ],
  menso: [
    { name: "Magia Impactante", lvl: "Básica", kind: "damage", dtype: "concussao",
      desc: "Se a base não causa dano, causa dano de Concussão +1/+2/+3 pelo círculo; se causa, o dano passa a ser de Concussão." },
    { name: "Magia Telecinética", lvl: "Básica", kind: "telecinetica", cond: "imobilizado", resist: "forca",
      desc: "Força oposta à Conjuração ou Imobilizado até o fim da cena (Força anula); enquanto durar, você pode mover um dos alvos até 5m usando sua ação." },
  ],
  mortis: [
    { name: "Magia Necrótica", lvl: "Básica", kind: "damage", dtype: "necrotico",
      desc: "Se a base não causa dano, causa dano Necrótico +1/+2/+3 pelo círculo; se causa, o dano passa a ser Necrótico." },
    { name: "Magia Debilitante", lvl: "Avançada", kind: "condition", cond: "enfraquecido", resist: "vigor",
      desc: "Vigor oposto à Conjuração ou Enfraquecido até o fim da cena (Vigor anula)." },
    { name: "Magia Vampírica", lvl: "Básica", kind: "vampirica", comDano: true,
      desc: "Você recupera PV igual ao dano escalonado causado. Só em magias que causem dano." },
  ],
  noxia: [
    { name: "Magia Venenosa", lvl: "Básica", kind: "damage", dtype: "veneno",
      desc: "Se a base não causa dano, causa dano de Veneno +1/+2/+3 pelo círculo; se causa, o dano passa a ser de Veneno." },
    { name: "Magia Tóxica", lvl: "Básica", kind: "condition", cond: "dano_continuo", resist: "vigor", tickType: "veneno",
      desc: "Vigor oposto à Conjuração ou dano contínuo de veneno até o fim da cena (Vigor anula)." },
  ],
  pluribus: [
    { name: "Magia Múltipla", lvl: "Básica", kind: "multipla",
      desc: "Atinge o dobro de alvos da base (aplicada duas vezes: o triplo). Depois do primeiro alvo, clique no próximo (pode ser o mesmo)." },
    { name: "Magia Replicante", lvl: "Avançada", kind: "replicante",
      desc: "Tudo o que a magia cria ou invoca é duplicado: numa magia de alvo, o efeito sai duas vezes no mesmo alvo (dois Mísseis Mágicos); numa de área, uma 2ª área, reposicionada sem sobrepor a primeira; numa que invoca, o dobro de criaturas." },
  ],
  saeculorum: [
    { name: "Magia Duradoura", lvl: "Básica", kind: "duradoura",
      desc: "Prolonga a duração, cumulativa até o permanente (rodada→cena→hora→dia→mês→ano→permanente: acima de um dia, um mês; acima de um mês, um ano; acima de um ano, permanente). A sustentável deixa de ser sustentável e dura uma cena (de novo: uma hora; depois, um dia; um mês; um ano; permanente). Numa magia de dano sem duração, o alvo sofre 1 de dano contínuo do tipo da magia por uma cena (Vigor anula; o psíquico, Mente); numa de cura sem duração, quem recebe ganha regeneração (1 PV por rodada, não acumula) pelo mesmo tempo; a que já deixa dano contínuo ou efeito de cena faz eles durarem mais." },
    { name: "Magia Acelerada", lvl: "Básica", kind: "acelerada",
      desc: "Reduz o tempo de conjuração (hora→cena; cena→rodada; rodada→ação; ação→rápida...) — ou, numa magia sustentável, a ação de sustentar (até a ação rápida): uma das duas, a cada vez que for aplicada. Chegando na ação rápida (a ação simples), pode ser reação no lugar dela — a conjuração e a sustentação." },
  ],
  sangon: [
    { name: "Magia Alquímica", lvl: "Básica", kind: "objeto", muda: "muda o Material",
      escala: "Dureza anterior ±1 a cada 2 acima",
      desc: "Quando a magia tem um objeto como alvo, altera o Material dele (Conjuração vs 10 + Dureza do material; Dureza anterior ±1 a cada 2 acima)." },
    { name: "Magia Modeladora", lvl: "Básica", kind: "objeto", muda: "muda o Formato e o peso",
      escala: "±1 de peso a cada 2 acima",
      desc: "Quando a magia tem um objeto como alvo, altera o Formato e o peso dele (Conjuração vs 10 + Dureza do material; ±1 de peso a cada 2 acima)." },
    { name: "Magia Deformante", lvl: "Básica", kind: "marcador", marcador: "Traço trocado (Magia Deformante)", resist: "vigor", alvoOuVoce: true,
      desc: "Troca um traço do alvo por um de outra criatura (até 2x Nível em Pontos de Criação) até o fim da cena (Vigor anula). Pode aplicar em você." },
    { name: "Magia Metamórfica", lvl: "Básica", kind: "metamorfica", resist: "vigor", alvoOuVoce: true,
      desc: "Vigor oposto à Conjuração ou o alvo assume a forma de uma criatura de Desafio até 2 x Nível até o fim da cena (Vigor anula; ele soma a diferença de Desafio à rolagem). Pode aplicar em você." },
  ],
  sankta: [
    { name: "Magia Purificadora", lvl: "Básica", kind: "other",
      desc: "Mente oposta à Conjuração ou o alvo perde 1 ponto de Corrupção (só acima da sua)." },
    { name: "Magia Sagrada", lvl: "Básica", kind: "damage", dtype: "radiante",
      desc: "Se a base não causa dano, causa dano Radiante +1/+2/+3 pelo círculo; se causa, o dano passa a ser Radiante." },
  ],
  sonigu: [
    { name: "Magia Atrativa", lvl: "Básica", kind: "condition", cond: "indefeso", resist: "mente", rounds: 1,
      desc: "Mente oposta à Conjuração ou Indefeso até o começo do turno do alvo." },
    { name: "Magia Ensurdecedora", lvl: "Básica", kind: "condition", cond: "surdo", resist: "vigor",
      desc: "Vigor oposto à Conjuração ou Surdo até o fim da cena (Percepção anula)." },
    { name: "Magia Estrondante", lvl: "Básica", kind: "damage", dtype: "sonico",
      desc: "Se a base não causa dano, causa dano Sônico +1/+2/+3 pelo círculo; se causa, o dano passa a ser Sônico." },
    { name: "Magia Reticente", lvl: "Básica", kind: "other",
      desc: "Cria área de silêncio (1m x Nível) na área/em torno do alvo; Força oposta à Conjuração para emitir som." },
    { name: "Magia Sonora", lvl: "Básica", kind: "other",
      desc: "As ilusões, criações ou invocações da magia emitem um som (barulho ou voz); Percepção oposta à Conjuração para notar que é falso." },
  ],
  sorcdiron: [
    { name: "Magia Adjetiva", lvl: "Básica", kind: "buff", buff: "dice", needs: "attr", alvoOuVoce: true,
      desc: "O alvo (ou você) recebe 1D em um atributo à sua escolha até o fim da cena." },
    { name: "Magia Aperfeiçoante", lvl: "Básica", kind: "buff", buff: "bonus", needs: "bonusTarget", alvoOuVoce: true,
      desc: "O alvo (ou você) recebe +1 em ataque, Deslocamento, Iniciativa, Esquiva, Bloqueio ou Conjuração até o fim da cena." },
    { name: "Magia Artifícia", lvl: "Básica", kind: "other",
      desc: "Objeto não mágico alvo recebe +1 por círculo nas rolagens de uso, até o fim da cena." },
    { name: "Magia Revigorante", lvl: "Básica", kind: "buff", buff: "sobrevida", alvoOuVoce: true,
      desc: "O alvo (ou você) recebe 1 de sobrevida por 2 pontos da Conjuração acima de 10." },
  ],
  tenebrae: [
    { name: "Magia Cegante", lvl: "Básica", kind: "condition", cond: "cego", resist: "percepcao",
      desc: "Percepção oposta à Conjuração ou Cego pela duração da magia (Percepção anula)." },
    { name: "Magia Umbral", lvl: "Básica", kind: "umbral",
      desc: "Área de escuridão na área da magia, ou aura (1m x Nível) de escuridão no alvo (não o afeta) — escuridão de verdade no mapa, até o fim da cena." },
  ],
  traumato: [
    { name: "Magia Psíquica", lvl: "Básica", kind: "damage", dtype: "psiquico",
      desc: "Se a base não causa dano, causa dano Psíquico +1/+2/+3 pelo círculo; se causa, o dano passa a ser Psíquico." },
    { name: "Magia Compungente", lvl: "Básica", kind: "condition", cond: "dano_continuo", resist: "mente", tickType: "psiquico",
      desc: "Mente oposta à Conjuração ou dano contínuo psíquico pelo resto da cena (Mente anula)." },
  ],
  vitae: [
    { name: "Magia Curativa", lvl: "Básica", kind: "buff", buff: "cura", alvoOuVoce: true,
      desc: "Cura 1 PV dos afetados (2 no Intermediário, 3 no Maior). Pode aplicar em você." },
    { name: "Magia Regeneradora", lvl: "Avançado", kind: "buff", buff: "regen", alvoOuVoce: true,
      desc: "O alvo (ou você) recebe regeneração até o fim da cena: 1 PV no começo de cada turno dele, sem acumular com outras regenerações." },
    { name: "Magia Restauradora", lvl: "Básica", kind: "restauradora", needs: "condicao", alvoOuVoce: true,
      desc: "Neutraliza uma condição negativa do alvo (escolhida na criação). Pode aplicar em você." },
  ],
};

/**
 * Círculos da magia. As LENDÁRIAS têm de 4 a 6 palavras arcanas (4 a 6 PM —
 * seis, o número do sistema) e aplicam metamagias como as Intermediárias e
 * Maiores — uma por palavra além da primeira, que se somam como nas outras.
 * No sistema elas ficam como Círculo Maior (o schema só conhece três
 * círculos e três palavras); as palavras além da 3ª e o nível lendário ficam
 * na receita (flags) e na descrição. `efetivo` é o círculo
 * do livro que vale para as peculiaridades e os aprimoramentos "(apenas
 * Círculo Maior)".
 */
export const TIERS = {
  "Menor": { circ: 1, pm: 1, efetivo: "Menor" },
  "Intermediária": { circ: 2, pm: 2, efetivo: "Intermediária" },
  "Maior": { circ: 3, pm: 3, efetivo: "Maior" },
  "Lendária (4 palavras)": { circ: 4, pm: 4, efetivo: "Maior", lendaria: 4 },
  "Lendária (5 palavras)": { circ: 5, pm: 5, efetivo: "Maior", lendaria: 5 },
  "Lendária (6 palavras)": { circ: 6, pm: 6, efetivo: "Maior", lendaria: 6 },
};

/** "da 4ª", "da 4ª e da 5ª", "da 4ª, da 5ª e da 6ª": as palavras além da 3ª. */
export function ordinaisAlem(lendaria) {
  const ns = [];
  for (let n = 4; n <= lendaria; n++) ns.push(`da ${n}ª`);
  return ns.length > 1 ? `${ns.slice(0, -1).join(", ")} e ${ns.at(-1)}` : (ns[0] ?? "");
}

/** O círculo do livro que vale para um círculo da oficina (Lendária → Maior). */
export const tierEfetivo = (tier) => TIERS[tier]?.efetivo ?? tier;

/** Mais palavras do que isso, nenhuma magia aguenta (seis: o número do sistema). */
export const MAX_PALAVRAS = 6;

/** As palavras além da primeira — as das metamagias: 2, 3... até MAX_PALAVRAS. */
export const PALAVRAS_EXTRA = Array.from({ length: MAX_PALAVRAS - 1 }, (_, i) => i + 2);

/* ------------------------------------------------------------------ */
/*  Tempo de conjuração e economia de ações (sistema build 31)         */
/* ------------------------------------------------------------------ */

const normal = (t) => semAcento(String(t ?? "")).trim();

/** A ação da rodada que o tempo de conjuração gasta ("Ação Rápida" → simples). */
export function custoDaConjuracao(casting) {
  const t = normal(casting);
  if (/^acao (rapida|simples)/.test(t)) return "simple";
  if (/^reacao/.test(t)) return "reaction";
  if (/^movimento/.test(t)) return "movement";
  if (/^acao livre/.test(t)) return "free";
  if (/^acao/.test(t)) return "standard";
  if (/^rodada/.test(t)) return "standard";
  return "none"; // cena, hora, ritual
}

/**
 * Magia Acelerada: um passo a menos no tempo de conjuração (hora → cena;
 * cena → rodada; rodada → ação; ação/movimento → ação rápida). A ação
 * rápida é o mínimo.
 */
export function acelerar(casting) {
  const t = normal(casting);
  if (/^(uma )?hora/.test(t)) return "Cena";
  if (/^cena/.test(t)) return "Rodada completa";
  if (/^rodada/.test(t)) return "Ação";
  if (/^acao (rapida|simples)/.test(t) || /^reacao/.test(t)) return casting;
  if (/^(acao|movimento)/.test(t)) return "Ação Rápida";
  return casting;
}

/**
 * Magia Acelerada na SUSTENTAÇÃO: Ação ou Movimento → Ação Rápida. A rápida
 * é o último passo; chegando nela, a sustentação pode virar a reação — uma
 * escolha da janela (sustentarReacao), não um passo a mais.
 */
export function acelerarSustentacao(custo) {
  return custo === "standard" || custo === "movement" ? "simple" : custo;
}

const ROTULO_SUSTENTAR = { simple: "Ação Rápida", movement: "Movimento", standard: "Ação", free: "Ação Livre", reaction: "Reação" };

/** "Sustentável — Ação" com outra ação ("Sustentável — Ação Rápida"). */
export function textoDeSustentar(duracao, custo) {
  const t = String(duracao ?? "");
  const rotulo = ROTULO_SUSTENTAR[custo] ?? custo;
  return /^\s*sustent/i.test(t) ? t.replace(/\s*[—-]\s*.*$/, ` — ${rotulo}`) : `Sustentável — ${rotulo}`;
}

/* ------------------------------------------------------------------ */
/*  Durações (sistema build 35) e a Magia Duradoura                    */
/* ------------------------------------------------------------------ */

/**
 * A escada da Magia Duradoura (saeculorum): rodada → cena → hora → dia →
 * mês → ano → permanente. Hora e o que vem depois contam no relógio do mundo
 * do sistema; o permanente não cresce (nem vence).
 */
// A escada da Magia Duradoura (saeculorum), cumulativa até o permanente:
// acima de um dia, um mês; acima de um mês, um ano; acima de um ano,
// permanente. A semana (de alguma base) fica entre o dia e o mês: sobe para
// o mês.
// O TURNO (sistema de 14/12) fica abaixo da rodada: a vez de uma criatura,
// que passa sempre que a iniciativa anda — a Duradoura sobe um turno para uma
// rodada. (O livro não tem magia de um turno; a escada fica certa para quando
// houver.)
export const ESCADA_DURACAO = ["turns", "rounds", "scene", "hour", "day", "month", "year", "permanent"];
export const TEXTO_DURACAO = { turns: "Um turno", rounds: "Uma rodada", scene: "Uma cena", hour: "Uma hora", day: "Um dia",
  week: "Uma semana", month: "Um mês", year: "Um ano", permanent: "Permanente" };

/** `passos` degraus acima de `modo` na escada (o permanente fica). */
export function degrau(modo, passos = 1) {
  const n = Math.max(0, passos);
  // A semana sobe para o mês (o degrau acima do dia), e daí em diante.
  if (modo === "week") return n ? ESCADA_DURACAO[Math.min(ESCADA_DURACAO.indexOf("day") + n, ESCADA_DURACAO.length - 1)] : modo;
  const i = ESCADA_DURACAO.indexOf(modo);
  if (i < 0) return modo;
  return ESCADA_DURACAO[Math.min(i + n, ESCADA_DURACAO.length - 1)];
}

/**
 * O modo da duração escrita na magia: "" (instantânea), "sustentavel",
 * "turns", "rounds", "scene", "hour", "day", "week", "month", "year" ou
 * "permanent".
 */
export function modoDaDuracao(texto) {
  const t = normal(texto);
  if (!t) return "";
  if (/^sustent/.test(t)) return "sustentavel";
  if (/permanente/.test(t)) return "permanent";
  // Turno é a vez de uma criatura; rodada, a volta inteira da iniciativa.
  if (/\bturnos?\b/.test(t)) return "turns";
  if (/\brodada/.test(t)) return "rounds";
  if (/\bcena\b/.test(t)) return "scene";
  if (/\bhora/.test(t)) return "hour";
  if (/\bsemana/.test(t)) return "week";
  if (/\b(mes|meses)\b/.test(t)) return "month";
  if (/\banos?\b/.test(t)) return "year";
  if (/\bdias?\b/.test(t)) return "day";
  return "";
}

/**
 * A duração (o texto) da magia criada, pela base e pelas metamagias de
 * saeculorum: a Acelerada na sustentação troca a ação (até a rápida — e,
 * chegando nela, a reação, se o jogador quis); a Duradoura tira a
 * sustentação (vira uma cena; de novo, uma hora; depois, um dia) ou sobe um
 * degrau a cada vez.
 * @param {string} duracao  o texto da base (já com a peculiaridade de sustentação)
 */
export function duracaoDaMagia(duracao, { aceleradasSust = 0, duradouras = 0, sustentarReacao = false } = {}) {
  let custo = custoDeSustentar(duracao);
  if (custo !== "none") {
    if (duradouras) return TEXTO_DURACAO[degrau("scene", duradouras - 1)];
    for (let i = 0; i < aceleradasSust; i++) custo = acelerarSustentacao(custo);
    if (podeSustentarComReacao(custo, aceleradasSust) && sustentarReacao) custo = "reaction";
    return custo === custoDeSustentar(duracao) ? duracao : textoDeSustentar(duracao, custo);
  }
  const modo = modoDaDuracao(duracao);
  if (!duradouras || !modo || modo === "permanent") return duracao;
  return TEXTO_DURACAO[degrau(modo, duradouras)];
}

/**
 * A Magia Acelerada levou a sustentação até a ação simples (ou ela já era
 * simples e a Acelerada foi para ela): pode ser a reação no lugar da simples.
 */
export const podeSustentarComReacao = (custo, aceleradasSust) => aceleradasSust > 0 && custo === "simple";

/**
 * A Magia Acelerada levou a conjuração até a ação simples (ou ela já era
 * simples e a Acelerada foi para ela): pode ser a reação no lugar da simples.
 * Sem a Acelerada, a magia é conjurada como o livro diz.
 */
export const podeConjurarComReacao = (casting, aceleradas) => aceleradas > 0 && custoDaConjuracao(casting) === "simple";

/** "Dano contínuo de fogo (Vigor anula)", "Dano contínuo psíquico (Mente anula)". */
export function rotuloDoContinuo(tipo, resist = "vigor") {
  const adjetivo = ["psiquico", "sonico", "necrotico", "radiante"].includes(tipo);
  const nome = tipo ? `Dano contínuo ${adjetivo ? "" : "de "}${String(DTYPES[tipo] ?? tipo).toLowerCase()}` : "Dano contínuo";
  return resist ? `${nome} (${ATTRS[resist] ?? resist} anula)` : nome;
}

/** O atributo que anula o dano contínuo de um tipo: Mente no psíquico, Vigor nos demais. */
export const anulaContinuo = (tipo) => (tipo === "psiquico" ? "mente" : "vigor");

/** Sustentável/Sustentação — X: a ação por turno para a magia ficar ("none" se não é). */
export function custoDeSustentar(duracao) {
  const m = normal(duracao).match(/^sustent(?:avel|acao)\s*[—-]\s*(.+)$/);
  if (!m) return "none";
  return custoDaConjuracao(m[1]);
}

/**
 * Marca o que as ações deixam de pé como sustentado por `custo`:
 *   área/aura persistente → a área (até o fim da cena, enquanto sustentada);
 *   criaturas → as criaturas;
 *   senão, os efeitos postos nos alvos — os de uma mesma ação com o MESMO
 *   rótulo, porque o sistema faz um vínculo por rótulo (dois rótulos seriam
 *   duas ações por turno para sustentar uma magia só).
 */
export function sustentarAcoes(acoes, custo) {
  if (!custo || custo === "none") return;
  for (const a of acoes ?? []) {
    if (a.persistArea) {
      a.persistSustain = custo;
      a.persistRounds = "0";
      continue;
    }
    if (a.summons?.length) {
      for (const x of a.summons) { x.sustain = custo; x.rounds = "0"; }
      continue;
    }
    const aps = a.appliesEffects ?? [];
    if (!aps.length) continue;
    // O rótulo comum (a sustentação cobra uma ação por rótulo) é posto no
    // fim, só no que ficar à parte depois do vínculo (vinculos.mjs,
    // juntarSustentados): o que se vincula guarda o nome dele.
    for (const e of aps) { e.fxSustain = custo; e.durationMode = "scene"; }
  }
}

export const DTYPES = {
  acido: "Ácido", concussao: "Concussão", corte: "Corte", energia: "Energia",
  fogo: "Fogo", frio: "Frio", necrotico: "Necrótico", perfuracao: "Perfuração",
  psiquico: "Psíquico", radiante: "Radiante", raio: "Raio", sonico: "Sônico",
  veneno: "Veneno",
};
const BONUS_TARGETS = {
  attack: "Ataque", deslocamento: "Deslocamento", iniciativa: "Iniciativa",
  esquiva: "Esquiva", bloqueio: "Bloqueio", conjuracao: "Conjuração",
};
export const ATTRS = { forca: "Força", agilidade: "Agilidade", vigor: "Vigor",
                mente: "Mente", percepcao: "Percepção" };

/** Condições negativas que a Magia Restauradora pode neutralizar (ids do sistema). */
export const CONDICOES_NEGATIVAS = {
  dano_continuo: "Dano Contínuo", enfraquecido: "Enfraquecido", exausto: "Exausto", lento: "Lento",
  imobilizado: "Imobilizado", cego: "Cego", surdo: "Surdo", abalado: "Abalado", pasmo: "Pasmo",
  atordoado: "Atordoado", paralisado: "Paralisado", dominado: "Dominado", enfeiticado: "Enfeitiçado",
  agarrado: "Agarrado", caido: "Caído", indefeso: "Indefeso", inconsciente: "Inconsciente",
  telecinese: "Telecinese",
};
const ROTULO_COND = { ...CONDICOES_NEGATIVAS, intangivel: "Intangível", invisivel: "Invisível", oculto: "Oculto" };

/**
 * Quando um efeito de metamagia em cadeia dispara, depois da ação principal
 * (condições de disparo do sistema: chainActions[].when).
 */
export const QUANDO = {
  always: "Sempre (ao conjurar)", hit: "Se acertar", damage: "Se causar dano", crit: "Se for crítico",
};

/** Metamagias que viram uma ação em cadeia (e por isso têm "Quando"). */
export function encadeia(meta, escolha = {}) {
  if (!meta) return false;
  // Numa barreira, o que vai nos aliados ou em você vem JUNTO com ela (não em cadeia).
  if (escolha?.recebe && escolha.recebe !== "alvo") return false;
  if (["buff", "selfcond", "planar", "eterea", "restauradora", "metamorfica", "corrente"].includes(meta.kind)) return true;
  return meta.kind === "marcador" && escolha.quem === "voce";
}

/**
 * Metamagias cujo efeito o ALVO resiste — Vigor oposto à Conjuração, como o
 * Teletransporte, o Aumentar e o Diminuir num alvo involuntário. Num aliado
 * que aceita (escolha.quem "aliado"), o efeito entra sem rolagem.
 */
export const RESISTE_NO_ALVO = new Set(["planar", "eterea"]);

/**
 * Em quem a metamagia vale ("alvo" ou "voce") e quando dispara, com os
 * padrões do livro. `voluntario`: no alvo, mas num aliado que aceita — sem a
 * rolagem de resistência (só nas de RESISTE_NO_ALVO). Sem a escolha, vale
 * `padrao` (quemPadrao: o que a magia pede). `hostil`: a magia ataca quem
 * atinge — o aliado que aceita é escolhido na hora (num clique), e sem a
 * escolha de "Quando dispara" a cadeia sai sempre (ele não depende do
 * acerto no inimigo).
 */
export function comoAplicar(meta, escolha = {}, { padrao = "alvo", hostil = false, barreira = false } = {}) {
  // NA BARREIRA (pedido de 29/12, 13:40): nos inimigos dentro dela ("alvo"),
  // nos aliados dentro dela, só em você, ou em você e nos aliados ("voce" —
  // o do livro). `recebe` diz qual; `quem` fica "alvo" ou "voce" para o resto.
  if (barreira && (meta?.alvoOuVoce || meta?.kind === "selfcond")) {
    const q = escolha?.quem;
    const pode = opcoesNaBarreira(meta).map(([v]) => v);
    const recebe = pode.includes(q) ? q
      : q === "aliado" ? "aliados"
        : meta.kind === "selfcond" ? "voce" : (padrao === "voce" ? "voce" : "alvo");
    const quando = recebe === "alvo" && QUANDO[escolha?.quando] ? escolha.quando : (recebe === "alvo" ? "hit" : "always");
    return { quem: recebe === "alvo" ? "alvo" : "voce", quando, voluntario: false, recebe };
  }
  const escolhido = ["voce", "alvo", "aliado"].includes(escolha?.quem) ? escolha.quem : null;
  const quem = meta?.kind === "selfcond" ? "voce"
    : !meta?.alvoOuVoce ? "alvo"
      : escolhido ? (escolhido === "voce" ? "voce" : "alvo")
        : (padrao === "voce" ? "voce" : "alvo");
  const voluntario = quem === "alvo" && RESISTE_NO_ALVO.has(meta?.kind) && escolhido === "aliado";
  const quando = QUANDO[escolha?.quando] ? escolha.quando
    : (quem === "voce" || (voluntario && hostil) ? "always" : "hit");
  return { quem, quando, voluntario };
}

/* ---- A barreira: o que vem junto com ela (pedido de 29/12, 13:40) ---- */

/** Quando vale o que vem junto com a barreira (no rótulo da ação). */
export const QUANDO_NA_BARREIRA = {
  soVoce: "ao conjurar e no começo de cada turno seu, com a barreira de pé",
  cura: "ao conjurar, em quem entra e a cada começo de turno lá dentro",
  dura: "ao conjurar e em quem entra (renova, não acumula)",
  umaVez: "uma vez, ao conjurar",
};
const quandoNaBarreira = (recebe, aCadaVez) => (recebe === "soVoce" ? QUANDO_NA_BARREIRA.soVoce
  : aCadaVez ? QUANDO_NA_BARREIRA.cura : QUANDO_NA_BARREIRA.dura);

/**
 * Vai UMA VEZ, ao conjurar, em quem está dentro (e não numa área gêmea)? O
 * que pede clique (o teleporte da Planar, a forma da Metamórfica), o que só
 * tira (a Restauradora — a área não dispara o que só tira) e, só em você, o
 * que dura (você não entra na sua própria barreira; o efeito dura a cena).
 */
export function vaiUmaVezNaBarreira(x, recebe, { transforma = false } = {}) {
  const aCadaVez = String(x?.heal ?? "").trim() !== "";
  return !!x?.movement?.enabled || transforma || (x?.removesEffects ?? []).length > 0 || (recebe === "soVoce" && !aCadaVez);
}

/**
 * Os campos da ÁREA GÊMEA da barreira: uma emanação do tamanho e da duração
 * dela (barreiras.mjs a põe no mapa quando a barreira é conjurada), nos
 * aliados — e em você, se for o caso; "só em você", um círculo pequeno, no
 * seu centro. A cura dispara ao entrar e a cada começo de turno; o que dura,
 * ao entrar. Não cobra nada (a barreira já cobrou), não é barreira.
 */
export function camposDaGemea(barreira, recebe, aCadaVez) {
  return {
    targetMode: "aura", area: recebe === "soVoce" ? String(RAIO_SO_VOCE) : String(barreira?.area ?? ""), range: "0",
    areaFilter: recebe === "soVoce" ? "all" : "allies", includeSelf: recebe !== "aliados",
    persistArea: true, persistTrigger: aCadaVez ? "both" : "enter", persistAffectsSelf: recebe !== "aliados",
    persistRounds: String(barreira?.persistRounds ?? "0"), persistDurationMode: barreira?.persistDurationMode ?? "rounds",
    persistSustain: "none", persistRerollAttack: false,
    isBarrier: false, barrierAll: false, barrierAllies: false, barrierEnemies: false,
    actionCost: "none", costMp: "0",
  };
}

/** As cores da cúpula pela receita guardada (as palavras que trouxeram metamagia). */
export function tonsDaReceita(receita) {
  const palavras = Array.isArray(receita?.palavras) ? receita.palavras : [];
  const nomes = new Set(Array.isArray(receita?.metamagias) ? receita.metamagias : []);
  return tonsDaCupula(palavras.slice(1).filter((p) => (METAMAGIAS[p] ?? []).some((m) => nomes.has(m.name))));
}

/**
 * A BARREIRA PRONTA (pedido de 29/12, 13:40): as áreas gêmeas com a forma, o
 * tamanho e a duração da barreira final (outra metamagia — a Ampliada, a
 * Duradoura, a Focada — pode ter mexido nelas ou na barreira depois).
 */
export function acertarGemeasDaBarreira(acoes, barreira) {
  for (const a of acoes ?? []) {
    if (a === barreira || !(a._gemeaDaBarreira || ehGemeaDaBarreira(a))) continue;
    a.targetMode = "aura";
    a.range = "0";
    a.area = recebeDaAcao(a) === "soVoce" ? String(RAIO_SO_VOCE) : String(barreira.area ?? "");
    a.persistRounds = String(barreira.persistRounds ?? "0");
    if (barreira.persistDurationMode) a.persistDurationMode = barreira.persistDurationMode;
  }
}

/**
 * Todo efeito de uma magia de barreira com a marca "(na barreira)", depois do
 * nome (o da magia, nomes.mjs): a barreira os aplica de novo a cada disparo,
 * e o mesmo efeito, de novo, na mesma ficha, renova em vez de acumular
 * (barreiras.mjs). O empurrão para fora não fica na ficha: não leva a marca.
 * @returns {number} quantos rótulos mudaram
 */
export function marcarEfeitosDaBarreira(acoes) {
  let n = 0;
  for (const a of acoes ?? []) {
    for (const e of a?.appliesEffects ?? []) {
      if (!e || typeof e !== "object" || e.fxType === "pushOut") continue;
      // Sem rótulo, o sistema mostra o nome da condição: a marca vai depois dele.
      const nome = String(e.label ?? "").trim() || (e.fxType === "condition" ? ROTULO_COND[e.fxTarget] ?? e.fxTarget : "");
      const novo = comMarcaDaBarreira(nome);
      if (novo !== e.label) { e.label = novo; n++; }
    }
  }
  return n;
}

/**
 * As escolhas de em quem numa barreira: as quatro; a que só vai em você (a
 * Furtiva: "fica invisível") não vai nos inimigos.
 */
export function opcoesNaBarreira(meta) {
  return Object.entries(RECEBE_NA_BARREIRA).filter(([v]) => v !== "alvo" || meta?.kind !== "selfcond");
}

/** O que a escolha de em quem faz numa barreira (a dica da janela). */
export function explicacaoNaBarreira(recebe) {
  if (recebe === "alvo") return "Na barreira: nos inimigos dentro dela — a cada vez que ela os atinge (ao erguê-la, em quem entra nela, em quem começa o turno lá dentro).";
  if (recebe === "soVoce") {
    return "Na barreira: só em você. A cura e a sobrevida valem ao conjurar e no começo de cada turno seu, enquanto a barreira estiver de pé "
      + "(numa área pequena, presa a você); o que dura, o teleporte e a forma entram uma vez, ao conjurar.";
  }
  const quem = recebe === "aliados" ? "nos aliados (não em você)" : "em você e nos aliados";
  return `Na barreira: ${quem}. Uma área igual à barreira, presa a você e com a mesma duração, faz isso em quem está dentro ao conjurar `
    + "e em quem entra nela ou começa o turno lá dentro — a cura e a sobrevida a cada vez; o que dura, ao entrar, renovando sem acumular. "
    + "O teleporte, a forma e o que só tira entram uma vez, ao conjurar, em quem está dentro. Some quando a barreira some.";
}

/**
 * EM QUEM, SEM ESCOLHA (pedido de 29/12): o que a magia pede. A metamagia
 * que só AJUDA quem a recebe (os aprimoramentos, a cura, a Restauradora)
 * numa magia que ATACA quem ela atinge (a Esfera Ígnea, a Aura Arcana):
 * em você — não no inimigo que acabou de queimar. Numa magia que não atinge
 * ninguém além de você (a Armadura Arcana, a Invisibilidade): em você, que
 * é o alvo dela. O resto: no alvo. O jogador troca na janela; a receita
 * guarda a escolha (as magias já criadas não mudam).
 */
export const METAMAGIAS_QUE_AJUDAM = new Set(["buff", "restauradora"]);
const ALCANCA_OUTROS = ["target", "area", "aura", "line", "cone", "lineCustom"];

/** As ações que se USAM na magia (não as que ela dispara, nem as internas). */
function acoesDeUso(base) {
  const acoes = base?.system?.actions ?? [];
  const disparadas = acoesDisparadas(acoes);
  return acoes.filter((a) => a && !a._interna && !disparadas.has(a) && !/^↳/.test(a.label ?? ""));
}

/** A ação ATACA quem ela atinge? Dano, dreno de PM, rolagem contra a defesa, efeito que se resiste. */
function acaoHostil(a) {
  return causaDanoDeVida(a)
    || (String(a?.damage ?? "").trim() !== "" && a?.damageResource === "mp")
    || (!!a?.canRoll && !!(a?.defenseAttr || a?.defenseAttr2))
    || (a?.appliesEffects ?? []).some((e) => e?.resist === true || e?.fxPolarity === "negative");
}

/** A magia ataca quem ela atinge? (pela primeira ação de uso que alcança outros). */
export function magiaHostil(base) {
  const primeira = acoesDeUso(base).find((a) => ALCANCA_OUTROS.includes(a.targetMode));
  return !!primeira && acaoHostil(primeira);
}

/** Em quem a metamagia vai quando o jogador não escolheu ("voce" ou "alvo"). */
export function quemPadrao(meta, base) {
  if (meta?.kind === "selfcond") return "voce";
  if (!meta?.alvoOuVoce) return "alvo";
  if (!acoesDeUso(base).some((a) => ALCANCA_OUTROS.includes(a.targetMode))) return "voce";
  if (METAMAGIAS_QUE_AJUDAM.has(meta.kind) && magiaHostil(base)) return "voce";
  return "alvo";
}

/* ------------------------------------------------------------------ */
/*  Utilidades                                                         */
/* ------------------------------------------------------------------ */

/** Traços que CONCEDEM a habilidade Palavra Arcana (livro, Sessão 4). */
export const TRACOS_COM_PALAVRA = {
  "filhos de kalael": "energio",
  "prole de mizra": "tenebrae",
  "ilusionista natural": "iluzio",
};

const semAcento = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/**
 * Palavras arcanas que o personagem domina: habilidades "Palavra Arcana [x]"
 * (qualquer nível) e os traços raciais que concedem a habilidade.
 * @returns {Map<string,string>} palavra -> de onde vem
 */
function palavrasDoAtor(actor) {
  const out = new Map();
  for (const it of actor.items) {
    if (it.type === "habilidade") {
      const m = it.name.match(/^Palavra Arcana\s*[\[(]\s*(\w+)\s*[\])]/i);
      if (m) out.set(m[1].toLowerCase(), `habilidade (${it.system?.level || "B"})`);
    } else if (it.type === "traco") {
      const p = TRACOS_COM_PALAVRA[semAcento(it.name)];
      if (p && !out.has(p)) out.set(p, `traço ${it.name}`);
    }
  }
  return new Map([...out.entries()].sort((a, b) => a[0].localeCompare(b[0])));
}

/** Círculos em que uma peculiaridade vale ("apenas Círculo X ou Y"). */
function circulosDe(texto) {
  const t = semAcento(texto);
  const m = t.match(/apenas circulo ([a-z ]+?)\)/);
  if (!m) return new Set(Object.keys(TIERS));
  const out = new Set();
  if (/menor/.test(m[1])) out.add("Menor");
  if (/intermediari/.test(m[1])) out.add("Intermediária");
  if (/maior/.test(m[1])) out.add("Maior");
  return out.size ? out : new Set(Object.keys(TIERS));
}

/**
 * Alcance/área do livro ("5m x Círculo x Nível", "Nível x Círculo", "1m x
 * Nível") como fórmula para um círculo. Espelha _slot_formula do gerador,
 * que produz a versão do Círculo Menor gravada nas ações do compêndio.
 */
export function slotFormula(texto, circ) {
  const t = semAcento(texto);
  if (!t) return null;
  let base;
  let fatores;
  const m = t.match(/^(\d+)\s*m?\s*(?:x\s*(circulo|nivel)\s*)?(?:x\s*(circulo|nivel)\s*)?$/);
  if (m) { base = Number(m[1]); fatores = [m[2], m[3]].filter(Boolean); }
  else if (/^(nivel\s*x\s*circulo|circulo\s*x\s*nivel)$/.test(t)) { base = 1; fatores = ["nivel", "circulo"]; }
  else if (t === "nivel") { base = 1; fatores = ["nivel"]; }
  else return null;
  // No Círculo Menor o gerador ignora o fator Círculo (vale 1).
  const n = base * (fatores.includes("circulo") ? circ : 1);
  if (fatores.includes("nivel")) return n === 1 ? "@nivel" : `${n}*@nivel`;
  return String(n);
}

function textoPeculiaridades(item) {
  return (item.system?.peculiarities || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
}

/** Peculiaridades com modificador numérico (+N/-N), com os círculos válidos. */
export function parsePeculiaridades(item) {
  const texto = textoPeculiaridades(item);
  const out = [];
  const re = /([^.;]*?)\(([+-]\d+)\)/g;
  let m;
  while ((m = re.exec(texto)) !== null) {
    const rot = m[1].replace(/^[\s\-–•]+/, "").trim();
    if (rot.length < 6) continue;
    const r = regraDaPeculiaridade(rot, item?.name ?? "");
    if (r?.regra.oculta) continue;
    out.push({ texto: rot, mod: Number(m[2]), circulos: circulosDe(rot + ")"),
      // Alternativas (só uma vale), se muda a magia criada e o que se escolhe ao marcar.
      grupo: r?.grupo ?? null, muda: !!(r?.regra.aplicar || r?.regra.resumo), pede: r?.regra.escolha ?? null });
  }
  return out;
}

/**
 * Aprimoramentos GRATUITOS do círculo — as peculiaridades "(-)" do livro,
 * como "Dano: Ácido +2 (apenas Círculo Intermediário) (-)". Valem sozinhos
 * quando a magia é criada naquele círculo. Os reconhecidos alteram a magia;
 * os demais ficam registrados na receita.
 */
export function parseAprimoramentos(item) {
  const texto = textoPeculiaridades(item);
  const out = [];
  const re = /([^.;]*?)\(-\)/g;
  let m;
  while ((m = re.exec(texto)) !== null) {
    const rot = m[1].replace(/^[\s\-–•]+/, "").trim();
    if (rot.length < 6) continue;
    const t = semAcento(rot);
    let tipo = null;
    let valor = null;
    let x;
    if ((x = t.match(/^dano(?:\s+final)?(?:\s+de)?:?\s*[^\d+]*\+?\s*(\d+)/)) ||
        (x = t.match(/causa (\d+) pontos? de dano/))) { tipo = "dano"; valor = Number(x[1]); }
    else if ((x = t.match(/perde (\d+) pontos de magia/))) { tipo = "dreno"; valor = Number(x[1]); }
    else if ((x = t.match(/restaura (\d+) pontos de vida/))) { tipo = "cura"; valor = Number(x[1]); }
    else if ((x = t.match(/protecao aumenta para (\d+)/))) { tipo = "rd"; valor = Number(x[1]); }
    else if ((x = t.match(/recebem \+(\d+), em vez de \+1/))) { tipo = "bonus"; valor = Number(x[1]); }
    out.push({ texto: rot, tipo, valor, circulos: circulosDe(rot + ")") });
  }
  return out;
}

/**
 * O valor de um aprimoramento gratuito no círculo da oficina. Nas LENDÁRIAS,
 * o de DANO segue o passo do livro entre os círculos — +1 por palavra além
 * da 3ª: a Esfera Ígnea, Fogo +3 no Maior, vai a +4 com 4 palavras e +5 com
 * 5 (o Raio Arcano, +4 no Maior, a +5 e +6). Os demais ficam no do Maior.
 */
export function valorDoAprimoramento(a, circ = 0) {
  if (a?.valor == null) return a?.valor ?? null;
  return a.tipo === "dano" && circ > 3 ? a.valor + (circ - 3) : a.valor;
}

/**
 * Os aprimoramentos gratuitos que valem num círculo da oficina, com o valor
 * nele e se o jogador os deixou de fora (a janela deixa desmarcar: a Esfera
 * Ígnea Maior não precisa causar 3).
 * @param {Iterable<string>} [desligados]  textos dos que o jogador desmarcou
 */
export function aprimoramentosDoCirculo(item, tier, desligados = []) {
  const T = TIERS[tier];
  if (!T) return [];
  const fora = new Set(desligados ?? []);
  return parseAprimoramentos(item).filter((a) => a.circulos.has(T.efetivo))
    .map((a) => ({ ...a, valorNoCirculo: valorDoAprimoramento(a, T.circ), desligado: fora.has(a.texto) }));
}

/** O nome de cada aprimoramento gratuito com valor (o seletor da janela). */
export const ROTULO_DO_APRIMORAMENTO = { dano: "Dano base", dreno: "PM drenados", cura: "Cura", rd: "Proteção", bonus: "Bônus" };

/**
 * O valor que a magia de BASE já tem no que o aprimoramento muda — o dano 1
 * da Esfera Ígnea, o 2 do Raio Arcano, a Proteção 1 da Armadura Arcana —, ou
 * null quando não é um número.
 */
export function valorBaseDoAprimoramento(item, tipo) {
  const num = (v) => {
    const t = String(v ?? "").trim();
    return t !== "" && Number.isFinite(Number(t)) ? Number(t) : null;
  };
  for (const a of item?.system?.actions ?? []) {
    if (tipo === "dano" && (a.damage ?? "") !== "" && a.damageResource !== "mp") return num(a.damage);
    if (tipo === "dreno" && (a.damage ?? "") !== "" && a.damageResource === "mp") return num(a.damage);
    if (tipo === "cura" && (a.heal ?? "") !== "") return num(a.heal);
    for (const ap of a.appliesEffects ?? []) {
      if (tipo === "rd" && ap.fxType === "rd") return num(ap.fxValue);
      if (tipo === "bonus" && ap.fxType === "bonus" && Number(ap.fxValue) > 0) return num(ap.fxValue);
    }
  }
  if (tipo === "rd") for (const e of item?.system?.effects ?? []) if (e.type === "rd") return num(e.value);
  return null;
}

/**
 * Os aprimoramentos gratuitos COM VALOR do círculo, um por tipo (dano, PM
 * drenados, cura, Proteção, bônus): o valor da magia de base (de), o do
 * círculo (max — o dano, nas lendárias, +1 por palavra além da 3ª), os
 * valores entre eles e o escolhido. O jogador escolhe qualquer um: a Esfera
 * Ígnea Maior causa 1, 2 ou 3; a lendária de 5 palavras, de 1 a 5; a de 6,
 * de 1 a 6.
 * Sem escolha, vale o do círculo — menos os que foram desmarcados (pelo
 * texto, o jeito antigo): sem nenhum, o da base.
 * @param {object} [valores]  { tipo: valor } escolhidos
 * @param {Iterable<string>} [desligados]  textos desmarcados
 */
export function escolhasDosAprimoramentos(item, tier, valores = {}, desligados = []) {
  const T = TIERS[tier];
  if (!T) return [];
  const fora = new Set(desligados ?? []);
  const porTipo = new Map();
  for (const a of parseAprimoramentos(item)) {
    if (!a.tipo || a.valor == null || !a.circulos.has(T.efetivo)) continue;
    const v = valorDoAprimoramento(a, T.circ);
    const e = porTipo.get(a.tipo) ?? { tipo: a.tipo, max: -Infinity, ligado: -Infinity, textos: [] };
    e.max = Math.max(e.max, v);
    if (!fora.has(a.texto)) e.ligado = Math.max(e.ligado, v);
    e.textos.push(a.texto);
    porTipo.set(a.tipo, e);
  }
  const out = [];
  for (const e of porTipo.values()) {
    const base = valorBaseDoAprimoramento(item, e.tipo);
    // Sem um número na base, não há o que escolher (fica a caixa de marcar).
    if (base == null || base > e.max) continue;
    const opcoes = [];
    for (let v = base; v <= e.max; v++) opcoes.push(v);
    const pedido = valores?.[e.tipo];
    const n = Math.round(Number(pedido));
    const escolhido = pedido !== undefined && pedido !== null && pedido !== "" && Number.isFinite(n);
    const valor = escolhido ? Math.min(e.max, Math.max(base, n)) : Number.isFinite(e.ligado) ? e.ligado : base;
    out.push({ tipo: e.tipo, rotulo: ROTULO_DO_APRIMORAMENTO[e.tipo] ?? e.tipo, de: base, max: e.max, opcoes, valor, textos: e.textos, escolhido });
  }
  return out;
}

/**
 * Aplica os aprimoramentos "(-)" do círculo escolhido (mutação in-place).
 * valores: { tipo: valor } — o valor escolhido de cada tipo manda.
 */
function aplicarAprimoramentos(data, aprimoramentos, tier, circ = 0, valores = {}) {
  const sys = data.system;
  // Por tipo, o maior valor entre os que valem no círculo (o de dano, nas
  // lendárias, um passo a mais por palavra além da 3ª) — ou o escolhido.
  const melhor = {};
  for (const a of aprimoramentos) {
    if (!a.tipo || !a.circulos.has(tier)) continue;
    melhor[a.tipo] = Math.max(melhor[a.tipo] ?? -Infinity, valorDoAprimoramento(a, circ));
  }
  for (const [tipo, v] of Object.entries(valores ?? {})) if (Number.isFinite(Number(v))) melhor[tipo] = Number(v);
  for (const a of sys.actions) {
    if (melhor.dano != null && (a.damage ?? "") !== "" && a.damageResource !== "mp") a.damage = String(melhor.dano);
    // O rótulo diz o valor que ficou: "perde 6 PM", "cura 3", "— +3;" (a base dizia o do Menor).
    if (melhor.dreno != null && (a.damage ?? "") !== "" && a.damageResource === "mp") {
      a.damage = String(melhor.dreno);
      a.label = String(a.label ?? "").replace(/\bperde \d+ PM\b/, `perde ${melhor.dreno} PM`);
    }
    if (melhor.cura != null && (a.heal ?? "") !== "") {
      a.heal = String(melhor.cura);
      a.label = String(a.label ?? "").replace(/\bcura \d+/, `cura ${melhor.cura}`);
    }
    let bonusMudou = false;
    for (const ap of a.appliesEffects ?? []) {
      if (melhor.rd != null && ap.fxType === "rd") {
        ap.fxValue = String(melhor.rd);
        ap.label = String(ap.label ?? "").replace(/\bRD \d+/, `RD ${melhor.rd}`);
      }
      if (melhor.bonus != null && ap.fxType === "bonus" && Number(ap.fxValue) > 0) { ap.fxValue = String(melhor.bonus); bonusMudou = true; }
    }
    if (bonusMudou) a.label = String(a.label ?? "").replace(/(—\s*)\+\d+(?=[;)\s])/, `$1+${melhor.bonus}`);
    // O rótulo diz a Proteção do círculo ("Proteção 1" da base vira 2 ou 3).
    if (melhor.rd != null && (a.appliesEffects ?? []).some((ap) => ap.fxType === "rd")) {
      a.label = String(a.label ?? "").replace(/\bProteção \d+/, `Proteção ${melhor.rd}`);
    }
  }
  for (const e of sys.effects ?? []) {
    if (melhor.rd != null && e.type === "rd") e.value = String(melhor.rd);
  }
  return aprimoramentos.filter((a) => a.circulos.has(tier));
}

/** Alcance e área das ações acompanham o círculo ("x Círculo" no livro). */
function escalarCirculo(data, circ) {
  const sys = data.system;
  const pares = [["range", sys.range], ["area", sys.area]];
  for (const [campo, slot] of pares) {
    const menor = slotFormula(slot, 1);
    const novo = slotFormula(slot, circ);
    if (!menor || !novo || menor === novo) continue;
    for (const a of sys.actions) {
      if (String(a[campo] ?? "") === menor) a[campo] = novo;
    }
  }
  // Distâncias de movimento que o texto dá "x Círculo" (o Teletransporte:
  // "até uma distância igual a 10m x Círculo x Nível") — o compêndio grava a
  // do Círculo Menor.
  const texto = String(sys.description ?? "").replace(/<[^>]+>/g, " ");
  const slots = texto.match(/\d+\s*m\s*x\s*C[íi]rculo\s*x\s*N[íi]vel/gi) ?? [];
  for (const slot of slots) {
    const menor = slotFormula(slot, 1);
    const novo = slotFormula(slot, circ);
    if (!menor || !novo || menor === novo) continue;
    for (const a of sys.actions) {
      if (a.movement?.enabled && String(a.movement.distance ?? "") === menor) a.movement.distance = novo;
    }
  }
}

/** Dobra (ou triplica, na segunda vez) uma distância pela Magia Dimensional. */
function dobrarDistancia(mv) {
  if (!mv?.enabled) return;
  const d = String(mv.distance ?? "").trim();
  if (!d || d === "0") return; // "0" = à vontade
  mv._distBase ??= d;
  mv._dimensional = (mv._dimensional ?? 0) + 1;
  mv.distance = /^\d+$/.test(mv._distBase) ? String((mv._dimensional + 1) * Number(mv._distBase))
    : `${mv._dimensional + 1}*(${mv._distBase})`;
}

/** Uma fórmula de metros vezes `k`, legível: "@nivel" × 2 → "2*@nivel"; "3*@nivel" × 2 → "6*@nivel". */
function vezesFormula(f, k = 1) {
  const s = String(f ?? "").trim();
  if (k === 1) return s;
  let m;
  if (s === "@nivel") return `${k}*@nivel`;
  if ((m = s.match(/^(\d+)\*@nivel$/))) return `${k * Number(m[1])}*@nivel`;
  if (/^\d+(\.\d+)?$/.test(s)) return String(k * Number(s));
  return `${k}*(${s})`;
}

/** Distância de uma ação que uma metamagia cria, já com a Magia Dimensional da magia. */
function distanciaDaMagia(data, base) {
  const n = data._dimensional ?? 0;
  if (!n) return base;
  return /^\d+$/.test(base) ? String((n + 1) * Number(base)) : `${n + 1}*(${base})`;
}

/** Magias Menores disponíveis de uma palavra (compêndio + mundo), em cache. */
const _cacheBases = new Map();
async function magiasBase(palavra) {
  if (_cacheBases.has(palavra)) return _cacheBases.get(palavra);
  const out = [];
  const pack = game.packs.get(PACK_MAGIAS);
  if (pack) {
    const docs = await pack.getDocuments();
    for (const d of docs) {
      if ((d.system?.wordId || "").toLowerCase() === palavra &&
          (d.system?.tier || "Menor") === "Menor") out.push(d);
    }
  }
  for (const d of game.items ?? []) {
    if (d.type === "magia" && (d.system?.wordId || "").toLowerCase() === palavra &&
        (d.system?.tier || "Menor") === "Menor") out.push(d);
  }
  out.sort((a, b) => a.name.localeCompare(b.name, "pt"));
  _cacheBases.set(palavra, out);
  return out;
}

const esc = (s) => foundry.utils.escapeHTML ? foundry.utils.escapeHTML(String(s)) : String(s);

/* ------------------------------------------------------------------ */
/*  Aplicação das metamagias ao item criado                            */
/* ------------------------------------------------------------------ */

/**
 * A ação causa dano de vida? "Psíquico +0" causa (dano base 0, escalonado);
 * um 0 fixo não causa; PM drenados (Queimar Magia) não são dano.
 */
function causaDanoDeVida(a) {
  const d = String(a.damage ?? "").trim();
  if (!d || (a.damageResource ?? "hp") !== "hp") return false;
  return d !== "0" || !!a.scalingDamage;
}

/**
 * Ação que uma metamagia criou como efeito à parte (a "↳ ..."), que as
 * outras metamagias não devem mexer. A ação-âncora (o ataque que uma
 * metamagia de condição ou dano ganha quando a magia não tem alvo) conta como
 * ação da magia: recebe área, alcance, dano e condições das outras.
 */
const deMetamagia = (a) => !!a._interna && !a._ancora;

function acoesOfensivas(data) {
  // A CASCA de uma barreira (a da Barreira Arcana) protege você e os aliados:
  // nada que vai nos alvos da magia vai nela (sistema de 20/12).
  return data.system.actions.filter((a) => !deMetamagia(a) && !ehCascaDeBarreira(a) && !vemComABarreira(a) &&
    ["target", "area", "aura", "line", "cone", "lineCustom"].includes(a.targetMode));
}

/**
 * As ações que o jogador usa — as que cobram a mana da magia. É nelas que as
 * metamagias penduram o que disparam antes (ativações prévias) e depois (ações
 * em cadeia); as que as metamagias criam não cobram nada.
 */
function acoesIniciais(data) {
  return data.system.actions.filter((a) => !a._interna && Number(a.costMp || 0) > 0);
}

/** Ação interna de uma metamagia: disparada pela principal, sem custo de PM. */
function subAcao(label, extra = {}) {
  return Object.assign(novaAcao(`↳ ${label}`, { canRoll: false, includeSelf: false, ...extra, costMp: "0" }),
    { _interna: true });
}

/* ------------------------------------------------------------------ */
/*  O RAIO EM VOLTA DO ALVO (pedido de 29/12, 11:18 e 11:19)           */
/*                                                                    */
/*  "Todas as criaturas adjacentes ao alvo sofrem 1 ponto de dano      */
/*  bruto de raio" (o Relâmpago; a Magia Corrente — "é meio que uma    */
/*  área ao redor"): uma área em volta de quem foi atingido,           */
/*  automática. A ação vem em cadeia de quem atinge, nos atingidos     */
/*  ("hitOnly"), e traz a macro do módulo, que troca — antes de o      */
/*  sistema decidir os alvos — quem foi atingido por quem está em      */
/*  volta dele (raio-em-volta.mjs). Sem rolagem, dano bruto (fixo). A  */
/*  ÁREA da ação é o alcance em volta, em metros (1,5 = 1 casa): a     */
/*  Ampliada pode dobrá-la (escolha.ampliadaRaio) em vez de fazer a    */
/*  magia virar área. O compêndio grava o do Relâmpago com o mesmo     */
/*  rótulo (scripts/data_magias_1.py: _em_volta).                      */
/* ------------------------------------------------------------------ */
export { rotuloEmVolta, RE_EM_VOLTA, ehEmVolta, ENCOSTO };

/** A ação do raio em volta do alvo (sub-ação interna), com a macro do módulo. */
export function raioEmVolta(origem, { dano = "1", tipo = "raio" } = {}) {
  return subAcao(rotuloEmVolta(origem).replace(/^↳ /, ""), {
    targetMode: "target", rollAttr: "conjuracao", defenseAttr: "", vsDifficulty: false,
    damage: String(dano), damageType: tipo, damageResource: "hp", scalingDamage: false,
    range: "0", area: String(ENCOSTO), actionCost: "none", ...CAMPOS_DA_MACRO,
  });
}

/** Em quem a cadeia entrega o raio em volta: nos atingidos — ou em todos, se ele sai sempre ou ao errar. */
export const alvosDoEmVolta = (quando) => (["always", "miss"].includes(quando) ? "same" : "hitOnly");

/** A magia tem (ou vai ter, pela Corrente) o raio em volta do alvo? (a escolha da Ampliada) */
export function temRaioEmVolta(base, outras = []) {
  return (base?.system?.actions ?? []).some(ehEmVolta) || (outras ?? []).some((m) => m?.kind === "corrente");
}

/** Opções da Ampliada numa magia com o raio em volta do alvo. */
export const AMPLIADA_RAIO = {
  emVolta: "Aumenta a área em volta do alvo (o raio alcança 2 casas em volta)",
  alvos: "Aumenta a área dos alvos (a magia de alvo vira área, como sempre)",
};

/**
 * O RAIO EM VOLTA POR ÚLTIMO: na cadeia de cada golpe, o que a magia faz no
 * alvo e em você, e as cópias (o 2º alvo da Múltipla), vêm antes; o raio em
 * volta daquele golpe, depois. Cada golpe tem o seu (o da cópia, em volta do
 * alvo dela). Com as refs já normalizadas (as da magia apontam para o id dela).
 */
export function emVoltaPorUltimo(data) {
  const acoes = data?.system?.actions ?? [];
  const vaiEmVolta = (elo) => {
    const r = lerRef(elo?.ref);
    return r.tipo === "action" && r.id === data._id && ehEmVolta(acoes[r.indice]);
  };
  for (const a of acoes) {
    if (!(a.chainActions ?? []).some(vaiEmVolta)) continue;
    a.chainActions = [...a.chainActions].sort((x, y) => Number(vaiEmVolta(x)) - Number(vaiEmVolta(y)));
  }
}

/** `sub` dispara DEPOIS de cada ação de `de` (ação em cadeia; a ref é feita em construirMagia). */
function encadear(de, sub, when, targets, extra = {}) {
  for (const a of de) (a._cadeia ??= []).push({ alvo: sub, when, targets, ...extra });
}

/** `sub` roda ANTES da rolagem de cada ação de `de` (ativação prévia). */
function antesDe(de, sub) {
  for (const a of de) (a._antes ??= []).push(sub);
}

export function novoApplies(label, extra = {}) {
  return Object.assign({
    label, fxType: "condition", fxTarget: "", fxValue: "0", fxAll: false,
    durationMode: "scene", durationRounds: "1",
    resist: false, resistAttr: "vigor", resistVsCast: true, resistDc: "0",
    resistReroll: false, tickAmount: "0", tickType: "", tickResource: "hp",
    tickHealAmount: "0", tickHealResource: "hp",
    fxFile: "", fxScale: "1", fxAaConfig: null, fxAaName: "", fxAaPersist: true,
    fxEnchant: false, grantTempHp: "0",
    // Build 31: ação que quem conjurou paga por turno para o efeito ficar.
    fxSustain: "none",
    // 29/11: a CLASSE do efeito (positivo/negativo, mágico/natural) — vazia
    // aqui, decidida no fim da criação (classes.mjs), que respeita o que já
    // vier escrito.
    fxPolarity: "", fxNature: "",
  }, extra);
}

/** Custo escolhido na ativação (sistema build 30), desligado. */
export const CUSTO_ESCOLHIDO_PADRAO = Object.freeze({
  enabled: false, resource: "mp", min: "1", max: "", label: "",
  damageBonus: "", healBonus: "", areaBonus: "", rangeBonus: "", rollBonus: "",
});

/**
 * Campo variableCost LIGADO: na ativação, uma caixa pergunta quanto gastar, e
 * @gasto vale nas fórmulas do que o gasto amplia (dano, cura, área, alcance,
 * rolagem).
 */
export function custoEscolhido(cfg = {}) {
  const vc = { ...CUSTO_ESCOLHIDO_PADRAO, enabled: true, ...cfg };
  for (const k of ["min", "max", "damageBonus", "healBonus", "areaBonus", "rangeBonus", "rollBonus"]) {
    vc[k] = String(vc[k] ?? "");
  }
  return vc;
}

/**
 * Uma criatura que a ação invoca (sistema build 30). Sem actorUuid é um
 * MARCADOR: o nome diz qual ficha cabe ali; a ficha arrastada para a ação
 * ocupa o marcador (invocacao.mjs) e leva a quantidade, a atitude e a duração
 * dele. Até lá, não invoca nada.
 */
export function novaInvocacao(actorName = "", extra = {}) {
  return {
    actorUuid: "", actorName, count: "1", disposition: "same", rounds: "0",
    giveControl: true, hidden: false, enabled: true,
    // Build 31: segue o número geral da ação, ganha ficha própria e pode
    // pedir uma ação por turno para ficar.
    useGlobalCount: true, ownSheet: true, sustain: "none",
    // Build 35: o modo da duração (rodadas com 0 = até ser dispensada).
    durationMode: "rounds", ...extra,
  };
}

export function novaAcao(label, extra = {}) {
  const a = Object.assign({
    label, level: "all", canRoll: false, rollAttr: "conjuracao",
    rollBonus: "0", rollDice: "0", vsDifficulty: false, fixedDifficulty: "8",
    difficultyAttr: "nenhum", targetMode: "target", includeSelf: true,
    areaFilter: "all", defenseAttr: "esquiva", defenseAttr2: "",
    damage: "", damageType: "", damageResource: "hp", scalingDamage: false,
    heal: "", healResource: "hp", scalingHeal: false, tempStack: false,
    skipRollDialog: true, extraDamage: [], preActivations: [],
    // Sistema build 27: dreno, efeitos removidos do alvo e ações em cadeia.
    drain: { enabled: false, resource: "mp", from: "both", ratio: "1" },
    removesEffects: [], chainActions: [],
    // Build 28: ação que é alvo de cadeia não ganha botão na ficha (dispara
    // sozinha), a menos que isto esteja marcado.
    showInSheet: false,
    movement: { enabled: false, kind: "push", who: "targets", distance: "0",
                lateralSide: "right", ignoreWalls: false, snap: true },
    appliesEffects: [], lineWidth: "1.5", coneAngle: "45",
    isWeapon: false, isMelee: false, range: "", area: "",
    macroUuid: "", macroName: "", macroEnabled: true,
    aaConfig: null, aaName: "", aaEnabled: true,
    animFile: "", animPlacement: "target", animScale: "1",
    animEnabled: true, animAttach: false,
    costMp: "0", costHp: "0", costHeroic: "0",
    persistArea: false, persistRounds: "1", persistAffectsSelf: false,
    persistRerollAttack: false, persistTrigger: "both",
    // Build 30: custo escolhido na ativação (@gasto) e criaturas invocadas.
    variableCost: { ...CUSTO_ESCOLHIDO_PADRAO }, summons: [],
    // Build 31: a ação da rodada que ela gasta, quantas criaturas o cardápio
    // conjura e a sustentação da emanação.
    actionCost: "none", summonCount: "1", persistSustain: "none",
    // 29/11: aplicar todos os efeitos (ou perguntar quais) e a transformação
    // (cardápio de formas, duração em rodadas — 0 = até desfazer — e se a
    // forma nova leva os PV atuais).
    applyAllEffects: true, transforms: [], transformRounds: "0", transformKeepHp: false,
    // Build 35: como a área persistente e a transformação contam a duração
    // (rodadas, cena, hora, dia... permanente); a quantidade é persistRounds
    // / transformRounds.
    persistDurationMode: "rounds", transformDurationMode: "rounds",
  }, extra);
  a.variableCost = { ...CUSTO_ESCOLHIDO_PADRAO, ...(a.variableCost ?? {}) };
  a.summons = (a.summons ?? []).map((x) => ({ ...novaInvocacao(), ...x }));
  return a;
}

/** O dano contínuo de um efeito passa a ser do tipo `para`: o tipo, quem anula e o nome. */
function trocarTipoDoContinuo(e, para) {
  e.tickType = para;
  if (e.resist) e.resistAttr = anulaContinuo(para);
  if (/^dano contínuo/i.test(String(e.label ?? ""))) e.label = rotuloDoContinuo(para, e.resist ? e.resistAttr : null);
}

/**
 * O dano contínuo de um tipo passa a ser de outro (a metamagia de dano trocou
 * o tipo da magia): o tipo, quem anula (Mente no psíquico, Vigor nos demais)
 * e o nome.
 */
function trocarContinuo(a, de, para) {
  for (const e of a.appliesEffects ?? []) {
    if (e.fxTarget !== "dano_continuo" || e.tickType !== de) continue;
    trocarTipoDoContinuo(e, para);
  }
}

/** Os efeitos de dano contínuo (com dano por turno) que uma ação aplica. */
function continuosDeDano(a) {
  return (a.appliesEffects ?? []).filter((e) => e.fxTarget === "dano_continuo"
    && !["", "0"].includes(String(e.tickAmount ?? "0").trim()));
}

/**
 * As ações que a própria magia dispara sozinha (em cadeia ou antes da
 * rolagem): o "↳ Revelar Passado (você)" é o transe de quem conjura — não
 * muda de alvo quando a magia muda.
 */
function acoesDisparadas(acoes) {
  const out = new Set();
  for (const a of acoes ?? []) {
    for (const r of [...(a.chainActions ?? []), ...(a.preActivations ?? [])]) {
      const ref = lerRef(r?.ref);
      if (ref?.tipo === "action" && acoes[ref.indice]) out.add(acoes[ref.indice]);
    }
  }
  return out;
}

/** Rótulo de um efeito de aprimoramento, pelo tipo do buff. */
function efeitoDoBuff(meta, circ, escolha) {
  switch (meta.buff) {
    case "cura": return { rotulo: `cura ${circ} PV`, extra: { heal: String(circ), healResource: "hp" } };
    case "regen":
      // A regeneração do sistema (29/12): 1 PV no começo de cada turno de
      // quem a carrega, até o fim da cena — e não acumula com outras.
      return { rotulo: "regeneração até o fim da cena", extra: { appliesEffects: [novoApplies(rotuloDaRegeneracao("hp"), camposDaRegeneracao("hp"))] } };
    case "sobrevida":
      // "1 de sobrevida por 2 pontos da Conjuração acima de 10": rola
      // Conjuração contra CD 10 (sem defesa do alvo) e a sobrevida escala.
      return { rotulo: "sobrevida (1 por 2 acima de 10 na Conjuração)", extra: {
        vsDifficulty: true, fixedDifficulty: "10", rollAttr: "conjuracao", defenseAttr: "",
        heal: "0", healResource: "hpTemp", scalingHeal: true,
      } };
    case "rd": {
      const tipo = escolha?.damageType || "fogo";
      const v = circ >= 3 ? 3 : 2;
      return { rotulo: `Proteção ${v} contra ${DTYPES[tipo]} (cena)`, extra: { appliesEffects: [novoApplies(`Proteção ${v} (${DTYPES[tipo]})`, {
        fxType: "rd", fxTarget: tipo, fxValue: String(v),
      })] } };
    }
    case "dice": {
      const attr = escolha?.attr || "forca";
      return { rotulo: `1D em ${ATTRS[attr]} (cena)`, extra: { appliesEffects: [novoApplies(`1D em ${ATTRS[attr]} (cena)`, {
        fxType: "dice", fxTarget: attr, fxValue: "1",
      })] } };
    }
    case "bloqueio":
      return { rotulo: "+1 Bloqueio (cena)", extra: { appliesEffects: [novoApplies("+1 Bloqueio (cena)", {
        fxType: "bonus", fxTarget: "bloqueio", fxValue: "1",
      })] } };
    case "bonus": {
      const alvo = escolha?.bonusTarget || "attack";
      return { rotulo: `+1 ${BONUS_TARGETS[alvo]} (cena)`, extra: { appliesEffects: [novoApplies(`+1 ${BONUS_TARGETS[alvo]} (cena)`, {
        fxType: alvo === "deslocamento" ? "stat" : "bonus", fxTarget: alvo, fxValue: "1",
      })] } };
    }
    default: return null;
  }
}

/* ---- Os efeitos de algumas metamagias (na magia e no item encantado) ---- */

/** O efeito de uma metamagia de condição (Congelante: Lento; Ardente: dano contínuo de fogo). */
function efeitoDaCondicao(meta) {
  return novoApplies(`${meta.name}: ${meta.cond === "dano_continuo"
    ? rotuloDoContinuo(meta.tickType ?? "", meta.resist || "vigor")
    : (ROTULO_COND[meta.cond] ?? meta.cond)}`, {
    fxType: "condition", fxTarget: meta.cond,
    durationMode: meta.rounds ? "rounds" : "scene",
    durationRounds: String(meta.rounds ?? 1),
    resist: true, resistAttr: meta.resist || "vigor",
    tickAmount: meta.tickType ? "1" : "0", tickType: meta.tickType ?? "",
    // Dominadora: "enquanto sustentado por ação rápida".
    fxSustain: meta.sustenta ?? "none",
  });
}
/** A luz da Magia Luminosa em quem ela alcança. */
const efeitoLuminoso = (meta) => novoApplies(`${meta.name}: irradia luz (10m × Nível) até o fim da cena`, {
  fxType: "light", fxTarget: ANIM_LUZ_MAGICA, fxValue: "10*@nivel", durationMode: "scene", ...LUZ_MAGICA,
});
/** A aura de escuridão da Magia Umbral em quem ela alcança. */
const auraUmbral = (meta) => novoApplies(`${meta.name}: aura de escuridão (1m × Nível) até o fim da cena`, {
  fxType: "light", fxTarget: ANIM_ESCURIDAO, fxValue: "@nivel", durationMode: "scene", ...ESCURIDAO_MAGICA,
});
/** O intangível da Magia Etérea (com a resistência no alvo, ou sem ela). */
const efeitoEtereo = (attr, resiste) => novoApplies(resiste ? `Intangível (Magia Etérea — ${ATTRS[attr]} anula)` : "Intangível (Magia Etérea)", {
  fxType: "condition", fxTarget: "intangivel", durationMode: "scene",
  ...(resiste ? { resist: true, resistAttr: attr } : {}),
});
/** O lembrete da Magia Deformante (com a resistência no alvo, ou sem ela). */
const efeitoMarcador = (meta, resiste) => novoApplies(meta.marcador, {
  fxType: "bonus", fxTarget: "all", fxValue: "0", durationMode: "scene",
  ...(resiste ? { resist: true, resistAttr: meta.resist || "vigor" } : {}),
});
/** O Caído da Magia Geossísmica. */
const efeitoCaido = (meta) => novoApplies(`${meta.name}: Caído`, { fxType: "condition", fxTarget: "caido", durationMode: "scene" });

/* ---- A metamagia NO ITEM ENCANTADO (pedido de 23/12, 22:10) ---- */

/**
 * ONDE A METAMAGIA AGE numa magia que ENCANTA um item (a Encantar Objeto, de
 * sorcdiron): "na magia" — como em qualquer magia, em quem ela atinge — ou "no
 * item encantado" — o efeito vai DENTRO do encantamento (o que viaja, do
 * sistema de 23/12, 21:37) e as ações do item passam a aplicá-lo em quem
 * acertarem; o dano de uma metamagia de dano entra como o DANO DO
 * ENCANTAMENTO (sistema de 23/12, 23:33: `fxEnchantDamage`), que as ações do
 * item que causam dano passam a causar, com o tipo dela (a Flamejante: +2 de
 * Fogo na espada).
 */
export const DESTINOS = Object.freeze({
  magia: "Na magia (como sempre: em quem ela atinge)",
  item: "No item encantado (as ações dele aplicam em quem acertarem)",
});

/** A magia (os dados de um item) encanta um item do alvo — tem um efeito que encanta, numa ação dela? */
export function encantaItem(data) {
  return (data?.system?.actions ?? []).some((a) => !a?._interna
    && (a?.appliesEffects ?? []).some((e) => e?.fxEnchant && !e.fxViaEnchant));
}

/** Os BUFFS que viram um efeito em quem é atingido (e por isso viajam no item); a cura e a sobrevida, não. */
const BUFFS_QUE_VIAJAM = new Set(["rd", "dice", "bloqueio", "bonus", "regen"]);

/**
 * A metamagia pode ir no item encantado? As que dão dano (o tipo), tiram PM,
 * ou põem em quem é atingido uma condição, um efeito ou a luz/escuridão. As
 * que mudam a magia (forma, alcance, tempo, duração, cópias), movem, curam na
 * hora, drenam ou agem em você ficam na magia.
 */
export function vaiNoItem(meta) {
  if (!meta) return false;
  if (["damage", "condition", "luminosa", "umbral", "eterea", "marcador", "mpdrain", "geossismica"].includes(meta.kind)) return true;
  return meta.kind === "buff" && BUFFS_QUE_VIAJAM.has(meta.buff);
}

/**
 * Aplica a metamagia NO ITEM ENCANTADO: o efeito vai, como efeito que viaja,
 * na ação que encanta (o sistema o leva para dentro do encantamento e as
 * ações do item o aplicam em quem acertarem); o dano vai no DANO DO
 * ENCANTAMENTO do efeito que encanta (`fxEnchantDamage`, sistema de 23/12,
 * 23:33: o sistema o rola nas ações do item que causam dano, com o tipo).
 * Uma segunda metamagia de dano troca o tipo (como na magia: as de dano
 * trocam o tipo, não somam).
 * @returns {string|null|undefined} aviso; null = feito; undefined = não se aplica aqui (segue na magia)
 */
function aplicarNoItem(data, meta, circ, escolha = {}) {
  const encantadoras = data.system.actions.filter((a) => !a?._interna
    && (a?.appliesEffects ?? []).some((e) => e?.fxEnchant && !e.fxViaEnchant));
  if (!encantadoras.length || !vaiNoItem(meta)) return undefined;
  const viaja = (e) => Object.assign(e, { fxViaEnchant: true });
  const por = (...efs) => { for (const a of encantadoras) a.appliesEffects.push(...efs.map((e) => viaja(JSON.parse(JSON.stringify(e))))); };
  // As parcelas que uma metamagia de dano pôs nesta criação (a segunda troca o tipo delas).
  const daMetamagia = (data._parcelasNoItem ??= new Set());
  const porDano = (parcela, { trocaOTipo = false } = {}) => {
    for (const a of encantadoras) {
      for (const enc of a.appliesEffects.filter((e) => e?.fxEnchant && !e.fxViaEnchant)) {
        enc.fxEnchantDamage = Array.isArray(enc.fxEnchantDamage) ? enc.fxEnchantDamage : [];
        const ja = trocaOTipo ? enc.fxEnchantDamage.find((x) => daMetamagia.has(x) && (x.resource ?? "hp") === "hp" && x.type !== "final") : null;
        if (ja) { ja.type = parcela.type; continue; }
        const nova = { formula: String(parcela.formula), type: String(parcela.type ?? ""), resource: parcela.resource ?? "hp", scaling: false };
        enc.fxEnchantDamage.push(nova);
        if (trocaOTipo) daMetamagia.add(nova);
      }
    }
  };
  switch (meta.kind) {
    case "damage": porDano({ type: meta.dtype, formula: String(circ), resource: "hp" }, { trocaOTipo: true }); return null;
    case "mpdrain": porDano({ type: "", formula: String(circ >= 3 ? 6 : 4), resource: "mp" }); return null;
    case "condition": por(efeitoDaCondicao(meta)); return null;
    case "geossismica": por(efeitoCaido(meta)); porDano({ type: "final", formula: "1", resource: "hp" }); return null;
    case "luminosa": por(efeitoLuminoso(meta)); return null;
    case "umbral": por(auraUmbral(meta)); return null;
    case "eterea": por(efeitoEtereo(meta.resist || "vigor", true)); return null;
    case "marcador": por(efeitoMarcador(meta, true)); return null;
    case "buff": {
      const efs = efeitoDoBuff(meta, circ, escolha)?.extra?.appliesEffects ?? [];
      if (!efs.length) return undefined;
      por(...efs);
      return null;
    }
    default: return undefined;
  }
}

/** Rótulo dos efeitos-lembrete e da remoção da Magia Invisível. */
const ROTULO_INVISIVEL = "Indefeso (Magia Invisível)";

/**
 * Aplica UMA metamagia sobre os dados do item (mutação in-place).
 *
 * O que a metamagia acrescenta como efeito à parte (cura, proteção,
 * teleporte...) vira uma AÇÃO EM CADEIA da ação principal: ela dispara sozinha
 * depois que a principal se resolve, sem cobrar PM — a mana sai uma vez só, na
 * ação que o jogador usa. A Magia Invisível usa uma ATIVAÇÃO PRÉVIA: deixa os
 * alvos Indefesos antes da rolagem e, em cadeia, tira o efeito depois.
 *
 * @param {object} escolha  o que o jogador decidiu na criação: quem (alvo /
 *   voce), quando (always / hit / damage / crit), damageType, attr,
 *   bonusTarget, condicao
 * @returns {string|null} aviso quando a metamagia não se aplica a esta magia
 */
export function aplicarMetamagia(data, meta, circ, escolha = {}, { padrao = "alvo", hostil = false, emVolta = false, barreira = false } = {}) {
  const sys = data.system;
  const ofensivas = acoesOfensivas(data);
  const iniciais = acoesIniciais(data);
  // Magia só descritiva (sem ações): ganha a ação de conjurar, que cobra a
  // mana do círculo e dispara o que a metamagia acrescentar.
  const garantirInicial = () => {
    if (iniciais.length) return;
    // Sem rolagem contra ninguém, conjurar é a Conjuração contra 10 (Sessão 11).
    const conj = novaAcao(`Conjurar ${data.name} (Conjuração vs 10)`, {
      canRoll: false, ...CONJURACAO_CONTRA_10, targetMode: "none", includeSelf: false, costMp: String(circ),
    });
    sys.actions.push(conj);
    sys.costs = []; // a mana sai da ação; ligar a magia na ficha não cobra de novo
    iniciais.push(conj);
  };
  // Ação ofensiva para ancorar o efeito. Sem nenhuma, a metamagia ganha a
  // dela: se a magia já tem a ação que se usa (só em você, por exemplo), o
  // ataque dispara em cadeia ao conjurar, sem custo extra; se não tem nenhuma,
  // o ataque é a própria conjuração e cobra a mana.
  const ancora = () => {
    // A ação que só acende luz no chão (a Luz num ponto do cenário) não
    // atinge ninguém; e a âncora é a primeira que rola CONTRA O ALVO (a
    // defesa dele). Toda magia rola a Conjuração (contra 10, sem uma rolagem
    // dos alvos — Sessão 11), mas a que só passa da CD não dá defesa a quem
    // ela atinge: o dano, a condição e o dreno de uma metamagia nela ganham
    // o ataque deles (Conjuração contra a Esquiva), em cadeia — como antes,
    // quando a magia não rolava nada.
    const atinge = ofensivas.filter((a) => !(a.appliesEffects ?? []).some((e) => e.fxLightArea));
    const ancorada = atinge.find((a) => a.canRoll);
    if (ancorada) return ancorada;
    const rotulo = `Efeito de ${meta.name} (Conjuração vs Esquiva)`;
    const def = { canRoll: true, rollAttr: "conjuracao", targetMode: "target", includeSelf: false, defenseAttr: "esquiva" };
    let nova;
    if (iniciais.length) {
      nova = Object.assign(subAcao(rotulo, def), { _ancora: true });
      encadear(iniciais, nova, "always", "own");
    } else {
      nova = novaAcao(rotulo, { ...def, costMp: String(circ) });
      sys.costs = [];
      iniciais.push(nova);
    }
    sys.actions.push(nova);
    ofensivas.push(nova);
    return nova;
  };
  const { quem, quando, voluntario, recebe } = comoAplicar(meta, escolha, { padrao, hostil, barreira });
  // O ALIADO QUE ACEITA numa magia que ataca (a Esfera Ígnea com a Planar num
  // aliado): quem a magia atingiu são os inimigos — o aliado é escolhido na
  // hora, num clique (a cadeia variável do sistema), não os atingidos.
  const aliadoNoClique = voluntario && hostil;
  // A RESISTÊNCIA de um efeito à parte: a sub-ação rola a Conjuração (com o
  // bônus desta conjuração) contra o atributo de quem a magia atingiu, e só
  // pega em quem falhar.
  const resistencia = (attr) => {
    garantirInicial();
    const bonus = (iniciais.find(rola) ?? iniciais[0])?.rollBonus ?? "0";
    return { canRoll: true, rollAttr: "conjuracao", rollBonus: String(bonus), defenseAttr: attr, defenseAttr2: "" };
  };
  // A BARREIRA (Barreira Arcana; o livro: "Metamagias acrescentadas a esta
  // magia base que afetarem você também afetam seus aliados dentro da
  // barreira; as que afetariam alvos da magia afetam os inimigos dentro da
  // barreira"). Pedido de 29/12, 13:40: cada metamagia escolhe em quem —
  // nos INIMIGOS (em cadeia da barreira, como "no alvo"), nos ALIADOS, SÓ EM
  // VOCÊ, ou EM VOCÊ E NOS ALIADOS. As três últimas não vão em cadeia (o
  // sistema roda a cadeia de uma área a cada disparo dela, e cada disparo
  // repetiria a metamagia): vêm JUNTO com a barreira — barreiras.mjs as faz
  // nascer quando ela é conjurada. Uma ÁREA GÊMEA da barreira (o mesmo
  // círculo, preso ao mesmo token, a mesma duração) dispara a metamagia em
  // quem entra nela ou começa o turno lá dentro; o que pede clique (o
  // teleporte, a forma), o que só tira (a Restauradora) e o que dura e vai
  // só em você entram uma vez, ao conjurar, em quem está dentro.
  const barreiraDaMagia = recebe && recebe !== "alvo" ? sys.actions.find((a) => !deMetamagia(a) && ehAcaoDeBarreira(a)) ?? null : null;
  const juntoComABarreira = (rotulo, extra = {}) => {
    const marca = MARCAS_DA_BARREIRA[recebe];
    // A REGENERAÇÃO (a do sistema, que não acumula) é o que dura: em quem
    // entra, até o fim da cena — o mesmo efeito, de novo, renova.
    const x = { ...extra };
    if (vaiUmaVezNaBarreira(x, recebe, { transforma: !!x._transforma })) {
      const sub = subAcao(`${meta.name} ${marca}: ${rotulo} — ${QUANDO_NA_BARREIRA.umaVez}`, {
        targetMode: "target", includeSelf: recebe !== "aliados", ...x,
      });
      sys.actions.push(sub);
      return sub;
    }
    const aCadaVez = String(x.heal ?? "").trim() !== "";
    const sub = subAcao(`${meta.name} ${marca}: ${rotulo} — ${quandoNaBarreira(recebe, aCadaVez)}`, {
      ...x, ...camposDaGemea(barreiraDaMagia, recebe, aCadaVez),
    });
    sub._gemeaDaBarreira = true;
    sys.actions.push(sub);
    return sub;
  };
  // Efeito à parte, em cadeia: em você (sub-ação "em si") ou em quem a magia
  // atingiu. Magia sem alvos (só em você) e efeito "no alvo": vale para os
  // alvos marcados na hora de conjurar.
  const encadearEfeito = (rotulo, extra = {}) => {
    garantirInicial();
    if (barreiraDaMagia) return juntoComABarreira(rotulo, extra);
    const deAlvo = iniciais.filter((a) => !["self", "none"].includes(a.targetMode));
    const emVoce = quem === "voce";
    const sub = subAcao(`${meta.name}${emVoce ? " (você)" : ""}: ${rotulo}`, {
      targetMode: emVoce ? "self" : "target", includeSelf: emVoce, ...extra,
    });
    sys.actions.push(sub);
    if (emVoce) encadear(iniciais, sub, quando, "own");
    else if (deAlvo.length) encadear(deAlvo, sub, quando, aliadoNoClique ? "pick" : "hitOnly");
    else encadear(iniciais, sub, quando, "own");
    return sub;
  };
  const danosas = () => sys.actions.filter((a) => !deMetamagia(a) && causaDanoDeVida(a));

  // NO ITEM ENCANTADO (pedido de 23/12, 22:10): numa magia que encanta, a
  // metamagia vai dentro do encantamento — e não no alvo da magia.
  if (escolha?.destino === "item") {
    const r = aplicarNoItem(data, meta, circ, escolha);
    if (r !== undefined) return r;
  }

  switch (meta.kind) {
    case "damage": {
      // A base já causa dano? Troca só o TIPO — e o dano continua como era:
      // escalonado ("Fogo +1") ou fixo ("Energia 1, não escalonável"). Dano
      // final continua final (ignora a Proteção); só o elemento é outro.
      // O dano CONTÍNUO também é dano da magia: a Combustão, a Corrosão e a
      // Nuvem Tóxica, que só ferem por ele, passam a ferir com o tipo novo —
      // o mesmo 1 por turno, sem ganhar dano a mais. E o dano extra de vida
      // também conta (Queimar Magia com duas metamagias de dano: a segunda
      // troca o tipo do fogo da primeira, não soma outro).
      let alguma = false;
      for (const a of sys.actions) {
        if (deMetamagia(a)) continue;
        if (causaDanoDeVida(a)) {
          const antes = a.damageType;
          if (antes !== "final") {
            a.damageType = meta.dtype;
            // O dano contínuo do tipo da magia muda junto (Esfera Ígnea com
            // a Magia Eletrizante: o fogo que fica queimando vira raio).
            if (antes && antes !== meta.dtype) trocarContinuo(a, antes, meta.dtype);
          } else {
            a._elemento = meta.dtype; // o elemento do dano final (Dano Final de Fogo)
          }
          alguma = true;
        } else if (continuosDeDano(a).length) {
          for (const e of continuosDeDano(a)) if (e.tickType !== meta.dtype) trocarTipoDoContinuo(e, meta.dtype);
          alguma = true;
        }
        for (const ex of a.extraDamage ?? []) {
          if (ex.formula && (ex.resource ?? "hp") === "hp") { ex.type = meta.dtype; alguma = true; }
        }
      }
      // O RAIO EM VOLTA da base (o Relâmpago) é o dano da magia: o tipo
      // segue (Relâmpago com a Flamejante: o fogo se espalha). O da Magia
      // Corrente é o raio dela, e fica.
      if (alguma) for (const a of sys.actions) if (a._emVolta === "magia" && causaDanoDeVida(a)) a.damageType = meta.dtype;
      if (!alguma) {
        // Não causa: ganha dano +1/+2/+3 pelo círculo — o "+" é dano
        // escalonado (base = círculo, +1 a cada 2 acima da defesa).
        const a = ancora();
        if (String(a.damage ?? "").trim() !== "" && (a.damageResource ?? "hp") !== "hp") {
          // A ação já drena PM (Queimar Magia): o dano entra como parcela extra.
          a.extraDamage ??= [];
          a.extraDamage.push({ formula: String(circ), type: meta.dtype, resource: "hp", scaling: true });
        } else {
          a.damage = String(circ);
          a.damageType = meta.dtype;
          a.damageResource = "hp";
          a.scalingDamage = true;
        }
      }
      break;
    }
    case "condition": {
      const alvo1 = ancora();
      alvo1.appliesEffects ??= [];
      alvo1.appliesEffects.push(efeitoDaCondicao(meta));
      break;
    }
    case "luminosa": {
      // MAGIA LUMINOSA (lumo; sistema 0.2.0): os alvos irradiam luz (10m ×
      // Nível) até o fim da cena — a luz do token de cada um, que apaga
      // quando o efeito sai da ficha. Numa magia só em você, é você que
      // brilha; numa que só descreve, os alvos marcados ao conjurar. A ação
      // que já acende luz (a própria Luz) não ganha outra.
      garantirInicial();
      const temLuz = (a) => (a.appliesEffects ?? []).some((e) => e.fxType === "light" && !e.fxLightDark && !e.fxViaEnchant);
      const fx = () => efeitoLuminoso(meta);
      const semLuz = iniciais.filter((a) => a.targetMode !== "none" && !temLuz(a));
      if (semLuz.length) for (const a of semLuz) (a.appliesEffects ??= []).push(fx());
      else if (iniciais.some(temLuz)) return "a magia já acende luz: a Magia Luminosa não acrescenta outra (fica registrada).";
      else encadearEfeito("irradia luz (10m × Nível) até o fim da cena", { appliesEffects: [fx()] });
      break;
    }
    case "umbral": {
      // MAGIA UMBRAL (tenebrae; sistema de 07/12): escuridão de verdade. Na
      // ação de ÁREA, a fonte negativa no centro dela, do raio dela (num cone
      // ou numa linha, metade do alcance, no meio da forma), presa a um
      // efeito na ficha de quem conjurou; na de ALVO (ou em você), uma aura
      // de escuridão de 1m × Nível em quem a magia atinge. Até o fim da cena.
      garantirInicial();
      const temEscuro = (a) => (a.appliesEffects ?? []).some((e) => e.fxType === "light" && e.fxLightDark);
      const REGIOES = ["area", "aura", "cone", "line", "lineCustom"];
      const regioes = iniciais.filter((a) => REGIOES.includes(a.targetMode) && !temEscuro(a));
      const comAlvo = iniciais.filter((a) => ["target", "self"].includes(a.targetMode) && !temEscuro(a));
      for (const a of regioes) {
        const raio = ["cone", "line", "lineCustom"].includes(a.targetMode) ? `(${a.area || "@nivel"})/2` : String(a.area || "@nivel");
        (a.appliesEffects ??= []).push(novoApplies(`${meta.name}: escuridão na área da magia (até o fim da cena)`, {
          fxType: "light", fxTarget: ANIM_ESCURIDAO, fxValue: raio, durationMode: "scene", fxLightArea: true, ...ESCURIDAO_MAGICA,
        }));
      }
      const aura = () => auraUmbral(meta);
      for (const a of comAlvo) (a.appliesEffects ??= []).push(aura());
      if (!regioes.length && !comAlvo.length) {
        if (iniciais.some(temEscuro)) return "a magia já traz escuridão: a Magia Umbral não acrescenta outra (fica registrada).";
        encadearEfeito("aura de escuridão (1m × Nível) até o fim da cena", { appliesEffects: [aura()] });
      }
      break;
    }
    case "acelerada":
      // O tempo de conjuração (ou, à escolha, a ação de sustentar) é refeito
      // no fim (construirMagia), um passo por aplicação.
      if (escolha?.acelerada === "sustentacao") data._aceleradasSust = (data._aceleradasSust ?? 0) + 1;
      else data._aceleradas = (data._aceleradas ?? 0) + 1;
      break;
    case "duradoura":
      // A duração é refeita no fim (construirMagia), um degrau por aplicação.
      data._duradouras = (data._duradouras ?? 0) + 1;
      break;
    case "selfcond": {
      garantirInicial();
      // Na barreira: em quem se escolheu (o livro: em você e nos aliados lá dentro).
      if (barreira && recebe) {
        encadearEfeito(`fica ${ROTULO_COND[meta.cond] ?? meta.cond} até o fim da cena`, {
          appliesEffects: [novoApplies(meta.name, { fxType: "condition", fxTarget: meta.cond, durationMode: "scene" })],
        });
        break;
      }
      const sub = subAcao(`${meta.name} (você): fica ${ROTULO_COND[meta.cond] ?? meta.cond} até o fim da cena`, {
        targetMode: "self", includeSelf: true,
        appliesEffects: [novoApplies(meta.name, { fxType: "condition", fxTarget: meta.cond, durationMode: "scene" })],
      });
      sys.actions.push(sub);
      encadear(iniciais, sub, quando, "own");
      break;
    }
    case "area2x": {
      // O RAIO EM VOLTA DO ALVO (pedido de 29/12, 11:18): numa magia que o
      // tem (o Relâmpago; a Magia Corrente), a escolha escolha.ampliadaRaio —
      //   "emVolta" (padrão) — dobra a área EM VOLTA do alvo (2 casas; a
      //                        segunda, 3); o resto da magia fica como está;
      //   "alvos"            — a Ampliada de sempre (o alvo vira área...).
      // A área em volta é feita no fim (construirMagia), pelas vezes daqui.
      if (emVolta && escolha?.ampliadaRaio !== "alvos") {
        data._emVoltaVezes = (data._emVoltaVezes ?? 0) + 1;
        return `a área em volta do alvo cresce — o raio alcança ${data._emVoltaVezes + 1} casas em volta de quem foi atingido; o resto da magia fica como está`;
      }
      // Aplicada mais de uma vez (palavra repetida: majesto + majesto), soma
      // a área da base em vez de dobrar o já dobrado — a regra que o livro dá
      // para a Magia Múltipla: 2× na primeira, 3× na segunda.
      // Regra da mesa: numa ação EM VOCÊ ou de EMANAÇÃO, o jogador escolhe na
      // criação (escolha.ampliada):
      //   "area"  (padrão) — a emanação dobra a área; a ação em você fica;
      //   "toque"          — viram TOQUE: a ação em você vai para quem você
      //                      tocar (o teleporte leva quem você tocar; o
      //                      escudo vai no aliado), e a emanação sai de quem
      //                      você tocar — uma área do mesmo raio, posta nele:
      //                      a aura em outra pessoa.
      // O resto da magia segue o livro: área dobra; alvo vira Área.
      const toque = escolha?.ampliada === "toque";
      // LUZ (lumo — sistema 0.2.0): a luz acesa NO CHÃO dobra o raio (a área
      // que ela ilumina é a área desta ação; o lugar dela fica o mesmo). A luz
      // que um ALVO passa a emitir, à escolha (escolha.ampliadaLuz):
      //   "alvos" (padrão — o do livro para a magia de alvo): vira Área e
      //           todos dentro dela passam a emitir luz;
      //   "luz":  fica no alvo tocado e o raio da luz dobra.
      const dobraLuz = escolha?.ampliadaLuz === "luz";
      const sozinhas = acoesDisparadas(sys.actions);
      for (const a of sys.actions) {
        if (deMetamagia(a)) continue;
        const luzes = (a.appliesEffects ?? []).filter((e) => e.fxType === "light");
        const soLuzNoChao = luzes.some((e) => e.fxLightArea) && (a.appliesEffects ?? []).every((e) => e.fxType === "light")
          && !String(a.damage ?? "").trim() && !String(a.heal ?? "").trim() && !a.movement?.enabled;
        if (soLuzNoChao || (dobraLuz && a.targetMode === "target" && luzes.length)) {
          for (const e of luzes) ampliarLuz(e);
          a._rotuloLuz ??= a.label;
          a.label = `${a._rotuloLuz} — raio da luz ${luzes[0]._luzVezes > 1 ? `×${luzes[0]._luzVezes + 1}` : "dobrado"}`;
          continue;
        }
        // A área de verdade com luz (ou escuridão) no chão — a Escuridão: a
        // área dobra adiante e a fonte acompanha (o raio dela é o da área).
        for (const e of luzes.filter((x) => x.fxLightArea)) ampliarLuz(e);
        if (toque && a.targetMode === "self" && !sozinhas.has(a)) {
          a.targetMode = "target";
          a.includeSelf = false;
          a.isMelee = true;
          a.range = "";
          if (a.movement?.enabled && a.movement.who === "self") a.movement.who = "targets";
          a.label = `${a.label} — em quem você tocar`;
          continue;
        }
        if (toque && a.targetMode === "aura") {
          // Uma área posta em quem você tocar (ao alcance da mão, 1,5m).
          a.targetMode = "area";
          a.includeSelf = false;
          a.isMelee = false;
          a.range = "1.5";
          a._emanaDeOutro = true; // a Magia Focada não a tira de quem foi tocado
          a.label = `${a.label} — emanando de quem você tocar`;
          continue;
        }
        // A LINHA (a Rajada Cromática, 28/12): a área dela é o comprimento × a largura — o comprimento é o
        // alcance (a Dimensional o dobra), e a Ampliada dobra a LARGURA (2×; a segunda, 3×).
        if (a.targetMode === "line") {
          a._larguraBase ??= String(a.lineWidth || "1.5");
          a._ampliada = (a._ampliada ?? 0) + 1;
          a.lineWidth = String(Number(a._larguraBase) * (a._ampliada + 1));
          continue;
        }
        const regiao = ["area", "aura", "cone", "line", "lineCustom"].includes(a.targetMode);
        if (regiao && a.area && a.area !== "0") {
          a._areaBase ??= a.area;
          a._ampliada = (a._ampliada ?? 0) + 1;
          a.area = `${a._ampliada + 1}*(${a._areaBase})`;
        } else if (a.targetMode === "target") {
          // Magia de alvo vira Área (1m x Círculo x Nível); uma segunda
          // Ampliada dobra essa área.
          a.targetMode = "area";
          a._areaBase = `${circ}*@nivel`;
          a._ampliada = 0;
          a.area = a._areaBase;
          // O TOQUE vira uma área posta AO ALCANCE DA MÃO (1,5m): o alcance
          // continua o do toque — só a Dimensional a leva longe.
          if (a.isMelee) { a.isMelee = false; a.range = "1.5"; }
        }
      }
      break;
    }
    case "range2x": {
      // Regra da mesa (no lugar do "emanação, aura ou conjurador não são
      // afetadas" do livro). O que tem alcance dobra — o alcance e as
      // distâncias de teleporte, empurrão e telecinese —, e o TOQUE passa a
      // ter alcance de 3m x Círculo x Nível. Numa ação no PRÓPRIO
      // CONJURADOR ou de EMANAÇÃO, o jogador escolhe na criação
      // (escolha.dimensional):
      //   "voce" (padrão) — continua em você / em volta de você, e o que
      //                    dobra é a distância dela (o teleporte vai o dobro);
      //   "alvo"          — vira alvo a 3m x Círculo x Nível (o teleporte
      //                    leva o alvo, na distância normal) e a emanação sai
      //                    do alvo (uma área do mesmo raio posta nele).
      // Aplicada duas vezes, triplica.
      data._dimensional = (data._dimensional ?? 0) + 1;
      const vira = escolha?.dimensional === "alvo";
      const alcance = `${3 * circ}*@nivel`;
      const sozinhas = acoesDisparadas(sys.actions);
      for (const a of sys.actions) {
        if (deMetamagia(a)) continue; // efeitos das metamagias: só as distâncias (distanciaDaMagia)
        a._rotuloDim ??= { base: a.label, alvo: "", dist: false };
        let distancia = true;
        if (a.targetMode === "self" || a.targetMode === "aura") {
          // O que a magia dispara em você sozinha (o transe do Revelar
          // Passado) continua em você.
          if (vira && !(a.targetMode === "self" && sozinhas.has(a))) {
            if (a.targetMode === "self") {
              a.targetMode = "target";
              a.isMelee = false;
              if (a.movement?.enabled && a.movement.who === "self") a.movement.who = "targets";
              a._rotuloDim.alvo = "no alvo";
            } else {
              a.targetMode = "area";
              a._rotuloDim.alvo = "emanando do alvo";
              a._emanaDeOutro = true; // a Magia Focada não a tira do alvo
            }
            a.includeSelf = false;
            a.range = a._alcanceBase = alcance;
            a._dimensional = 0;
            distancia = false; // o que aumentou foi o alcance até o alvo
          }
        } else if (a.isMelee) {
          // Toque passa a ter alcance de 3m x Círculo x Nível.
          a.isMelee = false;
          a._alcanceBase = alcance;
          a._dimensional = 0;
          a.range = a._alcanceBase;
          distancia = false;
        } else if (["area", "cone", "line", "lineCustom"].includes(a.targetMode) && String(a.range ?? "").trim() === "1.5") {
          // A área posta AO ALCANCE DA MÃO também é toque (a Luz num ponto do
          // cenário, o toque que a Ampliada fez área): passa a ir a 3m x
          // Círculo x Nível.
          a._alcanceBase = alcance;
          a._dimensional = 0;
          a.range = alcance;
          a._rotuloDim.alvo = "à distância";
          distancia = false;
        } else if (a.range && a.range !== "0") {
          a._alcanceBase ??= a.range;
          a._dimensional = (a._dimensional ?? 0) + 1;
          a.range = `${a._dimensional + 1}*(${a._alcanceBase})`;
        }
        if (distancia && a.movement?.enabled && a.movement.kind !== "outOfArea"
            && String(a.movement.distance ?? "").trim() && a.movement.distance !== "0") {
          dobrarDistancia(a.movement);
          a._rotuloDim.dist = true;
        }
        // EMPURRAR PARA FORA (sistema de 20/12): a distância do empurrão é a
        // da borda da área, contada do centro — dobrar é levar o alvo até o
        // dobro dela (o Empurrão Cinético de 5m joga até 10m de você). A
        // conta fica para o fim, com a área que a Ampliada ou a Vórtica
        // derem a ela.
        if (distancia && ["area", "aura", "cone", "line", "lineCustom"].includes(a.targetMode)) {
          for (const e of a.appliesEffects ?? []) {
            if (e?.fxType !== "pushOut") continue;
            e._dimEmpurra = (e._dimEmpurra ?? 0) + 1;
            a._rotuloDim.empurra = e._dimEmpurra + 1;
          }
          // O mesmo no movimento "para fora da área" (o caminho normal desde
          // o sistema de 20/12, build _11): a distância dele é a folga.
          if (a.movement?.enabled && a.movement.kind === "outOfArea") {
            a.movement._dimEmpurra = (a.movement._dimEmpurra ?? 0) + 1;
            a._rotuloDim.empurra = a.movement._dimEmpurra + 1;
          }
        }
        // O rótulo diz o que a Dimensional fez: o alvo e o alcance, a distância.
        const partes = [];
        if (a._rotuloDim.alvo) partes.push(`${a._rotuloDim.alvo}, alcance ${metrosLegiveis(a.range)}`);
        if (a._rotuloDim.dist) partes.push(`${VERBO_MOVIMENTO[a.movement.kind] ?? "move"} até ${metrosLegiveis(a.movement.distance)}`);
        if (a._rotuloDim.empurra) partes.push(`empurra para fora até ${a._rotuloDim.empurra === 2 ? "o dobro" : a._rotuloDim.empurra === 3 ? "o triplo" : `${a._rotuloDim.empurra}×`} da distância da borda`);
        a.label = partes.length ? `${a._rotuloDim.base} — ${partes.join("; ")}` : a._rotuloDim.base;
      }
      break;
    }
    case "aura":
      for (const a of ofensivas) {
        a.targetMode = "aura"; a.range = ""; a.area = `${circ}*@nivel`;
      }
      break;
    case "focada": {
      // MAGIA FOCADA (energio — regra da mesa): a área ou a emanação da magia
      // — a dela, a da Ampliada ou a da Vórtica, que vêm antes — vira CONE ou
      // LINHA saindo de você (escolha.forma). Como no sistema, o comprimento
      // da forma é o ALCANCE da ação, que é o que a Rajada Cromática do livro
      // faz ("uma linha reta entre você e o espaço alvo dentro do alcance");
      // a emanação, que não tem alcance, vai até o raio dela — com a
      // Dimensional, o dobro. Cone de 45° e linha de 1,5m (os padrões do
      // sistema); quem lança fica de fora (o sistema não põe o conjurador na
      // própria forma). Numa magia de alvo ou pessoal, nada muda.
      const linha = escolha?.forma === "linha";
      const persistentes = [];
      let mudou = 0;
      for (const a of sys.actions) {
        if (deMetamagia(a) || !["area", "aura"].includes(a.targetMode)) continue;
        // A emanação que a Ampliada (toque) ou a Dimensional (alvo) puseram em
        // outra pessoa continua saindo dela.
        if (a._emanaDeOutro) continue;
        // A área que fica no mapa: o sistema só confere CÍRCULO no começo do
        // turno de quem está nela — um cone ou uma linha persistentes
        // pegariam um círculo do tamanho do comprimento. Continua em círculo.
        if (a.persistArea) { persistentes.push(a); continue; }
        const alcance = String(a.range ?? "").trim();
        const temAlcance = a.targetMode === "area" && !a.isMelee && alcance !== "" && alcance !== "0";
        const comprimento = temAlcance ? alcance : vezesFormula(String(a.area || "1").trim() || "1", (data._dimensional ?? 0) + 1);
        a.targetMode = linha ? "line" : "cone";
        a.range = comprimento;
        a.isMelee = false;
        a.includeSelf = false;
        if (linha) a.lineWidth = String(a.lineWidth || "1.5");
        else a.coneAngle = String(a.coneAngle || "45");
        a.label = `${a.label} — em ${linha ? "linha" : "cone"} de ${metrosLegiveis(comprimento)}`;
        mudou++;
      }
      if (persistentes.length) {
        return `${meta.name}: ${persistentes.map((a) => a.label).join("; ")} fica no mapa (área persistente) e continua em círculo — o sistema só confere círculo no começo do turno de quem está nela.`;
      }
      if (!mudou) return `${meta.name}: a magia não é de área nem de emanação — não muda nada (registrada na receita).`;
      break;
    }
    case "mpdrain": {
      const alvo1 = ancora();
      alvo1.extraDamage ??= [];
      alvo1.extraDamage.push({ formula: String(circ >= 3 ? 6 : 4), type: "",
                               resource: "mp", scaling: false });
      break;
    }
    case "buff": {
      const ef = efeitoDoBuff(meta, circ, escolha);
      if (ef) encadearEfeito(ef.rotulo, ef.extra);
      break;
    }
    case "planar": {
      // No alvo, ele resiste: Vigor oposto à Conjuração — quem vencer fica
      // onde está. Num aliado que aceita, ou em você, sem rolagem.
      const dist = distanciaDaMagia(data, "@mente");
      const resiste = quem !== "voce" && !voluntario;
      // Na barreira: você, cada aliado lá dentro, ou os dois.
      const naBarreira = recebe && recebe !== "alvo";
      const quemVai = naBarreira ? (recebe === "soVoce" ? "você" : recebe === "aliados" ? "cada aliado" : "você e cada aliado")
        : quem === "voce" ? "você" : voluntario ? (aliadoNoClique ? "um aliado que aceite (clique nele)" : "o aliado") : "o alvo";
      const soEmVoce = naBarreira ? recebe === "soVoce" : quem === "voce";
      encadearEfeito(`${resiste ? "Conjuração vs Vigor — " : ""}teleporta ${quemVai} até ${metrosLegiveis(dist)} (terra firme)${resiste ? ", Vigor anula" : ""}`, {
        movement: { enabled: true, kind: "teleport", who: soEmVoce ? "self" : "targets",
                    distance: dist, lateralSide: "right", ignoreWalls: true, snap: true },
        ...(resiste ? resistencia(meta.resist || "vigor") : {}),
      });
      break;
    }
    case "eterea": {
      // No alvo, Vigor oposto à Conjuração, e Vigor anula (a cada turno ele
      // tenta sair do Véu). Num aliado que aceita, ou em você, sem rolagem.
      const resiste = quem !== "voce" && !voluntario;
      const attr = meta.resist || "vigor";
      encadearEfeito(resiste ? `Conjuração vs ${ATTRS[attr]} — fica intangível até o fim da cena (${ATTRS[attr]} anula)`
        : aliadoNoClique ? "um aliado que aceite fica intangível até o fim da cena (clique nele)"
          : "fica intangível até o fim da cena", {
        appliesEffects: [efeitoEtereo(attr, resiste)],
        ...(resiste ? resistencia(attr) : {}),
      });
      break;
    }
    case "restauradora": {
      const cond = CONDICOES_NEGATIVAS[escolha?.condicao] ? escolha.condicao : "dano_continuo";
      encadearEfeito(`neutraliza ${CONDICOES_NEGATIVAS[cond]}`, {
        removesEffects: [regraDeAnular({ mode: "condition", value: cond, count: "1" })],
      });
      break;
    }
    case "marcador": {
      // Lembrete na aba de efeitos (a forma ou o traço novo é com a mesa),
      // com a duração da cena. No alvo, Vigor oposto à Conjuração anula —
      // fica na ação principal, que é quem rola.
      if (quem === "voce") {
        encadearEfeito("efeito até o fim da cena", { appliesEffects: [efeitoMarcador(meta, false)] });
      } else {
        const alvo1 = ancora();
        alvo1.appliesEffects ??= [];
        alvo1.appliesEffects.push(efeitoMarcador(meta, true));
      }
      break;
    }
    case "metamorfica": {
      // A TRANSFORMAÇÃO do sistema (29/11): a forma é uma das fichas do
      // cardápio da sub-ação (marcadas na oficina, ou arrastadas depois para
      // a ação, na ficha do item). No alvo, "Vigor oposto à Conjuração": a
      // sub-ação rola a Conjuração (com o bônus desta conjuração) contra o
      // Vigor de quem a magia atingiu, e transforma quem falhar. Em você, sem
      // rolagem. Dura a cena (até desfazer: apagar o efeito "Transformado em…"
      // na ficha da forma); como na Transmutar Criatura, a forma leva os PV.
      const tf = { transforms: [], transformRounds: "0", transformKeepHp: true, transformDurationMode: "scene", _transforma: true };
      if (quem === "voce") {
        const quemMuda = recebe === "aliados" ? "cada aliado assume" : recebe === "voce" ? "você e cada aliado assumem" : "você assume";
        encadearEfeito(`${quemMuda} a forma de uma criatura de Desafio até 2× Nível até o fim da cena — ${ARRASTE_FORMAS}`, tf);
      } else {
        encadearEfeito(`Conjuração vs Vigor — o alvo assume a forma de uma criatura de Desafio até 2× Nível até o fim da cena (soma a diferença de Desafio ao Vigor) — ${ARRASTE_FORMAS}`, {
          ...tf, ...resistencia("vigor"),
        });
      }
      break;
    }
    case "material": {
      // "Cria um objeto médio ou menor, caso sua rolagem de Conjuração supere
      // 10 + maior Dureza dentre os materiais do objeto, que é lançado junto à
      // magia. Se for uma arma, causará dano escalonado usando o resultado de
      // Conjuração como rolagem de ataque e a magia se tornará Bloqueável e
      // Esquivável." CONJURAR EQUIPAMENTOS (sistema de 07/12): depois da
      // magia, a Conjuração contra 10 + Dureza; dando certo, em cadeia, o
      // objeto surge no chão, onde você escolher, ao alcance da magia.
      // Pedido de 07/12: o TIPO do dano fica o da magia (espadas de fogo: Fogo);
      // o dano BASE passa a ser o do objeto — a arma escolhida na oficina
      // (o primeiro equipamento marcado), ou à escolha na hora de usar.
      garantirInicial();
      const obj = (data._equipamentos ?? [])[0] ?? null;
      const arma = !!obj && String(obj.dano ?? "").trim() !== "";
      const teste = subAcao(`${meta.name}: o objeto (Conjuração vs 10 + Dureza do material — dando certo, ele é lançado junto à magia)`, {
        targetMode: "self", includeSelf: true, vsDifficulty: true, fixedDifficulty: "10", rollAttr: "conjuracao",
      });
      const surge = subAcao(`${meta.name}: o objeto surge onde a magia chegou (até o fim da cena) — arraste o equipamento para esta ação`, {
        targetMode: "none", itemSummonCount: "1",
        itemSummons: [marcadorDeEquipamento("Objeto médio ou menor", { where: "ground", durationMode: "scene" })],
      });
      teste._semVisual = true;
      surge._semVisual = true;
      // O alcance (o sistema mede onde o objeto pode cair pelo alcance da
      // ação que o conjura) sai no fim, com o alcance final da magia.
      surge._material = true;
      sys.actions.push(teste, surge);
      encadear(iniciais, teste, "always", "own");
      encadear([teste], surge, "hit", "own");
      // Objeto que não é arma: a magia fica como era (só o objeto vem junto).
      if (obj && !arma) break;
      let mudou = 0;
      for (const a of danosas()) {
        // Dano final não escala nem se defende (Explodir).
        if (a.damageType === "final") continue;
        if (!a.canRoll) {
          // Indefensável antes (o Míssil Mágico, que só rolava a CD 10 de
          // conjurar): agora rola contra a defesa — oposta, no lugar da CD.
          a.canRoll = true;
          a.vsDifficulty = false;
          a.rollAttr = "conjuracao";
          a.label = String(a.label).replace(/\s*\(acerta automaticamente\)/, " (Conjuração vs Esquiva ou Bloqueio)");
        }
        if (a.canRoll) { a.defenseAttr = "esquiva"; a.defenseAttr2 = "bloqueio"; }
        a.scalingDamage = true;
        if (arma) a.damage = String(obj.dano);
        a._materialDano = arma ? { nome: obj.name, dano: String(obj.dano) } : { escolha: true };
        mudou++;
      }
      if (!mudou && danosas().length) return `${meta.name}: o dano final da magia não muda (só o objeto vem junto).`;
      break;
    }
    case "objeto": {
      // Magia Alquímica e Magia Modeladora (sangon): "quando sua magia tem
      // como alvo um objeto ou mais", a Conjuração contra 10 + Dureza do
      // material (some a Dureza na caixa da rolagem). Uma ação à parte, na
      // mesma conjuração: use quando o alvo for um objeto. O que muda (o
      // Material; o Formato e o peso) fica com a mesa, pelo resultado.
      sys.actions.push(Object.assign(novaAcao(`${meta.name}: ${meta.muda} do objeto-alvo (Conjuração vs 10 + Dureza do material; ${meta.escala}) — use quando o alvo for um objeto`, {
        canRoll: false, vsDifficulty: true, fixedDifficulty: "10", rollAttr: "conjuracao",
        targetMode: "none", includeSelf: false, costMp: "0",
      }), { _interna: true }));
      break;
    }
    case "eolica": {
      // MAGIA EÓLICA (devena; pedido de 14/12): a corrente de ar empurra ou
      // puxa (escolha.sentido) os alvos Nível × Círculo metros — para longe de
      // quem conjura ou para perto, como o sistema move. Vale nas ações que
      // atingem alvos (alvo, área, emanação, linha, cone) — a forma que só
      // fica no mapa não atinge ninguém. A ação que já move o alvo de outro
      // jeito (o teleporte, a telecinese) ganha a corrente em cadeia, em quem
      // foi atingido; a que empurra (a Controlar o Ar) passa a ir na distância
      // e no sentido da Eólica.
      const kind = escolha?.sentido === "puxar" ? "pull" : "push";
      const dist = `@nivel*${circ}`;
      const mover = () => ({ enabled: true, kind, who: "targets", distance: dist, lateralSide: "right", ignoreWalls: false, snap: true });
      const atinge = sys.actions.filter((a) => !deMetamagia(a)
        && ["target", "area", "aura", "line", "cone", "lineCustom"].includes(a.targetMode)
        && (rola(a) || causaDanoDeVida(a) || curaDeVida(a) || (a.appliesEffects ?? []).length));
      if (!atinge.length) return `${meta.name}: a magia não atinge alvos nem uma área — não se aplica (fica registrada).`;
      const verbo = kind === "pull" ? "puxa" : "empurra";
      for (const a of atinge) {
        const mv = a.movement;
        if (!mv?.enabled || ["push", "pull", "lateral"].includes(mv.kind)) { a.movement = mover(); continue; }
        const sub = subAcao(`${meta.name}: ${verbo} quem foi atingido ${metrosLegiveis(dist)}`, {
          targetMode: "target", movement: mover(),
        });
        sys.actions.push(sub);
        encadear([a], sub, "hit", "hitOnly");
      }
      break;
    }
    case "corrente": {
      // MAGIA CORRENTE (fulgur; pedido de 29/12, 11:19 — "funciona parecido,
      // é meio que uma área ao redor"): "Causa 1 ponto de dano bruto de raio
      // a todas as criaturas adjacentes ao alvo" — o RAIO EM VOLTA DO ALVO
      // (raioEmVolta), em cadeia de quem atinge, quando a magia acerta (ou o
      // que se escolher em "Quando dispara"), em volta de quem foi atingido,
      // sozinho. As cópias da Múltipla e da Replicante ganham o seu, em volta
      // do alvo delas.
      garantirInicial();
      // O RELÂMPAGO JÁ ATINGE EM VOLTA DO ALVO: o raio da Corrente vai junto,
      // na mesma área (+1 de dano bruto de raio em cada um) — não outra.
      const jaEmVolta = sys.actions.filter((a) => a._emVolta === "magia");
      if (jaEmVolta.length) {
        for (const a of jaEmVolta) (a.extraDamage ??= []).push({ formula: "1", type: "raio", resource: "hp", scaling: false });
        return `${meta.name}: o raio desta magia já atinge quem está em volta do alvo — cada um sofre +1 de dano bruto de raio, na mesma área`;
      }
      const atingem = iniciais.filter((a) => ALCANCA_OUTROS.includes(a.targetMode));
      if (!atingem.length) return `${meta.name}: a magia não atinge ninguém além de você — não há em volta de quem o raio se espalhar (fica registrada).`;
      const emVolta = raioEmVolta(meta.name, { dano: "1", tipo: "raio" });
      emVolta._emVolta = "metamagia";
      sys.actions.push(emVolta);
      encadear(atingem, emVolta, quando, alvosDoEmVolta(quando));
      break;
    }
    case "geossismica": {
      // MAGIA GEOSSÍSMICA (devena; pedido de 14/12): o tremor derruba os
      // alvos — Caído, a condição do sistema (sai quando a criatura se
      // levanta) — e causa 1 de dano FINAL de Concussão (ignora a Proteção) a
      // cada um. Vai na ação que ataca; sem nenhuma, a metamagia ganha a dela
      // (Conjuração contra a Esquiva), como as de condição.
      const alvo1 = ancora();
      alvo1.appliesEffects ??= [];
      alvo1.appliesEffects.push(efeitoCaido(meta));
      alvo1.extraDamage ??= [];
      alvo1.extraDamage.push({ formula: "1", type: "final", resource: "hp", scaling: false });
      break;
    }
    case "telecinetica": {
      const alvo1 = ancora();
      alvo1.appliesEffects ??= [];
      alvo1.appliesEffects.push(novoApplies(`${meta.name}: ${ROTULO_COND[meta.cond] ?? meta.cond}`, {
        fxType: "condition", fxTarget: meta.cond, durationMode: "scene",
        resist: true, resistAttr: meta.resist || "forca",
      }));
      // Nas rodadas seguintes, com a sua ação: não dispara sozinha.
      const dist = distanciaDaMagia(data, "5");
      sys.actions.push(Object.assign(novaAcao(`${meta.name}: mover um alvo até ${metrosLegiveis(dist)} (sua ação)`, {
        canRoll: false, targetMode: "target", includeSelf: false, costMp: "0",
        movement: { enabled: true, kind: "place", who: "targets", distance: dist,
                    lateralSide: "right", ignoreWalls: false, snap: true },
      }), { _interna: true }));
      break;
    }
    case "invisivel": {
      // "Os alvos são considerados indefesos para se defender desta magia":
      // antes da rolagem (ativação prévia, sem rolagem nem CD) eles ficam
      // Indefesos — −3 na Esquiva e sem Bloqueio —, a ação rola, e depois, em
      // cadeia, o efeito é removido pelo nome. Dura 1 rodada por segurança, se
      // a conjuração for cancelada no meio.
      const atacam = sys.actions.filter((a) => !deMetamagia(a) && a.canRoll
        && !["self", "none"].includes(a.targetMode) && (Number(a.costMp || 0) > 0 || a._ancora));
      if (!atacam.length) return `${meta.name}: a magia não rola contra a defesa de um alvo — registrada na receita.`;
      const antes = subAcao(`${meta.name}: alvos indefesos contra esta magia (antes da rolagem)`, {
        targetMode: "target",
        appliesEffects: [novoApplies(ROTULO_INVISIVEL, {
          fxType: "condition", fxTarget: "indefeso", durationMode: "rounds", durationRounds: "1",
        })],
      });
      const depois = subAcao(`${meta.name}: fim do efeito (depois da rolagem)`, {
        targetMode: "target",
        removesEffects: [{ mode: "label", value: ROTULO_INVISIVEL, count: "", enabled: true }],
      });
      antes._semVisual = true;
      depois._semVisual = true;
      sys.actions.push(antes, depois);
      antesDe(atacam, antes);
      encadear(atacam, depois, "always", "same");
      break;
    }
    case "vampirica": {
      const lista = danosas();
      if (!lista.length) return `${meta.name}: a magia não causa dano — não se aplica.`;
      for (const a of lista) a.drain = { enabled: true, resource: "hp", from: "scaling", ratio: "1" };
      break;
    }
    case "potencializada": {
      const lista = danosas();
      if (!lista.length) return `${meta.name}: a magia não causa dano — não se aplica.`;
      for (const a of lista) {
        const base = String(a.damage).trim();
        a.damage = /^\d+$/.test(base) ? String(2 * Number(base)) : `2*(${base})`;
        const sub = subAcao(`${meta.name} (você): sofre ${formulaCurta(base)} de dano final`, {
          targetMode: "self", includeSelf: true,
          damage: base, damageType: "final", damageResource: "hp", scalingDamage: false,
        });
        sys.actions.push(sub);
        // "Ao conjurá-la": vem de toda conjuração, acerte ou não (e passe ou
        // não da CD de conjurar).
        encadear([a], sub, "always", "own", { sempre: true });
      }
      break;
    }
    case "multipla":
    case "replicante": {
      // Uma CÓPIA da ação que se usa, disparada em cadeia logo depois dela,
      // sem cobrar PM e rolando por si:
      //   Múltipla ("atinge o dobro de alvos", magias de alvo) — o alvo é
      //     escolhido na hora: o jogo espera o clique no próximo alvo (pode
      //     ser o mesmo); aplicada duas vezes, o triplo.
      //   Replicante ("tudo o que sua magia cria é duplicado") — numa magia
      //     de ALVO o efeito sai de novo no MESMO alvo, sozinho (dois
      //     Mísseis Mágicos, duas Esferas Ígneas, cada uma com a sua
      //     rolagem); numa de ÁREA, uma 2ª área reposicionada na hora ("não
      //     pode ocupar o mesmo espaço que a primeira").
      // O que a ação faz nos alvos dela (cadeias nos atingidos, ativações
      // prévias) ganha uma versão para a cópia; o que vale uma vez por
      // conjuração (em você) fica só na primeira — a cadeia do sistema não
      // roda a mesma ação duas vezes. A cópia tem a mesma animação da
      // original (acertado depois das animações, em construirMagia).
      const deArea = (a) => ["area", "line", "cone", "lineCustom"].includes(a.targetMode);
      const multipla = meta.kind === "multipla";
      // Replicante numa magia que invoca: "tudo o que sua magia cria ou
      // invoca é duplicado" — a mesma conjuração põe o dobro de criaturas no
      // mapa (cada uma onde você escolher).
      // A Múltipla numa magia que invoca: o dobro de criaturas (aplicada
      // duas vezes, o triplo) — o número geral do cardápio cresce.
      // Replicante numa magia que conjura equipamentos (a Criar): o dobro de
      // objetos — a ação que os faz surgir é disparada em cadeia, por isso
      // todas as ações, não só as iniciais.
      const criaturas = multipla ? multiplicarInvocacoes(iniciais) : dobrarInvocacoes(iniciais);
      const objetos = !multipla && dobrarEquipamentos(sys.actions);
      const invocou = criaturas || objetos;
      if (multipla && invocou && !iniciais.some((a) => a.targetMode === "target")) break;
      const servem = multipla
        ? iniciais.filter((a) => a.targetMode === "target")
        : [...iniciais.filter((a) => a.targetMode === "target" || deArea(a)),
           ...sys.actions.filter((a) => a._copiaMultipla)]; // cada alvo da Múltipla também em dobro
      if (!servem.length) {
        if (invocou) break;
        return multipla
          ? `${meta.name}: a magia não é de alvo — não se aplica (registrada na receita).`
          : `${meta.name}: a magia não é de alvo nem de área — o que ela cria ou invoca fica duplicado pela mesa (registrada na receita).`;
      }
      for (const a of servem) {
        const mesmoAlvo = !multipla && a.targetMode === "target";
        let qual;
        if (multipla) {
          a._copias = (a._copias ?? 0) + 1;
          qual = `${a._copias + 1}º alvo`;
        } else {
          qual = mesmoAlvo ? "2º efeito, no mesmo alvo" : "2ª área";
        }
        const copia = copiarAcao(a);
        copia.label = `↳ ${meta.name}: ${a.label.replace(/^↳\s*/, "")} — ${qual}`;
        if (multipla) copia._copiaMultipla = true;
        else copia._copiaReplicante = true;
        sys.actions.push(copia);
        for (const sub of a._antes ?? []) {
          const s2 = copiarAcao(sub);
          s2.label = `${sub.label} (${qual})`;
          sys.actions.push(s2);
          (copia._antes ??= []).push(s2);
        }
        for (const elo of a._cadeia ?? []) {
          // O RAIO EM VOLTA (nos atingidos) ganha, como o resto, uma versão da
          // cópia: em volta do alvo dela.
          if (elo.targets === "own" || elo.targets === "pick") continue; // por conjuração / outras cópias
          const s2 = copiarAcao(elo.alvo);
          s2.label = `${elo.alvo.label} (${qual})`;
          sys.actions.push(s2);
          (copia._cadeia ??= []).push({ alvo: s2, when: elo.when, targets: elo.targets });
        }
        if (mesmoAlvo) {
          // No mesmo alvo, antes de qualquer cópia que peça um alvo novo.
          (a._cadeia ??= []);
          const k = a._cadeia.findIndex((e) => e.targets === "pick");
          a._cadeia.splice(k < 0 ? a._cadeia.length : k, 0, { alvo: copia, when: "always", targets: "same" });
        } else {
          encadear([a], copia, "always", "pick");
        }
      }
      break;
    }
    default:
      break; // "other": registrada na receita
  }
  return null;
}

const VERBO_MOVIMENTO = { teleport: "teleporte", push: "empurra", pull: "puxa", lateral: "desloca", place: "move" };

/** A magia tem ações em você ou de emanação (onde a Dimensional pede a escolha)? */
export function temAcaoPessoal(base, outra = null) {
  return (base?.system?.actions ?? []).some((a) => a.targetMode === "self" || a.targetMode === "aura")
    || outra?.kind === "aura";
}

/** Magia Eólica: para onde a corrente de ar leva os alvos. */
export const SENTIDO_EOLICA = { empurrar: "Empurra (para longe de você)", puxar: "Puxa (para perto de você)" };

/** Opções da Magia Focada. */
export const FORMAS_FOCADA = {
  cone: "Cone — 45°, saindo de você",
  linha: "Linha — 1,5m de largura, saindo de você",
};

/** Opções da Ampliada nas ações em você / de emanação. */
/**
 * A luz mágica (sistema 0.2.0): a da Luz e da Magia Luminosa — um pulso
 * suave, branco-dourado. Os extras vão como estão no efeito aplicado.
 */
export const ANIM_LUZ_MAGICA = "pulse";
export const LUZ_MAGICA = { fxLightDim: "", fxLightColor: "#fff3c4", fxLightAlpha: "0.35", fxLightSpeed: "2", fxLightIntensity: "2",
  fxLightDark: false, fxLightPriority: "0" };

/**
 * A ESCURIDÃO mágica (sistema de 07/12): a fonte ao contrário — apaga a luz
 * e a visão de quem está dentro. Prioridade 0: no empate com a luz, ganha a
 * escuridão (a luz comum não a vence). A mesma da magia Escuridão do
 * compêndio (data_magias_2.py: ESCURIDAO_MAGICA).
 */
export const ANIM_ESCURIDAO = "magicalGloom";
export const ESCURIDAO_MAGICA = { fxLightDim: "", fxLightColor: "", fxLightAlpha: "0.5", fxLightSpeed: "2", fxLightIntensity: "5",
  fxLightDark: true, fxLightPriority: "0" };

/** Dobra (ou triplica, na segunda vez...) o raio de uma luz aplicada — e o rótulo dela. */
export function ampliarLuz(e) {
  e._luzBase ??= e.fxValue;
  e._luzDimBase ??= e.fxLightDim ?? "";
  e._rotuloBase ??= e.label ?? "";
  e._luzVezes = (e._luzVezes ?? 0) + 1;
  const k = e._luzVezes + 1;
  e.fxValue = `${k}*(${e._luzBase})`;
  if (String(e._luzDimBase).trim()) e.fxLightDim = `${k}*(${e._luzDimBase})`;
  e.label = String(e._rotuloBase).replace(/(\d+(?:[.,]\d+)?)m × Nível/, (m, n) => `${Number(String(n).replace(",", ".")) * k}m × Nível`);
}

/** A magia tem luz que um ALVO passa a emitir (onde a Ampliada pergunta)? */
export function temLuzEmAlvo(base) {
  return (base?.system?.actions ?? []).some((a) => a.targetMode === "target"
    && (a.appliesEffects ?? []).some((e) => e.fxType === "light" && !e.fxLightArea));
}

/** Opções da Ampliada na luz que um alvo emite. */
export const AMPLIADA_LUZ = {
  alvos: "Vira área — todos dentro dela passam a emitir luz",
  luz: "Fica no alvo — o raio da luz dobra",
};

/**
 * REAÇÕES AO SER ATACADO (sistema 0.2.0). Uma magia conjurada como reação
 * pode ser oferecida pelo sistema quando você vira alvo de um ataque:
 *   defesa   — anula o ataque se der certo (some dali, bloqueia de vez): a
 *              defesa é rolada com Conjuração contra o ataque, e essa mesma
 *              rolagem conjura a magia;
 *   ativavel — reduz o dano, protege, cura: acontece ANTES da defesa e não
 *              mexe nela (a Armadura Arcana, o Escudo Arcano);
 *   comum    — só gasta a reação; não é oferecida no ataque.
 */
export const MODOS_DE_REACAO = {
  defesa: "Defesa — rola Conjuração contra o ataque no lugar da esquiva/bloqueio (sumir dali, bloquear de vez)",
  ativavel: "Ativável — acontece antes da defesa, sem mexer nela (armadura, escudo, redução de dano, cura)",
  comum: "Só a reação — não é oferecida no ataque; use quando quiser",
};

/**
 * CONTRA O QUÊ a reação serve (sistema de 07/12): o sistema sabe quando o
 * ataque vem de uma magia — a reação "só contra magia" nem é oferecida contra
 * uma flecha, e a "só contra o que não é magia", contra uma magia.
 */
export const REACAO_CONTRA = {
  any: "Qualquer ataque",
  magic: "Só contra magia",
  mundane: "Só contra o que não é magia",
};

/** Contra o quê a magia serve, se ninguém escolher: a de inanis (que anula magia), só contra magia. */
export function contraSugerido(palavra1) {
  return palavra1 === "inanis" ? "magic" : "any";
}

/**
 * O modo que a magia pede: o teleporte (ou outro movimento) que tira você
 * dali é defesa; o que põe algo bom em você (Proteção, escudo, bônus, cura)
 * é ativável; o resto, só a reação.
 */
export function reacaoSugerida(acoes) {
  const lista = (acoes ?? []).filter(Boolean);
  if (lista.some((a) => a.targetMode === "self" && a.movement?.enabled && a.movement.who === "self")) return "defesa";
  if (lista.some((a) => a.targetMode === "self" && ((a.appliesEffects ?? []).length || String(a.heal ?? "").trim()))) return "ativavel";
  return "comum";
}

/**
 * Marca as ações de uma magia conjurada como reação (mutação in-place) e
 * devolve as marcadas. Vão as ações EM VOCÊ (é você quem está sendo
 * atacado). Sem nenhuma, a que vai em alguém sem rolar contra ele (o toque
 * que protege, a cura) ganha uma cópia em você; uma magia só ofensiva marca
 * as próprias ações (o contra-ataque). Na de defesa, a ação rola Conjuração
 * — é a mesma rolagem da defesa que chega congelada.
 */
export function marcarReacao(data, acoes, modo, contra = "any") {
  if (!MODOS_DE_REACAO[modo] || modo === "comum") return [];
  const sys = data.system;
  let alvo = acoes.filter((a) => a.targetMode === "self");
  if (!alvo.length) {
    // A de área (a anti-magia, a luz no chão, a emanação) não tem como vir
    // "em você": fica de fora das cópias.
    const benignas = acoes.filter((a) => !(a.canRoll && !["self", "none"].includes(a.targetMode))
      && !["area", "aura", "cone", "line", "lineCustom"].includes(a.targetMode));
    if (benignas.length) {
      alvo = benignas.map((a) => {
        const limpa = Object.fromEntries(Object.entries(a).filter(([k]) => !k.startsWith("_")));
        const c = JSON.parse(JSON.stringify(limpa));
        // O que ela dispara (as metamagias em cadeia) dispara da cópia também.
        if (a._cadeia) c._cadeia = a._cadeia.map((elo) => ({ ...elo }));
        if (a._antes) c._antes = [...a._antes];
        Object.assign(c, { targetMode: "self", includeSelf: true, isMelee: false, range: "", label: `${a.label} — em você` });
        if (c.movement?.enabled && c.movement.who === "targets") c.movement.who = "self";
        sys.actions.push(c);
        return c;
      });
    } else alvo = acoes;
  }
  for (const a of alvo) {
    a.actionCost = "reaction";
    a.defenseVs = REACAO_CONTRA[contra] ? contra : "any";
    if (modo === "defesa") {
      Object.assign(a, { isDefense: true, isReaction: false, defenseRollAttr: "conjuracao", defenseRollTriggers: true });
      // Em você, a rolagem é só a Conjuração (que chega congelada da defesa) —
      // oposta ao ataque, no lugar da CD 10 de conjurar (Sessão 11: "contra um
      // alvo 10 ou oposta a uma rolagem específica").
      if (a.targetMode === "self" && !a.canRoll) Object.assign(a, { canRoll: true, vsDifficulty: false, rollAttr: "conjuracao" });
      a.label = `${a.label} — reação de defesa (Conjuração contra o ataque)`;
    } else {
      Object.assign(a, { isDefense: false, isReaction: true, defenseRollAttr: "", defenseRollTriggers: false });
      a.label = `${a.label} — reação ao ser atacado (antes da defesa)`;
    }
  }
  return alvo;
}

export const AMPLIADA = {
  area: "Continuam — a emanação dobra a área (a ação em você fica em você)",
  toque: "Viram toque — vão para quem você tocar; a emanação sai de quem você tocar",
};

/** Opções da Dimensional nas ações em você / de emanação. */
export const DIMENSIONAL = {
  voce: "Continuam em você — dobra a distância delas (o teleporte vai o dobro)",
  alvo: "Viram alvo — alcance de 3m × Círculo × Nível (teleporta o alvo; a emanação sai dele)",
};

/**
 * Cópia de uma ação para a Múltipla / Replicante: sem custo, interna, sem as
 * ligações. Sem custo escolhido também — a cópia dispara em cadeia, e a caixa
 * do gasto apareceria (e cobraria) de novo — e sem invocar: as criaturas são
 * da conjuração (a Replicante dobra a quantidade delas na própria ação).
 */
/**
 * "Você pode moldá-la em uma nova forma usando seu movimento" (Controlar a
 * Água, Controlar o Ar): a ação de trocar de forma, com a sua ação de
 * movimento e sem mana — a forma anterior se desfaz e você posiciona a nova
 * (use a ação dela: o custo da mana fica de fora, a mesa não cobra de novo).
 */
function remoldar(data, oQue) {
  const formas = acoesIniciais(data).filter((a) => a.persistArea);
  if (!formas.length) return null;
  const a = novaAcao(`Remoldar ${oQue} em outra forma (seu movimento, sem PM): desfaça a forma anterior e posicione a nova`, {
    canRoll: false, targetMode: "none", includeSelf: false, costMp: "0",
  });
  a._custoFixo = "movement";
  data.system.actions.push(a);
  return `ganha a ação de remoldar ${oQue} com o seu movimento (sem PM)`;
}

function copiarAcao(a) {
  const { _antes, _cadeia, _copias, _copiaDe, _copiaMultipla, _copiaReplicante, ...resto } = a;
  const c = JSON.parse(JSON.stringify(resto));
  c.costMp = "0";
  c.variableCost = { ...CUSTO_ESCOLHIDO_PADRAO, ...(c.variableCost ?? {}), enabled: false };
  c.summons = [];
  c.itemSummons = [];
  // Dispara em cadeia: a ação da rodada e a sustentação são da original.
  c.actionCost = "none";
  c.persistSustain = "none";
  for (const e of c.appliesEffects ?? []) e.fxSustain = "none";
  c._interna = true;
  c._copiaDe = a; // a animação da cópia é a da original (construirMagia)
  return c;
}

/** A cópia toca exatamente a animação da original — no alvo dela. */
function espelharAnimacao(copia, original) {
  for (const k of ["aaConfig", "aaName", "aaEnabled", "animFile", "animPlacement", "animScale", "animEnabled", "animAttach"]) {
    copia[k] = original[k] === undefined ? copia[k] : JSON.parse(JSON.stringify(original[k]));
  }
  (copia.appliesEffects ?? []).forEach((e, i) => {
    const o = original.appliesEffects?.[i];
    if (!o) return;
    for (const k of ["fxAaConfig", "fxAaName", "fxAaPersist", "fxFile", "fxScale"]) {
      if (o[k] !== undefined) e[k] = JSON.parse(JSON.stringify(o[k]));
    }
  });
}

/**
 * Distância/alcance em texto: "6*@nivel" → "6m × Nível", "2*(6*@nivel)" →
 * "12m × Nível", "1.5" → "1,5m", "2*(@mente)" → "2 × Mente metros".
 */
function metrosLegiveis(f) {
  const s = String(f ?? "").trim();
  let m;
  // Fórmulas só de números e Nível: a conta feita (linear no Nível).
  const v0 = avaliarMetros(s, 0);
  const v1 = avaliarMetros(s, 1);
  const v2 = avaliarMetros(s, 2);
  if (v0 != null && v1 != null && v2 != null && Math.abs((v2 - v1) - (v1 - v0)) < 1e-9) {
    const porNivel = v1 - v0;
    if (!porNivel) return `${numeroLegivel(v0)}m`;
    const parte = `${numeroLegivel(porNivel)}m × Nível`;
    return v0 ? `${numeroLegivel(v0)}m + ${parte}` : parte;
  }
  if (s === "@mente") return "Mente metros";
  if ((m = s.match(/^(\d+)\*\((.+)\)$/))) return `${m[1]} × ${metrosLegiveis(m[2])}`;
  return `${formulaCurta(s)} m`;
}

/** "2*@nivel" → "2 × Nível", para os rótulos. */
function formulaCurta(f) {
  return String(f).replace(/\*/g, " × ").replace(/@nivel/g, "Nível").replace(/@(\w+)/g, (_, v) => ATTRS[v] ?? v);
}

/* ------------------------------------------------------------------ */
/*  Equipamentos conjurados (sistema de 07/12)                         */
/* ------------------------------------------------------------------ */

/**
 * Entrada de equipamento sem código: o MARCADOR do que cabe ali. O
 * equipamento arrastado para a ação ocupa o lugar dele (invocacao.mjs),
 * com o lugar, a duração e a quantidade.
 */
export function marcadorDeEquipamento(requisito, { where = "ground", durationMode = "scene", rounds = "0" } = {}) {
  return { itemUuid: "", itemName: `${requisito} — arraste o equipamento para esta ação`, count: "1",
           useGlobalCount: true, where, durationMode, rounds: String(rounds), enabled: true };
}

/** Os equipamentos (ligados) que as ações conjuram. */
function equipamentosDe(acoes) {
  return (acoes ?? []).flatMap((a) => (a.itemSummons ?? []).filter((x) => x && x.enabled !== false));
}

/** A magia conjura algum equipamento? */
export function conjuraEquipamento(item) {
  return equipamentosDe(item?.system?.actions).length > 0;
}

/**
 * Dobra a quantidade dos equipamentos conjurados (Replicante: "tudo o que
 * sua magia cria ou invoca é duplicado"). @returns {boolean} algum?
 */
function dobrarEquipamentos(acoes) {
  let algum = false;
  for (const a of acoes ?? []) {
    const lista = (a.itemSummons ?? []).filter((x) => x && x.enabled !== false);
    if (!lista.length) continue;
    algum = true;
    a.itemSummonCount = dobro(a.itemSummonCount);
    for (const x of lista) if (x.useGlobalCount === false) x.count = dobro(x.count);
  }
  return algum;
}

const ONDE_EQUIPAMENTO = { self: "na sua ficha", target: "na ficha de quem a magia atinge", ground: "no chão, onde você escolher" };

/** Linha da descrição com o que a magia conjura: o quê, onde, quanto tempo. */
function descreverEquipamentos(acoes) {
  const partes = [];
  for (const a of acoes ?? []) {
    for (const x of (a.itemSummons ?? []).filter((y) => y && y.enabled !== false)) {
      const n = String(x.useGlobalCount === false ? x.count : a.itemSummonCount ?? "1").trim();
      const quantas = n && n !== "1" ? `até ${formulaCurta(n)} × ` : "";
      const nome = x.itemUuid ? x.itemName
        : `${String(x.itemName ?? "").replace(/\s+—\s+arraste o equipamento.*$/i, "")} (arraste o equipamento para a ação, no item)`;
      const prazo = x.durationMode === "permanent" ? ", para sempre"
        : x.durationMode === "rounds" ? `, por ${x.rounds} rodada(s)`
          : x.durationMode === "turns" ? `, por ${x.rounds} turno(s)`
          : x.durationMode === "scene" ? ", até o fim da cena"
            : `, por ${String(TEXTO_DURACAO[x.durationMode] ?? x.durationMode).toLowerCase()}`;
      partes.push(`${quantas}${nome}, ${ONDE_EQUIPAMENTO[x.where] ?? x.where}${prazo}`);
    }
  }
  return partes.join("; ");
}

/**
 * Os dados de um equipamento que a oficina usa: o código, o nome, a Dureza
 * (a dificuldade de criá-lo é 10 + ela; sem ela, a do sistema, 3) e, se for
 * arma, o dano e o tipo do primeiro ataque dele.
 */
export function dadosDoEquipamento(doc) {
  if (!doc) return null;
  const sys = doc.system ?? {};
  const ataque = (sys.actions ?? []).find((a) => String(a?.damage ?? "").trim() !== "" && (a.damageResource ?? "hp") === "hp"
    && (a.isWeapon || /^Ataque\b/i.test(String(a.label ?? ""))));
  const d = Number(sys.dureza);
  return {
    uuid: doc.uuid ?? "", name: doc.name ?? "",
    dureza: Number.isFinite(d) && String(sys.dureza ?? "").trim() !== "" ? d : 3,
    categoria: sys.category ?? "",
    ...(ataque ? { dano: String(ataque.damage).trim(), tipo: ataque.damageType || "concussao" } : {}),
  };
}

const TAMANHOS_OBJETO = ["minúsculo", "pequeno", "médio", "grande", "enorme", "colossal"];

/** "Objeto médio (…)" → "Objeto grande" pela Majestosa (o exemplo sai). */
function nomeDoObjeto(nome, mud) {
  const passos = mud?.majestosa ?? 0;
  if (!passos) return nome;
  return String(nome).replace(new RegExp(`^Objeto (${TAMANHOS_OBJETO.join("|")})( ou menor)?(\\s*\\([^)]*\\))?`), (m, t, menor) => {
    const i = Math.min(TAMANHOS_OBJETO.indexOf(t) + passos, TAMANHOS_OBJETO.length - 1);
    return `Objeto ${TAMANHOS_OBJETO[i]}${menor ?? ""}`;
  });
}

/** O nome da ação sem o "— arraste o equipamento para esta ação". */
const semPedidoDeEquipamento = (rotulo) => String(rotulo ?? "").replace(/\s+—\s+arraste o equipamento para esta ação/gi, "");

/** As ações da magia que disparam `c` em cadeia (a do compêndio ou a da oficina). */
function gatilhosDe(acoes, c) {
  const i = acoes.indexOf(c);
  return acoes.filter((t) => t !== c && ((t.chainActions ?? []).some((e) => {
    const r = lerRef(e?.ref);
    return r?.tipo === "action" && r.indice === i;
  }) || (t._cadeia ?? []).some((e) => e.alvo === c)));
}

/**
 * Uma cópia da ação que conjura e das que a disparam, para mais um objeto:
 * a cadeia do compêndio que apontava para a original passa a apontar (pela
 * oficina) para a cópia; o resto das ligações fica como era.
 */
function clonarPacote(sys, c, gatilhos) {
  const iC = sys.actions.indexOf(c);
  const limpa = (a) => {
    const { _antes, _cadeia, _copias, _copiaDe, _copiaMultipla, _copiaReplicante, ...resto } = a;
    const b = JSON.parse(JSON.stringify(resto));
    if (_antes) b._antes = [..._antes];
    return b;
  };
  const c2 = limpa(c);
  if (c._cadeia) c2._cadeia = [...c._cadeia];
  const g2 = gatilhos.map((t) => {
    const t2 = limpa(t);
    const doCompendio = (t2.chainActions ?? []).filter((e) => {
      const r = lerRef(e?.ref);
      return r?.tipo === "action" && r.indice === iC;
    });
    t2.chainActions = (t2.chainActions ?? []).filter((e) => !doCompendio.includes(e));
    t2._cadeia = [
      ...doCompendio.map((e) => ({ alvo: c2, when: e.when ?? "always", targets: e.targets ?? "own" })),
      ...(t._cadeia ?? []).map((e) => (e.alvo === c ? { ...e, alvo: c2 } : e)),
    ];
    return t2;
  });
  sys.actions.push(...g2, c2);
  return { c: c2, gatilhos: g2 };
}

/** "Criar (…" → "Criar: Espada Longa (…". */
const comNomeDoObjeto = (rotulo, nome) =>
  String(rotulo).replace(/^(↳\s*)?([^(:—]+?)( \()/, (m, seta, cabeca, par) => `${seta ?? ""}${cabeca.trim()}: ${nome}${par}`);

/** Um objeto escolhido ocupa o marcador da ação e as que a disparam se ajustam a ele. */
function personalizarObjeto({ c, gatilhos }, eq) {
  const k = (c.itemSummons ?? []).findIndex((x) => x && x.enabled !== false && !x.itemUuid);
  if (k < 0) return;
  const requisito = String(c.itemSummons[k].itemName ?? "").replace(/\s+—\s+arraste o equipamento.*$/i, "").trim();
  c.itemSummons[k] = { ...c.itemSummons[k], itemUuid: eq.uuid, itemName: eq.name };
  // O bônus que mirava o marcador (o +1 do objeto do Invocar) mira o objeto.
  for (const e of c.appliesEffects ?? []) {
    if (String(e.fxTarget ?? "") === `item:${requisito}`) e.fxTarget = `item:${eq.name}`;
  }
  const tinhaObjeto = /\b(o|um) objeto( encantado)?\b/.test(semPedidoDeEquipamento(c.label));
  c.label = semPedidoDeEquipamento(c.label)
    // "Invocar um objeto encantado (+1…)" → "Invocar: Espada Longa, objeto encantado (+1…)".
    .replace(/ um objeto encantado \(/, `: ${eq.name}, objeto encantado (`)
    .replace(/\b(o|um) objeto( encantado)?\b/, eq.name);
  if (!tinhaObjeto && !gatilhos.length) c.label = comNomeDoObjeto(c.label, eq.name);
  const d = Number(eq.dureza);
  for (const t of gatilhos) {
    // A dificuldade de criar: 10 + a Dureza deste objeto.
    if (t.vsDifficulty && String(t.fixedDifficulty).trim() === "10" && Number.isFinite(d)) {
      t.fixedDifficulty = String(10 + d);
      t.label = String(t.label).replace(/vs 10 \+ Dureza( do material)?/, `vs ${10 + d} (10 + Dureza ${d})`);
    }
    t.label = /^↳/.test(t.label) ? String(t.label).replace(/\bo objeto\b/, eq.name) : comNomeDoObjeto(t.label, eq.name);
    // O arremesso: o dano e o tipo da arma; o que não é arma, à escolha na hora.
    if (/tipo e dano à escolha na hora/.test(t.label) && String(eq.dano ?? "").trim() !== "") {
      t.damage = String(eq.dano);
      if (["concussao", "corte", "perfuracao"].includes(t.damageType)) t.damageType = eq.tipo || t.damageType;
      t.label = t.label.replace(/\s*—\s*tipo e dano à escolha na hora/, ` — ${DTYPES[t.damageType] ?? t.damageType} +${eq.dano}`);
    }
  }
}

/**
 * Os equipamentos marcados na oficina (sistema de 07/12) entram nos
 * marcadores da magia. Numa magia que faz um objeto por conjuração (a Criar,
 * o objeto do Invocar), cada equipamento ganha os seus botões — a ação que se
 * usa e a que ela dispara, repetidas para ele; a Magia Material lança um
 * objeto só: o primeiro marcado. Sem nenhum, ficam os marcadores (arrastar o
 * equipamento para a ação, na ficha do item) — do tamanho da Majestosa.
 * @returns {object[]} os equipamentos que entraram
 */
export function preencherEquipamentos(data, equipamentos = [], mud = null) {
  const sys = data.system;
  const lista = (equipamentos ?? []).filter((e) => e?.uuid);
  const vagas = sys.actions.filter((a) => (a.itemSummons ?? []).some((x) => x && x.enabled !== false && !x.itemUuid));
  for (const c of vagas) for (const x of c.itemSummons) if (!x.itemUuid) x.itemName = nomeDoObjeto(x.itemName, mud);
  if (!lista.length) return [];
  for (const c of vagas) {
    const gatilhos = gatilhosDe(sys.actions, c);
    if (c._material) {
      personalizarObjeto({ c, gatilhos }, lista[0]);
      continue;
    }
    const pacotes = [{ c, gatilhos }, ...lista.slice(1).map(() => clonarPacote(sys, c, gatilhos))];
    pacotes.forEach((pac, k) => personalizarObjeto(pac, lista[k]));
  }
  return lista;
}

/** O alcance da magia para o objeto que vem junto: o da primeira ação que tem; na aura, o raio; senão, ao lado. */
function alcanceDoObjeto(acoes) {
  for (const a of acoes) {
    const r = String(a.range ?? "").trim();
    if (r && r !== "0") return r;
  }
  for (const a of acoes) {
    const r = String(a.area ?? "").trim();
    if (a.targetMode === "aura" && r && r !== "0") return r;
  }
  return "1.5";
}

/**
 * O fim da Magia Material: o rótulo das ações que ela mudou, a linha "Dano:"
 * da descrição (o dano passou a escalonar, contra Esquiva ou Bloqueio) e o
 * alcance da ação que faz o objeto surgir.
 */
function finalizarMaterial(data) {
  const sys = data.system;
  const mudadas = sys.actions.filter((a) => a._materialDano);
  const REGIAO = ["area", "aura", "cone", "line", "lineCustom"];
  for (const a of mudadas) {
    const m = a._materialDano;
    a.label = String(a.label) + (m.escolha
      ? (REGIAO.includes(a.targetMode)
        ? " — Magia Material: Esquiva ou Bloqueio (o dano do objeto: escolha a arma na Criação de Magias)"
        : " — Magia Material: dano do objeto à escolha na hora (Esquiva ou Bloqueio)")
      : ` — Magia Material: ${m.nome}, dano +${m.dano} (Esquiva ou Bloqueio)`);
  }
  if (mudadas.length) {
    const a = mudadas[0];
    const tipo = DTYPES[a.damageType] ?? a.damageType ?? "";
    const quanto = a._materialDano.escolha ? "+0 a +6, o do objeto, à escolha na hora" : `+${a._materialDano.dano}, o da ${a._materialDano.nome}`;
    sys.description = String(sys.description ?? "").replace(/Dano:\s*([^\n(<]*?)\s*\(([^)]*)\)/,
      `Dano: ${tipo} ${quanto} (Esquiva ou Bloqueio — Magia Material)`);
  }
  const iniciais = acoesIniciais(data);
  for (const a of sys.actions) {
    if (a._material) a.range = alcanceDoObjeto(iniciais);
    delete a._material; delete a._materialDano;
  }
}

/* ------------------------------------------------------------------ */
/*  Criaturas invocadas (sistema build 30)                             */
/* ------------------------------------------------------------------ */

/** As criaturas (ligadas) que as ações invocam. */
function invocacoesDe(acoes) {
  return (acoes ?? []).flatMap((a) => (a.summons ?? []).filter((x) => x && x.enabled !== false));
}

/** A magia invoca alguma criatura? */
export function invocaCriatura(item) {
  return invocacoesDe(item?.system?.actions).length > 0;
}

const dobro = (f) => { const n = String(f ?? "").trim() || "1"; return /^\d+$/.test(n) ? String(2 * Number(n)) : `2*(${n})`; };

/**
 * Dobra a quantidade das criaturas invocadas (Replicante): o número geral da
 * ação e o próprio das que não o seguem. @returns {boolean} alguma?
 */
function dobrarInvocacoes(acoes) {
  let alguma = false;
  for (const a of acoes ?? []) {
    const lista = (a.summons ?? []).filter((x) => x && x.enabled !== false);
    if (!lista.length) continue;
    alguma = true;
    a.summonCount = dobro(a.summonCount);
    for (const x of lista) if (x.useGlobalCount === false) x.count = dobro(x.count);
  }
  return alguma;
}

/**
 * Múltipla nas invocações: o dobro de criaturas por conjuração (duas vezes,
 * o triplo — soma a base, não dobra o dobrado). @returns {boolean} alguma?
 */
function multiplicarInvocacoes(acoes) {
  let alguma = false;
  for (const a of acoes ?? []) {
    const lista = (a.summons ?? []).filter((x) => x && x.enabled !== false);
    if (!lista.length) continue;
    alguma = true;
    a._contagemBase ??= String(a.summonCount ?? "1").trim() || "1";
    a._multiplas = (a._multiplas ?? 1) + 1;
    a.summonCount = /^\d+$/.test(a._contagemBase) ? String(a._multiplas * Number(a._contagemBase))
      : `${a._multiplas}*(${a._contagemBase})`;
    for (const x of lista) {
      if (x.useGlobalCount !== false) continue;
      x._contagemBase ??= String(x.count ?? "1").trim() || "1";
      x.count = /^\d+$/.test(x._contagemBase) ? String(a._multiplas * Number(x._contagemBase))
        : `${a._multiplas}*(${x._contagemBase})`;
    }
  }
  return alguma;
}

/** Tamanhos do livro, do menor ao maior (no feminino: "criatura", "fera", "planta"). */
const TAMANHOS = ["minúscula", "diminuta", "miúda", "pequena", "média", "grande", "enorme", "imensa", "colossal"];
const RE_MARCADOR = new RegExp(`^(.+?) (${TAMANHOS.join("|")}), Desafio até (.+?)( — arraste a ficha.*)?$`);

/**
 * O que as peculiaridades e a Majestosa mudam na criatura invocada:
 *   tamanho  "Invoca criatura média/grande" (a mais alta marcada)
 *   majestosa categorias a mais (Magia Majestosa: 1; 2 no Círculo Maior)
 *   desafio  { soma: N } ("Aumente o Desafio em +N"), { nivelMais: N }
 *            ("Desafio N + seu nível, ou menos") ou { vezes: N } ("Desafio
 *            igual a três vezes o seu nível") — o maior marcado
 *   hostil   "A criatura não é amigável a ninguém"
 */
export function mudancasDaInvocacao(pecs = [], { circ = 1, metas = [] } = {}) {
  const t = (pecs ?? []).map((p) => semAcento(p.texto ?? p));
  const out = { tamanho: null, majestosa: 0, desafio: null, hostil: false };
  if (t.some((x) => /^invoca criatura grande/.test(x))) out.tamanho = "grande";
  else if (t.some((x) => /^invoca criatura media/.test(x))) out.tamanho = "média";
  for (const x of t) {
    let m;
    if ((m = x.match(/^aumente o desafio em \+(\d+)/))) {
      if (!out.desafio || Number(m[1]) > (out.desafio.soma ?? 0)) out.desafio = { soma: Number(m[1]) };
    } else if ((m = x.match(/^desafio (\d+) \+ seu nivel/))) {
      if (!out.desafio || Number(m[1]) > (out.desafio.nivelMais ?? 0)) out.desafio = { nivelMais: Number(m[1]) };
    } else if ((m = x.match(/^uma criatura de desafio igual a (tres|quatro) vezes o seu nivel/))) {
      // Invocar os Mortos: "Desafio igual a três (quatro) vezes o seu nível".
      const n = m[1] === "tres" ? 3 : 4;
      if (!out.desafio || n > (out.desafio.vezes ?? 0)) out.desafio = { vezes: n };
    }
  }
  out.hostil = t.some((x) => /nao e amigavel a ninguem/.test(x));
  if ((metas ?? []).some((m) => m?.name === "Magia Majestosa")) out.majestosa = circ >= 3 ? 2 : 1;
  return out;
}

/** "Fera pequena, Desafio até 2× Nível — arraste a ficha abaixo" com as mudanças aplicadas. */
export function nomeDaInvocacao(nome, mud) {
  if (!mud) return nome;
  const novoDesafio = (desafio) => {
    if (mud.desafio?.soma) return `${desafio} + ${mud.desafio.soma}`;
    if (mud.desafio?.nivelMais) return `Nível + ${mud.desafio.nivelMais}`;
    if (mud.desafio?.vezes) return `${mud.desafio.vezes}× Nível`;
    return desafio;
  };
  const m = String(nome ?? "").match(RE_MARCADOR);
  if (!m) {
    // Marcador sem tamanho (o cadáver do Invocar os Mortos): só o Desafio muda.
    const d = String(nome ?? "").match(/^(.+?), Desafio até (.+?)( — arraste a ficha.*)?$/);
    return d && mud.desafio ? `${d[1]}, Desafio até ${novoDesafio(d[2])}${d[3] ?? ""}` : nome;
  }
  let [, tipo, tamanho, desafio, resto] = m;
  if (mud.tamanho && TAMANHOS.indexOf(mud.tamanho) > TAMANHOS.indexOf(tamanho)) tamanho = mud.tamanho;
  if (mud.majestosa) tamanho = TAMANHOS[Math.min(TAMANHOS.length - 1, TAMANHOS.indexOf(tamanho) + mud.majestosa)];
  return `${tipo} ${tamanho}, Desafio até ${novoDesafio(desafio)}${resto ?? ""}`;
}

/**
 * Ajusta as criaturas que a magia invoca ao que ela ficou sendo — o marcador
 * diz o tamanho e o Desafio certos; "não é amigável a ninguém" vira atitude
 * hostil, sem o controle do token — e monta o CARDÁPIO com as fichas
 * escolhidas na oficina: cada uma vira uma entrada no lugar do marcador (com a
 * atitude, a duração e a sustentação dele) e segue o número geral da ação.
 * Ao usar a ação o sistema pergunta qual delas conjurar.
 *
 * @param {object[]} criaturas  [{ uuid, name }] (aceita uma só, como objeto)
 */
function ajustarInvocacoes(data, mud, criaturas) {
  const fichas = (Array.isArray(criaturas) ? criaturas : criaturas ? [criaturas] : [])
    .filter((c) => c?.uuid)
    .filter((c, i, l) => l.findIndex((o) => o.uuid === c.uuid) === i);
  for (const a of data.system.actions) {
    const lista = (a.summons ?? []).filter((x) => x && x.enabled !== false);
    if (!lista.length) continue;
    for (const x of lista) {
      x._requisito = nomeDaInvocacao(x.actorName, mud).replace(/\s+—\s+arraste a ficha.*$/i, "");
      if (!x.actorUuid) x.actorName = nomeDaInvocacao(x.actorName, mud);
      if (mud.hostil) { x.disposition = "hostile"; x.giveControl = false; }
    }
    if (!fichas.length) continue;
    // O primeiro marcador ligado é o molde das entradas do cardápio.
    const k = a.summons.findIndex((x) => x && x.enabled !== false && !x.actorUuid);
    if (k < 0) continue;
    const molde = a.summons[k];
    const entradas = fichas.map((c) => ({ ...molde, actorUuid: c.uuid, actorName: c.name || molde.actorName,
      useGlobalCount: true }));
    a.summons.splice(k, 1, ...entradas);
  }
  return invocacoesDe(data.system.actions);
}

/** Linha da descrição com o que a magia invoca: o cardápio e quantas por conjuração. */
function descreverInvocacoes(lista, acoes = []) {
  const geral = acoes.find((a) => (a.summons ?? []).length)?.summonCount ?? "1";
  const fichas = lista.filter((x) => x.actorUuid);
  const marcadores = lista.filter((x) => !x.actorUuid);
  const quantas = (x) => {
    const n = String(x.useGlobalCount === false ? x.count : geral ?? "1").trim();
    return n && n !== "1" ? `${formulaCurta(n)} × ` : "";
  };
  const lado = (x) => (x.disposition === "hostile" ? " (hostil a todos, fora do seu controle)" : "");
  const partes = [];
  if (fichas.length) {
    const req = fichas[0]._requisito ? ` (${fichas[0]._requisito})` : "";
    partes.push(`${fichas.length > 1 ? "cardápio — escolha na hora qual conjurar" : "ficha"}: ${
      fichas.map((x) => `${quantas(x)}${x.actorName}${lado(x)}`).join(", ")}${req}`);
  }
  for (const x of marcadores) {
    partes.push(`${quantas(x)}${x._requisito || x.actorName}${lado(x)} — arraste a ficha da criatura para a ação, no item`);
  }
  return partes.join("; ");
}

/* ------------------------------------------------------------------ */
/*  Peculiaridades: o que cada uma muda na magia criada                */
/* ------------------------------------------------------------------ */
/*
 * Toda peculiaridade soma o seu ± na Conjuração. As que o livro diz que mudam
 * a magia — o tipo de ação que a Velocidade dá, a condição da Lentidão, o
 * alcance, uma condição ou um dano contínuo a mais, o custo em PV... — mudam
 * também as ações do item criado. As demais (restrições de alvo e terreno,
 * componentes, o que o Mestre arbitra) ficam registradas na receita, com o
 * que fazem. REGRAS_PECULIARIDADES classifica cada uma; o teste confere que
 * nenhuma das 71 magias do compêndio ficou sem regra.
 */

/** Palavras do livro → id da condição no sistema. */
const CONDICAO_DA_PALAVRA = [
  [/^imobilizad[oa]s?$/, "imobilizado"], [/^paralisad[oa]s?$/, "paralisado"],
  [/^atordoad[oa]s?$/, "atordoado"], [/^pasm[oa]s?$/, "pasmo"], [/^ceg[oa]s?$/, "cego"],
  [/^enfraquecid[oa]s?$/, "enfraquecido"], [/^exaust[oa]s?$/, "exausto"],
  [/^abalad[oa]s?$/, "abalado"], [/^inconscientes?$/, "inconsciente"], [/^lent[oa]s?$/, "lento"],
];
const condicaoDaPalavra = (w) => CONDICAO_DA_PALAVRA.find(([re]) => re.test(w))?.[1] ?? null;

/**
 * Condições da mesma ESCADA (a de cima já faz o que a de baixo faz): numa
 * magia, duas peculiaridades da mesma escada são alternativas — o Atordoado
 * toma o lugar do Pasmo, o Paralisado o do Imobilizado.
 */
const ESCADA = { pasmo: "atordoamento", atordoado: "atordoamento", imobilizado: "imobilizacao", paralisado: "imobilizacao" };

/** "(Vigor anula)" → "vigor": o atributo da rolagem que encerra o efeito. */
function anulaCom(t) {
  const m = String(t).match(/\((forca|agilidade|vigor|mente|percepcao) anula\)/);
  return m ? m[1] : null;
}

/** A condição que o texto põe nos alvos ("o alvo também fica cego", "ficará exausto"...). */
function condicaoDoTexto(t) {
  if (/\bvoce fica\b|em vez de|nao fica|nao pode fazer reacoes/.test(t)) return null;
  const m = t.match(/\bfica(?:m|ra)?(?: tambem)? ([a-z]+)/);
  const cond = m ? condicaoDaPalavra(m[1]) : null;
  return cond ? [t, cond] : null;
}

/** O dano contínuo que o texto acrescenta ("dano contínuo de frio", "dano sônico contínuo"). */
function danoContinuoDoTexto(t) {
  const m = t.match(/dano continuo (?:de )?([a-z]+)|dano ([a-z]+) continuo/);
  const tipo = m?.[1] ?? m?.[2];
  return tipo && DTYPES[tipo] ? [t, tipo] : null;
}

/** As ações da própria magia (sem as que as metamagias e as peculiaridades acrescentam). */
const acoesDaMagia = (data) => data.system.actions.filter((a) => !a._interna);

/** [ação, efeito] dos efeitos aplicados das ações da magia que passam no filtro. */
function efeitosDe(data, filtro) {
  return acoesDaMagia(data).flatMap((a) => (a.appliesEffects ?? []).filter((e) => filtro(e, a)).map((e) => [a, e]));
}

/** Tira os efeitos aplicados que passam no filtro. @returns {number} quantos */
function removerEfeitos(data, filtro) {
  let n = 0;
  for (const a of acoesDaMagia(data)) {
    const antes = (a.appliesEffects ?? []).length;
    a.appliesEffects = (a.appliesEffects ?? []).filter((e) => !filtro(e, a));
    n += antes - a.appliesEffects.length;
  }
  return n;
}

/**
 * Tira uma ação da magia. As referências da magia às próprias ações são por
 * índice: a da removida sai e as de depois dela descem uma posição.
 */
function removerAcao(data, alvo, { id = "", nome = "" } = {}) {
  const acoes = data.system.actions;
  const k = acoes.indexOf(alvo);
  if (k < 0) return false;
  acoes.splice(k, 1);
  const propria = (r) => r.tipo === "action" && ((id && r.id === id) || r.nome === String(nome).replace(/\|/g, "/"));
  for (const a of acoes) {
    for (const campo of ["chainActions", "preActivations"]) {
      a[campo] = (a[campo] ?? []).filter((elo) => {
        const r = lerRef(elo?.ref);
        if (!propria(r)) return true;
        if (r.indice === k) return false;
        if (r.indice > k) elo.ref = refAcao(r.id, r.indice - 1, r.nome);
        return true;
      });
    }
  }
  return true;
}

/** Troca a condição que a magia aplica (e o nome do efeito). @returns {number} quantas */
function trocarCondicao(data, de, para) {
  const efs = efeitosDe(data, (e) => e.fxType === "condition" && e.fxTarget === de);
  for (const [, e] of efs) {
    e.fxTarget = para;
    e.label = String(e.label ?? "").includes(ROTULO_COND[de])
      ? e.label.replace(ROTULO_COND[de], ROTULO_COND[para]) : ROTULO_COND[para];
  }
  return efs.length;
}

/**
 * Mais uma condição nas ações que atingem, resistida como o texto diz ("(Vigor
 * anula)": o alvo rola Vigor contra a Conjuração no começo de cada turno).
 */
function somarCondicao(data, cond, { resist = null, rotulo = null, rodadas = 0 } = {}) {
  const lista = acoesOfensivas(data);
  if (!lista.length) return null;
  const nome = rotulo ?? `${ROTULO_COND[cond] ?? cond}${resist ? ` (${ATTRS[resist]} anula)` : ""}`;
  for (const a of lista) {
    (a.appliesEffects ??= []).push(novoApplies(nome, {
      fxType: "condition", fxTarget: cond,
      durationMode: rodadas ? "rounds" : "scene", durationRounds: String(rodadas || 1),
      resist: !!resist, resistAttr: resist || "vigor",
      // Sem rolagem na ação, a "CD da conjuração" seria 0: CD fixa 10.
      resistVsCast: rola(a), resistDc: rola(a) ? "0" : "10",
    }));
  }
  return nome;
}

/** Um lembrete na aba de efeitos do alvo (o que o sistema não conta sozinho). */
function somarLembrete(data, rotulo, { resist = null } = {}) {
  const lista = acoesOfensivas(data);
  for (const a of lista) {
    (a.appliesEffects ??= []).push(novoApplies(rotulo, {
      fxType: "bonus", fxTarget: "all", fxValue: "0", durationMode: "scene",
      resist: !!resist, resistAttr: resist || "vigor", resistVsCast: rola(a), resistDc: rola(a) ? "0" : "10",
    }));
  }
  return lista.length ? rotulo : null;
}

/** Troca um trecho nos nomes das ações e dos efeitos da magia. @returns {number} quantos */
function trocarTexto(data, de, para) {
  let n = 0;
  const troca = (s) => { const novo = String(s ?? "").replace(de, para); if (novo !== s) n++; return novo; };
  for (const a of acoesDaMagia(data)) {
    a.label = troca(a.label);
    for (const e of a.appliesEffects ?? []) e.label = troca(e.label);
  }
  return n;
}

/** Acrescenta um trecho ao nome das ações da magia (as que se usam). */
function anotarAcoes(data, trecho, filtro = () => true) {
  const lista = acoesDaMagia(data).filter((a) => !/^↳/.test(a.label ?? "") && filtro(a));
  for (const a of lista) {
    a.label = /\)$/.test(a.label) ? a.label.replace(/\)$/, ` — ${trecho})`) : `${a.label} (${trecho})`;
  }
  return lista.length ? trecho : null;
}

/** +n PV no custo de cada conjuração. */
function somarCustoPV(data, n = 1) {
  const lista = acoesIniciais(data);
  for (const a of lista) {
    const hp = String(a.costHp ?? "0").trim() || "0";
    a.costHp = /^\d+$/.test(hp) ? String(Number(hp) + n) : `${hp}+${n}`;
  }
  return lista.length ? `+${n} PV no custo de cada conjuração` : null;
}

/** "Alcance (Toque)": as ações que atingem passam a ser de toque. */
function deToque(data) {
  const lista = acoesOfensivas(data);
  for (const a of lista) { a.range = ""; a.isMelee = true; }
  return lista.length ? "a magia passa a ser de toque" : null;
}

/** "Alcance (Emanação)": as ações que atingem saem de você, no raio dado (ou no da área). */
function deEmanacao(data, raio = null) {
  const lista = acoesOfensivas(data);
  for (const a of lista) {
    a.targetMode = "aura"; a.range = ""; a.isMelee = false; a.includeSelf = false;
    if (raio) a.area = String(raio);
    else if (!a.area || a.area === "0") a.area = "@nivel";
  }
  return lista.length ? `vira emanação em volta de você${raio ? ` (área de ${raio}m)` : ""}; você não é afetado` : null;
}

/** "Alvo muda de Conjurador para Criatura": o que era em você passa a ser de toque, em você ou noutra criatura. */
function paraCriatura(data) {
  const lista = acoesDaMagia(data).filter((a) => a.targetMode === "self" && !/^↳/.test(a.label ?? ""));
  for (const a of lista) {
    a.targetMode = "target"; a.isMelee = true; a.range = ""; a.includeSelf = true;
    a.label = /\(/.test(a.label) ? a.label.replace("(", "(toque, em você ou numa criatura — ") : `${a.label} (toque, em você ou numa criatura)`;
  }
  return lista.length ? "o alvo passa a ser uma criatura tocada (você também pode)" : null;
}

/** O trecho do rótulo das ações que transformam (o cardápio de formas vai nelas). */
export const ARRASTE_FORMAS = "arraste as fichas para esta ação";
const RE_TRANSFORMA = /arraste as fichas para esta acao/;

/**
 * As ações que TRANSFORMAM o alvo (sistema de 29/11): a Transmutar Criatura
 * completa do compêndio, a sub-ação da Magia Metamórfica, ou qualquer uma que
 * já traga formas no cardápio.
 */
export function acoesQueTransformam(actions) {
  return (actions ?? []).filter((a) => a && (a._transforma || (a.transforms ?? []).length > 0
    || RE_TRANSFORMA.test(semAcento(a.label ?? ""))));
}

/** A magia (ou o que as metamagias escolhidas fazem nela) transforma alguém? */
export function transformaNaMagia(base, metas = []) {
  return acoesQueTransformam(base?.system?.actions).length > 0 || metas.some((m) => m?.kind === "metamorfica");
}

/** Põe as fichas escolhidas na oficina no cardápio de formas das ações que transformam. */
function preencherFormas(data, formas) {
  const fichas = (Array.isArray(formas) ? formas : []).filter((f) => f?.uuid);
  const acoes = acoesQueTransformam(data.system.actions);
  for (const a of acoes) {
    a.transforms = Array.isArray(a.transforms) ? a.transforms : [];
    for (const f of fichas) {
      if (!a.transforms.some((t) => t.actorUuid === f.uuid)) a.transforms.push({ actorUuid: f.uuid, actorName: f.name ?? "", enabled: true });
    }
  }
  return acoes;
}

/** A ação causa dano de vida (o dano dela ou uma parcela extra)? */
function feriDeVida(a) {
  return causaDanoDeVida(a) || (a.extraDamage ?? []).some((ex) => String(ex.formula ?? "").trim() && (ex.resource ?? "hp") === "hp");
}

const TIPO_POR_NOME = Object.fromEntries(Object.entries(DTYPES).map(([k, v]) => [semAcento(v), k]));

/**
 * O tipo do dano de uma ação ("" sem tipo). No dano final, o elemento: o da
 * metamagia de dano, se houve, senão o do rótulo ("dano final de energia").
 */
function tipoDoDano(a) {
  if (causaDanoDeVida(a)) {
    if (a.damageType !== "final") return a.damageType || "";
    if (a._elemento) return a._elemento;
    const m = semAcento(a.label).match(/dano final de ([a-z]+)/);
    return (m && TIPO_POR_NOME[m[1]]) || "";
  }
  return (a.extraDamage ?? []).find((ex) => (ex.resource ?? "hp") === "hp" && ex.type)?.type ?? "";
}

/** A duração escrita num rótulo ("até o fim da cena", "um dia", "(cena)", "sustentável"). */
const RE_DURACAO_ROTULO = /até o fim da cena|\buma cena\b|\bum dia\b|\buma hora\b|\buma semana\b|\bum mês\b|\bum ano\b|\(cena\)|\bsustent[áa]vel\b|\bsustentad[oa]\b/i;

/** O rótulo com a duração nova no lugar da escrita (a primeira que aparecer). */
function trocarDuracaoNoRotulo(rotulo, modo) {
  const novo = String(TEXTO_DURACAO[modo] ?? modo).toLowerCase();
  // O permanente não é "por permanente": "até o fim da cena" vira "para sempre".
  return String(rotulo ?? "").replace(RE_DURACAO_ROTULO, (m) => (m === "(cena)" ? `(${novo})`
    : /^até o fim/i.test(m) ? (modo === "permanent" ? "para sempre" : `por ${novo}`) : novo));
}

/** Grava a duração (modo + quantidade) de um efeito aplicado. */
function duracaoDoEfeito(e, modo) {
  e.durationMode = modo;
  e.durationRounds = "1";
}

/** Dura um instante (rodadas ou turnos): a Duradoura deixa como está. */
const duraUmInstante = (modo) => modo === "rounds" || modo === "turns";

/**
 * MAGIA DURADOURA (saeculorum), aplicada `n` vezes. Cada aplicação sobe um
 * degrau (rodada → cena → hora → dia → mês → ano → permanente), cumulativo:
 *   - a SUSTENTÁVEL deixa de ser sustentável e passa a durar uma cena (a 2ª,
 *     uma hora; a 3ª, um dia) — a área, as criaturas e os efeitos dela;
 *   - o que dura uma cena ou mais (a duração da magia, os efeitos que ela
 *     deixa, o dano contínuo que ela já causa, a transformação, a área)
 *     dura mais — a Esfera Ígnea e o Raio Necrótico não precisam da
 *     Duradoura para queimar a cena: com ela, queimam a hora;
 *   - a magia de DANO que não tem duração nenhuma (o Míssil Mágico) deixa 1
 *     de dano contínuo do tipo dela (o que a metamagia de dano deu, se deu)
 *     por uma cena — Vigor anula; o psíquico, Mente;
 *   - a de CURA sem duração (o Curar) deixa a regeneração do sistema: 1 PV
 *     no começo de cada turno de quem recebeu, pela mesma duração, sem
 *     acumular com outras. O dano contínuo nunca passa de 1.
 * Fica como está: o que dura rodadas (os pulsos das áreas, os marcadores de
 * um instante), o permanente e o que pesa em você (o Pasmo da Magia Furtiva,
 * o Atordoado do Revelar Passado).
 * @returns {string} o que fez, para a descrição ("" se não havia o que prolongar)
 */
function aplicarDuradoura(data, n, { eraSustentavel = false } = {}) {
  const sys = data.system;
  // Na sustentável, tudo o que ela deixava de pé passa a durar o mesmo: uma
  // cena, e um degrau a mais a cada Duradoura além da primeira.
  const alvoDe = (modo) => (eraSustentavel ? degrau("scene", n - 1) : degrau(modo, n));
  let prolongou = 0;
  // De que duração para qual (para a descrição): "uma cena → uma hora".
  const passagens = new Set();
  // O que mudou de duração (ação ou efeito) → o modo novo, para o rótulo.
  const rotulos = new Map();
  const passou = (de, para, ...donos) => {
    prolongou++;
    if (de !== para) passagens.add(`${TEXTO_DURACAO[de] ?? de} → ${TEXTO_DURACAO[para] ?? para}`.toLowerCase());
    for (const d of donos) if (!rotulos.has(d)) rotulos.set(d, para);
  };
  for (const a of sys.actions) {
    if (a.persistArea) {
      const atual = a.persistDurationMode && !duraUmInstante(a.persistDurationMode) ? a.persistDurationMode
        : (Number(a.persistRounds) > 0 ? (a.persistDurationMode || "rounds") : "scene");
      const sust = (a.persistSustain ?? "none") !== "none";
      if (!duraUmInstante(atual) || sust || eraSustentavel) {
        const m = sust || eraSustentavel ? degrau("scene", n - 1) : alvoDe(atual);
        a.persistSustain = "none";
        a.persistDurationMode = m;
        a.persistRounds = m === "scene" ? "0" : "1";
        passou(atual, m, a);
      }
      continue; // o que a área aplica é pulso (a cada rodada, em quem está nela)
    }
    for (const x of a.summons ?? []) {
      const sust = (x.sustain ?? "none") !== "none";
      const atual = x.durationMode && !duraUmInstante(x.durationMode) ? x.durationMode
        : (Number(x.rounds) > 0 ? (x.durationMode || "rounds") : "permanent");
      if (!sust && !eraSustentavel && (duraUmInstante(atual) || atual === "permanent")) continue;
      const m = sust || eraSustentavel ? degrau("scene", n - 1) : alvoDe(atual);
      x.sustain = "none";
      x.durationMode = m;
      x.rounds = m === "scene" ? "0" : "1";
      passou(atual, m, a);
    }
    // Os equipamentos conjurados (sistema de 07/12): o objeto da Criar, a
    // arma que a Magia Material lança — um degrau a mais.
    for (const x of a.itemSummons ?? []) {
      if (!x || x.enabled === false) continue;
      const atual = x.durationMode || "scene";
      if (duraUmInstante(atual) || atual === "permanent") continue;
      const m = alvoDe(atual);
      x.durationMode = m;
      x.rounds = m === "scene" ? "0" : "1";
      passou(atual, m, a);
    }
    if (acoesQueTransformam([a]).length) {
      const atual = a.transformDurationMode && !duraUmInstante(a.transformDurationMode) ? a.transformDurationMode
        : (Number(a.transformRounds) > 0 ? (a.transformDurationMode || "rounds") : "permanent");
      if (!duraUmInstante(atual) && atual !== "permanent") {
        const m = alvoDe(atual);
        a.transformDurationMode = m;
        a.transformRounds = m === "scene" ? "0" : "1";
        passou(atual, m, a);
      }
    }
    for (const e of a.appliesEffects ?? []) {
      // O que pesa em você (o custo de uma metamagia, o efeito colateral da
      // magia) não é a magia durando mais.
      if (a.targetMode === "self" && (e.fxPolarity || polaridadeAplicavel(e, a)) === "negative") continue;
      // A Recuperação é instantânea (a ação que volta, o PM que volta): não dura nada.
      if (e.fxType === "restore") continue;
      const sust = (e.fxSustain ?? "none") !== "none";
      if (sust || eraSustentavel) {
        if (duraUmInstante(e.durationMode) && !sust) continue;
        e.fxSustain = "none";
        const de = e.durationMode || "scene";
        duracaoDoEfeito(e, degrau("scene", n - 1));
        passou(de, e.durationMode, a, e);
        continue;
      }
      if (duraUmInstante(e.durationMode) || e.durationMode === "permanent") continue;
      const de = e.durationMode || "scene";
      duracaoDoEfeito(e, degrau(de, n));
      passou(de, e.durationMode, a, e);
    }
  }
  // O rótulo diz a duração nova ("— um dia" vira "— um mês"; "até o fim
  // da cena", "por uma hora"; "sustentável", "uma cena").
  for (const [dono, modo] of rotulos) dono.label = trocarDuracaoNoRotulo(dono.label, modo);
  const partes = [];
  if (eraSustentavel) partes.push(`deixa de ser sustentável e dura ${TEXTO_DURACAO[degrau("scene", n - 1)].toLowerCase()}`);
  else if (passagens.size) partes.push(`o que ela deixa de pé dura mais (${[...passagens].join("; ")})`);
  const modoTexto = modoDaDuracao(sys.duration);
  // Sem duração nenhuma e com dano: o dano contínuo do tipo da magia (e, na
  // de cura, a regeneração). Os dois são 1 por turno.
  if (!prolongou && !modoTexto) {
    const tipos = [];
    for (const a of sys.actions) {
      if (["self", "none"].includes(a.targetMode) || !feriDeVida(a)) continue;
      if ((a.appliesEffects ?? []).some((e) => e.fxTarget === "dano_continuo")) continue;
      const tipo = tipoDoDano(a);
      const resist = anulaContinuo(tipo);
      (a.appliesEffects ??= []).push(novoApplies(rotuloDoContinuo(tipo, resist), {
        fxType: "condition", fxTarget: "dano_continuo", durationMode: degrau("scene", n - 1), durationRounds: "1",
        resist: true, resistAttr: resist, resistVsCast: rola(a), resistDc: rola(a) ? "0" : "10",
        tickAmount: "1", tickType: tipo,
      }));
      tipos.push(`${rotuloDoContinuo(tipo, null).toLowerCase()} (${ATTRS[resist]} anula)`);
    }
    if (tipos.length) partes.push(`o alvo sofre 1 de ${[...new Set(tipos)].join(" / ")} por ${TEXTO_DURACAO[degrau("scene", n - 1)].toLowerCase()}`);
    // ...e a de CURA sem duração (o Curar): a regeneração do sistema — 1 PV
    // no começo de cada turno de quem recebeu, enquanto durar, sem acumular.
    let curas = 0;
    for (const a of sys.actions) {
      if (a.targetMode === "none" || !curaDeVida(a)) continue;
      if ((a.appliesEffects ?? []).some(ehRegeneracao)) continue;
      (a.appliesEffects ??= []).push(novoApplies(ROTULO_REGENERACAO_DA_DURADOURA, {
        ...camposDaRegeneracao("hp"), durationMode: degrau("scene", n - 1), durationRounds: "1",
      }));
      curas++;
    }
    if (curas) partes.push(`quem recebe a cura ganha ${textoDaRegeneracao("hp")} por ${TEXTO_DURACAO[degrau("scene", n - 1)].toLowerCase()}`);
  }
  return partes.join("; ");
}

/** O nome da regeneração que a Magia Duradoura deixa numa magia de cura sem duração. */
export const ROTULO_REGENERACAO_DA_DURADOURA = rotuloDaRegeneracao("hp");

/** A ação cura PV (a cura dela; a sobrevida e os PM não contam)? */
function curaDeVida(a) {
  const h = String(a.heal ?? "").trim();
  if (!h || (a.healResource ?? "hp") !== "hp") return false;
  return h !== "0" || !!a.scalingHeal;
}

/** Copia uma ação com o que ela dispara antes e em cadeia nos alvos (Míssil Mágico, efeitos a mais). */
function duplicarAcao(data, a, rotulo) {
  const sys = data.system;
  const copia = copiarAcao(a);
  copia.label = rotulo;
  sys.actions.push(copia);
  for (const sub of a._antes ?? []) {
    const s2 = copiarAcao(sub);
    s2.label = `${sub.label} (${rotulo.replace(/^↳\s*/, "")})`;
    sys.actions.push(s2);
    (copia._antes ??= []).push(s2);
  }
  for (const elo of a._cadeia ?? []) {
    if (elo.targets === "own" || elo.targets === "pick") continue; // uma vez por conjuração / outras cópias
    const s2 = copiarAcao(elo.alvo);
    s2.label = `${elo.alvo.label} (${rotulo.replace(/^↳\s*/, "")})`;
    sys.actions.push(s2);
    (copia._cadeia ??= []).push({ alvo: s2, when: elo.when, targets: elo.targets });
  }
  return copia;
}

/** Velocidade: a ação a mais deixa de ser a de movimento. */
function velocidadeDa(alvo, valor, rotulo) {
  return (data) => {
    const efs = efeitosDe(data, (e) => e.fxType === "action" && e.fxTarget === "acao:movement");
    if (!efs.length) return null;
    for (const [a, e] of efs) {
      e.fxTarget = alvo;
      e.fxValue = String(valor);
      e.label = String(e.label).replace("+1 ação de movimento por turno", rotulo);
      a.label = String(a.label).replace("+1 ação de movimento por turno", rotulo);
    }
    return `${rotulo}, em vez da ação de movimento a mais`;
  };
}

/** "Corte, Perfuração e Concussão". */
const listaE = (l) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}` : l[0] ?? "");

/** Armadura Arcana: a Proteção de outro tipo de dano (troca as três ou soma uma). */
function protecaoDe(modo) {
  return (data, { escolha }) => {
    const tipo = DTYPES[escolha?.damageType] ? escolha.damageType : "fogo";
    const efs = efeitosDe(data, (e) => e.fxType === "rd");
    if (!efs.length) return null;
    const valor = String(Math.max(...efs.map(([, e]) => Number(e.fxValue) || 1)));
    const [acao, molde] = efs[0];
    const novo = { ...JSON.parse(JSON.stringify(molde)), fxTarget: tipo, fxValue: valor,
      label: String(molde.label).replace(/RD \d+ [^·]+$/, `RD ${valor} ${DTYPES[tipo].toLowerCase()}`) };
    let resumo;
    if (modo === "troca") {
      removerEfeitos(data, (e) => e.fxType === "rd");
      acao.appliesEffects.push(novo);
      resumo = `Proteção ${valor} contra ${DTYPES[tipo]}, no lugar de Corte, Perfuração e Concussão`;
    } else if (efs.some(([, e]) => e.fxTarget === tipo)) {
      return `${DTYPES[tipo]} já era protegido`;
    } else {
      acao.appliesEffects.push(novo);
      resumo = `Proteção ${valor} também contra ${DTYPES[tipo]}`;
    }
    // O nome da ação diz contra o que a Proteção vale agora.
    const tipos = acao.appliesEffects.filter((e) => e.fxType === "rd").map((e) => DTYPES[e.fxTarget] ?? e.fxTarget);
    acao.label = acao.label.replace(/Proteção \d+(?: contra [^—)]+?)?(?= —|\))/, `Proteção ${valor} contra ${listaE(tipos)}`);
    return resumo;
  };
}

/** Aumentar / Diminuir: categorias de tamanho e dados de melhoria. */
function tamanhoDe(sinal, cat, dados) {
  return (data) => {
    const efs = efeitosDe(data, (e) => e.fxType === "size" || e.fxType === "dice");
    if (!efs.length) return null;
    for (const [, e] of efs) {
      if (e.fxType === "size") {
        e.fxValue = String(sinal * cat);
        e.label = e.label.replace(/\d+ categorias?/, `${cat} categorias`);
      } else if (dados[e.fxTarget] != null) {
        e.fxValue = String(dados[e.fxTarget]);
        e.label = e.label.replace(/\d+D/, `${dados[e.fxTarget]}D`);
      }
    }
    const resumo = `${Object.entries(dados).map(([k, v]) => `${v}D em ${ATTRS[k]}`).join(", ")}; ${sinal > 0 ? "+" : "−"}${cat} categorias de tamanho`;
    for (const a of new Set(efs.map(([x]) => x))) a.label = a.label.replace(/\(toque — [^)]*\)/, `(toque — ${resumo})`);
    return resumo;
  };
}

/** Rótulos das restrições e exigências que o sistema não confere sozinho. */
const NOTA_RESTRICAO = "restrição de alvo ou de lugar — o Mestre confere (o bônus já entra na Conjuração)";

/**
 * As regras das peculiaridades do livro. Cada uma reconhece o texto (sem
 * acentos, minúsculo) e diz o que faz na magia criada:
 *   re      expressão (ou função) que reconhece o texto
 *   magia   magia de base em que a regra vale (sem acentos); sem ela, todas
 *   grupo   peculiaridades ALTERNATIVAS (só uma vale): na janela, marcar uma
 *           desmarca as outras; na criação, fica a de maior desconto
 *   fase    "antes" das metamagias (o padrão: o que elas copiam e ampliam já
 *           sai mudado) ou "depois" (custos e cópias da ação final)
 *   escolha o que o jogador escolhe ao marcar ("dtype": um tipo de dano)
 *   aplicar (data, ctx) => resumo  muda a magia; null = nada a mudar aqui
 *   resumo  o que faz, quando quem aplica é outra parte da criação
 *           (criatura invocada, sustentação)
 *   nota    só registrada: o efeito é narrativo, o Mestre arbitra
 * A primeira regra que reconhece o texto vale.
 */
export const REGRAS_PECULIARIDADES = [
  // ---- Exigências e restrições (só o bônus) -------------------------------
  { re: /^necessita de componentes/, nota: "exigência de conjuração: tenha os componentes (o bônus já entra na Conjuração)" },
  { re: /^(a magia )?(so|nao) (funciona|afeta)|^afeta apenas|^so (fica invisivel para|um tipo de criatura pode)/, nota: NOTA_RESTRICAO },

  // ---- Saeculorum ---------------------------------------------------------
  // Lentidão: a condição muda, a reação continua tirada (ou o Paralisado já tira tudo).
  { magia: "lentidao", re: /fica imobilizado e nao pode fazer reacoes/, grupo: "lentidao",
    aplicar: (data) => (trocarCondicao(data, "lento", "imobilizado")
      ? "Imobilizado (Agilidade anula) no lugar do Lento; continua sem reações" : null) },
  { magia: "lentidao", re: /fica paralisado ate o fim da cena/, grupo: "lentidao",
    aplicar: (data) => {
      if (!trocarCondicao(data, "lento", "paralisado")) return null;
      removerEfeitos(data, (e) => e.fxType === "action" && e.fxTarget === "acao:reaction");
      return "Paralisado (Agilidade anula) no lugar do Lento — o Paralisado já tira todas as ações, a reação também";
    } },
  // Velocidade: a ação a mais é outra ("em vez de movimento").
  { magia: "velocidade", re: /recebe uma reacao adicional/, grupo: "velocidade",
    aplicar: velocidadeDa("acao:reaction", 1, "+1 reação por rodada") },
  { magia: "velocidade", re: /recebe uma acao adicional/, grupo: "velocidade",
    aplicar: velocidadeDa("acao:standard", 1, "+1 ação padrão por turno") },
  { magia: "velocidade", re: /recebe um turno adicional/, grupo: "velocidade",
    aplicar: velocidadeDa("acao:turno", 1, "+1 turno por rodada: +1 de cada ação") },
  { magia: "velocidade", re: /recebe dois turnos adicionais/, grupo: "velocidade",
    aplicar: velocidadeDa("acao:turno", 2, "+2 turnos por rodada: +2 de cada ação") },
  { magia: "velocidade", re: /sofre 1 ponto de dano por rodada/,
    aplicar: (data) => {
      const efs = efeitosDe(data, (e) => e.fxType === "action");
      for (const [, e] of efs) { e.tickAmount = "1"; e.tickType = ""; e.label = `${e.label} · 1 de dano por rodada`; }
      return efs.length ? "o alvo sofre 1 de dano no começo de cada turno, enquanto a magia durar" : null;
    } },
  // Viagem Temporal: quanto tempo viaja e quanto fica.
  { magia: "viagem temporal", re: /^viajar (uma hora|um dia)/, grupo: "viagem-distancia",
    aplicar: (data, { m }) => (trocarTexto(data, "uma cena ao passado", `${m[1]} ao passado`) ? `viaja ${m[1]}, em vez de uma cena` : null) },
  { magia: "viagem temporal", re: /^duracao \((uma cena|uma hora)\)/, grupo: "viagem-duracao",
    aplicar: (data, { m }) => {
      const dur = m[1] === "uma hora" ? "Uma hora" : "Uma cena";
      data.system.duration = dur;
      anotarAcoes(data, `fica ${m[1]}`);
      return `duração: ${dur}`;
    } },

  // ---- Custos ---------------------------------------------------------------
  { re: /perde 1 ponto de vida quando (?:a )?conjura|sofre 1 ponto de dano (?:quando conjura|ao conjurar)/, fase: "depois",
    aplicar: (data) => somarCustoPV(data, 1) },
  { magia: "explodir", re: /dano final sofrido pelo conjurador aumenta para 2/, fase: "depois",
    aplicar: (data) => {
      const lista = acoesIniciais(data);
      for (const a of lista) {
        a.costHp = String(Math.max(2, Number(a.costHp) || 0));
        a.label = a.label.replace("você sofre 1 de dano final", "você sofre 2 de dano final");
      }
      return lista.length ? "você sofre 2 de dano final ao conjurar (custo de 2 PV)" : null;
    } },

  // ---- Alcance (alternativas entre si) ------------------------------------
  { re: /^alcance \(toque\)/, grupo: "alcance", aplicar: (data) => deToque(data) },
  { re: /^alcance \(emanacao\) e area \((\d+)m\)/, grupo: "alcance", aplicar: (data, { m }) => deEmanacao(data, m[1]) },
  { re: /^alcance \(emanacao\), o conjurador nao e afetado/, grupo: "alcance", aplicar: (data) => deEmanacao(data) },
  // A Barreira Arcana já é AURA desde o pedido de 20/12 (acompanha você): a
  // peculiaridade do livro que a fazia acompanhar não mudaria nada — e não é
  // oferecida, senão custaria -4 na Conjuração por nada.
  { magia: "barreira arcana", re: /^alcance \(aura\)/, grupo: "alcance", oculta: true,
    nota: "a Barreira Arcana já é aura (acompanha você)" },
  { magia: "telepatia", re: /^alcance \(5km x circulo x nivel\)/, grupo: "alcance",
    aplicar: (data, { circ }) => {
      for (const a of acoesOfensivas(data)) a.range = `${5000 * circ}*@nivel`;
      return `alcance de ${5 * circ}km × Nível`;
    } },
  { magia: "telepatia", re: /^alcance \(qualquer lugar\)/, grupo: "alcance",
    aplicar: (data) => {
      for (const a of acoesOfensivas(data)) a.range = "";
      return "alcance: qualquer lugar (sem limite)";
    } },

  // ---- Sustentação e criaturas (aplicadas mais adiante na criação) --------
  { re: /^sustentavel\s*[—-]\s*([a-z ]+?)(?:\s*\(|$)/, grupo: "sustentavel",
    resumo: (m) => `passa a ser sustentável: ${ROTULO_ACAO[custoDaConjuracao(m[1])] ?? m[1]} por turno (o vínculo na sua ficha cobra)` },
  { re: /^invoca criatura (media|grande)/, grupo: "tamanho",
    resumo: (m) => `a criatura invocada pode ser ${m[1] === "grande" ? "grande" : "média"}` },
  { re: /^aumente o desafio em \+(\d+)/, grupo: "desafio", resumo: (m) => `Desafio da criatura +${m[1]}` },
  { re: /^desafio (\d+) \+ seu nivel/, grupo: "desafio", resumo: (m) => `Desafio até ${m[1]} + Nível` },
  { magia: "invocar os mortos", re: /^uma criatura de desafio igual a (tres|quatro) vezes o seu nivel/, grupo: "desafio",
    resumo: (m) => `Desafio até ${m[1] === "tres" ? 3 : 4}× Nível` },
  { re: /nao e amigavel a ninguem/, resumo: "a criatura fica hostil a todos, fora do seu controle" },

  // ---- Por magia ------------------------------------------------------------
  { magia: "corrosao", re: /objetos dentro da area perdem 1 ponto de dureza/,
    nota: "os objetos na área perdem 1 de Dureza (o sistema não guarda a Dureza dos objetos)" },
  { magia: "rajada acida", re: /dano adicional a um tipo de criatura/,
    nota: "some +1 ao dano quando o alvo for do tipo escolhido (o sistema não conhece o tipo da criatura)" },
  { magia: "detectar", re: /./, nota: "muda o que a magia detecta — o Mestre revela" },
  { magia: "revelar passado", re: /^(meses|anos), em vez de dias/, grupo: "revelar-tempo",
    aplicar: (data, { m }) => anotarAcoes(data, `memórias de até Conjuração ${m[1]} atrás`, (a) => a.targetMode !== "self") },
  { magia: "revelar passado", re: /^o conjurador nao fica atordoado/,
    aplicar: (data, ctx) => {
      const sub = acoesDaMagia(data).find((a) => a.targetMode === "self"
        && (a.appliesEffects ?? []).some((e) => e.fxType === "condition" && e.fxTarget === "atordoado"));
      return sub && removerAcao(data, sub, { id: ctx.idBase, nome: ctx.magiaNome }) ? "você não fica atordoado (a ação em cadeia sai)" : null;
    } },
  { magia: "revelar passado", re: /^o alvo nao fica atordoado/,
    aplicar: (data) => (removerEfeitos(data, (e, a) => a.targetMode !== "self" && e.fxType === "condition" && e.fxTarget === "atordoado")
      ? "o alvo não fica atordoado" : null) },
  { magia: "revelar passado", re: /^o alvo sabe o que o conjurador esta vendo/, nota: "o alvo vê as mesmas memórias" },
  { magia: "visao futura", re: /^(cinco|sete) rolagens, em vez de tres/, grupo: "visao-futura",
    aplicar: (data, { m }) => (trocarTexto(data, /três/g, m[1]) ? `as próximas ${m[1]} rolagens` : null) },
  { magia: "esvaziar a mente", re: /fica atordoado, em vez de pasmo/,
    aplicar: (data) => (trocarCondicao(data, "pasmo", "atordoado") ? "Atordoado (Mente anula) no lugar do Pasmo" : null) },
  { magia: "controlar a terra", re: /^pode move-la depois de criada/, fase: "depois",
    aplicar: (data) => {
      const a = acoesIniciais(data).find((x) => x.targetMode !== "self");
      if (!a) return null;
      const c = copiarAcao(a);
      c.label = `${String(a.label).replace(/\s*\(.*$/, "")}: mover a terra criada (sua ação, até o alcance; Conjuração vs Agilidade de quem estiver no novo espaço)`;
      c._custoFixo = "standard";
      data.system.actions.push(c);
      return "ganha a ação de mover a terra criada (gasta a sua ação padrão, sem PM)";
    } },
  // Controlar a Água e Controlar o Ar (pedido de 14/12).
  { magia: "controlar a agua", re: /^voce pode molda-la em uma nova forma usando seu movimento/, fase: "depois",
    aplicar: (data) => remoldar(data, "a água") },
  { magia: "controlar o ar", re: /^voce pode moldar o ar em uma nova forma usando seu movimento/, fase: "depois",
    aplicar: (data) => remoldar(data, "o ar") },
  { magia: "controlar a agua", re: /^quando voce a move para espacos ocupados, voce pode escolher empurrar/, fase: "depois",
    aplicar: (data) => {
      // A alternativa ao "envolvido pela água": quem estava no espaço moldado
      // rola Força — e quem falha sai do espaço (para longe de você).
      const a = data.system.actions.find((x) => /quem estava no espaço moldado/.test(x.label ?? ""));
      if (!a) return null;
      const c = copiarAcao(a);
      c.label = "↳ Controlar a Água — empurrar para fora quem estava no espaço moldado: Conjuração vs Força (no lugar de envolvê-lo)";
      c.defenseAttr = "forca";
      c.appliesEffects = [];
      c.movement = { enabled: true, kind: "push", who: "targets", distance: "1.5", lateralSide: "right", ignoreWalls: false, snap: true };
      data.system.actions.splice(data.system.actions.indexOf(a) + 1, 0, c);
      return "ganha a escolha de empurrar para fora quem estava no espaço moldado (Conjuração vs Força), no lugar de envolvê-lo";
    } },
  { magia: "controlar a agua", re: /^a magia so assume uma forma/,
    nota: "a magia só assume uma forma: escolha qual ao conjurá-la pela primeira vez e use só a ação dela (o Mestre confere)" },
  { magia: "controlar o ar", re: /^a magia so assume uma forma/,
    nota: "a magia só assume uma forma: escolha qual ao conjurá-la pela primeira vez e use só a ação dela (o Mestre confere)" },
  { magia: "forca da natureza", re: /^adiciona (um segundo efeito|dois efeitos)/, grupo: "terrenos",
    nota: "acrescente o dano e a condição do outro terreno à mão (a ação traz o dano de 1)" },
  { magia: "forca da natureza", re: /^o terreno afeta voce/,
    aplicar: (data) => {
      const lista = acoesDaMagia(data).filter((a) => a.persistArea);
      for (const a of lista) { a.persistAffectsSelf = true; a.includeSelf = true; }
      return lista.length ? "a área também afeta você" : null;
    } },
  { magia: "invocar plantas", re: /^os frutos curam\/causam (\d+)/, grupo: "frutos",
    nota: "os frutos curam ou causam esse dano, em vez de 1 (registre na ficha dos frutos)" },
  { magia: "missil magico", re: /^(1|2) (?:missil|misseis) adiciona(?:l|is)/, grupo: "misseis", fase: "depois",
    aplicar: (data, { m }) => {
      const n = Number(m[1]);
      const principais = acoesIniciais(data).filter((a) => a.targetMode === "target" && causaDanoDeVida(a));
      if (!principais.length) return null;
      for (const a of principais) {
        for (let k = 1; k <= n; k++) {
          const c = duplicarAcao(data, a, `↳ ${a.label.replace(/^↳\s*/, "")} — ${k + 1}º míssil`);
          encadear([a], c, "always", "pick");
        }
      }
      return `${n + 1} mísseis por conjuração: ao conjurar, escolha o alvo de cada um a mais (pode ser o mesmo)`;
    } },
  { magia: "armadura arcana", re: /^outro tipo de dano/, escolha: "dtype", aplicar: protecaoDe("troca") },
  { magia: "armadura arcana", re: /^um tipo de dano adicional/, escolha: "dtype", aplicar: protecaoDe("soma") },
  { re: /^alvo muda de conjurador para criatura/, aplicar: (data) => paraCriatura(data) },
  { magia: "escudo arcano", re: /^bloqueia magias esquivaveis/,
    nota: "o escudo bloqueia também as magias que só se esquivam (escolha Bloqueio na defesa)" },
  { magia: "relampago", re: /^aumentar a distancia entre os alvos secundarios/,
    aplicar: (data) => {
      // O RAIO EM VOLTA DO ALVO (pedido de 29/12) vai 1m além: a área dele
      // cresce 1m (numa grade de 1,5m, mais uma casa em volta).
      if (!data.system.actions.some((a) => a._emVolta === "magia")) return "os alvos secundários podem estar 1m mais longe do primário";
      data._emVoltaExtra = (data._emVoltaExtra ?? 0) + 1;
      return "o raio atinge também quem estiver até 1m além das casas em volta do alvo";
    } },
  { magia: "combustao", re: /perdem todos os dados de melhoria em acoes fisicas/,
    aplicar: (data) => somarLembrete(data, "Sem dados de melhoria em ações físicas (Vigor anula)", { resist: "vigor" }) },
  { magia: "imagem ilusoria", re: /^a imagem tem cheiro/, nota: "a imagem também tem cheiro" },
  { magia: "imagem ilusoria", re: /^a imagem se movimenta/, nota: "a imagem se move (arraste a área dela no mapa)" },
  { magia: "imagem ilusoria", re: /^a imagem possui tangibilidade/, nota: "a imagem pode ser tocada (quem interage ainda rola Percepção contra a Conjuração)" },
  { magia: "invisibilidade", re: /^o alvo pode se mover (ou atacar )?sem cancelar/, grupo: "invisibilidade",
    aplicar: (data, { m }) => {
      const rot = m[1] ? "Invisível (não cancela ao mover nem ao atacar)" : "Invisível (cancela ao atacar; mover não cancela)";
      const efs = efeitosDe(data, (e) => e.fxType === "condition" && e.fxTarget === "invisivel");
      for (const [, e] of efs) e.label = rot;
      return efs.length ? `${m[1] ? "mover e atacar" : "mover"} não cancela a invisibilidade` : null;
    } },
  // Conjurar equipamentos (07/12): o número de objetos da ação que os faz surgir.
  { magia: "criar", re: /^cria ate (\d) objetos/, grupo: "criar", aplicar: (data, { m }) => {
    for (const a of data.system.actions) if ((a.itemSummons ?? []).length) a.itemSummonCount = m[1];
    return anotarAcoes(data, `até ${m[1]} objetos`);
  } },
  { magia: "reparar", re: /^repara (\d+) pontos/, grupo: "reparar",
    aplicar: (data, { m }) => {
      const lista = acoesDaMagia(data).filter((a) => (a.heal ?? "") !== "");
      for (const a of lista) { a.heal = m[1]; a.label = a.label.replace(/recupera 1 de Dureza/, `recupera ${m[1]} de Dureza`); }
      return lista.length ? `repara ${m[1]} pontos de base (+1 a cada 2 acima de 10)` : null;
    } },
  { magia: "forma eterea", re: /^o alvo nao provoca reacoes de ataque/,
    aplicar: (data) => {
      const efs = efeitosDe(data, (e) => e.fxTarget === "intangivel");
      for (const [, e] of efs) e.label = `${e.label} — não provoca reações de ataque ao se mover`;
      return efs.length ? "o alvo não provoca reações de ataque quando se move" : null;
    } },
  { magia: "invocar", re: /^o objeto encantado te da \+(\d)/, grupo: "objeto",
    aplicar: (data, { m }) => {
      // O bônus do objeto mira o item (sistema de 07/12): o valor também muda.
      for (const a of data.system.actions) {
        for (const e of a.appliesEffects ?? []) if (e.fxType === "bonus" && String(e.fxTarget ?? "").startsWith("item:")) e.fxValue = m[1];
      }
      return trocarTexto(data, /\+1 nas rolagens/g, `+${m[1]} nas rolagens`) ? `o objeto invocado dá +${m[1]}` : null;
    } },
  { magia: "teletransporte", re: /^teleporta o alvo para (qualquer lugar do mesmo plano|outro plano)/, grupo: "teletransporte",
    aplicar: (data, { m }) => anotarAcoes(data, `ou para ${m[1] === "outro plano" ? "outro plano" : "qualquer lugar do mesmo plano"} que você já visitou: fora do mapa, com o Mestre`) },
  { magia: "luz", re: /^o alvo pode ser uma criatura/,
    aplicar: (data) => (trocarTexto(data, "num objeto que alguém carrega, ou numa criatura com a peculiaridade: quem o leva ilumina",
      "numa criatura, ou num objeto que alguém carrega: o alvo ilumina") ? "o alvo pode ser uma criatura" : null) },
  { magia: "luz", re: /^(revela criaturas escondidas|criaturas invisiveis se tornam visiveis)/,
    nota: "o Mestre revela as criaturas na luz (o sistema não tira o Oculto/Invisível sozinho)" },
  { magia: "rajada cromatica", re: /^a rolagem no dado, para cada criatura, aumenta (\d)/, grupo: "cromatica",
    aplicar: (data, { m }) => anotarAcoes(data, `+${m[1]} no dado de cada criatura`) },
  { magia: "aumentar", re: /^aumenta em 2 categorias/, grupo: "aumentar", aplicar: tamanhoDe(1, 2, { forca: 1, vigor: 2 }) },
  { magia: "aumentar", re: /^aumenta em 3 categorias/, grupo: "aumentar", aplicar: tamanhoDe(1, 3, { forca: 2, vigor: 2 }) },
  { magia: "diminuir", re: /^diminui em 2 categorias/, grupo: "diminuir",
    aplicar: (data) => { const r = tamanhoDe(-1, 2, { agilidade: 1 })(data); trocarTexto(data, /1D Agilidade( \(Vigor anula\))?$/, "1D Agilidade (2D para se esconder)$1"); return r && `${r}; 2D para se esconder`; } },
  { magia: "diminuir", re: /^diminui em 3 categorias/, grupo: "diminuir",
    aplicar: (data) => { const r = tamanhoDe(-1, 3, { agilidade: 2 })(data); trocarTexto(data, /2D Agilidade( \(Vigor anula\))?$/, "2D Agilidade (e para se esconder)$1"); return r && `${r}; 2D para se esconder`; } },
  { magia: "empurrao cinetico", re: /^alvos de tamanho medio ou menor sao tambem derrubados/,
    aplicar: (data) => somarCondicao(data, "caido", { rotulo: "Caído (só quem é Médio ou menor)" }) },
  { magia: "telecinesia", re: /^voce pode mover o alvo (\d+)m/, grupo: "telecinesia",
    aplicar: (data, { m }) => {
      const lista = acoesDaMagia(data).filter((a) => a.movement?.enabled);
      for (const a of lista) a.movement.distance = m[1];
      return lista.length ? `move o alvo até ${m[1]}m` : null;
    } },
  { magia: "telecinesia", re: /^criaturas no trajeto/, nota: "quem estiver no caminho esquiva da magia ou cai (role à mão)" },
  { magia: "telepatia", re: /^o alvo nao pode responder/,
    aplicar: (data) => (trocarTexto(data, "o alvo responde se passar em Mente Normal", "o alvo não pode responder") ? "o alvo não pode responder" : null) },
  { magia: "telepatia", re: /^voce nao precisa ter tido dialogo/, nota: "não precisa ter falado com o alvo antes" },
  { magia: "invocar os mortos", re: /^traz o alvo de volta a vida com todos os pontos de vida/,
    aplicar: (data) => (trocarTexto(data, "com metade dos PV", "com todos os PV") ? "volta com todos os PV" : null) },
  { magia: "invocar os mortos", re: /^necessita apenas de parte do corpo/, nota: "basta parte do corpo da criatura" },
  { magia: "toque vampirico", re: /recupera seus pontos de magia, em vez dos pontos de vida/, fase: "depois",
    aplicar: (data) => {
      const lista = data.system.actions.filter((a) => a.drain?.enabled);
      for (const a of lista) a.drain.resource = "mp";
      return lista.length ? "o dreno devolve PM, em vez de PV" : null;
    } },
  { magia: "toque vampirico", re: /^(voce recupera pontos de magia igual|um aliado ate 5m)/,
    nota: "o sistema drena um recurso só, para quem conjura: acerte os PM (ou os do aliado) à mão" },
  { magia: "replicar", re: /^a criatura recebe \+(\d) para rolagens da acao repetida/, grupo: "replicar",
    aplicar: (data, { m }) => {
      const lista = acoesDaMagia(data).filter((a) => a.targetMode === "target");
      // A ação se repete agora: o bônus dura 1 TURNO (sistema de 14/12) — com
      // 1 rodada, valia em tudo o que a criatura rolasse até a vez dela voltar.
      for (const a of lista) (a.appliesEffects ??= []).push(novoApplies(`+${m[1]} na ação repetida (Replicar)`, {
        fxType: "bonus", fxTarget: "all", fxValue: m[1], durationMode: "turns", durationRounds: "1" }));
      return lista.length ? `a criatura ganha +${m[1]} nas rolagens da ação repetida (neste turno)` : null;
    } },
  { magia: "simular", re: /^voce recebe \+(\d) para a rolagem da acao copiada/, grupo: "simular",
    aplicar: (data, { m }) => {
      const lista = acoesDaMagia(data).filter((a) => a.targetMode === "self");
      for (const a of lista) (a.appliesEffects ??= []).push(novoApplies(`+${m[1]} na ação copiada (Simular)`, {
        fxType: "bonus", fxTarget: "all", fxValue: m[1], durationMode: "turns", durationRounds: "1" }));
      return lista.length ? `você ganha +${m[1]} na rolagem da ação copiada (neste turno)` : null;
    } },
  { magia: "simular", re: /falha critica, voce fica atordoado/,
    nota: "numa falha crítica nessa reação, você fica Atordoado até o fim da cena (Mente anula): marque à mão" },
  { magia: "transmutar criatura", re: /^o desafio da transmutacao completa aumenta em \+(\d)/, grupo: "desafio-transmutacao",
    aplicar: (data, { m }) => {
      const lista = acoesQueTransformam(acoesDaMagia(data));
      for (const a of lista) a.label = a.label.replace("Desafio até 2× Nível", `Desafio até 2× Nível +${m[1]}`);
      return lista.length ? `a transmutação completa vai até uma criatura de Desafio 2× Nível +${m[1]}` : null;
    } },
  { magia: "transmutar criatura", re: /^apenas parcial/,
    aplicar: (data) => {
      const tirar = new Set(acoesQueTransformam(acoesDaMagia(data)));
      if (!tirar.size) return null;
      data.system.actions = data.system.actions.filter((a) => !tirar.has(a));
      trocarTexto(data, "troca um traço do alvo", "troca um traço do alvo (+2 nos Pontos de Criação da outra criatura)");
      return "só a transmutação parcial (a completa sai da magia), com +2 nos Pontos de Criação do traço";
    } },
  { magia: "transmutar criatura", re: /^o alvo recebe o traco da outra criatura sem ter que perder/,
    aplicar: (data) => {
      const n = trocarTexto(data, "troca um traço do alvo", "o alvo ganha um traço de outra criatura (sem perder um seu)")
        + trocarTexto(data, "Transmutado: um traço trocado", "Transmutado: um traço a mais");
      return n ? "na parcial, o alvo ganha o traço sem perder um seu" : null;
    } },
  { magia: "transmutar criatura", re: /./, nota: "muda o que a transmutação permite — o Mestre confere" },
  { magia: "transmutar materia", re: /^dureza anterior/, grupo: "dureza", nota: "a Dureza muda até esse tanto a cada 2 pontos acima" },
  { magia: "moldar objeto", re: /^aumenta ou diminui \d pontos de peso/, grupo: "peso", nota: "o peso muda até esse tanto a cada 2 pontos acima" },
  { magia: "chama sagrada", re: /^o alvo perde (\d) pontos de corrupcao/, grupo: "corrupcao",
    nota: "a criatura perde esses pontos de Corrupção, em vez de 1 (à mão)" },
  { magia: "imitar sons", re: /^se usado para imitar a voz/,
    nota: "o bônus social vale com quem ouve a voz imitada (some à mão)" },
  { magia: "silencio", re: /^magias compostas pela palavra sonigu/, grupo: "silencio",
    nota: "as magias de sonigu também funcionam na área (todas, ou só as suas)" },
  { magia: "aumento arcano", re: /^o alvo recebe (dois|tres) efeitos/, grupo: "aumento", fase: "depois",
    aplicar: (data, { m }) => {
      // A ação dos benefícios pergunta quais entram (caixa de escolha do
      // sistema, 29/11): marque até N. A sobrevida, que rola à parte, ganha
      // a cópia "efeito a mais" (sem PM e sem ação) para ser um dos N.
      const [n, mais] = m[1] === "tres" ? ["três", "dois"] : ["dois", "um"];
      const inic = acoesIniciais(data);
      const escolha = inic.filter((a) => a.applyAllEffects === false && (a.appliesEffects ?? []).length > 1);
      const sobrevida = inic.filter((a) => a.healResource === "hpTemp");
      if (!escolha.length) return null;
      for (const a of escolha) {
        a.label = a.label.replace(/escolha o benefício/, `marque até ${n} benefícios`);
      }
      for (const a of sobrevida) {
        duplicarAcao(data, a, `↳ ${a.label.replace(/^↳\s*/, "")} — como efeito a mais da mesma conjuração (sem PM)`);
      }
      return `${n} efeitos por conjuração: na caixa, marque até ${n} benefícios${sobrevida.length ? ` — ou ${mais} e a sobrevida, no botão "efeito a mais" (sem PM e sem ação)` : ""}`;
    } },
  { magia: "melhoria arcana", re: /^sempre que o alvo rolar (1 ou 2|1) em um dado/, grupo: "melhoria",
    aplicar: (data, { m }) => {
      const efs = efeitosDe(data, (e) => e.fxType === "dice");
      const doisTambem = m[1] === "1 ou 2";
      // Um por atributo, ao lado do 1D dele: na caixa de escolha, marque o
      // 1D e a re-rolagem do mesmo atributo.
      for (const [a, e] of efs) {
        a.appliesEffects.push(novoApplies(`Melhoria Arcana: re-rola os 1${doisTambem ? " e os 2" : ""} em ${ATTRS[e.fxTarget] ?? e.fxTarget} (marque junto do 1D)`, {
          fxType: "reroll1", fxTarget: e.fxTarget, fxValue: "1", fxAll: true, durationMode: e.durationMode,
        }));
      }
      return efs.length ? (doisTambem ? "re-rola os 1 nas rolagens do atributo (o sistema só re-rola o 1; o 2, à mão)"
        : "re-rola os 1 nas rolagens do atributo") : null;
    } },
  { magia: "cegueira", re: /^e necessario ser bem sucedido em uma rolagem de mente( e de vigor)?/, grupo: "cegueira",
    aplicar: (data, { m }) => {
      const extra = m[1] ? "Mente e Vigor" : "Mente";
      const efs = efeitosDe(data, (e) => e.fxTarget === "cego");
      for (const [, e] of efs) e.label = `Cego (Percepção anula; para anular, também ${extra})`;
      return efs.length ? `para anular, também ${extra}: o sistema rola a Percepção sozinho — quando ela passar, role ${extra} à mão (se falhar, o Cego volta)` : null;
    } },
  { magia: "escuridao", re: /^a area da magia se torna tambem terreno dificil/,
    aplicar: (data) => {
      const lista = acoesDaMagia(data).filter((a) => a.persistArea);
      for (const a of lista) (a.appliesEffects ??= []).push(novoApplies("Lento — terreno difícil (dentro da área)", {
        fxType: "condition", fxTarget: "lento", durationMode: "rounds", durationRounds: "1" }));
      return lista.length ? "a área é terreno difícil: quem está nela fica Lento" : null;
    } },
  { magia: "tempestade mental", re: /^o alvo cai no chao/, aplicar: (data) => somarCondicao(data, "caido", { rotulo: "Caído" }) },
  { magia: "curar", re: /^o alvo recebe regeneracao ate o fim da cena/,
    aplicar: (data) => {
      const lista = acoesDaMagia(data).filter((a) => (a.heal ?? "") !== "");
      for (const a of lista) (a.appliesEffects ??= []).push(novoApplies(rotuloDaRegeneracao("hp"), camposDaRegeneracao("hp")));
      return lista.length ? `o alvo recebe ${textoDaRegeneracao("hp")} até o fim da cena` : null;
    } },
  { magia: "restaurar", re: /^determine dois tipos de condicoes/,
    aplicar: (data) => (trocarTexto(data, "do tipo de condição", "de dois tipos de condição")
      ? "marque os efeitos negativos de dois tipos de condição, em vez de um" : null) },
  { magia: "restaurar", re: /^finaliza todas as condicoes negativas/,
    aplicar: (data) => {
      // A dissipação do sistema (29/11) pela CLASSE: todo efeito negativo de
      // quem estiver na área sai, sem caixa para marcar.
      const lista = acoesDaMagia(data).filter((a) => a.targetMode !== "self");
      for (const a of lista) {
        a.removesEffects = [regraDeAnular({ mode: "all", polarity: "negative" })];
        a.label = a.label.replace(/ — marque os efeitos negativos[^)]*/, " — encerra todos os efeitos negativos");
      }
      return lista.length ? "encerra todos os efeitos negativos dos aliados na área, sem perguntar" : null;
    } },
  { magia: "reviver", re: /^traz o alvo de volta a vida com metade dos pontos de vida/, grupo: "reviver-pv",
    aplicar: (data) => (trocarTexto(data, "volta com 1 PV", "volta com metade dos PV — o sistema cura 1: acerte") ? "volta com metade dos PV (acerte os PV à mão: o sistema cura 1)" : null) },
  { magia: "reviver", re: /^traz o alvo de volta com todos os pontos de vida/, grupo: "reviver-pv",
    aplicar: (data) => {
      const lista = acoesDaMagia(data).filter((a) => (a.heal ?? "") !== "");
      for (const a of lista) a.heal = "999";
      trocarTexto(data, "volta com 1 PV", "volta com todos os PV");
      return lista.length ? "volta com todos os PV" : null;
    } },
  { magia: "reviver", re: /^traz de volta um alvo que tenha morrido ha uma quantidade de (semanas|anos)/, grupo: "reviver-tempo",
    aplicar: (data, { m }) => (trocarTexto(data, "Nível dias", `Nível ${m[1]}`) ? `morto há até Nível ${m[1]}` : null) },
  { magia: "reviver", re: /^traz o alvo de volta(, mesmo que so haja parte do corpo| necessitando apenas de um objeto pessoal)/, grupo: "reviver-corpo",
    nota: "basta parte do corpo (ou um objeto pessoal) do alvo" },

  // ---- Genéricas: condição e dano contínuo a mais -------------------------
  { re: danoContinuoDoTexto,
    aplicar: (data, { m }) => {
      const tipo = m[1];
      const resist = anulaCom(m[0]) ?? "vigor";
      const nome = rotuloDoContinuo(tipo, resist);
      const lista = acoesOfensivas(data);
      for (const a of lista) {
        (a.appliesEffects ??= []).push(novoApplies(nome, {
          fxType: "condition", fxTarget: "dano_continuo", durationMode: "scene",
          resist: true, resistAttr: resist, resistVsCast: rola(a), resistDc: rola(a) ? "0" : "10",
          tickAmount: "1", tickType: tipo,
        }));
      }
      return lista.length ? nome : null;
    } },
  { re: condicaoDoTexto, grupo: (m) => (ESCADA[m[1]] ? `cond-${ESCADA[m[1]]}` : null),
    aplicar: (data, { m }) => {
      const cond = m[1];
      let resist = anulaCom(m[0]);
      let rotulo = null;
      // "enquanto estiver sofrendo dano contínuo": anula-se como o dano contínuo.
      if (/enquanto estiver sofrendo dano continuo/.test(m[0])) {
        const dc = efeitosDe(data, (e) => e.fxTarget === "dano_continuo")[0]?.[1];
        resist = dc?.resist ? dc.resistAttr : (resist ?? "vigor");
        rotulo = `${ROTULO_COND[cond]} (enquanto sofrer o dano contínuo; ${ATTRS[resist]} anula)`;
      }
      return somarCondicao(data, cond, { resist, rotulo });
    } },
];

/**
 * A regra de uma peculiaridade (a primeira que a reconhece), com o que o
 * texto casou e o grupo de alternativas dela.
 * @param {string} texto  o texto da peculiaridade
 * @param {string} magia  o nome da magia de base
 * @returns {{regra:object, m:Array, grupo:(string|null)}|null}
 */
export function regraDaPeculiaridade(texto, magia = "") {
  const t = semAcento(texto);
  const nome = semAcento(magia);
  for (const regra of REGRAS_PECULIARIDADES) {
    if (regra.magia && regra.magia !== nome) continue;
    const m = typeof regra.re === "function" ? regra.re(t) : t.match(regra.re);
    if (!m) continue;
    if (m.input === undefined) m.input = t;
    const grupo = typeof regra.grupo === "function" ? regra.grupo(m) : (regra.grupo ?? null);
    return { regra, m, grupo };
  }
  return null;
}

/** A peculiaridade muda a magia criada (⚙) ou só fica registrada (✎)? */
export function peculiaridadeMuda(texto, magia = "") {
  const r = regraDaPeculiaridade(texto, magia)?.regra;
  return !!(r && (r.aplicar || r.resumo));
}

/**
 * Das peculiaridades ALTERNATIVAS (o mesmo grupo), só a de maior desconto
 * vale — no bônus e no efeito. A ordem do livro se mantém.
 */
export function semAlternativasRepetidas(pecs, magia = "") {
  const grupoDe = (p) => p.grupo ?? regraDaPeculiaridade(p.texto, magia)?.grupo ?? null;
  const melhor = new Map();
  for (const p of pecs) {
    const g = grupoDe(p);
    if (!g) continue;
    const atual = melhor.get(g);
    if (!atual || -p.mod > -atual.mod) melhor.set(g, p);
  }
  return pecs.filter((p) => { const g = grupoDe(p); return !g || melhor.get(g) === p; });
}

/**
 * Aplica as peculiaridades de uma fase ("antes" ou "depois" das metamagias).
 * @returns {Map<object,string|null>} peculiaridade → o que fez (null: nada a mudar)
 */
function aplicarPeculiaridades(data, pecs, fase, ctx, mudancas = null) {
  const feitas = new Map();
  for (const p of pecs) {
    const r = regraDaPeculiaridade(p.texto, ctx.magiaNome);
    if (!r?.regra.aplicar || (r.regra.fase ?? "antes") !== fase) continue;
    const escolha = p.escolha && typeof p.escolha === "object" ? p.escolha : {};
    // Um retrato antes e outro depois: o que ela mudou NESTA magia (descrição).
    const retrato = mudancas ? retratoDaMagia(data) : null;
    feitas.set(p, r.regra.aplicar(data, { ...ctx, m: r.m, escolha }) ?? null);
    if (mudancas) mudancas.set(p, mudancasDesde(retrato, data));
  }
  return feitas;
}

/**
 * O que cada peculiaridade escolhida fez — para a descrição e a receita.
 * Sem resumo próprio da regra, o que mudou nas ações (`mudancas`) explica.
 */
function efeitoDasPeculiaridades(pecs, feitas, magia, mudancas = null) {
  return pecs.map((p) => {
    const r = regraDaPeculiaridade(p.texto, magia);
    const regra = r?.regra;
    if (regra?.aplicar) {
      const resumo = feitas.get(p);
      if (resumo) return { p, aplicada: true, efeito: resumo };
      const viu = mudancas?.get(p) ?? [];
      if (viu.length) return { p, aplicada: true, efeito: viu.join("; ") };
      return { p, aplicada: false, efeito: regra.nota ?? "não muda nada nesta magia (registrada)" };
    }
    if (regra?.resumo) return { p, aplicada: true, efeito: typeof regra.resumo === "function" ? regra.resumo(r.m) : regra.resumo };
    return { p, aplicada: false, efeito: regra?.nota ?? "efeito narrativo — o Mestre arbitra" };
  });
}

/* ------------------------------------------------------------------ */
/*  Descrição explicada da magia criada (13/12)                        */
/* ------------------------------------------------------------------ */
/*
 * A descrição da magia criada explica a magia FINAL: as características
 * (conjuração, alvo, área, alcance, duração) com o que as metamagias e as
 * peculiaridades mudaram, o que cada ação faz, a soma das peculiaridades na
 * rolagem e, uma a uma, o que cada metamagia e cada peculiaridade mudou
 * NESTA magia — um retrato da magia antes e outro depois de cada uma,
 * comparados.
 */

/** 1.5 → "1,5"; 2 → "2". */
function numeroLegivel(n) {
  return String(Math.round(Number(n) * 100) / 100).replace(".", ",");
}

/** +2 / −4 — o sinal de menos tipográfico, para ler ao lado do +. */
export function comSinal(n) {
  const v = Number(n) || 0;
  return v < 0 ? `−${numeroLegivel(-v)}` : `+${numeroLegivel(v)}`;
}

/**
 * Avalia uma fórmula de metros com o Nível dado: só números, @nivel, + − × ÷
 * e parênteses (o resto: null) — para dizer "12m × Nível" de "2*(6*@nivel)"
 * sem executar texto.
 */
function avaliarMetros(f, nivel) {
  const s = String(f ?? "").replace(/\s+/g, "").replace(/@nivel/g, "N").replace(/,/g, ".");
  if (!s || /[^\d.N+\-*/()]/.test(s)) return null;
  let i = 0;
  const numero = () => {
    const m = s.slice(i).match(/^(?:\d+(?:\.\d+)?|\.\d+)/);
    if (!m) return null;
    i += m[0].length;
    return Number(m[0]);
  };
  let soma;
  const fator = () => {
    if (s[i] === "-") { i++; const v = fator(); return v == null ? null : -v; }
    if (s[i] === "+") { i++; return fator(); }
    if (s[i] === "(") {
      i++;
      const v = soma();
      if (v == null || s[i] !== ")") return null;
      i++;
      return v;
    }
    if (s[i] === "N") { i++; return nivel; }
    return numero();
  };
  const produto = () => {
    let v = fator();
    while (v != null && (s[i] === "*" || s[i] === "/")) {
      const op = s[i++];
      const w = fator();
      if (w == null || (op === "/" && w === 0)) return null;
      v = op === "*" ? v * w : v / w;
    }
    return v;
  };
  soma = () => {
    let v = produto();
    while (v != null && (s[i] === "+" || s[i] === "-")) {
      const op = s[i++];
      const w = produto();
      if (w == null) return null;
      v = op === "+" ? v + w : v - w;
    }
    return v;
  };
  const v = soma();
  return v != null && i === s.length && Number.isFinite(v) ? v : null;
}

const maiuscula = (s) => (s ? s[0].toUpperCase() + s.slice(1) : "");
/** "Uma criatura" → "uma criatura" (no meio da frase). */
const noMeio = (s) => (s && /^[A-ZÁ-Ú][a-zà-ú]/.test(s) && !/^(Mente|Nível|Vigor|Força|Agilidade|Percepção)\b/.test(s) ? s[0].toLowerCase() + s.slice(1) : s ?? "");

/** "Teletransporte num alvo involuntário — Conjuração vs Vigor (toque…)" → "Teletransporte num alvo involuntário". */
function rotuloCurto(label) {
  let s = String(label ?? "").replace(/^↳\s*/, "");
  while (/\([^()]*\)/.test(s)) s = s.replace(/\s*\([^()]*\)/g, "");
  return s.split(" — ")[0].trim() || String(label ?? "").replace(/^↳\s*/, "");
}

/** Um alcance de toque: vazio, zero ou até 1,5m (o adjacente). */
function ehToque(r) {
  const s = String(r ?? "").trim();
  if (!s || s === "0") return true;
  const v1 = avaliarMetros(s, 1);
  const v20 = avaliarMetros(s, 20);
  return v1 != null && v20 != null && v1 <= 1.5 && v20 <= 1.5;
}

const QUEM_NA_AREA = { allies: "Os aliados", enemies: "Os inimigos" };

/**
 * Alcance, área e alvo de uma ação, legíveis — os campos da ficha da magia.
 * O alvo de uma ação de alvo é o do livro (`alvoDoLivro`); a Múltipla diz
 * quantos.
 */
function formaDaAcao(a, alvoDoLivro = "") {
  const r = String(a?.range ?? "").trim();
  const toque = ehToque(r);
  const quem = QUEM_NA_AREA[a?.areaFilter] ?? "Todos";
  const sorteio = a?.randomTarget ? " (sorteado)" : "";
  const largura = metrosLegiveis(String(a?.lineWidth ?? "").trim() || "1.5");
  switch (a?.targetMode) {
    case "self": return { alcance: "Pessoal", area: "", alvo: "Você" };
    case "none": return { alcance: r && r !== "0" ? metrosLegiveis(r) : "", area: "", alvo: "" };
    case "aura": return { alcance: "Emanação", area: `${metrosLegiveis(a.area)} de raio, à sua volta`, alvo: `${quem} à sua volta${sorteio}` };
    case "area": return { alcance: toque ? "Toque" : metrosLegiveis(r), area: `${metrosLegiveis(a.area)} de raio`, alvo: `${quem} na área${sorteio}` };
    case "line": return { alcance: metrosLegiveis(r), area: `Linha de ${largura} de largura, saindo de você`, alvo: `${quem} na linha${sorteio}` };
    case "cone": return { alcance: metrosLegiveis(r), area: `Cone de ${String(a.coneAngle ?? "").trim() || "45"}°, saindo de você`, alvo: `${quem} no cone${sorteio}` };
    case "lineCustom": return { alcance: toque ? "Toque" : metrosLegiveis(r), area: `Linha de ${metrosLegiveis(a.area)} × ${largura}`, alvo: `${quem} na linha${sorteio}` };
    default: {
      const n = Number(a?._copias ?? 0);
      return { alcance: toque ? "Toque" : metrosLegiveis(r), area: "",
               alvo: `${alvoDoLivro || "Um alvo"}${sorteio}${n ? ` — até ${n + 1} alvos por conjuração (Magia Múltipla)` : ""}` };
    }
  }
}

/** As ações que a magia dispara sozinha (antes, em cadeia, cópias) — não são usadas à parte. */
function acoesInternas(data) {
  const acoes = data.system.actions;
  const disparadas = new Set();
  for (const a of acoes) {
    for (const sub of a._antes ?? []) disparadas.add(sub);
    for (const elo of a._cadeia ?? []) disparadas.add(elo.alvo);
    for (const r of [...(a.chainActions ?? []), ...(a.preActivations ?? [])]) {
      const partes = String(r?.ref ?? "").split("|");
      if (partes[0] === "action" && acoes[Number(partes[2])]) disparadas.add(acoes[Number(partes[2])]);
    }
  }
  // "↳" no rótulo é a convenção do compêndio para o que vem junto de outra
  // ação, sem gastar a rodada (Controlar a Água: quem estava no espaço moldado).
  return new Set(acoes.filter((a) => a._interna || a._copiaDe || disparadas.has(a) || /^↳/.test(a.label ?? "")));
}

/**
 * Alcance, área e alvo da magia pelas ações que se usam (das que já estavam
 * na magia de base, `daBase`): os valores diferentes, juntos.
 */
function slotsDaMagia(data, internas, alvoDoLivro, daBase = null) {
  const todas = data.system.actions;
  let uso = todas.filter((a) => !internas.has(a) && (!daBase || daBase.has(a)));
  if (!uso.length) uso = todas.filter((a) => !internas.has(a)).slice(0, 1);
  if (!uso.length) uso = todas.slice(0, 1);
  const formas = uso.map((a) => formaDaAcao(a, alvoDoLivro));
  const juntar = (k) => [...new Set(formas.map((f) => f[k]).filter(Boolean))].join(" / ");
  return { alcance: juntar("alcance"), area: juntar("area"), alvo: juntar("alvo") };
}

const ROTULO_RECURSO = { hp: "PV", mp: "PM", heroic: "pontos heroicos", hpTemp: "de sobrevida" };
const VERBO_DO_MOVIMENTO = { teleport: "teleporta", push: "empurra", pull: "puxa", lateral: "desloca", place: "move" };
const rotuloAtributo = (k) => ATTRS[k] ?? BONUS_TARGETS[k] ?? (k ? maiuscula(String(k)) : "");

/** "Fogo +3 (+1 a cada 2 acima da defesa)", "Fogo 2 (fixo)", "Dano Final 2" — `curto`: sem a explicação do escalonado. */
function danoLegivel(a, { curto = false } = {}) {
  const valor = String(a?.damage ?? "").trim();
  if (a?.damageType === "final") return `Dano Final ${valor}${curto ? "" : " (ignora a Proteção)"}`;
  const tipo = DTYPES[a?.damageType] ?? a?.damageType ?? "";
  const recurso = a?.damageResource && a.damageResource !== "hp" ? ` nos ${ROTULO_RECURSO[a.damageResource] ?? a.damageResource}` : "";
  if (a?.scalingDamage) return `${tipo} +${valor}${recurso}${curto ? "" : " (+1 a cada 2 acima da defesa)"}`;
  return `${tipo} ${valor}${recurso} (fixo)`;
}

/** "2 PV (+1 a cada 2 acima)". */
function curaLegivel(a) {
  const v = String(a?.heal ?? "").trim();
  if (!v || v === "0") return "";
  return `${v} ${ROTULO_RECURSO[a.healResource] ?? "PV"}${a.scalingHeal ? " (+1 a cada 2 acima)" : ""}`;
}

/** "Conjuração contra Esquiva ou Bloqueio", "Conjuração contra 10" — vazio quando não rola. */
function rolagemLegivel(a) {
  const contraDefesa = !!a?.canRoll && !["self", "none"].includes(a?.targetMode);
  const contraCd = !!a?.vsDifficulty;
  const quem = rotuloAtributo(a?.rollAttr || "conjuracao");
  if (!contraDefesa && !contraCd) return a?.canRoll ? quem : "";
  const defesa = [a.defenseAttr, a.defenseAttr2].filter(Boolean).map(rotuloAtributo).join(" ou ") || "a defesa do alvo";
  const cd = [String(a.fixedDifficulty ?? "").trim() || "8",
              a.difficultyAttr && a.difficultyAttr !== "nenhum" ? rotuloAtributo(a.difficultyAttr) : ""].filter(Boolean).join(" + ");
  return `${quem} contra ${[contraDefesa ? defesa : "", contraCd ? cd : ""].filter(Boolean).join(" e contra ")}`;
}

/** As criaturas e os objetos que a ação faz surgir. */
function surgeLegivel(a) {
  const nomes = (lista) => [...new Set((lista ?? []).filter((x) => x && x.enabled !== false)
    .map((x) => String(x.actorName ?? x.itemName ?? "").split(" — ")[0].trim()).filter(Boolean))].join(", ");
  const partes = [];
  const criaturas = nomes(a?.summons);
  if (criaturas) partes.push(`invoca ${String(a.summonCount ?? "1") !== "1" ? `${a.summonCount} × ` : ""}${criaturas}`);
  const objetos = nomes(a?.itemSummons);
  if (objetos) partes.push(`conjura ${String(a.itemSummonCount ?? "1") !== "1" ? `${a.itemSummonCount} × ` : ""}${objetos}`);
  return partes;
}

/** Um efeito aplicado, com quem o anula ("Atordoado (Mente anula)"). */
/** O que vai NO ITEM ENCANTADO começa assim na descrição (o que viaja no encantamento). */
const NO_ITEM_ENCANTADO = "no item encantado: ";
/** As linhas de um efeito: ele e, no que encanta, o dano que as ações do item passam a causar. */
const linhasDoEfeito = (e) => [efeitoLegivel(e),
  ...(e?.fxEnchant && !e.fxViaEnchant ? parcelasDoEncantamento(e).map((p) => `${NO_ITEM_ENCANTADO}${parcelaLegivel(p)} nas ações que causam dano`) : [])].filter(Boolean);
function efeitoLegivel(e) {
  // A marca do dano no item (a da 0.41.0): o dano que as ações do item passam a causar.
  if (ehMarcaDeDanoNoItem(e)) {
    const p = lerMarcaDeDanoNoItem(e);
    return p ? `${NO_ITEM_ENCANTADO}${parcelaLegivel(p)} nas ações que causam dano` : "";
  }
  // O texto que saiu dos dados (desnomear) é refeito: o valor pode ter mudado
  // depois (o +1 da Encantar Objeto que o Círculo Maior faz +3).
  const t = String((e?._rotuloDerivado ? rotuloDosDados(e) : e?.label) ?? "").trim();
  if (!t) return "";
  const r = e.resist && !/anula/i.test(t) ? `${t} (${rotuloAtributo(e.resistAttr || "vigor")} anula)` : t;
  if (e.fxEnchant && !e.fxViaEnchant) return `encanta um item do alvo: ${r}`;
  return e.fxViaEnchant ? `${NO_ITEM_ENCANTADO}${r}` : r;
}

/** O que a ação faz em quem atinge: dano, cura, efeitos, movimento, o que surge. */
function efeitosLegiveis(a) {
  const out = [];
  if (causaDanoDeVida(a)) out.push(`dano ${danoLegivel(a)}`);
  for (const x of a?.extraDamage ?? []) {
    if (String(x?.formula ?? "").trim()) {
      out.push(x.type === "final" ? `mais ${x.formula} de dano final (ignora a Proteção)` : `mais ${x.formula} de ${DTYPES[x.type] ?? x.type ?? "dano"}`);
    }
  }
  const cura = curaLegivel(a);
  if (cura) out.push(`cura ${cura}`);
  if (a?.drain?.enabled) out.push(a.drain.resource === "mp" ? "drena PM" : "você recupera PV igual ao dano que passar");
  if (a?.movement?.enabled) {
    const d = String(a.movement.distance ?? "").trim();
    out.push(`${VERBO_DO_MOVIMENTO[a.movement.kind] ?? "move"} ${a.movement.who === "self" ? "você" : "o alvo"} ${!d || d === "0" ? "sem limite de distância" : `até ${metrosLegiveis(d)}`}`);
  }
  for (const e of a?.appliesEffects ?? []) {
    for (const t of linhasDoEfeito(e)) if (!out.includes(t)) out.push(t);
  }
  out.push(...surgeLegivel(a));
  if (a?.isAntiMagic) out.push("desfaz a magia na área e impede que aconteça ali");
  return out;
}

/** Onde a ação acontece, numa frase: "uma criatura, que você toca", "em você"… */
function ondeLegivel(a, alvoDoLivro) {
  const f = formaDaAcao(a, alvoDoLivro);
  switch (a?.targetMode) {
    case "self": return "em você";
    case "none": return f.alcance ? `a até ${f.alcance}` : "";
    case "aura": return `${noMeio(f.alvo)} (${metrosLegiveis(a.area)} de raio)`;
    case "area": return `${noMeio(f.alvo)} (${f.area}, ${f.alcance === "Toque" ? "ao alcance da mão" : `a até ${f.alcance}`})`;
    case "line": case "cone": return `${noMeio(f.alvo)} (${noMeio(f.area)}, ${f.alcance} de comprimento)`;
    case "lineCustom": return `${noMeio(f.alvo)} (${noMeio(f.area)}, a até ${f.alcance})`;
    default: return `${noMeio(f.alvo)}${f.alcance === "Toque" ? ", que você toca" : `, a até ${f.alcance}`}`;
  }
}

/** Uma linha do "Como funciona": a ação, onde, a rolagem e o que faz. */
function linhaDaAcao(a, alvoDoLivro, copias = []) {
  const efeitos = efeitosLegiveis(a);
  // "Em você" só quando algo acontece em você (a Criar, pessoal, faz o objeto surgir em cadeia).
  const partes = [a.targetMode === "self" && !efeitos.length ? "" : ondeLegivel(a, alvoDoLivro)];
  const rolagem = rolagemLegivel(a);
  const b = Number(a.rollBonus);
  partes.push(rolagem ? `${rolagem}${Number.isFinite(b) && b ? ` (${comSinal(b)} na rolagem)` : ""}` : "sem rolagem");
  partes.push(...efeitos);
  // Sem efeito próprio, o que ela faz vem depois, em cadeia (a Criar: o objeto surge).
  if (!efeitos.length && ((a.chainActions ?? []).length || (a._cadeia ?? []).length)) partes.push("o efeito vem em cadeia (abaixo)");
  const outras = copias.filter((c) => !c._copiaMultipla && !c._copiaReplicante);
  if (outras.length) partes.push(`com ${outras.map((c) => String(c.label).split(" — ").pop()).join(", ")} (disparados junto)`);
  const replicas = copias.filter((c) => c._copiaReplicante).length;
  if (replicas) partes.push(`sai ${replicas + 1} vezes por conjuração (Magia Replicante)`);
  const custo = a._custoFixo ? ` (${ROTULO_ACAO[a._custoFixo] ?? a._custoFixo})` : "";
  return `<li><b>${esc(rotuloCurto(a.label))}</b>${esc(custo)}: ${esc(partes.filter(Boolean).join("; "))}.</li>`;
}

/* ---- Retratos: o que cada metamagia e cada peculiaridade mudou ---- */

/** O que importa de uma ação para dizer o que mudou nela. */
function retratoDaAcao(a) {
  const forma = { targetMode: a.targetMode, range: a.range, area: a.area, lineWidth: a.lineWidth, coneAngle: a.coneAngle,
                  areaFilter: a.areaFilter, randomTarget: a.randomTarget, _copias: 0 };
  const mv = a.movement?.enabled ? String(a.movement.distance ?? "").trim() : null;
  return {
    forma, modo: a.targetMode,
    dano: causaDanoDeVida(a) ? danoLegivel(a, { curto: true }) : "",
    cura: curaLegivel(a),
    rolagem: rolagemLegivel(a),
    dreno: a.drain?.enabled ? `${a.drain.resource}:${a.drain.from}` : "",
    efeitos: [...new Set((a.appliesEffects ?? []).flatMap(linhasDoEfeito))],
    distancia: mv,
    surge: surgeLegivel(a).join("; "),
    antiMagia: !!a.isAntiMagic,
  };
}

/** Um retrato da magia: cada ação (pela identidade) e o que vale para ela toda. */
function retratoDaMagia(data) {
  return { acoes: new Map(data.system.actions.map((a) => [a, retratoDaAcao(a)])) };
}

const FORMA_CURTA = { target: "alvo", self: "em você", area: "área", aura: "emanação", line: "linha", cone: "cone", lineCustom: "linha", none: "sem alvo" };

/** Uma lista contada: itens de `b` que não estão em `a` (repetidos contam). */
function aMais(a, b) {
  const resto = [...a];
  return b.filter((x) => {
    const k = resto.indexOf(x);
    if (k >= 0) { resto.splice(k, 1); return false; }
    return true;
  });
}

/**
 * O que mudou na magia desde o retrato `antes`, em frases curtas: "alcance
 * Toque → 6m × Nível", "vira área (2m × Nível de raio)", "dano Fogo +1 →
 * Fogo +2", "passa a aplicar: …", "dispara: …".
 */
function mudancasDesde(antes, data) {
  const acoes = data.system.actions;
  const frases = [];
  const daMagia = [...antes.acoes.keys()].filter((a) => !a._interna && !a._copiaDe);
  const varias = daMagia.length > 1;
  // O RAIO EM VOLTA DO ALVO: uma frase para todos (o de cada cópia é igual).
  const nosSaltos = new Map();
  for (const a of acoes) {
    const r0 = antes.acoes.get(a);
    if (!r0) continue;
    const r1 = retratoDaAcao(a);
    const f = [];
    const f0 = formaDaAcao(r0.forma);
    const f1 = formaDaAcao(r1.forma);
    if (r0.modo !== r1.modo) {
      f.push(`vira ${FORMA_CURTA[r1.modo] ?? r1.modo}${f1.area ? ` (${noMeio(f1.area)})` : ""}`);
      if (f0.alcance !== f1.alcance && f1.alcance && f1.alcance !== "Pessoal" && f1.alcance !== "Emanação") f.push(`alcance ${f0.alcance || "—"} → ${f1.alcance}`);
    } else {
      if (f0.alcance !== f1.alcance) f.push(`alcance ${f0.alcance || "—"} → ${f1.alcance || "—"}`);
      if (f0.area !== f1.area) f.push(`área ${f0.area || "—"} → ${f1.area || "—"}`);
    }
    if (r0.rolagem !== r1.rolagem) f.push(r1.rolagem ? `rolagem: ${r1.rolagem}${r0.rolagem ? ` (era ${r0.rolagem})` : ""}` : "deixa de rolar");
    if (r0.dano !== r1.dano) f.push(r1.dano ? `dano ${r0.dano ? `${r0.dano} → ` : ""}${r1.dano}` : "deixa de causar dano");
    if (r0.cura !== r1.cura) f.push(r1.cura ? `cura ${r0.cura ? `${r0.cura} → ` : ""}${r1.cura}` : "deixa de curar");
    if (r0.dreno !== r1.dreno && r1.dreno) f.push(a.drain?.resource === "mp" ? "drena PM" : "você recupera PV igual ao dano que passar");
    if (r0.distancia !== r1.distancia && r1.distancia != null) {
      const leg = (d) => (!d || d === "0" ? "sem limite" : metrosLegiveis(d));
      f.push(`${VERBO_MOVIMENTO[a.movement?.kind] ?? "distância"} ${r0.distancia != null ? `${leg(r0.distancia)} → ` : "até "}${leg(r1.distancia)}`);
    }
    const novos = aMais(r0.efeitos, r1.efeitos);
    const foram = aMais(r1.efeitos, r0.efeitos);
    // O que vai no item encantado (as ações dele aplicam), à parte.
    const noItem = novos.filter((t) => t.startsWith(NO_ITEM_ENCANTADO)).map((t) => t.slice(NO_ITEM_ENCANTADO.length));
    const naMagia = novos.filter((t) => !t.startsWith(NO_ITEM_ENCANTADO));
    if (naMagia.length) f.push(`passa a aplicar: ${naMagia.join("; ")}`);
    if (noItem.length) f.push(`o item encantado passa a aplicar, em quem as ações dele acertarem: ${noItem.join("; ")}`);
    if (foram.length) f.push(`deixa de aplicar: ${foram.join("; ")}`);
    if (r0.surge !== r1.surge && r1.surge) f.push(r1.surge);
    if (!r0.antiMagia && r1.antiMagia) f.push("desfaz a magia na área");
    if (f.length && a._emVolta) { const t = f.join(", "); nosSaltos.set(t, (nosSaltos.get(t) ?? 0) + 1); continue; }
    if (f.length) frases.push(varias && !a._interna ? `${rotuloCurto(a.label)}: ${f.join(", ")}` : f.join(", "));
  }
  for (const [t] of nosSaltos) frases.push(`no raio em volta do alvo: ${t}`);
  // Ações novas: as cópias (Múltipla, Replicante) e o que passa a disparar.
  const novas = acoes.filter((a) => !antes.acoes.has(a));
  const copias = novas.filter((a) => a._copiaDe);
  const multiplas = copias.filter((a) => a._copiaMultipla);
  if (multiplas.length) {
    const orig = [...new Set(multiplas.map((c) => rotuloCurto(c._copiaDe.label)))];
    frases.push(`+${multiplas.length} alvo${multiplas.length > 1 ? "s" : ""} por conjuração (${orig.join(", ")} — clique no próximo; pode repetir)`);
  }
  const replicas = copias.filter((a) => !a._copiaMultipla);
  if (replicas.length) {
    // (a Replicante e as cópias das peculiaridades — 2º míssil, 3º míssil)
    frases.push(`o efeito sai de novo: ${[...new Set(replicas.map((c) => `${rotuloCurto(c._copiaDe.label)} (${String(c.label).split(" — ").pop()})`))].join(", ")}`);
  }
  const daCopia = (a) => !!a._copiaDe || copias.some((c) => (c._antes ?? []).includes(a) || (c._cadeia ?? []).some((e) => e.alvo === a));
  const emVoltaNovos = novas.filter((a) => a._emVolta && !daCopia(a));
  if (emVoltaNovos.length) {
    const dano = [...new Set(emVoltaNovos.map((a) => `${a.damage} de ${String(DTYPES[a.damageType] ?? a.damageType).toLowerCase()}`))].join(" / ");
    frases.push(`dispara: o raio em volta do alvo — cada criatura adjacente a quem foi atingido sofre ${dano}, sem rolagem (automático)`);
  }
  for (const a of novas) {
    if (a._emVolta) continue;
    if (a._copiaDe || copias.some((c) => (c._antes ?? []).includes(a) || (c._cadeia ?? []).some((e) => e.alvo === a))) continue;
    const rot = String(a.label ?? "").replace(/^↳\s*/, "").trim();
    if (rot) frases.push(`${a._interna ? "dispara" : "ganha a ação"}: ${rot}`);
  }
  for (const a of antes.acoes.keys()) {
    if (!acoes.includes(a)) frases.push(`tira a ação ${rotuloCurto(a.label)}`);
  }
  return frases;
}

/**
 * A soma das peculiaridades na rolagem: "+2 +1 −4 = −1" — os bônus somam,
 * as penalidades subtraem. O ajuste manual (peculiaridades fora da lista)
 * entra na conta, com o nome.
 */
export function somaDasPeculiaridades(pecs, ajuste = 0) {
  const termos = pecs.map((p) => ({ mod: Number(p.mod) || 0, nome: p.texto }));
  const aj = Number(ajuste) || 0;
  if (aj) termos.push({ mod: aj, nome: "ajuste manual" });
  const total = termos.reduce((t, x) => t + x.mod, 0);
  const parcelas = termos.map((x) => `${comSinal(x.mod)}${x.nome === "ajuste manual" ? " (ajuste manual)" : ""}`).join(" ");
  return { termos, total, parcelas };
}

/* ------------------------------------------------------------------ */
/*  Construção do item final                                           */
/* ------------------------------------------------------------------ */

/**
 * As palavras, metamagias e escolhas da oficina em listas (índice 0 = 1ª
 * palavra). Aceita o formato antigo (palavra1..3, meta2/meta3, escolha2/3) e
 * o das lendárias (até palavra6/meta6/escolha6).
 */
export function palavrasDaReceita(state, circ) {
  const palavras = [];
  const metas = [];
  const escolhas = [];
  for (let n = 1; n <= Math.min(MAX_PALAVRAS, circ); n++) {
    palavras.push(state[`palavra${n}`] || "");
    metas.push(n >= 2 ? (state[`meta${n}`] ?? null) : null);
    escolhas.push(n >= 2 ? (state[`escolha${n}`] ?? {}) : {});
  }
  return { palavras, metas, escolhas };
}

/**
 * Monta os dados do item da magia criada.
 * @param {object} state escolhas da oficina
 * @param {object} [opcoes]
 * @param {boolean} [opcoes.animar=true] pôr animações automáticas
 * @param {(chave:string)=>boolean} [opcoes.existe] a animação existe no JB2A
 *   instalado? (padrão: consulta a base do Sequencer)
 */
export async function construirMagia(state, { animar = true, existe = null } = {}) {
  const { base, tier, nome, pecs, ajuste } = state;
  const T = TIERS[tier];
  if (!T) throw new Error(`Círculo desconhecido: ${tier}`);
  const { circ, pm } = T;
  const efetivo = T.efetivo;
  const { palavras: W, metas: M, escolhas: E } = palavrasDaReceita(state, circ);
  const palavra1 = W[0];
  // A magia do compêndio vem com os efeitos VINCULADOS (um efeito com os
  // outros no degrau 0, vinculos.mjs): desvincula para as metamagias e as
  // peculiaridades mexerem em cada um, e vincula de novo no fim.
  const data = desvincularItem(base.toObject());
  const idDaBase = data._id ?? base.id ?? "";
  delete data._id;
  data.name = nome || `${base.name} (${tier})`;
  // O schema só conhece três círculos e três palavras: a lendária fica Maior.
  data.system.tier = efetivo;
  data.system.wordId = palavra1;
  data.system.wordId2 = circ >= 2 ? (W[1] || "") : "";
  data.system.wordId3 = circ >= 3 ? (W[2] || "") : "";
  data.system.metamagics = [];
  for (let k = 1; k < W.length; k++) {
    if (M[k]) data.system.metamagics.push({ name: M[k].name, wordId: W[k], description: M[k].desc });
  }
  // 0) Toda magia se conjura com uma rolagem (Sessão 11): a base que conjura
  //    sem rolar nada (uma magia de mundo de antes da 0.26.0) rola a
  //    Conjuração contra 10 desde já — as cópias das metamagias (Múltipla,
  //    Replicante) saem dela com a mesma rolagem. O compêndio já vem assim.
  {
    const disparadas = acoesDisparadas(data.system.actions);
    conjuracaoContra10(data.system.actions, new Set(data.system.actions.flatMap((a, i) => (disparadas.has(a) ? [i] : []))));
  }
  // O RAIO EM VOLTA DO ALVO da base (o Relâmpago, pedido de 29/12): ação
  // interna — nenhuma metamagia o transforma (a Ampliada não o faz área, a
  // Potencializada não o dobra); o tipo do dano segue o da magia, o dano é o
  // do círculo ("+1 adicional para cada círculo acima do Menor") e a área, a
  // em volta do alvo (1 casa; a Ampliada, se escolhida, a dobra). O elo de
  // quem o dispara vira um elo da Criação de Magias: assim a cópia da
  // Múltipla e da Replicante ganha o seu, em volta do alvo dela.
  for (const a of data.system.actions) if (ehEmVolta(a)) { a._interna = true; a._emVolta = "magia"; }
  for (const a of data.system.actions) {
    if (!(a.chainActions ?? []).length) continue;
    const ficam = [];
    for (const e of a.chainActions) {
      const r = lerRef(e?.ref);
      const alvo = r.tipo === "action" && (r.id === idDaBase || r.nome === base.name) ? data.system.actions[r.indice] : null;
      if (alvo?._emVolta) (a._cadeia ??= []).push({ alvo, when: e.when || "damage", targets: e.targets || "hitOnly" });
      else ficam.push(e);
    }
    a.chainActions = ficam;
  }
  // A Ampliada pode dobrar a área em volta do alvo (pela base ou pela Corrente).
  const emVoltaNaMagia = data.system.actions.some((a) => a._emVolta) || M.some((m, k) => k >= 1 && m?.kind === "corrente");
  // A BARREIRA (pedido de 29/12, 13:40): em quem vai cada metamagia — nos
  // inimigos, nos aliados, só em você, ou em você e nos aliados lá dentro.
  const naBarreira = data.system.actions.some((a) => ehAcaoDeBarreira(a));
  // EM QUEM, SEM ESCOLHA, e se a magia ataca quem atinge (pedido de 29/12):
  // pela magia de base, antes das metamagias — os mesmos da janela.
  const hostilDaBase = magiaHostil(data);
  const padraoDe = (meta) => quemPadrao(meta, data);

  // 1) Alcance/área acompanham o círculo ("5m x Círculo x Nível").
  escalarCirculo(data, circ);
  // 2) Aprimoramentos gratuitos "(-)" do círculo (dano +2/+3, cura, RD...) —
  //    menos os que o jogador desmarcou (state.semAprimoramentos: os textos).
  //    Nas lendárias, o de dano vai um passo além do Maior por palavra.
  //    Os que têm valor (o dano, a cura...) valem o valor escolhido — de o da
  //    base ao do círculo (state.valoresDosAprimoramentos: { tipo: valor }).
  const doCirculo = aprimoramentosDoCirculo(base, tier, state.semAprimoramentos);
  const escolhasApr = escolhasDosAprimoramentos(base, tier, state.valoresDosAprimoramentos, state.semAprimoramentos);
  const comValor = new Set(escolhasApr.map((e) => e.tipo));
  const dispensados = doCirculo.filter((a) => !comValor.has(a.tipo) && a.desligado);
  const aprimorados = aplicarAprimoramentos(data, doCirculo.filter((a) => comValor.has(a.tipo) || !a.desligado), efetivo, circ,
    Object.fromEntries(escolhasApr.map((e) => [e.tipo, e.valor])))
    .map((a) => ({ ...a, valorNoCirculo: valorDoAprimoramento(a, circ) }));
  // 3) Só valem as peculiaridades permitidas no círculo escolhido — e, das
  //    alternativas (Velocidade: reação, ação ou turno a mais), a mais forte.
  const pecsValidas = semAlternativasRepetidas(pecs.filter((p) => !p.circulos || p.circulos.has(efetivo)), base.name);
  // DESCRIÇÃO EXPLICADA (13/12): a magia como o círculo a deixa — antes das
  // peculiaridades e das metamagias —, para dizer depois o que mudou.
  const alvoDoLivro = String(data.system.target ?? "").trim();
  const acoesDaBase = new Set(data.system.actions);
  const slotsDoCirculo = slotsDaMagia(data, acoesInternas(data), alvoDoLivro);
  const mudancasPec = new Map();
  // 4) O que elas mudam na magia: a condição, o tipo de ação que a Velocidade
  //    dá, o alcance... — ANTES das metamagias, que já copiam e ampliam a
  //    magia mudada. Custos e cópias da ação final vêm depois delas.
  const ctxPec = { circ, efetivo, magiaNome: base.name, idBase: idDaBase };
  const feitasPec = aplicarPeculiaridades(data, pecsValidas, "antes", ctxPec, mudancasPec);

  // Peculiaridades: soma entra como bônus fixo nas rolagens das ações. As
  // habilidades que a base cita ("Carisma concede +1 em Conjuração para esta
  // conjuração") e o conjurador tem também: no compêndio esse +1 mora na
  // habilidade, mirado no nome da magia — a criada tem outro nome.
  const delta = pecsValidas.reduce((s, p) => s + p.mod, 0) + (Number(ajuste) || 0);
  // Com o mesmo nome da base, o efeito da habilidade ("item:<magia>") já
  // casa com ela — somar aqui contaria duas vezes.
  const mesmoNome = semAcento(data.name) === semAcento(base.name);
  const bonusHab = mesmoNome ? [] : (state.bonusHabilidades ?? []).filter((b) => b?.nome);
  const deltaHab = bonusHab.reduce((t, b) => t + (Number(b.bonus) || 0), 0);
  const somaRolagem = delta + deltaHab;
  // "Rola": contra a defesa do alvo ou contra a CD fixa (Curar contra 10) —
  // o bônus da Conjuração vale nas duas.
  let temRolagem = false;
  const comBonus = new Set();
  const somarBonus = (a) => {
    const atual = Number(a.rollBonus || 0);
    a.rollBonus = Number.isFinite(atual) ? String(atual + somaRolagem) : `${a.rollBonus}+${somaRolagem}`;
    comBonus.add(a);
  };
  for (const a of data.system.actions) {
    if (rola(a)) { temRolagem = true; somarBonus(a); }
  }
  if (somaRolagem !== 0 && !temRolagem && data.system.actions[0]) {
    data.system.actions[0].rollBonus = String(somaRolagem);
    comBonus.add(data.system.actions[0]);
  }

  // Custo de PM do círculo
  let temCusto = false;
  for (const a of data.system.actions) {
    if (Number(a.costMp || 0) > 0) { a.costMp = String(pm); temCusto = true; }
  }
  if (!temCusto) {
    const alvo = data.system.actions.find(rola) ?? data.system.actions[0];
    if (alvo) alvo.costMp = String(pm);
  }

  // Metamagias — a da última palavra é aplicada DEPOIS (prevalece em
  // conflito). Palavras podem se repetir (ignis + majesto + majesto). A mesma
  // metamagia mais de uma vez vale o que o livro diz para a Magia Múltipla:
  // área/alcance/alvos somam a base (duas vezes, o triplo; três, o quádruplo),
  // não dobram o dobrado; condições, efeitos em cadeia e o efeito em você não
  // se aplicam de novo.
  const UMA_VEZ = ["condition", "selfcond", "buff", "planar", "eterea", "restauradora", "marcador", "metamorfica",
                   "telecinetica", "invisivel", "vampirica", "potencializada", "replicante", "focada", "corrente"];
  const avisos = [];
  // O que cada metamagia (pelo índice da palavra) mudou nesta magia, e o
  // aviso quando ela não muda nada — para a descrição explicar uma a uma.
  const mudancasMeta = new Map();
  const avisoDaMeta = new Map();
  // As ações que uma metamagia cria levam a palavra dela (para a animação
  // seguir o tema certo: Magia Furtiva de iluzio numa magia de ignis).
  const aplicar = (meta, palavra, escolha, k) => {
    const antes = new Set(data.system.actions);
    const retrato = retratoDaMagia(data);
    const aviso = aplicarMetamagia(data, meta, circ, escolha, { padrao: padraoDe(meta), hostil: hostilDaBase, emVolta: emVoltaNaMagia, barreira: naBarreira });
    if (aviso) avisoDaMeta.set(k, aviso);
    for (const a of data.system.actions) if (!antes.has(a)) a._palavra = palavra;
    mudancasMeta.set(k, mudancasDesde(retrato, data));
  };
  // Os equipamentos marcados na oficina (sistema de 07/12): a Magia Material
  // lê o primeiro; os marcadores são preenchidos depois das metamagias.
  data._equipamentos = (Array.isArray(state.equipamentos) ? state.equipamentos : []).filter((e) => e?.uuid);
  const fila = [];
  const vezes = new Map();
  for (let k = 1; k < W.length; k++) {
    const meta = M[k];
    if (!meta) continue;
    const n = (vezes.get(meta.name) ?? 0) + 1;
    vezes.set(meta.name, n);
    if (n > 1 && UMA_VEZ.includes(meta.kind)) continue;
    fila.push([meta, W[k], E[k], k]);
  }
  // Ordem de aplicação: primeiro as de dano (entre elas, a da última palavra
  // continua prevalecendo), depois as que dão à magia um ataque contra alvos,
  // depois as demais e por fim as que copiam a ação (Múltipla, Replicante) —
  // assim a Vampírica e a Potencializada já encontram o dano, a Invisível a
  // rolagem contra a defesa, e a cópia leva tudo o que a ação ficou fazendo.
  // A forma e o alcance (Ampliada, Dimensional, Vórtica — entre elas, na
  // ordem das palavras) vêm logo depois do dano: os efeitos das outras já
  // nascem com o alcance certo, no alvo certo. A Focada vem depois delas:
  // ela focaliza a área que a Ampliada ou a Vórtica fizeram, com o alcance
  // que a Dimensional dobrou.
  const prioridade = (m) => (m.kind === "damage" || m.kind === "material" ? 0
    : ["area2x", "range2x", "aura"].includes(m.kind) ? 0.5
      : m.kind === "focada" ? 0.6
      : ["condition", "mpdrain", "telecinetica", "marcador", "metamorfica"].includes(m.kind) ? 1
        : ["multipla", "replicante"].includes(m.kind) ? 3 : 2);
  fila.sort((x, y) => prioridade(x[0]) - prioridade(y[0]));
  for (const [m, p, e, k] of fila) aplicar(m, p, e, k);
  delete data._parcelasNoItem;
  // O empurrar para fora que a Dimensional dobrou, já com a área final.
  for (const a of data.system.actions) {
    for (const e of a.appliesEffects ?? []) {
      if (!e?._dimEmpurra) continue;
      e.fxValue = margemDoEmpurrao(a.area, e.fxValue, e._dimEmpurra);
      delete e._dimEmpurra;
    }
    if (a.movement?._dimEmpurra) {
      a.movement.distance = margemDoEmpurrao(a.area, a.movement.distance, a.movement._dimEmpurra);
      delete a.movement._dimEmpurra;
    }
  }
  for (const a of data.system.actions) {
    delete a._areaBase; delete a._ampliada; delete a._alcanceBase; delete a._dimensional; delete a._rotuloDim; delete a._emanaDeOutro;
    delete a._larguraBase;
    delete a._rotuloLuz;
    for (const e of a.appliesEffects ?? []) { delete e._luzBase; delete e._luzDimBase; delete e._luzVezes; delete e._rotuloBase; }
    delete a._contagemBase; delete a._multiplas;
    // (as parcelas do dano no item que as metamagias de dano puseram: só servem durante a criação)
    for (const x of a.summons ?? []) delete x._contagemBase;
  }

  // Peculiaridades que valem para a magia FINAL: o custo em PV ("perde 1
  // ponto de vida quando a conjura"), o dreno que devolve PM, as cópias da
  // ação (Míssil Mágico com mísseis a mais, Aumento Arcano com mais efeitos).
  for (const [p, r] of aplicarPeculiaridades(data, pecsValidas, "depois", ctxPec, mudancasPec)) feitasPec.set(p, r);

  // Criaturas invocadas: tamanho, Desafio e atitude pelas peculiaridades e
  // pela Majestosa; o cardápio com as fichas escolhidas na oficina.
  const mudancas = mudancasDaInvocacao(pecsValidas, { circ, metas: M.filter(Boolean) });
  // EQUIPAMENTOS (sistema de 07/12): os escolhidos na oficina entram nos
  // marcadores — um botão por objeto na Criar e no Invocar; o da Magia
  // Material, um só. Depois, o fim da Material (rótulos, "Dano:", alcance).
  const equipamentos = preencherEquipamentos(data, data._equipamentos, mudancas)
    .map((e) => ({ uuid: e.uuid, nome: e.name ?? "" }));
  delete data._equipamentos;
  finalizarMaterial(data);
  const invocadas = ajustarInvocacoes(data, mudancas, state.criaturas ?? state.criatura);
  const linhaInvoca = invocadas.length ? descreverInvocacoes(invocadas, data.system.actions) : "";
  for (const x of invocadas) delete x._requisito;
  // TRANSFORMAÇÃO (29/11): as fichas marcadas na oficina entram no cardápio
  // das ações que transformam (Transmutar Criatura, Magia Metamórfica).
  const formasDaMagia = preencherFormas(data, state.formas);
  const nomesFormas = [...new Set(formasDaMagia.flatMap((a) => (a.transforms ?? []).map((t) => t.actorName).filter(Boolean)))];
  const linhaForma = formasDaMagia.length
    ? (nomesFormas.length ? `Formas da transformação: ${nomesFormas.join(", ")} (escolhe-se na hora; apagar o efeito "Transformado em…" na ficha da forma desfaz)`
      : "Transformação: arraste as fichas das formas para a ação, na ficha do item (escolhe-se na hora; apagar o efeito \"Transformado em…\" na ficha da forma desfaz)")
    : "";


  // ECONOMIA DE AÇÕES (sistema build 31). O tempo de conjuração — a Magia
  // Acelerada tira um passo a cada aplicação; saindo em ação rápida, a magia
  // pode ser conjurada como reação, se o jogador quis — vira a ação que cada
  // conjuração gasta. O que ela dispara sozinha (↳, cópias) não gasta de novo.
  const castingBase = data.system.casting || "Ação";
  let casting = castingBase;
  const aceleradasConj = data._aceleradas ?? 0;
  for (let i = 0; i < aceleradasConj; i++) casting = acelerar(casting);
  // Chegando na ação simples PELA ACELERADA, ela pode ser a reação no lugar
  // da simples; sem a Acelerada, a magia é conjurada como o livro diz.
  const comoReacao = !!state.reacao && podeConjurarComReacao(casting, aceleradasConj);
  if (comoReacao) casting = "Reação";
  data.system.casting = casting;
  const custoAcao = custoDaConjuracao(casting);
  // Internas: as que a magia dispara sozinha — sub-ações e cópias das
  // metamagias e as que a própria base já dispara (em cadeia ou antes).
  const internas = acoesInternas(data);
  // Uma ação que a peculiaridade deu com custo próprio ("mover a terra criada,
  // usando sua ação") gasta o dela, não o da conjuração.
  for (const a of data.system.actions) a.actionCost = a._custoFixo ?? (internas.has(a) ? "none" : custoAcao);
  delete data._aceleradas;
  // REAÇÕES AO SER ATACADO (sistema 0.2.0): conjurada como reação, a magia
  // pode esperar o ataque — de defesa (Conjuração contra o ataque, a mesma
  // rolagem conjura), ativável (antes da defesa) ou só gastando a reação.
  const usaveis = data.system.actions.filter((a) => !internas.has(a) && !a._custoFixo);
  const reacaoModo = casting === "Reação"
    ? (MODOS_DE_REACAO[state.reacaoModo] ? state.reacaoModo : reacaoSugerida(usaveis)) : "";
  const reacaoContra = REACAO_CONTRA[state.reacaoContra] ? state.reacaoContra : contraSugerido(state.palavra1);
  const reacoes = reacaoModo ? marcarReacao(data, usaveis, reacaoModo, reacaoContra) : [];
  // A CONJURAÇÃO ROLA (Sessão 11: "contra um alvo 10 ou oposta a uma rolagem
  // específica dos alvos"): a ação que conjura e não rola nada — nem contra a
  // defesa de quem atinge, nem a CD do texto — rola a Conjuração contra 10.
  // O compêndio já vem assim; isto cobre o que a criação acrescenta e as
  // magias de mundo. O que vem junto (↳, as internas) e as ações de custo
  // próprio (remoldar com o movimento) não são uma conjuração.
  for (const a of data.system.actions) {
    if (internas.has(a) || a._custoFixo || rola(a) || !conjura(a)) continue;
    Object.assign(a, CONJURACAO_CONTRA_10);
    if (somaRolagem && !comBonus.has(a)) somarBonus(a);
  }
  // Sem passar da CD de conjurar, a magia não sai — nem o que a criação pôs
  // em cadeia nela "sempre" (o efeito de uma metamagia, o objeto da
  // Material): passa a sair "se acertar", que numa ação só contra a CD é ela
  // ter passado. Só nas ações em você ou num alvo: o sistema conta o desfecho
  // pelas criaturas atingidas, e uma área vazia (ou a ação sem alvo) não
  // teria nenhuma. As cópias (Múltipla, Replicante, mísseis a mais) rolam a
  // CD delas, como as do Curar; o dano da Potencializada vem de toda conjuração.
  for (const a of data.system.actions) {
    if (!a.vsDifficulty || a.canRoll || !["self", "target"].includes(a.targetMode)) continue;
    for (const elo of a._cadeia ?? []) {
      if (elo.when === "always" && !elo.sempre && !elo.alvo?._copiaDe) elo.when = "hit";
    }
  }

  // SUSTENTAÇÃO: a da base ("Sustentável — Ação Rápida") ou a de uma
  // peculiaridade escolhida ("Sustentável — Movimento (apenas Círculo
  // Intermediário ou Maior)"); o que a magia deixa de pé passa a cobrar a
  // ação a cada turno de quem conjurou.
  const duracaoBase = data.system.duration || "";
  let custoSustentar = custoDeSustentar(data.system.duration);
  const pecSustenta = pecsValidas.map((p) => semAcento(p.texto).match(/^sustentavel\s*[—-]\s*([a-z ]+?)(?:\s*\(|$)/))
    .filter(Boolean).map((m) => custoDaConjuracao(m[1])).filter((c) => c !== "none");
  if (pecSustenta.length) {
    const ordem = ["free", "simple", "movement", "standard"];
    custoSustentar = pecSustenta.sort((a, b) => ordem.indexOf(a) - ordem.indexOf(b))[0];
    data.system.duration = `Sustentável — ${ROTULO_SUSTENTAR[custoSustentar]}`;
  }
  // SAECULORUM: a Magia Acelerada escolhida para a sustentação tira um passo
  // da ação de sustentar (Ação/Movimento → Ação Rápida); chegando na rápida,
  // ela pode ser a reação, se o jogador quis (state.sustentarReacao). A Magia
  // Duradoura tira a sustentação (a magia passa a durar uma cena; de novo,
  // uma hora; depois, um dia) e faz o resto durar mais.
  const aceleradasSust = data._aceleradasSust ?? 0;
  const duradouras = data._duradouras ?? 0;
  const sustentarReacao = !!state.sustentarReacao;
  delete data._aceleradasSust; delete data._duradouras;
  const eraSustentavel = custoSustentar !== "none";
  if (aceleradasSust && !eraSustentavel) {
    avisos.push("Magia Acelerada na sustentação: a magia não é sustentável — não muda nada (registrada na receita).");
  } else if (aceleradasSust && duradouras) {
    avisos.push("Magia Acelerada na sustentação: com a Magia Duradoura a magia deixa de ser sustentável — não muda nada.");
  } else if (aceleradasSust && acelerarSustentacao(custoSustentar) === custoSustentar
             && !(sustentarReacao && podeSustentarComReacao(custoSustentar, aceleradasSust))) {
    avisos.push(custoSustentar === "simple"
      ? "Magia Acelerada na sustentação: sustentar já custa a ação rápida — dali, só a reação (marque “sustentar com a reação” na janela); não muda nada."
      : `Magia Acelerada na sustentação: sustentar custa ${ROTULO_ACAO[custoSustentar]} — não há passo a tirar; não muda nada.`);
  }
  const sustentarAntes = custoSustentar;
  data.system.duration = duracaoDaMagia(data.system.duration, { aceleradasSust, duradouras, sustentarReacao });
  custoSustentar = custoDeSustentar(data.system.duration);
  if (custoSustentar !== "none") {
    sustentarAcoes(data.system.actions.filter((a) => !internas.has(a)), custoSustentar);
  }
  let feitoDuradoura = "";
  if (duradouras) {
    feitoDuradoura = aplicarDuradoura(data, duradouras, { eraSustentavel });
    if (!feitoDuradoura && data.system.duration === duracaoBase) {
      avisos.push("Magia Duradoura: esta magia não tem duração, dano nem cura — não há o que prolongar (registrada na receita).");
    }
  }
  for (const a of internas) {
    a.persistSustain = "none";
    for (const e of a.appliesEffects ?? []) e.fxSustain = "none";
  }

  // ALCANCE, ÁREA E ALVO (13/12): os campos da ficha passam a dizer o que as
  // metamagias e as peculiaridades fizeram (a Dimensional no Curar: "Toque"
  // → "6m × Nível"); o que não mudou fica com o texto do livro.
  const slotsFinais = slotsDaMagia(data, internas, alvoDoLivro, acoesDaBase);
  const slotsDoLivro = { alcance: data.system.range ?? "", area: data.system.area ?? "", alvo: data.system.target ?? "" };
  const slotMudou = {};
  for (const [k, campo] of [["alcance", "range"], ["area", "area"], ["alvo", "target"]]) {
    if (slotsFinais[k] === slotsDoCirculo[k]) {
      // O livro deixou o alvo em branco (a Aura Arcana não o diz): o das ações.
      if (k === "alvo" && !String(slotsDoLivro[k]).trim() && slotsFinais[k]) data.system[campo] = slotsFinais[k];
      continue;
    }
    slotMudou[k] = true;
    data.system[campo] = slotsFinais[k];
  }

  delete data._dimensional;

  // Referências entre as ações: a magia nasce com id próprio (criada com
  // keepId), então as ativações prévias e as ações em cadeia já apontam para
  // o id e o nome definitivos — iguais às opções da ficha do item, que só as
  // mantém marcadas assim.
  data._id = state.id || novoIdDocumento();
  const acoes = data.system.actions;
  for (const a of acoes) {
    a.preActivations = Array.isArray(a.preActivations) ? a.preActivations : [];
    a.chainActions = Array.isArray(a.chainActions) ? a.chainActions : [];
    for (const sub of a._antes ?? []) {
      a.preActivations.push({ ref: refAcao(data._id, acoes.indexOf(sub), data.name), enabled: true });
    }
    for (const elo of a._cadeia ?? []) {
      a.chainActions.push({ ref: refAcao(data._id, acoes.indexOf(elo.alvo), data.name),
                            when: elo.when, targets: elo.targets, enabled: true });
    }
  }
  // Uma base que já dispare as próprias ações passa a apontar para a magia nova.
  normalizarAutoRefs(data, { id: data._id, nome: data.name, ids: [idDaBase], nomes: [base.name] });
  emVoltaPorUltimo(data);
  // A BARREIRA (pedido de 29/12, 13:40): as áreas gêmeas têm o tamanho e a
  // duração da barreira FINAL (com a Ampliada, a Duradoura...); e todo efeito
  // da magia leva a marca "(na barreira)" — a barreira os aplica de novo a
  // cada disparo, e o mesmo efeito, de novo, renova em vez de acumular.
  const barreiraFinal = naBarreira ? acoes.find((a) => !deMetamagia(a) && ehAcaoDeBarreira(a)) : null;
  if (barreiraFinal) acertarGemeasDaBarreira(acoes, barreiraFinal);
  // O RAIO EM VOLTA: o dano do da base é o do círculo ("1 ponto de dano bruto
  // de raio, +1 adicional para cada círculo acima do Menor"); a área, a em
  // volta do alvo — 1 casa, dobrada pela Ampliada que o escolheu ("2× na
  // primeira, 3× na segunda") e +1m pela peculiaridade do Relâmpago.
  {
    const vezes = data._emVoltaVezes ?? 0;
    const metros = ENCOSTO * (1 + vezes) + (data._emVoltaExtra ?? 0);
    for (const a of acoes) {
      if (!a._emVolta) continue;
      if (a._emVolta === "magia") a.damage = String(circ);
      a.area = String(metros);
      const casas = casasDaAcao(a, ENCOSTO);
      if (casas > 1) a.label = `${a.label} — até ${casas} casas em volta`;
    }
    delete data._emVoltaVezes;
    delete data._emVoltaExtra;
  }

  // DESCRIÇÃO EXPLICADA (13/12): a magia final — as características com o
  // que mudou, a soma das peculiaridades na rolagem, o que cada ação faz, o
  // círculo, e o que cada metamagia e cada peculiaridade mudou NESTA magia.
  const metasUsadas = W.map((p, k) => (k >= 1 && M[k] ? { meta: M[k], palavra: p, escolha: E[k], k } : null)).filter(Boolean);
  // Cada peculiaridade com o que fez: ⚙ mudou a magia; ✎ só registrada.
  const efeitosPec = efeitoDasPeculiaridades(pecsValidas, feitasPec, base.name, mudancasPec);
  const linhasPec = efeitosPec.map(({ p, aplicada, efeito }) =>
    `<li>${aplicada ? "⚙" : "✎"} ${esc(p.texto)} (<b>${comSinal(p.mod)}</b>) — <em>${aplicada ? "na magia: " : "registrada: "}${esc(efeito)}</em></li>`).join("\n");
  const linhaDaEscolha = (e) => {
    const textos = esc(e.textos.join("; "));
    if (e.valor === e.max) {
      return `<li>${textos}${e.tipo === "dano" && circ > 3 ? ` — <strong>${e.max}</strong> na lendária de ${circ} palavras (+1 por palavra além da 3ª)` : ""}</li>`;
    }
    if (e.valor === e.de) return `<li><s>${textos}</s> — <strong>${e.valor}</strong>, o da magia de base <em>— dispensado na criação</em></li>`;
    return `<li>${textos} — <strong>${e.valor}</strong>, escolhido na criação (de ${e.de} a ${e.max})</li>`;
  };
  const linhasApr = aprimorados.filter((a) => !comValor.has(a.tipo)).map((a) => `<li>${esc(a.texto)}${a.tipo === "dano" && circ > 3
    ? ` — <strong>${esc(String(a.valorNoCirculo))}</strong> na lendária de ${circ} palavras (+1 por palavra além da 3ª)` : ""}${a.tipo ? "" : " <em>(aplique manualmente)</em>"}</li>`).join("")
    + escolhasApr.map(linhaDaEscolha).join("")
    + dispensados.map((a) => `<li><s>${esc(a.texto)}</s> <em>— dispensado na criação</em></li>`).join("");
  const palavras = W.filter(Boolean);
  // Dano no formato do livro: "+N" é escalonado; sem o "+", fixo.
  const principal = data.system.actions.find((a) => causaDanoDeVida(a));
  let linhaDano = "";
  if (principal) {
    const metaDano = [...metasUsadas].reverse().map((x) => x.meta).find((m) => m?.kind === "damage");
    const valor = esc(principal.damage);
    if (principal.damageType === "final") {
      const elem = metaDano ? ` de ${DTYPES[metaDano.dtype]}` : "";
      linhaDano = `Dano Final${elem} ${valor} (fixo — ignora a Proteção)`;
    } else {
      const tipo = DTYPES[principal.damageType] ?? principal.damageType;
      linhaDano = principal.scalingDamage ? `${tipo} +${valor} (escalonado)` : `${tipo} ${valor} (fixo, não escalonável)`;
    }
  }
  // A COR DA CÚPULA da barreira: a das palavras das metamagias (barreiras.mjs).
  const tonsDaBarreira = naBarreira ? tonsDaCupula(metasUsadas.map(({ k }) => W[k]).filter(Boolean)) : [];
  const corDaCupula = tonsDaBarreira.length
    ? `<p><strong>A cúpula da barreira</strong> fica da cor de ${tonsDaBarreira.map((t) => `${esc(t.nome)} (${esc(t.palavra)})`).join(" e ")}${
      tonsDaBarreira.length > 1 ? " — uma cúpula de cada cor, uma por dentro da outra" : ""}.</p>`
    : "";
  const comoFunciona = descreverCadeias(data) + corDaCupula;
  const pessoal = temAcaoPessoal(base) || metasUsadas.some((x) => x.meta.kind === "aura");
  const encanta = encantaItem(base);
  const escolhas = metasUsadas.map(({ meta, escolha }) => ({ metamagia: meta.name, ...escolhaLegivel(meta, escolha, { pessoal, luz: temLuzEmAlvo(base), encanta, padrao: padraoDe(meta), hostil: hostilDaBase, emVolta: emVoltaNaMagia, barreira: naBarreira }) }));
  // Cada metamagia: o texto do livro, o que se escolheu e o que ela mudou
  // NESTA magia (o retrato antes × depois; a Acelerada e a Duradoura, que
  // mudam a magia no fim, pelo tempo de conjuração e pela duração finais).
  const contagem = new Map();
  let passoConj = castingBase;
  let passoSust = sustentarAntes;
  let nConj = 0;
  let nSust = 0;
  const metas = metasUsadas.map(({ meta, palavra, k }, i) => {
    const n = (contagem.get(meta.name) ?? 0) + 1;
    contagem.set(meta.name, n);
    const repetida = n > 1 && UMA_VEZ.includes(meta.kind);
    const nota = n > 1
      ? (repetida ? ` <em>— de novo: não se aplica duas vezes</em>`
        : ` <em>— aplicada pela ${n}ª vez (área/alcance/alvos somam a base: ${n + 1}×)</em>`)
      : "";
    const nesta = repetida ? [] : [...(mudancasMeta.get(k) ?? [])];
    // A Acelerada, passo a passo: cada uma tira um passo do tempo de
    // conjuração (ou da ação de sustentar); a última pode virar a reação.
    if (!repetida && meta.kind === "acelerada") {
      if (metasUsadas[i].escolha?.acelerada === "sustentacao") {
        if (custoSustentar !== "none" && eraSustentavel && !duradouras) {
          const de = passoSust;
          passoSust = acelerarSustentacao(passoSust);
          const para = ++nSust === aceleradasSust && custoSustentar === "reaction" ? "reaction" : passoSust;
          if (de !== para) nesta.push(`sustentar: ${ROTULO_ACAO[de] ?? de} → ${ROTULO_ACAO[para] ?? para}`);
        }
      } else {
        const de = passoConj;
        passoConj = acelerar(passoConj);
        const ultima = ++nConj === aceleradasConj;
        const para = ultima && comoReacao ? "Reação" : passoConj;
        nesta.push(de !== para
          ? `tempo de conjuração ${de} → ${para}${ultima && comoReacao ? " (escolhida a reação no lugar da ação rápida)" : ""}`
          : `o tempo de conjuração já está no mínimo (${de})`);
      }
    }
    if (!repetida && meta.kind === "duradoura") {
      if (data.system.duration !== duracaoBase) nesta.push(`duração ${duracaoBase || "instantânea"} → ${data.system.duration || "instantânea"}`);
      if (feitoDuradoura) nesta.push(feitoDuradoura);
    }
    // O aviso dela (não muda nada aqui…) — o da Acelerada e o da Duradoura,
    // que se resolvem no fim, saem da lista geral para a linha delas.
    let aviso = avisoDaMeta.get(k) ?? "";
    if (!aviso && !repetida && ["acelerada", "duradoura"].includes(meta.kind)) {
      const j = avisos.findIndex((x) => x.startsWith(meta.name));
      if (j >= 0) aviso = avisos.splice(j, 1)[0];
    }
    if (aviso) nesta.push(aviso.replace(new RegExp(`^${meta.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}:?\\s*`), "").replace(/\.$/, ""));
    if (!nesta.length && !repetida) nesta.push(meta.kind === "other" ? NOTA_SEM_AUTOMACAO : "nada a mudar nas ações desta magia");
    const escolhida = escolhas[i]?.texto;
    return `<li><strong>${esc(meta.name)}</strong> (${esc(palavra)}): ${esc(meta.desc)}${nota}${
      escolhida ? ` <em>Escolhida: ${esc(escolhida)}.</em>` : ""}${nesta.length ? ` <b>Nesta magia:</b> ${esc(nesta.join("; "))}.` : ""}</li>`;
  }).join("\n");
  const lendaria = T.lendaria ?? 0;
  const titulo = lendaria
    ? `Magia Lendária — ${lendaria} palavras arcanas (no sistema: Círculo Maior)`
    : `Magia criada — Círculo ${esc(tier)}`;
  const linhaReacao = reacoes.length
    ? `<p><b>Reação ao ser atacado</b> — ${reacaoModo === "defesa"
      ? "de <b>defesa</b>: quando você vira alvo de um ataque, o sistema oferece esta magia no lugar da esquiva ou do bloqueio. Você rola <b>Conjuração</b> contra o ataque (é preciso superá-lo para não ser atingido) e essa mesma rolagem conjura a magia — perdendo, nada dela acontece (a reação é gasta)."
      : "<b>ativável</b>: quando você vira alvo de um ataque, o sistema oferece esta magia antes da defesa. Ela acontece primeiro (a Proteção, o escudo, a cura já valem neste ataque) e a defesa é rolada normalmente."}${reacaoContra === "magic" ? " Só é oferecida quando o ataque vem de uma <b>magia</b>." : reacaoContra === "mundane" ? " Só é oferecida quando o ataque <b>não</b> é de magia." : ""}</p>`
    : (reacaoModo === "comum" ? "<p>Conjurada como reação: gasta a reação, mas não é oferecida sozinha quando você é atacado.</p>" : "");
  const linhaSustenta = custoSustentar !== "none"
    ? `<p>Sustentável: ${esc(ROTULO_ACAO[custoSustentar])} por turno (com a economia de ações ligada, o vínculo na sua ficha cobra; sem a ação, a magia cai).</p>`
    : "";
  // EQUIPAMENTOS (sistema de 07/12): o que a magia conjura, onde e por quanto
  // tempo — depois da Duradoura, que muda a duração deles.
  const linhaEquip = descreverEquipamentos(data.system.actions);
  // As características: o valor final e, quando mudou, o de antes. Um
  // alcance do livro que cresce com o círculo diz o valor neste círculo.
  const era = (k) => (slotMudou[k] ? ` <em>(era ${esc(slotsDoLivro[k] || "—")})</em>` : "");
  const nesteCirculo = (txt) => {
    const f = /c[ií]rculo/i.test(String(txt ?? "")) ? slotFormula(txt, circ) : null;
    return f ? ` <em>(${esc(metrosLegiveis(f))} neste círculo)</em>` : "";
  };
  const caracteristicas = [
    `<li>Conjuração: <b>${esc(casting)}</b> — ${esc(ROTULO_ACAO[custoAcao])}${casting !== castingBase
      ? ` <em>(era ${esc(castingBase)}${comoReacao ? "; escolhida a reação no lugar da ação rápida" : ""})</em>` : ""}; custo ${pm} PM</li>`,
    `<li>Alvo: <b>${esc(data.system.target || "—")}</b>${era("alvo")}</li>`,
    data.system.area || slotMudou.area ? `<li>Área: <b>${esc(data.system.area || "—")}</b>${slotMudou.area ? era("area") : nesteCirculo(data.system.area)}</li>` : "",
    `<li>Alcance: <b>${esc(data.system.range || "—")}</b>${slotMudou.alcance ? era("alcance") : nesteCirculo(data.system.range)}</li>`,
    `<li>Duração: <b>${esc(data.system.duration || "instantânea")}</b>${data.system.duration !== duracaoBase
      ? ` <em>(era ${esc(duracaoBase || "instantânea")})</em>` : ""}</li>`,
  ].filter(Boolean);
  // A SOMA DAS PECULIARIDADES na rolagem: os + somam, os − subtraem.
  const soma = somaDasPeculiaridades(pecsValidas, ajuste);
  const contaDaSoma = `${soma.termos.length > 1 ? `${esc(soma.parcelas)} = ` : ""}<b>${comSinal(soma.total)}</b>`;
  const linhaRolagem = soma.termos.length
    ? `<p><strong>Peculiaridades na rolagem de Conjuração:</strong> ${contaDaSoma}${soma.total
      ? ` — ${soma.total > 0 ? "bônus" : "penalidade"} de ${numeroLegivel(Math.abs(soma.total))}` : " — os bônus e as penalidades se anulam"} (os + somam, os − subtraem${
      temRolagem ? "; já está nas ações da magia" : "; esta magia não tem rolagem no sistema — o valor fica registrado na ação, para quando o Mestre pedir"}).</p>`
    : `<p><strong>Peculiaridades na rolagem de Conjuração:</strong> nenhuma escolhida (<b>+0</b>).</p>`;
  const linhaHab = bonusHab.length
    ? `<p>Bônus de habilidades da ficha (na Conjuração): ${bonusHab.map((b) => `${esc(b.nome)} +${b.bonus}`).join(", ")} — total na rolagem: <b>${comSinal(somaRolagem)}</b>.</p>`
    : "";
  // O que cada ação faz, com os valores finais.
  const linhasAcoes = data.system.actions.filter((a) => !internas.has(a))
    .map((a) => linhaDaAcao(a, alvoDoLivro, data.system.actions.filter((c) => c._copiaDe === a))).join("\n");
  data.system.description = (data.system.description || "") + `
<hr>
<p><strong>${titulo}</strong> — palavras: ${esc(palavras.join(", "))}; base: ${esc(base.name)}.${lendaria > 3 ? ` <em>O sistema guarda só as três primeiras palavras (os bônus de palavra ${ordinaisAlem(lendaria)} não entram sozinhos na rolagem).</em>` : ""}</p>
<p><strong>Como a magia ficou</strong> (com o círculo, as metamagias e as peculiaridades):</p>
<ul>
${caracteristicas.join("\n")}
</ul>
${linhaRolagem}
${linhaHab}${linhaReacao}${linhaSustenta}
${linhaDano ? `<p>Dano: ${linhaDano}.</p>` : ""}
${linhaInvoca ? `<p>Invoca: ${esc(linhaInvoca)}.</p>` : ""}
${linhaEquip ? `<p>Conjura: ${esc(linhaEquip)}.</p>` : ""}
${linhaForma ? `<p>${esc(linhaForma)}.</p>` : ""}
${linhasAcoes ? `<p><strong>O que cada ação faz:</strong></p>\n<ul>\n${linhasAcoes}\n</ul>` : ""}
${comoFunciona}
${linhasApr ? `<p><strong>No Círculo ${esc(tier)}</strong> — aprimoramentos gratuitos (já valem nas ações):</p><ul>${linhasApr}</ul>` : ""}
${metas ? `<p><strong>Com as metamagias:</strong></p>\n<ul>\n${metas}\n</ul>` : ""}
${linhasPec ? `<p><strong>Com as peculiaridades</strong> (⚙ mudam a magia; ✎ ficam registradas — o Mestre arbitra):</p>\n<ul>\n${linhasPec}\n</ul>` : ""}
${avisos.length ? `<p><em>${avisos.map(esc).join(" ")}</em></p>` : ""}`.replace(/\n{2,}/g, "\n");

  // O campo das peculiaridades: as escolhidas e a soma; a lista da magia de
  // base fica abaixo, para consulta (o ± das escolhidas sem parênteses, para
  // a lista não as contar duas vezes).
  const listaDoLivro = String(data.system.peculiarities ?? "");
  data.system.peculiarities = (soma.termos.length
    ? `<p><strong>Escolhidas nesta magia</strong> — na rolagem de Conjuração: ${contaDaSoma}</p>\n<ul>\n${
      pecsValidas.map((p) => `<li>${comSinal(p.mod)} — ${esc(p.texto)}</li>`).join("\n")}${
      Number(ajuste) ? `${pecsValidas.length ? "\n" : ""}<li>${comSinal(ajuste)} — ajuste manual (peculiaridades fora da lista)</li>` : ""}\n</ul>`
    : `<p><strong>Nenhuma escolhida nesta magia</strong> (<b>+0</b> na rolagem de Conjuração).</p>`)
    + (listaDoLivro.trim() ? `\n<hr>\n<p><em>As da magia de base (${esc(base.name)}), para consulta:</em></p>\n${listaDoLivro}` : "");

  // Receita estruturada (para consulta ou reconstrução futura)
  const criaturas = (Array.isArray(state.criaturas) ? state.criaturas : state.criatura ? [state.criatura] : [])
    .filter((c) => c?.uuid).map((c) => ({ uuid: c.uuid, nome: c.name ?? "" }));
  const formas = formasDaMagia.length ? (Array.isArray(state.formas) ? state.formas : [])
    .filter((c) => c?.uuid).map((c) => ({ uuid: c.uuid, nome: c.name ?? "" })) : [];
  data.flags ??= {};
  data.flags[MODULE_ID] = {
    ...(tonsDaBarreira.length ? { barreira: { tons: tonsDaBarreira } } : {}),
    receita: {
      tier, palavras, base: base.name, bonus: delta,
      ...(bonusHab.length ? { habilidades: bonusHab.map((b) => ({ nome: b.nome, bonus: b.bonus })) } : {}),
      ...(lendaria ? { lendaria } : {}),
      peculiaridades: efeitosPec.map(({ p, aplicada, efeito }) => ({ texto: p.texto, mod: p.mod, aplicada, efeito,
        ...(p.escolha && typeof p.escolha === "object" && Object.keys(p.escolha).length ? { escolha: p.escolha } : {}) })),
      metamagias: data.system.metamagics.map((m) => m.name),
      escolhas: escolhas.map(({ texto, ...resto }) => resto),
      conjuracao: casting, ...(comoReacao ? { reacao: true } : {}), ...(reacaoModo ? { reacaoModo } : {}),
      ...(reacoes.length && reacaoContra !== "any" ? { reacaoContra } : {}),
      ...(sustentarReacao && custoDeSustentar(data.system.duration) === "reaction" ? { sustentarReacao: true } : {}),
      ...(dispensados.length || escolhasApr.some((e) => e.valor === e.de && e.valor !== e.max)
        ? { semAprimoramentos: [...dispensados.map((a) => a.texto), ...escolhasApr.filter((e) => e.valor === e.de && e.valor !== e.max).flatMap((e) => e.textos)] } : {}),
      ...(escolhasApr.some((e) => e.valor !== e.max)
        ? { aprimoramentos: Object.fromEntries(escolhasApr.filter((e) => e.valor !== e.max).map((e) => [e.tipo, e.valor])) } : {}),
      ...(criaturas.length ? { criatura: criaturas[0], criaturas } : {}),
      ...(formas.length ? { formas } : {}),
      ...(equipamentos.length ? { equipamentos } : {}),
    },
  };

  // Animações que combinem com o que a magia ficou fazendo. As automáticas
  // que vieram da base são refeitas (a forma pode ter mudado: alvo → área);
  // as que você puxou ou digitou ficam como estão. As ações que só deixam os
  // alvos indefesos por um instante e as que tiram o efeito depois não têm o
  // que mostrar.
  if (animar) animarMagia(data, { existe: existe ?? criarVerificador() });
  else limparAnimacoesAutomaticas(data);
  // As cópias da Múltipla e da Replicante repetem a animação da original.
  for (const a of data.system.actions) {
    if (!a._copiaDe) continue;
    let o = a._copiaDe;
    while (o._copiaDe) o = o._copiaDe;
    espelharAnimacao(a, o);
  }
  for (const a of data.system.actions) {
    if (a._semVisual) {
      if (a.aaConfig?.metaData?.origem === MODULE_ID) { a.aaConfig = null; a.aaName = ""; }
      for (const e of a.appliesEffects ?? []) {
        if (e.fxAaConfig?.metaData?.origem === MODULE_ID) { e.fxAaConfig = null; e.fxAaName = ""; }
      }
    }
    delete a._palavra; delete a._antes; delete a._cadeia; delete a._interna; delete a._semVisual; delete a._ancora;
    delete a._custoFixo; delete a._transforma; delete a._elemento; delete a._emVolta; delete a._gemeaDaBarreira;
    delete a._copias; delete a._copiaDe; delete a._copiaMultipla; delete a._copiaReplicante;
    if (a.movement) { delete a.movement._distBase; delete a.movement._dimensional; }
  }

  // CLASSE DOS EFEITOS (29/11): tudo o que a magia aplica é MÁGICO, e
  // positivo ou negativo pelo que faz — é o que Cancelar Magia, Restaurar e o
  // Rompimento leem para anular. O que já veio classificado fica.
  classificarItem(data.system, "magical");
  // EFEITOS VINCULADOS (sistema de 23/12, 13:38): o que uma ação aplica de
  // uma vez e acaba de uma vez — a mesma rolagem para se livrar, a mesma
  // duração — vira um efeito só no alvo, com os outros no degrau 0. Depois
  // da classe, que entra na conta (positivo e negativo não se misturam).
  // E cada efeito leva o NOME DA MAGIA criada (pedido de 23/12, 16:47 —
  // nomes.mjs): quem a recebe vê de onde veio; o nome da base sai da frente
  // dos degraus.
  vincularItem(data, { prefixos: [base.name] });
  // A BARREIRA: os efeitos, já com o nome da magia, levam a marca "(na barreira)".
  if (naBarreira) marcarEfeitosDaBarreira(data.system.actions);
  return data;
}

const RE_CONCEDE = /([A-ZÁ-Ú][\wÀ-ú]*(?: (?:de|do|da|com|\([^)]*\)|[A-ZÁ-Ú][\wÀ-ú]*))*) concede \+1 em Conjuração para esta conjuração/g;
const chaveDeHabilidade = (n) => semAcento(n).replace(/[[\]()]/g, "").replace(/\s+/g, " ").trim();

/**
 * "Carisma concede +1 em Conjuração para esta conjuração": as habilidades que
 * a magia de base cita E que o conjurador tem na ficha.
 * @returns {{nome:string, bonus:number}[]}
 */
export function bonusDeHabilidades(base, actor) {
  const texto = String(base?.system?.description ?? "").replace(/<[^>]+>/g, " ");
  const tem = new Set([...(actor?.items ?? [])].filter((i) => i.type === "habilidade").map((i) => chaveDeHabilidade(i.name)));
  const out = [];
  for (const m of texto.matchAll(RE_CONCEDE)) {
    if (tem.has(chaveDeHabilidade(m[1])) && !out.some((b) => b.nome === m[1])) out.push({ nome: m[1], bonus: 1 });
  }
  return out;
}

/** Rótulos das ações da rodada (sistema build 31). */
export const ROTULO_ACAO = {
  none: "não gasta ação", standard: "ação padrão", movement: "ação de movimento",
  simple: "ação simples (rápida)", reaction: "reação", free: "ação livre",
};

/** O que o jogador escolheu numa metamagia, legível e estruturado. */
function escolhaLegivel(meta, escolha = {}, { pessoal = false, luz = false, encanta = false, padrao = "alvo", hostil = false, emVolta = false, barreira = false } = {}) {
  const out = {};
  const partes = [];
  // Numa magia que encanta (a Encantar Objeto): na magia ou no item encantado.
  const item = encanta && vaiNoItem(meta) && escolha.destino === "item";
  if (encanta && vaiNoItem(meta)) {
    out.destino = item ? "item" : "magia";
    partes.push(item ? "no item encantado (as ações dele aplicam em quem acertarem)" : "na magia");
  }
  if (meta.kind === "range2x" && pessoal) {
    out.dimensional = escolha.dimensional === "alvo" ? "alvo" : "voce";
    partes.push(out.dimensional === "alvo"
      ? "nas ações em você/emanação: viram alvo (alcance 3m × Círculo × Nível)"
      : "nas ações em você/emanação: continuam em você (dobra a distância)");
  }
  // O raio em volta do alvo: a Ampliada dobra a área em volta OU a dos alvos.
  const soEmVolta = meta.kind === "area2x" && emVolta && escolha.ampliadaRaio !== "alvos";
  if (meta.kind === "area2x" && emVolta) {
    out.ampliadaRaio = soEmVolta ? "emVolta" : "alvos";
    partes.push(soEmVolta ? "aumenta a área em volta do alvo (o raio alcança mais casas em volta de quem foi atingido)"
      : "aumenta a área dos alvos (a área em volta do alvo fica de 1 casa)");
  }
  if (meta.kind === "area2x" && luz && !soEmVolta) {
    out.ampliadaLuz = escolha.ampliadaLuz === "luz" ? "luz" : "alvos";
    partes.push(out.ampliadaLuz === "luz"
      ? "na luz do alvo: fica no alvo tocado e o raio dobra"
      : "na luz do alvo: vira área — todos dentro passam a emitir luz");
  }
  if (meta.kind === "focada") {
    out.forma = escolha.forma === "linha" ? "linha" : "cone";
    partes.push(out.forma === "linha" ? "em linha (1,5m de largura)" : "em cone (45°)");
  }
  if (meta.kind === "eolica") {
    out.sentido = escolha.sentido === "puxar" ? "puxar" : "empurrar";
    partes.push(out.sentido === "puxar" ? "puxa os alvos para perto de você" : "empurra os alvos para longe de você");
  }
  if (meta.kind === "area2x" && pessoal && !soEmVolta) {
    out.ampliada = escolha.ampliada === "toque" ? "toque" : "area";
    partes.push(out.ampliada === "toque"
      ? "nas ações em você/emanação: viram toque (vão para quem você tocar; a emanação sai dele)"
      : "nas ações em você/emanação: continuam (a emanação dobra a área)");
  }
  if (!item && (meta.alvoOuVoce || meta.kind === "selfcond")) {
    const { quem, voluntario, recebe } = comoAplicar(meta, escolha, { padrao, hostil, barreira });
    out.quem = recebe ?? (voluntario ? "aliado" : quem);
    partes.push(recebe ? RECEBE_NA_BARREIRA[recebe].replace(/^./, (c) => c.toLowerCase())
      : quem === "voce" ? "em você"
        : voluntario ? "num aliado que aceita (sem rolagem)"
          : RESISTE_NO_ALVO.has(meta.kind) ? `no alvo (${ATTRS[meta.resist] ?? "Vigor"} oposto à Conjuração)` : "no alvo");
  }
  if (!item && encadeia(meta, comoAplicar(meta, escolha, { padrao, hostil, barreira }))) {
    const { quando } = comoAplicar(meta, escolha, { padrao, hostil, barreira });
    out.quando = quando;
    partes.push(`dispara: ${QUANDO[quando].toLowerCase()}`);
  }
  if (meta.kind === "acelerada") {
    out.acelerada = escolha.acelerada === "sustentacao" ? "sustentacao" : "conjuracao";
    partes.push(out.acelerada === "sustentacao" ? "reduz a ação de sustentar" : "reduz o tempo de conjuração");
  }
  if (meta.needs === "condicao") {
    out.condicao = CONDICOES_NEGATIVAS[escolha.condicao] ? escolha.condicao : "dano_continuo";
    partes.push(`neutraliza ${CONDICOES_NEGATIVAS[out.condicao]}`);
  }
  if (meta.needs === "damageType") { out.damageType = escolha.damageType || "fogo"; partes.push(`contra ${DTYPES[out.damageType]}`); }
  if (meta.needs === "attr") { out.attr = escolha.attr || "forca"; partes.push(`em ${ATTRS[out.attr]}`); }
  if (meta.needs === "bonusTarget") { out.bonusTarget = escolha.bonusTarget || "attack"; partes.push(`em ${BONUS_TARGETS[out.bonusTarget]}`); }
  return { ...out, texto: partes.join(", ") };
}

const ROTULO_ALVOS_CADEIA = { same: "nos mesmos alvos", hitOnly: "em quem foi atingido", own: "", pick: "com o alvo escolhido na hora" };
const QUANDO_CURTO = { always: "sempre", hit: "se acertar", damage: "se causar dano", crit: "se for crítico", miss: "se errar", heal: "se curar" };

/**
 * "Como a magia funciona": o que cada ação usada dispara antes da rolagem e
 * em cadeia, depois dela — vai na descrição da magia criada.
 */
export function descreverCadeias(data) {
  const acoes = data?.system?.actions ?? [];
  const id = data?._id ?? "";
  const linhas = [];
  // O RAIO EM VOLTA DO ALVO numa frase, em quem o dispara (não uma linha à parte).
  const oEmVolta = (alvo) => {
    const m = /^↳ (.+?): o raio em volta do alvo/.exec(alvo.label ?? "");
    const parcelas = [`${alvo.damage} de ${String(DTYPES[alvo.damageType] ?? alvo.damageType).toLowerCase()}`,
      ...(alvo.extraDamage ?? []).filter((x) => String(x?.formula ?? "").trim()).map((x) => `${x.formula} de ${String(DTYPES[x.type] ?? x.type).toLowerCase()}`)];
    const casas = casasDaAcao(alvo, ENCOSTO);
    return `o raio em volta do alvo (${esc(m?.[1] ?? "")}) — toda criatura ${casas > 1 ? `a até ${casas} casas` : "adjacente"} de quem foi atingido sofre ${parcelas.join(" + ")}, sozinha: sem rolagem, sem clicar em ninguém`;
  };
  acoes.forEach((a, i) => {
    if (ehEmVolta(a)) return;
    const pre = (a.preActivations ?? []).map((p) => lerRef(p.ref)).filter((r) => r.tipo === "action" && r.id === id);
    const cad = (a.chainActions ?? []).filter((c) => lerRef(c.ref).id === id);
    // A BARREIRA (sistema de 20/12): as metamagias em você e nos aliados lá
    // dentro, que rodam uma vez quando ela é conjurada (barreiras.mjs).
    const juntas = acompanhantesDaBarreira(data, i);
    if (!pre.length && !cad.length && !juntas.length) return;
    const custo = Number(a.costMp || 0) ? ` (cobra ${a.costMp} PM)` : "";
    const partes = [];
    if (juntas.length) {
      const rotulo = (k) => esc(acoes[k]?.label?.replace(/^↳\s*/, "") ?? "?");
      const gemeas = juntas.filter((k) => ehGemeaDaBarreira(acoes[k]));
      const umaVez = juntas.filter((k) => !ehGemeaDaBarreira(acoes[k]));
      if (gemeas.length) {
        partes.push(`junto com ela, cada uma numa área igual à barreira (presa a você; some com ela): ${gemeas.map(rotulo).join("; ")}`);
      }
      if (umaVez.length) partes.push(`ao ser conjurada, uma vez, em quem está dentro: ${umaVez.map(rotulo).join("; ")}`);
    }
    if (pre.length) partes.push(`antes da rolagem: ${pre.map((r) => esc(acoes[r.indice]?.label?.replace(/^↳\s*/, "") ?? "?")).join("; ")}`);
    if (cad.length) {
      partes.push(`depois, em cadeia: ${cad.map((c) => {
        const alvo = acoes[lerRef(c.ref).indice];
        const quando = QUANDO_CURTO[c.when] ?? c.when ?? "";
        if (ehEmVolta(alvo)) return `${oEmVolta(alvo)} (${quando})`;
        const onde = ROTULO_ALVOS_CADEIA[c.targets] ? `, ${ROTULO_ALVOS_CADEIA[c.targets]}` : "";
        return `${esc(alvo?.label?.replace(/^↳\s*/, "") ?? "?")} (${quando}${onde})`;
      }).join("; ")}`);
    }
    linhas.push(`<li><strong>${esc(a.label)}</strong>${custo} — ${partes.join("; ")}.</li>`);
  });
  if (!linhas.length) return "";
  return `<p><strong>Como a magia funciona:</strong> use a ação principal; o que as metamagias acrescentam dispara sozinho, sem custo extra de PM (as ações marcadas com ↳ não se usam à parte — as que vêm em cadeia nem aparecem com botão na ficha).</p><ul>${linhas.join("")}</ul>`;
}

/** Uma linha explicando o que a metamagia faz na magia criada (janela). */
const EXPLICACAO = {
  buff: (m, c) => `Dispara em cadeia depois da ação principal (${QUANDO[c.quando].toLowerCase()}), ${c.quem === "voce" ? "em você" : "em quem a magia atingiu"} — sem custo extra de PM.`,
  selfcond: (m, c) => `Em você, em cadeia depois da ação principal (${QUANDO[c.quando].toLowerCase()}) — sem custo extra de PM.`,
  planar: (m, c) => `Teleporte em cadeia (${QUANDO[c.quando].toLowerCase()}): ${c.quem === "voce" ? "você escolhe para onde vai"
    : c.voluntario ? (c.hostil ? "clique no aliado que aceita (a magia ataca quem ela atinge: o aliado é escolhido na hora) — ele vai sem rolagem, para onde você escolher"
      : "o aliado que aceita vai sem rolagem — você escolhe para onde")
      : "cada alvo atingido resiste com Vigor oposto à Conjuração; quem falhar vai para onde você escolher"}, até Mente metros — sem custo extra de PM.`,
  eterea: (m, c) => `Intangível até o fim da cena, em cadeia (${QUANDO[c.quando].toLowerCase()})${c.quem === "voce" ? ", em você"
    : c.voluntario ? (c.hostil ? ", no aliado que aceita — clique nele na hora (sem rolagem)" : ", no aliado que aceita (sem rolagem)")
      : ": o alvo resiste com Vigor oposto à Conjuração, e Vigor anula depois"} — sem custo extra de PM.`,
  restauradora: (m, c) => `Em cadeia (${QUANDO[c.quando].toLowerCase()}): tira da aba de efeitos ${c.quem === "voce" ? "sua" : "do alvo"} um efeito com a condição escolhida.`,
  marcador: (m, c) => (c.quem === "voce"
    ? `Em você, em cadeia (${QUANDO[c.quando].toLowerCase()}): um lembrete na aba de efeitos até o fim da cena; a mudança em si é com a mesa.`
    : "No alvo, com Vigor oposto à Conjuração (anula): um lembrete na aba de efeitos até o fim da cena; a mudança em si é com a mesa."),
  acelerada: () => "Um passo a menos no tempo de conjuração (ação → ação rápida); numa magia sustentável, escolha abaixo se reduz a conjuração ou a ação de sustentar (até a ação rápida). Chegando na ação rápida, ela pode ser reação no lugar da rápida — marque no resumo.",
  focada: (m, c, e = {}) => `A área ou a emanação vira ${e.forma === "linha" ? "uma linha de 1,5m de largura" : "um cone de 45°"} saindo de você — o comprimento é o alcance da magia (na emanação, o raio dela; com a Dimensional, o dobro). Quem lança fica de fora. Cada um ${e.forma === "linha" ? "na linha" : "no cone"} rola a defesa da magia — a mesma da área, e a alternativa (a melhor das duas), se houver. A área que fica no mapa (persistente) continua em círculo.`,
  area2x: () => "Dobra a área; uma magia de alvo vira Área (1m × Círculo × Nível) — a de toque, posta ao alcance da mão (só a Dimensional a leva longe). Nas ações em você ou de emanação, escolha abaixo: continuam (a emanação dobra a área) ou viram toque — a ação em você vai para quem você tocar, e a emanação sai de quem você tocar (uma área do mesmo raio posta nele: a aura em outra pessoa). Numa magia de luz: a luz acesa num ponto dobra o raio; a que um alvo emite, escolha abaixo — vira área (todos dentro passam a emitir luz) ou fica no alvo com o dobro do raio. Numa magia com o raio em volta do alvo (o Relâmpago, a Magia Corrente), escolha abaixo: aumenta a área em volta do alvo (o raio alcança 2 casas em volta de quem foi atingido; a segunda Ampliada, 3) ou a dos alvos (como acima).",
  luminosa: () => "Os alvos da magia (ou você, numa magia só em você) passam a irradiar luz de verdade no mapa — 10m × Nível, até o fim da cena; tirar o efeito da ficha apaga a luz.",
  material: () => "Depois da magia, em cadeia, a Conjuração contra 10 + a Dureza do objeto; dando certo, ele surge no chão, onde você escolher, ao alcance da magia (até o fim da cena). O objeto é o primeiro equipamento marcado em \"Equipamentos que a magia conjura\" (ou arraste-o depois para a ação, na ficha). Sendo arma (ou sem objeto escolhido), a magia fica Bloqueável e Esquivável, com a Conjuração como ataque, e o dano BASE passa a ser o da arma — o TIPO continua o da magia (espadas de fogo: Fogo), escalonado; sem arma escolhida, o dano se escolhe na hora de usar.",
  objeto: (m) => `Uma ação à parte, na mesma conjuração, para quando o alvo for um objeto: a Conjuração contra 10 (some a Dureza do material na caixa da rolagem) — dando certo, ${m.muda} dele (${m.escala}); o resultado fica com a mesa.`,
  umbral: () => "Escuridão de verdade no mapa até o fim da cena: na área da magia (a fonte negativa do raio da área, presa a um efeito na sua ficha — desligá-lo apaga), ou uma aura de 1m × Nível em quem a magia atinge (ou em você). A luz comum não vence a escuridão; quem está dentro não enxerga.",
  duradoura: () => "Um degrau a mais na duração, cumulativo até o permanente (cena → hora → dia → mês → ano → permanente): a sustentável deixa de ser sustentável e dura uma cena (de novo, uma hora; depois, um dia, um mês, um ano, permanente); o que dura uma cena passa a durar uma hora; o que dura um dia, um mês; um mês, um ano; um ano, para sempre; uma magia de dano sem duração deixa 1 de dano contínuo do tipo dela por uma cena (Vigor anula; o psíquico, Mente), e uma de cura, a regeneração (1 PV por rodada, não acumula).",
  metamorfica: (m, c) => (c.quem === "voce"
    ? `Em você, em cadeia (${QUANDO[c.quando].toLowerCase()}): você vira a forma escolhida até o fim da cena (marque as fichas abaixo ou arraste-as depois para a ação; apagar o "Transformado em…" desfaz).`
    : `Em cadeia (${QUANDO[c.quando].toLowerCase()}), em quem a magia atingiu: Conjuração contra o Vigor dele — quem falhar vira a forma escolhida até o fim da cena (marque as fichas abaixo ou arraste-as depois para a ação).`),
  telecinetica: () => "Imobiliza (Força anula) e a magia ganha a ação de mover um alvo até 5m, para usar com a sua ação enquanto durar.",
  eolica: (m, c, e = {}) => `Os alvos atingidos são ${e.sentido === "puxar" ? "puxados para perto de você" : "empurrados para longe de você"} Nível × Círculo metros (o sistema move os tokens). Nas ações que já movem o alvo de outro jeito (teleporte, telecinese), a corrente vem em cadeia, em quem foi atingido.`,
  geossismica: () => "Os alvos atingidos ficam Caídos (até se levantarem) e sofrem 1 de dano final de Concussão, que ignora a Proteção. Numa magia que não ataca, ela ganha o ataque (Conjuração contra a Esquiva).",
  corrente: (m, c) => `Em cadeia (${QUANDO[c.quando].toLowerCase()}), o raio se espalha EM VOLTA de quem foi atingido: toda criatura adjacente a ele sofre 1 de dano bruto de raio, sozinha — sem rolagem e sem clicar em ninguém (um círculo aparece em volta do alvo). A Ampliada pode dobrar essa área. Sem custo extra de PM; com a Múltipla ou a Replicante, cada golpe tem o seu. Num Relâmpago, soma +1 de raio na área em volta que ele já tem.`,
  invisivel: () => "Antes da rolagem, os alvos ficam Indefesos (−3 na Esquiva, sem Bloqueio), sem rolagem nem CD; depois do ataque, o efeito sai sozinho.",
  vampirica: () => "A ação ganha dreno: você recupera PV igual ao dano escalonado que de fato passar.",
  potencializada: () => "Dobra o dano base; em cadeia, ao conjurar, você sofre o dano base como dano final.",
  range2x: () => "Dobra o alcance e as distâncias (teleporte, empurrão, telecinese); o toque (e a área posta ao alcance da mão) passa a ter alcance de 3m × Círculo × Nível. Nas ações em você ou de emanação, escolha abaixo se continuam em você (dobra a distância) ou viram alvo.",
  multipla: () => "Depois do primeiro alvo, clique no próximo (pode ser o mesmo; botão direito ou Esc pula). Sem custo extra de PM; cada alvo tem a sua rolagem, recebe os efeitos da magia e vê a mesma animação.",
  replicante: () => "Numa magia de alvo, o efeito sai de novo no mesmo alvo, sozinho (dois Mísseis Mágicos; duas Esferas Ígneas, cada uma com a sua rolagem). Numa de área, depois da primeira posicione a segunda, sem sobrepor. Numa que invoca, a mesma conjuração põe o dobro de criaturas no mapa. Sem custo extra de PM; a 2ª repete a animação da 1ª.",
};

/**
 * O que a metamagia faz NO ITEM ENCANTADO (a janela): as ações do item que
 * acertarem passam a aplicar o efeito; o dano entra à parte, com o tipo.
 */
export function explicacaoNoItem(meta, circ = 1, escolha = {}) {
  const fim = " Ele vai dentro do encantamento: na caixa do sistema, escolha o item e em quais ações dele (nenhuma marcada, todas — até as que são em você: marque as que atingem o alvo) — dura o que o encantamento durar.";
  const ROT_ATTR = (a) => ATTRS[a] ?? "Vigor";
  switch (meta?.kind) {
    case "damage":
      return `As ações do item que causam dano passam a causar também ${parcelaLegivel({ type: meta.dtype, formula: String(circ) })} — o dano do encantamento, uma parcela à parte com o tipo (a Proteção, a imunidade e a vulnerabilidade contam por ele; o cartão do ataque a mostra com ✨), em quem elas acertarem. Duas metamagias de dano no item: a segunda troca o tipo, não soma.${fim}`;
    case "mpdrain":
      return `Quem as ações do item que causam dano acertarem perde ${circ >= 3 ? 6 : 4} PM.${fim}`;
    case "condition": {
      const cond = meta.cond === "dano_continuo" ? rotuloDoContinuo(meta.tickType ?? "", meta.resist || "vigor").toLowerCase() : (ROTULO_COND[meta.cond] ?? meta.cond);
      return `Quem as ações do item acertarem fica ${cond}${meta.rounds ? " até o começo do turno dele" : " até o fim da cena"} — ${ROT_ATTR(meta.resist)} contra o ataque do item anula (a cada rodada).${fim}`;
    }
    case "geossismica": return `Quem as ações do item acertarem fica Caído e sofre 1 de dano final (ignora a Proteção).${fim}`;
    case "luminosa": return `Quem as ações do item acertarem passa a irradiar luz (10m × Nível) até o fim da cena.${fim}`;
    case "umbral": return `Quem as ações do item acertarem passa a carregar uma aura de escuridão (1m × Nível) até o fim da cena.${fim}`;
    case "eterea": return `Quem as ações do item acertarem fica intangível até o fim da cena — ${ROT_ATTR(meta.resist || "vigor")} contra o ataque do item anula.${fim}`;
    case "marcador": return `Quem as ações do item acertarem fica com o lembrete "${meta.marcador}" até o fim da cena (${ROT_ATTR(meta.resist || "vigor")} anula); a mudança em si é com a mesa.${fim}`;
    case "buff": {
      const ef = efeitoDoBuff(meta, circ, escolha);
      return `Quem as ações do item acertarem recebe ${ef?.rotulo ?? meta.name} — num item que alcança aliados (um instrumento, um escudo, um kit), é para eles; numa arma, vai em quem ela atinge.${fim}`;
    }
    default: return "";
  }
}

/** A nota, na descrição da magia criada, da metamagia que o Mestre resolve à mão. */
export const NOTA_SEM_AUTOMACAO = "fica registrada — o Mestre arbitra (sem automação)";

/** Metamagias que dão à magia um ataque contra alvos, quando ela não tem. */
const CRIAM_ATAQUE = ["damage", "condition", "mpdrain", "telecinetica", "geossismica"];

/** Aviso da janela: a metamagia escolhida não tem efeito nesta magia? */
export function avisoDaMetamagia(meta, { base = null, outra = null, escolha = {}, ...contexto } = {}) {
  if (!base) return "";
  const acoes = base.system?.actions ?? [];
  const danoDepois = acoes.some((a) => causaDanoDeVida(a)) || outra?.kind === "damage";
  if (meta.comDano && !danoDepois) return "esta magia não causa dano: a metamagia não terá efeito (combine com uma metamagia de dano).";
  if (meta.kind === "range2x" && escolha.dimensional !== "alvo") {
    const pessoais = acoes.filter((a) => a.targetMode === "self" || a.targetMode === "aura");
    const comAlcance = acoes.some((a) => (a.range && a.range !== "0") || a.isMelee || a.movement?.enabled
      || (a.appliesEffects ?? []).some((e) => e?.fxType === "pushOut"));
    if (pessoais.length && !comAlcance) {
      return "continuando em você, a Dimensional não muda nada nesta magia (ela não tem alcance nem distância para dobrar): escolha \"Viram alvo\" ou outra metamagia.";
    }
  }
  if (meta.kind === "focada") {
    // Vira cone ou linha o que é área ou emanação — a da magia ou a que outra
    // metamagia dela fizer (Ampliada: o alvo vira área; Vórtica: emanação).
    const outras = contexto.outras ?? (outra ? [outra] : []);
    const fazArea = outras.some((m) => ["area2x", "aura"].includes(m?.kind));
    const regioes = acoes.filter((a) => ["area", "aura"].includes(a.targetMode));
    const jaFocada = acoes.filter((a) => ["line", "cone"].includes(a.targetMode) && a.canRoll);
    // A Ampliada só faz área do que é de alvo (na linha, dobra a largura); a Vórtica faz emanação de tudo.
    const viraArea = outras.some((m) => m?.kind === "aura") || (outras.some((m) => m?.kind === "area2x") && acoes.some((a) => a.targetMode === "target"));
    if (!regioes.length && !viraArea && jaFocada.length) {
      return `esta magia já é em ${jaFocada.some((a) => a.targetMode === "line") ? "linha" : "cone"}: a Magia Focada não muda nada (com a Vórtica, ela vira emanação — e aí a Focada a põe em cone ou linha).`;
    }
    if (!regioes.length && !fazArea) {
      return "esta magia é de alvo ou pessoal: a Magia Focada não tem efeito (com a Ampliada ou a Vórtica, ela vira área — e aí a Focada a põe em cone ou linha).";
    }
    if (regioes.length && !fazArea && regioes.every((a) => a.persistArea)) {
      return "a área desta magia fica no mapa (persistente): o sistema só confere círculo no começo do turno, então ela continua em círculo — a Magia Focada não muda nada.";
    }
  }
  if (meta.kind === "area2x" && escolha.ampliada !== "toque") {
    const pessoais = acoes.filter((a) => a.targetMode === "self");
    const ampliavel = acoes.some((a) => ["target", "area", "aura", "cone", "line", "lineCustom"].includes(a.targetMode)) || outra?.kind === "aura";
    if (pessoais.length && !ampliavel) {
      return "continuando em você, a Ampliada não muda nada nesta magia (ela não tem área nem alvo): escolha \"Viram toque\" — ou outra metamagia.";
    }
  }
  const viraArea = ["area2x", "aura"].includes(outra?.kind);
  if (meta.kind === "multipla" && (viraArea || !acoes.some((a) => a.targetMode === "target"))) {
    return "a Magia Múltipla vale para magias de alvo: esta não tem uma ação contra um alvo.";
  }
  if (meta.kind === "eolica" && !viraArea && !CRIAM_ATAQUE.includes(outra?.kind)
    && !acoes.some((a) => !["self", "none"].includes(a.targetMode) && (a.canRoll || (a.appliesEffects ?? []).length || causaDanoDeVida(a)))) {
    return "a Magia Eólica vale para magias de alvo ou de área: esta não atinge ninguém (fica registrada).";
  }
  if (meta.kind === "acelerada" && escolha.acelerada === "sustentacao") {
    if (!contexto.sustentavel) return "esta magia não é sustentável: reduzir a ação de sustentar não muda nada (escolha reduzir a conjuração).";
    if (contexto.duradoura) return "com a Magia Duradoura a magia deixa de ser sustentável: reduzir a ação de sustentar não muda nada.";
  }
  if (meta.kind === "duradoura") {
    const algo = String(base.system?.duration ?? "").trim() || acoes.some((a) => causaDanoDeVida(a) || curaDeVida(a) || a.persistArea || (a.summons ?? []).length
      || (a.appliesEffects ?? []).some((e) => e.fxType !== "restore" && !duraUmInstante(e.durationMode)) || acoesQueTransformam([a]).length)
      || CRIAM_ATAQUE.includes(outra?.kind);
    if (!algo) return "esta magia não tem duração, dano nem cura: a Magia Duradoura não muda nada (fica registrada).";
  }
  if (meta.kind === "invisivel") {
    const rola = acoes.some((a) => a.canRoll && !["self", "none"].includes(a.targetMode)) || CRIAM_ATAQUE.includes(outra?.kind);
    if (!rola) return "esta magia não rola contra a defesa de um alvo: não há de quem a Magia Invisível esconder o efeito.";
  }
  return "";
}

/* ------------------------------------------------------------------ */
/*  A janela da oficina                                                */
/* ------------------------------------------------------------------ */

export class SpellForgeApp extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "ligeia-spellforge-{id}",
    classes: ["ligeia-spellforge"],
    window: { title: "Criação de Magias — Ligeia", icon: "fa-solid fa-wand-sparkles" },
    position: { width: 620, height: "auto" },
  };

  constructor(actor, options = {}) {
    super(options);
    this.actor = actor;
    // Estado da oficina. Não pode se chamar "state": em ApplicationV2 esse
    // nome é um getter (estado de renderização) e atribuir a ele quebra.
    this.forja = {
      tier: "Menor", palavra1: "", palavra2: "", palavra3: "", palavra4: "", palavra5: "", palavra6: "",
      baseId: "", nome: "", ajuste: 0,
      pecsMarcadas: new Set(), meta2i: -1, meta3i: -1, meta4i: -1, meta5i: -1, meta6i: -1,
      escolha2: {}, escolha3: {}, escolha4: {}, escolha5: {}, escolha6: {},
      // Fichas do cardápio de criaturas que a magia invoca: [{ uuid, name }].
      criaturas: [],
      // Fichas do cardápio de FORMAS das ações que transformam (Transmutar
      // Criatura, Magia Metamórfica): [{ uuid, name }].
      formas: [],
      // EQUIPAMENTOS que a magia conjura (sistema de 07/12): [{ uuid, name,
      // dureza, dano?, tipo? }] — e o filtro da lista.
      equipamentos: [], equipFiltro: "",
      // Chegando na ação rápida pela Magia Acelerada, conjurar como reação.
      reacao: false,
      // Conjurada como reação: como o sistema a oferece quando você é atacado
      // ("" = a que a magia pede; ver MODOS_DE_REACAO).
      reacaoModo: "",
      // Contra o quê ("" = o que a magia pede; ver REACAO_CONTRA).
      reacaoContra: "",
      // ...e, na sustentação acelerada até a rápida, sustentar com a reação.
      sustentarReacao: false,
      // Aprimoramentos gratuitos do círculo que o jogador desmarcou (textos).
      aprsDesligados: new Set(),
      // ...e o valor escolhido dos que têm valor ({ dano: 2 }): de o da base ao do círculo.
      aprValores: {},
    };
    this.palavras = palavrasDoAtor(actor);
    this.bases = [];       // magias da palavra1
  }

  get title() { return `Criação de Magias — ${this.actor.name}`; }

  async carregarBases() {
    this.bases = this.forja.palavra1 ? await magiasBase(this.forja.palavra1) : [];
    if (!this.bases.find((b) => b.id === this.forja.baseId)) this.forja.baseId = "";
  }

  #opcoes(lista, atual, vazio) {
    const o = [`<option value="">${vazio}</option>`];
    for (const [v, rot] of lista) {
      o.push(`<option value="${esc(v)}" ${v === atual ? "selected" : ""}>${esc(rot)}</option>`);
    }
    return o.join("");
  }

  #metamagiaBloco(n, palavra, metaIdx, escolha, contexto = {}) {
    if (!palavra) return `<p class="dica">Escolha a ${n}ª palavra arcana para ver as metamagias dela.</p>`;
    const lista = METAMAGIAS[palavra] ?? [];
    if (!lista.length) return `<p class="dica">Sem metamagias catalogadas para <b>${esc(palavra)}</b>.</p>`;
    const sel = lista[metaIdx];
    const radios = lista.map((m, i) => `
      <label class="meta-opt"><input type="radio" name="meta${n}" value="${i}" ${i === metaIdx ? "checked" : ""}>
        <b>${esc(m.name)}</b> <em>(${esc(m.lvl)})</em><br><span>${esc(m.desc)}</span></label>`).join("");
    const extra = [];
    if (sel?.needs === "damageType") {
      extra.push(`<label>Tipo de dano protegido: <select name="escolha${n}-damageType">${
        this.#opcoes(Object.entries(DTYPES), escolha.damageType || "fogo", "—")}</select></label>`);
    } else if (sel?.needs === "attr") {
      extra.push(`<label>Atributo: <select name="escolha${n}-attr">${
        this.#opcoes(Object.entries(ATTRS), escolha.attr || "forca", "—")}</select></label>`);
    } else if (sel?.needs === "bonusTarget") {
      extra.push(`<label>Bônus em: <select name="escolha${n}-bonusTarget">${
        this.#opcoes(Object.entries(BONUS_TARGETS), escolha.bonusTarget || "attack", "—")}</select></label>`);
    } else if (sel?.needs === "condicao") {
      extra.push(`<label>Condição neutralizada: <select name="escolha${n}-condicao">${
        this.#opcoes(Object.entries(CONDICOES_NEGATIVAS), escolha.condicao || "dano_continuo", "—")}</select></label>`);
    }
    // Em quem, sem escolha: o que a magia pede (quemPadrao); e se ela ataca quem atinge.
    const hostil = magiaHostil(contexto.base);
    // Na BARREIRA (pedido de 29/12, 13:40): nos inimigos, nos aliados, só em você, ou em você e nos aliados.
    const barreira = (contexto.base?.system?.actions ?? []).some((a) => ehAcaoDeBarreira(a));
    const como = { ...comoAplicar(sel, escolha, { padrao: quemPadrao(sel, contexto.base), hostil, barreira }), hostil };
    // NUMA MAGIA QUE ENCANTA (a Encantar Objeto): na magia ou no item encantado.
    const podeNoItem = !!contexto.encanta && vaiNoItem(sel);
    const item = podeNoItem && escolha.destino === "item";
    if (podeNoItem) {
      extra.push(`<label class="meta-destino">Onde a metamagia age: <select name="escolha${n}-destino">${
        this.#opcoes(Object.entries(DESTINOS), item ? "item" : "magia", "—").replace('<option value="">—</option>', "")}</select></label>`);
    }
    if (sel?.kind === "range2x" && temAcaoPessoal(contexto.base, contexto.outra)) {
      const pessoais = (contexto.base?.system?.actions ?? []).filter((a) => a.targetMode === "self" || a.targetMode === "aura");
      const modo = escolha.dimensional === "alvo" ? "alvo" : "voce";
      extra.push(`<label class="meta-dimensional">Nas ações em você / emanação${pessoais.length ? ` (${esc(pessoais.map((a) => a.label).join("; "))})` : ""}:
        <select name="escolha${n}-dimensional">${this.#opcoes(Object.entries(DIMENSIONAL), modo, "—").replace('<option value="">—</option>', "")}</select></label>`);
    }
    if (sel?.kind === "eolica") {
      extra.push(`<label>A corrente de ar: <select name="escolha${n}-sentido">${
        this.#opcoes(Object.entries(SENTIDO_EOLICA), escolha.sentido === "puxar" ? "puxar" : "empurrar", "—").replace('<option value="">—</option>', "")}</select></label>`);
    }
    if (sel?.kind === "focada") {
      extra.push(`<label>Forma: <select name="escolha${n}-forma">${
        this.#opcoes(Object.entries(FORMAS_FOCADA), escolha.forma === "linha" ? "linha" : "cone", "—").replace('<option value="">—</option>', "")}</select></label>`);
    }
    // O RAIO EM VOLTA DO ALVO (o Relâmpago; a Corrente noutra palavra): a
    // Ampliada aumenta a área em volta do alvo ou a dos alvos.
    const ampliaEmVolta = sel?.kind === "area2x" && temRaioEmVolta(contexto.base, contexto.outras);
    const soEmVolta = ampliaEmVolta && escolha.ampliadaRaio !== "alvos";
    if (ampliaEmVolta) {
      extra.push(`<label class="meta-ampliada-raio">O que a Ampliada aumenta:
        <select name="escolha${n}-ampliadaRaio">${this.#opcoes(Object.entries(AMPLIADA_RAIO), soEmVolta ? "emVolta" : "alvos", "—").replace('<option value="">—</option>', "")}</select></label>`);
    }
    if (sel?.kind === "area2x" && !soEmVolta && temAcaoPessoal(contexto.base, contexto.outra)) {
      const pessoais = (contexto.base?.system?.actions ?? []).filter((a) => a.targetMode === "self" || a.targetMode === "aura");
      const modo = escolha.ampliada === "toque" ? "toque" : "area";
      extra.push(`<label class="meta-ampliada">Nas ações em você / emanação${pessoais.length ? ` (${esc(pessoais.map((a) => a.label).join("; "))})` : ""}:
        <select name="escolha${n}-ampliada">${this.#opcoes(Object.entries(AMPLIADA), modo, "—").replace('<option value="">—</option>', "")}</select></label>`);
    }
    if (sel?.kind === "area2x" && !soEmVolta && temLuzEmAlvo(contexto.base)) {
      const modo = escolha.ampliadaLuz === "luz" ? "luz" : "alvos";
      extra.push(`<label class="meta-ampliada-luz">Na luz que o alvo passa a emitir:
        <select name="escolha${n}-ampliadaLuz">${this.#opcoes(Object.entries(AMPLIADA_LUZ), modo, "—").replace('<option value="">—</option>', "")}</select></label>`);
    }
    if (sel?.kind === "acelerada" && contexto.sustentavel) {
      const qual = escolha.acelerada === "sustentacao" ? "sustentacao" : "conjuracao";
      extra.push(`<label>A Magia Acelerada reduz: <select name="escolha${n}-acelerada">${
        this.#opcoes([["conjuracao", "o tempo de conjuração"], ["sustentacao", "a ação de sustentar"]], qual, "—").replace('<option value="">—</option>', "")}</select></label>`);
    }
    if (como.recebe && !item) {
      extra.push(`<label class="meta-na-barreira">Em quem: <select name="escolha${n}-quem">${
        this.#opcoes(opcoesNaBarreira(sel), como.recebe, "—").replace('<option value="">—</option>', "")}</select></label>`);
    } else if (sel?.alvoOuVoce && !item) {
      const opcoesQuem = RESISTE_NO_ALVO.has(sel.kind)
        ? [["alvo", `No alvo da magia (${ATTRS[sel.resist] ?? "Vigor"} oposto à Conjuração)`],
          ["aliado", como.hostil ? "Num aliado que aceita (clique nele ao conjurar; sem rolagem)" : "Num aliado que aceita (sem rolagem)"], ["voce", "Em você"]]
        : [["alvo", "No alvo da magia"], ["voce", "Em você"]];
      extra.push(`<label>Em quem: <select name="escolha${n}-quem">${
        this.#opcoes(opcoesQuem, como.voluntario ? "aliado" : como.quem, "—")}</select></label>`);
    }
    if (encadeia(sel, como) && !item) {
      extra.push(`<label>Quando dispara: <select name="escolha${n}-quando">${
        this.#opcoes(Object.entries(QUANDO), como.quando, "—")}</select></label>`);
    }
    // Na barreira, o que não vai nos inimigos não vai em cadeia: só a dica da barreira.
    const explica = !sel ? "" : item ? explicacaoNoItem(sel, contexto.circ ?? 1, escolha)
      : como.recebe && como.recebe !== "alvo" ? explicacaoNaBarreira(como.recebe)
        : [EXPLICACAO[sel.kind]?.(sel, como, escolha), como.recebe ? explicacaoNaBarreira(como.recebe) : ""].filter(Boolean).join(" ");
    const aviso = sel ? avisoDaMetamagia(sel, { ...contexto, escolha }) : "";
    return radios
      + (extra.length ? `<div class="meta-extra">${extra.join("")}</div>` : "")
      + (explica ? `<p class="dica">${esc(explica)}</p>` : "")
      + (aviso ? `<p class="aviso">⚠ ${esc(aviso)}</p>` : "");
  }

  /**
   * Fieldset do cardápio de criaturas (só nas magias que invocam): as fichas
   * que você possui e as marcadas como "conjuráveis" pelo Narrador (botão 🐾
   * na ficha da criatura) — marque quantas quiser; ao usar a magia, o sistema
   * pergunta qual delas conjurar. Uma ficha arrastada (de um compêndio, por
   * exemplo) também entra.
   */
  #criaturaBloco(base, mud, contagem = "1") {
    const nomes = invocacoesDe(base?.system?.actions)
      .map((x) => nomeDaInvocacao(x.actorName, mud).replace(/\s+—\s+arraste a ficha.*$/i, ""));
    if (!nomes.length) return "";
    const s = this.forja;
    const marcadas = new Set(s.criaturas.map((c) => c.uuid));
    const { suas, conjuraveis } = fichasParaInvocar(this.actor);
    const linha = (a) => `<label class="pec"><input type="checkbox" name="criatura" value="${esc(a.uuid)}" ${marcadas.has(a.uuid) ? "checked" : ""}> ${esc(a.name)}</label>`;
    const avulsas = s.criaturas.filter((c) => ![...suas, ...conjuraveis].some((a) => a.uuid === c.uuid));
    const n = String(contagem ?? "1");
    return `
      <fieldset><legend>Criaturas que a magia invoca</legend>
        <p class="dica">A magia invoca: <b>${esc(nomes.join("; "))}</b>${mud?.hostil ? " — hostil a todos (não é amigável a ninguém)" : ""}.
          Marque as fichas do cardápio — ao usar a magia, escolhe-se na hora qual delas conjurar${n !== "1" ? ` (<b>${esc(formulaCurta(n))}</b> por conjuração)` : ""}. Sem nenhuma, arraste a ficha depois para a ação, na ficha do item.</p>
        ${suas.length ? `<div class="sf-criaturas"><b>Suas fichas</b>${suas.map(linha).join("")}</div>` : ""}
        ${conjuraveis.length ? `<div class="sf-criaturas"><b>Conjuráveis</b> <em>(marcadas pelo Narrador)</em>${conjuraveis.map(linha).join("")}</div>` : ""}
        ${avulsas.length ? `<div class="sf-criaturas"><b>Arrastadas</b>${avulsas.map(linha).join("")}</div>` : ""}
        ${!suas.length && !conjuraveis.length && !avulsas.length ? `<p class="dica">Nenhuma ficha sua nem conjurável — arraste uma abaixo.</p>` : ""}
        <div class="sf-drop" data-sf-drop="criatura">…ou arraste para cá uma ficha (do mundo ou de um compêndio)</div>
      </fieldset>`;
  }

  /**
   * Fieldset do cardápio de FORMAS (sistema de 29/11), nas magias que
   * transformam — a Transmutar Criatura completa, ou qualquer uma com a Magia
   * Metamórfica: as fichas em que o alvo (ou você) pode virar. Ao usar a
   * magia, escolhe-se na hora qual; sem nenhuma marcada, arraste-as depois
   * para a ação, na ficha do item.
   */
  /**
   * EQUIPAMENTOS QUE A MAGIA CONJURA (sistema de 07/12): a Criar e o objeto
   * do Invocar (um botão por equipamento marcado), e a Magia Material (o
   * primeiro marcado). A lista: os da sua ficha, os do mundo e os do
   * compêndio Equipamentos, com a busca; ou arraste um de qualquer lugar.
   */
  #equipamentoBloco(base, metas) {
    const material = (metas ?? []).some((m) => m?.kind === "material");
    const conjura = !!base && conjuraEquipamento(base);
    if (!base || (!conjura && !material)) return "";
    const s = this.forja;
    const marcados = new Set(s.equipamentos.map((e) => e.uuid));
    const { seus, mundo, compendio } = this.equipDisponiveis ?? { seus: [], mundo: [], compendio: [] };
    const filtro = semAcento(String(s.equipFiltro ?? "")).trim();
    const casa = (e) => !filtro || semAcento(`${e.name} ${e.categoria ?? ""}`).includes(filtro);
    const resumo = (e) => ` <em>(${e.dano != null ? `${DTYPES[e.tipo] ?? e.tipo} +${e.dano}; ` : ""}Dureza ${e.dureza})</em>`;
    const linha = (e) => `<label class="pec"><input type="checkbox" name="equipamento" value="${esc(e.uuid)}" ${marcados.has(e.uuid) ? "checked" : ""}> ${esc(e.name)}${resumo(e)}</label>`;
    const grupo = (titulo, lista) => {
      const l = lista.filter((e) => !marcados.has(e.uuid) && casa(e));
      return l.length ? `<div class="sf-criaturas sf-equip-lista"><b>${titulo}</b>${l.map(linha).join("")}</div>` : "";
    };
    const nomeBase = base.name;
    const explica = [
      conjura && /^criar$/i.test(nomeBase)
        ? "A Criar faz um objeto por conjuração: cada equipamento marcado ganha os seus botões — <b>Criar</b> (Conjuração contra 10 + a Dureza dele; dando certo, ele surge no chão, ao alcance da magia) e <b>Criar e arremessar</b> (contra a Esquiva, com o dano e o tipo da arma; num objeto que não é arma, o tipo e o dano se escolhem na hora)."
        : conjura ? "Cada equipamento marcado ganha o seu botão: ele vem para onde a magia o conjura (o objeto encantado do Invocar, na sua ficha, com o bônus nas rolagens com ele)." : "",
      material ? "A <b>Magia Material</b> lança UM objeto junto da magia — o primeiro marcado: a dificuldade é 10 + a Dureza dele e, se for arma, o dano base da magia passa a ser o dela (o tipo continua o da magia), contra Esquiva ou Bloqueio. Sem nenhum, o dano do objeto se escolhe na hora de usar." : "",
      "Sem nenhum marcado, a magia fica com o marcador: arraste o equipamento para a ação depois, na ficha do item.",
    ].filter(Boolean).join(" ");
    const escolhidos = s.equipamentos;
    return `
      <fieldset class="sf-equipamentos"><legend>Equipamentos que a magia conjura</legend>
        <p class="dica">${explica}</p>
        ${escolhidos.length ? `<div class="sf-criaturas"><b>Marcados</b>${escolhidos.map(linha).join("")}</div>` : ""}
        <label class="linha">Procurar: <input type="search" name="equipFiltro" value="${esc(s.equipFiltro ?? "")}" placeholder="espada, lança, corda…"></label>
        ${grupo("Na sua ficha", seus)}
        ${grupo("No mundo", mundo)}
        ${grupo("No compêndio Equipamentos", compendio)}
        <div class="sf-drop" data-sf-drop="equipamento">…ou arraste para cá um equipamento (da ficha, do mundo ou de um compêndio)</div>
      </fieldset>`;
  }

  #formaBloco(base, metas) {
    if (!base || !transformaNaMagia(base, metas)) return "";
    const s = this.forja;
    const marcadas = new Set(s.formas.map((c) => c.uuid));
    const { suas, conjuraveis } = fichasParaInvocar(this.actor);
    const linha = (a) => `<label class="pec"><input type="checkbox" name="forma" value="${esc(a.uuid)}" ${marcadas.has(a.uuid) ? "checked" : ""}> ${esc(a.name)}</label>`;
    const avulsas = s.formas.filter((c) => ![...suas, ...conjuraveis].some((a) => a.uuid === c.uuid));
    return `
      <fieldset><legend>Formas da transformação</legend>
        <p class="dica">A magia transforma (a ficha e o token viram os da criatura — Desafio até 2× Nível, salvo peculiaridade).
          Marque as fichas do cardápio — ao usar a magia, escolhe-se na hora em qual virar. Para desfazer, apague o efeito
          "Transformado em…" na ficha da forma. Sem nenhuma, arraste as fichas depois para a ação, na ficha do item.</p>
        ${suas.length ? `<div class="sf-criaturas"><b>Suas fichas</b>${suas.map(linha).join("")}</div>` : ""}
        ${conjuraveis.length ? `<div class="sf-criaturas"><b>Conjuráveis</b> <em>(marcadas pelo Narrador)</em>${conjuraveis.map(linha).join("")}</div>` : ""}
        ${avulsas.length ? `<div class="sf-criaturas"><b>Arrastadas</b>${avulsas.map(linha).join("")}</div>` : ""}
        ${!suas.length && !conjuraveis.length && !avulsas.length ? `<p class="dica">Nenhuma ficha sua nem conjurável — arraste uma abaixo.</p>` : ""}
        <div class="sf-drop" data-sf-drop="forma">…ou arraste para cá uma ficha (do mundo ou de um compêndio)</div>
      </fieldset>`;
  }

  async _renderHTML() {
    await this.carregarBases();
    const s = this.forja;
    this.equipDisponiveis = await equipamentosDisponiveis(this.actor);
    const { circ, pm } = TIERS[s.tier];
    const base = this.bases.find((b) => b.id === s.baseId) ?? null;
    const pecs = base ? parsePeculiaridades(base) : [];
    this.pecsAtuais = pecs;
    const efetivo = tierEfetivo(s.tier);
    const valida = (p) => !p.circulos || p.circulos.has(efetivo);
    // A soma das marcadas (e do ajuste) na Conjuração, conta à vista: os +
    // somam, os − subtraem — a mesma conta que vai para a descrição.
    const somaPec = somaDasPeculiaridades([...s.pecsMarcadas].sort((a, b) => a - b)
      .map((i) => pecs[i]).filter((p) => p && valida(p)), s.ajuste);
    const soma = somaPec.total;
    const aprs = base ? aprimoramentosDoCirculo(base, s.tier, s.aprsDesligados) : [];
    // Os que têm valor (o dano, a cura...) se escolhem num seletor; os outros, numa caixa.
    const escolhasApr = base ? escolhasDosAprimoramentos(base, s.tier, s.aprValores, s.aprsDesligados) : [];
    const comValor = new Set(escolhasApr.map((e) => e.tipo));
    const aprsDeMarcar = aprs.map((a, i) => ({ a, i })).filter(({ a }) => !comValor.has(a.tipo));
    const metaDe = (n) => (circ >= n ? (METAMAGIAS[s[`palavra${n}`]] ?? [])[s[`meta${n}i`]] ?? null : null);
    const metasEscolhidas = PALAVRAS_EXTRA.map(metaDe).filter(Boolean);
    const mudancas = mudancasDaInvocacao([...s.pecsMarcadas].map((i) => pecs[i]).filter((p) => p && valida(p)), {
      circ, metas: metasEscolhidas,
    });
    // Tempo de conjuração depois da Magia Acelerada (as que reduzem a
    // conjuração — na sustentável, cada uma escolhe); chegando na ação rápida
    // pela Acelerada, a escolha de conjurar como reação.
    const castingBase = base?.system?.casting || "Ação";
    let casting = castingBase;
    const aceleraSust = (n) => metaDe(n)?.kind === "acelerada" && s[`escolha${n}`]?.acelerada === "sustentacao";
    const aceleraConj = (n) => metaDe(n)?.kind === "acelerada" && !aceleraSust(n);
    const nAceleradasConj = PALAVRAS_EXTRA.filter(aceleraConj).length;
    for (let i = 0; i < nAceleradasConj; i++) casting = acelerar(casting);
    const podeReacao = podeConjurarComReacao(casting, nAceleradasConj);
    // Sustentação e duração: a da base (ou a da peculiaridade marcada), com a
    // Acelerada na sustentação e a Duradoura (saeculorum).
    const pecSust = [...s.pecsMarcadas].map((i) => pecs[i]).filter((p) => p && valida(p))
      .map((p) => semAcento(p.texto).match(/^sustentavel\s*[—-]\s*([a-z ]+?)(?:\s*\(|$)/)).filter(Boolean)
      .map((m) => custoDaConjuracao(m[1])).filter((c) => c !== "none");
    const duracaoComPec = pecSust.length
      ? `Sustentável — ${ROTULO_SUSTENTAR[pecSust.sort((a, b) => ["free", "simple", "movement", "standard"].indexOf(a) - ["free", "simple", "movement", "standard"].indexOf(b))[0]]}`
      : (base?.system?.duration || "");
    const sustentavel = !!base && custoDeSustentar(duracaoComPec) !== "none";
    const nDuradouras = metasEscolhidas.filter((m) => m.kind === "duradoura").length;
    const nAceleradasSust = PALAVRAS_EXTRA.filter(aceleraSust).length;
    let custoSustAcelerado = custoDeSustentar(duracaoComPec);
    for (let i = 0; i < nAceleradasSust; i++) custoSustAcelerado = acelerarSustentacao(custoSustAcelerado);
    const podeSustentarReacao = sustentavel && !nDuradouras && podeSustentarComReacao(custoSustAcelerado, nAceleradasSust);
    if (!podeSustentarReacao) s.sustentarReacao = false;
    const duracaoFinal = base ? duracaoDaMagia(duracaoComPec, {
      aceleradasSust: nAceleradasSust, duradouras: nDuradouras, sustentarReacao: s.sustentarReacao,
    }) : "";
    if (!podeReacao) s.reacao = false;
    const castingFinal = podeReacao && s.reacao ? "Reação" : casting;
    // Quantas criaturas por conjuração (Múltipla soma a base; Replicante dobra).
    let contagem = 1;
    let multiplas = 1;
    for (const m of metasEscolhidas) {
      if (m.kind === "multipla") multiplas++;
    }
    contagem = multiplas * (metasEscolhidas.some((m) => m.kind === "replicante") ? 2 : 1);

    const el = document.createElement("div");
    el.className = "spellforge-form";
    const semPalavras = !this.palavras.size;
    // Todas as palavras da ficha em cada seletor: as palavras podem se repetir.
    const optPal = (atual) => this.#opcoes(
      [...this.palavras.entries()]
        .map(([p, fonte]) => [p, fonte.startsWith("traço") ? `${p} (${fonte})` : p]),
      atual, "— escolha —");

    el.innerHTML = `
      <style>
        .ligeia-spellforge .spellforge-form { padding: 6px 10px; max-height: 72vh; overflow-y: auto; }
        .ligeia-spellforge fieldset { border: 1px solid var(--color-border-light-primary, #888);
          border-radius: 6px; margin: 6px 0; padding: 6px 10px; }
        .ligeia-spellforge legend { font-weight: bold; padding: 0 6px; }
        .ligeia-spellforge label { display: block; margin: 3px 0; }
        .ligeia-spellforge .linha { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
        .ligeia-spellforge .linha > label { flex: 1 1 160px; }
        .ligeia-spellforge select, .ligeia-spellforge input[type=text], .ligeia-spellforge input[type=number] {
          width: 100%; }
        .ligeia-spellforge .pec { display: block; margin: 2px 0; font-size: 0.92em; }
        .ligeia-spellforge .pec b { color: var(--color-text-hyperlink, #46c); }
        .ligeia-spellforge .pec.fora { opacity: 0.45; }
        .ligeia-spellforge .pec-tipo { display: inline-block; width: 1.1em; text-align: center; opacity: 0.85; }
        .ligeia-spellforge .pec-alt { opacity: 0.7; }
        .ligeia-spellforge .pec-escolha { margin: 0 0 4px 2.2em; font-size: 0.9em; }
        .ligeia-spellforge .pec-escolha select { width: auto; }
        .ligeia-spellforge .aprs { margin-top: 6px; font-size: 0.92em; }
        .ligeia-spellforge .aprs ul { margin: 2px 0 0 18px; }
        .ligeia-spellforge .aprs .apr-valor { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
        .ligeia-spellforge .aprs .apr-valor select { width: auto; flex: 0 1 auto; min-width: 0; }
        .ligeia-spellforge .aprs .apr-valor small { opacity: 0.75; }
        .ligeia-spellforge .meta-opt { display: block; margin: 4px 0; font-size: 0.92em; }
        .ligeia-spellforge .meta-opt span { opacity: 0.85; }
        .ligeia-spellforge .dica { opacity: 0.75; font-style: italic; }
        .ligeia-spellforge .aviso { color: var(--color-level-warning, #c80); font-size: 0.92em; margin: 2px 0; }
        .ligeia-spellforge .meta-extra { display: flex; gap: 10px; flex-wrap: wrap; margin: 4px 0; }
        .ligeia-spellforge .meta-extra > label { flex: 1 1 170px; }
        .ligeia-spellforge .resumo { background: rgba(120,120,160,0.12); border-radius: 6px;
          padding: 6px 10px; margin: 6px 0; }
        .ligeia-spellforge footer { display: flex; gap: 8px; justify-content: flex-end; margin: 8px 0 4px; }
        .ligeia-spellforge .sf-drop { border: 1px dashed var(--color-border-light-primary, #888); border-radius: 6px;
          padding: 6px; margin-top: 4px; text-align: center; font-size: 0.9em; opacity: 0.8; }
        .ligeia-spellforge .sf-drop.sobre { background: rgba(120,160,120,0.2); opacity: 1; }
        .ligeia-spellforge .sf-criaturas { display: flex; flex-wrap: wrap; gap: 2px 14px; margin: 4px 0; }
        .ligeia-spellforge .sf-criaturas > b { flex: 1 0 100%; }
        .ligeia-spellforge .sf-criaturas .pec { flex: 0 1 auto; }
        .ligeia-spellforge .sf-equip-lista { max-height: 11em; overflow-y: auto; }
      </style>
      ${semPalavras ? `<p class="dica">⚠ ${esc(this.actor.name)} não possui nenhuma habilidade
        "Palavra Arcana [x]" na ficha (em qualquer nível) — adicione ao menos uma para criar magias.</p>` : ""}
      <fieldset><legend>1 · Círculo e palavra principal</legend>
        <div class="linha">
          <label>Círculo
            <select name="tier">${this.#opcoes(Object.keys(TIERS).map((t) => [t, `${t.replace(/ \((\d) palavras\)$/, " — $1 palavras")} (${TIERS[t].pm} PM)`]), s.tier, "—").replace('<option value="">—</option>', "")}</select>
          </label>
          <label>Palavra principal
            <select name="palavra1" ${semPalavras ? "disabled" : ""}>${optPal(s.palavra1)}</select>
          </label>
          <label>Magia Menor de base
            <select name="baseId" ${!s.palavra1 ? "disabled" : ""}>${this.#opcoes(this.bases.map((b) => [b.id, b.name]), s.baseId, s.palavra1 ? "— escolha —" : "— escolha a palavra —")}</select>
          </label>
        </div>
      </fieldset>
      <fieldset><legend>2 · Peculiaridades (a soma vira bônus na Conjuração)</legend>
        ${base && pecs.length ? `<p class="dica">⚙ muda a magia criada · ✎ só fica registrada (o Mestre arbitra) · ⇄ alternativas: marcar uma desmarca as outras.</p>` : ""}
        ${base ? (pecs.length ? pecs.map((p, i) => {
          const ok = valida(p);
          const marcada = s.pecsMarcadas.has(i) && ok;
          const tipo = p.muda ? `<span class="pec-tipo" title="Muda a magia criada">⚙</span>`
            : `<span class="pec-tipo" title="Só fica registrada na magia (efeito narrativo)">✎</span>`;
          const alt = p.grupo ? ` <span class="pec-alt" title="Alternativa: só uma destas vale">⇄</span>` : "";
          // O tipo de dano que a peculiaridade pede (Armadura Arcana).
          const escolha = marcada && p.pede === "dtype"
            ? `<label class="pec-escolha">Tipo de dano: <select name="pec-dtype" data-pec="${i}">${
              this.#opcoes(Object.entries(DTYPES), s.pecEscolhas?.[i]?.damageType || "fogo", "—").replace('<option value="">—</option>', "")}</select></label>`
            : "";
          return `
          <label class="pec ${ok ? "" : "fora"}" ${ok ? "" : `title="Não vale no Círculo ${esc(s.tier)}"`}>
            <input type="checkbox" name="pec" value="${i}" ${marcada ? "checked" : ""} ${ok ? "" : "disabled"}>
            ${tipo} <b>${p.mod >= 0 ? "+" : ""}${p.mod}</b> — ${esc(p.texto)}${alt}</label>${escolha}`;
        }).join("")
          : `<p class="dica">Nenhuma peculiaridade com modificador numérico encontrada nesta magia.</p>`)
        : `<p class="dica">Escolha a magia de base para listar as peculiaridades dela.</p>`}
        ${aprs.length ? `<div class="aprs"><b>Aprimoramentos gratuitos do Círculo ${esc(s.tier)}</b> — ${[
          escolhasApr.length ? "escolha o valor, do da magia de base ao do círculo" : "",
          aprsDeMarcar.length ? "vêm marcados; desmarque o que não quiser na magia" : ""].filter(Boolean).join("; ")}:${
          escolhasApr.map((e) => `<label class="pec apr-valor">${esc(e.rotulo)}
            <select name="aprValor" data-tipo="${esc(e.tipo)}">${e.opcoes.map((v) => `<option value="${v}" ${v === e.valor ? "selected" : ""}>${v}${
              v === e.max ? (e.tipo === "dano" && circ > 3 ? ` — o da lendária de ${circ} palavras (+1 por palavra além da 3ª)` : ` — o do Círculo ${esc(tierEfetivo(s.tier))}`)
                : v === e.de ? " — o da magia de base, sem o aprimoramento" : ""}</option>`).join("")}</select>
            <small>${esc(e.textos.join("; "))}</small></label>`).join("")}${
          aprsDeMarcar.map(({ a, i }) => `<label class="pec"><input type="checkbox" name="apr" value="${i}" ${a.desligado ? "" : "checked"}>
            ${esc(a.texto)}${a.tipo === "dano" && circ > 3 ? ` — <b>${esc(String(a.valorNoCirculo))}</b> na lendária de ${circ} palavras (+1 por palavra além da 3ª)` : ""}${a.tipo ? "" : " <em>— registrar/aplicar manualmente</em>"}</label>`).join("")}</div>` : ""}
        <label class="linha" style="margin-top:6px">Ajuste manual (peculiaridades fora da lista):
          <input type="number" name="ajuste" value="${Number(s.ajuste) || 0}" step="1" style="max-width:90px">
        </label>
      </fieldset>
      ${PALAVRAS_EXTRA.filter((n) => circ >= n).map((n) => `
      <fieldset><legend>${n + 1} · ${ORDINAL[n]} palavra e metamagia${n === circ && n >= 3 ? " (prevalece em conflito)" : ""}</legend>
        ${n === 2 ? `<p class="dica">As palavras podem se repetir (ex.: ignis + majesto + majesto).${circ >= 4 ? " Magia lendária: até seis palavras, uma metamagia por palavra além da primeira (os efeitos se somam)." : ""}</p>` : ""}
        <label>${ORDINAL[n]} palavra arcana
          <select name="palavra${n}">${optPal(s[`palavra${n}`])}</select></label>
        ${this.#metamagiaBloco(n, s[`palavra${n}`], s[`meta${n}i`], s[`escolha${n}`], { base, outra: metasEscolhidas.find((m) => m !== metaDe(n)) ?? null,
          outras: PALAVRAS_EXTRA.filter((k) => k !== n).map(metaDe).filter(Boolean),
          sustentavel, duradoura: nDuradouras > 0, encanta: encantaItem(base), circ })}
      </fieldset>`).join("")}
      ${this.#criaturaBloco(base, mudancas, String(contagem))}
      ${this.#formaBloco(base, metasEscolhidas)}
      ${this.#equipamentoBloco(base, metasEscolhidas)}
      <fieldset><legend>Nome e resumo</legend>
        <label>Nome da nova magia
          <input type="text" name="nome" value="${esc(s.nome)}" placeholder="${esc(base ? `${base.name} (${s.tier})` : "")}"></label>
        <div class="resumo">
          Custo: <b>${pm} PM</b> · Peculiaridades na Conjuração: ${somaPec.termos.length > 1 ? `${esc(somaPec.parcelas)} = ` : ""}<b>${comSinal(soma)}</b>
          ${PALAVRAS_EXTRA.filter((n) => circ >= n).map((n) => ` · Metamagia ${n}: <b>${esc(metaDe(n)?.name ?? "—")}</b>`).join("")}
          ${metasEscolhidas.length > new Set(metasEscolhidas.map((m) => m.name)).size
            ? `<br><em>A mesma metamagia mais de uma vez: área/alcance/alvos somam a base (duas vezes, o triplo; três, o quádruplo).</em>` : ""}
          ${base ? `<br>Conjuração: <b>${esc(castingFinal)}</b> (${esc(ROTULO_ACAO[custoDaConjuracao(castingFinal)])})${casting !== castingBase ? ` — era ${esc(castingBase)}` : ""}` : ""}
          ${base && (duracaoFinal || duracaoComPec) ? `<br>Duração: <b>${esc(duracaoFinal || "instantânea")}</b>${custoDeSustentar(duracaoFinal) !== "none" ? ` (sustentar: ${esc(ROTULO_ACAO[custoDeSustentar(duracaoFinal)])} por turno)` : ""}${duracaoFinal !== duracaoComPec ? ` — era ${esc(duracaoComPec || "instantânea")}` : ""}` : ""}
          ${circ >= 4 ? `<br><em>Lendária: no sistema ela fica como Círculo Maior (com ${pm} PM); as palavras além da 3ª ficam na receita e na descrição.</em>` : ""}
        </div>
        ${podeReacao ? `<label class="pec"><input type="checkbox" name="reacao" ${s.reacao ? "checked" : ""}>
          Conjurar como <b>reação</b>, em vez da ação rápida (Magia Acelerada)</label>` : ""}
        ${base && castingFinal === "Reação" ? `<label class="linha sf-reacao">Quando você for atacado:
          <select name="reacaoModo">${this.#opcoes(Object.entries(MODOS_DE_REACAO), MODOS_DE_REACAO[s.reacaoModo] ? s.reacaoModo : reacaoSugerida(base.system?.actions), "—").replace('<option value="">—</option>', "")}</select></label>
          <p class="dica">Defesa: anula o ataque se a Conjuração o superar (sumir, bloquear de vez) — perdendo, nada dela acontece. Ativável: reduz o dano, protege ou cura — acontece antes da defesa, que é rolada normalmente.</p>
          ${(MODOS_DE_REACAO[s.reacaoModo] ? s.reacaoModo : reacaoSugerida(base.system?.actions)) !== "comum" ? `<label class="linha sf-reacao-contra">Serve contra:
          <select name="reacaoContra">${this.#opcoes(Object.entries(REACAO_CONTRA), REACAO_CONTRA[s.reacaoContra] ? s.reacaoContra : contraSugerido(s.palavra1), "—").replace('<option value="">—</option>', "")}</select></label>` : ""}` : ""}
        ${podeSustentarReacao ? `<label class="pec"><input type="checkbox" name="sustentarReacao" ${s.sustentarReacao ? "checked" : ""}>
          Sustentar com a <b>reação</b>, em vez da ação rápida (Magia Acelerada)</label>` : ""}
      </fieldset>
      <footer>
        <button type="button" data-action="cancelar">Cancelar</button>
        <button type="button" data-action="criar" ${base ? "" : "disabled"}><i class="fa-solid fa-wand-sparkles"></i> Criar magia</button>
      </footer>`;
    return el;
  }

  _replaceHTML(result, content) {
    content.replaceChildren(result);
    this.#listeners(content);
  }

  #listeners(root) {
    const s = this.forja;
    const on = (sel, ev, fn) => root.querySelectorAll(sel).forEach((n) => n.addEventListener(ev, fn));
    on('select[name=tier]', "change", (e) => { s.tier = e.target.value; this.render(); });
    on('select[name=palavra1]', "change", (e) => {
      s.palavra1 = e.target.value; s.baseId = ""; s.pecsMarcadas.clear(); s.pecEscolhas = {}; s.aprsDesligados.clear(); s.aprValores = {};
      this.render();
    });
    on('select[name=baseId]', "change", (e) => { s.baseId = e.target.value; s.pecsMarcadas.clear(); s.pecEscolhas = {}; s.aprsDesligados.clear(); s.aprValores = {}; s.criaturas = []; s.formas = []; this.render(); });
    // O valor de um aprimoramento com valor (o dano 2 numa Maior que daria 3). O do
    // círculo é o padrão: escolhê-lo de novo volta a acompanhar o círculo.
    on('select[name=aprValor]', "change", (e) => {
      const base = this.bases.find((b) => b.id === s.baseId);
      const tipo = e.target.dataset.tipo;
      const esc_ = base ? escolhasDosAprimoramentos(base, s.tier, s.aprValores, s.aprsDesligados).find((x) => x.tipo === tipo) : null;
      if (!esc_) return;
      const v = Number(e.target.value);
      // Desmarcados pelo jeito antigo saem: agora vale o seletor.
      for (const t of esc_.textos) s.aprsDesligados.delete(t);
      if (v === esc_.max) delete s.aprValores[tipo];
      else s.aprValores[tipo] = v;
      this.render();
    });
    // Aprimoramentos gratuitos: desmarcar deixa de fora da magia (guardado pelo texto).
    on('input[name=apr]', "change", (e) => {
      const base = this.bases.find((b) => b.id === s.baseId);
      const a = base ? aprimoramentosDoCirculo(base, s.tier, s.aprsDesligados)[Number(e.target.value)] : null;
      if (!a) return;
      if (e.target.checked) s.aprsDesligados.delete(a.texto);
      else s.aprsDesligados.add(a.texto);
      this.render();
    });
    on('input[name=pec]', "change", (e) => {
      const i = Number(e.target.value);
      if (e.target.checked) {
        s.pecsMarcadas.add(i);
        // Alternativas: marcar uma desmarca as outras do mesmo grupo.
        const grupo = this.pecsAtuais?.[i]?.grupo;
        if (grupo) {
          this.pecsAtuais.forEach((p, k) => { if (k !== i && p.grupo === grupo) s.pecsMarcadas.delete(k); });
        }
      } else {
        s.pecsMarcadas.delete(i);
      }
      this.render();
    });
    on('select[name=pec-dtype]', "change", (e) => {
      const i = Number(e.target.dataset.pec);
      (s.pecEscolhas ??= {})[i] = { damageType: e.target.value };
    });
    on('input[name=ajuste]', "change", (e) => { s.ajuste = Number(e.target.value) || 0; this.render(); });
    for (const n of PALAVRAS_EXTRA) {
      on(`select[name=palavra${n}]`, "change", (e) => {
        s[`palavra${n}`] = e.target.value; s[`meta${n}i`] = -1; s[`escolha${n}`] = {};
        this.render();
      });
      on(`input[name=meta${n}]`, "change", (e) => { s[`meta${n}i`] = Number(e.target.value); s[`escolha${n}`] = {}; this.render(); });
      // A da Dimensional muda o aviso da janela: redesenha.
      on(`select[name=escolha${n}-dimensional]`, "change", (e) => {
        s[`escolha${n}`].dimensional = e.target.value;
        this.render();
      });
      // A da Ampliada também (toque ou área).
      on(`select[name=escolha${n}-ampliada]`, "change", (e) => {
        s[`escolha${n}`].ampliada = e.target.value;
        this.render();
      });
      // E a do raio em volta do alvo (a área em volta ou a dos alvos).
      on(`select[name=escolha${n}-ampliadaRaio]`, "change", (e) => {
        s[`escolha${n}`].ampliadaRaio = e.target.value;
        this.render();
      });
      // E a da luz (vira área ou dobra o raio).
      on(`select[name=escolha${n}-ampliadaLuz]`, "change", (e) => {
        s[`escolha${n}`].ampliadaLuz = e.target.value;
        this.render();
      });
      // Na magia ou no item encantado (numa magia que encanta): muda o que a janela mostra.
      on(`select[name=escolha${n}-destino]`, "change", (e) => {
        s[`escolha${n}`].destino = e.target.value;
        this.render();
      });
      // A forma da Magia Focada (cone ou linha).
      on(`select[name=escolha${n}-forma]`, "change", (e) => {
        s[`escolha${n}`].forma = e.target.value;
        this.render();
      });
      on(`select[name=escolha${n}-sentido]`, "change", (e) => {
        s[`escolha${n}`].sentido = e.target.value;
        this.render();
      });
      // A da Acelerada (conjuração ou sustentação) muda o resumo: redesenha.
      on(`select[name=escolha${n}-acelerada]`, "change", (e) => {
        s[`escolha${n}`].acelerada = e.target.value;
        this.render();
      });
      for (const campo of ["damageType", "attr", "bonusTarget", "condicao", "quando"]) {
        on(`select[name=escolha${n}-${campo}]`, "change", (e) => {
          s[`escolha${n}`][campo] = e.target.value;
        });
      }
      // Trocar em quem muda o padrão de quando dispara (você: sempre; alvo: se acertar).
      on(`select[name=escolha${n}-quem]`, "change", (e) => {
        const esc2 = s[`escolha${n}`];
        esc2.quem = e.target.value;
        delete esc2.quando;
        this.render();
      });
    }
    on('input[name=reacao]', "change", (e) => { s.reacao = e.target.checked; this.render(); });
    on('select[name=reacaoModo]', "change", (e) => { s.reacaoModo = e.target.value; this.render(); });
    on('select[name=reacaoContra]', "change", (e) => { s.reacaoContra = e.target.value; this.render(); });
    on('input[name=sustentarReacao]', "change", (e) => { s.sustentarReacao = e.target.checked; this.render(); });
    on('input[name=nome]', "input", (e) => { s.nome = e.target.value; });
    on('input[name=criatura]', "change", (e) => {
      const uuid = e.target.value;
      if (e.target.checked) {
        const ator = [...(globalThis.game?.actors ?? [])].find((a) => a.uuid === uuid);
        if (!s.criaturas.some((c) => c.uuid === uuid)) s.criaturas.push({ uuid, name: ator?.name ?? uuid });
      } else {
        s.criaturas = s.criaturas.filter((c) => c.uuid !== uuid);
      }
    });
    on('[data-sf-drop=criatura]', "dragover", (e) => { e.preventDefault(); e.currentTarget.classList.add("sobre"); });
    on('[data-sf-drop=criatura]', "dragleave", (e) => e.currentTarget.classList.remove("sobre"));
    on('[data-sf-drop=criatura]', "drop", async (e) => {
      e.preventDefault();
      e.currentTarget.classList.remove("sobre");
      const ficha = await fichaArrastada(e);
      if (!ficha) return ui.notifications.warn("Arraste uma ficha (personagem, NPC ou veículo).");
      if (!s.criaturas.some((c) => c.uuid === ficha.uuid)) s.criaturas.push({ uuid: ficha.uuid, name: ficha.name });
      this.render();
    });
    on('input[name=forma]', "change", (e) => {
      const uuid = e.target.value;
      if (e.target.checked) {
        const ator = [...(globalThis.game?.actors ?? [])].find((a) => a.uuid === uuid);
        if (!s.formas.some((c) => c.uuid === uuid)) s.formas.push({ uuid, name: ator?.name ?? uuid });
      } else {
        s.formas = s.formas.filter((c) => c.uuid !== uuid);
      }
    });
    on('[data-sf-drop=forma]', "dragover", (e) => { e.preventDefault(); e.currentTarget.classList.add("sobre"); });
    on('[data-sf-drop=forma]', "dragleave", (e) => e.currentTarget.classList.remove("sobre"));
    on('[data-sf-drop=forma]', "drop", async (e) => {
      e.preventDefault();
      e.currentTarget.classList.remove("sobre");
      const ficha = await fichaArrastada(e);
      if (!ficha) return ui.notifications.warn("Arraste uma ficha (personagem, NPC ou veículo).");
      if (!s.formas.some((c) => c.uuid === ficha.uuid)) s.formas.push({ uuid: ficha.uuid, name: ficha.name });
      this.render();
    });
    // EQUIPAMENTOS (sistema de 07/12): marcar, procurar, arrastar.
    on('input[name=equipamento]', "change", (e) => {
      const uuid = e.target.value;
      if (e.target.checked) {
        const { seus = [], mundo = [], compendio = [] } = this.equipDisponiveis ?? {};
        const achado = [...seus, ...mundo, ...compendio].find((x) => x.uuid === uuid);
        if (achado && !s.equipamentos.some((x) => x.uuid === uuid)) s.equipamentos.push({ ...achado });
      } else {
        s.equipamentos = s.equipamentos.filter((x) => x.uuid !== uuid);
      }
      this.render();
    });
    on('input[name=equipFiltro]', "change", (e) => { s.equipFiltro = e.target.value; this.render(); });
    on('[data-sf-drop=equipamento]', "dragover", (e) => { e.preventDefault(); e.currentTarget.classList.add("sobre"); });
    on('[data-sf-drop=equipamento]', "dragleave", (e) => e.currentTarget.classList.remove("sobre"));
    on('[data-sf-drop=equipamento]', "drop", async (e) => {
      e.preventDefault();
      e.currentTarget.classList.remove("sobre");
      const eq = await equipamentoArrastado(e);
      if (!eq) return ui.notifications.warn("Arraste um equipamento (da ficha, do mundo ou de um compêndio).");
      if (!s.equipamentos.some((x) => x.uuid === eq.uuid)) s.equipamentos.push(eq);
      this.render();
    });
    on('[data-action=cancelar]', "click", () => this.close());
    on('[data-action=criar]', "click", () => this.criar());
  }

  async criar() {
    const s = this.forja;
    const base = this.bases.find((b) => b.id === s.baseId);
    if (!base) return ui.notifications.warn("Escolha a magia de base.");
    const { circ } = TIERS[s.tier];
    const estado = {
      base, tier: s.tier, nome: s.nome.trim(), palavra1: s.palavra1, pecs: [], ajuste: s.ajuste,
      criaturas: invocaCriatura(base) ? s.criaturas : [], reacao: s.reacao, sustentarReacao: s.sustentarReacao,
      reacaoModo: s.reacaoModo || "", reacaoContra: s.reacaoContra || "",
      semAprimoramentos: [...s.aprsDesligados],
      valoresDosAprimoramentos: { ...s.aprValores },
      bonusHabilidades: bonusDeHabilidades(base, this.actor),
    };
    const metasDaForja = [];
    for (let n = 2; n <= circ; n++) {
      const palavra = s[`palavra${n}`];
      if (!palavra) return ui.notifications.warn(`Escolha a ${ORDINAL[n].toLowerCase()} palavra arcana.`);
      const meta = (METAMAGIAS[palavra] ?? [])[s[`meta${n}i`]];
      if (!meta) return ui.notifications.warn(`Escolha a metamagia da ${ORDINAL[n].toLowerCase()} palavra.`);
      Object.assign(estado, { [`palavra${n}`]: palavra, [`meta${n}`]: meta, [`escolha${n}`]: s[`escolha${n}`] });
      metasDaForja.push(meta);
    }
    estado.formas = transformaNaMagia(base, metasDaForja) ? s.formas : [];
    estado.equipamentos = conjuraEquipamento(base) || metasDaForja.some((m) => m.kind === "material") ? s.equipamentos : [];

    const pecsAll = parsePeculiaridades(base);
    estado.pecs = [...s.pecsMarcadas].sort((a, b) => a - b).map((i) => (pecsAll[i]
      ? { ...pecsAll[i], escolha: pecsAll[i].pede === "dtype" ? { damageType: s.pecEscolhas?.[i]?.damageType || "fogo" } : {} }
      : null)).filter(Boolean);
    const data = await construirMagia(estado, { animar: animacoesLigadas() });
    // keepId: as ações em cadeia já apontam para o id que a magia vai ter.
    const [item] = await this.actor.createEmbeddedDocuments("Item", [data], { keepId: true });
    const nAnim = contarAnimacoesAutomaticas(data);
    // O som de cada animação (PSFX) vem junto e sai junto com ela.
    const comSom = nAnim && data.system.actions.some((a) => a.aaConfig?.metaData?.som);
    ui.notifications.info(`Magia criada: ${item.name} (${s.tier}, ${TIERS[s.tier].pm} PM)${
      nAnim ? ` — com ${nAnim} animaç${nAnim > 1 ? "ões" : "ão"} automática${nAnim > 1 ? "s" : ""}${comSom ? " e o som de cada uma" : ""} (remova pelo ✕ na ficha do item, se quiser)` : ""}.`);
    this.close();
    item.sheet?.render(true);
  }
}

const ORDINAL = { 2: "Segunda", 3: "Terceira", 4: "Quarta", 5: "Quinta", 6: "Sexta" };

/** A ficha é uma criatura conjurada (cópia feita pelo sistema)? Não entra no cardápio. */
export const ehConjurada = (a) => !!(a?.getFlag?.("ligeia-rpg", "summoned") ?? a?.flags?.["ligeia-rpg"]?.summoned);

/** A ficha foi marcada como "conjurável" (qualquer conjurador pode invocá-la)? */
export const ehConjuravel = (a) => !!(a?.getFlag?.(MODULE_ID, "conjuravel") ?? a?.flags?.[MODULE_ID]?.conjuravel);

/**
 * As fichas que um conjurador pode pôr no cardápio de uma magia de invocação:
 * as dele (dono) e as conjuráveis — nunca ele mesmo nem as cópias conjuradas.
 * @returns {{ suas: Actor[], conjuraveis: Actor[] }}
 */
export function fichasParaInvocar(actor, atores = globalThis.game?.actors ?? [], usuarios = globalThis.game?.users ?? null) {
  const todas = [...atores].filter((a) => a?.uuid && a.id !== actor?.id && !ehConjurada(a))
    .sort((a, b) => String(a.name).localeCompare(String(b.name), "pt"));
  const conjuraveis = todas.filter(ehConjuravel);
  // "Suas": as dos jogadores donos do conjurador (o Narrador é dono de tudo —
  // para um NPC, use as conjuráveis ou arraste a ficha).
  const donos = usuarios ? [...usuarios].filter((u) => !u.isGM && actor?.testUserPermission?.(u, "OWNER")) : null;
  const deDono = (a) => (donos ? donos.some((u) => a.testUserPermission?.(u, "OWNER")) : !!a.isOwner);
  const suas = todas.filter((a) => !ehConjuravel(a) && deDono(a));
  return { suas, conjuraveis };
}

/* Os equipamentos que a janela oferece: os da ficha, os do mundo e os do
   compêndio Equipamentos do módulo (o índice, uma vez só). */
let _equipCompendio = null;
async function equipamentosDoCompendio() {
  if (_equipCompendio) return _equipCompendio;
  const pack = globalThis.game?.packs?.get?.(`${MODULE_ID}.equipamentos`);
  if (!pack?.getIndex) return [];
  try {
    const idx = await pack.getIndex({ fields: ["system.actions", "system.dureza", "system.category"] });
    _equipCompendio = [...idx].filter((e) => (e.type ?? "equipamento") === "equipamento")
      .map((e) => dadosDoEquipamento({ ...e, uuid: e.uuid ?? `Compendium.${pack.collection}.Item.${e._id}` }))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  } catch (err) {
    console.warn(`${MODULE_ID} | equipamentos do compêndio`, err);
    return [];
  }
  return _equipCompendio;
}

/** Os equipamentos para a lista da janela. */
export async function equipamentosDisponiveis(actor) {
  const ordena = (l) => l.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const daColecao = (c) => ordena([...(c ?? [])].filter((i) => i?.type === "equipamento").map(dadosDoEquipamento).filter((e) => e?.uuid));
  return { seus: daColecao(actor?.items), mundo: daColecao(globalThis.game?.items), compendio: await equipamentosDoCompendio() };
}

/** O equipamento arrastado para a janela (da ficha, do mundo ou de um compêndio). */
async function equipamentoArrastado(event) {
  let dados;
  try { dados = JSON.parse(event.dataTransfer?.getData("text/plain") || "null"); } catch (e) { return null; }
  if (dados?.type !== "Item") return null;
  try {
    const item = await (globalThis.Item?.implementation?.fromDropData?.(dados) ?? (dados.uuid ? fromUuid(dados.uuid) : null));
    return item?.type === "equipamento" ? dadosDoEquipamento(item) : null;
  } catch (e) {
    return null;
  }
}

/** A ficha arrastada (dados de arrasto do Foundry), ou null. */
async function fichaArrastada(event) {
  let dados;
  try { dados = JSON.parse(event.dataTransfer?.getData("text/plain") || "null"); } catch (e) { return null; }
  if (dados?.type !== "Actor") return null;
  try {
    const ficha = await (globalThis.Actor?.implementation?.fromDropData?.(dados) ?? (dados.uuid ? fromUuid(dados.uuid) : null));
    return ficha?.documentName === "Actor" ? ficha : null;
  } catch (e) {
    return null;
  }
}

export function abrirCriacaoDeMagia(actor) {
  actor ??= canvas.tokens?.controlled[0]?.actor ?? game.user.character;
  if (!actor) return ui.notifications.warn("Selecione um personagem.");
  const app = new SpellForgeApp(actor);
  app.render({ force: true });
  return app;
}

/* ------------------------------------------------------------------ */
/*  Botão na ficha                                                     */
/* ------------------------------------------------------------------ */
function inserirBotao(app, html) {
  const doc = app.actor ?? app.document;
  if (!doc || doc.documentName !== "Actor") return;
  if (!["personagem", "npc"].includes(doc.type)) return;
  if (!doc.isOwner) return;
  const el = html instanceof HTMLElement ? html : html?.[0];
  const header = el?.closest?.(".app, .application")?.querySelector(".window-header")
    ?? el?.querySelector?.(".window-header")
    ?? app.element?.querySelector?.(".window-header");
  if (!header || header.querySelector(".ligeia-spellforge-btn")) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "header-control ligeia-spellforge-btn";
  btn.title = "Criação de Magias (Livro do Jogador)";
  btn.innerHTML = '<i class="fa-solid fa-wand-sparkles"></i>';
  btn.style.cssText = "flex:0; min-width:24px;";
  btn.addEventListener("click", (ev) => { ev.preventDefault(); abrirCriacaoDeMagia(doc); });
  const fechar = header.querySelector('[data-action="close"], .close');
  fechar ? header.insertBefore(btn, fechar) : header.appendChild(btn);
}

Hooks.on("renderActorSheet", inserirBotao);
Hooks.on("renderActorSheetV2", inserirBotao);

/** A configuração "Animações automáticas nas magias criadas" está ligada? */
function animacoesLigadas() {
  try { return game.settings.get(MODULE_ID, "animacoesAutomaticas") !== false; }
  catch (e) { return true; } // configuração ainda não registrada
}

Hooks.once("init", () => {
  game.settings.register(MODULE_ID, "animacoesAutomaticas", {
    name: "Animações automáticas nas magias criadas e nos itens encantados",
    hint: "A Criação de Magias, o Encantamento de Itens e a Criação de Armadilhas escolhem uma animação do "
      + "Automated Animations (JB2A) que combine com cada ação e com cada condição do que foi criado. É a animação "
      + "padrão: uma animação puxada do item toca no lugar dela, e na ficha do item ●/○ ou a caixa \"Sem animação\" "
      + "a calam. Desmarcado, as magias criadas, as propriedades encantadas e as armadilhas saem sem animação.",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
  });
});

Hooks.once("ready", () => {
  // O Encantamento de Itens também pendura funções aqui: soma, não troca.
  const mod = game.modules.get(MODULE_ID);
  mod.api = Object.assign(mod.api ?? {}, {
    abrirCriacaoDeMagia, METAMAGIAS, animarMagia, animarItem, limparAnimacoesAutomaticas,
  });
  console.log("Ligeia — Livro do Jogador | Criação de Magias pronta (botão na ficha).");
});

/* ------------------------------------------------------------------ */
/*  O cone e a linha com a defesa (o sistema de 28/12)                 */
/* ------------------------------------------------------------------ */
// Até o sistema de 28/12, a ficha não desenhava a defesa nas ações em cone e
// linha: o motor rolava a defesa gravada, mas qualquer edição da magia na
// ficha a zerava — voltava para a Esquiva e perdia a alternativa. Por isso a
// Rajada Cromática (Percepção) era uma área pequena no fim do alcance, e as
// magias em cone e linha da Magia Focada que foram editadas na ficha
// ficaram presas na Esquiva. Agora a ficha mostra e guarda as duas.

const DEFESAS_PELO_NOME = Object.freeze({
  forca: "forca", agilidade: "agilidade", vigor: "vigor", mente: "mente", percepcao: "percepcao",
  esquiva: "esquiva", bloqueio: "bloqueio",
});

/**
 * As defesas que o rótulo da ação diz: "(Conjuração vs Vigor — área)" →
 * ["vigor"]; "vs Esquiva/Bloqueio" e "vs Esquiva ou Bloqueio" → ["esquiva",
 * "bloqueio"]; "vs 10" (a CD) ou nada → [].
 */
export function defesasDoRotulo(rotulo) {
  const m = semAcento(rotulo).match(/\bvs\.?\s+([a-z]+)(?:\s*(?:\/|\bou\b)\s*([a-z]+))?/);
  if (!m) return [];
  return [m[1], m[2]].map((x) => DEFESAS_PELO_NOME[x]).filter(Boolean).filter((x, i, l) => l.indexOf(x) === i);
}

/**
 * 0.54.0: as ações em CONE e LINHA que a ficha de antes zerou (Esquiva, sem
 * a alternativa) voltam à defesa que o rótulo delas diz — a da área de que a
 * Magia Focada as fez ("Combustão (Conjuração vs Vigor — área) — em cone…").
 * Só as que rolam contra a defesa e estão com a marca do zerado; a que o
 * rótulo diz Esquiva (ou não diz nada) fica. Atualização ou null.
 */
export function defesaDoConeEDaLinha(dados) {
  const acoes = dados?.system?.actions;
  if (!Array.isArray(acoes)) return null;
  let mudou = false;
  const novas = acoes.map((a) => {
    if (!a || !a.canRoll || !["cone", "line", "lineCustom"].includes(a.targetMode)) return a;
    if ((a.defenseAttr || "esquiva") !== "esquiva" || a.defenseAttr2) return a;
    const [d1, d2] = defesasDoRotulo(a.label);
    if (!d1 || (d1 === "esquiva" && !d2)) return a;
    mudou = true;
    return { ...a, defenseAttr: d1, defenseAttr2: d2 ?? "" };
  });
  return mudou ? { "system.actions": novas } : null;
}

/** O rótulo da Rajada Cromática do compêndio (a área de antes, a linha de agora). */
const RAJADA_EM_AREA = /^Rajada Cromática \(Conjuração vs Percepção — linha\)/;

/**
 * 0.54.0: a RAJADA CROMÁTICA do compêndio (nas fichas) vira a linha do livro
 * ("uma linha reta entre você e o espaço alvo dentro do alcance"): o
 * comprimento é o alcance, 1,5m de largura, contra a Percepção de cada um na
 * linha. A animação automática acompanha a forma; a que você puxou fica. A
 * feita na Criação de Magias (com a receita) não muda — refaça-a na oficina.
 * Atualização ou null.
 */
export function rajadaEmLinha(dados) {
  if (dados?.type !== "magia" || dados?.flags?.[MODULE_ID]?.receita) return null;
  const acoes = dados?.system?.actions;
  if (!Array.isArray(acoes)) return null;
  const i = acoes.findIndex((a) => a?.targetMode === "area" && RAJADA_EM_AREA.test(String(a.label ?? "")));
  if (i < 0) return null;
  const novas = JSON.parse(JSON.stringify(acoes));
  Object.assign(novas[i], { targetMode: "line", area: "0", lineWidth: String(novas[i].lineWidth || "1.5"), includeSelf: false, isMelee: false,
    defenseAttr: novas[i].defenseAttr || "percepcao" });
  if (animacaoAutomatica(novas[i].aaConfig)) {
    const animada = JSON.parse(JSON.stringify({ ...dados, system: { ...dados.system, actions: novas } }));
    animarMagia(animada);
    for (const campo of ["aaConfig", "aaName", "aaEnabled"]) novas[i][campo] = animada.system.actions[i][campo];
  }
  return { "system.actions": novas };
}

/* ------------------------------------------------------------------ */
/*  0.57.0: O RAIO EM VOLTA DO ALVO nas fichas (pedido de 29/12, 11:18) */
/* ------------------------------------------------------------------ */
export const VERSAO_EM_VOLTA = "0.57.0";
const RELAMPAGO_DE_ANTES = "Relâmpago (Conjuração vs Esquiva; adjacentes sofrem 1 de raio)";
const RELAMPAGO_EM_VOLTA = "Relâmpago (Conjuração vs Esquiva — se o alvo sofrer dano, o raio atinge quem está em volta dele)";
const RE_RELAMPAGO = /^Relâmpago \(Conjuração vs Esquiva[;—\s]/;
/** Os saltos da 0.56.0 (oito ações, um clique cada): "↳ Relâmpago: salto 3 de 8 — o raio pula para…". */
export const RE_SALTO_DA_056 = /^↳ (.+): salto (\d+) de (\d+) — o raio pula para /;

/**
 * O RAIO EM VOLTA DO ALVO nas fichas, como o do compêndio — uma vez por magia:
 *   • o Relâmpago do compêndio de antes da 0.56.0 (sem nada em volta) ganha a
 *     ação "↳ Relâmpago: o raio em volta do alvo", disparada quando o alvo
 *     sofre dano, nos atingidos;
 *   • os SALTOS da 0.56.0 (no Relâmpago e nas magias criadas com ele ou com a
 *     Magia Corrente) viram essa ação: o 1º salto vira o raio em volta (o
 *     dano dele, o +1 da Corrente, a animação), os outros saem, e quem
 *     disparava o 1º salto passa a dispará-lo nos atingidos (sem clique). Cada
 *     golpe que o disparava (o 2º alvo da Múltipla) ganha o seu.
 * O resto da magia criada fica (a descrição dela fala dos saltos até ser
 * refeita na Criação de Magias).
 * @returns {object|null} a atualização (as ações e a marca), ou null
 */
export function raioEmVoltaNasFichas(dados) {
  if (dados?.type !== "magia" || dados?.flags?.[MODULE_ID]?.emVolta === VERSAO_EM_VOLTA) return null;
  const acoes = dados?.system?.actions;
  if (!Array.isArray(acoes) || !acoes.length) return null;
  const id = dados._id ?? "";
  const nome = dados.name ?? "";
  const copia = { _id: id, name: nome, system: { actions: JSON.parse(JSON.stringify(acoes)) } };
  const novas = copia.system.actions;
  const propria = (r) => r.tipo === "action" && ((id && r.id === id) || r.nome === String(nome).replace(/\|/g, "/"));
  const feitas = [];
  const saltos = novas.filter((a) => RE_SALTO_DA_056.test(String(a?.label ?? "")));
  if (saltos.length) {
    // Por origem (o Relâmpago, a Magia Corrente): o 1º salto vira o raio em volta.
    const porOrigem = new Map();
    for (const a of saltos) {
      const [, origem, k] = RE_SALTO_DA_056.exec(a.label);
      const g = porOrigem.get(origem) ?? [];
      g.push({ a, k: Number(k) });
      porOrigem.set(origem, g);
    }
    for (const [origem, g] of porOrigem) {
      g.sort((x, y) => x.k - y.k);
      const primeiro = g[0].a;
      const mais = /ou até 1m mais longe/.test(primeiro.label);
      Object.assign(primeiro, {
        label: rotuloEmVolta(origem), area: String(ENCOSTO + (mais ? 1 : 0)), range: "0", chainActions: [], showInSheet: false,
        ...CAMPOS_DA_MACRO,
      });
      if (mais) primeiro.label = `${primeiro.label} — até ${casasDaAcao(primeiro, ENCOSTO)} casas em volta`;
      for (const { a } of g.slice(1)) removerAcao(copia, a, { id, nome });
      feitas.push(primeiro);
    }
    // Quem disparava o 1º salto (num clique) passa a disparar o raio em volta nos atingidos;
    // do 2º golpe em diante, cada um com o seu.
    for (const alvo of feitas) {
      let usado = false;
      for (const a of [...novas]) {
        for (const e of a.chainActions ?? []) {
          const r = lerRef(e?.ref);
          if (!propria(r) || novas[r.indice] !== alvo) continue;
          e.targets = alvosDoEmVolta(e.when);
          if (!usado) { usado = true; continue; }
          const outro = JSON.parse(JSON.stringify(alvo));
          novas.push(outro);
          e.ref = refAcao(id, novas.length - 1, nome);
          feitas.push(outro);
        }
      }
    }
    for (const a of novas) {
      if (typeof a?.label === "string") a.label = a.label.replace("o raio salta para os adjacentes", "o raio atinge quem está em volta dele");
    }
  } else if (!novas.some(ehEmVolta) && !dados?.flags?.[MODULE_ID]?.receita) {
    // O Relâmpago do compêndio de antes da 0.56.0.
    const i = novas.findIndex((a) => RE_RELAMPAGO.test(String(a?.label ?? "")) && a?.targetMode === "target" && causaDanoDeVida(a));
    if (i < 0) return null;
    const principal = novas[i];
    if (principal.label === RELAMPAGO_DE_ANTES) principal.label = RELAMPAGO_EM_VOLTA;
    const emVolta = raioEmVolta("Relâmpago", { dano: "1", tipo: principal.damageType || "raio" });
    for (const c of Object.keys(emVolta)) if (c.startsWith("_")) delete emVolta[c];
    novas.push(emVolta);
    principal.chainActions = [...(principal.chainActions ?? []),
      { ref: refAcao(id, novas.length - 1, nome), when: "damage", targets: "hitOnly", enabled: true }];
    feitas.push(emVolta);
  } else {
    return null;
  }
  // A animação do raio em volta: a automática (a mesma do compêndio), se a
  // que estava era automática (a puxada fica).
  const animada = JSON.parse(JSON.stringify({ ...dados, system: { ...dados.system, actions: novas } }));
  animarMagia(animada);
  for (const a of feitas) {
    if (a.aaConfig && !animacaoAutomatica(a.aaConfig)) continue;
    const k = novas.indexOf(a);
    for (const campo of ["aaConfig", "aaName", "aaEnabled"]) a[campo] = animada.system.actions[k][campo];
  }
  return { "system.actions": novas, [`flags.${MODULE_ID}.emVolta`]: VERSAO_EM_VOLTA };
}

/* ------------------------------------------------------------------ */
/*  0.58.0: EM QUEM, NA BARREIRA nas fichas (pedido de 29/12, 13:40)    */
/* ------------------------------------------------------------------ */
export const VERSAO_GEMEAS = "0.58.0";

/**
 * As barreiras criadas antes da 0.58.0, como as de agora — uma vez por magia:
 *   • a metamagia "em você e nos aliados na barreira" (que rodava UMA vez, ao
 *     conjurar) vira a ÁREA GÊMEA da barreira: a cura e a sobrevida em quem
 *     entra e a cada começo de turno lá dentro; o que dura, em quem entra (a
 *     Regeneradora também: a regeneração do sistema, que renova sem
 *     acumular — 0.61.0). O teleporte, a forma e a Restauradora continuam
 *     uma vez, ao conjurar;
 *   • os efeitos da magia ganham a marca "(na barreira)" (renovam em vez de
 *     acumular);
 *   • a cúpula ganha a cor das palavras das metamagias (pela receita).
 * A descrição fica como estava até a magia ser refeita na Criação de Magias.
 * @returns {object|null} a atualização, ou null
 */
export function gemeasDaBarreiraNasFichas(dados) {
  if (dados?.type !== "magia" || dados?.flags?.[MODULE_ID]?.gemeas === VERSAO_GEMEAS) return null;
  const acoes = dados?.system?.actions;
  if (!Array.isArray(acoes) || !acoes.length) return null;
  const receita = dados?.flags?.[MODULE_ID]?.receita;
  const k = acoes.findIndex((a) => ehAcaoDeBarreira(a) && !vemComABarreira(a) && !/^↳/.test(String(a?.label ?? "")));
  // Só as magias criadas (com metamagia) ou com o que vem junto com a barreira.
  if (k < 0 || !(acoes.some(vemComABarreira) || (receita?.metamagias ?? []).length)) return null;
  const novas = JSON.parse(JSON.stringify(acoes));
  const barreira = novas[k];
  for (const a of novas) {
    if (!vemComABarreira(a) || ehGemeaDaBarreira(a)) continue;
    // Já é das de agora (o rótulo diz quando vale).
    if (Object.values(QUANDO_NA_BARREIRA).some((q) => a.label.endsWith(` — ${q}`))) continue;
    const recebe = recebeDaAcao(a) ?? "voce";
    if (vaiUmaVezNaBarreira(a, recebe, { transforma: /assumem? a forma/.test(a.label) })) continue;
    const aCadaVez = String(a.heal ?? "").trim() !== "";
    Object.assign(a, camposDaGemea(barreira, recebe, aCadaVez));
    a.label = `${a.label} — ${quandoNaBarreira(recebe, aCadaVez)}`;
  }
  acertarGemeasDaBarreira(novas, barreira);
  marcarEfeitosDaBarreira(novas);
  const tons = tonsDaReceita(receita);
  const tonsNovos = tons.length > 0 && JSON.stringify(dados?.flags?.[MODULE_ID]?.barreira?.tons ?? []) !== JSON.stringify(tons);
  const mudou = JSON.stringify(novas) !== JSON.stringify(acoes);
  if (!mudou && !tonsNovos) return null;
  return {
    ...(mudou ? { "system.actions": novas } : {}),
    ...(tonsNovos ? { [`flags.${MODULE_ID}.barreira`]: { tons } } : {}),
    [`flags.${MODULE_ID}.gemeas`]: VERSAO_GEMEAS,
  };
}

registrarMigracaoDeItem({
  acertar: (dados) => raioEmVoltaNasFichas(dados),
  aviso: (n) => `Livro do Jogador: ${n} magia(s) das fichas com o Relâmpago ou a Magia Corrente passaram a atingir, sozinhas, `
    + "quem está em volta do alvo — quando ele sofre dano, toda criatura adjacente a ele leva o raio, sem rolagem e sem clicar.",
});

/* ------------------------------------------------------------------ */
/*  0.59.0: A MAGIA ARREBATADORA EM QUALQUER MAGIA (pedido de 29/12,    */
/*  15:41) — também nas que causam dano.                                */
/* ------------------------------------------------------------------ */
const ARREBATADORA_SO_SEM_DANO = " Não se aplica a magias que causem dano.";
const ARREBATADORA_NAO_FUNCIONA = "<b>Nesta magia:</b> não funciona em magia que causa dano (registrada na receita).";

/**
 * As magias criadas antes da 0.59.0 com a Magia Arrebatadora: a descrição
 * dizia que ela não se aplica a magias que causam dano (e, numa magia com
 * dano, que nela não funcionava). Agora vale em qualquer magia: a descrição
 * fica como a de uma magia criada agora. As ações não mudam (a Arrebatadora
 * continua sendo resolvida à mão).
 * @returns {object|null} a atualização, ou null
 */
export function arrebatadoraEmQualquerMagia(dados) {
  if (dados?.type !== "magia") return null;
  const desc = dados?.system?.description;
  if (typeof desc !== "string" || !desc.includes("Magia Arrebatadora")) return null;
  const nova = desc
    .replace(ARREBATADORA_SO_SEM_DANO, " Vale em qualquer magia, também nas que causam dano.")
    .replace(ARREBATADORA_NAO_FUNCIONA, `<b>Nesta magia:</b> ${NOTA_SEM_AUTOMACAO}.`);
  return nova === desc ? null : { "system.description": nova };
}

registrarMigracaoDeItem({
  acertar: (dados) => arrebatadoraEmQualquerMagia(dados),
  aviso: (n) => `Livro do Jogador: ${n} magia(s) com a Magia Arrebatadora tiveram a descrição acertada — ela vale em qualquer magia, também nas que causam dano.`,
});

registrarMigracaoDeItem({
  acertar: (dados) => gemeasDaBarreiraNasFichas(dados),
  aviso: (n) => `Livro do Jogador: ${n} barreira(s) das fichas com metamagia passaram a valer em quem entra nelas ou começa o turno `
    + "lá dentro (a cura e a sobrevida a cada vez; o que dura, ao entrar, renovando sem acumular), e a cúpula ganhou a cor das metamagias. "
    + "Refaça a magia na Criação de Magias para escolher, em cada metamagia, se vai nos inimigos, nos aliados, só em você, ou em você e nos aliados.",
});

/* ------------------------------------------------------------------ */
/*  0.61.0: A REGENERAÇÃO DO SISTEMA (sistema de 29/12; pedido de       */
/*  29/12, 17:43) — 1 ponto por rodada, que não acumula.                */
/* ------------------------------------------------------------------ */
export const VERSAO_REGENERACAO = "0.61.0";

/**
 * A Regeneradora numa ÁREA GÊMEA da 0.58.0 até a 0.60.0: a cura de 1 PV a
 * cada disparo ("…: regenera 1 PV — ao conjurar, em quem entra e a cada
 * começo de turno lá dentro"), que somava com qualquer outra regeneração.
 */
const RE_REGENERA_NA_GEMEA = /^(.*): regenera 1 PV — (.+)$/;

/**
 * As áreas gêmeas da barreira com a regeneração de antes (a cura de 1 PV a
 * cada disparo), como a Criação de Magias as faz agora: a regeneração do
 * sistema até o fim da cena em quem entra — o mesmo efeito, de novo, renova
 * (não acumula). "Só em você" continua disparando no começo de cada turno
 * seu, com a barreira de pé (renovando). Mutação in-place de `acoes`
 * (cópia). @returns {number} quantas trocou
 */
export function regeneracaoNasGemeas(acoes, nome = "") {
  const barreira = (acoes ?? []).find((a) => ehAcaoDeBarreira(a) && !vemComABarreira(a) && !/^↳/.test(String(a?.label ?? "")));
  let n = 0;
  for (const a of acoes ?? []) {
    const m = String(a?.label ?? "").match(RE_REGENERA_NA_GEMEA);
    if (!m || !ehGemeaDaBarreira(a) || String(a.heal ?? "").trim() !== "1" || (a.healResource ?? "hp") !== "hp") continue;
    const recebe = recebeDaAcao(a) ?? "voce";
    const efeito = novoApplies(String(nome).trim() || rotuloDaRegeneracao("hp"),
      { ...camposDaRegeneracao("hp"), fxPolarity: "positive", fxNature: "magical" });
    a.appliesEffects = [...(a.appliesEffects ?? []), efeito];
    a.heal = "";
    a.healResource = "hp";
    a.scalingHeal = false;
    if (recebe === "soVoce") {
      a.label = `${m[1]}: regeneração até o fim da cena — ${m[2]}`;
    } else {
      if (barreira) Object.assign(a, camposDaGemea(barreira, recebe, false));
      else a.persistTrigger = "enter";
      a.label = `${m[1]}: regeneração até o fim da cena — ${quandoNaBarreira(recebe, false)}`;
    }
    n++;
  }
  if (n) marcarEfeitosDaBarreira(acoes);
  return n;
}

/**
 * 0.61.0 (sistema de 29/12; pedido de 29/12, 17:43): o que regenera passa a
 * usar a regeneração do sistema — 1 ponto do recurso no começo de cada turno,
 * que NÃO ACUMULA. Nos itens das fichas e do mundo:
 *   • o efeito de regeneração de antes (o bônus 0 com 1 de regeneração por
 *     rodada) vira o novo, com o mesmo nome e a mesma duração: a Magia
 *     Regeneradora, a regeneração do Curar, a da Magia Duradoura numa cura,
 *     o Anel de Regeneração, o Fluxo Arcano, a Manifestação Divina, as Auras
 *     e Formas Divinas dos Aspectos;
 *   • a Regeneração Arcana dos itens encantados (que era só um lembrete):
 *     a regeneração de 1 PM e o lembrete de que ela vale só no turno em que
 *     você não se mover — nas ações "✦ Ativar…" e, no lendário, nos efeitos
 *     do item; a descrição perde o "sem automação";
 *   • a Regeneradora das barreiras (a cura de 1 PV a cada disparo da área
 *     gêmea, da 0.58.0): a regeneração até o fim da cena em quem entra;
 *   • a condição Regeneração das criaturas (Condição Constante ou
 *     Circunstancial), que era só texto: a regeneração de 1 PV — a
 *     circunstancial, ligável (ligue quando a situação acontecer).
 * O que alguém fez à mão com outro valor fica. Uma vez só por item.
 * @returns {object|null} a atualização, ou null
 */
export function acertarRegeneracao(dados) {
  if (!dados?.system || dados?.flags?.[MODULE_ID]?.regeneracao === VERSAO_REGENERACAO) return null;
  const sys = dados.system;
  const upd = {};
  let acoes = Array.isArray(sys.actions) ? sys.actions : null;
  if (acoes) {
    const comNova = regeneracaoNasAcoes(acoes);
    acoes = regeneracaoArcanaNasAcoes(comNova.acoes, dados.name) ?? comNova.acoes;
    if (dados.type === "magia") {
      const copia = JSON.parse(JSON.stringify(acoes));
      if (regeneracaoNasGemeas(copia, dados.name)) acoes = copia;
    }
    if (JSON.stringify(acoes) !== JSON.stringify(sys.actions)) upd["system.actions"] = acoes;
  }
  const efeitos = regeneracaoArcanaNosEfeitos(sys.effects);
  const traco = regeneracaoNoTraco(dados);
  if (traco) Object.assign(upd, traco);
  else if (efeitos) upd["system.effects"] = efeitos;
  const desc = regeneracaoArcanaNaDescricao(sys.description);
  if (desc !== null) upd["system.description"] = desc;
  if (!Object.keys(upd).length) return null;
  upd[`flags.${MODULE_ID}.regeneracao`] = VERSAO_REGENERACAO;
  return upd;
}

registrarMigracaoDeItem({
  acertar: (dados) => acertarRegeneracao(dados),
  aviso: (n) => `Livro do Jogador: ${n} item(ns) das fichas passaram a usar a regeneração do sistema (29/12) — 1 ponto do recurso `
    + "no começo de cada turno, sem acumular: a Magia Regeneradora, o Anel de Regeneração, a Regeneração Arcana, o Fluxo Arcano, "
    + "os Aspectos, a Regeneração das criaturas...",
});

registrarMigracaoDeItem({
  acertar: (dados) => {
    const rajada = rajadaEmLinha(dados);
    const comRajada = rajada ? { ...dados, system: { ...dados.system, actions: rajada["system.actions"] } } : dados;
    return defesaDoConeEDaLinha(comRajada) ?? rajada;
  },
  aviso: (n) => `Livro do Jogador: ${n} magia(s) das fichas acertaram o cone e a linha com o sistema de 28/12 — a Rajada Cromática virou a linha do livro (contra a Percepção de cada um nela), e o cone e a linha que a ficha tinha deixado presos na Esquiva voltaram à defesa da magia (e à alternativa).`,
});
