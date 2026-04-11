import os
import json
import logging
from emergentintegrations.llm.chat import LlmChat, UserMessage

logger = logging.getLogger(__name__)


async def analyze_newsletter(account_data, posts_data, competitors_data=None):
    """Use GPT-5.2 to analyze a newsletter and generate insights."""
    api_key = os.environ.get("EMERGENT_LLM_KEY")
    if not api_key:
        logger.warning("EMERGENT_LLM_KEY not set, returning default insights")
        return _default_insights(account_data)

    try:
        chat = LlmChat(
            api_key=api_key,
            session_id=f"analysis-{account_data.get('id', 'unknown')}",
            system_message="""You are a newsletter analytics expert. You analyze Substack newsletters and provide structured insights.
Always respond with valid JSON only — no markdown, no explanation, no code blocks. Just raw JSON.""",
        )
        chat.with_model("openai", "gpt-5.2")

        # Build the analysis prompt
        post_summary = []
        for p in (posts_data or [])[:10]:
            post_summary.append({
                "title": p.get("title", ""),
                "likes": p.get("likes", 0),
                "comments": p.get("comments", 0),
                "is_paid": p.get("is_paid", False),
                "word_count": p.get("word_count", 0),
            })

        comp_summary = []
        for c in (competitors_data or []):
            comp_summary.append({
                "name": c.get("name", ""),
                "subscriber_count": c.get("subscriber_count", 0),
                "description": c.get("description", ""),
            })

        prompt = f"""Analyze this Substack newsletter and return a JSON object with your analysis.

NEWSLETTER DATA:
- Name: {account_data.get('name', 'Unknown')}
- Author: {account_data.get('author_name', 'Unknown')}
- Description: {account_data.get('description', 'No description')}
- Reported Subscriber Count: {account_data.get('subscriber_count', 0)}
- Average Likes per Post: {account_data.get('avg_likes', 0)}
- Average Comments per Post: {account_data.get('avg_comments', 0)}
- Posts per Month: {account_data.get('posts_per_month', 0)}
- Paid Content Ratio: {account_data.get('paid_ratio', 0)}%

RECENT POSTS:
{json.dumps(post_summary, indent=2)}

KNOWN COMPETITORS/RECOMMENDATIONS:
{json.dumps(comp_summary, indent=2)}

Return this exact JSON structure:
{{
  "category": "Primary category (e.g., Business & Tech, Politics, Culture, Science, Finance, Health, etc.)",
  "subcategories": ["subcategory1", "subcategory2"],
  "estimated_subscriber_count": <number - your best estimate if reported count is 0 or seems wrong, based on engagement>,
  "estimated_open_rate": <number 0-100>,
  "estimated_monthly_revenue": <number in USD>,
  "engagement_score": <number 0-100>,
  "growth_potential": <number 0-100>,
  "competitive_position": "Leader|Challenger|Niche Expert|Emerging|Established",
  "content_quality_score": <number 0-100>,
  "strengths": ["strength1", "strength2", "strength3"],
  "weaknesses": ["weakness1", "weakness2"],
  "growth_opportunities": ["opportunity1", "opportunity2", "opportunity3"],
  "top_competitors": ["competitor name 1", "competitor name 2", "competitor name 3", "competitor name 4", "competitor name 5"],
  "top_competitor_urls": ["url1.substack.com", "url2.substack.com", "url3.substack.com", "url4.substack.com", "url5.substack.com"],
  "summary": "2-3 sentence executive summary of this newsletter's position and potential",
  "content_strategy_tip": "One actionable tip for the newsletter creator"
}}"""

        user_msg = UserMessage(text=prompt)
        response = await chat.send_message(user_msg)

        # Parse JSON from response
        insights = _parse_json_response(response)
        if insights:
            return insights

        logger.warning("Failed to parse AI response, using defaults")
        return _default_insights(account_data)

    except Exception as e:
        logger.error(f"AI analysis failed: {e}", exc_info=True)
        return _default_insights(account_data)


def _parse_json_response(text):
    """Extract and parse JSON from the AI response."""
    if not text:
        return None

    # Try direct parse
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass

    # Try to find JSON block in response
    json_match = None
    # Look for ```json ... ``` blocks
    import re
    matches = re.findall(r'```(?:json)?\s*(\{.*?\})\s*```', text, re.DOTALL)
    if matches:
        json_match = matches[0]
    else:
        # Look for first { ... } block
        brace_match = re.search(r'\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}', text, re.DOTALL)
        if brace_match:
            json_match = brace_match.group(0)

    if json_match:
        try:
            return json.loads(json_match)
        except json.JSONDecodeError:
            pass

    return None


def _default_insights(account_data):
    """Return default insights when AI is unavailable."""
    name = account_data.get("name", "This newsletter")
    return {
        "category": "General",
        "subcategories": [],
        "estimated_subscriber_count": account_data.get("subscriber_count", 0),
        "estimated_open_rate": 40,
        "estimated_monthly_revenue": 0,
        "engagement_score": 70,
        "growth_potential": 60,
        "competitive_position": "Emerging",
        "content_quality_score": 70,
        "strengths": ["Active publishing schedule"],
        "weaknesses": ["Limited data available for analysis"],
        "growth_opportunities": ["Increase posting frequency", "Build email list"],
        "top_competitors": [],
        "top_competitor_urls": [],
        "summary": f"{name} is a Substack newsletter. More data needed for detailed analysis.",
        "content_strategy_tip": "Focus on consistent publishing and engaging headlines.",
    }
