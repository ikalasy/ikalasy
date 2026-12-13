// PassLane practice test: upgrades the static question list (answers in <details>) into
// a one-question-at-a-time interactive test. No dependencies, no network.
(function () {
  'use strict';
  var quiz = document.querySelector('[data-quiz]');
  if (!quiz) return;

  var LETTERS = 'ABCDEFGH';
  var items = Array.prototype.slice.call(quiz.querySelectorAll('.questions > .q'));
  if (!items.length) return;
  var total = items.length;
  var bar = quiz.querySelector('.quiz-bar');
  var posEl = quiz.querySelector('[data-pos]');
  var scoreEl = quiz.querySelector('[data-score]');
  var lanes = Array.prototype.slice.call(quiz.querySelectorAll('.lanes li'));
  var status = document.getElementById('quiz-status');
  var summary = quiz.querySelector('.summary');
  var passMark = parseFloat(quiz.getAttribute('data-pass')) || 0.8;

  var current = 0;
  var score = 0;
  var answered = 0;

  function announce(text) {
    // Clear first so repeated identical messages are still announced.
    status.textContent = '';
    window.setTimeout(function () { status.textContent = text; }, 30);
  }

  function updateBar() {
    posEl.textContent = 'Question ' + Math.min(current + 1, total) + ' of ' + total;
    scoreEl.textContent = 'Score ' + score + ' of ' + answered;
  }

  function setup(item) {
    var answer = parseInt(item.getAttribute('data-answer'), 10);
    var details = item.querySelector('details.answer');
    var body = details.querySelector('.answer-body');
    var choices = Array.prototype.slice.call(item.querySelectorAll('.choices > li'));

    choices.forEach(function (li, i) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'choice';
      while (li.firstChild) btn.appendChild(li.firstChild);
      li.appendChild(btn);
      btn.addEventListener('click', function () { choose(item, i); });
    });

    details.hidden = true;

    var feedback = document.createElement('div');
    feedback.className = 'feedback';
    feedback.hidden = true;
    feedback.innerHTML = '<p class="verdict"></p>';
    feedback.appendChild(body.cloneNode(true));
    var next = document.createElement('button');
    next.type = 'button';
    next.className = 'btn btn-next';
    next.textContent = item === items[total - 1] ? 'See your result' : 'Next question';
    next.addEventListener('click', advance);
    feedback.appendChild(next);
    item.querySelector('article').appendChild(feedback);

    item._pl = { answer: answer, choices: choices, feedback: feedback, next: next, done: false };
  }

  function reset(item) {
    var s = item._pl;
    s.done = false;
    s.choices.forEach(function (li) {
      var btn = li.querySelector('button');
      btn.removeAttribute('aria-disabled');
      btn.classList.remove('is-right', 'is-wrong', 'is-chosen');
      var tag = btn.querySelector('.tag');
      if (tag) tag.parentNode.removeChild(tag);
    });
    s.feedback.hidden = true;
    s.feedback.classList.remove('right', 'wrong');
  }

  function addTag(btn, text) {
    var tag = document.createElement('span');
    tag.className = 'tag';
    tag.textContent = text;
    btn.appendChild(tag);
  }

  function choose(item, index) {
    var s = item._pl;
    if (s.done) return;
    s.done = true;
    var right = index === s.answer;
    answered += 1;
    if (right) score += 1;

    s.choices.forEach(function (li, i) {
      var btn = li.querySelector('button');
      btn.setAttribute('aria-disabled', 'true');
      if (i === s.answer) { btn.classList.add('is-right'); addTag(btn, right ? 'Your answer: correct' : 'Correct answer'); }
      if (i === index && !right) { btn.classList.add('is-wrong', 'is-chosen'); addTag(btn, 'Your answer'); }
    });

    var correctText = s.choices[s.answer].querySelector('.choice-text').textContent;
    var verdict = s.feedback.querySelector('.verdict');
    verdict.innerHTML = '';
    var mark = document.createElement('span');
    mark.className = 'verdict-mark';
    mark.setAttribute('aria-hidden', 'true');
    mark.textContent = right ? '✓' : '✗';
    var words = document.createElement('span');
    words.textContent = right ? 'Correct.' : 'Not quite. The answer is ' + LETTERS[s.answer] + '.';
    verdict.appendChild(mark);
    verdict.appendChild(words);
    s.feedback.classList.add(right ? 'right' : 'wrong');
    s.feedback.hidden = false;

    var lane = lanes[items.indexOf(item)];
    if (lane) lane.className = right ? 'right' : 'wrong';
    updateBar();

    var explanation = s.feedback.querySelector('.explanation');
    announce((right ? 'Correct. ' : 'Not quite. The answer is ' + LETTERS[s.answer] + ', ' + correctText + '. ') +
      (explanation ? explanation.textContent + ' ' : '') + 'Score ' + score + ' of ' + answered + '.');
    s.next.focus({ preventScroll: true });
    s.feedback.scrollIntoView({ block: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function show(index) {
    items.forEach(function (item, i) { item.hidden = i !== index; });
    current = index;
    updateBar();
  }

  function advance() {
    if (current < total - 1) {
      show(current + 1);
      var h = items[current].querySelector('.q-prompt');
      h.focus({ preventScroll: true });
      quiz.scrollIntoView({ block: 'start', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    } else {
      finish();
    }
  }

  function finish() {
    items.forEach(function (item) { item.hidden = true; });
    var pct = Math.round((score / total) * 100);
    var passed = score / total >= passMark;
    quiz.querySelector('[data-summary]').textContent = 'You got ' + score + ' of ' + total + ' right (' + pct + '%).';
    quiz.querySelector('[data-summary-note]').textContent = passed
      ? 'That is at or above the ' + Math.round(passMark * 100) + '% pass mark PassLane uses for practice. Keep it fresh with a short daily session.'
      : 'PassLane uses a ' + Math.round(passMark * 100) + '% pass mark for practice. Go through the explanations, then try again.';
    posEl.textContent = 'Finished';
    summary.hidden = false;
    summary.focus({ preventScroll: true });
    summary.scrollIntoView({ block: 'start', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    announce('Test finished. You got ' + score + ' of ' + total + ' right, ' + pct + ' percent.');
  }

  function restart() {
    score = 0;
    answered = 0;
    items.forEach(reset);
    lanes.forEach(function (l) { l.className = ''; });
    summary.hidden = true;
    show(0);
    items[0].querySelector('.q-prompt').focus({ preventScroll: true });
    quiz.scrollIntoView({ block: 'start', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    announce('Test restarted. Question 1 of ' + total + '.');
  }

  items.forEach(setup);
  quiz.querySelector('[data-retry]').addEventListener('click', restart);
  quiz.classList.add('is-live');
  bar.hidden = false;
  show(0);
})();
