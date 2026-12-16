
# StageView · Dung lượng và hiệu năng bộ GLB 3D.06

Các số liệu bên dưới lấy từ buffer GLB đã xuất. Dung lượng tính bằng byte. Tam giác ghế được đếm một lần cho từng mẫu trong bảng.

| GLB | Dung lượng | Mesh | Tam giác | Material | Ảnh nhúng | Byte ảnh |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| arena | 2.133.804 | 12 | 40.882 | 12 | 17 | 655.314 |
| floor | 92.240 | 1 | 812 | 1 | 3 | 67.372 |
| grandstands | 2.379.500 | 3 | 60.480 | 3 | 9 | 321.491 |
| railings | 791.292 | 1 | 24.624 | 1 | 3 | 57.754 |
| stage | 1.980.488 | 14 | 26.778 | 14 | 28 | 1.105.400 |
| roof | 2.890.728 | 8 | 67.832 | 8 | 16 | 587.977 |
| audio | 1.207.308 | 5 | 19.816 | 5 | 14 | 450.931 |
| truss | 748.944 | 2 | 15.284 | 2 | 6 | 125.293 |
| lighting-equipment | 636.736 | 6 | 16.080 | 6 | 7 | 143.323 |
| foh | 978.336 | 9 | 15.212 | 9 | 16 | 488.976 |
| interior | 1.556.544 | 4 | 27.624 | 4 | 11 | 615.746 |
| seat-floor | 545.760 | 6 | 6.016 | 6 | 17 | 364.057 |
| seat-grandstand | 388.248 | 4 | 4.144 | 4 | 12 | 263.533 |
| seat-floor-overview | 435.684 | 6 | 1.442 | 6 | 17 | 364.057 |
| seat-grandstand-overview | 323.576 | 4 | 994 | 4 | 12 | 263.533 |
| **Tổng** | **17.089.188** | **85** | **328.020** | **85** | **188** | **5.874.757** |

Toàn bộ thư mục xuất cùng layout, manifest, lighting và hai kết quả QA chiếm **17.579.421 byte** tại thời điểm đo. Booking Overview tải **11.707.908 byte GLB** nếu nạp cả thiết bị của profile. Booking LOD0 tải **11.882.656 byte**. Concert LOD0 tải **16.329.928 byte**. Hai asset mái và nội thất chiếm **4.447.272 byte** và chỉ thuộc profile Concert.

## Batch, LOD và texture

- Bộ mesh tĩnh dùng 65 primitive, gộp từ 3.224 primitive nguồn theo nhóm tài sản và material. Bộ xuất loại 1.256 tam giác suy biến. UV, normal đã đánh giá và biến đổi hình học được giữ trong batch. Phạm vi culling rộng hơn từng vật thể.
- Chỉ xuất hai mẫu ghế cho mỗi LOD. Các asset dùng được với `InstancedMesh`. LOD2 giảm từ 6.016 còn 1.442 tam giác ở ghế sàn và từ 4.144 còn 994 ở ghế khán đài. Biên hình học đổi tối đa khoảng 0,71 mm và 1,66 mm. LOD0 giữ geometry đã duyệt cho focus và first-person.
- Có 34 tên material khác nhau, tương ứng 85 mục material và 203 tham chiếu texture tính trên 15 GLB. 188 ảnh PNG là số ảnh tính theo từng GLB, gồm phần được nhúng lại giữa các asset độc lập. Texture 128×128, 256×256 và LED 512×256 được tái sử dụng trong từng GLB, ghép kênh metallic/roughness theo glTF và giữ base color/emissive ở sRGB, normal/metallic/roughness ở không gian dữ liệu. Lần xuất dùng PNG lossless và giữ nguyên độ phân giải đã duyệt.
- Material giữ alpha mode OPAQUE và cách dựng hai mặt từ master. Kính ống kính giữ `KHR_materials_transmission` và IOR. Chưa cắt atlas, bake AO, dùng Draco, Meshopt, KTX2/Basis hoặc thêm LOD1. Điều này giữ khả năng kiểm tra bằng GLTFLoader hiện có và bảo toàn vật liệu đã duyệt.

## Đo trên trang QA độc lập

Chrome 159 headless trên Windows, Three.js r183, Intel UHD Graphics qua ANGLE D3D11, canvas 960×540 ở DPR 1. Số liệu lấy từ `WebGLRenderer.info.render`, gồm mọi lượt dựng mà renderer thực hiện trong khung hình.

| Chế độ | Lượt vẽ | Tam giác được dựng |
| --- | ---: | ---: |
| Booking cutaway, LOD0 | 126 | 12.631.936 |
| Booking cutaway, LOD2 | 126 | 3.363.136 |
| Concert, VIP POV, LOD0 | 132 | 12.792.424 |

LOD2 giảm khoảng **73%** số tam giác được dựng ở cùng góc toàn cảnh. Concert LOD0 vẫn có chi phí cao, kể cả lượt dựng bổ sung khi dùng vật liệu truyền sáng. Bộ đo này chưa xác nhận FPS, thời gian tải trên mạng, bộ nhớ GPU hoặc hiệu năng thiết bị di động. [Số đo WebGL](../assets/export/stageview-3d06/verification-webgl-3d06.json) · [Thông số từng asset](../assets/export/stageview-3d06/asset-manifest.json)
