const STORAGE_TYPES = 'reservation-types';
const STORAGE_SLOTS = 'reservation-slots';
const STORAGE_RESERVATIONS = 'reservation-list';
const STORAGE_ADMIN_PW = 'admin-password';
const DEFAULT_ADMIN_PW = 'admin123';

let reservationTypes = loadData(STORAGE_TYPES) || [];
let slots = loadData(STORAGE_SLOTS) || [];
let reservations = loadData(STORAGE_RESERVATIONS) || [];
let userCalendarMonth = new Date();
let selectedDate = getTodayStr();
let bulkFormInitialized = false;

function loadData(key) {
  try {
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : null;
  } catch {
    return null;
  }
}

function saveData(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
}

function getTodayStr() {
  return new Date().toISOString().slice(0, 10);
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = String(text);
  return div.innerHTML;
}

// ========== 認証 ==========
function getAdminPassword() {
  return localStorage.getItem(STORAGE_ADMIN_PW) || DEFAULT_ADMIN_PW;
}

function setAdminPassword(pw) {
  localStorage.setItem(STORAGE_ADMIN_PW, pw);
}

function showScreen(screenId) {
  document.querySelectorAll('.screen').forEach(s => s.style.display = 'none');
  const el = document.getElementById(screenId);
  if (el) el.style.display = 'block';
}

// ========== ログイン画面 ==========
document.getElementById('loginUser').addEventListener('click', () => {
  showScreen('userScreen');
  initUserScreen();
});

document.getElementById('loginAdmin').addEventListener('click', () => {
  document.getElementById('adminPasswordForm').style.display = 'block';
});

document.getElementById('adminLoginCancel').addEventListener('click', () => {
  document.getElementById('adminPasswordForm').style.display = 'none';
  document.getElementById('adminPasswordInput').value = '';
});

document.getElementById('adminLoginConfirm').addEventListener('click', () => {
  const input = document.getElementById('adminPasswordInput').value;
  if (input === getAdminPassword()) {
    document.getElementById('adminPasswordForm').style.display = 'none';
    document.getElementById('adminPasswordInput').value = '';
    showScreen('adminScreen');
    initAdminScreen();
  } else {
    alert('パスワードが正しくありません');
  }
});

// ========== 管理者画面 ==========
function initAdminScreen() {
  renderTypes();
  renderSchedule();
  renderReservations();
  populateSlotTypeSelect();
  initBulkForm();
  switchAdminTab('types');
}

document.getElementById('adminLogout').addEventListener('click', () => {
  showScreen('loginScreen');
});

document.querySelectorAll('.admin-tabs .tab').forEach(tab => {
  tab.addEventListener('click', () => switchAdminTab(tab.dataset.tab));
});

function switchAdminTab(tabId) {
  document.querySelectorAll('.admin-tabs .tab').forEach(t => t.classList.remove('active'));
  document.querySelector(`.tab[data-tab="${tabId}"]`).classList.add('active');
  document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
  document.getElementById(`tab${tabId.charAt(0).toUpperCase() + tabId.slice(1)}`).classList.add('active');
}

// 予約の種類
document.getElementById('addTypeForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = document.getElementById('typeName').value.trim();
  const duration = parseInt(document.getElementById('typeDuration').value, 10);
  if (!name || !duration) return;
  reservationTypes.push({
    id: Date.now().toString(),
    name,
    duration
  });
  saveData(STORAGE_TYPES, reservationTypes);
  document.getElementById('typeName').value = '';
  document.getElementById('typeDuration').value = '';
  renderTypes();
  populateSlotTypeSelect();
});

function renderTypes() {
  const list = document.getElementById('typeList');
  if (reservationTypes.length === 0) {
    list.innerHTML = '<p class="empty-msg">予約の種類がありません。追加してください。</p>';
    return;
  }
  list.innerHTML = reservationTypes.map(t => `
    <li class="list-item">
      <span>${escapeHtml(t.name)} (${t.duration}分)</span>
      <button type="button" class="btn-delete" data-id="${t.id}">削除</button>
    </li>
  `).join('');
  list.querySelectorAll('.btn-delete').forEach(btn => {
    btn.addEventListener('click', () => {
      if (confirm('削除しますか？')) {
        reservationTypes = reservationTypes.filter(t => t.id !== btn.dataset.id);
        slots = slots.filter(s => s.typeId !== btn.dataset.id);
        saveData(STORAGE_TYPES, reservationTypes);
        saveData(STORAGE_SLOTS, slots);
        renderTypes();
        renderSchedule();
        populateSlotTypeSelect();
      }
    });
  });
}

function populateSlotTypeSelect() {
  const options = '<option value="">予約の種類を選択</option>' +
    reservationTypes.map(t => `<option value="${t.id}">${escapeHtml(t.name)}</option>`).join('');
  document.getElementById('slotType').innerHTML = options;
  document.getElementById('bulkSlotType').innerHTML = options;
}

function addBulkRow(containerId, inputClass, inputType) {
  const container = document.getElementById(containerId);
  const row = document.createElement('div');
  row.className = 'bulk-input-row';
  row.innerHTML = `
    <input type="${inputType}" class="input ${inputClass}">
    <button type="button" class="btn-icon btn-remove" title="削除">×</button>
  `;
  row.querySelector('.btn-remove').addEventListener('click', () => row.remove());
  container.appendChild(row);
}

function initBulkForm() {
  if (bulkFormInitialized) return;
  bulkFormInitialized = true;
  document.getElementById('addBulkDate').addEventListener('click', () => {
    addBulkRow('bulkDatesContainer', 'input-date bulk-date', 'date');
  });
  document.getElementById('addBulkTime').addEventListener('click', () => {
    addBulkRow('bulkTimesContainer', 'input-time bulk-time', 'time');
  });
  document.getElementById('bulkDatesContainer').addEventListener('click', (e) => {
    if (e.target.classList.contains('btn-remove')) {
      const container = document.getElementById('bulkDatesContainer');
      if (container.querySelectorAll('.bulk-input-row').length > 1) e.target.closest('.bulk-input-row').remove();
    }
  });
  document.getElementById('bulkTimesContainer').addEventListener('click', (e) => {
    if (e.target.classList.contains('btn-remove')) {
      const container = document.getElementById('bulkTimesContainer');
      if (container.querySelectorAll('.bulk-input-row').length > 1) e.target.closest('.bulk-input-row').remove();
    }
  });
}

// スケジュール
document.getElementById('addSlotForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const date = document.getElementById('slotDate').value;
  const time = document.getElementById('slotTime').value;
  const typeId = document.getElementById('slotType').value;
  const capacity = parseInt(document.getElementById('slotCapacity').value, 10) || 1;
  if (!date || !time || !typeId) return;
  slots.push({
    id: Date.now().toString(),
    date,
    time,
    typeId,
    capacity
  });
  saveData(STORAGE_SLOTS, slots);
  document.getElementById('slotDate').value = '';
  document.getElementById('slotTime').value = '';
  document.getElementById('slotCapacity').value = '1';
  renderSchedule();
});

document.getElementById('addBulkSlotForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const typeId = document.getElementById('bulkSlotType').value;
  const capacity = parseInt(document.getElementById('bulkSlotCapacity').value, 10) || 1;
  if (!typeId) return;
  const dates = [...document.querySelectorAll('.bulk-date')].map(i => i.value).filter(Boolean);
  const times = [...document.querySelectorAll('.bulk-time')].map(i => i.value).filter(Boolean);
  if (dates.length === 0 || times.length === 0) {
    alert('日付と時間を少なくとも1つずつ入力してください。');
    return;
  }
  const baseId = Date.now();
  let count = 0;
  for (const date of dates) {
    for (const time of times) {
      slots.push({
        id: `${baseId}-${count}`,
        date,
        time,
        typeId,
        capacity
      });
      count++;
    }
  }
  saveData(STORAGE_SLOTS, slots);
  const dateRows = document.querySelectorAll('#bulkDatesContainer .bulk-input-row');
  dateRows.forEach((row, idx) => { if (idx > 0) row.remove(); });
  const timeRows = document.querySelectorAll('#bulkTimesContainer .bulk-input-row');
  timeRows.forEach((row, idx) => { if (idx > 0) row.remove(); });
  document.querySelector('.bulk-date').value = '';
  document.querySelector('.bulk-time').value = '';
  document.getElementById('bulkSlotCapacity').value = '1';
  renderSchedule();
  alert(`${count}件のスロットを追加しました。`);
});

function getReservationCount(slotId) {
  return reservations.filter(r => r.slotId === slotId).length;
}

function renderSchedule() {
  const container = document.getElementById('scheduleList');
  const sorted = [...slots].sort((a, b) => {
    const d = a.date.localeCompare(b.date);
    return d !== 0 ? d : a.time.localeCompare(b.time);
  });
  if (sorted.length === 0) {
    container.innerHTML = '<p class="empty-msg">スケジュールがありません。</p>';
    return;
  }
  container.innerHTML = sorted.map(slot => {
    const type = reservationTypes.find(t => t.id === slot.typeId);
    const count = getReservationCount(slot.id);
    return `
      <div class="schedule-item">
        <span>${slot.date} ${slot.time} - ${type ? type.name : '-'} (${count}/${slot.capacity}人)</span>
        <button type="button" class="btn-delete" data-slot-id="${slot.id}">削除</button>
      </div>
    `;
  }).join('');
  container.querySelectorAll('.btn-delete').forEach(btn => {
    btn.addEventListener('click', () => {
      if (confirm('このスロットを削除しますか？予約も削除されます。')) {
        const slotId = btn.dataset.slotId;
        slots = slots.filter(s => s.id !== slotId);
        reservations = reservations.filter(r => r.slotId !== slotId);
        saveData(STORAGE_SLOTS, slots);
        saveData(STORAGE_RESERVATIONS, reservations);
        renderSchedule();
        renderReservations();
      }
    });
  });
}

// 予約状況
function renderReservations() {
  const container = document.getElementById('reservationList');
  const sorted = [...reservations].sort((a, b) => {
    const slotA = slots.find(s => s.id === a.slotId);
    const slotB = slots.find(s => s.id === b.slotId);
    if (!slotA || !slotB) return 0;
    const d = slotA.date.localeCompare(slotB.date);
    return d !== 0 ? d : slotA.time.localeCompare(slotB.time);
  });
  if (sorted.length === 0) {
    container.innerHTML = '<p class="empty-msg">予約がありません。</p>';
    return;
  }
  container.innerHTML = sorted.map(r => {
    const slot = slots.find(s => s.id === r.slotId);
    const type = slot ? reservationTypes.find(t => t.id === slot.typeId) : null;
    const dateStr = slot ? `${slot.date} ${slot.time}` : '-';
    const typeName = type ? type.name : '-';
    return `
      <div class="reservation-item">
        <div>
          <strong>${escapeHtml(r.name)}</strong> (${r.age}歳)<br>
          <span class="muted">${dateStr} - ${typeName}</span>
        </div>
        <button type="button" class="btn-delete" data-res-id="${r.id}">削除</button>
      </div>
    `;
  }).join('');
  container.querySelectorAll('.btn-delete').forEach(btn => {
    btn.addEventListener('click', () => {
      if (confirm('この予約をキャンセルしますか？')) {
        reservations = reservations.filter(r => r.id !== btn.dataset.resId);
        saveData(STORAGE_RESERVATIONS, reservations);
        renderReservations();
        renderSchedule();
      }
    });
  });
}

// ========== 利用者画面 ==========
function initUserScreen() {
  selectedDate = getTodayStr();
  userCalendarMonth = new Date();
  renderUserCalendar();
  renderUserSlots();
}

document.getElementById('userLogout').addEventListener('click', () => {
  showScreen('loginScreen');
});

document.getElementById('userPrevMonth').addEventListener('click', () => {
  userCalendarMonth.setMonth(userCalendarMonth.getMonth() - 1);
  renderUserCalendar();
});

document.getElementById('userNextMonth').addEventListener('click', () => {
  userCalendarMonth.setMonth(userCalendarMonth.getMonth() + 1);
  renderUserCalendar();
});

function formatDisplayDate(dateStr) {
  const d = new Date(dateStr + 'T12:00:00');
  const today = getTodayStr();
  if (dateStr === today) return '今日';
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (dateStr === tomorrow.toISOString().slice(0, 10)) return '明日';
  return `${d.getMonth() + 1}月${d.getDate()}日 (${['日','月','火','水','木','金','土'][d.getDay()]})`;
}

function renderUserCalendar() {
  const year = userCalendarMonth.getFullYear();
  const month = userCalendarMonth.getMonth();
  document.getElementById('userCalendarTitle').textContent = `${year}年${month + 1}月`;
  document.getElementById('userSectionDate').textContent = formatDisplayDate(selectedDate);

  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const startPadding = firstDay.getDay();
  const daysInMonth = lastDay.getDate();

  const datesWithSlots = new Set(
    slots.filter(s => s.date >= getTodayStr()).map(s => s.date)
  );

  let html = '';
  for (let i = 0; i < startPadding; i++) {
    html += '<span class="calendar-day empty"></span>';
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const hasSlots = datesWithSlots.has(dateStr);
    const isSelected = dateStr === selectedDate;
    const isToday = dateStr === getTodayStr();
    const isPast = dateStr < getTodayStr();
    html += `<button type="button" class="calendar-day ${hasSlots ? 'has-tasks' : ''} ${isSelected ? 'selected' : ''} ${isToday ? 'today' : ''} ${isPast ? 'past' : ''}" data-date="${dateStr}">${d}</button>`;
  }
  document.getElementById('userCalendarDays').innerHTML = html;
}

document.getElementById('userCalendarDays').addEventListener('click', (e) => {
  const btn = e.target.closest('.calendar-day[data-date]');
  if (btn) {
    selectedDate = btn.dataset.date;
    document.getElementById('userSectionDate').textContent = formatDisplayDate(selectedDate);
    renderUserCalendar();
    renderUserSlots();
  }
});

function renderUserSlots() {
  const container = document.getElementById('userSlots');
  const availableSlots = slots.filter(s => {
    if (s.date !== selectedDate || s.date < getTodayStr()) return false;
    return getReservationCount(s.id) < s.capacity;
  });
  availableSlots.sort((a, b) => a.time.localeCompare(b.time));

  if (availableSlots.length === 0) {
    container.innerHTML = `<p class="empty-msg">${selectedDate >= getTodayStr() ? 'この日は予約可能な枠がありません。' : ''}</p>`;
    return;
  }

  container.innerHTML = availableSlots.map(slot => {
    const type = reservationTypes.find(t => t.id === slot.typeId);
    const count = getReservationCount(slot.id);
    const remaining = slot.capacity - count;
    return `
      <div class="slot-card" data-slot-id="${slot.id}">
        <div class="slot-info">
          <span class="slot-time">${slot.time}</span>
          <span class="slot-type">${type ? escapeHtml(type.name) : '-'} (残り${remaining}名)</span>
        </div>
        <button type="button" class="btn-book">予約する</button>
      </div>
    `;
  }).join('');

  container.querySelectorAll('.slot-card').forEach(card => {
    const slotId = card.dataset.slotId;
    const slot = slots.find(s => s.id === slotId);
    const type = slot ? reservationTypes.find(t => t.id === slot.typeId) : null;
    card.querySelector('.btn-book').addEventListener('click', () => {
      document.getElementById('bookingSlotId').value = slotId;
      document.getElementById('modalSlotInfo').textContent = `${slot.date} ${slot.time} - ${type ? type.name : '-'}`;
      document.getElementById('bookingName').value = '';
      document.getElementById('bookingAge').value = '';
      document.getElementById('bookingModal').style.display = 'flex';
    });
  });
}

// 予約モーダル
document.getElementById('bookingForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const slotId = document.getElementById('bookingSlotId').value;
  const name = document.getElementById('bookingName').value.trim();
  const age = document.getElementById('bookingAge').value;
  if (!name || !age) return;
  reservations.push({
    id: Date.now().toString(),
    slotId,
    name,
    age: parseInt(age, 10),
    createdAt: new Date().toISOString()
  });
  saveData(STORAGE_RESERVATIONS, reservations);
  document.getElementById('bookingModal').style.display = 'none';
  renderUserSlots();
  alert('予約が完了しました。');
});

document.getElementById('bookingCancel').addEventListener('click', () => {
  document.getElementById('bookingModal').style.display = 'none';
});

// 初回表示
showScreen('loginScreen');
