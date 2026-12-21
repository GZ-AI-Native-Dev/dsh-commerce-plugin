![Tiếng Việt](banner.vi.jpg)

Plugin DeepSeek Harness biến liên kết sản phẩm hoặc một vài hình ảnh sản phẩm thành một video bán hàng ngắn. Đầu ra là 720P, với 56 ngôn ngữ và phụ đề tùy chọn.

## Năm chế độ

|  Cách thức  |  Nó làm gì  |  Chiều dài  |
| --- | --- | --- |
|  Đầu nói chuyện  |  Người dẫn chương trình cầm sản phẩm và giải thích điểm bán hàng của sản phẩm bằng cách hát nhép tự nhiên  |  15–30 giây  |
|  Thời trang  |  Đóng khung thời trang đường phố và cận cảnh chất liệu, không tường thuật  |  6–30 giây  |
|  làm lại  |  Chụp lại cảnh, ánh sáng và máy ảnh của video tham chiếu bằng sản phẩm và người thuyết trình mới  |  6–120 giây  |
|  Trình diễn chuyển tiếp  |  Sắp xếp 2–9 clip hiện có thành một video có hiệu ứng chuyển tiếp; không có mô hình thế hệ nào được gọi  |  2–10 giây mỗi clip  |
|  Quảng bá trang web  |  Phân tích tính năng và phong cách hình ảnh của trang web công khai, phân loại nguồn và lập tóm tắt, thu thập ảnh chụp màn hình cùng tài sản thương hiệu, chọn 1 trong 3 ý tưởng sáng tạo, viết bảng phân cảnh có mốc thời gian rồi tạo video quảng bá  |  6–30 giây  |

Các ví dụ hoàn chỉnh của từng chế độ nằm trong phần trưng bày ở cuối trang này. Đặt con trỏ lên một clip để phát nó.

## Cài đặt

1. Mở trang Plugin trong Harness và nhấp vào Thêm plugin.
2. Nhập địa chỉ gói và xác nhận: `https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/releases/latest/download/dsh-commerce-plugin-universal.tgz`.

Gói chỉ mang mã plugin và bảng kê khai của nó; FFmpeg và các thành phần hình ảnh được tải xuống cho hệ thống hiện tại trong lần sử dụng đầu tiên (khoảng 47–66 MB, được xác minh tổng kiểm tra và lưu vào bộ nhớ đệm sau đó). Không cần bước thủ công.

## Cài đặt từ dòng lệnh

Cài đặt phiên bản mới nhất từ ​​nguồn plugin theo tên gói:

```sh
dsh plugin --profile web add dsh-clipforge-commerce@latest --registry https://spicy-cc-us.oss-us-west-1.aliyuncs.com/plugins/registry
```

## Cập nhật

- **Trong Harness**: mở trang chi tiết của plugin này trên trang Plugins và nhấp vào Cập nhật trong phần Phiên bản ở dưới cùng.
- **Từ dòng lệnh**: chạy lại lệnh cài đặt để chuyển sang phiên bản mới nhất:

```sh
dsh plugin --profile web add dsh-clipforge-commerce@latest --registry https://spicy-cc-us.oss-us-west-1.aliyuncs.com/plugins/registry
```

Trước tiên, hãy cập nhật các bản tải xuống và xác minh gói mới và plugin vẫn tiếp tục hoạt động. Không thêm lại cùng một địa chỉ gói để cập nhật: một số phiên bản Harness sau đó báo cáo rằng chúng không thể biết gói thay đổi phụ thuộc nào đã được cài đặt. Nếu bạn thấy thông báo đó, hãy xóa plugin này và thêm lại hoặc sử dụng nút Cập nhật ở trên.

## Sử dụng

1. Trong bảng Quảng cáo thương mại ở bên trái, hãy chọn chế độ, ngôn ngữ, giới tính của người trình bày, thời lượng và phụ đề.
2. Đưa liên kết sản phẩm trong cuộc trò chuyện hoặc tải lên hình ảnh sản phẩm và hình ảnh tham khảo của người thuyết trình.
3. Trước mỗi bước trả phí (tạo hình ảnh hoặc video), plugin sẽ liệt kê kiểu máy, mục đích và chi phí và chỉ chạy sau khi bạn xác nhận.

Tiến trình được hiển thị trong bảng Sản xuất ở bên phải. Video hoàn chỉnh và báo cáo chất lượng của nó sẽ được gửi trong cuộc trò chuyện. Nhạc nền và phụ đề bị tắt theo mặc định.

## Cấu hình

Điền vào các mô hình và điểm cuối trong bảng Quảng cáo thương mại hoặc ghi chúng vào tệp `.env` cục bộ (`CLIPFORGE_ENV_FILE` chọn đường dẫn của nó). Tên mô hình, điểm cuối và tham số đều có thể tùy chỉnh và không bị ràng buộc với một nhà cung cấp. Các khóa vẫn còn trên máy này và không bao giờ được gửi cùng với plugin. Giao diện hỗ trợ 17 ngôn ngữ phổ biến (tiếng Trung giản thể, tiếng Trung phồn thể, tiếng Anh, tiếng Nhật, tiếng Hàn, tiếng Tây Ban Nha, tiếng Pháp, tiếng Đức, tiếng Bồ Đào Nha, tiếng Nga, tiếng Ý, tiếng Ả Rập, tiếng Hindi, tiếng Thái, tiếng Việt, tiếng Indonesia và tiếng Thổ Nhĩ Kỳ), tuân theo ngôn ngữ Harness theo mặc định và có thể được chuyển đổi thủ công theo ngôn ngữ Giao diện trong bảng điều khiển. Trang chi tiết plugin cũng tuân theo ngôn ngữ giao diện đã chọn.

|  Mục đích  |  Trường bảng điều khiển/tiền tố môi trường  |
| --- | --- |
|  Kịch bản, đánh giá, phân tích  |  `llm*` / `CLIPFORGE_LLM_*`  |
|  Dịch hình ảnh  |  `CLIPFORGE_TRANSLATION_*`  |
|  Tinh chỉnh hình ảnh tham khảo  |  `CLIPFORGE_IMAGE_*`  |
|  Băng hình  |  `CLIPFORGE_VIDEO_*`  |

Yêu cầu: Node 22 trở lên; Windows x64, macOS (Intel / Apple silicon), Linux x64 / arm64.
