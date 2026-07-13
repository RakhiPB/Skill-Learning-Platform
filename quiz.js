const allQuestions = [
    // JavaScript
    { q: "Which method is used to add an element at the end of an array in JavaScript?", a: ["push()", "pop()", "shift()", "splice()"], correct: 0, topic: "JavaScript" },
    { q: "What does '===' mean in JavaScript?", a: ["Assignment", "Loose equality", "Strict equality", "Not equal"], correct: 2, topic: "JavaScript" },
    { q: "Which keyword creates a block-scoped variable in JavaScript?", a: ["var", "let", "define", "set"], correct: 1, topic: "JavaScript" },
    { q: "What is the output of typeof null in JavaScript?", a: ["'null'", "'undefined'", "'object'", "'string'"], correct: 2, topic: "JavaScript" },

    // Python
    { q: "Which Python keyword is used to handle exceptions?", a: ["catch", "except", "handle", "error"], correct: 1, topic: "Python" },
    { q: "What does len() do in Python?", a: ["Adds elements", "Returns the length", "Deletes items", "Sorts a list"], correct: 1, topic: "Python" },
    { q: "Which of these creates a dictionary in Python?", a: ["[]", "()", "{}", "<>"], correct: 2, topic: "Python" },
    { q: "What does 'range(5)' produce in Python?", a: ["1 to 5", "0 to 5", "0 to 4", "1 to 4"], correct: 2, topic: "Python" },

    // Java
    { q: "Which keyword prevents a Java class from being inherited?", a: ["static", "final", "private", "abstract"], correct: 1, topic: "Java" },
    { q: "What is the size of an int in Java?", a: ["2 bytes", "4 bytes", "8 bytes", "1 byte"], correct: 1, topic: "Java" },
    { q: "Which interface allows Java objects to be sorted?", a: ["Serializable", "Cloneable", "Comparable", "Runnable"], correct: 2, topic: "Java" },

    // C++
    { q: "What does 'cin >>' do in C++?", a: ["Outputs to console", "Takes user input", "Reads a file", "Creates a variable"], correct: 1, topic: "C++" },
    { q: "Which C++ concept allows same function name with different parameters?", a: ["Inheritance", "Overloading", "Polymorphism", "Encapsulation"], correct: 1, topic: "C++" },
    { q: "What is the correct way to declare a pointer in C++?", a: ["int &x", "int *x", "ptr int x", "pointer int x"], correct: 1, topic: "C++" },

    // SQL
    { q: "Which SQL clause is used to sort results?", a: ["SORT BY", "ORDER BY", "GROUP BY", "ARRANGE BY"], correct: 1, topic: "SQL" },
    { q: "What does JOIN do in SQL?", a: ["Deletes rows", "Combines rows from two tables", "Creates a new table", "Filters rows"], correct: 1, topic: "SQL" },
    { q: "Which SQL function returns the number of rows?", a: ["SUM()", "AVG()", "COUNT()", "MAX()"], correct: 2, topic: "SQL" },

    // Web Development
    { q: "Which CSS property controls the space inside an element's border?", a: ["margin", "padding", "spacing", "border-gap"], correct: 1, topic: "Web Dev" },
    { q: "Which HTML attribute is used to link an external CSS file?", a: ["src", "href", "link", "style"], correct: 1, topic: "Web Dev" },
    { q: "What does 'display: flex' do in CSS?", a: ["Hides the element", "Enables flexbox layout", "Adds a border", "Changes font size"], correct: 1, topic: "Web Dev" },
];

// --- State ---
let questions = [];
let currentQuestion = 0;
let userAnswers = [];
let score = 0;
let timeLeft = 300;
let timerInterval;
let quizStarted = false;

function shuffleArray(arr) {
    return [...arr].sort(() => Math.random() - 0.5);
}

function initiateQuiz() {
    const nameInput = document.getElementById('student-name-input').value.trim();
    if (!nameInput) return shakeInput();

    localStorage.setItem('studentName', nameInput);
    
    // BUG FIX: Removed 'student-display-name' line which was crashing the app since that ID does not exist in the HTML.
    // The student's name is successfully rendered on the final result view using the 'result-name' element in finishQuiz().

    questions = shuffleArray(allQuestions).slice(0, 20);
    userAnswers = new Array(questions.length).fill(null);
    currentQuestion = 0;
    score = 0;
    timeLeft = 300;
    quizStarted = true;

    transitionTo('setup-view', 'quiz-view');
    startTimer();
    renderQuestion();
}

function shakeInput() {
    const input = document.getElementById('student-name-input');
    input.classList.add('shake');
    setTimeout(() => input.classList.remove('shake'), 600);
    input.placeholder = "Name is required!";
}

function startTimer() {
    clearInterval(timerInterval);
    updateTimerDisplay();
    timerInterval = setInterval(() => {
        timeLeft--;
        updateTimerDisplay();
        if (timeLeft <= 0) {
            clearInterval(timerInterval);
            finishQuiz();
        }
    }, 1000);
}

function updateTimerDisplay() {
    const mins = Math.floor(timeLeft / 60);
    const secs = timeLeft % 60;
    const display = `${mins}:${secs < 10 ? '0' + secs : secs}`;
    const timerEl = document.getElementById('timer-pill');
    timerEl.textContent = `⏱ ${display}`;
    timerEl.className = timeLeft <= 60 ? 'timer-pill danger' : 'timer-pill';
}

function renderQuestion() {
    const qObj = questions[currentQuestion];
    const total = questions.length;

    // Progress
    const pct = Math.round(((currentQuestion + 1) / total) * 100);
    document.getElementById('progress-fill').style.width = pct + '%';
    document.getElementById('progress-pct').textContent = pct + '%';
    document.getElementById('q-counter').textContent = `${currentQuestion + 1} / ${total}`;
    document.getElementById('q-topic').textContent = qObj.topic;

    // Question text with fade
    const qText = document.getElementById('q-text');
    qText.classList.remove('fade-in');
    void qText.offsetWidth;
    qText.textContent = qObj.q;
    qText.classList.add('fade-in');

    // Options
    const optionsBox = document.getElementById('options-box');
    optionsBox.innerHTML = '';
    optionsBox.classList.remove('fade-in');
    void optionsBox.offsetWidth;
    optionsBox.classList.add('fade-in');

    qObj.a.forEach((option, index) => {
        const btn = document.createElement('button');
        btn.className = 'option-btn';
        btn.innerHTML = `<span class="opt-letter">${String.fromCharCode(65 + index)}</span><span>${option}</span>`;

        if (userAnswers[currentQuestion] === index) {
            btn.classList.add('selected');
        }

        btn.onclick = () => selectAnswer(index);
        optionsBox.appendChild(btn);
    });

    document.getElementById('back-btn').disabled = currentQuestion === 0;
}

function selectAnswer(index) {
    userAnswers[currentQuestion] = index;

    // Highlight selected
    document.querySelectorAll('.option-btn').forEach((btn, i) => {
        btn.classList.toggle('selected', i === index);
    });

    // Auto-advance after brief delay
    setTimeout(() => {
        if (currentQuestion < questions.length - 1) {
            currentQuestion++;
            renderQuestion();
        } else {
            finishQuiz();
        }
    }, 380);
}

function prevQuestion() {
    if (currentQuestion > 0) {
        currentQuestion--;
        renderQuestion();
    }
}

function finishQuiz() {
    clearInterval(timerInterval);

    score = userAnswers.reduce((acc, ans, i) => {
        return acc + (ans === questions[i].correct ? 1 : 0);
    }, 0);

    const studentName = localStorage.getItem('studentName') || 'Student';
    localStorage.setItem(`quizCompleted_${studentName}`, 'true');

    const pct = Math.round((score / questions.length) * 100);
    let msg, emoji, msgClass;
    if (score <= 7) { msg = "Keep Practicing"; emoji = "💪"; msgClass = "msg-low"; }
    else if (score <= 14) { msg = "Good Job"; emoji = "👍"; msgClass = "msg-mid"; }
    else { msg = "Excellent Work"; emoji = "🚀"; msgClass = "msg-high"; }

    document.getElementById('result-name').textContent = studentName;
    document.getElementById('final-score-num').textContent = score;
    document.getElementById('final-score-total').textContent = questions.length;
    document.getElementById('score-pct').textContent = pct + '%';
    document.getElementById('result-msg').textContent = `${msg} ${emoji}`;
    document.getElementById('result-msg').className = `result-msg ${msgClass}`;

    // Score ring
    const ring = document.getElementById('score-ring-fill');
    const circumference = 2 * Math.PI * 54;
    ring.style.strokeDasharray = circumference;
    ring.style.strokeDashoffset = circumference;
    setTimeout(() => {
        ring.style.strokeDashoffset = circumference - (pct / 100) * circumference;
    }, 200);

    transitionTo('quiz-view', 'result-view');
}

function retakeQuiz() {
    currentQuestion = 0;
    score = 0;
    timeLeft = 300;
    questions = shuffleArray(allQuestions).slice(0, 20);
    userAnswers = new Array(questions.length).fill(null);

    transitionTo('result-view', 'quiz-view');
    startTimer();
    renderQuestion();
}

function transitionTo(fromId, toId) {
    const from = document.getElementById(fromId);
    const to = document.getElementById(toId);
    from.classList.add('view-exit');
    setTimeout(() => {
        from.style.display = 'none';
        from.classList.remove('view-exit');
        to.style.display = 'block';
        to.classList.add('view-enter');
        setTimeout(() => to.classList.remove('view-enter'), 500);
    }, 300);
}