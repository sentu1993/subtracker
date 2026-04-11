import requests
import sys
import json
from datetime import datetime

class SubstackTrackerAPITester:
    def __init__(self, base_url="https://substack-tracker.preview.emergentagent.com/api"):
        self.base_url = base_url
        self.tests_run = 0
        self.tests_passed = 0
        self.created_account_id = None

    def run_test(self, name, method, endpoint, expected_status, data=None, params=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, params=params)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    return True, response.json()
                except:
                    return True, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    print(f"Response: {response.text}")
                except:
                    pass
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_dashboard(self):
        """Test dashboard endpoint"""
        success, response = self.run_test(
            "Dashboard API",
            "GET",
            "dashboard",
            200
        )
        if success:
            required_fields = ['total_accounts', 'total_subscribers', 'avg_open_rate', 'avg_growth_rate', 'recent_posts', 'accounts_summary']
            for field in required_fields:
                if field not in response:
                    print(f"❌ Missing required field: {field}")
                    return False
            
            if response['total_accounts'] != 8:
                print(f"❌ Expected 8 accounts, got {response['total_accounts']}")
                return False
            
            print(f"✅ Dashboard data valid - {response['total_accounts']} accounts, {response['total_subscribers']} total subscribers")
        return success

    def test_get_accounts(self):
        """Test get all accounts"""
        success, response = self.run_test(
            "Get All Accounts",
            "GET",
            "accounts",
            200
        )
        if success:
            if len(response) != 8:
                print(f"❌ Expected 8 accounts, got {len(response)}")
                return False
            
            # Check if The Hustle is present as primary
            hustle_found = False
            for account in response:
                if account['name'] == 'The Hustle' and account['is_primary']:
                    hustle_found = True
                    break
            
            if not hustle_found:
                print("❌ The Hustle not found as primary account")
                return False
                
            print(f"✅ Found {len(response)} accounts including The Hustle as primary")
        return success

    def test_create_account(self):
        """Test creating a new account"""
        test_account = {
            "name": "Test Newsletter",
            "slug": "test-newsletter",
            "author_name": "Test Author",
            "description": "A test newsletter for API testing",
            "category": "Business & Tech",
            "subscriber_count": 1000,
            "is_primary": False
        }
        
        success, response = self.run_test(
            "Create Account",
            "POST",
            "accounts",
            200,
            data=test_account
        )
        
        if success:
            self.created_account_id = response.get('id')
            if not self.created_account_id:
                print("❌ No ID returned for created account")
                return False
            print(f"✅ Account created with ID: {self.created_account_id}")
        return success

    def test_get_single_account(self):
        """Test getting a single account"""
        if not self.created_account_id:
            print("❌ No account ID available for testing")
            return False
            
        success, response = self.run_test(
            "Get Single Account",
            "GET",
            f"accounts/{self.created_account_id}",
            200
        )
        
        if success:
            if response.get('name') != 'Test Newsletter':
                print(f"❌ Expected 'Test Newsletter', got {response.get('name')}")
                return False
            print("✅ Single account retrieved successfully")
        return success

    def test_get_competitors(self):
        """Test getting competitors for an account"""
        if not self.created_account_id:
            print("❌ No account ID available for testing")
            return False
            
        success, response = self.run_test(
            "Get Competitors",
            "GET",
            f"accounts/{self.created_account_id}/competitors",
            200
        )
        
        if success:
            if 'account' not in response or 'competitors' not in response:
                print("❌ Missing account or competitors in response")
                return False
            print(f"✅ Found {len(response['competitors'])} competitors")
        return success

    def test_comparison(self):
        """Test account comparison"""
        # First get some account IDs
        success, accounts = self.run_test(
            "Get Accounts for Comparison",
            "GET",
            "accounts",
            200
        )
        
        if not success or len(accounts) < 2:
            print("❌ Need at least 2 accounts for comparison")
            return False
            
        # Compare first two accounts
        id1, id2 = accounts[0]['id'], accounts[1]['id']
        success, response = self.run_test(
            "Compare Accounts",
            "GET",
            "comparison",
            200,
            params={"ids": f"{id1},{id2}"}
        )
        
        if success:
            if len(response) != 2:
                print(f"❌ Expected 2 accounts in comparison, got {len(response)}")
                return False
            print("✅ Account comparison successful")
        return success

    def test_leaderboard(self):
        """Test leaderboard endpoints"""
        # Test default leaderboard
        success, response = self.run_test(
            "Leaderboard (default)",
            "GET",
            "leaderboard",
            200
        )
        
        if not success:
            return False
            
        if len(response) == 0:
            print("❌ Empty leaderboard")
            return False
            
        # Check if accounts have rank field
        if 'rank' not in response[0]:
            print("❌ Missing rank field in leaderboard")
            return False
            
        print(f"✅ Default leaderboard has {len(response)} accounts")
        
        # Test leaderboard with growth_rate sort
        success, response = self.run_test(
            "Leaderboard (growth_rate)",
            "GET",
            "leaderboard",
            200,
            params={"sort_by": "growth_rate"}
        )
        
        if success:
            print(f"✅ Growth rate leaderboard has {len(response)} accounts")
        return success

    def test_posts(self):
        """Test posts endpoints"""
        # Test all posts
        success, response = self.run_test(
            "Get All Posts",
            "GET",
            "posts",
            200
        )
        
        if not success:
            return False
            
        if len(response) == 0:
            print("❌ No posts found")
            return False
            
        print(f"✅ Found {len(response)} total posts")
        
        # Test posts for specific account
        # Get first account ID
        accounts_success, accounts = self.run_test(
            "Get Accounts for Posts Test",
            "GET",
            "accounts",
            200
        )
        
        if accounts_success and len(accounts) > 0:
            account_id = accounts[0]['id']
            success, response = self.run_test(
                "Get Posts for Account",
                "GET",
                "posts",
                200,
                params={"account_id": account_id}
            )
            
            if success:
                print(f"✅ Found {len(response)} posts for account {accounts[0]['name']}")
        
        return success

    def test_delete_account(self):
        """Test deleting an account"""
        if not self.created_account_id:
            print("❌ No account ID available for deletion")
            return False
            
        success, response = self.run_test(
            "Delete Account",
            "DELETE",
            f"accounts/{self.created_account_id}",
            200
        )
        
        if success:
            print("✅ Account deleted successfully")
        return success

def main():
    print("🚀 Starting Substack Tracker API Tests")
    print("=" * 50)
    
    tester = SubstackTrackerAPITester()
    
    # Run all tests
    tests = [
        tester.test_dashboard,
        tester.test_get_accounts,
        tester.test_create_account,
        tester.test_get_single_account,
        tester.test_get_competitors,
        tester.test_comparison,
        tester.test_leaderboard,
        tester.test_posts,
        tester.test_delete_account,
    ]
    
    for test in tests:
        test()
    
    # Print results
    print("\n" + "=" * 50)
    print(f"📊 Tests completed: {tester.tests_passed}/{tester.tests_run}")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 All tests passed!")
        return 0
    else:
        print("❌ Some tests failed")
        return 1

if __name__ == "__main__":
    sys.exit(main())