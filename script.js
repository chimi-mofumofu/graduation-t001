// ============================
// 要素取得
// ============================
const form = document.getElementById('task-form');
const input = document.getElementById('task-input');
const list = document.getElementById('task-list');

const prioritySelect = document.getElementById('priority-select');
const deadlineInput = document.getElementById('deadline-input');
const categorySelect = document.getElementById('category-select');

const filterSelect = document.getElementById('filter-select');
const todayBtn = document.getElementById('today-filter');
const clearCompletedBtn = document.getElementById('clear-completed');
const sortSelect = document.getElementById('sort-select');
const toggleBtn = document.getElementById('toggle-view');
const calendarContainer = document.getElementById('calendar');

// タスク追加モーダル関連
const openModalBtn = document.getElementById('open-task-modal');
const closeModalBtn = document.getElementById('close-task-modal');
const taskModal = document.getElementById('task-modal');

// 年/月/日ガイド
const deadlineWrapper = document.querySelector('.deadline-wrapper');

// カテゴリ表示用の日本語
const CATEGORY_LABELS = {
  school: '学校',
  work: '仕事',
  private: 'プライベート'
};

// カレンダー優先度色
const PRIORITY_COLORS = {
  high: '#e57373',
  medium: '#f2b544',
  low: '#81c784'
};

// 今日フィルタ
let showingToday = false;

// カレンダーインスタンス
let calendarInstance = null;

// ============================
// モーダル開閉（タスク追加）
// ============================
function openTaskModal() {
  if (!taskModal) return;
  // CSS側の .modal-overlay.is-open と連動
  taskModal.classList.add('is-open');
}

function closeTaskModal() {
  if (!taskModal) return;
  taskModal.classList.remove('is-open');

  // 入力リセット
  if (form) {
    form.reset();
  }
  // 年/月/日ガイドクラスもリセット
  if (deadlineWrapper) {
    deadlineWrapper.classList.remove('has-value');
  }
}

// ボタンとオーバーレイにイベント付与
if (openModalBtn) {
  openModalBtn.addEventListener('click', openTaskModal);
}
if (closeModalBtn) {
  closeModalBtn.addEventListener('click', closeTaskModal);
}
if (taskModal) {
  taskModal.addEventListener('click', (e) => {
    if (e.target === taskModal) {
      closeTaskModal();
    }
  });
}

// ローカル時間で「YYYY-MM-DD」を返すヘルパー
function getTodayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// ============================
// ローカルストレージ保存
// ============================
function saveTasks() {
  const tasks = [];
  const lis = document.querySelectorAll('#task-list li');

  lis.forEach((li) => {
    const titleElem = li.querySelector('.title');
    const deadlineElem = li.querySelector('.deadline');

    const title = titleElem ? titleElem.textContent : '';

    // 優先度の復元
    let priority = 'low';
    if (li.classList.contains('high')) {
      priority = 'high';
    } else if (li.classList.contains('medium')) {
      priority = 'medium';
    }

    // 期限
    let deadline = '';
    if (deadlineElem) {
      deadline = deadlineElem.textContent.replace('期限: ', '');
    }

    const completed = li.classList.contains('completed');
    const category = li.dataset.category || 'private';

    tasks.push({
      title,
      priority,
      deadline,
      completed,
      category
    });
  });

  localStorage.setItem('tasks', JSON.stringify(tasks));
}

// 起動時の復元
function loadTasks() {
  const data = localStorage.getItem('tasks');
  if (!data) return;

  const tasks = JSON.parse(data);
  tasks.forEach((task) => {
    addTask(task.title, task.priority, task.deadline, task.completed, task.category);
  });
}

// ============================
// タスク1個分の生成
// ============================
function addTask(taskText, priority, deadline, completed, category) {
  if (!priority) priority = 'medium';
  if (!category) category = 'private';
  if (completed === undefined) completed = false;

  const li = document.createElement('li');
  li.classList.add('task', priority);
  li.dataset.category = category;
  if (completed) {
    li.classList.add('completed');
  }

  // タイトル
  const titleSpan = document.createElement('span');
  titleSpan.classList.add('title');
  titleSpan.textContent = taskText;

  // カテゴリ
  const categoryTag = document.createElement('span');
  categoryTag.classList.add('category-tag');
  categoryTag.textContent = CATEGORY_LABELS[category] || category;

  // 期限
  let deadlineSpan = null;
  if (deadline) {
    deadlineSpan = document.createElement('small');
    deadlineSpan.classList.add('deadline');
    deadlineSpan.textContent = '期限: ' + deadline;

    const today = new Date();
    const deadlineDate = new Date(deadline + 'T23:59:59');
    const diffDays = Math.floor((deadlineDate - today) / (1000 * 60 * 60 * 24));

    if (deadlineDate < today) {
      li.classList.add('expired');
    } else if (diffDays >= 0 && diffDays <= 3) {
      li.classList.add('near-deadline');
    }
  }

  // タイトルクリックで完了、未完了切り替え
  titleSpan.addEventListener('click', () => {
    li.classList.toggle('completed');
    saveTasks();
    refreshCalendarEvents();
  });

  // 削除
  const deleteBtn = document.createElement('button');
  deleteBtn.textContent = '❌';
  deleteBtn.classList.add('delete-btn');
  deleteBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    li.remove();
    saveTasks();
    refreshCalendarEvents();
  });

  // 編集
  const editBtn = document.createElement('button');
  editBtn.textContent = '✏️';
  editBtn.classList.add('edit-btn');
  editBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const newText = window.prompt('タスクを編集', titleSpan.textContent);
    if (newText !== null) {
      const trimmed = newText.trim();
      if (trimmed !== '') {
        titleSpan.textContent = trimmed;
        saveTasks();
        refreshCalendarEvents();
      }
    }
  });

  // li へ追加
  li.appendChild(titleSpan);
  li.appendChild(categoryTag);
  if (deadlineSpan) {
    li.appendChild(deadlineSpan);
  }
  li.appendChild(deleteBtn);
  li.appendChild(editBtn);

  list.appendChild(li);
}

// ============================
// フォーム送信（タスク追加）
// ============================
if (form) {
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!input) return;

    const text = input.value.trim();
    if (text === '') return;

    const priority = prioritySelect ? prioritySelect.value : 'medium';
    const deadline = deadlineInput ? deadlineInput.value : '';
    const category = categorySelect ? categorySelect.value : 'private';

    addTask(text, priority, deadline, false, category);
    saveTasks();
    refreshCalendarEvents();

    input.value = '';
    if (deadlineInput) {
      deadlineInput.value = '';
    }
    if (deadlineWrapper) {
      deadlineWrapper.classList.remove('has-value');
    }

    closeTaskModal();
  });
}

// ============================
// カテゴリフィルタ
// ============================
if (filterSelect) {
  filterSelect.addEventListener('change', () => {
    const selected = filterSelect.value;
    const lis = document.querySelectorAll('#task-list li');

    lis.forEach((li) => {
      if (selected === 'all' || li.dataset.category === selected) {
        li.style.display = '';
      } else {
        li.style.display = 'none';
      }
    });
  });
}

// ============================
// 検索（タイトル、カテゴリ）
// ============================
function initSearch() {
  const searchInput = document.getElementById('search-input');
  if (!searchInput) return;

  searchInput.addEventListener('input', () => {
    const keyword = searchInput.value.toLowerCase();
    const lis = document.querySelectorAll('#task-list li');

    lis.forEach((li) => {
      const titleElem = li.querySelector('.title');
      const categoryTagElem = li.querySelector('.category-tag');

      const text = titleElem ? titleElem.textContent.toLowerCase() : '';
      const categoryKey = (li.dataset.category || '').toLowerCase();
      const categoryLabel = categoryTagElem ? categoryTagElem.textContent.toLowerCase() : '';

      if (
        text.indexOf(keyword) !== -1 ||
        categoryKey.indexOf(keyword) !== -1 ||
        categoryLabel.indexOf(keyword) !== -1
      ) {
        li.style.display = '';
      } else {
        li.style.display = 'none';
      }
    });
  });
}

// ============================
// 完了タスク全削除
// ============================
if (clearCompletedBtn) {
  clearCompletedBtn.addEventListener('click', () => {
    const completedLis = document.querySelectorAll('#task-list li.completed');
    completedLis.forEach((li) => {
      li.remove();
    });
    saveTasks();
    refreshCalendarEvents();
  });
}

// ============================
// 並び替え
// ============================
if (sortSelect) {
  sortSelect.addEventListener('change', () => {
    const sortType = sortSelect.value;
    const lis = Array.from(document.querySelectorAll('#task-list li'));

    if (sortType === 'priority') {
      const order = { high: 3, medium: 2, low: 1 };
      lis.sort((a, b) => {
        const pa = a.classList.contains('high')
          ? 'high'
          : a.classList.contains('medium')
          ? 'medium'
          : 'low';

        const pb = b.classList.contains('high')
          ? 'high'
          : b.classList.contains('medium')
          ? 'medium'
          : 'low';

        return order[pb] - order[pa];
      });
    } else if (sortType === 'incomplete-first') {
      lis.sort((a, b) => {
        const aCompleted = a.classList.contains('completed') ? 1 : 0;
        const bCompleted = b.classList.contains('completed') ? 1 : 0;
        return aCompleted - bCompleted;
      });
    } else if (sortType === 'created') {
      // 作成順は一旦全部消して再ロード
      list.innerHTML = '';
      loadTasks();
      refreshCalendarEvents();
      return;
    }

    list.innerHTML = '';
    lis.forEach((li) => {
      list.appendChild(li);
    });
    saveTasks();
    refreshCalendarEvents();
  });
}

// ============================
// カレンダー関連
// ============================
function createCalendarEvents(filterDate) {
  const events = [];
  const lis = document.querySelectorAll('#task-list li');

  lis.forEach((li) => {
    const titleElem = li.querySelector('.title');
    const deadlineElem = li.querySelector('.deadline');

    if (!deadlineElem) return;

    const title = titleElem ? titleElem.textContent : '';
    const deadlineText = deadlineElem.textContent.replace('期限: ', '');

    if (filterDate && deadlineText !== filterDate) {
      return;
    }

    let priority = 'low';
    if (li.classList.contains('high')) {
      priority = 'high';
    } else if (li.classList.contains('medium')) {
      priority = 'medium';
    }

    const color = PRIORITY_COLORS[priority] || PRIORITY_COLORS.low;

    events.push({
      title,
      start: deadlineText,
      color
    });
  });

  return events;
}

function updateCalendarEvents(filterDate) {
  if (!calendarContainer) return;
  if (typeof FullCalendar === 'undefined') return;

  if (!calendarInstance) {
    calendarInstance = new FullCalendar.Calendar(calendarContainer, {
      initialView: 'dayGridMonth',
      locale: 'ja',
      height: 'auto',
      headerToolbar: {
        left: 'prev,next today',
        center: 'title',
        right: ''
      },
      events: []
    });
    calendarInstance.render();
  }

  const events = createCalendarEvents(filterDate || null);

  calendarInstance.removeAllEvents();
  calendarInstance.addEventSource(events);

  setTimeout(() => {
    calendarInstance.updateSize();
  }, 0);
}

function refreshCalendarEvents() {
  const filterDate = showingToday
    ? getTodayISO()
    : null;
  updateCalendarEvents(filterDate);
}

// ============================
// リスト / カレンダー切り替え
// ============================
function initToggleView() {
  if (!toggleBtn || !calendarContainer || !list) return;

  let calendarVisible = false;
  calendarContainer.style.display = 'none';
  toggleBtn.textContent = '📅 カレンダー表示に切り替え';

  toggleBtn.addEventListener('click', () => {
    calendarVisible = !calendarVisible;

    if (calendarVisible) {
      list.style.display = 'none';
      calendarContainer.style.display = 'block';
      toggleBtn.textContent = '📝 リスト表示に切り替え';

      const filterDate = showingToday
      ? getTodayISO()
        : null;
      updateCalendarEvents(filterDate);
    } else {
      list.style.display = 'block';
      calendarContainer.style.display = 'none';
      toggleBtn.textContent = '📅 カレンダー表示に切り替え';
    }
  });
}

// ============================
// 今日のタスク表示ボタン
// ============================
function initTodayFilter() {
  if (!todayBtn) return;

  todayBtn.addEventListener('click', () => {
    const todayISO = getTodayISO();


    // すべて→今日
    if (!showingToday) {
      showingToday = true;
      todayBtn.textContent = 'すべて表示';

      const lis = document.querySelectorAll('#task-list li');
      lis.forEach((li) => {
        const deadlineElem = li.querySelector('.deadline');
        const deadlineText = deadlineElem
          ? deadlineElem.textContent.replace('期限: ', '')
          : '';

        li.style.display = (deadlineText === todayISO) ? '' : 'none';
      });

      updateCalendarEvents(todayISO);
      if (calendarInstance) {
        calendarInstance.gotoDate(todayISO);
      }
      return;
    }

    // 今日→すべて
    showingToday = false;
    todayBtn.textContent = '今日のタスクを表示';

    const lis = document.querySelectorAll('#task-list li');
    lis.forEach((li) => {
      li.style.display = '';
    });

    updateCalendarEvents(null);
    if (calendarInstance) {
      calendarInstance.gotoDate(new Date());
    }
  });
}

// ============================
// 期限入力の「年/月/日」ガイド
// ============================
if (deadlineInput && deadlineWrapper) {
  function updateDeadlinePlaceholder() {
    if (deadlineInput.value) {
      deadlineWrapper.classList.add('has-value');
    } else {
      deadlineWrapper.classList.remove('has-value');
    }
  }

  updateDeadlinePlaceholder();
  deadlineInput.addEventListener('change', updateDeadlinePlaceholder);
  deadlineInput.addEventListener('input', updateDeadlinePlaceholder);
}

// ============================
// 説明モーダル（ヘルプ）
// ============================
const helpBtn = document.getElementById('help-btn');
const helpModal = document.getElementById('help-modal');
const closeHelp = document.getElementById('close-help');

function openHelpModal() {
  if (!helpModal) return;
  helpModal.style.display = 'flex';   // help-overlay は flex 前提
}

function closeHelpModal() {
  if (!helpModal) return;
  helpModal.style.display = 'none';
}

if (helpBtn && helpModal && closeHelp) {
  helpBtn.addEventListener('click', openHelpModal);
  closeHelp.addEventListener('click', closeHelpModal);

  // オーバーレイ外クリックで閉じる
  window.addEventListener('click', (e) => {
    if (e.target === helpModal) {
      closeHelpModal();
    }
  });
}

// ============================
// 起動時処理
// ============================
window.addEventListener('load', () => {
  loadTasks();
  initSearch();
  initToggleView();
  initTodayFilter();
  refreshCalendarEvents();

  // 起動時に説明を表示
  openHelpModal();
});
