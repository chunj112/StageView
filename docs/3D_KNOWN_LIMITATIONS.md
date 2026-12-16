
# StageView · Giới hạn 3D.07

- Tầm nhìn mô phỏng chỉ lấy hai điểm trong mô hình tĩnh, tâm sân khấu và tâm LED, với tầm mắt cao hơn nền ghế 1,20 m. Ở cả hai điểm, `rear-grandstand-A-1-1` bị tựa ghế `left-grandstand-D-2-10` chắn và `rear-grandstand-D-1-10` bị `right-grandstand-A-2-1` chắn. Người đứng, thiết bị thay đổi theo show và điều kiện thực tế nằm ngoài mô phỏng.
- WebGL dùng bộ đèn đã hiệu chỉnh từ bố cục Booking/Concert. AgX, bóng tiếp xúc từ Cycles và phản chiếu ánh sáng Blender chưa được tái tạo theo từng pixel. Giữ chi tiết GLB và các texture PBR. LOW và MEDIUM dùng lens không truyền sáng để tránh lượt dựng bổ sung. HIGH ở POV cho phép truyền sáng và shadow chọn lọc.
- Hai mẫu LOD2 áp dụng ở toàn cảnh và preset Thấp. Các góc gần ở Vừa hoặc Cao dùng LOD0. Bản xuất hiện tại dùng PNG nhúng. Chưa dùng KTX2, Draco, atlas hoặc LOD1.
- Kết quả viewport 390 px là mô phỏng Chrome trên GPU desktop. Chưa đo thiết bị cầm tay thật, Safari, GPU memory hay thời gian tải mạng thực tế. Mục tiêu 60 FPS desktop hiện chưa đạt trong các phép đo công bố. [Số đo và phương pháp](3D_PERFORMANCE_REPORT.md)
- Kết quả thanh toán/QR từ các đợt trước dùng mock local. QA SQL của 3D.07 chỉ thực hiện giữ/hủy chỗ bằng tài khoản giả lập, với provider thanh toán tắt. Môi trường production nằm ngoài phạm vi nghiệm thu.
