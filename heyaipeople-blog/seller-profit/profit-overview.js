/* Add a shortcut and interpret the dashboard's own per-unit result.
   Never read a store export or duplicate the category/commission engine. */
(function () {
  'use strict';

  function cents(value) {
    const raw = String(value).trim().replace(/\u2212/g, '-');
    if (!/^-?\$?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(raw)) return null;
    const n = Math.round(Number(raw.replace(/[$,]/g, '')) * 100);
    return Number.isSafeInteger(n) ? n : null;
  }

  function advice(profitText, adValue) {
    const profit = cents(profitText);
    const spend = cents(adValue);
    if (profit === null || spend === null || spend < 0 || !Number.isSafeInteger(profit + spend)) return '';
    const usd = n => '$' + (n / 100).toFixed(2);
    const limit = spend + profit;
    if (limit < 0) return 'Even with no ads, you would lose about ' + usd(-limit) +
      ' per unit. Check your price, discount and shipping costs first.';
    if (limit === 0) return 'You break even before ads. Any ad spend puts this sale at a loss.';
    const next = profit < 0 ? 'Cut ad spend by about ' + usd(-profit) + ' per unit to break even.'
      : profit === 0 ? 'This sale is at break-even.'
      : 'You have about ' + usd(profit) + ' per unit left after ads.';
    return next + ' Estimated break-even ad spend is ' + usd(limit) +
      ' per unit before returns and overhead. Margin uses unrounded amounts.';
  }

  function mount(root) {
    const form = root.querySelector('#calcForm');
    const output = root.querySelector('#calcOut');
    if (!form || !output || root.querySelector('.profit-start')) return;
    const price = form.elements.namedItem('price');
    const ads = form.elements.namedItem('adCost');
    if (!price || !ads) return;

    const intro = document.createElement('div');
    intro.className = 'profit-start';
    const jump = document.createElement('button');
    jump.type = 'button';
    jump.textContent = 'Calculate my profit';
    jump.setAttribute('aria-controls', form.id);
    jump.addEventListener('click', () => {
      form.scrollIntoView({block: 'start'});
      price.focus({preventScroll: true});
      price.select();
    });
    const help = document.createElement('span');
    help.textContent = 'Start with one sale in USD. Replace the example values. No import required.';
    intro.append(jump, help);
    root.prepend(intro);

    const note = document.createElement('p');
    note.className = 'profit-decision';
    note.setAttribute('role', 'status');
    output.after(note);
    function update() {
      const label = Array.from(output.querySelectorAll('.kpi-label'))
        .find(el => /^profit\s*\/\s*unit$/i.test(el.textContent.trim()));
      const amount = label && label.parentElement.querySelector('.kpi-value');
      const valid = !output.hidden && !form.querySelector(':invalid, [aria-invalid="true"]');
      const message = amount && valid ? advice(amount.textContent, ads.value) : '';
      note.hidden = !message;
      if (note.textContent !== message) note.textContent = message;
    }
    new MutationObserver(update).observe(output, {
      childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden']
    });
    update();
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { cents, advice, mount };
    return;
  }
  const root = document.getElementById('content');
  if (root) {
    new MutationObserver(() => mount(root)).observe(root, {childList: true});
    mount(root);
  }
})();
