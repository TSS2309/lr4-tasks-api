const express = require('express');
const cors = require('cors');
const db = require('./database');

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(cors());

const sendError = (res, status, message) => {
    res.status(status).json({ error: message });
};

app.get('/api/health', (req, res) => {
    res.json({ status: "OK", message: "Сервер и БД работают" });
});

// --- СТАТИСТИКА ---
app.get('/api/tasks/stats', (req, res) => {
    db.get("SELECT COUNT(*) as total, SUM(completed) as completed FROM tasks", [], (err, row) => {
        if (err) return sendError(res, 500, err.message);
        const total = row.total || 0;
        const completed = row.completed || 0;
        const active = total - completed;
        const completion_percent = total === 0 ? 0 : Math.round((completed / total) * 100);
        res.json({ total, completed, active, completion_percent });
    });
});

// --- ПОЛУЧЕНИЕ ЗАДАЧ (С ПОИСКОМ, ФИЛЬТРОМ И ПАГИНАЦИЕЙ) ---
app.get('/api/tasks', (req, res) => {
    const { q, status, page = 1, limit = 10 } = req.query;
    
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    if (isNaN(pageNum) || pageNum < 1) return sendError(res, 400, "Параметр page должен быть целым числом от 1");
    if (isNaN(limitNum) || limitNum < 1 || limitNum > 50) return sendError(res, 400, "Параметр limit должен быть целым числом от 1 до 50");

    let baseQuery = "FROM tasks";
    let conditions = [];
    let params = [];

    if (q && q.trim() !== "") {
        conditions.push("LOWER(title) LIKE LOWER(?)");
        params.push(`%${q.trim()}%`);
    }
    if (status && status !== 'all') {
        if (status === 'active') conditions.push("completed = 0");
        else if (status === 'completed') conditions.push("completed = 1");
        else return sendError(res, 400, "Недопустимое значение status");
    }
    if (conditions.length > 0) baseQuery += " WHERE " + conditions.join(" AND ");

    db.get(`SELECT COUNT(*) as count ${baseQuery}`, params, (err, row) => {
        if (err) return sendError(res, 500, err.message);
        
        const total = row.count;
        const total_pages = total === 0 ? 0 : Math.ceil(total / limitNum);
        const offset = (pageNum - 1) * limitNum;

        const dataQuery = `SELECT * ${baseQuery} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`;
        db.all(dataQuery, [...params, limitNum, offset], (err, rows) => {
            if (err) return sendError(res, 500, err.message);
            res.json({ items: rows, page: pageNum, limit: limitNum, total, total_pages });
        });
    });
});

// --- ДОБАВЛЕНИЕ ЗАДАЧИ ---
app.post('/api/tasks', (req, res) => {
    const { title } = req.body;
    if (!title || typeof title !== 'string') {
        return sendError(res, 400, "Название задачи обязательно");
    }
    const cleanTitle = title.trim();
    if (cleanTitle.length < 1 || cleanTitle.length > 200) {
        return sendError(res, 400, "Название должно быть от 1 до 200 символов");
    }
    db.run("INSERT INTO tasks (title) VALUES (?)", [cleanTitle], function(err) {
        if (err) return sendError(res, 500, err.message);
        res.status(201).json({ id: this.lastID, title: cleanTitle, completed: 0 });
    });
});

// --- ОБНОВЛЕНИЕ ЗАДАЧИ ---
app.patch('/api/tasks/:id', (req, res) => {
    const { id } = req.params;
    const { title, completed } = req.body;
    let updates = [];
    let values = [];

    if (title !== undefined) {
        if (typeof title !== 'string') return sendError(res, 400, "Некорректное название");
        const cleanTitle = title.trim();
        if (cleanTitle.length < 1 || cleanTitle.length > 200) {
            return sendError(res, 400, "Название должно быть от 1 до 200 символов");
        }
        updates.push("title = ?");
        values.push(cleanTitle);
    }
    if (completed !== undefined) {
        if (typeof completed !== 'boolean') return sendError(res, 400, "Поле completed должно быть логическим");
        updates.push("completed = ?");
        values.push(completed ? 1 : 0);
    }
    if (updates.length === 0) return sendError(res, 400, "Нет данных для обновления");

    values.push(id);
    const query = `UPDATE tasks SET ${updates.join(", ")} WHERE id = ?`;
    db.run(query, values, function(err) {
        if (err) return sendError(res, 500, err.message);
        if (this.changes === 0) return sendError(res, 404, "Задача не найдена");
        res.json({ message: "Задача обновлена" });
    });
});

// --- УДАЛЕНИЕ ЗАДАЧИ ---
app.delete('/api/tasks/:id', (req, res) => {
    const { id } = req.params;
    db.run("DELETE FROM tasks WHERE id = ?", id, function(err) {
        if (err) return sendError(res, 500, err.message);
        if (this.changes === 0) return sendError(res, 404, "Задача не найдена");
        res.json({ message: "Задача удалена" });
    });
});

app.listen(PORT, '127.0.0.1', () => {
    console.log(`Сервер запущен на http://127.0.0.1:${PORT}`);
});
