const express = require('express');
const cors = require('cors');
const app = express(); const PORT =3000;
app.use(express.json()); app.use(cors());
let tasks =[{ id:1, title: 'Laboratory' }, { id: 2, title:'Check the code' }];
app.get('/api/health', (req, res) => { res.json({ status: 'OK', message: 'Server is working' }); });
app.get('/api/tasks', (req, res) => { res.json(tasks); });
app.post('/api/tasks', (req, res) => {const newTask = { id: tasks.length +1, title: rreq.body.title }; tasks.push(newTask); res.status(201).json(newtask); });
app.listen(PORT, '127.0.0.1',() => { console.log('Server is going on http://127.0.0.1:' + PORT); });
