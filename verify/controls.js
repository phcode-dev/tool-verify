import { read, check, press } from './entry.js';

export function setIndent(doc, size) {
    const field = read(doc, '#htmlIndentStyle');
    if (!field.offsetWidth) press(doc, '.html-formatter-settings-disclosure summary');
    check(field.offsetWidth && !field.disabled);
    field.value = String(size);
    field.dispatchEvent(new doc.defaultView.Event('change', { bubbles: true }));
    check(field.value === String(size), 'selection');
}

function checkActionText(doc, button, dict) {
    const label = read(button, 'span[data-i18n]');
    const text = label?.firstChild;
    check(text?.nodeType === 3 && text.length && text.data === dict[label.dataset.i18n], 'labels');
    const box = button.getBoundingClientRect();
    check(button.scrollWidth <= button.clientWidth + 1 &&
        button.scrollHeight <= button.clientHeight + 1, 'overflow');
    // A tall glyph can extend past its line box without being clipped.
    const style = doc.defaultView.getComputedStyle(label);
    check((style.overflowX === 'visible' || label.scrollWidth <= label.clientWidth + 1) &&
        (style.overflowY === 'visible' || label.scrollHeight <= label.clientHeight + 1), 'overflow');
    // Multiple lines are fine. Each word must fit on one line, even when a
    // browser gives us several rectangles for different script runs.
    const range = doc.createRange();
    for (const word of text.data.matchAll(/\S+/gu)) {
        range.setStart(text, word.index);
        range.setEnd(text, word.index + word[0].length);
        const parts = Array.from(range.getClientRects()).filter(r => r.width && r.height);
        check(parts.length && parts.every(r => r.left >= box.left - 1 && r.right <= box.right + 1 &&
            r.top >= box.top - 1 && r.bottom <= box.bottom + 1), 'overflow');
        const midline = parts[0].top + parts[0].height / 2;
        check(parts.every(r => r.top < midline && r.bottom > midline), 'wrapping');
    }
}

export async function checkActionRows(doc, dict) {
    await doc.fonts.ready;
    check(doc.defaultView.innerWidth === 320, 'layout');
    const buttons = Array.from(doc.querySelectorAll('.html-formatter-actions > button'), button => {
        checkActionText(doc, button, dict);
        return button.getBoundingClientRect();
    });
    check(buttons.length === 4 && buttons.every(rect =>
        rect.width >= 44 && rect.height >= 44 && rect.left >= 0 && rect.right <= 320), 'bounds');
    for (const [a, b] of [[buttons[0], buttons[1]], [buttons[2], buttons[3]]]) {
        check(Math.abs(a.top - b.top) <= 1 && Math.abs(a.height - b.height) <= 1 &&
            (a.right <= b.left || b.right <= a.left), 'alignment');
    }
    check(Math.max(buttons[0].bottom, buttons[1].bottom) <= Math.min(buttons[2].top, buttons[3].top), 'layout');
}
