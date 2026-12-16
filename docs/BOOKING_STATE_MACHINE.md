# StageView · Vòng đời giữ chỗ

| Thao tác | Ghế | Đơn |
| --- | --- | --- |
| Xem ghế, xem 3D, thêm vào danh sách | Giữ nguyên | Chưa tạo |
| Tiếp tục đặt vé | AVAILABLE → HELD | PENDING_PAYMENT |
| Hủy hoặc hết hạn | HELD → AVAILABLE | CANCELLED hoặc EXPIRED |
| Thanh toán test thành công trong thời hạn | HELD → SOLD | PAID, phát hành vé test |
| Thanh toán test thất bại | HELD | PENDING_PAYMENT đến khi thử lại, hủy hoặc hết hạn |
| Quản trị chặn/bỏ chặn | AVAILABLE ↔ BLOCKED | Giữ nguyên |

SQL giữ một application lock thuộc transaction để tuần tự hóa các luồng thay đổi tồn kho, hết hạn và thanh toán trong MVP. `UPDLOCK,HOLDLOCK` đọc theo ID sắp xếp, và lệnh update có điều kiện kiểm tra trạng thái/đơn sở hữu. Tìm ghế sai event, thiếu hoặc không khả dụng thì rollback toàn bộ. Giá được ghi lại tại thời điểm giữ ghế, kể cả giá event thay đổi sau đó. Retry deadlock/lock timeout có giới hạn. Scope khóa toàn hệ thống ưu tiên tính nhất quán ở quy mô MVP, với chi phí giảm throughput khi có nhiều event đồng thời.

SQL xác thực hạn theo UTC ngay khi tạo, hủy hoặc quyết toán đơn. Job quét các hold quá hạn khi server khởi động và theo chu kỳ. Lệnh giải phóng đối chiếu order đang giữ, trạng thái HELD và thời hạn. Một giao dịch đã chuyển SOLD không thể bị job giải phóng. Idempotency phản ánh kết quả commit kể cả khi client mất response.

PAYMENT_REVIEW và REFUNDED được dành trong mô hình trạng thái. Phase 06 chỉ thực thi luồng thanh toán mô phỏng và chưa cung cấp quy trình hoàn tiền hay soát vé.
