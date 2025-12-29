# 🚀 MASTER PROMPT: Module CMP (Device Comparison) & Database Design

**Role:** Database Architect & Backend Lead.
**Project Context:** Xây dựng module **So sánh Thiết bị (CMP)** cho hệ thống ReactJS + Python FastAPI + MongoDB.

-----

## 1. Nghiệp vụ Module CMP (Feature Requirements)

### A. Quản lý & Nhập liệu (Backend/Admin)

1.  **Quản lý Hãng & Danh mục (Brand & Category Management):**
    *   **Brand:** Tạo, sửa, xóa các hãng sản xuất (VD: HPE, Cisco).
    *   **Category:** Tạo danh mục theo cấu trúc cây (Tree Structure).
    *   **Liên kết:** Mỗi thiết bị phải thuộc về một Hãng và một Danh mục cụ thể.

2.  **Smart Import (Bulk Upload):**
    *   **Input:** Upload hàng loạt file CSV (xuất từ Excel).
    *   **Đặc thù dữ liệu:** File CSV có cấu trúc phân cấp (Hierarchy) thể hiện bằng **thụt đầu dòng (indentation)**.
    *   **Xử lý:** Python tự động parse cấu trúc này thành **Nested Object** và lưu vào MongoDB.

3.  **Dual Mode Editing (Chỉnh sửa linh hoạt):**
    *   **UI Mode:** Giao diện Form trực quan, Drag & Drop.
    *   **JSON Mode:** Sửa trực tiếp cấu trúc JSON (Raw Mode).

### B. Hiển thị & So sánh (Frontend/Client)

1.  **Search & Filter:**
    *   Tìm kiếm thiết bị theo Tên, Hãng, Danh mục.
    *   Bộ lọc nâng cao dựa trên các thông số kỹ thuật.

2.  **Matrix Comparison (So sánh ma trận):**
    *   Chọn tối đa 3-5 thiết bị để so sánh.
    *   Hệ thống tự động **gộp (merge)** tất cả các trường thông số.
    *   **Highlight Differences:** Tự động tô màu các thông số khác nhau.

-----

## 2. Thiết kế Database (MongoDB Schema)

**Naming Convention:** Prefix `cmp_`.

### Collection: `cmp_devices` (Core)
```json
{
  "_id": "ObjectId",
  "brand_id": "ObjectId(Ref: cmp_brands)",
  "category_id": "ObjectId(Ref: cmp_categories)",
  "name": "Aruba 2930F",
  "slug": "aruba-2930f",
  "image": "/uploads/devices/img_123.jpg",
  "is_active": true,
  
  // Dữ liệu thông số kỹ thuật động (Schemaless)
  // Được trích xuất từ raw_data.specifications
  "specs": {
    "Performance.Switching Capacity": "128 Gbps",
    "Physical.Ports": "24x 1G"
  },
  
  // Backup dữ liệu gốc & Cấu trúc chuẩn cho Visual Editor
  "raw_data": {
    "general_info": { ... },
    "specifications": [
      { "category": "Performance", "attributes": [{ "key": "Switching Capacity", "value": "128 Gbps" }] }
    ]
  }
}
```
