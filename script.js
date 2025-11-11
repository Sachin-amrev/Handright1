// Upload Dropzone
const sampleUpload = document.getElementById('sampleUpload');
const dropzone = document.getElementById('dropzone');

function handleFile(file) {
  if (!file) return;
  if (file.size > 10 * 1024 * 1024) {
    alert('File size 10MB se zyada hai.');
    return;
  }
  dropzone.querySelector('span').innerHTML = `<strong>${file.name}</strong> uploaded`;
}

dropzone.addEventListener('click', () => sampleUpload.click());
dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('is-dragover'); });
dropzone.addEventListener('dragleave', () => dropzone.classList.remove('is-dragover'));
dropzone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropzone.classList.remove('is-dragover');
  const file = e.dataTransfer.files?.[0];
  if (file) {
    // attach files to input for consistency
    const dt = new DataTransfer();
    dt.items.add(file);
    sampleUpload.files = dt.files;
    handleFile(file);
  }
});

sampleUpload.addEventListener('change', (e) => handleFile(e.target.files?.[0]));

// Text → Handwriting-style Preview and PDF
const textInput = document.getElementById('textInput');
const fontSelect = document.getElementById('fontSelect');
const fontSize = document.getElementById('fontSize');
const lineHeight = document.getElementById('lineHeight');
const renderArea = document.getElementById('renderArea');
const updatePreviewBtn = document.getElementById('updatePreview');
const generatePdfBtn = document.getElementById('generatePdf');
// Advanced settings
const textColor = document.getElementById('textColor');
const letterSpacing = document.getElementById('letterSpacing');
const wordSpacing = document.getElementById('wordSpacing');
const textAlign = document.getElementById('textAlign');
const pageFormat = document.getElementById('pageFormat');
const orientation = document.getElementById('orientation');
const pdfMargin = document.getElementById('pdfMargin');
const ruledLines = document.getElementById('ruledLines');

// Helper: dynamically load a script if not present
function loadScript(url) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = url;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`Failed to load ${url}`));
    document.head.appendChild(s);
  });
}

async function ensureHtml2Pdf() {
  if (window.html2pdf) return;
  try {
    await loadScript('https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js');
  } catch (e1) {
    console.warn('CDNJS load failed, trying jsDelivr:', e1?.message);
    try {
      await loadScript('https://cdn.jsdelivr.net/npm/html2pdf.js@0.10.1/dist/html2pdf.bundle.min.js');
    } catch (e2) {
      console.error('Backup CDN load failed:', e2?.message);
    }
  }
  if (!window.html2pdf) {
    throw new Error('html2pdf library is not available. Check network/CDN.');
  }
}

async function ensureHtml2Canvas() {
  if (window.html2canvas) return;
  await loadScript('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
}

async function ensureJsPdf() {
  if (window.jspdf && window.jspdf.jsPDF) return;
  await loadScript('https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js');
}

function renderPreview() {
  const content = document.createElement('div');
  content.className = 'render-content';
  content.style.fontFamily = fontSelect.value + ', system-ui, Arial, sans-serif';
  content.style.fontSize = `${Number(fontSize.value)}px`;
  content.style.lineHeight = `${Number(lineHeight.value)}`;
  content.style.color = textColor.value;
  content.style.letterSpacing = `${Number(letterSpacing.value)}px`;
  content.style.wordSpacing = `${Number(wordSpacing.value)}px`;
  content.style.textAlign = textAlign.value;
  content.textContent = textInput.value || '';

  renderArea.innerHTML = '';
  renderArea.appendChild(content);

  // Fit preview width to card, keep aspect ratio by page format
  const ratios = {
    a4: { portrait: 210/297, landscape: 297/210 },
    letter: { portrait: 8.5/11, landscape: 11/8.5 }
  };
  const ratio = ratios[pageFormat.value][orientation.value];
  renderArea.style.width = '100%';
  // Allow content to grow vertically for multipage export
  renderArea.style.aspectRatio = 'auto';

  // Optional ruled lines background based on current line gap
  const gap = Math.max(14, Number(fontSize.value) * Number(lineHeight.value));
  renderArea.style.backgroundImage = ruledLines.checked
    ? `repeating-linear-gradient(transparent, transparent ${gap - 1}px, rgba(0,0,0,0.06) ${gap}px)`
    : 'none';
}

// Build a safe, minimal export snapshot to avoid CSS issues
function buildExportSnapshot() {
  // Determine page pixel width for snapshot
  const sizes = {
    a4: { portrait: 794, landscape: 1123 },
    letter: { portrait: 816, landscape: 1056 }
  };
  const widthPx = sizes[pageFormat.value][orientation.value];

  const snap = document.createElement('div');
  // Position snapshot off-screen (visible but outside viewport)
  snap.style.position = 'absolute';
  snap.style.left = '-10000px';
  snap.style.top = '0';
  // Important: keep opacity at 1 so text is captured
  snap.style.width = `${widthPx}px`;
  snap.style.background = '#ffffff';
  snap.style.padding = '16px';
  snap.style.boxSizing = 'border-box';
  // Optional ruled lines
  const gap = Math.max(14, Number(fontSize.value) * Number(lineHeight.value));
  snap.style.backgroundImage = ruledLines.checked
    ? `repeating-linear-gradient(transparent, transparent ${gap - 1}px, rgba(0,0,0,0.06) ${gap}px)`
    : 'none';

  const content = document.createElement('div');
  content.style.whiteSpace = 'pre-wrap';
  content.style.fontFamily = fontSelect.value + ', system-ui, Arial, sans-serif';
  content.style.fontSize = `${Number(fontSize.value)}px`;
  content.style.lineHeight = `${Number(lineHeight.value)}`;
  content.style.color = textColor.value || '#111827';
  content.style.letterSpacing = `${Number(letterSpacing.value)}px`;
  content.style.wordSpacing = `${Number(wordSpacing.value)}px`;
  content.style.textAlign = textAlign.value;
  content.textContent = textInput.value || '';

  snap.appendChild(content);
  document.body.appendChild(snap);
  // Ensure snapshot has explicit height based on content
  const heightPx = Math.max(content.scrollHeight + 32, 400);
  snap.style.height = `${heightPx}px`;
  return snap;
}

// Debounce to avoid excessive re-render while typing
function debounce(fn, delay = 120) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), delay);
  };
}
const debouncedRender = debounce(renderPreview, 120);

// Auto-update preview while typing or changing controls
textInput.addEventListener('input', debouncedRender);
fontSelect.addEventListener('change', debouncedRender);
fontSize.addEventListener('input', debouncedRender);
lineHeight.addEventListener('input', debouncedRender);
textColor.addEventListener('input', debouncedRender);
letterSpacing.addEventListener('input', debouncedRender);
wordSpacing.addEventListener('input', debouncedRender);
textAlign.addEventListener('change', debouncedRender);
pageFormat.addEventListener('change', debouncedRender);
orientation.addEventListener('change', debouncedRender);
pdfMargin.addEventListener('input', debouncedRender);
ruledLines.addEventListener('change', debouncedRender);

// Button still works for manual refresh
updatePreviewBtn.addEventListener('click', renderPreview);
// Initial call
renderPreview();

generatePdfBtn.addEventListener('click', async () => {
  // Ensure latest preview
  renderPreview();
  // Disable button during generation
  generatePdfBtn.disabled = true;
  generatePdfBtn.textContent = 'Generating…';
  // Guard: ensure there is content to export
  const hasText = (textInput.value || '').trim().length > 0;
  if (!hasText) {
    alert('Please enter some text to export.');
    generatePdfBtn.disabled = false;
    generatePdfBtn.textContent = 'Generate PDF';
    return;
  }
  // Wait for fonts to load to avoid html2canvas failure
  try {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
  } catch (_) {
    // ignore font API absence
  }

  // Ensure html2pdf is loaded (handles cases where CDN failed)
  try {
    await ensureHtml2Pdf();
  } catch (eLoad) {
    console.error('html2pdf load error:', eLoad);
    alert('Library load issue: html2pdf is not available. Please check internet connection or try again.');
    generatePdfBtn.disabled = false;
    generatePdfBtn.textContent = 'Generate PDF';
    return;
  }

  const opt = {
    margin:       Number(pdfMargin.value) || 10,
    filename:     'handwriting.pdf',
    image:        { type: 'jpeg', quality: 0.95 },
    html2canvas:  { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
    pagebreak:    { mode: ['css','legacy'] },
    jsPDF:        { unit: 'mm', format: pageFormat.value, orientation: orientation.value }
  };
  // Use safe snapshot for export to avoid CSS quirks
  const snapshot = buildExportSnapshot();
  try {
    await html2pdf().from(snapshot).set(opt).save();
  } catch (err) {
    console.error('PDF generation error:', err);
    // Fallback: direct html2canvas + jsPDF image export
    try {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
      await ensureHtml2Canvas();
      await ensureJsPdf();
      const canvas = await html2canvas(snapshot, { scale: 2, backgroundColor: '#ffffff', useCORS: true, allowTaint: true, scrollY: 0 });
      const imgData = canvas.toDataURL('image/jpeg', 0.98);

      const mmSizes = {
        a4: { portrait: { w: 210, h: 297 }, landscape: { w: 297, h: 210 } },
        letter: { portrait: { w: 215.9, h: 279.4 }, landscape: { w: 279.4, h: 215.9 } }
      };
      const page = mmSizes[pageFormat.value][orientation.value];
      const marginMm = Number(pdfMargin.value) || 10;

      const { jsPDF } = window.jspdf || {};
      const pdf = new jsPDF({ unit: 'mm', format: pageFormat.value, orientation: orientation.value });

      const contentW = page.w - marginMm * 2;
      // Maintain aspect ratio based on canvas size
      const pxToMm = 0.264583; // 96 DPI approx
      const canvasWmm = canvas.width * pxToMm;
      const canvasHmm = canvas.height * pxToMm;
      const ratio = canvasHmm / canvasWmm;
      const contentH = contentW * ratio;

      pdf.addImage(imgData, 'JPEG', marginMm, marginMm, contentW, contentH);
      pdf.save('handwriting.pdf');
    } catch (fallbackErr) {
      console.error('Fallback export error:', fallbackErr);
      alert(`PDF export failed (fallback): ${fallbackErr?.message || 'unknown error'}`);
    }
  }
  // Cleanup snapshot
  snapshot.remove();
  generatePdfBtn.disabled = false;
  generatePdfBtn.textContent = 'Generate PDF';
});