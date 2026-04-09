

## Update UI mobile comparison - 2026-04-09

- Da cap nhat mobile cho ca 2 trang so sanh thiet bi: CmpDeviceList va ClientComparison.
- O mobile, phan bo loc chi hien nut Bo loc (an chip quick-filter va dong tom tat filter).
- Da bo sung nut cai dat cot cho ClientComparison mobile.
- Da thiet ke lai style thanh tim kiem va nut search de de bam hon tren mobile.
- Da canh chinh lai toolbar mobile theo huong gon, de doc va dong bo voi mock trong file nay.

### Update nho - can bang lai layout mobile

- Da can bang lai action row o mobile cho trang cmp device list.
- Khi nut import dung mot minh, nut se span full width de khong bi lech trai.

### Update bo sung - fix responsive lech hang

- Da bo sung wrapper rieng cho nut Import o mobile de CSS bat dung 100%.
- Da canh lai grid action: Search full row, Cot + Refresh cung hang, Import full row.

### Update bo sung - can do dai nut Bo loc

- Da chinh nut Bo loc o mobile (mobileMainOnly) thanh full width, dai bang nut Import.

### Update bo sung - tinh chinh giao dien cho hop ly hon

- Da giam khoang trang giua action va khu bo loc tren mobile.
- Da tinh chinh lai style nut Bo loc: bo goc, mau vien, trang thai active va can doi typo de giao dien gon va dep hon.

### Update bo sung - dong bo do dai admin/client

- Admin: da canh lai ti le nut Bo loc mobile (chieu cao, bo goc, mau) de dong bo hon voi cum nut action va nut Import.
- Client: da bo padding ngang o khu filter mobile de nut Bo loc dai bang nut Cot.

### Update bo sung - dong bo bo loc mobile o cac trang khac

- ClientProductList: mobile da chuyen bo loc ve che do chi hien nut Bo loc (mobileMainOnly), giong trang so sanh.
- SRL DeviceList: mobile da chuyen bo loc ve che do chi hien nut Bo loc (mobileMainOnly), giong trang so sanh.
- Da canh lai spacing wrapper bo loc mobile de giao dien gon va dong nhat hon.

### Update bo sung - action SRL admin + cot SRL client mobile

- SRL admin (`DeviceList`): da sap xep lai action mobile theo bo cuc de nhin ro hon va van giu nguyen hanh vi (`Search` full row, `Columns` + action theo grid, `Import` full row).
- SRL client (`ClientProductList`): da bo sung nut setting cot tren mobile va canh lai layout nut de su dung on dinh.

### Update bo sung - fix cot bi loi so dem + toggle mobile

- Da sua bo dem cot trong `ColumnSettingsDropdown`: chi dem so cot dang hien thuoc tap cot hien tai, tranh loi dang `7/2`.
- SRL admin mobile: nut `Cot` da span full row de dai va can doi hon.
- SRL client mobile: toggle cot da co hieu luc tren giao dien mobile (an/hien brand, status, service status, contract/serial/sla/timeline/note theo cau hinh cot).

### Update bo sung - can bo cuc mobile SRL theo cmp client

- SRL admin: da sap lai action mobile theo nhom ro rang hon: Search full row, Cot full row, row action ngan, Import full row.
- Da them class action rieng (`refresh`, `manual`, `import`) de layout mobile on dinh va de maintain ve sau.

### Update bo sung - can mobile cho Client Product

- ClientProductList: da canh lai action mobile theo style cmp client (grid 2 cot can doi cho `Cot` va `Advanced Search`).
- Da dong bo chieu cao nut, bo goc va spacing voi khu `Bo loc` de tong the gon hon.

### Update bo sung - fix mobile bi ep cot (Client Product)

- Mobile khong con render cac cot desktop trong bang (`Thoi gian`, ...), tranh bi ep ngang va vo bo cuc.
- Cac thong tin theo cot da chon van hoat dong tren mobile qua khu detail trong card san pham.

### Update bo sung - SRL admin hien day du danh sach cot

- Da tach danh sach `Column Settings` rieng cho SRL admin de hien day du cac cot, khong bi rut gon theo bang mobile 2 cot.
- Bo dem cot tren nut `Cot` gio phan anh dung theo tap cot cau hinh day du.

### Update bo sung - fix an/hien cot thuc su hoat dong o SRL mobile

- Da noi `visibleColumns` vao renderer mobile cua SRL (`srlDeviceColumns`) de an/hien thong tin theo tung cot ngay trong card.
- Da cap nhat logic column table mobile trong `useSrlDeviceListData` de ton trong cot duoc bat/tat, co fallback an toan de khong bi trang rong.

### Update bo sung - ten thiet bi 1 dong

- Da chinh ten thiet bi o SRL luon hien thi 1 dong (ellipsis), khong bi rot xuong nhieu dong tren mobile/desktop.

### Update bo sung - bo serial khoi Product name (SRL client)

- Da bo phan serial suffix dang ` - SN-...` khoi ten san pham hien thi o `ClientProductList`.
- Serial Number van duoc giu va hien thi o truong thong tin rieng.

### Update bo sung - Product name 1 dong o SRL client

- Da mo rong regex de loai bo cac bien the serial suffix o cuoi ten (`SN`, `SN Number`, `Serial Number`).
- Da ep Product name hien thi 1 dong + ellipsis, khong bi rot xuong nhieu dong.

### Update bo sung - nut Cot bang do rong o tim kiem

- Mobile client (Product + Comparison): da chinh nut `Cot` full-width giong o tim kiem de bo cuc can doi hon.

### Update bo sung - chieu cao nut Cot bang o tim kiem

- Da dong bo chieu cao nut `Cot` (Column settings) = `42px` de bang voi o tim kiem o cac man list/chinh sua lien quan.

### Update bo sung - matrix header can chinh

- Da chinh header trang matrix so sanh: tieu de desktop khong bi rot xuong hang (ellipsis) va cum `Tat ca thong so` duoc day sat phai.

### Update bo sung - fix runtime import CmpDeviceListCard

- Da bo sung named export cho `CmpDeviceListCard` va doi `CmpDeviceList` sang import named de tranh loi HMR/runtime `does not provide an export named 'default'`.

### Update bo sung - doi vi tri action CMP admin

- Da doi thu tu action tren CMP Device Admin (desktop): `Reload` + `Import` duoc dua sang ben trai, nam sat truoc nut `Cot`.