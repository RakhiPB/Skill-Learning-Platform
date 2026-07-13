const express = require('express');
const path = require('path');
const fs = require('fs');
const cors = require('cors');

let open;
import('open').then(m => { open = m.default; }).catch(() => {});

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

// ═══════════════════════════════════════════════════════════════
// ✅ FOLDER PATHS — Both notes and videos live inside /public
// ═══════════════════════════════════════════════════════════════
const NOTES_DIR  = path.join(__dirname, 'public', 'notes');
const VIDEOS_DIR = path.join(__dirname, 'public', 'videos');

if (!fs.existsSync(NOTES_DIR))  { fs.mkdirSync(NOTES_DIR,  { recursive: true }); console.log("📁 /public/notes folder created."); }
if (!fs.existsSync(VIDEOS_DIR)) { fs.mkdirSync(VIDEOS_DIR, { recursive: true }); console.log("📁 /public/videos folder created."); }

// ═══════════════════════════════════════════════════════════════
// ✅ NOTES ROUTE
// ═══════════════════════════════════════════════════════════════
app.use('/notes', (req, res, next) => {
    const notePath = path.join(NOTES_DIR, req.path);
    console.log(`📄 Note requested: ${req.path}`);
    if (!fs.existsSync(notePath)) {
        console.warn(`   ❌ Not found: ${notePath}`);
        return res.status(404).json({ error: 'Note not found', file: req.path, tip: `Make sure the file exists inside /public/notes/` });
    }
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'inline');
    console.log(`   ✅ Serving PDF: ${req.path}`);
    next();
}, express.static(NOTES_DIR));

// ═══════════════════════════════════════════════════════════════
// ✅ VIDEOS ROUTE
// ═══════════════════════════════════════════════════════════════
app.use('/videos', (req, res, next) => {
    const videoPath = path.join(VIDEOS_DIR, req.path);
    console.log(`🎬 Video requested: ${req.path}`);
    if (!fs.existsSync(videoPath)) {
        console.warn(`   ❌ Not found: ${videoPath}`);
        return res.status(404).json({ error: 'Video not found', file: req.path, tip: `Make sure the file exists inside /public/videos/` });
    }
    console.log(`   ✅ Serving video: ${req.path}`);
    next();
}, express.static(VIDEOS_DIR));

// ═══════════════════════════════════════════════════════════════
// ✅ GENERAL STATIC FILES
// ═══════════════════════════════════════════════════════════════
app.use(express.static(__dirname));

// ═══════════════════════════════════════════════════════════════
// DATABASE
// ═══════════════════════════════════════════════════════════════
const DATA_FILE      = path.join(__dirname, 'database.json');
const QUESTIONS_FILE = path.join(__dirname, 'questions.json');

if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify([], null, 2));
}

// ═══════════════════════════════════════════════════════════════
// HELPER — load questions.json safely
// ═══════════════════════════════════════════════════════════════
function loadQuestions() {
    if (!fs.existsSync(QUESTIONS_FILE)) {
        throw new Error('questions.json not found. Make sure it is in the project root.');
    }
    return JSON.parse(fs.readFileSync(QUESTIONS_FILE, 'utf8'));
}

// ═══════════════════════════════════════════════════════════════
// HELPER — Fisher-Yates shuffle
// ═══════════════════════════════════════════════════════════════
function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

// ═══════════════════════════════════════════════════════════════
// ✅ API — GET /api/courses
//    Returns all available courses with metadata for test_select.html
// ═══════════════════════════════════════════════════════════════
app.get('/api/courses', (req, res) => {
    try {
        const db = loadQuestions();
        const courses = Object.entries(db.courses).map(([key, val]) => ({
            key,
            label: val.label,
            color: val.color,
            questionCount: val.questions.length
        }));
        res.json({ success: true, courses });
    } catch (err) {
        console.error('❌ /api/courses error:', err.message);
        res.status(500).json({ success: false, message: err.message });
    }
});

// ═══════════════════════════════════════════════════════════════
// ✅ API — POST /api/test/generate
//    Body: { userId, courses: ['javascript', 'python', ...] }
//    Generates a 50-question test mixed from the selected courses.
//    If total available < 50, all questions are used (shuffled).
//    Each question's options are also shuffled and the answer
//    index is updated accordingly — prevents pattern guessing.
// ═══════════════════════════════════════════════════════════════
app.post('/api/test/generate', (req, res) => {
    try {
        const { userId, courses: selectedKeys } = req.body;

        if (!userId) {
            return res.status(400).json({ success: false, message: 'userId is required.' });
        }
        if (!Array.isArray(selectedKeys) || selectedKeys.length === 0) {
            return res.status(400).json({ success: false, message: 'Select at least one course.' });
        }

        const db = loadQuestions();
        const TOTAL = 50;

        // Collect questions from selected courses
        const pool = [];
        for (const key of selectedKeys) {
            const course = db.courses[key];
            if (!course) {
                return res.status(400).json({ success: false, message: `Unknown course key: ${key}` });
            }
            course.questions.forEach(q => pool.push({ ...q, course: key, courseLabel: course.label, courseColor: course.color }));
        }

        if (pool.length === 0) {
            return res.status(400).json({ success: false, message: 'No questions found for selected courses.' });
        }

        // Shuffle pool and pick up to 50
        const shuffled = shuffle(pool).slice(0, TOTAL);

        // Shuffle each question's options and update the answer index
        const questions = shuffled.map(q => {
            const originalAnswer = q.options[q.ans];
            const newOptions = shuffle(q.options);
            const newAns = newOptions.indexOf(originalAnswer);
            return {
                id: q.id,
                q: q.q,
                options: newOptions,
                ans: newAns,
                course: q.course,
                courseLabel: q.courseLabel,
                courseColor: q.courseColor
            };
        });

        const test = {
            id: `test_${userId}_${Date.now()}`,
            userId,
            courses: selectedKeys,
            totalQuestions: questions.length,
            timeLimit: 20 * 60, // seconds
            generatedAt: new Date().toISOString(),
            questions
        };

        console.log(`✅ Test generated for ${userId}: ${questions.length} questions from [${selectedKeys.join(', ')}]`);
        res.json({ success: true, test });

    } catch (err) {
        console.error('❌ /api/test/generate error:', err.message);
        res.status(500).json({ success: false, message: err.message });
    }
});

// ═══════════════════════════════════════════════════════════════
// ✅ API — POST /api/test/submit
//    Body: { userId, testId, score, total, courses }
//    Saves final test result to database.json for the student.
// ═══════════════════════════════════════════════════════════════
app.post('/api/test/submit', (req, res) => {
    try {
        const { userId, testId, score, total, courses } = req.body;

        if (!userId || score === undefined) {
            return res.status(400).json({ success: false, message: 'userId and score are required.' });
        }

        let users = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));

        // Try to find by email (existing login method) or by name/id
        let userIndex = users.findIndex(u =>
            u.email === userId || u.name === userId || String(u.id) === String(userId)
        );

        if (userIndex !== -1) {
            users[userIndex].postTestScore = score;
            users[userIndex].finalTestId   = testId;
            users[userIndex].finalTestDate = new Date().toISOString();
            users[userIndex].progress      = 100;
            fs.writeFileSync(DATA_FILE, JSON.stringify(users, null, 2));
            console.log(`✅ Final test score saved: ${userId} → ${score}/${total}`);
            res.json({ success: true, message: 'Score saved!', user: users[userIndex] });
        } else {
            // User not in DB (e.g. guest) — still return success so frontend can cache locally
            console.warn(`⚠️  User not found in DB for test submit: ${userId} (score saved locally only)`);
            res.json({ success: true, message: 'Score noted (user not in DB, saved client-side).' });
        }

    } catch (err) {
        console.error('❌ /api/test/submit error:', err.message);
        res.status(500).json({ success: false, message: err.message });
    }
});

// ═══════════════════════════════════════════════════════════════
// EXISTING API ROUTES (unchanged)
// ═══════════════════════════════════════════════════════════════

app.post('/register', (req, res) => {
    try {
        const users = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
        const newUser = {
            ...req.body,
            id: Date.now(),
            dateJoined: new Date().toLocaleDateString(),
            status: "Active",
            progress: 0,
            preTestScore: 0,
            postTestScore: 0,
            videosWatched: 0
        };
        users.push(newUser);
        fs.writeFileSync(DATA_FILE, JSON.stringify(users, null, 2));
        res.json({ success: true, message: "User registered!" });
    } catch (err) {
        res.status(500).json({ success: false, message: "Database error" });
    }
});

app.post('/login', (req, res) => {
    const { email, pass } = req.body;
    try {
        const users = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
        const user = users.find(u =>
            u.email.toLowerCase() === email.toLowerCase() && String(u.pass) === String(pass)
        );
        if (user) {
            console.log(`✅ Login successful: ${user.name} (${user.role})`);
            res.json({ success: true, user: { name: user.name, role: user.role } });
        } else {
            console.log(`❌ Login failed for: ${email}`);
            res.json({ success: false, message: "Invalid email or password" });
        }
    } catch (err) {
        res.status(500).json({ success: false, message: "Server error reading database" });
    }
});

app.post('/api/update-student', (req, res) => {
    const { email, preTestScore, videosWatched, totalVideos, postTestScore } = req.body;
    try {
        let users = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
        let userIndex = users.findIndex(u => u.email.toLowerCase() === email.toLowerCase());

        if (userIndex !== -1) {
            let user = users[userIndex];
            if (preTestScore !== undefined) {
                user.preTestScore = preTestScore;
                if (user.progress < 10) user.progress = 10;
            }
            if (videosWatched !== undefined) {
                user.videosWatched = videosWatched;
                let videoWeight = (videosWatched / (totalVideos || 5)) * 60;
                user.progress = 10 + Math.round(videoWeight);
            }
            if (postTestScore !== undefined) {
                user.postTestScore = postTestScore;
                user.progress = 100;
            }
            fs.writeFileSync(DATA_FILE, JSON.stringify(users, null, 2));
            res.json({ success: true, user: user });
        } else {
            res.status(404).json({ success: false, message: "User not found" });
        }
    } catch (err) {
        res.status(500).json({ success: false });
    }
});

app.get('/api/admin/recent-activity', (req, res) => {
    const data = fs.readFileSync(DATA_FILE, 'utf8');
    res.json(JSON.parse(data));
});

app.get('/api/notes', (req, res) => {
    try {
        const files = fs.readdirSync(NOTES_DIR).filter(f => f.endsWith('.pdf'));
        const notesList = files.map(f => ({ name: f, url: `http://localhost:${PORT}/notes/${f}` }));
        res.json({ success: true, total: files.length, notes: notesList });
    } catch (err) {
        res.status(500).json({ success: false, message: "Could not read /public/notes folder" });
    }
});

app.get('/api/videos', (req, res) => {
    try {
        const exts = ['.mp4', '.webm', '.ogg', '.mov'];
        const files = fs.readdirSync(VIDEOS_DIR).filter(f => exts.includes(path.extname(f).toLowerCase()));
        const videosList = files.map(f => ({ name: f, url: `http://localhost:${PORT}/videos/${f}` }));
        res.json({ success: true, total: files.length, videos: videosList });
    } catch (err) {
        res.status(500).json({ success: false, message: "Could not read /public/videos folder" });
    }
});

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// ═══════════════════════════════════════════════════════════════
// SERVER START
// ═══════════════════════════════════════════════════════════════
app.listen(PORT, () => {
    console.log(`\n-----------------------------------------`);
    console.log(`🚀 Server LIVE at:       http://localhost:${PORT}`);
    console.log(`📄 Example note:         http://localhost:${PORT}/notes/python_notes.pdf`);
    console.log(`🎬 Example video:        http://localhost:${PORT}/videos/python1.mp4`);
    console.log(`📋 List all notes:       http://localhost:${PORT}/api/notes`);
    console.log(`📋 List all videos:      http://localhost:${PORT}/api/videos`);
    console.log(`📚 Courses API:          http://localhost:${PORT}/api/courses`);
    console.log(`🏆 Generate test:        POST http://localhost:${PORT}/api/test/generate`);
    console.log(`💾 Submit test score:    POST http://localhost:${PORT}/api/test/submit`);
    console.log(`-----------------------------------------\n`);

    setTimeout(async () => {
        if (open) await open(`http://localhost:${PORT}`, { app: { name: 'msedge' } });
    }, 1000);
});