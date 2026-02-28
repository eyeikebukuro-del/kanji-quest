/**
 * ワールドマップ管理
 * スレスパ風の分岐ノードベースマップを生成・管理する
 * iPhone縦型画面に最適化（スクロール不要）
 */
class WorldMap {
    constructor() {
        /** Act定義 */
        this.acts = [
            { id: 1, name: '漢字の森', bg: 'forest', color: '#2d5016' },
            { id: 2, name: '墨汁の洞窟', bg: 'cave', color: '#3a1a5e' },
            { id: 3, name: '古代図書館', bg: 'library', color: '#5e3a1a' }
        ];

        /** マップデータ（行の配列、各行は複数ノード） */
        this.mapData = [];

        /** 現在位置 */
        this.currentAct = 0;
        this.currentRow = -1;   // -1 = スタート前
        this.chosenPath = [];   // 選択したノードの履歴 [{row, col}]
    }

    /**
     * 全Actのマップを生成
     * 6行構成（iPhone画面に収まる）:
     *   行0: 通常戦闘 (1~2ノード分岐開始)
     *   行1: 戦闘/イベント (2~3ノード)
     *   行2: エリート/イベント (1~2ノード、一部合流)
     *   行3: 休憩 (1~2ノード)
     *   行4: 戦闘/イベント (1~2ノード)
     *   行5: ボス (1ノード、全合流)
     */
    generateMap() {
        this.mapData = [];
        for (let act = 0; act < 3; act++) {
            const rows = [];

            // 行0: スタート（2ノード分岐）
            rows.push(this._makeRow([
                { type: 'battle' },
                { type: 'battle' }
            ]));

            // 行1: 2~3ノード（戦闘/イベント混在）
            const row1Types = this._shuffle(['battle', 'event', 'battle']).slice(0, 2 + (Math.random() > 0.5 ? 1 : 0));
            rows.push(this._makeRow(row1Types.map(t => ({ type: t }))));

            // 行2: エリート or イベント（1~2ノード）
            const row2 = Math.random() > 0.4
                ? [{ type: 'elite' }, { type: 'event' }]
                : [{ type: this._pick(['elite', 'event']) }];
            rows.push(this._makeRow(row2));

            // 行3: 休憩（1~2ノード）
            const row3 = Math.random() > 0.5
                ? [{ type: 'rest' }, { type: 'rest' }]
                : [{ type: 'rest' }];
            rows.push(this._makeRow(row3));

            // 行4: 戦闘/イベント（2ノード）
            rows.push(this._makeRow([
                { type: this._pick(['battle', 'event']) },
                { type: this._pick(['battle', 'battle']) }
            ]));

            // 行5: ボス（1ノード、全合流）
            rows.push(this._makeRow([{ type: 'boss' }]));

            // 接続関係を生成
            this._buildConnections(rows);

            this.mapData.push(rows);
        }
    }

    /** 行を作成 */
    _makeRow(nodeConfigs) {
        return nodeConfigs.map((cfg, col) => ({
            type: cfg.type,
            col: col,
            cleared: false,
            accessible: false,
            connections: [] // 次の行のどのcol へ接続するか
        }));
    }

    /** 接続関係を構築 */
    _buildConnections(rows) {
        for (let r = 0; r < rows.length - 1; r++) {
            const current = rows[r];
            const next = rows[r + 1];

            current.forEach((node, ci) => {
                // 各ノードは次行の少なくとも1つに接続
                if (next.length === 1) {
                    // 次行がボス等1つなら全て合流
                    node.connections.push(0);
                } else if (current.length === 1) {
                    // 現在行が1つなら全分岐
                    for (let j = 0; j < next.length; j++) {
                        node.connections.push(j);
                    }
                } else {
                    // 基本: 同位置 + ランダムに隣接
                    const mainTarget = Math.min(ci, next.length - 1);
                    node.connections.push(mainTarget);
                    // 隣接ノードにもランダム接続
                    if (mainTarget + 1 < next.length && Math.random() > 0.4) {
                        node.connections.push(mainTarget + 1);
                    }
                    if (mainTarget - 1 >= 0 && Math.random() > 0.6) {
                        node.connections.push(mainTarget - 1);
                    }
                    // 重複除去
                    node.connections = [...new Set(node.connections)];
                }
            });

            // 次行の全ノードに少なくとも1つの接続があるか確認
            next.forEach((nn, ni) => {
                const hasIncoming = current.some(n => n.connections.includes(ni));
                if (!hasIncoming) {
                    // 最も近い現在行ノードから接続
                    const closest = current.reduce((best, n, idx) =>
                        Math.abs(idx - ni) < Math.abs(best - ni) ? idx : best, 0);
                    current[closest].connections.push(ni);
                }
            });
        }

        // 最初の行を全てアクセス可能に
        rows[0].forEach(n => { n.accessible = true; });
    }

    /** ユーティリティ */
    _pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
    _shuffle(arr) {
        const a = [...arr];
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    /** ノードタイプのアイコンを返す */
    getNodeIcon(type) {
        const icons = { battle: '⚔️', elite: '💀', event: '❓', rest: '🏕️', boss: '👹' };
        return icons[type] || '❓';
    }

    /** ノードタイプのラベルを返す */
    getNodeLabel(type) {
        const labels = { battle: '戦闘', elite: 'エリート', event: 'イベント', rest: '休憩', boss: 'ボス' };
        return labels[type] || '？';
    }

    /** 現在Actの行配列を返す */
    getCurrentActRows() {
        return this.mapData[this.currentAct] || [];
    }

    /** 現在Actの情報 */
    getCurrentActInfo() {
        return this.acts[this.currentAct];
    }

    /**
     * ノードにアクセス可能かチェック
     * @param {number} row
     * @param {number} col
     */
    canAccessNode(row, col) {
        const rows = this.getCurrentActRows();
        if (!rows[row] || !rows[row][col]) return false;

        // 最初の行はアクセス可能
        if (row === 0 && this.currentRow === -1) return true;

        // 前の行で選んだノードからの接続先かチェック
        if (row !== this.currentRow + 1) return false;

        const prevRow = this.currentRow;
        const lastChoice = this.chosenPath[this.chosenPath.length - 1];
        if (!lastChoice || lastChoice.row !== prevRow) return false;

        const prevNode = rows[prevRow][lastChoice.col];
        return prevNode && prevNode.connections.includes(col);
    }

    /** ノードを選択してクリア */
    selectNode(row, col) {
        const rows = this.getCurrentActRows();
        if (!rows[row] || !rows[row][col]) return;

        rows[row][col].cleared = true;
        this.currentRow = row;
        this.chosenPath.push({ row, col });

        // 次行の接続先をアクセス可能に
        if (rows[row + 1]) {
            rows[row][col].connections.forEach(nextCol => {
                if (rows[row + 1][nextCol]) {
                    rows[row + 1][nextCol].accessible = true;
                }
            });
        }
    }

    /** 次のActが存在するか */
    hasNextAct() { return this.currentAct < 2; }

    /** 次のActへ進む */
    advanceToNextAct() {
        if (this.hasNextAct()) {
            this.currentAct++;
            this.currentRow = -1;
            this.chosenPath = [];
            return true;
        }
        return false;
    }

    /** ボスノードか判定 */
    isBossNode(row, col) {
        const rows = this.getCurrentActRows();
        return rows[row]?.[col]?.type === 'boss';
    }

    /** フロア番号をActから算出 */
    getFloorForAct(act) { return act + 1; }

    /** リセット */
    reset() {
        this.currentAct = 0;
        this.currentRow = -1;
        this.chosenPath = [];
        this.generateMap();
    }
}
