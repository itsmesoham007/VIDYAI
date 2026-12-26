"""
VidyAI — Real Image Search Service
Primary: Google Image Search via Serper.dev (SafeSearch strictly active for students)
Fallback: Wikimedia Commons API -> English Wikipedia pageimages API (free, no key needed)

Returns clean normalized results:
  [{ "title": str, "image_url": str, "thumbnail_url": str, "source": str, "link": str }]
"""

import os
import re
import time
import urllib.parse
from typing import Dict, Any, List, Optional, Tuple
import requests

from config import SERPER_API_KEY

_SERPER_ENDPOINT = "https://google.serper.dev/images"
_COMMONS_API = "https://commons.wikimedia.org/w/api.php"
_WIKIPEDIA_API = "https://en.wikipedia.org/w/api.php"
_USER_AGENT = "VidyAI-Education-Portal/2.0 (https://vidy-two.vercel.app)"

# Small in-memory TTL cache to save Serper quota & reduce Wikimedia throttling
_CACHE_TTL_SECONDS = 600
_CACHE_MAX_SIZE = 200
_SEARCH_CACHE: Dict[Tuple[str, int], Tuple[float, Dict[str, Any]]] = {}

_ALLOWED_RASTER_MIMES = {"image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif", "image/svg+xml"}

_DIAGRAM_SUBJECT_KEYWORDS = (
    "heart", "cell", "plant cell", "animal cell", "water cycle", "digestive", "respiratory",
    "excretory", "circulatory", "nervous", "reproductive", "neuron", "nephron", "kidney",
    "lungs", "brain", "eye", "ear", "skeleton", "flower", "leaf", "stomata", "photosynthesis",
    "mitosis", "meiosis", "dna", "atom", "circuit", "motor", "generator", "prism", "lens",
    "mirror", "food chain", "food web", "nitrogen cycle", "carbon cycle", "rock cycle",
    "soil profile", "volcano", "earthquake", "solar system", "eclipse", "moon phases",
    "life cycle", "butterfly", "frog", "amoeba", "paramecium", "bacteria", "virus",
    "human body", "teeth", "stomach", "liver",
)


def _clean_source_domain(url_or_source: str, fallback_link: str = "") -> str:
    raw = (url_or_source or "").strip()
    if raw and " " not in raw and "." in raw and "://" not in raw:
        return re.sub(r"^www\.", "", raw.lower())
    for candidate in (raw, fallback_link):
        if candidate and candidate.startswith(("http://", "https://")):
            try:
                host = urllib.parse.urlparse(candidate).netloc.lower()
                if host:
                    return re.sub(r"^www\.", "", host)
            except Exception:
                pass
    return raw or "web"


def _is_valid_http_url(url: Optional[str]) -> bool:
    if not url or not isinstance(url, str):
        return False
    low = url.strip().lower()
    return low.startswith("http://") or low.startswith("https://")


def _clean_filename_title(title: str) -> str:
    t = re.sub(r"^File:", "", (title or "").strip(), flags=re.I)
    t = re.sub(r"\.[a-z0-9]{2,5}$", "", t, flags=re.I)
    t = t.replace("_", " ")
    t = re.sub(r"\s+", " ", t).strip()
    return t or "Educational Image"


def extract_clean_image_query(raw_query: str) -> str:
    """
    Turns a conversational student request like 'make image of human heart' or
    'diagram of water cycle' into a clean Google Image Search query, appending
    'labeled diagram' for science/school diagram requests.
    """
    original = (raw_query or "").strip()
    if not original:
        return "educational science diagram"

    q_low = original.lower()
    explicit_diagram = any(w in q_low for w in ("diagram", "labeled", "labelled", "cross section", "cross-section", "chart", "structure of", "parts of", "cycle"))

    cleaned = original
    cleaned = re.sub(
        r"^(?:can you\s+|could you\s+|please\s+)?(?:make|create|generate|draw|show|display|paint|find|search|give)\s+(?:me\s+)?(?:a\s+|an\s+|some\s+)?(?:real\s+)?(?:image|images|picture|pictures|photo|photos|pic|pics|illustration|drawing|diagram|sketch|visual|chart)s?\s*(?:of|about|for|showing)?\s*",
        "",
        cleaned,
        flags=re.I,
    )
    cleaned = re.sub(r"^(?:image|images|picture|pictures|photo|photos|pic|pics|diagram|illustration|sketch)s?\s+(?:of|for|about)\s*", "", cleaned, flags=re.I)
    cleaned = re.sub(r"^(?:draw|paint|illustrate|sketch|show\s+me)\s+(?:a\s+|an\s+)?", "", cleaned, flags=re.I)
    cleaned = re.sub(r"\b(?:for\s+(?:gseb|class|std|standard|grade|school|biology|science|exam|board).*)$", "", cleaned, flags=re.I)
    cleaned = re.sub(r"\band\s+(?:explain|describe|tell\s+me|label|write).*$", "", cleaned, flags=re.I)
    cleaned = re.sub(r"^(?:a|an|the)\s+", "", cleaned, flags=re.I)
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" .!?,:;\"'")

    if not cleaned:
        cleaned = original[:80].strip()

    cleaned_low = cleaned.lower()
    mentions_science_diagram_topic = any(kw in cleaned_low for kw in _DIAGRAM_SUBJECT_KEYWORDS)

    if explicit_diagram or (mentions_science_diagram_topic and "photo" not in q_low and "real" not in q_low):
        if "diagram" not in cleaned_low:
            cleaned = f"{cleaned} labeled diagram"
        elif "labeled" not in cleaned_low and "labelled" not in cleaned_low:
            cleaned = f"{cleaned} labeled"

    return cleaned.strip()


def _search_serper(query: str, num: int, api_key: str) -> List[Dict[str, str]]:
    payload = {
        "q": query,
        "gl": "in",
        "hl": "en",
        "num": num,
        "safe": "active",
    }
    headers = {
        "X-API-KEY": api_key,
        "Content-Type": "application/json",
    }
    resp = requests.post(_SERPER_ENDPOINT, headers=headers, json=payload, timeout=12)
    if resp.status_code != 200:
        print(f"[ImageSearch] Serper returned HTTP {resp.status_code}: {resp.text[:200]}")
        return []

    data = resp.json()
    raw_items = data.get("images") or []
    results: List[Dict[str, str]] = []
    seen_urls = set()

    for item in raw_items:
        image_url = (item.get("imageUrl") or "").strip()
        thumb_url = (item.get("thumbnailUrl") or image_url).strip()
        link = (item.get("link") or image_url).strip()
        if not _is_valid_http_url(image_url):
            if _is_valid_http_url(thumb_url):
                image_url = thumb_url
            else:
                continue
        if image_url in seen_urls:
            continue
        seen_urls.add(image_url)

        results.append({
            "title": (item.get("title") or query).strip()[:160],
            "image_url": image_url,
            "thumbnail_url": thumb_url if _is_valid_http_url(thumb_url) else image_url,
            "source": _clean_source_domain(item.get("source") or item.get("domain") or "", link),
            "link": link if _is_valid_http_url(link) else image_url,
        })
        if len(results) >= num:
            break
    return results


def _query_wikimedia_commons(search_term: str, num: int) -> Tuple[List[Dict[str, str]], bool]:
    """Queries Wikimedia Commons API. Returns (results, was_busy)."""
    params = {
        "action": "query",
        "generator": "search",
        "gsrsearch": search_term,
        "gsrnamespace": "6",
        "gsrlimit": str(min(20, max(num * 3, 8))),
        "prop": "imageinfo",
        "iiprop": "url|mime|dimensions",
        "iiurlwidth": "800",
        "format": "json",
    }
    try:
        resp = requests.get(_COMMONS_API, params=params, headers={"User-Agent": _USER_AGENT}, timeout=12)
        if resp.status_code != 200:
            return [], resp.status_code in (429, 503)
        data = resp.json()
    except Exception as err:
        print(f"[ImageSearch] Wikimedia Commons request failed: {err}")
        return [], False

    if "error" in data:
        code = str((data.get("error") or {}).get("code") or "")
        print(f"[ImageSearch] Wikimedia Commons API note ({search_term!r}): {code}")
        return [], "busy" in code.lower() or "ratelimit" in code.lower()

    pages = list((data.get("query") or {}).get("pages", {}).values())
    pages.sort(key=lambda p: p.get("index", 999))

    results: List[Dict[str, str]] = []
    seen = set()
    for p in pages:
        title_raw = str(p.get("title") or "")
        low_title = title_raw.lower()
        if any(bad in low_title for bad in (".pdf", ".djvu", ".tif", ".tiff", ".ogv", ".webm", ".ogg", ".mp3", ".wav")):
            continue
        info = (p.get("imageinfo") or [{}])[0]
        mime = str(info.get("mime") or "").lower()
        if mime and mime not in _ALLOWED_RASTER_MIMES:
            continue

        orig_url = str(info.get("url") or "").strip()
        thumb_url = str(info.get("thumburl") or orig_url).strip()
        desc_url = str(info.get("descriptionurl") or orig_url).strip()

        # For SVGs, use Wikimedia's rasterized PNG thumbnail as image_url for crisp universal rendering
        display_url = thumb_url if mime == "image/svg+xml" and _is_valid_http_url(thumb_url) else orig_url
        if not _is_valid_http_url(display_url):
            continue
        if display_url in seen:
            continue
        seen.add(display_url)

        results.append({
            "title": _clean_filename_title(title_raw)[:160],
            "image_url": display_url,
            "thumbnail_url": thumb_url if _is_valid_http_url(thumb_url) else display_url,
            "source": "commons.wikimedia.org",
            "link": desc_url if _is_valid_http_url(desc_url) else display_url,
        })
        if len(results) >= num:
            break
    return results, False


def _query_wikipedia_pageimages(search_term: str, num: int) -> List[Dict[str, str]]:
    """Fallback using English Wikipedia article images if Commons search is busy."""
    params = {
        "action": "query",
        "generator": "search",
        "gsrsearch": search_term,
        "gsrlimit": str(min(15, max(num * 3, 8))),
        "prop": "pageimages|info",
        "piprop": "thumbnail|original",
        "pithumbsize": "800",
        "inprop": "url",
        "format": "json",
    }
    try:
        resp = requests.get(_WIKIPEDIA_API, params=params, headers={"User-Agent": _USER_AGENT}, timeout=12)
        if resp.status_code != 200:
            return []
        data = resp.json()
    except Exception as err:
        print(f"[ImageSearch] Wikipedia fallback failed: {err}")
        return []

    pages = list((data.get("query") or {}).get("pages", {}).values())
    pages.sort(key=lambda p: p.get("index", 999))

    results: List[Dict[str, str]] = []
    seen = set()
    for p in pages:
        thumb = (p.get("thumbnail") or {}).get("source") or ""
        orig = (p.get("original") or {}).get("source") or thumb
        if not _is_valid_http_url(thumb) and not _is_valid_http_url(orig):
            continue
        display_url = orig if _is_valid_http_url(orig) and not orig.lower().endswith((".tif", ".tiff")) else thumb
        thumb_url = thumb if _is_valid_http_url(thumb) else display_url
        if not display_url or display_url in seen:
            continue
        seen.add(display_url)
        link = str(p.get("fullurl") or display_url).strip()
        results.append({
            "title": str(p.get("title") or search_term).strip()[:160],
            "image_url": display_url,
            "thumbnail_url": thumb_url,
            "source": "en.wikipedia.org",
            "link": link if _is_valid_http_url(link) else display_url,
        })
        if len(results) >= num:
            break
    return results


def search_images(query: str, num: int = 4) -> Dict[str, Any]:
    """
    Searches Google Images via Serper.dev (SafeSearch active), falling back automatically
    to Wikimedia Commons API (and English Wikipedia pageimages if Commons is busy).
    """
    clean_q = re.sub(r"\s+", " ", (query or "").strip())
    if not clean_q:
        return {"success": True, "query": "", "provider": "none", "images": []}

    clamped_num = max(1, min(12, int(num or 4)))
    cache_key = (clean_q.lower(), clamped_num)
    now = time.time()

    cached = _SEARCH_CACHE.get(cache_key)
    if cached and (now - cached[0]) < _CACHE_TTL_SECONDS:
        return cached[1]

    images: List[Dict[str, str]] = []
    provider = "none"

    # 1. Primary: Google Image Search via Serper.dev (SafeSearch strictly active)
    serper_key = (os.getenv("SERPER_API_KEY") or SERPER_API_KEY or "").strip()
    if serper_key:
        try:
            images = _search_serper(clean_q, clamped_num, serper_key)
            if images:
                provider = "serper"
        except Exception as err:
            print(f"[ImageSearch] Serper error, falling back to Wikimedia Commons: {err}")

    # 2. Free Fallback: Wikimedia Commons API
    if not images:
        images, was_busy = _query_wikimedia_commons(clean_q, clamped_num)
        if not images and not was_busy:
            simplified = re.sub(r"\b(labeled|labelled|educational|school|hd|4k)\b", "", clean_q, flags=re.I)
            simplified = re.sub(r"\s+", " ", simplified).strip()
            if simplified and simplified.lower() != clean_q.lower():
                images, was_busy = _query_wikimedia_commons(simplified, clamped_num)
        if images:
            provider = "wikimedia"

    # 3. Secondary free fallback if Wikimedia Commons CirrusSearch is temporarily busy or empty
    if not images:
        simplified = re.sub(r"\b(labeled|labelled|diagram|photo|picture|image)\b", "", clean_q, flags=re.I)
        simplified = re.sub(r"\s+", " ", simplified).strip() or clean_q
        images = _query_wikipedia_pageimages(simplified, clamped_num)
        if images:
            provider = "wikipedia"

    result = {
        "success": True,
        "query": clean_q,
        "provider": provider,
        "images": images[:clamped_num],
    }

    if images:
        if len(_SEARCH_CACHE) >= _CACHE_MAX_SIZE:
            oldest_key = min(_SEARCH_CACHE.items(), key=lambda kv: kv[1][0])[0]
            _SEARCH_CACHE.pop(oldest_key, None)
        _SEARCH_CACHE[cache_key] = (now, result)

    return result
