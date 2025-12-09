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
        // If disabled or empty list, ensure overlay is gone
        if (data.enabled === false || !data.sites) {
            removeTollBooth();
            return;
        }

        const currentHost = window.location.hostname.toLowerCase();
        
        // Clean and parse blocked list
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
    // We look for the Shadow Host now, not the inner overlay
    const host = document.getElementById("dopamine-toll-booth-host");
    if (host) host.remove();
}

function createTollBooth(tasks, duration) {
    const HOST_ID = "dopamine-toll-booth-host";
    
    // Prevent duplicate creation
    if (document.getElementById(HOST_ID)) return;

    // --- 1. Create Shadow Host ---
    // This acts as the container that isolates our styles
    const host = document.createElement('div');
    host.id = HOST_ID;
    
    // Attach Shadow DOM (closed mode keeps it safer)
    const shadow = host.attachShadow({ mode: 'closed' });

    // --- 2. Inject CSS into Shadow Root ---
    const style = document.createElement('style');
    style.textContent = `
        /* Reset Host */
        :host {
            all: initial; /* Wipe all inherited styles */
            display: block;
            position: fixed;
            top: 0;
            left: 0;
            width: 100vw;
            height: 100vh;
            z-index: 2147483647; /* Max 32-bit Integer */
            font-family: 'Courier New', Courier, monospace;
        }

        /* Container */
        #dtb-overlay {
            width: 100%;
            height: 100%;
            background-color: #000000;
            color: #e0e0e0;
            display: flex;
            flex-direction: column;
            justify-content: center;
            align-items: center;
            box-sizing: border-box;
        }

        /* Card */
        #dtb-card {
            background: #0a0a0a;
            border: 2px solid #ff0000;
            padding: 40px;
            width: 500px;
            max-width: 90%;
            text-align: center;
            box-shadow: 0 0 50px rgba(255, 0, 0, 0.2);
            position: relative;
            box-sizing: border-box;
        }

        /* Typography & Elements */
        h1 {
            color: #ff0000;
            font-size: 28px;
            margin: 0 0 25px 0;
            text-transform: uppercase;
            letter-spacing: 4px;
            font-weight: bold;
            border-bottom: 1px solid #333;
            padding-bottom: 15px;
            line-height: 1.2;
        }

        ul {
            text-align: left;
            background: #111;
            padding: 20px;
            border: 1px solid #333;
            margin: 0 0 25px 0;
            color: #ccc;
            list-style: none;
        }

        li {
            margin-bottom: 10px;
            border-bottom: 1px dashed #333;
            padding-bottom: 5px;
            font-size: 14px;
            line-height: 1.4;
        }
        
        li::before {
            content: ">> ";
            color: #ff0000;
            margin-right: 5px;
        }

        .timer-display {
            font-size: 80px;
            font-weight: bold;
            color: #fff;
            line-height: 1;
            margin-top: 20px;
            text-shadow: 0 0 10px #ff0000;
            font-family: 'Courier New', Courier, monospace;
        }

        .timer-label {
            font-size: 12px;
            color: #666;
            text-transform: uppercase;
            letter-spacing: 2px;
            margin-bottom: 20px;
            margin-top: 5px;
        }

        button {
            padding: 15px 40px;
            font-size: 16px;
            border: none;
            cursor: pointer;
            font-family: 'Courier New', Courier, monospace;
            font-weight: bold;
            text-transform: uppercase;
            letter-spacing: 1px;
            margin: 5px 0;
            transition: 0.2s;
            width: 100%;
            box-sizing: border-box;
        }

        .btn-start {
            background-color: #ff0000;
            color: #000;
        }
        .btn-start:hover {
            background-color: #fff;
            box-shadow: 0 0 15px #ff0000;
        }

        .btn-unlock {
            background-color: #222;
            color: #555;
            cursor: not-allowed;
            display: none;
        }
        .btn-unlock.active {
            background-color: #00ff00;
            color: #000;
            cursor: pointer;
            display: block;
            box-shadow: 0 0 20px #00ff00;
        }
    `;

    // --- 3. Build UI Structure ---
    const overlay = document.createElement("div");
    overlay.id = "dtb-overlay";

    const card = document.createElement("div");
    card.id = "dtb-card";

    // Title
    const title = document.createElement("h1");
    title.innerText = "ACCESS DENIED";

    // Task List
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

    // Timer Elements
    const timerDisplay = document.createElement("div");
    timerDisplay.className = "timer-display";
    timerDisplay.innerText = duration;

    const timerLabel = document.createElement("div");
    timerLabel.className = "timer-label";
    timerLabel.innerText = "Seconds Remaining";

    // Buttons
    const startBtn = document.createElement("button");
    startBtn.className = "btn-start";
    startBtn.innerText = "[ INITIATE WAIT SEQUENCE ]";

    const unlockBtn = document.createElement("button");
    unlockBtn.className = "btn-unlock";
    unlockBtn.innerText = "UNLOCK SYSTEM";
    unlockBtn.disabled = true;

    // Assemble Card
    card.appendChild(title);
    card.appendChild(list);
    card.appendChild(timerDisplay);
    card.appendChild(timerLabel);
    card.appendChild(startBtn);
    card.appendChild(unlockBtn);

    // Assemble Overlay
    overlay.appendChild(card);

    // Attach everything to Shadow DOM
    shadow.appendChild(style);
    shadow.appendChild(overlay);

    // Attach Host to Page Body
    document.body.appendChild(host);

    // --- 4. Logic ---
    startBtn.onclick = () => {
        startBtn.style.display = "none";
        
        let timeLeft = duration;
        timerDisplay.innerText = timeLeft;

        const interval = setInterval(() => {
            timeLeft--;
            timerDisplay.innerText = timeLeft;

            // Pause Media (Note: this searches the Light DOM, which is what we want)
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
        if (!unlockBtn.disabled) {
            host.remove();
        }
    };
}
