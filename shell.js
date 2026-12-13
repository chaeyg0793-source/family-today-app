/*
 * 우리집 오늘 — 앱 껍데기
 * 구글 Apps Script 웹앱을 화면 가득 보여줘요. 웹앱 주소는 이 저장소에 넣지 않고,
 * 기기마다 '설치용 링크'(#u=주소)를 한 번 열면 그 기기 브라우저에만 저장돼요.
 */
(function () {
  var KEY = 'familyTodayUrl';
  var TABLET = document.documentElement.getAttribute('data-mode') === 'tablet';

  function valid(u) { return /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,}\/exec$/.test(u); }
  function get() { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } }
  function set(u) { try { localStorage.setItem(KEY, u); } catch (e) {} }

  // 설치용 링크로 들어온 경우: 주소를 저장하고 주소창에서 지워요
  var m = location.hash.match(/[#&]u=([^&]+)/);
  if (m) {
    var u = decodeURIComponent(m[1]);
    if (valid(u)) set(u);
    history.replaceState(null, '', location.pathname + location.search);
  }

  var url = get();
  var app = document.getElementById('app');
  var setup = document.getElementById('setup');
  if (!valid(url)) { setup.hidden = false; app.remove(); return; }

  app.src = url;
  app.hidden = false;
  setup.remove();

  // 서비스 워커 (설치 · 오프라인 안내 · 앱 알림)
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});

  /* ── 앱 알림: 안쪽 앱(구글 Apps Script 화면)이 부탁하면 알림 권한을 받고 Firebase 등록 정보를 넘겨줘요 ── */
  var FB = 'https://www.gstatic.com/firebasejs/10.14.1/';
  var canPush = !TABLET && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  function fromApp(e) { return /^https:\/\/[\w-]+\.googleusercontent\.com$/.test(e.origin); }

  function askBox(go, cancel) {
    var box = document.createElement('div');
    box.className = 'ask';
    box.innerHTML = '<div class="ask-card" role="dialog" aria-modal="true" aria-labelledby="ask-t"><h2 id="ask-t">앱 알림 켜기</h2>' +
      '<p>아이 메시지 · 준비물 · 확인 요청이 오면 이 폰으로 알려드려요.<br>아래 버튼을 누른 뒤 <b>허용</b>을 골라 주세요.</p>' +
      '<button type="button" class="ask-go">알림 허용하기</button><button type="button" class="ask-no">나중에</button></div>';
    document.body.appendChild(box);
    var close = function () { if (box.parentNode) box.parentNode.removeChild(box); };
    box.querySelector('.ask-go').onclick = function () { close(); go(); };
    box.querySelector('.ask-no').onclick = function () { close(); cancel(); };
  }

  function getFcmToken(cfg) {
    return Promise.all([import(FB + 'firebase-app.js'), import(FB + 'firebase-messaging.js'), navigator.serviceWorker.ready])
      .then(function (r) {
        var A = r[0], Mg = r[1];
        return Mg.isSupported().then(function (ok) {
          if (!ok) throw new Error('이 브라우저는 앱 알림을 지원하지 않아요');
          var app = A.getApps().filter(function (a) { return a.name === 'ft'; })[0] ||
            A.initializeApp({ apiKey: cfg.apiKey, authDomain: cfg.authDomain, projectId: cfg.projectId, messagingSenderId: cfg.messagingSenderId, appId: cfg.appId }, 'ft');
          return Mg.getToken(Mg.getMessaging(app), { vapidKey: cfg.vapidKey, serviceWorkerRegistration: r[2] });
        });
      });
  }

  function enablePush(cfg, silent, reply) {
    var fail = function (err) { reply({ ft: 'push-error', msg: String((err && err.message) || err || '알림을 켜지 못했어요') }); };
    var go = function () {
      Notification.requestPermission().then(function (p) {
        if (p !== 'granted') throw new Error(p === 'denied' ? '알림이 차단돼 있어요. 폰 설정 → 애플리케이션 → 우리집 오늘 → 알림을 켜 주세요' : '알림 허용을 눌러 주세요');
        return getFcmToken(cfg);
      }).then(function (t) {
        if (!t) throw new Error('알림 등록 정보를 받지 못했어요');
        reply({ ft: 'push-token', token: t });
      }).catch(fail);
    };
    if (!cfg || !cfg.vapidKey) { fail('알림 설정이 없어요'); return; }
    if (Notification.permission === 'granted') go();
    else if (silent) fail('not-granted');
    else if (Notification.permission === 'denied') fail('알림이 차단돼 있어요. 폰 설정 → 애플리케이션 → 우리집 오늘 → 알림을 켜 주세요');
    else askBox(go, function () { fail('나중에 켤 수 있어요'); });
  }

  window.addEventListener('message', function (e) {
    var d = e.data;
    if (!d || typeof d !== 'object' || !d.ft || !fromApp(e) || !e.source) return;
    var reply = function (m) { try { e.source.postMessage(m, e.origin); } catch (err) {} };
    if (d.ft === 'ping') reply({ ft: 'pong', push: canPush, perm: canPush ? Notification.permission : '' });
    else if (d.ft === 'push-enable' && canPush) enablePush(d.cfg, !!d.silent, reply);
  });

  // 태블릿: 화면이 꺼지지 않게
  if (TABLET && 'wakeLock' in navigator) {
    var lock = null;
    var keep = function () {
      if (document.visibilityState !== 'visible' || lock) return;
      navigator.wakeLock.request('screen').then(function (l) {
        lock = l;
        l.addEventListener('release', function () { lock = null; });
      }).catch(function () { lock = null; });
    };
    keep();
    document.addEventListener('visibilitychange', keep);
    window.addEventListener('focus', keep);
    setInterval(keep, 60000);
  }
})();
