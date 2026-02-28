module.exports = {
  state: {
      tab: 'info', form: false,
      zoom: 1, panX: 0, panY: 0, isDragging: false, startX: 0, startY: 0,

      // BULK STATE
      images: [],
      activeIndex: 0,
      isProcessing: false,
      isEngineLoaded: false,

      options: { colors: 48, blur: 1, speckle: 2 }
  },
  sys: null,

  menus: {
    sidebar: [],
    mainDock: [
      { id: 'tab-info', icon: '🪄', labelKey: 'home', active: true },
      { id: 'tab-app', icon: '⚙️', labelKey: 'tools' }
    ],
    actionDock: []
  },

  mount(sys) {
    this.sys = sys;

    // JAWABAN BUG NO 3: DYNAMIC SCRIPT INJECTION KARENA INNERHTML VUE NGE-BLOCK SCRIPT
    if (typeof window.ImageTracer === 'undefined') {
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/imagetracerjs@1.2.6/imagetracer_v1.2.6.min.js';
        script.onload = () => { this.state.isEngineLoaded = true; };
        document.head.appendChild(script);
    } else {
        this.state.isEngineLoaded = true;
    }

    this.bindEvents();
    this.updateView();
  },

  unmount() { this.sys.root.innerHTML = ''; },
  find(selector) { return this.sys.root.querySelector(selector); },

  onMenuAction(actionId) {
    if (this.state.isProcessing) return; // Kunci saat lagi render bulk

    const t = this.sys.t;

    if (actionId === 'tab-info') { this.state.tab = 'info'; this.state.form = false; this.updateView(); }
    if (actionId === 'tab-app') { this.state.tab = 'app'; this.state.form = false; this.updateView(); }

    if (actionId === 'act-settings') { this.state.form = true; this.updateView(); }
    if (actionId === 'act-cancel' || actionId === 'act-apply') { this.state.form = false; this.updateView(); }

    if (actionId === 'act-clear') {
        if(this.state.images.length === 0) return this.sys.toast(t.msgNoImg, 'error');
        this.state.images = [];
        this.state.activeIndex = 0;
        this.state.zoom = 1; this.state.panX = 0; this.state.panY = 0;
        this.applyTransform();
        this.updateView();
        this.sys.toast(t.msgCleared, 'success');
    }

    if (actionId === 'act-process-all') {
        this.processBulk();
    }

    if (actionId === 'act-process-single') {
        this.processBulk(true); // mode 1 aja
    }

    if (actionId === 'act-view-orig') {
        if(this.state.images[this.state.activeIndex]) {
            this.state.images[this.state.activeIndex].viewMode = 'original';
            this.updateView();
        }
    }

    if (actionId === 'act-view-vect') {
        if(this.state.images[this.state.activeIndex] && this.state.images[this.state.activeIndex].svg) {
            this.state.images[this.state.activeIndex].viewMode = 'vector';
            this.updateView();
        }
    }

    if (actionId === 'act-copy') {
        const activeImg = this.state.images[this.state.activeIndex];
        if(activeImg && activeImg.svg) {
            this.sys.copy(activeImg.svg);
        }
    }

    if (actionId === 'act-save') {
        const activeImg = this.state.images[this.state.activeIndex];
        if(activeImg && activeImg.svg) {
            const cleanName = activeImg.filename.split('.')[0] + '_vector.svg';
            const b64 = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(activeImg.svg)));
            this.sys.download(cleanName, b64);
        }
    }
  },

  bindEvents() {
    const f = (s) => this.find(s);

    // BINDING ATC BUTTONS
    if(f('#btn-atc-hero')) f('#btn-atc-hero').onclick = () => this.onMenuAction('tab-app');
    if(f('#btn-atc-bottom')) f('#btn-atc-bottom').onclick = () => this.onMenuAction('tab-app');

    // BULK UPLOAD HANDLER
    const handleImg = (e) => {
        const files = Array.from(e.target.files);
        if(!files.length) return;

        let loaded = 0;
        files.forEach(file => {
            const reader = new FileReader();
            reader.onload = ev => {
                this.state.images.push({
                    id: Date.now() + Math.random(),
                    filename: file.name,
                    raw: ev.target.result,
                    svg: null,
                    viewMode: 'original'
                });
                loaded++;

                if(loaded === files.length) {
                    this.state.activeIndex = this.state.images.length - files.length;
                    this.state.zoom = 1; this.state.panX = 0; this.state.panY = 0;
                    this.applyTransform();
                    this.updateView();
                }
            };
            reader.readAsDataURL(file);
        });
    };

    if(f('#file-input-main')) f('#file-input-main').onchange = handleImg;
    if(f('#file-input-change')) f('#file-input-change').onchange = handleImg;

    // Gallery Navigation Slider
    if(f('#btn-prev')) f('#btn-prev').onclick = () => {
        if(this.state.activeIndex > 0) {
            this.state.activeIndex--; this.state.zoom = 1; this.state.panX = 0; this.state.panY = 0;
            this.applyTransform(); this.updateView();
        }
    };
    if(f('#btn-next')) f('#btn-next').onclick = () => {
        if(this.state.activeIndex < this.state.images.length - 1) {
            this.state.activeIndex++; this.state.zoom = 1; this.state.panX = 0; this.state.panY = 0;
            this.applyTransform(); this.updateView();
        }
    };

    ['colors', 'blur', 'speckle'].forEach(id => {
        const el = f('#opt-' + id);
        if(el) {
            el.oninput = (e) => {
                this.state.options[id] = parseInt(e.target.value);
                const valEl = f('#val-' + id);
                if(valEl) valEl.innerText = e.target.value;
            };
        }
    });

    const workspace = f('#view-app-canvas');
    if(workspace) {
        workspace.addEventListener('wheel', e => {
            e.preventDefault();
            this.state.zoom = Math.max(0.1, Math.min(this.state.zoom * (e.deltaY > 0 ? 0.9 : 10), 10));
            this.applyTransform();
        }, { passive: false });

        workspace.addEventListener('mousedown', e => {
            // Jangan halangi klik di thumbnail / gallery nav / badge
            if(e.target.closest('#gallery-nav') || e.target.closest('#thumbnail-strip') || e.target.closest('.canvas-badge')) return;
            this.state.isDragging = true;
            this.state.startX = e.clientX - this.state.panX;
            this.state.startY = e.clientY - this.state.panY;
        });
        window.addEventListener('mouseup', () => this.state.isDragging = false);
        window.addEventListener('mousemove', e => {
            if(!this.state.isDragging) return;
            this.state.panX = e.clientX - this.state.startX;
            this.state.panY = e.clientY - this.state.startY;
            this.applyTransform();
        });

        workspace.addEventListener('touchstart', e => {
            if(e.target.closest('#gallery-nav') || e.target.closest('#thumbnail-strip') || e.target.closest('.canvas-badge')) return;
            if(e.touches.length === 1) {
               this.state.isDragging = true;
               this.state.startX = e.touches[0].clientX - this.state.panX;
               this.state.startY = e.touches[0].clientY - this.state.panY;
            }
        });
        workspace.addEventListener('touchmove', e => {
            if(!this.state.isDragging || e.touches.length !== 1) return;
            this.state.panX = e.touches[0].clientX - this.state.startX;
            this.state.panY = e.touches[0].clientY - this.state.startY;
            this.applyTransform();
        });
        workspace.addEventListener('touchend', () => this.state.isDragging = false);
    }
  },

  updateView() {
    const f = (s) => this.find(s);
    ['#view-info', '#view-app', '#view-app-empty', '#view-app-canvas', '#view-form'].forEach(id => { if(f(id)) f(id).classList.add('hidden'); });

    this.sys.setNav(this.state.tab === 'info' ? 'tab-info' : 'tab-app');

    if (this.state.tab === 'info') {
        if(f('#view-info')) f('#view-info').classList.remove('hidden');
        this.sys.setActionDock([]);
    } else {
        if(f('#view-app')) f('#view-app').classList.remove('hidden');

        if (this.state.form) {
            if(f('#view-form')) f('#view-form').classList.remove('hidden');
            this.sys.setActionDock([
                { id: 'act-cancel', icon: '✖️', labelKey: 'actionCancel', color: 'danger' },
                { id: 'act-apply', icon: '✅', labelKey: 'btnApply', color: 'green' }
            ]);
        } else {
            if (this.state.images.length > 0) {
                if(f('#view-app-canvas')) f('#view-app-canvas').classList.remove('hidden');

                const activeImg = this.state.images[this.state.activeIndex];
                const cImg = f('#canvas-img');
                const cVect = f('#vector-container');

                // RENDER GAMBAR KE KANVAS
                if(cImg && cVect && activeImg) {
                    if(activeImg.viewMode === 'original' || !activeImg.svg) {
                        cImg.src = activeImg.raw;
                        cImg.style.display = 'block';
                        cVect.style.display = 'none';
                    } else {
                        cImg.style.display = 'none';
                        cVect.style.display = 'flex';
                        cVect.innerHTML = activeImg.svg;
                        const svgEl = cVect.querySelector('svg');
                        if(svgEl) {
                            svgEl.removeAttribute('width'); svgEl.removeAttribute('height');
                            svgEl.style.width = '100%'; svgEl.style.height = '100%';
                        }
                    }
                }

                // RENDER STRIP THUMBNAIL (JAWABAN BUG NO 2)
                const thumbStrip = f('#thumbnail-strip');
                if (thumbStrip) {
                    thumbStrip.classList.remove('hidden');
                    let thumbHtml = '';
                    this.state.images.forEach((img, idx) => {
                        const activeClass = idx === this.state.activeIndex ? 'active' : '';
                        const checkBadge = img.svg ? `<div class="thumb-badge">✓</div>` : '';
                        thumbHtml += `<div class="thumb-item ${activeClass}" data-idx="${idx}" style="background-image: url(${img.raw});">${checkBadge}</div>`;
                    });
                    thumbStrip.innerHTML = thumbHtml;

                    // Bind event klik di thumbnail
                    const thumbs = thumbStrip.querySelectorAll('.thumb-item');
                    thumbs.forEach(th => {
                        th.onclick = (e) => {
                            this.state.activeIndex = parseInt(e.target.getAttribute('data-idx') || e.target.parentElement.getAttribute('data-idx'));
                            this.state.zoom = 1; this.state.panX = 0; this.state.panY = 0;
                            this.applyTransform();
                            this.updateView();
                        };
                    });
                }

                // UPDATE NAVIGATOR TEXT
                if(f('#gallery-counter')) f('#gallery-counter').innerText = `${this.state.activeIndex + 1} / ${this.state.images.length}`;
                if(f('#gallery-filename')) f('#gallery-filename').innerText = activeImg ? activeImg.filename : '';

                // UPDATE ACTION DOCK
                let docks = [
                    { id: 'act-clear', icon: '🗑️', labelKey: 'actionClear', color: 'danger' },
                    { id: 'act-settings', icon: '⚙️', labelKey: 'actionSettings', color: 'gray' },
                ];

                if(this.state.images.length > 1) {
                    docks.push({ id: 'act-process-all', icon: '⚡', labelKey: 'actionProcess', color: 'yellow' });
                }
                if(!activeImg.svg) {
                    docks.push({ id: 'act-process-single', icon: '✨', labelKey: 'actionProcessSingle', color: 'yellow' });
                }

                if(activeImg && activeImg.svg) {
                    if(activeImg.viewMode === 'original') {
                        docks.push({ id: 'act-view-vect', icon: '🎨', labelKey: 'actionViewVect', color: 'blue' });
                    } else {
                        docks.push({ id: 'act-view-orig', icon: '🖼️', labelKey: 'actionViewOrig', color: 'blue' });
                    }
                    docks.push({ id: 'act-copy', icon: '📋', labelKey: 'actionCopy', color: 'green' });
                    docks.push({ id: 'act-save', icon: '💾', labelKey: 'actionSave', color: 'green' });
                }

                this.sys.setActionDock(docks);
            } else {
                if(f('#view-app-empty')) f('#view-app-empty').classList.remove('hidden');
                if(f('#thumbnail-strip')) f('#thumbnail-strip').classList.add('hidden');
                this.sys.setActionDock([]);
            }
        }
    }
  },

  applyTransform() {
      const zc = this.find('#zoom-container');
      if (zc) zc.style.transform = `translate(${this.state.panX}px, ${this.state.panY}px) scale(${this.state.zoom})`;
  },

  preprocessImage(imgSrc, callback) {
      const img = new Image();
      img.onload = () => {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          const targetWidth = 1024;
          const scaleFactor = img.width < targetWidth ? targetWidth / img.width : 1;

          canvas.width = img.width * scaleFactor;
          canvas.height = img.height * scaleFactor;

          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          callback(canvas.toDataURL('image/png'));
      };
      img.src = imgSrc;
  },

  // BULK ASYNC PROCESS
  async processBulk(singleMode = false) {
      if (!this.state.isEngineLoaded || typeof window.ImageTracer === 'undefined') {
          return this.sys.toast(this.sys.t.msgEngineLoad, 'error');
      }

      let targets = [];
      if (singleMode) {
          if(!this.state.images[this.state.activeIndex].svg) targets.push(this.state.activeIndex);
      } else {
          for(let i=0; i < this.state.images.length; i++) {
              if(!this.state.images[i].svg) targets.push(i);
          }
      }

      if(targets.length === 0) return this.sys.toast(this.sys.t.msgAllDone, 'success');

      this.state.isProcessing = true;

      for(let step = 0; step < targets.length; step++) {
          let idx = targets[step];
          this.state.activeIndex = idx; // Fokus ke gambar yg lagi diproses
          this.updateView();

          let rawMsg = this.sys.t.msgProcessing.replace('{n}', step + 1).replace('{total}', targets.length);
          this.sys.toast(rawMsg, 'loading');

          await this.processSingleAsync(this.state.images[idx]);
          this.updateView();
      }

      this.state.isProcessing = false;
      this.sys.toast(this.sys.t.msgSuccessBulk, 'success');
      this.updateView();
  },

  processSingleAsync(imgObj) {
      return new Promise((resolve) => {
          this.preprocessImage(imgObj.raw, (smoothedImage) => {
              const options = {
                  numberofcolors: this.state.options.colors,
                  ltres: 0.5, qtres: 0.5, pathomit: this.state.options.speckle * 4,
                  blurradius: this.state.options.blur, strokewidth: 0, viewbox: true, scale: 1, roundcoords: 1, desc: false
              };

              // Jeda eksekusi ke event loop berikutnya biar browser gak nge-hang
              setTimeout(() => {
                  try {
                      window.ImageTracer.imageToSVG(smoothedImage, (svgstr) => {
                          imgObj.svg = svgstr;
                          imgObj.viewMode = 'vector';
                          resolve();
                      }, options);
                  } catch (err) {
                      resolve();
                  }
              }, 100);
          });
      });
  }
};