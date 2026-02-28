/**
 * 漢字チャレンジシステム
 * カード使用時の漢字問題を出題・判定する
 */
class KanjiChallenge {
    /**
     * @param {GameState} gameState
     */
    constructor(gameState) {
        this.state = gameState;
        this.currentChallenge = null;
    }

    /**
     * チャレンジ問題を生成
     * @param {string} type - チャレンジタイプ
     * @returns {Object} 問題データ
     */
    generateChallenge(type) {
        const pool = this.state.kanjiPool;
        if (!pool || pool.length === 0) return null;

        const kanji = pool[Math.floor(Math.random() * pool.length)];

        switch (type) {
            case 'reading':
                return this._readingChallenge(kanji);
            case 'strokes':
                return this._strokesChallenge(kanji);
            case 'radical':
                return this._radicalChallenge(kanji);
            case 'onyomi':
                return this._onyomiChallenge(kanji);
            case 'kunyomi':
                return this._kunyomiChallenge(kanji);
            case 'compound':
                return this._compoundChallenge(kanji);
            case 'stroke_order':
                return this._strokeOrderChallenge(kanji);
            case 'trace':
                return this._traceChallenge(kanji);
            case 'review':
                return this._readingChallenge(kanji);
            case 'none':
                return null;
            default:
                return this._readingChallenge(kanji);
        }
    }

    /** 読み問題（4択） */
    _readingChallenge(kanji) {
        const allReadings = [...(kanji.readings.kunyomi || []), ...(kanji.readings.onyomi || [])];
        const correctReading = allReadings.length > 0
            ? allReadings[0].replace(/-/g, '')
            : kanji.examples?.[0] ? kanji.example_readings[0] : 'よみ';

        const choices = this._generateChoices(correctReading, 'reading');

        this.currentChallenge = {
            type: 'reading',
            typeLabel: 'よみがな',
            title: 'この漢字の読みは？',
            kanji: kanji.kanji,
            correct: correctReading,
            choices,
            kanjiData: kanji
        };
        return this.currentChallenge;
    }

    /** 画数問題（3択） */
    _strokesChallenge(kanji) {
        const correct = kanji.strokes;
        const wrongSet = new Set();
        wrongSet.add(correct);
        while (wrongSet.size < 3) {
            const off = Math.floor(Math.random() * 5) + 1;
            const w = Math.random() > 0.5 ? correct + off : Math.max(1, correct - off);
            wrongSet.add(w);
        }
        const choices = [...wrongSet].sort(() => Math.random() - 0.5).map(v => String(v) + '画');

        this.currentChallenge = {
            type: 'strokes',
            typeLabel: '画数',
            title: `「${kanji.kanji}」は何画？`,
            kanji: kanji.kanji,
            correct: correct + '画',
            choices,
            threeChoices: true,
            kanjiData: kanji
        };
        return this.currentChallenge;
    }

    /** 部首問題（4択） */
    _radicalChallenge(kanji) {
        const correct = kanji.radical_name;
        const choices = this._generateChoices(correct, 'radical');

        this.currentChallenge = {
            type: 'radical',
            typeLabel: '部首',
            title: `「${kanji.kanji}」の部首は？`,
            kanji: kanji.kanji,
            correct,
            choices,
            kanjiData: kanji
        };
        return this.currentChallenge;
    }

    /** 音読み問題 */
    _onyomiChallenge(kanji) {
        const onyomi = kanji.readings.onyomi || [];
        if (onyomi.length === 0) return this._readingChallenge(kanji);

        const correct = onyomi[0];
        const choices = this._generateChoices(correct, 'onyomi');

        this.currentChallenge = {
            type: 'onyomi',
            typeLabel: '音読み',
            title: `「${kanji.kanji}」の音読みは？`,
            kanji: kanji.kanji,
            correct,
            choices,
            kanjiData: kanji
        };
        return this.currentChallenge;
    }

    /** 訓読み問題 */
    _kunyomiChallenge(kanji) {
        const kunyomi = kanji.readings.kunyomi || [];
        if (kunyomi.length === 0) return this._readingChallenge(kanji);

        const correct = kunyomi[0].replace(/-/g, '');
        const choices = this._generateChoices(correct, 'kunyomi');

        this.currentChallenge = {
            type: 'kunyomi',
            typeLabel: '訓読み',
            title: `「${kanji.kanji}」の訓読みは？`,
            kanji: kanji.kanji,
            correct,
            choices,
            kanjiData: kanji
        };
        return this.currentChallenge;
    }

    /** 熟語問題 */
    _compoundChallenge(kanji) {
        if (!kanji.examples || kanji.examples.length === 0) return this._readingChallenge(kanji);

        const idx = Math.floor(Math.random() * kanji.examples.length);
        const correct = kanji.example_readings[idx];
        const choices = this._generateChoices(correct, 'reading');

        this.currentChallenge = {
            type: 'compound',
            typeLabel: '熟語',
            title: 'この熟語の読みは？',
            kanji: kanji.examples[idx],
            context: `（${kanji.kanji}を使った言葉）`,
            correct,
            choices,
            kanjiData: kanji
        };
        return this.currentChallenge;
    }

    /** 書き順問題（簡易版：画数選択） */
    _strokeOrderChallenge(kanji) {
        return this._strokesChallenge(kanji);
    }

    /** なぞり書き問題（簡易版：読み問題で代替） */
    _traceChallenge(kanji) {
        return this._readingChallenge(kanji);
    }

    /**
     * 選択肢を生成（正解含む4択）
     * @param {string} correct - 正解
     * @param {string} type - カテゴリ
     * @returns {Array<string>}
     */
    _generateChoices(correct, type) {
        const pool = this.state.kanjiPool;
        const options = new Set();
        options.add(correct);

        let attempts = 0;
        while (options.size < 4 && attempts < 50) {
            const rk = pool[Math.floor(Math.random() * pool.length)];
            let wrong = '';

            switch (type) {
                case 'reading':
                case 'kunyomi': {
                    const readings = [...(rk.readings.kunyomi || []), ...(rk.readings.onyomi || [])];
                    if (readings.length > 0) wrong = readings[0].replace(/-/g, '');
                    break;
                }
                case 'onyomi': {
                    const on = rk.readings.onyomi || [];
                    if (on.length > 0) wrong = on[0];
                    break;
                }
                case 'radical':
                    wrong = rk.radical_name;
                    break;
            }

            if (wrong && wrong !== correct) {
                options.add(wrong);
            }
            attempts++;
        }

        // 必要なら適当なダミー追加
        const dummies = ['やま', 'かわ', 'ひと', 'そら', 'くさ', 'まち', 'いし', 'もり'];
        while (options.size < 4) {
            const d = dummies[Math.floor(Math.random() * dummies.length)];
            options.add(d);
        }

        return [...options].sort(() => Math.random() - 0.5);
    }

    /**
     * 回答を判定
     * @param {string} answer - ユーザーの回答
     * @returns {Object} { correct: boolean, correctAnswer: string }
     */
    checkAnswer(answer) {
        if (!this.currentChallenge) return { correct: false, correctAnswer: '' };

        const isCorrect = answer === this.currentChallenge.correct;

        // 統計更新
        this.state.stats.totalQuestions++;
        if (isCorrect) {
            this.state.stats.correctAnswers++;
            this.state.player.consecutiveCorrect++;
        } else {
            this.state.player.consecutiveCorrect = 0;
        }

        return {
            correct: isCorrect,
            correctAnswer: this.currentChallenge.correct,
            kanjiData: this.currentChallenge.kanjiData
        };
    }
}
