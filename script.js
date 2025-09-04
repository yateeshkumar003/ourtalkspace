// Firebase configuration
const firebaseConfig = {
    apiKey: "AIzaSyBeEvCfYgQpVmAT4pfvEnf8LM8nVT_tMrE",
    authDomain: "twouserchat-b8ece.firebaseapp.com",
    databaseURL: "https://twouserchat-b8ece-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "twouserchat-b8ece",
    storageBucket: "twouserchat-b8ece.appspot.com",
    messagingSenderId: "63387892962",
    appId: "1:63387892962:web:55dbb6a343da3d9011f2bb",
    measurementId: "G-GWHF3G6V0H"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.database();

// DOM Elements
const loginForm = document.getElementById("loginForm");
const loginSection = document.getElementById("loginSection");
const chatSection = document.getElementById("chatSection");
const msgForm = document.getElementById("msgForm");
const msgInput = document.getElementById("msgInput");
const chatBox = document.getElementById("chatBox");
const typingIndicator = document.getElementById("typingIndicator");
const darkToggle = document.getElementById("darkToggle");
const clearChatBtn = document.getElementById("clearChatBtn");
const ding = document.getElementById("ding");

let currentUser = {};
let messagesLoaded = false;
let lastSentMsgKey = null;

const allowedUsers = {
    "yateesharsha@gmail.com": "👟",
    "harshayateesh@gmail.com": "🧦",
    "shoesocks@gmail.com": "👟",
    "socksshoe@gmail.com": "🧦"
};

function getOtherEmail() {
    return Object.keys(allowedUsers).find(e => e !== currentUser.email);
}

// Login
loginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const email = document.getElementById("email").value.trim().toLowerCase();
    const password = document.getElementById("password").value.trim();

    if (!allowedUsers[email]) {
        alert("Only 👟 and 🧦 are allowed.");
        return;
    }

    auth.setPersistence(firebase.auth.Auth.Persistence.NONE)
        .then(() => auth.signInWithEmailAndPassword(email, password))
        .then(() => {
            currentUser = {
                email,
                name: allowedUsers[email]
            };
            showChat();
        })
        .catch((err) => {
            alert("Login failed: " + err.message);
        });
});

function showChat() {
    loginSection.style.display = "none";
    chatSection.style.display = "flex";
    loadMessages();
    detectTyping();
}

// Send Message
msgForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = msgInput.value.trim();
    if (!text) return;

    const newMsgRef = db.ref("messages").push();
    lastSentMsgKey = newMsgRef.key;

    newMsgRef.set({
        sender: currentUser.name,
        email: currentUser.email,
        text,
        time: new Date().toLocaleTimeString(),
        date: new Date().toLocaleDateString(),
        seen: false,
        delivered: true
    });

    msgInput.value = "";
    db.ref("typing/" + currentUser.email.replace('.', '_')).remove();
});

// Load Messages
function loadMessages() {
    if (messagesLoaded) return;
    messagesLoaded = true;

    chatBox.innerHTML = "";
    const msgRef = db.ref("messages");
    const otherEmail = getOtherEmail();
    let lastDate = "";
    let lastSentKey = "";

    msgRef.on("child_added", (snapshot) => {
        const msg = snapshot.val();
        const key = snapshot.key;
        if (!allowedUsers[msg.email]) return;

        const isSent = msg.email === currentUser.email;
        if (isSent) lastSentKey = key;

        if (msg.date !== lastDate) {
            const dateLabel = document.createElement("div");
            dateLabel.style.textAlign = "center";
            dateLabel.style.fontSize = "0.8rem";
            dateLabel.style.color = "#999";
            dateLabel.style.margin = "10px 0";
            dateLabel.textContent = msg.date === new Date().toLocaleDateString() ? "Today" : msg.date;
            chatBox.appendChild(dateLabel);
            lastDate = msg.date;
        }

        const div = document.createElement("div");
        div.className = isSent ? "msg sent" : "msg received";
        div.setAttribute("data-key", key);
        div.setAttribute("data-seen", msg.seen);
        div.innerHTML = `
            <strong>${msg.sender}</strong><br>
            ${msg.text}
            <div class="timestamp">${msg.time}</div>
        `;

        if (isSent) {
            const tick = document.createElement("div");
            tick.className = "tick-label";
            tick.textContent = msg.seen ? "👀" : "..";
            tick.style.color = msg.seen ? "blue" : "#888";
            div.appendChild(tick);
        }

        chatBox.appendChild(div);
        chatBox.scrollTop = chatBox.scrollHeight;

        if (!isSent && msg.seen === false) {
            db.ref("messages/" + key).update({
                seen: true
            });
        }

        if (!isSent) ding?.play();
    });

    msgRef.on("child_changed", (snapshot) => {
        const msg = snapshot.val();
        const key = snapshot.key;
        if (msg.email === currentUser.email && msg.seen) {
            const msgDiv = document.querySelector(`[data-key="${key}"]`);
            if (msgDiv) {
                const tick = msgDiv.querySelector(".tick-label");
                if (tick) {
                    tick.textContent = "✅✅";
                    tick.style.color = "blue";
                }
            }
        }
    });
}

// Typing Detection
function detectTyping() {
    msgInput.addEventListener("input", () => {
        const typingRef = db.ref("typing/" + currentUser.email.replace('.', '_'));
        typingRef.set(true);
        clearTimeout(window.typingTimeout);
        window.typingTimeout = setTimeout(() => typingRef.remove(), 2000);
    });

    const otherEmail = getOtherEmail();
    const otherTypingRef = db.ref("typing/" + otherEmail.replace('.', '_'));
    otherTypingRef.on("value", (snapshot) => {
        typingIndicator.style.display = snapshot.exists() ? "block" : "none";
    });
}

// Logout
function logout() {
    auth.signOut().then(() => {
        chatSection.style.display = "none";
        loginSection.style.display = "block";
        chatBox.innerHTML = "";
        messagesLoaded = false;
    });
}

// Auto logout
window.addEventListener("beforeunload", () => {
    auth.signOut();
});

// Dark Mode
darkToggle.addEventListener("click", () => {
    document.body.classList.toggle("dark-mode");
    darkToggle.textContent = document.body.classList.contains("dark-mode") ? "☀️" : "🌙";
});

// ✅ Permanently Delete Chat for Both Users
clearChatBtn.addEventListener("click", () => {
    if (confirm("⚠️ This will permanently delete all chat messages for both users. Are you sure?")) {
        db.ref("messages").remove()
            .then(() => {
                chatBox.innerHTML = "";
                messagesLoaded = false;
                alert("Chat has been cleared for both users.");
            })
            .catch((error) => {
                alert("Failed to clear chat: " + error.message);
            });
    }
});

// Toggle Password
function togglePassword() {
    const passwordInput = document.getElementById("password");
    const toggle = document.querySelector(".toggle-password");

    if (passwordInput.type === "password") {
        passwordInput.type = "text";
        toggle.textContent = "🙈";
    } else {
        passwordInput.type = "password";
        toggle.textContent = "👁️";
    }
}

// Auto login if state exists
auth.onAuthStateChanged((user) => {
    if (user && allowedUsers[user.email]) {
        currentUser = {
            email: user.email,
            name: allowedUsers[user.email]
        };
        showChat();
    }
});