/**
 * ネットワーク学習 ドラッグ＆ドロップ問題データ
 * 
 * type: 'matching'   -> 1対1マッチング（用語 ↔ 説明）
 * type: 'categorize' -> グループ振り分け（項目を正しいグループへ分類）
 */
window.STUDY_DATA = [
  {
    id: "lap-modes",
    title: "LAP（軽量アクセスポイント）の動作モード",
    category: "無線LAN / WLC",
    type: "matching",
    description: "各モード名カードを、正しい概要の枠にドラッグ（またはタップ）して配置してください。",
    addedDate: "2026-12-12",
    pairs: [
      {
        id: "local",
        term: "Local",
        definition: "LAPのデフォルトのモード。\n電波を使って無線LANクライアントとデータを送受信する。\n無線通信に1つのチャネルを利用し、他のチャネルとの干渉を監視する。"
      },
      {
        id: "flexconnect",
        term: "FlexConnect (Hybrid REAP)",
        definition: "WAN経由でWLCと接続する時に使用するモード。\nWLCとの接続が切断された場合でも対応可能。"
      },
      {
        id: "monitor",
        term: "Monitor",
        definition: "不正なAPの検出、および侵入検知(IDS)用の専用センサーやRFIDタグ追跡用の専用センサーとして動作するモード。"
      },
      {
        id: "rogue-detector",
        term: "Rogue Detector",
        definition: "有線ネットワーク上に不正なAPやクライアントがいないか監視するモード。"
      },
      {
        id: "sniffer",
        term: "Sniffer",
        definition: "特定のチャネル上のすべてのパケットを収集して、指定したデバイスに送信するモード。"
      },
      {
        id: "bridge",
        term: "Bridge",
        definition: "APがブリッジとして動作するモード。\nメッシュネットワークでの距離が離れたAPの中継などに利用する。"
      },
      {
        id: "se-connect",
        term: "SE-Connect",
        definition: "スペクトラムアナライザ専用モード。\n（無線電波の干渉などの状況を調べるモード）"
      }
    ]
  },
  {
    id: "split-mac-roles",
    title: "アクセスポイントとコントローラの役割分担",
    category: "無線LAN / WLC",
    type: "categorize",
    description: "各機能を「アクセスポイント」と「コントローラ」の正しい枠に振り分けてください。",
    addedDate: "2026-12-12",
    groups: [
      { id: "ap", name: "アクセスポイント" },
      { id: "wlc", name: "コントローラ" }
    ],
    items: [
      { id: "beacon", text: "ビーコンの送信", groupId: "ap" },
      { id: "probe", text: "プローブの応答", groupId: "ap" },
      { id: "buffering", text: "フレームのバッファリングと転送", groupId: "ap" },
      { id: "encryption", text: "フレームの暗号化／復号化", groupId: "ap" },
      { id: "monitor-ap", text: "他のAPの存在監視", groupId: "ap" },
      { id: "noise", text: "各チャネルにおけるノイズや干渉の監視", groupId: "ap" },
      { id: "qos", text: "QoSポリシー", groupId: "wlc" },
      { id: "security", text: "セキュリティポリシー", groupId: "wlc" },
      { id: "auth", text: "認証", groupId: "wlc" },
      { id: "rf", text: "RF管理", groupId: "wlc" },
      { id: "mobility", text: "モビリティ管理", groupId: "wlc" },
      { id: "assoc", text: "アソシエーションと再アソシエーション", groupId: "wlc" },
      { id: "bridging", text: "フレーム変換とブリッジング", groupId: "wlc" }
    ]
  }
];
