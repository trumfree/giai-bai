// ===== STATE =====
let selectedGrade = null;
let selectedSubject = 'auto';
let uploadedFile = null;
let uploadedBase64 = null;

// ===== ELEMENTS =====
const btnSettings   = document.getElementById('btnSettings');
const modalOverlay  = document.getElementById('modalOverlay');
const modalClose    = document.getElementById('modalClose');
const apiKeyInput   = document.getElementById('apiKeyInput');
const btnSaveKey    = document.getElementById('btnSaveKey');
const gradeGrid     = document.getElementById('gradeGrid');
const subjectGrid   = document.getElementById('subjectGrid');
const uploadZone    = document.getElementById('uploadZone');
const fileInput     = document.getElementById('fileInput');
const clickUpload   = document.getElementById('clickUpload');
const uploadInner   = document.getElementById('uploadInner');
const previewWrap   = document.getElementById('previewWrap');
const previewImg    = document.getElementById('previewImg');
const btnRemove     = document.getElementById('btnRemove');
const btnSolve      = document.getElementById('btnSolve');
const resultContainer = document.getElementById('resultContainer');
const resultBody    = document.getElementById('resultBody');
const resultMeta    = document.getElementById('resultMeta');
const btnCopy       = document.getElementById('btnCopy');
const btnNew        = document.getElementById('btnNew');
const loadingContainer = document.getElementById('loadingContainer');
const errorContainer   = document.getElementById('errorContainer');
const errorMsg         = document.getElementById('errorMsg');
const btnRetry         = document.getElementById('btnRetry');
const ls1 = document.getElementById('ls1');
const ls2 = document.getElementById('ls2');
const ls3 = document.getElementById('ls3');

// ===== API KEY =====
function getApiKey() {
  return localStorage.getItem('groq_api_key') || '';
}
function loadSavedKey() {
  const k = getApiKey();
  if (k) apiKeyInput.value = k;
}

// Verify key bằng cách gọi thử API nhỏ
async function verifyApiKey(key) {
  try {
    const res = await fetch('https://api.groq.com/openai/v1/models', {
      headers: { 'Authorization': `Bearer ${key}` }
    });
    return res.ok; // 200 = còn sống, 401 = hết hạn/sai
  } catch {
    return null; // null = lỗi mạng, không kết luận được
  }
}

// Hiện modal với trạng thái cụ thể
function openModalWithStatus(status) {
  // status: 'no_key' | 'invalid' | 'network_error' | 'checking'
  loadSavedKey();
  const statusEl = document.getElementById('keyVerifyStatus');
  const messages = {
    no_key:        { text: '⚙️ Nhập Groq API Key để bắt đầu dùng.', color: 'var(--text-muted)' },
    invalid:       { text: '❌ API key không hợp lệ hoặc đã hết hạn. Vui lòng nhập key mới!', color: 'var(--danger)' },
    network_error: { text: '🌐 Không kiểm tra được key (lỗi mạng). Bạn vẫn có thể tiếp tục.', color: 'var(--accent2)' },
    valid:         { text: '✅ API key hợp lệ!', color: 'var(--accent3)' },
    checking:      { text: '⏳ Đang kiểm tra API key...', color: 'var(--accent)' },
  };
  const m = messages[status] || messages['no_key'];
  statusEl.textContent = m.text;
  statusEl.style.color = m.color;
  statusEl.style.display = 'block';

  // Chỉ cho đóng modal nếu key hợp lệ hoặc lỗi mạng
  const canClose = status === 'valid' || status === 'network_error';
  modalClose.style.display = canClose ? '' : 'none';
  modalOverlay.dataset.closable = canClose ? '1' : '0';
  modalOverlay.classList.add('show');
}

btnSettings.addEventListener('click', () => {
  loadSavedKey();
  document.getElementById('keyVerifyStatus').style.display = 'none';
  modalClose.style.display = '';
  modalOverlay.dataset.closable = '1';
  modalOverlay.classList.add('show');
});
modalClose.addEventListener('click', () => modalOverlay.classList.remove('show'));
modalOverlay.addEventListener('click', (e) => {
  if (e.target === modalOverlay && modalOverlay.dataset.closable === '1') {
    modalOverlay.classList.remove('show');
  }
});

btnSaveKey.addEventListener('click', async () => {
  const key = apiKeyInput.value.trim();
  if (!key) { alert('Vui lòng nhập API key!'); return; }

  // Verify trước khi lưu
  openModalWithStatus('checking');
  btnSaveKey.disabled = true;
  btnSaveKey.textContent = '⏳ Đang kiểm tra...';

  const result = await verifyApiKey(key);
  btnSaveKey.disabled = false;
  btnSaveKey.textContent = '💾 Lưu lại';

  if (result === true) {
    localStorage.setItem('groq_api_key', key);
    updateKeyStatus();
    openModalWithStatus('valid');
    setTimeout(() => modalOverlay.classList.remove('show'), 1200);
    showToast('✅ API key hợp lệ, đã lưu!');
  } else if (result === false) {
    openModalWithStatus('invalid');
    localStorage.removeItem('groq_api_key');
    updateKeyStatus();
  } else {
    // Lỗi mạng — vẫn lưu và cho tiếp tục
    localStorage.setItem('groq_api_key', key);
    updateKeyStatus();
    openModalWithStatus('network_error');
    setTimeout(() => modalOverlay.classList.remove('show'), 2000);
    showToast('⚠️ Lưu key (chưa verify được do lỗi mạng)');
  }
});

// ===== GRADE SELECTION =====
gradeGrid.querySelectorAll('.grade-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    gradeGrid.querySelectorAll('.grade-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedGrade = btn.dataset.grade;
    checkReady();
  });
});

// ===== SUBJECT SELECTION =====
subjectGrid.querySelectorAll('.subject-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    subjectGrid.querySelectorAll('.subject-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedSubject = btn.dataset.subject;
  });
});

// ===== FILE UPLOAD =====
clickUpload.addEventListener('click', (e) => { e.stopPropagation(); fileInput.click(); });
uploadZone.addEventListener('click', () => { if (!uploadedFile) fileInput.click(); });

fileInput.addEventListener('change', (e) => {
  if (e.target.files[0]) handleFile(e.target.files[0]);
});

uploadZone.addEventListener('dragover', (e) => { e.preventDefault(); uploadZone.classList.add('dragover'); });
uploadZone.addEventListener('dragleave', () => uploadZone.classList.remove('dragover'));
uploadZone.addEventListener('drop', (e) => {
  e.preventDefault(); uploadZone.classList.remove('dragover');
  if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
});

function handleFile(file) {
  if (!file.type.startsWith('image/')) { alert('Vui lòng chọn file ảnh (PNG, JPG, WEBP)!'); return; }
  if (file.size > 10 * 1024 * 1024) { alert('Ảnh quá lớn! Vui lòng chọn ảnh dưới 10MB.'); return; }

  uploadedFile = file;
  const reader = new FileReader();
  reader.onload = (e) => {
    uploadedBase64 = e.target.result; // data:image/jpeg;base64,...
    previewImg.src = uploadedBase64;
    uploadInner.style.display = 'none';
    previewWrap.style.display = 'block';
    checkReady();
  };
  reader.readAsDataURL(file);
}

btnRemove.addEventListener('click', (e) => {
  e.stopPropagation();
  uploadedFile = null;
  uploadedBase64 = null;
  fileInput.value = '';
  uploadInner.style.display = '';
  previewWrap.style.display = 'none';
  previewImg.src = '';
  checkReady();
});

// ===== ENABLE SOLVE BUTTON =====
function checkReady() {
  btnSolve.disabled = !(selectedGrade && uploadedFile);
}

// ===== SOLVE =====
btnSolve.addEventListener('click', solveProblem);
btnRetry.addEventListener('click', solveProblem);

async function solveProblem() {
  const apiKey = getApiKey();
  if (!apiKey) {
    loadSavedKey();
    modalOverlay.classList.add('show');
    showToast('⚠️ Vui lòng nhập Groq API key trước!');
    return;
  }

  // UI state: loading
  hideAll();
  loadingContainer.style.display = 'flex';
  setLoadingStep(1);

  try {
    // Extract base64 data only (without the "data:image/...;base64," prefix)
    const base64Data = uploadedBase64.split(',')[1];
    const mediaType = uploadedFile.type; // e.g. "image/jpeg"

    const subjectText = selectedSubject === 'auto'
      ? 'tự động nhận diện môn học'
      : `môn ${selectedSubject}`;

    const systemPrompt = `Bạn là gia sư AI thông minh, chuyên giải bài tập cho học sinh lớp ${selectedGrade} (${subjectText}). 
Nhiệm vụ của bạn:
1. Đọc và hiểu nội dung bài tập trong ảnh.
2. Xác định dạng bài và phương pháp giải phù hợp với trình độ lớp ${selectedGrade}.
3. Trình bày lời giải THEO TỪNG BƯỚC rõ ràng, chi tiết.
4. Cuối cùng, nêu đáp án kết luận rõ ràng.
5. Nếu có thể, hãy giải thích ngắn gọn tại sao dùng phương pháp đó.

Ngôn ngữ: Tiếng Việt.
Phong cách: Dễ hiểu, thân thiện, phù hợp với học sinh cấp 2-3.
Format: Sử dụng các ký hiệu như "Bước 1:", "Bước 2:", "=> Đáp án:" để dễ theo dõi.`;

    setLoadingStep(2);

    // Call Groq API (vision model)
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: 'meta-llama/llama-4-scout-17b-16e-instruct',
        max_tokens: 2048,
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: [
              {
                type: 'image_url',
                image_url: {
                  url: `data:${mediaType};base64,${base64Data}`
                }
              },
              {
                type: 'text',
                text: `Đây là bài tập của học sinh lớp ${selectedGrade}${selectedSubject !== 'auto' ? ` môn ${selectedSubject}` : ''}. Hãy giải bài tập này một cách chi tiết, từng bước.`
              }
            ]
          }
        ]
      })
    });

    setLoadingStep(3);

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      const errMsg = errData?.error?.message || `HTTP ${response.status}`;
      throw new Error(errMsg);
    }

    const data = await response.json();
    const answer = data?.choices?.[0]?.message?.content || '';

    if (!answer) throw new Error('Không nhận được phản hồi từ AI. Vui lòng thử lại.');

    // Format the answer
    const formatted = formatAnswer(answer);

    // Show result
    hideAll();
    resultMeta.textContent = `📚 Lớp ${selectedGrade} · ${selectedSubject === 'auto' ? 'Tự động nhận diện môn' : selectedSubject} · Model: LLaMA 4 Scout (Groq)`;
    resultBody.innerHTML = formatted;
    resultContainer.style.display = 'block';
    resultContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });

  } catch (err) {
    console.error(err);
    hideAll();
    let msg = err.message || 'Có lỗi xảy ra. Vui lòng thử lại.';
    if (msg.includes('401') || msg.includes('Unauthorized') || msg.includes('invalid_api_key')) {
      msg = '🔑 API key không hợp lệ hoặc đã hết hạn. Vui lòng kiểm tra lại trong phần Cài đặt.';
    } else if (msg.includes('429') || msg.includes('rate_limit')) {
      msg = '⏳ Đã vượt quá giới hạn request. Vui lòng chờ 1 phút rồi thử lại.';
    } else if (msg.includes('Failed to fetch') || msg.includes('NetworkError')) {
      msg = '🌐 Lỗi kết nối mạng. Vui lòng kiểm tra internet và thử lại.';
    }
    errorMsg.textContent = msg;
    errorContainer.style.display = 'block';
  }
}

// ===== FORMAT ANSWER =====
function formatAnswer(text) {
  // Step 1: Tách các block display math \[...\] và $$...$$ ra để không bị ảnh hưởng
  const mathBlocks = [];
  let processed = text;

  // Lưu block display math vào placeholder
  processed = processed.replace(/\$\$[\s\S]+?\$\$/g, (match) => {
    mathBlocks.push({ type: 'display', content: match });
    return `%%MATH_BLOCK_${mathBlocks.length - 1}%%`;
  });
  processed = processed.replace(/\\\[[\s\S]+?\\\]/g, (match) => {
    mathBlocks.push({ type: 'display', content: match });
    return `%%MATH_BLOCK_${mathBlocks.length - 1}%%`;
  });
  // Lưu inline math $...$ vào placeholder
  processed = processed.replace(/\$[^$\n]+?\$/g, (match) => {
    mathBlocks.push({ type: 'inline', content: match });
    return `%%MATH_BLOCK_${mathBlocks.length - 1}%%`;
  });
  // Lưu inline math \(...\)
  processed = processed.replace(/\\\([\s\S]+?\\\)/g, (match) => {
    mathBlocks.push({ type: 'inline', content: match });
    return `%%MATH_BLOCK_${mathBlocks.length - 1}%%`;
  });

  // Step 2: Escape HTML phần text thường
  let html = processed
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  // Step 3: Markdown cơ bản
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
  html = html.replace(/#{3}\s(.+)/g, '<h3 style="font-family:var(--font-head);color:var(--accent2);margin:16px 0 8px;font-size:1rem;">$1</h3>');
  html = html.replace(/#{2}\s(.+)/g, '<h2 style="font-family:var(--font-head);color:var(--accent);margin:18px 0 10px;font-size:1.1rem;">$1</h2>');
  html = html.replace(/#{1}\s(.+)/g, '<h1 style="font-family:var(--font-head);color:var(--accent);margin:20px 0 12px;font-size:1.2rem;">$1</h1>');

  // Step 4: Highlight step labels
  html = html.replace(/(Bước \d+[:\.])/g, '<strong style="color:var(--accent);">$1</strong>');
  html = html.replace(/(=&gt;\s*Đáp án[:\.]?)/gi, '<strong style="color:var(--accent3);font-size:1.05em;">$1</strong>');
  html = html.replace(/(Kết luận[:\.]?)/gi, '<strong style="color:var(--accent3);">$1</strong>');
  html = html.replace(/(Phương pháp[:\.]?)/gi, '<strong style="color:var(--accent2);">$1</strong>');

  // Step 5: Line breaks
  html = html.replace(/\n/g, '<br/>');

  // Step 6: Restore math blocks và render bằng KaTeX
  html = html.replace(/%%MATH_BLOCK_(\d+)%%/g, (_, idx) => {
    const block = mathBlocks[parseInt(idx)];
    try {
      if (block.type === 'display') {
        // Lấy nội dung bên trong $$...$$ hoặc \[...\]
        let expr = block.content
          .replace(/^\$\$|\$\$$/g, '')
          .replace(/^\\\[|\\\]$/g, '')
          .trim();
        return '<div style="overflow-x:auto;padding:8px 0;text-align:center;">' +
          katex.renderToString(expr, { displayMode: true, throwOnError: false }) +
          '</div>';
      } else {
        let expr = block.content
          .replace(/^\$|\$$/g, '')
          .replace(/^\\\(|\\\)$/g, '')
          .trim();
        return katex.renderToString(expr, { displayMode: false, throwOnError: false });
      }
    } catch (e) {
      // Nếu KaTeX lỗi, trả về text gốc
      return `<code style="color:var(--accent2);background:var(--surface2);padding:2px 6px;border-radius:4px;">${block.content}</code>`;
    }
  });

  return html;
}

// ===== LOADING STEPS =====
function setLoadingStep(step) {
  [ls1, ls2, ls3].forEach((el, i) => {
    el.classList.remove('active', 'done');
    if (i + 1 < step) el.classList.add('done');
    if (i + 1 === step) el.classList.add('active');
  });
}

// ===== HIDE ALL RESULT AREAS =====
function hideAll() {
  resultContainer.style.display = 'none';
  loadingContainer.style.display = 'none';
  errorContainer.style.display = 'none';
}

// ===== COPY =====
btnCopy.addEventListener('click', () => {
  const text = resultBody.innerText;
  navigator.clipboard.writeText(text).then(() => {
    btnCopy.textContent = '✅ Đã sao chép !';
    setTimeout(() => (btnCopy.textContent = '📋 Sao chép'), 2000);
  });
});

// ===== NEW PROBLEM =====
btnNew.addEventListener('click', () => {
  // Reset file
  uploadedFile = null; uploadedBase64 = null;
  fileInput.value = '';
  uploadInner.style.display = '';
  previewWrap.style.display = 'none';
  previewImg.src = '';

  // Reset grade
  gradeGrid.querySelectorAll('.grade-btn').forEach(b => b.classList.remove('active'));
  selectedGrade = null;

  // Reset subject
  subjectGrid.querySelectorAll('.subject-btn').forEach(b => b.classList.remove('active'));
  subjectGrid.querySelector('[data-subject="auto"]').classList.add('active');
  selectedSubject = 'auto';

  hideAll();
  checkReady();
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

// ===== TOAST =====
function showToast(msg) {
  const t = document.createElement('div');
  t.style.cssText = `
    position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%);
    background: var(--surface); border: 1px solid var(--border);
    color: var(--text); padding: 12px 24px; border-radius: 100px;
    font-size: 0.9rem; font-weight: 600; z-index: 9999;
    box-shadow: 0 8px 32px rgba(0,0,0,0.4);
    animation: slideUp 0.25s ease;
  `;
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2800);
}

// ===== KEY STATUS INDICATOR =====
function updateKeyStatus() {
  const key = getApiKey();
  let indicator = document.getElementById('keyStatus');
  if (!indicator) {
    indicator = document.createElement('span');
    indicator.id = 'keyStatus';
    indicator.style.cssText = `
      font-size: 0.78rem; font-weight: 700; padding: 4px 12px;
      border-radius: 100px; margin-right: 8px;
      transition: all 0.3s ease;
    `;
    btnSettings.parentElement.insertBefore(indicator, btnSettings);
  }
  if (key) {
    const masked = key.slice(0, 6) + '••••••••' + key.slice(-4);
    indicator.textContent = '🔑 ' + masked;
    indicator.style.background = 'rgba(104,211,145,0.12)';
    indicator.style.border = '1px solid rgba(104,211,145,0.3)';
    indicator.style.color = 'var(--accent3)';
  } else {
    indicator.textContent = '⚠️ Chưa có API key';
    indicator.style.background = 'rgba(252,129,129,0.1)';
    indicator.style.border = '1px solid rgba(252,129,129,0.25)';
    indicator.style.color = 'var(--danger)';
  }
}

// ===== INIT – tự động verify khi vào trang =====
document.addEventListener('DOMContentLoaded', async () => {
  updateKeyStatus();
  const key = getApiKey();

  if (!key) {
    // Chưa có key → bắt nhập
    openModalWithStatus('no_key');
    return;
  }

  // Có key → verify ngầm
  showToast('⏳ Đang kiểm tra API key...');
  const result = await verifyApiKey(key);

  if (result === true) {
    updateKeyStatus();
    showToast('✅ API key hợp lệ, sẵn sàng dùng!');
  } else if (result === false) {
    // Key chết → xóa và bắt nhập lại, không cho đóng modal
    localStorage.removeItem('groq_api_key');
    updateKeyStatus();
    openModalWithStatus('invalid');
  } else {
    // Lỗi mạng → không kết luận, cho dùng tiếp
    showToast('🌐 Không kiểm tra được key (lỗi mạng), vẫn tiếp tục...');
  }
});

// Cập nhật indicator sau khi lưu key
btnSaveKey.addEventListener('click', updateKeyStatus, true);
