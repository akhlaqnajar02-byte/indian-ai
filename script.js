let currentMode = 'chat';
let conversations = [];
let currentConversationId = null;
let isDarkMode = true;
let lastUserMessage = '';

document.addEventListener('DOMContentLoaded', () => {
    loadSettings();
    loadConversations();
    setupEventListeners();
    updateChatHistory();
    
    const textarea = document.getElementById('message-input');
    textarea.addEventListener('input', autoResizeTextarea);
});

function setupEventListeners() {
    const textarea = document.getElementById('message-input');
    
    textarea.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });

    document.getElementById('settings-modal').addEventListener('click', (e) => {
        if (e.target.id === 'settings-modal') {
            toggleSettings();
        }
    });

    const tempSlider = document.getElementById('temperature-slider');
    if (tempSlider) {
        tempSlider.addEventListener('input', (e) => {
            const temps = ['Creative', 'Balanced', 'Precise'];
            let tempLabel = temps[1];
            if (e.target.value < 0.7) tempLabel = temps[0];
            else if (e.target.value > 1.3) tempLabel = temps[2];
            
            document.getElementById('temp-value').textContent = 
                `${e.target.value} (${tempLabel})`;
        });
    }
}

function autoResizeTextarea() {
    const textarea = document.getElementById('message-input');
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 200) + 'px';
}

function switchMode(mode, event) {
    currentMode = mode;
    
    const modeConfig = {
        chat: {
            title: 'Chat with Indian AI',
            subtitle: 'Ask me anything and I\'ll help you',
            placeholder: 'Type your message here...'
        },
        code: {
            title: 'Code Assistant',
            subtitle: 'Write, debug, and improve code',
            placeholder: 'Ask me to write or fix code...'
        },
        image: {
            title: 'Image Generator',
            subtitle: 'Create beautiful images with AI',
            placeholder: 'Describe the image you want to create...'
        },
        write: {
            title: 'Writing Assistant',
            subtitle: 'Create compelling content',
            placeholder: 'What do you want me to write...'
        },
        math: {
            title: 'Math Solver',
            subtitle: 'Solve equations and problems',
            placeholder: 'Enter your math problem...'
        }
    };

    const config = modeConfig[mode];
    document.getElementById('mode-title').textContent = config.title;
    document.getElementById('mode-subtitle').textContent = config.subtitle;
    document.getElementById('message-input').placeholder = config.placeholder;

    document.querySelectorAll('.nav-item').forEach(btn => {
        btn.classList.remove('active');
    });
    if (event && event.target) {
        const clickedItem = event.target.closest('.nav-item');
        if (clickedItem) {
            clickedItem.classList.add('active');
        }
    }

    clearMessages();
}

function sendMessage() {
    const textarea = document.getElementById('message-input');
    const message = textarea.value.trim();

    if (!message) return;

    addMessage(message, 'user');
    textarea.value = '';
    textarea.style.height = 'auto';

    lastUserMessage = message;
    processUserMessage(message);
}

function sendPrompt(prompt) {
    document.getElementById('message-input').value = prompt;
    addMessage(prompt, 'user');
    lastUserMessage = prompt;
    processUserMessage(prompt);
}

function addMessage(text, sender) {
    const messagesArea = document.getElementById('messages-area');
    
    const welcomeSection = messagesArea.querySelector('.welcome-section');
    if (welcomeSection) {
        welcomeSection.remove();
    }

    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${sender}`;

    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';
    
    if (text.includes('```')) {
        contentDiv.innerHTML = formatMessageWithCode(text);
    } else {
        contentDiv.textContent = text;
    }

    messageDiv.appendChild(contentDiv);

    if (sender === 'ai') {
        const actionsDiv = document.createElement('div');
        actionsDiv.className = 'message-actions';
        
        const copyBtn = document.createElement('button');
        copyBtn.className = 'action-btn';
        copyBtn.innerHTML = '<i class="fas fa-copy"></i> Copy';
        copyBtn.onclick = () => copyToClipboard(text);

        const regenerateBtn = document.createElement('button');
        regenerateBtn.className = 'action-btn';
        regenerateBtn.innerHTML = '<i class="fas fa-redo"></i> Regenerate';
        regenerateBtn.onclick = () => {
            messagesArea.removeChild(messageDiv);
            processUserMessage(lastUserMessage);
        };

        actionsDiv.appendChild(copyBtn);
        actionsDiv.appendChild(regenerateBtn);
        messageDiv.appendChild(actionsDiv);
    }

    messagesArea.appendChild(messageDiv);
    messagesArea.scrollTop = messagesArea.scrollHeight;
}

function formatMessageWithCode(text) {
    let formatted = text;
    
    formatted = formatted.replace(/```(\w+)?\n([\s\S]*?)```/g, (match, lang, code) => {
        const language = lang || 'text';
        const escapedCode = code.trim()
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
        return `<pre><code class="language-${language}">${escapedCode}</code></pre>`;
    });

    formatted = formatted.replace(/`([^`]+)`/g, '<code>$1</code>');
    formatted = formatted.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    formatted = formatted.replace(/\*([^*]+)\*/g, '<em>$1</em>');

    return formatted;
}

function processUserMessage(message) {
    const apiKey = getAPIKey();
    if (!apiKey) {
        const warning = 'Please enter your OpenAI API key in Settings to enable real AI responses.';
        addMessage(warning, 'ai');
        saveConversation(message, warning);
        return;
    }

    const messagesArea = document.getElementById('messages-area');
    const loadingDiv = document.createElement('div');
    loadingDiv.className = 'message ai';
    loadingDiv.id = 'loading-message';
    loadingDiv.innerHTML = '<div class="message-content">Thinking<span class="typing-dots">...</span></div>';
    messagesArea.appendChild(loadingDiv);
    messagesArea.scrollTop = messagesArea.scrollHeight;

    if (currentMode === 'image') {
        fetchImageResponse(message, apiKey)
            .then(imageUrl => {
                const loading = document.getElementById('loading-message');
                if (loading) loading.remove();
                addImageMessage(imageUrl);
                saveConversation(message, imageUrl, true);
            })
            .catch(error => {
                const loading = document.getElementById('loading-message');
                if (loading) loading.remove();
                addMessage('Sorry, I could not generate the image. Please check your API key and try again.', 'ai');
                console.error(error);
            });
    } else {
        fetchAIResponse(message, currentMode, apiKey)
            .then(response => {
                const loading = document.getElementById('loading-message');
                if (loading) loading.remove();
                addMessage(response, 'ai');
                saveConversation(message, response);
            })
            .catch(error => {
                const loading = document.getElementById('loading-message');
                if (loading) loading.remove();
                addMessage('Sorry, I could not get a response. Please check your API key and internet connection.', 'ai');
                console.error(error);
            });
    }
}

function getAIResponse(userMessage, mode) {
    const lower = userMessage.toLowerCase();

    const responses = {
        chat: {
            greeting: [
                'Hello! I\'m Indian AI, your personal assistant. How can I help you today?',
                'Hi there! What can I assist you with?',
                'Namaste! 🙏 What would you like to know?'
            ],
            default: [
                'That\'s an interesting question! Here\'s what I know:\n\nThis is a demonstration response showing what Indian AI can do. You can integrate it with actual AI APIs like OpenAI, Google Bard, or other language models.\n\nTo get started:\n1. Add your API key in Settings\n2. Connect to your preferred AI service\n3. Start having intelligent conversations!',
                'Great question! Let me break this down for you:\n\n**Key Points:**\n- Indian AI is built to be user-friendly\n- It supports multiple modes (Chat, Code, Image, etc.)\n- You can customize it with your own API\n\n**How to proceed:**\nConnect your API key to enable real AI responses.',
                'I appreciate the question. Here\'s what you should know:\n\nThis interface provides a ChatGPT-like experience with options to:\n- Have conversations\n- Write code\n- Generate content\n- Solve problems\n\nConfigure your API to unlock full potential!'
            ]
        },
        code: {
            default: [
                '```python\n# Here\'s a Python example\ndef hello_world():\n    print("Hello from Indian AI!")\n    return True\n\nhello_world()\n```\n\nTo get real code assistance:\n1. Configure an AI API in Settings\n2. Ask for code examples, debugging help, or explanations\n3. Use the copy button to save code snippets',
                '```javascript\n// JavaScript example\nconst indianAI = {\n    name: "Indian AI",\n    purpose: "Help with coding",\n    capabilities: ["write", "debug", "explain"]\n};\n\nconsole.log(indianAI);\n```',
                '```sql\n-- SQL Example\nSELECT * FROM users\nWHERE country = \'India\'\nAND created_at > DATE_SUB(NOW(), INTERVAL 30 DAY);\n```'
            ]
        },
        image: {
            default: [
                'Image generation is ready! To generate images:\n\n**Steps:**\n1. Add an image generation API key (DALL-E, Midjourney, etc.)\n2. Describe the image you want\n3. The AI will create it for you\n\n**Example prompts:**\n- "A futuristic Indian city in 2050"\n- "Traditional Indian art with modern elements"\n- "A serene landscape with ancient temples"\n\nDescribe your vision and let\'s create!',
                'Ready to generate images! Currently, this is a placeholder. To enable real image generation:\n\n✓ Set up DALL-E API or similar\n✓ Update your settings\n✓ Start creating amazing visuals!\n\nWhat would you like to create?'
            ]
        },
        write: {
            default: [
                '# Article Title Here\n\n## Introduction\nHere\'s a sample article structure for your writing needs.\n\n## Main Content\nThis section contains the core ideas and supporting details.\n\n## Conclusion\nSummarize key points and call to action.\n\n---\n\n**To get personalized writing:**\n1. Configure your AI API\n2. Specify the type of content (blog, email, story, etc.)\n3. Provide details about tone and audience\n4. Let the AI create compelling content!',
                'I\'m ready to help with your writing! I can assist with:\n- Blog posts\n- Emails\n- Stories\n- Academic papers\n- Social media content\n- And more!\n\nJust tell me what you\'d like to write and any specific requirements.'
            ]
        },
        math: {
            default: [
                'Math solutions coming up! Currently showing a demo.\n\n**Example: Solve 2x + 5 = 15**\n\nStep 1: Subtract 5 from both sides\n2x + 5 - 5 = 15 - 5\n2x = 10\n\nStep 2: Divide by 2\nx = 10/2\n**x = 5**\n\n**To enable real math solving:**\n1. Connect a math-capable AI API\n2. Ask complex equations\n3. Get step-by-step solutions\n\nWhat math problem can I help with?'
            ]
        }
    };

    if (lower.match(/hello|hi|hey|namaste|greetings/)) {
        return responses.chat.greeting[Math.floor(Math.random() * responses.chat.greeting.length)];
    }

    const modeResponses = responses[mode]?.default || responses.chat.default;
    return modeResponses[Math.floor(Math.random() * modeResponses.length)];
}

function getAPIKey() {
    const settings = JSON.parse(localStorage.getItem('indianAI_settings')) || {};
    return settings.apiKey ? settings.apiKey.trim() : '';
}

async function fetchAIResponse(userMessage, mode, apiKey) {
    const endpoint = 'https://api.openai.com/v1/chat/completions';
    const systemMessages = {
        chat: 'You are Indian AI, a helpful assistant who responds clearly and politely to user questions.',
        code: 'You are Indian AI, a coding assistant. Provide clean, correct code examples and explanations. Use proper syntax and explain any important details.',
        write: 'You are Indian AI, a writing assistant. Create high-quality, polished content based on the user request. Use a friendly, professional tone.',
        math: 'You are Indian AI, a math tutor. Solve equations step-by-step and explain your reasoning clearly.'
    };

    const systemMessage = systemMessages[mode] || systemMessages.chat;
    const temperature = parseFloat(document.getElementById('temperature-slider').value) || 0.7;
    const maxTokens = parseInt(document.getElementById('max-tokens').value, 10) || 2000;

    const body = {
        model: 'gpt-3.5-turbo',
        messages: [
            { role: 'system', content: systemMessage },
            { role: 'user', content: userMessage }
        ],
        temperature,
        max_tokens: maxTokens
    };

    const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify(body)
    });

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`OpenAI API error: ${response.status} ${errorText}`);
    }

    const data = await response.json();
    return data.choices[0]?.message?.content?.trim() || 'No response from AI.';
}

async function fetchImageResponse(prompt, apiKey) {
    const endpoint = 'https://api.openai.com/v1/images/generations';
    const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({
            prompt,
            n: 1,
            size: '1024x1024'
        })
    });

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`OpenAI Image API error: ${response.status} ${errorText}`);
    }

    const data = await response.json();
    return data.data[0]?.url;
}

function clearMessages() {
    const messagesArea = document.getElementById('messages-area');
    messagesArea.innerHTML = `
        <div class="welcome-section">
            <div class="welcome-icon">
                <i class="fas fa-brain"></i>
            </div>
            <h2>Welcome to Indian AI</h2>
            <p>Your personal AI assistant powered by cutting-edge technology</p>
            
            <div class="quick-prompts">
                <button class="prompt-card" onclick="sendPrompt('Explain quantum computing')">
                    <i class="fas fa-atom"></i>
                    <span>Explain quantum computing</span>
                </button>
                <button class="prompt-card" onclick="sendPrompt('Write a Python function to sort an array')">
                    <i class="fas fa-code"></i>
                    <span>Write Python code</span>
                </button>
                <button class="prompt-card" onclick="sendPrompt('Create a blog post about AI')">
                    <i class="fas fa-pen"></i>
                    <span>Write a blog post</span>
                </button>
                <button class="prompt-card" onclick="sendPrompt('Solve: 2x + 5 = 15')">
                    <i class="fas fa-square-root-alt"></i>
                    <span>Solve an equation</span>
                </button>
            </div>
        </div>
    `;
}

function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
        const button = event.target.closest('.action-btn');
        const originalText = button.innerHTML;
        button.innerHTML = '<i class="fas fa-check"></i> Copied!';
        setTimeout(() => {
            button.innerHTML = originalText;
        }, 2000);
    });
}

function newChat() {
    currentConversationId = generateId();
    conversations.push({
        id: currentConversationId,
        title: 'New Conversation',
        messages: [],
        timestamp: new Date().getTime()
    });
    clearMessages();
    updateChatHistory();
    saveConversations();
}

function saveConversation(userMessage, aiResponse) {
    if (!currentConversationId) {
        newChat();
    }

    const conversation = conversations.find(c => c.id === currentConversationId);
    if (conversation) {
        conversation.messages.push({
            role: 'user',
            content: userMessage
        });
        conversation.messages.push({
            role: 'ai',
            content: aiResponse
        });

        if (conversation.messages.length === 2) {
            conversation.title = userMessage.substring(0, 30) + (userMessage.length > 30 ? '...' : '');
        }

        saveConversations();
        updateChatHistory();
    }
}

function updateChatHistory() {
    const historyList = document.getElementById('chat-history');
    historyList.innerHTML = '';

    conversations.slice().reverse().forEach(conv => {
        const item = document.createElement('div');
        item.className = 'history-item';
        item.textContent = conv.title || 'Untitled Conversation';
        item.onclick = () => loadConversation(conv.id);
        historyList.appendChild(item);
    });
}

function loadConversation(convId) {
    currentConversationId = convId;
    const conversation = conversations.find(c => c.id === convId);
    
    if (conversation) {
        document.getElementById('messages-area').innerHTML = '';
        conversation.messages.forEach(msg => {
            addMessage(msg.content, msg.role);
        });
    }
}

function toggleSettings() {
    document.getElementById('settings-modal').classList.toggle('active');
}

function saveSettings() {
    const settings = {
        apiKey: document.getElementById('api-key-input').value,
        temperature: document.getElementById('temperature-slider').value,
        maxTokens: document.getElementById('max-tokens').value,
        darkMode: isDarkMode
    };

    localStorage.setItem('indianAI_settings', JSON.stringify(settings));
    toggleSettings();
    alert('Settings saved successfully!');
}

function loadSettings() {
    const settings = JSON.parse(localStorage.getItem('indianAI_settings')) || {};
    
    if (settings.apiKey) {
        document.getElementById('api-key-input').value = settings.apiKey;
    }
    if (settings.temperature) {
        document.getElementById('temperature-slider').value = settings.temperature;
    }
    if (settings.maxTokens) {
        document.getElementById('max-tokens').value = settings.maxTokens;
    }
    if (settings.darkMode === false) {
        toggleTheme();
    }
}

function toggleTheme() {
    isDarkMode = !isDarkMode;
    document.body.classList.toggle('light-mode');
    
    const settings = JSON.parse(localStorage.getItem('indianAI_settings')) || {};
    settings.darkMode = isDarkMode;
    localStorage.setItem('indianAI_settings', JSON.stringify(settings));
}

function clearHistory() {
    if (confirm('Are you sure you want to clear all chat history? This cannot be undone.')) {
        conversations = [];
        currentConversationId = null;
        saveConversations();
        updateChatHistory();
        clearMessages();
    }
}

function toggleSidebar() {
    document.querySelector('.sidebar').classList.toggle('active');
}

function saveConversations() {
    localStorage.setItem('indianAI_conversations', JSON.stringify(conversations));
}

function loadConversations() {
    const saved = localStorage.getItem('indianAI_conversations');
    conversations = saved ? JSON.parse(saved) : [];
}

function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}