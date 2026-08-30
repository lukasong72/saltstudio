/* ============================================================
   Salt Studio 공통 컴포넌트 스크립트 (헤더 / 내비게이션 / 푸터)
   사용법
     <div data-site-header></div>          <!-- 메인: 투명 헤더 -->
     <div data-site-header="solid"></div>  <!-- 서브: 배경 있는 헤더 -->
     <div data-site-footer></div>
     <script src="assets/site.js" defer></script>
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

    /* --- 현재 페이지 파일명 --- */
    function currentPage() {
        var file = window.location.pathname.split('/').pop();
        return (file === '' ? 'index.html' : file).toLowerCase();
    }

    /* --- 헤더 마크업 생성 --- */
    function buildHeader(placeholder) {
        var page = currentPage();
        var variant = (placeholder.getAttribute('data-site-header') || '').toLowerCase();

        var header = document.createElement('header');
        header.className = 'site-header' + (variant === 'solid' ? ' is-solid' : '');
        header.id = 'header';

        var links = NAV_ITEMS.map(function (item) {
            var isCurrent = item.page === page;
            var href = (isCurrent && item.hash) ? item.hash : item.page + item.hash;
            // 같은 페이지의 단독 링크(예: NEWS 에서 NEWS)는 맨 위로 이동
            if (isCurrent && !item.hash) href = '#top';
            return '<li><a href="' + href + '" data-page="' + item.page +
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

    /* --- 푸터 마크업 생성 --- */
    function buildFooter(placeholder) {
        var footer = document.createElement('footer');
        footer.className = 'site-footer';
        footer.innerHTML = '<p>' + FOOTER_HTML + '</p>';
        placeholder.parentNode.replaceChild(footer, placeholder);
        return footer;
    }

    /* --- 현재 위치에 해당하는 메뉴 강조 --- */
    function initActiveLink(header) {
        var page = currentPage();
        var anchors = header.querySelectorAll('.site-nav a');

        function update() {
            var hash = window.location.hash;
            Array.prototype.forEach.call(anchors, function (a) {
                var samePage = a.getAttribute('data-page') === page;
                var itemHash = a.getAttribute('data-hash');
                // 해시가 있는 항목은 현재 해시와 일치할 때만, 없는 항목은 페이지가 같으면 활성
                var active = samePage && (itemHash ? itemHash === hash : true);
                a.classList.toggle('is-active', active);
                if (active) a.setAttribute('aria-current', 'page');
                else a.removeAttribute('aria-current');
            });
        }

        window.addEventListener('hashchange', update);
        update();
    }

    /* --- 모바일 메뉴 동작 --- */
    function initMobileNav(header) {
        var toggle = header.querySelector('.nav-toggle');
        var nav = header.querySelector('.site-nav');
        if (!toggle || !nav) return;

        function setOpen(open) {
            document.body.classList.toggle('nav-open', open);
            toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
            toggle.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
        }

        function isOpen() {
            return document.body.classList.contains('nav-open');
        }

        toggle.addEventListener('click', function () {
            setOpen(!isOpen());
        });

        // 메뉴 항목 또는 빈 배경을 누르면 닫기 (같은 페이지 앵커 이동도 정상 동작)
        nav.addEventListener('click', function (e) {
            if (e.target === nav || (e.target.closest && e.target.closest('a'))) setOpen(false);
        });

        // ESC 로 닫기
        window.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && isOpen()) setOpen(false);
        });

        // PC 폭으로 넓어지면 열린 상태 해제
        window.addEventListener('resize', function () {
            if (window.innerWidth > MOBILE_BREAKPOINT && isOpen()) setOpen(false);
        });
    }

    /* --- 스크롤 시 헤더 배경 --- */
    function initScrollState(header) {
        function update() {
            header.classList.toggle('scrolled', window.scrollY > 50);
        }
        window.addEventListener('scroll', update, { passive: true });
        update();
    }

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
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
