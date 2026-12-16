
# StageView · 3D.06 Web Asset Optimization và GLB Export

**Trạng thái:** Đã xuất và kiểm tra bộ asset. Chờ kiểm tra kết quả trước 3D.07.

## Bản Blender đã khóa

Chủ dự án duyệt lúc **13:41 ngày 16/12/2026 (UTC+7)**. File [stageview-master-approved-v1.blend](../assets/blender/realistic-arena-v6/stageview-master-approved-v1.blend) được đặt thuộc tính chỉ đọc và trùng byte với Review v1 (ngoài snapshot public). SHA-256 là `11e5c42b6af1eab7e86328eae42560929dc9fb6727efa1a2bcc4f1b5e546abb5`.

Mốc khóa dùng Blender **5.3.1**, layout `stageview-arena-v1`, asset version `3D.06-v1`, **1.200 ghế, 5 khu, 17 block**. Export chạy trên bản sao làm việc (ngoài snapshot public). Các sửa đổi để gộp mesh và tạo LOD chỉ diễn ra trong bộ dựng export. [Metadata khóa bản duyệt](../assets/blender/realistic-arena-v6/approved-release.json)

## Bộ asset

Tách 15 GLB theo arena, sàn, khán đài, lan can, sân khấu, mái, âm thanh, truss, đèn, FOH, nội thất và bốn mẫu ghế ở hai mức chi tiết. Tổng dung lượng GLB **17,09 MB**. Layout lấy trực tiếp từ mã nguồn StageView rồi so với dữ liệu ghế Blender của 3D.05. Ghế LOD0 phục vụ camera gần. Hai mẫu LOD2 dùng riêng cho toàn cảnh. Asset, texture và artwork LED tiếp tục dùng nguồn tự tạo từ bản Blender đã duyệt. [Nguồn vật liệu trong 3D.04](3D_04_REPORT.md)

[Manifest](../assets/export/stageview-3d06/asset-manifest.json) · [Layout](../assets/export/stageview-3d06/layout.stageview-arena-v1.json) · [Chiếu sáng tham chiếu](../assets/export/stageview-3d06/lighting-reference.json) · [Hợp đồng manifest](ASSET_MANIFEST.md)

## Kiểm thử đã chạy

| Kiểm tra | Kết quả |
| --- | --- |
| Import Blender 5.3.1 trên Windows | 15/15 GLB mở được, geometry có normal, UV và material. Bounds nhập lại trùng bounds export. Base color, metallic/roughness và normal ở các vật liệu mẫu, emissive LED và lens transmission được kiểm tra. |
| Layout, camera, trục và tỷ lệ | Đối chiếu đủ 1.200 ID, Section ID, Block ID, tọa độ, yaw, tầm mắt +1,20 m, 28 camera và 18 marker. Tọa độ marker trùng trong file GLB, Blender nhập lại và kiểm tra Three.js. |
| Cutaway và mái | Hai cảnh ráp lại dùng cùng bố trí ghế. Roof và phần enclosure chỉ có trong Concert. Cả hai mức ghế giữ cùng origin và thứ tự instance. |
| Tầm nhìn | Blender kiểm tra 1.200 ghế tới hai điểm trong mỗi cấu hình Booking LOD0, Concert LOD0 và Booking Overview LOD2. Cả ba cấu hình có 1.198 tia thông mỗi mục tiêu và giữ đúng hai ghế bị che. Sai khác điểm va so với số đã làm tròn ở 3D.05 tối đa khoảng 0,07 mm ở LOD0 và 0,32 mm ở LOD2. |
| WebGL riêng | Chrome headless/Intel UHD và GLTFLoader của Three.js r183 nạp đủ 15 file, dựng 1.200 instance, kiểm tra map ID trên các phần ghế, mái và 12 tia mẫu ở ba cấu hình. Các tia mẫu trúng đúng ghế chắn. |
| Hồi quy unit frontend | 11 test qua trong `venueLayout.test.ts`, `seatedPose.test.ts` và `frameArena.test.ts`. |

Ghế `rear-grandstand-A-1-1` bị tựa ghế `left-grandstand-D-2-10` chắn. Ghế `rear-grandstand-D-1-10` bị tựa ghế `right-grandstand-A-2-1` chắn. Cả hai cùng bị chắn khi đo tới tâm sân khấu và tâm LED. Kết luận giới hạn ở hai điểm của mô hình, với tầm mắt 1,20 m.

[Dữ liệu kiểm tra Blender](../assets/export/stageview-3d06/verification-3d06.json) · [Dữ liệu WebGL](../assets/export/stageview-3d06/verification-webgl-3d06.json)

## Ảnh và giới hạn

Đã xem ảnh WebGL của góc toàn cảnh và `VIP_FRONT` tại `vip-floor-A-1-9`. Mô hình tải được màu và texture, giữ mái trong ảnh VIP và hiển thị đúng dáng cutaway ở góc toàn cảnh. Trang QA dùng ánh sáng thử để kiểm tra khả năng dựng GLB. Ánh sáng, bóng và tone mapping cần hiệu chỉnh khi triển khai scene Three.js chính. Concert LOD0 vẫn có chi phí tam giác cao bao gồm các lượt dựng bổ sung. Chưa đo FPS, thời gian tải mạng hoặc thiết bị di động.

[Toàn cảnh LOD2](renders/3d06/overview.png) · [Toàn cảnh đối chiếu LOD0](renders/3d06/overview-lod0.png) · [VIP POV trong WebGL](renders/3d06/vip.png)

[Chạy lại bộ xuất và kiểm tra](GLB_EXPORT_GUIDE.md) · [Dung lượng từng GLB và số đo runtime](ASSET_OPTIMIZATION_REPORT.md)

Checkpoint của lượt này là thư mục `assets/export/stageview-3d06`. Việc tích hợp website thuộc 3D.07.
