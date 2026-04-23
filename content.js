// Создаем элемент меню и добавляем его на страницу
const gui = document.createElement('div');
gui.id = 'my-spell-gui';
document.body.appendChild(gui);

// Твой личный словарь для цензуры и специфических ошибок
const customDict = {
    'бля': 'блин',
    'заапятые': 'запятые',
    'пудаеот': 'путает',
    'провираеться': 'проверяется',
    'ошиьбка': 'ошибка',
    'видлно': 'видно'
};

// Главная функция запроса исправлений
async function getAdvancedFixes(word, isStart) {
    let suggestions = [];
    const lowWord = word.toLowerCase().trim();

    if (customDict[lowWord]) suggestions.push(customDict[lowWord]);

    const commaWords = ['что', 'как', 'но', 'а', 'если', 'потому', 'хотя'];
    if (commaWords.includes(lowWord)) suggestions.push(`, ${lowWord}`);

    try {
        const [yanRes, ltRes] = await Promise.all([
            fetch(`https://speller.yandex.net/services/spellservice.json/checkText?text=${encodeURIComponent(word)}&lang=ru,en&options=518`),
            fetch(`https://api.languagetool.org/v2/check?text=${encodeURIComponent(word)}&language=ru-RU`)
        ]);

        if (yanRes.ok) {
            const data = await yanRes.json();
            data.forEach(item => { if (item.s) suggestions.push(...item.s); });
        }
        
        if (ltRes.ok) {
            const ltData = await ltRes.json();
            if (ltData && ltData.matches) {
                ltData.matches.forEach(m => {
                    if (m.replacements) m.replacements.forEach(r => suggestions.push(r.value));
                });
            }
        }
    } catch (e) { console.error("Ошибка API"); }

    if (isStart) suggestions.push(lowWord.charAt(0).toUpperCase() + lowWord.slice(1));
    return [...new Set(suggestions)].filter(s => s.trim() !== "" && s.trim() !== word);
}

// Слушатель кликов по всей странице
document.addEventListener('click', async (e) => {
    if (gui.contains(e.target)) return;

    const target = e.target;
    const isEditable = target.isContentEditable || target.tagName === 'TEXTAREA' || target.tagName === 'INPUT';
    
    if (!isEditable) {
        gui.style.display = 'none';
        return;
    }

    // ИСПРАВЛЕНИЕ ОШИБКИ ИЗ СКРИНШОТА: Проверяем наличие текста
    let range = document.caretRangeFromPoint ? document.caretRangeFromPoint(e.clientX, e.clientY) : null;
    if (!range || !range.startContainer || range.startContainer.nodeType !== 3) {
        gui.style.display = 'none';
        return; 
    }

    const textNode = range.startContainer;
    const offset = range.startOffset;
    
    // Еще одна проверка, чтобы точно не было ошибки data
    if (!textNode.data) return; 
    const data = textNode.data;
    
    const start = data.lastIndexOf(' ', offset) + 1;
    let end = data.indexOf(' ', offset);
    if (end === -1) end = data.length;

    const word = data.substring(start, end).replace(/[.!?;:()]/g, "").trim();
    if (word.length < 1) return;

    const sel = window.getSelection();
    const wordRange = document.createRange();
    try {
        wordRange.setStart(textNode, start);
        wordRange.setEnd(textNode, end);
        sel.removeAllRanges();
        sel.addRange(wordRange);
    } catch (err) { return; }

    const textBefore = data.substring(0, start).trim();
    const isStart = textBefore === "" || /[.!?]\s*$/.test(textBefore);
    
    let found = await getAdvancedFixes(word, isStart);

    if (found.length > 0) {
        gui.innerHTML = '';
        found.slice(0, 5).forEach(fix => {
            const btn = document.createElement('button');
            btn.className = 'spell-btn';
            btn.innerText = fix;
            btn.onmousedown = (ev) => {
                ev.preventDefault();
                document.execCommand("insertText", false, fix);
                gui.style.display = 'none';
                sel.removeAllRanges();
            };
            gui.appendChild(btn);
        });

        gui.style.display = 'flex';
        gui.style.left = `${e.pageX}px`;
        gui.style.top = `${e.pageY + 15}px`;
    } else {
        gui.style.display = 'none';
    }
});