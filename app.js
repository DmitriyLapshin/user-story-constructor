// ===== CONFIG =====
const API_KEY = CONFIG.OPENROUTER_API_KEY;
};
// ===== STATE =====
let currentResult = '';
let history = JSON.parse(localStorage.getItem('userStoryHistory') || '[]');
let currentTemplate = 'standard';
let isDark = localStorage.getItem('userStoryTheme') === 'dark';
let recognition = null;
let isListening = false;

// ===== DOM REFS =====
const generateBtn = document.getElementById('generateBtn');
const userInput = document.getElementById('userInput');
const resultText = document.getElementById('resultText');
const outputWrapper = document.getElementById('outputWrapper');
const loading = document.getElementById('loading');
const copyBtn = document.getElementById('copyBtn');
const saveHistoryBtn = document.getElementById('saveHistoryBtn');
const clearOutputBtn = document.getElementById('clearOutputBtn');
const historyList = document.getElementById('historyList');
const historyCount = document.getElementById('historyCount');
const clearHistoryBtn = document.getElementById('clearHistoryBtn');
const toggleTemplateBtn = document.getElementById('toggleTemplateBtn');
const templateSettings = document.getElementById('templateSettings');
const templateSelect = document.getElementById('templateSelect');
const customTemplate = document.getElementById('customTemplate');
const themeToggle = document.getElementById('themeToggle');
const voiceBtn = document.getElementById('voiceBtn');
const toast = document.getElementById('toast');
const appBody = document.getElementById('appBody');

// ===== THEME (с сохранением в localStorage) =====
function setTheme(dark) {
    isDark = dark;
    document.body.classList.toggle('dark', dark);
    document.body.classList.toggle('light', !dark);
    
    // Меняем иконку и текст
    const icon = dark ? '☀️' : '🌙';
    const label = dark ? 'Светлая' : 'Тема';
    themeToggle.innerHTML = `
        <svg viewBox="0 0 24 24"><path d="M12 3c-4.97 0-9 4.03-9 9s4.03 9 9 9 9-4.03 9-9-4.03-9-9-9zm0 16c-3.86 0-7-3.14-7-7s3.14-7 7-7 7 3.14 7 7-3.14 7-7 7z"/><path d="M12 5v14c3.86 0 7-3.14 7-7s-3.14-7-7-7z"/></svg>
        <span>${label}</span>
    `;
    
    // Сохраняем в localStorage
    localStorage.setItem('userStoryTheme', dark ? 'dark' : 'light');
}

// При загрузке применяем сохраненную тему
setTheme(isDark);

// Переключение темы
themeToggle.addEventListener('click', () => setTheme(!isDark));

// ===== TOAST =====
let toastTimeout;

function showToast(message, type = '') {
    toast.textContent = message;
    toast.className = 'toast ' + type;
    clearTimeout(toastTimeout);
    void toast.offsetWidth;
    toast.classList.add('show');
    toastTimeout = setTimeout(() => toast.classList.remove('show'), 2500);
}

// ===== RENDER HISTORY =====
function renderHistory() {
    historyList.innerHTML = '';
    if (history.length === 0) {
        historyList.innerHTML = '<div class="history-empty">Пока нет сохранённых запросов</div>';
        historyCount.textContent = '0';
        return;
    }
    historyCount.textContent = history.length;
    const items = history.slice(-20).reverse();
    items.forEach(item => {
        const div = document.createElement('div');
        div.className = 'history-item';
        const preview = item.input.length > 60 ? item.input.slice(0, 60) + '…' : item.input;
        div.innerHTML = `
            <span class="h-text">${preview}</span>
            <span class="h-meta">${new Date(item.date).toLocaleString('ru-RU')}</span>
        `;
        div.addEventListener('click', () => {
            userInput.value = item.input;
            resultText.innerHTML = item.output;
            currentResult = item.output;
            outputWrapper.classList.remove('empty');
            document.getElementById('statusBadge').textContent = 'из истории';
        });
        historyList.appendChild(div);
    });
}

// ===== SAVE TO HISTORY =====
function saveToHistory(input, output) {
    history.push({ input, output, date: Date.now() });
    if (history.length > 100) history.shift();
    localStorage.setItem('userStoryHistory', JSON.stringify(history));
    renderHistory();
}

// ===== CLEAR HISTORY =====
clearHistoryBtn.addEventListener('click', () => {
    if (confirm('Удалить всю историю?')) {
        history = [];
        localStorage.removeItem('userStoryHistory');
        renderHistory();
        showToast('История очищена', 'success');
    }
});

// ===== CLEAR OUTPUT =====
clearOutputBtn.addEventListener('click', () => {
    resultText.innerHTML = 'Введите требование и нажмите «Сгенерировать»';
    outputWrapper.classList.add('empty');
    document.getElementById('statusBadge').textContent = 'ожидание';
    currentResult = '';
    showToast('Результат очищен');
});

// ===== TEMPLATE TOGGLE =====
toggleTemplateBtn.addEventListener('click', () => {
    templateSettings.classList.toggle('open');
});

// ===== COPY =====
copyBtn.addEventListener('click', async () => {
    const text = resultText.textContent;
    if (!text || outputWrapper.classList.contains('empty')) {
        showToast('Нет текста для копирования', 'error');
        return;
    }
    try {
        await navigator.clipboard.writeText(text);
        copyBtn.innerHTML = `
            <svg viewBox="0 0 24 24"><path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/></svg>
            <span>✅ Скопировано!</span>
        `;
        copyBtn.classList.add('success');
        setTimeout(() => {
            copyBtn.innerHTML = `
                <svg viewBox="0 0 24 24"><path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/></svg>
                <span>Копировать</span>
            `;
            copyBtn.classList.remove('success');
        }, 2000);
        showToast('Скопировано в буфер обмена', 'success');
    } catch {
        showToast('Не удалось скопировать', 'error');
    }
});

// ===== SAVE TO HISTORY =====
saveHistoryBtn.addEventListener('click', () => {
    const input = userInput.value.trim();
    const output = resultText.innerHTML;
    if (!input || !output || outputWrapper.classList.contains('empty')) {
        showToast('Сначала сгенерируйте результат', 'error');
        return;
    }
    saveToHistory(input, output);
    showToast('Сохранено в историю!', 'success');
});

// ===== VOICE INPUT =====
if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    recognition = new SpeechRecognition();
    recognition.lang = 'ru-RU';
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
        isListening = true;
        voiceBtn.classList.add('listening');
        voiceBtn.innerHTML = `<svg viewBox="0 0 24 24"><path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm-1-9c0-.55.45-1 1-1s1 .45 1 1v6c0 .55-.45 1-1 1s-1-.45-1-1V5zm6 6c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/></svg>`;
        showToast('Слушаю... Говорите', 'success');
    };

    recognition.onend = () => {
        isListening = false;
        voiceBtn.classList.remove('listening');
        voiceBtn.innerHTML = `<svg viewBox="0 0 24 24"><path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm-1-9c0-.55.45-1 1-1s1 .45 1 1v6c0 .55-.45 1-1 1s-1-.45-1-1V5zm6 6c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/></svg>`;
    };

    recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        const currentText = userInput.value;
        userInput.value = currentText ? currentText + ' ' + transcript : transcript;
        userInput.focus();
        showToast('Распознано: "' + transcript + '"', 'success');
    };

    recognition.onerror = (event) => {
        isListening = false;
        voiceBtn.classList.remove('listening');
        voiceBtn.innerHTML = `<svg viewBox="0 0 24 24"><path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm-1-9c0-.55.45-1 1-1s1 .45 1 1v6c0 .55-.45 1-1 1s-1-.45-1-1V5zm6 6c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/></svg>`;
        if (event.error !== 'not-allowed') {
            showToast('Ошибка: ' + event.error, 'error');
        }
    };

    voiceBtn.addEventListener('click', () => {
        if (isListening) {
            recognition.stop();
            return;
        }
        try {
            recognition.start();
        } catch {
            showToast('Микрофон недоступен', 'error');
        }
    });
} else {
    voiceBtn.style.display = 'none';
}

// ===== FORMAT OUTPUT =====
function formatOutput(text) {
    let formatted = text;

    formatted = formatted.replace(/Given/gi, '**Дано:**');
    formatted = formatted.replace(/When/gi, '**Когда:**');
    formatted = formatted.replace(/Then/gi, '**Тогда:**');
    formatted = formatted.replace(/And/gi, '**И:**');
    formatted = formatted.replace(/But/gi, '**Но:**');

    formatted = formatted.replace(/\*\*Дано:\*\*\./g, '**Дано:**');
    formatted = formatted.replace(/\*\*Когда:\*\*\./g, '**Когда:**');
    formatted = formatted.replace(/\*\*Тогда:\*\*\./g, '**Тогда:**');
    formatted = formatted.replace(/\*\*И:\*\*\./g, '**И:**');
    formatted = formatted.replace(/\*\*Но:\*\*\./g, '**Но:**');

    if (!formatted.includes('**User Story:**')) {
        formatted = formatted.replace(/User Story:/g, '**User Story:**');
    }
    if (!formatted.includes('**Критерии приемки:**')) {
        formatted = formatted.replace(/Критерии приемки:/g, '**Критерии приемки:**');
    }
    if (!formatted.includes('*Счастливый путь:*')) {
        formatted = formatted.replace(/Счастливый путь:/g, '*Счастливый путь:*');
    }
    if (!formatted.includes('*Негативные сценарии:*')) {
        formatted = formatted.replace(/Негативные сценарии:/g, '*Негативные сценарии:*');
    }
    if (!formatted.includes('**Вопросы разработчикам:**')) {
        formatted = formatted.replace(/Вопросы разработчикам:/g, '**Вопросы разработчикам:**');
    }

    formatted = formatted.replace(/\*\*Критерии приемки:\*\*/g, '\n\n**Критерии приемки:**');
    formatted = formatted.replace(/\*\*Счастливый путь:\*\*/g, '\n\n*Счастливый путь:*');
    formatted = formatted.replace(/\*\*Негативные сценарии:\*\*/g, '\n\n*Негативные сценарии:*');
    formatted = formatted.replace(/\*\*Вопросы разработчикам:\*\*/g, '\n\n**Вопросы разработчикам:**');

    formatted = formatted.replace(/\n{3,}/g, '\n\n');

    formatted = formatted.replace(/на我的 компьютер/g, 'на мой компьютер');
    formatted = formatted.replace(/на мои компьютер/g, 'на мой компьютер');
    formatted = formatted.replace(/на моем компьютер/g, 'на мой компьютер');
    formatted = formatted.replace(/для скачивания/g, 'для скачивания');
    formatted = formatted.replace(/содержимством/g, 'содержимым');
    formatted = formatted.replace(/ошибочная сообщение/g, 'ошибочное сообщение');

    formatted = formatted.replace(/\s+:/g, ':');

    // Markdown -> HTML
    formatted = formatted.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    formatted = formatted.replace(/\*(.*?)\*/g, '<em>$1</em>');

    formatted = formatted.replace(/\n/g, '<br>');

    return formatted.trim();
}

// ===== SYSTEM PROMPTS =====
function getSystemPrompt(style, input) {
    const base = `Ты — опытный IT-продакт. Превращай сырые требования в структурированные User Story на русском языке.

КРИТИЧЕСКИ ВАЖНО:
- User Story должна содержать ОДНУ четкую измеримую цель.
- Используй русские формулировки для Gherkin: "Дано:", "Когда:", "Тогда:".
- Счастливый путь = 1 шаг.
- Негативных сценариев = минимум 2.
- Вопросы разработчикам = 3 вопроса.
- Время выполнения AI-анализа должно быть РЕАЛИСТИЧНЫМ: 2-5 секунд для записи до 10 минут.`;

    const prompts = {
        standard: `${base}

Формат ответа:

**User Story:**
Как [роль], я хочу [действие], чтобы [измеримая бизнес-цель].

**Критерии приемки:**

*Счастливый путь:*
1. **Дано:** [условие], **Когда:** [действие], **Тогда:** [результат]

*Негативные сценарии:*
2. **Дано:** [условие с ошибкой 1], **Когда:** [действие], **Тогда:** [обработка ошибки 1]
3. **Дано:** [условие с ошибкой 2], **Когда:** [действие], **Тогда:** [обработка ошибки 2]

*Сценарии производительности:*
4. **Дано:** [объем данных], **Когда:** [действие], **Тогда:** [реалистичное время выполнения + влияние на интерфейс]

**Вопросы разработчикам:**
- [вопрос по алгоритму/модели]
- [вопрос по оптимизации производительности]
- [вопрос по безопасности]`,

        full: `${base}

Формат ответа:

**User Story:**
Как [роль], я хочу [действие], чтобы [измеримая бизнес-цель].

**Критерии приемки:**

*Счастливый путь:*
1. **Дано:** [условие], **Когда:** [действие], **Тогда:** [результат]

*Негативные сценарии:*
2. **Дано:** [условие с ошибкой 1], **Когда:** [действие], **Тогда:** [обработка ошибки 1]
3. **Дано:** [условие с ошибкой 2], **Когда:** [действие], **Тогда:** [обработка ошибки 2]

*Сценарии производительности:*
4. **Дано:** [объем данных], **Когда:** [действие], **Тогда:** [реалистичное время выполнения + влияние на интерфейс]

**Вопросы разработчикам:**
- [вопрос по алгоритму/модели]
- [вопрос по оптимизации производительности]
- [вопрос по безопасности/UX]`,

        minimal: `${base}

Формат ответа (только User Story):

**User Story:**
Как [роль], я хочу [действие], чтобы [цель].`,

        custom: customTemplate.value.replace(/{input}/g, input)
    };

    if (style === 'custom') {
        return prompts.custom;
    }
    return prompts[style] || prompts.standard;
}

// ===== GENERATE =====
generateBtn.addEventListener('click', async function() {
    const inputText = userInput.value.trim();
    if (!inputText) {
        showToast('Введите требование', 'error');
        return;
    }

    const templateStyle = templateSelect.value;
    let systemPrompt = getSystemPrompt(templateStyle, inputText);

    generateBtn.disabled = true;
    loading.style.display = 'inline-block';
    outputWrapper.classList.add('empty');
    document.getElementById('statusBadge').textContent = 'генерация…';
    showToast('Генерация...', '');

    try {
        //const API_KEY = CONFIG.OPENROUTER_API_KEY;
        const API_KEY = CONFIG.OPENROUTER_API_KEY;
        
        const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${API_KEY}`,
                'Content-Type': 'application/json',
                'HTTP-Referer': 'http://localhost:8000',
                'X-Title': 'User Story Constructor'
            },
            body: JSON.stringify({
                model: "meta-llama/llama-3.2-3b-instruct",
                messages: [
                    { role: "system", content: systemPrompt },
                    { role: "user", content: `Требование: ${inputText}` }
                ],
                temperature: 0.4,
                max_tokens: 900
            })
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(`Ошибка ${response.status}: ${errorData.error?.message || 'Неизвестная ошибка'}`);
        }

        const data = await response.json();
        let aiMessage = data.choices?.[0]?.message?.content || 'Не удалось сгенерировать ответ';
        
        aiMessage = formatOutput(aiMessage);
        aiMessage = `<div class="output-scroll-content">${aiMessage}</div>`;
        
        if (aiMessage.length < 50) {
            aiMessage = `<div class="output-scroll-content">
<strong>User Story:</strong><br>
Как пользователь, я хочу ${inputText}, чтобы упростить свою работу.<br>
<br>
<strong>Критерии приемки:</strong><br>
1. <strong>Дано:</strong> я нахожусь на странице, <strong>Когда:</strong> я выполняю действие, <strong>Тогда:</strong> система успешно обрабатывает запрос.<br>
<br>
<strong>Вопросы разработчикам:</strong><br>
- Как обрабатывать исключительные ситуации?<br>
- Есть ли ограничения по объему данных?<br>
</div>`;
        }
        
        currentResult = aiMessage;
        resultText.innerHTML = aiMessage;
        outputWrapper.classList.remove('empty');
        document.getElementById('statusBadge').textContent = 'готово';
        showToast('Готово!', 'success');

    } catch (error) {
        showToast('Ошибка: ' + error.message, 'error');
        console.error('Детали ошибки:', error);
        document.getElementById('statusBadge').textContent = 'ошибка';
    } finally {
        generateBtn.disabled = false;
        loading.style.display = 'none';
    }
});

// ===== TEMPLATE SELECT CHANGE =====
templateSelect.addEventListener('change', function() {
    const isCustom = this.value === 'custom';
    customTemplate.style.display = isCustom ? 'block' : 'none';
    customTemplate.disabled = !isCustom;
    const labels = customTemplate.closest('label');
    if (labels) {
        labels.style.display = isCustom ? 'block' : 'none';
        const hint = labels.nextElementSibling;
        if (hint && hint.classList.contains('hint')) {
            hint.style.display = isCustom ? 'block' : 'none';
        }
    }
});

// ===== INIT =====
setTimeout(() => {
    const isCustom = templateSelect.value === 'custom';
    customTemplate.style.display = isCustom ? 'block' : 'none';
    customTemplate.disabled = !isCustom;
    const labels = customTemplate.closest('label');
    if (labels) {
        labels.style.display = isCustom ? 'block' : 'none';
        const hint = labels.nextElementSibling;
        if (hint && hint.classList.contains('hint')) {
            hint.style.display = isCustom ? 'block' : 'none';
        }
    }
}, 0);

renderHistory();

userInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        generateBtn.click();
    }
});