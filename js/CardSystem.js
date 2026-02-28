/**
 * カードシステム
 * デッキ構築・カード管理・手札操作を担当
 */
class CardSystem {
    /**
     * @param {GameState} gameState - ゲーム状態
     */
    constructor(gameState) {
        this.state = gameState;
        this.allCards = [];
    }

    /**
     * カードマスターデータをロード
     * @param {Object} cardData - cards.json のデータ
     */
    loadCardData(cardData) {
        this.allCards = cardData.cards;
        this.starterDeckIds = cardData.starterDeck;
    }

    /** スターターデッキを初期化 */
    initStarterDeck() {
        this.state.deck = this.starterDeckIds.map(id => this.createCardInstance(id));
        this.state.drawPile = [...this.state.deck];
        this.shuffleDrawPile();
        this.state.hand = [];
        this.state.discardPile = [];
    }

    /**
     * カードIDからカードインスタンス生成
     * @param {string} id - カードID
     * @returns {Object} カードインスタンス
     */
    createCardInstance(id) {
        const master = this.allCards.find(c => c.id === id);
        if (!master) return null;
        return { ...master, instanceId: Math.random().toString(36).substr(2, 9) };
    }

    /** 山札シャッフル */
    shuffleDrawPile() {
        const pile = this.state.drawPile;
        for (let i = pile.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [pile[i], pile[j]] = [pile[j], pile[i]];
        }
    }

    /**
     * カードをドロー
     * @param {number} count - ドロー枚数
     * @returns {Array} ドローしたカード
     */
    drawCards(count) {
        const drawn = [];
        for (let i = 0; i < count; i++) {
            if (this.state.drawPile.length === 0) {
                // 山札補充
                this.state.drawPile = [...this.state.discardPile];
                this.state.discardPile = [];
                this.shuffleDrawPile();
                if (this.state.drawPile.length === 0) break;
            }
            const card = this.state.drawPile.pop();
            this.state.hand.push(card);
            drawn.push(card);
        }
        return drawn;
    }

    /**
     * カードを手札から捨て札へ
     * @param {string} instanceId
     */
    discardCard(instanceId) {
        const idx = this.state.hand.findIndex(c => c.instanceId === instanceId);
        if (idx >= 0) {
            const card = this.state.hand.splice(idx, 1)[0];
            this.state.discardPile.push(card);
        }
    }

    /** 手札をすべて捨て札に */
    discardHand() {
        this.state.discardPile.push(...this.state.hand);
        this.state.hand = [];
    }

    /**
     * 報酬カード候補3枚を生成
     * @returns {Array} カード3枚
     */
    generateRewardCards() {
        const pool = this.allCards.filter(c => c.id !== 'slash' && c.id !== 'kanji_shield');
        const rewards = [];
        const used = new Set();
        while (rewards.length < 3 && rewards.length < pool.length) {
            const idx = Math.floor(Math.random() * pool.length);
            if (!used.has(idx)) {
                used.add(idx);
                rewards.push(this.createCardInstance(pool[idx].id));
            }
        }
        return rewards;
    }

    /**
     * カードをデッキに追加
     * @param {Object} card
     */
    addCardToDeck(card) {
        this.state.deck.push(card);
        this.state.discardPile.push({ ...card, instanceId: Math.random().toString(36).substr(2, 9) });
    }

    /**
     * ランダムなカードを1枚デッキに追加
     */
    addRandomCardToDeck() {
        const pool = this.allCards.filter(c => c.id !== 'slash' && c.id !== 'kanji_shield');
        if (pool.length === 0) return;
        const card = pool[Math.floor(Math.random() * pool.length)];
        const instance = this.createCardInstance(card.id);
        if (instance) this.addCardToDeck(instance);
    }

    /**
     * ランダム攻撃カードを手札に追加
     * @param {number} count
     */
    addRandomAttackCards(count) {
        const attacks = this.allCards.filter(c => c.type === 'attack');
        for (let i = 0; i < count; i++) {
            const card = attacks[Math.floor(Math.random() * attacks.length)];
            const instance = { ...card, instanceId: Math.random().toString(36).substr(2, 9) };
            this.state.hand.push(instance);
        }
    }

    /**
     * カードが使用可能か
     * @param {Object} card
     * @returns {boolean}
     */
    canPlayCard(card) {
        return this.state.player.energy >= card.cost && this.state.isPlayerTurn;
    }
}
