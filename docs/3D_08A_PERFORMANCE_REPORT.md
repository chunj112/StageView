# StageView · 3D.08A Performance và Camera

Phạm vi gồm renderer, điều khiển camera và tải asset trên route đặt vé. Mô hình Blender, GLB xuất, layout, Seat ID, camera modes, tồn kho, giá và nghiệp vụ đặt vé tiếp tục dùng dữ liệu đã duyệt.

## Nguyên nhân quan sát được

- **Tải GPU khi nhìn quanh.** Baseline desktop preset Cao gửi khoảng 5,03 triệu tam giác và 164 draw calls ở góc đo POV. GPU trung bình 36,30 ms/khung, thời gian CPU trong lời gọi renderer 7,91 ms/khung, FPS khoảng 25. Các lens dùng transmission tạo thêm lượt dựng cảnh, còn hầu hết ghế ở xa vẫn dùng LOD0.
- **Khựng khi vào POV lần đầu.** Lượt desktop đầu vượt cửa sổ chuyển 2,1 giây. Các lượt submit đầu có thời gian CPU cao hơn rõ rệt so với POV đã ổn định, đồng thời mái, mẫu ghế chi tiết và chương trình shader bắt đầu xuất hiện. Phép đo gộp quá trình tạo chương trình, upload và lệnh render. Chưa định lượng riêng từng chi phí đó.
- **Camera và React.** POV đứng yên dùng render theo nhu cầu. Hook đếm commit của React ghi nhận 0 lượt render lại ArenaScene trong mẫu kéo ổn định. Trước sửa, mỗi sự kiện pointer cập nhật quaternion riêng qua lookAt và tạo vector đích. Sau sửa, sự kiện chỉ tích lũy yaw/pitch, render loop áp dụng một lần mỗi frame với delta time. FPS và frame time trong báo cáo mô tả nhịp frame. Chưa đo độ trễ input-to-photon.

## Thay đổi

- `SeatedLookController.ts` và `OverviewControls.tsx` dùng Euler tái sử dụng, damping theo thời gian, ngắt input cũ khi chuyển camera và giữ nguyên eye position. `CameraTransition.ts` dùng lại vector đích và rút ngắn fade đổi ghế. Section flight tiếp tục dùng cùng một camera và đường bay qua phía trên arena.
- `ApprovedSeats.tsx` và `approvedSeatBatches.ts` giữ geometry, material và bảng Seat ID theo batch. Ghế xa dùng LOD2 có sẵn, HIGH/MEDIUM tại ghế giữ LOD0 ở block gần. LOD hiển thị độc lập với các tia tầm nhìn. `VisibilityEvaluator.tsx` dùng ghế LOD0 cho tia tại tâm sân khấu và tâm LED, kể cả khi preset Thấp. Đổi tồn kho hoặc bộ lọc chỉ thay màu instance bị ảnh hưởng.
- `VenueViewport.tsx` giữ màu và độ nhám PBR của lens qua shader opaque, bỏ lượt transmission toàn cảnh. HIGH tiếp tục dùng vùng bóng tĩnh chọn lọc ở sân khấu và lan can. Hình ảnh lens có thể ít khúc xạ hơn so với 3D.07. Phòng và ghế chi tiết chỉ bắt đầu chuẩn bị khi có ý định chọn khu hoặc ghế. Trình duyệt hỗ trợ biên dịch song song có thể bắt đầu compileAsync trong lúc fade nếu tài nguyên đã sẵn sàng.
- `useApprovedArena.ts` dùng cache chung qua đổi camera/mức đồ họa, bỏ cập nhật tiến độ cho tài nguyên đã có trong RAM. `AdaptiveGraphics.tsx` đếm nhiều cửa sổ liên tiếp và dùng khoảng ổn định khi nâng lại preset. `BookingPage.tsx` giữ props của viewport ổn định khi UI đặt vé thay đổi.
- Giữ các mesh gộp theo vật liệu, texture PNG nhúng, frustum culling và cleanup GLB đã có. Không tạo biến thể texture/GLB mới.

## Benchmark trước và sau

Cùng route booking mock, Chrome headless trên Windows, Intel UHD qua ANGLE D3D11. Desktop 1440×920 preset Cao. Mobile giả lập 390×844 preset Thấp trên cùng GPU desktop. Mỗi mẫu chuyển động dùng input pointer tổng hợp với cùng khoảng kéo. Mẫu toàn cảnh và POV đứng yên cưỡng bức dựng frame dùng để đo trần renderer; hàng idle riêng giữ chế độ demand tự nhiên. Đo p95 từ các khoảng giữa lời gọi render, GPU qua timer query khi có kết quả, CPU là thời gian trong WebGLRenderer.render trên luồng chính. Phép đo switch chỉ báo số frame và tài nguyên, vì fade DOM có chủ đích bỏ qua nhiều WebGL frame.

| Chỉ số | Trước | Sau | Thay đổi | Điều kiện |
| --- | ---: | ---: | --- | --- |
| Toàn cảnh | 50,7 FPS | 59,5 FPS | +17% | Desktop, render liên tục |
| Xoay toàn cảnh | 52,7 FPS / 27,1 ms p95 | 60,2 FPS / 17,0 ms p95 | +14% FPS | Desktop, chuỗi pointer tổng hợp |
| Bay vào section | 1.114 ms / 35,5 ms p95 | 1.105 ms / 35,0 ms p95 | Gần tương đương | Desktop, VIP A |
| Lần đầu mở POV | Quá 2.100 ms | 1.491 ms | Hoàn tất trong cửa sổ đo | Desktop, VIP A-1-1 |
| POV đứng yên, demand | 0 frame | 0 frame | Giữ nguyên | Desktop, 2,1 giây không input |
| POV đứng yên, render liên tục | 25,3 FPS | 52,2 FPS | +106% | Desktop, VIP A-1-1 |
| Nhìn quanh 360° | 25,1 FPS / 80,4 ms p95 | 46,7 FPS / 34,4 ms p95 | +86% FPS / −57% p95 | Desktop, VIP A-1-1 |
| Draw calls và tam giác khi nhìn quanh | 164 / 5.033.304 | 82 / 1.377.872 | −50% / −73% | Desktop, khung cuối mẫu |
| GPU và CPU submit trung bình khi nhìn quanh | 36,3 / 7,9 ms | 20,5 / 2,4 ms | −44% / −70% | Desktop, GPU timer query và luồng chính |
| Camera chuyển ghế liên tiếp | 3 rồi 2 frame | 9 rồi 7 frame | Có thêm frame trong hai chuỗi ngắt fade | Desktop, 6 lệnh mỗi chuỗi |
| Lần đầu mở POV | 1.561 ms | 1.053 ms | −33% | Mobile giả lập |
| Nhìn quanh 360° | 60,0 FPS / 16,9 ms p95 | 60,0 FPS / 16,8 ms p95 | Gần tương đương | Mobile giả lập |
| Toàn cảnh tải xong | 5,38 giây | 3,87 giây | −1,51 giây trong lượt đo | Desktop, Vite local; có thể dao động theo cache |
| Render lại ArenaScene lúc kéo | 0 | 0 | Giữ nguyên | Desktop, cả overview và POV, hook đếm commit |

Desktop nạp 15 GLB riêng biệt trước và sau. Mobile đi từ 13 lên 15 GLB sau khi chọn khu hoặc ghế, thêm 934.008 byte cho hai mẫu LOD0 phục vụ kiểm tra vật cản. Không có URL GLB lặp trong phép thử. Desktop sau tối ưu có 88 geometry, 200 texture và 81 material sau mỗi chuỗi đổi ghế, so với 88, 201 và 75 trước tối ưu. JS heap desktop sau hai chuỗi đạt khoảng 55,6 và 61,5 MB. Số tài nguyên WebGL không tăng giữa hai chuỗi. Heap dao động nên mẫu này chưa đủ để kết luận về rò rỉ dài hạn.

Ở lần sửa đầu, giải mã GLB ngay khi camera bay làm p95 section desktop lên 74,3 ms. Bản cuối chỉ tải bytes khi camera bắt đầu bay, rồi giải mã sau khi vào section. Lần vào POV đầu vẫn có một khoảng khựng rõ và chưa đạt nhịp ổn định như lúc quay camera sau khi tải xong. Hook React đếm 2 commit ArenaScene khi bay vào section cả trước và sau, 3 → 5 commit ở lần vào POV đầu, và 8 ở mỗi chuỗi chuyển ghế. Không có can thiệp chỉ thay một yếu tố để tách riêng tác động của LOD, truyền sáng và chuẩn bị asset.

[Dữ liệu trước](references/3d08a/before.json) · [Dữ liệu bản cuối](references/3d08a/after-final.json) · [Lượt thử giải mã sớm](references/3d08a/after.json)

Để đo lại, chạy Vite ở mock mode trên cổng 5194 rồi dùng `node tests/3d08a-performance.cjs docs/references/3d08a/recheck.json` từ thư mục gốc. Harness yêu cầu tên tệp mới, dùng phiên Chrome riêng và giữ giỏ trống. Có thể chọn cổng khác bằng `STAGEVIEW_SITE_URL`.

## Kiểm thử và giới hạn

- Browser trên trang booking xác minh hai lần chọn instance index 0 ở hai batch, dùng lọc và preset khác nhau. ID khớp camera, danh sách và giỏ. Touch trong khung mobile đổi hướng nhìn và giữ nguyên eye position. Luồng preview, xác nhận và checkout dùng dữ liệu mock.
- `rear-grandstand-A-1-1` vẫn bị `left-grandstand-D-2-10` chắn. `rear-grandstand-D-1-10` vẫn bị `right-grandstand-A-2-1` chắn tại cả tâm sân khấu và tâm LED. Phép thử đi qua chính trang đặt vé, dùng mẫu ghế LOD0 cho tia trong preset Thấp.
- Kiểm thử khi chặn GLB, sai phiên bản layout và thiếu WebGL đều qua. Luồng dùng 2D, danh sách hoặc retry vẫn hoạt động.
- Hồi quy Phase 03 qua trên `/preview`, gồm camera bàn phím, chuột, touch, đổi góc nhanh và đồng nhất ghế. Phím mũi tên tiếp tục đổi hướng tức thời. Damping theo frame áp dụng khi kéo.
- Lint, typecheck, build và 29 test frontend đã qua. Build vẫn cảnh báo chunk 3D vượt ngưỡng kích thước của Vite. Lượt 3D.08A không chạy giao dịch SQL hay thanh toán live.

VIP desktop (ngoài snapshot public) · POV mobile giả lập (ngoài snapshot public) · Checkout mock (ngoài snapshot public) · WebGL fallback (ngoài snapshot public)

Không có thiết bị mobile thật hoặc số đo bộ nhớ GPU. JS heap Chromium là số liệu toàn trang có thu gom rác, và số lượng geometry, texture, material chỉ phản ánh mẫu kiểm tra ngắn. Kết quả 60 FPS desktop và 30 FPS mobile được đánh giá theo từng trường hợp đã đo. Chưa chuyển sang chỉnh sửa UI.
