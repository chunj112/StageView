# Chất lượng đồ họa

Chọn **Graphics** trên thanh công cụ. Cài đặt được lưu trong `localStorage` theo origin. Cả ba preset dùng cùng một arena, geometry ghế, ma trận, Seat ID và trạng thái đơn.

| Preset | Trần DPR | Bóng và vật liệu | Hiệu ứng sân khấu |
| --- | ---: | --- | --- |
| Low | 0,85 | Tắt shadow map và bóng tiếp xúc. Dùng màu/vật liệu PBR cơ bản. | LED tĩnh, tắt chùm sáng và quầng sáng. |
| Medium | 1,25 | Key shadow tĩnh 768², bóng tiếp xúc ghế, base color và roughness procedural. | Ba chùm sáng nhẹ, LED tĩnh. |
| High | 1,60 | Key shadow tĩnh 1536², bóng tiếp xúc ghế, base color, roughness và normal procedural. | Năm chùm sáng, quầng additive cục bộ và LED đổi màu chậm. |

DPR thực là giá trị nhỏ hơn giữa DPR thiết bị và trần preset. **Auto** bắt đầu ở Low trên viewport hẹp hơn 650 px, máy báo tối đa 4 luồng CPU hoặc tối đa 4 GB bộ nhớ. Các thiết bị còn lại bắt đầu ở Medium. Hai cửa sổ liên tiếp gồm 24 frame hoạt động có thời gian trung bình trên 36 ms sẽ hạ xuống Low. Khoảng cách frame trên 180 ms được coi là gián đoạn, để tránh hạ preset vì canvas đang rảnh. Auto không tự tăng chất lượng trong một phiên và được đánh giá lại khi bật lại Auto hoặc tải lại. Preset chọn tay giữ nguyên qua resize.

Canvas dùng render theo yêu cầu. LED High chỉ cập nhật shader khi có frame, với bước thời gian giới hạn. Khi bật giảm chuyển động, LED giữ họa tiết tĩnh. Debug render liên tục để đo FPS. Bóng đổ chỉ dùng một key light và các cấu kiện lớn được đánh dấu, không render shadow pass cho từng ghế.

Dùng tone mapping ACES mặc định của React Three Fiber và color management của Three.js. Texture base color có sRGB, normal và roughness là dữ liệu tuyến tính. LED và quầng additive dùng màu shader trực tiếp. Không có pass bloom toàn màn hình. Bóng tiếp xúc ghế là một texture 32² gắn vào mesh instancing. Các bề mặt procedural dùng tối đa 12 map RGBA8 128², tổng khoảng 1 MiB sau mipmap khi cả bốn bộ vật liệu được dùng. Texture sinh trong ứng dụng và chia sẻ suốt vòng đời trang.

Camera overview/section giữ cutaway để xem sơ đồ. Tầng trần và vách cao chỉ hiện khi xem từ ghế. Chùm sáng, quầng và bóng tiếp xúc nằm ngoài nhóm raycast của model; thay chất lượng không che pick hoặc đổi đánh giá tầm nhìn. Xem số liệu đo và giới hạn thiết bị trong [báo cáo Phase 04](PHASE_04_REPORT.md).
