# DevTools — Bộ Nhận Diện Thương Hiệu (Brand Identity & Logo SVG)

Bộ nhận diện thương hiệu theo phong cách **Tối giản & Hiện đại (Minimalist & Modern)** cho **DevTools** (`prodevkit.app`).

---

## 1. Ý Tưởng Thiết Kế (`{ / }`)

Biểu tượng trung tâm **`{ / }`** kết hợp hai ký hiệu cốt lõi của kỹ sư phần mềm:
- **`{ }`** — Dữ liệu có cấu trúc (JSON, Object, Code Block).
- **`/`** — Đường dẫn API (`/api/*`), định tuyến (`/tools/*`), tốc độ xử lý và tính chuyển động hiện đại (góc nghiêng `~14.6°`).

Cấu trúc hình học được dựng trên lưới **`64×64`** với nét đồng nhất **`4.75px`**, đầu nét bo tròn (`stroke-linecap="round"`), và khoảng hở an toàn `> 3.2px` giúp giữ nguyên độ sắc nét từ **Favicon 16×16px** đến màn hình độ phân giải cao.

---

## 2. Danh Sách Tài Nguyên SVG (`public/brand/`)

### Logo Chính (Full Lockups)
- `devtools-logo-light.svg` — Logo ngang phiên bản Sáng (nền `#FFFFFF` / `#F8FAFC`)
- `devtools-logo-dark.svg` — Logo ngang phiên bản Tối (nền `#020617` / `#0F172A`)
- `devtools-logo-stacked-light.svg` — Logo dọc phiên bản Sáng
- `devtools-logo-stacked-dark.svg` — Logo dọc phiên bản Tối

### Icon Ứng Dụng, Biểu Tượng Rút Gọn & Favicon
- `devtools-icon-light.svg` — App Icon Squircle `64×64` (`rx=15`), nền trắng viền Slate 200
- `devtools-icon-dark.svg` — App Icon Squircle `64×64` (`rx=15`), nền Slate 800→900
- `devtools-icon-brand.svg` — App Icon Squircle Emerald `10B981→059669` (PWA / GitHub / Avatar)
- `devtools-mark-light.svg` — Biểu tượng `{ / }` trần không khung cho nền sáng
- `devtools-mark-dark.svg` — Biểu tượng `{ / }` trần không khung cho nền tối
- `devtools-mark-mono.svg` — Biểu tượng đơn sắc (`currentColor`) tự đổi theo CSS `color`
- `devtools-favicon.svg` — Favicon `32×32` tối ưu độ dày nét cho tab trình duyệt
- `preview.html` — Trang xem trước trực quan toàn bộ logo, lưới dựng & bảng màu

---

## 3. Bảng Màu Thương Hiệu (Color Tokens)

| Vai trò | Tên token | Mã Hex |
| :--- | :--- | :--- |
| Primary Accent (Light) | Emerald 500 | `#10B981` |
| Primary Accent (Dark) | Emerald 400 | `#34D399` |
| Secondary Gradient | Sky 400 / Sky 600 | `#38BDF8` / `#0284C7` |
| Dark Ink / Card | Slate 900 | `#0F172A` |
| Dark Canvas | Slate 950 | `#020617` |
| Light Ink / Surface | Slate 50 / White | `#F8FAFC` / `#FFFFFF` |
