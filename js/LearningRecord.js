/**
 * 学習記録管理
 * 漢字ごとの学習データをlocalStorageに保存
 */
class LearningRecordManager {
    constructor() {
        this.storageKey = 'kanji_quest_records';
        this.records = this.load();
    }

    /** localStorageから読み込み */
    load() {
        try {
            const data = localStorage.getItem(this.storageKey);
            return data ? JSON.parse(data) : {};
        } catch {
            return {};
        }
    }

    /** localStorageに保存 */
    save() {
        localStorage.setItem(this.storageKey, JSON.stringify(this.records));
    }

    /**
     * 漢字の挑戦結果を記録
     * @param {number} grade - 学年
     * @param {string} kanji - 漢字
     * @param {boolean} correct - 正解か
     */
    recordAttempt(grade, kanji, correct) {
        const key = `${grade}_${kanji}`;
        if (!this.records[key]) {
            this.records[key] = { grade, kanji, attempts: 0, correct: 0, lastAttempt: null };
        }
        this.records[key].attempts++;
        if (correct) this.records[key].correct++;
        this.records[key].lastAttempt = Date.now();
        this.save();
    }

    /**
     * 特定漢字の記録を取得
     * @param {number} grade
     * @param {string} kanji
     * @returns {Object|null}
     */
    getRecord(grade, kanji) {
        return this.records[`${grade}_${kanji}`] || null;
    }

    /**
     * 学年全体の統計を取得
     * @param {number} grade
     * @returns {Object} { totalAttempts, totalCorrect, accuracy, kanjiCount }
     */
    getGradeStats(grade) {
        let totalAttempts = 0, totalCorrect = 0, kanjiCount = 0;
        for (const key in this.records) {
            if (this.records[key].grade === grade) {
                totalAttempts += this.records[key].attempts;
                totalCorrect += this.records[key].correct;
                kanjiCount++;
            }
        }
        return {
            totalAttempts,
            totalCorrect,
            accuracy: totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0,
            kanjiCount
        };
    }

    /**
     * 漢字のマスタリー状態を取得
     * @param {number} grade
     * @param {string} kanji
     * @returns {'mastered'|'learning'|'unseen'}
     */
    getMastery(grade, kanji) {
        const rec = this.getRecord(grade, kanji);
        if (!rec) return 'unseen';
        if (rec.attempts >= 3 && (rec.correct / rec.attempts) >= 0.8) return 'mastered';
        if (rec.attempts > 0) return 'learning';
        return 'unseen';
    }
}

// グローバルインスタンス
const learningRecord = new LearningRecordManager();
