/**
 * レリックシステム
 * レリックの所持・効果適用を管理する
 */
class RelicSystem {
    constructor(gameState) {
        this.state = gameState;
        this.relicMaster = [];
        this.ownedRelics = []; // 所持中レリック
    }

    /** レリックマスターデータをロード */
    loadRelicData(data) {
        this.relicMaster = data.relics || [];
    }

    /** リセット */
    reset() {
        this.ownedRelics = [];
    }

    /**
     * ランダムなレリックを1つ取得（未所持のものから）
     * @returns {Object|null} 取得したレリック
     */
    getRandomRelic() {
        const ownedIds = this.ownedRelics.map(r => r.id);
        const available = this.relicMaster.filter(r => !ownedIds.includes(r.id));
        if (available.length === 0) return null;
        return available[Math.floor(Math.random() * available.length)];
    }

    /**
     * レリックを所持品に追加し、即時効果を適用
     * @param {Object} relic
     */
    addRelic(relic) {
        this.ownedRelics.push(relic);
        this._applyImmediate(relic);
    }

    /** 即時効果の適用 */
    _applyImmediate(relic) {
        const eff = relic.effect;
        switch (eff.type) {
            case 'maxHpUp':
                this.state.player.maxHp += eff.value;
                this.state.player.hp += eff.value;
                break;
            case 'extraDraw':
                this.state.player.extraDraw += eff.value;
                break;
            case 'attackBonus':
                this.state.player.permanentAttackBonus += eff.value;
                break;
            case 'maxEnergyUp':
                this.state.player.maxEnergy += eff.value;
                this.state.player.energy += eff.value;
                break;
        }
    }

    /**
     * ターン開始時の効果を適用
     * startBlock等
     */
    applyTurnStartEffects() {
        for (const relic of this.ownedRelics) {
            if (relic.effect.type === 'startBlock') {
                this.state.player.block += relic.effect.value;
            }
        }
    }

    /**
     * 漢字正解時の効果を適用
     * @returns {Object|null} 効果情報
     */
    applyCorrectEffects() {
        const results = [];
        for (const relic of this.ownedRelics) {
            if (relic.effect.type === 'healOnCorrect') {
                const heal = Math.min(relic.effect.value, this.state.player.maxHp - this.state.player.hp);
                if (heal > 0) {
                    this.state.player.hp += heal;
                    results.push({ relic: relic.name, text: `HP+${heal}` });
                }
            }
        }
        return results;
    }

    /**
     * 不正解時の効果を適用
     * @returns {Object|null}
     */
    applyWrongEffects() {
        const results = [];
        for (const relic of this.ownedRelics) {
            if (relic.effect.type === 'healOnWrong') {
                const heal = Math.min(relic.effect.value, this.state.player.maxHp - this.state.player.hp);
                if (heal > 0) {
                    this.state.player.hp += heal;
                    results.push({ relic: relic.name, text: `HP+${heal}` });
                }
            }
        }
        return results;
    }

    /**
     * ダメージ倍率を取得（正答率ベースレリック）
     * @returns {number}
     */
    getDamageMultiplier() {
        let mult = 1;
        for (const relic of this.ownedRelics) {
            if (relic.effect.type === 'accuracyDamageBonus') {
                const accuracy = this.state.getAccuracy();
                if (accuracy >= relic.effect.threshold) {
                    mult *= relic.effect.multiplier;
                }
            }
        }
        return mult;
    }

    /** 所持レリック一覧を返す */
    getOwnedRelics() {
        return this.ownedRelics;
    }
}
