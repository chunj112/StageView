# StageView · Blender 3D.04

Mở `StageView-3D04.blend` bằng Blender 5.3.1. **01 | Booking Overview** mở mặc định, dùng ánh sáng trung tính với mái ẩn. **02 | Concert Interior** là scene có mái và ánh sáng sân khấu xanh lam/tím. Hai scene dùng chung ghế. Chọn camera trong Outliner rồi nhấn **Ctrl+NumPad 0** để chuyển camera. **F12** render camera đang chọn.

- `StageView-3D03.backup.blend` được sao lưu trước khi chỉnh. SHA-256 khớp bản nguồn.
- `build_3d04.py` thêm vật liệu, đèn, chi tiết và camera duyệt. `materials.py` sinh và đóng gói PNG PBR trong master.
- `inherited-3d03.json` là mốc đối chiếu tên, matrix, hình học và camera. `verification-3d04.json` chứa kết quả chạy lại trên master đã lưu.
- [Báo cáo 3D.04](../../../docs/3D_04_REPORT.md) · [Ảnh nghiệm thu](../../../docs/renders/3d04/README.md)

## Tái lập hoặc tiếp tục

Chạy từ thư mục gốc StageView. Nếu master và manifest đã có, tiếp tục ở bước verify hoặc render. Lệnh render giữ nguyên ảnh PNG hợp lệ đã ghi trong `render-timings.json`.

```powershell
# Set STAGEVIEW_BLENDER_EXE to the path to your Blender executable.
$stageviewV4 = Join-Path $PWD 'assets/blender/realistic-arena-v4'
$stageviewBase = Join-Path $PWD 'assets/blender/realistic-arena-v3/StageView-3D03.blend'
$stageviewImages = Join-Path $PWD 'docs/renders/3d04'
$stageviewBlender = $env:STAGEVIEW_BLENDER_EXE
# Chỉ dựng lại khi cần tái lập. Bản sao 3D.03 phải khớp SHA-256 của đầu vào.
& $stageviewBlender -b $stageviewBase -t 8 --python-exit-code 1 -P "$stageviewV4\build_3d04.py" -- --output $stageviewV4
& $stageviewBlender -b "$stageviewV4\StageView-3D04.blend" -t 6 --python-exit-code 1 -P "$stageviewV4\verify_3d04.py"
& $stageviewBlender -b "$stageviewV4\StageView-3D04.blend" -t 8 --python-exit-code 1 -P "$stageviewV4\render_3d04.py" -- --output $stageviewImages --width 960 --samples 14
```

Texture PBR và chi tiết bổ sung được tạo bằng script cho StageView. Vật liệu LED kế thừa ảnh 512 × 256 do StageView tự tạo ở 3D.02. Ảnh tham chiếu arena của người dùng dùng để đối chiếu bố cục và độ sáng, không nhúng vào master.
