# Yokohama Rush

**[▶ ブラウザでプレイ](https://keimei-yoritaka.github.io/GT_OpenAI/)**

横浜のみなとみらい・関内を走る3Dフリードライブです。初回はPCで約70 MB、モバイル版では約37 MBの走行データを読み込みます。進捗バーが消えたら、↑キーまたは画面の「加速」で出発できます。

![みなと大通りの走行画面](preview.png)

## ローカルでの起動と公開

GitHub Actions が `main` へのプッシュ時にビルドし、GitHub Pages に自動公開します。

`npm install` 後に `npm run dev` で起動。Chrome がある環境ではサーバーを起動した状態で `npm test` を実行すると、加速、地図移動、Uターン、リセット、交差点の3方向のテストを実行し、preview.png を更新する。配布用は `npm run build`。

矢印または WASD で運転。M で全体図を開き、クリックすると最寄りの道路に移動する。U で反転、R で選択した出発地点に戻る。C で視点切替、P で一時停止。

## 地図データ

[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright)
から作成した派生データベース [yokohama.json](public/yokohama.json) は [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) に従って利用できる。
対象は東経139.620〜139.650度、北緯35.437〜35.466度付近。再生成にはこの範囲の OSM XML と Python、Shapely 2 が必要。`python3 import_map.py 区画1.osm 区画2.osm ...` で変換する。通常のプレイに地図の再取得は不要。

一般道を中心に収録。道路幅や建物の高さに推定値を含む。高低差と通行規制は再現せず、トンネルや私道などを除外している。実際の運転案内には利用できない。

## 横浜の建築物・道路設備

国土交通省 [3D都市モデル（Project PLATEAU）横浜市（2024年度）](https://www.geospatial.jp/ckan/dataset/plateau-14100-yokohama-shi-2024) の建築物、道路、都市設備、植生を加工して作成。[PLATEAU サイトポリシー](https://www.mlit.go.jp/plateau/site-policy/) を参照。

西区・中区の建築物は LOD3 の配布セットを優先し、含まれない建物を LOD2 セットから GML ID で補完。抽出範囲の画像付き建物は 5,337 件。データ品質属性で LOD3 の作成を確認した 127 件を含む。画像のある面を使用し、建物ごとに最低点を走行面に合わせている。収録範囲外は OSM の簡易モデルで補完。

都市設備は LOD3 の信号、標識、照明、横断歩道などを 100 m 区画で読み込む。実際の道路形状をもとにした区画では独自の路面表示を抑制している。植生は収録位置と高さに合わせた街路樹と植栽モデルを使用。走行判定は OSM の平面道路を使用するため、道路幅・標高・交差点や設備の位置に一部ずれがある。信号は静的な景観であり、点灯制御は行わない。観覧車、橋の欄干、一部の案内板、未整備区間の街路樹や信号は独自モデル。

再生成は NumPy、Shapely 2、DracoPy、Pillow を使用。公式配布の 3D Tiles, MVT（v4）アーカイブを指定して
`python3 import_plateau.py 14100_yokohama-shi_city_2024_3dtiles_mvt_2_op.zip`
を実行する。public/yokohama.json の建物順を使うため、OSM の再生成後は必ず再実行する。元画像は WebP で保存する。変換後に `python3 pack_drive.py` を実行して、建物形状と縮小テクスチャを収録した public/plateau/drive.pack を再生成する。地図の出発地点ボタンで国際橋・馬車道などに移動可能。

## 航空写真・反射

[国土地理院の地理院タイル](https://maps.gsi.go.jp/development/ichiran.html)「電子国土基本図（オルソ画像）」を加工して地表・地図に使用。ズーム17の原画像を public/ortho に保存し、描画時に道路座標に重ねる。再取得には Python と curl で `python3 import_ortho.py` を実行する。建物と空中写真の撮影年度は必ずしも一致しない。

車体には走行位置から撮った周囲のビル・空のキューブマップを使用。水面は鏡像カメラの映像を波の法線で歪めている。描画負荷を抑えるため、移動中の車体の反射は一面ずつ更新する。水面の反射、影の更新頻度、描画解像度にも上限を設けている。

みなと大通りで道路設備、国際橋で水面の反射を確認できる。`VISTAS=1 npm test` で追加の6地点を確認する。

## 走行時の読み込みと計測

起動時にローカルサーバーから道路、航空写真、都市設備、建物を読み、画像と形状を展開して GPU に転送する。進捗表示が消えたら走行可能。地図からの移動もメモリ上のデータを使う。再読み込み時はブラウザで再び展開する。配布用データが既にあれば、地図の再取得や Python の実行は不要。

Chrome を使える環境で開発サーバーを起動後、`node bench.mjs` で待機中と加速時のフレーム時間、走行距離、PLATEAU へのリクエスト数を記録する。`DPR=2 node bench.mjs` で高密度画面を想定した計測もできる。数値は画面サイズ、GPU、同時に動作するアプリに依存する。

## Safari での走行確認

Safari では建物画像とミニマップ用の画像を小さくし、描画の解像度に上限を設ける。全ブラウザで走行中のフレーム時間が継続して長い場合は、描画解像度を段階的に下げる。再読み込みで初期設定に戻る。路肩に浅く接触したときは道路に沿った速度を保ち、正面から衝突したときは大きく減速する。

- 開発サーバーの起動後、Playwright の WebKit 環境で `RUNS=5 node endurance.mjs` を実行すると、キーと画面ボタンを使って12秒間の加速を5回検証する。
- macOS の `node safari-run.mjs` はローカルの専用テストページを Safari で開き、合成キー入力で加速を確認する。Safari のウィンドウを前面に保つ。別の画面へ切り替えるとテストは中断する。

## iPad とモバイル端末

[モバイル版](https://keimei-yoritaka.github.io/GT_OpenAI/?mobile=1) では建物を17個のファイルに分け、順番に読み込む。航空写真は縮小版を使用し、道路設備は同梱の JavaScript ライブラリで展開する。走行開始後は追加の地図ダウンロードを行わない。

起動できない場合はエラー画面の処理段階と詳細を確認し、再読み込みを試すか、[軽量版](https://keimei-yoritaka.github.io/GT_OpenAI/?lite=1) を選択する。軽量版は OSM の道路と簡易建物で走行でき、PLATEAU の建物・都市設備と航空写真を読み込まない。

建物の再生成時は `python3 pack_drive.py` のあとに `python3 pack_mobile.py` を実行し、public/mobile も更新する。WebKit のテストは `node ipad-test.mjs` で実行する。環境変数 URL で接続先を変更できる。LEGACY=1 はブラウザの圧縮・画像展開 API がないケース、FAIL=1 は通信エラーからの軽量版起動を検証する。
