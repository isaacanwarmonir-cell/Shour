/*
 * SHAOOR • نسخة تطويرية مبنية على V1 (إعادة تجهيز، وليست النسخة المعدّلة التاريخية)
 * جميع الأسماء والأسعار مصدرها ملف المنيو المرسل من المطعم.
 * الموقع ثابت ويعمل بدون خادم أو قاعدة بيانات. طلب الحجز لا يعني التأكيد.
 */
(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const menu = window.SHAOOR_MENU || { categories: [] };
  const cats = menu.categories || [];
  const items = cats.flatMap((cat) => (cat.items || []).map((item) => ({ ...item, categoryName: cat.title, categoryId: cat.id })));
  const byId = new Map(items.map((item) => [item.id, item]));
  const money = (amount) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(amount).replace(/,/g, '\u202f');
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (name) => `<svg aria-hidden="true"><use href="#icon-${name}"></use></svg>`;
  const langNormalize = (s) => String(s || '').normalize('NFKD').replace(/[\u064B-\u065F\u0670]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLocaleLowerCase('ar');
  const isReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isConstrained = Boolean(navigator.connection && (navigator.connection.saveData || /2g/.test(navigator.connection.effectiveType || '')));
  let toastTimer;
  // Arabic-Indic and Persian digits are commonly used in Iraqi contact numbers.
  const asciiDigits = (value) => String(value).replace(/[٠-٩۰-۹]/g, (digit) => {
    const code = digit.charCodeAt(0);
    return String(code >= 0x6F0 ? code - 0x6F0 : code - 0x660);
  });

  function toast(msg) {
    const target = $('#toast');
    if (!target) return;
    target.textContent = msg;
    target.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => target.classList.remove('show'), 3200);
  }

  /* Opening invitation; skipping it keeps the restaurant usable. */
  const intro = $('#intro');
  function leaveIntro(immediate = false) {
    if (!intro || intro.hidden || intro.classList.contains('is-leaving')) return;
    document.body.classList.remove('intro-open');
    try { sessionStorage.setItem('shaoor-intro-viewed', '1'); } catch (_) { /* private browsing */ }
    if (immediate || isReduced) {
      intro.hidden = true;
      intro.style.display = 'none';
    } else {
      intro.classList.add('is-leaving');
      setTimeout(() => { intro.hidden = true; intro.style.display = 'none'; }, 1350);
    }
    // Never force background video when visitors ask for less motion or save data.
    // Schedule after all media controls have been initialized (also on repeat visits).
    requestAnimationFrame(() => { measureFilmScenes(); renderCinemaScene(); });
  }
  $('#enterExperience')?.addEventListener('click', () => leaveIntro());
  $('#skipIntro')?.addEventListener('click', () => leaveIntro());
  try {
    if (sessionStorage.getItem('shaoor-intro-viewed') === '1') leaveIntro(true);
  } catch (_) { /* storage might be blocked */ }
  // Hash links should remain functional even if opened while the intro is displayed.
  if (location.hash) leaveIntro(true);

  /* Navigation and progress indicator. */
  const header = $('#siteHeader');
  const progress = $('#siteProgress');
  let scrollScheduled = false;
  function updateScroll() {
    scrollScheduled = false;
    if (header) header.classList.toggle('scrolled', window.scrollY > 25);
    if (progress) {
      const room = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      progress.style.width = `${Math.min(100, 100 * scrollY / room)}%`;
    }
  }
  window.addEventListener('scroll', () => {
    if (!scrollScheduled) { scrollScheduled = true; requestAnimationFrame(updateScroll); }
  }, { passive: true });
  window.addEventListener('resize', updateScroll, { passive: true });
  updateScroll();
  const navToggle = $('#mobileMenuToggle');
  const nav = $('#mobileNav');
  function setMenuOpen(yes) {
    if (!nav) return;
    nav.hidden = !yes;
    navToggle?.setAttribute('aria-expanded', String(yes));
    navToggle?.setAttribute('aria-label', yes ? 'إغلاق قائمة التنقل' : 'فتح قائمة التنقل');
  }
  navToggle?.addEventListener('click', () => setMenuOpen(nav.hidden));
  $$('#mobileNav a').forEach(a => a.addEventListener('click', () => setMenuOpen(false)));
  document.addEventListener('click', (e) => {
    if (nav && !nav.hidden && !nav.contains(e.target) && !navToggle.contains(e.target)) setMenuOpen(false);
  });
  $('#backTop')?.addEventListener('click', () => window.scrollTo({ top: 0, behavior: isReduced ? 'auto' : 'smooth' }));
  $('#currentYear').textContent = new Date().getFullYear();
  // Escape closes the mobile navigation and returns focus to its trigger.
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && nav && !nav.hidden) {
      setMenuOpen(false);
      navToggle?.focus();
    }
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth > 850) setMenuOpen(false);
  }, { passive: true });

  /* Reveal text when it appears, as in the story-based reference website. */
  const reveals = $$('.reveal');
  if ('IntersectionObserver' in window && !isReduced) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -36px 0px', threshold: 0.07 });
    reveals.forEach(el => observer.observe(el));
  } else reveals.forEach(el => el.classList.add('is-visible'));

  /* Optional original atmospheric composition, explicitly opt-in; no autoplay. */
  const ambientAudio = $('#ambientAudio');
  const ambientToggle = $('#ambientToggle');
  ambientToggle?.addEventListener('click', async () => {
    if (!ambientAudio) return;
    if (ambientAudio.paused) {
      ambientAudio.volume = 0.36;
      try {
        await ambientAudio.play();
        ambientToggle.classList.add('is-on');
        ambientToggle.setAttribute('aria-pressed', 'true');
        ambientToggle.setAttribute('aria-label', 'إيقاف موسيقى الأجواء');
        $('#ambientLabel').textContent = 'إيقاف الصوت';
        $('#ambientIcon').setAttribute('href', '#icon-volume');
      } catch (_) { toast('المتصفح منع تشغيل الصوت. جرّب الضغط مرة ثانية.'); }
    } else {
      ambientAudio.pause();
      ambientToggle.classList.remove('is-on');
      ambientToggle.setAttribute('aria-pressed', 'false');
      ambientToggle.setAttribute('aria-label', 'تشغيل موسيقى الأجواء');
      $('#ambientLabel').textContent = 'صوت الأجواء';
      $('#ambientIcon').setAttribute('href', '#icon-volume-off');
    }
  });

  /* Cinematic full-viewport backgrounds, connected directly to the visitor's scroll position.
     Film weights are interpolated both forward and backward instead of swapping a single src.
     This keeps the original four videos full bleed with no separate video cards or popups. */
  const cinemaVideos = new Map($$('.cinema-video').map(video => [video.dataset.cinemaFilm, video]));
  const cinemaScenes = $$('[data-film-scene]');
  const cinemaFilmNames = { atmosphere: 'أجواء المكان', coffee: 'لحظة القهوة', food: 'لحظة الطعم', ritual: 'لحظة اللمة' };
  const heroPlaybackToggle = $('#heroPlaybackToggle');
  const filmNameLabel = $('#sceneFilmName');
  let filmScenesGeometry = [];
  let cinemaFrameRequested = false;
  let cinemaPauseRequested = false;
  let cinemaExplicitPlay = false;
  let visibleFilm = 'atmosphere';

  function measureFilmScenes() {
    filmScenesGeometry = cinemaScenes.map(el => ({ film: el.dataset.filmScene, top: el.getBoundingClientRect().top + window.scrollY }));
  }
  const smoothstep = value => {
    const x = Math.max(0, Math.min(1, value));
    return x * x * (3 - 2 * x);
  };
  function filmWeightsAtScroll() {
    const weights = { atmosphere: 0, coffee: 0, food: 0, ritual: 0 };
    if (!filmScenesGeometry.length) { weights.atmosphere = 1; return weights; }
    const focalPoint = window.scrollY + window.innerHeight * .52;
    let at = 0;
    for (let index = 1; index < filmScenesGeometry.length; index++) {
      if (focalPoint < filmScenesGeometry[index].top) break;
      at = index;
    }
    const current = filmScenesGeometry[at];
    const previous = filmScenesGeometry[at - 1];
    const next = filmScenesGeometry[at + 1];
    const fadeLength = Math.min(820, Math.max(350, window.innerHeight * .94));
    // Start the blend before the upcoming scene reaches the viewport's visual center.
    if (previous && focalPoint < current.top + fadeLength * .5) {
      const t = smoothstep((focalPoint - current.top + fadeLength * .5) / fadeLength);
      weights[previous.film] += 1 - t;
      weights[current.film] += t;
    } else if (next && focalPoint > next.top - fadeLength * .5) {
      const t = smoothstep((focalPoint - next.top + fadeLength * .5) / fadeLength);
      weights[current.film] += 1 - t;
      weights[next.film] += t;
    } else {
      weights[current.film] = 1;
    }
    return weights;
  }
  function motionAllowed() {
    return !cinemaPauseRequested && (!isReduced && !isConstrained || cinemaExplicitPlay)
      && !document.hidden && !document.body.classList.contains('intro-open');
  }
  function updateCinemaButton() {
    if (!heroPlaybackToggle) return;
    const playingRequested = motionAllowed();
    heroPlaybackToggle.textContent = playingRequested ? 'إيقاف الحركة' : 'تشغيل الحركة';
    heroPlaybackToggle.setAttribute('aria-pressed', String(playingRequested));
    heroPlaybackToggle.setAttribute('aria-label', playingRequested ? 'إيقاف حركة فيديوهات الخلفية' : 'تشغيل حركة فيديوهات الخلفية');
  }
  function renderCinemaScene() {
    cinemaFrameRequested = false;
    const weights = filmWeightsAtScroll();
    const canPlay = motionAllowed();
    let dominant = 'atmosphere';
    let dominantWeight = -1;
    cinemaVideos.forEach((video, film) => {
      const weight = weights[film] || 0;
      video.style.opacity = String(weight);
      if (weight > dominantWeight) { dominant = film; dominantWeight = weight; }
      // Only load the upcoming video when it actually enters a crossfade.
      if (weight > .015 && canPlay) {
        if (!video.src) {
          video.src = video.dataset.src;
          video.load();
        }
        if (video.paused) video.play().catch(() => { /* poster remains a graceful fallback */ });
      } else if (!canPlay || weight < .001) {
        if (!video.paused) video.pause();
      }
    });
    if (visibleFilm !== dominant) {
      visibleFilm = dominant;
      if (filmNameLabel) filmNameLabel.textContent = cinemaFilmNames[dominant];
    }
    updateCinemaButton();
  }
  function requestCinemaFrame() {
    if (!cinemaFrameRequested) {
      cinemaFrameRequested = true;
      requestAnimationFrame(renderCinemaScene);
    }
  }
  heroPlaybackToggle?.addEventListener('click', () => {
    if (motionAllowed()) cinemaPauseRequested = true;
    else {
      cinemaPauseRequested = false;
      cinemaExplicitPlay = true;
    }
    renderCinemaScene();
  });
  window.addEventListener('scroll', requestCinemaFrame, { passive: true });
  window.addEventListener('resize', () => { measureFilmScenes(); requestCinemaFrame(); }, { passive: true });
  window.addEventListener('load', () => { measureFilmScenes(); requestCinemaFrame(); });
  document.addEventListener('visibilitychange', requestCinemaFrame);
  measureFilmScenes();
  requestCinemaFrame();

  /* Data-driven menu, searchable in Arabic, sorted, with local favorites. */
  const storageKey = 'shaoor-menu-favorites-v1';
  let favorites = new Set();
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) || '[]');
    if (Array.isArray(stored)) favorites = new Set(stored.filter(id => byId.has(id)));
  } catch (_) { /* Storage is optional and never includes customer identity. */ }
  const state = { category: 'all', search: '', sort: 'original', visible: 12 };
  const categoryStrip = $('#categoryStrip');
  const menuGrid = $('#menuGrid');
  const more = $('#loadMore');
  const menuEmpty = $('#menuEmpty');

  function updateFavCounts() {
    const count = String(favorites.size);
    $('#favoriteCount').textContent = count;
    $('#menuFavCount').textContent = count;
    // Updated hearts on all visible cards and detail panels.
    $$('[data-toggle-favorite]').forEach(button => {
      const marked = favorites.has(button.dataset.toggleFavorite);
      button.classList.toggle('is-favorite', marked);
      button.setAttribute('aria-pressed', String(marked));
      button.setAttribute('aria-label', marked ? 'إزالة من المفضلة' : 'أضف إلى المفضلة');
      if (button.matches('.dish-detail__footer button')) button.textContent = marked ? '♥ إزالة من اختياراتي' : '♡ أضف لاختياراتي';
    });
  }
  function toggleFavorite(id) {
    if (!byId.has(id)) return;
    if (favorites.has(id)) {
      favorites.delete(id);
      toast('اتشال من اختياراتك');
    } else {
      favorites.add(id);
      toast('اتضاف لاختياراتك ♥');
    }
    try { localStorage.setItem(storageKey, JSON.stringify([...favorites])); } catch (_) { /* optional */ }
    updateFavCounts();
    if ($('#favoritesDialog')?.open) renderFavorites();
  }

  function selectedItems() {
    let result = items.filter(item =>
      (state.category === 'all' || item.categoryId === state.category) &&
      (!state.search || langNormalize(item.name + ' ' + item.categoryName).includes(langNormalize(state.search)))
    );
    if (state.sort === 'low') result = result.sort((a, b) => a.price - b.price);
    if (state.sort === 'high') result = result.sort((a, b) => b.price - a.price);
    if (state.sort === 'alpha') result = result.sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    return result;
  }
  function cardHTML(item) {
    const favorite = favorites.has(item.id);
    const photo = item.photo
      ? `<img src="${esc(item.photo)}" alt="${esc(item.name)}" loading="lazy" decoding="async">`
      : `<div class="dish-card__placeholder" aria-hidden="true">${icon('fork')}</div>`;
    return `<article class="dish-card" data-id="${esc(item.id)}">
      <div class="dish-card__photo">
        ${photo}
        <button class="dish-card__fav ${favorite ? 'is-favorite' : ''}" type="button" data-toggle-favorite="${esc(item.id)}" aria-label="${favorite ? 'إزالة من المفضلة' : 'أضف إلى المفضلة'}" aria-pressed="${favorite}">${icon('heart')}</button>
      </div>
      <div class="dish-card__body">
        <span class="dish-card__cat">${esc(item.categoryName)}</span>
        <h3 class="dish-card__name">${esc(item.name)}</h3>
        <div class="dish-card__meta"><span class="dish-card__price" dir="ltr">${money(item.price)} <small>د ع</small></span><button class="dish-card__detail" type="button" data-open-dish="${esc(item.id)}" aria-label="تفاصيل ${esc(item.name)}">${icon('arrow')}</button></div>
      </div>
    </article>`;
  }
  function renderCategories() {
    if (!categoryStrip) return;
    categoryStrip.innerHTML = [{ id: 'all', title: 'كل المنيو', items } , ...cats].map(cat =>
      `<button class="category-pill ${state.category === cat.id ? 'active' : ''}" type="button" data-category="${esc(cat.id)}" aria-pressed="${state.category === cat.id}">${esc(cat.title)} <small>${cat.items.length}</small></button>`
    ).join('');
  }
  const clearFilters = $('#clearMenuFilters');
  function renderMenu() {
    if (!menuGrid) return;
    const result = selectedItems();
    menuGrid.innerHTML = result.slice(0, state.visible).map(cardHTML).join('');
    $('#menuStatus').textContent = result.length ? `نعرض ${Math.min(state.visible, result.length)} من ${result.length} صنف` : 'ماكو نتائج مطابقة';
    if (clearFilters) clearFilters.hidden = state.category === 'all' && !state.search && state.sort === 'original';
    menuEmpty.hidden = result.length > 0;
    more.hidden = result.length <= state.visible;
    more.parentElement.hidden = result.length <= state.visible;
    updateFavCounts();
  }
  $('#totalProducts').textContent = String(items.length);
  renderCategories();
  renderMenu();
  categoryStrip?.addEventListener('click', event => {
    const button = event.target.closest('[data-category]');
    if (!button) return;
    state.category = button.dataset.category;
    state.visible = 12;
    renderCategories();
    renderMenu();
    if (button.dataset.category !== 'all') $(`[data-category="${button.dataset.category}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  });
  $('#menuSearch')?.addEventListener('input', event => {
    state.search = event.target.value.trim();
    state.visible = 12;
    renderMenu();
  });
  $('#menuSort')?.addEventListener('change', event => {
    state.sort = event.target.value;
    state.visible = 12;
    renderMenu();
  });
  more?.addEventListener('click', () => { state.visible += 16; renderMenu(); });
  clearFilters?.addEventListener('click', () => {
    state.category = 'all';
    state.search = '';
    state.sort = 'original';
    state.visible = 12;
    $('#menuSearch').value = '';
    $('#menuSort').value = 'original';
    renderCategories();
    renderMenu();
    $('#menuSearch').focus();
  });
  menuGrid?.addEventListener('click', e => {
    const heart = e.target.closest('[data-toggle-favorite]');
    if (heart) return toggleFavorite(heart.dataset.toggleFavorite);
    const detail = e.target.closest('[data-open-dish]');
    if (detail) openDish(detail.dataset.openDish);
  });

  /* Native dialog for menu dishes, preserving the original PDF page as reference. */
  const dishDialog = $('#dishDialog');
  function openDialog(dialog) {
    if (!dialog) return;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }
  function closeDialog(dialog) { if (dialog?.open) dialog.close?.(); }
  function openDish(id) {
    const item = byId.get(id);
    if (!item) return;
    const photo = item.photo ? `<img src="${esc(item.photo)}" alt="صورة ${esc(item.name)}" loading="eager">` : `<div class="dish-detail__empty">${icon('fork')}</div>`;
    const gallery = item.gallery?.length > 1 ? `<div class="dish-detail__gallery" aria-label="صور إضافية للصنف">${item.gallery.map((src, i) => `<button class="dish-detail__thumb ${i === 0 ? 'active' : ''}" type="button" data-gallery="${esc(src)}" aria-label="الصورة ${i + 1}"><img src="${esc(src)}" alt="" loading="lazy"></button>`).join('')}</div>` : '';
    $('#dishDialogContent').innerHTML = `<div class="dish-detail">
      <div class="dish-detail__image">${photo}</div>
      <div class="dish-detail__content">
        <span class="dish-detail__cat">${esc(item.categoryName)}</span>
        <h2>${esc(item.name)}</h2>
        <div class="dish-detail__price" dir="ltr">${money(item.price)} <small>د ع</small></div>
        <p class="dish-detail__source">الصنف والسعر من الصفحة ${item.source_page} في منيو المطعم الأصلي.</p>
        ${gallery}
        <div class="dish-detail__footer"><button type="button" class="${favorites.has(id) ? 'is-favorite' : ''}" data-toggle-favorite="${esc(id)}">${favorites.has(id) ? '♥ إزالة من اختياراتي' : '♡ أضف لاختياراتي'}</button></div>
      </div>
    </div>`;
    openDialog(dishDialog);
  }
  $$('.signature-card').forEach(button => button.addEventListener('click', () => openDish(button.dataset.dish)));
  dishDialog?.addEventListener('click', event => {
    const favoriteButton = event.target.closest('[data-toggle-favorite]');
    if (favoriteButton) return toggleFavorite(favoriteButton.dataset.toggleFavorite);
    const galleryBtn = event.target.closest('[data-gallery]');
    if (galleryBtn) {
      const img = $('.dish-detail__image img', dishDialog);
      if (img) img.src = galleryBtn.dataset.gallery;
      $$('.dish-detail__thumb', dishDialog).forEach(b => b.classList.toggle('active', b === galleryBtn));
    }
  });

  /* Mood matching recommendations link to real dishes, never invented entries. */
  const moodSets = {
    coffee: ['p14-01', 'p14-08', 'p14-10'],
    food: ['p06-02', 'p07-02', 'p09-02'],
    dessert: ['p13-02', 'p13-07', 'p13-09'],
    cool: ['p16-04', 'p17-04', 'p15-01']
  };
  const moodNames = { coffee: 'جرّب هالاختيارات وخلّ مزاجك رايق', food: 'شوية جوع؟ هذني يستاهلن', dessert: 'الحلو يخلي كلشي أحلى', cool: 'وقت الانتعاش من شعور' };
  function setMood(mood) {
    $$('.mood-button').forEach(button => {
      const isActive = button.dataset.mood === mood;
      button.classList.toggle('active', isActive);
      button.setAttribute('aria-pressed', String(isActive));
    });
    const chosen = (moodSets[mood] || []).map(id => byId.get(id)).filter(Boolean);
    $('#moodResult').innerHTML = `<div class="mood-result__top"><strong>${esc(moodNames[mood])}</strong><a href="#menu" data-mood-show-all="${esc(mood)}">استكشف المنيو</a></div><div class="mood-picks">${chosen.map(item => `<button type="button" class="mood-pick" data-open-dish="${esc(item.id)}">${item.photo ? `<img src="${esc(item.photo)}" alt="" loading="lazy">` : ''}<span>${esc(item.name)}<small>${money(item.price)} د ع</small></span></button>`).join('')}</div>`;
  }
  $$('.mood-button').forEach(button => button.addEventListener('click', () => setMood(button.dataset.mood)));
  $('#moodResult')?.addEventListener('click', event => {
    const pick = event.target.closest('[data-open-dish]');
    if (pick) openDish(pick.dataset.openDish);
    const link = event.target.closest('[data-mood-show-all]');
    if (link) {
      const mood = link.dataset.moodShowAll;
      const match = { coffee: 'c13', food: 'c05', dessert: 'c12', cool: 'c15' }[mood] || 'all';
      state.category = match;
      state.search = '';
      $('#menuSearch').value = '';
      state.visible = 12;
      renderCategories();
      renderMenu();
    }
  });
  setMood('coffee');

  /* Favorite list lives on this device, not a server; copying is explicit. */
  const favoritesDialog = $('#favoritesDialog');
  function renderFavorites() {
    const target = $('#favoriteItems');
    if (!target) return;
    if (favorites.size === 0) {
      target.innerHTML = `<p class="favorite-empty">ما اخترتش أصناف لسه. اضغط على القلب ♡ جنب أي صنف علشان تضيفه هنا.</p>`;
      $('#shareFavorites').disabled = true;
      return;
    }
    $('#shareFavorites').disabled = false;
    target.innerHTML = [...favorites].map(id => byId.get(id)).filter(Boolean).map(item => `<div class="fav-row">
      ${item.photo ? `<img src="${esc(item.photo)}" alt="" loading="lazy">` : '<div class="fav-row__placeholder">✳</div>'}
      <div class="fav-row__text"><strong>${esc(item.name)}</strong><small>${money(item.price)} د ع</small></div>
      <button type="button" data-remove-favorite="${esc(item.id)}" aria-label="حذف ${esc(item.name)} من المفضلة">${icon('close')}</button>
    </div>`).join('');
  }
  [$('#favoriteShortcut'), $('#menuFavorites')].forEach(button => button?.addEventListener('click', () => { renderFavorites(); openDialog(favoritesDialog); }));
  favoritesDialog?.addEventListener('click', event => {
    const button = event.target.closest('[data-remove-favorite]');
    if (button) toggleFavorite(button.dataset.removeFavorite);
  });
  async function copyText(text) {
    if (navigator.clipboard?.writeText) {
      try { await navigator.clipboard.writeText(text); return true; } catch (_) { /* fallback below */ }
    }
    // Selectable fallback for file:// or browsers without clipboard permissions.
    const hidden = document.createElement('textarea');
    hidden.value = text;
    hidden.style.cssText = 'position:fixed;left:-9999px;top:0';
    document.body.appendChild(hidden);
    hidden.focus(); hidden.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (_) { /* ignored */ }
    hidden.remove();
    return ok;
  }
  $('#shareFavorites')?.addEventListener('click', async () => {
    const chosen = [...favorites].map(id => byId.get(id)).filter(Boolean);
    const text = ['اختياراتي من منيو شعور', ...chosen.map(item => `${item.name}  ${money(item.price)} د ع`), '', 'يرجى تأكيد الأسعار والتوافر مع المطعم'].join('\n');
    toast(await copyText(text) ? 'اتنسخت قائمة اختياراتك ♥' : 'تعذّر النسخ تلقائيًا؛ جرّب متصفح تاني');
  });

  /* Reservation form: never claims availability, never stores personal data. */
  const dateInput = $('#bookingDate');
  const bookingForm = $('#bookingForm');
  const pad = n => String(n).padStart(2, '0');
  const toISODate = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  // Refresh the minimum date each time the user opens or submits the form.
  function refreshMinDate() {
    if (dateInput) dateInput.min = toISODate(new Date());
  }
  refreshMinDate();
  dateInput?.addEventListener('focus', refreshMinDate);
  let bookingText = '';
  bookingForm?.addEventListener('submit', event => {
    event.preventDefault();
    const name = bookingForm.elements.namedItem('name').value.trim();
    const phone = asciiDigits(bookingForm.elements.namedItem('phone').value.trim());
    const date = bookingForm.elements.namedItem('date').value;
    const time = bookingForm.elements.namedItem('time').value;
    const guests = bookingForm.elements.namedItem('guests').value;
    const seating = bookingForm.elements.namedItem('seating').value;
    const notes = bookingForm.elements.namedItem('notes').value.trim();
    const error = $('#bookingError');
    refreshMinDate();
    error.hidden = true;
    const phoneClean = phone.replace(/[\s\-()]/g, '');
    const digits = phoneClean.replace(/\D/g, '');
    let reason = '';
    if (name.length < 2) reason = 'من فضلك اكتب اسمك بشكل صحيح.';
    else if (!/^\+?[0-9]{8,15}$/.test(phoneClean) || digits.length < 8) reason = 'اكتب رقم هاتف صحيح علشان المطعم يقدر يتواصل وياك.';
    else if (!date || date < dateInput.min) reason = 'اختار تاريخ صحيح اليوم أو بعده.';
    else if (!time) reason = 'اختار الوقت المقترح للحجز.';
    else if (date === toISODate(new Date())) {
      const today = new Date();
      const [hours, minutes] = time.split(':').map(Number);
      if (hours * 60 + minutes <= today.getHours() * 60 + today.getMinutes()) {
        reason = 'الوقت المختار فات. اختار وقت لاحق اليوم أو يوم ثاني.';
      }
    }
    if (!reason && !guests) reason = 'اختار عدد الأشخاص.';
    if (reason) {
      error.textContent = reason;
      error.hidden = false;
      toast('راجع بيانات الحجز المطلوبة');
      return;
    }
    const [year, month, day] = date.split('-');
    bookingText = [
      'مرحبًا مطعم وكافيه شعور 🌹',
      'أرغب في الاستفسار عن توفر طاولة وهذه تفاصيل طلب الحجز',
      `الاسم   ${name}`,
      `الهاتف   ${phone}`,
      `التاريخ   ${day} ${month} ${year}`,
      `الوقت المقترح   ${time}`,
      `عدد الأشخاص   ${guests}`,
      `نوع القعدة   ${seating}`,
      ...(notes ? [`ملاحظات   ${notes}`] : []),
      '',
      'الرجاء تأكيد التوفر والموعد شكرًا'
    ].join('\n');
    $('#bookingSummary').textContent = bookingText;
    $('#shareBooking').href = `https://api.whatsapp.com/send?text=${encodeURIComponent(bookingText)}`;
    openDialog($('#bookingDialog'));
  });
  $('#copyBooking')?.addEventListener('click', async () => {
    if (!bookingText) return;
    toast(await copyText(bookingText) ? 'اتنسخت تفاصيل طلبك — ابعتها للمطعم' : 'تعذّر النسخ تلقائيًا؛ تقدر تحدد نص الطلب وتنسخه');
  });

  /* Dialog close buttons, escape key (native), and backdrop click. */
  $$('dialog').forEach(dialog => {
    dialog.addEventListener('click', event => {
      if (event.target === dialog || event.target.closest('[data-close-dialog]')) closeDialog(dialog);
    });
  });

  /* Editorial typography rule: visual copy has no periods, commas, colons or decorative bullets.
     User-entered form values, source attributes, URLs, and embedded menu records remain untouched. */
  function cleanDisplayCopy(value) {
    return value.replace(/(?<=\d),(?=\d)/g, '\u202f')
      .replace(/[.,،؛;:!?؟…*•·\/\\|—–~]/g, '')
      .replace(/ {2,}/g, ' ');
  }
  function scrubEditorialNode(root) {
    if (!root || root.nodeType === Node.COMMENT_NODE) return;
    const excluded = 'script,style,svg,pre,textarea,[contenteditable], [data-preserve-punctuation]';
    function sanitizeText(textNode) {
      const parent = textNode.parentElement;
      if (!parent || parent.closest(excluded)) return;
      const cleaned = cleanDisplayCopy(textNode.nodeValue);
      if (cleaned !== textNode.nodeValue) textNode.nodeValue = cleaned;
    }
    if (root.nodeType === Node.TEXT_NODE) return sanitizeText(root);
    if (root.nodeType !== Node.ELEMENT_NODE || root.matches(excluded)) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let current;
    while ((current = walker.nextNode())) sanitizeText(current);
  }
  scrubEditorialNode(document.body);
  const editorialObserver = new MutationObserver(changes => {
    changes.forEach(change => {
      if (change.type === 'characterData') scrubEditorialNode(change.target);
      else change.addedNodes.forEach(scrubEditorialNode);
    });
  });
  editorialObserver.observe(document.body, { childList: true, subtree: true, characterData: true });

  if (!items.length) toast('المنيو مش متاح حاليًا، جرّب تحميل الصفحة مرة ثانية.');
})();
