/* ===== AI Translator JavaScript ===== */
/* Copyright Samer Elsayed */

(function () {
    'use strict';
    var $ = jQuery;

    var state = {
        favorites: JSON.parse(localStorage.getItem('translator_favorites') || '[]'),
        history: JSON.parse(localStorage.getItem('translator_history') || '[]'),
        lastTranslation: null,
        isTranslating: false
    };

    var langNames = {
        auto: 'Auto Detect', en: 'English', ar: 'Arabic', fr: 'French',
        de: 'German', es: 'Spanish', it: 'Italian', pt: 'Portuguese',
        ru: 'Russian', zh: 'Chinese', ja: 'Japanese', ko: 'Korean',
        tr: 'Turkish', nl: 'Dutch', pl: 'Polish', sv: 'Swedish',
        da: 'Danish', fi: 'Finnish', no: 'Norwegian', uk: 'Ukrainian',
        cs: 'Czech', ro: 'Romanian', el: 'Greek', he: 'Hebrew',
        hi: 'Hindi', th: 'Thai', vi: 'Vietnamese', id: 'Indonesian',
        ms: 'Malay', bn: 'Bengali', sw: 'Swahili'
    };

    var dummyTranslations = {
        'en-ar': { 'hello': 'مرحبا', 'good morning': 'صباح الخير', 'thank you': 'شكرا', 'how are you': 'كيف حالك', 'goodbye': 'مع السلامة' },
        'ar-en': { 'مرحبا': 'hello', 'صباح الخير': 'good morning', 'شكرا': 'thank you', 'كيف حالك': 'how are you', 'السلام عليكم': 'peace be upon you' },
        'en-fr': { 'hello': 'bonjour', 'good morning': 'bonjour', 'thank you': 'merci', 'goodbye': 'au revoir' },
        'en-es': { 'hello': 'hola', 'good morning': 'buenos días', 'thank you': 'gracias', 'goodbye': 'adiós' },
        'en-de': { 'hello': 'hallo', 'good morning': 'guten Morgen', 'thank you': 'danke', 'goodbye': 'auf Wiedersehen' }
    };

    function init() {
        initParticles();
        animateStats();
        setupScroll();
        renderFavorites();
        renderHistory();
    }

    window.translateText = function () {
        var text = $('#sourceText').val().trim();
        if (!text) {
            showToast('Please enter text to translate', '');
            return;
        }
        if (state.isTranslating) return;

        state.isTranslating = true;
        $('#translateBtn').html('<i class="fas fa-spinner fa-spin"></i> Translating...');
        $('#targetText').html('<p class="tp-placeholder"><i class="fas fa-spinner fa-spin"></i> Translating...</p>');

        var sourceLang = $('#sourceLang').val();
        var targetLang = $('#targetLang').val();

        fetchTranslation(text, sourceLang, targetLang).then(function (result) {
            state.isTranslating = false;
            $('#translateBtn').html('<i class="fas fa-language"></i> Translate');

            $('#targetText').html('<p>' + escapeHtml(result.translated) + '</p>');
            if (result.detected) {
                $('#detectedLang').text('Detected: ' + langNames[result.detected]);
            }

            state.lastTranslation = {
                source: text,
                translated: result.translated,
                sourceLang: sourceLang,
                targetLang: targetLang,
                timestamp: Date.now()
            };

            addToHistory(state.lastTranslation);
            showAlternatives(text, sourceLang, targetLang);
            updateFavButton();
        }).catch(function (err) {
            state.isTranslating = false;
            $('#translateBtn').html('<i class="fas fa-language"></i> Translate');
            $('#targetText').html('<p class="tp-placeholder">Translation failed. Please try again.</p>');
        });
    };

    function fetchTranslation(text, sourceLang, targetLang) {
        return new Promise(function (resolve, reject) {
            var pair = sourceLang + '-' + targetLang;
            var reversePair = targetLang + '-' + sourceLang;

            if (dummyTranslations[pair] && dummyTranslations[pair][text.toLowerCase()]) {
                setTimeout(function () {
                    resolve({ translated: dummyTranslations[pair][text.toLowerCase()], detected: sourceLang !== 'auto' ? sourceLang : 'en' });
                }, 500);
                return;
            }

            var apiLang = sourceLang === 'auto' ? 'auto' : sourceLang;
            var url = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text) + '&langpair=' + apiLang + '|' + targetLang;

            $.ajax({
                url: url,
                method: 'GET',
                timeout: 8000,
                success: function (data) {
                    if (data.responseStatus === 200 && data.responseData) {
                        var translated = data.responseData.translatedText;
                        var detected = data.responseData.detectedLanguage || sourceLang;
                        resolve({ translated: translated, detected: detected });
                    } else {
                        reject(new Error('Translation failed'));
                    }
                },
                error: function () {
                    var fallback = simulateTranslation(text, sourceLang, targetLang);
                    resolve({ translated: fallback, detected: sourceLang });
                }
            });
        });
    }

    function simulateTranslation(text, sourceLang, targetLang) {
        var words = text.split(' ');
        var translated = words.map(function (word) {
            if (word.length < 3) return word;
            return '[' + langNames[targetLang] + ':' + word + ']';
        });
        return translated.join(' ');
    }

    function showAlternatives(text, sourceLang, targetLang) {
        var alts = [];
        if (sourceLang === 'en' || targetLang === 'en') {
            alts.push(text.charAt(0).toUpperCase() + text.slice(1));
            alts.push(text.split(' ').reverse().join(' '));
        }
        alts.push(text.toUpperCase());
        alts.push(text.toLowerCase());

        if (alts.length > 0) {
            var list = $('#altList');
            list.empty();
            alts.forEach(function (alt) {
                if (alt !== text) {
                    list.append('<span class="alt-item">' + escapeHtml(alt) + '</span>');
                }
            });
            $('#alternatives').show();
        }
    }

    window.handleInput = function () {
        var len = $('#sourceText').val().length;
        $('#sourceCount').text(len + ' character' + (len !== 1 ? 's' : ''));
    };

    window.swapLanguages = function () {
        var source = $('#sourceLang').val();
        var target = $('#targetLang').val();
        if (source === 'auto') {
            showToast('Cannot swap when source is Auto Detect', '');
            return;
        }
        $('#sourceLang').val(target);
        $('#targetLang').val(source);

        var sourceText = $('#sourceText').val();
        var targetText = $('#targetText').text().trim();
        if (targetText && targetText !== 'Translation will appear here...') {
            $('#sourceText').val(targetText);
            handleInput();
        }
    };

    window.pasteText = function () {
        navigator.clipboard.readText().then(function (text) {
            $('#sourceText').val(text);
            handleInput();
            showToast('Text pasted!', 'success');
        }).catch(function () {
            showToast('Could not paste. Try Ctrl+V', '');
        });
    };

    window.clearSource = function () {
        $('#sourceText').val('');
        handleInput();
        $('#targetText').html('<p class="tp-placeholder">Translation will appear here...</p>');
        $('#alternatives').hide();
        $('#detectedLang').text('');
    };

    window.copyTranslation = function () {
        var text = $('#targetText').text().trim();
        if (!text || text === 'Translation will appear here...') {
            showToast('No translation to copy', '');
            return;
        }
        navigator.clipboard.writeText(text).then(function () {
            showToast('Translation copied!', 'success');
        });
    };

    window.speakTranslation = function () {
        var text = $('#targetText').text().trim();
        if (!text || text === 'Translation will appear here...') {
            showToast('No translation to speak', '');
            return;
        }
        var lang = $('#targetLang').val();
        var utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = lang;
        utterance.rate = 0.9;
        speechSynthesis.speak(utterance);
        showToast('Speaking...', 'success');
    };

    window.startVoiceInput = function () {
        var SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            showToast('Voice input not supported. Try Chrome.', '');
            return;
        }
        var recognition = new SpeechRecognition();
        recognition.lang = $('#sourceLang').val() === 'auto' ? 'en-US' : $('#sourceLang').val();
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;

        showToast('Listening... Speak now', 'success');

        recognition.onresult = function (event) {
            var transcript = event.results[0][0].transcript;
            $('#sourceText').val(transcript);
            handleInput();
            translateText();
        };

        recognition.onerror = function () {
            showToast('Voice input error', '');
        };

        recognition.start();
    };

    window.toggleFavorite = function () {
        if (!state.lastTranslation) {
            showToast('Translate something first', '');
            return;
        }
        var exists = state.favorites.findIndex(function (f) {
            return f.source === state.lastTranslation.source && f.targetLang === state.lastTranslation.targetLang;
        });
        if (exists > -1) {
            state.favorites.splice(exists, 1);
            showToast('Removed from favorites');
        } else {
            state.favorites.unshift(state.lastTranslation);
            showToast('Added to favorites!', 'success');
        }
        localStorage.setItem('translator_favorites', JSON.stringify(state.favorites));
        renderFavorites();
        updateFavButton();
    };

    function updateFavButton() {
        if (!state.lastTranslation) return;
        var exists = state.favorites.some(function (f) {
            return f.source === state.lastTranslation.source && f.targetLang === state.lastTranslation.targetLang;
        });
        var btn = $('#favBtn');
        if (exists) {
            btn.addClass('active').html('<i class="fas fa-bookmark"></i>');
        } else {
            btn.removeClass('active').html('<i class="far fa-bookmark"></i>');
        }
    }

    window.loadFavorite = function (index) {
        var fav = state.favorites[index];
        if (!fav) return;
        $('#sourceText').val(fav.source);
        $('#sourceLang').val(fav.sourceLang);
        $('#targetLang').val(fav.targetLang);
        handleInput();
        translateText();
        scrollToSection('translator');
    };

    window.removeFavorite = function (index, e) {
        e.stopPropagation();
        state.favorites.splice(index, 1);
        localStorage.setItem('translator_favorites', JSON.stringify(state.favorites));
        renderFavorites();
        updateFavButton();
        showToast('Removed from favorites');
    };

    function renderFavorites() {
        var list = $('#favoritesList');
        list.empty();
        if (state.favorites.length === 0) {
            $('#noFavorites').show();
            return;
        }
        $('#noFavorites').hide();
        state.favorites.forEach(function (fav, i) {
            var card = $(
                '<div class="fav-card" onclick="loadFavorite(' + i + ')">' +
                    '<div class="fc-icon-sm fav"><i class="fas fa-bookmark"></i></div>' +
                    '<div class="fc-info">' +
                        '<div class="fc-source">' + escapeHtml(fav.source) + '</div>' +
                        '<div class="fc-target">' + escapeHtml(fav.translated) + '</div>' +
                        '<div class="fc-meta">' + langNames[fav.sourceLang] + ' → ' + langNames[fav.targetLang] + '</div>' +
                    '</div>' +
                    '<button class="tp-btn" onclick="event.stopPropagation(); removeFavorite(' + i + ', event)"><i class="fas fa-trash"></i></button>' +
                '</div>'
            );
            list.append(card);
        });
    }

    function addToHistory(item) {
        state.history.unshift(item);
        if (state.history.length > 100) state.history = state.history.slice(0, 100);
        localStorage.setItem('translator_history', JSON.stringify(state.history));
        renderHistory();
    }

    window.loadHistoryItem = function (index) {
        var item = state.history[index];
        if (!item) return;
        $('#sourceText').val(item.source);
        $('#sourceLang').val(item.sourceLang);
        $('#targetLang').val(item.targetLang);
        handleInput();
        translateText();
        scrollToSection('translator');
    };

    window.removeHistoryItem = function (index, e) {
        e.stopPropagation();
        state.history.splice(index, 1);
        localStorage.setItem('translator_history', JSON.stringify(state.history));
        renderHistory();
        showToast('Removed from history');
    };

    window.clearHistory = function () {
        state.history = [];
        localStorage.removeItem('translator_history');
        renderHistory();
        showToast('History cleared');
    };

    window.filterHistory = function () {
        renderHistory();
    };

    function renderHistory() {
        var list = $('#historyList');
        list.empty();
        var search = ($('#historySearch').val() || '').toLowerCase();
        var filtered = state.history.filter(function (h) {
            return !search || h.source.toLowerCase().includes(search) || h.translated.toLowerCase().includes(search);
        });
        if (filtered.length === 0) {
            $('#noHistory').show();
            return;
        }
        $('#noHistory').hide();
        filtered.forEach(function (item, i) {
            var realIndex = state.history.indexOf(item);
            var card = $(
                '<div class="hist-card" onclick="loadHistoryItem(' + realIndex + ')">' +
                    '<div class="fc-icon-sm hist"><i class="fas fa-clock-rotate-left"></i></div>' +
                    '<div class="fc-info">' +
                        '<div class="fc-source">' + escapeHtml(item.source) + '</div>' +
                        '<div class="fc-target">' + escapeHtml(item.translated) + '</div>' +
                        '<div class="fc-meta">' + langNames[item.sourceLang] + ' → ' + langNames[item.targetLang] + ' • ' + new Date(item.timestamp).toLocaleString() + '</div>' +
                    '</div>' +
                    '<button class="tp-btn" onclick="event.stopPropagation(); removeHistoryItem(' + realIndex + ', event)"><i class="fas fa-trash"></i></button>' +
                '</div>'
            );
            list.append(card);
        });
    }

    function escapeHtml(str) {
        var div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    function showToast(msg, type) {
        var toast = $('<div class="toast' + (type ? ' ' + type : '') + '"><i class="fas fa-' + (type === 'success' ? 'check-circle' : 'info-circle') + '"></i> ' + msg + '</div>');
        $('#toastContainer').append(toast);
        setTimeout(function () { toast.fadeOut(300, function () { toast.remove(); }); }, 3000);
    }

    window.scrollToSection = function (id) {
        var el = document.getElementById(id);
        if (el) $('html, body').animate({ scrollTop: $(el).offset().top - 80 }, 500);
    };

    function initParticles() {
        var container = document.getElementById('particles');
        if (!container) return;
        for (var i = 0; i < 30; i++) {
            var p = document.createElement('div');
            var size = Math.random() * 4 + 2;
            p.style.cssText = 'position:absolute;width:' + size + 'px;height:' + size + 'px;background:rgba(14,165,233,' + (Math.random() * 0.3 + 0.1) + ');border-radius:50%;left:' + Math.random() * 100 + '%;top:' + Math.random() * 100 + '%;animation:floatParticle ' + (Math.random() * 6 + 4) + 's ease-in-out infinite ' + Math.random() * 4 + 's;';
            container.appendChild(p);
        }
    }

    function animateStats() {
        var observer = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    entry.target.querySelectorAll('.stat-number').forEach(function (counter) {
                        var target = parseInt(counter.dataset.count);
                        var start = performance.now();
                        function update(now) {
                            var progress = Math.min((now - start) / 2000, 1);
                            var eased = 1 - Math.pow(1 - progress, 3);
                            counter.textContent = Math.floor(target * eased).toLocaleString();
                            if (progress < 1) requestAnimationFrame(update);
                        }
                        requestAnimationFrame(update);
                    });
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.5 });
        var el = document.querySelector('.hero-stats');
        if (el) observer.observe(el);
    }

    function setupScroll() {
        $(window).on('scroll', function () {
            $('#backToTop').toggleClass('visible', $(this).scrollTop() > 300);
            $('.navbar').toggleClass('scrolled', $(this).scrollTop() > 50);
        });
        $('#backToTop').on('click', function () { $('html, body').animate({ scrollTop: 0 }, 300); });
        $('.nav-link').on('click', function (e) {
            var href = $(this).attr('href');
            if (href && href.startsWith('#')) {
                e.preventDefault();
                scrollToSection(href.substring(1));
                $('.navbar-collapse').collapse('hide');
            }
        });
        $('#sourceText').on('keydown', function (e) {
            if (e.key === 'Enter' && e.ctrlKey) {
                e.preventDefault();
                translateText();
            }
        });
    }

    $(document).ready(init);
})();
