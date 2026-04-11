import requests
import json
import time

def test_track_endpoint():
    """Test the main tracking endpoint with a real Substack URL"""
    url = "https://substack-tracker.preview.emergentagent.com/api/track"
    
    # Test with Lenny's Newsletter as mentioned in the context
    test_data = {
        "url": "https://www.lennysnewsletter.com"
    }
    
    print("🔍 Testing POST /api/track with Lenny's Newsletter...")
    print(f"Request: {json.dumps(test_data, indent=2)}")
    
    start_time = time.time()
    
    try:
        response = requests.post(
            url, 
            json=test_data, 
            headers={'Content-Type': 'application/json'},
            timeout=90  # Long timeout as mentioned it can take 15-30 seconds
        )
        
        end_time = time.time()
        duration = end_time - start_time
        
        print(f"⏱️  Request took {duration:.1f} seconds")
        print(f"📊 Status Code: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            print("✅ Track endpoint successful!")
            
            # Check required fields
            required_fields = ['account', 'competitors', 'insights', 'posts', 'already_tracked']
            missing_fields = []
            
            for field in required_fields:
                if field not in data:
                    missing_fields.append(field)
            
            if missing_fields:
                print(f"❌ Missing required fields: {missing_fields}")
                return False
            
            # Check account data
            account = data['account']
            print(f"📰 Newsletter: {account.get('name', 'Unknown')}")
            print(f"👤 Author: {account.get('author_name', 'Unknown')}")
            print(f"👥 Subscribers: {account.get('subscriber_count', 0)}")
            print(f"📝 Posts found: {len(data.get('posts', []))}")
            print(f"🏆 Competitors found: {len(data.get('competitors', []))}")
            print(f"🤖 AI insights available: {'Yes' if data.get('insights') else 'No'}")
            print(f"🔄 Already tracked: {data.get('already_tracked', False)}")
            
            # Check if insights have required fields
            insights = data.get('insights')
            if insights:
                insight_fields = ['category', 'strengths', 'weaknesses', 'growth_opportunities', 'summary']
                for field in insight_fields:
                    if field in insights:
                        print(f"✅ Insight {field}: {insights[field]}")
                    else:
                        print(f"❌ Missing insight field: {field}")
            
            return True
            
        else:
            print(f"❌ Track endpoint failed with status {response.status_code}")
            print(f"Response: {response.text}")
            return False
            
    except requests.exceptions.Timeout:
        print("❌ Request timed out (>90 seconds)")
        return False
    except Exception as e:
        print(f"❌ Error: {str(e)}")
        return False

def test_get_insights():
    """Test getting insights for a tracked account"""
    print("\n🔍 Testing GET /api/accounts/{id}/insights...")
    
    # First get accounts to find one with insights
    try:
        accounts_response = requests.get("https://substack-tracker.preview.emergentagent.com/api/accounts")
        if accounts_response.status_code == 200:
            accounts = accounts_response.json()
            if accounts:
                account_id = accounts[0]['id']
                insights_url = f"https://substack-tracker.preview.emergentagent.com/api/accounts/{account_id}/insights"
                
                insights_response = requests.get(insights_url)
                print(f"📊 Status Code: {insights_response.status_code}")
                
                if insights_response.status_code == 200:
                    insights = insights_response.json()
                    print("✅ Insights endpoint successful!")
                    print(f"📊 Category: {insights.get('category', 'Unknown')}")
                    print(f"💪 Strengths: {len(insights.get('strengths', []))}")
                    print(f"⚠️  Weaknesses: {len(insights.get('weaknesses', []))}")
                    return True
                else:
                    print(f"❌ Insights endpoint failed: {insights_response.text}")
                    return False
            else:
                print("❌ No accounts found to test insights")
                return False
    except Exception as e:
        print(f"❌ Error testing insights: {str(e)}")
        return False

if __name__ == "__main__":
    print("🚀 Testing Substack Tracker Main Functionality")
    print("=" * 60)
    
    # Test tracking
    track_success = test_track_endpoint()
    
    # Test insights
    insights_success = test_get_insights()
    
    print("\n" + "=" * 60)
    print(f"📊 Track endpoint: {'✅ PASS' if track_success else '❌ FAIL'}")
    print(f"📊 Insights endpoint: {'✅ PASS' if insights_success else '❌ FAIL'}")
    
    if track_success and insights_success:
        print("🎉 Main functionality tests passed!")
    else:
        print("❌ Some main functionality tests failed")