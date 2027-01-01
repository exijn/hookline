import './red-button.css';

// One slanted action shape for stage buttons and ordinary DOM forms.
export function redButton(element, width, label, ready = true, {height = 84, secondary = false, enter = false} = {}) {
  const slant = height <= 62 ? 15 : 20;
  const path = inset => `M${slant + inset} ${inset}H${width - inset}L${width - slant - inset} ${height - inset}H${inset}Z`;
  element.classList.add('red-button-shape');
  element.style.setProperty('--button-height', `${height}px`);
  element.style.setProperty('--button-width', `${width}px`);
  element.style.setProperty('--button-size', `${height <= 62 ? 23 : 26}px`);
  element.dataset.redButton = 'true';
  element.dataset.secondary = String(secondary);
  element.dataset.size = height <= 62 ? 'small' : 'large';
  element.style.opacity = '';
  element.replaceChildren();
  // UI.38: not-ready used to just fade the whole button - navy fill, blue outline, and only the
  // words/key name dimmed, so the shape itself stays as solid as any other button on the stage.
  const fill = !ready ? '#1b2454' : secondary ? '#1d46d8' : '#e8352b';
  const stroke = !ready ? '#3f63e0' : secondary ? 'none' : '#fff';
  const art = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  art.setAttribute('viewBox', `0 0 ${width} ${height}`);
  art.setAttribute('aria-hidden', 'true');
  art.innerHTML = `<path d="${path(1.5)}" fill="${fill}" stroke="${stroke}" stroke-width="${!ready ? 2 : 3}"/><path class="red-button-focus" d="${path(5)}" fill="none" stroke="#ffc629" stroke-width="3"/>`;
  element.append(art);
  const title = document.createElement('span'); title.className = 'red-button-label'; title.textContent = label; title.style.opacity = ready ? '' : '.4'; element.append(title);
  if (enter) { const key = document.createElement('kbd'); key.textContent = 'Enter'; key.style.opacity = ready ? '' : '.4'; element.append(key); }
  return element;
}
