const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const jwt = require('jsonwebtoken');
const { createClient } = require('@supabase/supabase-js');
const axios = require('axios');
const fs = require('fs');
const path = require('path');

dotenv.config();
const app = express();
app.use(cors({ origin: '*' }));
app.use(express.json({ limit: '50mb' }));
app.use(express.static(path.join(__dirname, '../frontend')));

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);

function readJSON(f) {
  const file = path.join(DATA_DIR, f);
  if (!fs.existsSync(file)) return [];
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return []; }
}
function writeJSON(f, data) {
  fs.writeFileSync(path.join(DATA_DIR, f), JSON.stringify(data, null, 2));
}

const STATIC_USER = { username: '24sh26', password: '2019' };
const auth = (req, res, next) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ msg: 'غير مصرح' });
  try { jwt.verify(token, process.env.JWT_SECRET); next(); }
  catch { res.status(401).json({ msg: 'جلسة غير صالحة' }); }
};

app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  if (username !== STATIC_USER.username || password !== STATIC_USER.password)
    return res.status(401).json({ msg: 'بيانات خاطئة' });
  const token = jwt.sign({ username }, process.env.JWT_SECRET, { expiresIn: '30d' });
  res.json({ token });
});

app.get('/api/clients', auth, (req, res) => res.json(readJSON('clients.json')));
app.post('/api/clients', auth, (req, res) => {
  const clients = readJSON('clients.json');
  const newClient = { ...req.body, id: Date.now().toString() + Math.random().toString(36), created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
  clients.push(newClient);
  writeJSON('clients.json', clients);
  res.json(newClient);
});
app.put('/api/clients/:id', auth, (req, res) => {
  let clients = readJSON('clients.json');
  const idx = clients.findIndex(c => c.id === req.params.id);
  if (idx === -1) return res.status(404).json({ msg: 'غير موجود' });
  clients[idx] = { ...clients[idx], ...req.body, updated_at: new Date().toISOString() };
  writeJSON('clients.json', clients);
  res.json(clients[idx]);
});
app.delete('/api/clients/:id', auth, (req, res) => {
  let clients = readJSON('clients.json');
  clients = clients.filter(c => c.id !== req.params.id);
  writeJSON('clients.json', clients);
  res.json({ success: true });
});

app.get('/api/invoices', auth, (req, res) => {
  let invoices = readJSON('invoices.json');
  const clients = readJSON('clients.json');
  invoices = invoices.map(inv => ({ ...inv, clients: clients.find(c => c.id === inv.client_id) }));
  if (req.query.client_id) invoices = invoices.filter(i => i.client_id === req.query.client_id);
  res.json(invoices);
});
app.post('/api/invoices', auth, (req, res) => {
  const { client_id, items, subtotal, tax, discount, total, notes } = req.body;
  const invoice_number = 'INV-' + Date.now();
  const newInvoice = { client_id, invoice_number, items, subtotal, tax, discount, total, notes, status: 'pending', id: Date.now().toString() + Math.random().toString(36), created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
  const invoices = readJSON('invoices.json');
  invoices.push(newInvoice);
  writeJSON('invoices.json', invoices);
  res.json(newInvoice);
});
app.put('/api/invoices/:id', auth, (req, res) => {
  let invoices = readJSON('invoices.json');
  const idx = invoices.findIndex(i => i.id === req.params.id);
  if (idx === -1) return res.status(404).json({ msg: 'غير موجود' });
  invoices[idx] = { ...invoices[idx], ...req.body, updated_at: new Date().toISOString() };
  writeJSON('invoices.json', invoices);
  res.json(invoices[idx]);
});
app.delete('/api/invoices/:id', auth, (req, res) => {
  let invoices = readJSON('invoices.json');
  invoices = invoices.filter(i => i.id !== req.params.id);
  writeJSON('invoices.json', invoices);
  res.json({ success: true });
});

app.get('/api/pricing', auth, (req, res) => res.json(readJSON('pricing.json')));
app.post('/api/pricing', auth, (req, res) => {
  const pricing = readJSON('pricing.json');
  const newPrice = { ...req.body, id: Date.now() };
  pricing.push(newPrice);
  writeJSON('pricing.json', pricing);
  res.json(newPrice);
});
app.put('/api/pricing/:id', auth, (req, res) => {
  let pricing = readJSON('pricing.json');
  const idx = pricing.findIndex(p => p.id === parseInt(req.params.id));
  if (idx === -1) return res.status(404).json({ msg: 'غير موجود' });
  pricing[idx] = { ...pricing[idx], ...req.body };
  writeJSON('pricing.json', pricing);
  res.json(pricing[idx]);
});
app.delete('/api/pricing/:id', auth, (req, res) => {
  let pricing = readJSON('pricing.json');
  pricing = pricing.filter(p => p.id !== parseInt(req.params.id));
  writeJSON('pricing.json', pricing);
  res.json({ success: true });
});

app.post('/api/sync', auth, async (req, res) => {
  try {
    const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
    const localClients = readJSON('clients.json');
    const localPricing = readJSON('pricing.json');
    await supabase.from('invoices').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    await supabase.from('clients').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    await supabase.from('pricing').delete().neq('id', 0);
    for (const c of localClients) {
      const { id, created_at, updated_at, ...rest } = c;
      await supabase.from('clients').insert(rest);
    }
    if (localPricing.length) {
      const pricingToInsert = localPricing.map(({ id, ...rest }) => rest);
      await supabase.from('pricing').insert(pricingToInsert);
    }
    res.json({ success: true, message: 'تمت المزامنة بنجاح' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/api/status', auth, async (req, res) => {
  try {
    const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
    await supabase.from('clients').select('count', { count: 'exact', head: true });
    res.json({ connected: true });
  } catch { res.json({ connected: false }); }
});

app.post('/api/ai/chat', auth, async (req, res) => {
  try {
    const response = await axios.post('https://api.groq.com/openai/v1/chat/completions', {
      model: 'llama3-8b-8192',
      messages: [{ role: 'user', content: req.body.message }]
    }, { headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}` } });
    res.json({ reply: response.data.choices[0].message.content });
  } catch { res.json({ reply: 'المساعد غير متاح حالياً.' }); }
});

app.post('/api/ai/analyze-image', auth, async (req, res) => {
  try {
    const response = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
      { contents: [{ parts: [{ text: req.body.prompt || 'حلل الصورة' }, { inline_data: { mime_type: 'image/jpeg', data: req.body.imageBase64.split(',')[1] } }] }] }
    );
    res.json({ result: response.data.candidates[0].content.parts[0].text });
  } catch { res.status(500).json({ error: 'فشل التحليل.' }); }
});

app.listen(process.env.PORT || 3000, () => console.log('🚀 PowerFlow Server ready'));
