// Define API base URL
const apiBaseUrl = "http://127.0.0.1:8000";

// Get references to DOM elements
const chatArea = document.getElementById('chat-area');
const userInput = document.getElementById('user-input');
const sendButton = document.getElementById('send-button');
const captureButton = document.getElementById('capture-button');
const clearHistoryButton = document.getElementById('clear-history-button');
const stopTypingButton = document.getElementById('stop-typing-button');
const suggestedButtons = document.querySelectorAll('.pb-2 .suggested-button');

let typingInterrupted = false;

// Parse Markdown into HTML
function parseMarkdown(text) {
    let html = text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.+?)\*/g, '<em>$1</em>')
        .replace(/\n/g, '<br>')
        .replace(/^### (.+)$/gm, '<h3>$1</h3>')
        .replace(/^## (.+)$/gm, '<h2>$1</h2>')
        .replace(/^# (.+)$/gm, '<h1>$1</h1>')
        .replace(/- (.+)/g, '<li>$1</li>');
    if (html.includes('<li>')) {
        html = '<ul>' + html + '</ul>'; // Wrap bullet points inside <ul>
    }
    return html;
}

// Function to type parsed HTML slowly
async function typeTextSlowly(text, sender = 'bot') {
    typingInterrupted = false;
    stopTypingButton.style.display = 'block';

    const messageDiv = document.createElement('div');
    messageDiv.classList.add('flex', 'mb-4', sender === 'user' ? 'justify-end' : 'justify-start');

    const contentDiv = document.createElement('div');
    contentDiv.classList.add(
        'rounded-lg',
        'p-3',
        'text-sm',
        'shadow',
        sender === 'user' ? 'bg-blue-600' : 'bg-slate-700',
        'text-white',
        'max-w-[85%]'
    );

    if (sender === 'bot') {
        contentDiv.classList.add('rounded-bl-none', 'animate-fade-in-up');
    } else {
        contentDiv.classList.add('rounded-br-none');
    }

    messageDiv.appendChild(contentDiv);
    chatArea.appendChild(messageDiv);
    chatArea.scrollTo({ top: chatArea.scrollHeight, behavior: 'smooth' });

    const parsedHTML = parseMarkdown(text);
    let i = 0;
    while (i < parsedHTML.length) {
        if (typingInterrupted) {
            contentDiv.innerHTML = parsedHTML;
            break;
        }
        contentDiv.innerHTML = parsedHTML.slice(0, i + 1);
        i++;
        await new Promise(resolve => setTimeout(resolve, 15));
        chatArea.scrollTo({ top: chatArea.scrollHeight, behavior: 'smooth' });
    }

    stopTypingButton.style.display = 'none';
}

// Function to add formatted message instantly
function addFormattedMessage(message, sender = 'bot') {
    const messageDiv = document.createElement('div');
    messageDiv.classList.add('flex', 'mb-4', sender === 'user' ? 'justify-end' : 'justify-start');

    const contentDiv = document.createElement('div');
    contentDiv.classList.add(
        'rounded-lg',
        'p-3',
        'text-sm',
        'shadow',
        sender === 'user' ? 'bg-blue-600' : 'bg-slate-700',
        'text-white',
        'max-w-[85%]'
    );

    if (sender === 'bot') {
        contentDiv.classList.add('rounded-bl-none', 'animate-fade-in-up');
        contentDiv.innerHTML = parseMarkdown(message);
    } else {
        contentDiv.classList.add('rounded-br-none');
        contentDiv.textContent = message;
    }

    messageDiv.appendChild(contentDiv);
    chatArea.appendChild(messageDiv);
    chatArea.scrollTo({ top: chatArea.scrollHeight, behavior: 'smooth' });
}

// Show Thinking Spinner
function showThinking() {
    const thinkingDiv = document.createElement('div');
    thinkingDiv.classList.add('flex', 'justify-start', 'mb-4', 'thinking');
    thinkingDiv.innerHTML = `
        <div class="flex items-center space-x-2">
            <div class="spinner border-2 border-t-2 border-white rounded-full w-4 h-4 animate-spin"></div>
            <div class="text-sm text-slate-400 italic">Thinking...</div>
        </div>
    `;
    chatArea.appendChild(thinkingDiv);
    chatArea.scrollTo({ top: chatArea.scrollHeight, behavior: 'smooth' });
}

// Remove Thinking Spinner
function removeThinking() {
    const thinkingIndicators = chatArea.querySelectorAll('.thinking');
    thinkingIndicators.forEach(el => el.remove());
}

async function sendMessage() {
    const messageText = userInput.value.trim();
    if (messageText === '') return;

    addMessage(messageText, 'user');
    userInput.value = '';

    userInput.disabled = true;
    sendButton.disabled = true;

    showThinking();
    await new Promise(resolve => setTimeout(resolve, 100));

    try {
        const previewImage = document.getElementById('preview-image');
        const attachedImage = previewImage.src && previewImage.src.startsWith('data:image')
            ? previewImage.src
            : null;

        const payload = {
            // session_id: null,
            question: messageText,
            model: "gpt-4o-mini",
            image: attachedImage
        };

        const endpoint = attachedImage ? "/vision-chat" : "/chat";  // Smart switch
        const res = await fetch(`${apiBaseUrl}${endpoint}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        if (!res.ok) {
            throw new Error(`Server error: ${res.statusText}`);
        }

        const data = await res.json();
removeThinking();

let botReply = data.answer || "No answer received.";

// Only Caption Smart Summary
if (data.caption) {
    botReply += "🖼️ Image Caption:";
    botReply += `• ${data.caption}`;
}

await typeTextSlowly(botReply, 'bot');
saveChatHistory(messageText, botReply);

// After sending, clear preview
if (attachedImage) {
    previewImage.src = '';
    document.getElementById('image-preview').style.display = 'none';
}

    } catch (error) {
        removeThinking();
        addMessage(`⚠️ Error: ${error.message}`, 'bot');
        alert(`Error: ${error.message}`);
    } finally {
        userInput.disabled = false;
        sendButton.disabled = false;
        userInput.focus();
    }
}


// Save chat history
function saveChatHistory(question, answer) {
    chrome.storage.local.get({ chatHistory: [] }, (result) => {
        const chatHistory = result.chatHistory;
        chatHistory.push({ question, answer });
        chrome.storage.local.set({ chatHistory });
    });
}

// Load chat history
function loadChatHistory() {
    chrome.storage.local.get({ chatHistory: [] }, (result) => {
        const chatHistory = result.chatHistory;
        chatArea.innerHTML = '';
        chatHistory.forEach(({ question, answer }) => {
            addMessage(question, 'user');
            addFormattedMessage(answer, 'bot');
        });
    });
}

// Clear chat history
function clearChatHistory() {
    if (confirm("Are you sure you want to clear all chat history?")) {
        chrome.storage.local.set({ chatHistory: [] }, () => {
            chatArea.innerHTML = '';
            addMessage("Chat history cleared.", 'bot');
        });
    }
}

// Add message instantly (for user messages)
function addMessage(message, sender = 'bot') {
    const messageDiv = document.createElement('div');
    messageDiv.classList.add('flex', 'mb-4', sender === 'user' ? 'justify-end' : 'justify-start');

    const contentDiv = document.createElement('div');
    contentDiv.classList.add(
        'rounded-lg',
        'p-3',
        'text-sm',
        'shadow',
        sender === 'user' ? 'bg-blue-600' : 'bg-slate-700',
        'text-white',
        'max-w-[85%]'
    );

    if (sender === 'bot') {
        contentDiv.classList.add('rounded-bl-none', 'animate-fade-in-up');
    } else {
        contentDiv.classList.add('rounded-br-none');
    }

    contentDiv.textContent = message;
    messageDiv.appendChild(contentDiv);
    chatArea.appendChild(messageDiv);

    chatArea.scrollTo({ top: chatArea.scrollHeight, behavior: 'smooth' });
}

function captureWebpage() {
    console.log("Capture button clicked.");

    // 1️⃣ Start Loading Spinner
    const originalIcon = captureButton.innerHTML; // Save old button content
    captureButton.disabled = true;
    captureButton.innerHTML = `
      <div class="spinner border-2 border-t-2 border-white rounded-full w-4 h-4 animate-spin"></div>
    `;

    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const tab = tabs[0];
        if (tab.url.startsWith("chrome://") || tab.url.startsWith("chrome-extension://")) {
            addMessage("⚠️ Cannot capture screenshots on Chrome internal pages.", 'bot');
            
            // 2️⃣ Stop Loading Spinner
            captureButton.disabled = false;
            captureButton.innerHTML = originalIcon;
            return;
        }

        chrome.runtime.sendMessage({ action: "capturePage" }, (response) => {
            // 2️⃣ Stop Loading Spinner
            captureButton.disabled = false;
            captureButton.innerHTML = originalIcon;

            if (response && response.success) {
                console.log("Screenshot captured!");

                const previewDiv = document.getElementById('image-preview');
                const previewImage = document.getElementById('preview-image');

                previewImage.src = response.screenshot;
                previewImage.style.display = 'block';
                previewDiv.style.display = 'flex';

            } else {
                console.error("Capture failed:", response.error);
                addMessage(`⚠️ Capture failed: ${response.error}`, 'bot');
            }
        });
    });
}

document.getElementById('remove-preview').addEventListener('click', () => {
    const previewDiv = document.getElementById('image-preview');
    const previewImage = document.getElementById('preview-image');
    previewImage.src = '';
    previewDiv.style.display = 'none';
});




// Close fullscreen if clicking outside image
document.addEventListener('click', function(event) {
    const modal = document.getElementById('fullscreen-modal');
    const image = document.getElementById('fullscreen-image');
    if (event.target === modal) {
        modal.style.display = 'none';
        image.src = '';
    }
});

// Open Flask App Button
const navigateToFlaskButton = document.getElementById('navigate-to-flask');

navigateToFlaskButton.addEventListener('click', () => {
    const flaskUrl = "http://127.0.0.1:5000/";  // <-- You will update it based on your Flask URL
    chrome.tabs.create({ url: flaskUrl });
});




// Event listeners
sendButton.addEventListener('click', sendMessage);
userInput.addEventListener('keypress', (event) => {
    if (event.key === 'Enter') {
        event.preventDefault();
        sendMessage();
    }
});
suggestedButtons.forEach(button => {
    button.addEventListener('click', () => {
        const promptText = button.textContent.trim();
        userInput.value = promptText;
        sendMessage();
    });
});
captureButton.addEventListener('click', captureWebpage);
clearHistoryButton.addEventListener('click', clearChatHistory);
stopTypingButton.addEventListener('click', () => { typingInterrupted = true; });

document.addEventListener('DOMContentLoaded', loadChatHistory);
userInput.focus();

console.log("Final corrected sidebar.js with Stop Typing feature loaded!");