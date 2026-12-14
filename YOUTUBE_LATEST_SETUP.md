# CREATOR の最新動画6本

[表示場所](https://xencsj.github.io/portfolio/creator.html#latest-videos) はスマートフォンでは2列×3段、幅801px以上では3列×2段です。

## 自動更新

GitHub Actions の「Refresh latest YouTube videos」が毎時17分・47分に実行される設定です。YouTube側の配信、ジョブの待ち時間、Pagesの公開・キャッシュによって、反映が遅れることがあります。

XEN CSJ の [通常動画](https://www.youtube.com/feeds/videos.xml?playlist_id=UULFYuIs5YtItcCox9GrriivLA) と [メンバー限定動画](https://www.youtube.com/feeds/videos.xml?playlist_id=UUMFYuIs5YtItcCox9GrriivLA) の公開フィードを読み取ります。YouTubeの認証情報は不要です。メンバー限定の動画はサムネイルとタイトルを表示し、YouTubeの視聴ページへ直接リンクします。

チャンネルIDとプレイリストIDを照合し、Shorts・ライブの専用URLと未来の公開日時を除外します。IDが重複する場合は一般公開分を優先します。更新日時ではなく公開日時の新しい順で6本を選び、内容が変化したときだけ youtube-latest.json を更新します。片方でも取得不能、空、形式不正、または合計6本に満たない場合は公開済みの一覧を維持します。

## 確認方法

- 手動で確認する場合は Actions で「Refresh latest YouTube videos」を開き、main を選んで実行します。公開する場合だけ Publish をオンにします。
- 取得に失敗した場合はジョブのログ、両フィードの応答と [チャンネルの動画一覧](https://www.youtube.com/@xen_csj/videos) を照合します。フィードの仕様変更や停止時は取得処理の見直しが必要です。
- ローカルの検証は `python -m unittest -v test_youtube_latest.py` と `node --check xen-latest-videos.js` を実行します。実際に取得する場合は Python 3.12 で `python update_youtube_latest.py` を実行します。
