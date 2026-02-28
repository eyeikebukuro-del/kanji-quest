/**
 * スコアシステム
 * スコア計算・ハイスコア管理
 */
class ScoreSystem {
    constructor() {
        this.storageKey = 'kanji_quest_highscores';
        this.highscores = this.load();
    }

    /** localStorageから読み込み */
    load() {
        try {
            const data = localStorage.getItem(this.storageKey);
            return data ? JSON.parse(data) : [];
        } catch {
            return [];
        }
    }

    /** 保存 */
    save() {
        localStorage.setItem(this.storageKey, JSON.stringify(this.highscores));
    }

    /**
     * スコア計算
     * @param {GameState} gameState
     * @returns {Object} スコア内訳
     */
    calculateScore(gameState) {
        const stats = gameState.stats;
        const grade = gameState.selectedGrade;

        // 基本スコア
        const accuracyScore = Math.round(stats.correctAnswers * 100);
        const floorScore = stats.floorsCleared * 1000;
        const bossBonus = stats.floorsCleared >= 3 ? 3000 : 0;

        // HPボーナス
        const hpPercent = gameState.player.hp / gameState.player.maxHp;
        const hpBonus = Math.round(hpPercent * 500);

        // タイムボーナス（5分以内でボーナス）
        const elapsed = gameState.getElapsedTime();
        const timeBonus = elapsed < 300 ? Math.round((300 - elapsed) * 2) : 0;

        // 学年倍率
        const gradeMultipliers = { 1: 1, 2: 1.2, 3: 1.4, 4: 1.6, 5: 1.8, 6: 2.0 };
        const multiplier = gradeMultipliers[grade] || 1;

        const rawTotal = accuracyScore + floorScore + bossBonus + hpBonus + timeBonus;
        const total = Math.round(rawTotal * multiplier);

        return {
            accuracyScore,
            floorScore,
            bossBonus,
            hpBonus,
            timeBonus,
            multiplier,
            total
        };
    }

    /**
     * ハイスコア登録
     * @param {number} score
     * @param {number} grade
     * @param {number} accuracy
     * @returns {boolean} ハイスコア更新したか
     */
    registerScore(score, grade, accuracy) {
        const entry = {
            score,
            grade,
            accuracy,
            date: new Date().toLocaleDateString('ja-JP')
        };

        this.highscores.push(entry);
        this.highscores.sort((a, b) => b.score - a.score);
        this.highscores = this.highscores.slice(0, 10); // 上位10件

        const isHighscore = this.highscores.some(e => e === entry);
        this.save();
        return isHighscore;
    }

    /** ハイスコア一覧取得 */
    getHighscores() {
        return this.highscores;
    }
}

// グローバルインスタンス
const scoreSystem = new ScoreSystem();
