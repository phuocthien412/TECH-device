# SRL Google Drive Sync - Full Rebuild Guide

Tai lieu nay gom day du cac buoc de ban co the build lai tinh nang SRL sync len Google Drive trong tuong lai.

## 1) Scope tinh nang

Tinh nang hien tai:
- Backend tao file Excel SRL tu DB va sync len Google Drive.
- Trigger sync khi:
  - Import SRL thanh cong.
  - Update device SRL.
  - Delete device SRL.
  - Goi endpoint manual sync.
- Frontend Export SRL:
  - Tai file local.
  - Sau do goi API de sync Google Drive trong cung action.

## 2) Thu vien can co

Trong `backend/requirements.txt` can co:
- `openpyxl`
- `google-api-python-client`
- `google-auth`

Cai dat (neu can):

```bash
backend/venv/Scripts/python.exe -m pip install -r backend/requirements.txt
```

## 3) Cac file code chinh

- `backend/app/services/google_drive_sync.py`
  - Build workbook SRL.
  - Auth service account.
  - Upload/update file len Drive.
  - Bat cac loi cau hinh (`accessNotConfigured`, `storageQuotaExceeded`).
- `backend/app/routers/srl.py`
  - Goi sync sau import/update/delete.
  - Endpoint manual: `POST /api/v1/srl/sync-to-drive`.
- `backend/app/core/config.py`
  - Khai bao bien env cho Drive sync.
- `frontend/src/modules/admin/ExportExcel.tsx`
  - Export SRL local + goi sync Drive ngay sau export.

## 4) Cau hinh ENV day du

Them vao `backend/.env`:

```env
GOOGLE_DRIVE_SYNC_ENABLED=true
GOOGLE_DRIVE_FOLDER_ID=<folder_id>
GOOGLE_DRIVE_SYNC_FILE_NAME=srl_devices.xlsx

# Chon 1 trong 2 cach cap credentials
GOOGLE_SERVICE_ACCOUNT_JSON_PATH=C:\path\to\service-account.json
# GOOGLE_SERVICE_ACCOUNT_JSON_BASE64=<base64_json>
```

Quy tac:
- Chi dung 1 trong 2 bien credentials.
- `GOOGLE_DRIVE_FOLDER_ID` la ID folder dich tren Drive.
- Restart backend sau khi sua `.env`.

## 5) Set up Google Cloud + Drive

### 5.1 Bat Drive API
- Vao dung Google Cloud project cua service account.
- Bat `Google Drive API` trong `APIs & Services -> Library`.

### 5.2 Service account key
- Tao service account.
- Tao JSON key.
- Dat file JSON vao vi tri an toan (khong commit git).

### 5.3 Cap quyen folder
- Share folder Drive dich cho email service account (`client_email` trong JSON).
- Quyen toi thieu: `Editor`.

## 6) Luong chay hien tai

### 6.1 Auto sync backend
- Import SRL -> sync.
- Update SRL -> sync.
- Delete SRL -> sync.

Luu y: hien tai cac trigger tren dang sync theo ten file timestamp (tao ban moi moi lan).

### 6.2 Manual sync
- API: `POST /api/v1/srl/sync-to-drive`.
- Dung de test nhanh va dong bo thu cong.

### 6.3 Frontend export SRL
- Nguoi dung bam Export SRL.
- FE tao va tai file local (timestamp file name).
- FE goi API sync Drive ngay sau export.

## 7) Van de thuong gap va cach fix

### 7.1 `accessNotConfigured`
Mo ta:
- Drive API chua bat dung project.

Fix:
- Bat `Google Drive API` dung project.
- Cho 1-5 phut de propagate.

### 7.2 `storageQuotaExceeded`
Mo ta:
- Service account thuong khong tao file moi duoc trong My Drive ca nhan.

Fix uu tien:
1. Dung Shared Drive (khuyen nghi).
2. Hoac tao san file `srl_devices.xlsx` bang tai khoan nguoi dung, share cho service account, de service account update file do.

Ghi chu:
- Code da co handle truong hop nay va tra ve status ro rang.

## 8) Cach HOLD tinh nang tam thoi

Neu ban muon tam dung tinh nang ma khong xoa code:

```env
GOOGLE_DRIVE_SYNC_ENABLED=false
```

Tac dong:
- Import/update/delete/export van chay binh thuong.
- Sync Drive se bo qua an toan (`status=skipped`).

## 9) Cach RESUME lai sau nay

1. Set lai:

```env
GOOGLE_DRIVE_SYNC_ENABLED=true
```

2. Kiem tra lai:
- Drive API da bat.
- Folder ID dung.
- Service account JSON dung.
- Folder da share dung email service account.

3. Test theo thu tu:
- Goi manual sync endpoint.
- Import 1 batch SRL.
- Thu update/delete 1 device SRL.
- Thu Export SRL tren FE.

## 10) Checklist rebuild nhanh

- [ ] Cai dependencies backend.
- [ ] Cau hinh env Drive.
- [ ] Bat Drive API.
- [ ] Share folder cho service account.
- [ ] Restart backend.
- [ ] Test manual sync.
- [ ] Test auto sync import/update/delete.
- [ ] Test FE export + sync.

