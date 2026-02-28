/**
 * ゲーム状態管理
 * 全体のゲームステートを一元管理するクラス
 */
class GameState {
    constructor() {
        this.reset();
    }

    /** 状態を初期化 */
    reset() {
        this.currentScreen = 'home';
        this.selectedGrade = 1;
        this.currentFloor = 1;
        this.maxFloors = 3;
        this.turn = 1;

        // マップ関連
        this.currentAct = 0;
        this.currentNode = -1;
        this.isOnMap = false;

        // レリック
        this.relics = [];

        // プレイヤーステータス
        this.player = {
            maxHp: 50,
            hp: 50,
            block: 0,
            energy: 3,
            maxEnergy: 3,
            strength: 0,
            attackMultiplier: 1,
            attackMultiplierDuration: 0,
            extraDraw: 0,
            permanentAttackBonus: 0,
            allAttackBonus: 0,
            consecutiveCorrect: 0,
            powersActive: []
        };

        // 敵ステータス（バトル開始時に設定）
        this.enemy = null;

        // デッキ
        this.deck = [];
        this.hand = [];
        this.drawPile = [];
        this.discardPile = [];

        // スコア・統計
        this.stats = {
            totalQuestions: 0,
            correctAnswers: 0,
            totalDamageDealt: 0,
            floorsCleared: 0,
            startTime: null,
            cardsPlayed: 0
        };

        // 漢字データ（ロード後に設定）
        this.kanjiPool = [];

        // カードマスターデータ
        this.cardMaster = null;

        // 敵マスターデータ
        this.enemyMaster = null;

        // ゲーム中フラグ
        this.isInBattle = false;
        this.isPlayerTurn = true;
        this.isChallengeActive = false;
        this.isGameOver = false;
    }

    /** 冒険開始 */
    startAdventure(grade) {
        this.reset();
        this.selectedGrade = grade;
        this.currentFloor = 1;
        this.currentAct = 0;
        this.currentNode = -1;
        this.isOnMap = true;
        this.stats.startTime = Date.now();
    }

    /** プレイヤーにダメージ */
    damagePlayer(amount) {
        let remaining = amount;
        if (this.player.block > 0) {
            if (this.player.block >= remaining) {
                this.player.block -= remaining;
                return { blocked: remaining, damage: 0 };
            } else {
                remaining -= this.player.block;
                const blocked = this.player.block;
                this.player.block = 0;
                this.player.hp = Math.max(0, this.player.hp - remaining);
                return { blocked, damage: remaining };
            }
        }
        this.player.hp = Math.max(0, this.player.hp - remaining);
        return { blocked: 0, damage: remaining };
    }

    /** 敵にダメージ */
    damageEnemy(amount) {
        if (!this.enemy) return 0;
        this.enemy.hp = Math.max(0, this.enemy.hp - amount);
        this.stats.totalDamageDealt += amount;
        return amount;
    }

    /** ブロック付与 */
    addBlock(amount) {
        this.player.block += amount;
    }

    /** エナジー消費 */
    useEnergy(cost) {
        if (this.player.energy >= cost) {
            this.player.energy -= cost;
            return true;
        }
        return false;
    }

    /** ターン開始処理 */
    startTurn() {
        this.turn++;
        this.player.block = 0;
        this.player.energy = this.player.maxEnergy;
        this.isPlayerTurn = true;

        // 攻撃倍率の持続ターン管理
        if (this.player.attackMultiplierDuration > 0) {
            this.player.attackMultiplierDuration--;
            if (this.player.attackMultiplierDuration <= 0) {
                this.player.attackMultiplier = 1;
            }
        }
    }

    /** 敵が倒れたか */
    isEnemyDefeated() {
        return this.enemy && this.enemy.hp <= 0;
    }

    /** プレイヤーが倒れたか */
    isPlayerDefeated() {
        return this.player.hp <= 0;
    }

    /** 正答率 */
    getAccuracy() {
        if (this.stats.totalQuestions === 0) return 0;
        return Math.round((this.stats.correctAnswers / this.stats.totalQuestions) * 100);
    }

    /** 経過時間（秒） */
    getElapsedTime() {
        if (!this.stats.startTime) return 0;
        return Math.floor((Date.now() - this.stats.startTime) / 1000);
    }

    /** 経過時間フォーマット */
    getFormattedTime() {
        const s = this.getElapsedTime();
        const m = Math.floor(s / 60);
        const sec = s % 60;
        return `${m}:${String(sec).padStart(2, '0')}`;
    }
}
