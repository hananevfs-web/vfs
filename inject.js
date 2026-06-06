// inject.js - TITAN GLOBAL SYNC ENGINE V44.5 (UNIVERSAL SITE-WIDE SYNC EDITION)
// FINAL BYPASS & CSP FIX - MULTI-CLIENT SUPPORTED - STABLE DB V2 [ZERO-LATENCY INTERACTION]
(function() {
    'use strict';
    let currentActiveId = null; 
    // --- 1. الإعدادات الزمنية المحدثة ---
    const MOTION_TIMESTAMPS = {
        'far':    { start: 0,  end: 5  },
        'near':   { start: 6,  end: 10 },
        'smile':  { start: 11, end: 15 },
        'up':     { start: 16,  end: 20 },
        'down':   { start: 21, end: 25 },
        'left':   { start: 26, end: 30 },
        'right':  { start: 31, end: 35 },
        // الحركات المتقدمة:
        'up-r':   { start: 36, end: 40 },
        'up-l':   { start: 41, end: 45 },
        'down-r': { start: 46, end: 50 },
        'down-l': { start: 51, end: 55 }
    };

    // --- TRUSTED TYPES BYPASS POLICY ---
    let titanPolicy = {
        createHTML: (string) => string 
    };

    if (window.trustedTypes && window.trustedTypes.createPolicy) {
        if (!window.trustedTypes.defaultPolicy) {
            try {
                titanPolicy = window.trustedTypes.createPolicy('default', {
                    createHTML: (string) => string
                });
            } catch (e) {
                console.warn("TITAN: Couldn't create default policy, trying custom name...");
                try {
                    titanPolicy = window.trustedTypes.createPolicy('titanPolicy', {
                        createHTML: (string) => string
                    });
                } catch (err) {
                    console.error("TITAN: Trusted Types policy completely blocked.", err);
                }
            }
        } else {
            titanPolicy = window.trustedTypes.defaultPolicy;
        }
    }

    // --- 2. المحرك التقني لتزييف الكاميرا (صافي وبدون تشويش نهائياً للموقع) ---
    const canvas = document.createElement('canvas');
    canvas.width = 1280; canvas.height = 720;
    const ctx = canvas.getContext('2d', { 
        alpha: false, 
        desynchronized: true, 
        willReadFrequently: false 
    });

    const video = document.createElement('video');
    video.muted = true; video.loop = true; video.playsInline = true;
    video.setAttribute('webkit-playsinline', 'true');
    video.crossOrigin = "anonymous"; 

    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const originalGUM = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
        
        navigator.mediaDevices.getUserMedia = async function(constraints) {
            if (constraints && constraints.video) {
                console.log("Titan: Camera Access Intercepted.");
                
                if (constraints.video.deviceId) delete constraints.video.deviceId;
                if (constraints.video.groupId) delete constraints.video.groupId;

                const stream = canvas.captureStream(30);
                const videoTrack = stream.getVideoTracks()[0];

                Object.defineProperty(videoTrack, 'label', { get: () => 'Integrated Camera' });
                
                videoTrack.getCapabilities = () => ({
                    aspectRatio: { max: 1.7777777778, min: 1.3333333333 },
                    frameRate: { max: 60, min: 10 },
                    width: { max: 1920, min: 320 },
                    height: { max: 1080, min: 240 },
                    facingMode: ['user', 'environment']
                });

                videoTrack.getSettings = () => ({
                    frameRate: 30, width: 1280, height: 720,
                    aspectRatio: 1.7777777778, facingMode: 'user', deviceId: 'titan-pro-v44.0'
                });

                videoTrack.applyConstraints = async () => Promise.resolve();

                if (constraints.audio) {
                    try {
                        const ac = new (window.AudioContext || window.webkitAudioContext)();
                        const dest = ac.createMediaStreamDestination();
                        const osc = ac.createOscillator(); 
                        osc.connect(dest); osc.start();
                        stream.addTrack(dest.stream.getAudioTracks()[0]);
                    } catch (e) { console.warn("Titan Audio Shadowing Failed."); }
                }
                return Promise.resolve(stream);
            }
            return originalGUM(constraints);
        };
    }

    // --- 3. إدارة البيانات والمزامنة اللحظية المستمرة للمحافظة على الإعدادات الحية ---
    const DB_NAME = "Titan_Global_MultiClient_DB";
    let db, videoPool = {}, isMasterVideo = false, currentActivePose = null;
    let clients = [], activeClientId = null, isAutoMode = false;
    let isDarkMode = true; 
    let uiPosition = 'right'; 
    let blurAmount = 0; 
    let isMinimized = false; // حفظ حالة تصغير وتكبير القائمة

    const requestGlobalSettings = () => window.dispatchEvent(new CustomEvent("MESSAGE_FROM_INJECT", { detail: { action: "GET_SETTINGS" } }));
    const saveGlobalSettings = (data) => window.dispatchEvent(new CustomEvent("MESSAGE_FROM_INJECT", { detail: { action: "SAVE_SETTINGS", data: data } }));

    window.addEventListener("SETTINGS_FOR_INJECT", (event) => {
        const res = event.detail;
        if (!res) return;

        uiPosition = res.titan_ui_pos || 'right';
        applyPos(uiPosition);
        
        if (res.titan_ui_visible === false) {
            ui.style.display = 'none';
            if (floatingBtn) floatingBtn.style.display = 'flex';
        } else {
            ui.style.display = 'block';
            if (floatingBtn) floatingBtn.style.display = 'none';
        }

        const oldId = currentActiveId;
        currentActiveId = res.titan_active_id || null;
        clients = res.titan_clients || [];
        activeClientId = currentActiveId;
        isAutoMode = res.titan_auto_mode !== undefined ? res.titan_auto_mode : isAutoMode;
        isDarkMode = res.titan_theme !== undefined ? res.titan_theme : isDarkMode;
        
        // استعادة القيمة العالمية للتشويش من الإضافة لجميع المواقع
        blurAmount = res.titan_blur_amount !== undefined ? res.titan_blur_amount : blurAmount;
        // استعادة حالة تصغير الواجهة عالمياً
        isMinimized = res.titan_ui_minimized !== undefined ? res.titan_ui_minimized : isMinimized;

        applyTheme();

        if (video && activeClientId !== oldId) {
            video.pause();
            if (video.src && video.src.startsWith('blob:')) URL.revokeObjectURL(video.src);
            video.src = "";
            video.load(); 
            currentActivePose = null;
            if (currentActiveId) loadClientVideos(currentActiveId);
        }

        drawUI(); 
        applyMinState(); // تطبيق حالة التصغير المسترجعة
    });

    const dbReq = indexedDB.open(DB_NAME, 2); 
    dbReq.onupgradeneeded = e => {
        const dbInstance = e.target.result;
        if (!dbInstance.objectStoreNames.contains("videos")) {
            dbInstance.createObjectStore("videos");
        }
    };
    dbReq.onsuccess = e => { db = e.target.result; requestGlobalSettings(); };

    async function loadClientVideos(clientId) {
        if (!db) return;
        Object.values(videoPool).forEach(url => { try { URL.revokeObjectURL(url); } catch(e){} });
        videoPool = {};
        isMasterVideo = false;
        
        const tx = db.transaction("videos", "readonly");
        const store = tx.objectStore("videos");
        
        const masterReq = store.get(`${clientId}_master`);
        masterReq.onsuccess = () => {
            if (masterReq.result) {
                isMasterVideo = true;
                videoPool['master'] = URL.createObjectURL(masterReq.result);
                video.src = videoPool['master'];
                video.play().catch(()=>{});
            }
        };

        const keys = Object.keys(MOTION_TIMESTAMPS);
        for (const k of keys) {
            const req = store.get(`${clientId}_${k}`);
            const currentKey = k;
            req.onsuccess = () => {
                if (req.result) {
                    videoPool[currentKey] = URL.createObjectURL(req.result);
                    if (!isMasterVideo && (currentKey === 'far' || currentKey === 'near')) {
                        if(!video.src || video.src === "") {
                            video.src = videoPool[currentKey];
                            video.play().catch(()=>{});
                        }
                    }
                }
                drawUI();
                applyMinState();
            };
        }
    }

    // --- النافذة المنبثقة المتقدمة والموحدة لإضافة وتعديل العميل بالكامل ---
    window.openTitanClientModal = function(clientId = null) {
        const isEdit = clientId !== null;
        const clientData = isEdit ? clients.find(c => c.id === clientId) : { name: '', email: '', password: '', webRefNumber: '' };
        
        if (isEdit && !clientData) return alert("Client not found.");

        const oldModal = document.getElementById("titan-client-modal-container");
        if (oldModal) oldModal.remove();

        const wrapper = document.createElement('div');
        wrapper.id = "titan-client-modal-container";
        
        const bg = isDarkMode ? "#111" : "#fff";
        const text = isDarkMode ? "#fff" : "#000";
        const border = isDarkMode ? "1px solid rgba(0, 255, 136, 0.4)" : "1px solid rgba(0, 0, 0, 0.2)";
        const inputBg = isDarkMode ? "#222" : "#f5f5f5";
        const inputBorder = isDarkMode ? "#333" : "#ccc";

        wrapper.innerHTML = `
            <div style="position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.7); z-index:2147483646;"></div>
            <div id="titan-client-modal" style="position:fixed; top:50%; left:50%; transform:translate(-50%, -50%); background:${bg}; border:${border}; padding:22px; z-index:2147483647; border-radius:14px; width:320px; box-shadow:0 12px 40px rgba(0,0,0,0.5); font-family:sans-serif; color:${text}; direction:ltr;">
                <h3 style="margin-top:0; margin-bottom:18px; color:#0f8; font-size:16px; font-weight:bold; display:flex; justify-content:space-between; align-items:center;">
                    <span>${isEdit ? 'Edit Client Details' : 'Add New Client'}</span>
                    <span id="close-client-modal" style="cursor:pointer; color:#f44; font-size:16px;">✕</span>
                </h3>
                
                <div style="margin-bottom:12px;">
                    <label style="display:block; font-size:11px; color:#888; margin-bottom:4px; font-weight:bold;">CLIENT FULL NAME</label>
                    <input type="text" id="modal-client-name" value="${clientData.name || ''}" placeholder="John Doe" style="width:100%; box-sizing:border-box; background:${inputBg}; color:${text}; border:1px solid ${inputBorder}; padding:8px; border-radius:6px; font-size:12px; outline:none;">
                </div>

                <div style="margin-bottom:12px;">
                    <label style="display:block; font-size:11px; color:#888; margin-bottom:4px; font-weight:bold;">EMAIL / USERNAME</label>
                    <input type="text" id="modal-client-email" value="${clientData.email || ''}" placeholder="john.doe@email.com" style="width:100%; box-sizing:border-box; background:${inputBg}; color:${text}; border:1px solid ${inputBorder}; padding:8px; border-radius:6px; font-size:12px; outline:none;">
                </div>

                <div style="margin-bottom:12px;">
                    <label style="display:block; font-size:11px; color:#888; margin-bottom:4px; font-weight:bold;">PASSWORD</label>
                    <input type="password" id="modal-client-password" value="${clientData.password || ''}" placeholder="**********" style="width:100%; box-sizing:border-box; background:${inputBg}; color:${text}; border:1px solid ${inputBorder}; padding:8px; border-radius:6px; font-size:12px; outline:none;">
                </div>

                <div style="margin-bottom:20px;">
                    <label style="display:block; font-size:11px; color:#888; margin-bottom:4px; font-weight:bold;">WEB REFERENCE NUMBER</label>
                    <input type="text" id="modal-client-ref" value="${clientData.webRefNumber || ''}" placeholder="E.g. ITA123456789" style="width:100%; box-sizing:border-box; background:${inputBg}; color:${text}; border:1px solid ${inputBorder}; padding:8px; border-radius:6px; font-size:12px; outline:none;">
                </div>

                <div style="display:flex; gap:10px;">
                    <button id="save-client-modal" style="flex:1; background:#0f8; color:#000; border:none; padding:9px; border-radius:6px; cursor:pointer; font-weight:bold; font-size:12px; transition:opacity 0.2s;">Save profile</button>
                    <button id="cancel-client-modal" style="flex:1; background:#444; color:#fff; border:none; padding:9px; border-radius:6px; cursor:pointer; font-size:12px;">Cancel</button>
                </div>
            </div>
        `;
        document.body.appendChild(wrapper);

        const closeModal = () => wrapper.remove();
        document.getElementById('close-client-modal').onclick = closeModal;
        document.getElementById('cancel-client-modal').onclick = closeModal;

        document.getElementById('save-client-modal').onclick = function() {
            const nameVal = document.getElementById('modal-client-name').value.trim();
            const emailVal = document.getElementById('modal-client-email').value.trim();
            const passVal = document.getElementById('modal-client-password').value.trim();
            const refVal = document.getElementById('modal-client-ref').value.trim();

            if (!nameVal) return alert("Client Name is required.");

            let updatedClients;
            let targetActiveId = activeClientId;

            if (isEdit) {
                updatedClients = clients.map(c => c.id === clientId ? { 
                    ...c, 
                    name: nameVal,
                    email: emailVal, 
                    password: passVal, 
                    webRefNumber: refVal 
                } : c);
            } else {
                const newClient = {
                    id: 'cli_' + Date.now(),
                    name: nameVal,
                    email: emailVal,
                    password: passVal,
                    webRefNumber: refVal
                };
                updatedClients = [...clients, newClient];
                targetActiveId = newClient.id;
            }

            clients = updatedClients;
            activeClientId = targetActiveId;
            
            drawUI();
            applyMinState();
            saveGlobalSettings({ titan_clients: updatedClients, titan_active_id: targetActiveId });
            closeModal();
            
            resetAndTriggerExecution();
        };
    };

    window.openDeleteMultipleModal = function() {
        if (!db || clients.length === 0) return alert("No clients available to delete.");

        let deleteListHtml = clients.map(c => 
            `<div style="margin:6px 0; display:flex; align-items:center; gap:10px;">
                <input type="checkbox" class="delete-chk" value="${c.id}">
                <span style="color:${c.id === activeClientId ? '#0f8' : '#fff'}; font-size:12px; font-weight:${c.id === activeClientId ? 'bold' : 'normal'}">
                    ${c.name} ${c.id === activeClientId ? ' (Active)' : ''}
                </span>
            </div>`
        ).join('');

        const wrapper = document.createElement('div');
        wrapper.id = "titan-modal-container";
        wrapper.innerHTML = `
            <div style="position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.7); z-index:2147483646;"></div>
            <div id="delete-modal" style="position:fixed; top:50%; left:50%; transform:translate(-50%, -50%); background:#111; border:2px solid #f44; padding:20px; z-index:2147483647; border-radius:15px; min-width:260px; box-shadow:0 0 50px #000; font-family:sans-serif;">
                <h4 style="color:#f44; margin-top:0; margin-bottom:10px; display:flex; justify-content:space-between; align-items:center;">
                    <span>Delete Clients</span>
                    <span id="btn-select-all-del" style="font-size:10px; background:#222; color:#bbb; padding:2px 6px; border-radius:4px; cursor:pointer;">Select All</span>
                </h4>
                <div style="max-height:200px; overflow-y:auto; margin-bottom:15px; border:1px solid #222; padding:5px; border-radius:6px;">${deleteListHtml}</div>
                <div style="display:flex; gap:10px;">
                    <button id="confirm-delete" style="flex:1; background:#f44; color:#fff; border:none; padding:8px; border-radius:5px; cursor:pointer; font-weight:bold;">Delete Selected</button>
                    <button id="cancel-delete" style="flex:1; background:#444; color:#fff; border:none; padding:8px; border-radius:5px; cursor:pointer;">Cancel</button>
                </div>
            </div>
        `;
        document.body.appendChild(wrapper);

        let allSelected = false;
        document.getElementById('btn-select-all-del').onclick = () => {
            allSelected = !allSelected;
            document.querySelectorAll('.delete-chk').forEach(cb => cb.checked = allSelected);
            document.getElementById('btn-select-all-del').innerText = allSelected ? "Deselect All" : "Select All";
        };

        document.getElementById('cancel-delete').onclick = () => wrapper.remove();
        
        document.getElementById('confirm-delete').onclick = function() {
            const selectedIds = Array.from(document.querySelectorAll('.delete-chk:checked')).map(cb => cb.value);
            if (selectedIds.length === 0) return alert("Please select at least one client to delete.");
            
            if (confirm(`Are you absolutely sure you want to delete ${selectedIds.length} selected client(s)?`)) {
                const updatedClients = clients.filter(c => !selectedIds.includes(c.id));
                let nextActiveId = selectedIds.includes(activeClientId) ? null : activeClientId;
                if (!nextActiveId && updatedClients.length > 0) {
                    nextActiveId = updatedClients[0].id;
                }

                clients = updatedClients;
                activeClientId = nextActiveId;
                drawUI();
                applyMinState();

                const tx = db.transaction("videos", "readwrite");
                const store = tx.objectStore("videos");
                selectedIds.forEach(id => {
                    Object.keys(MOTION_TIMESTAMPS).concat(['master']).forEach(k => {
                        store.delete(`${id}_${k}`);
                    });
                });

                saveGlobalSettings({ titan_clients: updatedClients, titan_active_id: nextActiveId });
                wrapper.remove();
            }
        };
    };

    window.exportTitanData = async function() {
        if (!db || clients.length === 0) return alert("No clients available to export.");

        let exportListHtml = clients.map(c => 
            `<div style="margin:5px 0; display:flex; align-items:center; gap:10px;">
                <input type="checkbox" class="export-chk" value="${c.id}" checked>
                <span style="color:#0f8; font-size:12px;">${c.name}</span>
            </div>`
        ).join('');

        const wrapper = document.createElement('div');
        wrapper.innerHTML = `
            <div style="position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.7); z-index:2147483646;"></div>
            <div id="export-modal" style="position:fixed; top:50%; left:50%; transform:translate(-50%, -50%); background:#111; border:2px solid #0f8; padding:20px; z-index:2147483647; border-radius:15px; min-width:250px; box-shadow:0 0 50px #000; font-family:sans-serif;">
                <h4 style="color:#0f8; margin-top:0;">Select Clients to Export</h4>
                <div style="max-height:200px; overflow-y:auto; margin-bottom:15px;">${exportListHtml}</div>
                <div style="display:flex; gap:10px;">
                    <button id="confirm-export" style="flex:1; background:#0f8; color:#000; border:none; padding:8px; border-radius:5px; cursor:pointer; font-weight:bold;">Export Selected</button>
                    <button id="cancel-export" style="flex:1; background:#444; color:#fff; border:none; padding:8px; border-radius:5px; cursor:pointer;">Cancel</button>
                </div>
            </div>
        `;
        document.body.appendChild(wrapper);

        document.getElementById('cancel-export').onclick = () => wrapper.remove();
        
        document.getElementById('confirm-export').onclick = async () => {
            const selectedIds = Array.from(document.querySelectorAll('.export-chk:checked')).map(cb => cb.value);
            if (selectedIds.length === 0) return alert("Please select at least one client.");
            
            const selectedClients = clients.filter(c => selectedIds.includes(c.id));
            wrapper.innerHTML = `<div style="color:#0f8; text-align:center;">Processing... Keep tab open.</div>`;

            const exportData = {
                version: "44.0",
                config: { titan_clients: selectedClients, titan_theme: isDarkMode, titan_blur_amount: blurAmount },
                videos: {}
            };

            const readPromises = [];
            const tx = db.transaction("videos", "readonly");
            const store = tx.objectStore("videos");

            for (const clientId of selectedIds) {
                const keysToGet = Object.keys(MOTION_TIMESTAMPS).concat(['master']);
                for (const keyType of keysToGet) {
                    const dbKey = `${clientId}_${keyType}`;
                    const req = store.get(dbKey);
                    
                    readPromises.push(new Promise((resolve) => {
                        req.onsuccess = () => {
                            if (req.result) {
                                const reader = new FileReader();
                                reader.onloadend = () => {
                                    exportData.videos[dbKey] = reader.result;
                                    resolve();
                                };
                                reader.readAsDataURL(req.result);
                            } else resolve();
                        };
                    }));
                }
            }

            await Promise.all(readPromises);
            
            let fileName = `titan_backup_${Date.now()}.titan`;
            if (selectedClients.length === 1) {
                const cleanName = selectedClients[0].name.replace(/[/\\?%*:|"<>\s]/g, '_');
                fileName = `titan_backup_${cleanName}.titan`;
            } else {
                fileName = `titan_custom_backup_${selectedClients.length}_clients.titan`;
            }

            const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(exportData));
            const downloadAnchor = document.createElement('a');
            downloadAnchor.setAttribute("href", dataStr);
            downloadAnchor.setAttribute("download", fileName);
            document.body.appendChild(downloadAnchor);
            downloadAnchor.click();
            downloadAnchor.remove();
            wrapper.remove();
        };
    };

    window.importTitanData = function(file) {
        if (!file || !db) return;
        const reader = new FileReader();
        reader.onload = async function(e) {
            try {
                const imported = JSON.parse(e.target.result);
                const existingIds = clients.map(c => c.id);
                const newClients = imported.config.titan_clients.filter(c => !existingIds.includes(c.id));
                const updatedClientsList = [...clients, ...newClients];

                clients = updatedClientsList;
                drawUI();
                applyMinState();
                saveGlobalSettings({ titan_clients: updatedClientsList });

                if (imported.videos) {
                    const videoKeys = Object.keys(imported.videos);
                    for (const key of videoKeys) {
                        const blob = await (await fetch(imported.videos[key])).blob();
                        const tx = db.transaction("videos", "readwrite");
                        tx.objectStore("videos").put(blob, key);
                    }
                    alert(`Import Complete: ${newClients.length} new clients added successfully.`);
                    if (activeClientId) loadClientVideos(activeClientId);
                }
            } catch (err) {
                alert("Import failed: Corrupted file.");
            }
        };
        reader.readAsText(file);
    };

    // --- 4. واجهة TITAN MICRO-CONSOLE المتقدمة V44.5 ---
    const ui = document.createElement('div');
    ui.id = 'titan-ui-v36';

    const style = document.createElement('style');
    style.textContent = `
        #titan-ui-v36 {
            position: fixed; z-index: 2147483647; width: 230px;
            border-radius: 12px; font-family: 'Inter', system-ui, sans-serif; overflow: hidden;
            box-shadow: 0 10px 30px rgba(0,0,0,0.6); transition: background 0.3s, color 0.3s, border 0.3s;
            direction: ltr;
        }
        .titan-dark-theme {
            background: rgba(10, 10, 10, 0.85); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
            border: 1px solid rgba(0, 255, 136, 0.2); color: #fff;
        }
        .titan-light-theme {
            background: rgba(245, 245, 245, 0.95); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
            border: 1px solid rgba(0, 0, 0, 0.15); color: #000;
        }
        .micro-header {
            background: rgba(255, 255, 255, 0.03); padding: 8px 12px;
            display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(255,255,255,0.05);
        }
        .status-badge {
            font-size: 9px; font-weight: 900; color: #0f8; text-transform: uppercase; letter-spacing: 1px;
            display: flex; align-items: center; gap: 4px; cursor: move;
        }
        .pulse-dot {
            width: 6px; height: 6px; background: #0f8; border-radius: 50%; animation: titan-pulse 1.5s infinite;
        }
        @keyframes titan-pulse { 0% { opacity: 0.5; } 50% { opacity: 1; box-shadow: 0 0 8px #0f8; } 100% { opacity: 0.5; } }
        .micro-body { padding: 10px; }
        #cli-sel {
            width: 100%; background: #000; color: #0f8; border: 1px solid #222;
            border-radius: 6px; padding: 4px; font-size: 11px; outline: none; margin-bottom: 4px;
        }
        .add-btn-style {
            width: 100%; background: #111; color: #0f8; border: 1px dashed #0f8;
            border-radius: 6px; padding: 4px; font-size: 9px; cursor: pointer; margin-bottom: 8px;
            text-align: center; font-weight: bold;
        }
        .preview-box {
            width: 100%; height: 140px; background: #000; border-radius: 8px;
            border: 1px solid #1a1a1a; position: relative; overflow: hidden;
        }
        .video-controls-overlay {
            position: absolute; top: 0; left: 0; width: 100%; height: 100%;
            display: grid; grid-template-columns: repeat(3, 1fr); grid-template-rows: repeat(4, 1fr);
            pointer-events: none;
        }
        .v-btn-overlay {
            pointer-events: auto; display: flex; align-items: center; justify-content: center;
            font-size: 16px; cursor: pointer; transition: all 0.1s ease;
            background: rgba(0,0,0,0.2); border: 0.1px solid rgba(255,255,255,0.02);
            color: rgba(255,255,255,0.4);
        }
        .v-btn-overlay:hover { background: rgba(0, 255, 136, 0.25); color: #fff; }
        .v-btn-overlay.active { color: #000 !important; background: #0f8 !important; box-shadow: 0 0 10px #0f8; font-weight: bold; }
        .v-btn-overlay.has-video { color: rgba(0, 255, 136, 0.8); }

        .auto-toggle {
            width: 100%; margin-top: 8px; padding: 6px; border-radius: 6px;
            font-size: 9px; font-weight: bold; border: none; cursor: pointer; text-align: center;
            transition: all 0.1s ease;
        }
        .auto-on { background: #0f8; color: #000; box-shadow: 0 0 10px #0f8; }
        .auto-off { background: #333; color: #888; }
        
        .sys-io-container {
            display: flex; gap: 4px; margin-top: 6px;
        }
        .sys-btn {
            flex: 1; font-size: 8px; font-weight: bold; text-align: center; padding: 4px;
            background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.15);
            border-radius: 4px; cursor: pointer; color: inherit;
        }
        .sys-btn:hover { background: rgba(0, 255, 136, 0.2); }

        .privacy-box {
            margin-top: 8px; font-size: 9px; display: flex; flex-direction: column; gap: 2px;
        }
        .privacy-box input { width: 100%; accent-color: #0f8; cursor: pointer; margin: 2px 0; }

        .floating-trigger {
            position: fixed; bottom: 20px; right: 20px; z-index: 2147483647;
            background: #0f8; width: 40px; height: 40px; border-radius: 50%;
            display: none; align-items: center; justify-content: center; cursor: pointer;
            box-shadow: 0 0 15px rgba(0,255,136,0.4); font-size: 18px;
        }
        .pos-btn { cursor: pointer; color: #0f8; font-size: 10px; margin-right: 5px; }
        .theme-btn { cursor: pointer; font-size: 11px; margin-right: 5px; }
    `;
    document.head.appendChild(style);

    const floatingBtn = document.createElement('div');
    floatingBtn.className = 'floating-trigger';
    floatingBtn.innerHTML = '⚡';
    floatingBtn.onclick = () => { 
        ui.style.display = 'block'; 
        floatingBtn.style.display = 'none'; 
        saveGlobalSettings({ titan_ui_visible: true });
    };

    const applyPos = (pos) => {
        uiPosition = pos;
        if (pos === 'left') {
            ui.style.left = '20px'; ui.style.right = 'auto';
        } else {
            ui.style.right = '20px'; ui.style.left = 'auto';
        }
        ui.style.top = '20px';
    };

    const applyTheme = () => {
        if (isDarkMode) {
            ui.className = 'titan-dark-theme';
        } else {
            ui.className = 'titan-light-theme';
        }
    };

    // دالة لتطبيق حالة التصغير/التكبير بشكل آلي
    const applyMinState = () => {
        const body = document.getElementById('main-content');
        const minBtn = document.getElementById('btn-min');
        if (body && minBtn) {
            if (isMinimized) {
                body.style.display = 'none';
                minBtn.innerText = '➕';
            } else {
                body.style.display = 'block';
                minBtn.innerText = '➖';
            }
        }
    };

    const drawUI = () => {
        if (!document.body) return;
        if (!document.body.contains(floatingBtn)) document.body.appendChild(floatingBtn);

        const htmlRawString = `
            <div class="micro-header">
                <div class="status-badge"><div class="pulse-dot"></div> TITAN V44.5</div>
                <div style="display:flex; align-items:center; gap:6px;">
                    <span id="btn-theme" class="theme-btn" title="Toggle Dark/Light Mode">${isDarkMode ? '☀️' : '🌙'}</span>
                    <span id="btn-pos" class="pos-btn" title="Switch Side">${uiPosition === 'right' ? '⬅️' : '➡️'}</span>
                    <span id="btn-min" style="cursor:pointer; color:#555;">➖</span>
                    <span id="btn-cls" style="cursor:pointer; color:#f44;">✕</span>
                </div>
            </div>
            <div class="micro-body" id="main-content">
                <select id="cli-sel">
                    <option value="">-- CLIENT --</option>
                    ${clients.map(c => `<option value="${c.id}" ${c.id === activeClientId ? 'selected' : ''}>${c.name.substring(0,12)}</option>`).join('')}
                </select>
                <div class="add-btn-style" id="btn-add-cli">+ ADD CLIENT</div>

                ${activeClientId ? `
                    <div class="preview-box">
                        <canvas id="titan-prev" style="width:100%; height:100%; object-fit:cover;"></canvas>
                        
                        <div class="video-controls-overlay">
                            <div class="v-btn-overlay ${currentActivePose === 'up-l' ? 'active' : (isMasterVideo || videoPool['up-l']) ? 'has-video' : ''}" data-k="up-l">↖️</div>
                            <div class="v-btn-overlay ${currentActivePose === 'up' ? 'active' : (isMasterVideo || videoPool['up']) ? 'has-video' : ''}" data-k="up">⬆️</div>
                            <div class="v-btn-overlay ${currentActivePose === 'up-r' ? 'active' : (isMasterVideo || videoPool['up-r']) ? 'has-video' : ''}" data-k="up-r">↗️</div>
                            
                            <div class="v-btn-overlay ${currentActivePose === 'left' ? 'active' : (isMasterVideo || videoPool['left']) ? 'has-video' : ''}" data-k="left">⬅️</div>
                            <div class="v-btn-overlay ${currentActivePose === 'smile' ? 'active' : (isMasterVideo || videoPool['smile']) ? 'has-video' : ''}" data-k="smile">😊</div>
                            <div class="v-btn-overlay ${currentActivePose === 'right' ? 'active' : (isMasterVideo || videoPool['right']) ? 'has-video' : ''}" data-k="right">➡️</div>
                            
                            <div class="v-btn-overlay ${currentActivePose === 'down-l' ? 'active' : (isMasterVideo || videoPool['down-l']) ? 'has-video' : ''}" data-k="down-l">↙️</div>
                            <div class="v-btn-overlay ${currentActivePose === 'down' ? 'active' : (isMasterVideo || videoPool['down']) ? 'has-video' : ''}" data-k="down">⬇️</div>
                            <div class="v-btn-overlay ${currentActivePose === 'down-r' ? 'active' : (isMasterVideo || videoPool['down-r']) ? 'has-video' : ''}" data-k="down-r">↘️</div>

                            <div class="v-btn-overlay ${currentActivePose === 'far' ? 'active' : (isMasterVideo || videoPool['far']) ? 'has-video' : ''}" data-k="far" style="grid-column: span 1.5">🔄</div>
                            <div class="v-btn-overlay ${currentActivePose === 'near' ? 'active' : (isMasterVideo || videoPool['near']) ? 'has-video' : ''}" data-k="near" style="grid-column: span 1.5">🔍</div>
                        </div>

                        <div id="up-master" style="position:absolute; top:2px; right:2px; background:${isMasterVideo ? '#0f8' : 'rgba(0,255,136,0.4)'}; color:#000; padding:1px 4px; border-radius:3px; font-size:8px; cursor:pointer; pointer-events:auto; font-weight:900;">MASTER</div>
                    </div>
                    
                    <div id="tgl-auto" class="auto-toggle ${isAutoMode ? 'auto-on' : 'auto-off'}">
                        ${isAutoMode ? 'AI ACTIVE' : 'MANUAL'}
                    </div>

                    <div class="privacy-box">
                        <label>🔒 Privacy Blur: <span id="blur-val">${blurAmount}px</span></label>
                        <input type="range" id="slider-blur" min="0" max="30" value="${blurAmount}">
                    </div>
                    
                    <div style="display:flex; justify-content:space-between; margin-top:8px; font-size:9px; color:#666; gap: 5px;">
                        <span id="btn-edit-nm" style="cursor:pointer; font-weight:bold; color:#0f8; flex:1; text-align:left;">📝 EDIT CLIENT</span>
                        <span id="btn-del-cli" style="cursor:pointer; color:#f44; font-weight:bold; width:30px; text-align:right;">DEL</span>
                    </div>
                ` : '<div style="font-size:9px; color:#444; text-align:center; padding:10px;">STANDBY</div>'}
                
                <div class="sys-io-container">
                    <div class="sys-btn" id="btn-export">📥 Export Data</div>
                    <div class="sys-btn" id="btn-import">📤 Import Data</div>
                </div>
            </div>
        `;

        ui.innerHTML = titanPolicy.createHTML(htmlRawString);
        applyPos(uiPosition); 
        applyTheme();
        bindEvents();
    };

    const bindEvents = () => {
        const el = (id) => document.getElementById(id);
        if (el('btn-cls')) el('btn-cls').onclick = () => { 
            ui.style.display = 'none'; 
            floatingBtn.style.display = 'flex'; 
            saveGlobalSettings({ titan_ui_visible: false });
        };
        
        // تصغير القائمة وحفظ الحالة فورياً عبر جميع المواقع تلقائياً
        if (el('btn-min')) el('btn-min').onclick = () => {
            isMinimized = !isMinimized;
            applyMinState();
            saveGlobalSettings({ titan_ui_minimized: isMinimized });
        };
        
        if (el('btn-pos')) el('btn-pos').onclick = () => {
            const newPos = uiPosition === 'right' ? 'left' : 'right';
            applyPos(newPos); 
            saveGlobalSettings({ titan_ui_pos: newPos });
        };
        if (el('btn-theme')) el('btn-theme').onclick = () => {
            isDarkMode = !isDarkMode;
            applyTheme(); 
            saveGlobalSettings({ titan_theme: isDarkMode });
        };

        if (el('btn-add-cli')) el('btn-add-cli').onclick = () => window.openTitanClientModal();
        
        if (el('cli-sel')) el('cli-sel').onchange = (e) => {
            activeClientId = e.target.value;
            drawUI();
            applyMinState();
            saveGlobalSettings({ titan_active_id: e.target.value });
            resetAndTriggerExecution(); 
        };
        
        if (el('tgl-auto')) el('tgl-auto').onclick = () => {
            isAutoMode = !isAutoMode;
            const tgl = el('tgl-auto');
            if (isAutoMode) {
                tgl.className = "auto-toggle auto-on";
                tgl.innerText = "AI ACTIVE";
            } else {
                tgl.className = "auto-toggle auto-off";
                tgl.innerText = "MANUAL";
            }
            saveGlobalSettings({ titan_auto_mode: isAutoMode });
        };
        
        if (el('btn-edit-nm')) el('btn-edit-nm').onclick = () => window.openTitanClientModal(activeClientId);
        if (el('btn-del-cli')) el('btn-del-cli').onclick = () => window.openDeleteMultipleModal();
        if (el('btn-export')) el('btn-export').onclick = () => window.exportTitanData();
        if (el('btn-import')) el('btn-import').onclick = () => {
            const input = document.createElement('input');
            input.type = 'file'; input.accept = '.titan';
            input.onchange = ev => { window.importTitanData(ev.target.files[0]); };
            input.click();
        };

        if (el('slider-blur')) {
            el('slider-blur').oninput = (e) => {
                const val = e.target.value;
                el('blur-val').innerText = `${val}px`;
                blurAmount = parseInt(val); 
            };
            el('slider-blur').onchange = (e) => {
                // حفظ فوري وشامل لقيمة التشويش ليتم مزامنتها تلقائياً مع جميع المواقع والصفحات الأخرى
                saveGlobalSettings({ titan_blur_amount: parseInt(e.target.value) });
            };
        }
        
        if (el('up-master')) el('up-master').onclick = () => {
            const input = document.createElement('input');
            input.type = 'file'; input.accept = 'video/mp4';
            input.onchange = ev => {
                const file = ev.target.files[0];
                if (file && db) {
                    el('up-master').style.background = "#ffa500"; 
                    const tx = db.transaction("videos", "readwrite");
                    tx.objectStore("videos").put(file, `${activeClientId}_master`);
                    tx.oncomplete = () => loadClientVideos(activeClientId);
                }
            };
            input.click();
        };

        document.querySelectorAll('.v-btn-overlay').forEach(btn => {
            btn.onclick = () => {
                const k = btn.dataset.k;
                if (!isMasterVideo && !videoPool[k]) {
                    const input = document.createElement('input');
                    input.type = 'file'; input.accept = 'video/mp4';
                    input.onchange = ev => {
                        const file = ev.target.files[0];
                        if (file && db) {
                            btn.style.background = "#ffa500"; 
                            const tx = db.transaction("videos", "readwrite");
                            tx.objectStore("videos").put(file, `${activeClientId}_${k}`);
                            tx.oncomplete = () => loadClientVideos(activeClientId);
                        }
                    };
                    input.click();
                } else {
                    document.querySelectorAll('.v-btn-overlay').forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                    currentActivePose = k;
                    triggerPoseTransition(k);
                }
            };
        });
    };

    // --- دالة التحديث الرسومي المستمر (Loop) ---
    function loop() {
        if (video.readyState >= 2) {
            ctx.filter = 'none';
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        }
        
        const p = document.getElementById('titan-prev');
        if (p) {
            if (p.width !== p.clientWidth || p.height !== p.clientHeight) {
                p.width = p.clientWidth;
                p.height = p.clientHeight;
            }
            const pCtx = p.getContext('2d');
            if (pCtx) {
                if (blurAmount > 0) pCtx.filter = `blur(${blurAmount}px)`;
                else pCtx.filter = 'none';
                
                pCtx.drawImage(canvas, 0, 0, p.width, p.height);
            }
        }
        requestAnimationFrame(loop);
    }

    let lastTarget = null;
    let switchLock = false;

    const triggerPoseTransition = (currentTarget) => {
        if (switchLock || !activeClientId) return;
        switchLock = true;
        if (isMasterVideo && MOTION_TIMESTAMPS[currentTarget]) {
            video.currentTime = MOTION_TIMESTAMPS[currentTarget].start;
            video.play().catch(()=>{});
        } else if (videoPool[currentTarget]) {
            if (video.src && video.src.startsWith('blob:')) {
                try { URL.revokeObjectURL(video.src); } catch(e){}
            }
            video.src = videoPool[currentTarget];
            video.play().catch(()=>{});
        }
        lastTarget = currentTarget;
        setTimeout(() => { switchLock = false; }, 2000); 
    };

    function isCaptchaSolved() {
        const recaptchaResponse = document.getElementById('g-recaptcha-response') || document.querySelector('[name="g-recaptcha-response"]');
        const hcaptchaResponse = document.getElementById('h-captcha-response') || document.querySelector('[name="h-captcha-response"]');
        
        if ((recaptchaResponse && recaptchaResponse.value.length > 0) || 
            (hcaptchaResponse && hcaptchaResponse.value.length > 0)) {
            return true;
        }

        const mdcChecked = document.querySelector('.aria-checked="true"') || document.querySelector('[aria-checked="true"]');
        if (mdcChecked && (mdcChecked.outerHTML.includes('recaptcha') || mdcChecked.outerHTML.includes('captcha'))) {
            return true;
        }

        return false;
    }

    let signInIntervalId = null;

    function resetAndTriggerExecution() {
        if (signInIntervalId) {
            clearInterval(signInIntervalId);
            signInIntervalId = null;
        }
        document.querySelectorAll('[data-titan-booking-clicked], [data-titan-clicked]').forEach(el => {
            el.removeAttribute('data-titan-booking-clicked');
            el.removeAttribute('data-titan-clicked');
        });
        triggerAutoFillExecution();
    }

    function triggerAutoFillExecution() {
        if (!activeClientId) return;
        const currentClient = clients.find(c => c.id === activeClientId);
        if (!currentClient) return;

        const currentUrl = window.location.href.toLowerCase();

        const emailInput = document.getElementById('email');
        const passwordInput = document.getElementById('password');
        const signInBtn = document.querySelector('button.btn-brand-orange.mdc-button--outlined') || document.querySelector('button[mat-stroked-button].btn-brand-orange');
        
        if (emailInput && passwordInput && signInBtn && currentClient.email && currentClient.password) {
            
            let needsDispatch = false;

            if (emailInput.value !== currentClient.email) {
                emailInput.value = currentClient.email;
                needsDispatch = true;
            }
            if (passwordInput.value !== currentClient.password) {
                passwordInput.value = currentClient.password;
                needsDispatch = true;
            }

            if (needsDispatch) {
                emailInput.dispatchEvent(new Event('input', { bubbles: true }));
                emailInput.dispatchEvent(new Event('change', { bubbles: true }));
                passwordInput.dispatchEvent(new Event('input', { bubbles: true }));
                passwordInput.dispatchEvent(new Event('change', { bubbles: true }));
            }

            if (emailInput.value === currentClient.email && passwordInput.value === currentClient.password) {
                if (isCaptchaSolved()) {
                    if (!signInIntervalId) {
                        console.log(`TITAN ENGINE: Target selected. Auto-clicking 'Sign In' for client: ${currentClient.name}`);
                        signInIntervalId = setInterval(() => {
                            const currentBtn = document.querySelector('button.btn-brand-orange.mdc-button--outlined') || document.querySelector('button[mat-stroked-button].btn-brand-orange');
                            const currentEmail = document.getElementById('email');

                            if (!currentBtn || !currentEmail) {
                                console.log("TITAN LOOP SUCCESS: Logged in successfully. Interval cleared.");
                                clearInterval(signInIntervalId);
                                signInIntervalId = null;
                                return;
                            }

                            currentBtn.click();
                        }, 250); 
                    }
                }
            }
        } else {
            if (signInIntervalId && (!emailInput || !signInBtn)) {
                clearInterval(signInIntervalId);
                signInIntervalId = null;
            }
        }

        if (currentUrl.includes('dashboard') || document.querySelector('button.custom-height-button')) {
            const startBookingBtn = document.querySelector('button.custom-height-button.btn-brand-orange');
            if (startBookingBtn && !startBookingBtn.hasAttribute('data-titan-booking-clicked')) {
                startBookingBtn.setAttribute('data-titan-booking-clicked', 'true');
                setTimeout(() => {
                    startBookingBtn.click();
                    console.log("TITAN V44: Target 'Start New Booking' button clicked automatically.");
                }, 400);
            }
        }

        const refInput = document.querySelector('input[formcontrolname="webRefNumber"]') || document.getElementById('mat-input-3') || document.querySelector('input[name="ReferenceNumber"]');
        let refDataFilled = false;
        
        if (refInput && currentClient.webRefNumber) {
            if (refInput.value !== currentClient.webRefNumber) {
                refInput.value = currentClient.webRefNumber;
                refInput.dispatchEvent(new Event('input', { bubbles: true }));
                refInput.dispatchEvent(new Event('change', { bubbles: true }));
            }
            refDataFilled = true;
        }

        if (refDataFilled && refInput && refInput.value === currentClient.webRefNumber) {
            const continueBtn = document.querySelector('button[mat-raised-button].btn-brand-orange:not(.custom-height-button)');
            if (continueBtn) {
                if (continueBtn.hasAttribute('disabled')) {
                    continueBtn.removeAttribute('disabled');
                    continueBtn.classList.remove('mat-mdc-button-disabled');
                }
                if (!continueBtn.hasAttribute('data-titan-clicked')) {
                    continueBtn.setAttribute('data-titan-clicked', 'true');
                    setTimeout(() => {
                        continueBtn.click();
                        console.log("TITAN V44: Target 'Continue' button clicked.");
                    }, 400);
                }
            }
        }
    }

    const observer = new MutationObserver((mutations) => {
        triggerAutoFillExecution();

        if (!isAutoMode || !activeClientId) return;

        mutations.forEach((mutation) => {
            if (mutation.type === 'attributes' && mutation.attributeName === 'class') {
                const target = mutation.target;
                const poses = ['up', 'down', 'left', 'right', 'upRight', 'upLeft', 'downRight', 'downLeft'];
                
                poses.forEach(pose => {
                    if (target.classList && target.classList.contains(pose) && target.classList.contains('active')) {
                        const titanKey = pose === 'upRight' ? 'up-r' : pose === 'upLeft' ? 'up-l' : 
                                         pose === 'downRight' ? 'down-r' : pose === 'downLeft' ? 'down-l' : pose;
                        
                        if (titanKey !== lastTarget) {
                            currentActivePose = titanKey;
                            drawUI(); 
                            applyMinState();
                            triggerPoseTransition(titanKey);
                        }
                    }
                });
            }
        });

        const txt = document.body.innerText ? document.body.innerText.toLowerCase() : "";
        if (!txt) return;

        const commands = {
            'smile': ['smile', 'ابتسم', 'vsmile'],
            'near': ['closer', 'near', 'قرب'],
            'up': ['look up', 'اعلى', 'أعلى'],
            'down': ['look down', 'اسفل', 'أسفل'],
            'left': ['look left', 'يسار'],
            'right': ['look right', 'يمين'],
            'far': ['far', 'بعيد'],
            'up-r': ['top right', 'أعلى يمين'],
            'up-l': ['top left', 'أعلى يسار'],
            'down-r': ['bottom right', 'أسفل يمين'],
            'down-l': ['bottom left', 'أسفل يسار']
        };

        for (const [key, keywords] of Object.entries(commands)) {
            if (keywords.some(word => txt.includes(word))) {
                if (key !== lastTarget) {
                    currentActivePose = key;
                    drawUI(); 
                    applyMinState();
                    triggerPoseTransition(key);
                }
                break;
            }
        }
    });

    const init = () => {
        if (document.getElementById('titan-ui-v36')) return;
        document.body.appendChild(ui);
        observer.observe(document.body, { 
            childList: true, 
            subtree: true, 
            characterData: true,
            attributes: true,
            attributeFilter: ['class']
        });
        drawUI();
        applyMinState();
        loop();
        requestGlobalSettings();
    };

    if (document.readyState === 'complete') init();
    else window.addEventListener('load', init);

})();