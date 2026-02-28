/**
 * バトルシステム
 * バトルの進行を統括するメインコントローラー
 */
class BattleSystem {
    /**
     * @param {GameState} gameState
     * @param {CardSystem} cardSystem
     * @param {KanjiChallenge} kanjiChallenge
     * @param {EnemyAI} enemyAI
     */
    constructor(gameState, cardSystem, kanjiChallenge, enemyAI) {
        this.state = gameState;
        this.cards = cardSystem;
        this.challenge = kanjiChallenge;
        this.ai = enemyAI;
        this.pendingCard = null;
        this.onBattleEvent = null; // コールバック
    }

    /** イベントコールバック設定 */
    setEventCallback(cb) {
        this.onBattleEvent = cb;
    }

    /** イベント発火 */
    emit(type, data) {
        if (this.onBattleEvent) this.onBattleEvent(type, data);
    }

    /** バトル開始 */
    startBattle() {
        this.state.turn = 1;
        this.state.player.block = 0;
        this.state.isInBattle = true;
        this.state.isPlayerTurn = true;

        // デッキを再シャッフル
        this.state.drawPile = [...this.state.deck].map(c => ({
            ...c, instanceId: Math.random().toString(36).substr(2, 9)
        }));
        this.state.hand = [];
        this.state.discardPile = [];
        this.cards.shuffleDrawPile();

        // 敵をセットアップ
        this.ai.setupEnemy(this.state.currentFloor);

        // 初期手札ドロー
        const baseDrawCount = 5 + this.state.player.extraDraw;
        this.cards.drawCards(baseDrawCount);

        this.emit('battleStart', {
            floor: this.state.currentFloor,
            enemy: this.state.enemy
        });
    }

    /**
     * カードをプレイ（漢字チャレンジ開始）
     * @param {Object} card - プレイするカード
     */
    playCard(card) {
        if (!this.cards.canPlayCard(card)) return false;
        if (this.state.isChallengeActive) return false;

        this.pendingCard = card;

        // チャレンジタイプ確認
        if (card.challengeType === 'none') {
            // チャレンジなしのカード
            this.resolveCard(card, true);
            return true;
        }

        // 漢字チャレンジを開始
        const challenge = this.challenge.generateChallenge(card.challengeType);
        if (!challenge) {
            this.resolveCard(card, true);
            return true;
        }

        this.state.isChallengeActive = true;
        this.emit('challengeStart', { card, challenge });
        return true;
    }

    /**
     * チャレンジ回答処理
     * @param {string} answer
     */
    answerChallenge(answer) {
        const result = this.challenge.checkAnswer(answer);
        this.state.isChallengeActive = false;

        // 学習記録更新
        if (result.kanjiData) {
            learningRecord.recordAttempt(
                this.state.selectedGrade,
                result.kanjiData.kanji,
                result.correct
            );
        }

        this.emit('challengeResult', result);

        // 少し遅延してカード効果を適用
        setTimeout(() => {
            this.resolveCard(this.pendingCard, result.correct);
            this.pendingCard = null;
        }, 800);
    }

    /**
     * カード効果を解決
     * @param {Object} card
     * @param {boolean} challengeCorrect
     */
    resolveCard(card, challengeCorrect) {
        if (!this.state.useEnergy(card.cost)) return;

        this.state.stats.cardsPlayed++;
        const player = this.state.player;

        // パワーカード「学習の記憶」チェック
        if (challengeCorrect && player.powersActive.includes('learning_memory')) {
            player.permanentAttackBonus += player.powersActive.filter(p => p === 'learning_memory').length;
            this.emit('log', { text: `学習の記憶で攻撃力+${player.permanentAttackBonus}！`, type: 'correct' });
        }

        switch (card.type) {
            case 'attack':
                this._resolveAttack(card, challengeCorrect);
                break;
            case 'defense':
                this._resolveDefense(card, challengeCorrect);
                break;
            case 'skill':
                this._resolveSkill(card, challengeCorrect);
                break;
            case 'power':
                this._resolvePower(card, challengeCorrect);
                break;
        }

        // カードを手札から捨て札へ（パワー以外）
        if (card.type !== 'power') {
            this.cards.discardCard(card.instanceId);
        } else {
            // パワーカードは手札から消す（永続効果）
            const idx = this.state.hand.findIndex(c => c.instanceId === card.instanceId);
            if (idx >= 0) this.state.hand.splice(idx, 1);
        }

        this.emit('cardResolved', { card, challengeCorrect });

        // 敵撃破チェック
        if (this.state.isEnemyDefeated()) {
            this.emit('enemyDefeated', { floor: this.state.currentFloor });
        }
    }

    /** 攻撃カード解決 */
    _resolveAttack(card, correct) {
        const player = this.state.player;
        let baseDmg = card.baseDamage + player.permanentAttackBonus + player.allAttackBonus;
        let totalDmg = 0;

        // 倍率適用
        baseDmg = Math.round(baseDmg * player.attackMultiplier);

        if (card.hits) {
            // 多段攻撃
            const hitCount = card.hits + (correct ? (card.bonusHits || 0) : 0);
            for (let i = 0; i < hitCount; i++) {
                totalDmg += this.state.damageEnemy(baseDmg);
            }
            this.emit('log', { text: `${card.name}！${baseDmg}×${card.hits + (correct ? (card.bonusHits || 0) : 0)}=${totalDmg}ダメージ`, type: 'damage' });
        } else {
            // 単発
            let damage = baseDmg + (correct ? (card.bonusDamage || 0) : 0);
            totalDmg = this.state.damageEnemy(damage);
            this.emit('log', { text: `${card.name}！${damage}ダメージ`, type: 'damage' });
        }

        // ボーナス効果
        if (correct && card.bonusEffect === 'weak') {
            this.state.enemy.weak = true;
            this.emit('log', { text: '弱体付与！', type: 'correct' });
        }

        audioManager.playSE('attack');
        this.emit('attackAnimation', { damage: totalDmg });
    }

    /** 防御カード解決 */
    _resolveDefense(card, correct) {
        let block = card.baseBlock;
        if (correct) {
            if (card.bonusBlock >= card.baseBlock) {
                block = card.baseBlock * 2; // 倍化
            } else {
                block += card.bonusBlock;
            }
        }
        this.state.addBlock(block);
        audioManager.playSE('defend');
        this.emit('log', { text: `${card.name}！ブロック${block}`, type: 'block' });
    }

    /** スキルカード解決 */
    _resolveSkill(card, correct) {
        switch (card.id) {
            case 'wisdom_book': {
                const drawCount = card.drawCards + (correct ? card.bonusDraw : 0);
                this.cards.drawCards(drawCount);
                this.emit('log', { text: `知恵の書！${drawCount}枚ドロー`, type: 'correct' });
                audioManager.playSE('card_draw');
                break;
            }
            case 'review_power': {
                const energy = card.gainEnergy + (correct ? card.bonusEnergy : 0);
                this.state.player.energy += energy;
                this.emit('log', { text: `復習の力！エナジー+${energy}`, type: 'correct' });
                break;
            }
            case 'kanji_transform':
                this.cards.addRandomAttackCards(card.addRandomAttacks);
                this.emit('log', { text: `漢字変化！攻撃カード${card.addRandomAttacks}枚追加`, type: 'correct' });
                audioManager.playSE('card_draw');
                break;
            case 'concentration':
                this.state.player.attackMultiplier = card.attackMultiplier;
                this.state.player.attackMultiplierDuration = card.duration + (correct ? card.bonusDuration : 0);
                this.emit('log', { text: `集中力！攻撃力${Math.round((card.attackMultiplier - 1) * 100)}%UP`, type: 'correct' });
                break;
        }
    }

    /** パワーカード解決 */
    _resolvePower(card, correct) {
        // パワーカードの発動条件チェック
        if (card.id === 'bookworm') {
            if (!correct) {
                this.emit('log', { text: '読書家の心得：発動失敗…', type: 'wrong' });
                return;
            }
            this.state.player.extraDraw += card.extraDraw;
        } else if (card.id === 'kanji_master') {
            if (this.state.player.consecutiveCorrect < 3) {
                this.emit('log', { text: `漢字マスター：あと${3 - this.state.player.consecutiveCorrect}問連続正解が必要`, type: 'wrong' });
                // コストを返却
                this.state.player.energy += card.cost;
                this.state.hand.push(card);
                return;
            }
            this.state.player.allAttackBonus += card.allAttackBonus;
        }

        this.state.player.powersActive.push(card.id);
        this.emit('log', { text: `${card.name}発動！`, type: 'correct' });
    }

    /** ターン終了 → 敵の行動 */
    endPlayerTurn() {
        if (!this.state.isPlayerTurn) return;
        this.state.isPlayerTurn = false;

        // 手札を捨て札に
        this.cards.discardHand();

        this.emit('turnEnd', {});

        // 敵の行動
        setTimeout(() => {
            this.executeEnemyTurn();
        }, 500);
    }

    /** 敵ターン実行 */
    executeEnemyTurn() {
        const result = this.ai.executeAction();
        if (!result) return;

        switch (result.type) {
            case 'attack':
                result.details.forEach(d => {
                    if (d.blocked > 0) {
                        this.emit('log', { text: `${d.blocked}ブロック！`, type: 'block' });
                    }
                    if (d.actual > 0) {
                        this.emit('log', { text: `${this.state.enemy.name}の攻撃！${d.actual}ダメージ`, type: 'damage' });
                    }
                });
                audioManager.playSE('attack');
                this.emit('playerHit', result);
                break;
            case 'defend':
                this.emit('log', { text: `${this.state.enemy.name}が防御！ブロック+${result.details[0].block}`, type: 'block' });
                break;
            case 'buff':
                this.emit('log', { text: `${this.state.enemy.name}が強化！`, type: 'damage' });
                break;
            case 'debuff':
                this.emit('log', { text: `${this.state.enemy.name}のデバフ！`, type: 'damage' });
                break;
            case 'heal':
                this.emit('log', { text: `${this.state.enemy.name}がHP回復！`, type: 'heal' });
                audioManager.playSE('heal');
                break;
        }

        // プレイヤー死亡チェック
        if (this.state.isPlayerDefeated()) {
            setTimeout(() => {
                this.emit('playerDefeated', {});
            }, 600);
            return;
        }

        // 新ターン開始
        setTimeout(() => {
            this.state.startTurn();
            const drawCount = 5 + this.state.player.extraDraw;
            this.cards.drawCards(drawCount);
            this.emit('newTurn', { turn: this.state.turn });
            audioManager.playSE('card_draw');
        }, 800);
    }
}
