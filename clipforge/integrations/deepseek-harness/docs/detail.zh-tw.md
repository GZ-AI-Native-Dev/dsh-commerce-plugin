![繁體中文](banner.zh-tw.jpg)

在 DeepSeek Harness 裡，給一個商品連結或幾張商品圖，直接產生帶貨短片。成片為 720P，支援 56 種語言和帶字幕輸出。

## 五種模式

|  模式  |  做什麼  |  時長  |
| --- | --- | --- |
|  電商口播  |  主播手持商品解說賣點，原生口型  |  15–30 秒  |
|  時尚廣告  |  街頭時尚構圖、材質特寫，無口播  |  6–30 秒  |
|  復刻爆款  |  按參考影片的場景、光線和機位，用新的商品和人物重拍  |  6–120 秒  |
|  轉場 show  |  把 2–9 條已有短視訊編排成轉場合輯，不調用生成模型  |  每條 2–10 秒  |
|  網頁推廣  |  給出公開網頁連結，完成來源分類與簡報、素材採集、3 個創意概念三選一、定時分鏡，再由影片生成模型產生宣傳影片  |  6–30 秒  |

各模式的成片範例請見本頁底部的「效果展示」，滑鼠懸停即可播放。

## 安裝

1. 開啟 Harness 的「插件」頁，點選「新增插件」。
2. 輸入安裝包位址並確認：`https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/releases/latest/download/dsh-commerce-plugin-universal.tgz`。

安裝包只含外掛程式碼與清單；FFmpeg 和圖片處理組件按當前系統在首次使用時下載併校驗（約 47–66 MB，之後復用快取），不需要手動安裝。

## 使用命令列安裝

按包名從插件來源安裝最新版本：

```sh
dsh plugin --profile web add dsh-clipforge-commerce@latest --registry https://spicy-cc-us.oss-us-west-1.aliyuncs.com/plugins/registry
```

## 更新

- **在 Harness 裡**：開啟「外掛程式」頁本外掛程式的詳情頁，在底部「版本」一欄點「更新」。
- **用命令列**：再執行一次安裝指令，就會換成最新版本：

```sh
dsh plugin --profile web add dsh-clipforge-commerce@latest --registry https://spicy-cc-us.oss-us-west-1.aliyuncs.com/plugins/registry
```

更新時會先下載並校驗新版本的安裝包，期間可以照常使用。不要重複加入同一個安裝套件位址來更新：部分版本的 Harness 會報「無法從依賴變更中確定安裝了哪一個套件」；遇到這個提示，先卸載本插件再重新安裝，或改用上面的「更新」按鈕。

## 使用

1. 在左側「電商廣告」裡選擇模式、語言、主播性別、時長和字幕。
2. 在對話裡提供商品鏈接，或上傳商品圖和人物參考圖。
3. 每一筆付費產生（生圖、影片）開始前都會先列出模型、用途和費用，確認後才執行。

任務進度在右側「製作進度」裡查看，成片和質檢報告在對話中交付。預設不加背景音樂和字幕。

## 配置

在「電商廣告」面板填寫模型和介面訊息，或寫入本機 `.env`（`CLIPFORGE_ENV_FILE` 可指定路徑）。模型名稱、介面位址和參數都可以自訂，不綁定某家服務商。密鑰只保存在本機，不隨插件分發。介面支援簡體中文、繁體中文、English、日本語、한국어、Español、Français、Deutsch、Português、Руский、Italiano、العربية、हिथथ、࿷ Việt、Bahasa Indonesia、Türkçe 共 17 種常用語言，預設跟隨 Harness 語言，也可以在面板的「介面語言」裡手動切換；插件詳情頁也會隨所選介面語言切換。

|  用途  |  面板欄位 / 環境變數前綴  |
| --- | --- |
|  腳本、審核、分析  |  `llm*` / `CLIPFORGE_LLM_*`  |
|  圖片翻譯  |  `CLIPFORGE_TRANSLATION_*`  |
|  參考圖精修  |  `CLIPFORGE_IMAGE_*`  |
|  影片  |  `CLIPFORGE_VIDEO_*`  |

運作環境：Node 22 以上；Windows x64、macOS（Intel / Apple 晶片）、Linux x64 / arm64。
