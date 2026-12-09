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
app.get('/api/tasks', (req, res) => {
    const { q, status } = req.query;
    
    let query = "SELECT * FROM tasks";
    let conditions = [];
    let params = [];

    // 1. Поиск по подстроке (без учета регистра для кириллицы)
    if (q && q.trim() !== "") {
        conditions.push("LOWER(title) LIKE LOWER(?)");
        params.push(`%${q.trim()}%`);
    }

    // 2. Фильтр по статусу
    if (status && status !== 'all') {
        if (status === 'active') {
            conditions.push("completed = 0");
        } else if (status === 'completed') {
            conditions.push("completed = 1");
        } else {
            return sendError(res, 400, "Недопустимое значение status. Используйте all, active или completed");
        }
    }

    if (conditions.length > 0) {
        query += " WHERE " + conditions.join(" AND ");
    }

    // 3. Сортировка: сначала новые по дате, при равенстве - по id
    query += " ORDER BY created_at DESC, id DESC";

    db.all(query, params, (err, rows) => {
        if (err) return sendError(res, 500, err.message);
        res.json(rows);
    });
});        if (this.changes === 0) return sendError(res, 404, "Задача не найдена");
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
