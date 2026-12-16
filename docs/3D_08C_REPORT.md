# StageView · 3D.08C Ổn định góc nhìn ghế

**Trạng thái:** Chờ chủ dự án nghiệm thu.

## Khựng ở lần mở góc nhìn đầu

Với cùng ghế `vip-floor-A-1-1`, chi phí trong `WebGLRenderer.render` cao ở lượt đầu và giảm rõ ở lượt hai. Sau khi thử đưa texture của mái và nội thất đã giải mã lên GPU sớm hơn, p95 CPU submit lượt đầu desktop giảm từ 1.132 xuống 665 ms. Kết quả phù hợp với việc chuyển một phần chi phí chuẩn bị tài nguyên ra khỏi lượt render đầu. Phép đo chưa tách riêng chi phí biên dịch shader, upload geometry và upload texture.

- `idleRoomTextures.ts`, `useApprovedArena.ts` và `VenueViewport.tsx` dùng lại texture của GLB đã tải, upload tối đa một texture mỗi vòng frame/idle với ít nhất 4 ms ngân sách rảnh. Chỉ thực hiện ở section ổn định, dừng khi camera chuyển chế độ hoặc viewport được tháo. Trình duyệt thiếu idle callback dùng đường tải hiện tại. Camera không chờ bộ chuẩn bị texture.
- Lịch tải bytes khi bay vào khu và giải mã khi đã tới khu được giữ. Texture dùng chung được khử trùng lặp trong bộ chuẩn bị. Các lượt đo đều ghi 15 request GLB cho 15 URL riêng.
- `BookingPage.tsx` và `site.css` phân biệt trạng thái vào POV, về sơ đồ và đang chuẩn bị tài nguyên. Khi GLB lỗi hoặc thiếu WebGL, thao tác sang 2D/danh sách nằm ngay cạnh thông báo. Nút chuyển chế độ giữ ghế đã xem và đưa focus về nút chế độ tương ứng.

## Đo trước và sau

Chrome Headless 159, Windows, Intel UHD qua ANGLE D3D11, booking mock cổng 5196. Desktop 1440×920 preset Cao và mobile giả lập 390×844 preset Thấp trên cùng GPU desktop. Mỗi lượt dùng profile Chrome mới, chờ 1 giây sau khi section đã sẵn sàng để mô phỏng thời gian chọn ghế. Không có độ trễ chờ thêm trong ứng dụng.

| Phép đo | Desktop trước → sau | Mobile giả lập trước → sau |
| --- | ---: | ---: |
| POV lần đầu, đến khi camera và tài nguyên sẵn sàng | 1.687 → 1.221 ms (−28%) | 725 → 648 ms (−11%) |
| Về sơ đồ rồi xem lại cùng ghế | 571 → 573 ms | 572 → 569 ms |
| Xoay POV, FPS / frame p95 | 35,4 / 46,7 ms → 37,3 / 43,3 ms | 60,0 / 17,3 ms → 60,0 / 17,1 ms |
| Bay vào section, frame p95 | 33,9 → 34,4 ms | 33,7 → 33,6 ms |
| Toàn cảnh sẵn sàng từ lúc điều hướng | 6.628 → 2.923 ms | 2.018 → 1.823 ms |

Thời gian toàn cảnh có cả Vite và cache của máy chủ. Hai lượt tuần tự trên cùng máy chưa đủ để quy chênh lệch tải ban đầu cho thay đổi. Desktop POV vẫn dưới 60 FPS và lượt đầu vẫn có khựng. Trường hợp vào ghế ngay từ danh sách, hoặc bấm ghế liền sau khi vào khu, có thể có ít thời gian chuẩn bị texture hơn. Chưa đo trên điện thoại thật.

[Baseline](references/3d08c/before.json) · [Sau thay đổi](references/3d08c/after.json)

## Chạy thử

Từ thư mục gốc trong PowerShell:

```powershell
$env:VITE_STAGEVIEW_MODE='mock'
npm --prefix frontend run dev -- --host 127.0.0.1 --port 5196
```

[Trang đặt vé mẫu](http://127.0.0.1:5196/events/midnight-frequencies/booking)

Để đo lại, đặt `STAGEVIEW_SITE_URL=http://127.0.0.1:5196` và `STAGEVIEW_SECTION_DWELL_MS=1000`, rồi chạy `node tests/3d08a-performance.cjs docs/references/3d08c/recheck.json` với tên tệp mới.

## Kiểm thử

- Lint, typecheck, build và 29 test frontend đều đạt. Vite vẫn cảnh báo kích thước chunk 3D. Kiểm tra checksum xác nhận 18 tệp public và Blender master khóa trùng với bản xuất đã duyệt.
- `tests/3d07-browser.cjs` qua click khu và hai batch ghế trên canvas, pose, giỏ rỗng khi preview, xác nhận và checkout mock. Hai ghế mép vẫn có cùng kết quả ở tia tới tâm sân khấu và tâm LED.
- `tests/3d07-fallback-browser.cjs` qua lỗi GLB, chuyển 2D bằng Space, chuyển focus về nút chế độ, giữ Seat ID khi sang danh sách, retry, sai phiên bản và chuyển trở lại 2D khi thiếu WebGL.
- `tests/3d08b-layout-browser.cjs` qua kiểm tra 360 và 390 px, vùng chạm, giá ghế, POV và đơn đặt vé. Đối chiếu ảnh 08B/08C giữ bố cục dark-neutral, vị trí sidebar và thứ tự nút. Lượt này dùng fixture mock và mobile giả lập.

[Toàn cảnh desktop](references/3d08c/booking/overview.png) · [POV mobile 390 px](references/3d08c/booking/mobile-booking-final.png) · [WebGL fallback 360 px](references/3d08c/booking/webgl-fallback.png) · Checkout mock (ngoài snapshot public)
