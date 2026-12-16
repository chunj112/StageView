# Kiến trúc StageView

## Cấu trúc dự án

```text
frontend/src/
├── app/                    Điểm khởi chạy React và CSS dùng chung
├── components/             Thành phần UI dùng chung
├── config/                 Kích thước arena, sân khấu và cấu hình bố trí ghế
├── features/venue3d/
│   ├── scene/              Canvas, WebGL, lắp ghép scene và thống kê renderer
│   ├── geometry/           Nền, tường, khán đài, hình học dùng chung
│   │   └── stage/          Bục sân khấu, runway, LED, loa, đèn và truss
│   ├── camera/             Mode, cấu hình và thuật toán framing
│   ├── seating/            Sinh layout, hình học ghế, instancing và unit test
│   ├── lighting/           Ánh sáng môi trường, key, fill và accent
│   └── controls/           OrbitControls và thanh công cụ preview
├── layouts/                Khung trang
├── pages/                  Development Preview
├── stores/                 Trạng thái preview và số liệu WebGL với Zustand
└── types/                  Kiểu dữ liệu dùng xuyên các lớp
```

`features/concert/` dành cho dữ liệu sự kiện, `features/booking/` dành cho luồng đặt vé, `services/` dành cho client tích hợp. `backend/`, `database/` và `assets/blender/` dành cho các phần việc ở phase sau. `docs/references/` lưu hình ảnh tham khảo và ảnh nghiệm thu.

## Mặt bằng và hệ tọa độ

- Một world unit bằng một mét. X chạy ngang, Y hướng lên, Z chạy theo chiều sâu. Mặt sàn chính ở `Y = 0`. Các góc dùng radian.
- `venueConfig.ts` cấu hình arena rộng 62 m, dài 82 m, cao thiết kế 18 m. Sân khấu nằm giữa theo X tại `Z = -30.5`. Runway hướng về +Z.
- Mỗi section có gốc, góc quay, số block, số hàng, khoảng cách ghế/hàng và phần trống cho lối đi. `describeSection` sinh hình chữ nhật của block và lối đi, cũng như cao độ của từng hàng. `sectionToWorld` đổi tọa độ section sang tọa độ world.
- Các khán đài dùng chung dữ liệu hàng và lối đi với layout ghế. Các block có bậc ngay dưới hàng ghế. Trong khoảng dành cho lối đi, mỗi bậc khán đài chia thành bốn nấc cầu thang.

## Dữ liệu vật lý và định danh

- `Seat.position` là điểm trên mặt sàn ngay dưới ghế. `Seat.eyePosition` bằng điểm này cộng `eyeHeight` theo trục Y, mặc định 1,2 m. Ghế có mặt trước theo −Z khi `rotationY = 0`. Ghế trên khán đài xoay tới tâm sân khấu. Góc xoay ghế sàn được giới hạn để hai ghế cạnh nhau có khoảng hở.
- `Seat.id` gồm section, block, hàng và số ghế trong hàng của block. Giữ nguyên ID của các ghế cần đối chiếu nếu thay đổi cấu hình sau khi gắn dữ liệu sự kiện. Giá và `SeatStatus` thuộc tồn kho sự kiện, với khóa theo ID sự kiện và Seat ID.
- `seatsByInstance` sắp xếp ghế theo thứ tự section, hàng, block và số ghế. Hai mesh dùng cùng thứ tự. `getSeatIdForInstance` cho phép chuyển kết quả raycast thành khóa nghiệp vụ. Chỉ số instance có thể đổi khi cấu hình layout đổi.

## Scene, camera và hiệu năng

`ArenaScene` lắp nền bo góc, tường cutaway, khán đài, sân khấu và ghế procedural. `Parts` gom hình học lặp lại theo batch và vật liệu. Một mesh instancing dùng chung hình học mặt/tựa ghế, mesh còn lại dùng chung khung/tay vịn/chân. Shader LED dựng họa tiết từ UV. Mesh do React Three Fiber quản lý, còn hình học ghế tạo thủ công được giải phóng khi tháo component.

Camera phối cảnh tính khoảng cách từ tám đỉnh của bounding box thật và tỷ lệ canvas để fit arena. **Reset view** trả về hướng chéo mặc định, **Top view** dùng hướng gần thẳng đứng. OrbitControls xoay tự do quanh trục Y, zoom và pan song song với sàn. Tâm pan bị giới hạn trong mặt bằng. Giới hạn góc quay và cự ly giữ camera cao hơn sàn. Resize tính lại framing khi đang ở góc mặc định. Khi người dùng đã thao tác, resize giữ vị trí camera hiện tại. Dùng **Reset view** để fit lại ở tỷ lệ mới.

Canvas render theo yêu cầu. Khi bật **Debug**, `RendererDiagnostics` chủ động render để đo FPS, đọc `WebGLRenderer.info.render` và cập nhật số liệu theo cửa sổ lấy mẫu 600 ms. Khi đóng debug, canvas quay về render theo yêu cầu. DPR nằm trong khoảng 1–1,5. Ánh sáng dùng hai nguồn accent tại sân khấu và chiếu sáng tổng thể, với vật liệu emissive tạo độ tương phản cho chi tiết kỹ thuật.

## Chọn ghế và chuyển mode camera

`SeatPicker` raycast hình học arena và chỉ nhận lần nhả nút hoặc ngón tay nằm trong ngưỡng di chuyển 6 px của một con trỏ. Hai mesh ghế tiếp tục dùng cùng chỉ số instance. ID vật lý trỏ tới giá và trạng thái của `demoInventory`. Hover, ghế đang xem và danh sách ghế trong đơn nằm độc lập trong `useSeatSelectionStore`.

`cameraStateMachine.ts` quản lý yêu cầu chuyển giữa `OVERVIEW`, `SECTION` và `SEAT_VIEW`. `OverviewControls` sở hữu pose camera và bật/tắt OrbitControls trong một scene. `SeatedLookController` chỉ đổi hướng của camera ở `eyePosition`. Khi trở về sơ đồ, camera khôi phục pose đã lưu trước khi vào ghế. `VisibilityEvaluator` raycast ba điểm biểu diễn trên sân khấu từ vị trí tầm mắt khi đổi ghế.
