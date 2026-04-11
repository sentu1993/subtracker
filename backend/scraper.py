import httpx
from bs4 import BeautifulSoup
import json
import re
import logging
from urllib.parse import urlparse

logger = logging.getLogger(__name__)

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
}


def normalize_url(url):
    """Normalize a Substack URL to its base form."""
    url = url.strip().rstrip("/")
    if not url.startswith("http"):
        url = "https://" + url
    parsed = urlparse(url)
    base = f"{parsed.scheme}://{parsed.netloc}"
    return base


def extract_slug(url):
    """Extract the newsletter slug from a Substack URL."""
    parsed = urlparse(normalize_url(url))
    host = parsed.netloc
    if "substack.com" in host:
        return host.split(".")[0]
    return host.replace("www.", "").split(".")[0]


def parse_subscriber_text(text):
    """Parse subscriber count from text like '2.5 million subscribers' or '100K subscribers'."""
    patterns = [
        (r'([\d,]+(?:\.\d+)?)\s*million\s*(?:subscriber|reader|follower)', 1_000_000),
        (r'([\d,]+(?:\.\d+)?)\s*M\s*(?:subscriber|reader|follower)', 1_000_000),
        (r'([\d,]+(?:\.\d+)?)\s*k\s*(?:subscriber|reader|follower)', 1_000, re.IGNORECASE),
        (r'([\d,]+(?:\.\d+)?)\s*K\s*(?:subscriber|reader|follower)', 1_000),
        (r'([\d,]+)\s*(?:subscriber|reader|follower)', 1),
    ]
    for pattern_info in patterns:
        if len(pattern_info) == 3:
            pattern, multiplier, flags = pattern_info
            match = re.search(pattern, text, flags)
        else:
            pattern, multiplier = pattern_info
            match = re.search(pattern, text, re.IGNORECASE)
        if match:
            num_str = match.group(1).replace(",", "")
            return int(float(num_str) * multiplier)
    return 0


def extract_metadata_from_html(soup, html_text):
    """Extract publication metadata from HTML."""
    data = {
        "name": "",
        "author_name": "",
        "description": "",
        "logo_url": "",
        "cover_image": "",
        "subscriber_count": 0,
        "homepage_url": "",
    }

    # 1. Try structured data (ld+json)
    for script in soup.find_all("script", type="application/ld+json"):
        try:
            ld = json.loads(script.string)
            if isinstance(ld, list):
                ld = ld[0]
            if isinstance(ld, dict):
                if ld.get("@type") in ("WebSite", "Blog", "Organization", "NewsMediaOrganization"):
                    data["name"] = ld.get("name", data["name"])
                    data["description"] = ld.get("description", data["description"])
                    data["homepage_url"] = ld.get("url", data["homepage_url"])
                if "author" in ld:
                    author = ld["author"]
                    if isinstance(author, dict):
                        data["author_name"] = author.get("name", "")
                    elif isinstance(author, list) and author:
                        data["author_name"] = author[0].get("name", "")
                if "image" in ld:
                    img = ld["image"]
                    if isinstance(img, str):
                        data["logo_url"] = img
                    elif isinstance(img, dict):
                        data["logo_url"] = img.get("url", "")
        except (json.JSONDecodeError, TypeError):
            pass

    # 2. Meta tags
    og_title = soup.find("meta", property="og:title")
    if og_title and not data["name"]:
        data["name"] = og_title.get("content", "")

    og_desc = soup.find("meta", property="og:description")
    if og_desc and not data["description"]:
        data["description"] = og_desc.get("content", "")

    og_image = soup.find("meta", property="og:image")
    if og_image:
        img_url = og_image.get("content", "")
        if not data["logo_url"]:
            data["logo_url"] = img_url
        data["cover_image"] = img_url

    meta_author = soup.find("meta", attrs={"name": "author"})
    if meta_author and not data["author_name"]:
        data["author_name"] = meta_author.get("content", "")

    # 3. Title tag fallback
    if not data["name"]:
        title_tag = soup.find("title")
        if title_tag:
            data["name"] = title_tag.text.split("|")[0].split("-")[0].strip()

    # 4. Subscriber count from page text
    page_text = soup.get_text(" ", strip=True)
    data["subscriber_count"] = parse_subscriber_text(page_text)

    # 5. Try to find author from byline elements
    if not data["author_name"]:
        for sel in [".byline-names", ".author-name", "[data-testid='author-name']", ".pencraft .author"]:
            el = soup.select_one(sel)
            if el:
                data["author_name"] = el.get_text(strip=True)
                break

    # 6. Look for embedded publication data in script tags
    for script in soup.find_all("script"):
        if not script.string:
            continue
        text = script.string
        # Look for window._preloads patterns
        if "publicationId" in text or '"name"' in text:
            # Try to find JSON objects with publication data
            json_patterns = re.findall(r'\{[^{}]*"name"\s*:\s*"[^"]+?"[^{}]*\}', text)
            for jp in json_patterns:
                try:
                    obj = json.loads(jp)
                    if "name" in obj and "subdomain" in obj:
                        data["name"] = obj.get("name", data["name"])
                        data["author_name"] = obj.get("author_name", data["author_name"]) or data["author_name"]
                        if obj.get("subscribers"):
                            data["subscriber_count"] = max(data["subscriber_count"], int(obj["subscribers"]))
                except:
                    pass

    return data


async def fetch_posts(client, base_url, limit=25):
    """Fetch posts from the Substack archive API."""
    posts = []
    try:
        resp = await client.get(
            f"{base_url}/api/v1/archive",
            params={"offset": 0, "limit": limit, "sort": "new"},
            timeout=15,
        )
        if resp.status_code == 200:
            raw = resp.json()
            for p in raw:
                likes = p.get("reaction_count", 0) or p.get("like_count", 0) or 0
                if isinstance(p.get("reactions"), dict):
                    likes = max(likes, sum(p["reactions"].values()))
                posts.append({
                    "title": p.get("title", "Untitled"),
                    "subtitle": p.get("subtitle", ""),
                    "slug": p.get("slug", ""),
                    "published_at": p.get("post_date", ""),
                    "audience": p.get("audience", "everyone"),
                    "likes": likes,
                    "comments": p.get("comment_count", 0) or 0,
                    "word_count": p.get("wordcount", 0) or 0,
                    "canonical_url": p.get("canonical_url", ""),
                    "is_paid": p.get("audience", "") == "only_paid",
                    "description": p.get("description", ""),
                })
    except Exception as e:
        logger.warning(f"Archive API failed for {base_url}: {e}")

    # Fallback: parse archive HTML if API failed
    if not posts:
        try:
            resp = await client.get(f"{base_url}/archive", timeout=15)
            if resp.status_code == 200:
                soup = BeautifulSoup(resp.text, "html.parser")
                for article in soup.find_all("article")[:limit]:
                    title_el = article.find(["h2", "h3", "a"])
                    title = title_el.get_text(strip=True) if title_el else "Untitled"
                    link_el = article.find("a", href=True)
                    url = link_el["href"] if link_el else ""
                    posts.append({
                        "title": title, "subtitle": "", "slug": "",
                        "published_at": "", "audience": "everyone",
                        "likes": 0, "comments": 0, "word_count": 0,
                        "canonical_url": url, "is_paid": False, "description": "",
                    })
        except Exception as e:
            logger.warning(f"Archive HTML fallback failed for {base_url}: {e}")

    return posts


def find_recommendations_in_html(soup, base_url):
    """Extract recommended newsletters from the page HTML."""
    recommendations = []
    seen_urls = set()

    # Look for recommendation links
    for a_tag in soup.find_all("a", href=True):
        href = a_tag["href"]
        if not href:
            continue
        # Match substack newsletter URLs
        if "substack.com" in href and "/p/" not in href and "/s/" not in href:
            parsed = urlparse(href)
            normalized = f"{parsed.scheme}://{parsed.netloc}"
            if normalized != base_url and normalized not in seen_urls and ".substack.com" in normalized:
                name = a_tag.get_text(strip=True)
                if name and 2 < len(name) < 100:
                    seen_urls.add(normalized)
                    recommendations.append({"name": name, "url": normalized})

    return recommendations[:15]


async def fetch_recommendations_page(client, base_url):
    """Try to fetch the dedicated recommendations page."""
    recs = []
    try:
        resp = await client.get(f"{base_url}/recommendations", timeout=10)
        if resp.status_code == 200:
            soup = BeautifulSoup(resp.text, "html.parser")
            recs = find_recommendations_in_html(soup, base_url)
    except Exception as e:
        logger.debug(f"Recommendations page not found for {base_url}: {e}")
    return recs


def estimate_metrics_from_posts(posts, subscriber_count):
    """Estimate newsletter metrics from post engagement data."""
    if not posts:
        return {"avg_likes": 0, "avg_comments": 0, "posts_per_month": 0, "paid_ratio": 0, "total_engagement": 0}

    total_likes = sum(p["likes"] for p in posts)
    total_comments = sum(p["comments"] for p in posts)
    paid_count = sum(1 for p in posts if p["is_paid"])
    avg_words = sum(p["word_count"] for p in posts) / len(posts) if posts else 0

    return {
        "avg_likes": round(total_likes / len(posts), 1) if posts else 0,
        "avg_comments": round(total_comments / len(posts), 1) if posts else 0,
        "posts_per_month": min(len(posts), 30),
        "paid_ratio": round(paid_count / len(posts) * 100, 1) if posts else 0,
        "total_engagement": total_likes + total_comments,
        "avg_word_count": round(avg_words),
    }


async def scrape_substack(url):
    """Main scraping function — scrapes a Substack newsletter and returns structured data."""
    base_url = normalize_url(url)
    slug = extract_slug(url)
    result = {
        "base_url": base_url,
        "slug": slug,
        "publication": {},
        "posts": [],
        "recommendations": [],
        "metrics": {},
        "success": False,
        "error": None,
    }

    try:
        async with httpx.AsyncClient(follow_redirects=True, timeout=30, headers=HEADERS) as client:
            # 1. Fetch main page
            resp = await client.get(base_url)
            if resp.status_code != 200:
                result["error"] = f"Failed to fetch page (HTTP {resp.status_code})"
                return result

            soup = BeautifulSoup(resp.text, "html.parser")

            # 2. Extract metadata
            result["publication"] = extract_metadata_from_html(soup, resp.text)
            result["publication"]["url"] = base_url
            result["publication"]["slug"] = slug

            # 3. Fetch posts
            result["posts"] = await fetch_posts(client, base_url)

            # 4. Find recommendations
            recs_from_page = find_recommendations_in_html(soup, base_url)
            recs_from_dedicated = await fetch_recommendations_page(client, base_url)

            # Merge, dedup
            seen = set()
            all_recs = []
            for r in recs_from_dedicated + recs_from_page:
                key = r["url"]
                if key not in seen:
                    seen.add(key)
                    all_recs.append(r)
            result["recommendations"] = all_recs[:10]

            # 5. Estimate metrics
            result["metrics"] = estimate_metrics_from_posts(
                result["posts"], result["publication"]["subscriber_count"]
            )

            result["success"] = True

    except httpx.TimeoutException:
        result["error"] = "Request timed out. The newsletter page may be slow or unavailable."
    except httpx.ConnectError:
        result["error"] = "Could not connect. Please check the URL."
    except Exception as e:
        result["error"] = f"Scraping failed: {str(e)}"
        logger.error(f"Scrape error for {url}: {e}", exc_info=True)

    return result


async def scrape_basic_info(url):
    """Quick scrape — just gets publication name, description, subscriber count."""
    base_url = normalize_url(url)
    try:
        async with httpx.AsyncClient(follow_redirects=True, timeout=15, headers=HEADERS) as client:
            resp = await client.get(base_url)
            if resp.status_code == 200:
                soup = BeautifulSoup(resp.text, "html.parser")
                metadata = extract_metadata_from_html(soup, resp.text)
                posts = await fetch_posts(client, base_url, limit=10)
                metrics = estimate_metrics_from_posts(posts, metadata["subscriber_count"])
                return {
                    "success": True,
                    "publication": {**metadata, "url": base_url, "slug": extract_slug(url)},
                    "posts": posts,
                    "metrics": metrics,
                }
    except Exception as e:
        logger.warning(f"Basic scrape failed for {url}: {e}")
    return {"success": False, "publication": {"name": extract_slug(url), "url": base_url}, "posts": [], "metrics": {}}
