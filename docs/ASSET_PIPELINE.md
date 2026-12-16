# Asset pipeline

## Cấu trúc và nguồn

| Vị trí | Vai trò |
| --- | --- |
| `frontend/public/models/equipment/` | GLB nhúng geometry và vật liệu cho thiết bị sân khấu. |
| `frontend/src/features/venue3d/assets/assetManifest.ts` | ID asset, đường dẫn tương đối và tên mesh yêu cầu. |
| `assets/procedural/` | Source và lệnh sinh GLB bằng Three.js. |
| `assets/blender/` | Quy trình chuẩn bị và xuất model bằng Blender khi có môi trường phù hợp. |
| `assets/licenses/` | Nguồn gốc và điều khoản từng nhóm tài nguyên. |

Khi thêm model phù hợp, đặt GLB vào `public/models/arena/`, `public/models/stage/` hoặc `public/models/seats/` theo vai trò. Texture hiện được sinh bằng TypeScript ở runtime, vì vậy không cần tệp trong `public/textures/`. Các kích thước tính theo mét.

## Export hiện tại

Từ gốc dự án, sau khi cài dependency trong `frontend/`, chạy:

```sh
node assets/procedural/build-line-array.mjs
```

Script dựng các phần cabinet, grille và hardware, gộp geometry theo vật liệu, rồi gọi `GLTFExporter` để ghi GLB nhị phân thực. Tệp xuất hiện tại có 51.900 byte và là tài nguyên duy nhất được tải qua mạng từ pipeline. Module có origin ở giữa cabinet, X ngang, Y trên, mặt lưới quay về +Z. Runtime dùng các vị trí và góc treo của cụm loa cũ.

## Tải và fallback

`arenaAssetUrl` ghép đường dẫn manifest với base path của Vite. `GLTFLoader` dùng tài nguyên cùng origin. Promise cache giữ một lần tải cho mỗi ID trong vòng đời trang, kể cả khi React mount lại hiệu ứng ở Strict Mode hoặc người dùng đổi preset. Ba mesh của module được chia sẻ qua ba `InstancedMesh` cho 14 module treo. Đối tượng và vật liệu đã tải được giữ trong cache của trang.

Trong lúc tải, viewport báo tiến độ theo byte nếu trình duyệt biết tổng kích thước. Nếu HTTP, parse hoặc kiểm tra tên mesh thất bại, sân khấu giữ loa procedural và báo đang dùng fallback. Tải lại trang để thử lại sau khi thay asset. Sân khấu và ghế procedural render trong khi loa đang tải.

Ghế vẫn do `seatByInstance` của layout quản lý. Nếu thêm model ghế về sau, gắn origin tại chân ghế trên mặt sàn, giữ hộp bao quy định và thứ tự mesh instances, sau đó chạy lại test tọa độ tầm mắt và picking trước khi thay model mặc định.

## Chuẩn bị Blender

1. Tạo scene Metric, unit scale 1. Đặt origin theo điểm lắp đặt thực tế. Với module loa, dùng origin ở giữa cabinet. Trong Blender đặt lưới loa nhìn về −Y để export glTF với **+Y Up** ra mặt +Z trong Three.js.
2. Apply Rotation & Scale. Giữ các phần cần vật liệu riêng và tên mesh theo manifest. Nếu thay module loa hiện tại, giữ `Cabinet`, `Grille` và `Hardware`. Gộp phần dùng cùng vật liệu để giảm draw calls.
3. Export GLB với **Selected Objects**, **+Y Up** và **Apply Modifiers**. Giữ dữ liệu đã triangulate và PBR metal/roughness. Chỉ thêm texture khi có chi tiết cần đọc từ cự ly gần.
4. Lưu `.blend` nguồn ở `assets/blender/`, GLB ở thư mục public tương ứng, ghi nguồn tại [assets/licenses](../assets/licenses/README.md), rồi kiểm tra hình dáng, hướng, kích thước và fallback bằng browser test. Pipeline hiện chưa cấu hình Draco, Meshopt hay KTX2.
