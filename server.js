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

app.get('/api/tasks', (req, res) => {
    db.all("SELECT * FROM tasks ORDER BY created_at DESC", [], (err, rows) => {
        if (err) return sendError(res, 500, err.message);
        res.json(rows);
    });
});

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
