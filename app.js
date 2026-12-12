(() => {
  const STORAGE_KEY = "network_drill_history_v1";

  const state = {
    selectedCategory: "すべて",
    checkedQuestionIds: new Set(), // ホーム画面でチェックされた問題ID
    batchQueue: [],                // まとめて演習のキュー: [{ question, subsetIds }]
    batchIndex: 0,                 // 現在の問題インデックス
    batchResults: [],              // まとめて演習の採点結果配列
    currentQuestion: null,
    activeSubsetIds: null,         // 間違えた問題だけリトライ時に絞り込むID配列
    placements: {},                // matching: { slotId: cardId } / categorize: { cardId: groupId }
    poolOrder: [],                 // シャッフル済みカードID一覧
    selectedCardId: null,          // タップ選択中のカードID
    draggingCardId: null,          // ドラッグ中のカードID
    checked: false,                // 採点済みフラグ
    wrongIds: []                   // 直近の採点で不正解だったID一覧
  };

  // DOM Elements
  const viewHome = document.getElementById("view-home");
  const viewQuiz = document.getElementById("view-quiz");
  const viewBatchSummary = document.getElementById("view-batch-summary");
  const viewHistory = document.getElementById("view-history");

  const statTotalSets = document.getElementById("stat-total-sets");
  const statStudiedSets = document.getElementById("stat-studied-sets");
  const statLastDate = document.getElementById("stat-last-date");
  const categoryFilters = document.getElementById("category-filters");
  const selectionCountLabel = document.getElementById("selection-count-label");
  const batchStartBar = document.getElementById("batch-start-bar");
  const batchSelectedNum = document.getElementById("batch-selected-num");
  const questionList = document.getElementById("question-list");

  const quizBatchBadge = document.getElementById("quiz-batch-badge");
  const quizCategory = document.getElementById("quiz-category");
  const quizTypeBadge = document.getElementById("quiz-type-badge");
  const quizRetryBadge = document.getElementById("quiz-retry-badge");
  const quizTitle = document.getElementById("quiz-title");
  const quizDescription = document.getElementById("quiz-description");
  const quizLastStudied = document.getElementById("quiz-last-studied");

  const resultBanner = document.getElementById("result-banner");
  const resultEmoji = document.getElementById("result-emoji");
  const resultScoreText = document.getElementById("result-score-text");
  const resultDateText = document.getElementById("result-date-text");
  const btnNextBatch = document.getElementById("btn-next-batch");
  const btnRetryWrong = document.getElementById("btn-retry-wrong");
  const btnRetryAll = document.getElementById("btn-retry-all");

  const summaryEmoji = document.getElementById("summary-emoji");
  const summaryTotalScore = document.getElementById("summary-total-score");
  const summaryDate = document.getElementById("summary-date");
  const btnBatchRetryWrong = document.getElementById("btn-batch-retry-wrong");
  const summaryDetailList = document.getElementById("summary-detail-list");

  const cardPool = document.getElementById("card-pool");
  const poolCount = document.getElementById("pool-count");
  const btnClearSelection = document.getElementById("btn-clear-selection");
  const quizBoard = document.getElementById("quiz-board");

  const btnReset = document.getElementById("btn-reset");
  const btnCheck = document.getElementById("btn-check");
  const historyList = document.getElementById("history-list");

  // Utilities
  function getData() {
    return Array.isArray(window.STUDY_DATA) ? window.STUDY_DATA : [];
  }

  function shuffle(array) {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function formatDate(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}/${m}/${d}`;
  }

  function formatDateTime(date = new Date()) {
    const hh = String(date.getHours()).padStart(2, "0");
    const mm = String(date.getMinutes()).padStart(2, "0");
    return `${formatDate(date)} ${hh}:${mm}`;
  }

  // Storage
  function loadHistory() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { byQuestion: {}, logs: [] };
      const parsed = JSON.parse(raw);
      return {
        byQuestion: parsed.byQuestion || {},
        logs: Array.isArray(parsed.logs) ? parsed.logs : []
      };
    } catch {
      return { byQuestion: {}, logs: [] };
    }
  }

  function saveAttempt(question, correctCount, totalCount, isRetryMode) {
    const history = loadHistory();
    const now = new Date();
    const dateStr = formatDate(now);
    const dateTimeStr = formatDateTime(now);
    const percent = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;

    const prev = history.byQuestion[question.id] || {
      attempts: 0,
      bestPercent: 0
    };

    history.byQuestion[question.id] = {
      lastStudiedDate: dateStr,
      lastStudiedAt: dateTimeStr,
      lastScore: `${correctCount}/${totalCount}`,
      lastPercent: percent,
      bestPercent: Math.max(prev.bestPercent || 0, percent),
      attempts: (prev.attempts || 0) + 1
    };

    history.logs.unshift({
      questionId: question.id,
      title: question.title,
      date: dateStr,
      dateTime: dateTimeStr,
      correctCount,
      totalCount,
      percent,
      isRetryMode
    });

    if (history.logs.length > 100) {
      history.logs = history.logs.slice(0, 100);
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
    return { dateStr, dateTimeStr, percent };
  }

  // View Switching
  function showView(name) {
    viewHome.classList.toggle("hidden", name !== "home");
    viewQuiz.classList.toggle("hidden", name !== "quiz");
    viewBatchSummary.classList.toggle("hidden", name !== "batch-summary");
    viewHistory.classList.toggle("hidden", name !== "history");
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function isBatchMode() {
    return state.batchQueue.length > 0;
  }

  function updateBatchSelectionUI() {
    const count = state.checkedQuestionIds.size;
    batchSelectedNum.textContent = String(count);
    batchStartBar.classList.toggle("hidden", count === 0);
    selectionCountLabel.textContent = count > 0
      ? `${count} テーマを選択中（チェックを外すと解除）`
      : "チェックした問題をまとめて演習できます";
  }

  function getFilteredQuestions() {
    const data = getData();
    return state.selectedCategory === "すべて"
      ? data
      : data.filter((q) => q.category === state.selectedCategory);
  }

  // Home View
  function renderHome() {
    const data = getData();
    const history = loadHistory();

    statTotalSets.textContent = String(data.length);
    const studiedCount = data.filter((q) => Boolean(history.byQuestion[q.id])).length;
    statStudiedSets.textContent = String(studiedCount);
    statLastDate.textContent = history.logs.length > 0 ? history.logs[0].date : "未学習";

    // Categories
    const categories = ["すべて", ...new Set(data.map((q) => q.category))];
    if (!categories.includes(state.selectedCategory)) {
      state.selectedCategory = "すべて";
    }

    categoryFilters.innerHTML = "";
    categories.forEach((cat) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `filter-chip ${state.selectedCategory === cat ? "active" : ""}`;
      btn.textContent = cat;
      btn.addEventListener("click", () => {
        state.selectedCategory = cat;
        renderHome();
      });
      categoryFilters.appendChild(btn);
    });

    // Question Cards
    const filtered = getFilteredQuestions();

    questionList.innerHTML = "";
    filtered.forEach((q) => {
      const record = history.byQuestion[q.id];
      const itemCount = q.type === "matching" ? q.pairs.length : q.items.length;
      const typeLabel = q.type === "matching" ? "1対1マッチング" : "グループ振り分け";
      const isChecked = state.checkedQuestionIds.has(q.id);

      const card = document.createElement("div");
      card.className = `question-card ${isChecked ? "is-checked" : ""}`;
      card.setAttribute("role", "button");
      card.tabIndex = 0;
      card.innerHTML = `
        <div class="qcard-top">
          <div class="qcard-badges">
            <span class="badge badge-category">${escapeHtml(q.category)}</span>
            <span class="badge badge-type">${typeLabel}（${itemCount}問）</span>
          </div>
          <label class="qcard-checkbox-label" title="まとめて演習に追加">
            <input type="checkbox" class="qcard-checkbox" ${isChecked ? "checked" : ""} aria-label="${escapeHtml(q.title)}を選択" />
          </label>
        </div>
        <h2 class="qcard-title">${escapeHtml(q.title)}</h2>
        <div class="qcard-meta">
          <span>学習日: ${record ? escapeHtml(record.lastStudiedDate) : "未学習"}</span>
          <span class="qcard-score ${record && record.lastPercent === 100 ? "perfect" : ""}">
            ${record ? `最新 ${record.lastPercent}%（${record.attempts}回）` : "スタート →"}
          </span>
        </div>
      `;

      const checkboxLabel = card.querySelector(".qcard-checkbox-label");
      const checkbox = card.querySelector(".qcard-checkbox");

      checkboxLabel.addEventListener("click", (e) => {
        e.stopPropagation();
      });

      checkbox.addEventListener("change", (e) => {
        e.stopPropagation();
        if (checkbox.checked) {
          state.checkedQuestionIds.add(q.id);
        } else {
          state.checkedQuestionIds.delete(q.id);
        }
        card.classList.toggle("is-checked", checkbox.checked);
        updateBatchSelectionUI();
      });

      card.addEventListener("click", () => {
        state.batchQueue = [];
        state.batchIndex = 0;
        state.batchResults = [];
        startQuiz(q, null);
      });

      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          state.batchQueue = [];
          state.batchIndex = 0;
          state.batchResults = [];
          startQuiz(q, null);
        }
      });

      questionList.appendChild(card);
    });

    updateBatchSelectionUI();
    showView("home");
  }

  // Batch Mode Setup
  function startBatchQuiz(queueItems) {
    if (!queueItems || queueItems.length === 0) return;
    state.batchQueue = queueItems;
    state.batchIndex = 0;
    state.batchResults = [];
    const first = state.batchQueue[0];
    startQuiz(first.question, first.subsetIds || null);
  }

  function advanceBatch() {
    if (state.batchIndex + 1 < state.batchQueue.length) {
      state.batchIndex += 1;
      const next = state.batchQueue[state.batchIndex];
      startQuiz(next.question, next.subsetIds || null);
    } else {
      renderBatchSummary();
    }
  }

  function renderBatchSummary() {
    const totalCorrect = state.batchResults.reduce((sum, r) => sum + r.correct, 0);
    const totalQuestions = state.batchResults.reduce((sum, r) => sum + r.total, 0);
    const overallPercent = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;
    const wrongQueue = state.batchResults
      .filter((r) => r.wrongIds.length > 0)
      .map((r) => ({ question: r.question, subsetIds: [...r.wrongIds] }));

    summaryEmoji.textContent = overallPercent === 100 ? "🎉" : "📝";
    summaryTotalScore.textContent = `総合スコア: ${totalCorrect} / ${totalQuestions} 問正解（${overallPercent}%）`;
    summaryDate.textContent = `学習日時: ${formatDateTime(new Date())}（全 ${state.batchResults.length} テーマ）`;

    btnBatchRetryWrong.classList.toggle("hidden", wrongQueue.length === 0);
    if (wrongQueue.length > 0) {
      const totalWrongCount = wrongQueue.reduce((sum, item) => sum + item.subsetIds.length, 0);
      btnBatchRetryWrong.textContent = `間違えた ${totalWrongCount} 問だけまとめて復習`;
    }

    summaryDetailList.innerHTML = "";
    state.batchResults.forEach((r) => {
      const item = document.createElement("div");
      item.className = "history-item";
      item.innerHTML = `
        <div>
          <div class="history-item-title">${escapeHtml(r.question.title)}</div>
          <div class="history-item-meta">${escapeHtml(r.question.category)}</div>
        </div>
        <div class="history-score-pill ${r.percent === 100 ? "perfect" : ""}">
          ${r.correct}/${r.total} (${r.percent}%)
        </div>
      `;
      summaryDetailList.appendChild(item);
    });

    showView("batch-summary");
  }

  // Quiz Setup
  function startQuiz(question, subsetIds) {
    state.currentQuestion = question;
    state.activeSubsetIds = subsetIds && subsetIds.length > 0 ? subsetIds : null;
    state.placements = {};
    state.selectedCardId = null;
    state.draggingCardId = null;
    state.checked = false;
    state.wrongIds = [];

    if (question.type === "matching") {
      const activePairs = getActiveMatchingPairs();
      state.poolOrder = shuffle(activePairs.map((p) => p.id));
    } else {
      const activeItems = getActiveCategorizeItems();
      state.poolOrder = shuffle(activeItems.map((item) => item.id));
    }

    renderQuiz();
    showView("quiz");
  }

  function getActiveMatchingPairs() {
    const q = state.currentQuestion;
    if (!state.activeSubsetIds) return q.pairs;
    return q.pairs.filter((p) => state.activeSubsetIds.includes(p.id));
  }

  function getActiveCategorizeItems() {
    const q = state.currentQuestion;
    if (!state.activeSubsetIds) return q.items;
    return q.items.filter((item) => state.activeSubsetIds.includes(item.id));
  }

  function getCardLabel(cardId) {
    const q = state.currentQuestion;
    if (q.type === "matching") {
      const found = q.pairs.find((p) => p.id === cardId);
      return found ? found.term : "";
    }
    const found = q.items.find((i) => i.id === cardId);
    return found ? found.text : "";
  }

  function isCardPlaced(cardId) {
    const q = state.currentQuestion;
    if (q.type === "matching") {
      return Object.values(state.placements).includes(cardId);
    }
    return Boolean(state.placements[cardId]);
  }

  function removeCardFromBoard(cardId) {
    if (state.checked) return;
    const q = state.currentQuestion;
    if (q.type === "matching") {
      Object.keys(state.placements).forEach((slotId) => {
        if (state.placements[slotId] === cardId) {
          delete state.placements[slotId];
        }
      });
    } else {
      delete state.placements[cardId];
    }
    if (state.selectedCardId === cardId) {
      state.selectedCardId = null;
    }
    renderQuizContent();
  }

  function placeCardInMatchingSlot(cardId, slotId) {
    if (state.checked) return;
    // すでに別のスロットに入っていたら外す
    Object.keys(state.placements).forEach((key) => {
      if (state.placements[key] === cardId) {
        delete state.placements[key];
      }
    });
    // 移動先スロットに既存カードがあればプールに戻す（上書き）
    state.placements[slotId] = cardId;
    state.selectedCardId = null;
    renderQuizContent();
  }

  function placeCardInGroup(cardId, groupId) {
    if (state.checked) return;
    state.placements[cardId] = groupId;
    state.selectedCardId = null;
    renderQuizContent();
  }

  // Render Quiz
  function renderQuiz() {
    const q = state.currentQuestion;
    const history = loadHistory();
    const record = history.byQuestion[q.id];

    if (isBatchMode()) {
      quizBatchBadge.textContent = `まとめて演習 ${state.batchIndex + 1} / ${state.batchQueue.length}`;
      quizBatchBadge.classList.remove("hidden");
    } else {
      quizBatchBadge.classList.add("hidden");
    }

    quizCategory.textContent = q.category;
    quizTypeBadge.textContent = q.type === "matching" ? "1対1マッチング" : "グループ振り分け";
    quizRetryBadge.classList.toggle("hidden", !state.activeSubsetIds);
    quizTitle.textContent = q.title;
    quizDescription.textContent = q.description;
    quizLastStudied.textContent = record
      ? `最終学習: ${record.lastStudiedAt}（最新 ${record.lastPercent}% / 累計 ${record.attempts}回）`
      : "最終学習: まだありません";

    resultBanner.classList.add("hidden");
    btnNextBatch.classList.add("hidden");
    btnCheck.disabled = false;
    btnCheck.textContent = "答え合わせ";

    renderQuizContent();
  }

  function renderQuizContent() {
    renderPool();
    if (state.currentQuestion.type === "matching") {
      renderMatchingBoard();
    } else {
      renderCategorizeBoard();
    }
    btnClearSelection.classList.toggle("hidden", !state.selectedCardId);
  }

  function createCardElement(cardId, options = {}) {
    const { placed = false, status = null, feedbackNote = "" } = options;
    const el = document.createElement("div");
    el.className = "drag-card";
    el.dataset.cardId = cardId;
    el.draggable = !state.checked;

    if (state.selectedCardId === cardId) {
      el.classList.add("selected");
    }
    if (status === "correct") {
      el.classList.add("is-correct");
    } else if (status === "wrong") {
      el.classList.add("is-wrong");
    }

    const textWrap = document.createElement("div");
    textWrap.className = "card-text-wrap";

    const labelSpan = document.createElement("span");
    labelSpan.textContent = getCardLabel(cardId);
    textWrap.appendChild(labelSpan);

    if (feedbackNote) {
      const noteSpan = document.createElement("span");
      noteSpan.className = "card-feedback-note";
      noteSpan.textContent = feedbackNote;
      textWrap.appendChild(noteSpan);
    }

    el.appendChild(textWrap);

    if (placed && !state.checked) {
      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "card-remove-btn";
      removeBtn.setAttribute("aria-label", "カードを外す");
      removeBtn.textContent = "×";
      removeBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        removeCardFromBoard(cardId);
      });
      el.appendChild(removeBtn);
    }

    if (!state.checked) {
      // Tap to select
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        state.selectedCardId = state.selectedCardId === cardId ? null : cardId;
        renderQuizContent();
      });

      // Drag events
      el.addEventListener("dragstart", (e) => {
        state.draggingCardId = cardId;
        el.classList.add("dragging");
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", cardId);
      });

      el.addEventListener("dragend", () => {
        state.draggingCardId = null;
        el.classList.remove("dragging");
      });
    }

    return el;
  }

  function renderPool() {
    const unplacedIds = state.poolOrder.filter((id) => !isCardPlaced(id));
    poolCount.textContent = `（残り ${unplacedIds.length} 枚）`;
    cardPool.innerHTML = "";

    if (unplacedIds.length === 0) {
      const msg = document.createElement("div");
      msg.className = "pool-empty-msg";
      msg.textContent = state.checked
        ? "すべてのカードを配置しました。"
        : "すべて配置済みです！「答え合わせ」を押してください。";
      cardPool.appendChild(msg);
    } else {
      unplacedIds.forEach((cardId) => {
        let status = null;
        let feedbackNote = "";
        if (state.checked) {
          status = "wrong";
          if (state.currentQuestion.type === "categorize") {
            const item = state.currentQuestion.items.find((i) => i.id === cardId);
            const group = item && state.currentQuestion.groups.find((g) => g.id === item.groupId);
            if (group) {
              feedbackNote = `未配置 → 正解は「${group.name}」`;
            }
          }
        }
        cardPool.appendChild(createCardElement(cardId, { placed: false, status, feedbackNote }));
      });
    }
  }

  function renderMatchingBoard() {
    const pairs = getActiveMatchingPairs();
    quizBoard.innerHTML = "";

    const list = document.createElement("div");
    list.className = "matching-list";

    pairs.forEach((pair) => {
      const placedCardId = state.placements[pair.id] || null;
      const isCorrect = state.checked && placedCardId === pair.id;
      const isWrong = state.checked && placedCardId !== pair.id;

      const row = document.createElement("div");
      row.className = "matching-row";
      if (isCorrect) row.classList.add("row-correct");
      if (isWrong) row.classList.add("row-wrong");

      const slot = document.createElement("div");
      slot.className = "matching-slot";
      if (placedCardId) slot.classList.add("has-card");
      if (!state.checked && state.selectedCardId) slot.classList.add("can-drop");

      if (placedCardId) {
        slot.appendChild(
          createCardElement(placedCardId, {
            placed: true,
            status: state.checked ? (isCorrect ? "correct" : "wrong") : null
          })
        );
      } else {
        const placeholder = document.createElement("span");
        placeholder.className = "slot-placeholder";
        placeholder.textContent = state.selectedCardId ? "ここをタップして配置" : "ここにドロップ";
        slot.appendChild(placeholder);
      }

      if (!state.checked) {
        slot.addEventListener("click", () => {
          if (state.selectedCardId) {
            placeCardInMatchingSlot(state.selectedCardId, pair.id);
          }
        });

        slot.addEventListener("dragover", (e) => {
          e.preventDefault();
          slot.classList.add("drag-over");
        });

        slot.addEventListener("dragleave", () => {
          slot.classList.remove("drag-over");
        });

        slot.addEventListener("drop", (e) => {
          e.preventDefault();
          slot.classList.remove("drag-over");
          const cardId = e.dataTransfer.getData("text/plain") || state.draggingCardId;
          if (cardId) {
            placeCardInMatchingSlot(cardId, pair.id);
          }
        });
      }

      const defWrap = document.createElement("div");
      const defEl = document.createElement("div");
      defEl.className = "matching-def";
      defEl.textContent = pair.definition;
      defWrap.appendChild(defEl);

      if (isWrong) {
        const reveal = document.createElement("div");
        reveal.className = "answer-reveal";
        reveal.textContent = `正解: ${pair.term}`;
        defWrap.appendChild(reveal);
      }

      row.appendChild(slot);
      row.appendChild(defWrap);
      list.appendChild(row);
    });

    quizBoard.appendChild(list);
  }

  function renderCategorizeBoard() {
    const q = state.currentQuestion;
    const activeItems = getActiveCategorizeItems();
    const groupNameMap = Object.fromEntries(q.groups.map((g) => [g.id, g.name]));

    quizBoard.innerHTML = "";
    const grid = document.createElement("div");
    grid.className = "categorize-grid";

    q.groups.forEach((group) => {
      const box = document.createElement("div");
      box.className = "group-box";
      if (!state.checked && state.selectedCardId) {
        box.classList.add("can-drop");
      }

      const placedItems = activeItems.filter((item) => state.placements[item.id] === group.id);

      const header = document.createElement("div");
      header.className = "group-header";
      header.innerHTML = `
        <h3 class="group-title">${escapeHtml(group.name)}</h3>
        <span class="group-count">${placedItems.length}個</span>
      `;
      box.appendChild(header);

      const itemsContainer = document.createElement("div");
      itemsContainer.className = "group-items";

      if (placedItems.length === 0) {
        const hint = document.createElement("div");
        hint.className = "group-empty-hint";
        hint.textContent = state.selectedCardId
          ? "ここをタップして追加"
          : "ここにカードをドロップ";
        itemsContainer.appendChild(hint);
      } else {
        placedItems.forEach((item) => {
          const isCorrect = state.checked && item.groupId === group.id;
          const isWrong = state.checked && item.groupId !== group.id;
          const note = isWrong ? `→ 正解は「${groupNameMap[item.groupId]}」` : "";
          itemsContainer.appendChild(
            createCardElement(item.id, {
              placed: true,
              status: state.checked ? (isCorrect ? "correct" : "wrong") : null,
              feedbackNote: note
            })
          );
        });
      }

      box.appendChild(itemsContainer);

      if (!state.checked) {
        box.addEventListener("click", () => {
          if (state.selectedCardId) {
            placeCardInGroup(state.selectedCardId, group.id);
          }
        });

        box.addEventListener("dragover", (e) => {
          e.preventDefault();
          box.classList.add("drag-over");
        });

        box.addEventListener("dragleave", () => {
          box.classList.remove("drag-over");
        });

        box.addEventListener("drop", (e) => {
          e.preventDefault();
          box.classList.remove("drag-over");
          const cardId = e.dataTransfer.getData("text/plain") || state.draggingCardId;
          if (cardId) {
            placeCardInGroup(cardId, group.id);
          }
        });
      }

      grid.appendChild(box);
    });

    quizBoard.appendChild(grid);
  }

  // Grading
  function checkAnswers() {
    if (state.checked) return;

    const q = state.currentQuestion;
    let total = 0;
    let correct = 0;
    const wrongIds = [];

    if (q.type === "matching") {
      const pairs = getActiveMatchingPairs();
      total = pairs.length;
      pairs.forEach((pair) => {
        if (state.placements[pair.id] === pair.id) {
          correct++;
        } else {
          wrongIds.push(pair.id);
        }
      });
    } else {
      const items = getActiveCategorizeItems();
      total = items.length;
      items.forEach((item) => {
        if (state.placements[item.id] === item.groupId) {
          correct++;
        } else {
          wrongIds.push(item.id);
        }
      });
    }

    state.checked = true;
    state.selectedCardId = null;
    state.wrongIds = wrongIds;

    const saved = saveAttempt(q, correct, total, Boolean(state.activeSubsetIds));

    // Record batch result (overwrite if retried on the same step)
    if (isBatchMode()) {
      state.batchResults[state.batchIndex] = {
        question: q,
        correct,
        total,
        percent: saved.percent,
        wrongIds: [...wrongIds]
      };
      btnNextBatch.classList.remove("hidden");
      btnNextBatch.textContent = state.batchIndex + 1 < state.batchQueue.length
        ? "次の問題へ →"
        : "まとめ結果を見る →";
    } else {
      btnNextBatch.classList.add("hidden");
    }

    // Update UI
    resultBanner.classList.remove("hidden", "is-perfect", "is-partial");
    const isPerfect = correct === total;
    resultBanner.classList.add(isPerfect ? "is-perfect" : "is-partial");
    resultEmoji.textContent = isPerfect ? "🎉" : "📝";
    resultScoreText.textContent = `${correct} / ${total} 問正解（${saved.percent}%）`;
    resultDateText.textContent = `学習日を記録しました: ${saved.dateTimeStr}`;

    btnRetryWrong.classList.toggle("hidden", wrongIds.length === 0);
    if (wrongIds.length > 0) {
      btnRetryWrong.textContent = `間違えた ${wrongIds.length} 問だけやり直す`;
    }

    const history = loadHistory();
    const record = history.byQuestion[q.id];
    quizLastStudied.textContent = `最終学習: ${record.lastStudiedAt}（最新 ${record.lastPercent}% / 累計 ${record.attempts}回）`;

    btnCheck.disabled = true;
    btnCheck.textContent = "採点済み";

    renderQuizContent();
    resultBanner.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  // History View
  function renderHistory() {
    const history = loadHistory();
    historyList.innerHTML = "";

    if (history.logs.length === 0) {
      historyList.innerHTML = `<div class="empty-state">まだ学習履歴がありません。問題を解いて「答え合わせ」を押すと日付とスコアが記録されます。</div>`;
    } else {
      history.logs.forEach((log) => {
        const item = document.createElement("div");
        item.className = "history-item";
        item.innerHTML = `
          <div>
            <div class="history-item-title">
              ${escapeHtml(log.title)}
              ${log.isRetryMode ? '<span class="badge badge-retry">復習</span>' : ""}
            </div>
            <div class="history-item-meta">📅 ${escapeHtml(log.dateTime)}</div>
          </div>
          <div class="history-score-pill ${log.percent === 100 ? "perfect" : ""}">
            ${log.correctCount}/${log.totalCount} (${log.percent}%)
          </div>
        `;
        historyList.appendChild(item);
      });
    }

    showView("history");
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // Pool dropzone (return card to pool)
  cardPool.addEventListener("dragover", (e) => {
    if (state.checked) return;
    e.preventDefault();
    cardPool.classList.add("drag-over");
  });

  cardPool.addEventListener("dragleave", () => {
    cardPool.classList.remove("drag-over");
  });

  cardPool.addEventListener("drop", (e) => {
    if (state.checked) return;
    e.preventDefault();
    cardPool.classList.remove("drag-over");
    const cardId = e.dataTransfer.getData("text/plain") || state.draggingCardId;
    if (cardId) {
      removeCardFromBoard(cardId);
    }
  });

  cardPool.addEventListener("click", () => {
    if (!state.checked && state.selectedCardId && isCardPlaced(state.selectedCardId)) {
      removeCardFromBoard(state.selectedCardId);
    }
  });

  // Button Events
  document.getElementById("btn-home").addEventListener("click", renderHome);
  document.getElementById("btn-back-home").addEventListener("click", renderHome);
  document.getElementById("btn-history").addEventListener("click", renderHistory);
  document.getElementById("btn-history-back").addEventListener("click", renderHome);
  document.getElementById("btn-summary-home").addEventListener("click", renderHome);
  document.getElementById("btn-batch-finish").addEventListener("click", renderHome);

  document.getElementById("btn-select-all").addEventListener("click", () => {
    getFilteredQuestions().forEach((q) => state.checkedQuestionIds.add(q.id));
    renderHome();
  });

  document.getElementById("btn-deselect-all").addEventListener("click", () => {
    getFilteredQuestions().forEach((q) => state.checkedQuestionIds.delete(q.id));
    renderHome();
  });

  document.getElementById("btn-start-batch").addEventListener("click", () => {
    const data = getData();
    const queue = data
      .filter((q) => state.checkedQuestionIds.has(q.id))
      .map((q) => ({ question: q, subsetIds: null }));
    startBatchQuiz(queue);
  });

  btnNextBatch.addEventListener("click", advanceBatch);

  btnBatchRetryWrong.addEventListener("click", () => {
    const wrongQueue = state.batchResults
      .filter((r) => r.wrongIds.length > 0)
      .map((r) => ({ question: r.question, subsetIds: [...r.wrongIds] }));
    startBatchQuiz(wrongQueue);
  });

  document.getElementById("btn-batch-retry-all").addEventListener("click", () => {
    const retryQueue = state.batchQueue.map((item) => ({
      question: item.question,
      subsetIds: null
    }));
    startBatchQuiz(retryQueue);
  });

  document.getElementById("btn-clear-history").addEventListener("click", () => {
    if (confirm("学習履歴をすべて削除しますか？")) {
      localStorage.removeItem(STORAGE_KEY);
      renderHistory();
    }
  });

  btnClearSelection.addEventListener("click", () => {
    state.selectedCardId = null;
    renderQuizContent();
  });

  btnCheck.addEventListener("click", checkAnswers);

  btnReset.addEventListener("click", () => {
    startQuiz(state.currentQuestion, state.activeSubsetIds);
  });

  btnRetryWrong.addEventListener("click", () => {
    if (state.wrongIds.length > 0) {
      startQuiz(state.currentQuestion, [...state.wrongIds]);
    }
  });

  btnRetryAll.addEventListener("click", () => {
    startQuiz(state.currentQuestion, null);
  });

  // Init
  renderHome();
})();
