# StageView · Báo cáo Phase 06

## Kết quả

StageView chạy luồng đặt vé trên Express, SQL Server và Socket.IO trong môi trường local/test. Danh mục sự kiện, hồ sơ, trạng thái ghế, giữ chỗ, đơn, quản trị và truy xuất vé dùng REST API. Luồng 3D, GLB fallback, preset, tọa độ Seat ID và camera tiếp tục dùng các module hiện có. Khách có thể xem trước ghế mà chưa tạo hold. Khi tiếp tục đặt vé, SQL kiểm tra toàn bộ 1–6 ghế và khóa đồng thời trong một transaction.

Người dùng B giữ ghế từ một client API có phiên riêng trong khi Chrome đang chọn chính ghế đó. Yêu cầu của phiên Chrome nhận 409, UI cập nhật trạng thái qua Socket.IO. Khi B hủy, Chrome có thể tiếp tục đặt, hoàn tất checkout, thanh toán demo và mở vé. Giữ nhiều ghế có giao nhau, phát hành vé lặp và hết hạn được kiểm tra riêng ở mức SQL.

## Kiểm thử

| Lệnh | Kết quả và phạm vi |
| --- | --- |
| `sqlcmd -S 'lpc:.\SQLEXPRESS' -E -d STAGEVIEW_DB_PHASE06_TEST -b -I -f 65001 -i database/05_verify_database.sql` | Kiểm tra SQL thật. 1.200 ghế vật lý thuộc 5 khu, 3.600 ghế sự kiện thuộc 3 concert seed. |
| `npm --prefix backend run typecheck`, `npm --prefix backend run build` | TypeScript strict và build. |
| `$env:STAGEVIEW_SQL_INTEGRATION='1'; npm --prefix backend test` | 9 bài PASS, gồm 3 unit và 6 SQL integration. Auth và quyền sở hữu, 10 yêu cầu cạnh tranh một ghế (1 thành công, 9 conflict), rollback nhóm giao nhau, retry idempotent, hết hạn cạnh tranh với thanh toán, job giải phóng chủ động, version realtime, giá snapshot và vé duy nhất. Dừng backend dev trước khi chạy bộ integration để job của tiến trình này độc lập. |
| `npm --prefix frontend run lint`, `npm --prefix frontend run build`, `npm --prefix frontend test` | ESLint, TypeScript/Vite và 26 bài kiểm thử. Vite báo cảnh báo chunk 3D vượt 500 kB. |
| `node tests/phase06-browser.cjs` | PASS Chrome desktop trên backend SQL thật. Phiên Chrome và client API độc lập, HTTP 409, UI nhận cập nhật giữ/hủy, checkout, mock payment và vé demo. |
| `node tests/phase05-browser.cjs` | PASS với `VITE_STAGEVIEW_MODE=mock` và `STAGEVIEW_SITE_URL=http://127.0.0.1:5174`. Desktop và mobile giả lập, 5 breakpoint, 3D/2D/danh sách, checkout, thử lại thanh toán, QR, tài khoản, admin và WebGL fallback. |
| `node tests/phase03-browser.cjs`, `node tests/phase04-browser.cjs` | PASS camera, ray picking, tầm mắt, cảm ứng giả lập, giữ định danh scene và seat mesh, cache GLB, lỗi asset và đồ họa Auto/Low/Medium/High. |

Môi trường thực thi gồm Windows, Chrome Headless 159, ANGLE D3D11 với Intel UHD Graphics, Node.js 26.15.0 và SQL Server Express 2022 16.0.1000.6. Dùng database `STAGEVIEW_DB_PHASE06_TEST` riêng và phiên tổng hợp miền `.test`. Hồ sơ Chrome tạm chỉ dùng khi kiểm thử. Chạy hồi quy với `STAGEVIEW_NO_SCREENSHOTS=1` để giữ bằng chứng chụp các phase trước.

## Phạm vi xác minh

- Chưa chạy trên điện thoại thật hoặc Safari/Firefox. Luồng mạng SQL qua UI được thử trên Chrome desktop; mobile Phase 05 được chạy ở khung giả lập Chrome.
- Chưa đo tải nhiều event hoặc thử cấu hình nhiều backend. SQL khóa toàn bộ các transaction booking ở quy mô MVP. Socket.IO và job hết hạn chạy trong cùng tiến trình backend, do đó triển khai nhiều tiến trình sẽ cần đồng bộ phát sự kiện giữa các tiến trình.
- Thanh toán, tài khoản và vé đều phục vụ test cục bộ. Không có cổng thanh toán thật, gửi email thật hay phát hành vé có hiệu lực.
- Các fixture giao dịch được giữ để đối chiếu. Bài integration lưu trữ concert giả của lần chạy hiện tại sau khi kết thúc.

## Tài liệu

[Thiết kế database](DATABASE_DESIGN.md) · [REST API và realtime](API_DOCUMENTATION.md) · [Vòng đời giữ chỗ](BOOKING_STATE_MACHINE.md) · [Thiết lập SQL Server](SQL_SERVER_SETUP.md)
