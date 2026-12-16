
# StageView · Kiểm thử 3D.07

## Trình duyệt

Chrome Headless 159 trên Windows, WebGL 2 qua Intel UHD/ANGLE D3D11. Trang thử là route đặt vé của StageView, chạy qua Vite cổng 5193 ở chế độ mock và cổng 5177 qua API cổng 4317 với database `STAGEVIEW_DB_PHASE07_TEST`.

| Kiểm tra | Phép thử |
| --- | --- |
| Overview và section | Hover block, kiểm tra thông tin, click đúng block, focus và outline, giữ giỏ khi trở về 3D. |
| Picking và preset | Click index 0 của batch ghế sàn và batch khán đài sau lọc mã và đổi preset Cao/Thấp. So đúng ID với danh sách, giỏ và pose camera. Mock dùng `vip-floor-A-1-1` và `left-grandstand-A-1-1`. SQL dùng `vip-floor-B-1-1` và `left-grandstand-A-1-1` vì ghế VIP A đã bán trong fixture SQL. |
| POV | Preview giữ giỏ rỗng trước xác nhận. Xoay đủ một vòng bằng phím, nhìn lên, reset và quay về section. So hai ghế mép với cả tâm sân khấu và tâm LED, theo đúng hai điểm Blender. |
| Mobile | Khung mô phỏng 390×844, kiểm tra không tràn ngang, chạm block, kéo đổi hướng trong POV, giữ đúng vị trí mắt. Không dùng điện thoại thật. |
| Đặt vé và realtime SQL | Tạo tài khoản `.test` qua UI. Client thứ hai giữ ghế đang ở trong giỏ, nhận cảnh báo realtime ngay trong POV và giữ pose camera. Hủy lượt giữ bên thứ hai, xác minh cảnh báo biến mất, tiếp tục sang checkout và hủy đơn thử. Provider thanh toán tắt trong phiên browser SQL. |
| Fallback | Chặn `arena.glb`, chọn ghế bằng 2D/danh sách, thử lại bằng nút UI. Mô phỏng layout sai phiên bản để kiểm tra khóa xác nhận, rồi đồng bộ. Tắt WebGL 2 để kiểm tra chuyển sang danh sách. |

Script tái lập từ thư mục gốc. Dùng đường dẫn mới cho bằng chứng để giữ bộ ảnh bàn giao:

```powershell
$env:STAGEVIEW_3D07_EVIDENCE_DIR=Join-Path $PWD ('docs/renders/3d07/recheck-'+[Guid]::NewGuid().ToString('N'))
node tests/3d07-browser.cjs
node tests/3d07-fallback-browser.cjs
$env:STAGEVIEW_3D07_URL='http://127.0.0.1:5177'
$env:STAGEVIEW_3D07_LIVE='1'
node tests/3d07-browser.cjs
```

Ảnh checkout SQL (ngoài snapshot public) · Ảnh WebGL fallback (ngoài snapshot public) · Ảnh POV mobile giả lập (ngoài snapshot public)

Đối chiếu riêng góc nhìn với master bằng `STAGEVIEW_3D07_VISUAL_ONLY=1` ở cổng mock 5193. Harness mở cùng ghế `vip-floor-A-1-9`, kiểm tra vị trí mắt, mái và giỏ rỗng, rồi lưu ảnh mới bằng chế độ tạo tệp duy nhất. Ảnh VIP cùng ghế (ngoài snapshot public)

## Lệnh kiểm tra mã và hồi quy

```powershell
npm --prefix frontend run lint
& frontend/node_modules/.bin/tsc.cmd --noEmit --project frontend/tsconfig.json
npm --prefix frontend run test
npm --prefix frontend run build
npm --prefix backend test -- --no-file-parallelism
```

Hồi quy backend SQL dùng `STAGEVIEW_SQL_INTEGRATION=1`, `STAGEVIEW_PAYMENT_INTEGRATION=1` và `STAGEVIEW_REGRESSION_IN_PHASE07=1` với Windows authentication và chỉ dùng các fixture test. Hồi quy browser cũ dùng `STAGEVIEW_SITE_URL=http://127.0.0.1:5193` và `STAGEVIEW_NO_SCREENSHOTS=1` để giữ ảnh nghiệm thu các phase trước.

- Frontend lint, typecheck và build thành công. Vitest frontend qua **29/29**. Vite cảnh báo kích thước chunk 3D.
- Backend qua **15/15** khi bật SQL integration và payment mock integration trong database test. Kiểm tra gồm giao dịch giữ/hủy, tranh chấp, timeout, idempotency, QR demo và check-in.
- Browser Phase 03 và Phase 04 qua kiểm tra camera, picking, preset, lỗi asset và fallback của `/preview`. Browser Phase 05 qua checkout và thanh toán mô phỏng trên desktop/mobile, gồm 5 kích thước viewport. Các script browser Phase 06/07 riêng có thao tác phát hành vé hoặc thay đổi trạng thái fixture dùng chung. Lượt chốt giữ nguyên bằng chứng trước, dùng kết quả giữ chỗ, realtime và checkout từ browser 3D.07 cùng 15 test backend để đối chiếu hồi quy. Luồng UI phát hành vé và check-in trên SQL test chưa được lặp lại.
