/* ============================================================
   Salt Studio 공통 스크립트
   - 헤더 / 내비게이션 / 푸터 렌더링
   - 등장 모션, 스크롤 진행도(--p), 다이얼로그(모달) 공용 동작
   사용법
     <div data-site-header></div>          <!-- 메인: 투명 헤더 -->
     <div data-site-header="solid"></div>  <!-- 서브: 배경 있는 헤더 -->
     <div data-site-footer></div>
     <script src="assets/site.js" defer></script>
   페이지 스크립트에서는 DOMContentLoaded 이후 window.Salt 를 사용합니다.
   ============================================================ */
(function () {
    'use strict';

    /* --- 메뉴 항목 정의 (여기만 고치면 모든 페이지에 반영됩니다) --- */
    var NAV_ITEMS = [
        { label: 'ABOUT',       page: 'index.html', hash: '#about' },
        { label: 'PHOTOGRAPHY', page: 'index.html', hash: '#gallery' },
        { label: 'PRICE',       page: 'index.html', hash: '#packages' },
        { label: 'VIDEOGRAPHY', page: 'video.html', hash: '' },
        { label: 'NEWS',        page: 'news.html',  hash: '' }
    ];

    var SITE_NAME = '소금 스튜디오';
    var FOOTER_HTML = '&copy; 2026 SALT STUDIO. All rights reserved. | 노원사진관 소금스튜디오 | Seoul, South Korea';

    var MOBILE_BREAKPOINT = 768;
    var STAGGER_MS = 40;   // 함께 등장하는 요소 사이 간격
    var STAGGER_MAX = 6;   // 그 이상은 같은 지연으로 묶어 너무 늦게 뜨지 않도록 (최대 240ms)

    var root = document.documentElement;
    root.classList.add('js'); // 페이지 <head> 에서 이미 붙였더라도 안전

    /* ============================================================
       환경 (동작 줄이기 / 정밀 포인터)
       ============================================================ */
    var mqReduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    var mqFine = window.matchMedia('(hover: hover) and (pointer: fine)');

    var env = {
        reduced: mqReduced.matches,
        fine: mqFine.matches
    };
    function onMq(mq, fn) {
        if (mq.addEventListener) mq.addEventListener('change', fn);
        else if (mq.addListener) mq.addListener(fn);
    }
    onMq(mqReduced, function (e) { env.reduced = e.matches; });
    onMq(mqFine, function (e) { env.fine = e.matches; });

    function clamp(v, min, max) { return v < min ? min : (v > max ? max : v); }

    /* ============================================================
       스크롤 잠금 (여러 레이어가 겹쳐도 안전하도록 카운트)
       ============================================================ */
    var lockCount = 0;
    function lockScroll() {
        if (lockCount++ > 0) return;
        var sbw = window.innerWidth - root.clientWidth;
        root.style.setProperty('--sbw', Math.max(0, sbw) + 'px');
        root.classList.add('is-locked');
    }
    function unlockScroll() {
        if (lockCount === 0) return;
        if (--lockCount > 0) return;
        root.classList.remove('is-locked');
        root.style.setProperty('--sbw', '0px');
    }

    /* ============================================================
       배경 비활성화: 모달이 열린 동안 뒤쪽 콘텐츠를 탭/스크린리더에서 제외
       ============================================================ */
    function setInertExcept(keep, on) {
        Array.prototype.forEach.call(document.body.children, function (el) {
            if (el === keep || el.contains(keep) || el.tagName === 'SCRIPT') return;
            if (on) {
                if (!el.hasAttribute('inert')) {
                    el.setAttribute('inert', '');
                    el.setAttribute('data-salt-inert', '');
                }
            } else if (el.hasAttribute('data-salt-inert')) {
                el.removeAttribute('inert');
                el.removeAttribute('data-salt-inert');
            }
        });
    }

    /* ============================================================
       마지막 입력 방식 (키보드 / 포인터)
       - 탭·클릭으로 연 모달에서는 닫기 버튼에 포커스 링이 그려지지 않도록
       ============================================================ */
    var lastInput = 'pointer';
    document.addEventListener('keydown', function (e) {
        var k = e.key || '';
        if (k === 'Tab' || k === 'Enter' || k === ' ' || k.indexOf('Arrow') === 0) lastInput = 'keyboard';
    }, true);
    document.addEventListener('pointerdown', function () { lastInput = 'pointer'; }, true);

    /* ============================================================
       뒤로 가기 = 열린 레이어(모달·메뉴) 닫기
       - 레이어를 열 때 기록을 하나 쌓고, 휴대폰 뒤로 가기를 누르면
         페이지를 떠나는 대신 맨 위 레이어만 닫습니다.
       - 직접 닫을 때는 쌓아 둔 기록을 되돌립니다.
       - 되돌리는 중에 다시 열면, 되돌리기가 끝난 뒤에 기록을 쌓습니다(경쟁 상태 방지).
       ============================================================ */
    var layerStack = [];
    var backPending = 0;
    var pushQueue = [];

    function pushLayer(onPop) {
        if (!window.history || !history.pushState) return null;
        var entry = { onPop: onPop, live: true };
        var doPush = function () {
            if (!entry.live) return;
            try {
                history.pushState({ saltLayer: true }, '');
                layerStack.push(entry);
            } catch (err) { entry.live = false; }
        };
        if (backPending) pushQueue.push(doPush);
        else doPush();
        return entry;
    }

    // reuse: 기록을 되돌리지 않고 그대로 다른 이동(메뉴 링크 등)에 씁니다
    function popLayer(entry, reuse) {
        if (!entry || !entry.live) return;
        entry.live = false;
        var i = layerStack.indexOf(entry);
        if (i === -1) return; // 아직 쌓기 전이었다면 위에서 취소됨
        layerStack.splice(i, 1);
        if (reuse) return;
        backPending++;
        history.back();
    }

    window.addEventListener('popstate', function () {
        if (backPending) {
            backPending--;
            if (!backPending && pushQueue.length) {
                var queued = pushQueue;
                pushQueue = [];
                queued.forEach(function (fn) { fn(); });
            }
            return;
        }
        var entry = layerStack.pop();
        if (entry && entry.live) {
            entry.live = false;
            entry.onPop();
        }
    });

    // 새로고침 등으로 남은 표식은 지워 둡니다
    try {
        if (window.history && history.state && history.state.saltLayer) history.replaceState(null, '');
    } catch (err) { /* 무시 */ }

    var FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), video[controls], [tabindex]:not([tabindex="-1"])';

    function focusablesIn(el) {
        return Array.prototype.filter.call(el.querySelectorAll(FOCUSABLE), function (n) {
            return n.getClientRects().length > 0 && !n.closest('[inert]');
        });
    }

    /* ============================================================
       다이얼로그 공용 동작
       - 열기/닫기 클래스(is-open), 포커스 가두기, ESC 닫기
       - 배경 스크롤 잠금 + 배경 inert
       - 휴대폰 '뒤로 가기'를 누르면 페이지를 떠나지 않고 모달만 닫힘
       - 닫으면 열었던 요소로 포커스 복귀
       - opts.requestClose 가 있으면 ESC·뒤로 가기 때 그 함수를 불러
         페이지가 닫힘 연출을 직접 하도록 맡깁니다(그 안에서 api.close() 호출)
       - opts.pointerFocus: 탭·클릭으로 열었을 때 포커스를 줄 요소
         (예: 긴 본문 스크롤 영역 → 바로 방향키·Page Down 으로 읽기 가능)
       ============================================================ */
    var openDialogs = [];

    function createDialog(el, opts) {
        opts = opts || {};
        var isOpen = false;
        var historyEntry = null;
        var returnTo = null;
        var hideTimer = 0;

        function requestClose(reason) {
            if (opts.requestClose) opts.requestClose(reason);
            else close(reason === 'history');
        }

        function onKeydown(e) {
            if (openDialogs[openDialogs.length - 1] !== api) return;
            if (e.key === 'Escape') {
                e.preventDefault();
                requestClose('escape');
                return;
            }
            if (e.key !== 'Tab') return;
            var items = focusablesIn(el);
            if (!items.length) { e.preventDefault(); return; }
            var first = items[0];
            var last = items[items.length - 1];
            var active = document.activeElement;
            if (e.shiftKey && (active === first || active === el || !el.contains(active))) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && (active === last || !el.contains(active))) {
                e.preventDefault();
                first.focus();
            }
        }

        function open(trigger) {
            if (isOpen) return;
            isOpen = true;
            returnTo = trigger || document.activeElement;
            clearTimeout(hideTimer);

            el.hidden = false;
            el.setAttribute('aria-hidden', 'false');
            lockScroll();
            setInertExcept(el, true);
            openDialogs.push(api);
            document.addEventListener('keydown', onKeydown, true);

            if (opts.history !== false) {
                historyEntry = pushLayer(function () {
                    historyEntry = null; // 이미 되돌아간 기록이므로 닫을 때 다시 되돌리지 않음
                    requestClose('history');
                });
            }

            if (opts.onOpen) opts.onOpen(trigger);

            // 한 프레임 뒤에 클래스를 붙여야 열림 전환이 재생됩니다
            void el.offsetWidth;
            el.classList.add('is-open');

            // 키보드로 열었으면 닫기 버튼(또는 첫 요소)에, 탭·클릭으로 열었으면
            // 대화상자 자체에 포커스 (스크린리더는 제목을 읽고, 화면엔 포커스 링이 생기지 않음)
            var target = typeof opts.initialFocus === 'function' ? opts.initialFocus() : opts.initialFocus;
            if (!target) target = focusablesIn(el)[0];
            if (lastInput !== 'keyboard' || !target) {
                var soft = typeof opts.pointerFocus === 'function' ? opts.pointerFocus() : opts.pointerFocus;
                if (!soft) {
                    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
                    soft = el;
                }
                soft.focus({ preventScroll: true });
            } else {
                target.focus({ preventScroll: true });
            }
        }

        function close(fromHistory) {
            if (!isOpen) return;
            isOpen = false;

            el.classList.remove('is-open');
            el.setAttribute('aria-hidden', 'true');
            document.removeEventListener('keydown', onKeydown, true);
            var idx = openDialogs.indexOf(api);
            if (idx > -1) openDialogs.splice(idx, 1);

            setInertExcept(el, false);
            unlockScroll();

            if (opts.onClose) opts.onClose();

            // 닫힘 전환이 끝난 뒤 완전히 숨김
            var wait = env.reduced ? 0 : (opts.hideDelay != null ? opts.hideDelay : 320);
            hideTimer = setTimeout(function () {
                if (!isOpen) el.hidden = true;
            }, wait);

            if (historyEntry) {
                var entry = historyEntry;
                historyEntry = null;
                if (!fromHistory) popLayer(entry);
            }

            if (returnTo && typeof returnTo.focus === 'function' && document.contains(returnTo)) {
                returnTo.focus({ preventScroll: true });
            }
        }

        var api = {
            open: open,
            close: function () { close(false); },
            isOpen: function () { return isOpen; },
            el: el
        };
        return api;
    }

    /* ============================================================
       등장 모션
       .fade-in 요소가 화면에 들어오면 .visible 을 붙입니다.
       - 아주 긴 요소(예: 320px 폰의 갤러리)도 반드시 등장하도록
         "몇 % 보이면"이 아니라 "화면 아래 8% 선을 넘으면"으로 판정
       - data-reveal-batch 요소는 같은 순간 들어온 것끼리 위→아래,
         왼→오른 순서로 조금씩 늦게 등장 (사진 밀착 인화지를 훑는 느낌)
       ============================================================ */
    var revealObserver = null;

    function revealNow(el, delay) {
        if (delay) el.style.setProperty('--d', delay + 'ms');
        el.classList.add('visible');
        el.dispatchEvent(new CustomEvent('salt:reveal', { bubbles: true }));
    }

    function initReveal(scope) {
        var els = (scope || document).querySelectorAll('.fade-in:not(.visible)');
        if (!els.length) return;

        if (!('IntersectionObserver' in window)) {
            Array.prototype.forEach.call(els, function (el) { revealNow(el, 0); });
            return;
        }

        if (!revealObserver) {
            revealObserver = new IntersectionObserver(function (entries) {
                var batch = [];
                entries.forEach(function (entry) {
                    if (!entry.isIntersecting) return;
                    revealObserver.unobserve(entry.target);
                    batch.push({ el: entry.target, r: entry.boundingClientRect });
                });
                batch.sort(function (a, b) {
                    return (Math.round(a.r.top) - Math.round(b.r.top)) || (a.r.left - b.r.left);
                });
                var n = 0;
                batch.forEach(function (item) {
                    var staggered = item.el.hasAttribute('data-reveal-batch') && !env.reduced;
                    revealNow(item.el, staggered ? Math.min(n++, STAGGER_MAX) * STAGGER_MS : 0);
                });
            }, { threshold: 0, rootMargin: '0px 0px -8% 0px' });
        }

        Array.prototype.forEach.call(els, function (el) { revealObserver.observe(el); });
    }

    // 키보드로 아직 나타나지 않은 요소(예: 화면 맨 아래 8% 안쪽)에 들어가면 바로 보이게 —
    // 투명한 채로 포커스가 가 있는 일이 없도록
    document.addEventListener('focusin', function (e) {
        var t = e.target;
        var el = t && t.closest ? t.closest('.fade-in:not(.visible)') : null;
        if (!el) return;
        if (revealObserver) revealObserver.unobserve(el);
        revealNow(el, 0);
    });

    /* ============================================================
       스크롤 진행도 드라이버
       [data-scroll] 요소마다 0~1 진행도를 --p 로 기록합니다.
         data-scroll="through"  화면 아래로 들어와서 위로 나갈 때까지 (기본)
         data-scroll="exit"     요소 윗면이 화면 위에 닿은 뒤 다 지나갈 때까지
         data-scroll="enter"    화면 아래로 들어와서 화면 위쪽 1/4 선에 닿을 때까지
       - 화면에 보이는 동안에만 계산 (보이지 않으면 아무 일도 하지 않음)
       - 정밀 포인터(PC)에서는 살짝 부드럽게 따라오고, 터치에서는 즉시 반영
       - 동작 줄이기 설정이면 계산 자체를 하지 않고 정지 상태(--p 기본값) 유지
       Salt.onScroll(el, fn) 으로 진행도 콜백도 받을 수 있습니다.
       ============================================================ */
    var scrollItems = [];
    var rafId = 0;
    var lastScrollTime = 0;

    function measure(item, vh) {
        var r = item.el.getBoundingClientRect();
        var t;
        if (item.mode === 'exit') {
            t = -r.top / Math.max(1, r.height);
        } else if (item.mode === 'enter') {
            t = (vh - r.top) / Math.max(1, vh * 0.75);
        } else {
            t = (vh - r.top) / Math.max(1, vh + r.height);
        }
        return clamp(t, 0, 1);
    }

    // 휴대폰에서 주소창이 접히며 높이만 바뀌는 경우는 무시 (진행도가 순간 튀지 않도록)
    var mqCoarse = window.matchMedia('(pointer: coarse)');
    var viewH = window.innerHeight;
    var viewW = window.innerWidth;
    function syncViewport() {
        if (window.innerWidth !== viewW || !mqCoarse.matches) {
            viewW = window.innerWidth;
            viewH = window.innerHeight;
        }
    }

    function tick() {
        rafId = 0;
        if (env.reduced) return;
        var vh = viewH;
        var active = scrollItems.filter(function (it) { return it.visible; });
        if (!active.length) return;

        // 먼저 전부 읽고(측정) 나중에 전부 씁니다(레이아웃 반복 계산 방지)
        var targets = active.map(function (it) { return measure(it, vh); });
        var settling = false;
        var lerp = env.fine ? 0.16 : 1;

        active.forEach(function (it, i) {
            var target = targets[i];
            var p = it.p == null ? target : it.p + (target - it.p) * lerp;
            if (Math.abs(target - p) < 0.0005) p = target;
            else settling = true;
            if (p !== it.p) {
                it.p = p;
                it.el.style.setProperty('--p', p.toFixed(4));
                for (var k = 0; k < it.fns.length; k++) it.fns[k](p, it.el);
            }
        });

        if (settling || performance.now() - lastScrollTime < 120) requestTick();
    }

    function requestTick() {
        if (!rafId) rafId = requestAnimationFrame(tick);
    }

    var scrollObserver = ('IntersectionObserver' in window) ? new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
            for (var i = 0; i < scrollItems.length; i++) {
                if (scrollItems[i].el === entry.target) scrollItems[i].visible = entry.isIntersecting;
            }
        });
        requestTick();
    }, { rootMargin: '25% 0px 25% 0px' }) : null;

    function registerScroll(el, fn) {
        var item = null;
        for (var i = 0; i < scrollItems.length; i++) {
            if (scrollItems[i].el === el) item = scrollItems[i];
        }
        if (!item) {
            item = { el: el, mode: el.getAttribute('data-scroll') || 'through', p: null, visible: !scrollObserver, fns: [] };
            scrollItems.push(item);
            if (scrollObserver) scrollObserver.observe(el);
        }
        if (fn) item.fns.push(fn);
        requestTick();
        return item;
    }

    function initScrollDriver(scope) {
        Array.prototype.forEach.call((scope || document).querySelectorAll('[data-scroll]'), function (el) {
            registerScroll(el);
        });
    }

    window.addEventListener('scroll', function () {
        lastScrollTime = performance.now();
        requestTick();
    }, { passive: true });
    window.addEventListener('resize', function () {
        syncViewport();
        requestTick();
    }, { passive: true });

    /* ============================================================
       헤더 / 푸터
       ============================================================ */
    function currentPage() {
        var file = window.location.pathname.split('/').pop();
        return (file === '' ? 'index.html' : file).toLowerCase();
    }

    function buildHeader(placeholder) {
        var page = currentPage();
        var variant = (placeholder.getAttribute('data-site-header') || '').toLowerCase();

        var header = document.createElement('header');
        header.className = 'site-header' + (variant === 'solid' ? ' is-solid' : '');
        header.id = 'header';

        var links = NAV_ITEMS.map(function (item, i) {
            var isCurrent = item.page === page;
            var href = (isCurrent && item.hash) ? item.hash : item.page + item.hash;
            // 같은 페이지의 단독 링크(예: NEWS 에서 NEWS)는 맨 위로 이동
            if (isCurrent && !item.hash) href = '#top';
            return '<li style="--i:' + i + '"><a href="' + href + '" data-page="' + item.page +
                   '" data-hash="' + item.hash + '">' + item.label + '</a></li>';
        }).join('');

        header.innerHTML =
            '<a href="index.html" class="site-logo" aria-label="' + SITE_NAME + ' 홈">' + SITE_NAME + '</a>' +
            '<button type="button" class="nav-toggle" id="navToggle" aria-label="메뉴 열기" aria-expanded="false" aria-controls="siteNav">' +
                '<span class="nav-toggle-bar"></span>' +
                '<span class="nav-toggle-bar"></span>' +
                '<span class="nav-toggle-bar"></span>' +
            '</button>' +
            '<nav class="site-nav" id="siteNav" aria-label="주요 메뉴"><ul>' + links + '</ul></nav>';

        placeholder.parentNode.replaceChild(header, placeholder);
        return header;
    }

    function buildFooter(placeholder) {
        var footer = document.createElement('footer');
        footer.className = 'site-footer';
        footer.innerHTML = '<p>' + FOOTER_HTML + '</p>';
        placeholder.parentNode.replaceChild(footer, placeholder);
        return footer;
    }

    /* 본문 바로가기 링크 (main#main 이 있는 페이지) */
    function buildSkipLink() {
        var main = document.getElementById('main');
        if (!main) return;
        if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
        var a = document.createElement('a');
        a.className = 'skip-link';
        a.href = '#main';
        a.textContent = '본문 바로가기';
        a.addEventListener('click', function (e) {
            e.preventDefault();
            main.focus({ preventScroll: true });
            main.scrollIntoView({ block: 'start', behavior: env.reduced ? 'auto' : 'smooth' });
        });
        document.body.insertBefore(a, document.body.firstChild);
    }

    /* ============================================================
       현재 위치 메뉴 강조
       - 다른 페이지 메뉴: 페이지가 같으면 강조
       - 메인의 ABOUT / PHOTOGRAPHY / PRICE: 지금 보고 있는 섹션을 강조
       ============================================================ */
    function initActiveLink(header) {
        var page = currentPage();
        var anchors = Array.prototype.slice.call(header.querySelectorAll('.site-nav a'));

        function setActive(predicate) {
            anchors.forEach(function (a) {
                var active = predicate(a);
                a.classList.toggle('is-active', active);
                if (active) a.setAttribute('aria-current', a.getAttribute('data-hash') ? 'location' : 'page');
                else a.removeAttribute('aria-current');
            });
        }

        var hashed = anchors.filter(function (a) {
            return a.getAttribute('data-page') === page && a.getAttribute('data-hash');
        });

        if (!hashed.length) {
            setActive(function (a) { return a.getAttribute('data-page') === page; });
            return;
        }

        // 스크롤 스파이: 화면 위에서 35% 지점에 걸친 섹션을 현재 위치로 봅니다
        var sections = hashed.map(function (a) {
            return document.querySelector(a.getAttribute('data-hash'));
        }).filter(Boolean);

        var current = null;
        var ticking = false;

        function update() {
            ticking = false;
            var line = window.innerHeight * 0.35;
            var found = null;
            sections.forEach(function (s) {
                var r = s.getBoundingClientRect();
                if (r.top <= line && r.bottom > line) found = s;
            });
            var hash = found ? '#' + found.id : null;
            if (hash === current) return;
            current = hash;
            setActive(function (a) { return a.getAttribute('data-page') === page && a.getAttribute('data-hash') === hash; });
        }

        window.addEventListener('scroll', function () {
            if (!ticking) { ticking = true; requestAnimationFrame(update); }
        }, { passive: true });
        window.addEventListener('resize', update);
        window.addEventListener('hashchange', update);
        update();
    }

    /* ============================================================
       모바일 메뉴
       ============================================================ */
    function initMobileNav(header) {
        var toggle = header.querySelector('.nav-toggle');
        var nav = header.querySelector('.site-nav');
        if (!toggle || !nav) return;

        var navEntry = null;

        function isOpen() {
            return document.body.classList.contains('nav-open');
        }

        // how: 'history'(뒤로 가기로 닫힘) | 'reuse'(메뉴 기록을 링크 이동에 씀) | 기본(기록 되돌림)
        function setOpen(open, how) {
            if (open === isOpen()) return;
            document.body.classList.toggle('nav-open', open);
            toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
            toggle.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
            if (open) {
                lockScroll();
                setInertExcept(header, true);
                navEntry = pushLayer(function () {
                    navEntry = null;
                    setOpen(false, 'history');
                });
            } else {
                setInertExcept(header, false);
                unlockScroll();
                var entry = navEntry;
                navEntry = null;
                if (entry && how !== 'history') popLayer(entry, how === 'reuse');
            }
        }

        toggle.addEventListener('click', function () {
            setOpen(!isOpen());
        });

        // 메뉴 항목 또는 빈 배경을 누르면 닫기
        nav.addEventListener('click', function (e) {
            if (!isOpen()) return;
            if (e.target === nav) { setOpen(false); return; }
            var a = e.target.closest && e.target.closest('a');
            if (!a) return;
            // 새 탭 열기 등은 브라우저에 맡김
            if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

            if (!navEntry) { setOpen(false); return; } // 기록을 못 쌓은 환경: 기본 이동

            // 메뉴용으로 쌓았던 기록을 링크 이동에 그대로 씁니다.
            // (기록을 되돌린 직후 이동하면 브라우저의 스크롤 복원과 부딪혀 이동이 무시되기 때문)
            e.preventDefault();
            setOpen(false, 'reuse');
            var href = a.getAttribute('href') || '';
            if (href.charAt(0) !== '#') {
                window.location.replace(a.href);
                return;
            }
            var behavior = env.reduced ? 'auto' : 'smooth';
            if (href === '#top') {
                history.replaceState(null, '', location.pathname + location.search);
                window.scrollTo({ top: 0, behavior: behavior });
            } else {
                history.replaceState(null, '', href);
                var target = document.querySelector(href);
                if (target) {
                    target.scrollIntoView({ behavior: behavior, block: 'start' });
                    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
                    target.focus({ preventScroll: true });
                }
            }
            try { window.dispatchEvent(new HashChangeEvent('hashchange')); } catch (err) { /* 구형 브라우저 */ }
        });

        window.addEventListener('keydown', function (e) {
            if (!isOpen()) return;
            if (e.key === 'Escape') {
                setOpen(false);
                toggle.focus();
                return;
            }
            // 메뉴가 열려 있는 동안 Tab 은 [닫기 버튼 + 메뉴 항목] 안에서만 순환
            if (e.key === 'Tab') {
                var items = [toggle].concat(Array.prototype.slice.call(nav.querySelectorAll('a')));
                var i = items.indexOf(document.activeElement);
                e.preventDefault();
                var next = e.shiftKey ? (i <= 0 ? items.length - 1 : i - 1) : (i === items.length - 1 ? 0 : i + 1);
                items[next].focus();
            }
        });

        // PC 폭으로 넓어지면 열린 상태 해제
        window.addEventListener('resize', function () {
            if (window.innerWidth > MOBILE_BREAKPOINT && isOpen()) setOpen(false);
        });
    }

    /* --- 스크롤 시 헤더 배경 --- */
    function initScrollState(header) {
        var ticking = false;
        function update() {
            ticking = false;
            header.classList.toggle('scrolled', window.scrollY > 50);
        }
        window.addEventListener('scroll', function () {
            if (!ticking) { ticking = true; requestAnimationFrame(update); }
        }, { passive: true });
        update();
    }

    /* --- 새 창 링크: 보안 속성 + 스크린리더 안내 --- */
    function initExternalLinks(scope) {
        Array.prototype.forEach.call((scope || document).querySelectorAll('a[target="_blank"]'), function (a) {
            var rel = (a.getAttribute('rel') || '').split(/\s+/);
            ['noopener', 'noreferrer'].forEach(function (v) { if (rel.indexOf(v) < 0) rel.push(v); });
            a.setAttribute('rel', rel.join(' ').trim());
            if (!a.querySelector('.visually-hidden[data-newwin]')) {
                var s = document.createElement('span');
                s.className = 'visually-hidden';
                s.setAttribute('data-newwin', '');
                s.textContent = ' (새 창)';
                a.appendChild(s);
            }
        });
    }

    /* ============================================================
       공개 API
       ============================================================ */
    window.Salt = {
        env: env,
        clamp: clamp,
        lockScroll: lockScroll,
        unlockScroll: unlockScroll,
        createDialog: createDialog,
        reveal: initReveal,
        onScroll: registerScroll,
        externalLinks: initExternalLinks
    };

    /* --- 초기화 --- */
    function init() {
        var headerSlot = document.querySelector('[data-site-header]');
        if (headerSlot) {
            var header = buildHeader(headerSlot);
            initActiveLink(header);
            initMobileNav(header);
            initScrollState(header);
        }

        var footerSlot = document.querySelector('[data-site-footer]');
        if (footerSlot) buildFooter(footerSlot);

        buildSkipLink();
        initExternalLinks(document);
        initReveal(document);
        initScrollDriver(document);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
