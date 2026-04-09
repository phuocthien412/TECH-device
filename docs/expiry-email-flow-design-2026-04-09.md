# Expiry Email Flow Design (2026-04-09)

## 1. Muc tieu
Tai lieu nay mo ta luong thong bao email het han SRL da duoc thiet ke va cap nhat:
- Gui auto theo lich scheduler.
- Gui ngay khi cham cac moc quan trong: 180/90/30/7/0.
- Tong hop theo tuan va theo thang.
- Gui tay (manual send) co cooldown/throttle.
- Co preview de kiem tra du lieu moc truoc khi gui.

## 2. Thanh phan chinh
- Service xu ly: `backend/app/services/expiry_email_service.py`
- API admin: `backend/app/routers/admin.py`
- Config he thong: `backend/app/core/config.py`
- UI test scheduler: `frontend/src/modules/admin/email/SchedulerTest.tsx`
- UI notification settings: `frontend/src/modules/admin/email/NotificationSettings.tsx`

## 3. Nguon du lieu va cach tinh days_left
Moi thiet bi duoc map ra item expiry voi cac truong can thiet.

Thu tu lay gia tri ngay het han:
1. `display["End Date"]`
2. `display["end_date"]`
3. `display["END DATE"]`
4. `display["Expiry Date"]`
5. `display["expiry_date"]`
6. fallback `device.end_date` (truong top-level)

Neu khong parse duoc ngay, he thong fallback sang so ngay con lai:
- `display.days_left`
- `display["Days Left"]`
- `display.daysRemaining`
- `display.days_remaining`
- `display["So ngay con lai"]`
- `device.days_left`
- `device.days_remaining`

=> Muc tieu: tranh truong hop UI co so ngay con lai nhung preview moc van 0.

## 4. Quy tac chia section de gui email

### 4.1 Daily sections
Daily section gom cac moc:
- 180 ngay
- 90 ngay
- 30 ngay
- 7 ngay
- 0 ngay

Daily duoc gui khi:
- den `EXPIRY_EMAIL_DAILY_HOUR`, hoac
- bat config `EXPIRY_EMAIL_IMMEDIATE_MILESTONES=True` va co item cham dung mot trong cac moc 180/90/30/7/0.

### 4.2 Weekly summary
Khi vao cua so tuan (`EXPIRY_EMAIL_WEEKLY_DAY` + `EXPIRY_EMAIL_WEEKLY_HOUR`), email gom day du item con han trong dai `180 -> 0`.

### 4.3 Monthly summary
Khi vao cua so thang (`EXPIRY_EMAIL_MONTHLY_DAY` + `EXPIRY_EMAIL_MONTHLY_HOUR`), email gom day du item con han trong dai `180 -> 0`.

### 4.4 Overdue sections
Overdue `-1 .. -7` duoc dua vao khi KHONG nam trong cua so weekly/monthly.

## 5. Debounce, cooldown, throttle

### 5.1 Scheduler debounce
- Config: `EXPIRY_EMAIL_DEBOUNCE_SECONDS`
- Muc dich: tranh gui lap noi dung giong nhau qua sat nhau.
- Manual send co the bypass debounce o service layer.

### 5.2 Manual cooldown theo recipient
- Config: `EXPIRY_EMAIL_MANUAL_COOLDOWN_SECONDS`
- Muc dich: 1 recipient khong bi gui tay lap tuc nhieu lan.

### 5.3 Manual throttle theo actor
- Config: `EXPIRY_EMAIL_MANUAL_ACTOR_THROTTLE_SECONDS`
- Muc dich: 1 admin khong spam request gui tay lien tuc.

## 6. Preview moc tren trang Test Auto
API preview: `GET /api/v1/admin/expiry-email/milestones-preview`

Du lieu tra ve gom:
- `count`: so luong item trong dai moc
- `exact_count`: so luong item cham dung moc
- `samples`: mot so mau thiet bi de kiem tra nhanh

Dinh nghia dai moc trong preview:
- card 180 ngay: `91..180`
- card 90 ngay: `31..90`
- card 30 ngay: `8..30`
- card 7 ngay: `1..7`
- card 0 ngay: `0`

Luu y:
- `exact_count = 0` la binh thuong neu hom nay khong co thiet bi nao dung bang moc do.

## 7. API van hanh quan trong
- Chay ngay scheduler digest:
  - `POST /api/v1/admin/expiry-email/run?force=true&window=all|daily|weekly|monthly`
- Gui tay den danh sach recipient:
  - `POST /api/v1/admin/expiry-email/send`
- Preview moc de test:
  - `GET /api/v1/admin/expiry-email/milestones-preview?limit=4`
- Bulk read config:
  - `POST /api/v1/admin/configs/bulk`
- Bulk update config:
  - `PUT /api/v1/admin/configs/bulk`

## 8. Config can quan ly
- `EXPIRY_EMAIL_ENABLED`
- `EXPIRY_EMAIL_TIMEZONE`
- `EXPIRY_EMAIL_DAILY_HOUR`
- `EXPIRY_EMAIL_WEEKLY_DAY`
- `EXPIRY_EMAIL_WEEKLY_HOUR`
- `EXPIRY_EMAIL_MONTHLY_DAY`
- `EXPIRY_EMAIL_MONTHLY_HOUR`
- `EXPIRY_EMAIL_LOOKAHEAD_DAYS`
- `EXPIRY_EMAIL_RETRY_DELAY_MINUTES`
- `EXPIRY_EMAIL_DEBOUNCE_SECONDS`
- `EXPIRY_EMAIL_IMMEDIATE_MILESTONES`
- `EXPIRY_EMAIL_MANUAL_COOLDOWN_SECONDS`
- `EXPIRY_EMAIL_MANUAL_MAX_RECIPIENTS_PER_REQUEST`
- `EXPIRY_EMAIL_MANUAL_ACTOR_THROTTLE_SECONDS`

## 9. Logging/Audit
Da bo sung audit log cho cua so weekly/monthly:
- action: `EXPIRY_EMAIL_DIGEST_WINDOW_RUN`
- bao gom: window, forced, force_window, status, sent, milestones.

## 10. Tinh trang test
Test backend da duoc cap nhat va chay pass:
- `46 passed`

Cac test da cap nhat gom:
- on dinh fixture async va loop
- cap nhat path endpoint theo router hien tai
- cap nhat assertion theo APIResponse envelope
- bo sung case cho immediate milestones
- bo sung case cho preview theo dai moc va exact_count
