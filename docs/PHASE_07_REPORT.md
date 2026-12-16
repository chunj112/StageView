# StageView · Báo cáo Phase 07

## Bàn giao

Payment mock hoạt động trên database riêng `STAGEVIEW_DB_PHASE07_TEST`. Một giao dịch SQL xác thực trạng thái hold, ghi kết quả payment, chuyển đơn thành PAID, ghế thành SOLD và tạo vé. Socket.IO phát thông báo sau commit. Callback lặp được nhận diện theo ID, fingerprint và mã tham chiếu. Payment đến muộn được lưu để đối soát, kể cả khi ghế đã được bán cho một đơn khác.

Vé điện tử hiển thị QR đã ký, mã vé, sự kiện, ghế, giá và trạng thái. Check-in xác minh trước khi ghi, hỗ trợ token QR và mã thủ công. ADMIN và CHECKIN_STAFF có quyền check-in. Admin xem giao dịch, đơn, dấu vết callback, email demo và thống kê sử dụng vé.

## Kiểm thử

| Lệnh | Phạm vi |
| --- | --- |
| `sqlcmd -S 'lpc:.\SQLEXPRESS' -E -d STAGEVIEW_DB_PHASE07_TEST -b -I -f 65001 -i database/07_payment_ticketing.sql` | Migration Phase 07 chạy thành công trên database riêng. |
| `npm --prefix backend run typecheck`, `npm --prefix backend run build` | TypeScript strict và build backend. |
| Với `STAGEVIEW_PAYMENT_INTEGRATION=1`, `STAGEVIEW_SQL_INTEGRATION=1` và `STAGEVIEW_REGRESSION_IN_PHASE07=1`, chạy `npm --prefix backend test -- --no-file-parallelism` | 15 bài PASS gồm 6 unit, 6 SQL hồi quy Phase 06 và 3 SQL integration Phase 07. Kiểm tra thành công, thất bại, đang xử lý, hủy, timeout, chữ ký sai, sai mã đơn/tiền/đơn vị tiền, callback hoặc tham chiếu trùng, phát hành vé đúng một lần, quyền sở hữu, chữ ký QR, vé vô hiệu, check-in khác sự kiện hoặc cạnh tranh. Kiểm tra hết hạn cùng lúc callback và ghế đã bán cho đơn khác. |
| `npm --prefix frontend run lint`, `npm --prefix frontend run build`, `npm --prefix frontend test` | ESLint, TypeScript/Vite và 26 bài test frontend. Vite cảnh báo chunk 3D lớn hơn 500 kB. |
| `node tests/phase07-browser.cjs` | PASS trên Chrome Headless 159. Từ trang chủ đến concert, click đúng ghế trên canvas 3D, góc nhìn tại ghế, đăng ký, giữ chỗ, checkout, mock có callback lặp, client Socket.IO độc lập nhận SOLD, mở và tải lại vé cùng ID, kiểm tra QR ở viewport 390 px, check-in qua giao diện nhân viên và xác nhận vé đã sử dụng. |

Windows, Node.js 26.15.0 và SQL Server 2022 Express 16.0.1000.6. API test dùng cổng 4317, web test dùng cổng 5177. Dữ liệu dùng địa chỉ tổng hợp miền `.test`. Tài khoản, giao dịch và vé kiểm thử được lưu để đối chiếu, sự kiện fixture của SQL suite được lưu trữ khi suite kết thúc.

## Giới hạn xác minh

- Adapter payOS chỉ được kiểm tra với SDK stub. Cấu hình runtime chỉ cho mock local hoặc tắt provider. [SDK Node.js chính thức](https://payos.vn/docs/sdks/back-end/node/) · [Môi trường test payOS](https://payos.vn/docs/moi-truong-test/)
- Timeout của provider là kịch bản mock. Email nằm trong outbox demo SQL và dùng adapter ghi trạng thái.
- Camera trên thiết bị thật, Safari và Firefox chưa được kiểm chứng.

[Thiết lập thanh toán](PAYMENT_SETUP.md) · [Trạng thái thanh toán](PAYMENT_STATE_MACHINE.md) · [Vé và check-in](TICKET_AND_CHECKIN.md)
