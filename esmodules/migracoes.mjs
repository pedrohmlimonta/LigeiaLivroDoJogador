/**
 * LIGEIA — MIGRAÇÕES DO MUNDO (Livro do Jogador)
 * ===========================================================================
 * Ao abrir o mundo, o Mestre ativo acerta os itens que vieram deste módulo —
 * do compêndio, da Criação de Magias ou do Encantamento de Itens — e ficaram
 * como uma versão anterior os deixou. Item que já está em dia não muda, e
 * item que não é do módulo nunca é tocado.
 *
 *   0.9.1 — CD FIXA OU DEFESA. Uma ação contra dificuldade fixa não rola
 *           também a defesa do alvo: o sistema rola a defesa sempre que
 *           `canRoll` está ligado e, com a CD marcada junto, exigia as duas
 *           (o Curar contra CD 10 E a Esquiva de quem recebe a cura). Fica a
 *           CD — o sistema rola quando há CD, mesmo sem `canRoll`.
 *
 *  0.10.0 — AS DUAS LISTAS E O XP DE RAÇA (sistema build 36). A vocação que
 *           veio de uma versão anterior tinha as duas tabelas do livro numa
 *           lista só: o que é de progressão sai da lista inicial e vai para
 *           a Lista de Progressão (que custa o dobro quando paga com o XP de
 *           criação). O Humano e o Meio-elfo recebem o XP de raça (20 e 10),
 *           e raças, heranças e vocações, o Idioma Adicional que o livro põe
 *           na lista e faltava. O que o Mestre acrescentou à mão numa lista
 *           fica. Uma vez só por item — marcado em flags, para que nada
 *           tirado de propósito depois volte na abertura seguinte. (As
 *           complicações o próprio sistema converte para o XP único.)
 *
 *  0.12.0 — AS HABILIDADES DE SUBGRUPO (sistema build 38). O Primeiro, o
 *           Segundo e o Terceiro Aspecto, a Escola Arcana e a Presa de Caça
 *           dos humanoides viraram uma habilidade por opção ("Segundo Aspecto
 *           [Fogo]", "Escola Arcana [ignis]", "Presa de Caça [Humanoides —
 *           Elfos]"). As vocações e carreiras do mundo recebem nas listas as
 *           opções novas que o compêndio põe nelas — sem isso, a opção sairia
 *           pelo dobro, como fora da lista. Nada é tirado (a habilidade
 *           genérica de antes continua valendo onde está), e a chave que a
 *           vocação já tem fica: a escolha é feita arrastando a opção para a
 *           ficha (ver chaves.mjs). Uma vez só por item.
 *
 *  0.11.0 — O PREÇO EM MOEDAS (sistema build 37). O equipamento passou a ter
 *           um custo nas quatro peças — o que a ficha cobra ao arrastá-lo — e
 *           o preço em texto livre virou "preço antigo". Os equipamentos do
 *           módulo que ainda não têm custo (os do compêndio, os itens mágicos,
 *           os encantados) recebem o do texto ("24 Vo" → 24 PO; "3 Vn" → 15 PC)
 *           e o texto sai. As heranças do módulo recebem o custo em XP de
 *           criação que o compêndio dá (20 ou 30), uma vez só por item.
 *
 *  0.21.0 — O EFEITO COLATERAL À ESPREITA (sistema de 07/12, 12:40). As
 *           complicações "Efeito Colateral [palavra]" das fichas recebem as
 *           ações do compêndio, com o gatilho por rolagem: o efeito dispara
 *           sozinho quando a Conjuração de uma magia com a palavra sai 12 ou
 *           menos. Uma vez só por item — quem desligar o gatilho depois não o
 *           vê voltar.
 *
 *  0.24.0 — OS SONS DAS ANIMAÇÕES (sistema de 14/12). As animações automáticas
 *           que os itens das fichas trouxeram de uma versão anterior ganham o
 *           som do PSFX que combina com elas (sons.mjs) — a animação fica a
 *           mesma; as que você puxou ou configurou à mão não são tocadas. Uma
 *           vez só por item.
 *
 *  0.25.0 — AÇÕES EXTRAS E TURNOS (sistema de 14/12, 12:00). O que vale "neste
 *           turno" passa a durar 1 TURNO (acaba quando a vez passa), não 1
 *           rodada: o Mirando, o Atirador, o Desengajar, a Investida feroz,
 *           o Guia Divino, as Manobras com armas, a Caçada de Sangue, o
 *           Sentido Divino (Destruição), o Voando das Asas e o bônus do
 *           Replicar e do Simular. As ações a mais do próprio turno (o Impulso
 *           de Combate, o Veloz, o Movimento Rápido) também — a reação a mais
 *           continua a rodada; a Aceleração vira +1 padrão, +1 movimento e +1
 *           rápida neste turno e +1 reação nesta rodada. O Inspirado dura 2
 *           rodadas (com 1, acabava no começo do turno do aliado). O Replicar
 *           devolve a ação padrão que a criatura gastou (Recuperação de
 *           recurso). Só o que veio do módulo e está como a versão anterior
 *           deixou — o que você mudou à mão (outra duração) fica.
 *
 *  0.26.0 — TODA MAGIA ROLA (Sessão 11). A ação que conjura uma magia e não
 *           rola nada — nem contra a defesa dos alvos, nem a CD do texto —
 *           passa a rolar a Conjuração contra 10. O que a magia dispara
 *           sozinha (↳, em cadeia, antes) não rola de novo. Uma vez só por
 *           magia.
 *
 *  0.27.0 — OS PV E PM DAS CARREIRAS (sistema de 16/12). A carreira concede
 *           PV e PM como a vocação: os Bônus de PV/PM do compêndio vão para
 *           os campos da carreira, e o traço "Característica do <carreira>",
 *           que levava o bônus até aqui, sai da lista dos concedidos e — na
 *           ficha que tem a carreira — da ficha (senão o bônus contaria duas
 *           vezes). O campo que alguém já preencheu fica, e o traço numa
 *           ficha sem a carreira também. Uma vez só por carreira.
 *
 *  0.28.0 — BARREIRAS E EMPURRAR PARA FORA (sistema de 20/12). A Barreira
 *           Arcana das fichas (a do compêndio e as criadas na oficina) vira a
 *           nova: a área "no seu espaço" vira a aura que acompanha você, os
 *           inimigos rolam ao entrar e no começo do turno, quem falha é
 *           empurrado para fora, e ela ergue em cadeia a barreira que protege
 *           você e os aliados (quem ataca de fora precisa superar a sua
 *           Conjuração). As metamagias "em você" passam a valer também nos
 *           aliados dentro da barreira. O Empurrão Cinético troca o empurrão
 *           de 2m pelo empurrar para fora da emanação (com a Dimensional, até
 *           o dobro da distância da borda). A animação que você puxou fica.
 *           Uma vez só por magia.
 *
 *  0.29.0 — A BARREIRA NUMA AÇÃO SÓ E O EMPURRÃO DO MOVIMENTO (sistema de
 *           20/12, build _11: as caixas de quem a barreira protege e o tipo
 *           "para fora da área" no movimento). A Barreira Arcana (da 0.28.0 ou
 *           de antes) vira uma ação só: a aura dos inimigos que os empurra
 *           para fora pelo movimento da ação e protege só os aliados — sai a
 *           casca; a animação automática vira a cúpula. O Empurrão Cinético e
 *           as auras de criatura passam o empurrão ao movimento. E as magias
 *           de área das fichas ganham o visual de área (a bola de fogo que
 *           voa até o centro e explode do tamanho da área), sem trocar a
 *           animação escolhida. Uma vez só por item.
 *
 *  0.32.0 — AS ARMADILHAS NO MAPA (pedido de 23/12). As armadilhas da
 *           Criação de Armadilhas ganham a ação "Colocar no mapa" (no fim da
 *           lista), e o ataque da contínua em área deixa de pôr uma área até
 *           o fim da cena: quem fica no mapa é a do Colocar no mapa. Mora em
 *           armadilhas-mapa.mjs e entra aqui pelo registrarMigracaoDeItem.
 *           Uma vez só por armadilha.
 *
 *  0.33.0 — AS ARMADILHAS SEM XP E COM O QUE ELAS FAZEM (pedido de 23/12).
 *           Sai o XP do guia (o "Desafio N para o XP" e o "Vencer a
 *           armadilha" da ficha, o "vencê-la dá N XP" do resumo e o
 *           desafioXP da receita): a mesa distribui o XP de outro jeito. E a
 *           animação padrão do ataque passa a ser a do mecanismo (as
 *           mandíbulas, os dardos, o gás...), pelo nome e pela descrição; a
 *           puxada fica, com a nova padrão guardada debaixo dela. Também em
 *           armadilhas-mapa.mjs, depois da 0.32.0, na mesma gravação. Uma vez
 *           só por armadilha.
 *
 *  0.35.0 — O RETÂNGULO E O DESAFIO ATÉ 21 (pedido de 23/12). Sem migração:
 *           a receita lê a "linha" de antes como retângulo (as mesmas
 *           medidas, a mesma linha do sistema) e o Desafio acima de 21 como
 *           21 (a mesma linha 21+ da tabela); a ficha salva antes continua
 *           com o texto antigo, que diz a mesma coisa. "Colocar no mapa" já
 *           põe o retângulo encaixado na grade.
 *
 *  0.36.0 — O VENENO COMO EFEITO DO SISTEMA (pedido de 23/12, 12:38). O
 *           equipamento de veneno troca a marca pelo efeito do sistema (o
 *           dano contínuo de veneno, a resistência por rodada, os degraus);
 *           a arma envenenada também; e quem estava envenenado passa a ter
 *           o efeito do sistema, com as falhas que já teve. Mora em
 *           venenos-mesa.mjs (migrarVenenos), porque passa também pelos
 *           tokens sem vínculo. Uma vez só por coisa.
 *
 *  0.37.0 — EFEITOS VINCULADOS E O VENENO NUM EFEITO SÓ (pedido de 23/12,
 *           13:38: o degrau 0 do sistema). O compêndio, a Criação de Magias,
 *           o Encantamento, a Criação de Criatura e as Armadilhas gravam
 *           vinculado (vinculos.mjs) — SEM migração dos itens que já estão
 *           nas fichas: continuam funcionando como antes, e arrastar de novo
 *           do compêndio os traz vinculados. O veneno (venenos-mesa.mjs,
 *           migrarVenenos): o equipamento e a arma envenenada da 0.36 viram
 *           um efeito só, com o de imediato no degrau 0; o envenenado da 0.36
 *           ganha a âncora e, ao lado, a condição que tinha tomado o lugar do
 *           Dano Contínuo. Uma vez só por coisa.
 *
 *  0.38.0 — OS ITENS DO MUNDO VINCULADOS (pedido de 23/12, 16:17). Os itens
 *           do módulo nas fichas e no mundo passam aos efeitos vinculados,
 *           como os do compêndio (vinculos-mesa.mjs, acertarVinculos,
 *           registrada aqui por registrarMigracaoDeItem): desvincula o que a
 *           0.37.0 vinculou com as regras de antes, devolve a cada efeito
 *           sustentado o nome dele e vincula de novo — agora com o preço da
 *           habilidade em si mesmo junto do benefício e o bônus de dano como
 *           principal. O Combater sem Armadura (A) ganha os tipos das três
 *           Proteções. Uma vez só por item (flags.<módulo>.vinculos).
 *
 *  0.39.0 — O NOME DOS EFEITOS (pedido de 23/12, 16:47). A mesma migração
 *           (acertarVinculos, agora com a marca 0.39.0) passa de novo pelos
 *           itens do módulo — os da 0.38 também — e põe nos efeitos aplicados
 *           o nome do item de onde vêm (nomes.mjs): "Armadura Arcana", não
 *           "Armadura Arcana: RD 1 corte"; os degraus ficam com o nome do que
 *           são. Roda depois das outras: as de antes (a 0.25, por exemplo)
 *           acham os efeitos pelos nomes antigos.
 *
 *  0.40.0 — O VENENO NA ARMA PELO ENCANTAMENTO DO SISTEMA (pedido de 23/12,
 *           21:37). Mora em venenos-mesa.mjs (migrarVenenos), que agora
 *           espera esta terminar (migracaoDoMundo): o frasco ganha "Aplicar
 *           na arma" como ação do sistema em você mesmo (o efeito que encanta
 *           e viaja; a contaminação do de contato em cadeia na falha) e a
 *           trava de não encantável; a arma envenenada pela mesa perde o
 *           veneno dos ataques e a nota, e as doses que sobravam viram o
 *           encantamento do sistema (os usos, a hora que faltava). Uma vez só.
 *
 *  0.42.0 — O DANO NO ITEM É DO ENCANTAMENTO (sistema de 23/12, 23:33). As
 *           magias da 0.41 com dano no item encantado (a marca entre os
 *           efeitos que viajam) passam ao dano do encantamento do sistema
 *           (fxEnchantDamage no efeito que encanta) — encantamentos-mesa.mjs,
 *           acertarMarcasNasAcoes, registrada aqui por registrarMigracaoDeItem.
 *
 *  0.44.0 — PLANTAR A ARMADILHA E A ÁREA (pedidos de 24/12, 01:03 a 01:05).
 *           As armadilhas das fichas: "Colocar no mapa" com a rolagem de
 *           plantar e a Percepção com a área no rótulo; a ficha com a
 *           dificuldade de Perceber menos a área e o parágrafo de plantar
 *           (armadilhas-mapa.mjs, acertarArmadilhaPlantar). As migrações de
 *           fora passam a ver a descrição umas das outras (a 0.33.0 tira o
 *           XP, a 0.44.0 escreve por cima disso). Uma vez só por armadilha;
 *           as que já estão no mapa ficam como foram postas.
 *
 *  0.45.0 — A ÁREA PELO RAIO E A CADA 6 m² (pedido de 24/12, 01:32). A mesma
 *           migração (agora com a marca 0.45.0) passa de novo pelas
 *           armadilhas — as da 0.43.0 e as da 0.44.0 —: no círculo, um passo
 *           a cada 3m de raio; no retângulo, a cada 6 m².
 *
 *  0.46.0 — PLANTAR A PARTIR DE 7 E O PESO DAS CONDIÇÕES (pedido de 24/12,
 *           01:49). A mesma migração (marca 0.46.0) passa de novo pelas
 *           armadilhas — as da 0.43.0, da 0.44.0 e da 0.45.0 —: plantar parte
 *           de 2 abaixo da de Perceber, e cada condição e efeito soma pelo
 *           quão forte é (+1 a +5; além da cena, +1 a mais).
 *
 *  0.47.0 — O DANO ESCOLHIDO E O INCONSCIENTE +10 (pedido de 24/12, 02:15 e
 *           02:17). A mesma migração (marca 0.47.0): as armadilhas sem dano
 *           descem o dano da tabela na dificuldade de plantar; o Inconsciente
 *           passa a pesar +10. As com dano ficam como estão (não tinham dano
 *           escolhido: é o da tabela).
 *
 *  0.48.0 — PLANTAR A PARTIR DE 9 DE NOVO (pedido de 24/12, 02:29). A mesma
 *           migração (marca 0.48.0): a dificuldade de plantar volta a partir
 *           da própria de Perceber do Desafio (9 no Desafio 1–3) — +2 em
 *           todas as da 0.46.0 e da 0.47.0.
 *
 *  0.49.0 — DESARMAR É A MESMA DE PLANTAR (pedido de 24/12, 02:43). A mesma
 *           migração (marca 0.49.0): Preparar e Desarmar passam a rolar
 *           contra a dificuldade de plantar (o rótulo e o número das ações
 *           que ainda são os de antes; na ficha, as linhas de desarmar e
 *           armar e o parágrafo de preparar). A ameaça natural não muda.
 *
 *  0.50.0 — AS ESCOLAS ARCANAS A MAIS (pedido de 27/12). Nada a migrar: a
 *           chave com o Básico de graça e o Avançado e o Épico pelo preço
 *           da lista é a conta do sistema de 27/12 (helpers/xp.mjs), que lê
 *           as fichas como estão; a Escola Arcana que se repete e as
 *           famílias de uma só valem nas compras da Criação Rápida e da
 *           Evolução (chaves.mjs), não no que a ficha já tem.
 *
 *  0.51.0 — A CHAVE NO AVANÇADO NA CRIAÇÃO RÁPIDA (pedido de 27/12, 11:25).
 *           Nada a migrar: a chave comprada no Avançado nasce na ficha no
 *           Avançado, com o bolso da subida — as fichas que já existem
 *           continuam como estão.
 *
 *  0.52.0 — O ATRIBUTO DO NÍVEL (pedido de 27/12, 11:57). Nada a migrar: a
 *           marca (flags.ligeia-livro-do-jogador.atributosDoNivel) nasce na
 *           primeira mudança de XP de cada ficha, contando a partir do nível
 *           que o XP dela dá — os níveis ganhos antes não abrem a caixa
 *           (ver nivel.mjs).
 *
 *  0.53.0 — OS ATAQUES DE CRIATURA COMO EQUIPAMENTOS (pedido de 28/12). As
 *           fichas da Criação de Criatura de antes (as armas naturais e o
 *           ataque do Ataque Especial como traços) viram equipamentos — com
 *           as tipagens das armas naturais, para a Usar Armas [Naturais]
 *           valer. A conversão troca o tipo do item (cria o equipamento e
 *           tira o traço), o que esta passada não faz: mora em criaturas.mjs
 *           (converterAtaquesDasCriaturas) e roda depois desta.
 *
 *  0.54.0 — O CONE E A LINHA COM A DEFESA (o sistema de 28/12 desenha e
 *           guarda a defesa e a alternativa no cone e na linha; antes, editar
 *           a magia na ficha as zerava — Esquiva, sem a alternativa). A
 *           Rajada Cromática do compêndio, nas fichas, vira a linha do livro;
 *           o cone e a linha presos na Esquiva voltam à defesa que o rótulo
 *           diz. Em spellforge.mjs (rajadaEmLinha, defesaDoConeEDaLinha),
 *           registrada aqui por registrarMigracaoDeItem.
 *
 *  0.55.0 — CADA AÇÃO DA CADEIA COM A SUA ANIMAÇÃO (o sistema de 28/12, 17:22,
 *           dá a cada ação a sua origem no Automated Animations: numa cadeia,
 *           as duas animações tocam). A ação disparada (em cadeia ou antes)
 *           que tinha a MESMA animação automática de quem a dispara ganha a
 *           sua (animacoes.mjs → distinguirCadeiasGravadas): a cura a mais
 *           da Curativa, o +1 de Bloqueio da Defensora, o objeto que surge na
 *           Criar. As cópias (Múltipla, Replicante) e as puxadas ficam. Uma
 *           vez por item (acertarCadeias). E a animação automática que o
 *           Automated Animations gravou no próprio item pelo temporário do
 *           sistema antigo (o sistema novo não grava) sai do item
 *           (limparAnimacaoNoItem).
 *
 *  0.56.0 — CADA AÇÃO DA CADEIA NO SEU ALVO (pedido de 29/12). O Sentido
 *           Divino dos Aspectos [Proteção] ("você e um aliado escolhido
 *           recebem +1 em suas proteções"): em você ao usar e, em cadeia,
 *           no aliado que você clicar (acertarSentidoDaProtecao).
 *
 *  0.57.0 — O RAIO EM VOLTA DO ALVO (pedido de 29/12, 11:18). O Relâmpago e
 *           as magias criadas com ele ou com a Magia Corrente: os saltos da
 *           0.56.0 (um clique cada) viram uma área automática em volta de
 *           quem foi atingido (spellforge.mjs → raioEmVoltaNasFichas,
 *           registrada por registrarMigracaoDeItem).
 *
 *  0.58.0 — EM QUEM, NA BARREIRA (pedido de 29/12, 13:40). As barreiras
 *           criadas antes: a metamagia "em você e nos aliados na barreira"
 *           que valia uma vez vira a ÁREA GÊMEA da barreira (em quem entra e
 *           em quem começa o turno lá dentro), os efeitos ganham a marca
 *           "(na barreira)" (renovam em vez de acumular) e a cúpula, a cor
 *           das metamagias (spellforge.mjs → gemeasDaBarreiraNasFichas,
 *           registrada por registrarMigracaoDeItem).
 *
 *  0.59.0 — A MAGIA ARREBATADORA EM QUALQUER MAGIA (pedido de 29/12,
 *           15:41). As magias criadas com ela: a descrição deixa de dizer
 *           que não se aplica a magias que causam dano (spellforge.mjs →
 *           arrebatadoraEmQualquerMagia, registrada por
 *           registrarMigracaoDeItem).
 *
 *  0.60.0 — OS ATIVÁVEIS QUE DESLIGAM SOZINHOS (sistema de 29/12: a
 *           "Duração ligado" do item ativável; pedido de 29/12, 17:06). O
 *           Golpe de Sorte das fichas vira ativável: ligado no Avançado,
 *           cobra 1 PH e dá o crítico automático nos ataques, e desliga
 *           quando a vez passa (1 turno). Sai a ação do Avançado, que só
 *           cobrava o PH (acertarAtivaveis). Uma vez só por item.
 *  0.61.0 — A REGENERAÇÃO DO SISTEMA (sistema de 29/12: o efeito "regen",
 *           1 ponto do recurso por rodada, que não acumula; pedido de
 *           29/12, 17:43). A regeneração de antes (o bônus 0 com o
 *           tickHeal) vira a nova; a Regeneração Arcana dos itens
 *           encantados ganha a regeneração de 1 PM e o lembrete do
 *           movimento; a Regeneradora das barreiras (1 PV a cada
 *           disparo) vira a regeneração em quem entra; a condição
 *           Regeneração das criaturas ganha o efeito
 *           (spellforge.mjs → acertarRegeneracao). Uma vez só por item.
 *
 * Este arquivo não depende do Foundry nas funções exportadas (testes em Node).
 */

import { custoDoTexto, emCobre } from "./moedas.mjs";
import { somarSonsAutomaticos, animarMagia, animarItem, animacaoAutomatica, somarVisuaisDeArea,
         distinguirCadeiasGravadas, criarVerificador, chaveSegura } from "./animacoes.mjs";
import { conjuracaoContra10 } from "./classes.mjs";
import { acoesDisparadas, lerRef, refAcao } from "./referencias.mjs";
import { margemDoEmpurrao, MODOS_DE_AREA, NOS_ALIADOS_DA_BARREIRA } from "./barreiras.mjs";

const MODULE_ID = "ligeia-livro-do-jogador";
const ORIGEM = `Compendium.${MODULE_ID}.`;

/**
 * Migrações de item que moram em outros arquivos — as que precisam de algo
 * que este não deve importar (a Criação de Magias, por exemplo). Cada uma é
 * `{ acertar(dados) → atualização|null, aviso(n) → texto }` e entra na mesma
 * passada (e na mesma gravação) das daqui, por cima de tudo.
 */
const DE_FORA = [];
export function registrarMigracaoDeItem(m) {
  if (typeof m?.acertar === "function" && !DE_FORA.includes(m)) DE_FORA.push(m);
}
export const VERSAO_LISTAS = "0.10.0";
export const VERSAO_SUBGRUPOS = "0.12.0";
export const VERSAO_COLATERAL = "0.21.0";
export const VERSAO_SONS = "0.24.0";
export const VERSAO_TURNOS = "0.25.0";
export const VERSAO_CONJURACAO = "0.26.0";
export const VERSAO_RECURSOS_CARREIRA = "0.27.0";
export const VERSAO_AREAS = "0.29.0";
export const VERSAO_CADEIAS = "0.55.0";
export const VERSAO_ALVOS_DA_CADEIA = "0.56.0";
export const VERSAO_ATIVAVEIS = "0.60.0";

/* ------------------------------------------------------------------ */
/*  0.60.0: os ativáveis que desligam sozinhos (sistema de 29/12)      */
/* ------------------------------------------------------------------ */

/** A ação do Avançado do Golpe de Sorte até a 0.59.0: só cobrava o PH (o crítico era à mão). */
export const GOLPE_DE_SORTE_A_ANTIGO = "Golpe de Sorte (A) — o ataque vira um 12 natural (acerto crítico) (1 PH)";

/**
 * O Golpe de Sorte ATIVÁVEL — o mesmo do compêndio (scripts/enhance_audit.py):
 * ligado no Avançado, cobra 1 PH e dá o crítico automático nos ataques (os
 * dados saem 6: o 12 natural); a DURAÇÃO LIGADO de 1 turno o desliga sozinho
 * quando a vez passa.
 */
export function golpeDeSorteAtivavel() {
  return {
    mode: "active",
    active: false,
    effects: [{
      type: "autocrit", target: "attack", value: "1", rerollAll: false, vulnPercent: false,
      label: "Golpe de Sorte (A): o ataque vira um 12 natural (crítico automático) neste turno",
      enabled: true, enchant: false, level: "A", damageType: "", polarity: "positive", nature: "natural",
    }],
    costs: [{ resource: "heroic", value: "1", label: "Golpe de Sorte (A)", level: "A" }],
    activeDurMode: "turns",
    activeDurRounds: "1",
  };
}

/**
 * 0.60.0 (sistema de 29/12; pedido de 29/12, 17:06): o Golpe de Sorte das
 * fichas, como a versão anterior o deixou (passivo, sem efeito nem custo, com
 * a ação do Avançado que só cobrava o PH), vira o ativável do compêndio. Sai
 * a ação do Avançado; a do Básico fica. O que alguém mudou à mão (já ligável,
 * com efeito ou custo) fica como está. Uma vez só por item.
 * @returns {object|null} a atualização, ou null
 */
export function acertarAtivaveis(dados) {
  if (dados?.type !== "habilidade" || dados?.flags?.[MODULE_ID]?.ativaveis) return null;
  const sys = dados?.system;
  if (!sys || !Array.isArray(sys.actions)) return null;
  const k = sys.actions.findIndex((a) => a?.label === GOLPE_DE_SORTE_A_ANTIGO);
  if (k < 0 || sys.mode === "active" || (sys.effects ?? []).length || (sys.costs ?? []).length) return null;
  const novo = golpeDeSorteAtivavel();
  return {
    "system.mode": novo.mode,
    "system.active": false,
    "system.effects": novo.effects,
    "system.costs": novo.costs,
    "system.activeDurMode": novo.activeDurMode,
    "system.activeDurRounds": novo.activeDurRounds,
    "system.actions": sys.actions.filter((_, i) => i !== k),
    [`flags.${MODULE_ID}.ativaveis`]: VERSAO_ATIVAVEIS,
  };
}

registrarMigracaoDeItem({
  acertar: (dados) => acertarAtivaveis(dados),
  aviso: (n) => `Livro do Jogador: ${n} Golpe(s) de Sorte das fichas viraram ativáveis (sistema de 29/12) — ligado no Avançado, `
    + "cobra 1 PH, o ataque vira um 12 natural (crítico automático) e ele desliga sozinho quando a vez passa.",
});

/* ------------------------------------------------------------------ */
/*  0.25.0: ações extras e turnos                                      */
/* ------------------------------------------------------------------ */

/** Os efeitos (pelo rótulo) que valem neste turno: de 1 rodada para 1 turno. */
const PARA_UM_TURNO = [
  /^Mirando \(\+\d+ no próximo ataque à distância\)$/,
  /^Atirador: sem reações de ataque à distância neste turno$/,
  /^Atirador \(A\): \+1 dado à distância$/,
  /^Desengajando: sem reações de ataque neste movimento$/,
  /^Investida feroz( \(A\))?: /,
  /^Guia Divino( \(A\))?: .*re-rolagem$/,
  /^Caçada de Sangue \(1D no ataque\)$/,
  /^Sentido Divino \(Destruição\): /,
  /^Voando \(correr sem a ação padrão\)$/,
  /na ação repetida \(Replicar\)$/,
  /na ação copiada \(Simular\)$/,
];
const ROTULO_ACAO_EXTRA = { standard: "ação padrão", movement: "ação de movimento", simple: "ação rápida", reaction: "reação" };
const umaRodada = (e) => (e?.durationMode ?? "rounds") === "rounds" && String(e?.durationRounds ?? "1").trim() === "1";

/**
 * As ações de um item, acertadas para a 0.25.0 (cópia). `mudou` diz se algo
 * mudou. Exportada para os testes.
 */
export function turnosNasAcoes(acoes) {
  let mudou = false;
  const out = [];
  for (const a0 of acoes ?? []) {
    const a = JSON.parse(JSON.stringify(a0));
    const manobra = /^Manobra: /.test(a.label ?? "");
    const efeitos = [];
    for (const e of a.appliesEffects ?? []) {
      const r = String(e.label ?? "");
      if (umaRodada(e) && (manobra || PARA_UM_TURNO.some((re) => re.test(r)))) {
        efeitos.push({ ...e, durationMode: "turns", durationRounds: "1" }); mudou = true; continue;
      }
      const impulso = r.match(/^(Impulso de Combate: \+1 ação padrão — \d+º ataque extra) \(nesta rodada\)$/);
      if (impulso && umaRodada(e)) {
        efeitos.push({ ...e, label: `${impulso[1]} (neste turno)`, durationMode: "turns", durationRounds: "1" }); mudou = true; continue;
      }
      if (/^Inspirado: /.test(r) && umaRodada(e)) {
        efeitos.push({ ...e, durationRounds: "2" }); mudou = true; continue;
      }
      // As do Encantamento: a ação a mais do próprio turno dura o turno.
      const extra = e.fxType === "action" && r.match(/^(.+): \+1 (ação padrão|ação de movimento|ação rápida) nesta rodada$/);
      if (extra && umaRodada(e)) {
        efeitos.push({ ...e, label: `${extra[1]}: +1 ${extra[2]} neste turno`, durationMode: "turns", durationRounds: "1" }); mudou = true; continue;
      }
      // A Aceleração (um turno a mais): as três do turno e a reação da rodada.
      const turno = e.fxType === "action" && e.fxTarget === "acao:turno" && r.match(/^(.+): \+1 turno \(\+1 de cada ação\) nesta rodada$/);
      if (turno && umaRodada(e)) {
        for (const t of ["standard", "movement", "simple"]) {
          efeitos.push({ ...e, label: `${turno[1]}: +1 ${ROTULO_ACAO_EXTRA[t]} neste turno`, fxTarget: `acao:${t}`, durationMode: "turns", durationRounds: "1" });
        }
        efeitos.push({ ...e, label: `${turno[1]}: +1 reação nesta rodada`, fxTarget: "acao:reaction", durationMode: "rounds", durationRounds: "1" });
        mudou = true; continue;
      }
      efeitos.push(e);
    }
    if (a.appliesEffects) a.appliesEffects = efeitos;
    if (/^Impulso de Combate \(1 PH\) — ataques extras nesta rodada/.test(a.label ?? "")) {
      a.label = a.label.replace("ataques extras nesta rodada", "ataques extras neste turno"); mudou = true;
    }
    // O Replicar devolve a ação padrão que a criatura gastou.
    if (/a criatura repete a ação que engatilhou a magia/.test(a.label ?? "") && !(a.appliesEffects ?? []).some((e) => e.fxType === "restore")) {
      a.label = a.label.replace("a criatura repete a ação que engatilhou a magia", "a criatura repete a ação: a ação padrão que ela gastou volta");
      a.appliesEffects = [...(a.appliesEffects ?? []), {
        label: "Replicar: a ação padrão volta (a criatura repete a ação)", fxType: "restore", fxTarget: "standard", fxValue: "1",
        fxAll: false, durationMode: "turns", durationRounds: "1", resist: false, resistAttr: "vigor", resistVsCast: true,
        resistDc: "0", resistReroll: false, tickAmount: "0", tickType: "", tickResource: "hp", tickHealAmount: "0",
        tickHealResource: "hp", fxFile: "", fxScale: "1", fxAaConfig: null, fxAaName: "", fxAaPersist: true, fxEnchant: false,
        grantTempHp: "0", fxSustain: "none", fxPolarity: "positive", fxNature: "magical",
      }];
      mudou = true;
    }
    out.push(a);
  }
  return { acoes: out, mudou };
}

/**
 * 0.25.0: as durações de turno e as ações extras (uma vez por item). Vale
 * nas ações do item e nas das habilidades-chave de uma vocação.
 * @returns {object|null} a atualização (as ações e a marca), ou null
 */
export function acertarTurnos(dados) {
  if (dados?.flags?.[MODULE_ID]?.turnos) return null;
  const sys = dados?.system;
  if (!sys) return null;
  const upd = {};
  if (Array.isArray(sys.actions)) {
    const r = turnosNasAcoes(sys.actions);
    if (r.mudou) upd["system.actions"] = r.acoes;
  }
  if (Array.isArray(sys.keySkills)) {
    let algum = false;
    const chaves = sys.keySkills.map((k) => {
      const r = turnosNasAcoes(k?.system?.actions);
      if (!r.mudou) return k;
      algum = true;
      return { ...k, system: { ...k.system, actions: r.acoes } };
    });
    if (algum) upd["system.keySkills"] = chaves;
  }
  if (!Object.keys(upd).length) return null;
  upd[`flags.${MODULE_ID}.turnos`] = VERSAO_TURNOS;
  return upd;
}

/** O traço que levava o bônus de PV/PM da carreira até a 0.26.0. */
export const tracoDaCarreira = (nome) => `Característica do ${nome}`;

/**
 * 0.27.0: a carreira concede PV e PM como a vocação (sistema de 16/12) — os
 * Bônus de PV/PM do compêndio vão para os campos dela, e o traço
 * "Característica do <carreira>", que levava o bônus até a 0.26.0, sai da
 * lista dos concedidos. O campo que alguém já preencheu fica. Uma vez só
 * por carreira.
 * @param {object} dados  item.toObject()
 * @param {object} [comp] o system da carreira de mesmo nome no compêndio
 * @returns {object|null} a atualização, ou null
 */
export function acertarRecursosDaCarreira(dados, comp) {
  if (dados?.type !== "carreira" || !comp || dados?.flags?.[MODULE_ID]?.recursos) return null;
  const s = dados.system ?? {};
  const vazio = (v) => ["", "0"].includes(String(v ?? "").trim());
  const upd = {};
  for (const campo of ["hpBonus", "mpBonus"]) {
    const doCompendio = String(comp[campo] ?? "0").trim();
    if (!vazio(doCompendio) && vazio(s[campo])) upd[`system.${campo}`] = doCompendio;
  }
  const traco = tracoDaCarreira(dados.name);
  const concedidos = Array.isArray(s.grantedTraits) ? s.grantedTraits : [];
  if (concedidos.some((t) => t?.name === traco)) {
    upd["system.grantedTraits"] = concedidos.filter((t) => t?.name !== traco);
  }
  if (!Object.keys(upd).length) return null;
  upd[`flags.${MODULE_ID}.recursos`] = VERSAO_RECURSOS_CARREIRA;
  return upd;
}

/**
 * 0.26.0: toda magia se conjura com uma rolagem (Sessão 11: "rolar
 * Conjuração contra um alvo 10 ou oposta a uma rolagem específica dos
 * alvos"). A ação que conjura e não rola nada — nem contra a defesa dos
 * alvos, nem a CD do texto — passa a rolar a Conjuração contra 10, uma vez
 * por magia (a do compêndio, a criada na oficina, a vinculada a um item). O
 * que a magia dispara sozinha (↳, em cadeia, antes) não rola de novo.
 * @returns {object|null} a atualização (as ações e a marca), ou null
 */
export function acertarConjuracao(dados) {
  if (dados?.type !== "magia" || dados?.flags?.[MODULE_ID]?.conjuracao) return null;
  const acoes = dados?.system?.actions;
  if (!Array.isArray(acoes) || !acoes.length) return null;
  const copia = JSON.parse(JSON.stringify(acoes));
  const internas = acoesDisparadas({ system: { actions: copia } }, { id: dados._id, nome: dados.name });
  if (!conjuracaoContra10(copia, internas)) return null;
  return { "system.actions": copia, [`flags.${MODULE_ID}.conjuracao`]: VERSAO_CONJURACAO };
}

/* ------------------------------------------------------------------ */
/*  0.29.0: a barreira numa ação só e o empurrar para fora do movimento  */
/*  (sistema de 20/12, build _11)                                        */
/* ------------------------------------------------------------------ */

/**
 * As magias que a migração lê do compêndio para refazer, pelo nome: só a
 * Barreira Arcana (as caixas da barreira vêm dela). O Empurrão Cinético e as
 * auras de criatura se refazem sozinhos.
 */
export const MAGIAS_DAS_AREAS = ["Barreira Arcana"];

/** A magia de base: a da receita (criada na oficina) ou a própria. */
export const baseDaMagia = (dados) => String(dados?.flags?.[MODULE_ID]?.receita?.base ?? dados?.name ?? "");

const clonar = (x) => JSON.parse(JSON.stringify(x));
const limparNome = (n) => String(n ?? "").replace(/\|/g, "/");
const doItem = (r, quem) => r?.tipo === "action" && (r.id === quem.id || r.nome === limparNome(quem.nome));

/**
 * O movimento "para fora da área" (o do sistema de 20/12, build _11), com a folga
 * além da borda — os campos na ordem do compêndio; os outros de antes ficam.
 */
function paraFora(antes, folga = "0") {
  const { enabled: _e, kind: _k, who: _w, distance: _d, ...resto } = antes ?? {};
  return { enabled: true, kind: "outOfArea", who: "targets", distance: String(folga ?? "0"),
           lateralSide: "right", ignoreWalls: false, snap: true, ...resto };
}

/** A folga do efeito "empurrar para fora" de antes (0.28.0), e a ação sem ele. */
function tirarEfeitoDeEmpurrar(a) {
  const efeitos = a.appliesEffects ?? [];
  const e = efeitos.find((x) => x?.fxType === "pushOut");
  if (!e) return null;
  a.appliesEffects = efeitos.filter((x) => x?.fxType !== "pushOut");
  return String(e.fxValue ?? "0").trim() || "0";
}

/**
 * Tira uma ação do item: as referências às de depois andam uma casa para
 * trás; as que apontavam para ela saem. Mutação in-place.
 */
function tirarAcao(acoes, k, quem) {
  acoes.splice(k, 1);
  for (const a of acoes) {
    for (const campo of ["chainActions", "preActivations"]) {
      if (!Array.isArray(a?.[campo])) continue;
      a[campo] = a[campo].filter((elo) => {
        const r = lerRef(elo?.ref);
        if (!doItem(r, quem)) return true;
        if (r.indice === k) return false;
        if (r.indice > k) elo.ref = refAcao(quem.id, r.indice - 1, quem.nome);
        return true;
      });
    }
  }
}

/** Os parênteses antigos do rótulo da Barreira Arcana (até a 0.27.0, a peculiaridade Alcance (Aura) e a 0.28.0). */
const ROTULOS_ANTIGOS_DA_BARREIRA = [
  /\(Conjuração vs Mente — (?:emanação: ponha a área no seu espaço|aura: acompanha você)\)/,
  /\(aura de 1m × Nível em volta de você — Conjuração vs Mente dos inimigos: quem falha é empurrado para fora\)/,
  /\(aura em volta de você — Conjuração vs Mente dos inimigos: quem falha é empurrado para fora\)/,
  /\(Conjuração vs Mente dos inimigos: quem falha é empurrado para fora\)/,
];

/**
 * A Barreira Arcana de antes vira a de agora, a do compêndio: UMA ação — a
 * aura que acompanha você (a área posta longe por uma metamagia fica onde
 * está), que só os inimigos sentem (Mente contra a sua Conjuração ao
 * erguê-la, ao entrar e no começo do turno), quem falha é empurrado para
 * fora pelo MOVIMENTO da ação, e a área é a barreira que protege só os
 * aliados (você incluído). Da 0.28.0 sai a casca (a segunda área) e o efeito
 * de empurrar; de antes dela, a metamagia "em você" passa a valer nos
 * aliados dentro da barreira — uma vez, quando ela é conjurada
 * (barreiras.mjs). Mutação in-place.
 * @returns {boolean} mudou?
 */
function refazerBarreira(acoes, modelo, quem) {
  const m = modelo.find((a) => a?.isBarrier && a.persistArea && a.canRoll);
  if (!m) return false;
  const p = acoes.findIndex((a) => a?.persistArea && a.canRoll && a.areaFilter === "enemies"
    && String(a.label ?? "").startsWith("Barreira Arcana") && MODOS_DE_AREA.includes(a.targetMode));
  if (p < 0) return false;
  const principal = acoes[p];
  const cascas = acoes.flatMap((a, k) => (k !== p && a?.isBarrier && a.persistArea && !a.canRoll ? [k] : []));
  const folga = tirarEfeitoDeEmpurrar(principal);
  const jaEra = principal.isBarrier && principal.movement?.enabled && principal.movement.kind === "outOfArea";
  if (jaEra && !cascas.length && folga === null) return false;
  // A área no seu espaço vira a aura que acompanha você (até a 0.27.0).
  if (principal.targetMode === "area" && String(principal.range ?? "").trim() === "1") {
    principal.targetMode = "aura";
    principal.range = m.range ?? "0";
  }
  const novo = principal.targetMode === "aura" && String(principal.area ?? "").trim() === String(m.area ?? "").trim()
    ? m.label.slice(m.label.indexOf("("))
    : `(${principal.targetMode === "aura" ? "aura em volta de você — " : ""}Conjuração vs Mente dos inimigos: quem falha é empurrado para fora; quem ataca você e seus aliados lá dentro, de fora, precisa superar a sua Conjuração)`;
  const velho = ROTULOS_ANTIGOS_DA_BARREIRA.find((re) => re.test(principal.label ?? ""));
  if (velho) principal.label = String(principal.label).replace(velho, novo);
  // Quem tenta entrar também rola (o livro).
  if (principal.persistTrigger === "turn") principal.persistTrigger = m.persistTrigger ?? "both";
  principal.movement = paraFora(principal.movement, folga ?? m.movement?.distance ?? "0");
  Object.assign(principal, { isBarrier: true, barrierAll: !!m.barrierAll, barrierAllies: !!m.barrierAllies, barrierEnemies: !!m.barrierEnemies });
  // A casca da 0.28.0 sai (de trás para a frente, para os índices não andarem).
  for (const k of [...cascas].sort((x, y) => y - x)) tirarAcao(acoes, k, quem);
  // "Metamagias que afetarem você também afetam seus aliados dentro da
  // barreira" (até a 0.27.0 iam só em você, em cadeia): passam a vir junto
  // com a barreira, uma vez, em você e nos aliados lá dentro.
  const ficam = [];
  for (const elo of principal.chainActions ?? []) {
    const r = lerRef(elo?.ref);
    const alvo = doItem(r, quem) ? acoes[r.indice] : null;
    if (alvo && alvo.targetMode === "self" && / \(você\): /.test(alvo.label ?? "")) {
      alvo.targetMode = "target";
      alvo.includeSelf = true;
      alvo.label = alvo.label.replace(" (você): ", ` ${NOS_ALIADOS_DA_BARREIRA}: `);
    } else ficam.push(elo);
  }
  principal.chainActions = ficam;
  return true;
}

/** "o dobro", "o triplo", "4×". */
const vezesDaBorda = (n) => (n === 2 ? "o dobro" : n === 3 ? "o triplo" : `${n}×`);

/**
 * O Empurrão Cinético de antes passa a empurrar para FORA da emanação pelo
 * MOVIMENTO da ação, como o do compêndio: encostados na borda; com a
 * Dimensional, até o dobro (o triplo...) da distância da borda. Vem do
 * empurrão de 2m (até a 0.27.0: a Dimensional somava 2m) ou do efeito de
 * empurrar para fora (0.28.0). Só a ação que ainda põe a área. In-place.
 * @returns {boolean} mudou?
 */
function refazerEmpurrao(acoes) {
  let mudou = false;
  for (const a of acoes) {
    if (!a || !String(a.label ?? "").startsWith("Empurrão Cinético") || !MODOS_DE_AREA.includes(a.targetMode)) continue;
    const folga = tirarEfeitoDeEmpurrar(a);
    const mv = a.movement;
    if (folga !== null) {
      a.movement = paraFora(mv, folga);
      mudou = true;
      continue;
    }
    if (!mv?.enabled || mv.kind !== "push" || mv.who !== "targets") continue;
    // A distância de antes: 2m, e cada Dimensional somava mais 2 (4m, 6m...).
    const n = Math.max(0, Math.round((Number(mv.distance) || 2) / 2) - 1);
    a.movement = paraFora(mv, margemDoEmpurrao(a.area, "0", n));
    a.label = String(a.label).replace("— empurra)", "— empurra para fora da emanação)")
      .replace(/(— |; )empurra até [^;]+/, (_, sep) => `${sep}empurra para fora até ${vezesDaBorda(n + 1)} da distância da borda`);
    mudou = true;
  }
  return mudou;
}

/**
 * A AURA DE EFEITO das criaturas da 0.28.0 (repulsão e barreira repulsora):
 * o empurrão passa ao movimento da ação, e a barreira repulsora vira uma
 * ação só — a aura é a barreira que protege só os aliados (sai a casca).
 * @returns {boolean} mudou?
 */
function refazerAuraDeCriatura(acoes, quem) {
  const p = acoes.findIndex((a) => a?.persistArea && a.canRoll && a.areaFilter === "enemies"
    && (a.appliesEffects ?? []).some((e) => e?.fxType === "pushOut"));
  if (p < 0) return false;
  const aura = acoes[p];
  aura.movement = paraFora(aura.movement, tirarEfeitoDeEmpurrar(aura) ?? "0");
  const cascas = acoes.flatMap((a, k) => (k !== p && a?.isBarrier && a.persistArea && !a.canRoll ? [k] : []));
  if (cascas.length) {
    Object.assign(aura, { isBarrier: true, barrierAll: false, barrierAllies: true, barrierEnemies: false });
    if (!/precisa superar a rolagem da aura/.test(aura.label ?? "")) {
      aura.label = `${aura.label}; quem ataca a criatura e os aliados lá dentro, de fora, precisa superar a rolagem da aura`;
    }
    aura.chainActions = (aura.chainActions ?? []).filter((elo) => !cascas.includes(lerRef(elo?.ref)?.indice));
    for (const k of [...cascas].sort((x, y) => y - x)) tirarAcao(acoes, k, quem);
  }
  return true;
}

/**
 * 0.29.0: a Barreira Arcana e o Empurrão Cinético das fichas (o do compêndio
 * e os criados na oficina) e as auras de criatura da 0.28.0 com o sistema de
 * 20/12 (build _11) — a barreira com as caixas de quem ela protege, numa ação
 * só, e o empurrar para fora no movimento da ação. A animação automática da
 * Barreira vira a cúpula (a que você puxou fica). Uma vez só por item.
 * @param {object} dados  item.toObject()
 * @param {object} [comp] o system da magia de base no compêndio (a nova)
 * @returns {object|null} a atualização (as ações e a marca), ou null
 */
export function acertarAreas(dados, comp) {
  if (dados?.flags?.[MODULE_ID]?.areas === VERSAO_AREAS) return null;
  const acoes = dados?.system?.actions;
  if (!Array.isArray(acoes) || !acoes.length) return null;
  const quem = { id: dados._id ?? "", nome: dados.name ?? "" };
  const copia = clonar(acoes);
  let mudou = false;
  let base = "";
  if (dados.type === "magia") {
    base = baseDaMagia(dados);
    if (base === "Barreira Arcana" && Array.isArray(comp?.actions)) mudou = refazerBarreira(copia, comp.actions, quem);
    else if (base === "Empurrão Cinético") mudou = refazerEmpurrao(copia);
  } else if (dados.type === "traco" && dados.flags?.[MODULE_ID]?.criatura?.traco === "aura-efeito") {
    mudou = refazerAuraDeCriatura(copia, quem);
  }
  if (!mudou) return null;
  // A animação automática da barreira vira a cúpula (barreiras.mjs); a que
  // você puxou fica. As outras ações ficam como estão.
  const automaticas = copia.map((a) => !!a?.isBarrier && animacaoAutomatica(a?.aaConfig) && !a.aaConfig?.metaData?.cupula);
  if (automaticas.some(Boolean)) {
    const animada = clonar({ ...dados, system: { ...dados.system, actions: copia } });
    if (dados.type === "magia") animarMagia(animada); else animarItem(animada);
    copia.forEach((a, i) => {
      if (!automaticas[i]) return;
      for (const campo of ["aaConfig", "aaName", "aaEnabled"]) a[campo] = animada.system.actions[i][campo];
    });
  }
  return { "system.actions": copia, [`flags.${MODULE_ID}.areas`]: VERSAO_AREAS };
}

/**
 * 0.29.0: o VISUAL DE ÁREA (pedido de 20/12) nas animações automáticas das
 * magias de área das fichas — a bola de fogo que voa até o centro da área e
 * explode do tamanho dela —, sem trocar a animação escolhida. Uma vez só por
 * magia.
 * @returns {object|null} a atualização (as ações e a marca), ou null
 */
export function acertarVisuais(dados) {
  if (dados?.type !== "magia" || dados?.flags?.[MODULE_ID]?.visuais === VERSAO_AREAS) return null;
  if (!Array.isArray(dados?.system?.actions)) return null;
  const copia = clonar(dados);
  if (!somarVisuaisDeArea(copia)) return null;
  return { "system.actions": copia.system.actions, [`flags.${MODULE_ID}.visuais`]: VERSAO_AREAS };
}

/**
 * 0.55.0 (sistema de 28/12, 17:22 — cada ação toca a sua animação): a ação
 * disparada que repete a animação automática de quem a dispara ganha a sua
 * (distinguirCadeiasGravadas — as cópias e as puxadas ficam). Uma vez por item.
 * @param {object} dados  item.toObject()
 * @param {object} [o]
 * @param {(chave: string) => boolean} [o.existe] a chave existe no JB2A da mesa?
 * @returns {object|null} a atualização (as ações, a marca), ou null
 */
export function acertarCadeias(dados, { existe = null } = {}) {
  if (!dados || dados.flags?.[MODULE_ID]?.cadeias === VERSAO_CADEIAS || !Array.isArray(dados.system?.actions)) return null;
  const copia = clonar({ _id: dados._id, name: dados.name, type: dados.type, flags: dados.flags ?? {}, system: dados.system });
  let verifica = existe;
  if (!verifica) { try { verifica = criarVerificador(); } catch (e) { verifica = chaveSegura; } }
  if (!distinguirCadeiasGravadas(copia, { existe: verifica })) return null;
  return { "system.actions": copia.system.actions, [`flags.${MODULE_ID}.cadeias`]: VERSAO_CADEIAS };
}

/* ------------------------------------------------------------------ */
/*  0.56.0: o Sentido Divino da Proteção — você e o aliado             */
/* ------------------------------------------------------------------ */
export const SENTIDO_PROTECAO = "Sentido Divino (Proteção) — após um descanso: você e um aliado escolhido recebem +1 em suas proteções até o próximo descanso";
export const SENTIDO_PROTECAO_COMO = "você, ao usar; em seguida, clique no aliado";
export const SENTIDO_PROTECAO_ALIADO = "↳ Sentido Divino (Proteção): o aliado escolhido recebe +1 em suas proteções até o "
  + "próximo descanso (clique nele; Esc: nenhum)";

/**
 * 0.56.0: o SENTIDO DIVINO dos Aspectos [Proteção] das fichas, como o do
 * compêndio: "você e um aliado escolhido" — você ao usar a ação e, em
 * cadeia, o aliado que você clicar (a mira do clique do sistema; Esc:
 * nenhum). Antes era uma ação de alvo que só valia em você se você mirasse
 * o próprio token junto. Uma vez por habilidade.
 * @returns {object|null} a atualização (as ações e a marca), ou null
 */
export function acertarSentidoDaProtecao(dados) {
  if (dados?.type !== "habilidade" || dados?.flags?.[MODULE_ID]?.alvosDaCadeia === VERSAO_ALVOS_DA_CADEIA) return null;
  const acoes = dados?.system?.actions;
  if (!Array.isArray(acoes) || acoes.some((a) => a?.label === SENTIDO_PROTECAO_ALIADO)) return null;
  const i = acoes.findIndex((a) => a?.label === SENTIDO_PROTECAO && a.targetMode === "target");
  if (i < 0) return null;
  const novas = clonar(acoes);
  const principal = novas[i];
  const aliado = Object.assign(clonar(principal), {
    label: SENTIDO_PROTECAO_ALIADO, targetMode: "target", includeSelf: false, actionCost: "none", showInSheet: false,
    chainActions: [], preActivations: [], aaConfig: null, aaName: "", aaEnabled: true,
  });
  Object.assign(principal, { label: `${SENTIDO_PROTECAO} (${SENTIDO_PROTECAO_COMO})`, targetMode: "self", includeSelf: true });
  novas.push(aliado);
  const k = novas.length - 1;
  principal.chainActions = [...(principal.chainActions ?? []),
    { ref: refAcao(dados._id ?? "", k, dados.name ?? ""), when: "always", targets: "pick", enabled: true }];
  // As animações automáticas pelas regras de agora: o escudo no aliado; em
  // você, o ajuste de número fica quieto. A que você puxou fica.
  const animada = clonar({ ...dados, system: { ...dados.system, actions: novas } });
  animarItem(animada);
  for (const j of [i, k]) {
    if (j === i && !animacaoAutomatica(principal.aaConfig)) continue;
    for (const campo of ["aaConfig", "aaName", "aaEnabled"]) novas[j][campo] = animada.system.actions[j][campo];
  }
  return { "system.actions": novas, [`flags.${MODULE_ID}.alvosDaCadeia`]: VERSAO_ALVOS_DA_CADEIA };
}

/**
 * 0.55.0: a animação automática de uma ação que o Automated Animations gravou
 * no PRÓPRIO item. O sistema antigo entregava a animação da ação num item
 * temporário com o id do item; quando o Automated Animations atualizava a
 * configuração (uma versão antiga), gravava no item de verdade — e ela virava
 * a animação geral dele, a que o sistema toca nas ações sem animação (e com
 * ○). O módulo nunca põe animação no item; o sistema novo não grava mais.
 * @returns {object|null} a atualização, ou null
 */
export function limparAnimacaoNoItem(dados) {
  return animacaoAutomatica(dados?.flags?.autoanimations) ? { "flags.-=autoanimations": null } : null;
}

/**
 * 0.24.0: o som nas animações automáticas que ainda não têm (uma vez por item).
 * @returns {object|null} a atualização (as ações e a marca), ou null
 */
export function somarSons(dados) {
  if (dados?.flags?.[MODULE_ID]?.sons || !Array.isArray(dados?.system?.actions)) return null;
  const copia = JSON.parse(JSON.stringify({ name: dados.name, type: dados.type, flags: dados.flags ?? {}, system: dados.system }));
  if (!somarSonsAutomaticos(copia)) return null;
  return { "system.actions": copia.system.actions, [`flags.${MODULE_ID}.sons`]: VERSAO_SONS };
}
/** As definições cujas listas o compêndio refaz na 0.10.0. */
const DEFINICOES = ["vocacao", "raca", "heranca"];
/** As que recebem as opções de subgrupo na 0.12.0 (e de onde o compêndio é lido). */
const DEFINICOES_SUBGRUPOS = ["vocacao", "carreira"];
const LIDAS_DO_COMPENDIO = [...new Set([...DEFINICOES, ...DEFINICOES_SUBGRUPOS, "complicacao"])];
/** As famílias que viraram uma habilidade por opção na 0.12.0. */
const FAMILIA_NOVA = /^((primeiro|segundo|terceiro) aspecto|escola arcana|presa de caca) \[/;
/** A frase das vocações antigas e a que a substitui. */
const FRASE_LISTA_UNICA = "A lista inclui as habilidades iniciais e as de progressão.";
const FRASE_DUAS_LISTAS = "Duas listas, como no livro: as Habilidades Iniciais, compradas na criação ou "
  + "depois pelo custo normal, e a Lista de Progressão, que dá acesso como a outra mas custa o dobro "
  + "quando paga com o XP de criação de personagem (com XP de progresso, o custo normal).";

/**
 * O item veio deste módulo? Pela origem no compêndio (o Foundry guarda de
 * onde o item foi arrastado), pela marca do módulo (magias criadas, itens
 * encantados) ou pelo nome e tipo de um item do compêndio (`nomes`, como
 * "magia|Curar" — o que o sistema cria a partir dos traços embutidos).
 */
export function doModulo(item, nomes = null) {
  const fonte = item?._stats?.compendiumSource ?? item?.flags?.core?.sourceId ?? "";
  if (String(fonte).startsWith(ORIGEM)) return true;
  if (item?.flags?.[MODULE_ID]) return true;
  return !!nomes?.has?.(`${item?.type}|${item?.name}`);
}

/**
 * A atualização que tira a defesa das ações contra CD fixa (ou null, se não
 * há o que mudar).
 * @param {object} dados  item.toObject()
 */
export function corrigirRolagemDupla(dados) {
  const acoes = dados?.system?.actions;
  // O ataque que também precisa da CD (com dano: a Criar e arremessar) fica.
  const dupla = (a) => a?.vsDifficulty && a?.canRoll && !String(a?.damage ?? "").trim();
  if (!Array.isArray(acoes) || !acoes.some(dupla)) return null;
  return { "system.actions": acoes.map((a) => (dupla(a) ? { ...a, canRoll: false } : a)) };
}

/** A complicação Efeito Colateral [palavra]? */
export const ehColateral = (dados) => dados?.type === "complicacao" && /^Efeito Colateral \[/.test(String(dados?.name ?? ""));

/**
 * 0.21.0: a complicação Efeito Colateral recebe as ações do compêndio, com o
 * gatilho por rolagem (ou null, se não há o que mudar).
 * @param {object} dados  item.toObject()
 * @param {object} comp   o system da mesma complicação no compêndio
 */
export function armarColateral(dados, comp) {
  if (!ehColateral(dados) || dados.flags?.[MODULE_ID]?.colateral) return null;
  const marca = { [`flags.${MODULE_ID}.colateral`]: VERSAO_COLATERAL };
  // Já à espreita (posta à mão ou arrastada de novo): só a marca.
  if ((dados.system?.actions ?? []).some((a) => a?.rollTrigger?.enabled)) return marca;
  const acoes = comp?.actions;
  if (!Array.isArray(acoes) || !acoes.some((a) => a?.rollTrigger?.enabled)) return null;
  return { "system.actions": JSON.parse(JSON.stringify(acoes)), ...marca };
}

const nomesDe = (x) => (Array.isArray(x) ? x.filter((n) => typeof n === "string" && n) : []);
const semXp = (v) => ["", "0"].includes(String(v ?? "").trim());
const temIdioma = (l) => l.some((n) => n.startsWith("Idioma Adicional"));

/**
 * A definição do mundo ainda está como as versões anteriores a deixaram?
 *  - vocação: sem Lista de Progressão (as duas tabelas numa lista só);
 *  - raça: sem o XP de raça que o compêndio dá (Humano, Meio-elfo);
 *  - qualquer uma: sem o Idioma Adicional que o livro põe na lista.
 */
function definicaoAntiga(dados, comp) {
  const s = dados.system ?? {};
  if (dados.type === "vocacao" && !nomesDe(s.progressionList).length && nomesDe(comp.progressionList).length) return true;
  if (dados.type === "raca" && semXp(s.creationXp) && !semXp(comp.creationXp)) return true;
  return temIdioma(nomesDe(comp.skillList)) && !temIdioma(nomesDe(s.skillList));
}

/**
 * A atualização que põe numa vocação, raça ou herança do mundo as listas (e
 * o XP de raça) do compêndio — ou null, se não há o que mudar.
 * @param {object} dados  item.toObject()
 * @param {object} comp   o `system` do item de mesmo tipo e nome no compêndio
 */
export function atualizarDefinicao(dados, comp) {
  if (!comp || !DEFINICOES.includes(dados?.type)) return null;
  if (dados?.flags?.[MODULE_ID]?.listas) return null;
  if (!definicaoAntiga(dados, comp)) return null;
  const s = dados.system ?? {};
  const iniciais = nomesDe(comp.skillList);
  const progressao = dados.type === "vocacao" ? nomesDe(comp.progressionList) : [];
  // Comparados como o sistema compara (sem acento nem caixa): a 0.9.3 tinha
  // "Magia sem Gestos" no Bruxo, e a habilidade é "Magia Sem Gestos".
  const chave = (n) => n.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim().replace(/\s+/g, " ");
  const doLivro = new Set([...iniciais, ...progressao].map(chave));
  // O que o Mestre pôs à mão: o que não está em nenhuma das tabelas do livro.
  const aMao = (l) => nomesDe(l).filter((n) => !doLivro.has(chave(n)));
  const upd = {
    "system.skillList": [...new Set([...iniciais, ...aMao(s.skillList)])],
    [`flags.${MODULE_ID}.listas`]: VERSAO_LISTAS,
  };
  if (dados.type === "vocacao") {
    upd["system.progressionList"] = [...new Set([...progressao, ...aMao(s.progressionList)])];
    const desc = String(s.description ?? "");
    if (desc.includes(FRASE_LISTA_UNICA)) upd["system.description"] = desc.replace(FRASE_LISTA_UNICA, FRASE_DUAS_LISTAS);
  }
  if (dados.type === "raca" && semXp(s.creationXp) && !semXp(comp.creationXp)) {
    upd["system.creationXp"] = String(comp.creationXp);
  }
  return upd;
}

/**
 * As opções de subgrupo da 0.12.0 que o compêndio põe nas listas da vocação
 * ou da carreira e que a do mundo ainda não tem — ou null. Só acrescenta.
 * @param {object} dados  item.toObject()
 * @param {object} comp   o `system` do item de mesmo tipo e nome no compêndio
 */
export function acrescentarSubgrupos(dados, comp) {
  if (!comp || !DEFINICOES_SUBGRUPOS.includes(dados?.type)) return null;
  if (dados?.flags?.[MODULE_ID]?.subgrupos) return null;
  const chave = (n) => n.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim().replace(/\s+/g, " ");
  const s = dados.system ?? {};
  const upd = {};
  for (const campo of ["skillList", "progressionList"]) {
    if (campo === "progressionList" && dados.type !== "vocacao") continue;
    const tem = new Set([...nomesDe(s.skillList), ...nomesDe(s.progressionList)].map(chave));
    // As opções; a genérica ("[Único]", "[Qualquer]") é só o lugar da chave.
    const novas = nomesDe(comp[campo]).filter((n) => FAMILIA_NOVA.test(chave(n)) && !/\[(unico|qualquer)\]$/.test(chave(n))
      && !tem.has(chave(n)));
    if (novas.length) upd[`system.${campo}`] = [...nomesDe(s[campo]), ...novas];
  }
  if (!Object.keys(upd).length) return null;
  upd[`flags.${MODULE_ID}.subgrupos`] = VERSAO_SUBGRUPOS;
  return upd;
}

/**
 * A atualização que põe no equipamento do mundo o custo em moedas do preço
 * em texto que ele ainda tem (ou null). O texto sem moeda ("1000") fica, para
 * nada se perder; o "—" das armas naturais sai (custo zero é um preço).
 * @param {object} dados  item.toObject()
 */
export function precificarEquipamento(dados) {
  if (dados?.type !== "equipamento") return null;
  const s = dados.system ?? {};
  const texto = String(s.price ?? "").trim();
  if (!texto || emCobre(s.cost) > 0) return null;
  if (texto === "—" || texto === "-") return { "system.price": "" };
  const custo = custoDoTexto(texto);
  if (!emCobre(custo)) return null;
  return { "system.cost": custo, "system.price": "" };
}

/**
 * O custo da herança em XP de criação (sistema build 37), o do compêndio, na
 * herança do mundo que ainda não o tem — ou null. Uma vez só por item.
 */
export function custoDaHeranca(dados, comp) {
  if (dados?.type !== "heranca" || !comp) return null;
  if (dados?.flags?.[MODULE_ID]?.custoHeranca) return null;
  if (!semXp(dados.system?.cost) || semXp(comp.cost)) return null;
  return { "system.cost": String(comp.cost), [`flags.${MODULE_ID}.custoHeranca`]: "0.11.0" };
}

/**
 * "tipo|nome" de todos os itens dos compêndios deste módulo, e os compêndios
 * que guardam vocações, raças ou heranças.
 */
async function lerCompendio(g) {
  const nomes = new Set();
  const comDefinicoes = [];
  // As magias que a 0.29.0 refaz a partir do compêndio: onde estão (lidas só se preciso).
  const magias = new Map();
  for (const pack of g?.packs ?? []) {
    const dono = pack?.metadata?.packageName ?? pack?.metadata?.package;
    if (dono !== MODULE_ID || pack?.documentName !== "Item") continue;
    try {
      let temDef = false;
      for (const e of await pack.getIndex({ fields: ["type"] })) {
        nomes.add(`${e.type}|${e.name}`);
        if (LIDAS_DO_COMPENDIO.includes(e.type)) temDef = true;
        if (e.type === "magia" && MAGIAS_DAS_AREAS.includes(e.name) && !magias.has(e.name)) magias.set(e.name, { pack, id: e._id });
      }
      if (temDef) comDefinicoes.push(pack);
    } catch (e) {
      console.warn(`Ligeia — Livro do Jogador | não consegui ler o índice de ${pack?.collection}:`, e);
    }
  }
  return { nomes, comDefinicoes, magias };
}

/** nome → system, das magias do compêndio que a 0.29.0 refaz. */
async function magiasDoCompendio(onde) {
  const mapa = new Map();
  for (const [nome, { pack, id }] of onde) {
    try {
      const d = await pack.getDocument(id);
      const o = typeof d?.toObject === "function" ? d.toObject() : d;
      if (o?.system) mapa.set(nome, o.system);
    } catch (e) {
      console.warn(`Ligeia — Livro do Jogador | não consegui ler ${nome} no compêndio:`, e);
    }
  }
  return mapa;
}

/** "tipo|nome" → system, das vocações, carreiras, raças e heranças do compêndio. */
async function definicoesDoCompendio(packs) {
  const mapa = new Map();
  for (const pack of packs) {
    try {
      for (const d of await pack.getDocuments()) {
        if (!LIDAS_DO_COMPENDIO.includes(d?.type)) continue;
        const o = typeof d.toObject === "function" ? d.toObject() : d;
        mapa.set(`${o.type}|${o.name}`, o.system ?? {});
      }
    } catch (e) {
      console.warn(`Ligeia — Livro do Jogador | não consegui ler ${pack?.collection}:`, e);
    }
  }
  return mapa;
}

/**
 * Os dados com as mudanças "system.<campo>" de uma atualização: a migração
 * de fora seguinte vê o que a de antes mudou (a 0.44.0 das armadilhas, a
 * descrição sem o XP que a 0.33.0 acabou de tirar).
 */
export function comMudancasNoSystem(dados, upd) {
  const system = { ...(dados?.system ?? {}) };
  let mudou = false;
  for (const [k, v] of Object.entries(upd ?? {})) {
    const m = /^system\.([^.]+)$/.exec(k);
    if (!m) continue;
    system[m[1]] = v;
    mudou = true;
  }
  return mudou ? { ...dados, system } : dados;
}

/**
 * Passa as migrações pelos itens do mundo e das fichas (só o Mestre ativo).
 * @returns {Promise<number>} quantos itens mudaram
 */
export async function migrarMundo(g = globalThis.game) {
  const gm = g?.users?.activeGM;
  if (!g?.user?.isGM || (gm && gm.id !== g.user.id)) return 0;
  const itens = [];
  for (const actor of g.actors ?? []) for (const it of actor.items ?? []) itens.push(it);
  for (const it of g.items ?? []) itens.push(it);
  const { nomes, comDefinicoes, magias } = await lerCompendio(g);
  const doMod = itens.filter((it) => doModulo(it, nomes));
  // As vocações, raças e heranças do compêndio só são lidas quando há no
  // mundo uma definição do módulo que ainda não passou pela 0.10.0.
  const marca = (it) => it.flags?.[MODULE_ID] ?? {};
  const precisaDefs = doMod.some((it) => (DEFINICOES.includes(it.type)
    && (!marca(it).listas || (it.type === "heranca" && !marca(it).custoHeranca)))
    || (DEFINICOES_SUBGRUPOS.includes(it.type) && !marca(it).subgrupos)
    || (it.type === "carreira" && !marca(it).recursos)
    || (ehColateral(it) && !marca(it).colateral));
  const defs = precisaDefs ? await definicoesDoCompendio(comDefinicoes) : new Map();
  // A Barreira Arcana e o Empurrão Cinético novos (0.28.0), só se houver o que refazer.
  const precisaAreas = doMod.some((it) => it.type === "magia" && marca(it).areas !== VERSAO_AREAS && baseDaMagia(it) === "Barreira Arcana");
  const dasAreas = precisaAreas ? await magiasDoCompendio(magias) : new Map();
  let nAreas = 0;
  let nVisuais = 0;
  let nCd = 0;
  let nListas = 0;
  let nSub = 0;
  let nPreco = 0;
  let nColateral = 0;
  let nSons = 0;
  let nTurnos = 0;
  let nConjuracao = 0;
  let nCarreiras = 0;
  // Os traços "Característica do <carreira>" das fichas que têm a carreira:
  // saem depois da passada (o bônus passou para a carreira).
  const tracosVelhos = new Set();
  const contagemDeFora = new Map();
  for (const it of doMod) {
    const dados = typeof it.toObject === "function" ? it.toObject() : it;
    const comp = defs.get(`${dados.type}|${dados.name}`);
    const cd = corrigirRolagemDupla(dados);
    const listas = atualizarDefinicao(dados, comp);
    // As opções de subgrupo vão por cima das listas que a 0.10.0 acabou de pôr.
    const comListas = listas ? { ...dados, system: { ...dados.system,
      skillList: listas["system.skillList"] ?? dados.system?.skillList,
      progressionList: listas["system.progressionList"] ?? dados.system?.progressionList } } : dados;
    const subgrupos = acrescentarSubgrupos(comListas, comp);
    const preco = precificarEquipamento(dados) ?? custoDaHeranca(dados, comp);
    const colateral = armarColateral(dados, comp);
    // Os sons vão por cima das ações que a 0.21.0 acabou de pôr.
    const sons = somarSons(colateral?.["system.actions"]
      ? { ...dados, system: { ...dados.system, actions: colateral["system.actions"] } } : dados);
    // Os turnos vão por cima das ações que as de antes acabaram de pôr.
    const acoesAgora = sons?.["system.actions"] ?? colateral?.["system.actions"];
    const turnos = acertarTurnos(acoesAgora ? { ...dados, system: { ...dados.system, actions: acoesAgora } } : dados);
    // A Conjuração contra 10 vai por cima de tudo o que acabou de mudar nas ações.
    const acoesDepois = turnos?.["system.actions"] ?? acoesAgora ?? cd?.["system.actions"];
    const conjuracao = acertarConjuracao(acoesDepois ? { ...dados, system: { ...dados.system, actions: acoesDepois } } : dados);
    const carreira = acertarRecursosDaCarreira(dados, comp);
    // A barreira e o empurrar para fora (0.29.0), por cima de tudo o que mudou nas ações.
    const acoesFinais = conjuracao?.["system.actions"] ?? acoesDepois;
    const areas = acertarAreas(acoesFinais ? { ...dados, system: { ...dados.system, actions: acoesFinais } } : dados,
      dasAreas.get(baseDaMagia(dados)));
    // E o visual de área nas animações automáticas, por cima de tudo.
    const acoesUltimas = areas?.["system.actions"] ?? acoesFinais;
    const visuais = acertarVisuais(acoesUltimas ? { ...dados, system: { ...dados.system, actions: acoesUltimas } } : dados);
    // As de outros arquivos (as armadilhas no mapa), por cima de tudo — cada
    // uma vê o que as de antes mudaram no system (as ações, a descrição...).
    const acoesDeFora = visuais?.["system.actions"] ?? acoesUltimas;
    let atual = acoesDeFora ? { ...dados, system: { ...dados.system, actions: acoesDeFora } } : dados;
    const deFora = [];
    for (const m of DE_FORA) {
      let r = null;
      try { r = m.acertar(atual); }
      catch (e) { console.warn("Ligeia — Livro do Jogador | migração:", e); }
      if (!r) continue;
      deFora.push([m, r]);
      atual = comMudancasNoSystem(atual, r);
    }
    if (!cd && !listas && !preco && !subgrupos && !colateral && !sons && !turnos && !conjuracao && !carreira && !areas && !visuais && !deFora.length) continue;
    try {
      // A migração sabe o que faz com as animações: o gancho da padrão e da
      // puxada (animacoes-puxadas.mjs) não mexe nesta gravação.
      await it.update(Object.assign({ ...(cd ?? {}), ...(listas ?? {}), ...(subgrupos ?? {}), ...(preco ?? {}), ...(colateral ?? {}), ...(sons ?? {}), ...(turnos ?? {}), ...(conjuracao ?? {}), ...(carreira ?? {}), ...(areas ?? {}), ...(visuais ?? {}) },
                                    ...deFora.map(([, r]) => r)),
                      { ligeiaAnimacoes: true });
      for (const [m] of deFora) contagemDeFora.set(m, (contagemDeFora.get(m) ?? 0) + 1);
      if (areas) nAreas++;
      if (visuais) nVisuais++;
      if (carreira) {
        nCarreiras++;
        const traco = tracoDaCarreira(dados.name);
        for (const t of it.parent?.items ?? []) if (t?.type === "traco" && t?.name === traco) tracosVelhos.add(t);
      }
      if (conjuracao) nConjuracao++;
      if (turnos) nTurnos++;
      if (sons) nSons++;
      if (colateral?.["system.actions"]) nColateral++;
      if (cd) nCd++;
      if (listas) nListas++;
      if (subgrupos) nSub++;
      if (preco) nPreco++;
    } catch (e) {
      console.warn(`Ligeia — Livro do Jogador | não consegui acertar ${it.name}:`, e);
    }
  }
  if (nCd) {
    globalThis.ui?.notifications?.info(`Livro do Jogador: ${nCd} item(ns) com ação contra CD fixa deixaram de rolar também a defesa do alvo (Curar, Medicina...).`);
  }
  if (nListas) {
    globalThis.ui?.notifications?.info(`Livro do Jogador: ${nListas} vocação(ões), raça(s) e herança(s) do mundo receberam as listas do sistema build 36 — a Lista de Progressão da vocação, o XP de raça e o Idioma Adicional que faltava.`);
  }
  if (nSub) {
    globalThis.ui?.notifications?.info(`Livro do Jogador: ${nSub} vocação(ões) e carreira(s) do mundo receberam nas listas as habilidades de subgrupo da 0.12.0 — um Aspecto por aspecto, uma Escola Arcana por palavra, a Presa de Caça por raça.`);
  }
  if (nPreco) {
    globalThis.ui?.notifications?.info(`Livro do Jogador: ${nPreco} equipamento(s) e herança(s) do mundo receberam o custo do sistema build 37 — em moedas (PL, PO, PP, PC) e, nas heranças, em XP de criação.`);
  }
  if (nColateral) {
    globalThis.ui?.notifications?.info(`Livro do Jogador: ${nColateral} Efeito(s) Colateral(is) das fichas passaram a disparar sozinhos — quando a Conjuração de uma magia com a palavra sai 12 ou menos.`);
  }
  if (nSons) {
    globalThis.ui?.notifications?.info(`Livro do Jogador: ${nSons} item(ns) das fichas ganharam os sons do PSFX nas animações automáticas (a animação ficou a mesma).`);
  }
  if (nTurnos) {
    globalThis.ui?.notifications?.info(`Livro do Jogador: ${nTurnos} item(ns) das fichas passaram a usar a duração em turnos (o que vale "neste turno": Mirar, Atirador, Manobras...) e as ações extras do sistema de 14/12.`);
  }
  if (nConjuracao) {
    globalThis.ui?.notifications?.info(`Livro do Jogador: ${nConjuracao} magia(s) das fichas passaram a rolar a Conjuração contra 10 para conjurar (as que não rolam contra os alvos — Míssil Mágico, Armadura Arcana, Luz...).`);
  }
  let nTracos = 0;
  for (const t of tracosVelhos) {
    try {
      await t.delete();
      nTracos++;
    } catch (e) {
      console.warn(`Ligeia — Livro do Jogador | não consegui tirar ${t?.name} da ficha:`, e);
    }
  }
  if (nCarreiras) {
    globalThis.ui?.notifications?.info(`Livro do Jogador: ${nCarreiras} carreira(s) passaram a conceder os PV e PM pelos campos dela, como a vocação (Arquimago +2 PM, Legionário +3 PV...)${nTracos ? ` — e ${nTracos} traço(s) "Característica do ..." saíram das fichas, para o bônus não contar duas vezes` : ""}.`);
  }
  if (nAreas) {
    globalThis.ui?.notifications?.info(`Livro do Jogador: ${nAreas} item(ns) das fichas passaram a usar a barreira e o empurrar para fora do sistema de 20/12 — a Barreira Arcana numa ação só (a aura que empurra os inimigos para fora e protege você e os aliados, com a cúpula como animação); o Empurrão Cinético e as auras de criatura empurram pelo movimento da ação.`);
  }
  if (nVisuais) {
    globalThis.ui?.notifications?.info(`Livro do Jogador: ${nVisuais} magia(s) de área das fichas ganharam o visual de área — a animação acontece na área inteira (a bola de fogo voa até o centro e explode do tamanho dela), mesmo sem ninguém dentro.`);
  }
  let nDeFora = 0;
  for (const [m, n] of contagemDeFora) {
    nDeFora += n;
    const texto = typeof m.aviso === "function" ? m.aviso(n) : "";
    if (texto) globalThis.ui?.notifications?.info(texto);
  }
  return nCd + nListas + nSub + nPreco + nColateral + nSons + nTurnos + nConjuracao + nCarreiras + nTracos + nAreas + nVisuais + nDeFora;
}

/**
 * A migração do mundo em andamento (ou já feita). Quem grava nos mesmos itens
 * depois espera por ela (a dos venenos, venenos-mesa.mjs): as duas lendo o
 * item ao mesmo tempo, a que gravasse por último desfaria a outra.
 */
let migracaoEmAndamento = null;

// 0.55.0: cada ação da cadeia com a sua animação (sistema de 28/12, 17:22) —
// na mesma passada e na mesma gravação das outras, por cima de tudo.
registrarMigracaoDeItem({
  acertar: (dados) => acertarCadeias(dados),
  aviso: (n) => `Livro do Jogador: ${n} item(ns) das fichas passaram a tocar, em cada ação da cadeia, a animação dela `
    + "(o sistema de 28/12 toca todas): a ação disparada que repetia a animação de quem a dispara ganhou a sua — a cura a "
    + "mais da Magia Curativa, o +1 de Bloqueio da Defensora, o objeto que surge na Criar. As cópias da Múltipla e da "
    + "Replicante continuam com a da original, e as animações que você puxou ficam.",
});
registrarMigracaoDeItem({
  acertar: (dados) => acertarSentidoDaProtecao(dados),
  aviso: (n) => `Livro do Jogador: ${n} Aspecto(s) [Proteção] das fichas passaram a dar o +1 do Sentido Divino a você e `
    + "ao aliado: em você ao usar; em seguida, clique no aliado (Esc: nenhum).",
});
registrarMigracaoDeItem({
  acertar: (dados) => limparAnimacaoNoItem(dados),
  aviso: (n) => `Livro do Jogador: ${n} item(ns) tinham no menu do Automated Animations a animação automática de uma `
    + "das ações, gravada ali pelo sistema antigo — ela saiu do item (as ações continuam com as delas).",
});
export const migracaoDoMundo = () => migracaoEmAndamento ?? Promise.resolve(0);

globalThis.Hooks?.once?.("ready", () => {
  migracaoEmAndamento = migrarMundo().catch((e) => { console.error("Ligeia — Livro do Jogador | migração do mundo:", e); return 0; });
});
