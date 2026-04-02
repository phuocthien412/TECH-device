# Changelog - 02/04/2026

## Muc tieu va pham vi
- Khong ghi de ghi chu note tren web khi import Excel SRL neu note da duoc cap nhat boi nguoi dung.
- Tao thong bao khi co cap nhat ghi chu.
- Thong bao realtime bang SSE, hien thi ro da thay doi gi.
- Bo sung chi tiet mo rong trong tung thong bao.
- Day du da ngon ngu Anh va Viet cho cac noi dung moi.
- Cap nhat Help Guide:
  - Them huong dan thong bao lien quan import cap nhat.
  - Bo phan huong dan nguoi dung.
  - Mo rong huong dan cho cac muc trong Settings.
- Them thong bao khi tao hoac xoa lich trinh service calendar.
- Toi uu luong realtime de giam giat lag va gom unread count vao store dung chung.
- Harden ket noi SSE keep-alive/reconnect qua backend va Nginx.

## Backend

### SRL import va note
- File: backend/app/routers/srl.py
- Ket qua:
  - Bo sung co che lay va map truong note an toan.
  - Khi import save, note da co va da duoc cap nhat tren web se duoc uu tien giu lai, khong bi ghi de boi file moi.
  - Phat hien thay doi note va tao metadata thay doi de frontend hien thi chi tiet.

### Notification stream va API
- File: backend/app/routers/notifications.py
- Ket qua:
  - SSE stream van hoat dong theo role/user filter.
  - Co heartbeat dinh ky bang dong keep-alive.
  - Hardening moi:
    - Them retry: 5000 de client reconnect on dinh hon khi roi ket noi.
    - Them header no-cache, no-transform.
    - Them X-Accel-Buffering: no de tranh bi proxy dem du lieu SSE.

### Service calendar notifications
- File: backend/app/routers/srl.py
- Ket qua:
  - Tao thong bao khi them lich trinh.
  - Tao thong bao khi xoa lich trinh.
  - Metadata du de frontend render thong diep va chi tiet theo ngu canh.

### Broker
- File: backend/app/services/notification_broker.py
- Ket qua:
  - Duy tri subscribe/unsubscribe queue.
  - Co xu ly queue full bang cach bo item cu de uu tien item moi.

## Frontend

### Header bell va Notification List realtime
- File: frontend/src/components/layout/AdminLayout.tsx
- File: frontend/src/modules/admin/NotificationList/index.tsx
- File: frontend/src/services/notificationService.ts
- Ket qua:
  - Dung chung 1 luong notification stream de tranh mo nhieu ket noi SSE khong can thiet.
  - Header bell va trang Notifications cap nhat realtime nhat quan.
  - Da thay the cac duong goi unread cu bang luong store dung chung.

### Store dung chung cho unread count
- File: frontend/src/store/useNotificationStore.ts
- File: frontend/src/store/useAppStore.ts
- Ket qua:
  - Tao store rieng cho unread notification count.
  - Co refresh truc tiep va refresh debounce de giam request lap.
  - Co start/stop sync theo stream de tranh ro ri tai nguyen.
  - Loai bo unread count khoi app store tong de tranh trung nguon su that.

### Notification UI chi tiet thay doi
- File: frontend/src/modules/admin/NotificationList/components/NotificationItem.tsx
- Ket qua:
  - Hien thi duoc tieu de/noi dung theo translation key neu co.
  - Hien thi duoc cac truong thay doi va note changes.
  - Co che mo rong/thu gon chi tiet trong tung thong bao.

## Help Guide
- File: frontend/src/modules/admin/HelpGuide/index.tsx
- File: frontend/src/modules/admin/HelpGuide/tabs/DevicesTab.tsx
- File: frontend/src/modules/admin/HelpGuide/tabs/SettingsTab.tsx
- Ket qua:
  - Bo tab huong dan nguoi dung.
  - Them huong dan cho thong bao cap nhat import o Devices.
  - Mo rong huong dan cac muc trong Settings theo dang section de theo doi.

## i18n
- File: frontend/src/i18n/locales/en.json
- File: frontend/src/i18n/locales/vi.json
- Ket qua:
  - Bo sung day du key cho:
    - Thong bao cap nhat note.
    - Chuoi mo rong/thu gon chi tiet thay doi.
    - Thong bao tao/xoa service calendar.
    - Noi dung Help Guide moi cho Settings va Devices.

## Nginx va keep-alive
- File: frontend/nginx/default.conf
- Ket qua:
  - Them location rieng cho endpoint SSE /api/v1/notifications/stream.
  - Tat proxy buffering cho stream.
  - Tang proxy read timeout de ket noi dai han on dinh hon.
  - Dat header tranh buffering o layer proxy.

## Ket qua hien tai
- Da dat duoc muc tieu nghiep vu chinh:
  - Khong ghi de note khi import SRL neu note tren web da thay doi.
  - Co thong bao khi note thay doi va khi tao/xoa lich trinh.
  - Realtime SSE cho header va danh sach thong bao.
  - Giam giat lag nho stream dung chung + debounce unread refresh + store dung chung.
  - Help Guide va i18n da cap nhat day du theo yeu cau.

## Public lookup hardening moi
- Bo lookup token nhung trong frontend bundle.
- Them session cookie HttpOnly ky ngan han cho trang tra cuu cong khai.
- Frontend se xin session truoc khi tra cuu va goi lookup bang `withCredentials`.
- Doc `docs/public_lookup.md` da duoc cap nhat theo cach deploy moi.

## Realtime SSE rollout bo sung (toan du an)

### Da chuyen tu polling sang SSE
- Dashboard stats
  - Backend: backend/app/routers/admin.py
    - Them endpoint SSE: /api/v1/admin/stats/stream
  - Frontend: frontend/src/modules/admin/Dashboard/index.tsx
    - Bo setInterval 2s, chuyen sang EventSource event stats

- Maintenance logs
  - Backend: backend/app/routers/maintenance.py
    - Them endpoint SSE: /api/v1/admin/maintenance/logs/stream
  - Frontend: frontend/src/modules/admin/MaintenancePage.tsx
    - Bo setInterval 1.5s, chuyen sang EventSource event logs theo page/filter

- Employee list
  - Backend: backend/app/routers/employees.py
    - Them endpoint SSE: /api/v1/employees/stream
  - Frontend: frontend/src/modules/hrm/EmployeeList.tsx
    - Bo setInterval 5s, chuyen sang EventSource event employees

- Client expiring count
  - Backend: backend/app/routers/srl.py
    - Them endpoint API count: /api/v1/srl/devices/expiring-count
    - Them endpoint SSE: /api/v1/srl/devices/expiring-count/stream
  - Frontend: frontend/src/components/layout/ClientLayout.tsx
    - Bo polling 5 phut, chuyen sang EventSource event expiring_count

### Stream hardening cho cac endpoint moi
- Backend stream headers va retry:
  - retry: 5000
  - Cache-Control: no-cache, no-transform
  - X-Accel-Buffering: no

- Nginx stream routing:
  - File: frontend/nginx/default.conf
  - Them regex location cho tat ca endpoint /api/v1/.../stream de tat buffering va tang read timeout.

### Polling con lai (khong phai data realtime)
- AdminLayout keep-alive ping 60s:
  - frontend/src/components/layout/AdminLayout.tsx
  - Muc dich giu session warm, khong phai luong du lieu realtime.
- PublicLookup countdown timer:
  - frontend/src/modules/public/PublicLookupPage.tsx
  - Muc dich UI countdown, khong phai API polling.

## Trang thai kiem tra
- Kiem tra tinh hop le file da chinh sua:
  - frontend/src/components/layout/AdminLayout.tsx: khong bao loi.
  - backend/app/routers/notifications.py: khong bao loi.
- Kiem tra runtime stream/reconnect thuc te:
  - Chua chot ket qua do luot test terminal bi bo qua trong phien lam viec.
  - Co the chay lai smoke test nho de xac nhan reconnect khi ngat ket noi ngan.

## De xuat buoc tiep theo
1. Chay smoke test runtime SSE tren moi truong dang chay:
   - Mo trang admin da dang nhap.
   - Tao test notification.
   - Quan sat header bell va Notification List cap nhat realtime.
2. Gia lap ngat ket noi ngan (tam dung mang/proxy), sau do khoi phuc:
   - Xac nhan EventSource reconnect theo retry.
3. Neu deploy qua reverse proxy ngoai container frontend:
   - Dam bao proxy ngoai cung tat buffering cho endpoint stream tuong tu.
