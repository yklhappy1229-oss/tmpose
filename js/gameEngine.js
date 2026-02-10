/**
 * gameEngine.js
 * Fruit Catcher (3 Lane Version)
 */

class GameEngine {
    constructor() {
        this.score = 0;
        this.level = 1;
        this.timeLimit = 60;
        this.timeLeft = 60;
        this.isGameActive = false;

        // 3 Lane 설정
        this.lanes = [0, 0, 0]; // x 좌표들 (init에서 설정)
        this.laneWidth = 0;

        // 플레이어 (바구니)
        this.player = {
            lane: 1, // 0: Left, 1: Center, 2: Right
            y: 0,
            emoji: "🧺",
            size: 50
        };

        this.items = []; // 떨어지는 아이템들
        this.canvasWidth = 0;
        this.canvasHeight = 0;

        // 현재 인식된 포즈
        this.currentPose = "Center";

        // 설정
        this.frameCount = 0;
        this.poisonCount = 0; // 독과일 먹은 횟수

        // 콜백
        this.onScoreChange = null;
        this.onGameEnd = null;
        this.onTimeUpdate = null;
    }

    init(width, height) {
        this.canvasWidth = width;
        this.canvasHeight = height;

        // 3등분하여 각 Lane의 중심 x좌표 계산
        this.laneWidth = width / 3;
        this.lanes = [
            this.laneWidth * 0.5, // Left Lane Center
            this.laneWidth * 1.5, // Middle Lane Center
            this.laneWidth * 2.5  // Right Lane Center
        ];

        this.player.y = height - 60; // 바닥에서 조금 위
        this.player.lane = 1; // 중앙에서 시작
    }

    start() {
        if (this.isGameActive) return; // 이미 실행 중이면 무시

        this.isGameActive = true;
        this.score = 0;
        this.level = 1;
        this.timeLeft = this.timeLimit;
        this.items = [];
        this.frameCount = 0;
        this.poisonCount = 0; // 초기화
        this.player.lane = 1;

        // 타이머 시작 (1초마다 감소)
        this.timerInterval = setInterval(() => {
            if (this.isGameActive) {
                this.timeLeft--;
                if (this.onTimeUpdate) this.onTimeUpdate(this.timeLeft);

                if (this.timeLeft <= 0) {
                    this.stop();
                }
            }
        }, 1000);
    }

    stop() {
        this.isGameActive = false;
        clearInterval(this.timerInterval);
        if (this.onGameEnd) {
            this.onGameEnd(this.score);
        }
    }

    // 포즈 업데이트 (main.js에서 호출)
    // Left, Right, Center
    setPose(pose) {
        this.currentPose = pose;
    }

    // 게임 루프 업데이트 (프레임마다 호출)
    update() {
        if (!this.isGameActive) return;

        // 1. 플레이어 위치 업데이트 (포즈 -> Lane)
        // 즉시 이동 방식 (Teleport)
        if (this.currentPose === "Left" || this.currentPose === "왼쪽") {
            this.player.lane = 0;
        } else if (this.currentPose === "Right" || this.currentPose === "오른쪽") {
            this.player.lane = 2;
        } else {
            // Center or others
            this.player.lane = 1;
        }

        // 2. 아이템 생성
        this.frameCount++;
        // 레벨이 오를수록 생성 주기 빨라짐 (최소 15프레임)
        const currentSpawnRate = Math.max(15, 60 - (this.level * 5));

        if (this.frameCount % currentSpawnRate === 0) {
            this.spawnItem();
        }

        // 3. 아이템 이동 및 충돌 처리
        for (let i = this.items.length - 1; i >= 0; i--) {
            const item = this.items[i];
            item.y += item.speed;

            // 충돌 검사 (같은 Lane이고 타격 범위 내에 들어오면)
            // y 좌표 차이가 크지 않으면 충돌로 인정
            const collisionRange = 40; // 충돌 허용 범위

            if (
                item.lane === this.player.lane &&
                Math.abs(item.y - this.player.y) < collisionRange
            ) {
                // 충돌!
                this.handleCollision(item);
                this.items.splice(i, 1);

                // 시각적 효과(반짝임 등)를 줄 수 있음
                continue;
            }

            // 바닥에 닿으면 삭제
            if (item.y > this.canvasHeight) {
                this.items.splice(i, 1);
            }
        }
    }

    spawnItem() {
        const types = [
            { type: 'apple', score: 10, emoji: '🍎', speed: 3 + this.level },
            { type: 'banana', score: 20, emoji: '🍌', speed: 4 + this.level },
            { type: 'orange', score: 15, emoji: '🍊', speed: 3.5 + this.level },
            { type: 'grape', score: 30, emoji: '🍇', speed: 5 + this.level },
            { type: 'bomb', score: -50, emoji: '💣', speed: 3 + this.level }
        ];

        let typeChoice;
        const r = Math.random();

        // 10% 확률로 독사과 (모양은 사과 '🍎'와 동일하지만 독성을 가짐)
        if (r < 0.1) {
            typeChoice = {
                type: 'poison',
                score: 0,
                emoji: '🍎', // 트릭: 사과와 똑같은 이모지
                speed: 3 + this.level,
                isPoison: true // 내부 식별자
            };
        } else if (r < 0.3) {
            typeChoice = types[4]; // Bomb (20%)
        } else {
            // 나머지 과일 (70%)
            const fruitIndex = Math.floor(Math.random() * 4);
            typeChoice = types[fruitIndex];
        }

        // 랜덤 Lane 선택 (0, 1, 2)
        const laneIndex = Math.floor(Math.random() * 3);

        this.items.push({
            lane: laneIndex,
            y: -30, // 화면 위에서 시작
            ...typeChoice
        });
    }

    handleCollision(item) {
        if (item.type === 'bomb') {
            this.score -= 50;
            // 효과음 재생 가능
        } else if (item.type === 'poison') {
            // 독과일 처리
            this.poisonCount++;
            // 독과일 획득 시 시각적 피드백 (예: 점수 대신 경고)

            if (this.poisonCount >= 3) {
                // 게임 오버
                this.isGameActive = false;
                clearInterval(this.timerInterval);
                if (this.onGameEnd) {
                    this.onGameEnd(`Game Over! (독과일 3개 섭취) / 최종 점수: ${this.score}`);
                }
                return;
            }
        } else {
            this.score += item.score;
        }

        // 100점 단위로 레벨업
        if (this.score > 0 && Math.floor(this.score / 100) + 1 > this.level) {
            this.level++;
        }

        if (this.onScoreChange) {
            this.onScoreChange(this.score, this.level);
        }
    }

    // 화면 그리기
    draw(ctx) {
        if (!this.isGameActive) return;

        // 1. Lane 구분선 그리기 (선택적)
        ctx.strokeStyle = "rgba(255, 255, 255, 0.3)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        // 첫 번째 구분선
        ctx.moveTo(this.laneWidth, 0);
        ctx.lineTo(this.laneWidth, this.canvasHeight);
        // 두 번째 구분선
        ctx.moveTo(this.laneWidth * 2, 0);
        ctx.lineTo(this.laneWidth * 2, this.canvasHeight);
        ctx.stroke();

        // 2. 아이템 그리기 (이모지)
        ctx.font = "30px Arial";
        ctx.textAlign = "center";
        this.items.forEach(item => {
            const x = this.lanes[item.lane];

            ctx.save(); // 스타일 저장

            // 독과일 힌트: 미세하게 깜빡임
            if (item.type === 'poison') {
                // 0.5 ~ 1.0 사이로 투명도 반복
                const alpha = 0.7 + 0.3 * Math.sin(Date.now() / 100);
                ctx.globalAlpha = alpha;
            }

            ctx.fillText(item.emoji, x, item.y);

            ctx.restore(); // 스타일 복구
        });

        // 3. 플레이어(바구니) 그리기
        const playerX = this.lanes[this.player.lane];
        ctx.font = "50px Arial";
        ctx.fillText(this.player.emoji, playerX, this.player.y);

        // 4. UI 오버레이 (점수 등)
        ctx.fillStyle = "white"; // 잘 보이도록 흰색
        ctx.font = "bold 20px Arial";
        ctx.textAlign = "left";
        ctx.fillText(`Score: ${this.score}`, 10, 30);
        ctx.fillText(`Time: ${this.timeLeft}`, 10, 60);
        ctx.fillText(`Level: ${this.level}`, 10, 90);

        // 독과일 상태 표시 (해골 아이콘)
        let poisonText = "☠️".repeat(this.poisonCount);
        ctx.fillText(`Poison: ${poisonText}`, 10, 120);
    }

    setScoreChangeCallback(callback) { this.onScoreChange = callback; }
    setGameEndCallback(callback) { this.onGameEnd = callback; }
    setTimeUpdateCallback(callback) { this.onTimeUpdate = callback; }
}

window.GameEngine = GameEngine;
