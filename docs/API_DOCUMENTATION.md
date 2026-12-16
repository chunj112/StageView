# StageView · REST API và realtime

Đặc tả OpenAPI tại `GET /api/openapi.json`. Frontend gọi cùng origin qua proxy Vite. Các thao tác ghi kiểm tra Origin. Phiên đăng nhập là cookie HttpOnly, credential chỉ dành cho môi trường test, và tài khoản mẫu phải dùng địa chỉ miền `.test`.

| Nhóm | Endpoint |
| --- | --- |
| Danh tính | GET /api/auth/me, POST /api/auth/register, POST /api/auth/login, POST /api/auth/logout, PATCH /api/auth/me |
| Danh mục | GET /api/events, GET /api/events/:eventId, GET /api/events/:eventId/layout, GET /api/events/:eventId/seats |
| Giữ ghế | POST /api/holds, GET /api/holds/:holdId, DELETE /api/holds/:holdId |
| Đơn | GET /api/orders/me, GET /api/orders/:orderId, PATCH /api/orders/:orderId/contact, POST /api/orders/:orderId/cancel |
| Thanh toán test | POST /api/orders/:orderId/payments/demo |
| Vé | GET /api/tickets/:ticketId |
| Admin | GET/POST /api/admin/events và /api/admin/venues, PATCH tài nguyên theo ID, GET /api/admin/layouts, /api/admin/orders, /api/admin/stats. Đặc tả OpenAPI ghi các endpoint giá và tồn kho. |

POST hold dùng `Idempotency-Key` duy nhất cho mỗi ý định và body gồm `eventId`, `eventSeatIds` (1–6 ID từ API tồn kho). Response gồm đơn, giá tính từ SQL, `expiresAt` và `serverNow`. Lần đầu thành công trả 201. Gửi lại với cùng khóa và cùng tập ghế trả cùng đơn, HTTP 200. Đổi ghế dưới cùng khóa, ghế bị giữ/mua/chặn, hoặc đã hết hạn có thể trả 409. Tài nguyên thuộc khách khác trả 404.

Socket.IO tham gia room bằng `event:subscribe` với ID event. Server phát `seat:held`, `seat:released`, `seat:sold`, `seat:blocked` và `seat:updated` sau commit. Payload chứa event ID cùng ghế đã đổi và version. UI bỏ phiên bản cũ, đồng bộ lại qua REST khi kết nối lại và so khớp layoutVersion trước khi cho đặt ghế.
