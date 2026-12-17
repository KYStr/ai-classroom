# 程式研習室｜柯議翔
[開啟教學工作台](https://kystr.github.io/ai-classroom/)　·　[初版單項實驗](https://kystr.github.io/ai-classroom/lab/)

以同一班的程式課為主線。試用資料全為虛構，修改儲存在瀏覽器。公開站沒有 API 金鑰、登入權限或對外寫入功能。請勿輸入真實個資。

| 入口 | 可重做的驗收 |
| --- | --- |
| [學生資料庫](https://kystr.github.io/ai-classroom/#3) | 搜尋小鹿，匯出三筆篩選結果，切換看板、日期、個人軌跡。Notion 建庫 CSV 有 12 位學生、36 筆課堂紀錄。工作台另有級別、完成、章節、動腦觀察及評量回合欄。 |
| [課後回饋](https://kystr.github.io/ai-classroom/#1) | 比較家長和學生版本。試填錯誤分數，送審後檢查是否被攔截。 |
| [審核](https://kystr.github.io/ai-classroom/#5) | 確認線上課無動腦欄、未完成有章節、缺交不寫分數。核准後匯出並試跑重複事件。 |
| [週報](https://kystr.github.io/ai-classroom/#2) | 有效總分 320，試算從五人改六人，平均從 64 降至 53.3。下載活頁簿、會議紀錄及簡報。 |
| [程式實驗室](https://kystr.github.io/ai-classroom/#6) | 用全負數找反例，或試迴圈邊界、函式回傳。將教師測試附到紀錄再重審。 |
| [共備](https://kystr.github.io/ai-classroom/#7) | 把講義加入 120 分鐘課表。核對設計、審查、統整，找出模型的時數與零分錯誤。 |
| [教材](https://kystr.github.io/ai-classroom/#4) | 選取共備活動句，試做六款教材，分班儲存並匯出 PNG。 |

## 實作範圍
教師情境與課堂規則由柯議翔提供，AI 輔助設計、開發與測試。三張生成插畫搭配六頁教材原稿，已匯入 Canva。Notion 有表格、看板與月曆。第 14 欄以 Notion AI 基本模型產生補練驗收題，可檢查一筆迴圈課實測。學生基本資料以 CSV 交換。Zapier 草稿使用事件篩選、EventID 查找與新增。以虛構事件 DEMO-ARRAY-013 在停用草稿重播兩次，表內保留一筆。公開試用只做本地重播。Make 未連線。

examples.json 留下各角色輸入、輸出、模型與用量。公開站的草稿和排課採確定性規則，模型實測可另外檢閱。私有工作區以同一前端搭配本機 SQLite、OpenAI 與選用的 webhook。兩邊不共享學生紀錄。第三方授權見 NOTICES.txt。
