# app/services/importer.py
# Version: 2.0 - Smart Vertical CSV Parser

import pandas as pd
import io
import re
from typing import Dict, Any, List
from fastapi import UploadFile, HTTPException

def clean_text(text: Any) -> str:
    """Làm sạch chuỗi: Xóa khoảng trắng thừa, BOM, ký tự lạ."""
    if pd.isna(text):
        return ""
    text = str(text).strip()
    # Xóa BOM và ký tự ẩn
    text = text.replace('\ufeff', '').replace('\u200b', '')
    # Thay thế ký tự lạ (như trong file mẫu có ) bằng dấu gạch ngang hoặc rỗng
    text = text.replace('', '-')
    return text

def parse_vertical_spec_file(content: bytes, filename: str) -> Dict[str, Any]:
    """
    Parse file CSV/Excel dạng Vertical Key-Value.
    Hỗ trợ cấu trúc phân cấp dựa trên thụt đầu dòng (Indentation) hoặc Group Header.
    """
    try:
        if filename.endswith('.csv'):
            # Đọc CSV, skip bad lines, encoding utf-8
            df = pd.read_csv(io.BytesIO(content), header=None, encoding='utf-8', on_bad_lines='skip')
        elif filename.endswith(('.xls', '.xlsx')):
            df = pd.read_excel(io.BytesIO(content), header=None)
        else:
            raise HTTPException(400, "Chỉ hỗ trợ file .csv hoặc .xlsx")
    except Exception as e:
        raise HTTPException(400, f"Lỗi đọc file: {str(e)}")

    # Chuẩn hóa dữ liệu đầu ra
    parsed_data = {
        "name": "Unknown Device",
        "part_numbers": [],
        "description": "",
        "display": {},
        "spec_order": []
    }

    current_group = "General" # Nhóm mặc định
    parsed_data["display"][current_group] = {}

    # Duyệt qua từng dòng
    for index, row in df.iterrows():
        if len(row) < 2:
            continue

        raw_key = row[0]
        raw_val = row[1]

        # Skip dòng trống
        if pd.isna(raw_key) and pd.isna(raw_val):
            continue

        key = clean_text(raw_key)
        val = clean_text(raw_val)

        # 1. Xử lý Header Group (Nếu Cột 1 có chữ nhưng Cột 2 trống)
        # Ví dụ: "Performance" ở cột 1, cột 2 trống -> Đây là tên nhóm
        if key and not val and pd.isna(raw_val):
            current_group = key
            if current_group not in parsed_data["display"]:
                parsed_data["display"][current_group] = {}
            continue
        
        # Nếu key rỗng mà value có -> bỏ qua hoặc nối vào dòng trước (tạm bỏ qua)
        if not key:
            continue

        # 2. Xử lý các trường đặc biệt (Core Fields)
        key_lower = key.lower()
        
        if "product" in key_lower and "type" not in key_lower:
            # Value mẫu: "AP-503H\n$715 - $860"
            # Lấy dòng đầu tiên làm tên
            parsed_data["name"] = val.split('\n')[0].strip()
            # Thêm vào display
            parsed_data["display"]["Product"] = val
            parsed_data["spec_order"].append("Product")
            continue

        if "part number" in key_lower:
            # Value mẫu: "R3V44A\nR3V42A..."
            parts = [p.strip() for p in val.split('\n') if p.strip()]
            parsed_data["part_numbers"] = parts
            continue

        if "description" in key_lower:
            parsed_data["description"] = val
            parsed_data["display"]["Description"] = val
            parsed_data["spec_order"].append("Description")
            continue

        # 3. Xử lý Specs (Các trường còn lại)
        # Nếu value có xuống dòng, giữ nguyên hoặc chuyển thành list tùy nhu cầu.
        # Ở đây ta giữ nguyên chuỗi (có \n) để hiển thị xuống dòng trên UI.
        
        # Flatten structure - không dùng nested groups
        parsed_data["display"][key] = val
        parsed_data["spec_order"].append(key)

    return parsed_data

async def process_device_file(file: UploadFile) -> Dict[str, Any]:
    content = await file.read()
    data = parse_vertical_spec_file(content, file.filename)
    return data