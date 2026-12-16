# Nguồn tài nguyên đồ họa StageView

| Tài nguyên | Nguồn và điều khoản |
| --- | --- |
| `frontend/public/models/equipment/line-array.glb` | Tự tạo cho StageView từ `assets/procedural/build-line-array.mjs`. Không dùng mesh, hình ảnh hoặc texture bên thứ ba. |
| Bề mặt, đèn, biển chỉ dẫn và ghế procedural | Tự tạo trong `frontend/src/features/venue3d/`. Biển chỉ dẫn dùng font hệ thống tại runtime, không phân phối file font. |
| Ảnh nghiệm thu Phase 04 | Ảnh chụp của StageView trên Chrome. |

Các tài nguyên tự tạo thuộc source StageView. Không kèm giấy phép riêng cho asset ngoài các điều khoản của dự án. Các dependency Three.js, React Three Fiber và các thư viện có sẵn giữ giấy phép trong package tương ứng. Không có tài nguyên bên ngoài được nhập vào scene ở Phase 04.

## Tài nguyên Phase 05

- Poster Midnight Frequencies, Neon Sessions và Afterglow Live trong `frontend/public/posters/` được tạo riêng cho các sự kiện hư cấu bằng ImageGen tích hợp. Prompt và đường dẫn nằm trong [báo cáo Phase 05](../../docs/PHASE_05_REPORT.md).
- `arena-preview.webp` là phần canvas cắt từ ảnh nghiệm thu Phase 04 do StageView tạo.
- `qrcode-generator` là thư viện MIT dùng để tạo QR demo cục bộ. Xem giấy phép trong package đã khóa phiên bản.