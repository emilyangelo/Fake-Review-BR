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

O **FakeReview BR** é uma aplicação Full Stack com **Machine Learning e Processamento de Linguagem Natural (NLP em pt-BR)** criada para proteger consumidores em compras online. A plataforma audita anúncios de grandes marketplaces brasileiros (**Shopee, Mercado Livre, Amazon e Magazine Luiza**) e detecta:

- **Links de Lojas Falsas (Phishing):** verifica HTTPS, domínios oficiais, clonagem de marca, *typosquatting*, extensões de alto risco (`.xyz`, `.online`, `.top`), excesso de hífens e termos de isca promocional.
- **Comentários de Robôs e Spam (`spam_bot`):** identifica elogios artificiais em massa, textos aleatórios, propaganda e comentários duplicados.
- **Avaliações Vazias (`vazio_nao_testou`):** detecta comentários que dão 5 estrelas apenas pela entrega ou para ganhar moedas, sem testar o produto.
- **Golpe de Anúncio Reciclado (Produto Trocado):** cruza as palavras-chave e categoria do título do anúncio com os termos reais das avaliações para alertar quando o vendedor troca o produto mantendo as estrelas antigas (ex.: anúncio de *Fone Bluetooth* com avaliações de *capinha de celular*).
- **Recálculo Inteligente de Nota:** calcula a **Nota Real Filtrada pela IA**, descontando o impacto de spam, avaliações vazias e indícios de fraude.

---

## Funcionalidades em Destaque

- **Limpador Inteligente de Copy-Paste de Marketplaces:** cole diretamente o bloco de avaliações da Shopee, Mercado Livre, Amazon ou Magalu — respostas do vendedor, contadores de curtidas, tempos de vídeo e textos de interface são removidos automaticamente.
- **Auditoria Profunda das Avaliações:**
  - Extração automática de **Prós** (pontos mais elogiados) e **Contras** (defeitos e ressalvas relatadas);
  - Detecção de **comentários duplicados** e **picos temporais suspeitos** a partir das datas;
  - Indicador de **suficiência amostral** e suporte à **importação de arquivos `.TXT` / `.CSV`** (até 5.000 linhas) para anúncios com milhares de vendas.
- **Demonstração Rápida (1 clique):** 3 cenários prontos (*Anúncio Golpista com Produto Trocado*, *Link Falso / Phishing* e *Anúncio Confiável*).
- **Interface Responsiva com Tema Escuro (padrão) e Tema Claro**, construída em paleta corporativa (azul marinho, azul royal e verde esmeralda).

---

## Stack Tecnológica

| Camada | Tecnologias |
| :--- | :--- |
| **Backend & API** | Python 3, FastAPI, Uvicorn, Pydantic (com CORS habilitado) |
| **Machine Learning & NLP** | Scikit-Learn (`TfidfVectorizer` de palavras + caracteres, `LogisticRegression`, `cosine_similarity`), Pandas, Joblib |
| **Frontend** | HTML5 semântico, CSS3 moderno (variáveis de tema) e Vanilla JavaScript |
| **Hospedagem / Deploy** | **Firebase Hosting** (frontend em `public/`) + **Render** (backend via `render.yaml`) |

---

## Modelo de Machine Learning

O classificador de avaliações é treinado em `train_model.py` utilizando um `Pipeline` do Scikit-Learn:
1. **`FeatureUnion` com dois `TfidfVectorizer`:**
   - **Palavras (`ngram_range=(1, 2)`):** captura expressões frequentes do e-commerce brasileiro.
   - **Caracteres (`char_wb`, `ngram_range=(3, 5)`):** garante robustez contra gírias, erros de digitação e textos aleatórios de bots.
2. **Classificador `LogisticRegression` multiclasse** (`class_weight="balanced"`), persistido em `model_reviews.pkl` via `joblib`.

---

## Estrutura do Projeto

```text
FakeReview/
├── public/                 # Frontend publicado no Firebase Hosting
│   ├── index.html          # Interface principal responsiva
│   ├── style.css           # Design system com tema escuro e claro
│   ├── app.js              # Lógica do frontend, demos e integração com a API
│   └── logo.jpg            # Logo e favicon do FakeReview BR
├── train_model.py          # Geração do dataset pt-BR e treinamento do modelo (.pkl)
├── main.py                 # Servidor FastAPI (/api/health, /api/analyze e static public/)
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

# 4. Treine o modelo de Machine Learning (gera model_reviews.pkl)
python train_model.py

# 5. Inicie o servidor FastAPI
uvicorn main:app --reload
```

Acesse no navegador:
- **Aplicação Web:** `http://127.0.0.1:8000`
- **Documentação Interativa da API (Swagger):** `http://127.0.0.1:8000/docs`

---

## Endpoints da API

- **`GET /api/health`** — Retorna o status da API e confirma se o `model_reviews.pkl` está carregado.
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
- **Backend (Render):** o arquivo `render.yaml` já está configurado para instalar as dependências, treinar `model_reviews.pkl` automaticamente no build e subir o FastAPI. Após o deploy no Render, basta informar a URL gerada em `PROD_API_URL` no arquivo `public/app.js` e republicar o frontend com `firebase deploy --only hosting`.
