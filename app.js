//#######################################################################
// WEBSITE https://floworkos.com
// File NAME : app.js (SVG Image Converter V6 Ultimate)
//#######################################################################

// ==========================================
// V6 RULE 1: Deteksi Dimensi Protokol
// ==========================================
if (window.location.protocol === 'chrome-extension:') {
    document.documentElement.classList.add('env-ext');
} else {
    document.documentElement.classList.add('env-web');
}

// ==========================================
// V6 RULE 5: Ads Engine (Smart Local Caching)
// ==========================================
const AdsEngine = {
    configUrl: "https://floworkos.com/store/chrome.json",
    async init() {
        const cached = JSON.parse(localStorage.getItem('flowork_ads_cache') || '{}');
        if (cached.iklan === "on" && cached.pool) this.render(cached.pool);

        try {
            const res = await fetch(`${this.configUrl}?t=${Date.now()}`);
            const remote = await res.json();
            if (remote.id !== cached.id) {
                localStorage.setItem('flowork_ads_cache', JSON.stringify(remote));
                if (remote.iklan === "on") this.render(remote.pool);
                else this.hide();
            }
        } catch (e) { console.warn("Ads Engine: Offline Mode."); }
    },
    render(pool) {
        const container = document.getElementById('flowork-ad-container');
        if(!container || !pool || pool.length === 0) return;
        const ad = pool[Math.floor(Math.random() * pool.length)];
        container.innerHTML = `<a href="${ad.link}" target="_blank"><img src="${ad.img}" alt="Sponsored"></a>`;
        container.classList.remove('hidden');
    },
    hide() {
        const container = document.getElementById('flowork-ad-container');
        if(container) container.classList.add('hidden');
    }
};

// ==========================================
// STATE MANAGEMENT LOKAL
// ==========================================
const state = {
    view: 'empty',
    zoom: 1, panX: 0, panY: 0, isDragging: false, startX: 0, startY: 0,
    images: [],
    activeIndex: 0,
    isProcessing: false,
    isEngineLoaded: false,
    options: { colors: 48, blur: 1, speckle: 2 },
    sysPref: { lang: 'en', theme: 'dark' }
};

let dictionary = {};

// ==========================================
// MAIN INITIALIZATION
// ==========================================
document.addEventListener('DOMContentLoaded', async () => {

    // 1. Load I18n Dictionary
    try {
        const res = await fetch('i18n.json');
        dictionary = await res.json();
    } catch(e) {
        console.error("Gagal memuat i18n.json", e);
    }

    // [REFAC V6] Integrasi Standar Flowork OS (Read LocalStorage First)
    const osLang = localStorage.getItem('flowork_lang') || 'en';
    const osTheme = localStorage.getItem('flowork_os_theme') || 'dark';

    state.sysPref.lang = osLang;
    state.sysPref.theme = osTheme;

    // Inisiasi Ads Engine V6
    AdsEngine.init();

    // 2. Auto-Restore Parameter & Preferensi dari Chrome Storage
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get(['svgOptions'], (res) => {
            if (res.svgOptions) {
                state.options = res.svgOptions;
                document.getElementById('opt-colors').value = state.options.colors;
                document.getElementById('opt-blur').value = state.options.blur;
                document.getElementById('opt-speckle').value = state.options.speckle;
                document.getElementById('val-colors').innerText = state.options.colors;
                document.getElementById('val-blur').innerText = state.options.blur;
                document.getElementById('val-speckle').innerText = state.options.speckle;
            }
            applyTheme();
            applyLanguage();
        });
    } else {
        applyTheme();
        applyLanguage();
    }

    // 3. Cek Engine
    if (window.ImageTracer) {
        state.isEngineLoaded = true;
    } else {
        showToast("Engine gagal dimuat!", "error");
    }

    // [REFAC V6] Listen OS PostMessage for real-time reactivity (Bridge Listener)
    window.addEventListener('message', (e) => {
        if(e.data.type === 'THEME_CHANGE') {
            state.sysPref.theme = e.data.payload;
            applyTheme();
        }
        if(e.data.type === 'LANG_CHANGE') {
            state.sysPref.lang = e.data.payload;
            applyLanguage();
        }
    });

    bindEvents();
    updateView();
});

// ==========================================
// LANGUAGE & THEME ENGINE
// ==========================================
function applyLanguage() {
    const t = dictionary[state.sysPref.lang];
    if(!t) return;
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if(t[key]) {
            if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') el.placeholder = t[key];
            else el.innerText = t[key];
        }
    });
}

function applyTheme() {
    if(state.sysPref.theme === 'light') {
        document.documentElement.setAttribute('data-theme', 'light');
    } else {
        document.documentElement.removeAttribute('data-theme');
    }
}

// ==========================================
// BINDING EVENT LISTENER
// ==========================================
function bindEvents() {
    const f = (id) => document.getElementById(id);

    // 0. Theme & Lang Toggle (Sync Back to OS)
    f('btn-theme').addEventListener('click', () => {
        state.sysPref.theme = state.sysPref.theme === 'dark' ? 'light' : 'dark';
        applyTheme();
        localStorage.setItem('flowork_os_theme', state.sysPref.theme);
        if (typeof chrome !== 'undefined' && chrome.storage) chrome.storage.local.set({ sysPref: state.sysPref });
    });
    f('btn-lang').addEventListener('click', () => {
        state.sysPref.lang = state.sysPref.lang === 'id' ? 'en' : 'id';
        applyLanguage();
        localStorage.setItem('flowork_lang', state.sysPref.lang);
        if (typeof chrome !== 'undefined' && chrome.storage) chrome.storage.local.set({ sysPref: state.sysPref });
    });

    // V6 Dock Navigation Logic
    document.querySelectorAll('.dock-item').forEach(btn => {
        btn.onclick = () => {
            document.querySelectorAll('.dock-item').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            if(btn.id === 'nav-settings') {
                state.view = 'form';
                updateView();
            } else if (btn.id === 'nav-home') {
                state.view = state.images.length > 0 ? 'canvas' : 'empty';
                updateView();
            }
        };
    });

    // 1. File Upload Logic
    const handleImg = (filesRaw) => {
        const files = Array.from(filesRaw).filter(file => file.type.startsWith('image/'));
        if(!files.length) return;

        let loaded = 0;
        files.forEach(file => {
            const reader = new FileReader();
            reader.onload = ev => {
                state.images.push({
                    id: Date.now() + Math.random(),
                    filename: file.name,
                    raw: ev.target.result,
                    svg: null,
                    viewMode: 'original'
                });
                loaded++;
                if(loaded === files.length) {
                    state.activeIndex = state.images.length - files.length;
                    state.zoom = 1; state.panX = 0; state.panY = 0;
                    state.view = 'canvas';
                    updateView();
                }
            };
            reader.readAsDataURL(file);
        });
    };

    f('file-input-main').addEventListener('change', e => handleImg(e.target.files));
    if(f('file-input-change')) f('file-input-change').addEventListener('change', e => handleImg(e.target.files));

    const dropZone = f('main-drop-zone');
    dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('dragover'); });
    dropZone.addEventListener('dragleave', (e) => { e.preventDefault(); dropZone.classList.remove('dragover'); });
    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('dragover');
        if (e.dataTransfer.files.length) handleImg(e.dataTransfer.files);
    });

    // 2. Navigation
    f('btn-prev').addEventListener('click', () => {
        if(state.activeIndex > 0) {
            state.activeIndex--; state.zoom = 1; state.panX = 0; state.panY = 0;
            updateView();
        }
    });
    f('btn-next').addEventListener('click', () => {
        if(state.activeIndex < state.images.length - 1) {
            state.activeIndex++; state.zoom = 1; state.panX = 0; state.panY = 0;
            updateView();
        }
    });

    // 3. Settings Form Logic
    ['colors', 'blur', 'speckle'].forEach(id => {
        f('opt-' + id).addEventListener('input', (e) => {
            state.options[id] = parseInt(e.target.value);
            f('val-' + id).innerText = e.target.value;
            if (typeof chrome !== 'undefined' && chrome.storage) chrome.storage.local.set({ svgOptions: state.options });
        });
    });

    // 4. Action Dock Buttons
    f('act-settings').addEventListener('click', () => { state.view = 'form'; updateView(); });
    f('act-cancel').addEventListener('click', () => { state.view = state.images.length ? 'canvas' : 'empty'; updateView(); });
    f('act-apply').addEventListener('click', () => { state.view = state.images.length ? 'canvas' : 'empty'; updateView(); });

    f('act-clear').addEventListener('click', () => {
        if(state.images.length === 0) return showToast('Upload gambar dulu!', 'error');
        state.images = []; state.activeIndex = 0; state.zoom = 1; state.panX = 0; state.panY = 0;
        state.view = 'empty';
        // Kembalikan highlight Home tab
        document.querySelectorAll('.dock-item').forEach(b => b.classList.remove('active'));
        f('nav-home').classList.add('active');
        updateView();
        showToast('Semua Kanvas dibersihkan', 'success');
    });

    f('act-process-all').addEventListener('click', () => processBulk(false));
    f('act-process-single').addEventListener('click', () => processBulk(true));

    f('act-view-orig').addEventListener('click', () => {
        if(state.images[state.activeIndex]) { state.images[state.activeIndex].viewMode = 'original'; updateView(); }
    });
    f('act-view-vect').addEventListener('click', () => {
        if(state.images[state.activeIndex] && state.images[state.activeIndex].svg) { state.images[state.activeIndex].viewMode = 'vector'; updateView(); }
    });

    f('act-copy').addEventListener('click', () => {
        const activeImg = state.images[state.activeIndex];
        if(activeImg && activeImg.svg) {
            navigator.clipboard.writeText(activeImg.svg).then(() => showToast('SVG Tercopy!', 'success'));
        }
    });

    f('act-save').addEventListener('click', () => {
        const activeImg = state.images[state.activeIndex];
        if(activeImg && activeImg.svg) {
            const cleanName = activeImg.filename.split('.')[0] + '_vector.svg';
            const b64 = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(activeImg.svg)));
            const a = document.createElement('a'); a.href = b64; a.download = cleanName; a.click();
            showToast('Mengunduh...', 'success');
        }
    });

    // 5. Canvas Zoom & Drag
    const workspace = f('view-app-canvas');
    workspace.addEventListener('wheel', e => {
        e.preventDefault();
        state.zoom = Math.max(0.1, Math.min(state.zoom * (e.deltaY > 0 ? 0.9 : 1.1), 10));
        applyTransform();
    }, { passive: false });

    workspace.addEventListener('mousedown', e => {
        if(e.target.closest('.thumbnail-strip') || e.target.closest('.v6-action-dock') || e.target.closest('button')) return;
        state.isDragging = true;
        state.startX = e.clientX - state.panX;
        state.startY = e.clientY - state.panY;
    });

    window.addEventListener('mouseup', () => state.isDragging = false);
    window.addEventListener('mousemove', e => {
        if(!state.isDragging) return;
        state.panX = e.clientX - state.startX;
        state.panY = e.clientY - state.startY;
        applyTransform();
    });
}

// ==========================================
// CORE LOGIC & RENDER ENGINE
// ==========================================
function applyTransform() {
    const zc = document.getElementById('zoom-container');
    if (zc) zc.style.transform = `translate(${state.panX}px, ${state.panY}px) scale(${state.zoom})`;
}

async function processBulk(single = false) {
    if (!state.isEngineLoaded) return showToast('Tunggu loading...', 'error');
    if (state.images.length === 0) return showToast('Upload gambar dulu!', 'error');

    state.isProcessing = true;
    updateView();

    const targets = single ? [state.activeIndex] : state.images.map((_, i) => i).filter(i => !state.images[i].svg);

    for (let i = 0; i < targets.length; i++) {
        let idx = targets[i];
        state.activeIndex = idx;
        updateView();
        await processSingleAsync(state.images[idx]);
        updateView();
    }

    state.isProcessing = false;
    showToast('Selesai!', 'success');
    updateView();
}

function processSingleAsync(imgObj) {
    return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = img.width; canvas.height = img.height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0);
            const smoothedImage = canvas.toDataURL('image/png');

            const options = {
                numberofcolors: state.options.colors,
                ltres: 0.5, qtres: 0.5, pathomit: state.options.speckle * 4,
                blurradius: state.options.blur, strokewidth: 0, viewbox: true, scale: 1, roundcoords: 1, desc: false
            };

            setTimeout(() => {
                try {
                    window.ImageTracer.imageToSVG(smoothedImage, (svgstr) => {
                        imgObj.svg = svgstr;
                        imgObj.viewMode = 'vector';
                        resolve();
                    }, options);
                } catch (e) {
                    showToast('Gagal: ' + e.message, 'error');
                    resolve();
                }
            }, 50);
        };
        img.src = imgObj.raw;
    });
}

function renderThumbnails() {
    const strip = document.getElementById('thumbnail-strip');
    if(!strip) return;
    strip.innerHTML = '';
    state.images.forEach((img, idx) => {
        const thumb = document.createElement('div');
        thumb.className = `thumb-item ${idx === state.activeIndex ? 'active' : ''}`;
        thumb.style.backgroundImage = `url(${img.raw})`;
        thumb.onclick = () => {
            state.activeIndex = idx; state.zoom = 1; state.panX = 0; state.panY = 0;
            updateView();
        };

        if(img.svg) {
            const badge = document.createElement('div');
            badge.className = 'thumb-badge';
            badge.innerText = '✓';
            thumb.appendChild(badge);
        }
        strip.appendChild(thumb);
    });
}

// [REFAC V6] Hide/Show Nav Dock Logic Di Sini!
function updateView() {
    const f = (id) => document.getElementById(id);
    const mainDock = f('v6-main-dock');

    ['view-app-empty', 'view-app-canvas', 'view-form'].forEach(id => {
        const el = f(id);
        if(el) el.classList.add('hidden');
    });

    if (state.view === 'form') {
        f('view-form').classList.remove('hidden');
        if(mainDock) mainDock.classList.remove('hidden'); // Munculkan Home/Settings Dock
    } else if (state.view === 'canvas' && state.images.length > 0) {
        f('view-app-canvas').classList.remove('hidden');

        // HILANGKAN Home/Settings Dock, biar Action Dock ambil alih di bawah
        if(mainDock) mainDock.classList.add('hidden');

        const activeImg = state.images[state.activeIndex];
        const isVect = activeImg && activeImg.viewMode === 'vector';

        f('act-view-orig').classList.toggle('hidden', !isVect);
        f('act-copy').classList.toggle('hidden', !isVect);
        f('act-save').classList.toggle('hidden', !isVect);

        f('act-view-vect').classList.toggle('hidden', isVect || !activeImg?.svg);
        f('act-process-single').classList.toggle('hidden', isVect || !!activeImg?.svg);

        const hasUnprocessed = state.images.some(i => !i.svg);
        f('act-process-all').classList.toggle('hidden', isVect || !hasUnprocessed || state.images.length <= 1);

        const imgEl = f('canvas-img');
        const vectEl = f('vector-container');

        if (activeImg) {
            if(isVect && activeImg.svg) {
                imgEl.classList.add('hidden');
                vectEl.classList.remove('hidden');
                vectEl.innerHTML = activeImg.svg;
            } else {
                vectEl.classList.add('hidden');
                imgEl.onload = () => { applyTransform(); };
                imgEl.src = activeImg.raw;
                imgEl.classList.remove('hidden');
            }
            if(f('gallery-counter')) f('gallery-counter').innerText = `${state.activeIndex + 1} / ${state.images.length}`;
        }

        applyTransform();
        renderThumbnails();
    } else {
        f('view-app-empty').classList.remove('hidden');
        if(mainDock) mainDock.classList.remove('hidden'); // Munculkan Home/Settings Dock
    }
}

// ==========================================
// V6 SYSTEM TOAST
// ==========================================
function showToast(msg, type) {
    if (window['sweetalert2']) {
        window['sweetalert2'].default.fire({
            title: type === 'error' ? 'Oops!' : 'Info',
            text: msg,
            icon: type,
            background: state.sysPref.theme === 'light' ? '#ffffff' : '#1e1e23',
            color: state.sysPref.theme === 'light' ? '#1E1B4B' : '#ffffff',
            toast: true, position: 'top-end', showConfirmButton: false, timer: 3000
        });
    } else if (typeof chrome !== 'undefined' && chrome.notifications) {
        chrome.notifications.create({ type: 'basic', iconUrl: 'icon.svg', title: 'SVG Converter', message: msg });
    } else {
        console.log("Toast:", msg);
    }
}