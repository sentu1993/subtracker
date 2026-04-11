from fastapi import FastAPI, APIRouter, Query, HTTPException, Header, Depends
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import uuid
import random
from datetime import datetime, timezone, timedelta
from typing import List, Optional
from pydantic import BaseModel, Field, ConfigDict
from pathlib import Path
from scraper import scrape_substack, scrape_basic_info, normalize_url, extract_slug
from analyzer import analyze_newsletter

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")

# Logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# --- Constants ---
AVATARS = [
    "https://images.unsplash.com/flagged/photo-1579967353707-713ede7a3bba?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDQ2Mzl8MHwxfHNlYXJjaHwxfHxwcm9mZXNzaW9uYWwlMjBoZWFkc2hvdCUyMHByb2ZpbGV8ZW58MHx8fHwxNzc1ODk1ODQwfDA&ixlib=rb-4.1.0&q=85",
    "https://images.unsplash.com/photo-1655249481446-25d575f1c054?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDQ2Mzl8MHwxfHNlYXJjaHwzfHxwcm9mZXNzaW9uYWwlMjBoZWFkc2hvdCUyMHByb2ZpbGV8ZW58MHx8fHwxNzc1ODk1ODQwfDA&ixlib=rb-4.1.0&q=85",
    "https://images.unsplash.com/photo-1652471943570-f3590a4e52ed?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDQ2Mzl8MHwxfHNlYXJjaHw0fHxwcm9mZXNzaW9uYWwlMjBoZWFkc2hvdCUyMHByb2ZpbGV8ZW58MHx8fHwxNzc1ODk1ODQwfDA&ixlib=rb-4.1.0&q=85",
    "https://images.unsplash.com/photo-1655249493799-9cee4fe983bb?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDQ2Mzl8MHwxfHNlYXJjaHwyfHxwcm9mZXNzaW9uYWwlMjBoZWFkc2hvdCUyMHByb2ZpbGV8ZW58MHx8fHwxNzc1ODk1ODQwfDA&ixlib=rb-4.1.0&q=85",
]
COVER_IMG = "https://static.prod-images.emergentagent.com/jobs/29ea7212-7619-4f90-a47f-771c1f12b47f/images/17d9f871f11b4e65ebab923533bfcb3ecb791a947c6860e894847249118d6488.png"

# --- Pydantic Models ---
class AccountCreate(BaseModel):
    name: str
    slug: str
    author_name: str
    description: str = ""
    category: str = "Business & Tech"
    subscriber_count: int = 0
    is_primary: bool = False

class TrackRequest(BaseModel):
    url: str

# --- Session Dependency ---
async def get_session(x_session_id: str = Header(default=None)):
    if not x_session_id:
        raise HTTPException(status_code=400, detail="X-Session-ID header required")
    return x_session_id

# --- Helpers ---
def gen_id():
    return str(uuid.uuid4())

def generate_growth_data(final_count, months=12, monthly_rate=0.03):
    data = []
    current = int(final_count / ((1 + monthly_rate) ** months))
    for i in range(months):
        month_date = datetime.now(timezone.utc) - timedelta(days=30 * (months - i))
        variation = random.uniform(-0.005, 0.012)
        current = int(current * (1 + monthly_rate + variation))
        data.append({"date": month_date.strftime("%Y-%m"), "subscribers": min(current, final_count)})
    data[-1]["subscribers"] = final_count
    return data

def make_account(name, slug, author, desc, cat, subs, paid_pct, open_rate, click_rate, engagement, growth, posts_mo, is_primary, avatar_idx):
    paid = int(subs * paid_pct)
    free = subs - paid
    return {
        "id": gen_id(), "name": name, "slug": slug,
        "url": f"https://{slug}.substack.com",
        "author_name": author, "author_avatar": AVATARS[avatar_idx % len(AVATARS)],
        "cover_image": COVER_IMG, "description": desc, "category": cat,
        "subscriber_count": subs, "free_subscribers": free, "paid_subscribers": paid,
        "monthly_revenue_estimate": round(paid * 5.0, 2),
        "posts_per_month": posts_mo, "avg_open_rate": open_rate, "avg_click_rate": click_rate,
        "engagement_score": engagement, "growth_rate": growth, "is_primary": is_primary,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "growth_data": generate_growth_data(subs, monthly_rate=growth / 100),
    }

def make_post(account_id, account_name, title, subtitle, days_ago, likes, comments, shares, open_rate, click_rate, words, is_paid, engagement):
    pub = datetime.now(timezone.utc) - timedelta(days=days_ago)
    return {
        "id": gen_id(), "account_id": account_id, "account_name": account_name,
        "title": title, "subtitle": subtitle,
        "url": f"https://example.substack.com/p/{title.lower().replace(' ', '-')[:30]}",
        "published_at": pub.isoformat(),
        "likes": likes, "comments": comments, "shares": shares,
        "open_rate": open_rate, "click_rate": click_rate,
        "word_count": words, "reading_time": max(1, words // 250),
        "is_paid": is_paid, "engagement_score": engagement,
    }

# --- Seed Data ---
NEWSLETTER_SPECS = [
    ("The Hustle", "thehustle", "Sam Parr", "Business and tech news in 5 minutes or less", "Business & Tech", 2500000, 0.06, 42.5, 8.2, 87.0, 3.2, 22, True, 0),
    ("Morning Brew", "morningbrew", "Alex Lieberman", "Become smarter in 5 minutes with daily business news", "Business & Tech", 4000000, 0.04, 40.0, 7.5, 85.0, 2.8, 24, False, 1),
    ("Lenny's Newsletter", "lennysnewsletter", "Lenny Rachitsky", "Product management and growth advice from an ex-Airbnb PM", "Product & Growth", 700000, 0.12, 55.0, 12.1, 94.0, 4.5, 4, False, 2),
    ("Stratechery", "stratechery", "Ben Thompson", "Deep analysis of tech strategy and business models", "Tech Strategy", 200000, 0.25, 62.0, 15.3, 96.0, 2.1, 8, False, 3),
    ("Not Boring", "notboring", "Packy McCormick", "Making business strategy entertaining and accessible", "Business & Tech", 250000, 0.10, 48.0, 10.5, 91.0, 5.8, 6, False, 0),
    ("The Generalist", "generalist", "Mario Gabriele", "In-depth company analyses and market breakdowns", "Business & Tech", 90000, 0.14, 52.0, 11.0, 89.0, 6.2, 4, False, 1),
    ("Milk Road", "milkroad", "Shaan Puri", "Daily crypto and Web3 insights in 5 minutes", "Crypto & Finance", 250000, 0.08, 44.0, 9.0, 82.0, 4.1, 20, False, 2),
    ("The Profile", "theprofile", "Polina Marinova Pompliano", "Stories of the most interesting people and companies", "Business & Leadership", 120000, 0.09, 50.0, 10.2, 88.0, 3.5, 4, False, 3),
]

POST_TITLES = {
    "The Hustle": [
        ("How This 23-Year-Old Built a $100M Business", "The untold story of a viral startup", 3, 1250, 340, 89, 45.2, 9.1, 1200, False, 92),
        ("The $50B Market Nobody's Talking About", "An underrated industry is exploding", 7, 980, 220, 67, 43.0, 8.5, 1100, False, 88),
        ("Why Big Tech is Betting on Small Towns", "Remote work is reshaping real estate", 12, 1100, 280, 78, 44.1, 8.8, 1300, False, 90),
        ("Inside the Booming AI Chip Market", "Nvidia isn't the only player anymore", 18, 1500, 410, 102, 46.5, 9.5, 1400, False, 95),
        ("The Hidden Economics of Food Delivery", "Why your $15 burrito costs $30", 24, 870, 190, 55, 41.0, 7.8, 1050, False, 84),
    ],
    "Morning Brew": [
        ("Tesla's Bold New Strategy", "Elon's pivot nobody expected", 2, 1800, 520, 145, 42.0, 8.0, 900, False, 89),
        ("The Coffee Industry's $200B Problem", "Climate change meets your morning cup", 6, 1400, 380, 110, 41.5, 7.7, 850, False, 86),
        ("Why Remote Work is Here to Stay", "The data is in and it's definitive", 11, 2100, 610, 180, 43.5, 8.3, 1000, False, 91),
        ("Wall Street's AI Revolution", "Trading floors go fully automated", 16, 1600, 440, 125, 40.8, 7.5, 950, False, 87),
        ("The Future of Digital Banking", "Neobanks are eating traditional finance", 22, 1200, 320, 90, 39.5, 7.2, 880, False, 83),
    ],
    "Lenny's Newsletter": [
        ("How to Nail Product-Market Fit", "A framework that actually works", 5, 2500, 890, 320, 58.0, 14.2, 3500, False, 97),
        ("The Art of Saying No to Features", "Prioritization for product managers", 14, 2100, 750, 280, 56.5, 13.5, 3200, False, 95),
        ("Growth Loops That Scale", "Compounding growth strategies from Airbnb", 21, 1900, 680, 240, 55.0, 12.8, 3000, True, 93),
        ("How Spotify Builds Products", "Inside one of the best product orgs", 28, 2300, 820, 300, 57.0, 13.8, 3400, True, 96),
    ],
    "Stratechery": [
        ("Apple's Services Inflection Point", "Why hardware is becoming the loss leader", 4, 800, 350, 120, 64.0, 16.5, 4500, True, 98),
        ("The AI Platform Shift", "Comparing this to mobile and cloud", 10, 900, 400, 140, 63.0, 16.0, 5000, True, 97),
        ("Microsoft's GitHub Strategy", "Developer platforms as moats", 17, 750, 320, 110, 61.5, 15.2, 4200, True, 95),
        ("Aggregation Theory Revisited", "How the framework applies to AI", 25, 850, 380, 130, 62.5, 15.8, 4800, True, 96),
    ],
    "Not Boring": [
        ("The Bull Case for Nuclear Energy", "Why atoms beat electrons", 3, 1400, 480, 160, 49.5, 11.2, 5500, False, 93),
        ("India's $10T Opportunity", "The next economic superpower in detail", 9, 1200, 420, 140, 48.0, 10.8, 6000, False, 91),
        ("SpaceX and the Business of Mars", "Elon's most ambitious company", 15, 1600, 550, 190, 50.0, 11.5, 5800, False, 94),
        ("The Fintech Unbundling Thesis", "Why every company is a fintech company", 23, 1100, 380, 125, 47.0, 10.2, 5200, False, 89),
    ],
    "The Generalist": [
        ("Stripe: The Internet's Payment Layer", "A comprehensive analysis", 5, 650, 220, 80, 53.5, 11.8, 7000, False, 92),
        ("The Rise of Vertical SaaS", "Niche software eating the world", 12, 580, 190, 65, 52.0, 11.2, 6500, False, 90),
        ("Canva's Design Revolution", "How a $40B company was built", 20, 700, 250, 90, 54.0, 12.0, 7200, True, 93),
    ],
    "Milk Road": [
        ("Bitcoin's Next Halving Explained", "What history tells us", 2, 900, 280, 150, 46.0, 9.8, 800, False, 85),
        ("The DeFi Summer 2.0", "Yield farming is back with a twist", 8, 780, 240, 130, 44.5, 9.2, 750, False, 83),
        ("NFTs Aren't Dead, They Evolved", "The real utility era begins", 14, 850, 260, 140, 45.0, 9.5, 820, False, 84),
        ("Ethereum's Scaling Endgame", "L2s, rollups, and the road ahead", 20, 720, 210, 110, 43.5, 8.8, 700, False, 81),
        ("Crypto Regulation: What's Coming", "A country-by-country breakdown", 26, 680, 200, 100, 42.5, 8.5, 680, False, 80),
    ],
    "The Profile": [
        ("Jensen Huang: The Man Behind Nvidia", "From dishwasher to trillion-dollar CEO", 4, 950, 310, 95, 52.0, 11.0, 3800, False, 91),
        ("How Sara Blakely Built Spanx", "Resilience and billion-dollar underwear", 11, 880, 280, 85, 51.0, 10.5, 3500, False, 89),
        ("The Quiet Genius of Satya Nadella", "Microsoft's incredible transformation", 19, 1020, 340, 105, 53.0, 11.2, 4000, False, 92),
    ],
}

async def seed_database():
    await db.accounts.delete_many({})
    await db.posts.delete_many({})

    for spec in NEWSLETTER_SPECS:
        account = make_account(*spec)
        await db.accounts.insert_one(account)
        account_id = account["id"]
        account_name = account["name"]

        posts = POST_TITLES.get(account_name, [])
        for post_spec in posts:
            post = make_post(account_id, account_name, *post_spec)
            await db.posts.insert_one(post)

    logger.info("Database seeded with %d accounts", len(NEWSLETTER_SPECS))

# --- Startup / Shutdown ---
@app.on_event("startup")
async def startup_event():
    # Create indexes
    await db.accounts.create_index("id", unique=True)
    await db.accounts.create_index("url")
    await db.accounts.create_index("category")
    await db.posts.create_index("account_id")
    await db.insights.create_index("account_id", unique=True)
    logger.info("Database indexes created")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()

# --- API Endpoints ---
@api_router.get("/")
async def root():
    return {"message": "SubTracker API"}

@api_router.get("/dashboard")
async def get_dashboard(sid: str = Depends(get_session)):
    accounts = await db.accounts.find({"session_id": sid}, {"_id": 0}).to_list(1000)
    posts = await db.posts.find({"session_id": sid}, {"_id": 0}).sort("published_at", -1).to_list(10)
    if not accounts:
        return {"total_accounts": 0, "total_subscribers": 0, "avg_open_rate": 0, "avg_growth_rate": 0, "top_grower": None, "recent_posts": [], "accounts_summary": []}

    total_subs = sum(a["subscriber_count"] for a in accounts)
    avg_open = round(sum(a["avg_open_rate"] for a in accounts) / len(accounts), 1)
    avg_growth = round(sum(a["growth_rate"] for a in accounts) / len(accounts), 1)
    top_grower = max(accounts, key=lambda a: a["growth_rate"])

    return {
        "total_accounts": len(accounts),
        "total_subscribers": total_subs,
        "avg_open_rate": avg_open,
        "avg_growth_rate": avg_growth,
        "top_grower": {"name": top_grower["name"], "growth_rate": top_grower["growth_rate"]},
        "recent_posts": posts[:5],
        "accounts_summary": [
            {"id": a["id"], "name": a["name"], "subscriber_count": a["subscriber_count"],
             "growth_rate": a["growth_rate"], "growth_data": a["growth_data"]}
            for a in accounts
        ],
    }

@api_router.get("/accounts")
async def get_accounts(sid: str = Depends(get_session), category: Optional[str] = None):
    query = {"session_id": sid}
    if category:
        query["category"] = category
    accounts = await db.accounts.find(query, {"_id": 0}).to_list(1000)
    return accounts

@api_router.post("/accounts")
async def create_account(body: AccountCreate):
    paid = int(body.subscriber_count * 0.08)
    account = {
        "id": gen_id(), "name": body.name, "slug": body.slug,
        "url": f"https://{body.slug}.substack.com",
        "author_name": body.author_name, "author_avatar": AVATARS[random.randint(0, 3)],
        "cover_image": COVER_IMG, "description": body.description, "category": body.category,
        "subscriber_count": body.subscriber_count, "free_subscribers": body.subscriber_count - paid,
        "paid_subscribers": paid, "monthly_revenue_estimate": round(paid * 5.0, 2),
        "posts_per_month": 8, "avg_open_rate": round(random.uniform(35, 55), 1),
        "avg_click_rate": round(random.uniform(5, 12), 1),
        "engagement_score": round(random.uniform(70, 95), 1),
        "growth_rate": round(random.uniform(1.5, 7.0), 1), "is_primary": body.is_primary,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "growth_data": generate_growth_data(body.subscriber_count),
    }
    await db.accounts.insert_one(account)
    account.pop("_id", None)
    return account

@api_router.get("/accounts/{account_id}")
async def get_account(account_id: str, sid: str = Depends(get_session)):
    account = await db.accounts.find_one({"id": account_id, "session_id": sid}, {"_id": 0})
    if not account:
        raise HTTPException(status_code=404, detail="Account not found")
    return account

@api_router.delete("/accounts/{account_id}")
async def delete_account(account_id: str, sid: str = Depends(get_session)):
    result = await db.accounts.delete_one({"id": account_id, "session_id": sid})
    await db.posts.delete_many({"account_id": account_id, "session_id": sid})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Account not found")
    return {"message": "Account deleted"}

@api_router.get("/accounts/{account_id}/posts")
async def get_account_posts(account_id: str, sid: str = Depends(get_session)):
    return await db.posts.find({"account_id": account_id, "session_id": sid}, {"_id": 0}).sort("published_at", -1).to_list(100)

@api_router.get("/accounts/{account_id}/analytics")
async def get_account_analytics(account_id: str, sid: str = Depends(get_session)):
    account = await db.accounts.find_one({"id": account_id, "session_id": sid}, {"_id": 0})
    if not account:
        raise HTTPException(status_code=404, detail="Account not found")
    return {
        "name": account["name"], "growth_data": account["growth_data"],
        "subscriber_count": account["subscriber_count"], "growth_rate": account["growth_rate"],
        "avg_open_rate": account["avg_open_rate"], "engagement_score": account["engagement_score"],
    }

@api_router.get("/accounts/{account_id}/competitors")
async def get_competitors(account_id: str, sid: str = Depends(get_session)):
    account = await db.accounts.find_one({"id": account_id, "session_id": sid}, {"_id": 0})
    if not account:
        raise HTTPException(status_code=404, detail="Account not found")
    competitors = await db.accounts.find(
        {"category": account["category"], "id": {"$ne": account_id}, "session_id": sid}, {"_id": 0}
    ).to_list(100)
    return {"account": account, "competitors": competitors}

@api_router.get("/comparison")
async def compare_accounts(ids: str = Query(..., description="Comma-separated account IDs"), sid: str = Depends(get_session)):
    id_list = [i.strip() for i in ids.split(",") if i.strip()]
    return await db.accounts.find({"id": {"$in": id_list}, "session_id": sid}, {"_id": 0}).to_list(100)

@api_router.get("/leaderboard")
async def get_leaderboard(sid: str = Depends(get_session), sort_by: str = Query("subscriber_count"), order: str = Query("desc")):
    valid = ["subscriber_count", "growth_rate", "avg_open_rate", "engagement_score", "paid_subscribers", "monthly_revenue_estimate"]
    if sort_by not in valid:
        sort_by = "subscriber_count"
    sort_order = -1 if order == "desc" else 1
    accounts = await db.accounts.find({"session_id": sid}, {"_id": 0}).sort(sort_by, sort_order).to_list(100)
    for i, a in enumerate(accounts):
        a["rank"] = i + 1
    return accounts

@api_router.get("/posts")
async def get_all_posts(sid: str = Depends(get_session), account_id: Optional[str] = None, sort_by: str = Query("published_at"), order: str = Query("desc")):
    query = {"session_id": sid}
    if account_id:
        query["account_id"] = account_id
    valid = ["published_at", "likes", "comments", "open_rate", "engagement_score"]
    if sort_by not in valid:
        sort_by = "published_at"
    sort_order = -1 if order == "desc" else 1
    return await db.posts.find(query, {"_id": 0}).sort(sort_by, sort_order).to_list(1000)

@api_router.post("/seed")
async def seed():
    await seed_database()
    return {"message": "Database seeded successfully"}

@api_router.post("/scrape")
async def scrape_substack_endpoint(url: str = Query(...)):
    return {"status": "mock", "message": "Scraping hook placeholder. Connect real scraper for production.", "url": url}

@api_router.post("/track")
async def track_newsletter(body: TrackRequest, sid: str = Depends(get_session)):
    """Main tracking endpoint: scrape URL, save, find competitors, AI analyze."""
    url = body.url.strip()
    if not url:
        raise HTTPException(status_code=400, detail="URL is required")

    base_url = normalize_url(url)

    # Check if already tracked in this session
    existing = await db.accounts.find_one({"url": base_url, "session_id": sid}, {"_id": 0})
    if existing:
        insights = await db.insights.find_one({"account_id": existing["id"], "session_id": sid}, {"_id": 0})
        competitors = await db.accounts.find(
            {"category": existing.get("category", ""), "id": {"$ne": existing["id"]}, "session_id": sid}, {"_id": 0}
        ).to_list(20)
        posts = await db.posts.find({"account_id": existing["id"], "session_id": sid}, {"_id": 0}).sort("published_at", -1).to_list(25)
        return {"account": existing, "competitors": competitors, "insights": insights, "posts": posts, "already_tracked": True}

    # Step 1: Scrape the newsletter
    logger.info(f"Scraping {url}...")
    scrape_result = await scrape_substack(url)
    if not scrape_result["success"]:
        raise HTTPException(status_code=400, detail=scrape_result.get("error", "Failed to scrape. Check it's a valid Substack newsletter URL."))

    pub = scrape_result["publication"]
    metrics = scrape_result["metrics"]
    slug = scrape_result["slug"]
    from scraper import clean_name, generate_growth_data as gen_gd

    # Create account
    sub_count = pub.get("subscriber_count", 0)
    paid_est = int(sub_count * 0.08) if sub_count > 0 else 0
    account = {
        "id": gen_id(), "name": clean_name(pub.get("name", slug)), "slug": slug,
        "url": base_url, "author_name": pub.get("author_name", "Unknown"),
        "author_avatar": pub.get("logo_url") or AVATARS[random.randint(0, 3)],
        "cover_image": pub.get("cover_image") or COVER_IMG,
        "description": pub.get("description", ""),
        "category": "Uncategorized",
        "subscriber_count": sub_count, "free_subscribers": max(0, sub_count - paid_est),
        "paid_subscribers": paid_est,
        "monthly_revenue_estimate": round(paid_est * 5.0, 2),
        "posts_per_month": metrics.get("posts_per_month", 0),
        "avg_open_rate": 0, "avg_click_rate": 0,
        "engagement_score": 0, "growth_rate": 0,
        "avg_likes": metrics.get("avg_likes", 0),
        "avg_comments": metrics.get("avg_comments", 0),
        "paid_ratio": metrics.get("paid_ratio", 0),
        "is_primary": True,
        "session_id": sid,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "growth_data": generate_growth_data(max(sub_count, 1000)),
    }
    await db.accounts.insert_one(account)
    account.pop("_id", None)

    # Step 2: Save posts
    saved_posts = []
    for p in scrape_result["posts"][:25]:
        eng_score = 0
        if sub_count > 0:
            eng_score = min(100, (p.get("likes", 0) + p.get("comments", 0) * 3) / max(1, sub_count / 10000))
        elif p.get("likes", 0) + p.get("comments", 0) > 0:
            eng_score = min(100, (p.get("likes", 0) + p.get("comments", 0) * 2))
        post_doc = {
            "id": gen_id(), "account_id": account["id"], "account_name": account["name"],
            "session_id": sid,
            "title": clean_name(p.get("title", "Untitled")), "subtitle": p.get("subtitle", ""),
            "url": p.get("canonical_url", ""),
            "published_at": p.get("published_at") or datetime.now(timezone.utc).isoformat(),
            "likes": p.get("likes", 0), "comments": p.get("comments", 0), "shares": 0,
            "open_rate": 0, "click_rate": 0,
            "word_count": p.get("word_count", 0),
            "reading_time": max(1, (p.get("word_count", 0) or 0) // 250),
            "is_paid": p.get("is_paid", False),
            "engagement_score": round(eng_score, 1),
        }
        await db.posts.insert_one(post_doc)
        post_doc.pop("_id", None)
        saved_posts.append(post_doc)

    # Step 3: AI Analysis (BEFORE competitor scraping so we get AI-suggested competitors)
    logger.info(f"Running AI analysis for {account['name']}...")
    insights = await analyze_newsletter(account, scrape_result["posts"],
        [{"name": r["name"], "url": r["url"]} for r in scrape_result["recommendations"]])

    # Update account with AI-determined category and metrics
    update_fields = {}
    if insights.get("category") and insights["category"] != "General":
        update_fields["category"] = insights["category"]
        account["category"] = insights["category"]
    if insights.get("engagement_score"):
        update_fields["engagement_score"] = insights["engagement_score"]
        account["engagement_score"] = insights["engagement_score"]
    if insights.get("estimated_open_rate"):
        update_fields["avg_open_rate"] = insights["estimated_open_rate"]
        account["avg_open_rate"] = insights["estimated_open_rate"]
    if insights.get("estimated_subscriber_count") and not sub_count:
        update_fields["subscriber_count"] = insights["estimated_subscriber_count"]
        account["subscriber_count"] = insights["estimated_subscriber_count"]
    if insights.get("growth_potential"):
        update_fields["growth_rate"] = round(insights["growth_potential"] / 15, 1)
        account["growth_rate"] = update_fields["growth_rate"]
    if insights.get("estimated_monthly_revenue") and not account.get("monthly_revenue_estimate"):
        update_fields["monthly_revenue_estimate"] = insights["estimated_monthly_revenue"]
        account["monthly_revenue_estimate"] = insights["estimated_monthly_revenue"]
    if update_fields:
        await db.accounts.update_one({"id": account["id"]}, {"$set": update_fields})

    # Step 4: Discover & scrape competitors (from AI suggestions + page recommendations)
    competitors = []
    seen_comp_urls = set()

    # Helper to scrape and save a competitor
    async def scrape_competitor(comp_url, comp_name=""):
        nonlocal competitors
        norm_url = normalize_url(comp_url)
        if norm_url in seen_comp_urls or norm_url == base_url:
            return
        seen_comp_urls.add(norm_url)

        # Check if already in DB for this session
        existing_comp = await db.accounts.find_one({"url": norm_url, "session_id": sid}, {"_id": 0})
        if existing_comp:
            competitors.append(existing_comp)
            return

        try:
            rec_result = await scrape_basic_info(comp_url)
            if not rec_result["success"]:
                return
            rec_pub = rec_result["publication"]
            rec_metrics = rec_result["metrics"]
            rec_sub = rec_pub.get("subscriber_count", 0)
            rec_paid = int(rec_sub * 0.08)
            comp_account = {
                "id": gen_id(), "name": clean_name(rec_pub.get("name") or comp_name or extract_slug(comp_url)),
                "slug": rec_pub.get("slug", extract_slug(comp_url)),
                "url": norm_url,
                "author_name": rec_pub.get("author_name", "Unknown"),
                "author_avatar": rec_pub.get("logo_url") or AVATARS[random.randint(0, 3)],
                "cover_image": rec_pub.get("cover_image") or COVER_IMG,
                "description": rec_pub.get("description", ""),
                "category": account.get("category", "Uncategorized"),
                "subscriber_count": rec_sub, "free_subscribers": max(0, rec_sub - rec_paid),
                "paid_subscribers": rec_paid,
                "monthly_revenue_estimate": round(rec_paid * 5.0, 2),
                "posts_per_month": rec_metrics.get("posts_per_month", 0),
                "avg_open_rate": 0, "avg_click_rate": 0,
                "engagement_score": 0, "growth_rate": 0,
                "avg_likes": rec_metrics.get("avg_likes", 0),
                "avg_comments": rec_metrics.get("avg_comments", 0),
                "paid_ratio": rec_metrics.get("paid_ratio", 0),
                "is_primary": False,
                "session_id": sid,
                "created_at": datetime.now(timezone.utc).isoformat(),
                "growth_data": generate_growth_data(max(rec_sub, 100)),
            }
            await db.accounts.insert_one(comp_account)
            comp_account.pop("_id", None)
            competitors.append(comp_account)
            # Save competitor posts
            for rp in rec_result.get("posts", [])[:10]:
                rp_doc = {
                    "id": gen_id(), "account_id": comp_account["id"], "account_name": comp_account["name"],
                    "title": clean_name(rp.get("title", "")), "subtitle": rp.get("subtitle", ""),
                    "url": rp.get("canonical_url", ""),
                    "published_at": rp.get("published_at") or datetime.now(timezone.utc).isoformat(),
                    "likes": rp.get("likes", 0), "comments": rp.get("comments", 0), "shares": 0,
                    "open_rate": 0, "click_rate": 0,
                    "word_count": rp.get("word_count", 0),
                    "reading_time": max(1, (rp.get("word_count", 0) or 0) // 250),
                    "is_paid": rp.get("is_paid", False), "engagement_score": 0,
                }
                await db.posts.insert_one(rp_doc)
        except Exception as e:
            logger.warning(f"Failed to scrape competitor {comp_url}: {e}")

    # 4a: Scrape AI-suggested competitors (ALWAYS generated by AI)
    ai_comp_urls = insights.get("top_competitor_urls", [])
    ai_comp_names = insights.get("top_competitors", [])
    for i, comp_url in enumerate(ai_comp_urls[:5]):
        if comp_url and comp_url.strip():
            comp_name = ai_comp_names[i] if i < len(ai_comp_names) else ""
            # Ensure URL is proper
            if not comp_url.startswith("http"):
                comp_url = f"https://{comp_url}"
            await scrape_competitor(comp_url, comp_name)

    # 4b: Also scrape page recommendations
    for rec in scrape_result["recommendations"][:3]:
        if rec.get("url"):
            await scrape_competitor(rec["url"], rec.get("name", ""))

    # Save insights
    insights_doc = {"account_id": account["id"], "session_id": sid, **insights, "created_at": datetime.now(timezone.utc).isoformat()}
    await db.insights.update_one({"account_id": account["id"], "session_id": sid}, {"$set": insights_doc}, upsert=True)

    # Find top in category
    if account.get("category") and account["category"] != "Uncategorized":
        top_in_cat = await db.accounts.find(
            {"category": account["category"]}, {"_id": 0, "name": 1, "subscriber_count": 1}
        ).sort("subscriber_count", -1).to_list(1)
        if top_in_cat:
            insights["top_in_category"] = top_in_cat[0]

    logger.info(f"Tracking complete for {account['name']}: {len(saved_posts)} posts, {len(competitors)} competitors")

    return {
        "account": account,
        "competitors": competitors,
        "insights": insights,
        "posts": saved_posts[:10],
        "already_tracked": False,
    }

@api_router.get("/accounts/{account_id}/insights")
async def get_account_insights(account_id: str, sid: str = Depends(get_session)):
    insights = await db.insights.find_one({"account_id": account_id, "session_id": sid}, {"_id": 0})
    if not insights:
        raise HTTPException(status_code=404, detail="No insights found. Track the newsletter first.")
    return insights

@api_router.delete("/reset")
async def reset_all_data(sid: str = Depends(get_session)):
    """Hard reset - delete all data for this browser session."""
    r1 = await db.accounts.delete_many({"session_id": sid})
    r2 = await db.posts.delete_many({"session_id": sid})
    r3 = await db.insights.delete_many({"session_id": sid})
    total = r1.deleted_count + r2.deleted_count + r3.deleted_count
    logger.info(f"Reset session {sid[:8]}...: deleted {total} documents")
    return {"message": "All data cleared", "deleted": total}

# Include router & CORS
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)
