// The contact form fills a box model as it is answered: one layer per question,
// from the margin in.

export function initBrief() {
  const form = document.querySelector('[data-brief]');
  const status = form.querySelector('[data-brief-status]');
  const layers = Object.fromEntries(
    [...document.querySelectorAll('[data-layer]')].map((layer) => [
      layer.dataset.layer,
      { element: layer, text: layer.querySelector(':scope > span'), empty: layer.querySelector(':scope > span').textContent },
    ]),
  );

  function update() {
    const data = new FormData(form);
    for (const [name, { element, text, empty }] of Object.entries(layers)) {
      const answer = data.getAll(name).join(', ').trim();
      element.classList.toggle('is-filled', answer !== '');
      text.textContent = answer || empty;
    }
  }

  form.addEventListener('input', () => {
    status.textContent = '';
    update();
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    // The site has no server, so the brief is handed to the visitor's own email app.
    // The address lives in the form's action.
    const address = form.getAttribute('action').replace('mailto:', '');
    const data = new FormData(form);
    const subject = `New brief from ${data.get('name')}`;
    const body = [
      `Name: ${data.get('name')}`,
      `Email: ${data.get('email')}`,
      `Needs: ${data.getAll('need').join(', ') || 'Not sure yet'}`,
      '',
      data.get('message'),
    ].join('\n').replace(/\r?\n/g, '\r\n');

    const email = document.createElement('a');
    email.href = `mailto:${address}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    email.click();

    const direct = document.createElement('a');
    direct.href = `mailto:${address}`;
    direct.textContent = address;
    status.replaceChildren('Your brief is ready in your email app. Press send there to finish. Nothing opened? Write to ', direct, '.');
  });

  update(); // browsers can restore answers after a reload
}
