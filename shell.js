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

  // 서비스 워커 (설치 · 오프라인 안내용)
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});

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
