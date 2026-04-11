import requests
import sys
import time
from datetime import datetime

class TrackingTester:
    def __init__(self, base_url="https://substack-tracker.preview.emergentagent.com/api"):
        self.base_url = base_url
        self.tests_run = 0
        self.tests_passed = 0

    def run_test(self, name, method, endpoint, expected_status, data=None, timeout=90):
        """Run a single API test with extended timeout for tracking"""
        url = f"{self.base_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        
        try:
            start_time = time.time()
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=timeout)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=timeout)

            elapsed = time.time() - start_time
            success = response.status_code == expected_status
            
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code} (took {elapsed:.1f}s)")
                try:
                    return True, response.json()
                except:
                    return True, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    print(f"Response: {response.text[:500]}")
                except:
                    pass
                return False, {}

        except requests.exceptions.Timeout:
            print(f"❌ Failed - Request timed out after {timeout}s")
            return False, {}
        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_track_new_newsletter(self):
        """Test tracking a new newsletter with real scraping and AI analysis"""
        test_url = "https://unchartedterritories.substack.com"
        
        success, response = self.run_test(
            f"Track Newsletter: {test_url}",
            "POST",
            "track",
            200,
            data={"url": test_url},
            timeout=120  # Extended timeout for scraping + AI
        )
        
        if success:
            # Verify response structure
            required_fields = ['account', 'competitors', 'insights', 'posts', 'already_tracked']
            for field in required_fields:
                if field not in response:
                    print(f"❌ Missing required field: {field}")
                    return False, None
            
            account = response['account']
            competitors = response['competitors']
            insights = response['insights']
            posts = response['posts']
            
            # Verify account data
            if not account.get('name'):
                print("❌ Account missing name")
                return False, None
            
            if not account.get('author_name'):
                print("❌ Account missing author name")
                return False, None
                
            # Verify competitors were generated
            if len(competitors) == 0:
                print("❌ No competitors generated")
                return False, None
            
            # Verify AI insights
            if not insights or not insights.get('summary'):
                print("❌ Missing AI insights or summary")
                return False, None
                
            # Verify posts were scraped
            if len(posts) == 0:
                print("❌ No posts scraped")
                return False, None
                
            # Check for real engagement data
            has_real_engagement = any(p.get('likes', 0) > 0 or p.get('comments', 0) > 0 for p in posts)
            if not has_real_engagement:
                print("❌ No real engagement data found in posts")
                return False, None
            
            print(f"✅ Successfully tracked '{account['name']}' by {account['author_name']}")
            print(f"   - {len(competitors)} competitors generated")
            print(f"   - {len(posts)} posts scraped")
            print(f"   - AI insights: {insights.get('category', 'Unknown')} category")
            print(f"   - Real engagement: {sum(p.get('likes', 0) for p in posts)} total likes")
            
            return True, account['id']
        
        return False, None

    def test_account_insights(self, account_id):
        """Test getting AI insights for the tracked account"""
        if not account_id:
            print("❌ No account ID for insights test")
            return False
            
        success, response = self.run_test(
            "Get Account Insights",
            "GET",
            f"accounts/{account_id}/insights",
            200
        )
        
        if success:
            # Verify AI insights structure
            required_fields = ['category', 'summary', 'strengths', 'weaknesses', 'growth_opportunities']
            for field in required_fields:
                if field not in response:
                    print(f"❌ Missing insights field: {field}")
                    return False
            
            print(f"✅ AI insights retrieved:")
            print(f"   - Category: {response.get('category')}")
            print(f"   - Strengths: {len(response.get('strengths', []))}")
            print(f"   - Weaknesses: {len(response.get('weaknesses', []))}")
            print(f"   - Opportunities: {len(response.get('growth_opportunities', []))}")
        
        return success

    def test_account_posts(self, account_id):
        """Test getting posts for the tracked account"""
        if not account_id:
            print("❌ No account ID for posts test")
            return False
            
        success, response = self.run_test(
            "Get Account Posts",
            "GET",
            f"accounts/{account_id}/posts",
            200
        )
        
        if success:
            if len(response) == 0:
                print("❌ No posts found for account")
                return False
                
            # Check for real data
            total_likes = sum(p.get('likes', 0) for p in response)
            total_comments = sum(p.get('comments', 0) for p in response)
            
            if total_likes == 0 and total_comments == 0:
                print("❌ No real engagement data in posts")
                return False
                
            print(f"✅ Found {len(response)} posts with real engagement:")
            print(f"   - Total likes: {total_likes}")
            print(f"   - Total comments: {total_comments}")
        
        return success

    def test_account_competitors(self, account_id):
        """Test getting competitors for the tracked account"""
        if not account_id:
            print("❌ No account ID for competitors test")
            return False
            
        success, response = self.run_test(
            "Get Account Competitors",
            "GET",
            f"accounts/{account_id}/competitors",
            200
        )
        
        if success:
            competitors = response.get('competitors', [])
            if len(competitors) == 0:
                print("❌ No competitors found")
                return False
                
            print(f"✅ Found {len(competitors)} competitors:")
            for comp in competitors[:3]:  # Show first 3
                print(f"   - {comp.get('name')} ({comp.get('subscriber_count', 0)} subscribers)")
        
        return success

def main():
    print("🚀 Starting Newsletter Tracking Tests")
    print("=" * 60)
    
    tester = TrackingTester()
    account_id = None
    
    # Test tracking a new newsletter
    success, account_id = tester.test_track_new_newsletter()
    
    if success and account_id:
        # Test related endpoints
        tester.test_account_insights(account_id)
        tester.test_account_posts(account_id)
        tester.test_account_competitors(account_id)
    
    # Print results
    print("\n" + "=" * 60)
    print(f"📊 Tests completed: {tester.tests_passed}/{tester.tests_run}")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 All tracking tests passed!")
        return 0
    else:
        print("❌ Some tracking tests failed")
        return 1

if __name__ == "__main__":
    sys.exit(main())