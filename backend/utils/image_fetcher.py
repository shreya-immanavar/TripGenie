"""
image_fetcher.py
================
Image resolution priority (Wikipedia/Wikimedia are FREE & UNLIMITED):

  1. Cache hit              — instant, free
  2. Wikipedia REST API     — FREE, unlimited, best for Indian landmarks
  3. Wikimedia Commons      — FREE, unlimited, large photo library
  4. Unsplash Search API    — 50 req/hour quota — protected & used LAST
  5. Curated static photos  — guaranteed non-empty fallback

KEY FIX: Unsplash quota (50/hour) was being exhausted immediately.
Wikipedia/Wikimedia are now primary sources for all attraction types.
"""

import os
import re
import time
import hashlib
import requests

def safe_str(val) -> str:
    """Encodes non-ASCII characters into ascii representation to avoid terminal crashes."""
    return str(val).encode('ascii', errors='replace').decode('ascii')

# ── In-memory cache ────────────────────────────────────────────────────────────
_image_cache: dict = {}

def _cache_key(s: str) -> str:
    return hashlib.md5(s.lower().strip().encode()).hexdigest()


# ── Unsplash rate-limit tracker ────────────────────────────────────────────────
_unsplash_remaining = 50
_unsplash_reset_at  = 0

def _unsplash_ok() -> bool:
    global _unsplash_remaining, _unsplash_reset_at
    now = time.time()
    # Auto-recover when the reset window passes
    if now > _unsplash_reset_at and _unsplash_remaining == 0:
        _unsplash_remaining = 50
        print("[Unsplash] Quota assumed reset - re-enabling")
    return _unsplash_remaining > 2


# ── Wikipedia REST API (PRIMARY — FREE & UNLIMITED) ────────────────────────────
def get_wikipedia_image(place_name: str) -> str | None:
    """
    Fetch the best image from Wikipedia for a given place name.
    Uses the REST summary API which returns originalimage (full-res) or thumbnail.
    Completely FREE with no rate limits.

    Strategy: Try the exact place name first, then fall back to search.
    """
    try:
        # ── Fast path: direct page lookup by place name ────────────────────────
        encoded = requests.utils.quote(place_name.replace(" ", "_"))
        direct_url = f"https://en.wikipedia.org/api/rest_v1/page/summary/{encoded}"
        resp = requests.get(direct_url, timeout=1.2)
        if resp.status_code == 200:
            data = resp.json()
            img = (
                data.get("originalimage", {}).get("source") or
                data.get("thumbnail",     {}).get("source")
            )
            if img:
                img = re.sub(r'/\d+px-', '/1200px-', img)
                return img
    except Exception:
        pass
    return None


# ── Wikimedia Commons (SECONDARY — FREE & UNLIMITED) ──────────────────────────
def get_wikimedia_image(query: str) -> str | None:
    """
    Search Wikimedia Commons for a relevant photo.
    Free, unlimited — excellent coverage of Indian monuments, nature, food.
    """
    try:
        url = (
            "https://commons.wikimedia.org/w/api.php"
            "?action=query&generator=search&gsrnamespace=6"
            f"&gsrsearch={requests.utils.quote(query)}"
            "&gsrlimit=10&prop=imageinfo&iiprop=url&format=json"
        )
        resp = requests.get(url, timeout=1.2)
        if resp.status_code != 200:
            return None
        pages = resp.json().get("query", {}).get("pages", {})
        for page in sorted(pages.values(), key=lambda p: p.get("index", 999)):
            img_info = page.get("imageinfo", [{}])
            img_url = img_info[0].get("url", "") if img_info else ""
            if img_url and img_url.lower().endswith((".jpg", ".jpeg", ".png", ".webp")):
                # Skip tiny icons, flags, logos, maps
                lower = img_url.lower()
                if any(skip in lower for skip in ["flag", "logo", "icon", "map", "coat", "seal", "sign"]):
                    continue
                return img_url
    except Exception:
        pass
    return None


# ── Unsplash Search API (LAST RESORT — quota protected) ───────────────────────
def get_unsplash_search(query: str) -> str | None:
    """
    Search Unsplash API. Respects the 50 req/hour rate limit.
    Only called when Wikipedia & Wikimedia both return nothing.
    """
    global _unsplash_remaining, _unsplash_reset_at

    api_key = os.getenv("UNSPLASH_ACCESS_KEY")
    if not api_key or not _unsplash_ok():
        return None

    ck = _cache_key("unsplash:" + query)
    if ck in _image_cache:
        return _image_cache[ck]

    try:
        url = (
            "https://api.unsplash.com/search/photos"
            f"?query={requests.utils.quote(query)}"
            f"&orientation=landscape&per_page=3&client_id={api_key}"
        )
        resp = requests.get(url, timeout=1.2)

        # Track rate-limit headers
        remaining = resp.headers.get("X-Ratelimit-Remaining")
        if remaining is not None:
            _unsplash_remaining = int(remaining)
            if _unsplash_remaining < 5:
                print(f"[Unsplash] WARNING: only {_unsplash_remaining} requests left this hour")
        reset_h = resp.headers.get("X-Ratelimit-Reset")
        if reset_h:
            _unsplash_reset_at = int(reset_h)

        if resp.status_code == 200:
            results = resp.json().get("results", [])
            if results:
                img = results[0]["urls"]["regular"]
                _image_cache[ck] = img
                return img
        elif resp.status_code in (403, 429):
            _unsplash_remaining = 0
            _unsplash_reset_at = time.time() + 3600  # auto-recover after 1 hour
            print("[Unsplash] Rate limit hit - using Wikipedia/Wikimedia only until reset")

    except Exception as e:
        print(f"[Unsplash] Error: {e} - disabling Unsplash for 10 minutes to prevent cascading timeouts")
        _unsplash_remaining = 0
        _unsplash_reset_at = time.time() + 600
    return None


# ── Curated static fallbacks by category (guaranteed non-empty) ───────────────
CATEGORY_FALLBACKS = {
    "palace":     "https://images.unsplash.com/photo-1599413987323-b2b8c0d7d7af?w=1200&auto=format&fit=crop&q=80",
    "temple":     "https://images.unsplash.com/photo-1544735716-392fe2489ffa?w=1200&auto=format&fit=crop&q=80",
    "fort":       "https://images.unsplash.com/photo-1524492412937-b28074a5d7da?w=1200&auto=format&fit=crop&q=80",
    "museum":     "https://images.unsplash.com/photo-1555424221-250de2a343ad?w=1200&auto=format&fit=crop&q=80",
    "garden":     "https://images.unsplash.com/photo-1585320806297-9794b3e4eeae?w=1200&auto=format&fit=crop&q=80",
    "lake":       "https://images.unsplash.com/photo-1501854140801-50d01698950b?w=1200&auto=format&fit=crop&q=80",
    "waterfall":  "https://images.unsplash.com/photo-1433086966358-54859d0ed716?w=1200&auto=format&fit=crop&q=80",
    "mountain":   "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1200&auto=format&fit=crop&q=80",
    "beach":      "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1200&auto=format&fit=crop&q=80",
    "market":     "https://images.unsplash.com/photo-1555529669-e69e7aa0ba9a?w=1200&auto=format&fit=crop&q=80",
    "bazaar":     "https://images.unsplash.com/photo-1555529669-e69e7aa0ba9a?w=1200&auto=format&fit=crop&q=80",
    "wildlife":   "https://images.unsplash.com/photo-1564760055775-d63b17a55c44?w=1200&auto=format&fit=crop&q=80",
    "sanctuary":  "https://images.unsplash.com/photo-1564760055775-d63b17a55c44?w=1200&auto=format&fit=crop&q=80",
    "park":       "https://images.unsplash.com/photo-1519331379826-f10be5486c6f?w=1200&auto=format&fit=crop&q=80",
    "hills":      "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1200&auto=format&fit=crop&q=80",
    "zoo":        "https://images.unsplash.com/photo-1564760055775-d63b17a55c44?w=1200&auto=format&fit=crop&q=80",
    "street":     "https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?w=1200&auto=format&fit=crop&q=80",
    "food":       "https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=1200&auto=format&fit=crop&q=80",
    "restaurant": "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=1200&auto=format&fit=crop&q=80",
    "breakfast":  "https://images.unsplash.com/photo-1504754524776-8f4f37790ca0?w=1200&auto=format&fit=crop&q=80",
    "lunch":      "https://images.unsplash.com/photo-1585339523553-cb77c9c3e22e?w=1200&auto=format&fit=crop&q=80",
    "dinner":     "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=1200&auto=format&fit=crop&q=80",
    "snacks":     "https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=1200&auto=format&fit=crop&q=80",
    "hotel":      "https://images.unsplash.com/photo-1566073771259-6a8506099945?w=1200&auto=format&fit=crop&q=80",
    "default":    "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?w=1200&auto=format&fit=crop&q=80",
}

def _curated_fallback(query: str) -> str:
    q = query.lower()
    for keyword, url in CATEGORY_FALLBACKS.items():
        if keyword in q:
            return url
    return CATEGORY_FALLBACKS["default"]


# ── Main public function ───────────────────────────────────────────────────────
def get_place_image(query: str, activity_type: str = "", fallback: bool = True) -> str | None:
    """
    Resolve the best image URL for a place or activity.

    IMPORTANT: `query` should be the SHORT, CLEAN place name
    (e.g. "Mysore Palace" not "Mysore Palace Mysore India tourist").
    Shorter names work far better with Wikipedia direct lookup.

    Priority:
      1. Cache hit (instant)
      2. Wikipedia direct + search (FREE unlimited — primary for landmarks)
      3. Wikimedia Commons (FREE unlimited — great backup)
      4. Unsplash Search API (quota-limited — only when above fail)
      5. Curated static fallback (always returns something)
    """
    clean_query = query.strip()
    ck = _cache_key(clean_query + activity_type + str(fallback))

    if ck in _image_cache:
        return _image_cache[ck]

    result = None
    is_place = activity_type in ("attraction", "activity", "evening", "")

    # Fast path: immediately return high-quality curated images for all food and meals
    is_meal = activity_type == "meal" or any(w in clean_query.lower() for w in ["breakfast", "lunch", "dinner", "snack", "food", "caf", "restaurant", "dining"])
    if is_meal:
        result = _curated_fallback(f"{clean_query} {activity_type}")
        if result:
            _image_cache[ck] = result
            return result

    # Wikipedia and Wikimedia Commons are FREE & UNLIMITED. They provide the most relevant images.
    use_slow_sources = True

    # ── 1. Wikipedia (best for named landmarks) ──────────────────────────────
    if is_place and use_slow_sources:
        result = get_wikipedia_image(clean_query)
        if result:
            print(f"[Wiki] OK: {safe_str(clean_query[:55])}")

    # ── 2. Unsplash (quota-protected — only when wiki sources fail) ──────────
    if not result and _unsplash_ok():
        result = get_unsplash_search(clean_query)
        if result:
            print(f"[Unsplash] OK: {safe_str(clean_query[:55])}")

    # ── 4. Curated static fallback ───────────────────────────────────────────
    if not result and fallback:
        result = _curated_fallback(f"{clean_query} {activity_type}")
        print(f"[Fallback] OK: {safe_str(clean_query[:55])}")

    if result:
        _image_cache[ck] = result
    return result


# ── Backwards-compatible alias ─────────────────────────────────────────────────
def get_unsplash_image(query: str, activity_type: str = "") -> str:
    return get_place_image(query, activity_type)
