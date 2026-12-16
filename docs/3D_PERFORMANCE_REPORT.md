
# StageView · Hiệu năng tích hợp 3D.07

## Môi trường và phép đo

Chrome Headless 159, Windows, Intel UHD Graphics qua ANGLE D3D11. Desktop 1440×920. Mobile 390×844 là khung mô phỏng trên chính máy này. Phép đo tại trang đặt vé Vite local kích hoạt render liên tục trong khoảng 1,8 giây cho mỗi mẫu. FPS và frame time lấy từ khoảng cách requestAnimationFrame, còn lượt vẽ, tam giác và số tài nguyên lấy từ WebGLRenderer.info. Đây là phép đo thao tác liên tục. Khi đứng yên, canvas dùng render theo yêu cầu.

| Phiên | Góc / preset | FPS | Frame time p50 / p95 | Lượt vẽ | Tam giác |
| --- | --- | ---: | ---: | ---: | ---: |
| Mock | Desktop toàn cảnh, Auto | 58,9 | 16,7 / 16,8 ms | 131 | 1.681.568 |
| Mock | Desktop VIP, Cao | 24,4 | 49,9 / 50,1 ms | 166 | 5.050.104 |
| SQL test | Desktop toàn cảnh, Auto | 56,9 | 16,7 / 33,3 ms | 131 | 1.681.568 |
| SQL test | Desktop VIP, Cao | 24,3 | 49,9 / 50,1 ms | 144 | 3.902.504 |
| SQL test | Mobile giả lập toàn cảnh, Auto thấp | 59,6 | 16,7 / 16,8 ms | 135 | 1.681.696 |
| SQL test | Mobile giả lập POV, Auto thấp | 60,2 | 16,7 / 16,8 ms | 120 | 1.596.612 |

Hai lượt desktop POV đo ở hai ghế khác nhau. Lượt mock dùng `vip-floor-A-1-1`, lượt SQL dùng `vip-floor-B-1-1`. Số block lọt vào khung camera thay đổi theo hướng nhìn.

## Tải và hình học

- Gói đầy đủ 15 GLB nặng 17,09 MB. Profile cutaway LOD2 dùng 11,71 MB GLB khi nạp đủ thiết bị. Mái và nội thất khoảng 4,45 MB chỉ được yêu cầu theo profile khi chọn khu hoặc đi vào POV.
- Kiểm tra CDP qua các lần đổi mode/preset và POV liên tiếp thấy 15 URL GLB riêng biệt, mỗi URL yêu cầu một lần trong phiên kiểm thử. Toàn cảnh sẵn sàng sau 3,82 giây ở phiên mock và 3,09 giây ở phiên SQL test, tính từ điều hướng trang, gồm thời gian khởi động và đồng bộ giao diện Vite.
- Ghế chia theo block để culling và dùng chung geometry/material. LOD2 giảm tải toàn cảnh. HIGH trong POV dùng LOD0, cho phép truyền sáng và shadow chọn lọc. Vì vậy số tam giác và lượt vẽ tăng đáng kể.
- JS heap là số ước lượng Chromium cho toàn trang. Số geometry/texture là tài nguyên renderer ghi nhận. GPU memory và mức tải qua mạng thật chưa được đo.
- Vite build hoàn tất với cảnh báo kích thước chunk. Chunk 3D khoảng 1,09 MB sau minify và 312 kB gzip.

**Mục tiêu desktop 60 FPS chưa đạt.** Kết quả mobile chỉ đại diện cho khung mô phỏng trên GPU của máy thử. Số đo mock (ngoài snapshot public) · Số đo SQL test (ngoài snapshot public) · [Ngân sách asset gốc](ASSET_OPTIMIZATION_REPORT.md)
