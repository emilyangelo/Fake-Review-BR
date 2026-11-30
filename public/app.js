/**
 * FakeReview BR — Lógica do Frontend (Vanilla JS).
 *
 * Para produção no Firebase Hosting + Render:
 * 1. Suba o backend FastAPI no Render (usando o render.yaml na raiz).
 * 2. Cole a URL pública gerada pelo Render abaixo (sem barra "/" no final)
 *    OU configure diretamente pela interface clicando no botão de status da API no topo
 *    (a URL é salva no localStorage e testada via /api/health).
 *    Exemplo: const PROD_API_URL = "https://fakereview-br-api.onrender.com";
 */

const PROD_API_URL = "";
const STORAGE_API_URL_KEY = "fakereview_api_url";

const isLocalHost =
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1";

/** Normaliza uma URL de API removendo espaços e barras finais. */
function normalizeApiUrl(rawUrl) {
  return String(rawUrl || "")
    .trim()
    .replace(/\/+$/, "");
}

/** Retorna a URL salva pelo usuário no localStorage (se existir). */
function getSavedApiUrl() {
  try {
    return normalizeApiUrl(localStorage.getItem(STORAGE_API_URL_KEY) || "");
  } catch {
    return "";
  }
}

/**
 * Resolve a URL base ativa do backend FastAPI.
 * Retorna `null` quando o app está hospedado remotamente (ex.: Firebase Hosting)
 * sem PROD_API_URL nem URL salva no localStorage — acionando o Modo Local (Offline).
 */
function getApiBaseUrl() {
  const savedUrl = getSavedApiUrl();
  if (savedUrl) return savedUrl;

  const prodUrl = normalizeApiUrl(PROD_API_URL);
  if (prodUrl) return prodUrl;

  if (window.location.protocol === "file:") {
    return "http://127.0.0.1:8000";
  }
  if (isLocalHost) {
    return "";
  }
  return null;
}

// Cenários de demonstração rápida (1 clique)
const DEMO_SCENARIOS = {
  recycled: {
    url: "https://shopee.com.br/Fone-Bluetooth-JBL-Tune-520BT-Original-Lacrado-i.48291044.99283112",
    product_title: "Fone Bluetooth JBL Tune 520BT Original",
    store_rating: 4.9,
    reviews: [
      "A capinha de silicone encaixou perfeitamente no meu celular, os botões laterais ficaram bem macios e protege a câmera.",
      "Capinha transparente muito resistente, não amarelou e as bordas reforçadas seguram bem em quedas no celular.",
      "Adorei a capinha aveludada por dentro, protege super bem a traseira do meu iPhone sem riscar.",
      "Chegou bem embalado, ainda não testei, dei 5 estrelas pelas moedas.",
      "Recebi hoje dentro do prazo, ainda não abri o pacote, depois volto para avaliar.",
      "Produto top ótimo excelente maravilhoso recomendo demais compre já!!!",
      "aksjdhaksjdh muito bom ótimo perfeito 10/10 nota mil",
    ],
  },
  phishing: {
    url: "http://mercadolivre-ofertas-promo.xyz/produto/iphone-15-pro-max-256gb-relampago",
    product_title: "iPhone 15 Pro Max 256GB Lacrado Promoção Relâmpago",
    store_rating: 5.0,
    reviews: [
      "COMPREM SEM MEDO MELHOR PRODUTO DA VIDA SUPER TOP MEGA PROMOÇÃO 10/10!!!",
      "Produto 100% original garantido loja confiável pode comprar de olhos fechados já!!!",
      "Excelente ótimo perfeito maravilhoso top demais nota 1000 recomendo muito!!!",
      "Visite nossa loja oficial com 90% de desconto no link promo-barato.xyz",
      "Chegou muito rápido e bem embalado, mas ainda não testei.",
    ],
  },
  trusted: {
    url: "https://www.amazon.com.br/dp/B09XS7JWHH",
    product_title: "Fone de Ouvido Bluetooth Sony WH-1000XM5 com Cancelamento de Ruído",
    store_rating: 4.8,
    reviews: [
      "Uso o fone há três semanas para trabalhar em home office e o cancelamento de ruído realmente abafa o barulho da rua.",
      "A bateria durou quase 29 horas com volume moderado e o carregamento rápido pelo cabo USB-C quebra muito o galho.",
      "As almofadas são extremamente macias e confortáveis, não apertam a orelha mesmo em reuniões longas.",
      "Som limpo, graves equilibrados e conexão bluetooth estável sem falhas alternando entre o notebook e o celular.",
      "O microfone capta bem a voz em chamadas de vídeo; o único ponto negativo é o estojo ocupar um pouco de espaço na mochila.",
    ],
  },
};

// ==========================================================================
// Dicionários e Regras do Motor de Análise Local (Fallback Offline no Navegador)
// ==========================================================================
const LOCAL_OFFICIAL_DOMAINS = [
  "shopee.com.br",
  "mercadolivre.com.br",
  "amazon.com.br",
  "magazineluiza.com.br",
  "magalu.com.br",
];

const LOCAL_BRAND_KEYWORDS = [
  "shopee",
  "mercadolivre",
  "mercado",
  "meli",
  "amazon",
  "magazineluiza",
  "magalu",
  "americanas",
  "casasbahia",
  "kabum",
];

const LOCAL_SUSPICIOUS_TLDS = [
  ".xyz",
  ".online",
  ".top",
  ".site",
  ".shop",
  ".store",
  ".club",
  ".vip",
  ".click",
  ".buzz",
  ".info",
  ".tk",
  ".ml",
  ".ga",
  ".cf",
];

const LOCAL_PHISHING_LURE_WORDS = [
  "promo",
  "promocao",
  "oferta",
  "ofertas",
  "desconto",
  "descontos",
  "oficial",
  "seguro",
  "barato",
  "relampago",
  "blackfriday",
  "gratis",
  "cupom",
  "outlet",
];

const LOCAL_STOPWORDS = new Set([
  "a", "o", "as", "os", "um", "uma", "uns", "umas", "de", "do", "da", "dos", "das",
  "em", "no", "na", "nos", "nas", "por", "para", "pra", "com", "sem", "sob", "sobre",
  "que", "quem", "qual", "quais", "como", "onde", "quando", "porque", "pois", "mas",
  "porem", "todavia", "contudo", "entao", "assim", "tambem", "ainda", "ja", "so",
  "muito", "muita", "muitos", "muitas", "pouco", "pouca", "mais", "menos", "bem",
  "mal", "nao", "sim", "nem", "se", "ou", "e", "ao", "aos", "pelo", "pela", "pelos",
  "pelas", "este", "esta", "estes", "estas", "esse", "essa", "esses", "essas", "isso",
  "isto", "aquele", "aquela", "aquilo", "meu", "minha", "meus", "minhas", "seu", "sua",
  "seus", "suas", "nosso", "nossa", "ele", "ela", "eles", "elas", "eu", "voce", "voces",
  "ter", "tem", "teve", "tinha", "foi", "era", "ser", "estao", "estava", "ficou",
  "fica", "fazer", "faz", "fez", "vai", "vou", "ir", "dar", "dei", "ver", "vi", "veio",
  "vir", "aqui", "ali", "la", "hoje", "ontem", "amanha", "dia", "dias", "semana",
  "semanas", "mes", "meses", "ano", "anos", "tudo", "todo", "toda", "todos", "todas",
  "cada", "outro", "outra", "mesmo", "mesma", "ate", "entre", "depois", "antes", "agora",
  "produto", "produtos", "item", "compra", "comprei", "comprar", "comprem", "loja",
  "vendedor", "entrega", "entregue", "entregador", "chegou", "recebi", "recebido",
  "envio", "enviou", "rapido", "rapida", "rapidez", "rapidinho", "prazo", "embalado",
  "embalagem", "caixa", "pacote", "plastico", "correios", "transportadora", "frete",
  "bom", "boa", "otimo", "otima", "excelente", "perfeito", "perfeita", "maravilhoso",
  "maravilhosa", "incrivel", "sensacional", "espetacular", "fantastico", "top", "show",
  "lindo", "linda", "bonito", "bonita", "legal", "super", "mega", "demais", "recomendo",
  "recomendado", "nota", "estrela", "estrelas", "cinco", "dez", "mil", "moedas",
  "moedinhas", "pontos", "avaliar", "avaliacao", "avaliando", "comentario", "testei",
  "testar", "testado", "usei", "usar", "usando", "uso", "abri", "abrir", "funciona",
  "funcionou", "funcionando", "qualidade", "preco", "valor", "barato", "caro", "vale",
  "pena", "original", "anuncio", "foto", "igual", "certinho", "certo", "direitinho",
  "parabens", "obrigado", "obrigada", "gostei", "amei", "adorei", "satisfacao",
  "satisfeito", "satisfeita", "melhor", "pior", "otimos", "perfeitos", "presente",
  "parece", "acredito", "espero", "volto", "medo", "mundo", "vida", "shopee",
  "mercadolivre", "amazon", "magalu", "lojista", "vezes", "comprarei",
]);

const LOCAL_PRODUCT_CATEGORIES = {
  audio_fones: [
    "fone", "fones", "headphone", "headset", "earbud", "earbuds", "bluetooth",
    "jbl", "sony", "airpods", "som", "audio", "audicao", "grave", "graves", "agudos",
    "cancelamento", "ruido", "microfone", "ouvido", "orelha", "almofada",
    "almofadas", "volume", "speaker", "tws", "auricular", "musica", "bateria",
    "pareamento", "pareou", "tune", "xm5", "conforto", "confortavel", "fio",
  ],
  capinha_pelicula: [
    "capinha", "capinhas", "capa", "capas", "case", "silicone", "pelicula",
    "peliculas", "vidro", "temperado", "traseira", "bordas", "quinas",
    "camera", "aveludado", "aveludada", "transparente", "amarelou", "encaixe", "encaixou",
    "protege", "protecao", "botoes", "laterais", "celular", "iphone", "samsung",
    "xiaomi", "motorola", "smartphone", "aparelho",
  ],
  informatica_perifericos: [
    "teclado", "mouse", "monitor", "notebook", "laptop", "ssd", "memoria",
    "ram", "placa", "webcam", "roteador", "wifi", "hdmi", "cabo", "mousepad",
    "switch", "switches", "mecanico", "teclas", "sensor", "tela", "polegadas",
    "suporte", "desktop", "computador", "usb", "gamer", "dpi",
  ],
  relogio_smartwatch: [
    "relogio", "smartwatch", "pulseira", "pulso", "cardiaco", "passos",
    "gps", "notificacoes", "mostrador", "visor", "cronometro", "applewatch",
    "amazfit", "miband", "garmin", "pressao", "oximetro",
  ],
  eletrodomesticos_cozinha: [
    "liquidificador", "cafeteira", "fritadeira", "airfryer", "panela",
    "aspirador", "ventilador", "ferro", "vapor", "secador", "cabelo",
    "geladeira", "microondas", "fogao", "torradeira", "batedeira", "jarra",
    "cesto", "antiaderente", "potencia", "voltagem", "tomada", "assar",
    "cozinhou", "cafe", "vitamina", "agua", "garrafa", "termica",
  ],
  roupas_calcados: [
    "tenis", "sapato", "sandalia", "bota", "chinelo", "camiseta", "camisa",
    "jaqueta", "blusa", "calca", "vestido", "short", "bermuda", "meia",
    "tecido", "algodao", "costura", "tamanho", "numero", "lavagem",
    "encolheu", "manga", "mangas", "ombros", "solado", "amortecimento",
  ],
  carregador_energia: [
    "carregador", "turbo", "powerbank", "carregamento", "fonte", "tomada",
    "filtro", "linha", "fusivel", "volts", "watts", "carregou", "esquentar",
    "conector", "usbc", "lightning",
  ],
  casa_moveis: [
    "cadeira", "mesa", "travesseiro", "colchao", "lencol", "cortina",
    "tapete", "lampada", "luminaria", "escritorio", "lombar", "encosto",
    "montar", "manual", "tampo", "madeira", "quarto", "sala", "sofa",
  ],
  beleza_perfumaria: [
    "perfume", "colonia", "creme", "hidratante", "shampoo", "condicionador",
    "maquiagem", "batom", "base", "protetor", "solar", "pele", "oleosa",
    "fixacao", "cheiro", "fragrancia", "escova", "rosto", "serum",
  ],
  smartphones_tablets: [
    "iphone", "smartphone", "celular", "tablet", "ipad", "galaxy", "redmi",
    "poco", "256gb", "128gb", "512gb", "tela", "camera", "processador",
    "bateria", "desempenho", "android", "ios", "lacrado", "pro", "max",
  ],
};

const LOCAL_CATEGORY_LABELS = {
  audio_fones: "Áudio / Fones de Ouvido",
  capinha_pelicula: "Capinhas / Películas de Celular",
  informatica_perifericos: "Informática e Periféricos",
  relogio_smartwatch: "Relógios / Smartwatches",
  eletrodomesticos_cozinha: "Eletrodomésticos e Cozinha",
  roupas_calcados: "Roupas e Calçados",
  carregador_energia: "Carregadores e Energia",
  casa_moveis: "Casa, Móveis e Decoração",
  beleza_perfumaria: "Beleza e Perfumaria",
  smartphones_tablets: "Smartphones e Tablets",
};

const LOCAL_POSITIVE_ASPECTS = {
  "Conforto e Ergonomia": ["confortavel", "confortaveis", "conforto", "macio", "macias", "nao aperta", "nao apertam", "nao machuca", "nao sai", "encaixe", "encaixou"],
  "Qualidade de Áudio / Som": ["som limpo", "som bom", "volume bom", "audio", "graves", "cancelamento de ruido", "audicao"],
  "Custo-Benefício": ["valeu a pena", "vale a pena", "preco acessivel", "custo beneficio", "pelo valor", "pelo preco", "compensa"],
  "Entrega Rápida / Embalagem": ["chegou rapido", "bem rapido", "antes da data", "antes do prazo", "chegou certinho", "bem embalado"],
  "Autonomia de Bateria": ["bateria durou", "bateria aguenta", "carregamento rapido", "horas", "duas cargas"],
  "Acabamento e Resistência": ["resistente", "reforcado", "reforcadas", "bom acabamento", "tecido", "costura", "protege bem", "protege super bem", "firme"],
  "Uso em Exercícios / Dia a Dia": ["academia", "corrida", "caminhada", "exercicios", "home office", "trabalho"],
};

const LOCAL_NEGATIVE_PATTERNS = [
  [/um lado .{0,20}mais alto|lado .{0,15}baixo|um lado n[aã]o funciona/i, "Desequilíbrio ou falha em um dos lados do fone"],
  [/(?:volume|som).{0,25}(?:n[aã]o|n)\s+[eé]\s+(?:muito\s+)?alto|som\s+baixo|volume\s+baixo/i, "Volume relatado como moderado ou não muito alto"],
  [/atras(?:ou|o)|demor(?:ou|ado)/i, "Relato de atraso ou demora na entrega"],
  [/fr[aá]gil|quebr(?:ou|ado)|rach(?:ou|ado)|amassad/i, "Fragilidade ou avaria no material/estrutura"],
  [/defeito|estrago|estragou|parou de funcionar|n[aã]o funciona|nao funciona|n[aã]o liga/i, "Defeito funcional ou produto parou de funcionar"],
  [/falso|falsificad|r[eé]plica|pirata|n[aã]o [eé] original|nao e original/i, "Suspeita de falsificação ou produto não original"],
  [/bateria .{0,20}(?:fraca|acaba r[aá]pido|dura pouco|descarrega)/i, "Bateria com baixa duração"],
  [/esquent(?:a|ou)|cheiro de queimado/i, "Superaquecimento ou odor durante o uso"],
  [/barulhent|chiado|abafado/i, "Ruído, chiado ou captação abafada"],
  [/desconect|cai .{0,15}conex/i, "Instabilidade ou quedas de conexão"],
  [/(?:cabo|fio|suporte|estojo) .{0,30}(?:curto|grande|espa[cç]o|n[aã]o permite|simples)/i, "Limitação ergonômica ou acessório simples"],
  [/diferente da foto|cor errada|tamanho errado|veio errado|outro produto/i, "Divergência entre o item recebido e o anunciado"],
];

// Elementos do DOM
const elements = {
  html: document.documentElement,
  themeToggle: document.getElementById("theme-toggle"),
  themeIcon: document.getElementById("theme-icon"),
  themeLabel: document.getElementById("theme-label"),
  apiStatusPill: document.getElementById("api-status-pill"),
  apiStatusText: document.getElementById("api-status-text"),

  // Modal de configuração da API (Render)
  apiModal: document.getElementById("api-config-modal"),
  apiModalBackdrop: document.getElementById("api-modal-backdrop"),
  apiModalClose: document.getElementById("api-modal-close"),
  apiUrlInput: document.getElementById("api-url-input"),
  apiSaveTestBtn: document.getElementById("api-save-test-btn"),
  apiClearUrlBtn: document.getElementById("api-clear-url-btn"),
  apiTestFeedback: document.getElementById("api-test-feedback"),
  apiCurrentModeText: document.getElementById("api-current-mode-text"),

  form: document.getElementById("audit-form"),
  urlInput: document.getElementById("product-url"),
  titleInput: document.getElementById("product-title"),
  ratingInput: document.getElementById("store-rating"),
  totalReviewsInput: document.getElementById("total-store-reviews"),
  ratingStarsPreview: document.getElementById("rating-stars-preview"),
  reviewsInput: document.getElementById("reviews-input"),
  reviewsFileInput: document.getElementById("reviews-file-input"),
  reviewsCounter: document.getElementById("reviews-counter"),
  formError: document.getElementById("form-error"),
  submitBtn: document.getElementById("submit-btn"),
  submitSpinner: document.getElementById("submit-spinner"),
  submitBtnText: document.getElementById("submit-btn-text"),
  clearBtn: document.getElementById("clear-btn"),

  resultsSection: document.getElementById("results-section"),
  auditTimestamp: document.getElementById("audit-timestamp"),
  executionModeBadge: document.getElementById("execution-mode-badge"),
  localFallbackBanner: document.getElementById("local-fallback-banner"),
  localFallbackBannerText: document.getElementById("local-fallback-banner-text"),
  resultsMlBadge: document.getElementById("results-ml-badge"),
  footerMlBadge: document.getElementById("footer-ml-badge"),

  parsingBanner: document.getElementById("parsing-banner"),
  parsingBannerText: document.getElementById("parsing-banner-text"),
  sampleLevelBadge: document.getElementById("sample-level-badge"),
  deepAnalyzedCount: document.getElementById("deep-analyzed-count"),
  deepAvgWords: document.getElementById("deep-avg-words"),
  deepDuplicates: document.getElementById("deep-duplicates"),
  deepCoverage: document.getElementById("deep-coverage"),
  deepSampleGuidance: document.getElementById("deep-sample-guidance"),
  deepTemporalPattern: document.getElementById("deep-temporal-pattern"),
  prosList: document.getElementById("pros-list"),
  consList: document.getElementById("cons-list"),
  riskMainCard: document.getElementById("risk-main-card"),
  riskStatusBadge: document.getElementById("risk-status-badge"),
  gaugeProgress: document.getElementById("gauge-progress"),
  riskScoreValue: document.getElementById("risk-score-value"),
  executiveSummary: document.getElementById("executive-summary"),
  metricDomain: document.getElementById("metric-domain"),
  metricHttps: document.getElementById("metric-https"),
  metricSimilarity: document.getElementById("metric-similarity"),

  ratingDiffBadge: document.getElementById("rating-diff-badge"),
  storeRatingDisplay: document.getElementById("store-rating-display"),
  storeRatingStars: document.getElementById("store-rating-stars"),
  aiRatingDisplay: document.getElementById("ai-rating-display"),
  aiRatingStars: document.getElementById("ai-rating-stars"),
  ratingExplanation: document.getElementById("rating-explanation"),

  totalReviewsLabel: document.getElementById("total-reviews-label"),
  barReal: document.getElementById("bar-real"),
  barEmpty: document.getElementById("bar-empty"),
  barSpam: document.getElementById("bar-spam"),
  countReal: document.getElementById("count-real"),
  countEmpty: document.getElementById("count-empty"),
  countSpam: document.getElementById("count-spam"),

  alertsList: document.getElementById("alerts-list"),
  titleKeywordsChips: document.getElementById("title-keywords-chips"),
  reviewTermsChips: document.getElementById("review-terms-chips"),
  analyzedReviewsList: document.getElementById("analyzed-reviews-list"),
};

let lastAnalyzedReviews = [];
let currentFilter = "all";
let activeModelInfo = null;

/** Escapa caracteres especiais para evitar injeção de HTML (XSS). */
function escapeHtml(text) {
  const map = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  };
  return String(text).replace(/[&<>"']/g, (char) => map[char]);
}

/** Formata estrelas visuais a partir de uma nota de 0 a 5. */
function formatStars(rating) {
  const clamped = Math.max(0, Math.min(5, Number(rating) || 0));
  const full = Math.round(clamped);
  return "★".repeat(full) + "☆".repeat(5 - full);
}

/**
 * Valida `response.ok` e `content-type: application/json` ANTES de chamar `response.json()`.
 * Evita o erro "Unexpected token '<', '<!DOCTYPE '... is not valid JSON" quando o servidor
 * retorna HTML (404/502/cold start do Render ou rewrite SPA do Firebase Hosting).
 */
async function parseJsonSafely(response) {
  const contentType = (response.headers.get("content-type") || "").toLowerCase();
  const isJson = contentType.includes("application/json");

  if (!response.ok) {
    if (isJson) {
      const errorData = await response.json().catch(() => null);
      let errorMsg = `Erro HTTP ${response.status} ao comunicar com o backend.`;
      if (errorData && typeof errorData.detail === "string") {
        errorMsg = errorData.detail;
      } else if (errorData && Array.isArray(errorData.detail) && errorData.detail.length > 0) {
        errorMsg = errorData.detail[0].msg || errorMsg;
      }
      const err = new Error(errorMsg);
      err.status = response.status;
      err.isBackendUnavailable = response.status >= 500 || response.status === 404;
      throw err;
    }

    const err = new Error(
      `O backend do Render não está ativo ou retornou uma página HTML (HTTP ${response.status}) em vez de JSON.`
    );
    err.status = response.status;
    err.isBackendUnavailable = true;
    throw err;
  }

  if (!isJson) {
    const err = new Error(
      "O endpoint retornou HTML em vez de JSON. Verifique se a URL do backend no Render está configurada e ativa."
    );
    err.isBackendUnavailable = true;
    throw err;
  }

  return response.json();
}

/** Executa fetch com timeout para evitar travamento durante cold start ou servidor offline. */
async function fetchWithTimeout(url, options = {}, timeoutMs = 12000) {
  const controller = new AbortController();
  const timerId = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (err) {
    if (err && err.name === "AbortError") {
      const timeoutErr = new Error(
        "Tempo limite excedido ao contatar o backend do Render (possível hibernação / cold start)."
      );
      timeoutErr.isBackendUnavailable = true;
      throw timeoutErr;
    }
    const netErr = new Error(
      "Não foi possível conectar ao backend do Render (erro de rede ou servidor offline)."
    );
    netErr.isBackendUnavailable = true;
    throw netErr;
  } finally {
    window.clearTimeout(timerId);
  }
}

/** Atualiza os badges informativos de Aprendizado Supervisionado no rodapé e nos resultados. */
function updateModelInfoBadges(modelInfo, isLocalMode = false) {
  const buildBadgeText = (info, local) => {
    if (local) {
      return "Modelo: Aprendizado Supervisionado (Classificação) • Algoritmo: Modo Local (Regras NLP no Navegador)";
    }
    const paradigm = (info && info.paradigm) || "Aprendizado Supervisionado (Classificação)";
    const algName = (info && info.algorithm_name) || "Regressão Logística";
    const extras = [];
    if (info && typeof info.test_accuracy === "number") {
      extras.push(`Acurácia Teste: ${info.test_accuracy.toFixed(1)}%`);
    }
    if (info && typeof info.dataset_size === "number") {
      extras.push(`${info.dataset_size} amostras`);
    }
    const suffix = extras.length > 0 ? ` (${extras.join(" • ")})` : "";
    return `Modelo: ${paradigm} • Algoritmo: ${algName}${suffix}`;
  };

  if (elements.footerMlBadge) {
    if (modelInfo && !isLocalMode) {
      elements.footerMlBadge.textContent = buildBadgeText(modelInfo, false);
    } else if (activeModelInfo) {
      elements.footerMlBadge.textContent = buildBadgeText(activeModelInfo, false);
    } else {
      elements.footerMlBadge.textContent =
        "Modelo: Aprendizado Supervisionado (Classificação) • Algoritmo: Regressão Logística / Árvore de Decisão";
    }
  }

  if (elements.resultsMlBadge) {
    elements.resultsMlBadge.textContent = buildBadgeText(modelInfo || activeModelInfo, isLocalMode);
  }
}

/** Aplica tema claro/escuro e salva preferência no navegador. */
function applyTheme(theme) {
  const normalized = theme === "light" ? "light" : "dark";
  elements.html.setAttribute("data-theme", normalized);
  localStorage.setItem("fakereview_theme", normalized);

  if (normalized === "dark") {
    elements.themeIcon.textContent = "☀️";
    elements.themeLabel.textContent = "Modo Claro";
  } else {
    elements.themeIcon.textContent = "🌙";
    elements.themeLabel.textContent = "Modo Escuro";
  }
}

function initTheme() {
  const saved = localStorage.getItem("fakereview_theme");
  applyTheme(saved || "dark");

  elements.themeToggle.addEventListener("click", () => {
    const current = elements.html.getAttribute("data-theme");
    applyTheme(current === "dark" ? "light" : "dark");
  });
}

/** Consulta o endpoint /api/health para exibir status do backend e do modelo de ML. */
async function checkApiHealth(overrideBaseUrl = undefined) {
  const apiBase = overrideBaseUrl !== undefined ? overrideBaseUrl : getApiBaseUrl();

  if (apiBase === null) {
    activeModelInfo = null;
    elements.apiStatusPill.className = "status-pill status-pill--local";
    elements.apiStatusText.textContent = "Conecte a URL da API (Render)";
    updateModelInfoBadges(null, false);
    return {
      ok: false,
      mode: "local",
      message: "Nenhuma URL do backend (Render) configurada. O Modo Local (Offline) está ativo.",
    };
  }

  elements.apiStatusPill.className = "status-pill status-pill--checking";
  elements.apiStatusText.textContent = "Verificando motor de IA...";

  try {
    const response = await fetchWithTimeout(`${apiBase}/api/health`, { method: "GET" }, 8000);
    const data = await parseJsonSafely(response);

    if (data.model_loaded) {
      activeModelInfo = data.model_info || {
        paradigm: "Aprendizado Supervisionado (Classificação)",
        algorithm_name: "Regressão Logística",
      };
      const algShort = activeModelInfo.algorithm_name || "ML";
      elements.apiStatusPill.className = "status-pill status-pill--online";
      elements.apiStatusText.textContent = `Motor de IA Ativo (${algShort})`;
      updateModelInfoBadges(activeModelInfo, false);

      const accInfo =
        typeof activeModelInfo.test_accuracy === "number"
          ? ` • Acurácia no teste: ${activeModelInfo.test_accuracy.toFixed(1)}%`
          : "";
      const dsInfo =
        typeof activeModelInfo.dataset_size === "number"
          ? ` • Dataset: ${activeModelInfo.dataset_size} amostras`
          : "";
      return {
        ok: true,
        mode: "api",
        data,
        message: `Conectado com sucesso! Algoritmo: ${algShort}${accInfo}${dsInfo}.`,
      };
    }

    activeModelInfo = null;
    elements.apiStatusPill.className = "status-pill status-pill--offline";
    elements.apiStatusText.textContent = "Modelo .pkl não carregado";
    updateModelInfoBadges(null, false);
    return {
      ok: false,
      mode: "offline",
      message: "API respondeu, mas o arquivo model_reviews.pkl não está carregado no servidor.",
    };
  } catch (error) {
    activeModelInfo = null;
    elements.apiStatusPill.className = "status-pill status-pill--local";
    elements.apiStatusText.textContent = getSavedApiUrl() || normalizeApiUrl(PROD_API_URL)
      ? "API Offline • Modo Local"
      : isLocalHost
      ? "API Local Offline • Modo Local"
      : "Conecte a URL da API (Render)";
    updateModelInfoBadges(null, false);
    return {
      ok: false,
      mode: "local",
      message:
        error.message ||
        "Backend do Render indisponível. O sistema continuará funcionando no Modo Local (Offline).",
    };
  }
}

// ==========================================================================
// Modal de Configuração da URL da API (Render + localStorage + /api/health)
// ==========================================================================
function setModalFeedback(message, tone = "info") {
  if (!elements.apiTestFeedback) return;
  elements.apiTestFeedback.textContent = message;
  elements.apiTestFeedback.className = `api-feedback api-feedback--${tone}`;
  elements.apiTestFeedback.classList.remove("hidden");
}

function updateModalCurrentModeLabel() {
  if (!elements.apiCurrentModeText) return;
  const saved = getSavedApiUrl();
  const prod = normalizeApiUrl(PROD_API_URL);

  if (saved) {
    elements.apiCurrentModeText.textContent = `URL salva no navegador (localStorage): ${saved}`;
  } else if (prod) {
    elements.apiCurrentModeText.textContent = `URL de produção (app.js): ${prod}`;
  } else if (isLocalHost) {
    elements.apiCurrentModeText.textContent = "Backend local (mesma origem localhost) com fallback para Modo Local.";
  } else {
    elements.apiCurrentModeText.textContent = "Modo Local (Offline) ativo — nenhuma URL do Render configurada.";
  }
}

function openApiConfigModal() {
  if (!elements.apiModal) return;
  elements.apiUrlInput.value = getSavedApiUrl() || normalizeApiUrl(PROD_API_URL);
  updateModalCurrentModeLabel();
  elements.apiTestFeedback.classList.add("hidden");
  elements.apiModal.classList.remove("hidden");
  elements.apiUrlInput.focus();
}

function closeApiConfigModal() {
  if (!elements.apiModal) return;
  elements.apiModal.classList.add("hidden");
}

async function handleSaveAndTestApiUrl() {
  const raw = normalizeApiUrl(elements.apiUrlInput.value);

  if (!raw) {
    setModalFeedback(
      "Informe a URL pública do backend no Render (ex.: https://fakereview-br-api.onrender.com) ou clique em 'Usar Modo Local'.",
      "warning"
    );
    return;
  }

  if (!/^https?:\/\/[^/\s]+/i.test(raw)) {
    setModalFeedback(
      "URL inválida. Ela deve começar com https:// ou http:// (ex.: https://fakereview-br-api.onrender.com).",
      "danger"
    );
    return;
  }

  try {
    localStorage.setItem(STORAGE_API_URL_KEY, raw);
  } catch {
    // Ignora caso storage esteja bloqueado em modo privado restrito
  }

  updateModalCurrentModeLabel();
  elements.apiSaveTestBtn.disabled = true;
  setModalFeedback(`Testando conexão com ${raw}/api/health...`, "info");

  const result = await checkApiHealth(raw);
  elements.apiSaveTestBtn.disabled = false;

  if (result.ok) {
    setModalFeedback(`✅ ${result.message}`, "safe");
  } else {
    setModalFeedback(
      `⚠️ URL salva, mas o teste falhou: ${result.message} Enquanto o Render estiver offline ou hibernando, as auditorias rodarão automaticamente no Modo Local (Offline).`,
      "warning"
    );
  }
}

async function handleClearApiUrl() {
  try {
    localStorage.removeItem(STORAGE_API_URL_KEY);
  } catch {
    // Ignora
  }
  elements.apiUrlInput.value = normalizeApiUrl(PROD_API_URL);
  updateModalCurrentModeLabel();
  await checkApiHealth();
  setModalFeedback(
    "URL removida do navegador. O Modo Local (Offline) será usado automaticamente quando não houver backend ativo.",
    "info"
  );
}

// ==========================================================================
// Motor de Análise Local Inteligente (Fallback Offline no Navegador)
// ==========================================================================
function localNormalizeText(text) {
  return String(text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function localTokenizeKeywords(text) {
  const normalized = localNormalizeText(text);
  if (!normalized) return [];
  return normalized
    .split(" ")
    .filter((tok) => tok.length >= 3 && !LOCAL_STOPWORDS.has(tok));
}

function localSimpleStem(word) {
  const suffixes = ["inhas", "inhos", "inha", "inho", "oes", "aes", "eis", "es", "s"];
  for (const suffix of suffixes) {
    if (word.length > suffix.length + 3 && word.endsWith(suffix)) {
      return word.slice(0, -suffix.length);
    }
  }
  return word;
}

function localStringSimilarity(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const bigrams = (str) => {
    const map = new Map();
    for (let i = 0; i < str.length - 1; i++) {
      const bg = str.slice(i, i + 2);
      map.set(bg, (map.get(bg) || 0) + 1);
    }
    return map;
  };
  const mapA = bigrams(a);
  const mapB = bigrams(b);
  let overlap = 0;
  for (const [bg, countA] of mapA.entries()) {
    if (mapB.has(bg)) overlap += Math.min(countA, mapB.get(bg));
  }
  return (2 * overlap) / Math.max(a.length + b.length - 2, 1);
}

function localParseMarketplaceReviews(rawLines) {
  const lines = rawLines.map((l) => String(l || "").trim()).filter(Boolean);
  const rawCount = lines.length;
  const dateRe = /(20\d{2}-\d{2}-\d{2})(?:\s+(\d{2}:\d{2}))?/;
  const variationRe = /\|\s*varia[cç][aã]o\s*:/i;
  const sellerReplyRe = /^resposta\s+do\s+vendedor\s*:?$/i;
  const noiseExact = new Set([
    "avaliacoes do produto", "avaliacoes", "profile", "perfil", "foto do perfil",
    "util", "denunciar", "traduzir", "ver mais", "mostrar mais", "compra verificada",
    "esconder", "responder", "com midia", "com comentarios", "tudo", "mais recentes", "mais uteis",
  ]);

  const isNoise = (ln) => {
    const norm = localNormalizeText(ln);
    return (
      noiseExact.has(norm) ||
      /^\d{1,2}:\d{2}$/.test(ln) ||
      /^\d{1,6}$/.test(ln) ||
      /^\d+[.,]\d+\s+de\s+5$/i.test(ln) ||
      /^\d+\s+pessoas?\s+acharam\s+isso\s+[uú]til/i.test(ln)
    );
  };

  const hasMarketplaceMarkers =
    lines.some((ln) => dateRe.test(ln) || sellerReplyRe.test(ln) || variationRe.test(ln));

  if (!hasMarketplaceMarkers) {
    const parsed = [];
    let ignored = 0;
    for (const ln of lines) {
      if (/^\d{1,2}:\d{2}$/.test(ln) || /^\d{1,6}$/.test(ln)) {
        ignored += 1;
        continue;
      }
      parsed.push({ text: ln, author: null, date: null, variation: null });
    }
    const finalParsed = parsed.length > 0 ? parsed : lines.map((ln) => ({ text: ln, author: null, date: null, variation: null }));
    return {
      parsedReviews: finalParsed,
      parsingSummary: {
        raw_lines_count: rawCount,
        extracted_reviews_count: finalParsed.length,
        noise_lines_ignored: parsed.length > 0 ? ignored : 0,
        seller_replies_ignored: 0,
        marketplace_format_detected: false,
      },
    };
  }

  const parsedReviews = [];
  let current = null;
  let inSellerReply = false;
  let noiseIgnored = 0;
  let sellerRepliesIgnored = 0;

  const flush = () => {
    if (current && current.parts.length > 0) {
      parsedReviews.push({
        text: current.parts.join(" ").trim(),
        author: current.author,
        date: current.date,
        variation: current.variation,
      });
    }
    current = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    if (sellerReplyRe.test(ln)) {
      inSellerReply = true;
      sellerRepliesIgnored += 1;
      noiseIgnored += 1;
      continue;
    }
    const dMatch = ln.match(dateRe);
    const vMatch = ln.match(variationRe);
    if (dMatch || vMatch) {
      inSellerReply = false;
      flush();
      const dateStr = dMatch ? (dMatch[2] ? `${dMatch[1]} ${dMatch[2]}` : dMatch[1]) : null;
      const varStr = vMatch ? ln.slice(vMatch.index + vMatch[0].length).trim() || null : null;
      current = { author: null, date: dateStr, variation: varStr, parts: [] };
      noiseIgnored += 1;
      continue;
    }
    if (isNoise(ln)) {
      inSellerReply = false;
      noiseIgnored += 1;
      continue;
    }
    if (inSellerReply) {
      inSellerReply = false;
      noiseIgnored += 1;
      continue;
    }
    if (!current) {
      current = { author: null, date: null, variation: null, parts: [] };
    }
    current.parts.push(ln);
  }
  flush();

  const safeParsed =
    parsedReviews.length > 0
      ? parsedReviews
      : lines.map((ln) => ({ text: ln, author: null, date: null, variation: null }));

  return {
    parsedReviews: safeParsed,
    parsingSummary: {
      raw_lines_count: rawCount,
      extracted_reviews_count: safeParsed.length,
      noise_lines_ignored: noiseIgnored,
      seller_replies_ignored: sellerRepliesIgnored,
      marketplace_format_detected: true,
    },
  };
}

function localAnalyzeUrl(urlStr) {
  let parsed;
  try {
    parsed = new URL(urlStr);
  } catch {
    return {
      status: "perigo",
      is_official: false,
      uses_https: false,
      domain: urlStr,
      risk_points: 80,
      summary: "URL malformada ou inválida.",
      alerts: ["Não foi possível validar a estrutura do endereço informado."],
    };
  }

  const usesHttps = parsed.protocol === "https:";
  const hostname = (parsed.hostname || "").toLowerCase().replace(/\.$/, "");
  let riskPoints = 0;
  const alerts = [];

  const isOfficial = LOCAL_OFFICIAL_DOMAINS.some(
    (official) => hostname === official || hostname.endsWith(`.${official}`)
  );

  if (!usesHttps) {
    riskPoints += 35;
    alerts.push("Conexão sem criptografia HTTPS (protocolo HTTP inseguro).");
  }
  if (urlStr.includes("@")) {
    riskPoints += 35;
    alerts.push("URL contém o símbolo '@', técnica comum para mascarar redirecionamentos maliciosos.");
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) {
    riskPoints += 50;
    alerts.push("O link utiliza endereço IP direto em vez de um domínio comercial registrado.");
  }
  if (hostname.includes("xn--")) {
    riskPoints += 40;
    alerts.push("Domínio em Punycode detectado (possível ataque homográfico).");
  }

  if (isOfficial) {
    if (usesHttps && riskPoints === 0) {
      return {
        status: "seguro",
        is_official: true,
        uses_https: true,
        domain: hostname,
        risk_points: 0,
        summary: `Domínio oficial verificado (${hostname}) operando com conexão HTTPS segura.`,
        alerts: [],
      };
    }
    return {
      status: riskPoints < 55 ? "atencao" : "perigo",
      is_official: true,
      uses_https: usesHttps,
      domain: hostname,
      risk_points: Math.min(riskPoints, 100),
      summary: `Domínio pertence a um marketplace conhecido (${hostname}), porém apresentou alerta de protocolo.`,
      alerts,
    };
  }

  const matchedBrands = LOCAL_BRAND_KEYWORDS.filter((brand) => hostname.includes(brand));
  if (matchedBrands.length > 0) {
    riskPoints += 55;
    alerts.push(
      `Possível clonagem de marca: o domínio '${hostname}' menciona '${[...new Set(matchedBrands)].join(", ")}', mas não pertence ao endereço oficial.`
    );
  } else {
    const baseHost = hostname.replace(/^www\./, "").split(".")[0];
    for (const official of LOCAL_OFFICIAL_DOMAINS) {
      const officialRoot = official.split(".")[0];
      if (baseHost !== officialRoot && localStringSimilarity(baseHost, officialRoot) >= 0.72) {
        riskPoints += 50;
        alerts.push(`Domínio suspeito de typosquatting: '${hostname}' é muito parecido com '${official}'.`);
        break;
      }
    }
  }

  const matchedTld = LOCAL_SUSPICIOUS_TLDS.find((tld) => hostname.endsWith(tld));
  if (matchedTld) {
    riskPoints += 30;
    alerts.push(`Extensão de domínio de alto risco (${matchedTld}), frequentemente usada em sites falsos.`);
  }

  const hyphenCount = (hostname.match(/-/g) || []).length;
  if (hyphenCount >= 2) {
    riskPoints += 25;
    alerts.push(`Excesso de hífens no domínio (${hyphenCount} hífens), padrão típico de páginas de phishing.`);
  } else if (hyphenCount === 1 && matchedBrands.length > 0) {
    riskPoints += 15;
    alerts.push("Uso de hífen combinado com nome de grande varejista (forte indício de loja clonada).");
  }

  const lureHits = LOCAL_PHISHING_LURE_WORDS.filter((w) => hostname.includes(w));
  if (lureHits.length > 0) {
    riskPoints += 20;
    alerts.push(`Domínio utiliza termos de isca promocional (${[...new Set(lureHits)].join(", ")}).`);
  }

  if (hostname.length > 40) {
    riskPoints += 15;
    alerts.push("Nome de domínio anormalmente extenso, característica frequente em links fraudulentos.");
  }

  if (riskPoints === 0) {
    riskPoints = 25;
    alerts.push(
      `O domínio '${hostname}' não está na lista dos principais marketplaces verificados. Confira CNPJ, reputação e selos antes de comprar.`
    );
  }

  riskPoints = Math.min(riskPoints, 100);
  let status = "seguro";
  let summary = `Domínio '${hostname}' sem sinais imediatos de fraude.`;
  if (riskPoints >= 55) {
    status = "perigo";
    summary = `Alto risco de phishing detectado em '${hostname}'. Evite informar dados pessoais ou efetuar pagamentos neste endereço.`;
  } else if (riskPoints >= 20) {
    status = "atencao";
    summary = `Domínio '${hostname}' não é um marketplace oficial verificado e exige cautela redobrada.`;
  }

  return {
    status,
    is_official: false,
    uses_https: usesHttps,
    domain: hostname,
    risk_points: riskPoints,
    summary,
    alerts,
  };
}

function localClassifyReview(text) {
  const raw = String(text || "");
  const norm = localNormalizeText(raw);
  const words = norm ? norm.split(" ") : [];

  // 1. Sinais de avaliação vazia / não testou
  const emptyPatterns = [
    /ainda\s+n[aã]o\s+(?:test|abr|us|lig|instal|experiment|confer|tir|coloc)/i,
    /n[aã]o\s+(?:testei|abri|usei|liguei|instalei|experimentei)\s+ainda/i,
    /s[oó]\s+falta\s+(?:mesmo\s+)?testar/i,
    /falta\s+(?:apenas\s+|s[oó]\s+)?testar/i,
    /depois\s+(?:volto|venho|que\s+testar|de\s+usar)/i,
    /quando\s+(?:eu\s+)?(?:testar|usar)\s+(?:volto|atualizo)/i,
    /(?:pelas|ganhar|pegar|pontuar)\s+(?:moeda|moedinha|ponto)/i,
    /(?:ainda\s+est[aá]\s+|pacote\s+)lacrado/i,
    /sem\s+tempo\s+de\s+(?:testar|abrir)/i,
    /vou\s+testar\s+(?:amanh[aã]|no\s+final\s+de\s+semana)/i,
    /n[aã]o\s+sei\s+(?:se\s+funciona|dizer\s+se\s+a\s+qualidade)/i,
  ];
  const emptyHits = emptyPatterns.filter((rx) => rx.test(raw)).length;

  // 2. Sinais de spam / bot
  let spamScore = 0;
  if (/(.)\1{4,}/i.test(raw)) spamScore += 3;
  if (/(?:aksj|asdf|qwer|zxcv|lkjh|poiu|djsa|mnbv)/i.test(norm)) spamScore += 4;
  if (/!{2,}/.test(raw)) spamScore += 2;
  if (/(?:zap|whatsapp|https?:\/\/|\.xyz|\.top|\.online|cupom\s+gr[aá]tis|cupons\s+gr[aá]tis|segue\s+meu\s+perfil|curt[ea]m?\s+meu\s+coment|enchendo\s+lingui[cç]a|receita\s+de\s+bolo|lorem\s+ipsum|atirei\s+o\s+pau|batatinha\s+quando)/i.test(raw)) {
    spamScore += 4;
  }
  if (/(?:compre\s+j[aá]|comprem\s+sem\s+medo|olhos\s+fechados|melhor\s+produto\s+da\s+vida|melhor\s+loja\s+do\s+mundo|nota\s+1000|10\/10|1000%|mega\s+promo[cç][aã]o)/i.test(raw)) {
    spamScore += 3;
  }

  // Proporção de letras maiúsculas
  const letters = raw.replace(/[^A-Za-zÀ-ÿ]/g, "");
  const upperLetters = raw.replace(/[^A-ZÀ-Ý]/g, "");
  if (letters.length >= 12 && upperLetters.length / letters.length >= 0.65) {
    spamScore += 2;
  }

  // Adjetivos genéricos empilhados ou palavras repetidas
  const genericPraise = new Set([
    "otimo", "excelente", "perfeito", "maravilhoso", "incrivel", "sensacional",
    "espetacular", "fantastico", "top", "show", "bom", "recomendo", "demais", "super", "mega",
  ]);
  const praiseCount = words.filter((w) => genericPraise.has(w)).length;
  if (praiseCount >= 4) spamScore += 3;

  const uniqueRatio = words.length > 0 ? new Set(words).size / words.length : 1;
  if (words.length >= 5 && uniqueRatio <= 0.55) spamScore += 3;

  // Decisão final com probabilidades simuladas coerentes
  let predictedClass = "legitimo";
  let probs = { legitimo: 86.0, vazio_nao_testou: 8.0, spam_bot: 6.0 };

  if (spamScore >= 3 && spamScore >= emptyHits * 2) {
    predictedClass = "spam_bot";
    const conf = Math.min(97.5, 76 + spamScore * 3.5);
    const rem = Number((100 - conf).toFixed(1));
    probs = {
      spam_bot: Number(conf.toFixed(1)),
      vazio_nao_testou: Number((rem * 0.45).toFixed(1)),
      legitimo: Number((rem * 0.55).toFixed(1)),
    };
  } else if (emptyHits >= 1) {
    predictedClass = "vazio_nao_testou";
    const conf = Math.min(96.5, 80 + emptyHits * 6.5);
    const rem = Number((100 - conf).toFixed(1));
    probs = {
      vazio_nao_testou: Number(conf.toFixed(1)),
      legitimo: Number((rem * 0.7).toFixed(1)),
      spam_bot: Number((rem * 0.3).toFixed(1)),
    };
  } else {
    const detailBonus = Math.min(11, Math.floor(words.length / 3));
    const conf = Math.min(95.5, 78 + detailBonus);
    const rem = Number((100 - conf).toFixed(1));
    probs = {
      legitimo: Number(conf.toFixed(1)),
      vazio_nao_testou: Number((rem * 0.6).toFixed(1)),
      spam_bot: Number((rem * 0.4).toFixed(1)),
    };
  }

  const labelMap = {
    legitimo: "Avaliação Legítima",
    vazio_nao_testou: "Não Testou",
    spam_bot: "Suspeito / Spam",
  };

  return {
    predicted_class: predictedClass,
    label: labelMap[predictedClass],
    confidence: probs[predictedClass],
    probabilities: probs,
  };
}

function localScoreCategories(tokens) {
  const stemTokens = new Set(tokens.map(localSimpleStem));
  const scores = {};
  for (const [cat, vocab] of Object.entries(LOCAL_PRODUCT_CATEGORIES)) {
    const vocabSet = new Set(vocab);
    const vocabStems = new Set(vocab.map(localSimpleStem));
    let hits = 0;
    for (const tok of tokens) {
      if (vocabSet.has(tok) || vocabStems.has(localSimpleStem(tok))) hits += 1;
    }
    let uniqueHits = 0;
    for (const st of stemTokens) {
      if (vocabStems.has(st)) uniqueHits += 1;
    }
    const total = hits + uniqueHits;
    if (total > 0) scores[cat] = total;
  }
  return scores;
}

function localAnalyzeRecycledListing(productTitle, analyzedReviews) {
  const titleTokens = localTokenizeKeywords(productTitle);
  const uniqueTitleTokens = [...new Set(titleTokens)];
  const titleStems = new Set(titleTokens.map(localSimpleStem));

  const realTexts = analyzedReviews.filter((r) => r.predicted_class === "legitimo").map((r) => r.text);
  const nonSpamTexts = analyzedReviews.filter((r) => r.predicted_class !== "spam_bot").map((r) => r.text);
  const corpusTexts = realTexts.length > 0 ? realTexts : nonSpamTexts.length > 0 ? nonSpamTexts : analyzedReviews.map((r) => r.text);

  const reviewTokens = [];
  for (const txt of corpusTexts) {
    reviewTokens.push(...localTokenizeKeywords(txt));
  }

  const termCounts = new Map();
  for (const tok of reviewTokens) {
    termCounts.set(tok, (termCounts.get(tok) || 0) + 1);
  }
  const sortedTerms = [...termCounts.entries()].sort((a, b) => b[1] - a[1]);
  const topReviewTerms = sortedTerms.slice(0, 8).map(([t]) => t);

  const reviewStems = new Set(reviewTokens.map(localSimpleStem));
  const matchedKeywords = [
    ...new Set(
      titleTokens.filter((tok) => termCounts.has(tok) || reviewStems.has(localSimpleStem(tok)))
    ),
  ].sort();

  const titleCatScores = localScoreCategories(titleTokens);
  const reviewCatScores = localScoreCategories(reviewTokens);

  const bestKey = (obj) => {
    const entries = Object.entries(obj);
    if (entries.length === 0) return null;
    entries.sort((a, b) => b[1] - a[1]);
    return entries[0][0];
  };

  const titleCatKey = bestKey(titleCatScores);
  const reviewCatKey = bestKey(reviewCatScores);

  const titleCategoryLabel = titleCatKey ? LOCAL_CATEGORY_LABELS[titleCatKey] : null;
  const dominantReviewCategoryLabel = reviewCatKey ? LOCAL_CATEGORY_LABELS[reviewCatKey] : null;

  const keywordOverlap = matchedKeywords.length / Math.max(uniqueTitleTokens.length, 1);
  const categoryBonus = titleCatKey && titleCatKey === reviewCatKey ? 0.35 : 0;

  // Similaridade lexical por interseção de termos do título expandido com a categoria
  const expandedSet = new Set(titleTokens.map(localSimpleStem));
  if (titleCatKey) {
    for (const v of LOCAL_PRODUCT_CATEGORIES[titleCatKey]) expandedSet.add(localSimpleStem(v));
  }
  let lexicalMatches = 0;
  for (const st of reviewStems) {
    if (expandedSet.has(st)) lexicalMatches += 1;
  }
  const lexicalScore = lexicalMatches / Math.max(Math.sqrt(expandedSet.size * Math.max(reviewStems.size, 1)), 1);
  const similarityScore = Number(
    (Math.min(1, lexicalScore * 0.5 + keywordOverlap * 0.45 + categoryBonus) * 100).toFixed(1)
  );

  if (reviewTokens.length < 3) {
    return {
      is_recycled: false,
      severity: "atencao",
      similarity_score: similarityScore,
      title_category: titleCategoryLabel,
      dominant_review_category: dominantReviewCategoryLabel,
      title_keywords: uniqueTitleTokens.slice(0, 8),
      matched_keywords: matchedKeywords,
      top_review_terms: topReviewTerms,
      detected_mismatch_terms: [],
      explanation:
        "Não há avaliações descritivas suficientes para confirmar se os comentários realmente correspondem ao produto anunciado.",
    };
  }

  let isCategoryConflict = false;
  let detectedMismatchTerms = [];

  if (titleCatKey && reviewCatKey && titleCatKey !== reviewCatKey) {
    const titleCatMentions = reviewCatScores[titleCatKey] || 0;
    const dominantScore = reviewCatScores[reviewCatKey] || 0;
    if (dominantScore >= 3 && dominantScore >= titleCatMentions * 2) {
      isCategoryConflict = true;
      const mismatchVocab = new Set(LOCAL_PRODUCT_CATEGORIES[reviewCatKey]);
      const mismatchStems = new Set(LOCAL_PRODUCT_CATEGORIES[reviewCatKey].map(localSimpleStem));
      detectedMismatchTerms = sortedTerms
        .slice(0, 12)
        .map(([t]) => t)
        .filter(
          (term) =>
            (mismatchVocab.has(term) || mismatchStems.has(localSimpleStem(term))) &&
            !titleStems.has(localSimpleStem(term))
        )
        .slice(0, 6);
    }
  }

  const lowOverlapRecycled =
    realTexts.length >= 2 &&
    titleTokens.length >= 2 &&
    matchedKeywords.length === 0 &&
    similarityScore < 12.0;

  if (isCategoryConflict) {
    const adjustedSim = Number(Math.min(similarityScore, 18.0).toFixed(1));
    const preview = (detectedMismatchTerms.length ? detectedMismatchTerms : topReviewTerms).slice(0, 5).join(", ");
    return {
      is_recycled: true,
      severity: "perigo",
      similarity_score: adjustedSim,
      title_category: titleCategoryLabel,
      dominant_review_category: dominantReviewCategoryLabel,
      title_keywords: uniqueTitleTokens.slice(0, 8),
      matched_keywords: matchedKeywords,
      top_review_terms: topReviewTerms,
      detected_mismatch_terms: detectedMismatchTerms,
      explanation: `Forte indício de anúncio reciclado! O título anuncia '${titleCategoryLabel}', mas as avaliações descrevem predominantemente '${dominantReviewCategoryLabel}' (termos frequentes: ${preview}).`,
    };
  }

  if (lowOverlapRecycled) {
    return {
      is_recycled: true,
      severity: "perigo",
      similarity_score: similarityScore,
      title_category: titleCategoryLabel,
      dominant_review_category: dominantReviewCategoryLabel,
      title_keywords: uniqueTitleTokens.slice(0, 8),
      matched_keywords: matchedKeywords,
      top_review_terms: topReviewTerms,
      detected_mismatch_terms: topReviewTerms.slice(0, 5),
      explanation: `As avaliações analisadas não mencionam características compatíveis com o título do anúncio (similaridade de apenas ${similarityScore}%). Possível troca de produto.`,
    };
  }

  if (similarityScore < 22.0) {
    return {
      is_recycled: false,
      severity: "atencao",
      similarity_score: similarityScore,
      title_category: titleCategoryLabel,
      dominant_review_category: dominantReviewCategoryLabel,
      title_keywords: uniqueTitleTokens.slice(0, 8),
      matched_keywords: matchedKeywords,
      top_review_terms: topReviewTerms,
      detected_mismatch_terms: [],
      explanation: `Compatibilidade moderada/baixa (${similarityScore}%) entre o título e os comentários. Verifique fotos reais dos compradores antes de concluir a compra.`,
    };
  }

  return {
    is_recycled: false,
    severity: "seguro",
    similarity_score: similarityScore,
    title_category: titleCategoryLabel,
    dominant_review_category: dominantReviewCategoryLabel,
    title_keywords: uniqueTitleTokens.slice(0, 8),
    matched_keywords: matchedKeywords,
    top_review_terms: topReviewTerms,
    detected_mismatch_terms: [],
    explanation: `Os comentários estão alinhados ao produto anunciado (compatibilidade de ${similarityScore}%), sem evidências de reciclagem de anúncio.`,
  };
}

/** Executa a auditoria completa localmente no navegador (Modo Local / Offline). */
function runLocalAuditEngine(payload) {
  const { parsedReviews, parsingSummary } = localParseMarketplaceReviews(payload.reviews);
  const urlAnalysis = localAnalyzeUrl(payload.url);

  const counts = { legitimo: 0, vazio_nao_testou: 0, spam_bot: 0 };
  const analyzedReviews = parsedReviews.map((item) => {
    const pred = localClassifyReview(item.text);
    counts[pred.predicted_class] += 1;
    return {
      text: item.text,
      author: item.author,
      date: item.date,
      variation: item.variation,
      ...pred,
    };
  });

  const total = Math.max(analyzedReviews.length, 1);
  const reviewsSummary = {
    total: analyzedReviews.length,
    real_count: counts.legitimo,
    empty_count: counts.vazio_nao_testou,
    spam_count: counts.spam_bot,
    real_rate: Number(((counts.legitimo / total) * 100).toFixed(1)),
    empty_rate: Number(((counts.vazio_nao_testou / total) * 100).toFixed(1)),
    spam_rate: Number(((counts.spam_bot / total) * 100).toFixed(1)),
  };

  const recycledListing = localAnalyzeRecycledListing(payload.product_title, analyzedReviews);

  // Auditoria Profunda Local (Prós, Contras, Duplicatas, Amostra)
  const n = analyzedReviews.length;
  const totalStore = payload.total_store_reviews || null;
  const coveragePct = totalStore ? Number(Math.min(100, (n / totalStore) * 100).toFixed(2)) : null;

  let sampleLevel = "pequena";
  let sampleLabel = "Amostra Inicial";
  let guidance = `Amostra inicial com ${n} avaliação(ões) única(s). Para anúncios com muitas vendas, cole mais comentários ou importe um arquivo .CSV/.TXT.`;
  if (n >= 30) {
    sampleLevel = "robusta";
    sampleLabel = "Amostra Robusta";
    guidance = `Foram auditadas ${n} avaliações únicas — volume sólido para identificar padrões de defeitos, robôs e consistência do anúncio.`;
  } else if (n >= 10) {
    sampleLevel = "moderada";
    sampleLabel = "Amostra Moderada";
    guidance = `Foram auditadas ${n} avaliações únicas. Para produtos populares, vale complementar com comentários filtrados por 1 a 3 estrelas.`;
  }

  const targetReviews = analyzedReviews.filter((r) => r.predicted_class === "legitimo");
  const aspectSource = targetReviews.length > 0 ? targetReviews : analyzedReviews;

  const proCounts = new Map();
  for (const rev of aspectSource) {
    const norm = localNormalizeText(rev.text);
    for (const [topic, keywords] of Object.entries(LOCAL_POSITIVE_ASPECTS)) {
      if (keywords.some((kw) => norm.includes(kw))) {
        proCounts.set(topic, (proCounts.get(topic) || 0) + 1);
      }
    }
  }
  const pros = [...proCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([topic, mentions]) => ({ topic, mentions }));

  const consMap = new Map();
  for (const rev of aspectSource) {
    for (const [rx, issueLabel] of LOCAL_NEGATIVE_PATTERNS) {
      if (rx.test(rev.text)) {
        const entry = consMap.get(issueLabel) || {
          mentions: 0,
          example: rev.text.slice(0, 160) + (rev.text.length > 160 ? "..." : ""),
        };
        entry.mentions += 1;
        consMap.set(issueLabel, entry);
      }
    }
  }
  const cons = [...consMap.entries()]
    .sort((a, b) => b[1].mentions - a[1].mentions)
    .slice(0, 6)
    .map(([issue, info]) => ({ issue, mentions: info.mentions, example: info.example }));

  const seenNorms = new Set();
  let duplicateCount = 0;
  for (const rev of analyzedReviews) {
    const norm = localNormalizeText(rev.text);
    if (norm.length >= 15 && seenNorms.has(norm)) {
      duplicateCount += 1;
    }
    seenNorms.add(norm);
  }

  const totalWords = analyzedReviews.reduce((acc, r) => acc + r.text.split(/\s+/).filter(Boolean).length, 0);
  const avgWords = Number((totalWords / Math.max(n, 1)).toFixed(1));

  const deepAnalysis = {
    parsing_summary: parsingSummary,
    sample_assessment: {
      analyzed_count: n,
      total_store_reviews: totalStore,
      coverage_pct: coveragePct,
      sample_level: sampleLevel,
      sample_label: sampleLabel,
      guidance,
    },
    pros,
    cons,
    behavior_signals: {
      duplicate_count: duplicateCount,
      avg_word_count: avgWords,
      verified_dates_count: analyzedReviews.filter((r) => Boolean(r.date)).length,
      temporal_pattern:
        "Auditoria temporal simplificada no Modo Local (conecte o backend Render para análise completa de picos por data).",
      temporal_suspicious: false,
    },
  };

  // Recálculo de Nota
  let penalty = 0;
  const reasons = [];
  if (reviewsSummary.spam_rate > 0) {
    penalty += (reviewsSummary.spam_rate / 100) * 2.3;
    reasons.push(`${reviewsSummary.spam_rate.toFixed(0)}% de comentários de spam/robôs`);
  }
  if (reviewsSummary.empty_rate > 0) {
    penalty += (reviewsSummary.empty_rate / 100) * 1.15;
    reasons.push(`${reviewsSummary.empty_rate.toFixed(0)}% de avaliações vazias ('não testou')`);
  }
  if (duplicateCount >= 2) {
    penalty += Math.min(1.0, (duplicateCount / total) * 1.5);
    reasons.push(`${duplicateCount} comentários duplicados/repetidos`);
  }
  if (recycledListing.is_recycled) {
    penalty += 1.7;
    reasons.push("evidência de anúncio reciclado (produto trocado)");
  } else if (recycledListing.severity === "atencao" && reviewsSummary.real_count > 0) {
    penalty += 0.35;
    reasons.push("baixa correspondência textual entre título e comentários");
  }
  if (urlAnalysis.status === "perigo") {
    penalty += 1.6;
    reasons.push("alto risco de phishing no link da loja");
  } else if (urlAnalysis.status === "atencao") {
    penalty += 0.3;
    reasons.push("domínio fora da lista de marketplaces oficiais");
  }

  const storeRating = Number(payload.store_rating.toFixed(1));
  const recalculatedRating = Number(Math.max(1.0, Math.min(storeRating, storeRating - penalty)).toFixed(1));
  const difference = Number((recalculatedRating - storeRating).toFixed(1));

  const ratingAnalysis = {
    store_rating: storeRating,
    recalculated_rating: recalculatedRating,
    difference,
    explanation:
      Math.abs(difference) < 0.1
        ? "A nota exibida na loja está coerente com a auditoria: as avaliações são majoritariamente legítimas e consistentes com o anúncio."
        : `Redução de ${Math.abs(difference).toFixed(1)} estrela(s) em relação à nota exibida na loja devido a: ${reasons.join("; ")}.`,
  };

  // Score de Risco Geral e Alertas
  const dupPenalty = Math.min(25, duplicateCount * 10);
  const reviewRisk = reviewsSummary.spam_rate * 0.85 + reviewsSummary.empty_rate * 0.35 + dupPenalty;
  const recycledRisk = recycledListing.is_recycled ? 90 : recycledListing.severity === "atencao" ? 30 : 0;

  let weighted = urlAnalysis.risk_points * 0.4 + recycledRisk * 0.35 + Math.min(reviewRisk, 100) * 0.25;
  if (urlAnalysis.status === "perigo") {
    weighted = Math.max(weighted, 82 + Math.min(16, reviewsSummary.spam_rate * 0.16));
  }
  if (recycledListing.is_recycled) {
    weighted = Math.max(
      weighted,
      78 + Math.min(18, reviewsSummary.spam_rate * 0.15 + reviewsSummary.empty_rate * 0.08)
    );
  }
  if (reviewsSummary.spam_rate >= 60) {
    weighted = Math.max(weighted, 68);
  }

  const overallRiskScore = Math.round(Math.max(0, Math.min(99, weighted)));
  let riskLevel = "baixo";
  let statusBadge = "Anúncio Confiável";
  let executiveSummary =
    "Domínio verificado e avaliações consistentes com experiência real de compra. Baixo risco identificado pela auditoria local.";
  if (overallRiskScore >= 65) {
    riskLevel = "alto";
    statusBadge = "Alto Risco de Golpe";
    executiveSummary =
      "Foram identificados fortes indícios de fraude neste anúncio. Não recomendamos concluir a compra sem verificação rigorosa.";
  } else if (overallRiskScore >= 31) {
    riskLevel = "medio";
    statusBadge = "Atenção Recomendada";
    executiveSummary =
      "O anúncio apresenta sinais de alerta relevantes nas avaliações ou no domínio. Analise comentários com fotos reais antes de decidir.";
  }

  const sevMap = { seguro: "safe", atencao: "warning", perigo: "danger" };
  const alerts = [
    {
      category: "Segurança da URL",
      severity: sevMap[urlAnalysis.status],
      title:
        urlAnalysis.status === "seguro"
          ? "Domínio Oficial Seguro"
          : urlAnalysis.status === "perigo"
          ? "Alerta Crítico de Phishing / Clonagem"
          : "Domínio Não Verificado / Atenção",
      description:
        urlAnalysis.alerts.length > 0
          ? `${urlAnalysis.summary} Detalhes: ${urlAnalysis.alerts.join(" ")}`
          : urlAnalysis.summary,
    },
    {
      category: "Compatibilidade do Produto",
      severity: sevMap[recycledListing.severity],
      title: recycledListing.is_recycled
        ? "Golpe de Anúncio Reciclado Detectado"
        : recycledListing.severity === "atencao"
        ? "Compatibilidade Inconclusiva"
        : "Avaliações Compatíveis com o Título",
      description: recycledListing.explanation,
    },
    {
      category: "Auditoria de Avaliações (Local)",
      severity:
        reviewsSummary.spam_rate >= 35
          ? "danger"
          : reviewsSummary.spam_rate > 0 || reviewsSummary.empty_rate >= 35 || duplicateCount >= 2
          ? "warning"
          : "safe",
      title:
        reviewsSummary.spam_rate >= 35
          ? `Alta Taxa de Robôs / Spam (${reviewsSummary.spam_rate.toFixed(0)}%)`
          : reviewsSummary.spam_rate > 0 || reviewsSummary.empty_rate >= 35
          ? `Presença de Avaliações Artificiais (${reviewsSummary.spam_rate.toFixed(0)}% spam / ${reviewsSummary.empty_rate.toFixed(0)}% não testou)`
          : `Baixa Incidência de Robôs (${reviewsSummary.real_rate.toFixed(0)}% legítimas)`,
      description: `Das ${reviewsSummary.total} avaliações únicas auditadas no navegador: ${reviewsSummary.real_count} legítimas, ${reviewsSummary.empty_count} sem teste efetivo e ${reviewsSummary.spam_count} suspeitas de robô ou spam.`,
    },
    {
      category: "Integridade da Nota",
      severity: Math.abs(difference) >= 1.5 ? "danger" : Math.abs(difference) >= 0.4 ? "warning" : "safe",
      title:
        Math.abs(difference) >= 1.5
          ? `Nota Inflada Artificialmente (-${Math.abs(difference).toFixed(1)} ★)`
          : Math.abs(difference) >= 0.4
          ? `Leve Distorção na Nota Exibida (-${Math.abs(difference).toFixed(1)} ★)`
          : "Nota da Loja Consistente com a Auditoria",
      description: ratingAnalysis.explanation,
    },
  ];

  return {
    overall_risk_score: overallRiskScore,
    risk_level: riskLevel,
    status_badge: statusBadge,
    executive_summary: executiveSummary,
    url_analysis: urlAnalysis,
    recycled_listing: recycledListing,
    rating_analysis: ratingAnalysis,
    reviews_summary: reviewsSummary,
    deep_analysis: deepAnalysis,
    alerts,
    analyzed_reviews: analyzedReviews,
    model_info: {
      paradigm: "Aprendizado Supervisionado (Classificação)",
      algorithm_name: "Modo Local (Heurística NLP Offline)",
    },
  };
}

/** Extrai lista limpa de avaliações a partir do textarea (uma por linha). */
function parseReviewsInput() {
  return elements.reviewsInput.value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function updateReviewsCounter() {
  const count = parseReviewsInput().length;
  elements.reviewsCounter.textContent =
    count === 1 ? "1 linha" : `${count} linhas`;
}

/** Lê arquivo .txt ou .csv enviado pelo usuário para auditar centenas/milhares de avaliações. */
function handleFileUpload(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    const rawContent = String(reader.result || "");
    const lines = rawContent
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    if (
      file.name.toLowerCase().endsWith(".csv") &&
      lines.length > 1 &&
      /^(review|comentario|comentário|avaliacao|avaliação|text|texto)[,;\t]?/i.test(lines[0])
    ) {
      lines.shift();
    }

    elements.reviewsInput.value = lines.slice(0, 5000).join("\n");
    updateReviewsCounter();
    hideFormError();
  };
  reader.onerror = () => {
    showFormError("Não foi possível ler o arquivo selecionado. Tente um arquivo .TXT ou .CSV em UTF-8.");
  };
  reader.readAsText(file, "UTF-8");
  event.target.value = "";
}

function updateRatingPreview() {
  const val = parseFloat(elements.ratingInput.value);
  elements.ratingStarsPreview.textContent = formatStars(Number.isNaN(val) ? 0 : val);
}

function showFormError(message) {
  elements.formError.textContent = message;
  elements.formError.classList.remove("hidden");
}

function hideFormError() {
  elements.formError.textContent = "";
  elements.formError.classList.add("hidden");
}

function setLoadingState(isLoading) {
  elements.submitBtn.disabled = isLoading;
  elements.submitSpinner.classList.toggle("hidden", !isLoading);
  elements.submitBtnText.textContent = isLoading
    ? "Auditando com IA..."
    : "Auditar Anúncio com IA";
}

/** Valida campos do formulário no cliente antes da requisição. */
function validateFormPayload() {
  const url = elements.urlInput.value.trim();
  const productTitle = elements.titleInput.value.trim();
  const storeRating = parseFloat(elements.ratingInput.value);
  const reviews = parseReviewsInput();

  if (!/^https?:\/\/.+/i.test(url)) {
    throw new Error("Informe uma URL válida começando com http:// ou https://.");
  }
  if (productTitle.length < 2) {
    throw new Error("Informe o título completo do produto anunciado.");
  }
  if (Number.isNaN(storeRating) || storeRating < 0 || storeRating > 5) {
    throw new Error("A nota exibida na loja deve estar entre 0.0 e 5.0.");
  }
  if (reviews.length === 0) {
    throw new Error("Cole pelo menos um comentário de comprador para iniciar a auditoria.");
  }

  const totalRaw = elements.totalReviewsInput.value.trim();
  const totalStoreReviews = totalRaw ? parseInt(totalRaw, 10) : null;

  return {
    url,
    product_title: productTitle,
    store_rating: storeRating,
    reviews,
    total_store_reviews: Number.isNaN(totalStoreReviews) ? null : totalStoreReviews,
  };
}

/** Renderiza o medidor circular SVG e o card principal de risco. */
function renderRiskCard(data) {
  const score = data.overall_risk_score;
  const circumference = 2 * Math.PI * 50;
  const offset = circumference - (score / 100) * circumference;

  let tone = "safe";
  let strokeColor = "var(--safe)";
  if (data.risk_level === "alto") {
    tone = "danger";
    strokeColor = "var(--danger)";
  } else if (data.risk_level === "medio") {
    tone = "warning";
    strokeColor = "var(--warning)";
  }

  elements.riskMainCard.className = `card risk-card risk-card--${tone}`;
  elements.riskStatusBadge.className = `status-badge status-badge--${tone}`;
  elements.riskStatusBadge.textContent = data.status_badge;

  elements.gaugeProgress.style.stroke = strokeColor;
  elements.gaugeProgress.style.strokeDashoffset = String(offset);
  elements.riskScoreValue.textContent = `${score}%`;
  elements.riskScoreValue.style.color = strokeColor;

  elements.executiveSummary.textContent = data.executive_summary;
  elements.metricDomain.textContent = data.url_analysis.domain;
  elements.metricDomain.title = data.url_analysis.domain;
  elements.metricHttps.textContent = data.url_analysis.uses_https ? "HTTPS Seguro" : "HTTP Inseguro";
  elements.metricHttps.style.color = data.url_analysis.uses_https ? "var(--safe)" : "var(--danger)";
  elements.metricSimilarity.textContent = `${data.recycled_listing.similarity_score}%`;
}

/** Renderiza o comparativo de notas e a distribuição das avaliações. */
function renderRatingAndSummary(data) {
  const { store_rating, recalculated_rating, difference, explanation } = data.rating_analysis;

  elements.storeRatingDisplay.textContent = store_rating.toFixed(1);
  elements.storeRatingStars.textContent = formatStars(store_rating);

  elements.aiRatingDisplay.textContent = recalculated_rating.toFixed(1);
  elements.aiRatingStars.textContent = formatStars(recalculated_rating);

  const absDiff = Math.abs(difference);
  if (absDiff < 0.1) {
    elements.ratingDiffBadge.className = "diff-badge status-badge--safe";
    elements.ratingDiffBadge.textContent = "Nota Consistente (0.0 ★)";
  } else if (absDiff < 1.2) {
    elements.ratingDiffBadge.className = "diff-badge status-badge--warning";
    elements.ratingDiffBadge.textContent = `${difference.toFixed(1)} ★ ajustada`;
  } else {
    elements.ratingDiffBadge.className = "diff-badge status-badge--danger";
    elements.ratingDiffBadge.textContent = `${difference.toFixed(1)} ★ inflada`;
  }

  elements.ratingExplanation.textContent = explanation;

  const summary = data.reviews_summary;
  elements.totalReviewsLabel.textContent =
    summary.total === 1 ? "1 analisada" : `${summary.total} analisadas`;
  elements.barReal.style.width = `${summary.real_rate}%`;
  elements.barEmpty.style.width = `${summary.empty_rate}%`;
  elements.barSpam.style.width = `${summary.spam_rate}%`;

  elements.countReal.textContent = `${summary.real_count} (${summary.real_rate}%)`;
  elements.countEmpty.textContent = `${summary.empty_count} (${summary.empty_rate}%)`;
  elements.countSpam.textContent = `${summary.spam_count} (${summary.spam_rate}%)`;
}

/** Renderiza os alertas estruturados e os chips de palavras-chave do anúncio reciclado. */
function renderAlertsAndLexical(data) {
  const severityLabels = {
    safe: "Seguro",
    warning: "Atenção",
    danger: "Alto Risco",
  };

  elements.alertsList.innerHTML = data.alerts
    .map(
      (alert) => `
      <div class="alert-item alert-item--${escapeHtml(alert.severity)}">
        <div class="alert-item-top">
          <span class="alert-category">${escapeHtml(alert.category)}</span>
          <span class="alert-pill alert-pill--${escapeHtml(alert.severity)}">
            ${escapeHtml(severityLabels[alert.severity] || alert.severity)}
          </span>
        </div>
        <h4>${escapeHtml(alert.title)}</h4>
        <p>${escapeHtml(alert.description)}</p>
      </div>
    `
    )
    .join("");

  const { title_keywords, matched_keywords, top_review_terms, detected_mismatch_terms } =
    data.recycled_listing;

  const matchedSet = new Set(matched_keywords);
  const mismatchSet = new Set(detected_mismatch_terms);

  elements.titleKeywordsChips.innerHTML =
    title_keywords.length > 0
      ? title_keywords
          .map((kw) => {
            const cls = matchedSet.has(kw) ? "chip chip--match" : "chip";
            return `<span class="${cls}">${escapeHtml(kw)}</span>`;
          })
          .join("")
      : '<span class="muted">Nenhuma palavra-chave relevante extraída.</span>';

  elements.reviewTermsChips.innerHTML =
    top_review_terms.length > 0
      ? top_review_terms
          .map((term) => {
            let cls = "chip";
            if (mismatchSet.has(term)) {
              cls = "chip chip--mismatch";
            } else if (matchedSet.has(term)) {
              cls = "chip chip--match";
            }
            return `<span class="${cls}">${escapeHtml(term)}</span>`;
          })
          .join("")
      : '<span class="muted">Nenhum termo descritivo recorrente encontrado.</span>';
}

/** Renderiza o banner de limpeza de marketplace e a seção de Auditoria Profunda (Prós/Contras/Amostra). */
function renderDeepAnalysis(data) {
  const deep = data.deep_analysis;
  if (!deep) return;

  const { parsing_summary, sample_assessment, pros, cons, behavior_signals } = deep;

  if (parsing_summary.marketplace_format_detected || parsing_summary.noise_lines_ignored > 0) {
    elements.parsingBanner.classList.remove("hidden");
    const repliesNote =
      parsing_summary.seller_replies_ignored > 0
        ? `, incluindo ${parsing_summary.seller_replies_ignored} resposta(s) do vendedor`
        : "";
    elements.parsingBannerText.textContent =
      `Limpeza inteligente de marketplace aplicada: ${parsing_summary.extracted_reviews_count} avaliação(ões) única(s) de compradores extraídas de ${parsing_summary.raw_lines_count} linhas (${parsing_summary.noise_lines_ignored} linhas de ruído ignoradas${repliesNote}).`;
  } else {
    elements.parsingBanner.classList.add("hidden");
  }

  const levelTone =
    sample_assessment.sample_level === "robusta" ? "safe" : "warning";
  elements.sampleLevelBadge.className = `status-badge status-badge--${levelTone}`;
  elements.sampleLevelBadge.textContent = sample_assessment.sample_label;

  elements.deepAnalyzedCount.textContent = String(sample_assessment.analyzed_count);
  elements.deepAvgWords.textContent = `${behavior_signals.avg_word_count} palavras`;
  elements.deepDuplicates.textContent = String(behavior_signals.duplicate_count);
  elements.deepDuplicates.style.color =
    behavior_signals.duplicate_count >= 2 ? "var(--danger)" : "var(--safe)";

  if (sample_assessment.total_store_reviews) {
    elements.deepCoverage.textContent = `${sample_assessment.coverage_pct}% de ${sample_assessment.total_store_reviews.toLocaleString("pt-BR")}`;
  } else {
    elements.deepCoverage.textContent = "Não informado";
  }

  elements.deepSampleGuidance.textContent = sample_assessment.guidance;
  elements.deepTemporalPattern.textContent = `⏱️ Padrão temporal: ${behavior_signals.temporal_pattern}`;
  elements.deepTemporalPattern.className = behavior_signals.temporal_suspicious
    ? "temporal-note temporal-note--danger"
    : "temporal-note";

  if (pros.length > 0) {
    elements.prosList.innerHTML = pros
      .map(
        (item) => `
        <span class="pro-pill">
          ${escapeHtml(item.topic)}
          <span class="pro-count">(${item.mentions}x)</span>
        </span>
      `
      )
      .join("");
  } else {
    elements.prosList.innerHTML =
      '<span class="muted">Nenhum ponto positivo específico identificado nas avaliações legítimas.</span>';
  }

  if (cons.length > 0) {
    elements.consList.innerHTML = cons
      .map(
        (item) => `
        <div class="con-item">
          <div class="con-item-header">
            <span>${escapeHtml(item.issue)}</span>
            <span>${item.mentions}x</span>
          </div>
          <p class="con-example">"${escapeHtml(item.example)}"</p>
        </div>
      `
      )
      .join("");
  } else {
    elements.consList.innerHTML =
      '<span class="muted">Nenhum defeito ou reclamação recorrente foi identificado nesta amostra.</span>';
  }
}

/** Renderiza a lista de avaliações individuais de acordo com o filtro selecionado. */
function renderAnalyzedReviews() {
  const normalizeClass = (cls) => (cls === "real" ? "legitimo" : cls);

  const filtered =
    currentFilter === "all"
      ? lastAnalyzedReviews
      : lastAnalyzedReviews.filter((item) => normalizeClass(item.predicted_class) === currentFilter);

  if (filtered.length === 0) {
    elements.analyzedReviewsList.innerHTML =
      '<div class="empty-filter-state">Nenhum comentário encontrado para este filtro.</div>';
    return;
  }

  const badgeLabels = {
    legitimo: "✅ Avaliação Legítima",
    vazio_nao_testou: "⚠️ Não Testou",
    spam_bot: "🤖 Suspeito / Spam",
  };

  elements.analyzedReviewsList.innerHTML = filtered
    .map((item) => {
      const normalizedCls = normalizeClass(item.predicted_class);
      const cls = escapeHtml(normalizedCls);
      const badgeText = badgeLabels[normalizedCls] || escapeHtml(item.label);
      const confidence = Number(item.confidence).toFixed(1);

      const metaParts = [];
      if (item.author) metaParts.push(`<span class="review-meta-chip">👤 ${escapeHtml(item.author)}</span>`);
      if (item.date) metaParts.push(`<span class="review-meta-chip">📅 ${escapeHtml(item.date)}</span>`);
      if (item.variation) metaParts.push(`<span class="review-meta-chip">🏷️ ${escapeHtml(item.variation)}</span>`);
      const metaHtml = metaParts.length > 0 ? `<div class="review-meta-row">${metaParts.join("")}</div>` : "";

      return `
        <div class="review-item">
          <div class="review-item-header">
            <span class="review-badge review-badge--${cls}">${badgeText}</span>
            <div class="confidence-wrap" title="Confiança da classificação">
              <span>Confiança: ${confidence}%</span>
              <div class="confidence-bar">
                <div class="confidence-fill confidence-fill--${cls}" style="width: ${confidence}%"></div>
              </div>
            </div>
          </div>
          ${metaHtml}
          <p class="review-text">${escapeHtml(item.text)}</p>
        </div>
      `;
    })
    .join("");
}

/** Renderiza todos os cards de resultados e atualiza selos de modo (API vs Modo Local). */
function renderAuditResults(data, isLocalMode, fallbackReason = "") {
  lastAnalyzedReviews = data.analyzed_reviews || [];
  currentFilter = "all";
  document.querySelectorAll(".filter-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.filter === "all");
  });

  const now = new Date();
  elements.auditTimestamp.textContent = `Auditado em ${now.toLocaleTimeString("pt-BR")}`;

  if (elements.executionModeBadge) {
    if (isLocalMode) {
      elements.executionModeBadge.textContent = "Modo Local (Offline)";
      elements.executionModeBadge.className = "mode-badge mode-badge--local";
      elements.executionModeBadge.classList.remove("hidden");
    } else {
      elements.executionModeBadge.textContent = "API ML Conectada";
      elements.executionModeBadge.className = "mode-badge mode-badge--api";
      elements.executionModeBadge.classList.remove("hidden");
    }
  }

  if (elements.localFallbackBanner && elements.localFallbackBannerText) {
    if (isLocalMode && fallbackReason) {
      elements.localFallbackBannerText.textContent = fallbackReason;
      elements.localFallbackBanner.classList.remove("hidden");
    } else {
      elements.localFallbackBanner.classList.add("hidden");
    }
  }

  updateModelInfoBadges(data.model_info || activeModelInfo, isLocalMode);

  renderRiskCard(data);
  renderRatingAndSummary(data);
  renderDeepAnalysis(data);
  renderAlertsAndLexical(data);
  renderAnalyzedReviews();

  elements.resultsSection.classList.remove("hidden");
  elements.resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
}

/** Envia os dados para POST /api/analyze com proteção JSON e fallback automático para Modo Local. */
async function runAudit() {
  hideFormError();

  let payload;
  try {
    payload = validateFormPayload();
  } catch (validationError) {
    showFormError(validationError.message);
    return;
  }

  setLoadingState(true);

  const apiBase = getApiBaseUrl();

  // Caso não exista backend configurado (ex.: Firebase Hosting sem URL do Render), roda direto no Modo Local
  if (apiBase === null) {
    try {
      const localData = runLocalAuditEngine(payload);
      renderAuditResults(
        localData,
        true,
        "Auditoria executada diretamente no navegador (Modo Local Offline). Para usar o modelo Scikit-Learn remoto, clique em 'Conecte a URL da API (Render)' no topo."
      );
    } finally {
      setLoadingState(false);
    }
    return;
  }

  try {
    const response = await fetchWithTimeout(
      `${apiBase}/api/analyze`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      },
      15000
    );

    const data = await parseJsonSafely(response);
    if (data.model_info) {
      activeModelInfo = data.model_info;
    }
    renderAuditResults(data, false);
  } catch (error) {
    if (error && error.isBackendUnavailable) {
      // Fallback automático para o Modo Local (Offline) sem quebrar a interface com erro de JSON/HTML
      const localData = runLocalAuditEngine(payload);
      const reason = `${error.message} O sistema ativou automaticamente o Modo Local (Offline) no navegador para concluir sua auditoria.`;
      renderAuditResults(localData, true, reason);
    } else {
      showFormError(
        error.message || "Não foi possível concluir a auditoria. Verifique os dados informados."
      );
    }
  } finally {
    setLoadingState(false);
  }
}

/** Preenche os campos com um cenário de demonstração e dispara a auditoria. */
function loadDemoScenario(scenarioKey) {
  const scenario = DEMO_SCENARIOS[scenarioKey];
  if (!scenario) return;

  elements.urlInput.value = scenario.url;
  elements.titleInput.value = scenario.product_title;
  elements.ratingInput.value = scenario.store_rating.toFixed(1);
  elements.reviewsInput.value = scenario.reviews.join("\n");

  updateRatingPreview();
  updateReviewsCounter();
  runAudit();
}

function clearForm() {
  elements.form.reset();
  elements.ratingInput.value = "4.8";
  updateRatingPreview();
  updateReviewsCounter();
  hideFormError();
  elements.resultsSection.classList.add("hidden");
  lastAnalyzedReviews = [];
}

function bindEvents() {
  elements.form.addEventListener("submit", (event) => {
    event.preventDefault();
    runAudit();
  });

  elements.clearBtn.addEventListener("click", clearForm);
  elements.reviewsInput.addEventListener("input", updateReviewsCounter);
  elements.reviewsFileInput.addEventListener("change", handleFileUpload);
  elements.ratingInput.addEventListener("input", updateRatingPreview);

  if (elements.apiStatusPill) {
    elements.apiStatusPill.addEventListener("click", openApiConfigModal);
  }
  if (elements.apiModalClose) {
    elements.apiModalClose.addEventListener("click", closeApiConfigModal);
  }
  if (elements.apiModalBackdrop) {
    elements.apiModalBackdrop.addEventListener("click", closeApiConfigModal);
  }
  if (elements.apiSaveTestBtn) {
    elements.apiSaveTestBtn.addEventListener("click", handleSaveAndTestApiUrl);
  }
  if (elements.apiClearUrlBtn) {
    elements.apiClearUrlBtn.addEventListener("click", handleClearApiUrl);
  }
  if (elements.apiUrlInput) {
    elements.apiUrlInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        handleSaveAndTestApiUrl();
      }
    });
  }
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && elements.apiModal && !elements.apiModal.classList.contains("hidden")) {
      closeApiConfigModal();
    }
  });

  document.querySelectorAll("[data-demo]").forEach((button) => {
    button.addEventListener("click", () => {
      loadDemoScenario(button.dataset.demo);
    });
  });

  document.querySelectorAll(".filter-btn").forEach((button) => {
    button.addEventListener("click", () => {
      currentFilter = button.dataset.filter || "all";
      document.querySelectorAll(".filter-btn").forEach((b) => {
        b.classList.toggle("active", b === button);
      });
      renderAnalyzedReviews();
    });
  });
}

// Inicialização da aplicação
document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  bindEvents();
  updateRatingPreview();
  updateReviewsCounter();
  checkApiHealth();
});
