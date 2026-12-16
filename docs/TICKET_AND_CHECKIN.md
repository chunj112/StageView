# StageView · Vé điện tử và check-in

Mỗi OrderItem đã thanh toán có đúng một vé. Trang chi tiết lấy mã vé, sự kiện, ngày giờ, địa điểm, khu vực, hàng, số, giá, hạng và trạng thái qua API kiểm tra chủ sở hữu. Trang Vé của tôi có bộ lọc sắp diễn ra, đã dùng, vô hiệu và tất cả. Vé thanh toán test dùng cho check-in test.

QR mang định dạng `SV1.<ticket-id>.<signature>`. Chữ ký HMAC-SHA256 theo khóa mock phía server, có tiền tố dữ liệu riêng cho vé. Nội dung QR không chứa dữ liệu thanh toán hay thông tin người mua. Vé VOID không trả QR. Mã vé thủ công được sinh ngẫu nhiên và được chấp nhận ở trang check-in của nhân viên đã xác thực.

1. Nhân viên có vai trò ADMIN hoặc CHECKIN_STAFF mở `/check-in` và chọn concert.
2. Nhập mã vé hoặc token QR. Nếu trình duyệt hỗ trợ BarcodeDetector và có quyền camera, có thể chọn Quét QR bằng camera.
3. Chọn Xác minh vé để xem thông tin. Sau đó chọn Xác nhận check-in để thay đổi trạng thái.
4. SQL kiểm tra event, trạng thái ISSUED và khóa vé trong transaction. Một yêu cầu cạnh tranh thành công, các yêu cầu sau nhận cảnh báo đã sử dụng.
5. Admin xem thống kê và nhật ký thanh toán ở `/admin/payments`. Khách xem vé đã sử dụng trong Vé của tôi.

Trang chi tiết và bước xác minh đều chỉ đọc. Check-in thành công ghi giờ UTC và audit actor. Trong kiểm thử tự động, trình duyệt hiển thị QR và nhân viên xác minh token qua form. Camera thật cần một thiết bị và trình duyệt hỗ trợ BarcodeDetector.
