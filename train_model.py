"""
FakeReview BR - Script de Treinamento do Modelo de Machine Learning (NLP em pt-BR).

Gera um dataset realista de avaliações de e-commerce brasileiro rotuladas em três classes:
- real: Avaliações genuínas com detalhes reais de uso, prós, contras e percepção de qualidade.
- vazio_nao_testou: Comentários sem avaliação real do produto (ex.: "chegou rápido, ainda não testei").
- spam_bot: Comentários automatizados, spam genérico, repetição de adjetivos ou textos aleatórios.

Treina um pipeline Scikit-Learn (TF-IDF de palavras + caracteres + Regressão Logística)
e persiste o modelo em `model_reviews.pkl` com Joblib.
"""

from pathlib import Path
import joblib
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split
from sklearn.pipeline import FeatureUnion, Pipeline

MODEL_PATH = Path(__file__).resolve().parent / "model_reviews.pkl"


def build_dataset() -> pd.DataFrame:
    """Cria um dataset balanceado e realista de avaliações de e-commerce em pt-BR."""

    real_reviews = [
        "Uso o fone há duas semanas para trabalhar e o cancelamento de ruído realmente abafa o barulho do escritório.",
        "A bateria durou cerca de 28 horas com volume moderado, bem próximo do prometido pelo fabricante.",
        "O acabamento é muito bom pelo preço, mas o cabo USB que acompanha poderia ser um pouco mais longo.",
        "Som limpo, graves equilibrados e conexão bluetooth estável sem quedas mesmo a 8 metros do celular.",
        "As almofadas são confortáveis e não apertam a orelha mesmo depois de três horas de reunião online.",
        "O microfone capta bem a voz em ambiente fechado, porém na rua com vento o áudio fica um pouco abafado.",
        "Comprei o liquidificador e testei fazendo vitamina com gelo, triturou tudo rápido sem cheiro de queimado.",
        "O teclado mecânico tem resposta tátil excelente, só achei os switches um pouco barulhentos à noite.",
        "A capinha de silicone encaixou perfeitamente no meu celular, os botões laterais continuam macios e protege bem a câmera.",
        "Capinha resistente com bordas reforçadas e interior aveludado, não risca a traseira do aparelho.",
        "A tela do monitor tem cores fiéis e bom ângulo de visão, mas o suporte não permite ajuste de altura.",
        "Tênis muito leve para corrida de 5km, o amortecimento absorve bem o impacto e o tamanho veio exato.",
        "A mochila tem zíper reforçado, cabe tranquilamente um notebook de 15 polegadas e não entrou água na chuva fraca.",
        "O carregador turbo carregou meu aparelho de 20% a 100% em menos de uma hora sem esquentar demais.",
        "A cafeteira esquenta rápido e o café sai bem quente, porém a jarra de vidro parece um pouco frágil.",
        "Depois de um mês usando o smartwatch, o monitoramento cardíaco e o GPS durante caminhadas funcionam com boa precisão.",
        "O mouse ergonômico reduziu bastante a dor no pulso, o sensor óptico funciona bem até sem mousepad.",
        "A fritadeira elétrica assou batata congelada em 18 minutos e o cesto antiaderente é muito fácil de lavar.",
        "O tecido da camiseta é 100% algodão, não encolheu na primeira lavagem e a costura está bem feita.",
        "A lâmpada inteligente conectou fácil no Wi-Fi 2.4GHz e responde bem aos comandos de voz da Alexa.",
        "Instalei o SSD no meu notebook antigo e o tempo de inicialização caiu de quase dois minutos para 15 segundos.",
        "O perfume tem boa fixação na pele, durou cerca de 7 horas com projeção suave no começo.",
        "A garrafa térmica manteve a água gelada por quase 12 horas dentro da mochila em um dia quente.",
        "O livro veio com capa dura íntegra, boa diagramação e papel amarelado confortável para leitura longa.",
        "A cadeira de escritório tem ótimo apoio lombar, levei 25 minutos para montar seguindo o manual ilustrado.",
        "Película de vidro transparente, fácil de aplicar sem bolhas e não atrapalhou a sensibilidade do toque.",
        "O roteador melhorou muito o sinal no quarto dos fundos, antes caía toda hora e agora bate 300 mega.",
        "A furadeira tem boa potência para parede de alvenaria, só senti falta de uma maleta mais resistente.",
        "O aspirador vertical tem sucção forte para pelos de cachorro no tapete, mas faz bastante ruído no modo turbo.",
        "Bateria do fone aguenta a semana inteira indo para a academia, o encaixe não cai quando corro na esteira.",
        "O creme hidratante absorve rápido sem deixar a pele oleosa e tem um cheiro bem suave.",
        "A panela de pressão elétrica é silenciosa, cozinhou feijão em 35 minutos e a trava de segurança passa confiança.",
        "Comprei a jaqueta tamanho G, tenho 1,80m e ficou na medida certa nos ombros e nas mangas.",
        "O cabo HDMI 2.1 funcionou em 4K a 120Hz na minha TV sem nenhum chiado ou perda de imagem.",
        "O suporte articulado segurou firme meu monitor de 27 polegadas, a regulagem de inclinação é bem firme.",
        "Gostei bastante da qualidade de imagem da webcam em chamadas de vídeo, mesmo com pouca luz no quarto.",
        "A balança digital mede sempre o mesmo peso nas repetições e o visor iluminado facilita enxergar de manhã.",
        "O controle bluetooth pareou direto no PC e no Android, os analógicos têm boa precisão sem folga.",
        "A sandália é macia e confortável para andar o dia todo, mas recomendo pedir um número maior.",
        "Usei o ferro a vapor em camisas sociais de linho e desamassou na primeira passada sem pingar água.",
        "O filtro de linha tem fusível de proteção, tomada bem firme e o cabo grosso passa bastante segurança.",
        "Testei a caixa de som na churrasqueira ao ar livre, o volume é alto e não distorce no máximo.",
        "A câmera de segurança envia notificação rápido no celular e a visão noturna infravermelho é bem nítida.",
        "O travesseiro viscoelástico volta ao formato original rápido e ajudou muito na minha dor cervical.",
        "A capa transparente para celular não amarelou depois de dois meses e protege bem as quinas em quedas.",
        "Comprei para trabalhar em home office, a mesa tem tampo firme e não balança quando digito rápido.",
        "O secador de cabelo esquenta rápido, tem jato frio eficiente e o bico direcionador encaixa firme.",
        "A memória RAM foi reconhecida imediatamente na placa-mãe na frequência correta de 3200MHz.",
        "Produto condiz com o anúncio, testei todas as funções por três dias e o desempenho superou minhas expectativas.",
        "O ventilador é potente na velocidade três e bem silencioso na velocidade um para dormir à noite.",
        "A escova elétrica gira com boa força e a bateria dura quase dez dias usando duas vezes por dia.",
        "O fone bluetooth isola bem o som externo no ônibus e o estojo de carregamento é compacto no bolso.",
        "Capinha muito bonita, o silicone macio dá boa pegada e não escorrega fácil da mão.",
        "A tinta cobriu a parede com apenas duas demãos e quase não deixou cheiro forte no apartamento.",
        "Testei o powerbank em uma viagem, deu duas cargas completas no meu smartphone sem perder eficiência.",
        "Eu estou encantada, superou muito minhas expectativas, o fone é confortável, som limpo, alto e não sai da orelha.",
        "Chegou certinho, bem rápido também. Ele pega normal, só que um lado é mais alto que o outro. Pelo valor, valeu a pena!",
        "Muito bom pra quem gosta de fazer exercícios, principalmente corrida. O volume não é muito alto, mas é bom.",
        "O som é muito bom e estou satisfeita, chegou bem antes da data prevista, parabéns ao vendedor.",
        "Bom o produto e preço acessível, funciona direitinho e comprarei mais vezes.",
        "Conforto excelente e volume ótimo, perfeito pra minha audição, lindo amei muito!",
        "Achei o material um pouco simples, mas pelo valor pago cumpre bem o que promete no dia a dia.",
        "A entrega atrasou dois dias, porém o aparelho veio bem protegido e funcionou perfeitamente quando liguei.",
        "Tô apaixonada demais, uma das melhores compras que fiz aqui na loja, muito confortável mesmo.",
        "Qualidade honesta pelo preço, usei na academia durante a semana e não desconectou nenhuma vez.",
        "O volume é satisfatório e o encaixe fica firme na caminhada, não machuca depois de uma hora usando.",
        "Veio na cor certa, testei no celular Android e pareou de primeira sem precisar configurar nada.",
        "Não é igual a um modelo caro de marca famosa, mas entrega um áudio bem limpo para ouvir música no trabalho.",
        "Gostei bastante, só achei a caixinha de carregar meio leve demais, mas os fones funcionam super bem.",
        "Pelo custo benefício compensa muito, chegou funcionando perfeitamente e a bateria aguentou o dia todo.",
    ]

    empty_not_tested_reviews = [
        "Chegou muito rápido e bem embalado, mas ainda não testei.",
        "Recebi hoje dentro do prazo, parece bom, quando testar volto para avaliar.",
        "Entrega super rápida, veio tudo certinho, ainda não abri a caixa para ver.",
        "Veio bem embalado e sem amassados, ainda não usei mas acredito que funcione bem.",
        "Comprei de presente para o meu filho, ainda não abrimos então não sei se funciona.",
        "Chegou antes do prazo previsto, ainda não testei, estou avaliando para ganhar moedas.",
        "Dou 5 estrelas pela rapidez na entrega, depois que testar edito o comentário.",
        "Recebi agora pouco, parece ser de boa qualidade pela foto, mas ainda não liguei.",
        "O entregador foi muito educado e o pacote chegou intacto, só falta testar o produto.",
        "Ainda não testei mas chegou direitinho e parece igual ao anúncio.",
        "Avaliando só para pontuar moedas na loja, chegou hoje e não tive tempo de abrir.",
        "Chegou certinho na minha casa, vou testar no final de semana e depois conto o que achei.",
        "Veio super rápido, a caixa está perfeita, espero que seja bom quando eu usar.",
        "Não testei ainda, mas o vendedor enviou no mesmo dia e chegou bem embalado.",
        "Recebi o pacote hoje, ainda está lacrado, dei cinco estrelas pela agilidade do envio.",
        "Parece ótimo visualmente, porém ainda não instalei para saber se presta.",
        "Chegou tudo certo, bem protegido com plástico bolha, mas ainda não experimentei.",
        "Comprei para minha esposa, ela ainda não usou, mas chegou bem antes da data.",
        "Sem tempo de testar agora, mas a transportadora entregou muito rápido, nota 10.",
        "Chegou dentro do prazo, não testei ainda, se der problema eu volto aqui e mudo a nota.",
        "Embalagem impecável e envio relâmpago, ainda não conferi o funcionamento.",
        "Ainda não coloquei para funcionar, mas aparentemente veio tudo completo na caixa.",
        "Chegou bem embalado, ainda não testei, dei 5 estrelas pelas moedas.",
        "Só vim avaliar para pegar os pontos, recebi hoje e ainda não tirei do plástico.",
        "Envio muito rápido, chegou em dois dias, ainda não tive oportunidade de testar.",
        "Produto chegou intacto, visualmente bonito, falta só testar para ver se dura.",
        "Não abri ainda porque estou viajando, minha mãe recebeu e disse que veio bem embalado.",
        "Tudo certo com a entrega, chegou rapidinho, ainda não sei dizer se a qualidade é boa.",
        "Parece muito bom, chegou antes do prazo, quando eu usar eu atualizo a avaliação.",
        "Recebido com sucesso, ainda não testado, vendedor atencioso no envio.",
        "Veio igualzinho na foto, ainda não testei porque precisa carregar primeiro.",
        "Entregue antes do previsto, pacote intacto, ainda vou testar para ver se funciona direito.",
        "Dei cinco estrelas pelo atendimento e entrega rápida, ainda não utilizei o item.",
        "Chegou bem rápido, não testei ainda mas parece resistente.",
        "Acabei de receber, nem abri a embalagem direito ainda, mas o frete foi excelente.",
        "Ainda não usei, comprei para deixar de reserva, chegou tudo certinho.",
        "Chegou hoje, vou testar amanhã e depois venho falar se gostei de verdade.",
        "Muito rápido o envio, parabéns aos correios, ainda falta testar o produto.",
        "Não testei ainda, mas pelo preço e pela rapidez da entrega já vale 5 estrelas.",
        "Recebi tudo direitinho, falta apenas testar para ver se realmente cumpre o que promete.",
        "Chegou direitinho, bem embalado, ainda não testei nada.",
        "Veio antes da data marcada, parece bom mas só vou saber mesmo depois de usar.",
        "Avaliação para ganhar moedinhas, chegou hoje cedo e ainda não testei.",
        "Pacote lacrado e entrega veloz, ainda não liguei na tomada para testar.",
        "Não sei se é bom porque ainda não testei, mas chegou super rápido.",
        "Comprei para dar de presente no aniversário semana que vem, não abri ainda.",
        "Tudo certo na entrega, chegou rápido demais, espero que funcione direitinho.",
        "Ainda não instalei o produto, mas veio bem protegido e o vendedor postou rápido.",
        "Chegou muito bem embalado, ainda não consegui testar por falta de tempo.",
        "Recebi hoje e parece ótimo, só falta mesmo testar na prática.",
        "Entrega nota mil, produto ainda fechado na embalagem esperando eu testar.",
        "Veio rápido e certo, ainda não testei mas acredito que vai servir bem.",
        "Chegou antes do prazo, não testei ainda, vou avaliar logo pra não esquecer.",
        "Ainda não abri o pacote, mas o rastreio foi super rápido e chegou intacto.",
        "Entregue certinho, sem avarias na caixa, depois de usar volto para contar.",
    ]

    spam_bot_reviews = [
        "Produto top ótimo excelente maravilhoso recomendo demais compre já!!!",
        "Excelente ótimo perfeito maravilhoso top demais nota 1000 recomendo muito!!!",
        "aksjdhaksjdh muito bom ótimo perfeito 10/10",
        "asdfghjkl qwerty zxcvbnm otimo produto recomendo",
        "Bom bom bom bom bom bom bom bom bom bom muito bom",
        "Ótimo excelente fantástico incrível sensacional perfeito melhor loja do mundo!!!",
        "COMPREM SEM MEDO MELHOR PRODUTO DA VIDA SUPER TOP MEGA PROMOÇÃO 10/10!!!",
        "kkkkkkkkkk muito bom top top top top top show de bola",
        "Ganhe dinheiro extra trabalhando em casa me chame no zap 11999998888",
        "Visite nossa loja oficial com 90% de desconto no link promo-barato.xyz",
        "aaaaaaaaaaaaaaaaaaaa ótimo produto muito bom mesmo recomendo",
        "1234567890 excelente compra super recomendo nota dez dez dez",
        "Receita de bolo de cenoura: 3 cenouras, 4 ovos, 2 xícaras de açúcar e farinha de trigo.",
        "Parabéns vendedor nota 10000000 melhor compra da minha vida incrível surreal top!!!",
        "Top top top top top excelente excelente ótimo ótimo perfeito perfeito",
        "Super mega hiper blaster bom recomendo a todos os compradores do Brasil!!!",
        "zxczxczxc qweqweqwe muito bom chegou show show show",
        "Otimo otimo otimo otimo otimo recomendo recomendo recomendo",
        "Melhor loja da internet preço baixo entrega jato qualidade absurda compre agora!!!",
        "😍😍😍👍👍👍🔥🔥🔥👏👏👏 top demais sensacional perfeito",
        "Curte meu comentário para me ajudar a ganhar moedas por favor obrigado ótimo produto",
        "djsalkdjalskdjalskdj produto maravilhoso cinco estrelas cinco estrelas",
        "Promoção imperdível clique no meu perfil para cupons grátis de 500 reais",
        "Excelente qualidade excelente entrega excelente vendedor excelente tudo excelente",
        "Muito bom excelente maravilhoso extraordinário espetacular formidável recomendo 1000%",
        "kkkkk asdfg lkjh mnbvc produto show nota mil",
        "Batatinha quando nasce espalha a rama pelo chão só escrevendo para dar caracteres.",
        "SHOW SHOW SHOW TOP TOP TOP MARAVILHOSO INCRÍVEL PERFEITO!!!",
        "Chama no WhatsApp para revenda atacado direto da fábrica preço imbatível",
        "Produto 100% original garantido loja confiável pode comprar de olhos fechados já!!!",
        "hahahaha jajajaja kkkkkk top top ótimo excelente bom demais",
        "Comprei 10 unidades e vou comprar mais 50 melhor oferta da galáxia!!!",
        "qwertyuiop asdfghjkl ótimo maravilhoso super recomendo nota 10",
        "Perfeito perfeito perfeito sem palavras incrível maravilhoso extraordinário!!!",
        "Só enchendo linguiça aqui para completar os 50 caracteres e pegar cashback ótimo bom.",
        "Mega oferta imperdível aproveite enquanto dura produto fantástico maravilhoso!!!",
        "ppppppppppp qqqqqqqqqq ótimo vendedor super top recomendo muito",
        "Nota 10 nota 100 nota 1000 nota 10000000 excelente perfeito maravilhoso",
        "Atirei o pau no gato mas o gato não morreu só para ganhar pontos aqui.",
        "SENSACIONAL ESPETACULAR FANTÁSTICO MARAVILHOSO COMPREM AGORA MESMO!!!",
        "bom ótimo excelente perfeito incrível maravilhoso sensacional top show",
        "zzzzzzzzz xxxxxxxxx produto excelente recomendo a todos",
        "Loja nota mil milhões super confiável entrega relâmpago produto divino maravilhoso!!!",
        "Segue meu perfil que eu sigo de volta ótimo produto recomendo demais",
        "asdfasdfasdf top demais excelente compra super satisfeito 10000/10",
        "Melhor produto do universo inteiro não existe nada igual compre logo!!!",
        "👏👏👏🔥🔥🔥💯💯💯 excelente ótimo maravilhoso recomendo",
        "lorem ipsum dolor sit amet produto ótimo excelente maravilhoso",
        "Muito muito muito muito muito muito muito muito bom excelente",
        "Oferta relâmpago exclusiva melhor vendedor do planeta terra compre sem pensar!!!",
        "lkjhgfdsa poiuytrewq excelente perfeito top demais",
        "Incrível surreal absurdo de bom qualidade divina melhor compra do século!!!",
        "Curtam meu comentário gente preciso de moedas produto top ótimo bom",
        "kkkkkkk top top show show maravilha maravilha excelente excelente",
        "Amei amei amei amei amei amei amei perfeito perfeito perfeito!!!",
    ]

    data = (
        [{"text": text, "label": "real"} for text in real_reviews]
        + [{"text": text, "label": "vazio_nao_testou"} for text in empty_not_tested_reviews]
        + [{"text": text, "label": "spam_bot"} for text in spam_bot_reviews]
    )

    df = pd.DataFrame(data)
    return df.sample(frac=1.0, random_state=42).reset_index(drop=True)


def build_pipeline() -> Pipeline:
    """Constrói o pipeline de NLP combinando n-gramas de palavras e de caracteres."""

    features = FeatureUnion(
        transformer_list=[
            (
                "word_tfidf",
                TfidfVectorizer(
                    ngram_range=(1, 2),
                    strip_accents="unicode",
                    lowercase=True,
                    sublinear_tf=True,
                    min_df=1,
                    max_features=6000,
                ),
            ),
            (
                "char_tfidf",
                TfidfVectorizer(
                    analyzer="char_wb",
                    ngram_range=(3, 5),
                    strip_accents="unicode",
                    lowercase=True,
                    sublinear_tf=True,
                    min_df=2,
                    max_features=8000,
                ),
            ),
        ]
    )

    classifier = LogisticRegression(
        max_iter=1500,
        C=3.0,
        class_weight="balanced",
        random_state=42,
    )

    return Pipeline(
        steps=[
            ("features", features),
            ("classifier", classifier),
        ]
    )


def train_and_save() -> None:
    """Executa o treinamento, validação e persistência do modelo em disco."""
    print("=== FakeReview BR | Treinamento do Modelo de NLP ===")

    df = build_dataset()
    print(f"\nTotal de amostras geradas: {len(df)}")
    print("Distribuição por classe:")
    for label, count in df["label"].value_counts().items():
        print(f"  - {label}: {count}")

    X = df["text"]
    y = df["label"]

    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=0.2,
        stratify=y,
        random_state=42,
    )

    eval_pipeline = build_pipeline()
    eval_pipeline.fit(X_train, y_train)
    y_pred = eval_pipeline.predict(X_test)

    acc = accuracy_score(y_test, y_pred)
    print(f"\nAcurácia no conjunto de validação (20%): {acc * 100:.2f}%")
    print("\nRelatório de Classificação:")
    print(classification_report(y_test, y_pred, digits=3))

    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    cv_scores = cross_val_score(build_pipeline(), X, y, cv=cv, scoring="accuracy")
    print(
        f"Validação Cruzada (5-fold): {cv_scores.mean() * 100:.2f}% "
        f"(+/- {cv_scores.std() * 100:.2f}%)"
    )

    # Treina o modelo final com 100% dos dados para máxima capacidade de generalização
    final_pipeline = build_pipeline()
    final_pipeline.fit(X, y)

    joblib.dump(final_pipeline, MODEL_PATH)
    print(f"\nModelo salvo com sucesso em: {MODEL_PATH}")


if __name__ == "__main__":
    train_and_save()
