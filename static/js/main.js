
// ═══════════════════════════════════════════════════════════════
// BIWEX STORE - SCRIPT PRINCIPAL
// Slider, Menu Mobile, Favoris, Panier AJAX et Notifications
// Version améliorée
// ═══════════════════════════════════════════════════════════════


// ── SLIDER HERO ──────────────────────────────────────────────

let currentSlide = 0;
let autoSlide = null;

function getTotalSlides() {
    const track = document.getElementById('sliderTrack');

    if (!track) return 0;

    const dots = document.querySelectorAll('.dot');

    return dots.length || track.children.length || 0;
}

function updateSlider() {
    const track = document.getElementById('sliderTrack');

    if (!track) return;

    const totalSlides = getTotalSlides();

    if (totalSlides === 0) return;

    currentSlide = Math.max(0, Math.min(currentSlide, totalSlides - 1));

    track.style.transform = `translateX(-${currentSlide * 100}%)`;

    document.querySelectorAll('.dot').forEach((dot, index) => {
        const active = index === currentSlide;

        dot.classList.toggle('active', active);
        dot.setAttribute('aria-current', active ? 'true' : 'false');
    });
}

function changeSlide(direction) {
    const totalSlides = getTotalSlides();

    if (totalSlides === 0) return;

    currentSlide = (currentSlide + direction + totalSlides) % totalSlides;

    updateSlider();
}

function goSlide(number) {
    const totalSlides = getTotalSlides();

    if (number < 0 || number >= totalSlides) return;

    currentSlide = number;

    updateSlider();
}

function startAutoSlide() {
    const slider = document.querySelector('.mytek-hero-slider');

    if (!slider || getTotalSlides() <= 1) return;

    clearInterval(autoSlide);

    autoSlide = setInterval(() => {
        changeSlide(1);
    }, 5500);
}

function stopAutoSlide() {
    clearInterval(autoSlide);
    autoSlide = null;
}


// ── MENU MOBILE DRAWER ───────────────────────────────────────

function toggleMobileNav() {
    const drawer = document.getElementById('mobileDrawer');
    const overlay = document.getElementById('drawerOverlay');

    if (!drawer || !overlay) return;

    const isOpen = drawer.classList.toggle('open');

    overlay.classList.toggle('open', isOpen);

    document.body.style.overflow = isOpen ? 'hidden' : '';

    drawer.setAttribute('aria-hidden', String(!isOpen));
}


// ── NOTIFICATIONS TOAST ──────────────────────────────────────

let toastTimeout = null;

function showToast(message, type = 'success') {

    let toast = document.getElementById('biwexToast');

    if (!toast) {

        toast = document.createElement('div');

        toast.id = 'biwexToast';

        toast.style.cssText = `
            position: fixed;
            bottom: 24px;
            left: 50%;
            transform: translateX(-50%) translateY(100px);
            background: #1d252c;
            color: white;
            padding: 14px 24px;
            border-radius: 8px;
            font-size: 14px;
            font-weight: 600;
            box-shadow: 0 10px 30px rgba(0,0,0,0.25);
            z-index: 10000;
            display: flex;
            align-items: center;
            gap: 10px;
            transition: transform 0.35s ease, opacity 0.35s ease;
            opacity: 0;
            border-left: 4px solid #22c55e;
        `;

        toast.setAttribute('role', 'status');
        toast.setAttribute('aria-live', 'polite');

        document.body.appendChild(toast);
    }

    clearTimeout(toastTimeout);

    const colors = {
        success: '#22c55e',
        info: '#0284c7',
        error: '#e01e22'
    };

    const icons = {
        success: 'bi-check-circle-fill',
        info: 'bi-info-circle-fill',
        error: 'bi-exclamation-circle-fill'
    };

    toast.style.borderLeftColor = colors[type] || colors.success;

    toast.replaceChildren();

    const icon = document.createElement('i');
    icon.className = `bi ${icons[type] || icons.success}`;

    const text = document.createElement('span');
    text.textContent = message;

    toast.append(icon, text);

    requestAnimationFrame(() => {
        toast.style.transform = 'translateX(-50%) translateY(0)';
        toast.style.opacity = '1';
    });

    toastTimeout = setTimeout(() => {

        toast.style.transform = 'translateX(-50%) translateY(100px)';
        toast.style.opacity = '0';

    }, 3000);
}


// ── FAVORIS / WISHLIST AJAX ───────────────────────────────────

async function toggleWishlist(productId, event) {

    if (event) {
        event.preventDefault();
    }

    const btn = event ? event.currentTarget : null;

    if (!btn) return;

    if (btn.disabled) return;

    btn.disabled = true;

    try {

        const response = await fetch(`/wishlist/toggle/${productId}`, {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
                'X-Requested-With': 'XMLHttpRequest',
                'Accept': 'application/json'
            }
        });

        if (response.status === 401) {
            window.location.href = '/login';
            return;
        }

        if (!response.ok) {
            throw new Error('Erreur lors de la modification des favoris.');
        }

        const data = await response.json();

        if (data.status === 'added') {

            btn.classList.add('active');

            showToast('Produit ajouté à vos favoris ❤️', 'success');

        } else if (data.status === 'removed') {

            btn.classList.remove('active');

            showToast('Produit retiré de vos favoris', 'info');

        } else {

            showToast(data.message || 'Une erreur est survenue.', 'error');
        }

    } catch (error) {

        console.error('Wishlist Error:', error);

        showToast('Impossible de modifier vos favoris.', 'error');

    } finally {

        btn.disabled = false;
    }
}


// ── COMPTE À REBOURS VENTES FLASH ─────────────────────────────

let countdownInterval = null;

function initFlashCountdown() {

    const daysEl = document.getElementById('days');
    const hoursEl = document.getElementById('hours');
    const minsEl = document.getElementById('mins');
    const secsEl = document.getElementById('secs');

    if (!daysEl || !hoursEl || !minsEl || !secsEl) return;

    const duration =
        (2 * 24 * 60 * 60 * 1000) +
        (14 * 60 * 60 * 1000) +
        (35 * 60 * 1000);

    let targetDate;

    try {

        targetDate = Number(localStorage.getItem('biwex_flash_end'));

        if (!targetDate || !Number.isFinite(targetDate) || targetDate <= Date.now()) {

            targetDate = Date.now() + duration;

            localStorage.setItem('biwex_flash_end', targetDate);
        }

    } catch (error) {

        targetDate = Date.now() + duration;
    }

    function updateTimer() {

        const distance = Math.max(0, targetDate - Date.now());

        const days = Math.floor(distance / (1000 * 60 * 60 * 24));

        const hours = Math.floor(
            (distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)
        );

        const minutes = Math.floor(
            (distance % (1000 * 60 * 60)) / (1000 * 60)
        );

        const seconds = Math.floor(
            (distance % (1000 * 60)) / 1000
        );

        daysEl.textContent = String(days).padStart(2, '0');
        hoursEl.textContent = String(hours).padStart(2, '0');
        minsEl.textContent = String(minutes).padStart(2, '0');
        secsEl.textContent = String(seconds).padStart(2, '0');

        if (distance <= 0) {

            clearInterval(countdownInterval);
            countdownInterval = null;
        }
    }

    clearInterval(countdownInterval);

    updateTimer();

    if (targetDate > Date.now()) {
        countdownInterval = setInterval(updateTimer, 1000);
    }
}


// ── RETOUR EN HAUT ───────────────────────────────────────────

function initBackToTop() {

    const backBtn = document.getElementById('backToTop');

    if (!backBtn) return;

    window.addEventListener('scroll', () => {

        backBtn.classList.toggle('show', window.scrollY > 300);

    }, { passive: true });

    backBtn.addEventListener('click', () => {

        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });

    });
}


// ── ALERTES FLASH ────────────────────────────────────────────

function initAlerts() {

    document.querySelectorAll('.alert').forEach(alert => {

        setTimeout(() => {

            alert.style.transition = 'all 0.5s ease';
            alert.style.opacity = '0';
            alert.style.transform = 'translateY(-10px)';

            setTimeout(() => {
                alert.remove();
            }, 500);

        }, 4500);

    });
}


// ── PANIER AJAX ───────────────────────────────────────────────

function initCartAjax() {

    document.querySelectorAll('.add-to-cart-form').forEach(form => {

        form.addEventListener('submit', async function (event) {

            event.preventDefault();

            if (form.dataset.submitting === 'true') return;

            form.dataset.submitting = 'true';

            const url = form.action;
            const formData = new FormData(form);

            const submitButton = form.querySelector('[type="submit"]');

            if (submitButton) {
                submitButton.disabled = true;
            }

            try {

                const response = await fetch(url, {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: {
                        'X-Requested-With': 'XMLHttpRequest',
                        'Accept': 'application/json'
                    },
                    body: formData
                });

                if (!response.ok) {
                    throw new Error(`Erreur HTTP ${response.status}`);
                }

                const data = await response.json();

                if (data.status === 'ok') {

                    const badge = document.getElementById('cartBadge');

                    if (badge) {

                        badge.textContent = data.count;

                        badge.classList.add('pulse');

                        setTimeout(() => {
                            badge.classList.remove('pulse');
                        }, 600);
                    }

                    showToast(
                        'Produit ajouté au panier avec succès ! 🛒',
                        'success'
                    );

                } else if (data.status === 'error') {

                    showToast(
                        data.message || 'Stock insuffisant.',
                        'error'
                    );

                } else {

                    showToast(
                        'Une erreur est survenue.',
                        'error'
                    );
                }

            } catch (error) {

                console.error('Cart AJAX Error:', error);

                // Retour au fonctionnement classique du formulaire
                HTMLFormElement.prototype.submit.call(form);

            } finally {

                form.dataset.submitting = 'false';

                if (submitButton) {
                    submitButton.disabled = false;
                }
            }

        });

    });
}


// ── INITIALISATION GÉNÉRALE ───────────────────────────────────

document.addEventListener('DOMContentLoaded', function () {

    // Slider
    updateSlider();
    startAutoSlide();

    const slider = document.querySelector('.mytek-hero-slider');

    if (slider) {

        slider.addEventListener('mouseenter', stopAutoSlide);

        slider.addEventListener('mouseleave', startAutoSlide);

        slider.addEventListener('focusin', stopAutoSlide);

        slider.addEventListener('focusout', startAutoSlide);
    }

    // Pause du slider lorsque l'onglet est masqué
    document.addEventListener('visibilitychange', () => {

        if (document.hidden) {
            stopAutoSlide();
        } else {
            startAutoSlide();
        }

    });

    // Compte à rebours
    initFlashCountdown();

    // Retour en haut
    initBackToTop();

    // Alertes
    initAlerts();

    // Panier
    initCartAjax();

    console.log('BIWEX STORE : JavaScript initialisé avec succès.');

});
