import urllib.request
import urllib.parse
import json
import http.cookiejar

# Configuration
BASE_URL = "http://localhost:8000/api/v1"
EMAIL = "admin@aitc-jsc.com"
PASSWORD = "admin123"

def check_login(remember_me: bool):
    print(f"\n--- Testing Login (remember_me={remember_me}) ---")
    
    url = f"{BASE_URL}/auth/login"
    data = json.dumps({
        "email": EMAIL,
        "password": PASSWORD,
        "remember_me": remember_me
    }).encode('utf-8')
    
    req = urllib.request.Request(url, data=data, method='POST')
    req.add_header('Content-Type', 'application/json')
    
    try:
        with urllib.request.urlopen(req) as response:
            status = response.getcode()
            body = response.read().decode('utf-8')
            headers = response.info()
            
            if status != 200:
                print(f"Login failed: {status}")
                print(body)
                return

            print("Login successful.")
            
            # Inspect Set-Cookie headers
            set_cookies = headers.get_all('Set-Cookie')
            if not set_cookies:
                print("No Set-Cookie headers found!")
                return

            for cookie_str in set_cookies:
                if "access_token=" in cookie_str:
                    print(f"\n[ACCESS TOKEN COOKIE]\n{cookie_str}")
                    # Extract Max-Age
                    if "Max-Age=" in cookie_str:
                        max_age = cookie_str.split("Max-Age=")[1].split(";")[0]
                        days = int(max_age) / (24 * 3600)
                        minutes = int(max_age) / 60
                        print(f"-> Max-Age: {max_age} seconds ({days:.2f} days / {minutes:.1f} minutes)")
                
                elif "refresh_token=" in cookie_str:
                    print(f"\n[REFRESH TOKEN COOKIE]\n{cookie_str}")
                    if "Max-Age=" in cookie_str:
                        max_age = cookie_str.split("Max-Age=")[1].split(";")[0]
                        days = int(max_age) / (24 * 3600)
                        print(f"-> Max-Age: {max_age} seconds ({days:.1f} days)")

    except Exception as e:
        print(f"Error during login: {e}")

def main():
    print(f"Targeting Backend: {BASE_URL}")
    check_login(remember_me=True)
    check_login(remember_me=False)

if __name__ == "__main__":
    main()
