/**
 * 敵AI
 * 敵の行動パターンを管理する
 */
class EnemyAI {
    /**
     * @param {GameState} gameState
     */
    constructor(gameState) {
        this.state = gameState;
    }

    /**
     * 敵データをロード
     * @param {Object} enemyData - enemies.json のデータ
     */
    loadEnemyData(enemyData) {
        this.enemyMaster = enemyData.enemies;
        this.eliteMaster = enemyData.elite || {};
        this.gradeMultiplier = enemyData.gradeMultiplier;
    }

    /**
     * フロアに応じた敵を設定
     * @param {number} floor - フロア番号(1-3)
     */
    setupEnemy(floor) {
        const floorKey = `floor${floor}`;
        const candidates = this.enemyMaster[floorKey];
        if (!candidates || candidates.length === 0) return;

        const template = candidates[Math.floor(Math.random() * candidates.length)];
        const mult = this.gradeMultiplier[String(this.state.selectedGrade)] || 1;

        // 学年に応じてステータス調整
        const hpMult = 0.7 + (mult * 0.3);
        const hp = Math.round(template.maxHp * hpMult);

        this.state.enemy = {
            ...template,
            hp: hp,
            maxHp: hp,
            block: 0,
            strength: 0,
            poison: 0,
            weak: false,
            nextAction: null
        };

        this.decideNextAction();
    }

    /**
     * エリート敵を設定
     * @param {number} act - Act番号(0-2)
     */
    setupElite(act) {
        const actKey = `act${act + 1}`;
        const candidates = this.eliteMaster[actKey] || this.eliteMaster.act1 || [];
        if (candidates.length === 0) return;

        const template = candidates[Math.floor(Math.random() * candidates.length)];
        const mult = this.gradeMultiplier[String(this.state.selectedGrade)] || 1;
        const hpMult = 0.7 + (mult * 0.3);
        const hp = Math.round(template.maxHp * hpMult);

        this.state.enemy = {
            ...template,
            hp: hp,
            maxHp: hp,
            block: 0,
            strength: 0,
            poison: 0,
            weak: false,
            nextAction: null
        };

        this.decideNextAction();
    }

    /** 次の行動を決定（重み付きランダム） */
    decideNextAction() {
        if (!this.state.enemy) return;

        const patterns = this.state.enemy.patterns;
        const totalWeight = patterns.reduce((sum, p) => sum + p.weight, 0);
        let roll = Math.random() * totalWeight;

        for (const pattern of patterns) {
            roll -= pattern.weight;
            if (roll <= 0) {
                this.state.enemy.nextAction = { ...pattern };
                return;
            }
        }

        this.state.enemy.nextAction = { ...patterns[0] };
    }

    /**
     * 敵の行動を実行
     * @returns {Object} 行動結果
     */
    executeAction() {
        const enemy = this.state.enemy;
        if (!enemy || !enemy.nextAction) return null;

        const action = enemy.nextAction;
        const result = { type: action.type, details: [] };

        switch (action.type) {
            case 'attack': {
                const dmg = action.damage + (enemy.strength || 0);
                const hits = action.hits || 1;
                for (let i = 0; i < hits; i++) {
                    const finalDmg = enemy.weak ? Math.round(dmg * 0.75) : dmg;
                    const r = this.state.damagePlayer(finalDmg);
                    result.details.push({ damage: finalDmg, blocked: r.blocked, actual: r.damage });
                }
                break;
            }
            case 'defend':
                enemy.block += action.block;
                result.details.push({ block: action.block });
                break;
            case 'buff':
                if (action.effect === 'strength') {
                    enemy.strength += action.value;
                    result.details.push({ buff: 'strength', value: action.value });
                }
                break;
            case 'debuff':
                if (action.effect === 'poison') {
                    // 毒はHP減少として直接適用
                    result.details.push({ debuff: 'poison', value: action.value });
                } else if (action.effect === 'discard') {
                    result.details.push({ debuff: 'discard', value: action.value });
                }
                break;
            case 'heal': {
                const heal = Math.min(action.value, enemy.maxHp - enemy.hp);
                enemy.hp += heal;
                result.details.push({ heal });
                break;
            }
        }

        // 弱体解除
        if (enemy.weak) enemy.weak = false;

        this.decideNextAction();
        return result;
    }

    /**
     * インテント表示情報を取得
     * @returns {Object} { icon, text, value }
     */
    getIntentDisplay() {
        const enemy = this.state.enemy;
        if (!enemy || !enemy.nextAction) return { icon: '❓', text: '？', value: '' };

        const action = enemy.nextAction;
        switch (action.type) {
            case 'attack': {
                const dmg = action.damage + (enemy.strength || 0);
                const finalDmg = enemy.weak ? Math.round(dmg * 0.75) : dmg;
                const hits = action.hits || 1;
                return {
                    icon: '⚔️',
                    text: hits > 1 ? `${finalDmg}×${hits}` : String(finalDmg),
                    value: finalDmg * hits,
                    className: ''
                };
            }
            case 'defend':
                return { icon: '🛡️', text: String(action.block), value: action.block, className: 'intent-defend' };
            case 'buff':
                return { icon: '⬆️', text: 'バフ', value: '', className: 'intent-buff' };
            case 'debuff':
                return { icon: '💀', text: 'デバフ', value: '', className: 'intent-debuff' };
            case 'heal':
                return { icon: '💚', text: '回復', value: '', className: 'intent-heal' };
            default:
                return { icon: '❓', text: '？', value: '' };
        }
    }
}
