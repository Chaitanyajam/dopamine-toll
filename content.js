// content.js

// 1. Initial Check
checkAndBlock();

// 2. Listen for changes
chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace === 'local') {
        checkAndBlock();
    }
});

function checkAndBlock() {
    chrome.storage.local.get(['enabled', 'sites', 'tasks', 'timerDuration'], (data) => {
        if (data.enabled === false || !data.sites) {
            removeTollBooth();
            return;
        }

        const currentHost = window.location.hostname.toLowerCase();
        
        const blockedSites = data.sites.split('\n')
            .map(s => s.trim().toLowerCase()
                .replace(/^https?:\/\//, '') 
                .replace(/^www\./, '')       
                .replace(/\/.*$/, '')
            )
            .filter(s => s.length > 0); 

        if (blockedSites.length === 0) {
            removeTollBooth();
            return;
        }

        const isBlocked = blockedSites.some(site => currentHost.includes(site));

        if (isBlocked) {
            createTollBooth(data.tasks || [], data.timerDuration || 60);
        } else {
            removeTollBooth();
        }
    });
}

function removeTollBooth() {
    const host = document.getElementById("dopamine-toll-booth-host");
    if (host) host.remove();
}

function createTollBooth(tasks, duration) {
    const HOST_ID = "dopamine-toll-booth-host";
    if (document.getElementById(HOST_ID)) return;

    // --- 1. Create Shadow Host ---
    const host = document.createElement('div');
    host.id = HOST_ID;
    const shadow = host.attachShadow({ mode: 'closed' });

    // --- 2. Inject CSS ---
    const style = document.createElement('style');
    style.textContent = `
        :host {
            all: initial;
            display: block;
            position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
            z-index: 2147483647;
            font-family: 'Courier New', Courier, monospace;
        }

        #dtb-overlay {
            width: 100%; height: 100%;
            background-color: #000000; color: #e0e0e0;
            display: flex; flex-direction: column; justify-content: center; align-items: center;
            box-sizing: border-box;
        }

        #dtb-card {
            background: #0a0a0a;
            border: 2px solid #ff0000;
            width: 500px; max-width: 90%;
            
            /* Responsive Fixes */
            max-height: 85vh; /* Never taller than 85% of screen */
            display: flex;
            flex-direction: column;
            
            box-shadow: 0 0 50px rgba(255, 0, 0, 0.2);
            position: relative;
            box-sizing: border-box;
            padding: 30px; /* Reduced padding slightly */
        }

        h1 {
            color: #ff0000; font-size: 24px; margin: 0 0 20px 0;
            text-transform: uppercase; letter-spacing: 3px; font-weight: bold;
            border-bottom: 1px solid #333; padding-bottom: 15px;
            text-align: center;
            flex-shrink: 0; /* Title never shrinks */
        }

        ul {
            text-align: left; background: #111;
            padding: 15px; border: 1px solid #333;
            color: #ccc; list-style: none;
            margin: 0 0 20px 0;
            
            /* Scroll Logic */
            overflow-y: auto;
            flex-grow: 1; /* Takes up available space */
            min-height: 100px; /* Ensure at least some list is visible */
        }

        /* Custom Red/Black Scrollbar */
        ul::-webkit-scrollbar { width: 8px; }
        ul::-webkit-scrollbar-track { background: #0a0a0a; }
        ul::-webkit-scrollbar-thumb { background: #333; border-radius: 4px; }
        ul::-webkit-scrollbar-thumb:hover { background: #ff0000; }

        li {
            margin-bottom: 8px; border-bottom: 1px dashed #333;
            padding-bottom: 5px; font-size: 14px; line-height: 1.4;
        }
        li:last-child { border-bottom: none; margin-bottom: 0; }
        li::before { content: ">> "; color: #ff0000; margin-right: 5px; }

        /* Footer Section (Timer + Buttons) */
        .dtb-footer {
            flex-shrink: 0; /* Footer never shrinks */
            text-align: center;
        }

        .timer-display {
            font-size: 60px; font-weight: bold; color: #fff; line-height: 1;
            text-shadow: 0 0 10px #ff0000; margin-bottom: 5px;
        }
        .timer-label {
            font-size: 11px; color: #666; text-transform: uppercase;
            letter-spacing: 2px; margin-bottom: 15px;
        }

        button {
            padding: 12px 20px; font-size: 15px; border: none; cursor: pointer;
            font-family: 'Courier New', Courier, monospace; font-weight: bold;
            text-transform: uppercase; letter-spacing: 1px;
            margin-top: 5px; transition: 0.2s; width: 100%; box-sizing: border-box;
        }

        .btn-start { background-color: #ff0000; color: #000; }
        .btn-start:hover { background-color: #fff; box-shadow: 0 0 15px #ff0000; }

        .btn-unlock { background-color: #222; color: #555; cursor: not-allowed; display: none; }
        .btn-unlock.active { background-color: #00ff00; color: #000; cursor: pointer; display: block; box-shadow: 0 0 20px #00ff00; }
    `;

    // --- 3. Build UI ---
    const overlay = document.createElement("div");
    overlay.id = "dtb-overlay";

    const card = document.createElement("div");
    card.id = "dtb-card";

    // Title
    const title = document.createElement("h1");
    title.innerText = "ACCESS DENIED";

    // List
    const list = document.createElement("ul");
    if (tasks.length === 0) {
        list.innerHTML = "<li>No pending tasks.</li><li>Wait required.</li>";
    } else {
        tasks.forEach(t => {
            const li = document.createElement('li');
            li.textContent = t;
            list.appendChild(li);
        });
    }

    // Footer Container
    const footer = document.createElement("div");
    footer.className = "dtb-footer";

    const timerDisplay = document.createElement("div");
    timerDisplay.className = "timer-display";
    timerDisplay.innerText = duration;

    const timerLabel = document.createElement("div");
    timerLabel.className = "timer-label";
    timerLabel.innerText = "Seconds Remaining";

    const startBtn = document.createElement("button");
    startBtn.className = "btn-start";
    startBtn.innerText = "[ INITIATE WAIT SEQUENCE ]";

    const unlockBtn = document.createElement("button");
    unlockBtn.className = "btn-unlock";
    unlockBtn.innerText = "UNLOCK SYSTEM";
    unlockBtn.disabled = true;

    // Assemble
    footer.appendChild(timerDisplay);
    footer.appendChild(timerLabel);
    footer.appendChild(startBtn);
    footer.appendChild(unlockBtn);

    card.appendChild(title);
    card.appendChild(list);
    card.appendChild(footer); // All bottom elements in one container
    overlay.appendChild(card);

    shadow.appendChild(style);
    shadow.appendChild(overlay);
    document.body.appendChild(host);

    // --- 4. Logic ---
    startBtn.onclick = () => {
        startBtn.style.display = "none";
        
        let timeLeft = duration;
        timerDisplay.innerText = timeLeft;

        const interval = setInterval(() => {
            timeLeft--;
            timerDisplay.innerText = timeLeft;
            document.querySelectorAll('video, audio').forEach(v => v.pause());

            if (timeLeft <= 0) {
                clearInterval(interval);
                timerDisplay.style.color = "#00ff00";
                timerDisplay.style.textShadow = "0 0 15px #00ff00";
                
                timerLabel.innerText = "ACCESS GRANTED";
                timerLabel.style.color = "#00ff00";

                unlockBtn.disabled = false;
                unlockBtn.classList.add('active');
            }
        }, 1000);
    };

    unlockBtn.onclick = () => {
        if (!unlockBtn.disabled) host.remove();
    };
}