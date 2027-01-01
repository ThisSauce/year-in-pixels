// Phone version only: real notifications. This phone makes its own key pair; the code it shows goes into a
// GitHub secret, and the nightly workflow uses it to ring this phone. It holds no colours or words.
{
  const $ = id => document.getElementById(id);
  const SAVED = 'pixels-push', COPIED = 'pixels-push-copied';
  const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const box = $('remind-controls'), text = $('remind-text');
  const on = () => 'Notification' in window && Notification.permission === 'granted' && localStorage.getItem(SAVED);

  function draw(message = '') {
    if (!('PushManager' in window) || navigator.standalone === false) {
      text.textContent = 'Open the Pixels icon on your Home Screen to turn on notifications. Safari can\'t do it from here.'; box.innerHTML = ''; return;
    }
    if (!on()) {
      text.textContent = 'Get a notification every night, around 10 PM, asking how your day was.';
      box.innerHTML = '<button id="push-on" class="main">Turn on notifications</button><p id="push-msg" role="status"></p>';
      $('push-on').onclick = turnOn;
    } else {
      text.textContent = 'Notifications are allowed on this phone.';
      box.innerHTML = `<button id="push-try">Show a test now</button>
<details id="push-code"${localStorage.getItem(COPIED) ? '' : ' open'}><summary>Connect the nightly timer</summary>
<ol><li>Copy this phone's code.</li><li>Open GitHub and sign in.</li><li>Name: <b>PUSH_CODE</b></li><li>Secret: paste the code, then tap <b>Add secret</b>.</li></ol>
<div class="pair"><button id="push-copy">Copy code</button><a href="https://github.com/ThisSauce/year-in-pixels/settings/secrets/actions/new" target="_blank" rel="noopener">Open GitHub</a></div>
<p>Keep the code private. Paste it only there.</p></details><p id="push-msg" role="status"></p>`;
      $('push-try').onclick = async () => { await (await navigator.serviceWorker.ready).showNotification('How was today?', { body: 'This is a test.', icon: 'icons/icon-192.png', tag: 'nightly' }); $('push-msg').textContent = 'Sent. Pull down from the top if you missed it.'; };
      $('push-copy').onclick = async () => {
        try { await navigator.clipboard.writeText(localStorage.getItem(SAVED)); localStorage.setItem(COPIED, '1'); $('push-msg').textContent = 'Copied. Now open GitHub and paste it.'; }
        catch { $('push-msg').textContent = "Couldn't copy. Try again."; }
      };
    }
    $('push-msg').textContent = message;
  }
  async function turnOn() {
    $('push-on').disabled = true;
    try {
      if (await Notification.requestPermission() !== 'granted') return draw('Not allowed. Turn it on in iPhone Settings, Notifications, Pixels.');
      const keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
      const pub = await crypto.subtle.exportKey('raw', keys.publicKey), { kty, crv, x, y, d } = await crypto.subtle.exportKey('jwk', keys.privateKey);
      const push = (await navigator.serviceWorker.ready).pushManager;
      await (await push.getSubscription())?.unsubscribe(); // an old one is tied to an old key
      const sub = await push.subscribe({ userVisibleOnly: true, applicationServerKey: pub });
      localStorage.setItem(SAVED, b64(new TextEncoder().encode(JSON.stringify({ sub: sub.toJSON(), pub: b64(pub), key: { kty, crv, x, y, d } }))));
      localStorage.removeItem(COPIED);
      draw('Almost done. Follow the steps above.');
    } catch (e) { console.error(e); draw("Couldn't turn on notifications. Check your connection and try again."); }
  }
  draw();
}
