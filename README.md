<p align="center">
  <img src="public/logo.jpg" alt="Logo FakeReview BR" width="110" />
</p>

<h1 align="center">FakeReview BR</h1>

<p align="center">
  <strong>Sistema Web Inteligente de Segurança e Auditoria de Avaliações para E-commerce Brasileiro</strong>
</p>

<p align="center">
  🌐 <strong>Acesse o site online:</strong> <a href="https://fakereview-br.web.app" target="_blank">https://fakereview-br.web.app</a>
</p>

---

## Sobre o Projeto

O **FakeReview BR** é uma aplicação Full Stack baseada em **Aprendizado Supervisionado (Classificação)** e **Processamento de Linguagem Natural (NLP em pt-BR)** criada para proteger consumidores em compras online. A plataforma audita anúncios dos principais marketplaces brasileiros (**Shopee, Mercado Livre, Amazon e Magazine Luiza**) e detecta:

- **Links de Lojas Falsas (Phishing):** verifica HTTPS, domínios oficiais, clonagem de marca, *typosquatting*, extensões de alto risco (`.xyz`, `.online`, `.top`), excesso de hífens e termos de isca promocional.
- **Comentários de Robôs e Spam (`spam_bot`):** identifica elogios artificiais em massa, textos aleatórios, propaganda e comentários duplicados.
- **Avaliações Vazias (`vazio_nao_testou`):** detecta comentários que dão 5 estrelas apenas pela entrega ou para ganhar moedas, sem testar o produto.
- **Avaliações Legítimas (`legitimo`):** reconhece relatos genuínos com experiência real de uso, prós, contras e percepção de qualidade.
- **Golpe de Anúncio Reciclado (Produto Trocado):** cruza as palavras-chave e a categoria do título do anúncio com os termos reais das avaliações para alertar quando o vendedor troca o produto mantendo as estrelas antigas (ex.: anúncio de *Fone Bluetooth* com avaliações de *capinha de celular*).
- **Recálculo Inteligente de Nota:** calcula a **Nota Real Filtrada pela IA**, descontando o impacto de spam, avaliações vazias e indícios de fraude.

---

## Funcionalidades em Destaque

- **Modo Local Inteligente (Fallback no Navegador):** caso o backend no Render não esteja configurado ou esteja em hibernação (*cold start*), o frontend executa automaticamente toda a auditoria diretamente no navegador (phishing/URL, filtro de spam/robôs, avaliações sem teste, anúncio reciclado e recálculo de nota), exibindo o selo discreto **"Modo Local (Offline)"** sem falhas de JSON.
- **Conexão Dinâmica com a API do Render:** clique no botão de status no topo da interface para informar a URL do backend, salvá-la no `localStorage` e testar `/api/health` em tempo real.
- **Limpador Inteligente de Copy-Paste de Marketplaces:** cole diretamente o bloco de avaliações da Shopee, Mercado Livre, Amazon ou Magalu — respostas do vendedor, contadores de curtidas, tempos de vídeo e textos de interface são removidos automaticamente.
- **Auditoria Profunda das Avaliações:**
  - Extração automática de **Prós** (pontos mais elogiados) e **Contras** (defeitos e ressalvas relatadas);
  - Detecção de **comentários duplicados** e **picos temporais suspeitos** a partir das datas;
  - Indicador de **suficiência amostral** e suporte à **importação de arquivos `.TXT` / `.CSV`** (até 5.000 linhas) para anúncios com milhares de vendas.
- **Demonstração Rápida (1 clique):** 3 cenários prontos (*Anúncio Golpista com Produto Trocado*, *Link Falso / Phishing* e *Anúncio Confiável*).
- **Interface Corporativa Sóbria (Tema Escuro Grafite e Tema Claro):** design system profissional com fundo grafite/ardósia neutro (`#0f1115` / `#181b20`), botões sólidos em azul corporativo (`#1d4ed8`), banner discreto em azul-marinho e azul-petróleo (`#0f172a` → `#132a3a`), badges foscos de baixo contraste e alternância fluida para Modo Claro.

---

## Aprendizado Supervisionado (Classificação)

O módulo de Machine Learning em `train_model.py` foi estruturado explicitamente para **Aprendizado Supervisionado (Classificação Multiclasse)**:

1. **Features (`X`):** textos das avaliações em português convertidos em vetores numéricos com um `FeatureUnion` de dois `TfidfVectorizer`:
   - **N-gramas de palavras (`ngram_range=(1, 2)`):** captura expressões típicas do e-commerce brasileiro.
   - **N-gramas de caracteres (`char_wb`, `ngram_range=(3, 5)`):** garante robustez contra gírias, erros de digitação e sequências aleatórias de bots.
2. **Rótulos (`Y`):** três classes supervisionadas (`legitimo`, `vazio_nao_testou`, `spam_bot`).
3. **Separação Treino / Teste:** divisão estratificada em **Conjunto de Treino (80%)** e **Conjunto de Teste (20%)** usando `train_test_split`, além de **Validação Cruzada Estratificada (5-fold)**.
4. **Comparação e Alternância de Algoritmos:** suporte nativo para comparar ou alternar entre **Regressão Logística** (`LogisticRegression`) e **Árvore de Decisão** (`DecisionTreeClassifier` do `sklearn.tree`):
   ```bash
   # Compara Regressão Logística vs. Árvore de Decisão no conjunto de teste e salva o melhor
   python train_model.py

   # Ou force um algoritmo específico:
   python train_model.py --algorithm logistic_regression
   python train_model.py --algorithm decision_tree
   ```
5. **Resultados Experimentais (Dataset de 180 avaliações rotuladas — 144 treino / 36 teste):**

| Algoritmo | Classe Scikit-Learn | Acurácia (Teste 20%) | Validação Cruzada (5-fold) |
| :--- | :--- | :---: | :---: |
| **Regressão Logística** *(selecionado)* | `LogisticRegression` | **91,67%** | **93,33%** (± 5,15%) |
| **Árvore de Decisão** | `DecisionTreeClassifier` | 86,11% | 81,67% (± 9,40%) |

6. **Persistência e Metadados:** o modelo final é salvo em `model_reviews.pkl` (`joblib`) e as métricas (algoritmo escolhido, acurácia no conjunto de teste, validação cruzada, tamanho do dataset e comparativo) são gravadas em `model_metadata.json` e expostas pela API (`/api/health` e `/api/model-info`) para o badge informativo no frontend.

---

## Stack Tecnológica

| Camada | Tecnologias |
| :--- | :--- |
| **Backend & API** | Python 3, FastAPI, Uvicorn, Pydantic (com CORS habilitado) |
| **Machine Learning & NLP** | Scikit-Learn (`TfidfVectorizer`, `LogisticRegression`, `DecisionTreeClassifier`, `train_test_split`, `cosine_similarity`), Pandas, Joblib |
| **Frontend** | HTML5 semântico, CSS3 moderno (variáveis de tema) e Vanilla JavaScript (com Modo Local Offline no navegador) |
| **Hospedagem / Deploy** | **Firebase Hosting** (frontend em `public/`) + **Render** (backend via `render.yaml`) |

---

## Estrutura do Projeto

```text
FakeReview/
├── public/                 # Frontend publicado no Firebase Hosting
│   ├── index.html          # Interface principal responsiva e modal da API
│   ├── style.css           # Design system corporativo sóbrio (grafite, ardósia e azul)
│   ├── app.js              # Integração com a API, proteção JSON e Modo Local Offline
│   └── logo.jpg            # Logo e favicon do FakeReview BR
├── train_model.py          # Treinamento supervisionado (X, Y, treino/teste, LR vs Árvore)
├── model_metadata.json     # Metadados e métricas de acurácia gerados no treinamento
├── main.py                 # Servidor FastAPI (/api/health, /api/model-info, /api/analyze)
├── requirements.txt        # Dependências Python
├── firebase.json           # Configuração de deploy do Firebase Hosting
├── .firebaserc             # Vinculação do projeto Firebase
├── render.yaml             # Blueprint para deploy gratuito do backend no Render
├── .gitignore              # Arquivos ignorados no versionamento Git
└── README.md               # Documentação do projeto
```

---

## Como Executar Localmente

### Pré-requisitos
- Python 3.10 ou superior

### Passo a passo

```bash
# 1. Clone o repositório
git clone https://github.com/emilyangelo/fakereview-br.git
cd fakereview-br

# 2. Crie e ative o ambiente virtual
python3 -m venv .venv
source .venv/bin/activate        # Linux / macOS
# .venv\Scripts\activate         # Windows

# 3. Instale as dependências
pip install -r requirements.txt

# 4. Treine e compare os modelos supervisionados (gera model_reviews.pkl e model_metadata.json)
python train_model.py

# 5. Inicie o servidor FastAPI
uvicorn main:app --reload
```

Acesse no navegador:
- **Aplicação Web:** `http://127.0.0.1:8000`
- **Documentação Interativa da API (Swagger):** `http://127.0.0.1:8000/docs`

---

## Endpoints da API

- **`GET /api/health`** — Retorna o status da API, confirma se o `model_reviews.pkl` está carregado e inclui os metadados do modelo supervisionado (`model_info`).
- **`GET /api/model-info`** — Retorna os metadados detalhados de Machine Learning (paradigma, algoritmo selecionado, acurácia no conjunto de teste, validação cruzada, tamanho do dataset e comparação entre algoritmos).
- **`POST /api/analyze`** — Executa a auditoria completa de um anúncio.

Exemplo de requisição JSON para `POST /api/analyze`:

```json
{
  "url": "https://shopee.com.br/Fone-Bluetooth-JBL-Original-i.123456.789012",
  "product_title": "Fone Bluetooth JBL Tune 520BT Original",
  "store_rating": 4.9,
  "total_store_reviews": 1200,
  "reviews": [
    "A capinha de silicone encaixou perfeitamente no meu celular e protege bem a câmera.",
    "Chegou bem embalado, ainda não testei, dei 5 estrelas pelas moedas.",
    "Produto top ótimo excelente maravilhoso recomendo demais compre já!!!"
  ]
}
```

---

## Deploy em Produção

- **Frontend (Firebase Hosting):** publicado em **[https://fakereview-br.web.app](https://fakereview-br.web.app)**
  ```bash
  firebase deploy --only hosting
  ```
- **Backend (Render):** o arquivo `render.yaml` já está configurado para instalar as dependências, treinar `model_reviews.pkl` e `model_metadata.json` automaticamente no build e subir o FastAPI. Após o deploy no Render, basta informar a URL gerada em `PROD_API_URL` no arquivo `public/app.js` (ou conectar diretamente pelo botão **"Conecte a URL da API (Render)"** no topo da interface web).
