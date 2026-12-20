# 🥖 Sổ Tay Xe Bánh Mì — 3D Accounting Game

Game 3D mô phỏng vận hành **Xe Bánh Mì vỉa hè** giúp học tài chính và 3 báo cáo kế toán căn bản (*Bảng Cân Đối Kế Toán, Báo Cáo Kết Quả Kinh Doanh, Lưu Chuyển Tiền Tệ*) theo tinh thần cuốn sách ***Kế toán vỉa hè*** (*The Accounting Game*).

## Tính năng hiện có (Chương 1, Chương 2 & Chế độ Tự Do)

- **Thế giới khu phố 3D (Three.js):** Tự do điều khiển nhân vật chibi bằng `WASD` / Phím mũi tên, Joystick cảm ứng, Click-to-Move hoặc bấm thẻ nhiệm vụ để chạy qua *Nhà Mẹ*, *Lò Bánh Bác Tư*, *Xe Bánh Mì* và *Nhà Cô Chủ Góc Hẻm*.
- **Lõi kế toán ghi sổ kép thật (`src/engine/accounting.ts`):** Mọi giao dịch đều ghi sổ kép, đảm bảo `Tài sản === Nợ phải trả + Vốn chủ sở hữu` 100%, sẵn sàng cấu trúc FIFO/LIFO và đầy đủ tài khoản cho cả 10 chương.
- **Game HUD 5 lớp:** Thanh tài nguyên, Thanh nhiệm vụ, Nhãn nổi 3D, Thẻ tương tác ngữ cảnh có chân dung chibi và Bottom Dock 5 nút (`Đĩa Cân`, `Lãi Lỗ`, `Xe Bánh`, `Sổ Tay`, `Sổ Kép`).
- **Đổi tên game dễ dàng:** Sửa đúng 1 biến `GAME_CONFIG.title` trong `src/config/gameConfig.ts`.

## Chạy cục bộ

```bash
npm install
npm run dev
```

## Kiểm thử & Build

```bash
npx vitest run
npm run lint
npm run build
```

## Cấu trúc nhánh

- `main`: Nhánh production chính thức (tích hợp Vercel Production).
- `demo`: Nhánh bản chạy thử / preview demo.
