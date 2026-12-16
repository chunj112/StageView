
# StageView · Asset manifest 3D.06

[Manifest](../assets/export/stageview-3d06/asset-manifest.json) · [Layout stageview-arena-v1](../assets/export/stageview-3d06/layout.stageview-arena-v1.json) · [Tham chiếu ánh sáng](../assets/export/stageview-3d06/lighting-reference.json)

Manifest `schemaVersion: 1` ghim `assetVersion: 3D.06-v1`, SHA-256 của master đã duyệt và `layoutVersion: stageview-arena-v1`. Mỗi asset ghi đường dẫn tương đối, LOD, nhóm tải, loại geometry, bounds, dung lượng, checksum, số mesh, primitive, tam giác, material, texture và glTF extension. Mỗi GLB tự chứa buffer và ảnh. File layout và lighting reference có trường đường dẫn riêng ở cấp manifest.

## Profile hiển thị

| Profile | Thành phần |
| --- | --- |
| `bookingOverview` | Cutaway, cả hai mẫu ghế LOD2. Dùng khi toàn cảnh. |
| `booking` | Cutaway, cả hai mẫu ghế LOD0. Dùng khi focus hoặc cần đọc chi tiết gần. |
| `concert` | Các asset của booking LOD0 cùng `roof` và `interior`. |

Có thể ưu tiên `arena`, `floor`, `grandstands`, `railings`, `stage` và hai mẫu ghế tương ứng. Bốn nhóm `audio`, `truss`, `lighting-equipment` và `foh` có thể tải sau. Chỉ bật kiểm tra tầm nhìn sau khi các nhóm hình học liên quan đã tải. Hai asset `roof` và `interior` dành cho lượt tải Concert.

## Layout và mapping

- 1 đơn vị = 1 m. GLB/Three.js có trục +Y lên. Chuyển Blender `(x, y, z)` sang `(x, z, -y)`. Ghế nhìn về −Z trước khi xoay yaw quanh +Y theo radian.
- Layout giữ 1.200 Seat ID, 5 section và 17 block. Bounds section và block bao hình học ghế theo tư thế đã duyệt. Các phiên bản dùng chung `position`, `rotationY` và `eyePosition` từ layout. Tầm mắt cao hơn mốc đặt ghế 1,20 m.
- `layoutIndex` là thứ tự cũ của toàn bộ ghế. `instanceId` là chỉ số trong mẫu ghế `floor` hoặc `grandstand`. Khóa tra cứu picking là `(seatType, instanceId)`. Mỗi primitive của cùng một mẫu dùng chung mảng instance. Dựng matrix từ vị trí và yaw, rồi nhân với transform cục bộ của primitive. Chuyển LOD thay geometry và giữ thứ tự instance.
- `stageTarget` bằng `[0, 2.95, -27.5]`. Layout chứa 18 marker đối chiếu trong `arena.glb` và 28 camera dưới dạng pose và thông số chiếu. Quaternion có thứ tự `[x, y, z, w]`. Phối cảnh có FOV dọc theo radian. Camera orthographic có chiều rộng khung tại tỷ lệ tham chiếu 16:9.
- Trạng thái đặt vé và dữ liệu giao dịch thuộc inventory theo sự kiện. Layout ghi hạng ghế và dữ liệu vật lý.

## Chiếu sáng

GLB giữ texture PBR, emissive LED và độ truyền sáng của lens. Tệp tham chiếu ghi vị trí, hướng, màu và cấu hình từng profile. Điện năng đèn, độ phơi sáng và tone mapping là thông số Blender để đối chiếu. Three.js cần hiệu chỉnh nguồn sáng, shadow, môi trường và hậu kỳ theo renderer. Chưa bake ánh sáng vào bộ asset.
