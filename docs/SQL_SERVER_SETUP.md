# StageView · Thiết lập SQL Server local/test

Môi trường đã dùng trên Windows là SQL Server 2022 Express 16.0.1000.6, instance `.\SQLEXPRESS`, Windows Integrated Authentication, ODBC Driver 17 và Node.js 26.15.0. Database riêng của Phase 06 là `STAGEVIEW_DB_PHASE06_TEST`. Dữ liệu gồm venue, concert, tài khoản và giao dịch giả lập.

Nếu chạy trên máy mới, kiểm tra tên database chưa tồn tại và chỉ tạo database test mới. Dừng trước bước tạo nếu có database cùng tên cần giữ. Các lệnh sau chạy từ thư mục repo với PowerShell:

```powershell
sqlcmd -S 'lpc:.\SQLEXPRESS' -E -b -Q "SELECT name FROM sys.databases WHERE name = N'STAGEVIEW_DB_PHASE06_TEST'"
sqlcmd -S 'lpc:.\SQLEXPRESS' -E -b -Q 'CREATE DATABASE STAGEVIEW_DB_PHASE06_TEST'
foreach ($stageviewSqlFile in @(
  '01_create_schema.sql', '02_seed_reference_data.sql',
  '03_seed_demo_venue.sql', '04_seed_demo_event.sql',
  '06_booking_operations.sql', '05_verify_database.sql'
)) {
  sqlcmd -S 'lpc:.\SQLEXPRESS' -E -d STAGEVIEW_DB_PHASE06_TEST -b -I -f 65001 -i "database/$stageviewSqlFile"
  if ($LASTEXITCODE) { throw "SQL failed in $stageviewSqlFile" }
}
```

Đối với database test đã có schema, kiểm tra bằng script 05. Giữ nguyên dữ liệu cũ. Hai tiến trình local:

```powershell
npm --prefix backend ci
npm --prefix frontend ci
$env:STAGEVIEW_SQL_DATABASE='STAGEVIEW_DB_PHASE06_TEST'
$env:STAGEVIEW_DEMO_PAYMENTS='yes'
npm --prefix backend run dev
# Chạy ở terminal khác
npm --prefix frontend run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Mở [StageView local](http://127.0.0.1:5173). Backend lắng nghe loopback cổng 4316. Đặt cấu hình local dựa theo `backend/.env.example`. Hạn giữ mặc định 300 giây, quét mỗi 5 giây. Khởi tạo admin là tùy chọn, dùng thông tin tổng hợp qua biến môi trường ở hai trường admin trong mẫu. Cấu hình SQL login thay thế phải dùng thông tin test, cung cấp ngoài Git. Dừng backend dev trước khi chạy bài kiểm thử SQL để mỗi fixture chỉ có một job hết hạn. Bộ test tạo fixture có tên ngẫu nhiên trong database Phase 06:

```powershell
$env:STAGEVIEW_SQL_INTEGRATION='1'
npm --prefix backend test
```
