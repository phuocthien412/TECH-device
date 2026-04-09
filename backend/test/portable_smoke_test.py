import urllib.request
import urllib.parse
import json
import http.cookiejar

# Configuration
BASE_URL = "http://localhost:55001/api/v1"
EMAIL = "admin@aitc-jsc.com"
PASSWORD = "admin123@"

def call_endpoint(name, path, method="GET", data=None, headers=None):
    print(f"\n[TEST] {name} ({method} {path})")
    url = f"{BASE_URL}{path}"
    
    if data:
        encoded_data = json.dumps(data).encode('utf-8')
    else:
        encoded_data = None
        
    req = urllib.request.Request(url, data=encoded_data, method=method)
    req.add_header('Content-Type', 'application/json')
    if headers:
        for k, v in headers.items():
            req.add_header(k, v)
            
    try:
        with urllib.request.urlopen(req) as response:
            status = response.getcode()
            body = response.read().decode('utf-8')
            print(f"Result: SUCCESS ({status})")
            return json.loads(body), response.info()
    except Exception as e:
        print(f"Result: FAILED - {e}")
        return None, None

def main():
    print(f"Targeting: {BASE_URL}")
    
    # 1. Health check
    call_endpoint("Health Check", "/health")
    
    # 2. Login
    login_data = {"email": EMAIL, "password": PASSWORD, "remember_me": False}
    res, headers = call_endpoint("Login", "/auth/login", method="POST", data=login_data)
    
    if res and res.get("success"):
        # Extract cookie for subsequent requests
        set_cookie = headers.get('Set-Cookie')
        if set_cookie:
            auth_headers = {'Cookie': set_cookie}
            
            # 3. Get User Profile
            call_endpoint("Get User Profile", "/users/me", headers=auth_headers)
            
            # 4. Get Brands
            call_endpoint("Get Brands", "/brands", headers=auth_headers)
            
            # 5. Get Notifications
            call_endpoint("Get Notifications", "/notifications", headers=auth_headers)
            
    print("\n--- Smoke Test Complete ---")

if __name__ == "__main__":
    main()
