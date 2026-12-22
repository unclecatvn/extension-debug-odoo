# Record → Fields: tra giá trị trước, lần theo ORM sau

**Trạng thái:** đã triển khai trong extension cho panel hẹp và toàn màn hình. [Mở bản mẫu tương tác](preview.html) — 10 field minh hoạ trên `sale.order #7`, không kết nối database. Chọn 340 px, 420 px hoặc Rộng; gõ để lọc, bấm dòng hoặc nhấn Enter/Space để mở. Bản mẫu tập trung vào bố cục, chưa mô phỏng clipboard, điều hướng Odoo hay RPC.

## Thử như một dev Odoo

| Câu hỏi khi debug | Thử trên bản mẫu | Câu trả lời cần thấy |
|---|---|---|
| Vì sao tổng tiền sai? | Mở `amount_total` | Giá trị **1706** chỉ hiện một lần. `depends` chỉ tới `order_line.price_subtotal`, `currency_id`, `company_id`, `payment_term_id`. Nếu tổng tiền đổi, `partner_credit_warning` có thể bị tính lại. Module: `sale`. |
| Đổi khách hàng thì ảnh hưởng gì? | Mở `partner_id`, sau đó `x_partner_city` | `Azure (#14)` trỏ tới `res.partner`. Phân biệt các field phụ thuộc vào khách hàng với đường dẫn `related = partner_id.city` của field thành phố. |
| Giá trị này trống hay đọc bị lỗi? | So sánh `locked`, `client_order_ref`, `x_margin` | `false` là giá trị boolean; **Trống** là giá trị đã đọc; **Chưa đọc** có lý do khi mở. Không dùng cùng một dấu gạch cho cả ba. |
| Có bao nhiêu dòng và ID nào? | Mở `order_line` | Thu gọn: **5 dòng**. Mở: `[18, 19, 20, 21, 22]`. Không tự đọc thêm tên của từng dòng. |
| Field nào lưu trong DB và có tính toán? | Chọn **Stored** + **Computed** | Còn `amount_total` và `x_partner_city` trong bộ mẫu. Hai bộ lọc kết hợp AND; Computed hiện bao gồm related. |

Các tên, giá trị và quan hệ trong ví dụ là dữ liệu minh hoạ, không phải khai báo chuẩn cho mọi bản Odoo.

## Điểm gây rối trước khi sửa

- **Panel hẹp:** tên kỹ thuật, tag kiểu, tên nhóm và giá trị cùng tranh một dòng. Nhãn nghiệp vụ bị giấu, nên tìm theo “Tổng tiền” ra `amount_total` nhưng khó xác nhận ngay kết quả.
- **Cỡ giữa và toàn màn hình khác nhau:** khi vùng nội dung đạt 760px đã có bảng bốn cột; ở viewport từ 900px và vùng nội dung từ 760px, CSS lại gộp thành ba cột. Giữ bố cục ba cột tốt đang có và dùng cùng một quy tắc theo chiều rộng vùng nội dung.
- **Mở dòng:** `describeField()` ghép thuộc tính, module, quyền, đầu vào và đầu ra thành một câu. `valueView()` còn in lại cả giá trị ngắn. Hai thông tin cần đối chiếu nhất — field này phụ thuộc vào gì và đổi nó ảnh hưởng gì — bị lẫn.
- **Thông tin thiếu:** có `read.partial` và `read.fieldErrors` nhưng dòng đơn chỉ kiểm tra tên có trong `values`. Không suy ra “không có quyền” chỉ vì giá trị vắng mặt.

## Bố cục đã triển khai

**Dưới 760px:** dòng đầu dành cho tên kỹ thuật và giá trị; dòng phụ cho nhãn, kiểu, model đích, computed/related và dấu khoá nếu có `groups`. Ưu tiên đọc trọn tên, cho giá trị dài xuống dòng hoặc rút gọn với dấu … và luôn mở được bản đầy đủ.

```text
▾ amount_total                              1706
  Tổng tiền · monetary · computed

  depends     order_line.price_subtotal
              currency_id
              company_id
              payment_term_id
  Ảnh hưởng   partner_credit_warning
  Module      sale
  Thuộc tính  store=True · readonly=True

▸ partner_id                          Azure (#14)
  Khách hàng · many2one → res.partner
```

**Từ 760px:** ba cột **Field** (tên + nhãn), **Giá trị**, **Định nghĩa**. Mở ngay dưới dòng, để luồng phụ thuộc bên trái, module/thuộc tính/quyền bên phải. Ở list/kanban không có `resId`, chỉ hiện Field và Định nghĩa, ẩn Copy JSON. Không đổi About this record hay Compare saved records.

**Khi mở một dòng:**

1. Chỉ thêm khối giá trị khi cần: ID quan hệ, chuỗi bị cắt, HTML dạng code, JSON có cấu trúc. Không render HTML do record cung cấp. Giữ `selection` ở dạng key · nhãn và `many2one` ở dạng tên (#id) với liên kết ↗.
2. `related` là đường dẫn nguồn. `depends` là đầu vào, mỗi đường dẫn một dòng. **Ảnh hưởng** lấy từ `reverseDeps`, gồm cả phụ thuộc gián tiếp trong cùng model, không khẳng định đã có lần tính lại thực tế. Hiện ba tên trước, có “Thêm N” khi dài.
3. Nêu module, store, readonly, required, index và `groups` khi có dữ liệu. Dấu khoá nói có giới hạn nhóm, không phải kết luận về quyền của user. Nếu thiếu quyền đọc `ir.model.fields`, giữ thông báo chung, không gán `index=False`. Không đoán tên hàm compute từ `fields_get`.
4. Bấm tên để copy tên, bấm giá trị để copy **raw**, ↗ mở record liên quan; các thao tác này không mở/đóng dòng. Đây là giá trị **đã lưu** qua `read`, không phải thay đổi chưa lưu trên form.

## Thứ tự triển khai và nghiệm thu

- [x] **1 — Dòng tóm tắt.** Trong [record.tpl.html](../../../src/features/record/record.tpl.html), [record.tab.ts](../../../src/features/record/record.tab.ts) và [panel.css](../../../src/ui/panel.css), dùng chung một dòng cho cả hai kích thước; đồng bộ tiêu đề sticky với cột dữ liệu. Đổi selector dựa vào `.pill` trong [tools/screenshots.mjs](../../../tools/screenshots.mjs) sang tên field. Kiểm tra tên, nhãn, giá trị và focus ở 340/420px, qua ngưỡng 759→760px và toàn màn hình.
- [x] **2 — Chi tiết ORM.** Tách dữ liệu có cấu trúc trong [record.logic.ts](../../../src/features/record/record.logic.ts), dựng chi tiết qua `expandable()` khi mở thay cho chuỗi `describeField`. Tái dùng `fieldsOf`, `irFields`, `groupNames`, `reverseDeps`; không thêm RPC cho mỗi dòng. Test related, dependency vòng, danh sách dài, thiếu module/index và nhóm có XML ID.
- [x] **3 — Giá trị và bộ lọc.** Dựa vào [record.data.ts](../../../src/features/record/record.data.ts) và logic trạng thái của [comparisonCell](../../../src/features/record/record.compare.logic.ts). Test riêng `false`, `0`, `[]`, trống, thiếu giá trị, lỗi compute, lỗi binary; binary vẫn chỉ lấy kích thước. Giữ Copy JSON và tìm theo tên/nhãn/kiểu/giá trị/module; bổ sung model đích và ID x2many bị rút gọn. Không lọc chỉ theo chuỗi preview.
- [x] **4 — Kiểm chứng bằng dữ liệu giả lập.** Bổ sung ca trong [tests/unit/features/record](../../../tests/unit/features/record) và [debug-workflows.mjs](../../../tests/browser/debug-workflows.mjs); chạy `npm run i18n`, `npm run check`, `npm run test:browser`. Kiểm tra sáng/tối, tiếng Việt/Anh, RTL, bàn phím, lọc AND, quay về danh sách, quyền hạn chế và số lần đọc.
- [x] **5 — Odoo 20 local.** Kiểm tra form đã lưu trên `res.partner` (128 field) và `hr.employee` (313 field), danh sách liên hệ và kanban nhân viên. Dùng bản build trong Chrome, panel 340/420px và toàn màn hình 1440px. Không lưu dữ liệu bản ghi vào tài liệu.

## Điều chỉnh sau khi thử dữ liệu thật

- Lọc ở giữa danh sách dài phải đưa kết quả đầu về ngay dưới thanh lọc; không cuộn trang Odoo bên ngoài. Khi bật nhiều bộ lọc ở 340px, giữ nguyên độ rộng nút để thanh lọc không nhảy dòng.
- `false` không còn khớp giá trị **Trống** do Odoo gửi về dưới dạng false cho field không phải boolean. Copy và JSON giữ nguyên dữ liệu trả về.
- Xem trước 8 ID, 4 đường dẫn `depends`, 3 module hoặc 3 field bị ảnh hưởng. Mở thêm để thấy toàn bộ; khối quá dài cuộn riêng. Với `attendance_ids` có 343 ID, chiều cao dòng mở ở 340px giảm từ 2.408px xuống 352px; mở đủ ID là 519px. Không gọi thêm model khi lọc hoặc mở chi tiết.

**Tiêu chí chốt:** chưa mở dòng vẫn đọc được tên, giá trị, nhãn và kiểu. Mở một lần phân biệt ngay nguồn và ảnh hưởng, không lặp số ngắn, không mất thao tác copy hoặc mở liên kết và không phát sinh truy vấn theo số field.
