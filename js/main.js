/**
 * main.js
 * 포즈 인식과 게임 로직을 초기화하고 서로 연결하는 진입점
 *
 * PoseEngine, GameEngine, Stabilizer를 조합하여 애플리케이션을 구동
 */

// 전역 변수
let poseEngine;
let gameEngine;
let stabilizer;
let ctx;
let labelContainer;

/**
 * 애플리케이션 초기화
 */
async function init() {
  const startBtn = document.getElementById("startBtn");
  const stopBtn = document.getElementById("stopBtn");

  startBtn.disabled = true;

  try {
    // 1. PoseEngine 초기화
    poseEngine = new PoseEngine("./my_model/");
    const { maxPredictions, webcam } = await poseEngine.init({
      size: 400, // 캔버스 크기 키움
      flip: true
    });

    // 2. Stabilizer 초기화
    stabilizer = new PredictionStabilizer({
      threshold: 0.7,
      smoothingFrames: 3
    });

    // 3. GameEngine 초기화
    gameEngine = new GameEngine();
    // 캔버스 크기 전달 (Webcam 크기와 동일하게 맞춤)
    gameEngine.init(400, 400);

    // 4. 캔버스 설정
    const canvas = document.getElementById("canvas");
    canvas.width = 400;
    canvas.height = 400;
    ctx = canvas.getContext("2d");

    // 5. Label Container 설정
    labelContainer = document.getElementById("label-container");
    labelContainer.innerHTML = ""; // 초기화
    for (let i = 0; i < maxPredictions; i++) {
      labelContainer.appendChild(document.createElement("div"));
    }

    // 6. PoseEngine 콜백 설정
    poseEngine.setPredictionCallback(handlePrediction);
    poseEngine.setDrawCallback(drawLoop); // 이름 변경: drawPose -> drawLoop

    // 7. 콜백 연결
    setupGameCallbacks();

    // 8. PoseEngine 시작
    poseEngine.start();

    stopBtn.disabled = false;
  } catch (error) {
    console.error("초기화 중 오류 발생:", error);
    alert("초기화에 실패했습니다: " + error);
    startBtn.disabled = false;
  }
}

function setupGameCallbacks() {
  gameEngine.setScoreChangeCallback((score, level) => {
    // HTML UI 업데이트 (필요시)
    console.log(`점수: ${score}, 레벨: ${level}`);
  });

  gameEngine.setGameEndCallback((finalScore) => {
    alert(`게임 종료! 최종 점수: ${finalScore}`);
    stop();
  });
}

/**
 * 애플리케이션 중지
 */
function stop() {
  const startBtn = document.getElementById("startBtn");
  const stopBtn = document.getElementById("stopBtn");

  if (poseEngine) {
    poseEngine.stop();
  }

  if (gameEngine) {
    gameEngine.stop();
  }

  startBtn.disabled = false;
  stopBtn.disabled = true;
}

/**
 * 게임 시작 버튼 핸들러 (html에서 호출한다고 가정하거나, start 함수 내에서 호출)
 */
function startGame() {
  if (gameEngine) {
    gameEngine.start();
  }
}

// 기존 startBtn에 이벤트 리스너가 걸려있는지 확인 필요하지만,
// 보통 onclick="init()"으로 되어 있을 수 있음.
// 여기서는 게임 시작을 분리하지 않고 init 후 자동 시작하거나, 별도 버튼을 둘 수 있음.
// 현재 구조상 init()이 '시작' 버튼에 연결되어 있다면, init 마지막에 게임도 시작?
// -> 템플릿 구조상 init()은 '웹캠 켜기'이고, 게임 시작은 별도 트리거가 좋을 수 있으나,
// 편의상 웹캠 켜진 후 바로 게임 시작하도록 설정.

/**
 * 예측 결과 처리 콜백
 */
function handlePrediction(predictions, pose) {
  // 1. Stabilizer로 예측 안정화
  const stabilized = stabilizer.stabilize(predictions);

  // 2. Label Container 업데이트
  if (labelContainer) {
    for (let i = 0; i < predictions.length; i++) {
      const classPrediction =
        predictions[i].className + ": " + predictions[i].probability.toFixed(2);
      // 안전하게 접근
      if (labelContainer.childNodes[i]) {
        labelContainer.childNodes[i].innerHTML = classPrediction;
      }
    }
  }

  // 3. 최고 확률 예측 표시
  const maxPredictionDiv = document.getElementById("max-prediction");
  if (maxPredictionDiv) {
    maxPredictionDiv.innerHTML = stabilized.className || "감지 중...";
  }

  // 4. GameEngine에 포즈 전달
  if (gameEngine && stabilized.className) {
    // 라벨 매핑: "왼쪽" -> "Left" 등 (필요 시 더 정교하게)
    let command = stabilized.className;
    if (command === "왼쪽") command = "Left";

    gameEngine.setPose(command);
  }
}

/**
 * 메인 그리기 루프 (PoseEngine에서 매 프레임 호출됨)
 */
function drawLoop(pose) {
  // 1. 웹캠 그리기
  if (poseEngine.webcam && poseEngine.webcam.canvas) {
    ctx.drawImage(poseEngine.webcam.canvas, 0, 0, 400, 400);
  }

  // 2. 포즈 스켈레톤 그리기
  if (pose) {
    const minPartConfidence = 0.5;
    tmPose.drawKeypoints(pose.keypoints, minPartConfidence, ctx);
    tmPose.drawSkeleton(pose.keypoints, minPartConfidence, ctx);
  }

  // 3. 게임 화면 그리기
  if (gameEngine && gameEngine.isGameActive) {
    gameEngine.update(); // 게임 로직 업데이트
    gameEngine.draw(ctx); // 게임 화면 그리기
  }
}

// 게임 시작 함수 노출 (HTML 버튼용)
window.startGameMode = function () {
  if (!gameEngine) return;
  if (!gameEngine.isGameActive) {
    gameEngine.start();
  }
};
