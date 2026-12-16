# StageView · Chạy thanh toán Phase 07

Phase 07 dùng database `STAGEVIEW_DB_PHASE07_TEST`, API cổng 4317 và Vite cổng 5177. Frontend dùng `vite.phase07.config.ts` với proxy riêng để chạy cùng môi trường Phase 06.

Khi thiết lập trên máy mới, kiểm tra tên database test chưa tồn tại trước khi tạo. Sau đó chạy các tệp SQL từ thư mục gốc theo thứ tự sau:

```powershell
foreach ($stageviewSqlFile in @(
  '01_create_schema.sql','02_seed_reference_data.sql',
  '03_seed_demo_venue.sql','04_seed_demo_event.sql',
  '06_booking_operations.sql','07_payment_ticketing.sql','05_verify_database.sql'
)) {
  sqlcmd -S 'lpc:.\SQLEXPRESS' -E -d STAGEVIEW_DB_PHASE07_TEST -b -I -f 65001 -i "database/$stageviewSqlFile"
  if ($LASTEXITCODE) { throw "SQL failed in $stageviewSqlFile" }
}
```

Database trên checkout hiện tại đã được tạo và seed. Chạy các lệnh sau từ thư mục gốc trong terminal API:

```powershell
$env:STAGEVIEW_SQL_DATABASE='STAGEVIEW_DB_PHASE07_TEST'
$env:STAGEVIEW_PORT='4317'
$env:STAGEVIEW_ORIGINS='http://127.0.0.1:5177'
$env:PAYMENT_PROVIDER='mock'
$env:STAGEVIEW_MOCK_WEBHOOK_KEY=[Guid]::NewGuid().ToString()+[Guid]::NewGuid().ToString()
$env:STAGEVIEW_ADMIN_EMAIL='stageview-admin@example.test'
$env:STAGEVIEW_ADMIN_PASSWORD='Synthetic-only-'+[Guid]::NewGuid().ToString()
npm --prefix backend run dev
```

Dùng cùng giá trị khóa mock trong các lần khởi động nếu muốn QR đã chụp tiếp tục xác thực. Admin chỉ được khởi tạo cho email mới. Dùng email `.test` khác nếu địa chỉ mẫu đã được khởi tạo từ lần chạy trước với mật khẩu khác. Giữ giá trị ngoài Git. Trong terminal Vite:

```powershell
npm --prefix frontend run dev -- --config vite.phase07.config.ts --host 127.0.0.1 --port 5177 --strictPort
```

Mở [StageView Phase 07](http://127.0.0.1:5177). Trang admin và check-in ở `/admin/payments` và `/check-in`. Đặc tả endpoint ở `/api/openapi.json`.

## Chuẩn bị payOS

`PAYMENT_PROVIDER=mock` kích hoạt provider local. `disabled` tắt payment Phase 07. Cấu hình hiện tại từ chối `payos` khi khởi động. Mock cũng bị chặn trong `NODE_ENV=production`.

Adapter `PayOSPaymentProvider` dùng interface tương thích SDK và được thử với SDK stub. Để kích hoạt ở một đợt được cấp phép riêng, cần ghim phiên bản chính thức `@payos/node`, cấp `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`, `PAYMENT_RETURN_URL` và `PAYMENT_CANCEL_URL` qua secret manager, lưu ánh xạ mã đơn số với payment link, rồi nối route webhook và quy trình đối soát của môi trường được duyệt. Redirect chỉ điều hướng trình duyệt. Webhook SDK xác minh mới có thể tham gia quyết toán. [SDK Node.js chính thức](https://payos.vn/docs/sdks/back-end/node/) · [payOS API](https://payos.vn/docs/api/)

Theo tài liệu chính thức, payOS dùng môi trường API thực tế cho thử tích hợp. Phase 07 dùng mock local và adapter stub cho toàn bộ kiểm thử. [Môi trường test payOS](https://payos.vn/docs/moi-truong-test/)
