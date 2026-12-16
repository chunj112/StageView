# StageView · Vòng đời thanh toán

| Bước | Điều kiện | Kết quả |
| --- | --- | --- |
| Tạo payment | Đơn thuộc tài khoản, có thông tin liên hệ, còn hạn | Payment `PENDING`, số tiền lấy từ snapshot đơn. Cùng idempotency key trả lại cùng yêu cầu. |
| Callback đã xác minh | HMAC mock hợp lệ, tham chiếu, payment, order, tiền tệ và số tiền khớp | Ghi quyết định trong PaymentDeliveries. Delivery lặp cùng nội dung trả quyết định cũ. |
| Đang xử lý | Đã nhận callback PROCESSING | Payment chuyển PROCESSING. Đơn và ghế giữ trạng thái hiện tại. |
| Thất bại, timeout, hủy | Callback hợp lệ cho attempt đang chờ | Payment chuyển FAILED, TIMED_OUT hoặc CANCELLED. Khách có thể tạo lần thanh toán mới khi hold còn hạn. |
| Thành công đúng hạn | Đơn còn hạn và mọi ghế vẫn do đơn đó giữ | Cùng một transaction đặt payment SUCCEEDED, đơn PAID, ghế SOLD, mỗi ghế một vé và xếp hàng email demo. |
| Thành công đến muộn hoặc sau trạng thái kết thúc | Đơn mất hold hoặc lần thanh toán đã kết thúc với kết quả khác | Payment REVIEW. Đơn chưa trả tiền chuyển PAYMENT_REVIEW. Đơn đã PAID giữ vé đã phát hành, khoản bổ sung xuất hiện ở mục đối soát. |
| Trùng mã giao dịch hoặc sai dữ liệu | Payment/order, giá, đơn vị tiền hoặc mã giao dịch không khớp | Ghi lý do và giữ nguyên trạng thái giao dịch. |

Webhook đã ký được chuyển về một schema chuẩn trước khi vào SQL. SQL khóa luồng giữ ghế, hết hạn và quyết toán qua cùng application lock. Ràng buộc duy nhất trên mã giao dịch và vé ngăn phát hành lặp. Sự kiện seat:sold và seat:released phát sau commit.

Trạng thái PAYMENT_REVIEW tồn tại qua các lần chạy job hết hạn. Nhân viên xem tiền và lý do để đối soát. Phase 07 dùng dữ liệu mock và chưa có quy trình hoàn tiền thực tế.
