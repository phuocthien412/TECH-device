# Upload Folder Map & Persistence Guide

Quy uoc nay ap dung cho upload anh trong he thong de file duoc luu theo dung muc/chuc nang va khong mat khi redeploy.

## 1. Cau truc thu muc

Dinh dang luu file:

```text
/uploads/<folder>/<YYYY>/<MM>/<DD>/<timestamp>_<uuid>_<slug>.<ext>
```

Vi du:

```text
/uploads/admin/profile/2026/04/02/1712032456_ab12cd34_avatar.png
/uploads/hrm/employee/2026/04/02/1712032501_ef56gh78_john_doe.jpg
/uploads/srl/device/2026/04/02/1712032605_zz90yy12_switch_front.png
```

## 2. Mapping folder theo chuc nang

- `admin/profile` -> avatar cua quan tri vien
- `client/profile` -> avatar cua nguoi dung client
- `hrm/employee` -> avatar nhan vien
- `srl/manual-device` -> anh khi tao device thu cong
- `srl/device` -> anh khi sua device SRL
- `cmp/brand` -> logo thuong hieu
- `cmp/category` -> anh danh muc
- `cmp/device` -> anh device CMP
- `general` -> fallback mac dinh neu khong truyen folder

## 3. Quy tac luu tru

- Khong dua file upload runtime vao git.
- Chi luu code, khong luu anh dong vao repo.
- Du lieu upload phai nam trong volume/bind mount o VPS.
- Khi deploy/redisploy, khong xoa thu muc uploads tren host.

## 4. Cau hinh backend

- Bien moi truong:
  - `UPLOAD_DIR=/app/data/uploads`
- Mount khuyen nghi trong Docker:
  - `./backend_data/uploads:/app/data/uploads`

## 5. Cach su dung

Frontend khi upload file can gui them form field:

```text
folder=<folder>
```

Backend se tu an toan hoa folder va luu file vao dung thu muc tuong ung.

## 6. Neu can backup

Truoc moi lan deploy:

1. Backup thu muc uploads tren host.
2. Backup database.
3. Rebuild container.
4. Kiem tra lai URL upload cu va moi.
