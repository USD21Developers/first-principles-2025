(function () {
  var SERIES = {
    'first-principles': {
      homeHref: '../toc/',
      homeLabel: 'Home',
      studies: [
        { slug: 'seeking-god',         title: 'Seeking God' },
        { slug: 'word',                title: 'The Word of God' },
        { slug: 'discipleship',        title: 'Discipleship' },
        { slug: 'kingdom',             title: 'The Coming of the Kingdom' },
        { slug: 'sin-repentance',      title: 'Sin \u0026 Repentance' },
        { slug: 'light-darkness',      title: 'Light \u0026 Darkness' },
        { slug: 'cross',               title: 'The Cross' },
        { slug: 'church',              title: 'The Church' },
        { slug: 'holy-spirit-baptism', title: 'Baptism with the Holy Spirit' },
        { slug: 'holy-spirit-gifts',   title: 'Miraculous Gifts of the Holy Spirit' },
        { slug: 'nt-conversion',       title: 'NT Conversion' },
        { slug: 'after-baptism',       title: 'After Baptism' },
        { slug: 'christ-is-your-life', title: 'Christ Is Your Life' },
        { slug: 'best-friends',        title: 'Best Friends' },
        { slug: 'the-mission',         title: 'The Mission' },
        { slug: 'persecution',         title: 'Persecution' },
        { slug: 'light-darkness-legacy', title: 'Light And Darkness (Legacy)' },
      ],
    },
    'faithful-for-life': {
      homeHref: '../',
      homeLabel: 'Faithful For Life Table of Contents',
      /* Independent 18-study sequence; Foreword and Appendices are intentionally excluded. */
      studies: [
        { slug: 'faithful-for-life', title: 'Faithful For Life', implemented: true },
        { slug: 'the-lord-is-my-shepherd', title: 'The Lord Is My Shepherd', implemented: false },
        { slug: 'king-of-kings-and-lord-of-lords', title: 'King Of Kings And Lord Of Lords', implemented: false },
        { slug: 'live-by-the-spirit', title: 'Live By The Spirit', implemented: false },
        { slug: 'i-love-your-commands', title: 'I Love Your Commands', implemented: false },
        { slug: 'pray-continually', title: 'Pray Continually', implemented: false },
        { slug: 'love-in-action', title: 'Love In Action', implemented: false },
        { slug: 'christ-in-you', title: 'Christ In You (Discipling Relationships)', implemented: false },
        { slug: 'gods-holy-people', title: 'God\u2019s Holy People', implemented: false },
        { slug: 'gods-grace-in-the-life-of-every-christian', title: 'God\u2019s Grace in the Life of Every Christian', implemented: false },
        { slug: 'worship-the-king', title: 'Worship The King', implemented: false },
        { slug: 'give-yourselves-fully', title: 'Give Yourselves Fully', implemented: false },
        { slug: 'shepherding-gods-people', title: 'Shepherding God\u2019s People', implemented: false },
        { slug: 'personal-finances-and-godly-responsibility-with-money', title: 'Personal Finances and Godly Responsibility with Money', implemented: false },
        { slug: 'two-are-better-than-one', title: 'Two Are Better Than One', implemented: false },
        { slug: 'spiritual-parenting', title: 'Spiritual Parenting', implemented: false },
        { slug: 'complete-unity', title: 'Complete Unity', implemented: false },
        { slug: 'hope-in-the-midst-of-grief', title: 'Hope in the Midst of Grief', implemented: false },
      ],
    },
  };

  var HOME_SVG = '<svg xmlns="http://www.w3.org/2000/svg" fill="currentColor" viewBox="0 0 16 16"><path d="M8.707 1.5a1 1 0 0 0-1.414 0L.646 8.146a.5.5 0 0 0 .708.708L2 8.207V13.5A1.5 1.5 0 0 0 3.5 15h9a1.5 1.5 0 0 0 1.5-1.5V8.207l.646.647a.5.5 0 0 0 .708-.708L13 5.793V2.5a.5.5 0 0 0-.5-.5h-1a.5.5 0 0 0-.5.5v1.293zM13 7.207V13.5a.5.5 0 0 1-.5.5h-9a.5.5 0 0 1-.5-.5V7.207l5-5z"/></svg>';

  var normalizedPath = location.pathname.replace(/\/index\.html$/, '').replace(/\/+$/, '');
  var fflMatch = normalizedPath.match(/\/fp\/[^/]+\/faithful-for-life\/([^/]+)$/);
  var activeSeries = fflMatch ? SERIES['faithful-for-life'] : SERIES['first-principles'];
  var slug = fflMatch ? fflMatch[1] : normalizedPath.split('/').pop();
  var studies = activeSeries.studies;

  var idx = -1;
  for (var i = 0; i < studies.length; i++) {
    if (studies[i].slug === slug) { idx = i; break; }
  }
  if (idx === -1) return;

  var prev = (idx > 0 && studies[idx - 1].implemented !== false) ? studies[idx - 1] : null;
  var next = (idx < studies.length - 1 && studies[idx + 1].implemented !== false) ? studies[idx + 1] : null;

  function btnHtml(study, dir) {
    if (!study) return '<div class="study-nav__btn--placeholder"></div>';
    var isNext = dir === 'next';
    return '<a href="../' + study.slug + '/" class="study-nav__btn study-nav__btn--' + dir + '">'
      + '<span class="study-nav__direction">'
      + (isNext ? 'Next &#8594;' : '&#8592; Previous')
      + '</span>'
      + '<span class="study-nav__title">' + study.title + '</span>'
      + '</a>';
  }

  var homeBtn = '<a href="' + activeSeries.homeHref + '" class="study-nav__btn study-nav__btn--home" aria-label="' + activeSeries.homeLabel + '">' + HOME_SVG + '</a>';

  var nav = document.createElement('nav');
  nav.className = 'study-nav';
  nav.setAttribute('aria-label', 'Study navigation');
  nav.innerHTML = btnHtml(prev, 'prev') + homeBtn + btnHtml(next, 'next');

  var footer = document.querySelector('.master-container > footer, footer');
  if (footer) {
    footer.parentNode.insertBefore(nav, footer);
  }
})();
