# backend/test_auto.py
# Script kiểm thử tự động API Nexus Backend
# Usage: python test_auto.py

import requests
import random
import string
import json

# Cấu hình
BASE_URL = "http://localhost:8000/api/v1"
HEADERS = {"Content-Type": "application/json"}

# Màu sắc cho Terminal
GREEN = "\033[92m"
RED = "\033[91m"
RESET = "\033[0m"

def log(message, success=True):
    icon = "✅" if success else "❌"
    color = GREEN if success else RED
    print(f"{color}{icon} {message}{RESET}")

def generate_random_string(length=8):
    return ''.join(random.choices(string.ascii_lowercase, k=length))

def run_tests():
    print(f"🚀 BẮT ĐẦU KIỂM THỬ HỆ THỐNG NEXUS...\n")
    
    # --- 1. TEST REGISTER ---
    print("--- [1] Testing Register ---")
    # Đổi .test thành .com để vượt qua bộ lọc validator
    random_email = f"user_{generate_random_string()}@nexus.com"
    password = "password123"
    
    payload_register = {
        "email": random_email,
        "password": password,
        "full_name": "Test User Auto",
        "role": "staff"
    }
    
    try:
        res = requests.post(f"{BASE_URL}/auth/register", json=payload_register)
        if res.status_code == 200:
            data = res.json()
            if data['success']:
                log(f"Register thành công: {random_email}")
            else:
                log(f"Register thất bại logic: {data}", False)
        else:
            log(f"Register lỗi HTTP {res.status_code}: {res.text}", False)
            return # Dừng nếu không đăng ký được
    except Exception as e:
        log(f"Lỗi kết nối: {e}", False)
        return

    # --- 2. TEST LOGIN ---
    print("\n--- [2] Testing Login ---")
    payload_login = {
        "email": random_email,
        "password": password
    }
    
    token = None
    try:
        res = requests.post(f"{BASE_URL}/auth/login", json=payload_login)
        if res.status_code == 200:
            data = res.json()
            token = data['data']['access_token']
            log("Login thành công - Đã lấy được Token")
        else:
            log(f"Login thất bại: {res.text}", False)
            return
    except Exception as e:
        log(f"Lỗi login: {e}", False)
        return

    # Cập nhật Header có Token
    auth_headers = HEADERS.copy()
    auth_headers["Authorization"] = f"Bearer {token}"

    # --- 3. TEST GET PROFILE ---
    print("\n--- [3] Testing Get Profile (/users/me) ---")
    res = requests.get(f"{BASE_URL}/users/me", headers=auth_headers)
    if res.status_code == 200:
        user_info = res.json()['data']
        log(f"Lấy hồ sơ OK: {user_info['full_name']} ({user_info['role']})")
    else:
        log(f"Lấy hồ sơ thất bại: {res.text}", False)

    # --- 4. TEST CREATE EMPLOYEE ---
    print("\n--- [4] Testing Create Employee ---")
    emp_code = f"NV_{generate_random_string(4).upper()}"
    payload_emp = {
        "employee_code": emp_code,
        "email": f"emp_{generate_random_string()}@company.com",
        "full_name": "Nguyen Van A",
        "department": "IT",
        "profile_data": {
            "skill": "Python",
            "level": "Senior",
            "uniform_size": "L"
        }
    }
    
    res = requests.post(f"{BASE_URL}/employees/", json=payload_emp, headers=auth_headers)
    if res.status_code == 200:
        emp_data = res.json()['data']
        log(f"Tạo nhân viên OK: {emp_data['employee_code']} - {emp_data['full_name']}")
    else:
        log(f"Tạo nhân viên thất bại: {res.text}", False)

    # --- 5. TEST GET EMPLOYEES LIST ---
    print("\n--- [5] Testing Get List Employees ---")
    res = requests.get(f"{BASE_URL}/employees/", headers=auth_headers)
    if res.status_code == 200:
        list_data = res.json()['data']
        count = len(list_data)
        log(f"Lấy danh sách OK. Tổng số nhân viên: {count}")
    else:
        log(f"Lấy danh sách thất bại: {res.text}", False)

    print(f"\n🚀 KẾT THÚC KIỂM THỬ.")

if __name__ == "__main__":
    run_tests()