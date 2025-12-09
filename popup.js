document.addEventListener('DOMContentLoaded', () => {
    const masterSwitch = document.getElementById('masterSwitch');
    const timerInput = document.getElementById('timerValue');
    const siteList = document.getElementById('siteList');
    const blockCurrentBtn = document.getElementById('blockCurrent');
    const taskInput = document.getElementById('newTask');
    const addButton = document.getElementById('addTask');
    const taskList = document.getElementById('taskList');

    // 1. Load Data
    chrome.storage.local.get(['enabled', 'sites', 'tasks', 'timerDuration'], (data) => {
        masterSwitch.checked = data.enabled !== false; 
        siteList.value = data.sites || ""; 
        timerInput.value = data.timerDuration || 60; // Default to 60s
        renderTasks(data.tasks || []);
    });

    // 2. Settings Listeners
    masterSwitch.addEventListener('change', () => {
        chrome.storage.local.set({ enabled: masterSwitch.checked });
    });

    timerInput.addEventListener('change', () => {
        let val = parseInt(timerInput.value);
        if (val < 1) val = 5; // Minimum 5 seconds safety
        chrome.storage.local.set({ timerDuration: val });
    });

    siteList.addEventListener('input', () => {
        saveSites(siteList.value);
    });

    // 3. Block Current Logic
    blockCurrentBtn.addEventListener('click', () => {
        chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
            if (tabs.length === 0) return;
            try {
                const url = new URL(tabs[0].url);
                const domain = url.hostname.replace(/^www\./, ''); 
                
                const currentSites = siteList.value.split('\n').map(s => s.trim()).filter(s => s);
                if (!currentSites.includes(domain)) {
                    const newValue = (siteList.value ? siteList.value + '\n' : '') + domain;
                    siteList.value = newValue;
                    saveSites(newValue);
                    
                    const originalText = blockCurrentBtn.innerText;
                    blockCurrentBtn.innerText = "BLOCKED!";
                    blockCurrentBtn.style.background = "#fff";
                    blockCurrentBtn.style.color = "#000";
                    setTimeout(() => {
                        blockCurrentBtn.innerText = originalText;
                        blockCurrentBtn.style.background = "";
                        blockCurrentBtn.style.color = "";
                    }, 1000);
                }
            } catch (e) {
                console.error("Invalid URL", e);
            }
        });
    });

    function saveSites(sitesStr) {
        chrome.storage.local.set({ sites: sitesStr });
    }

    // 4. Task Logic
    addButton.addEventListener('click', addTask);
    
    function addTask() {
        const task = taskInput.value.trim();
        if (!task) return;

        chrome.storage.local.get(['tasks'], (data) => {
            const tasks = data.tasks || [];
            tasks.push(task);
            chrome.storage.local.set({ tasks: tasks }, () => {
                renderTasks(tasks);
                taskInput.value = '';
            });
        });
    }

    function renderTasks(tasks) {
        taskList.innerHTML = '';
        tasks.forEach((t, index) => {
            const li = document.createElement('li');
            li.innerHTML = `<span>${t}</span> <div class="delete-btn" data-index="${index}">x</div>`;
            taskList.appendChild(li);
        });

        document.querySelectorAll('.delete-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const idx = e.target.getAttribute('data-index');
                tasks.splice(idx, 1);
                chrome.storage.local.set({ tasks: tasks }, () => renderTasks(tasks));
            });
        });
    }
});
