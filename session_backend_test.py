import requests
import sys
import json
import uuid
from datetime import datetime

class SessionBasedAPITester:
    def __init__(self, base_url="https://substack-tracker.preview.emergentagent.com/api"):
        self.base_url = base_url
        self.tests_run = 0
        self.tests_passed = 0
        self.session_id_1 = str(uuid.uuid4())
        self.session_id_2 = str(uuid.uuid4())
        self.tracked_account_id = None

    def run_test(self, name, method, endpoint, expected_status, session_id=None, data=None, params=None):
        """Run a single API test with session ID"""
        url = f"{self.base_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        
        if session_id:
            headers['X-Session-ID'] = session_id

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

    def test_missing_session_header(self):
        """Test that endpoints require X-Session-ID header"""
        success, response = self.run_test(
            "Missing X-Session-ID header",
            "GET",
            "accounts",
            400  # Should fail without session ID
        )
        return success

    def test_track_with_session(self):
        """Test POST /api/track with X-Session-ID header"""
        track_data = {"url": "https://lennysnewsletter.substack.com"}
        
        success, response = self.run_test(
            "Track newsletter with session ID",
            "POST",
            "track",
            200,
            session_id=self.session_id_1,
            data=track_data
        )
        
        if success:
            if 'account' not in response:
                print("❌ No account in track response")
                return False
            
            self.tracked_account_id = response['account']['id']
            print(f"✅ Tracked account: {response['account']['name']} (ID: {self.tracked_account_id})")
            
            # Verify session_id is set in the account
            if 'session_id' in response['account']:
                print(f"✅ Account has session_id: {response['account']['session_id'][:8]}...")
            
        return success

    def test_get_accounts_session_scoped(self):
        """Test GET /api/accounts returns only session-scoped data"""
        # Test session 1 - should have the tracked account
        success1, response1 = self.run_test(
            "Get accounts for session 1",
            "GET",
            "accounts",
            200,
            session_id=self.session_id_1
        )
        
        if not success1:
            return False
            
        # Test session 2 - should be empty
        success2, response2 = self.run_test(
            "Get accounts for session 2 (empty)",
            "GET",
            "accounts",
            200,
            session_id=self.session_id_2
        )
        
        if not success2:
            return False
            
        # Verify session isolation
        if len(response1) > 0 and len(response2) == 0:
            print(f"✅ Session isolation working - Session 1: {len(response1)} accounts, Session 2: {len(response2)} accounts")
            return True
        else:
            print(f"❌ Session isolation failed - Session 1: {len(response1)} accounts, Session 2: {len(response2)} accounts")
            return False

    def test_dashboard_session_scoped(self):
        """Test GET /api/dashboard returns session-scoped data"""
        # Test session 1 - should have data
        success1, response1 = self.run_test(
            "Dashboard for session 1",
            "GET",
            "dashboard",
            200,
            session_id=self.session_id_1
        )
        
        if not success1:
            return False
            
        # Test session 2 - should be empty
        success2, response2 = self.run_test(
            "Dashboard for session 2 (empty)",
            "GET",
            "dashboard",
            200,
            session_id=self.session_id_2
        )
        
        if not success2:
            return False
            
        # Verify session isolation
        if response1['total_accounts'] > 0 and response2['total_accounts'] == 0:
            print(f"✅ Dashboard session isolation working - Session 1: {response1['total_accounts']} accounts, Session 2: {response2['total_accounts']} accounts")
            return True
        else:
            print(f"❌ Dashboard session isolation failed - Session 1: {response1['total_accounts']} accounts, Session 2: {response2['total_accounts']} accounts")
            return False

    def test_reset_session_data(self):
        """Test DELETE /api/reset clears session data"""
        # First verify we have data in session 1
        success, response = self.run_test(
            "Verify data before reset",
            "GET",
            "accounts",
            200,
            session_id=self.session_id_1
        )
        
        if not success or len(response) == 0:
            print("❌ No data to reset")
            return False
            
        accounts_before = len(response)
        print(f"✅ Found {accounts_before} accounts before reset")
        
        # Reset the session
        success, response = self.run_test(
            "Reset session data",
            "DELETE",
            "reset",
            200,
            session_id=self.session_id_1
        )
        
        if not success:
            return False
            
        deleted_count = response.get('deleted', 0)
        print(f"✅ Reset deleted {deleted_count} documents")
        
        # Verify data is cleared
        success, response = self.run_test(
            "Verify data after reset",
            "GET",
            "accounts",
            200,
            session_id=self.session_id_1
        )
        
        if success and len(response) == 0:
            print("✅ Session data successfully cleared")
            return True
        else:
            print(f"❌ Reset failed - still have {len(response)} accounts")
            return False

    def test_reset_isolation(self):
        """Test that reset only affects the specific session"""
        # Track something in session 2
        track_data = {"url": "https://stratechery.substack.com"}
        
        success, response = self.run_test(
            "Track in session 2 before reset test",
            "POST",
            "track",
            200,
            session_id=self.session_id_2,
            data=track_data
        )
        
        if not success:
            print("❌ Failed to track in session 2")
            return False
            
        # Track something in session 1
        track_data = {"url": "https://notboring.substack.com"}
        
        success, response = self.run_test(
            "Track in session 1 before reset test",
            "POST",
            "track",
            200,
            session_id=self.session_id_1,
            data=track_data
        )
        
        if not success:
            print("❌ Failed to track in session 1")
            return False
            
        # Reset session 1 only
        success, response = self.run_test(
            "Reset session 1 only",
            "DELETE",
            "reset",
            200,
            session_id=self.session_id_1
        )
        
        if not success:
            return False
            
        # Verify session 1 is empty
        success, response1 = self.run_test(
            "Verify session 1 is empty after reset",
            "GET",
            "accounts",
            200,
            session_id=self.session_id_1
        )
        
        if not success:
            return False
            
        # Verify session 2 still has data
        success, response2 = self.run_test(
            "Verify session 2 still has data",
            "GET",
            "accounts",
            200,
            session_id=self.session_id_2
        )
        
        if not success:
            return False
            
        if len(response1) == 0 and len(response2) > 0:
            print(f"✅ Reset isolation working - Session 1: {len(response1)} accounts, Session 2: {len(response2)} accounts")
            return True
        else:
            print(f"❌ Reset isolation failed - Session 1: {len(response1)} accounts, Session 2: {len(response2)} accounts")
            return False

def main():
    print("🚀 Starting Session-Based API Tests")
    print("=" * 50)
    
    tester = SessionBasedAPITester()
    
    # Run all tests
    tests = [
        tester.test_missing_session_header,
        tester.test_track_with_session,
        tester.test_get_accounts_session_scoped,
        tester.test_dashboard_session_scoped,
        tester.test_reset_session_data,
        tester.test_reset_isolation,
    ]
    
    for test in tests:
        test()
    
    # Print results
    print("\n" + "=" * 50)
    print(f"📊 Tests completed: {tester.tests_passed}/{tester.tests_run}")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 All session-based tests passed!")
        return 0
    else:
        print("❌ Some session-based tests failed")
        return 1

if __name__ == "__main__":
    sys.exit(main())