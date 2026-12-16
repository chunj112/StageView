# Báo cáo Phase 05

## Bàn giao

- Website StageView bằng tiếng Việt có trang chủ, danh mục, trang concert, chọn ghế, checkout, thanh toán, kết quả, vé, tài khoản và quản trị demo. Trang danh mục hỗ trợ lọc theo tên/nghệ sĩ, địa điểm và ngày. Toàn bộ sự kiện và nghệ sĩ trong bản demo là hư cấu.
- Trang chọn ghế ưu tiên canvas. Các chức năng overview, top view, zoom, reset, fullscreen, preset, chọn khu vực và góc nhìn tầm mắt dùng lớp điều khiển Phase 03–04. Scene, GLB và fallback, Seat ID và ma trận 1.200 ghế được giữ nguyên. Bộ lọc chỉ thay đổi màu hiển thị của ghế ngoài điều kiện trong 3D.
- Sơ đồ SVG và danh sách có thể thao tác bằng bàn phím cùng đọc layout của arena và dùng chung trạng thái lựa chọn. Khi WebGL không khả dụng, website mở danh sách và vẫn cho đổi sang sơ đồ 2D. Trên mobile có bottom sheet và thanh xác nhận ghế cố định phía dưới.
- Checkout giữ chỗ **mô phỏng** 10 phút trong phiên, lưu giá tại thời điểm tạo đơn, kiểm tra ghế còn trống và không nhận quá 6 ghế. Thanh toán có kịch bản thành công và thất bại, trạng thái hết hạn và thử lại. Vé QR mã hóa chuỗi bắt đầu bằng `STAGEVIEW DEMO ONLY`; vé chỉ dùng để thử giao diện.
- Quản trị có tổng quan, danh sách concert, chỉnh giá/hạng và trạng thái ghế demo, danh sách đơn và vé. Tài khoản dùng email mẫu, không có trường mật khẩu. Hồ sơ, đơn và cấu hình quản trị demo chỉ lưu vào `sessionStorage`. Tất cả yêu cầu thanh toán được mô phỏng trong trình duyệt, không có trường thẻ.
- `/preview` giữ giao diện kỹ thuật của các phase trước để chạy hồi quy camera và đồ họa. Ứng dụng tải module arena khi vào trang cần 3D.

## Routes

| Nhóm | Địa chỉ |
| --- | --- |
| Khám phá | `/`, `/events`, `/events/:eventId` |
| Đặt chỗ | `/events/:eventId/booking`, `/checkout/:orderId`, `/payment/:orderId`, `/booking/success/:orderId` |
| Vé | `/my-tickets`, `/tickets/:ticketId` |
| Tài khoản và quản trị | `/login`, `/register`, `/profile`, `/admin` |
| Kiểm tra 3D | `/preview` |

## Thiết kế và tài nguyên

Màu nền `#0B0E17`, surface `#161B2B`, primary `#8B5CF6`, cyan `#22D3EE` và text `#F8FAFC`. Button, trường nhập liệu, trạng thái ghế, dialog/modal/drawer/bottom sheet, empty/error/loading, stepper và countdown dùng chung. Font mặc định là Segoe UI và font hệ thống hỗ trợ tiếng Việt. Focus ring, nhãn, trạng thái bằng chữ/ký hiệu và reduced motion được áp dụng. Native date picker có thể hiển thị định dạng theo locale của trình duyệt.

Ảnh concept gốc vẫn chưa có trong checkout. Thiết kế theo mô tả Dark Cinematic. Ba poster hư cấu dùng ImageGen tích hợp và được mã hóa WebP trong workspace. Ảnh arena trên trang chủ được cắt từ screenshot Phase 04 do dự án tạo.

| Tệp | Prompt dùng trong ImageGen tích hợp |
| --- | --- |
| `frontend/public/posters/midnight.webp` | Photorealistic-natural promotional hero image. Wide 16:9 premium editorial concert photography for a fictional electronic music festival called Midnight Frequencies, no text; tower of violet LED rays and cyan light forming a generous architectural arc over an indoor arena stage, crowd silhouettes at bottom, strongest bright light and focal point in right half, nearly black purple moody negative space on left for white text overlay, cinematic smoky atmospheric haze, realistic camera, generous dark upper corners, no logos |
| `frontend/public/posters/neon.webp` | Photorealistic-natural promotional hero image. Wide 16:9 editorial concert photo for a fictional synth music event, no text, cyan and pink lasers across a dark indoor live music venue seen through audience, glowing suspended square truss, sophisticated cyber violet mood with very strong cobalt lighting, atmospheric, editorial concert photography, no logos |
| `frontend/public/posters/afterglow.webp` | Photorealistic-natural promotional hero image. Wide 16:9 editorial concert photo, no text, an intimate alt pop concert in fictional arena, bright sunset amber coral spotlights wash suspended stage canopy over crowd silhouettes, deep midnight lilac shadows, realistic contrast, no branding, no text |

Bộ mã QR `qrcode-generator` 2.0.4 (MIT) chạy cục bộ; không gửi dữ liệu đến dịch vụ QR.

## Kiểm thử

Chạy trong `frontend/` với Node.js 26.15.0, npm 11.21.3, Windows.

```sh
npm run lint
npx --no-install tsc --noEmit
npm run build
npm run test
```

Kiểm tra giao diện từ gốc dự án, với Vite đang chạy ở cổng 5173. Đặt biến môi trường `STAGEVIEW_NO_SCREENSHOTS=1` cho các lượt hồi quy để giữ ảnh cũ.

```sh
node tests/phase03-browser.cjs
node tests/phase04-browser.cjs
node tests/phase05-browser.cjs
```

Chrome 158 headless trên Windows, WebGL 2 qua ANGLE Direct3D 11/Intel UHD Graphics. Kiểm thử responsive ở 360, 390, 768, 1024 và 1440 px. Khung mobile dùng mô phỏng cảm ứng của Chrome.

| Kiểm tra | Kết quả |
| --- | --- |
| Lint và TypeScript strict | Đạt. |
| Build cục bộ | Đạt. JavaScript vào website khoảng 293 kB sau minify; chunk WebGL khoảng 1,08 MB, tải theo route và vẫn có cảnh báo kích thước. |
| Unit test | 26/26 test đạt trong 9 file. Thêm test lọc ghế, ghế liền nhau, giữ chỗ, hết hạn, giá đã chốt và vòng đời vé demo. |
| Hồi quy Phase 03–04 | Đạt kiểm thử click ghế, camera tầm mắt, chuột/chạm, các preset, cache GLB, lỗi tải GLB và WebGL fallback. |
| E2E Phase 05 desktop | Đạt luồng đầy đủ. Kiểm tra picking trực tiếp trên 3D, chọn ghế bằng bàn phím, 2D/danh sách, chế độ toàn màn hình hoặc lớp phủ của trình duyệt, thất bại rồi thử lại thanh toán và QR. |
| E2E Phase 05 mobile mô phỏng | Đạt chạm chọn ghế từ 2D, kéo góc nhìn, xác nhận bằng thanh cố định, bottom sheet, checkout và thanh toán thành công. Kiểm tra cả hết hạn, đăng nhập/đăng ký, các tab quản trị và danh sách khi tắt WebGL. |

## Ảnh nghiệm thu

| Desktop | Mobile mô phỏng |
| --- | --- |
| [Trang chủ](references/phase-05/desktop-home.png) | [Trang chủ](references/phase-05/mobile-home.png) |
| [Chi tiết sự kiện](references/phase-05/desktop-event.png) | [Sơ đồ 2D](references/phase-05/mobile-map.png) |
| [Chọn ghế 3D](references/phase-05/desktop-booking.png) | [Góc nhìn tại ghế](references/phase-05/mobile-seat-view.png) |
| [Góc nhìn tại ghế](references/phase-05/desktop-seat-view.png) | [Bottom sheet và đơn đặt vé](references/phase-05/mobile-bottom-sheet.png) |
| [Checkout](references/phase-05/desktop-checkout.png) | [Vé của tôi](references/phase-05/mobile-tickets.png) |
| [Vé demo và QR](references/phase-05/desktop-ticket.png) | |

## Giới hạn

Chưa kiểm thử trên điện thoại/tablet thật, Safari, Firefox hoặc bằng screen reader thật. Phiên demo không đồng bộ giữa nhiều tab hoặc thiết bị và không phải cơ chế xác thực, đặt chỗ, xử lý thanh toán hay phát hành vé của một hệ thống vận hành. Công việc dừng tại Phase 05 trong checkout cục bộ.
