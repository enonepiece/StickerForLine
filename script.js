/**
 * LINE 貼圖轉換工具 — 核心邏輯
 * 純前端 Canvas API 圖片處理
 */

'use strict';

// ══════════════════════════════════════════
//  1. 設定 & 狀態
// ══════════════════════════════════════════

/** LINE 官方貼圖尺寸預設 */
const STICKER_PRESETS = {
  sticker: { w: 370, h: 320, label: '靜態貼圖本體', maxKB: 1024 },
  main:    { w: 240, h: 240, label: '主圖 (Main)',   maxKB: 1024 },
  tab:     { w: 96,  h: 74,  label: '標籤圖 (Tab)',  maxKB: 1024 },
  emoji:   { w: 180, h: 180, label: '表情貼 (Emoji)',maxKB: 1024 },
  custom:  { w: 370, h: 320, label: '自訂尺寸',      maxKB: 1024 },
};

/** 應用狀態 */
const state = {
  /** @type {ImageItem[]} */
  items: [],
  nextId: 0,
};

/**
 * @typedef {Object} ImageItem
 * @property {number}  id          唯一 ID
 * @property {File}    file        原始 File 物件
 * @property {string}  origUrl     原始圖片 ObjectURL
 * @property {string|null} outUrl  轉換後 ObjectURL
 * @property {number|null} outKB   轉換後大小 (KB)
 * @property {number|null} outW    轉換後寬
 * @property {number|null} outH    轉換後高
 * @property {'pending'|'processing'|'done'|'error'} status
 * @property {boolean} selected
 */

// ══════════════════════════════════════════
//  2. DOM 查詢
// ══════════════════════════════════════════

const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

const els = {
  fileInput:       $('#file-input'),
  uploadZone:      $('#upload-zone'),
  uploadBtnClick:  $('#upload-btn-click'),
  stickerType:     $('#sticker-type'),
  customSizeGroup: $('#custom-size-group'),
  customW:         $('#custom-w'),
  customH:         $('#custom-h'),
  paddingRange:    $('#padding-range'),
  paddingVal:      $('#padding-val'),
  bgColorGroup:    $('#bg-color-group'),
  bgColor:         $('#bg-color'),
  bgColorHex:      $('#bg-color-hex'),
  evenSnap:        $('#even-snap'),
  autoRename:      $('#auto-rename'),
  previewGrid:     $('#preview-grid'),
  previewCount:    $('#preview-count'),
  statCount:       $('#stat-count'),
  statOkCount:     $('#stat-ok-count'),
  statWarnCount:   $('#stat-warn-count'),
  statZipSize:     $('#stat-zip-size'),
  btnConvertAll:   $('#btn-convert-all'),
  btnDownloadZip:  $('#btn-download-zip'),
  btnSelectAll:    $('#btn-select-all'),
  btnClearAll:     $('#btn-clear-all'),
  quickSticker:    $('#quick-sticker'),
  quickSet:        $('#quick-set'),
  toastContainer:  $('#toast-container'),
};

// ══════════════════════════════════════════
//  3. 設定讀取
// ══════════════════════════════════════════

function getConfig() {
  const type = els.stickerType.value;
  const preset = STICKER_PRESETS[type];
  let targetW = preset.w;
  let targetH = preset.h;

  if (type === 'custom') {
    targetW = parseInt(els.customW.value) || 370;
    targetH = parseInt(els.customH.value) || 320;
  }

  if (els.evenSnap.checked) {
    targetW = targetW % 2 === 0 ? targetW : targetW + 1;
    targetH = targetH % 2 === 0 ? targetH : targetH + 1;
  }

  const padding = parseInt(els.paddingRange.value) || 0;
  const fitMode = document.querySelector('input[name="fit-mode"]:checked').value;
  const bgMode  = document.querySelector('input[name="bg-mode"]:checked').value;
  const bgColor = bgMode === 'white' ? '#ffffff'
                : bgMode === 'custom' ? els.bgColor.value
                : null; // transparent

  return { type, targetW, targetH, padding, fitMode, bgColor, maxKB: preset.maxKB };
}

// ══════════════════════════════════════════
//  4. 圖片轉換核心（Canvas API）
// ══════════════════════════════════════════

/**
 * 將 ImageBitmap 繪製到 Canvas，返回 Blob
 * @param {ImageBitmap} bitmap
 * @param {ReturnType<getConfig>} cfg
 * @returns {Promise<Blob>}
 */
async function processImageBitmap(bitmap, cfg) {
  const { targetW, targetH, padding, fitMode, bgColor } = cfg;

  const canvas = document.createElement('canvas');
  canvas.width  = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');

  // 1. 背景
  if (bgColor) {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, targetW, targetH);
  } else {
    ctx.clearRect(0, 0, targetW, targetH);
  }

  // 2. 計算繪製區域（扣掉 padding）
  const drawAreaW = targetW - padding * 2;
  const drawAreaH = targetH - padding * 2;

  if (drawAreaW <= 0 || drawAreaH <= 0) {
    // padding 太大，直接回傳空白
    return await canvasToBlob(canvas);
  }

  const srcW = bitmap.width;
  const srcH = bitmap.height;

  let dx, dy, dw, dh;
  let sx = 0, sy = 0, sw = srcW, sh = srcH;

  if (fitMode === 'contain') {
    // 等比縮放，圖案完整顯示在 drawArea 內，置中
    const scale = Math.min(drawAreaW / srcW, drawAreaH / srcH);
    dw = Math.round(srcW * scale);
    dh = Math.round(srcH * scale);
    dx = padding + Math.round((drawAreaW - dw) / 2);
    dy = padding + Math.round((drawAreaH - dh) / 2);
  } else {
    // cover：裁切填滿 drawArea
    const scale = Math.max(drawAreaW / srcW, drawAreaH / srcH);
    dx = padding;
    dy = padding;
    dw = drawAreaW;
    dh = drawAreaH;
    // 計算 source crop
    sw = drawAreaW / scale;
    sh = drawAreaH / scale;
    sx = (srcW - sw) / 2;
    sy = (srcH - sh) / 2;
  }

  ctx.drawImage(bitmap, sx, sy, sw, sh, dx, dy, dw, dh);

  return await canvasToBlob(canvas);
}

/**
 * Canvas → PNG Blob
 * @param {HTMLCanvasElement} canvas
 * @returns {Promise<Blob>}
 */
function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(new Error('Canvas toBlob 失敗'));
    }, 'image/png');
  });
}

/**
 * 轉換單張圖片
 * @param {ImageItem} item
 * @param {ReturnType<getConfig>} cfg
 */
async function convertItem(item, cfg) {
  item.status = 'processing';
  renderCard(item);

  try {
    const bitmap = await createImageBitmap(item.file);
    const blob   = await processImageBitmap(bitmap, cfg);
    bitmap.close();

    // 釋放舊的 outUrl
    if (item.outUrl) URL.revokeObjectURL(item.outUrl);

    item.outUrl = URL.createObjectURL(blob);
    item.outKB  = blob.size / 1024;
    item.outW   = cfg.targetW;
    item.outH   = cfg.targetH;
    item.status = 'done';
  } catch (err) {
    console.error('轉換失敗:', item.file.name, err);
    item.status = 'error';
  }

  renderCard(item);
}

// ══════════════════════════════════════════
//  5. 批次轉換
// ══════════════════════════════════════════

async function convertAll() {
  if (state.items.length === 0) return;

  const cfg = getConfig();
  els.btnConvertAll.disabled = true;
  els.btnDownloadZip.disabled = true;

  const toProcess = state.items.filter(i => i.status !== 'done');
  const total = toProcess.length || state.items.length;
  const targets = toProcess.length > 0 ? toProcess : [...state.items];

  const toast = showToast('⚡ 批次轉換中…', 0);

  for (let i = 0; i < targets.length; i++) {
    updateToast(toast, `⚡ 轉換中 (${i + 1} / ${targets.length})`, ((i + 1) / targets.length) * 100, targets[i].file.name);
    await convertItem(targets[i], cfg);
    updateStats();
    // 讓 UI 有機會更新
    await nextFrame();
  }

  hideToast(toast);
  showToast('✅ 轉換完成！', 3000, `共 ${targets.length} 張圖片已處理`);

  els.btnConvertAll.disabled = false;
  els.btnDownloadZip.disabled = false;
  updateStats();
}

// ══════════════════════════════════════════
//  6. ZIP 下載
// ══════════════════════════════════════════

async function downloadZip() {
  const done = state.items.filter(i => i.status === 'done' && i.outUrl);
  if (done.length === 0) {
    showToast('⚠️ 尚無可下載的圖片', 2500, '請先執行批次轉換');
    return;
  }

  els.btnDownloadZip.disabled = true;
  const toast = showToast('📦 打包 ZIP 中…', 0);

  try {
    const zip = new JSZip();
    const useRename = els.autoRename.checked;
    const type = els.stickerType.value;
    let packed = 0;

    // main / tab 通常只有 1 張，若有多張需警告
    if (useRename && (type === 'main' || type === 'tab') && done.length > 1) {
      showToast(`⚠️ ${type === 'main' ? '主圖' : '標籤圖'}偵測到多張`, 4000,
        `LINE 每組只接受 1 個 ${type}.png，已自動加後綴區分`);
    }

    // 依照 state.items 的原始上傳順序遍歷，確保檔名編號 = 上傳順序
    for (let i = 0; i < state.items.length; i++) {
      const item = state.items[i];
      if (item.status !== 'done' || !item.outUrl) continue;

      const resp = await fetch(item.outUrl);
      const blob = await resp.blob();
      // 使用穩定的 uploadIndex，删除圖片後編號不偏移
      const name = useRename
        ? getOutputName(item.uploadIndex, type, packed)
        : item.file.name.replace(/\.[^.]+$/, '') + '_line.png';
      zip.file(name, blob);
      packed++;
      updateToast(toast, `📦 打包中 (${packed} / ${done.length})`, (packed / done.length) * 100, name);
    }

    const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
    const zipKB = zipBlob.size / 1024;

    if (zipKB > 60 * 1024) {
      showToast('⚠️ ZIP 超過 60MB 限制', 4000, `目前大小：${(zipKB / 1024).toFixed(1)} MB，LINE 上傳限制為 60 MB`);
    }

    triggerDownload(zipBlob, 'line_stickers.zip');
    hideToast(toast);
    showToast('✅ ZIP 下載完成！', 3000, `${done.length} 張圖片 · ${formatSize(zipBlob.size)}`);
  } catch (err) {
    console.error('ZIP 生成失敗:', err);
    hideToast(toast);
    showToast('❌ ZIP 生成失敗', 3000, err.message);
  }

  els.btnDownloadZip.disabled = false;
}

/** 觸發瀏覽器下載 */
function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/**
 * 根據下拉選單類型決定輸出檔名
 * @param {number} uploadIndex  - 該圖片在 state.items 的原始索引（0-based）
 * @param {string} type         - 貼圖類型 ('sticker'|'main'|'tab'|'emoji'|'custom')
 * @param {number} [packedCount=0] - 已打包的數量（用於 main/tab 出現多張時加後綴）
 */
function getOutputName(uploadIndex, type, packedCount = 0) {
  switch (type) {
    case 'main':
      // LINE 規定只有一個 main.png；多張時加 _02 後綴並警告
      return packedCount === 0 ? 'main.png' : `main_${String(packedCount + 1).padStart(2, '0')}.png`;
    case 'tab':
      // LINE 規定只有一個 tab.png；多張時加 _02 後綴並警告
      return packedCount === 0 ? 'tab.png' : `tab_${String(packedCount + 1).padStart(2, '0')}.png`;
    case 'sticker':
    case 'emoji':
    case 'custom':
    default:
      // LINE 規定：純數字 2 位，如 01.png、02.png
      return `${String(uploadIndex + 1).padStart(2, '0')}.png`;
  }
}

/** 下載單張 */
function downloadSingle(item) {
  if (!item.outUrl) return;
  const type = els.stickerType.value;
  // 使用穩定的 uploadIndex，不受刪除操作影響
  const name = els.autoRename.checked
    ? getOutputName(item.uploadIndex, type)
    : item.file.name.replace(/\.[^.]+$/, '') + '_line.png';
  fetch(item.outUrl)
    .then(r => r.blob())
    .then(blob => triggerDownload(blob, name));
}

// ══════════════════════════════════════════
//  7. UI 渲染
// ══════════════════════════════════════════

/** 完整重新渲染預覽網格 */
function renderGrid() {
  if (state.items.length === 0) {
    els.previewGrid.innerHTML = `
      <div class="empty-state">
        <span class="es-icon">🖼️</span>
        <p>尚未上傳圖片，請從上方拖曳或選取</p>
      </div>`;
    return;
  }
  els.previewGrid.innerHTML = '';
  state.items.forEach(item => {
    const card = buildCard(item);
    els.previewGrid.appendChild(card);
  });
}

/** 建立單張卡片 DOM */
function buildCard(item) {
  const card = document.createElement('div');
  card.className = 'preview-card';
  card.id = `card-${item.id}`;
  card.dataset.id = item.id;
  card.innerHTML = cardInnerHTML(item);
  bindCardEvents(card, item);
  return card;
}

/** 更新單張卡片（不重建 DOM） */
function renderCard(item) {
  const card = $(`#card-${item.id}`);
  if (!card) return;
  card.className = 'preview-card ' + cardClass(item);
  card.innerHTML = cardInnerHTML(item);
  bindCardEvents(card, item);
}

function cardClass(item) {
  switch (item.status) {
    case 'processing': return 'processing';
    case 'done': return item.outKB > 1024 ? 'error-card' : 'success';
    case 'error': return 'error-card';
    default: return '';
  }
}

function cardInnerHTML(item) {
  const thumbSrc = item.outUrl || item.origUrl;
  const statusInfo = getStatusInfo(item);
  // 使用穩定的 uploadIndex，就算刪除其他圖片也不會變
  const uploadIndex = item.uploadIndex;
  // 預覽輸出檔名（反映目前下拉選單設定）
  const previewName = els.autoRename.checked
    ? getOutputName(uploadIndex, els.stickerType.value)
    : item.file.name.replace(/\.[^.]+$/, '') + '_line.png';
  // 防止檔名內容破壞 HTML 
  const safeName = item.file.name
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  return `
    <img class="card-thumb" src="${thumbSrc}" alt="${safeName}" loading="lazy" />
    <div class="card-info">
      <div class="card-name" title="${safeName}">${safeName}</div>
      <div class="card-meta">
        <span>${item.outW ? `${item.outW}×${item.outH}` : '原始'}</span>
        <span class="card-status ${statusInfo.cls}">${statusInfo.text}</span>
      </div>
      ${item.outKB ? `<div class="card-meta" style="margin-top:2px;"><span>${item.outKB.toFixed(0)} KB</span><span>${item.outKB > 1024 ? '⚠ 超過 1MB' : '✓ 符合規格'}</span></div>` : ''}
      <div class="card-meta" style="margin-top:3px;opacity:0.6;" title="下載時的輸出檔名">→ ${previewName}</div>
    </div>
    <div class="card-actions">
      <button class="card-btn convert-btn" data-id="${item.id}" title="重新轉換">⚡ 轉換</button>
      ${item.outUrl ? `<button class="card-btn dl-btn" data-id="${item.id}" title="下載此圖">⬇ 下載</button>` : ''}
      <button class="card-btn del del-btn" data-id="${item.id}" title="刪除">✕</button>
    </div>
    <div class="card-overlay">
      <div class="spinner"></div>
      <span style="font-size:0.72rem;color:var(--clr-primary-lt)">處理中…</span>
    </div>`;
}

function getStatusInfo(item) {
  switch (item.status) {
    case 'processing': return { cls: 'loading', text: '處理中' };
    case 'done': return item.outKB > 1024
      ? { cls: 'error', text: '超過 1MB' }
      : { cls: 'ok', text: '符合規格' };
    case 'error': return { cls: 'error', text: '轉換失敗' };
    default: return { cls: 'warn', text: '待轉換' };
  }
}

function bindCardEvents(card, item) {
  const convertBtn = $('.convert-btn', card);
  const dlBtn = $('.dl-btn', card);
  const delBtn = $('.del-btn', card);

  convertBtn?.addEventListener('click', async () => {
    await convertItem(item, getConfig());
    updateStats();
  });
  dlBtn?.addEventListener('click', () => downloadSingle(item));
  delBtn?.addEventListener('click', () => removeItem(item.id));
}

// ══════════════════════════════════════════
//  8. 狀態更新
// ══════════════════════════════════════════

function updateStats() {
  const total = state.items.length;
  const done  = state.items.filter(i => i.status === 'done');
  const ok    = done.filter(i => i.outKB <= 1024);
  const warn  = state.items.filter(i => i.status === 'pending' || i.status === 'error');
  const totalKB = done.reduce((acc, i) => acc + (i.outKB || 0), 0);

  els.statCount.textContent    = total;
  els.statOkCount.textContent  = ok.length;
  els.statWarnCount.textContent = warn.length;
  els.statZipSize.textContent  = formatSize(totalKB * 1024);
  els.previewCount.textContent = `${total} 張`;

  const hasItems = total > 0;
  const hasDone  = done.length > 0;

  els.btnConvertAll.disabled  = !hasItems;
  els.btnDownloadZip.disabled = !hasDone;
  els.btnSelectAll.disabled   = !hasItems;
  els.btnClearAll.disabled    = !hasItems;

  // 更新狀態卡顏色
  if (ok.length > 0) {
    $('#stat-ok').className = 'stat-card ok';
  } else {
    $('#stat-ok').className = 'stat-card';
  }
  if (warn.length > 0) {
    $('#stat-warn').className = 'stat-card warn';
  } else {
    $('#stat-warn').className = 'stat-card';
  }
  if (totalKB > 60 * 1024) {
    $('#stat-size').className = 'stat-card error';
  } else if (totalKB > 0) {
    $('#stat-size').className = 'stat-card ok';
  } else {
    $('#stat-size').className = 'stat-card';
  }
}

// ══════════════════════════════════════════
//  9. 項目管理
// ══════════════════════════════════════════

async function addFiles(files) {
  const imageFiles = [...files].filter(f => f.type.startsWith('image/'));
  if (imageFiles.length === 0) {
    showToast('⚠️ 未偵測到圖片', 2500, '請上傳 JPG、PNG、WEBP 或 GIF 格式的圖片');
    return;
  }

  // 先清除 empty-state（只在辭圈前判斷一次）
  if ($('.empty-state', els.previewGrid)) {
    els.previewGrid.innerHTML = '';
  }

  for (const file of imageFiles) {
    const item = {
      id:          state.nextId++,
      uploadIndex: state.items.length, // 穩定索引，删除其他圖片後不會變動
      file,
      origUrl: URL.createObjectURL(file),
      outUrl:  null,
      outKB:   null,
      outW:    null,
      outH:    null,
      status:  'pending',
      selected: false,
    };
    state.items.push(item);
    const card = buildCard(item);
    els.previewGrid.appendChild(card);
  }

  updateStats();
  showToast(`🖼️ 已新增 ${imageFiles.length} 張圖片`, 2000);
}

function removeItem(id) {
  const idx = state.items.findIndex(i => i.id === id);
  if (idx === -1) return;
  const item = state.items[idx];
  if (item.origUrl) URL.revokeObjectURL(item.origUrl);
  if (item.outUrl)  URL.revokeObjectURL(item.outUrl);
  state.items.splice(idx, 1);

  const card = $(`#card-${id}`);
  if (card) {
    card.style.animation = 'none';
    card.style.opacity = '0';
    card.style.transform = 'scale(0.85)';
    card.style.transition = 'all 200ms ease';
    setTimeout(() => card.remove(), 200);
  }

  setTimeout(() => {
    if (state.items.length === 0) renderGrid();
    updateStats();
  }, 210);
}

function clearAll() {
  state.items.forEach(i => {
    if (i.origUrl) URL.revokeObjectURL(i.origUrl);
    if (i.outUrl)  URL.revokeObjectURL(i.outUrl);
  });
  state.items = [];
  renderGrid();
  updateStats();
}

// ══════════════════════════════════════════
// 10. Toast 通知系統
// ══════════════════════════════════════════

function showToast(title, duration = 3000, sub = '') {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerHTML = `
    <div class="toast-title">${title}</div>
    <div class="toast-progress"><div class="toast-progress-bar" style="width:0%"></div></div>
    ${sub ? `<div class="toast-sub">${sub}</div>` : ''}`;
  els.toastContainer.appendChild(toast);

  if (duration > 0) {
    const bar = toast.querySelector('.toast-progress-bar');
    let start = null;
    const animate = (ts) => {
      if (!start) start = ts;
      const pct = Math.min(((ts - start) / duration) * 100, 100);
      bar.style.width = pct + '%';
      if (pct < 100) requestAnimationFrame(animate);
      else hideToast(toast);
    };
    requestAnimationFrame(animate);
  }
  return toast;
}

function updateToast(toast, title, pct, sub = '') {
  if (!toast || !toast.parentNode) return;
  const titleEl = toast.querySelector('.toast-title');
  const barEl   = toast.querySelector('.toast-progress-bar');
  let subEl      = toast.querySelector('.toast-sub');
  if (titleEl) titleEl.textContent = title;
  if (barEl)   barEl.style.width = pct + '%';
  if (sub) {
    if (!subEl) {
      // 如果原始 toast 沒有 sub 區塊，動態建立
      subEl = document.createElement('div');
      subEl.className = 'toast-sub';
      toast.appendChild(subEl);
    }
    subEl.textContent = sub;
  }
}

function hideToast(toast) {
  if (!toast || !toast.parentNode) return;
  toast.classList.add('hide');
  setTimeout(() => toast.remove(), 300);
}

// ══════════════════════════════════════════
// 11. 快速功能
// ══════════════════════════════════════════

/** 快速套用：靜態貼圖規格 */
function applyQuickSticker() {
  els.stickerType.value = 'sticker';
  els.stickerType.dispatchEvent(new Event('change'));
  document.querySelector('#mode-contain').checked = true;
  els.paddingRange.value = '10';
  els.paddingVal.textContent = '10 px';
  document.querySelector('#bg-transparent').checked = true;
  document.querySelector('#bg-color-group').style.display = 'none';
  showToast('✅ 已套用靜態貼圖設定', 2000, '370×320 px · 留白 10px · 透明背景');
}

/** 快速功能：生成完整套組（貼圖本體 + 主圖 + 標籤圖） */
async function generateFullSet() {
  if (state.items.length === 0) {
    showToast('⚠️ 請先上傳圖片', 2000);
    return;
  }

  const zip = new JSZip();
  const toast = showToast('📦 生成完整套組中…', 0, '正在轉換三種規格並打包');

  const configs = [
    { ...STICKER_PRESETS.sticker, key: 'sticker', folder: 'stickers', padding: 10 },
    { ...STICKER_PRESETS.main,    key: 'main',    folder: 'main',     padding: 10 },
    { ...STICKER_PRESETS.tab,     key: 'tab',     folder: 'tab',      padding: 2  },
  ];

  let processed = 0;
  const total = state.items.length * configs.length;

  for (const cfg of configs) {
    const folder = zip.folder(cfg.folder);
    for (let i = 0; i < state.items.length; i++) {
      const item = state.items[i];
      processed++;
      updateToast(
        toast,
        `📦 生成中… (${processed}/${total})`,
        (processed / total) * 100,
        `[${cfg.folder}] ${item.file.name}`
      );
      try {
        const bitmap = await createImageBitmap(item.file);
        const blob = await processImageBitmap(bitmap, {
          targetW: cfg.w,
          targetH: cfg.h,
          padding: cfg.padding,
          fitMode: 'contain',
          bgColor: null,
        });
        bitmap.close();
        // 全部使用數字命名，方便使用者後續自行選用哪張做 main/tab
        const name = `${String(i + 1).padStart(2, '0')}.png`;
        folder.file(name, blob);
      } catch (e) { console.error(e); }
      await nextFrame();
    }
  }

  const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  triggerDownload(zipBlob, 'line_sticker_full_set.zip');
  hideToast(toast);
  showToast('✅ 完整套組下載完成！', 4000, `包含 stickers / main / tab 三個資料夾，各內用 01.png、02.png… 命名`);
}

// ══════════════════════════════════════════
// 12. 工具函式
// ══════════════════════════════════════════

function formatSize(bytes) {
  if (bytes === 0) return '0 KB';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(0) + ' KB';
  return (bytes / 1024 / 1024).toFixed(1) + ' MB';
}

function nextFrame() {
  return new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
}

// ══════════════════════════════════════════
// 13. 事件綁定
// ══════════════════════════════════════════

function bindEvents() {

  // ── 上傳區 ──
  els.uploadBtnClick.addEventListener('click', (e) => {
    e.stopPropagation();
    els.fileInput.click();
  });
  els.uploadZone.addEventListener('click', (e) => {
    if (e.target === els.uploadBtnClick) return;
    els.fileInput.click();
  });
  els.uploadZone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') els.fileInput.click();
  });
  els.fileInput.addEventListener('change', (e) => {
    addFiles(e.target.files);
    e.target.value = '';
  });

  // ── 拖曳 ──
  els.uploadZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    els.uploadZone.classList.add('drag-over');
  });
  els.uploadZone.addEventListener('dragleave', (e) => {
    if (!els.uploadZone.contains(e.relatedTarget))
      els.uploadZone.classList.remove('drag-over');
  });
  els.uploadZone.addEventListener('drop', (e) => {
    e.preventDefault();
    els.uploadZone.classList.remove('drag-over');
    addFiles(e.dataTransfer.files);
  });

  // 全頁拖曳支援
  document.addEventListener('dragover', e => e.preventDefault());
  document.addEventListener('drop', (e) => {
    e.preventDefault();
    if (e.dataTransfer.files.length > 0) addFiles(e.dataTransfer.files);
  });

  // ── 貼圖類型切換：更新自訂尺寸顯示，並重繪卡片檔名預覽 ──
  els.stickerType.addEventListener('change', () => {
    els.customSizeGroup.style.display =
      els.stickerType.value === 'custom' ? '' : 'none';
    // 重繪全部卡片以更新輸出檔名預覽
    if (state.items.length > 0) renderGrid();
  });

  // ── 留白滑桿 ──
  els.paddingRange.addEventListener('input', () => {
    els.paddingVal.textContent = els.paddingRange.value + ' px';
  });

  // ── 背景模式 ──
  $$('input[name="bg-mode"]').forEach(radio => {
    radio.addEventListener('change', () => {
      els.bgColorGroup.style.display =
        document.querySelector('input[name="bg-mode"]:checked').value === 'custom'
          ? '' : 'none';
    });
  });

  // ── 顏色同步 ──
  els.bgColor.addEventListener('input', () => {
    els.bgColorHex.value = els.bgColor.value;
  });
  els.bgColorHex.addEventListener('input', () => {
    const val = els.bgColorHex.value;
    if (/^#[0-9a-fA-F]{6}$/.test(val)) els.bgColor.value = val;
  });

  // ── 操作按鈕 ──
  els.btnConvertAll.addEventListener('click', convertAll);
  els.btnDownloadZip.addEventListener('click', downloadZip);
  els.btnClearAll.addEventListener('click', () => {
    if (state.items.length === 0) return;
    clearAll();
    showToast('🗑️ 已清除全部圖片', 2000);
  });
  els.btnSelectAll.addEventListener('click', () => {
    // 選取全部 → 若全選則反選，未實作複選邏輯（預留）
    showToast('ℹ️ 批次轉換全部', 2000, '直接點選「批次轉換全部」即可處理所有圖片');
  });

  // ── 快速功能 ──
  els.autoRename.addEventListener('change', () => {
    // 檔名模式切換時重繪卡片
    if (state.items.length > 0) renderGrid();
  });

  els.quickSticker.addEventListener('click', applyQuickSticker);
  els.quickSet.addEventListener('click', generateFullSet);
}

// ══════════════════════════════════════════
// 14. 初始化
// ══════════════════════════════════════════

function init() {
  bindEvents();
  renderGrid();
  updateStats();
  console.log('✅ LINE 貼圖轉換工具已就緒');
}

document.addEventListener('DOMContentLoaded', init);
