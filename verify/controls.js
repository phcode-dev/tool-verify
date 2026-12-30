export function requireThat(value, reason = 'sync') {
    if (!value) throw Error(reason);
}
export async function until(condition, reason = 'action-timeout') {
    const deadline = Date.now() + 15800;
    while (!await condition()) {
        requireThat(Date.now() < deadline, reason);
        await new Promise(resolve => setTimeout(resolve, 32));
    }
}

export function bounds(el, doc) {
    const box = el.getBoundingClientRect();
    requireThat(box.width >= 43.9 && box.height >= 43.9 && box.left >= -1 &&
        box.right <= doc.documentElement.clientWidth + 1, 'bounds');
}

export async function resize(ui, width) {
    ui.frame.width = width;
    await until(() => ui.win.innerWidth === width, 'layout');
    await ui.doc.fonts.ready;
    await new Promise(resolve => ui.win.requestAnimationFrame(() => ui.win.requestAnimationFrame(resolve)));
    requireThat(ui.doc.documentElement.scrollWidth <= ui.doc.documentElement.clientWidth + 1, 'overflow');
}
