/**
 * UI描画ヘルパー
 * DOM操作とアニメーションを担当
 */
class UIRenderer {
    constructor() {
        // DOM要素キャッシュ
        this.elements = {};
    }

    /** DOM要素をキャッシュ */
    cacheElements() {
        const ids = [
            'player-hp-bar', 'player-hp-text', 'player-block',
            'enemy-hp-bar', 'enemy-hp-text', 'enemy-name', 'enemy-intent',
            'energy-current', 'energy-max', 'energy-orb',
            'card-hand', 'deck-counter', 'discard-counter',
            'floor-indicator', 'turn-indicator',
            'battle-log', 'log-content',
            'challenge-modal', 'challenge-type-badge', 'challenge-title',
            'challenge-kanji', 'challenge-choices', 'challenge-result',
            'challenge-context', 'challenge-context-text',
            'result-icon', 'result-text', 'result-detail',
            'reward-cards',
            'stat-accuracy', 'stat-questions', 'stat-hp', 'stat-time', 'stat-score',
            'highscore-notice', 'results-title',
            'go-stat-accuracy', 'go-stat-score', 'gameover-floor',
            'kanji-record-grid', 'total-attempts', 'total-accuracy',
            'highscore-list',
            'player-sprite', 'enemy-sprite', 'player-statuses', 'enemy-statuses'
        ];
        ids.forEach(id => {
            this.elements[id] = document.getElementById(id);
        });
    }

    /** 要素取得ショートカット */
    el(id) { return this.elements[id]; }

    /**
     * 画面遷移
     * @param {string} screenId
     */
    showScreen(screenId) {
        document.querySelectorAll('.screen').forEach(s => {
            s.classList.remove('active', 'fade-in');
        });
        const target = document.getElementById(`screen-${screenId}`);
        if (target) {
            target.classList.add('active', 'fade-in');
        }
    }

    /**
     * HPバー更新
     * @param {'player'|'enemy'} who
     * @param {number} current
     * @param {number} max
     */
    updateHP(who, current, max) {
        const percent = Math.max(0, (current / max) * 100);
        const bar = this.el(`${who}-hp-bar`);
        const text = this.el(`${who}-hp-text`);
        if (bar) {
            bar.style.width = `${percent}%`;
            if (percent < 30) bar.classList.add('low');
            else bar.classList.remove('low');
        }
        if (text) text.textContent = `${current}/${max}`;
    }

    /**
     * ブロック表示更新
     * @param {number} amount
     */
    updateBlock(amount) {
        const el = this.el('player-block');
        if (!el) return;
        if (amount > 0) {
            el.style.display = 'flex';
            el.querySelector('.block-value').textContent = amount;
        } else {
            el.style.display = 'none';
        }
    }

    /**
     * エナジー更新
     * @param {number} current
     * @param {number} max
     */
    updateEnergy(current, max) {
        const c = this.el('energy-current');
        const m = this.el('energy-max');
        if (c) c.textContent = current;
        if (m) m.textContent = max;
    }

    /**
     * 手札カードを描画
     * @param {Array} hand - 手札
     * @param {Function} onCardClick - クリックコールバック
     * @param {number} energy - 現在エナジー
     */
    renderHand(hand, onCardClick, energy) {
        const container = this.el('card-hand');
        if (!container) return;
        container.innerHTML = '';

        hand.forEach(card => {
            const el = document.createElement('div');
            el.className = `card ${card.type}`;
            if (card.cost > energy) el.classList.add('disabled');
            el.innerHTML = `
        <div class="card-cost">${card.cost}</div>
        <div class="card-icon">${card.icon}</div>
        <div class="card-name">${card.name}</div>
        <div class="card-desc">${card.description}</div>
        ${card.level > 1 ? `<div class="card-level">Lv${card.level}</div>` : ''}
      `;
            el.addEventListener('click', () => {
                if (!el.classList.contains('disabled')) {
                    onCardClick(card);
                }
            });
            container.appendChild(el);
        });
    }

    /**
     * デッキ/捨て札カウンター更新
     * @param {number} deckCount
     * @param {number} discardCount
     */
    updateDeckInfo(deckCount, discardCount) {
        const deck = this.el('deck-counter');
        const discard = this.el('discard-counter');
        if (deck) deck.querySelector('.deck-count').textContent = deckCount;
        if (discard) discard.querySelector('.discard-count').textContent = discardCount;
    }

    /**
     * フロア・ターン表示更新
     * @param {number} floor
     * @param {number} turn
     */
    updateBattleInfo(floor, turn) {
        const f = this.el('floor-indicator');
        const t = this.el('turn-indicator');
        if (f) f.textContent = typeof floor === 'string' ? floor : `${floor}面`;
        if (t) t.textContent = `ターン ${turn}`;
    }

    /**
     * 敵インテント表示
     * @param {Object} intent - { icon, text, className }
     */
    updateIntent(intent) {
        const el = this.el('enemy-intent');
        if (!el) return;
        el.innerHTML = `
      <span class="intent-icon">${intent.icon}</span>
      <span class="intent-value">${intent.text}</span>
    `;
        el.className = `enemy-intent ${intent.className || ''}`;
    }

    /**
     * 敵名表示
     * @param {string} name
     */
    updateEnemyName(name) {
        const el = this.el('enemy-name');
        if (el) el.textContent = name;
    }

    /**
     * 漢字チャレンジモーダル表示
     * @param {Object} challenge
     * @param {Function} onAnswer
     */
    showChallenge(challenge, onAnswer) {
        const modal = this.el('challenge-modal');
        if (!modal) return;

        this.el('challenge-type-badge').textContent = challenge.typeLabel;
        this.el('challenge-title').textContent = challenge.title;
        this.el('challenge-kanji').textContent = challenge.kanji;

        // コンテキスト表示
        const ctxEl = this.el('challenge-context');
        if (challenge.context) {
            ctxEl.style.display = 'block';
            this.el('challenge-context-text').textContent = challenge.context;
        } else {
            ctxEl.style.display = 'none';
        }

        // 結果非表示
        this.el('challenge-result').style.display = 'none';

        // 選択肢
        const choicesEl = this.el('challenge-choices');
        choicesEl.innerHTML = '';
        choicesEl.className = `challenge-choices${challenge.threeChoices ? ' three-choices' : ''}`;

        challenge.choices.forEach(choice => {
            const btn = document.createElement('button');
            btn.className = 'choice-btn';
            btn.textContent = choice;
            btn.addEventListener('click', () => {
                if (btn.classList.contains('disabled')) return;
                // 全ボタン無効化
                choicesEl.querySelectorAll('.choice-btn').forEach(b => b.classList.add('disabled'));
                onAnswer(choice);
            });
            choicesEl.appendChild(btn);
        });

        modal.style.display = 'flex';
    }

    /**
     * チャレンジ結果表示
     * @param {boolean} correct
     * @param {string} correctAnswer
     */
    showChallengeResult(correct, correctAnswer) {
        const resultEl = this.el('challenge-result');
        const iconEl = this.el('result-icon');
        const textEl = this.el('result-text');
        const detailEl = this.el('result-detail');

        if (correct) {
            iconEl.textContent = '⭕';
            textEl.textContent = '正解！';
            textEl.className = 'result-text correct';
            detailEl.textContent = 'ボーナス効果を発動！';
            audioManager.playSE('correct');
        } else {
            iconEl.textContent = '❌';
            textEl.textContent = 'ざんねん…';
            textEl.className = 'result-text wrong';
            detailEl.textContent = `こたえ: ${correctAnswer}`;
            audioManager.playSE('wrong');
        }

        // 正解/不正解のボタン色
        const choicesEl = this.el('challenge-choices');
        choicesEl.querySelectorAll('.choice-btn').forEach(btn => {
            if (btn.textContent === correctAnswer) {
                btn.classList.add('correct');
            }
        });

        resultEl.style.display = 'block';

        // モーダルを閉じる
        setTimeout(() => {
            this.el('challenge-modal').style.display = 'none';
        }, 1200);
    }

    /** チャレンジモーダル非表示 */
    hideChallenge() {
        const modal = this.el('challenge-modal');
        if (modal) modal.style.display = 'none';
    }

    /**
     * バトルログ追加
     * @param {string} text
     * @param {string} type
     */
    addLog(text, type = '') {
        const content = this.el('log-content');
        if (!content) return;
        const entry = document.createElement('div');
        entry.className = `log-entry ${type}`;
        entry.textContent = text;
        content.appendChild(entry);
        const logEl = this.el('battle-log');
        if (logEl) logEl.scrollTop = logEl.scrollHeight;
    }

    /** バトルログクリア */
    clearLog() {
        const content = this.el('log-content');
        if (content) content.innerHTML = '';
    }

    /**
     * ダメージポップアップ
     * @param {string} targetId
     * @param {number|string} value
     * @param {string} type
     */
    showDamagePopup(targetId, value, type = 'damage-num') {
        const target = document.getElementById(targetId);
        if (!target) return;

        const popup = document.createElement('div');
        popup.className = `damage-popup ${type}`;
        popup.textContent = type === 'damage-num' ? `-${value}` :
            type === 'heal-num' ? `+${value}` :
                `🛡${value}`;
        popup.style.position = 'absolute';
        popup.style.left = '50%';
        popup.style.top = '20%';
        target.style.position = 'relative';
        target.appendChild(popup);

        setTimeout(() => popup.remove(), 1000);
    }

    /**
     * キャラクターのヒットアニメーション
     * @param {string} side - 'player'|'enemy'
     */
    hitAnimation(side) {
        const el = document.querySelector(`.${side}-side`);
        if (el) {
            el.classList.add('hit');
            setTimeout(() => el.classList.remove('hit'), 500);
        }
    }

    /**
     * 報酬カード表示
     * @param {Array} cards
     * @param {Function} onSelect
     */
    renderRewardCards(cards, onSelect) {
        const container = this.el('reward-cards');
        if (!container) return;
        container.innerHTML = '';

        cards.forEach(card => {
            const el = document.createElement('div');
            el.className = `reward-card ${card.type}`;
            el.innerHTML = `
        <div class="card-cost">${card.cost}</div>
        <div class="card-icon">${card.icon}</div>
        <div class="card-name">${card.name}</div>
        <div class="card-desc">${card.description}</div>
      `;
            el.addEventListener('click', () => onSelect(card));
            container.appendChild(el);
        });
    }

    /**
     * リザルト画面を設定
     * @param {Object} data
     */
    renderResults(data) {
        this.el('stat-accuracy').textContent = `${data.accuracy}%`;
        this.el('stat-questions').textContent = `${data.totalQuestions}問`;
        this.el('stat-hp').textContent = `${data.hp}/${data.maxHp}`;
        this.el('stat-time').textContent = data.time;
        this.el('stat-score').textContent = data.score.toLocaleString();

        const notice = this.el('highscore-notice');
        if (data.isHighscore) {
            notice.style.display = 'flex';
        } else {
            notice.style.display = 'none';
        }
    }

    /**
     * ゲームオーバー画面を設定
     * @param {Object} data
     */
    renderGameOver(data) {
        this.el('gameover-floor').textContent = `${data.floor}面でたおれた`;
        this.el('go-stat-accuracy').textContent = `${data.accuracy}%`;
        this.el('go-stat-score').textContent = data.score.toLocaleString();
    }

    /**
     * 学習記録グリッドを描画
     * @param {Array} kanjiList
     * @param {number} grade
     */
    renderRecordGrid(kanjiList, grade) {
        const grid = this.el('kanji-record-grid');
        if (!grid) return;
        grid.innerHTML = '';

        kanjiList.forEach(k => {
            const mastery = learningRecord.getMastery(grade, k.kanji);
            const rec = learningRecord.getRecord(grade, k.kanji);
            const rate = rec ? Math.round((rec.correct / rec.attempts) * 100) : 0;

            const cell = document.createElement('div');
            cell.className = `kanji-cell ${mastery}`;
            cell.innerHTML = `
        <span>${k.kanji}</span>
        ${rec ? `<span class="kanji-cell-rate">${rate}%</span>` : ''}
      `;
            grid.appendChild(cell);
        });
    }

    /**
     * ハイスコア一覧を描画
     * @param {Array} scores
     */
    renderHighscores(scores) {
        const list = this.el('highscore-list');
        if (!list) return;

        if (scores.length === 0) {
            list.innerHTML = '<p style="color:var(--text-muted);text-align:center;padding:40px;">まだ記録がありません</p>';
            return;
        }

        list.innerHTML = '';
        scores.forEach((entry, i) => {
            const el = document.createElement('div');
            el.className = 'hs-entry';
            const rankIcon = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}`;
            el.innerHTML = `
        <span class="hs-rank">${rankIcon}</span>
        <div class="hs-info">
          <div class="hs-grade">${entry.grade}年生 - ${entry.date}</div>
        </div>
        <span class="hs-score">${entry.score.toLocaleString()}</span>
      `;
            list.appendChild(el);
        });
    }

    /**
     * ステータス効果バッジ表示
     * @param {string} targetId
     * @param {Array} effects
     */
    updateStatusEffects(targetId, effects) {
        const el = document.getElementById(targetId);
        if (!el) return;
        el.innerHTML = '';
        effects.forEach(eff => {
            const badge = document.createElement('span');
            badge.className = `status-badge ${eff.type}`;
            badge.textContent = eff.label;
            el.appendChild(badge);
        });
    }
}
