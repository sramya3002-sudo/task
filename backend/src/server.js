import express from 'express';
import cors from 'cors';
import db from './db.js';
import { createRouter } from './routes.js';

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

app.use('/api', createRouter(db));

app.get('/api/health', (req, res) => res.json({ ok: true }));

// Fallback error handler so a thrown error never becomes a blank
// response / raw stack trace sent to the frontend.
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

app.listen(PORT, () => {
  console.log(`TaskFlow backend listening on http://localhost:${PORT}`);
});
