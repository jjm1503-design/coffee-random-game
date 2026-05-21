const samplePlayers = ["민지", "준호", "서연", "도윤", "지우", "하린"];
const palette = [
  "#f1b766",
  "#ea7660",
  "#89c7ad",
  "#f6d78f",
  "#d988b8",
  "#7fb9d1",
  "#f3a58a",
  "#b8d678",
];

const nameForm = document.querySelector("#nameForm");
const nameInput = document.querySelector("#nameInput");
const playerList = document.querySelector("#playerList");
const chipTemplate = document.querySelector("#playerChipTemplate");
const modeTabs = document.querySelector("#modeTabs");
const boards = {
  roulette: document.querySelector("#rouletteBoard"),
  cups: document.querySelector("#cupsBoard"),
  cards: document.querySelector("#cardsBoard"),
  dice: document.querySelector("#diceBoard"),
};
const wheel = document.querySelector("#wheel");
const wheelLabels = document.querySelector("#wheelLabels");
const cupGrid = document.querySelector("#cupGrid");
const cardGrid = document.querySelector("#cardGrid");
const cupPrompt = document.querySelector("#cupPrompt");
const cardPrompt = document.querySelector("#cardPrompt");
const diceGrid = document.querySelector("#diceGrid");
const playButton = document.querySelector("#playButton");
const clearButton = document.querySelector("#clearButton");
const sampleButton = document.querySelector("#sampleButton");
const shareButton = document.querySelector("#shareButton");
const historyButton = document.querySelector("#historyButton");
const resultKicker = document.querySelector("#resultKicker");
const resultName = document.querySelector("#resultName");
const historyList = document.querySelector("#historyList");

let players = [];
let history = [];
let activeMode = "roulette";
let wheelAngle = 0;
let playing = false;
const pickRounds = {
  cups: null,
  cards: null,
};

const modes = {
  roulette: {
    label: "룰렛",
    action: "룰렛 돌리기",
    busy: "빙글빙글",
  },
  cups: {
    label: "컵 뽑기",
    action: "컵 준비",
    busy: "컵 섞는 중",
  },
  cards: {
    label: "카드",
    action: "카드 준비",
    busy: "카드 섞는 중",
  },
  dice: {
    label: "주사위",
    action: "주사위 굴리기",
    busy: "굴리는 중",
  },
};

function normalizeName(value) {
  return value.trim().replace(/\s+/g, " ");
}

function randomIndex(length) {
  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  return values[0] % length;
}

function syncButtons() {
  playButton.disabled = players.length < 2 || playing;
  playButton.textContent = modes[activeMode].action;
}

function renderPlayers() {
  playerList.replaceChildren();

  players.forEach((player) => {
    const chip = chipTemplate.content.firstElementChild.cloneNode(true);
    chip.querySelector("span").textContent = player;
    chip.setAttribute("aria-label", `${player} 삭제`);
    chip.addEventListener("click", () => {
      if (playing) {
        return;
      }

      players = players.filter((name) => name !== player);
      resetPickRounds();
      renderAll();
    });
    playerList.append(chip);
  });
}

function renderWheel() {
  const slices = players.length || 1;
  const slice = 360 / slices;

  wheel.style.background = players.length
    ? `conic-gradient(${players
        .map((_, index) => {
          const start = index * slice;
          const end = start + slice;
          return `${palette[index % palette.length]} ${start}deg ${end}deg`;
        })
        .join(", ")})`
    : "conic-gradient(#ebc68a 0deg 360deg)";

  wheelLabels.replaceChildren();
  players.forEach((player, index) => {
    const label = document.createElement("div");
    const text = document.createElement("span");
    label.className = "wheel-label";
    label.style.setProperty("--label-angle", `${index * slice + slice / 2}deg`);
    text.textContent = player;
    label.append(text);
    wheelLabels.append(label);
  });
}

function createPickTile(index, className, round, mode) {
  const tile = document.createElement("button");
  const text = document.createElement("span");
  const pick = round?.picks[index];
  tile.className = `pick-tile ${className}`;
  tile.style.setProperty("--jiggle", `${randomIndex(13) - 6}deg`);
  tile.type = "button";
  tile.dataset.pickIndex = index;
  text.className = "pick-label";
  text.textContent = pick ? pick.player : `${index + 1}번 선택`;
  tile.setAttribute("aria-label", pick ? `${pick.player} ${pick.outcome}` : `${index + 1}번 ${modes[mode].label} 선택`);

  if (!round || !round.ready || pick || round.complete) {
    tile.disabled = true;
  }

  if (!pick) {
    tile.classList.add("is-ready");
  }

  if (pick) {
    const outcome = document.createElement("b");
    const isHit = pick.outcome === "당첨";
    outcome.className = `pick-outcome${isHit ? "" : " is-miss"}`;
    outcome.textContent = pick.outcome;
    tile.classList.add(isHit ? "is-picked" : "is-miss");
    tile.append(outcome);
  }

  tile.append(text);
  return tile;
}

function renderPickGrid(grid, className, mode) {
  const round = pickRounds[mode];
  const count = round?.picks.length || players.length;
  grid.replaceChildren();

  Array.from({ length: count }).forEach((_, index) => {
    grid.append(createPickTile(index, className, round, mode));
  });
}

function renderDiceGrid(values = []) {
  diceGrid.replaceChildren();

  players.forEach((player, index) => {
    const tile = document.createElement("div");
    const die = document.createElement("div");
    const name = document.createElement("span");
    tile.className = "dice-tile";
    die.className = "die-face";
    name.className = "dice-name";
    die.textContent = values[index] || "-";
    name.textContent = player;
    tile.append(die, name);
    diceGrid.append(tile);
  });
}

function renderBoards() {
  renderWheel();
  renderPickGrid(cupGrid, "cup-tile", "cups");
  renderPickGrid(cardGrid, "card-tile", "cards");
  renderDiceGrid();

  Object.entries(boards).forEach(([mode, board]) => {
    board.classList.toggle("is-active", mode === activeMode);
  });

  modeTabs.querySelectorAll(".mode-tab").forEach((tab) => {
    tab.classList.toggle("is-active", tab.dataset.mode === activeMode);
  });

  resultKicker.textContent = `${modes[activeMode].label} 결과`;
  updatePickPrompt("cups");
  updatePickPrompt("cards");
}

function renderHistory() {
  historyList.replaceChildren();

  history.slice(0, 8).forEach(({ winner, mode }) => {
    const item = document.createElement("li");
    const game = document.createElement("small");
    item.textContent = winner;
    item.title = winner;
    game.textContent = modes[mode].label;
    item.append(game);
    historyList.append(item);
  });
}

function renderAll() {
  renderPlayers();
  renderBoards();
  renderHistory();
  syncButtons();
}

function addPlayer(value) {
  const player = normalizeName(value);

  if (playing || !player || players.includes(player)) {
    return;
  }

  players = [...players, player].slice(0, 12);
  resetPickRounds();
  nameInput.value = "";
  resultName.textContent = "준비 완료";
  renderAll();
}

function beginPlay() {
  if (players.length < 2 || playing) {
    return false;
  }

  playing = true;
  syncButtons();
  resultName.textContent = modes[activeMode].busy;
  return true;
}

function finishPlay(winner, display = winner) {
  history = [{ winner, mode: activeMode }, ...history];
  resultName.textContent = display;
  playing = false;
  renderHistory();
  syncButtons();
}

function resetPickRounds() {
  pickRounds.cups = null;
  pickRounds.cards = null;
}

function activePicker(round) {
  return players[round.pickerIndex];
}

function updatePickPrompt(mode) {
  const prompt = mode === "cups" ? cupPrompt : cardPrompt;
  const round = pickRounds[mode];

  if (!players.length) {
    prompt.textContent = "참가자를 추가하면 선택지가 만들어집니다.";
    return;
  }

  if (!round) {
    prompt.textContent = `${modes[mode].action} 후 참가자 순서대로 직접 골라주세요.`;
    return;
  }

  if (round.complete) {
    prompt.textContent = `${round.winner} 당첨. 커피 담당이 정해졌습니다.`;
    return;
  }

  if (!round.ready) {
    prompt.textContent = `${modes[mode].label} 섞는 중입니다.`;
    return;
  }

  prompt.textContent = `${activePicker(round)} 차례. 원하는 ${mode === "cups" ? "컵" : "카드"}을 골라주세요.`;
}

function spinWheel() {
  if (!beginPlay()) {
    return;
  }

  const winnerIndex = randomIndex(players.length);
  const slice = 360 / players.length;
  const winnerCenter = winnerIndex * slice + slice / 2;
  const currentTurn = ((wheelAngle % 360) + 360) % 360;
  const targetTurn = (360 - winnerCenter) % 360;
  const correction = (targetTurn - currentTurn + 360) % 360;
  const extraTurns = 360 * (6 + randomIndex(3));

  wheelAngle += extraTurns + correction;
  wheel.style.setProperty("--wheel-angle", `${wheelAngle}deg`);

  window.setTimeout(() => {
    finishPlay(players[winnerIndex]);
  }, 5650);
}

function preparePickRound(mode, grid) {
  if (!beginPlay()) {
    return;
  }

  pickRounds[mode] = {
    complete: false,
    hitIndex: randomIndex(players.length),
    pickerIndex: 0,
    picks: Array.from({ length: players.length }, () => null),
    ready: false,
    winner: "",
  };
  renderPickGrid(grid, mode === "cups" ? "cup-tile" : "card-tile", mode);
  updatePickPrompt(mode);

  const tiles = [...grid.children];
  tiles.forEach((tile) => tile.classList.add("is-shuffling"));

  window.setTimeout(() => {
    pickRounds[mode].ready = true;
    renderPickGrid(grid, mode === "cups" ? "cup-tile" : "card-tile", mode);
    updatePickPrompt(mode);
    tiles.forEach((tile) => {
      tile.classList.remove("is-shuffling");
    });
    resultName.textContent = `${players[0]} 선택`;
  }, 850);
}

function choosePick(mode, index) {
  const round = pickRounds[mode];

  if (!round || !round.ready || round.complete || round.picks[index] || mode !== activeMode) {
    return;
  }

  const player = activePicker(round);
  const outcome = index === round.hitIndex ? "당첨" : "꽝";
  round.picks[index] = { outcome, player };

  if (outcome === "당첨") {
    round.complete = true;
    round.winner = player;
    renderPickGrid(mode === "cups" ? cupGrid : cardGrid, mode === "cups" ? "cup-tile" : "card-tile", mode);
    updatePickPrompt(mode);
    finishPlay(player, `${player} 당첨`);
    return;
  }

  round.pickerIndex += 1;
  renderPickGrid(mode === "cups" ? cupGrid : cardGrid, mode === "cups" ? "cup-tile" : "card-tile", mode);
  updatePickPrompt(mode);
  resultName.textContent = `${player} 꽝`;
}

function rollDice() {
  if (!beginPlay()) {
    return;
  }

  let values = players.map(() => randomIndex(6) + 1);
  let loserIndex = 0;

  players.forEach((_, index) => {
    if (values[index] < values[loserIndex]) {
      loserIndex = index;
    }
  });

  const duplicates = values.filter((value) => value === values[loserIndex]).length;
  if (duplicates > 1) {
    loserIndex = randomIndex(players.length);
    values = values.map((value, index) => (index === loserIndex ? 1 : Math.max(value, 2)));
  }

  let ticks = 0;
  const rolling = window.setInterval(() => {
    renderDiceGrid(players.map(() => randomIndex(6) + 1));
    ticks += 1;

    if (ticks === 10) {
      window.clearInterval(rolling);
      renderDiceGrid(values);
      [...diceGrid.children][loserIndex].classList.add("is-picked");
      finishPlay(players[loserIndex]);
    }
  }, 120);
}

function playActiveGame() {
  if (activeMode === "roulette") {
    spinWheel();
  }

  if (activeMode === "cups") {
    preparePickRound("cups", cupGrid);
  }

  if (activeMode === "cards") {
    preparePickRound("cards", cardGrid);
  }

  if (activeMode === "dice") {
    rollDice();
  }
}

async function shareGame() {
  const isWebUrl = location.protocol === "http:" || location.protocol === "https:";

  if (!isWebUrl) {
    resultKicker.textContent = "공유 준비";
    resultName.textContent = "압축 파일을 보내거나 웹에 올려주세요";
    return;
  }

  const shareData = {
    title: document.title,
    text: "커피 살 사람을 랜덤 게임으로 정해요.",
    url: location.href,
  };

  try {
    if (navigator.share) {
      await navigator.share(shareData);
      return;
    }

    await navigator.clipboard.writeText(location.href);
    resultKicker.textContent = "공유 링크";
    resultName.textContent = "링크 복사 완료";
  } catch (error) {
    resultKicker.textContent = "공유 링크";
    resultName.textContent = "주소를 복사해 보내주세요";
  }
}

nameForm.addEventListener("submit", (event) => {
  event.preventDefault();
  addPlayer(nameInput.value);
  nameInput.focus();
});

clearButton.addEventListener("click", () => {
  if (playing) {
    return;
  }

  players = [];
  history = [];
  resetPickRounds();
  wheelAngle = 0;
  wheel.style.setProperty("--wheel-angle", "0deg");
  playing = false;
  resultName.textContent = "준비 완료";
  renderAll();
});

sampleButton.addEventListener("click", () => {
  if (playing) {
    return;
  }

  players = [...samplePlayers];
  resetPickRounds();
  resultName.textContent = "준비 완료";
  renderAll();
});

historyButton.addEventListener("click", () => {
  history = [];
  renderHistory();
});

modeTabs.addEventListener("click", (event) => {
  const tab = event.target.closest(".mode-tab");

  if (!tab || playing) {
    return;
  }

  activeMode = tab.dataset.mode;
  resultName.textContent = "준비 완료";
  renderBoards();
  syncButtons();
});

playButton.addEventListener("click", playActiveGame);
shareButton.addEventListener("click", shareGame);

cupGrid.addEventListener("click", (event) => {
  const tile = event.target.closest(".pick-tile");

  if (tile) {
    choosePick("cups", Number(tile.dataset.pickIndex));
  }
});

cardGrid.addEventListener("click", (event) => {
  const tile = event.target.closest(".pick-tile");

  if (tile) {
    choosePick("cards", Number(tile.dataset.pickIndex));
  }
});

renderAll();
