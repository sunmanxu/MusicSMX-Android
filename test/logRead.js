const { open } = require('./cdp-lite');
(async () => {
  const cdp = await open();
  const r = await cdp.eval(`JSON.stringify(window.__L||[])`);
  console.log(r);
  process.exit(0);
})();
