document.addEventListener('DOMContentLoaded', () => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const header = document.querySelector('#site-header');
  const menuButton = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.main-nav');
  const sitePreloader = document.querySelector('#site-preloader');
  const preloaderBar = document.querySelector('.preloader-track span');
  const preloaderValue = document.querySelector('#preloader-value');
  const preloaderSkip = document.querySelector('#preloader-skip');
  let preloaderFinished = false;
  let useVideoFallback = false;

  const updatePreloader = value => {
    const progress = Math.min(100, Math.max(0, Math.round(value)));
    if (preloaderBar) preloaderBar.style.transform = `scaleX(${progress / 100})`;
    if (preloaderValue) preloaderValue.textContent = `${progress}%`;
  };

  const finishPreloader = () => {
    if (preloaderFinished) return;
    preloaderFinished = true;
    updatePreloader(100);
    if (sitePreloader) sitePreloader.classList.add('is-hidden');
    document.body.classList.remove('is-loading');
  };

  const continueWithFallback = () => {
    useVideoFallback = true;
    document.body.classList.add('video-fallback-active');
    const video = document.querySelector('#hero-video');
    if (video) {
      video.pause();
      video.setAttribute('aria-hidden', 'true');
    }
    finishPreloader();
  };

  updatePreloader(3);
  const showSkipTimer = window.setTimeout(() => {
    if (preloaderSkip && !preloaderFinished) preloaderSkip.hidden = false;
  }, 12000);
  if (preloaderSkip) preloaderSkip.addEventListener('click', continueWithFallback);

  const setHeader = () => header.classList.toggle('scrolled', window.scrollY > 60);
  setHeader();
  window.addEventListener('scroll', setHeader, { passive: true });

  const setMenu = isOpen => {
    nav.classList.toggle('open', isOpen);
    document.body.classList.toggle('menu-open', isOpen);
    header.classList.toggle('menu-active', isOpen);
    menuButton.setAttribute('aria-expanded', String(isOpen));
    menuButton.setAttribute('aria-label', isOpen ? 'Cerrar menú' : 'Abrir menú');
  };

  menuButton.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
      setMenu(false);
      menuButton.focus();
    }
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth > 820 && nav.classList.contains('open')) setMenu(false);
  });

  document.querySelector('#year').textContent = new Date().getFullYear();

  if (window.Swiper) {
    new Swiper('.territory-swiper', {
      slidesPerView: 'auto', spaceBetween: 24, speed: 900, loop: true,
      pagination: { el: '.swiper-pagination', type: 'progressbar' },
      navigation: { nextEl: '.slider-next', prevEl: '.slider-prev' },
      keyboard: { enabled: true }, grabCursor: true
    });
  }

  if (!window.gsap) {
    window.clearTimeout(showSkipTimer);
    finishPreloader();
    return;
  }
  gsap.registerPlugin(ScrollTrigger);

  let syncRequest;
  let videoUnlocked = false;
  let videoUnlocking = false;

  if (!reducedMotion) {
    gsap.timeline({ defaults: { ease: 'power3.out' } })
      .from('.hero-media', { scale: 1.2, duration: 1.8 })
      .from('.hero-reveal', { y: 45, opacity: 0, duration: 1, stagger: .15 }, '-=1.1')
      .from('.scroll-cue', { opacity: 0, duration: .8 }, '-=.4');
  }

  const heroVideo = document.querySelector('#hero-video');
  const videoProgress = document.querySelector('.video-progress span');
  const videoHero = document.querySelector('.video-hero');
  const marqueeText = document.querySelector('.marquee div');
  const statement = document.querySelector('.statement');
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let videoObjectUrl;

  const clampProgress = value => Math.min(1, Math.max(0, value));
  const documentTop = element => window.scrollY + element.getBoundingClientRect().top;

  const syncScrollDrivenMedia = () => {
    if (!useVideoFallback && heroVideo && videoHero) {
      const heroRange = Math.max(1, videoHero.offsetHeight - window.innerHeight);
      const heroProgress = clampProgress((window.scrollY - documentTop(videoHero)) / heroRange);
      const duration = Number.isFinite(heroVideo.duration) ? Math.max(0, heroVideo.duration - 0.05) : 0;
      const targetTime = duration * heroProgress;

      if (!videoUnlocking) {
        if (heroVideo.paused) {
          heroVideo.play().catch(() => {});
        }
      }
      gsap.set(videoProgress, { scaleY: heroProgress });
    }

  };

  let mediaRequest;
  const requestMediaSync = () => {
    cancelAnimationFrame(mediaRequest);
    mediaRequest = requestAnimationFrame(syncScrollDrivenMedia);
  };

  window.addEventListener('scroll', requestMediaSync, { passive: true });
  window.addEventListener('resize', requestMediaSync);
  if (heroVideo) {
    const unlockVideo = () => {
      if (useVideoFallback || videoUnlocked || videoUnlocking) return;
      videoUnlocking = true;
      heroVideo.muted = true;

      const finishUnlock = () => {
        videoUnlocked = true;
        videoUnlocking = false;
        if (heroVideo.paused) {
          heroVideo.play().catch(() => {});
        }
        requestMediaSync();
      };

      const playback = heroVideo.play();
      if (playback && typeof playback.then === 'function') {
        playback.then(finishUnlock).catch(() => { videoUnlocking = false; });
      } else {
        requestAnimationFrame(finishUnlock);
      }
    };

    heroVideo.addEventListener('loadedmetadata', requestMediaSync);
    heroVideo.addEventListener('durationchange', requestMediaSync);
    heroVideo.addEventListener('canplay', requestMediaSync);

    const showFirstVideoFrame = () => {
      if (window.scrollY <= 1 && heroVideo.currentTime === 0 && Number.isFinite(heroVideo.duration)) {
        heroVideo.currentTime = Math.min(0.01, heroVideo.duration);
      }
      unlockVideo();
      requestMediaSync();
    };

    if (heroVideo.readyState >= 2) showFirstVideoFrame();
    else heroVideo.addEventListener('loadeddata', showFirstVideoFrame, { once: true });

    if (!isIOS) {
      const finishStandardPreload = () => {
        window.clearTimeout(showSkipTimer);
        finishPreloader();
      };
      if (heroVideo.readyState >= 2) finishStandardPreload();
      else heroVideo.addEventListener('loadeddata', finishStandardPreload, { once: true });
    }

    document.addEventListener('touchstart', unlockVideo, { passive: true });
    document.addEventListener('pointerdown', unlockVideo, { passive: true });

    if (isIOS) {
      const originalSource = heroVideo.querySelector('source')?.src || heroVideo.currentSrc;
      heroVideo.preload = 'metadata';

      const videoRequest = new XMLHttpRequest();
      videoRequest.open('GET', originalSource, true);
      videoRequest.responseType = 'blob';
      videoRequest.onprogress = event => {
        if (event.lengthComputable) updatePreloader(5 + (event.loaded / event.total) * 88);
      };
      videoRequest.onload = () => {
        if (videoRequest.status < 200 || videoRequest.status >= 300) {
          videoRequest.onerror();
          return;
        }

        const videoBlob = videoRequest.response;
        updatePreloader(94);
        try {
          videoObjectUrl = URL.createObjectURL(videoBlob);
          videoUnlocked = false;
          videoUnlocking = false;
          heroVideo.src = videoObjectUrl;
          heroVideo.load();
          heroVideo.addEventListener('loadeddata', () => {
            showFirstVideoFrame();
            requestMediaSync();
            window.clearTimeout(showSkipTimer);
            finishPreloader();
          }, { once: true });
        } catch (error) {
          videoRequest.onerror();
        }
      };
      videoRequest.onerror = () => {
        heroVideo.preload = 'auto';
        requestMediaSync();
        const finishFallback = () => {
          window.clearTimeout(showSkipTimer);
          finishPreloader();
        };
        if (heroVideo.readyState >= 2) finishFallback();
        else heroVideo.addEventListener('loadeddata', finishFallback, { once: true });
      };
      videoRequest.send();

      window.addEventListener('pagehide', () => {
        if (videoObjectUrl) URL.revokeObjectURL(videoObjectUrl);
      }, { once: true });
    }
  } else {
    window.clearTimeout(showSkipTimer);
    finishPreloader();
  }

  if (!reducedMotion) {
    gsap.utils.toArray('.reveal').forEach(element => {
      gsap.from(element, { y: 55, opacity: 0, duration: 1.05, ease: 'power3.out', scrollTrigger: { trigger: element, start: 'top 86%', once: true } });
    });
    gsap.to('.portrait img', { yPercent: 6, ease: 'none', scrollTrigger: { trigger: '.portrait', start: 'top bottom', end: 'bottom top', scrub: .35 } });
    gsap.to('.closing > img', { scale: 1.08, ease: 'none', scrollTrigger: { trigger: '.closing', start: 'top bottom', end: 'bottom top', scrub: .35 } });
  }

  const syncRestoredScroll = () => {
    cancelAnimationFrame(syncRequest);
    syncRequest = requestAnimationFrame(() => {
      syncRequest = requestAnimationFrame(() => {
        ScrollTrigger.refresh();
        ScrollTrigger.update();
        syncScrollDrivenMedia();
        setHeader();
      });
    });
  };

  window.addEventListener('load', syncRestoredScroll);
  window.addEventListener('pageshow', syncRestoredScroll);
  syncScrollDrivenMedia();
});

// Pestañas Industria / Hogares
document.querySelectorAll('.tab').forEach(t=>t.addEventListener('click',()=>{document.querySelectorAll('.tab').forEach(x=>{const on=x===t;x.setAttribute('aria-selected',on);const p=document.getElementById(x.getAttribute('aria-controls'));p.classList.toggle('on',on);p.hidden=!on});if(window.ScrollTrigger)ScrollTrigger.refresh()}));
