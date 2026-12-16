# StageView · Blender 3D.04

Master StageView-3D04.blend (ngoài snapshot public) · Bản sao nguyên byte 3D.03 (ngoài snapshot public) · [Script và cách tái lập](../assets/blender/realistic-arena-v4/README.md) · [Chỉ mục ảnh nghiệm thu](renders/3d04/README.md)

## Vật liệu và nội thất

Bản 3D.04 cập nhật 23 bề mặt Principled, gồm bê tông, thép sơn, nhôm xước, nhựa ghế, vải ghế, cao su sàn, sàn phenolic sân khấu, acoustic panel, kính quang học, LED, lưới loa, tường và trần. Ghế dùng navy và charcoal. Vật liệu phân biệt nhựa, kim loại và vải bằng màu, độ nhám và normal riêng theo bề mặt.

Các texture mới là PNG lặp được, đóng gói trực tiếp trong master theo ba vai trò base color sRGB, roughness và normal Non-Color. Tổng cộng **52 ảnh, 1.854.782 byte** gồm 36 ảnh 128 × 128, 15 ảnh 256 × 256 và artwork LED 512 × 256 kế thừa. UV theo mét được tạo cho **2.906 mesh**. LED giữ UV độc lập. Tỷ lệ lặp được ghi trong JSON. Mẫu nhiễu bê tông được chỉnh sau lượt xem cận cảnh để loại hoa văn lưới đều.

Hành lang có khe chia, nẹp cửa, tay nắm và biển Exit. Cột và chân bảo vệ cột bổ sung ở phía tường. Collection **ROOF** và **INTERIOR** nằm ở Concert Interior, với các tuyến kỹ thuật và dây treo bổ sung quanh kết cấu mái đã duyệt. Mặt bằng khán đài, bậc và lan can kế thừa hình học 3D.03.

**Nguồn asset.** Texture và chi tiết mới do StageView tạo bằng script. Artwork LED là nội dung giả lập tự tạo từ 3D.02. Chữ dùng font mặc định đi kèm Blender. Ảnh nhà thi đấu do người dùng cung cấp chỉ được dùng để tham chiếu ánh sáng và bố cục. Bộ dựng không chứa texture, model thương mại mới hoặc ảnh lấy từ bên ngoài.

## Hai cấu hình ánh sáng

| Scene | Thiết lập |
| --- | --- |
| Booking Overview | Bốn đèn area phủ trung tính, nền tối, cân bằng để đọc bậc thang, hành lang và nhóm ghế. Mái và tường phía trên được tách cho góc cutaway. |
| Concert Interior | Đèn area nhà thi đấu giữ nền và hàng ghế đọc được. Spot có hướng chiếu xanh lam và tím trên sân khấu, với key trung tính và LED emissive. Mái, panel tiêu âm, catwalk và thiết bị treo xuất hiện trong POV. |

Camera cũ giữ nguyên transform và thông số lens. Camera nghiệm thu bổ sung góc gần Top, hàng VIP đầu, nhìn ngang cạnh lối đi có lan can, nhìn về sau và nhìn lên trần. Mọi camera tại ghế dùng tầm mắt +1,20 m và FOV dọc 65°. Các POV hướng sân khấu trỏ đến cùng một điểm trên sân khấu.

## Kiểm tra master và tầm nhìn

- Mở lại bằng Blender 5.3.1 headless. Bản nguồn và bản sao có SHA-256 giống nhau. Cả hai scene dùng chung hai mesh ghế, giữ đủ **1.200 Seat ID, Section ID, Block ID** và các vị trí, hướng trong dữ liệu layout.
- So sánh chính xác matrix của 3.277 object kế thừa trong Booking Overview và 4.307 trong Concert Interior, gồm camera và các thông số chiếu. Hash hình học của 1.974 mesh kế thừa ở Overview và 3.004 ở Interior khớp mốc 3D.03. Đèn được chỉnh theo hai cấu hình mới.
- Raycast được chạy ở cả hai scene. **1.198/1.200 ghế** thông tia đến từng điểm mẫu ở tâm sân khấu và tâm LED. Danh sách ghế bị che giữ nguyên so với 3D.03. Ghế `rear-grandstand-A-1-1` bị tựa ghế `left-grandstand-D-2-10` che. Ghế `rear-grandstand-D-1-10` bị tựa ghế `right-grandstand-A-2-1` che. Raycast đánh giá hai điểm mẫu trong mô hình tĩnh, còn tầm nhìn sự kiện thực tế phụ thuộc vào khán giả và thiết bị.

[Kết quả kiểm tra Blender](../assets/blender/realistic-arena-v4/verification-3d04.json) · [Manifest camera](../assets/blender/realistic-arena-v4/scene-manifest.json)

## Nghiệm thu ảnh

Đã kiểm tra trực quan 17 ảnh Cycles ở **960 × 665**, 14 samples, có khử nhiễu. Thời gian từ **7,26 đến 33,08 giây mỗi ảnh**. Các ảnh cận cho thấy vải, vỏ ghế, thép xước và bê tông tách rõ. Ảnh nhìn ngang, về sau và lên trần cho thấy lan can, hàng ghế và mái ở đúng bố cục. Hai ảnh ghế mép sau vẫn cho thấy tựa ghế ở giữa khung.

Ảnh gần Top ban đầu cắt viền arena. Đã nới khung của riêng camera mới này, kiểm tra viền nằm trong khung rồi render lại một ảnh. Các ảnh từ camera khác giữ nguyên. [17 ảnh và thời gian render](renders/3d04/README.md) · [Kết quả chỉnh khung gần Top](../assets/blender/realistic-arena-v4/camera-framing-revision.json)

## GLB, bake và phạm vi tích hợp

Mẫu GLB tạm với sáu đối tượng được dùng để xác minh serializer. Mẫu ghi được base color, metallic/roughness, tangent normal, emissive LED và extension transmission của lens. Thử nghiệm xác nhận cấu trúc file mẫu, còn ảnh thành phẩm được duyệt trong Blender. Spot có thể biểu diễn qua `KHR_lights_punctual`. Area lights, bóng mềm, ánh sáng gián tiếp Cycles, AgX, exposure và chuyển đổi giữa Booking/Concert cần cấu hình lại trong Three.js. [Kết quả GLB mẫu](../assets/blender/realistic-arena-v4/verification-gltf-materials.json) · [glTF 2.0](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html#materials) · [KHR_lights_punctual](https://github.com/KhronosGroup/glTF/tree/main/extensions/2.0/Khronos/KHR_lights_punctual)

Bản duyệt dùng bóng tiếp xúc từ Cycles. AO bake cho kết cấu tĩnh là lựa chọn có thể đánh giá sau, dùng UV phụ không chồng lên nhau ở các bậc, tường và kết cấu trần. UV lặp hiện tại dành cho vật liệu bề mặt. Lightmap có màu sẽ cần tách theo profile hoặc thay bằng cách chiếu sáng web, vì một map dùng chung sẽ gắn ánh sáng của một chế độ lên chế độ còn lại. Nén KTX2/BasisU, atlas, FPS và giới hạn mobile thuộc lượt tối ưu tích hợp. [KHR_texture_basisu](https://github.com/KhronosGroup/glTF/tree/main/extensions/2.0/Khronos/KHR_texture_basisu)
