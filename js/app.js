/**
 * 漢字クエスト - メインアプリケーション
 * 全モジュールの初期化と画面遷移・イベント処理を統括
 */
(async function () {
    // ======= インスタンス生成 =======
    const gameState = new GameState();
    const cardSystem = new CardSystem(gameState);
    const kanjiChallenge = new KanjiChallenge(gameState);
    const enemyAI = new EnemyAI(gameState);
    const battleSystem = new BattleSystem(gameState, cardSystem, kanjiChallenge, enemyAI);
    const ui = new UIRenderer();
    const worldMap = new WorldMap();
    const relicSystem = new RelicSystem(gameState);

    // データキャッシュ
    const kanjiDataCache = {};
    let eventsData = null;

    // ======= データロード =======
    async function loadJSON(path) {
        const res = await fetch(path);
        return res.json();
    }

    async function init() {
        const [cardData, enemyData, relicData, evtData] = await Promise.all([
            loadJSON('data/cards.json'),
            loadJSON('data/enemies.json'),
            loadJSON('data/relics.json'),
            loadJSON('data/events.json')
        ]);

        cardSystem.loadCardData(cardData);
        enemyAI.loadEnemyData(enemyData);
        relicSystem.loadRelicData(relicData);
        eventsData = evtData;

        kanjiDataCache[1] = await loadJSON('data/kanji-grade1.json');

        ui.cacheElements();
        setupEventListeners();
        setupBattleEvents();

        ui.showScreen('home');
    }

    async function loadKanjiForGrade(grade) {
        if (!kanjiDataCache[grade]) {
            try {
                kanjiDataCache[grade] = await loadJSON(`data/kanji-grade${grade}.json`);
            } catch {
                kanjiDataCache[grade] = kanjiDataCache[1] || [];
            }
        }
        gameState.kanjiPool = kanjiDataCache[grade];
    }

    // ======= イベントリスナー =======
    function setupEventListeners() {
        // ホーム画面
        document.getElementById('btn-adventure').addEventListener('click', () => {
            audioManager.init();
            audioManager.playSE('click');
            ui.showScreen('grade');
        });

        document.getElementById('btn-records').addEventListener('click', () => {
            audioManager.init();
            audioManager.playSE('click');
            showRecords(1);
            ui.showScreen('records');
        });

        document.getElementById('btn-highscore').addEventListener('click', () => {
            audioManager.init();
            audioManager.playSE('click');
            ui.renderHighscores(scoreSystem.getHighscores());
            ui.showScreen('highscore');
        });

        document.getElementById('btn-bgm').addEventListener('click', () => {
            audioManager.init();
            const on = audioManager.toggleBGM();
            document.getElementById('btn-bgm').textContent = on ? '🔊' : '🔇';
        });

        // 学年選択 → マップへ
        document.querySelectorAll('.grade-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                audioManager.playSE('click');
                const grade = parseInt(btn.dataset.grade);
                await startAdventure(grade);
            });
        });

        // もどるボタン
        document.getElementById('btn-back-home').addEventListener('click', () => {
            audioManager.playSE('click');
            ui.showScreen('home');
        });

        document.getElementById('btn-back-records').addEventListener('click', () => {
            audioManager.playSE('click');
            ui.showScreen('home');
        });

        document.getElementById('btn-back-highscore').addEventListener('click', () => {
            audioManager.playSE('click');
            ui.showScreen('home');
        });

        // ターン終了
        document.getElementById('btn-end-turn').addEventListener('click', () => {
            if (gameState.isPlayerTurn && !gameState.isChallengeActive) {
                audioManager.playSE('click');
                battleSystem.endPlayerTurn();
            }
        });

        // リザルトからホーム
        document.getElementById('btn-result-home').addEventListener('click', () => {
            audioManager.playSE('click');
            ui.showScreen('home');
        });

        // ゲームオーバーからホーム
        document.getElementById('btn-gameover-home').addEventListener('click', () => {
            audioManager.playSE('click');
            ui.showScreen('home');
        });

        // 報酬スキップ → マップに戻る
        document.getElementById('btn-skip-reward').addEventListener('click', () => {
            audioManager.playSE('click');
            returnToMap();
        });

        // 学習記録タブ
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                showRecords(parseInt(btn.dataset.tab));
            });
        });

        // ===== 休憩モーダル =====
        document.getElementById('btn-rest-heal').addEventListener('click', () => {
            audioManager.playSE('correct');
            const healAmount = Math.round(gameState.player.maxHp * 0.3);
            gameState.player.hp = Math.min(gameState.player.maxHp, gameState.player.hp + healAmount);
            document.getElementById('rest-modal').style.display = 'none';
            returnToMap();
        });

        document.getElementById('btn-rest-upgrade').addEventListener('click', () => {
            audioManager.playSE('click');
            document.getElementById('rest-modal').style.display = 'none';
            showUpgradeModal();
        });

        // 強化キャンセル
        document.getElementById('btn-upgrade-cancel').addEventListener('click', () => {
            audioManager.playSE('click');
            document.getElementById('upgrade-modal').style.display = 'none';
            returnToMap();
        });

        // イベント続行
        document.getElementById('btn-event-continue').addEventListener('click', () => {
            audioManager.playSE('click');
            document.getElementById('event-modal').style.display = 'none';
            returnToMap();
        });

        // レリック受取
        document.getElementById('btn-relic-continue').addEventListener('click', () => {
            audioManager.playSE('click');
            document.getElementById('relic-modal').style.display = 'none';
            returnToMap();
        });
    }

    // ======= バトルイベント =======
    function setupBattleEvents() {
        battleSystem.setEventCallback((type, data) => {
            switch (type) {
                case 'battleStart':
                    updateCharacterSprites();
                    refreshBattleUI();
                    break;

                case 'challengeStart':
                    ui.showChallenge(data.challenge, (answer) => {
                        battleSystem.answerChallenge(answer);
                    });
                    break;

                case 'challengeResult':
                    ui.showChallengeResult(data.correct, data.correctAnswer);
                    // レリック効果
                    if (data.correct) {
                        relicSystem.applyCorrectEffects();
                    } else {
                        relicSystem.applyWrongEffects();
                    }
                    break;

                case 'cardResolved':
                    refreshBattleUI();
                    break;

                case 'attackAnimation':
                    ui.hitAnimation('enemy');
                    ui.showDamagePopup('enemy-sprite', data.damage, 'damage-num');
                    break;

                case 'playerHit':
                    ui.hitAnimation('player');
                    data.details.forEach(d => {
                        if (d.actual > 0) {
                            ui.showDamagePopup('player-sprite', d.actual, 'damage-num');
                        }
                    });
                    refreshBattleUI();
                    break;

                case 'log':
                    ui.addLog(data.text, data.type);
                    break;

                case 'turnEnd':
                    refreshBattleUI();
                    break;

                case 'newTurn':
                    // レリックのターン開始効果
                    relicSystem.applyTurnStartEffects();
                    refreshBattleUI();
                    break;

                case 'enemyDefeated':
                    audioManager.playSE('victory');
                    gameState.stats.floorsCleared++;
                    ui.addLog(`${gameState.enemy.name}をたおした！`, 'correct');

                    setTimeout(() => {
                        // 現在のノードタイプに応じた報酬
                        const pending = gameState._pendingNode;
                        const rows = worldMap.getCurrentActRows();
                        const currentNodeData = pending ? rows[pending.row]?.[pending.col] : null;

                        if (currentNodeData && currentNodeData.type === 'elite') {
                            showRewardThenRelic();
                        } else if (currentNodeData && currentNodeData.type === 'boss') {
                            showRewardAfterBoss();
                        } else {
                            showReward();
                        }
                    }, 1000);
                    break;

                case 'playerDefeated':
                    audioManager.playSE('defeat');
                    showGameOver();
                    break;
            }
        });
    }

    // ======= ゲームフロー =======

    /** 冒険開始：学年選択 → マップ表示 */
    async function startAdventure(grade) {
        gameState.startAdventure(grade);
        await loadKanjiForGrade(grade);
        cardSystem.initStarterDeck();
        relicSystem.reset();
        worldMap.reset();

        showMap();
    }

    /** マップ表示（縦型分岐マップ） */
    function showMap() {
        gameState.isOnMap = true;
        gameState.isInBattle = false;

        const actInfo = worldMap.getCurrentActInfo();
        const rows = worldMap.getCurrentActRows();

        // Act情報更新
        document.getElementById('act-badge').textContent = `Act ${actInfo.id}`;
        document.getElementById('act-name').textContent = actInfo.name;
        document.getElementById('map-hp').textContent = gameState.player.hp;
        document.getElementById('map-max-hp').textContent = gameState.player.maxHp;
        document.getElementById('map-deck-count').textContent = gameState.deck.length;

        // レリック表示
        const relicBar = document.getElementById('map-relics');
        relicBar.innerHTML = relicSystem.getOwnedRelics().map(r =>
            `<span class="relic-badge" title="${r.name}: ${r.description}">${r.icon}</span>`
        ).join('');

        // マップコンテナの背景
        const mapContainer = document.querySelector('.map-container');
        mapContainer.className = 'map-container';
        mapContainer.classList.add(`act-${actInfo.bg}`);

        // ノード描画（縦型：行を下から上へ）
        const pathEl = document.getElementById('map-path');
        pathEl.innerHTML = '';

        // ノード要素を記録（後でSVG接続線描画に使用）
        const nodeElements = [];

        rows.forEach((row, rowIdx) => {
            const rowEl = document.createElement('div');
            rowEl.className = 'map-row';
            rowEl.dataset.row = rowIdx;

            const rowNodes = [];
            row.forEach((node, colIdx) => {
                const nodeEl = document.createElement('div');
                const isNext = worldMap.canAccessNode(rowIdx, colIdx);

                let className = `map-node node-${node.type}`;
                if (node.cleared) className += ' map-node-cleared';
                if (isNext) className += ' map-node-next';
                if (!isNext && !node.cleared) className += ' map-node-locked';

                nodeEl.className = className;
                nodeEl.dataset.row = rowIdx;
                nodeEl.dataset.col = colIdx;
                nodeEl.innerHTML = `
                    <div class="node-icon">${worldMap.getNodeIcon(node.type)}</div>
                    <span class="node-label">${worldMap.getNodeLabel(node.type)}</span>
                `;

                if (isNext) {
                    nodeEl.addEventListener('click', () => {
                        audioManager.playSE('click');
                        handleNodeClick(rowIdx, colIdx);
                    });
                }

                rowEl.appendChild(nodeEl);
                rowNodes.push(nodeEl);
            });

            pathEl.appendChild(rowEl);
            nodeElements.push(rowNodes);
        });

        ui.showScreen('map');

        // SVG接続線を描画（DOM配置後に遅延実行）
        requestAnimationFrame(() => {
            drawConnections(rows, pathEl, nodeElements);
        });
    }

    /** SVG接続線を描画 */
    function drawConnections(rows, container, nodeElements) {
        // 既存SVGを削除
        container.querySelectorAll('.map-svg-overlay').forEach(s => s.remove());

        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.classList.add('map-svg-overlay');

        const rect = container.getBoundingClientRect();
        svg.setAttribute('width', rect.width);
        svg.setAttribute('height', rect.height);
        svg.style.position = 'absolute';
        svg.style.top = '0';
        svg.style.left = '0';

        rows.forEach((row, rowIdx) => {
            if (rowIdx >= rows.length - 1) return;
            row.forEach((node, colIdx) => {
                if (!node.connections) return;
                const fromEl = nodeElements[rowIdx]?.[colIdx];
                if (!fromEl) return;

                node.connections.forEach(nextCol => {
                    const toEl = nodeElements[rowIdx + 1]?.[nextCol];
                    if (!toEl) return;

                    const fromRect = fromEl.getBoundingClientRect();
                    const toRect = toEl.getBoundingClientRect();

                    const x1 = fromRect.left + fromRect.width / 2 - rect.left;
                    const y1 = fromRect.top + fromRect.height / 2 - rect.top;
                    const x2 = toRect.left + toRect.width / 2 - rect.left;
                    const y2 = toRect.top + toRect.height / 2 - rect.top;

                    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
                    line.setAttribute('x1', x1);
                    line.setAttribute('y1', y1);
                    line.setAttribute('x2', x2);
                    line.setAttribute('y2', y2);

                    // クリア済みパスは緑、次の選択肢は金
                    if (node.cleared) {
                        const nextNode = rows[rowIdx + 1][nextCol];
                        if (nextNode && nextNode.cleared) {
                            line.classList.add('line-cleared');
                        } else if (nextNode && nextNode.accessible) {
                            line.classList.add('line-active');
                        }
                    }

                    svg.appendChild(line);
                });
            });
        });

        container.style.position = 'relative';
        container.appendChild(svg);
    }

    /** ノードクリック時の処理分岐 */
    function handleNodeClick(row, col) {
        const rows = worldMap.getCurrentActRows();
        const node = rows[row]?.[col];
        if (!node) return;

        // 現在の位置として保存（完了前）
        gameState._pendingNode = { row, col };

        switch (node.type) {
            case 'battle':
                startBattle(row, col, 'normal');
                break;
            case 'elite':
                startBattle(row, col, 'elite');
                break;
            case 'boss':
                startBattle(row, col, 'boss');
                break;
            case 'event':
                startEvent(row, col);
                break;
            case 'rest':
                startRest(row, col);
                break;
        }
    }

    // ======= 戦闘 =======

    /** 戦闘を開始 */
    function startBattle(row, col, battleType) {
        gameState.isInBattle = true;
        gameState.isOnMap = false;

        // バトル背景設定
        const actInfo = worldMap.getCurrentActInfo();
        const battleScreen = document.getElementById('screen-battle');
        battleScreen.className = 'screen';
        battleScreen.classList.add(`bg-${actInfo.bg}`);

        ui.clearLog();
        ui.showScreen('battle');

        // 敵セットアップ
        if (battleType === 'elite') {
            enemyAI.setupElite(worldMap.currentAct);
        } else if (battleType === 'boss') {
            const floor = worldMap.getFloorForAct(worldMap.currentAct);
            enemyAI.setupEnemy(floor === 1 ? 2 : 3);
        } else {
            enemyAI.setupEnemy(1);
        }

        battleSystem.startBattle();
    }

    /** キャラクター画像の更新 */
    function updateCharacterSprites() {
        const playerSprite = document.getElementById('player-sprite');
        if (playerSprite) {
            playerSprite.innerHTML = '<img src="assets/images/player.png" alt="プレイヤー" onerror="this.parentElement.innerHTML=\'<div class=character-placeholder>🧙</div>\'">';
        }
        const enemy = gameState.enemy;
        if (enemy) {
            const enemySprite = document.getElementById('enemy-sprite');
            const emojiMap = { mozou_youkai: '👹', ink_kozou: '😈', eraser_ghost: '👻', brush_spirit: '🖌️', ink_dragon: '🐉', kanji_guardian: '⚔️', ancient_book_king: '📖', brush_assassin: '🗡️', ink_serpent: '🐍', kanji_sentinel: '🏛️' };
            const imgPath = `assets/images/${enemy.image}`;
            if (enemySprite) {
                const fallback = emojiMap[enemy.id] || '👹';
                enemySprite.innerHTML = `<img src="${imgPath}" alt="${enemy.name}" onerror="this.parentElement.innerHTML='<div class=character-placeholder>${fallback}</div>'">`
            }
        }
    }

    function refreshBattleUI() {
        const player = gameState.player;
        const enemy = gameState.enemy;

        ui.updateHP('player', player.hp, player.maxHp);
        if (enemy) ui.updateHP('enemy', enemy.hp, enemy.maxHp);
        ui.updateBlock(player.block);
        ui.updateEnergy(player.energy, player.maxEnergy);

        ui.renderHand(gameState.hand, (card) => {
            if (gameState.isPlayerTurn && !gameState.isChallengeActive) {
                battleSystem.playCard(card);
            }
        }, player.energy);

        ui.updateDeckInfo(gameState.drawPile.length, gameState.discardPile.length);

        const actInfo = worldMap.getCurrentActInfo();
        ui.updateBattleInfo(`${actInfo.name}`, gameState.turn);

        if (enemy) {
            const intent = enemyAI.getIntentDisplay();
            ui.updateIntent(intent);
            ui.updateEnemyName(enemy.name);
        }

        // ステータス
        const playerEffects = [];
        if (player.attackMultiplierDuration > 0) {
            playerEffects.push({ type: 'buff', label: `攻撃↑${Math.round((player.attackMultiplier - 1) * 100)}%` });
        }
        if (player.permanentAttackBonus > 0) {
            playerEffects.push({ type: 'buff', label: `攻撃+${player.permanentAttackBonus}` });
        }
        if (player.allAttackBonus > 0) {
            playerEffects.push({ type: 'buff', label: `全攻撃+${player.allAttackBonus}` });
        }
        if (player.extraDraw > 0) {
            playerEffects.push({ type: 'buff', label: `ドロー+${player.extraDraw}` });
        }
        ui.updateStatusEffects('player-statuses', playerEffects);

        if (enemy) {
            const enemyEffects = [];
            if (enemy.strength > 0) {
                enemyEffects.push({ type: 'buff', label: `攻撃+${enemy.strength}` });
            }
            if (enemy.weak) {
                enemyEffects.push({ type: 'debuff', label: '弱体' });
            }
            ui.updateStatusEffects('enemy-statuses', enemyEffects);
        }
    }

    // ======= 報酬 =======

    /** カード報酬画面 */
    function showReward() {
        const rewardCards = cardSystem.generateRewardCards();
        ui.renderRewardCards(rewardCards, (card) => {
            audioManager.playSE('card_draw');
            cardSystem.addCardToDeck(card);
            // ノードをクリア → マップに戻る
            completeNodeAndReturn();
        });
        ui.showScreen('reward');
    }

    /** エリート戦後：報酬 → レリック */
    function showRewardThenRelic() {
        const rewardCards = cardSystem.generateRewardCards();
        ui.renderRewardCards(rewardCards, (card) => {
            audioManager.playSE('card_draw');
            cardSystem.addCardToDeck(card);
            // レリック取得モーダル
            showRelicReward();
        });

        // スキップでもレリック
        const skipBtn = document.getElementById('btn-skip-reward');
        const origHandler = skipBtn.onclick;
        skipBtn.onclick = () => {
            showRelicReward();
        };

        ui.showScreen('reward');
    }

    /** ボス戦後：報酬 → 次Act or リザルト */
    function showRewardAfterBoss() {
        const rewardCards = cardSystem.generateRewardCards();
        ui.renderRewardCards(rewardCards, (card) => {
            audioManager.playSE('card_draw');
            cardSystem.addCardToDeck(card);
            afterBossReward();
        });

        // スキップ
        const skipBtn = document.getElementById('btn-skip-reward');
        skipBtn.onclick = () => {
            afterBossReward();
        };

        ui.showScreen('reward');
    }

    function afterBossReward() {
        const pending = gameState._pendingNode;
        if (pending) {
            worldMap.selectNode(pending.row, pending.col);
        }

        if (worldMap.hasNextAct()) {
            worldMap.advanceToNextAct();
            showMap();
        } else {
            showResults();
        }
    }

    /** レリック報酬表示 */
    function showRelicReward() {
        const relic = relicSystem.getRandomRelic();
        if (!relic) {
            completeNodeAndReturn();
            return;
        }

        document.getElementById('relic-big-icon').textContent = relic.icon;
        document.getElementById('relic-name').textContent = relic.name;
        document.getElementById('relic-desc').textContent = relic.description;

        // 受取ボタンのコールバック
        const btn = document.getElementById('btn-relic-continue');
        btn.onclick = () => {
            audioManager.playSE('correct');
            relicSystem.addRelic(relic);
            document.getElementById('relic-modal').style.display = 'none';
            completeNodeAndReturn();
        };

        document.getElementById('relic-modal').style.display = 'flex';
    }

    /** ノードをクリアしてマップに戻る */
    function completeNodeAndReturn() {
        const pending = gameState._pendingNode;
        if (pending) {
            worldMap.selectNode(pending.row, pending.col);
        }
        returnToMap();
    }

    /** マップに戻る */
    function returnToMap() {
        // スキップボタンのデフォルトハンドラ復元
        const skipBtn = document.getElementById('btn-skip-reward');
        skipBtn.onclick = () => {
            audioManager.playSE('click');
            returnToMap();
        };

        showMap();
    }

    // ======= イベント =======

    function startEvent(row, col) {
        gameState._pendingNode = { row, col };
        const events = eventsData.events;
        const event = events[Math.floor(Math.random() * events.length)];

        document.getElementById('event-icon').textContent = event.icon;
        document.getElementById('event-title').textContent = event.title;
        document.getElementById('event-description').textContent = event.description;
        document.getElementById('event-result').style.display = 'none';

        const choicesEl = document.getElementById('event-choices');
        choicesEl.innerHTML = '';
        choicesEl.style.display = 'flex';

        event.choices.forEach(choice => {
            const btn = document.createElement('button');
            btn.className = 'event-choice-btn';
            btn.textContent = choice.text;
            btn.addEventListener('click', () => {
                applyEventEffect(choice.effect);
                document.getElementById('event-result-text').textContent = choice.result;
                document.getElementById('event-result').style.display = 'block';
                choicesEl.style.display = 'none';
                worldMap.selectNode(row, col);
                audioManager.playSE('click');
            });
            choicesEl.appendChild(btn);
        });

        document.getElementById('event-modal').style.display = 'flex';
    }

    function applyEventEffect(effect) {
        switch (effect.type) {
            case 'heal':
                gameState.player.hp = Math.min(gameState.player.maxHp, gameState.player.hp + effect.value);
                break;
            case 'fullHeal':
                gameState.player.hp = gameState.player.maxHp;
                if (effect.penalty?.type === 'attackDown') {
                    gameState.player.permanentAttackBonus = Math.max(0, gameState.player.permanentAttackBonus - effect.penalty.value);
                }
                break;
            case 'damage':
                gameState.player.hp = Math.max(1, gameState.player.hp - effect.value);
                break;
            case 'addRandomCard':
                cardSystem.addRandomCardToDeck();
                break;
            case 'addRandomCards':
                for (let i = 0; i < (effect.count || 1); i++) {
                    cardSystem.addRandomCardToDeck();
                }
                break;
            case 'removeCard':
                // デッキからランダムに1枚削除
                if (gameState.deck.length > 3) {
                    const idx = Math.floor(Math.random() * gameState.deck.length);
                    gameState.deck.splice(idx, 1);
                }
                break;
            case 'attackUp':
                gameState.player.permanentAttackBonus += effect.value;
                break;
            case 'maxHpUp':
                gameState.player.maxHp += effect.value;
                gameState.player.hp += effect.value;
                break;
            case 'damageAndRelic':
                gameState.player.hp = Math.max(1, gameState.player.hp - effect.damage);
                // イベント続行ボタンでレリック
                const btn = document.getElementById('btn-event-continue');
                const origClick = btn.onclick;
                btn.onclick = () => {
                    document.getElementById('event-modal').style.display = 'none';
                    showRelicReward();
                };
                return; // 通常の続行処理を上書き
            case 'gainGold':
                // スコアボーナス
                gameState.stats.totalDamageDealt += effect.value;
                break;
            case 'none':
            default:
                break;
        }
    }

    // ======= 休憩 & 強化 =======

    function startRest(row, col) {
        gameState._pendingNode = { row, col };
        document.getElementById('rest-modal').style.display = 'flex';

        // ヒール選択時にノードクリア
        const healBtn = document.getElementById('btn-rest-heal');
        healBtn.onclick = () => {
            audioManager.playSE('correct');
            const healAmount = Math.round(gameState.player.maxHp * 0.3);
            gameState.player.hp = Math.min(gameState.player.maxHp, gameState.player.hp + healAmount);
            document.getElementById('rest-modal').style.display = 'none';
            worldMap.selectNode(row, col);
            returnToMap();
        };

        const upgradeBtn = document.getElementById('btn-rest-upgrade');
        upgradeBtn.onclick = () => {
            audioManager.playSE('click');
            document.getElementById('rest-modal').style.display = 'none';
            showUpgradeModal(row, col);
        };
    }

    function showUpgradeModal(row, col) {
        const container = document.getElementById('upgrade-cards');
        container.innerHTML = '';

        gameState.deck.forEach((card, i) => {
            const el = document.createElement('div');
            el.className = `card ${card.type}`;
            el.innerHTML = `
                <div class="card-cost">${card.cost}</div>
                <div class="card-icon">${card.icon}</div>
                <div class="card-name">${card.name}</div>
                <div class="card-desc">${card.description}</div>
                ${card.level ? `<div class="card-level">Lv${card.level}</div>` : ''}
            `;
            el.addEventListener('click', () => {
                audioManager.playSE('correct');
                if (!card.level) card.level = 1;
                card.level++;
                if (card.baseDamage) card.baseDamage += 2;
                if (card.baseBlock) card.baseBlock += 2;
                if (card.bonusDamage) card.bonusDamage += 1;
                if (card.bonusBlock) card.bonusBlock += 1;

                document.getElementById('upgrade-modal').style.display = 'none';
                if (row !== undefined) {
                    worldMap.selectNode(row, col);
                }
                returnToMap();
            });
            container.appendChild(el);
        });

        // キャンセルボタン
        document.getElementById('btn-upgrade-cancel').onclick = () => {
            audioManager.playSE('click');
            document.getElementById('upgrade-modal').style.display = 'none';
            if (row !== undefined) {
                worldMap.selectNode(row, col);
            }
            returnToMap();
        };

        document.getElementById('upgrade-modal').style.display = 'flex';
    }

    // ======= リザルト =======

    function showResults() {
        const scoreData = scoreSystem.calculateScore(gameState);
        const isHighscore = scoreSystem.registerScore(
            scoreData.total,
            gameState.selectedGrade,
            gameState.getAccuracy()
        );

        ui.renderResults({
            accuracy: gameState.getAccuracy(),
            totalQuestions: gameState.stats.totalQuestions,
            hp: gameState.player.hp,
            maxHp: gameState.player.maxHp,
            time: gameState.getFormattedTime(),
            score: scoreData.total,
            isHighscore
        });

        ui.showScreen('results');
    }

    function showGameOver() {
        const scoreData = scoreSystem.calculateScore(gameState);
        scoreSystem.registerScore(
            scoreData.total,
            gameState.selectedGrade,
            gameState.getAccuracy()
        );

        ui.renderGameOver({
            floor: `Act${worldMap.currentAct + 1}`,
            accuracy: gameState.getAccuracy(),
            score: scoreData.total
        });

        ui.showScreen('gameover');
    }

    async function showRecords(grade) {
        await loadKanjiForGrade(grade);
        const kanjiList = kanjiDataCache[grade] || [];
        ui.renderRecordGrid(kanjiList, grade);

        const stats = learningRecord.getGradeStats(grade);
        document.getElementById('total-attempts').textContent = stats.totalAttempts;
        document.getElementById('total-accuracy').textContent = stats.accuracy;
    }

    // ======= 起動 =======
    await init();
})();
