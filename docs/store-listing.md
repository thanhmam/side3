# Chrome Web Store listing — Side3 1.10.2

Paste these into the dashboard when you upload `side3-1.10.2.zip` (the contents of the `extension` folder, zipped with forward-slash paths, e.g. Windows `tar.exe -a -c -f side3-1.10.2.zip *` inside `extension`). The short summary is also the extension description in `manifest.json` (132 characters max). The name is unchanged from 1.6.3, and the permissions are unchanged from 1.9.0, so updating asks users nothing.

## Name

- English: Side3 – Vertical Tabs & Bookmarks Sidebar
- Tiếng Việt: Side3 – Tab dọc & thanh bên Bookmark
- Short name: Side3

## Summary

English (113 characters):

Arc-style vertical tabs and bookmarks in Chrome's side panel. Fuzzy search, tidy folders, history and read later.

Tiếng Việt (101 characters):

Tab dọc và bookmark kiểu Arc trong side panel Chrome. Tìm không dấu, dọn thư mục, lịch sử và đọc sau.

## Detailed description — English

Side3 is a sidebar for the tabs and bookmarks you already have. It sits in Chrome's side panel. No account, nothing leaves the browser.

New in 1.10 and 1.9

- Unread badges, like Arc: when a Favorite or pinned tab gets a new message while you are elsewhere, its tile shows a red count (WhatsApp, Messenger, Gmail…) or a dot. Showing the tab clears it.
- Bookmarks in two places: when Chrome keeps some bookmarks in your Google Account and some only on this computer, Side3 shows both and marks the local ones. Right-click one to move it to your account.
- Search that knows what you open. Type @ to look only in open tabs, bookmarks or history, and add a time word such as today, last week or hôm qua. A bookmark can have a keyword: type it and press Enter to open it.
- Folders show up in search with the full path, so you can tell two folders with the same name apart.
- Right-click a bookmark or folder and choose Move to…. Pick the Collection or folder. A folder takes everything inside it.
- Tidy a Collection: sort it for real, copy it as Markdown, merge duplicate links, delete empty folders, and move pages you have not opened in 3 months into a folder named 99 Archive. One Undo puts the tidy back.
- A clock beside search opens History (the last 90 days Chrome keeps), Recently closed, and Read later. Chrome asks for those permissions only when you open the section.
- Bookmarks to Google Docs, Sheets and similar pages show their own icon, even a link you have not opened on this device.

What it does

- Vertical tabs, with pinned tabs and a card for each tab group.
- Favorites from the links on your Bookmarks Bar.
- Collections from the folders on your Bookmarks Bar. Nested folders, drag and drop, and select several items at once.
- Fuzzy search, in any word order, without accents. "ke hoach" finds "Kế hoạch".
- Save a tab or a whole tab group into a folder. Sleep tabs you are not using.
- English and Vietnamese, light and dark, following Chrome.

History older than about 90 days is deleted by Chrome itself. There is no setting to keep it longer.

Privacy: Side3 does not collect, send or sell any data. History, recently closed tabs and the reading list are optional. Updating does not ask for them. You can turn each one off in chrome://extensions.

Free and open source: github.com/thanhmam/side3

## Detailed description — Tiếng Việt

Side3 là thanh bên cho tab và bookmark bạn đang có, nằm trong side panel của Chrome. Không tài khoản, không gì rời khỏi trình duyệt.

Mới trong 1.10 và 1.9

- Thông báo chưa đọc, giống Arc: khi Favorite hoặc tab ghim có tin mới lúc bạn đang ở tab khác, ô của nó hiện số đỏ (WhatsApp, Messenger, Gmail…) hoặc một chấm. Mở tab ra là mất.
- Bookmark ở hai nơi: khi Chrome lưu một phần bookmark vào tài khoản Google và phần còn lại chỉ trên máy này, Side3 hiện cả hai và đánh dấu mục chỉ trên máy. Chuột phải để chuyển nó vào tài khoản.
- Tìm kiếm theo thứ bạn hay mở. Gõ @ để chỉ tìm tab đang mở, bookmark hoặc lịch sử, rồi thêm từ chỉ thời gian như hôm nay, tuần trước. Bookmark có thể đặt từ khóa: gõ từ đó và Enter là mở.
- Thư mục hiện trong kết quả tìm, kèm đủ đường dẫn từ gốc, để phân biệt hai thư mục trùng tên.
- Chuột phải bookmark hoặc thư mục rồi chọn Chuyển tới…. Chọn Collection hoặc thư mục. Cả nội dung thư mục đi theo.
- Dọn Collection: sắp xếp thật trong Bookmarks, copy thành Markdown, gộp link trùng, xoá thư mục rỗng, và chuyển trang không mở trong 3 tháng vào thư mục 99 Archive. Một lần Hoàn tác trả lại cả lần dọn.
- Nút đồng hồ cạnh ô tìm mở Lịch sử (90 ngày Chrome còn giữ), Vừa đóng, và Đọc sau. Chrome chỉ hỏi quyền khi bạn mở mục đó.
- Bookmark tới Google Docs, Sheets và các trang tương tự hiện đúng icon, kể cả link bạn chưa mở trên máy này.

Side3 làm được gì

- Tab dọc, tab ghim, và mỗi nhóm tab một thẻ riêng.
- Favorites là các link trên thanh Bookmarks.
- Collection là các thư mục trên thanh Bookmarks. Thư mục lồng nhau, kéo thả, chọn nhiều mục một lúc.
- Tìm không dấu, không cần đúng thứ tự từ. "ke hoach" ra "Kế hoạch".
- Lưu một tab hoặc cả nhóm tab vào thư mục. Cho tab ngủ để giải phóng bộ nhớ.
- Tiếng Việt và tiếng Anh, sáng và tối, theo Chrome.

Lịch sử cũ hơn khoảng 90 ngày do Chrome tự xoá. Không có mục cài đặt nào để giữ lâu hơn.

Quyền riêng tư: Side3 không thu thập, không gửi, không bán dữ liệu. Lịch sử, tab vừa đóng và danh sách đọc là quyền tuỳ chọn. Cập nhật không hỏi những quyền này. Tắt từng quyền trong chrome://extensions.

Miễn phí, mã nguồn mở: github.com/thanhmam/side3

## What to paste as the version notes

Shipped since 1.6.3. Lines the store already has can be left out.

- 1.7 — Search ranks pages you open often and recently. @ scopes and time words become tags in the box. Bookmark keywords open on Enter. Folder results show the full path.
- 1.8 — Sort, Copy as Markdown, and Tidy (duplicates, empty folders, asleep pages moved to 99 Archive, one Undo).
- 1.9 — History, Recently closed and Read later. Optional permissions, asked only when you open that section.
- 1.9.1 — Right-click Move to… for a bookmark or folder. A folder moves with its contents.
- 1.9.2 — Bookmarks to Google Docs, Sheets and similar pages show their own icon. Side3 remembers the icon each open tab shows (stored locally, never sent) and uses it for bookmarks Chrome's favicon cache does not match. No new permissions.
- 1.10.0 — Unread badges on Favorites and pinned tabs: a count read from the page title, or a dot when the title or icon changed in the background. Noticed with the tabs permission Side3 already has; kept in memory only. No new permissions.
- 1.10.1 — Finds the right Bookmarks Bar when Chrome keeps bookmarks both in the Google Account and on this computer, shows both, marks the local ones, saves new ones to the account, and can move a local Favorite or Collection to the account. No new permissions.
- 1.10.2 — Unread badges now show a count that was already there when Side3 first saw the tab, or that arrived while the page was still loading (Facebook, Messenger, X). A tab you have not looked at since Chrome started shows its whole count until you look once. No new permissions.

## Privacy practices

Single purpose:

Side3 shows the user's open tabs and bookmarks in Chrome's side panel, so they can find, open and organize them in one place.

Permission justification, one field per permission:

- sidePanel: Side3's whole interface is a page in Chrome's side panel.
- tabs: To list the open tabs of the window with their titles, addresses and icons, to switch to, close, reorder, sleep (discard) or save them as bookmarks when the user asks, and to notice when a background tab's title or icon changes so its Favorite or pinned tile can show an unread badge.
- tabGroups: To show Chrome's tab groups as cards in the list, collapse them, and save, sleep, ungroup or close a group when the user asks.
- bookmarks: To show the links on the Bookmarks Bar as Favorites and its folders as Collections, and to open, create, rename, move, sort, tidy and delete bookmarks when the user asks.
- favicon: To show each website's icon next to its tab or bookmark, from Chrome's favicon cache.
- storage: To remember the selected Collection and expanded folders, the keywords the user gives bookmarks, the sites with unread badges turned off, how often bookmarks are opened from Side3, the icon address each open tab shows, whether the user has seen the two-bookmarks-bars note, and, in memory while Chrome is open, which tabs have something new. Kept in chrome.storage; never sent anywhere.
- history: Optional. Used only after the user turns on history search, opens the History screen, or tidies asleep bookmarks, and approves Chrome's prompt. Read on this device to show and filter pages. Never stored or sent.
- sessions: Optional. Used only after the user opens Recently closed and clicks Allow. Lists and restores tabs and windows Chrome already remembers, including other signed-in devices. Never sent.
- readingList: Optional. Used only after the user opens Read later, or chooses Read later on a tab, and clicks Allow. Reads and changes Chrome's reading list. Never sent.

Remote code: No, I am not using remote code.

Data usage: tick no data type, and tick all three certifications.

Privacy policy: the same text as [privacy-policy.html](privacy-policy.html) (updated December 16, 2026), published at https://claude.ai/artifact/LJHziEi3Uaax6i2LVHAzw2.
