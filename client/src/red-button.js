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
  if (!ready) element.style.opacity = '.45';
  element.replaceChildren();
  const art = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  art.setAttribute('viewBox', `0 0 ${width} ${height}`);
  art.setAttribute('aria-hidden', 'true');
  art.innerHTML = `<path d="${path(1.5)}" fill="${secondary ? '#1d46d8' : '#e8352b'}" stroke="${secondary ? 'none' : '#fff'}" stroke-width="3"/><path class="red-button-focus" d="${path(5)}" fill="none" stroke="#ffc629" stroke-width="3"/>`;
  element.append(art);
  const title = document.createElement('span'); title.className = 'red-button-label'; title.textContent = label; element.append(title);
  if (enter) { const key = document.createElement('kbd'); key.textContent = 'Enter'; element.append(key); }
  return element;
}
