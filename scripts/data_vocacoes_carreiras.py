# -*- coding: utf-8 -*-
"""Vocações (Sessão 6, edição revisada) e Carreiras (Sessão 16).

Cada vocação traz as duas tabelas do livro em listas separadas (sistema
build 36):
  - keySkills: a habilidade-CHAVE (vem com o personagem, sem custo de XP);
  - skillList: a tabela "Habilidades Iniciais" — a chave e as iniciais,
    compradas na criação ou depois pelo custo normal;
  - progressionList: a tabela "Habilidades de Progressão" — dão acesso como
    as iniciais, mas custam o dobro quando pagas com o XP de criação (com XP
    de progresso, o custo normal).

Cada carreira traz a lista de habilidades dela e, desde o sistema de 16/12,
os Bônus de PV/PM nos campos dela, como a vocação (somam-se aos da vocação e
saem junto com a carreira).
"""
import copy
import re

from builders import action, definicao, habilidade
from data_habilidades_1 import HABILIDADES_1
from data_habilidades_2 import HABILIDADES_2
from data_habilidades_3 import HABILIDADES_3
from data_habilidades_4 import HABILIDADES_4
from data_subgrupos import HABILIDADES_SUBGRUPOS

_ALL_HABS = {h["name"]: h for h in (HABILIDADES_1 + HABILIDADES_2 +
                                    HABILIDADES_3 + HABILIDADES_4 +
                                    HABILIDADES_SUBGRUPOS)}
IMG_VOC = "icons/svg/combat.svg"
IMG_CAR = "icons/svg/upgrade.svg"
_PAL = "Palavra Arcana"


def _hab(nome):
    return _ALL_HABS[nome]


def _chave_generica(nome, variantes, texto_escolha):
    """Habilidade-chave de ESCOLHA: o Pacto do Bruxo, o Primeiro Aspecto do
    Clérigo, a Escola Arcana do Mago, o Juramento do Paladino e a Presa de
    Caça do Patrulheiro.

    Cada opção é uma habilidade de subgrupo própria no compêndio, com os
    efeitos dela. A vocação traz esta genérica só como LUGAR MARCADO: ao pôr
    a vocação na ficha, o Livro do Jogador pergunta qual é a escolhida, troca
    a chave da vocação embutida por ela (é o que a deixa de graça — o sistema
    compara o nome exato) e a põe na ficha no lugar desta
    (esmodules/chaves.mjs). Na Criação Rápida, a escolha é no passo 1.
    """
    base = _hab(variantes[0])
    sysd = copy.deepcopy(base["system"])
    opcoes = ", ".join(re.sub(r"^.*\((.+)\)$", r"\1", v) for v in variantes)
    sysd["descBasic"] = (f"<p><em>{texto_escolha}</em></p>"
                         "<p>Ao pôr a vocação na ficha, o Livro do Jogador pergunta qual é a escolhida: ela entra no "
                         "lugar desta, de graça, como a habilidade-chave da vocação. Na Criação Rápida de Personagem, "
                         "a escolha é no passo 1. Se a escolha ficar para depois, arraste a opção do compêndio para a "
                         "ficha: ela vira a chave.</p>"
                         f"<p><strong>Opções:</strong> {opcoes}.</p>")
    sysd["descAdvanced"] = "<p>O Avançado é o da opção escolhida.</p>"
    sysd["descSpecial"] = ""
    sysd["prereq"] = ""
    sysd["mode"] = "passive"
    sysd["active"] = False
    sysd["effects"] = []
    sysd["costs"] = []
    sysd["actions"] = [action(f"{re.sub(r' [(].*$', '', nome)} — escolher a opção (arraste-a do compêndio para a ficha)",
                              can_roll=False, target_mode="none", action_cost="none")]
    doc = {"_id": base["_id"] + "k", "name": nome, "img": base["img"],
           "type": "habilidade", "system": sysd, "_generic": True}
    return doc


_PACTOS = [f"Pacto ({p})" for p in ("Abissal", "Celestial", "Elemental",
                                    "Faérian", "Infernal", "Sombrio")]
_JURAMENTOS = [f"Juramento ({j})" for j in ("Devoção", "Justiça", "Vingança")]


def _variantes(prefixo):
    return sorted(n for n in _ALL_HABS if n.startswith(f"{prefixo} (") and n.endswith(")"))


_CHAVES_GENERICAS = {
    "Pacto (Único)": _chave_generica(
        "Pacto (Único)", _PACTOS,
        "Habilidade-chave do Bruxo: UM pacto com um poderoso ser extraplanar — escolhido quando a vocação entra na ficha, e que não muda mais."),
    "Primeiro Aspecto (Único)": _chave_generica(
        "Primeiro Aspecto (Único)", _variantes("Primeiro Aspecto"),
        "Habilidade-chave do Clérigo: um aspecto relacionado à sua divindade, com a Magia Divina, o Sentido Divino e (no Avançado) a Arma Divina dele."),
    "Escola Arcana (Único)": _chave_generica(
        "Escola Arcana (Único)", _variantes("Escola Arcana"),
        "Habilidade-chave do Mago: a escola de uma Palavra Arcana que você tenha aprendido."),
    "Juramento (Qualquer)": _chave_generica(
        "Juramento (Qualquer)", _JURAMENTOS,
        "Habilidade-chave do Paladino: um juramento — Devoção, Justiça ou Vingança."),
    "Presa de Caça (Qualquer)": _chave_generica(
        "Presa de Caça (Qualquer)", _variantes("Presa de Caça"),
        "Habilidade-chave do Patrulheiro: um tipo de criatura (ou de humanoide, por raça)."),
}


def _voc(nome, desc, hp, mp, chave, iniciais, progressao):
    """chave: nome de habilidade real OU chave genérica (dict acima).

    iniciais / progressao: as duas tabelas do livro, na ordem dele. A chave
    está na tabela das iniciais ("Chave / 40"): o Básico vem de graça e o
    Avançado é comprado pelo custo de lista."""
    comum = set(iniciais) & set(progressao)
    if comum or chave in progressao:
        raise ValueError(f"{nome}: habilidade nas duas listas: {sorted(comum) or chave}")
    key_doc = _CHAVES_GENERICAS.get(chave) or _hab(chave)
    return definicao(
        nome, "vocacao",
        desc + f"\n\nBônus de Pontos de Vida: +{hp}. Bônus de Pontos de Magia: +{mp}. "
               + (f"Habilidade-chave: {re.sub(r' [(].*$', '', chave)} — uma escolha, feita ao pôr a vocação na ficha "
                  f"(a escolhida vem com o personagem, sem custo de XP no Básico).\n\n"
                  if chave in _CHAVES_GENERICAS else
                  f"Habilidade-chave: {chave} (vem com o personagem, sem custo de XP no Básico).\n\n")
               + 
               f"Duas listas, como no livro: as Habilidades Iniciais, compradas na criação ou "
               f"depois pelo custo normal, e a Lista de Progressão, que dá acesso como a outra "
               f"mas custa o dobro quando paga com o XP de criação de personagem (com XP de "
               f"progresso, o custo normal).",
        skill_list=[chave] + iniciais, progression_list=progressao,
        key_skills=[key_doc], hpBonus=hp, mpBonus=mp, img=IMG_VOC,
    )


VOCACOES = [
    _voc("Bárbaro",
         "Combatentes selvagens movidos pela fúria, resistentes e devastadores no corpo a corpo.",
         4, 0, "Fúria",
         ["Acrobacia", "Alerta", "Atletismo", "Carregador", "Combater sem Armadura",
          "Conhecimento (Natureza)", "Corredor", "Medicina", "Montar Criatura",
          "Sobrevivência", "Usar Armaduras Leves", "Usar Armas (Arremesso)",
          "Usar Armas (Duas Mãos)", "Usar Armas (Militar)", "Usar Armas (Simples)",
          "Usar Armas (Uma Mão)", "Usar Escudos"],
         ["Contragolpe", "Espírito Guardião (Qualquer)", "Golpe Crítico Brutal",
          "Grito de Guerra", "Guerreiro Incauto", "Ímpeto", "Melhorar Atributo (Força)",
          "Melhorar Atributo (Vigor)", "Presença Aterradora", "Reação Furiosa",
          "Reflexos", "Sem Brechas", "Velocidade de Ataque", "Vigor de Aço"]),
    _voc("Bardo",
         "Artistas e eruditos que inspiram aliados com música, lábia e conhecimento vasto.",
         2, 2, "Inspirar",
         ["Carisma", "Conhecimento (Arcano)", "Conhecimento (Guerra)",
          "Conhecimento (História)", "Conhecimento (Natureza)", "Conhecimento (Religião)",
          "Idioma Adicional (Qualquer)", "Lidar com Animais", "Medicina", "Montar Criatura",
          "Ofícios", "Palavra Arcana (sorcdiron)", "Sobrevivência", "Usar Armaduras Leves",
          "Usar Armas (Leves)", "Usar Armas (Simples)", "Veículos (Terrestres)"],
         ["Canção do Viajante", "Especialista", "Lidar com Armadilhas",
          "Melhorar Atributo (Agilidade)", "Melhorar Atributo (Mente)", "Mercado Negro",
          "Mestre do Conhecimento", "Palavra Arcana (carmo)", "Palavra Arcana (iluzio)",
          "Palavra Arcana (inanis)", "Palavra Arcana (sonigu)", "Palavra Arcana (traumato)",
          "Palavra Arcana (vitae)", "Usar Armas (Bestas)", "Usar Armas (Lâminas Pequenas)"]),
    _voc("Bruxo",
         "Conjuradores que obtêm poder por meio de pactos com entidades extraplanares.",
         2, 0, "Pacto (Único)",
         ["Carisma", "Conhecimento (Arcano)", "Conhecimento (História)",
          "Conhecimento (Ocultismo)", "Conhecimento (Religião)", "Estudos Místicos",
          "Usar Armaduras Leves", "Usar Armas (Simples)"],
         ["Familiar", "Linguista Arcano", "Magia Sem Gestos", "Magia Sem Materiais",
          "Magia Silenciosa", "Melhorar Atributo (Mente)", "Melhorar Atributo (Vigor)",
          "Mercado Negro", "Vontade de Ferro"]),
    _voc("Clérigo",
         "Servos devotos que canalizam os aspectos de sua divindade em milagres.",
         2, 0, "Primeiro Aspecto (Único)",
         ["Carisma", "Conhecimento (História)", "Conhecimento (Religião)", "Guia Divino",
          "Medicina", "Usar Armaduras Leves", "Usar Armas (Simples)"],
         ["Escolhido da Divindade", "Guerra Santa", "Guerreiro da Fé", "Magia Unilateral",
          "Melhorar Atributo (Mente)", "Prece de Repouso", "Segundo Aspecto"]),
    _voc("Druida",
         "Guardiões da natureza que conjuram seus ciclos e assumem formas animais.",
         2, 2, "Forma Animal",
         ["Atletismo", "Carisma", "Conhecimento (Natureza)", "Lidar com Animais",
          "Medicina", "Montar Criatura", "Palavra Arcana (devena)",
          "Palavra Arcana (sangon)", "Palavra Arcana (vitae)", "Sobrevivência",
          "Usar Armaduras Leves", "Usar Armas (Simples)"],
         ["Companheiro Animal", "Conhecimento (Arcano)", "Conhecimento (História)",
          "Conhecimento (Religião)", "Espírito Guardião (Qualquer)",
          "Explorador (Qualquer)", "Magia Unilateral", "Melhorar Atributo (Mente)",
          "Melhorar Atributo (Percepção)", "Palavra Arcana (krucigon)",
          "Palavra Arcana (noxia)", "Trilhador (Qualquer)"]),
    _voc("Guardião",
         "Defensores implacáveis que protegem aliados e controlam o campo de batalha.",
         4, 0, "Zona de Ameaça",
         ["Atletismo", "Baluarte", "Medicina", "Montar Criatura", "Provocar",
          "Usar Armas (Arremesso)", "Usar Armas (Militar)", "Usar Armas (Artilharia)",
          "Usar Armas (Simples)", "Usar Armas (Uma Mão)", "Usar Escudos",
          "Veículos (Terrestres)"],
         ["Carregador", "Contragolpe", "Golpear com Escudo", "Ímpeto",
          "Melhorar Atributo (Força)", "Melhorar Atributo (Vigor)", "Proteger",
          "Recuperar o Fôlego", "Táticas de Grupo", "Vigor de Aço"]),
    _voc("Guerreiro",
         "Mestres das armas e das táticas, versáteis em qualquer estilo de combate.",
         3, 0, "Impulso de Combate",
         ["Atletismo", "Baluarte", "Carregador", "Medicina", "Montar Criatura",
          "Usar Armaduras Leves", "Usar Armas (Arremesso)", "Usar Armas (Corpo a Corpo)",
          "Usar Armas (Duas Mãos)", "Usar Armas (Militar)", "Usar Armas (Artilharia)",
          "Usar Armas (Simples)", "Usar Armas (Uma Mão)", "Usar Escudos",
          "Veículos (Terrestres)"],
         ["Acrobacia", "Alerta", "Carisma", "Conhecimento (Guerra)", "Contragolpe",
          "Empunhadura Dupla", "Golpear com Escudo", "Ímpeto",
          "Melhorar Atributo (Agilidade)", "Melhorar Atributo (Força)",
          "Recuperar o Fôlego", "Saque Rápido", "Sobrevivência", "Táticas de Grupo",
          "Velocidade de Ataque"]),
    _voc("Ladino",
         "Especialistas em furtividade, precisão e golpes oportunos.",
         2, 0, "Letalidade",
         ["Acrobacia", "Alerta", "Atletismo", "Carisma", "Furtividade",
          "Idioma Adicional (Código dos Ladrões)", "Reflexos",
          "Usar Armaduras Leves", "Usar Armas (Arremesso)", "Usar Armas (Leves)",
          "Usar Armas (Artilharia)"],
         ["Ameaça Invisível", "Desengajar", "Especialista", "Golpe Cegante",
          "Golpe de Sorte", "Lidar com Armadilhas", "Melhorar Atributo (Agilidade)",
          "Melhorar Atributo (Percepção)", "Mercado Negro", "Movimento Astuto",
          "Saque Rápido", "Sem Brechas"]),
    _voc("Mago",
         "Estudiosos das palavras arcanas, com o mais amplo repertório de magias.",
         1, 3, "Escola Arcana (Único)",
         ["Conhecimento (Arcano)", "Conhecimento (História)", "Implemento Arcano Superior",
          "Medicina", "Palavra Arcana (acida)", "Palavra Arcana (augurado)",
          "Palavra Arcana (energio)", "Palavra Arcana (fulgur)", "Palavra Arcana (glacios)",
          "Palavra Arcana (ignis)", "Palavra Arcana (iluzio)", "Palavra Arcana (inanis)",
          "Palavra Arcana (kreo)", "Palavra Arcana (krucigon)", "Palavra Arcana (lumo)",
          "Palavra Arcana (mortis)", "Palavra Arcana (noxia)", "Palavra Arcana (sonigu)",
          "Palavra Arcana (sorcdiron)", "Palavra Arcana (tenebrae)", "Usar Armas (Simples)"],
         ["Carisma", "Conhecimento (Religião)", "Familiar", "Linguista Arcano",
          "Melhorar Atributo (Mente)", "Preparação Arcana"]),
    _voc("Monge",
         "Ascetas disciplinados que transformam o próprio corpo em arma.",
         2, 1, "Artes Marciais",
         ["Acrobacia", "Alerta", "Atletismo", "Carisma", "Combater sem Armadura",
          "Conhecimento (Arcano)", "Conhecimento (Natureza)", "Conhecimento (Religião)",
          "Corredor", "Furtividade", "Medicina", "Ofícios", "Usar Armas (Desarmado)",
          "Usar Armas (Simples)", "Velocidade de Ataque"],
         ["Combater às Cegas", "Contragolpe", "Defletir Projéteis", "Desengajar",
          "Melhorar Atributo (Agilidade)", "Melhorar Atributo (Força)",
          "Melhorar Atributo (Mente)", "Palavra Arcana (sorcdiron)", "Reflexos",
          "Sem Brechas", "Vigor de Aço", "Vontade de Ferro"]),
    _voc("Paladino",
         "Guerreiros sagrados unidos por juramentos e pela fé em sua divindade.",
         3, 1, "Juramento (Qualquer)",
         ["Atletismo", "Baluarte", "Carisma", "Conhecimento (História)",
          "Conhecimento (Religião)", "Medicina", "Montar Criatura",
          "Palavra Arcana (vitae)", "Proteger", "Usar Armaduras Leves",
          "Usar Armas (Duas Mãos)", "Usar Armas (Militar)", "Usar Armas (Simples)",
          "Usar Armas (Uma Mão)", "Usar Escudos"],
         ["Alerta", "Golpear com Escudo", "Grito de Guerra", "Guerra Santa", "Ímpeto",
          "Melhorar Atributo (Força)", "Melhorar Atributo (Mente)",
          "Palavra Arcana (sorcdiron)", "Prece de Repouso", "Presença Aterradora",
          "Punição", "Vigor de Aço", "Vontade de Ferro"]),
    _voc("Patrulheiro",
         "Caçadores e rastreadores dos ermos, mortais com arcos e armas duplas.",
         2, 0, "Presa de Caça (Qualquer)",
         ["Acrobacia", "Alerta", "Atirador", "Atletismo", "Conhecimento (Natureza)",
          "Empunhadura Dupla", "Furtividade", "Lidar com Animais", "Medicina",
          "Recarga Rápida", "Sobrevivência", "Usar Armaduras Leves",
          "Usar Armas (Arremesso)", "Usar Armas (Artilharia)", "Usar Armas (Militar)",
          "Usar Armas (Simples)", "Usar Armas (Uma Mão)", "Usar Escudos"],
         ["Atirador em Movimento", "Combater às Cegas", "Companheiro Animal",
          "Exímio Atirador", "Explorador (Qualquer)", "Melhorar Atributo (Agilidade)",
          "Melhorar Atributo (Percepção)", "Montar Criatura", "Predador Astuto",
          "Saque Rápido", "Trilhador (Qualquer)", "Velocidade de Ataque"]),
]


# "Características: +2 Pontos de Magia Máximos." / "+1 Ponto de Vida Máximo."
_CARACTERISTICA = re.compile(r"Características: \+(\d+) Pontos? de (Vida|Magia) Máximos?\.")


def _car(nome, desc, prereq, skills, hp=0, mp=0):
    """A característica da carreira (o "+N Pontos de Vida/Magia Máximos" do
    livro) vai nos Bônus de PV/PM dela (sistema de 16/12), como a vocação:
    somam-se aos da vocação e saem junto com a carreira. Até a 0.26.0 ia num
    traço concedido ("Característica do <carreira>"), que ficava na ficha
    mesmo sem a carreira. hp/mp são conferidos com o texto do livro."""
    m = _CARACTERISTICA.search(prereq)
    livro = ((int(m.group(1)), 0) if m.group(2) == "Vida" else (0, int(m.group(1)))) if m else (0, 0)
    if livro != (hp, mp):
        raise ValueError(f"{nome}: o livro dá {livro} (PV, PM) e a carreira, {(hp, mp)}")
    return definicao(
        nome, "carreira",
        desc + "\n\n" + prereq,
        skill_list=skills,
        hpBonus=hp, mpBonus=mp,
        img=IMG_CAR,
    )


CARREIRAS = [
    _car("Arquimago",
         "Estudiosos avançados das magias, capazes de liberar o fluxo arcano dentro de si e moldar magias no ato da conjuração. Magos e Bruxos se tornam aptos mais rapidamente a assumir esta carreira.",
         "Pré-requisitos — Corrupção: Qualquer. Raça: Qualquer. Tempo Necessário: 60 dias de estudos em uma escola arcana. Habilidades Necessárias: Palavra Arcana (Qualquer) [A], Preparação Arcana [B], Conhecimento (Arcano) [A], Linguista Arcano [A].\n\nCaracterísticas: +2 Pontos de Magia Máximos.",
         ["Alta Arcana", "Fluxo Arcano", "Magia Sem Gestos", "Magia Sem Materiais",
          "Magia Silenciosa", "Mestre Conjurador", "Mestre do Conhecimento"], mp=2),
    _car("Assassino",
         "Especialistas em eliminar vítimas sem serem vistos, precisos, letais e hábeis com venenos. Ladinos se tornam aptos mais rapidamente a assumir esta carreira.",
         "Pré-requisitos — Corrupção: 6+. Raça: Qualquer. Tempo Necessário: 60 dias e testes em uma guilda de assassinos. Habilidades Necessárias: Ameaça Invisível [A], Golpe Cegante [B], Letalidade [A], Movimento Astuto [A].\n\nCaracterísticas: +1 Ponto de Vida Máximo.",
         ["Contragolpe", "Desaparecer", "Golpe Letal", "Lidar com Venenos", "Sem Falhas",
          "Velocidade de Ataque"], hp=1),
    _car("Legionário",
         "Combatentes veteranos de trincheira, treinados para enfrentar grandes unidades sozinhos, equilibrando ataque e defesa. Guerreiros, Guardiões e Paladinos se tornam aptos mais rapidamente a assumir esta carreira.",
         "Pré-requisitos — Corrupção: Qualquer. Raça: Qualquer. Tempo Necessário: 60 dias atuando em guerras. Habilidades Necessárias: Conhecimento (Guerra) [A], Sobrevivência [B], Recuperar o Fôlego [A], Ímpeto [A].\n\nCaracterísticas: +3 Pontos de Vida Máximos.",
         ["Carregador", "Corredor", "Desengajar", "Enfrentar a Horda", "Firmeza Física",
          "Golpe Giratório", "Golpear com Escudo", "Grito de Guerra", "Impulso de Combate",
          "Proteger", "Usar Escudos", "Velocidade de Ataque"], hp=3),
    _car("Sacerdote",
         "Autoridades de alta escala na hierarquia religiosa, os mortais mais próximos de sua divindade, capazes de manifestar parcialmente seu poder em combate. Clérigos se tornam aptos mais rapidamente a assumir esta carreira.",
         "Pré-requisitos — Corrupção: Qualquer. Raça: Qualquer. Tempo Necessário: 60 dias de estudos e trabalhos a serviço da igreja de sua divindade. Habilidades Necessárias: Primeiro Aspecto [A], Segundo Aspecto [A], Guerreiro da Fé [B], Escolhido da Divindade [B].\n\nCaracterísticas: +1 Ponto de Vida Máximo.",
         ["Autoridade Divina", "Manifestação Divina", "Terceiro Aspecto"], hp=1),
]
