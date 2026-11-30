# -*- coding: utf-8 -*-
"""Habilidades — parte 3 (O–Z). Fonte: Livro de Regras, Sessão 9."""
from builders import habilidade, effect, cost, action, applies, circunstancia, grant
from data_habilidades_1 import IMG

PALAVRAS_ARCANAS = [
    "sorcdiron", "carmo", "vitae", "iluzio", "augurado", "forjuri", "krucigon",
    "sangon", "kreo", "devena", "acida", "glacios", "ignis", "energio", "fulgur",
    "mortis", "noxia", "traumato", "lumo", "sonigu", "sankta", "tenebrae",
    "majesto", "exitium", "saeculorum", "pluribus", "menso", "inanis",
]

_PACTO_BASE = (
    "Você possui um pacto com um poderoso ser extraplanar. Você deve escolher o tipo de pacto "
    "quando compra essa habilidade e ele não poderá ser mudado no futuro. Pagando 1 ponto de vida "
    "em um ritual após um descanso, você recebe benefícios (1 por nível), de acordo com o tipo de "
    "extraplanar escolhido. Os benefícios duram até o seu próximo descanso. Habilidades concedidas "
    "pelo pacto não contam como requisitos para aprender outras habilidades ou Carreiras."
)
_PACTO_AVANCADO = (
    "Quando você escolhe uma habilidade da lista do pacto, você tem acesso a ela no nível "
    "Avançado. Pagando 2 pontos de vida durante o ritual, você recebe acesso a Palavra Arcana "
    "(majesto) [A] ou Palavra Arcana (exitium) [A]."
)

PACTOS = [
    ("Abissal",
     "Um pacto forjado com uma entidade do Abismo, demônios maiores, servos de Azrael e, em casos raros, até o próprio anjo caído. Este pacto aumentará sua Corrupção em 1 ponto a cada 10 dias, obrigatoriamente.",
     "Proteção Contra Necrótico (metade do Nível), Pele de Escamas, Presença Aterradora, Palavra Arcana (mortis), Palavra Arcana (noxia), Palavra Arcana (traumato), Palavra Arcana (sangon), Palavra Arcana (krucigon) e Palavra Arcana (forjuri)."),
    ("Celestial",
     "Um pacto forjado com uma entidade de Solária, anjos poderosos, servos de Lohanost e, em casos raros, um de seus arcanjos. Este pacto diminuirá sua Corrupção em 1 ponto a cada 10 dias, obrigatoriamente.",
     "Proteção Contra Necrótico (metade do nível), Proteção Contra Fogo (metade do nível), Asas, Palavra Arcana (sankta), Palavra Arcana (lumo), Palavra Arcana (energio), Palavra Arcana (sangon), Palavra Arcana (krucigon) e Palavra Arcana (forjuri)."),
    ("Elemental",
     "Um pacto forjado com uma entidade dos planos elementais, um elemental poderoso, filhos dos Primordiais e, em casos raros, uma de suas Calamidades.",
     "Proteção Contra Fogo (metade do Nível), Proteção Contra Frio (metade do Nível), Proteção Contra Raio (metade do Nível), Palavra Arcana (ignis), Palavra Arcana (glacios), Palavra Arcana (fulgur), Palavra Arcana (sangon), Palavra Arcana (krucigon) e Palavra Arcana (forjuri)."),
    ("Faérian",
     "Um pacto forjado com uma entidade da Selva Faérian, espíritos da natureza, fadas poderosas e, em casos raros, até mesmo uma entidade faérian.",
     "Proteção Contra Veneno (metade do Nível), Proteção Contra Ácido (metade do Nível), Forma Animal, Palavra Arcana (devena), Palavra Arcana (noxia), Palavra Arcana (acida), Palavra Arcana (sangon), Palavra Arcana (krucigon) e Palavra Arcana (forjuri)."),
    ("Infernal",
     "Um pacto forjado com uma entidade do Inferno, diabos poderosos, servos de Asmodeus e, em casos raros, até o próprio tirano. Este pacto aumentará sua Corrupção em 1 ponto a cada 10 dias, obrigatoriamente.",
     "Proteção Contra Fogo (metade do Nível), Asas, Garras, Palavra Arcana (ignis), Palavra Arcana (glacios), Palavra Arcana (acida), Palavra Arcana (sangon), Palavra Arcana (krucigon) e Palavra Arcana (forjuri)."),
    ("Sombrio",
     "Um pacto forjado com uma entidade da Umbra, sombras poderosas, servos de Sigh e, em casos raros, até a própria dama da lua.",
     "Proteção Contra Necrótico (metade do Nível), Furtividade, Ameaça Invisível, Palavra Arcana (tenebrae), Palavra Arcana (mortis), Palavra Arcana (iluzio), Palavra Arcana (sangon), Palavra Arcana (krucigon) e Palavra Arcana (forjuri)."),
]

# Os benefícios de cada pacto, como o livro os lista: Proteção contra um tipo
# de dano (metade do Nível), habilidades e Palavras Arcanas. No ritual, cada
# um é um efeito: a Proteção é RD; as habilidades e as palavras são CONCEDIDAS
# (sistema build 38) — entram na ficha com o efeito e saem com ele, no próximo
# descanso. No Pacto Avançado, as concedidas nascem no Avançado
# (esmodules/concessoes.mjs).
_DANO_PACTO = {"necrotico": "necrótico", "fogo": "fogo", "frio": "frio", "raio": "raio",
               "veneno": "veneno", "acido": "ácido"}
BENEFICIOS_DO_PACTO = {
    "Abissal": (["necrotico"], ["Pele de Escamas", "Presença Aterradora"],
                ["mortis", "noxia", "traumato", "sangon", "krucigon", "forjuri"]),
    "Celestial": (["necrotico", "fogo"], ["Asas"],
                  ["sankta", "lumo", "energio", "sangon", "krucigon", "forjuri"]),
    "Elemental": (["fogo", "frio", "raio"], [],
                  ["ignis", "glacios", "fulgur", "sangon", "krucigon", "forjuri"]),
    "Faérian": (["veneno", "acido"], ["Forma Animal"],
                ["devena", "noxia", "acida", "sangon", "krucigon", "forjuri"]),
    "Infernal": (["fogo"], ["Asas", "Garras"],
                 ["ignis", "glacios", "acida", "sangon", "krucigon", "forjuri"]),
    "Sombrio": (["necrotico"], ["Furtividade", "Ameaça Invisível"],
                ["tenebrae", "mortis", "iluzio", "sangon", "krucigon", "forjuri"]),
}


def _ritual_do_pacto(nome):
    """As duas ações do ritual: o de 1 PV (um benefício por Nível, deixando
    marcados só os escolhidos) e o de 2 PV do Avançado (majesto ou exitium)."""
    protecoes, habs, palavras = BENEFICIOS_DO_PACTO[nome]
    dia = dict(duration_mode="day", duration_rounds=1)
    efeitos = [applies(f"Pacto [{nome}]: Proteção contra {_DANO_PACTO[t]} (metade do Nível)", fx_type="rd",
                       fx_target=t, fx_value="ceil(@nivel/2)", **dia) for t in protecoes]
    efeitos += [applies(f"Pacto [{nome}]: {h}", fx_type="granted", fx_target="all", fx_value=0,
                        grants=[grant(h)], **dia) for h in habs]
    efeitos += [applies(f"Pacto [{nome}]: Palavra Arcana [{pl}]", fx_type="granted", fx_target="all", fx_value=0,
                        grants=[grant(f"Palavra Arcana ({pl})")], **dia) for pl in palavras]
    return [
        action("Ritual do pacto (1 PV, após um descanso): deixe marcados os benefícios escolhidos — um por Nível; "
               "duram até o próximo descanso (no Avançado, as habilidades vêm no Avançado)",
               can_roll=False, target_mode="self", include_self=True, cost_hp=1, action_cost="none",
               apply_all=False, applies_effects=efeitos),
        action("Ritual com majesto ou exitium (A — 2 PV): deixe marcada uma; vem no Avançado, até o próximo descanso",
               level="A", can_roll=False, target_mode="self", include_self=True, cost_hp=2, action_cost="none",
               apply_all=False,
               applies_effects=[applies(f"Pacto [{nome}]: Palavra Arcana [{pl}] (Avançado)", fx_type="granted",
                                        fx_target="all", fx_value=0, grants=[grant(f"Palavra Arcana ({pl})")], **dia)
                                for pl in ("majesto", "exitium")]),
    ]


# Presa de Caça: o subgrupo do livro -> o tipo de criatura do sistema (build
# 38: os efeitos miram "criatura:<tipo>:", e o humanoide aceita a raça ao
# lado). "Humanoides (escolha uma raça)" vira uma Presa de Caça por raça do
# livro, contra todas as sub-raças dela.
TIPOS_CRIATURA = [
    ("Aberrações", "aberracao", None), ("Feras", "fera", None),
    ("Constructos", "construto", None), ("Dragões", "dragao", None),
    ("Planares", "extraplanar", None), ("Fadas", "fada", None),
    ("Gigantes", "gigante", None), ("Bestiais", "besta", None),
    ("Plantas", "planta", None), ("Mortos-vivos", "morto_vivo", None),
    ("Insetos", "inseto", None),
    ("Humanoides — Anões", "humanoide", ["Anão das Montanhas", "Anão das Terras Baixas"]),
    ("Humanoides — Elfos", "humanoide", ["Alto Elfo", "Elfo Cinzento", "Elfo da Floresta",
                                         "Elfo das Profundezas", "Elfo Solar"]),
    ("Humanoides — Gnomos", "humanoide", ["Gnomo da Floresta", "Gnomo das Profundezas",
                                          "Gnomo das Rochas"]),
    ("Humanoides — Humanos", "humanoide", ["Humano"]),
    ("Humanoides — Meio-elfos", "humanoide", ["Meio-elfo"]),
    ("Humanoides — Meio-orcs", "humanoide", ["Meio-orc"]),
    ("Humanoides — Orcs", "humanoide", ["Orc"]),
    ("Humanoides — Pequeninos", "humanoide", ["Pequenino"]),
]


def _presa_de_caca(sub, tipo, racas):
    """Presa de Caça [sub]: 1D nos ataques contra o tipo e nas defesas contra
    ele (sistema build 38 — o bônus contra um tipo de criatura vale nos dois
    sentidos), e a rolagem de Mente +1D para conhecer, pesquisar, rastrear e
    investigar o tipo."""
    texto = sub if not racas else f"humanoides ({sub.split('— ')[-1].lower()})"
    if racas:
        efeitos = [effect("rollDice", f"criatura:humanoide:{r}", 1, level="B",
                          label=f"Presa de Caça [{sub}]: 1D nos ataques e nas defesas contra {r}")
                   for r in racas]
    else:
        efeitos = [effect("rollDice", f"criatura:{tipo}:", 1, level="B",
                          label=f"Presa de Caça [{sub}]: 1D nos ataques e nas defesas contra {sub.lower()}")]
    return habilidade(
        f"Presa de Caça ({sub})",
        "Patrulheiro",
        f"Você recebe 1D em rolagens de conhecimento, pesquisa, rastreio e investigação relacionadas a criaturas do tipo {texto}. Adicionalmente, você recebe 1D em rolagens de ataque e defesa contra criaturas do tipo em questão.",
        "Seus golpes críticos contra criaturas do tipo em questão causam dano contínuo de sangramento (Vigor anula). Enquanto estiver sangrando, a criatura não recebe ocultação contra você e, caso você a atinja com um golpe com arma enquanto ela estiver sangrando, ela ficará lenta (Vigor anula). Um segundo acerto a deixará imobilizada (Vigor anula).",
        20, 40, prereq="Percepção 4+",
        mode="passive", effects=efeitos,
        actions=[action(f"Presa de Caça [{sub}] — rolar Mente +1D (conhecer, pesquisar, rastrear, investigar)",
                        roll_attr="mente", roll_dice=1, target_mode="none", action_cost="none")],
        img=IMG["fera"],
    )

TERRENOS_TRILHADOR = [
    "Planícies", "Montanhas", "Colinas", "Florestas", "Pântanos", "Desertos",
    "Subterrâneos", "Glacial",
]

# Grupo do livro -> id de tipagem de arma do sistema (CONFIG.weaponTags +
# tipagens inventadas, normalizadas como weaponTagId faz).
GRUPOS_ARMAS = {
    "Corpo a Corpo": "corpo_a_corpo", "Artilharia": "artilharia",
    "Arremesso": "arremesso", "Uma Mão": "uma_mao", "Duas Mãos": "duas_maos",
    "Simples": "simples", "Militar": "militar", "Superior": "superior",
    "Haste": "haste", "Lâminas Pequenas": "laminas_pequenas",
    "Lâminas Grandes": "laminas_grandes", "Lanças": "lancas",
    "Arcos": "arcos", "Bestas": "bestas", "Machados": "machados",
    "Martelos": "martelos", "Maças": "macas", "Bastões": "bastoes",
    "Chicotes": "chicotes", "Dardos": "dardos", "Fundas": "fundas",
    "Manguais": "manguais", "Picaretas": "picaretas",
    "Armas de Fogo": "armas_de_fogo", "Desarmado": "desarmado",
    "Naturais": "naturais", "Orientais": "orientais", "Leves": "leve",
}

_SOPRO_GASTO = {"min": 1, "areaBonus": "@gasto",
                "label": "Sopro de Dragão: o raio da área, em metros, é igual aos PM gastos "
                         "(dentro de um alcance de 2 × Vigor)."}

SOPROS = [
    ("Fogo", "fogo"), ("Frio", "frio"), ("Raio", "raio"),
    ("Ácido", "acido"), ("Veneno", "veneno"),
]

VEICULOS = ["Aéreos", "Terrestres", "Marítimos", "Subterrâneos"]

HABILIDADES_3 = [
    habilidade(
        "Ofícios",
        "Anão das montanhas, anão das terras baixas, gnomos das rochas, humano, meio-elfo, pequenino, bardo, monge, clérigo (Aeon, Kovar, Pálim, Eurecca, Seníah e Ruff)",
        "Você recebe 1D em rolagens para identificar objetos (origem, propósito, material...). Você recebe uma quantidade diária adicional de Pontos Heróicos igual a metade do seu nível, que só podem ser gastos na criação de itens.",
        "Você recebe uma quantidade diária adicional de Pontos Heróicos para criação de itens igual ao seu nível (em vez de metade dele).",
        10, 30,
        img=IMG["pericia"],
    ),
    habilidade(
        "Operar Mecanismos",
        "Faen Oeste",
        "Quando você usa um equipamento mecânico, ele não possui chance de mau funcionamento. Adicionalmente, você recebe +1 em rolagens para ativar itens arcanomecânicos.",
        "Você recebe +2 em rolagens para ativar itens arcanomecânicos.",
        10, 30,
        img=IMG["pericia"],
    ),
    *[
        habilidade(
            f"Pacto ({nome})",
            "Bruxo",
            _PACTO_BASE + f"\n\nPatronos — {patronos}\n\nBenefícios — {beneficios}",
            _PACTO_AVANCADO,
            20, 40, prereq="Mente 4+",
            activation="Ritual após descanso",
            mode="passive",
            actions=_ritual_do_pacto(nome),
            img=IMG["magia"],
        )
        for nome, patronos, beneficios in PACTOS
    ],
    *[
        habilidade(
            f"Palavra Arcana ({palavra})",
            "Alto elfo, elfo cinzento, elfo das profundezas, gnomo da floresta, gnomo das profundezas, celestial, draconiano, entrópico, infernal, bardo, druida, mago, monge, paladino e clérigo.",
            f"Você domina a palavra arcana {palavra}. Você é capaz de conjurar suas magias de círculo menor e pode criar novas magias compostas por ela.",
            f"Você recebe um bônus de +1 nas rolagens de Conjuração quando conjura magias compostas pela palavra arcana {palavra}. Você pode criar magias com metamagias avançadas e itens mágicos com propriedades da palavra arcana em questão.",
            10, 30,
            effects=[effect("bonus", f"conjuracao:{palavra}", 1, level="A",
                            label=f"+1 Conjuração com magias de {palavra}")],
            img=IMG["magia"],
        )
        for palavra in PALAVRAS_ARCANAS
    ],
    habilidade(
        "Pele de Escamas",
        "Draconiano",
        "Sua pele possui grossas escamas. Você recebe Proteção igual a metade do seu nível, contra corte, perfuração e concussão.",
        "Você pode gastar 1 ponto heróico para aumentar essa proteção em 1 ponto até o fim da cena, mas fica lento até o final do efeito.",
        20, 40,
        effects=[
            effect("rd", "all", 1, level="B", label="Pele de Escamas: RD corte (metade do Nível — ajuste)", damage_type="corte"),
            effect("rd", "all", 1, level="B", label="Pele de Escamas: RD perfuração (metade do Nível — ajuste)", damage_type="perfuracao"),
            effect("rd", "all", 1, level="B", label="Pele de Escamas: RD concussão (metade do Nível — ajuste)", damage_type="concussao"),
        ],
        img=IMG["corpo"],
    ),
    habilidade(
        "Predador Astuto",
        "Patrulheiro",
        "Escolha um inimigo que você possa ver durante seu turno de combate. Até o fim da cena, todos os ataques com arma que você fizer contra esse inimigo recebem os dados de melhoria que você tiver no atributo Percepção.",
        "Os ataques com arma que você fizer contra esse inimigo também recebem os dados de melhoria do atributo Mente.",
        20, 40, prereq="Percepção 4+",
        img=IMG["combate"],
    ),
    habilidade(
        "Preparação Arcana",
        "Mago",
        "Quando você realiza um descanso, você pode escolher uma quantidade de magias igual ao dobro do seu nível para serem suas magias preparadas. Quando você conjura uma magia preparada, você recebe 1D na rolagem de Conjuração para conjurá-la. Quando você realiza um descanso, pode redefinir sua lista de magias preparadas.",
        "Magias preparadas de Círculo Intermediário ou Maior custam 1 ponto a menos de magia para serem conjuradas.",
        20, 40,
        img=IMG["magia"],
    ),
    habilidade(
        "Precisão Arcana",
        "Sael",
        "Uma vez por rodada, você pode re-rolar um dado com resultado 1 em uma rolagem de Conjuração.",
        "Uma vez por rodada, você pode re-rolar até dois dados com resultado 2 ou menor em uma rolagem de Conjuração.",
        10, 30,
        effects=[effect("reroll1", "conjuracao", 1, level="B", label="Precisão Arcana: re-rola 1 dado (1) em Conjuração")],
        img=IMG["magia"],
    ),
    habilidade(
        "Prece de Repouso",
        "Clérigo, paladino",
        "Você realiza uma prece à sua divindade antes de realizar um descanso. Após feita a prece, você e seus aliados que aceitarem ouvir sua prece recuperam 1 ponto de vida adicional quando descansam.",
        "Você e seus aliados que aceitarem ouvir sua prece recuperam 3 pontos de vida adicionais (em vez de 1).",
        10, 30,
        img=IMG["social"],
    ),
    *[_presa_de_caca(sub, tipo, racas) for sub, tipo, racas in TIPOS_CRIATURA],
    habilidade(
        "Presas",
        "Draconiano",
        "Você desenvolveu presas que podem ser usadas como arma. Suas presas são consideradas uma arma natural, cujo ataque usa a Força e causam dano de Perfuração +Nível.",
        "Você pode gastar 1 ponto heróico quando causar dano a um alvo com suas presas para agarrar o alvo (Força anula). Enquanto o alvo estiver agarrado, ele sofre 1 ponto de dano final no começo do seu turno.",
        20, 40,
        activation="Ação (ataque)",
        actions=[action("Ataque de Presas (dano = Perfuração +Nível; ajuste o valor)",
                        roll_attr="forca", damage="1", damage_type="perfuracao",
                        defense_attr="esquiva", defense_attr2="bloqueio")],
        img=IMG["combate"],
    ),
    habilidade(
        "Presença Aterradora",
        "Draconiano, bárbaro, paladino, clérigo (Gobel, Umberham)",
        "Você pode gastar 1 ponto heróico para liberar uma aura com um alcance de 2m x Nível que dura até o fim da cena. Inimigos que entrarem ou iniciarem seus turnos na aura devem ser bem sucedidos em uma rolagem de Mente oposta a Mente ou ficarão abalados até o fim da cena (Mente anula).",
        "O alcance da aura é de 4m x seu nível.",
        20, 40,
        activation="Livre",
        actions=[
            action("Presença Aterradora (B — aura 2m x Nível, Mente vs Mente)",
                   roll_attr="mente", target_mode="aura", area_filter="enemies",
                   area="2*@nivel", defense_attr="mente", cost_heroic=1,
                   persist_area=True, persist_rounds=0, persist_trigger="both",
                   applies_effects=[applies("Abalado (Mente anula)", fx_type="condition",
                                            fx_target="abalado", duration_mode="scene",
                                            resist=True, resist_attr="mente")]),
            action("Presença Aterradora (A — aura 4m x Nível)", level="A",
                   roll_attr="mente", target_mode="aura", area_filter="enemies",
                   area="4*@nivel", defense_attr="mente", cost_heroic=1,
                   persist_area=True, persist_rounds=0, persist_trigger="both",
                   applies_effects=[applies("Abalado (Mente anula)", fx_type="condition",
                                            fx_target="abalado", duration_mode="scene",
                                            resist=True, resist_attr="mente")]),
        ],
        img=IMG["social"],
    ),
    habilidade(
        "Presença do Leão",
        "Leão Dourado",
        "Sempre que iniciar um combate, inimigos que possam vê-lo devem realizar uma rolagem de Mente oposta ao seu maior atributo primário. Se falharem, ficarão Pasmos até o fim da cena (Mente anula).",
        "Os inimigos ficam também Abalados. Adicionalmente, você é imune às condições Abalado e Enfeitiçado, e recebe 1D em rolagens de interação social.",
        10, 30,
        img=IMG["social"],
    ),
    habilidade(
        "Proteção dos Espíritos",
        "Terras dos Vales",
        "Após um descanso, você pode realizar um ritual gastando uma cena, para se conectar aos espíritos ancestrais da natureza, para que eles lhe concedam uma proteção. Quando o fizer, você recebe Proteção igual à metade do seu nível contra todo o tipo de dano. Essa Proteção dura até o próximo descanso e cai em 1 ponto cada vez que ela anula qualquer dano sofrido por você.",
        "Você recebe Proteção igual ao seu nível, em vez de metade do nível.",
        10, 30,
        activation="Ritual (uma cena)",
        actions=[
            action("Ritual de Proteção (B — RD metade do Nível, todo dano)",
                   can_roll=False, target_mode="self", include_self=True,
                   applies_effects=[applies("Proteção dos Espíritos (cai 1 ao absorver)",
                                            fx_type="rd", fx_target="all",
                                            fx_value="ceil(@nivel/2)",
                                            duration_mode="scene")]),
            action("Ritual de Proteção (A — RD igual ao Nível)", level="A",
                   can_roll=False, target_mode="self", include_self=True,
                   applies_effects=[applies("Proteção dos Espíritos (cai 1 ao absorver)",
                                            fx_type="rd", fx_target="all",
                                            fx_value="@nivel",
                                            duration_mode="scene")]),
        ],
        img=IMG["magia"],
    ),
    habilidade(
        "Proteger",
        "Guardião e paladino",
        "Durante o seu turno, você pode escolher um aliado adjacente como seu protegido. Você só pode ter um protegido por vez. Você recebe metade do dano bruto sofrido pelo seu protegido enquanto ele estiver adjacente a você. Quando você finaliza seu turno sem estar adjacente ao personagem escolhido, ele deixa de ser seu protegido.",
        "Você sofre todo o dano causado ao seu protegido (em vez de apenas metade). Não há limite para o número de protegidos que você pode manter.",
        20, 40,
        img=IMG["combate"],
    ),
    habilidade(
        "Provocar",
        "Guardião",
        "Você faz uma rolagem de Mente e usa sua ação rápida para gritar algo para seus inimigos que possam ouvir. Eles devem ser bem sucedidos em uma rolagem de Percepção oposta à sua Mente, ou serão compelidos a escolher você como alvo de seus ataques até o fim da cena (Percepção anula).",
        "Você recebe um bônus para essa rolagem de Mente igual a metade do seu nível (arredondado para cima).",
        20, 40,
        activation="Ação rápida",
        actions=[
            action("Provocar (Mente vs Percepção)",
                   roll_attr="mente", target_mode="aura", area_filter="enemies",
                   area=20, defense_attr="percepcao"),
            action("Provocar (A — com +metade do Nível)", level="A",
                   roll_attr="mente", roll_bonus="ceil(@nivel/2)",
                   target_mode="aura", area_filter="enemies", area=20,
                   defense_attr="percepcao"),
        ],
        img=IMG["social"],
    ),
    habilidade(
        "Punição",
        "Celestial e Paladino",
        "Quando você acerta uma criatura com um ataque corpo a corpo, você pode gastar pontos de magia para causar dano final adicional a ela. A cada 2 pontos de magia gastos, você causa 1 ponto de dano final adicional (limite de 6 de dano).",
        "A cada ponto de magia gasto, você causa 1 ponto de dano final adicional (limite de 6 de dano).",
        20, 40,
        activation="Livre (ao acertar um ataque corpo a corpo)",
        actions=[
            # Custo escolhido na ativação (sistema build 30): a caixa pergunta
            # quantos PM gastar e @gasto vira o dano final.
            action("Punição (B — cada 2 PM: +1 de dano final, até 6)",
                   can_roll=False, target_mode="target", damage_type="final",
                   variable_cost={"min": 2, "max": 12, "damageBonus": "floor(@gasto/2)",
                                  "label": "Punição: a cada 2 PM gastos, o alvo sofre 1 ponto de dano final "
                                           "(até 6 de dano — 12 PM)."}),
            action("Punição (A — cada PM: +1 de dano final, até 6)", level="A",
                   can_roll=False, target_mode="target", damage_type="final",
                   variable_cost={"min": 1, "max": 6, "damageBonus": "@gasto",
                                  "label": "Punição (Avançado): cada PM gasto, 1 ponto de dano final no alvo (até 6)."}),
        ],
        img=IMG["combate"],
    ),
    habilidade(
        "Reação Furiosa",
        "Bárbaro",
        "Até o final da cena, você recebe um bônus igual a metade do seu nível nas rolagens de ataque com armas corpo a corpo e armas de arremesso, contra criaturas que causarem dano a você.",
        "Um ataque que receba esse bônus possui margem de crítico 11-12 enquanto você estiver ferido, ou 10-12 caso você esteja com uma quantidade de pontos de vida atual menor ou igual ao seu nível.",
        20, 40, prereq="Força 4+",
        mode="active",
        effects=[
            effect("bonus", "attackMelee", "ceil(@nivel/2)", level="B",
                   label="Reação Furiosa: +metade do Nível vs quem te feriu (ligue quando valer)"),
            effect("crit", "attackMelee", 1, level="A",
                   label="Reação Furiosa (A): crítico 11-12 ferido (10-12 com PV ≤ Nível)"),
            # "10-12 com PV ≤ Nível": mais 1 na margem do crítico, condicional.
            effect("crit", "attackMelee", 1, level="A",
                   label="Reação Furiosa (A): com PV ≤ Nível, crítico 10-12",
                   conditional=circunstancia("resource", "hp", "lte", "@nivel")),
        ],
        img=IMG["combate"],
    ),
    habilidade(
        "Recarga Rápida",
        "Patrulheiro",
        "Você pode recarregar uma arma de Recarga usando uma ação rápida (em vez do seu movimento).",
        "Você pode recarregar uma arma de Recarga usando uma ação livre (em vez do seu movimento).",
        10, 30,
        img=IMG["combate"],
    ),
    habilidade(
        "Recuperar o Fôlego",
        "Meio-orc, orc, guardião e guerreiro",
        "Quando você gastar um ponto heróico para recuperar pontos de vida igual ao seu nível, some 3 pontos a esse valor.",
        "Quando você gastar um ponto heróico para recuperar pontos de vida igual ao seu nível, some 5 pontos a esse valor (em vez de 3). Adicionalmente, você recebe um bônus igual a metade do seu nível em rolagens para resistir e anular condições de Inconsciente e Morrendo.",
        20, 40, prereq="Vigor 4+",
        actions=[
            action("Recuperar o Fôlego (B — PH recupera Nível+3 PV)",
                   can_roll=False, target_mode="self", include_self=True,
                   cost_heroic=1, heal="@nivel+3", heal_resource="hp"),
            action("Recuperar o Fôlego (A — PH recupera Nível+5 PV)", level="A",
                   can_roll=False, target_mode="self", include_self=True,
                   cost_heroic=1, heal="@nivel+5", heal_resource="hp"),
        ],
        img=IMG["corpo"],
    ),
    habilidade(
        "Recursos",
        "Terras Centrais, Faen Leste, astrólogo, bardo, bruxo, clérigo, mago, paladino.",
        "Você pertence à nobreza ou a uma família muito rica. No começo de cada aventura, você pode rolar nas tabelas de tesouros para determinar um item de nível de raridade igual ao seu nível. Você pode escolher ficar com o item ou com um terço de seu valor em ouro.",
        "Você pode rolar em tabelas de nível de raridade igual ao dobro do seu nível. Você pode ficar com o item ou com metade do seu valor em ouro.",
        10, 30,
        img=IMG["social"],
    ),
    habilidade(
        "Reflexos",
        "Pequenino, bárbaro, ladino e monge",
        "Quando você é bem sucedido em uma rolagem de Esquiva, você pode usar sua reação para mover-se metade do seu Deslocamento.",
        "Quando você se desloca usando essa habilidade, você não pode ser alvo de reações de ataque. Quando você falha numa rolagem de Esquiva, você pode gastar 1 ponto heróico para mudar sua rolagem para um 12 natural.",
        20, 40,
        activation="Reação",
        img=IMG["corpo"],
    ),
    habilidade(
        "Saque Rápido",
        "Guerreiro, ladino e patrulheiro",
        "Você troca de arma gastando seu movimento (em vez da sua ação). Você recebe +2 nas rolagens de Iniciativa.",
        "Você troca de arma gastando uma ação rápida em vez de uma ação. Você recebe +4 nas rolagens de Iniciativa (em vez de +2).",
        10, 30,
        effects=[
            effect("bonus", "iniciativa", 2, level="B", label="Saque Rápido B: +2 Iniciativa"),
            effect("bonus", "iniciativa", 2, level="A", label="Saque Rápido A: +2 Iniciativa (total +4)"),
        ],
        img=IMG["combate"],
    ),
    habilidade(
        "Sem Brechas",
        "Bárbaro, ladino e monge",
        "Você pode gastar 1 ponto heróico para anular todos os dados de melhoria de uma rolagem de ataque feita contra você. Você deve declarar o uso dessa habilidade antes que o atacante role os dados.",
        "Você pode adicionar uma quantidade de dados de melhoria igual à quantidade de dados anulados à sua rolagem de defesa contra esse ataque.",
        10, 30,
        img=IMG["combate"],
    ),
    habilidade(
        "Senso Lógico",
        "Rúffio",
        "Você recebe 1D em rolagens de pesquisa, rastreio, procurar objetos, compartimentos, armadilhas escondidas, comida, abrigo e identificar objetos. Adicionalmente, você recebe 1 ponto de Proteção contra dano psíquico e +1 em rolagens de defesa contra reações de ataque.",
        "Você recebe 2D nas rolagens, em vez de 1D, 2 pontos de Proteção contra dano psíquico e +2 em rolagens de defesa contra reações de ataque.",
        10, 30,
        effects=[
            effect("rd", "all", 1, level="B", label="Senso Lógico B: RD 1 psíquico", damage_type="psiquico"),
            effect("rd", "all", 1, level="A", label="Senso Lógico A: +1 RD psíquico (total 2)", damage_type="psiquico"),
        ],
        img=IMG["pericia"],
    ),
    habilidade(
        "Sentido Sísmico",
        "Guardião e guerreiro",
        "Quando você está em contato com o solo, você sabe a localização exata de qualquer criatura tocando o solo em um raio de metros igual ao dobro da sua Percepção.",
        "O raio de alcance dessa habilidade, em metros, é igual ao triplo da Percepção (em vez do dobro). Você sabe também o tipo e o tamanho das criaturas.",
        10, 30,
        img=IMG["pericia"],
    ),
    habilidade(
        "Sobrevivência",
        "Elfo da floresta, gnomo da floresta, humano, meio-orc, bárbaro, bardo, druida, guerreiro, patrulheiro, clérigo (Uru-haau).",
        "Você recebe 1D em rolagens de atividades em lugares selvagens (encontrar comida, encontrar abrigo, rastreio...).",
        "Você recebe 1D para rolagens de ataque contra Feras. Se tiver a habilidade Companheiro Animal, você pode ter uma criatura com o traço Companheiro Animal com Desafio um ponto acima do seu nível.",
        10, 30,
        img=IMG["fera"],
    ),
    *[
        habilidade(
            f"Sopro de Dragão ({elem})",
            "Draconiano",
            f"Você pode gastar pontos de magia para fazer um sopro que cause dano a todas as criaturas numa área de raio igual à quantidade de pontos de magia gastos. Essa área deve estar dentro de um alcance igual ao dobro do seu Vigor em metros. O ataque do sopro é uma rolagem de Vigor. O dano base é igual a metade do seu nível. O tipo de dano é {elem}.",
            f"Criaturas que sofrerem dano do sopro devem ser bem sucedidas em uma rolagem de Vigor oposta a Vigor, ou sofrerão dano contínuo de {elem.lower()} (Vigor anula).",
            20, 40,
            activation="Ação",
            actions=[
                # O raio é o que se gasta: área 0 + @gasto (custo escolhido).
                action(
                    f"Sopro de Dragão — {elem} (raio = PM gastos)",
                    roll_attr="vigor", target_mode="area", area=0, rng="2*@vigor",
                    damage="ceil(@nivel/2)", damage_type=dtipo,
                    defense_attr="esquiva", defense_attr2="bloqueio",
                    variable_cost=_SOPRO_GASTO),
                action(
                    f"Sopro de Dragão (A) — {elem} com dano contínuo (raio = PM gastos)",
                    level="A",
                    roll_attr="vigor", target_mode="area", area=0, rng="2*@vigor",
                    damage="ceil(@nivel/2)", damage_type=dtipo,
                    defense_attr="esquiva", defense_attr2="bloqueio",
                    variable_cost=_SOPRO_GASTO,
                    applies_effects=[applies(f"Dano contínuo de {elem.lower()} (Vigor anula)",
                                             fx_type="condition", fx_target="dano_continuo",
                                             duration_mode="scene", resist=True,
                                             resist_attr="vigor",
                                             tick_amount=1, tick_type=dtipo)]),
            ],
            img=IMG["combate"],
        )
        for elem, dtipo in SOPROS
    ],
    habilidade(
        "Táticas de Grupo",
        "Ceifera",
        "Enquanto você estiver adjacente a um ou mais aliados, você e esses aliados recebem um bônus acumulativo de +1 nas rolagens de defesa. Esses aliados precisam poder vê-lo e ouvi-lo para receber esse bônus.",
        "Enquanto você estiver adjacente a um ou mais aliados, você e esses aliados recebem um bônus acumulativo de +1 nas rolagens de ataque. Esses aliados precisam poder vê-lo e ouvi-lo para receber esse bônus.",
        10, 30,
        img=IMG["combate"],
    ),
    habilidade(
        "Tenacidade Assustadora",
        "Ceifera",
        "Você recebe 1D em intimidação. Adicionalmente, sempre que você sofrer dano, você pode gastar 1 ponto de magia para receber um bônus acumulativo +1 nas rolagens de bloqueio, esquiva, ataques ou conjuração. Você pode usar sua ação para converter esse bônus em sobrevida.",
        "Quando você converte esse bônus em sobrevida, você recebe o dobro do bônus em sobrevida. Você pode converter o bônus em sobrevida usando seu movimento.",
        10, 30,
        activation="Livre (ao sofrer dano)",
        actions=[
            action("Acumular tenacidade (+1 nas rolagens, cena)",
                   can_roll=False, target_mode="self", include_self=True, cost_mp=1,
                   applies_effects=[applies("Tenacidade: +1 acumulativo", fx_type="bonus",
                                            fx_target="all", fx_value=1,
                                            duration_mode="scene")]),
            action("Converter bônus em sobrevida (remova os acúmulos)",
                   can_roll=False, target_mode="self", include_self=True,
                   heal=1, heal_resource="hpTemp", temp_stack=True),
        ],
        img=IMG["corpo"],
    ),
    *[
        habilidade(
            f"Trilhador ({terreno})",
            "Anão das montanhas, elfo da floresta, elfo das profundezas, gnomo da floresta, gnomo das profundezas, druida, patrulheiro.",
            f"Você se movimenta através de terreno difícil sem sofrer penalidades, quando se movimenta no terreno em questão ({terreno.lower()}). Seu Deslocamento aumenta em uma quantidade de metros igual a metade do seu nível, quando se desloca no tipo de terreno escolhido.",
            "Enquanto estiver lutando no tipo de terreno em questão, você pode desengajar de combate corpo a corpo sem sofrer reações de ataque. Seu Deslocamento aumenta em uma quantidade de metros igual ao seu nível, quando se desloca no tipo de terreno escolhido (em vez de metade).",
            10, 30,
            img=IMG["fera"],
        )
        for terreno in TERRENOS_TRILHADOR
    ],
    habilidade(
        "Usar Armaduras Leves",
        "Anão das montanhas, bárbaro, bardo, bruxo, clérigo, druida, guerreiro, ladino, paladino e patrulheiro.",
        "Enquanto você estiver vestindo uma armadura leve, sua penalidade e peso são reduzidos em 1 ponto.",
        "Quando você usa uma armadura leve, sua penalidade e peso são reduzidos em 2 pontos (em vez de 1).",
        10, 30,
        img=IMG["combate"],
    ),
    *[
        habilidade(
            f"Usar Armas ({grupo})",
            "Anão das montanhas, anão das terras baixas, alto elfo, elfo cinzento, elfo solar, elfo da floresta, elfo das profundezas, pequenino, bárbaro, bardo, bruxo, clérigo, druida, guardião, guerreiro, ladino, mago, monge, paladino e patrulheiro.",
            f"Você recebe um bônus acumulativo de +1 nas rolagens de ataque feitas com armas do grupo {grupo}. Você também pode gastar 1 ponto heróico para realizar uma manobra de combate dependendo do sub-grupo desta habilidade.",
            "Seus resultados naturais 11-12 são considerados críticos.",
            10, 30,
            effects=[
                effect("bonus", f"arma:{tag}", 1, level="B",
                       label=f"+1 ataque com armas de {grupo}"),
                effect("crit", f"arma:{tag}", 1, level="A",
                       label=f"Crítico 11-12 com armas de {grupo}"),
            ],
            img=IMG["combate"],
        )
        for grupo, tag in GRUPOS_ARMAS.items()
    ],
    habilidade(
        "Usar Escudos",
        "Bárbaro, guardião, guerreiro e paladino.",
        "Você acerta uma Deflexão em uma rolagem de Bloqueio quando seus dados resultam em números consecutivos também. Adicionalmente, sua deflexão reduz 2 pontos de dano bruto, em vez de 1.",
        "Suas Deflexões reduzem 3 pontos de dano (em vez de 1).",
        10, 30,
        img=IMG["combate"],
    ),
    *[
        habilidade(
            f"Veículos ({tipo})",
            "Gnomo das rochas, bardo, guardião e guerreiro.",
            f"Você recebe 1D para conduzir veículos do tipo {tipo}. Você não sofre penalidades para atacar ou defender enquanto conduz um veículo do tipo em questão.",
            "Você pode gastar 1 ponto heróico para fazer uma manobra arriscada de condução, pilotando o veículo do tipo em questão. Adicionalmente, você recebe 1D em rolagens para atropelar criaturas, usando o veículo em questão.",
            10, 30,
            img=IMG["pericia"],
        )
        for tipo in VEICULOS
    ],
    habilidade(
        "Velocidade de Ataque",
        "Bárbaro, guerreiro, monge e patrulheiro.",
        "Quando você faz ataques múltiplos, a penalidade nos ataques é de -3 em vez de -4.",
        "Quando você faz ataques múltiplos, a penalidade nos ataques é de -2 em vez de -4.",
        20, 40, prereq="Agilidade 4+",
        img=IMG["combate"],
    ),
    habilidade(
        "Vigor de Aço",
        "Anão das terras baixas, anão das montanhas, meio-orc, orc, bárbaro, guardião, monge e paladino.",
        "Você tem 3 pontos de vida adicionais.",
        "Você tem 5 pontos de vida adicionais (em vez de 3).",
        20, 40,
        effects=[
            effect("stat", "hp", 3, level="B", label="Vigor de Aço B: +3 PV"),
            effect("stat", "hp", 2, level="A", label="Vigor de Aço A: +2 PV (total +5)"),
        ],
        img=IMG["corpo"],
    ),
    habilidade(
        "Vontade de Ferro",
        "Elfo solar, anão das terras baixas, bruxo, monge, paladino, clérigo",
        "Você recebe 1D em rolagens para resistir e anular as condições Abalado, Dominado, Enfeitiçado, Atordoado, Pasmo ou Dano Contínuo Psíquico.",
        "Você recebe um bônus igual a metade do seu nível em rolagens para resistir e anular as condições Abalado, Dominado, Enfeitiçado, Atordoado, Pasmo ou Dano Contínuo Psíquico.",
        10, 30,
        img=IMG["corpo"],
    ),
    habilidade(
        "Zona de Ameaça",
        "Guardião",
        "Você pode usar sua reação para realizar um ataque com arma corpo a corpo contra uma criatura adjacente que tente desengajar, conjurar magia ou realizar um ataque que não inclua você como alvo. Sua ação é feita antes da ação da criatura em questão. Se seu ataque causar dano, a ação ou movimento da criatura são cancelados.",
        "Você pode usar essa habilidade como uma ação livre, em vez de uma rápida. Desta forma, não há limite para quantas vezes ela pode ser usada por rodada. Uma criatura que sofra dano de um de seus ataques engatilhados por essa habilidade fica indefesa.",
        20, 40, prereq="Vigor 4+",
        activation="Reação",
        img=IMG["combate"],
    ),
]
