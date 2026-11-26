/**
 * FakeReview BR — Lógica do Frontend (Vanilla JS).
 *
 * Para produção no Firebase Hosting + Render:
 * 1. Suba o backend FastAPI no Render (usando o render.yaml na raiz).
 * 2. Cole a URL pública gerada pelo Render abaixo (sem barra "/" no final).
 *    Exemplo: const PROD_API_URL = "https://fakereview-br-api.onrender.com";
 */

const PROD_API_URL = "";

const isLocalHost =
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1";

const API_BASE_URL =
  window.location.protocol === "file:"
    ? "http://127.0.0.1:8000"
    : isLocalHost
    ? ""
    : PROD_API_URL;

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

// Elementos do DOM
const elements = {
  html: document.documentElement,
  themeToggle: document.getElementById("theme-toggle"),
  themeIcon: document.getElementById("theme-icon"),
  themeLabel: document.getElementById("theme-label"),
  apiStatusPill: document.getElementById("api-status-pill"),
  apiStatusText: document.getElementById("api-status-text"),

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
async function checkApiHealth() {
  if (!isLocalHost && window.location.protocol !== "file:" && !PROD_API_URL) {
    elements.apiStatusPill.className = "status-pill status-pill--checking";
    elements.apiStatusText.textContent = "Conecte a URL da API (Render)";
    return;
  }

  try {
    const response = await fetch(`${API_BASE_URL}/api/health`);
    if (!response.ok) {
      throw new Error("Serviço indisponível");
    }
    const data = await response.json();
    if (data.model_loaded) {
      elements.apiStatusPill.className = "status-pill status-pill--online";
      elements.apiStatusText.textContent = "Motor de IA Ativo";
    } else {
      elements.apiStatusPill.className = "status-pill status-pill--offline";
      elements.apiStatusText.textContent = "Modelo .pkl não carregado";
    }
  } catch {
    elements.apiStatusPill.className = "status-pill status-pill--offline";
    elements.apiStatusText.textContent = "API Offline";
  }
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

    // Se for CSV com cabeçalho simples na primeira linha (ex: "comentario" ou "review"), remove cabeçalho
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
  const circumference = 2 * Math.PI * 50; // r = 50 -> ~314.16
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
    sample_assessment.sample_level === "robusta"
      ? "safe"
      : sample_assessment.sample_level === "moderada"
      ? "warning"
      : "warning";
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
      '<span class="muted">Nenhum ponto positivo específico identificado nas avaliações reais.</span>';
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
  const filtered =
    currentFilter === "all"
      ? lastAnalyzedReviews
      : lastAnalyzedReviews.filter((item) => item.predicted_class === currentFilter);

  if (filtered.length === 0) {
    elements.analyzedReviewsList.innerHTML =
      '<div class="empty-filter-state">Nenhum comentário encontrado para este filtro.</div>';
    return;
  }

  const badgeLabels = {
    real: "✅ Opinião Real",
    vazio_nao_testou: "⚠️ Não Testou",
    spam_bot: "🤖 Suspeito / Spam",
  };

  elements.analyzedReviewsList.innerHTML = filtered
    .map((item) => {
      const cls = escapeHtml(item.predicted_class);
      const badgeText = badgeLabels[item.predicted_class] || escapeHtml(item.label);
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
            <div class="confidence-wrap" title="Confiança do modelo de Machine Learning">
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

/** Envia os dados para POST /api/analyze e exibe os resultados. */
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

  try {
    const response = await fetch(`${API_BASE_URL}/api/analyze`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();

    if (!response.ok) {
      let errorMsg = "Não foi possível concluir a auditoria.";
      if (typeof data.detail === "string") {
        errorMsg = data.detail;
      } else if (Array.isArray(data.detail) && data.detail.length > 0) {
        errorMsg = data.detail[0].msg || errorMsg;
      }
      throw new Error(errorMsg);
    }

    lastAnalyzedReviews = data.analyzed_reviews || [];
    currentFilter = "all";
    document.querySelectorAll(".filter-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.filter === "all");
    });

    const now = new Date();
    elements.auditTimestamp.textContent = `Auditado em ${now.toLocaleTimeString("pt-BR")}`;

    renderRiskCard(data);
    renderRatingAndSummary(data);
    renderDeepAnalysis(data);
    renderAlertsAndLexical(data);
    renderAnalyzedReviews();

    elements.resultsSection.classList.remove("hidden");
    elements.resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    showFormError(
      error.message || "Erro ao conectar com o servidor da API. Verifique se o FastAPI está ativo."
    );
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
