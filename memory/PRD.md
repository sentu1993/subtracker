# SubTracker - Enterprise Substack Analytics SaaS

## Problem Statement
Build an enterprise-grade SaaS that tracks Substack newsletters. Users paste any URL, app auto-scrapes real data, generates competitors every time, runs AI analysis, shows everything. No login required.

## Architecture
- **Backend**: FastAPI + MongoDB + Real Web Scraping (httpx/BeautifulSoup) + AI (GPT-5.2)
- **Frontend**: React 19 + Tailwind CSS + Shadcn/UI + Recharts
- **Database**: MongoDB (accounts, posts, insights collections)
- **Scraping**: Multi-strategy (Archive API → Custom domain fallback → RSS feed)
- **AI**: GPT-5.2 via emergentintegrations for analysis + competitor suggestion

## What's Implemented (April 11, 2026)
- Real Substack scraping with multi-strategy fallback (handles substack.com redirects, custom domains)
- AI competitor discovery: every tracked newsletter gets 5+ competitors auto-generated via GPT-5.2
- 7 pages: Dashboard (hero URL input), Accounts, Account Detail (AI insights), Compare, Analytics, Content, Leaderboard
- Enterprise metrics: 164+ real posts, 23K+ likes, 3K+ comments scraped across newsletters
- 100% test pass rate

## Backlog
### P1: Scheduled re-scraping, Export CSV/PDF, Bulk URL tracking
### P2: Email alerts, Date range filtering, Audience overlap analysis
### P3: Public shareable dashboards, API access, Browser extension
