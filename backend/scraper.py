import httpx
from bs4 import BeautifulSoup
import json
import re
import logging
import random
from urllib.parse import urlparse
from datetime import datetime, timezone, timedelta

logger = logging.getLogger(__name__)

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
}

def normalize_url(url):
    url = url.strip().rstrip("/")
    if not url.startswith("http"):
        url = "https://" + url
    parsed = urlparse(url)
    base = f"{parsed.scheme}://{parsed.netloc}"
    # Handle substack.com/@slug URLs → convert to subdomain
    if "substack.com" in parsed.netloc and parsed.path.startswith("/@"):
        slug = parsed.path.split("/@")[1].split("/")[0].split("?")[0]
        return f"https://{slug}.substack.com"
    return base

def extract_slug(url):
    parsed = urlparse(normalize_url(url))
    host = parsed.netloc.replace("www.", "")
    if "substack.com" in host:
        return host.split(".")[0]
    return host.split(".")[0]

def get_substack_subdomain_url(url):
    """Get the xxx.substack.com URL for any Substack newsletter."""
    slug = extract_slug(url)
    return f"https://{slug}.substack.com"

def clean_name(name):
    """Remove common suffixes and clean newsletter names."""
    if not name:
        return name
    name = name.strip()
    for suffix in [" | Substack", " - Substack", " on Substack", " | Newsletter", " - Newsletter", " | by "]:
        idx = name.find(suffix)
        if idx > 0:
            name = name[:idx]
    # Remove leading/trailing pipes and dashes
    name = name.strip(" |-")
    return name.strip()

def parse_subscriber_text(text):
    patterns = [
        (r'([\d,]+(?:\.\d+)?)\s*million\s*(?:subscriber|reader|follower)', 1_000_000),
        (r'([\d,]+(?:\.\d+)?)\s*M\s*(?:subscriber|reader|follower)', 1_000_000),
        (r'([\d,]+(?:\.\d+)?)\s*[kK]\s*(?:subscriber|reader|follower)', 1_000),
        (r'([\d,]+)\s*(?:subscriber|reader|follower)', 1),
    ]
    for pattern, multiplier in patterns:
        match = re.search(pattern, text, re.IGNORECASE)
        if match:
            num_str = match.group(1).replace(",", "")
            return int(float(num_str) * multiplier)
    return 0

def extract_metadata_from_html(soup, html_text, final_url=""):
    data = {
        "name": "", "author_name": "", "description": "",
        "logo_url": "", "cover_image": "", "subscriber_count": 0, "homepage_url": final_url,
    }

    # 1. Structured data (ld+json)
    for script in soup.find_all("script", type="application/ld+json"):
        try:
            ld = json.loads(script.string)
            if isinstance(ld, list):
                ld = ld[0] if ld else {}
            if isinstance(ld, dict):
                if ld.get("@type") in ("WebSite", "Blog", "Organization", "NewsMediaOrganization", "WebPage"):
                    data["name"] = data["name"] or ld.get("name", "")
                    data["description"] = data["description"] or ld.get("description", "")
                if "author" in ld:
                    author = ld["author"]
                    if isinstance(author, dict):
                        data["author_name"] = data["author_name"] or author.get("name", "")
                    elif isinstance(author, list) and author:
                        data["author_name"] = data["author_name"] or author[0].get("name", "")
                if "image" in ld:
                    img = ld["image"]
                    data["logo_url"] = data["logo_url"] or (img if isinstance(img, str) else img.get("url", ""))
        except (json.JSONDecodeError, TypeError):
            pass

    # 2. Meta tags
    for prop, key in [("og:title", "name"), ("og:description", "description"), ("og:image", "cover_image")]:
        tag = soup.find("meta", property=prop)
        if tag and not data[key]:
            data[key] = tag.get("content", "")

    meta_author = soup.find("meta", attrs={"name": "author"})
    if meta_author and not data["author_name"]:
        data["author_name"] = meta_author.get("content", "")

    # 3. Title fallback
    if not data["name"]:
        title_tag = soup.find("title")
        if title_tag:
            data["name"] = title_tag.text.split("|")[0].split("-")[0].strip()

    # 4. Subscriber count from page text
    page_text = soup.get_text(" ", strip=True)
    data["subscriber_count"] = parse_subscriber_text(page_text)

    # 5. Author from byline
    if not data["author_name"]:
        for sel in [".byline-names", ".author-name", "[data-testid='author-name']"]:
            el = soup.select_one(sel)
            if el:
                data["author_name"] = el.get_text(strip=True)
                break

    # 6. Try embedded JSON in scripts for more data
    for script in soup.find_all("script"):
        if not script.string:
            continue
        txt = script.string
        # Look for publication data objects
        pub_matches = re.findall(r'"name"\s*:\s*"([^"]+)"[^}]*"subdomain"\s*:\s*"([^"]+)"', txt)
        for name_val, subdomain_val in pub_matches:
            if not data["name"] or len(name_val) < len(data["name"]):
                data["name"] = name_val
        # Subscriber count from JSON
        sub_match = re.search(r'"(?:subscribers?|subscriber_count|subscriberCount)"\s*:\s*(\d+)', txt)
        if sub_match:
            data["subscriber_count"] = max(data["subscriber_count"], int(sub_match.group(1)))

    # 7. Logo from favicon or profile image
    if not data["logo_url"]:
        favicon = soup.find("link", rel=lambda x: x and "icon" in str(x).lower())
        if favicon:
            data["logo_url"] = favicon.get("href", "")

    # Clean name
    data["name"] = clean_name(data["name"])

    return data


async def fetch_posts_via_api(client, base_url, limit=25):
    """Try the Substack archive API."""
    try:
        resp = await client.get(f"{base_url}/api/v1/archive", params={"offset": 0, "limit": limit, "sort": "new"}, timeout=15)
        if resp.status_code == 200:
            raw = resp.json()
            if isinstance(raw, list) and len(raw) > 0:
                posts = []
                for p in raw:
                    likes = p.get("reaction_count", 0) or p.get("like_count", 0) or 0
                    if isinstance(p.get("reactions"), dict):
                        likes = max(likes, sum(v for v in p["reactions"].values() if isinstance(v, (int, float))))
                    posts.append({
                        "title": clean_name(p.get("title", "Untitled")),
                        "subtitle": p.get("subtitle", "") or "",
                        "slug": p.get("slug", ""),
                        "published_at": p.get("post_date", ""),
                        "audience": p.get("audience", "everyone"),
                        "likes": likes,
                        "comments": p.get("comment_count", 0) or 0,
                        "word_count": p.get("wordcount", 0) or 0,
                        "canonical_url": p.get("canonical_url", ""),
                        "is_paid": p.get("audience", "") == "only_paid",
                    })
                return posts
    except Exception as e:
        logger.debug(f"Archive API failed for {base_url}: {e}")
    return []


async def fetch_posts_via_rss(client, base_url, limit=25):
    """Fallback: parse the RSS feed for posts."""
    try:
        resp = await client.get(f"{base_url}/feed", timeout=15)
        if resp.status_code != 200:
            return []

        soup = BeautifulSoup(resp.text, "xml")
        items = soup.find_all("item")
        posts = []
        for item in items[:limit]:
            title = item.find("title")
            link = item.find("link")
            pub_date = item.find("pubDate")
            description = item.find("description")
            enclosure = item.find("enclosure")

            # Parse date
            date_str = ""
            if pub_date and pub_date.text:
                try:
                    from email.utils import parsedate_to_datetime
                    dt = parsedate_to_datetime(pub_date.text)
                    date_str = dt.isoformat()
                except Exception:
                    date_str = pub_date.text

            # Estimate word count from description
            desc_text = ""
            if description:
                desc_soup = BeautifulSoup(description.text or "", "html.parser")
                desc_text = desc_soup.get_text(" ", strip=True)

            canonical = ""
            if link:
                canonical = link.text or (link.next_sibling.strip() if link.next_sibling else "")
            if not canonical and link and link.get("href"):
                canonical = link["href"]

            posts.append({
                "title": clean_name(title.text if title else "Untitled"),
                "subtitle": "",
                "slug": "",
                "published_at": date_str,
                "audience": "everyone",
                "likes": 0,
                "comments": 0,
                "word_count": len(desc_text.split()) if desc_text else 0,
                "canonical_url": canonical,
                "is_paid": False,
            })
        return posts
    except Exception as e:
        logger.debug(f"RSS feed failed for {base_url}: {e}")
    return []


async def fetch_posts(client, base_url, limit=25):
    """Fetch posts using multiple strategies."""
    # Strategy 1: Archive API on current URL
    posts = await fetch_posts_via_api(client, base_url, limit)
    if posts:
        return posts

    # Strategy 2: Try common URL variations for custom domains
    parsed = urlparse(base_url)
    host = parsed.netloc.replace("www.", "")
    slug = host.split(".")[0]

    if "substack.com" in host:
        # Try custom domain patterns
        for domain in [f"https://www.{slug}.com", f"https://{slug}.com"]:
            posts = await fetch_posts_via_api(client, domain, limit)
            if posts:
                return posts
    else:
        # Try the substack subdomain
        posts = await fetch_posts_via_api(client, f"https://{slug}.substack.com", limit)
        if posts:
            return posts

    # Strategy 3: RSS feed
    posts = await fetch_posts_via_rss(client, base_url, limit)
    if posts:
        return posts

    logger.warning(f"Could not fetch posts for {base_url}")
    return []


def find_recommendations_in_html(soup, base_url):
    recommendations = []
    seen_urls = set()
    for a_tag in soup.find_all("a", href=True):
        href = a_tag["href"]
        if not href or len(href) < 10:
            continue
        if "substack.com" in href and "/p/" not in href and "/s/" not in href and "/publish" not in href:
            parsed = urlparse(href)
            normalized = f"{parsed.scheme}://{parsed.netloc}"
            if normalized != base_url and normalized not in seen_urls and ".substack.com" in normalized:
                name = a_tag.get_text(strip=True)
                if name and 2 < len(name) < 100 and "substack" not in name.lower():
                    seen_urls.add(normalized)
                    recommendations.append({"name": clean_name(name), "url": normalized})
    return recommendations[:15]


async def fetch_recommendations_page(client, base_url):
    recs = []
    try:
        resp = await client.get(f"{base_url}/recommendations", timeout=10)
        if resp.status_code == 200:
            soup = BeautifulSoup(resp.text, "html.parser")
            recs = find_recommendations_in_html(soup, base_url)
    except Exception:
        pass
    return recs


def estimate_metrics_from_posts(posts, subscriber_count):
    if not posts:
        return {"avg_likes": 0, "avg_comments": 0, "posts_per_month": 0, "paid_ratio": 0, "total_engagement": 0, "avg_word_count": 0}
    total_likes = sum(p["likes"] for p in posts)
    total_comments = sum(p["comments"] for p in posts)
    paid_count = sum(1 for p in posts if p["is_paid"])
    avg_words = sum(p["word_count"] for p in posts) / len(posts)
    return {
        "avg_likes": round(total_likes / len(posts), 1),
        "avg_comments": round(total_comments / len(posts), 1),
        "posts_per_month": min(len(posts), 30),
        "paid_ratio": round(paid_count / len(posts) * 100, 1) if posts else 0,
        "total_engagement": total_likes + total_comments,
        "avg_word_count": round(avg_words),
    }


def generate_growth_data(final_count, months=12, monthly_rate=0.03):
    """Generate simulated growth data for charting."""
    data = []
    current = int(final_count / ((1 + monthly_rate) ** months))
    for i in range(months):
        month_date = datetime.now(timezone.utc) - timedelta(days=30 * (months - i))
        variation = random.uniform(-0.005, 0.012)
        current = int(current * (1 + monthly_rate + variation))
        data.append({"date": month_date.strftime("%Y-%m"), "subscribers": min(current, final_count)})
    data[-1]["subscribers"] = final_count
    return data


async def scrape_substack(url):
    """Main scraping function."""
    base_url = normalize_url(url)
    slug = extract_slug(url)
    subdomain_url = get_substack_subdomain_url(url)
    result = {
        "base_url": base_url, "slug": slug,
        "publication": {}, "posts": [], "recommendations": [], "metrics": {},
        "success": False, "error": None,
    }

    try:
        async with httpx.AsyncClient(follow_redirects=True, timeout=30, headers=HEADERS) as client:
            # Fetch the subdomain page first (most reliable for Substack data)
            resp = await client.get(subdomain_url, follow_redirects=False)
            main_soup = None

            # If subdomain redirects to substack.com/@xxx or custom domain, fetch that too
            if resp.status_code in (301, 302, 303, 307, 308):
                redirect_url = resp.headers.get("location", "")
                # Still fetch the subdomain page without redirect for metadata
                resp_no_redir = resp
                # Follow the redirect for the actual page
                resp = await client.get(redirect_url if redirect_url.startswith("http") else f"https://substack.com{redirect_url}")

            if resp.status_code != 200:
                # Try the original URL
                resp = await client.get(base_url)
                if resp.status_code != 200:
                    result["error"] = f"Failed to fetch page (HTTP {resp.status_code}). Check the URL."
                    return result

            final_url = str(resp.url).rstrip("/")
            soup = BeautifulSoup(resp.text, "html.parser")

            # Also try fetching the subdomain page if it's different (for better metadata)
            subdomain_soup = None
            if "substack.com/@" in final_url or ".substack.com" not in final_url:
                # Try custom domain for better metadata
                for custom_domain in [f"https://www.{slug}.com", f"https://{slug}.com"]:
                    try:
                        cd_resp = await client.get(custom_domain, timeout=10)
                        if cd_resp.status_code == 200 and len(cd_resp.text) > 1000:
                            subdomain_soup = BeautifulSoup(cd_resp.text, "html.parser")
                            break
                    except Exception:
                        pass

            # Extract metadata from the best available page
            best_soup = subdomain_soup or soup
            result["publication"] = extract_metadata_from_html(best_soup, best_soup.decode() if hasattr(best_soup, 'decode') else str(best_soup), final_url)
            result["publication"]["url"] = base_url
            result["publication"]["slug"] = slug

            # Fetch posts: try subdomain first, then final URL, then RSS
            result["posts"] = await fetch_posts(client, subdomain_url)
            if not result["posts"]:
                result["posts"] = await fetch_posts(client, final_url)
            if not result["posts"] and final_url != base_url:
                result["posts"] = await fetch_posts(client, base_url)

            # Find recommendations
            recs_page = await fetch_recommendations_page(client, subdomain_url)
            recs_html = find_recommendations_in_html(best_soup, base_url)
            seen = set()
            all_recs = []
            for r in recs_page + recs_html:
                if r["url"] not in seen:
                    seen.add(r["url"])
                    all_recs.append(r)
            result["recommendations"] = all_recs[:10]

            result["metrics"] = estimate_metrics_from_posts(result["posts"], result["publication"]["subscriber_count"])
            result["success"] = True

    except httpx.TimeoutException:
        result["error"] = "Request timed out. The newsletter page may be slow."
    except httpx.ConnectError:
        result["error"] = "Could not connect. Check the URL."
    except Exception as e:
        result["error"] = f"Scraping failed: {str(e)}"
        logger.error(f"Scrape error for {url}: {e}", exc_info=True)

    return result


async def scrape_basic_info(url):
    """Quick scrape for competitor data."""
    base_url = normalize_url(url)
    slug = extract_slug(url)
    subdomain_url = get_substack_subdomain_url(url)
    try:
        async with httpx.AsyncClient(follow_redirects=True, timeout=20, headers=HEADERS) as client:
            # Try subdomain first
            resp = await client.get(subdomain_url)
            final_url = str(resp.url).rstrip("/")

            # If redirected to profile page, try fetching subdomain without redirect
            best_text = resp.text
            if "substack.com/@" in final_url:
                try:
                    sub_resp = await client.get(subdomain_url, follow_redirects=False)
                    if sub_resp.status_code == 200:
                        best_text = sub_resp.text
                except Exception:
                    pass

            soup = BeautifulSoup(best_text, "html.parser")
            metadata = extract_metadata_from_html(soup, best_text, final_url)

            # Fetch posts via subdomain
            posts = await fetch_posts(client, subdomain_url, limit=10)
            if not posts and final_url != subdomain_url:
                posts = await fetch_posts(client, final_url, limit=10)

            metrics = estimate_metrics_from_posts(posts, metadata["subscriber_count"])
            return {
                "success": True,
                "publication": {**metadata, "url": base_url, "slug": slug},
                "posts": posts,
                "metrics": metrics,
            }
    except Exception as e:
        logger.warning(f"Basic scrape failed for {url}: {e}")
    return {"success": False, "publication": {"name": clean_name(slug), "url": base_url}, "posts": [], "metrics": {}}
