"""
FakeReview BR - Backend FastAPI.

Servidor principal de auditoria inteligente para e-commerce brasileiro.
Inclui:
- Análise heurística de segurança de URLs e detecção de phishing;
- Parser inteligente de copy-paste da Shopee, Mercado Livre, Amazon e Magalu;
- Classificação por Aprendizado Supervisionado (TF-IDF + Regressão Logística / Árvore de Decisão) em pt-BR;
- Exposição de metadados e métricas do modelo via /api/health e /api/model-info;
- Detector de anúncio reciclado (troca de produto);
- Auditoria profunda: prós/contras, duplicatas, padrão temporal e suficiência amostral;
- Recálculo de nota real filtrada pela IA.
"""

from __future__ import annotations

import ipaddress
import json
import re
import unicodedata
from collections import Counter
from contextlib import asynccontextmanager
from datetime import datetime
from difflib import SequenceMatcher
from pathlib import Path
from typing import Any, Literal
from urllib.parse import urlparse

import joblib
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "model_reviews.pkl"
METADATA_PATH = BASE_DIR / "model_metadata.json"
PUBLIC_DIR = BASE_DIR / "public"

# Estado global do modelo de ML e metadados carregados na inicialização
ml_state: dict[str, Any] = {"model": None, "metadata": None}

# Domínios oficiais monitorados de grandes marketplaces brasileiros
OFFICIAL_DOMAINS: tuple[str, ...] = (
    "shopee.com.br",
    "mercadolivre.com.br",
    "amazon.com.br",
    "magazineluiza.com.br",
    "magalu.com.br",
)

BRAND_KEYWORDS: tuple[str, ...] = (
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
)

SUSPICIOUS_TLDS: tuple[str, ...] = (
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
)

PHISHING_LURE_WORDS: tuple[str, ...] = (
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
)

# Stopwords em português + termos genéricos de e-commerce que não identificam o produto
STOPWORDS_PT: set[str] = {
    "a", "o", "as", "os", "um", "uma", "uns", "umas", "de", "do", "da", "dos", "das",
    "em", "no", "na", "nos", "nas", "por", "para", "pra", "com", "sem", "sob", "sobre",
    "que", "quem", "qual", "quais", "como", "onde", "quando", "porque", "pois", "mas",
    "porem", "todavia", "contudo", "entao", "assim", "tambem", "ainda", "ja", "so",
    "muito", "muita", "muitos", "muitas", "pouco", "pouca", "mais", "menos", "bem",
    "mal", "nao", "sim", "nem", "se", "ou", "e", "ao", "aos", "pelo", "pela", "pelos",
    "pelas", "este", "esta", "estes", "estas", "esse", "essa", "esses", "essas", "isso",
    "isto", "aquele", "aquela", "aquilo", "meu", "minha", "meus", "minhas", "seu", "sua",
    "seus", "suas", "nosso", "nossa", "ele", "ela", "eles", "elas", "eu", "voce", "voces",
    "ter", "tem", "teve", "tinha", "foi", "era", "ser", "esta", "estao", "estava", "ficou",
    "fica", "fazer", "faz", "fez", "vai", "vou", "ir", "dar", "dei", "ver", "vi", "veio",
    "vir", "aqui", "ali", "la", "hoje", "ontem", "amanha", "dia", "dias", "semana",
    "semanas", "mes", "meses", "ano", "anos", "tudo", "todo", "toda", "todos", "todas",
    "cada", "outro", "outra", "mesmo", "mesma", "ate", "entre", "depois", "antes", "agora",
    # Termos genéricos de avaliações de e-commerce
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
    "parece", "acredito", "espero", "volto", "depois", "medo", "mundo", "vida", "shopee",
    "mercadolivre", "amazon", "magalu", "logista", "lojista", "vezes", "comprarei",
}

# Vocabulário de categorias comuns do e-commerce brasileiro para detectar troca de produto
PRODUCT_CATEGORIES: dict[str, set[str]] = {
    "audio_fones": {
        "fone", "fones", "headphone", "headset", "earbud", "earbuds", "bluetooth",
        "jbl", "sony", "airpods", "som", "audio", "audicao", "grave", "graves", "agudos",
        "cancelamento", "ruido", "microfone", "ouvido", "orelha", "almofada",
        "almofadas", "volume", "caixa", "speaker", "tws", "ows", "open", "ear",
        "auricular", "musica", "bateria", "pareamento", "pareou", "tune", "wh", "xm5",
        "conforto", "confortavel", "fio", "academia", "corrida", "caminhada", "exercicios",
    },
    "capinha_pelicula": {
        "capinha", "capinhas", "capa", "capas", "case", "silicone", "pelicula",
        "peliculas", "vidro", "temperado", "traseira", "bordas", "quinas",
        "camera", "aveludado", "transparente", "amarelou", "encaixe", "encaixou",
        "protege", "protecao", "botoes", "laterais", "celular", "iphone", "samsung",
        "xiaomi", "motorola", "smartphone", "aparelho",
    },
    "informatica_perifericos": {
        "teclado", "mouse", "monitor", "notebook", "laptop", "ssd", "memoria",
        "ram", "placa", "webcam", "roteador", "wifi", "hdmi", "cabo", "mousepad",
        "switch", "switches", "mecanico", "teclas", "sensor", "tela", "polegadas",
        "suporte", "desktop", "computador", "pc", "usb", "gamer", "dpi",
    },
    "relogio_smartwatch": {
        "relogio", "smartwatch", "pulseira", "pulso", "cardiaco", "passos",
        "gps", "notificacoes", "mostrador", "visor", "cronometro", "applewatch",
        "amazfit", "miband", "garmin", "pressao", "oximetro",
    },
    "eletrodomesticos_cozinha": {
        "liquidificador", "cafeteira", "fritadeira", "airfryer", "panela",
        "aspirador", "ventilador", "ferro", "vapor", "secador", "cabelo",
        "geladeira", "microondas", "fogao", "torradeira", "batedeira", "jarra",
        "cesto", "antiaderente", "potencia", "voltagem", "tomada", "assar",
        "cozinhou", "cafe", "vitamina", "agua", "garrafa", "termica",
    },
    "roupas_calcados": {
        "tenis", "sapato", "sandalia", "bota", "chinelo", "camiseta", "camisa",
        "jaqueta", "blusa", "calca", "vestido", "short", "bermuda", "meia",
        "tecido", "algodao", "costura", "tamanho", "numero", "lavagem",
        "encolheu", "manga", "mangas", "ombros", "solado", "amortecimento",
        "vestir", "roupa",
    },
    "carregador_energia": {
        "carregador", "turbo", "powerbank", "carregamento", "fonte", "tomada",
        "filtro", "linha", "fusivel", "volts", "watts", "carregou", "esquentar",
        "conector", "usbc", "lightning",
    },
    "casa_moveis": {
        "cadeira", "mesa", "travesseiro", "colchao", "lencol", "cortina",
        "tapete", "lampada", "luminaria", "escritorio", "lombar", "encosto",
        "montar", "manual", "tampo", "madeira", "quarto", "sala", "sofa",
    },
    "beleza_perfumaria": {
        "perfume", "colonia", "creme", "hidratante", "shampoo", "condicionador",
        "maquiagem", "batom", "base", "protetor", "solar", "pele", "oleosa",
        "fixacao", "cheiro", "fragrancia", "escova", "rosto", "serum",
    },
    "smartphones_tablets": {
        "iphone", "smartphone", "celular", "tablet", "ipad", "galaxy", "redmi",
        "poco", "256gb", "128gb", "512gb", "5g", "tela", "camera", "processador",
        "bateria", "desempenho", "android", "ios", "lacrado", "pro", "max",
    },
}

CATEGORY_LABELS_PT: dict[str, str] = {
    "audio_fones": "Áudio / Fones de Ouvido",
    "capinha_pelicula": "Capinhas / Películas de Celular",
    "informatica_perifericos": "Informática e Periféricos",
    "relogio_smartwatch": "Relógios / Smartwatches",
    "eletrodomesticos_cozinha": "Eletrodomésticos e Cozinha",
    "roupas_calcados": "Roupas e Calçados",
    "carregador_energia": "Carregadores e Energia",
    "casa_moveis": "Casa, Móveis e Decoração",
    "beleza_perfumaria": "Beleza e Perfumaria",
    "smartphones_tablets": "Smartphones e Tablets",
}

CLASS_LABELS_PT: dict[str, str] = {
    "legitimo": "Avaliação Legítima",
    "vazio_nao_testou": "Não Testou",
    "spam_bot": "Suspeito / Spam",
}

# Padrões regex para limpeza inteligente de copy-paste da Shopee / ML / Amazon / Magalu
SHOPEE_DATE_RE = re.compile(r"(20\d{2}-\d{2}-\d{2})(?:\s+(\d{2}:\d{2}))?")
BR_DATE_RE = re.compile(
    r"\b(\d{1,2})\s+(?:de\s+)?(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\.?\s+(?:de\s+)?(20\d{2})\b",
    re.IGNORECASE,
)
VARIATION_RE = re.compile(r"\|\s*varia[cç][aã]o\s*:", re.IGNORECASE)
SELLER_REPLY_RE = re.compile(r"^resposta\s+do\s+vendedor\s*:?$", re.IGNORECASE)
VIDEO_DURATION_RE = re.compile(r"^\d{1,2}:\d{2}$")
PURE_NUMBER_RE = re.compile(r"^\d{1,6}$")
RATING_SUMMARY_RE = re.compile(r"^\d+[.,]\d+\s+de\s+5$", re.IGNORECASE)
TOTAL_REVIEWS_HEADER_RE = re.compile(r"^(\d[\d.,]*)\s+avalia[cç][oõ]es?$", re.IGNORECASE)
ATTRIBUTE_LINE_RE = re.compile(
    r"^(conforto|volume|qualidade|tamanho|custo[- ]?benef[ií]cio|material|durabilidade|"
    r"parecido com o an[uú]ncio|desempenho|cor|bateria|som|entrega|embalagem|acabamento)\s*:\s*(.+)$",
    re.IGNORECASE,
)
UI_NOISE_EXACT: set[str] = {
    "avaliacoes do produto",
    "avaliacoes",
    "profile",
    "perfil",
    "foto do perfil",
    "util",
    "denunciar",
    "traduzir",
    "ver mais",
    "mostrar mais",
    "compra verificada",
    "esconder",
    "responder",
    "com midia",
    "com comentarios",
    "tudo",
    "mais recentes",
    "mais uteis",
}
USERNAME_HANDLE_RE = re.compile(r"^[A-Za-z0-9_.*-]{3,35}$")

MONTH_MAP_PT = {
    "jan": 1, "fev": 2, "mar": 3, "abr": 4, "mai": 5, "jun": 6,
    "jul": 7, "ago": 8, "set": 9, "out": 10, "nov": 11, "dez": 12,
}

# Aspectos positivos e sinais de problemas / ressalvas em avaliações reais
POSITIVE_ASPECTS: dict[str, tuple[str, ...]] = {
    "Conforto e Ergonomia": ("confortavel", "conforto", "macio", "macias", "nao aperta", "nao machuca", "nao sai", "encaixe", "encaixou"),
    "Qualidade de Áudio / Som": ("som limpo", "som bom", "som e muito bom", "volume bom", "volume perfeito", "audio", "graves", "cancelamento de ruido", "audicao"),
    "Custo-Benefício": ("valeu a pena", "vale a pena", "preco acessivel", "custo beneficio", "pelo valor", "pelo preco", "compensa"),
    "Entrega Rápida / Embalagem": ("chegou rapido", "bem rapido", "antes da data", "antes do prazo", "chegou certinho", "bem embalado"),
    "Autonomia de Bateria": ("bateria durou", "bateria aguenta", "carregamento rapido", "horas", "duas cargas"),
    "Acabamento e Resistência": ("resistente", "reforcado", "reforcadas", "bom acabamento", "tecido", "costura", "protege bem", "firme"),
    "Uso em Exercícios / Dia a Dia": ("academia", "corrida", "caminhada", "exercicios", "home office", "trabalho"),
}

NEGATIVE_PATTERNS: list[tuple[str, str]] = [
    (r"um lado .{0,20}mais alto|lado .{0,15}baixo|um lado n[aã]o funciona", "Desequilíbrio ou falha em um dos lados do fone"),
    (r"(?:volume|som).{0,25}(?:n[aã]o|n)\s+[eé]\s+(?:muito\s+)?alto|som\s+baixo|volume\s+baixo", "Volume relatado como moderado ou não muito alto"),
    (r"atras(?:ou|o)|demor(?:ou|ado)", "Relato de atraso ou demora na entrega"),
    (r"fr[aá]gil|quebr(?:ou|ado)|rach(?:ou|ado)|amassad", "Fragilidade ou avaria no material/estrutura"),
    (r"defeito|estrago|estragou|parou de funcionar|n[aã]o funciona|nao funciona|n[aã]o liga", "Defeito funcional ou produto parou de funcionar"),
    (r"falso|falsificad|r[eé]plica|pirata|n[aã]o [eé] original|nao e original", "Suspeita de falsificação ou produto não original"),
    (r"bateria .{0,20}(?:fraca|acaba r[aá]pido|dura pouco|descarrega)", "Bateria com baixa duração"),
    (r"esquent(?:a|ou)|cheiro de queimado", "Superaquecimento ou odor durante o uso"),
    (r"barulhent|ru[ií]do|chiado|abafado", "Ruído, chiado ou captação abafada"),
    (r"desconect|cai .{0,15}conex|falh(?:a|ando)", "Instabilidade ou quedas de conexão"),
    (r"(?:cabo|fio|suporte|estojo) .{0,25}(?:curto|grande|espa[cç]o|n[aã]o permite|simples)", "Limitação ergonômica ou acessório simples"),
    (r"diferente da foto|cor errada|tamanho errado|veio errado|outro produto", "Divergência entre o item recebido e o anunciado"),
]


class AnalyzeRequest(BaseModel):
    """Payload de entrada para auditoria de anúncio."""

    url: str = Field(..., min_length=8, max_length=2048, description="URL completa do anúncio")
    product_title: str = Field(..., min_length=2, max_length=300, description="Título do produto")
    store_rating: float = Field(..., ge=0.0, le=5.0, description="Nota exibida na loja (0 a 5)")
    reviews: list[str] = Field(..., min_length=1, max_length=5000, description="Linhas ou avaliações")
    total_store_reviews: int | None = Field(
        default=None,
        ge=1,
        le=10_000_000,
        description="Opcional: total de avaliações exibido na página da loja",
    )

    @field_validator("url")
    @classmethod
    def validate_url_protocol(cls, value: str) -> str:
        cleaned = value.strip()
        parsed = urlparse(cleaned)
        if parsed.scheme not in {"http", "https"}:
            raise ValueError("A URL deve começar obrigatoriamente com http:// ou https://")
        if not parsed.netloc or not parsed.hostname:
            raise ValueError("A URL informada não possui um domínio válido.")
        return cleaned

    @field_validator("product_title")
    @classmethod
    def validate_title(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Informe um título de produto válido.")
        return cleaned

    @field_validator("reviews")
    @classmethod
    def clean_reviews(cls, values: list[str]) -> list[str]:
        cleaned = [item.strip() for item in values if item and item.strip()]
        if not cleaned:
            raise ValueError("Informe pelo menos uma avaliação não vazia para análise.")
        return cleaned


class ParsedReview(BaseModel):
    """Avaliação estruturada após limpeza inteligente de copy-paste de marketplaces."""

    text: str
    author: str | None = None
    date: str | None = None
    variation: str | None = None


class ParsingSummary(BaseModel):
    raw_lines_count: int
    extracted_reviews_count: int
    noise_lines_ignored: int
    seller_replies_ignored: int
    marketplace_format_detected: bool


class SampleAssessment(BaseModel):
    analyzed_count: int
    total_store_reviews: int | None
    coverage_pct: float | None
    sample_level: Literal["pequena", "moderada", "robusta"]
    sample_label: str
    guidance: str


class AspectSummary(BaseModel):
    topic: str
    mentions: int


class ConHighlight(BaseModel):
    issue: str
    mentions: int
    example: str


class BehaviorSignals(BaseModel):
    duplicate_count: int
    avg_word_count: float
    verified_dates_count: int
    temporal_pattern: str
    temporal_suspicious: bool


class DeepReviewAnalysis(BaseModel):
    parsing_summary: ParsingSummary
    sample_assessment: SampleAssessment
    pros: list[AspectSummary]
    cons: list[ConHighlight]
    behavior_signals: BehaviorSignals


class AlertItem(BaseModel):
    """Sinal de alerta estruturado exibido no painel de resultados."""

    category: str
    severity: Literal["safe", "warning", "danger"]
    title: str
    description: str


class UrlAnalysisResult(BaseModel):
    status: Literal["seguro", "atencao", "perigo"]
    is_official: bool
    uses_https: bool
    domain: str
    risk_points: int
    summary: str
    alerts: list[str]


class ReviewPredictionItem(BaseModel):
    text: str
    author: str | None = None
    date: str | None = None
    variation: str | None = None
    predicted_class: Literal["legitimo", "vazio_nao_testou", "spam_bot"]
    label: str
    confidence: float
    probabilities: dict[str, float]


class ReviewsSummary(BaseModel):
    total: int
    real_count: int
    empty_count: int
    spam_count: int
    real_rate: float
    empty_rate: float
    spam_rate: float


class RecycledListingResult(BaseModel):
    is_recycled: bool
    severity: Literal["seguro", "atencao", "perigo"]
    similarity_score: float
    title_category: str | None
    dominant_review_category: str | None
    title_keywords: list[str]
    matched_keywords: list[str]
    top_review_terms: list[str]
    detected_mismatch_terms: list[str]
    explanation: str


class RatingAnalysisResult(BaseModel):
    store_rating: float
    recalculated_rating: float
    difference: float
    explanation: str


class AnalyzeResponse(BaseModel):
    overall_risk_score: int
    risk_level: Literal["baixo", "medio", "alto"]
    status_badge: str
    executive_summary: str
    url_analysis: UrlAnalysisResult
    recycled_listing: RecycledListingResult
    rating_analysis: RatingAnalysisResult
    reviews_summary: ReviewsSummary
    deep_analysis: DeepReviewAnalysis
    alerts: list[AlertItem]
    analyzed_reviews: list[ReviewPredictionItem]
    model_info: dict[str, Any] | None = None


def normalize_text(text: str) -> str:
    """Remove acentos, converte para minúsculas e mantém apenas caracteres alfanuméricos."""
    nfkd = unicodedata.normalize("NFKD", text.lower())
    without_accents = "".join(ch for ch in nfkd if not unicodedata.combining(ch))
    return re.sub(r"[^a-z0-9\s]", " ", without_accents)


def tokenize_keywords(text: str) -> list[str]:
    """Extrai palavras-chave relevantes removendo stopwords e termos genéricos."""
    normalized = normalize_text(text)
    return [tok for tok in normalized.split() if len(tok) >= 3 and tok not in STOPWORDS_PT]


def simple_stem(word: str) -> str:
    """Normalização simples de plural/sufixo em português para comparação de termos."""
    for suffix in ("inhas", "inhos", "inha", "inho", "oes", "aes", "eis", "es", "s"):
        if len(word) > len(suffix) + 3 and word.endswith(suffix):
            return word[: -len(suffix)]
    return word


def is_ip_address(hostname: str) -> bool:
    """Verifica se o hostname é um endereço IP literal."""
    try:
        ipaddress.ip_address(hostname)
        return True
    except ValueError:
        return False


def _is_ui_noise_line(line: str) -> bool:
    """Identifica linhas de interface copiadas acidentalmente de marketplaces."""
    norm = normalize_text(line).strip()
    if norm in UI_NOISE_EXACT:
        return True
    if VIDEO_DURATION_RE.match(line):
        return True
    if PURE_NUMBER_RE.match(line):
        return True
    if RATING_SUMMARY_RE.match(line):
        return True
    if TOTAL_REVIEWS_HEADER_RE.match(line):
        return True
    if re.match(r"^\d+\s+pessoas?\s+acharam\s+isso\s+[uú]til", line, re.IGNORECASE):
        return True
    return False


def _extract_date_and_variation(line: str) -> tuple[str | None, str | None]:
    """Extrai data ISO e variação de produto de uma linha de metadados da loja."""
    variation: str | None = None
    var_match = VARIATION_RE.search(line)
    if var_match:
        variation = line[var_match.end():].strip() or None

    iso_match = SHOPEE_DATE_RE.search(line)
    if iso_match:
        date_str = iso_match.group(1)
        time_str = iso_match.group(2)
        return (f"{date_str} {time_str}" if time_str else date_str), variation

    br_match = BR_DATE_RE.search(line)
    if br_match:
        day = int(br_match.group(1))
        month_key = br_match.group(2).lower()[:3]
        year = int(br_match.group(3))
        month = MONTH_MAP_PT.get(month_key)
        if month:
            return f"{year:04d}-{month:02d}-{day:02d}", variation

    return None, variation


def parse_marketplace_reviews(
    raw_lines: list[str],
) -> tuple[list[ParsedReview], ParsingSummary, int | None]:
    """
    Identifica automaticamente se o usuário colou avaliações brutas de um marketplace
    (Shopee, Mercado Livre, Amazon, Magalu), remove ruídos de interface e respostas do
    vendedor, e agrupa cada avaliação real de comprador em um único registro limpo.
    """
    lines = [line.strip() for line in raw_lines if line and line.strip()]
    raw_count = len(lines)

    # Detecta se o texto tem marcadores estruturais de copy-paste de marketplace
    date_hits = sum(1 for ln in lines if _extract_date_and_variation(ln)[0] is not None)
    seller_hits = sum(1 for ln in lines if SELLER_REPLY_RE.match(ln))
    attr_hits = sum(1 for ln in lines if ATTRIBUTE_LINE_RE.match(ln))
    noise_hits = sum(1 for ln in lines if _is_ui_noise_line(ln))

    marketplace_detected = (
        date_hits >= 1
        or seller_hits >= 1
        or (attr_hits >= 2 and noise_hits >= 1)
    )

    # Tenta capturar total de avaliações mencionado no cabeçalho (ex.: "55 avaliações")
    detected_total_hint: int | None = None
    for ln in lines[:5]:
        match_total = TOTAL_REVIEWS_HEADER_RE.match(ln)
        if match_total:
            digits = re.sub(r"[^\d]", "", match_total.group(1))
            if digits.isdigit():
                detected_total_hint = int(digits)
                break

    if not marketplace_detected:
        # Modo padrão: 1 comentário por linha (filtrando apenas números puros / timestamps acidentais)
        parsed = []
        ignored = 0
        for ln in lines:
            if VIDEO_DURATION_RE.match(ln) or PURE_NUMBER_RE.match(ln):
                ignored += 1
                continue
            parsed.append(ParsedReview(text=ln))

        if not parsed:
            parsed = [ParsedReview(text=ln) for ln in lines]
            ignored = 0

        summary = ParsingSummary(
            raw_lines_count=raw_count,
            extracted_reviews_count=len(parsed),
            noise_lines_ignored=ignored,
            seller_replies_ignored=0,
            marketplace_format_detected=False,
        )
        return parsed, summary, detected_total_hint

    # Modo inteligente de agrupamento por bloco de comprador (Shopee / ML / Amazon / Magalu)
    blocks: list[dict[str, Any]] = []
    current: dict[str, Any] | None = None
    pending_author: str | None = None
    in_seller_reply = False
    noise_ignored = 0
    seller_replies_ignored = 0

    def flush_current() -> None:
        nonlocal current
        if current and current["parts"]:
            blocks.append(current)
        current = None

    idx = 0
    while idx < len(lines):
        line = lines[idx]
        next_line = lines[idx + 1] if idx + 1 < len(lines) else None

        # 1. Cabeçalho de resposta do vendedor
        if SELLER_REPLY_RE.match(line):
            in_seller_reply = True
            seller_replies_ignored += 1
            noise_ignored += 1
            idx += 1
            continue

        # 2. Linha de data / variação marca início de uma avaliação de comprador
        date_val, var_val = _extract_date_and_variation(line)
        if date_val is not None or VARIATION_RE.search(line):
            in_seller_reply = False
            flush_current()
            current = {
                "author": pending_author,
                "date": date_val,
                "variation": var_val,
                "parts": [],
            }
            pending_author = None
            noise_ignored += 1
            idx += 1
            continue

        # 3. Lookahead: linha atual é o nome de usuário logo antes da linha de data/variação
        if next_line is not None:
            next_date, _ = _extract_date_and_variation(next_line)
            if (next_date is not None or VARIATION_RE.search(next_line)) and (
                USERNAME_HANDLE_RE.match(line) or len(line.split()) <= 3
            ):
                in_seller_reply = False
                pending_author = line
                noise_ignored += 1
                idx += 1
                continue

        # 4. Ruído puro de interface (curtidas, tempo de vídeo, "profile", "4.5 de 5", etc.)
        if _is_ui_noise_line(line):
            in_seller_reply = False
            noise_ignored += 1
            idx += 1
            continue

        # 5. Conteúdo da resposta do vendedor (descartado para não poluir a análise de compradores)
        if in_seller_reply:
            noise_ignored += 1
            # Após consumir o parágrafo da resposta do vendedor, encerra o estado caso a próxima não seja continuação
            in_seller_reply = False
            idx += 1
            continue

        # 6. Conteúdo real da avaliação do comprador
        if current is None:
            current = {
                "author": pending_author,
                "date": None,
                "variation": None,
                "parts": [],
            }
            pending_author = None

        current["parts"].append(line)
        idx += 1

    flush_current()

    parsed_reviews: list[ParsedReview] = []
    for block in blocks:
        # Junta atributos (ex.: Conforto: Perfeito) e corpo do texto com pontuação limpa
        formatted_parts: list[str] = []
        for part in block["parts"]:
            cleaned_part = part.strip()
            if not cleaned_part:
                continue
            if formatted_parts and not formatted_parts[-1].endswith((".", "!", "?", ";")):
                formatted_parts[-1] = formatted_parts[-1] + "."
            formatted_parts.append(cleaned_part)

        combined_text = " ".join(formatted_parts).strip()
        if combined_text:
            parsed_reviews.append(
                ParsedReview(
                    text=combined_text,
                    author=block["author"],
                    date=block["date"],
                    variation=block["variation"],
                )
            )

    # Fallback seguro se nenhum bloco tiver sido extraído
    if not parsed_reviews:
        parsed_reviews = [ParsedReview(text=ln) for ln in lines if not _is_ui_noise_line(ln)]
        if not parsed_reviews:
            parsed_reviews = [ParsedReview(text=ln) for ln in lines]

    summary = ParsingSummary(
        raw_lines_count=raw_count,
        extracted_reviews_count=len(parsed_reviews),
        noise_lines_ignored=noise_ignored,
        seller_replies_ignored=seller_replies_ignored,
        marketplace_format_detected=True,
    )
    return parsed_reviews, summary, detected_total_hint


def analyze_url(url: str) -> UrlAnalysisResult:
    """Executa auditoria heurística de segurança e detecção de phishing na URL."""
    parsed = urlparse(url)
    uses_https = parsed.scheme == "https"
    hostname = (parsed.hostname or "").lower().rstrip(".")
    risk_points = 0
    alerts: list[str] = []

    is_official = any(
        hostname == official or hostname.endswith(f".{official}")
        for official in OFFICIAL_DOMAINS
    )

    if not uses_https:
        risk_points += 35
        alerts.append("Conexão sem criptografia HTTPS (protocolo HTTP inseguro).")

    if "@" in url:
        risk_points += 35
        alerts.append("URL contém o símbolo '@', técnica comum para mascarar redirecionamentos maliciosos.")

    if is_ip_address(hostname):
        risk_points += 50
        alerts.append("O link utiliza endereço IP direto em vez de um domínio comercial registrado.")

    if "xn--" in hostname:
        risk_points += 40
        alerts.append("Domínio em Punycode detectado (possível ataque homográfico com caracteres falsificados).")

    if is_official:
        if uses_https and risk_points == 0:
            return UrlAnalysisResult(
                status="seguro",
                is_official=True,
                uses_https=True,
                domain=hostname,
                risk_points=0,
                summary=f"Domínio oficial verificado ({hostname}) operando com conexão HTTPS segura.",
                alerts=[],
            )
        status: Literal["seguro", "atencao", "perigo"] = "atencao" if risk_points < 55 else "perigo"
        return UrlAnalysisResult(
            status=status,
            is_official=True,
            uses_https=uses_https,
            domain=hostname,
            risk_points=min(risk_points, 100),
            summary=f"Domínio pertence a um marketplace conhecido ({hostname}), porém apresentou alerta de protocolo.",
            alerts=alerts,
        )

    matched_brands = [brand for brand in BRAND_KEYWORDS if brand in hostname]
    if matched_brands:
        risk_points += 55
        brands_str = ", ".join(sorted(set(matched_brands)))
        alerts.append(
            f"Possível clonagem de marca: o domínio '{hostname}' menciona '{brands_str}', "
            "mas não pertence ao endereço oficial."
        )
    else:
        base_host = hostname.removeprefix("www.")
        for official in OFFICIAL_DOMAINS:
            official_root = official.split(".")[0]
            host_root = base_host.split(".")[0]
            similarity = SequenceMatcher(None, host_root, official_root).ratio()
            if similarity >= 0.72 and host_root != official_root:
                risk_points += 50
                alerts.append(
                    f"Domínio suspeito de typosquatting: '{hostname}' é muito parecido com '{official}'."
                )
                break

    matched_tlds = [tld for tld in SUSPICIOUS_TLDS if hostname.endswith(tld)]
    if matched_tlds:
        risk_points += 30
        alerts.append(
            f"Extensão de domínio de alto risco ({matched_tlds[0]}), frequentemente usada em sites falsos."
        )

    hyphen_count = hostname.count("-")
    if hyphen_count >= 2:
        risk_points += 25
        alerts.append(
            f"Excesso de hífens no domínio ({hyphen_count} hífens), padrão típico de páginas de phishing."
        )
    elif hyphen_count == 1 and matched_brands:
        risk_points += 15
        alerts.append("Uso de hífen combinado com nome de grande varejista (forte indício de loja clonada).")

    lure_hits = [word for word in PHISHING_LURE_WORDS if word in hostname]
    if lure_hits:
        risk_points += 20
        alerts.append(
            f"Domínio utiliza termos de isca promocional ({', '.join(sorted(set(lure_hits)))})."
        )

    if len(hostname) > 40:
        risk_points += 15
        alerts.append("Nome de domínio anormalmente extenso, característica frequente em links fraudulentos.")

    if risk_points == 0:
        risk_points = 25
        alerts.append(
            f"O domínio '{hostname}' não está na lista dos principais marketplaces verificados. "
            "Confira CNPJ, reputação e selos antes de comprar."
        )

    risk_points = min(risk_points, 100)

    if risk_points >= 55:
        url_status: Literal["seguro", "atencao", "perigo"] = "perigo"
        summary = (
            f"Alto risco de phishing detectado em '{hostname}'. "
            "Evite informar dados pessoais ou efetuar pagamentos neste endereço."
        )
    elif risk_points >= 20:
        url_status = "atencao"
        summary = (
            f"Domínio '{hostname}' não é um marketplace oficial verificado e exige cautela redobrada."
        )
    else:
        url_status = "seguro"
        summary = f"Domínio '{hostname}' sem sinais imediatos de fraude."

    return UrlAnalysisResult(
        status=url_status,
        is_official=False,
        uses_https=uses_https,
        domain=hostname,
        risk_points=risk_points,
        summary=summary,
        alerts=alerts,
    )


def analyze_reviews_ml(
    parsed_reviews: list[ParsedReview], model: Any
) -> tuple[list[ReviewPredictionItem], ReviewsSummary]:
    """Classifica cada avaliação limpa com o modelo Scikit-Learn carregado."""
    texts = [item.text for item in parsed_reviews]
    proba_matrix = model.predict_proba(texts)
    raw_classes: list[str] = [str(c) for c in model.classes_]
    # Compatibilidade defensiva caso um modelo antigo tenha usado o rótulo "real"
    classes: list[str] = ["legitimo" if c == "real" else c for c in raw_classes]

    items: list[ReviewPredictionItem] = []
    counts = {"legitimo": 0, "vazio_nao_testou": 0, "spam_bot": 0}

    for parsed, probas in zip(parsed_reviews, proba_matrix):
        prob_map = {cls_name: round(float(prob) * 100, 1) for cls_name, prob in zip(classes, probas)}
        best_idx = int(probas.argmax())
        predicted_class = classes[best_idx]
        confidence = round(float(probas[best_idx]) * 100, 1)

        counts[predicted_class] = counts.get(predicted_class, 0) + 1

        items.append(
            ReviewPredictionItem(
                text=parsed.text,
                author=parsed.author,
                date=parsed.date,
                variation=parsed.variation,
                predicted_class=predicted_class,  # type: ignore[arg-type]
                label=CLASS_LABELS_PT.get(predicted_class, predicted_class),
                confidence=confidence,
                probabilities=prob_map,
            )
        )

    total = len(items)
    summary = ReviewsSummary(
        total=total,
        real_count=counts["legitimo"],
        empty_count=counts["vazio_nao_testou"],
        spam_count=counts["spam_bot"],
        real_rate=round((counts["legitimo"] / total) * 100, 1),
        empty_rate=round((counts["vazio_nao_testou"] / total) * 100, 1),
        spam_rate=round((counts["spam_bot"] / total) * 100, 1),
    )
    return items, summary


def analyze_deep_reviews(
    analyzed_reviews: list[ReviewPredictionItem],
    parsing_summary: ParsingSummary,
    total_store_reviews: int | None,
) -> DeepReviewAnalysis:
    """
    Executa auditoria profunda nas avaliações:
    - Suficiência estatística da amostra (para anúncios com centenas/milhares de vendas);
    - Extração de Prós (pontos elogiados) e Contras/Ressalvas (defeitos relatados);
    - Detecção de comentários duplicados e picos temporais suspeitos.
    """
    n = len(analyzed_reviews)

    # 1. Avaliação de suficiência amostral
    coverage_pct: float | None = None
    if total_store_reviews and total_store_reviews > 0:
        coverage_pct = round(min(100.0, (n / total_store_reviews) * 100.0), 2)

    if n >= 30:
        sample_level: Literal["pequena", "moderada", "robusta"] = "robusta"
        sample_label = "Amostra Robusta"
        guidance = (
            f"Foram auditadas {n} avaliações únicas — volume sólido para identificar padrões "
            "recorrentes de defeitos, robôs e consistência do anúncio."
        )
    elif n >= 10:
        sample_level = "moderada"
        sample_label = "Amostra Moderada"
        guidance = (
            f"Foram auditadas {n} avaliações únicas. Para produtos com milhares de vendas, "
            "vale complementar colando também comentários filtrados por 1 a 3 estrelas."
        )
    else:
        sample_level = "pequena"
        sample_label = "Amostra Inicial"
        if total_store_reviews and total_store_reviews >= 100:
            guidance = (
                f"Amostra de {n} avaliação(ões) frente a {total_store_reviews:,} na loja "
                f"({coverage_pct:.2f}%). Para uma auditoria mais completa em anúncios populares, "
                "cole de 15 a 30 comentários (misturando 5★, 3★ e 1★) ou importe um arquivo CSV/TXT."
            ).replace(",", ".")
        else:
            guidance = (
                f"Amostra inicial com {n} avaliação(ões) única(s). Em anúncios com muitas vendas, "
                "cole mais blocos da página (nosso limpador remove ruídos automaticamente) ou "
                "importe um arquivo .CSV/.TXT com até 5.000 comentários."
            )

    sample_assessment = SampleAssessment(
        analyzed_count=n,
        total_store_reviews=total_store_reviews,
        coverage_pct=coverage_pct,
        sample_level=sample_level,
        sample_label=sample_label,
        guidance=guidance,
    )

    # 2. Extração de Prós e Contras nas avaliações legítimas
    real_reviews = [r for r in analyzed_reviews if r.predicted_class == "legitimo"]
    target_reviews = real_reviews if real_reviews else analyzed_reviews

    pro_counts: Counter[str] = Counter()
    for review in target_reviews:
        norm = normalize_text(review.text)
        for topic, keywords in POSITIVE_ASPECTS.items():
            if any(kw in norm for kw in keywords):
                pro_counts[topic] += 1

    pros = [
        AspectSummary(topic=topic, mentions=count)
        for topic, count in pro_counts.most_common(6)
    ]

    cons_map: dict[str, dict[str, Any]] = {}
    for review in target_reviews:
        text_lower = review.text.lower()
        for pattern, issue_label in NEGATIVE_PATTERNS:
            if re.search(pattern, text_lower, re.IGNORECASE):
                entry = cons_map.setdefault(
                    issue_label,
                    {"mentions": 0, "example": review.text[:160]},
                )
                entry["mentions"] += 1

    cons = [
        ConHighlight(
            issue=issue,
            mentions=info["mentions"],
            example=info["example"] + ("..." if len(info["example"]) == 160 else ""),
        )
        for issue, info in sorted(cons_map.items(), key=lambda kv: kv[1]["mentions"], reverse=True)[:6]
    ]

    # 3. Sinais comportamentais: duplicatas quase idênticas e padrão temporal
    normalized_reviews = [normalize_text(r.text).strip() for r in analyzed_reviews]
    duplicate_indices: set[int] = set()
    if 2 <= n <= 400:
        try:
            vec = TfidfVectorizer(ngram_range=(1, 2), min_df=1)
            mat = vec.fit_transform(normalized_reviews)
            sim_mat = cosine_similarity(mat)
            for i in range(n):
                for j in range(i + 1, n):
                    if sim_mat[i, j] >= 0.88 and len(normalized_reviews[i]) >= 15:
                        duplicate_indices.add(j)
        except ValueError:
            pass
    elif n > 400:
        seen_exact: set[str] = set()
        for idx_r, norm_txt in enumerate(normalized_reviews):
            if len(norm_txt) >= 15 and norm_txt in seen_exact:
                duplicate_indices.add(idx_r)
            seen_exact.add(norm_txt)

    word_counts = [len(r.text.split()) for r in analyzed_reviews]
    avg_words = round(sum(word_counts) / max(len(word_counts), 1), 1)

    # Análise temporal das datas extraídas (se houver datas no copy-paste da loja)
    parsed_dates: list[datetime] = []
    for r in analyzed_reviews:
        if r.date:
            date_only = r.date.split()[0]
            try:
                parsed_dates.append(datetime.strptime(date_only, "%Y-%m-%d"))
            except ValueError:
                pass

    temporal_suspicious = False
    if len(parsed_dates) >= 3:
        day_counts = Counter(d.date() for d in parsed_dates)
        most_common_day_count = day_counts.most_common(1)[0][1]
        span_days = (max(parsed_dates) - min(parsed_dates)).days
        same_day_ratio = most_common_day_count / len(parsed_dates)

        if same_day_ratio >= 0.70 and most_common_day_count >= 4:
            temporal_suspicious = True
            temporal_pattern = (
                f"Alerta de pico artificial: {most_common_day_count} de {len(parsed_dates)} "
                "avaliações datadas foram publicadas no mesmo dia."
            )
        elif span_days >= 15:
            months = max(1, round(span_days / 30))
            temporal_pattern = (
                f"Distribuição orgânica: {len(parsed_dates)} avaliações com data espalhadas ao longo de "
                f"{span_days} dias (~{months} mês/meses), sem picos artificiais."
            )
        else:
            temporal_pattern = (
                f"{len(parsed_dates)} avaliações com data dentro de um intervalo de {span_days} dia(s)."
            )
    elif len(parsed_dates) > 0:
        temporal_pattern = (
            f"{len(parsed_dates)} avaliação(ões) com data identificada — insira mais avaliações datadas "
            "para análise de picos temporais."
        )
    else:
        temporal_pattern = (
            "Datas não detectadas no texto colado (cole o bloco completo da loja para ativar a "
            "detecção de picos de robôs por data)."
        )

    behavior_signals = BehaviorSignals(
        duplicate_count=len(duplicate_indices),
        avg_word_count=avg_words,
        verified_dates_count=len(parsed_dates),
        temporal_pattern=temporal_pattern,
        temporal_suspicious=temporal_suspicious,
    )

    return DeepReviewAnalysis(
        parsing_summary=parsing_summary,
        sample_assessment=sample_assessment,
        pros=pros,
        cons=cons,
        behavior_signals=behavior_signals,
    )


def score_categories(tokens: list[str]) -> dict[str, int]:
    """Pontua quais categorias de produto mais aparecem em uma lista de tokens."""
    stem_tokens = {simple_stem(tok) for tok in tokens}
    scores: dict[str, int] = {}
    for category, vocab in PRODUCT_CATEGORIES.items():
        vocab_stems = {simple_stem(v) for v in vocab}
        hits = sum(1 for tok in tokens if tok in vocab or simple_stem(tok) in vocab_stems)
        unique_hits = len(stem_tokens.intersection(vocab_stems))
        total_score = hits + unique_hits
        if total_score > 0:
            scores[category] = total_score
    return scores


def analyze_recycled_listing(
    product_title: str,
    analyzed_reviews: list[ReviewPredictionItem],
) -> RecycledListingResult:
    """
    Detecta golpe de anúncio reciclado (quando o vendedor troca o produto do anúncio
    mas mantém as avaliações antigas de outro item).
    """
    title_tokens = tokenize_keywords(product_title)
    title_stems = {simple_stem(tok) for tok in title_tokens}

    real_texts = [item.text for item in analyzed_reviews if item.predicted_class == "legitimo"]
    non_spam_texts = [item.text for item in analyzed_reviews if item.predicted_class != "spam_bot"]
    corpus_texts = real_texts if real_texts else (non_spam_texts or [item.text for item in analyzed_reviews])

    review_tokens: list[str] = []
    for text in corpus_texts:
        review_tokens.extend(tokenize_keywords(text))

    term_counts = Counter(review_tokens)
    top_review_terms = [term for term, _ in term_counts.most_common(8)]

    review_stems = {simple_stem(tok) for tok in review_tokens}
    matched_keywords = sorted(
        {tok for tok in title_tokens if tok in term_counts or simple_stem(tok) in review_stems}
    )

    title_cat_scores = score_categories(title_tokens)
    review_cat_scores = score_categories(review_tokens)

    title_cat_key = max(title_cat_scores, key=title_cat_scores.get) if title_cat_scores else None
    review_cat_key = max(review_cat_scores, key=review_cat_scores.get) if review_cat_scores else None

    title_category_label = CATEGORY_LABELS_PT.get(title_cat_key) if title_cat_key else None
    dominant_review_category_label = (
        CATEGORY_LABELS_PT.get(review_cat_key) if review_cat_key else None
    )

    expanded_title = normalize_text(product_title)
    if title_cat_key:
        expanded_title = f"{expanded_title} {' '.join(sorted(PRODUCT_CATEGORIES[title_cat_key]))}"

    reviews_joined = " ".join(normalize_text(text) for text in corpus_texts)
    tfidf_sim = 0.0
    if expanded_title.strip() and reviews_joined.strip():
        try:
            vec = TfidfVectorizer(ngram_range=(1, 2), min_df=1)
            matrix = vec.fit_transform([expanded_title, reviews_joined])
            tfidf_sim = float(cosine_similarity(matrix[0:1], matrix[1:2])[0][0])
        except ValueError:
            tfidf_sim = 0.0

    keyword_overlap = len(matched_keywords) / max(len(set(title_tokens)), 1)
    category_bonus = 0.30 if (title_cat_key and title_cat_key == review_cat_key) else 0.0
    raw_similarity = min(1.0, (tfidf_sim * 0.55) + (keyword_overlap * 0.45) + category_bonus)
    similarity_score = round(raw_similarity * 100, 1)

    if len(review_tokens) < 3:
        return RecycledListingResult(
            is_recycled=False,
            severity="atencao",
            similarity_score=similarity_score,
            title_category=title_category_label,
            dominant_review_category=dominant_review_category_label,
            title_keywords=list(dict.fromkeys(title_tokens))[:8],
            matched_keywords=matched_keywords,
            top_review_terms=top_review_terms,
            detected_mismatch_terms=[],
            explanation=(
                "Não há avaliações descritivas suficientes para confirmar se os comentários "
                "realmente correspondem ao produto anunciado."
            ),
        )

    is_category_conflict = False
    detected_mismatch_terms: list[str] = []

    if title_cat_key and review_cat_key and title_cat_key != review_cat_key:
        title_cat_mentions_in_reviews = review_cat_scores.get(title_cat_key, 0)
        dominant_review_score = review_cat_scores.get(review_cat_key, 0)

        if dominant_review_score >= 3 and dominant_review_score >= (title_cat_mentions_in_reviews * 2):
            is_category_conflict = True
            mismatch_vocab = PRODUCT_CATEGORIES[review_cat_key]
            mismatch_stems = {simple_stem(v) for v in mismatch_vocab}
            detected_mismatch_terms = [
                term
                for term, _ in term_counts.most_common(12)
                if (term in mismatch_vocab or simple_stem(term) in mismatch_stems)
                and simple_stem(term) not in title_stems
            ][:6]

    low_overlap_recycled = (
        len(real_texts) >= 2
        and len(title_tokens) >= 2
        and len(matched_keywords) == 0
        and similarity_score < 12.0
    )

    if is_category_conflict:
        adjusted_sim = round(min(similarity_score, 18.0), 1)
        terms_preview = ", ".join(detected_mismatch_terms[:5]) or ", ".join(top_review_terms[:5])
        return RecycledListingResult(
            is_recycled=True,
            severity="perigo",
            similarity_score=adjusted_sim,
            title_category=title_category_label,
            dominant_review_category=dominant_review_category_label,
            title_keywords=list(dict.fromkeys(title_tokens))[:8],
            matched_keywords=matched_keywords,
            top_review_terms=top_review_terms,
            detected_mismatch_terms=detected_mismatch_terms,
            explanation=(
                f"Forte indício de anúncio reciclado! O título anuncia '{title_category_label}', "
                f"mas as avaliações descrevem predominantemente '{dominant_review_category_label}' "
                f"(termos frequentes: {terms_preview})."
            ),
        )

    if low_overlap_recycled:
        return RecycledListingResult(
            is_recycled=True,
            severity="perigo",
            similarity_score=similarity_score,
            title_category=title_category_label,
            dominant_review_category=dominant_review_category_label,
            title_keywords=list(dict.fromkeys(title_tokens))[:8],
            matched_keywords=matched_keywords,
            top_review_terms=top_review_terms,
            detected_mismatch_terms=top_review_terms[:5],
            explanation=(
                "As avaliações analisadas não mencionam características compatíveis com o título "
                f"do anúncio (similaridade de apenas {similarity_score}%). Possível troca de produto."
            ),
        )

    if similarity_score < 22.0:
        return RecycledListingResult(
            is_recycled=False,
            severity="atencao",
            similarity_score=similarity_score,
            title_category=title_category_label,
            dominant_review_category=dominant_review_category_label,
            title_keywords=list(dict.fromkeys(title_tokens))[:8],
            matched_keywords=matched_keywords,
            top_review_terms=top_review_terms,
            detected_mismatch_terms=[],
            explanation=(
                f"Compatibilidade moderada/baixa ({similarity_score}%) entre o título e os comentários. "
                "Verifique fotos reais dos compradores antes de concluir a compra."
            ),
        )

    return RecycledListingResult(
        is_recycled=False,
        severity="seguro",
        similarity_score=similarity_score,
        title_category=title_category_label,
        dominant_review_category=dominant_review_category_label,
        title_keywords=list(dict.fromkeys(title_tokens))[:8],
        matched_keywords=matched_keywords,
        top_review_terms=top_review_terms,
        detected_mismatch_terms=[],
        explanation=(
            f"Os comentários estão alinhados ao produto anunciado (compatibilidade de {similarity_score}%), "
            "sem evidências de reciclagem de anúncio."
        ),
    )


def recalculate_rating(
    store_rating: float,
    reviews_summary: ReviewsSummary,
    url_analysis: UrlAnalysisResult,
    recycled_listing: RecycledListingResult,
    deep_analysis: DeepReviewAnalysis,
) -> RatingAnalysisResult:
    """Recalcula a nota real do anúncio descontando robôs, avaliações vazias e fraudes."""
    spam_ratio = reviews_summary.spam_rate / 100.0
    empty_ratio = reviews_summary.empty_rate / 100.0

    penalty = 0.0
    reasons: list[str] = []

    if spam_ratio > 0:
        penalty += spam_ratio * 2.3
        reasons.append(f"{reviews_summary.spam_rate:.0f}% de comentários de spam/robôs")

    if empty_ratio > 0:
        penalty += empty_ratio * 1.15
        reasons.append(f"{reviews_summary.empty_rate:.0f}% de avaliações vazias ('não testou')")

    if deep_analysis.behavior_signals.duplicate_count >= 2:
        dup_ratio = deep_analysis.behavior_signals.duplicate_count / max(reviews_summary.total, 1)
        penalty += min(1.0, dup_ratio * 1.5)
        reasons.append(f"{deep_analysis.behavior_signals.duplicate_count} comentários duplicados/repetidos")

    if recycled_listing.is_recycled:
        penalty += 1.7
        reasons.append("evidência de anúncio reciclado (produto trocado)")
    elif recycled_listing.severity == "atencao" and reviews_summary.real_count > 0:
        penalty += 0.35
        reasons.append("baixa correspondência textual entre título e comentários")

    if url_analysis.status == "perigo":
        penalty += 1.6
        reasons.append("alto risco de phishing no link da loja")
    elif url_analysis.status == "atencao":
        penalty += 0.3
        reasons.append("domínio fora da lista de marketplaces oficiais")

    recalculated = max(1.0, min(store_rating, store_rating - penalty))
    recalculated = round(recalculated, 1)
    difference = round(recalculated - store_rating, 1)

    if abs(difference) < 0.1:
        explanation = (
            "A nota exibida na loja está coerente com a auditoria de IA: "
            "as avaliações são majoritariamente legítimas e consistentes com o anúncio."
        )
    else:
        reasons_text = "; ".join(reasons)
        explanation = (
            f"Redução de {abs(difference):.1f} estrela(s) em relação à nota exibida na loja "
            f"devido a: {reasons_text}."
        )

    return RatingAnalysisResult(
        store_rating=round(store_rating, 1),
        recalculated_rating=recalculated,
        difference=difference,
        explanation=explanation,
    )


def build_risk_assessment(
    url_analysis: UrlAnalysisResult,
    recycled_listing: RecycledListingResult,
    reviews_summary: ReviewsSummary,
    rating_analysis: RatingAnalysisResult,
    deep_analysis: DeepReviewAnalysis,
) -> tuple[int, Literal["baixo", "medio", "alto"], str, str, list[AlertItem]]:
    """Consolida o Score de Risco Geral (%) e a lista detalhada de sinais de alerta."""
    dup_penalty = min(25.0, deep_analysis.behavior_signals.duplicate_count * 10.0)
    temporal_penalty = 20.0 if deep_analysis.behavior_signals.temporal_suspicious else 0.0

    review_risk = (reviews_summary.spam_rate * 0.85) + (reviews_summary.empty_rate * 0.35) + dup_penalty + temporal_penalty
    recycled_risk = (
        90.0 if recycled_listing.is_recycled else (30.0 if recycled_listing.severity == "atencao" else 0.0)
    )

    weighted_score = (
        (url_analysis.risk_points * 0.40)
        + (recycled_risk * 0.35)
        + (min(review_risk, 100.0) * 0.25)
    )

    if url_analysis.status == "perigo":
        weighted_score = max(weighted_score, 82.0 + min(16.0, reviews_summary.spam_rate * 0.16))
    if recycled_listing.is_recycled:
        weighted_score = max(
            weighted_score,
            78.0 + min(18.0, (reviews_summary.spam_rate * 0.15) + (reviews_summary.empty_rate * 0.08)),
        )
    if reviews_summary.spam_rate >= 60.0:
        weighted_score = max(weighted_score, 68.0)

    overall_risk = int(round(max(0.0, min(99.0, weighted_score))))

    if overall_risk >= 65:
        risk_level: Literal["baixo", "medio", "alto"] = "alto"
        status_badge = "Alto Risco de Golpe"
        executive_summary = (
            "Foram identificados fortes indícios de fraude neste anúncio. "
            "Não recomendamos concluir a compra sem verificação rigorosa."
        )
    elif overall_risk >= 31:
        risk_level = "medio"
        status_badge = "Atenção Recomendada"
        executive_summary = (
            "O anúncio apresenta sinais de alerta relevantes nas avaliações ou no domínio. "
            "Analise comentários com fotos reais antes de decidir."
        )
    else:
        risk_level = "baixo"
        status_badge = "Anúncio Confiável"
        executive_summary = (
            "Domínio verificado e avaliações consistentes com experiência real de compra. "
            "Baixo risco identificado pela auditoria de IA."
        )

    alerts: list[AlertItem] = []

    url_sev_map: dict[str, Literal["safe", "warning", "danger"]] = {
        "seguro": "safe",
        "atencao": "warning",
        "perigo": "danger",
    }
    url_desc = url_analysis.summary
    if url_analysis.alerts:
        url_desc = f"{url_analysis.summary} Detalhes: {' '.join(url_analysis.alerts)}"
    alerts.append(
        AlertItem(
            category="Segurança da URL",
            severity=url_sev_map[url_analysis.status],
            title=(
                "Domínio Oficial Seguro"
                if url_analysis.status == "seguro"
                else (
                    "Alerta Crítico de Phishing / Clonagem"
                    if url_analysis.status == "perigo"
                    else "Domínio Não Verificado / Atenção"
                )
            ),
            description=url_desc,
        )
    )

    recycled_sev_map: dict[str, Literal["safe", "warning", "danger"]] = {
        "seguro": "safe",
        "atencao": "warning",
        "perigo": "danger",
    }
    alerts.append(
        AlertItem(
            category="Compatibilidade do Produto",
            severity=recycled_sev_map[recycled_listing.severity],
            title=(
                "Golpe de Anúncio Reciclado Detectado"
                if recycled_listing.is_recycled
                else (
                    "Compatibilidade Inconclusiva"
                    if recycled_listing.severity == "atencao"
                    else "Avaliações Compatíveis com o Título"
                )
            ),
            description=recycled_listing.explanation,
        )
    )

    if reviews_summary.spam_rate >= 35.0 or deep_analysis.behavior_signals.temporal_suspicious:
        bot_severity: Literal["safe", "warning", "danger"] = "danger"
        bot_title = f"Alta Taxa de Robôs / Spam ({reviews_summary.spam_rate:.0f}%)"
    elif (
        reviews_summary.spam_rate > 0.0
        or reviews_summary.empty_rate >= 35.0
        or deep_analysis.behavior_signals.duplicate_count >= 2
    ):
        bot_severity = "warning"
        bot_title = (
            f"Presença de Avaliações Artificiais "
            f"({reviews_summary.spam_rate:.0f}% spam / {reviews_summary.empty_rate:.0f}% não testou)"
        )
    else:
        bot_severity = "safe"
        bot_title = f"Baixa Incidência de Robôs ({reviews_summary.real_rate:.0f}% reais)"

    alerts.append(
        AlertItem(
            category="Auditoria de Avaliações (IA)",
            severity=bot_severity,
            title=bot_title,
            description=(
                f"Das {reviews_summary.total} avaliações únicas auditadas: "
                f"{reviews_summary.real_count} opiniões reais, "
                f"{reviews_summary.empty_count} sem teste efetivo e "
                f"{reviews_summary.spam_count} suspeitas de robô ou spam. "
                f"Duplicatas detectadas: {deep_analysis.behavior_signals.duplicate_count}."
            ),
        )
    )

    drop = abs(rating_analysis.difference)
    if drop >= 1.5:
        rating_sev: Literal["safe", "warning", "danger"] = "danger"
        rating_title = f"Nota Inflada Artificialmente (-{drop:.1f} ★)"
    elif drop >= 0.4:
        rating_sev = "warning"
        rating_title = f"Leve Distorção na Nota Exibida (-{drop:.1f} ★)"
    else:
        rating_sev = "safe"
        rating_title = "Nota da Loja Consistente com a IA"

    alerts.append(
        AlertItem(
            category="Integridade da Nota",
            severity=rating_sev,
            title=rating_title,
            description=rating_analysis.explanation,
        )
    )

    return overall_risk, risk_level, status_badge, executive_summary, alerts


def _load_model_metadata(model: Any) -> dict[str, Any]:
    """Carrega os metadados do modelo de model_metadata.json ou infere a partir do pipeline."""
    if METADATA_PATH.exists():
        try:
            loaded = json.loads(METADATA_PATH.read_text(encoding="utf-8"))
            if isinstance(loaded, dict):
                return loaded
        except (OSError, json.JSONDecodeError) as exc:
            print(f"[FakeReview BR] AVISO: Erro ao ler {METADATA_PATH}: {exc}")

    classifier = None
    if hasattr(model, "named_steps"):
        classifier = model.named_steps.get("classifier")
    sklearn_class = type(classifier).__name__ if classifier is not None else type(model).__name__

    name_map = {
        "LogisticRegression": ("logistic_regression", "Regressão Logística"),
        "DecisionTreeClassifier": ("decision_tree", "Árvore de Decisão"),
    }
    alg_key, alg_name = name_map.get(sklearn_class, (sklearn_class.lower(), sklearn_class))

    return {
        "paradigm": "Aprendizado Supervisionado (Classificação)",
        "task": "Classificação Multiclasse de Avaliações (NLP pt-BR)",
        "algorithm_key": alg_key,
        "algorithm_name": alg_name,
        "sklearn_class": sklearn_class,
        "vectorizer": "TF-IDF (Palavras 1-2 n-grams + Caracteres 3-5 n-grams)",
        "classes": [str(c) for c in getattr(model, "classes_", [])],
        "dataset_size": None,
        "test_accuracy": None,
    }


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Carrega o modelo de Machine Learning e seus metadados na inicialização do servidor."""
    if MODEL_PATH.exists():
        model = joblib.load(MODEL_PATH)
        ml_state["model"] = model
        ml_state["metadata"] = _load_model_metadata(model)
        alg_name = ml_state["metadata"].get("algorithm_name", "Desconhecido")
        print(f"[FakeReview BR] Modelo de ML carregado com sucesso: {MODEL_PATH} ({alg_name})")
    else:
        ml_state["model"] = None
        ml_state["metadata"] = None
        print(
            f"[FakeReview BR] AVISO: Modelo não encontrado em {MODEL_PATH}. "
            "Execute 'python train_model.py' para gerar o arquivo."
        )
    yield
    ml_state["model"] = None
    ml_state["metadata"] = None


app = FastAPI(
    title="FakeReview BR API",
    description="API inteligente de detecção de links falsos (phishing), comentários de robôs e anúncios reciclados.",
    version="1.2.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check() -> dict[str, Any]:
    """Verifica a disponibilidade da API, do modelo de Machine Learning e seus metadados."""
    model = ml_state.get("model")
    metadata = ml_state.get("metadata")
    return {
        "status": "ok",
        "model_loaded": model is not None,
        "classes": [str(c) for c in model.classes_] if model is not None else [],
        "model_info": metadata,
    }


@app.get("/api/model-info")
def get_model_info() -> dict[str, Any]:
    """Retorna os metadados de Aprendizado Supervisionado (algoritmo, acurácia, dataset e comparação)."""
    metadata = ml_state.get("metadata")
    if ml_state.get("model") is None or metadata is None:
        raise HTTPException(
            status_code=503,
            detail=(
                "O modelo de Machine Learning (model_reviews.pkl) não está carregado. "
                "Execute 'python train_model.py' e reinicie o servidor."
            ),
        )
    return metadata


@app.post("/api/analyze", response_model=AnalyzeResponse)
def analyze_listing(payload: AnalyzeRequest) -> AnalyzeResponse:
    """Executa a auditoria completa de segurança e confiabilidade de um anúncio."""
    model = ml_state.get("model")
    if model is None:
        raise HTTPException(
            status_code=503,
            detail=(
                "O modelo de Machine Learning (model_reviews.pkl) não está carregado. "
                "Execute 'python train_model.py' e reinicie o servidor."
            ),
        )

    parsed_reviews, parsing_summary, detected_total = parse_marketplace_reviews(payload.reviews)
    effective_total_reviews = payload.total_store_reviews or detected_total

    url_analysis = analyze_url(payload.url)
    analyzed_reviews, reviews_summary = analyze_reviews_ml(parsed_reviews, model)
    recycled_listing = analyze_recycled_listing(payload.product_title, analyzed_reviews)
    deep_analysis = analyze_deep_reviews(
        analyzed_reviews=analyzed_reviews,
        parsing_summary=parsing_summary,
        total_store_reviews=effective_total_reviews,
    )
    rating_analysis = recalculate_rating(
        payload.store_rating, reviews_summary, url_analysis, recycled_listing, deep_analysis
    )
    (
        overall_risk_score,
        risk_level,
        status_badge,
        executive_summary,
        alerts,
    ) = build_risk_assessment(
        url_analysis=url_analysis,
        recycled_listing=recycled_listing,
        reviews_summary=reviews_summary,
        rating_analysis=rating_analysis,
        deep_analysis=deep_analysis,
    )

    return AnalyzeResponse(
        overall_risk_score=overall_risk_score,
        risk_level=risk_level,
        status_badge=status_badge,
        executive_summary=executive_summary,
        url_analysis=url_analysis,
        recycled_listing=recycled_listing,
        rating_analysis=rating_analysis,
        reviews_summary=reviews_summary,
        deep_analysis=deep_analysis,
        alerts=alerts,
        analyzed_reviews=analyzed_reviews,
        model_info=ml_state.get("metadata"),
    )


# Monta os arquivos estáticos do frontend (pasta public/ compatível com Firebase Hosting) na raiz
if PUBLIC_DIR.exists():
    app.mount("/", StaticFiles(directory=str(PUBLIC_DIR), html=True), name="public")
