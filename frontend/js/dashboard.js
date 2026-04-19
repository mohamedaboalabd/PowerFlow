const API = '/api';
let token = localStorage.getItem('token');
if (!token) window.location.href = '/login.html';
let currentInvoiceItems = [];

async function fetchAPI(url, options = {}) {
  options.headers = { ...options.headers, Authorization: `Bearer ${token}` };
  const res = await fetch(url, options);
  if (res.status === 401) { localStorage.removeItem('token'); window.location.href = '/login.html'; }
  return res;
}
function logout() { localStorage.removeItem('token'); window.location.href = '/login.html'; }

function switchTab(tab) {
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
  document.querySelector(`.tab:nth-child(${tab==='clients'?1:tab==='invoices'?2:tab==='pricing'?3:4})`).classList.add('active');
  document.getElementById(`tab-${tab}`).classList.add('active');
  if (tab === 'clients') loadClients();
  if (tab === 'invoices') { loadClientsForSelect(); loadInvoices(); }
  if (tab === 'pricing') loadPricing();
  if (tab === 'settings') { loadAISettings(); checkCloudStatus(); }
}

// ========== العملاء ==========
async function loadClients() {
  const res = await fetchAPI(`${API}/clients`);
  const clients = await res.json();
  document.getElementById('clientsList').innerHTML = clients.map(c => `<div class="client-card"><strong>${c.name}</strong><br>📞${c.phone||'-'} ✉️${c.email||'-'}<br><button onclick="editClient('${c.id}')">✏️</button><button onclick="deleteClient('${c.id}')">🗑️</button><button onclick="viewInvoices('${c.id}')">📄</button></div>`).join('');
}
async function saveClient() {
  const client = { name: document.getElementById('clientName').value, phone: document.getElementById('clientPhone').value, email: document.getElementById('clientEmail').value, address: document.getElementById('clientAddress').value, notes: document.getElementById('clientNotes').value };
  await fetchAPI(`${API}/clients`, { method: 'POST', body: JSON.stringify(client) });
  loadClients(); switchTab('clients');
}
async function deleteClient(id) { if (confirm('حذف؟')) { await fetchAPI(`${API}/clients/${id}`, { method: 'DELETE' }); loadClients(); } }
async function loadClientsForSelect() {
  const res = await fetchAPI(`${API}/clients`);
  const clients = await res.json();
  const sel = document.getElementById('invoiceClientId'), filter = document.getElementById('filterClient');
  sel.innerHTML = clients.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
  filter.innerHTML = '<option value="">جميع</option>' + clients.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
}
function viewInvoices(clientId) { document.getElementById('filterClient').value = clientId; switchTab('invoices'); loadInvoices(); }

// ========== الفواتير ==========
function addInvoiceItem() { currentInvoiceItems.push({ description: '', quantity: 1, unit_price: 0 }); renderInvoiceItems(); }
function renderInvoiceItems() {
  document.getElementById('invoiceItems').innerHTML = currentInvoiceItems.map((it,i) => `<div><input placeholder="وصف" value="${it.description}" onchange="updateItem(${i},'description',this.value)"><input type="number" placeholder="كمية" value="${it.quantity}" onchange="updateItem(${i},'quantity',this.value)"><input type="number" step="0.1" placeholder="سعر" value="${it.unit_price}" onchange="updateItem(${i},'unit_price',this.value)"><button onclick="removeItem(${i})">❌</button></div>`).join('');
}
window.updateItem = (i,f,v) => { currentInvoiceItems[i][f] = (f==='quantity'||f==='unit_price')?parseFloat(v):v; };
window.removeItem = (i) => { currentInvoiceItems.splice(i,1); renderInvoiceItems(); };
async function createInvoice() {
  const client_id = document.getElementById('invoiceClientId').value;
  if (!client_id) return alert('اختر عميلاً');
  const subtotal = currentInvoiceItems.reduce((s,i)=>s+(i.quantity*i.unit_price),0);
  const discount = parseFloat(document.getElementById('invoiceDiscount').value)||0;
  const taxPct = parseFloat(document.getElementById('invoiceTax').value)||0;
  const tax = subtotal*(taxPct/100);
  const total = subtotal - discount + tax;
  const notes = document.getElementById('invoiceNotes').value;
  await fetchAPI(`${API}/invoices`, { method: 'POST', body: JSON.stringify({ client_id, items: currentInvoiceItems, subtotal, discount, tax, total, notes }) });
  currentInvoiceItems = []; renderInvoiceItems(); loadInvoices(); switchTab('invoices');
}
async function loadInvoices() {
  const clientId = document.getElementById('filterClient').value;
  const url = clientId ? `${API}/invoices?client_id=${clientId}` : `${API}/invoices`;
  const res = await fetchAPI(url);
  const invoices = await res.json();
  document.getElementById('invoicesList').innerHTML = invoices.map(inv => `<div class="invoice-card"><strong>${inv.invoice_number}</strong> - ${inv.clients?.name}<br>💰$${inv.total}<br><button onclick="exportPDF('${inv.id}')">📄PDF</button><button onclick="deleteInvoice('${inv.id}')">🗑️</button><button onclick="sendWhatsApp('${inv.id}')">📲واتساب</button></div>`).join('');
}
async function deleteInvoice(id) { if (confirm('حذف؟')) { await fetchAPI(`${API}/invoices/${id}`, { method: 'DELETE' }); loadInvoices(); } }
async function exportPDF(invoiceId) {
  const res = await fetchAPI(`${API}/invoices`);
  const invoices = await res.json();
  const inv = invoices.find(i => i.id === invoiceId);
  if (!inv) return;
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  doc.text(`فاتورة: ${inv.invoice_number}`,20,20);
  doc.text(`العميل: ${inv.clients?.name}`,20,30);
  let y=50;
  inv.items.forEach((it,i)=> { doc.text(`${i+1}. ${it.description} - ${it.quantity} x $${it.unit_price}`,20,y); y+=10; });
  doc.text(`الإجمالي: $${inv.total}`,20,y+10);
  doc.save(`${inv.invoice_number}.pdf`);
}
async function sendWhatsApp(invoiceId) {
  const res = await fetchAPI(`${API}/invoices`);
  const invoices = await res.json();
  const inv = invoices.find(i => i.id === invoiceId);
  if (!inv || !inv.clients?.phone) return alert('لا يوجد رقم');
  const msg = `فاتورة PowerFlow%0A${inv.invoice_number}%0Aالإجمالي: $${inv.total}`;
  window.open(`https://wa.me/${inv.clients.phone}?text=${msg}`, '_blank');
}

// ========== الأسعار ==========
async function loadPricing() {
  const res = await fetchAPI(`${API}/pricing`);
  const data = await res.json();
  document.getElementById('pricingList').innerHTML = data.map(p => `<div>${p.service_name} : $${p.price} <button onclick="deletePricing(${p.id})">🗑️</button></div>`).join('');
}
async function savePricing() {
  const service_name = document.getElementById('serviceName').value;
  const price = parseFloat(document.getElementById('servicePrice').value);
  await fetchAPI(`${API}/pricing`, { method: 'POST', body: JSON.stringify({ service_name, price }) });
  loadPricing();
}
async function deletePricing(id) { await fetchAPI(`${API}/pricing/${id}`, { method: 'DELETE' }); loadPricing(); }

// ========== الإعدادات ==========
async function loadAISettings() { /* يمكن تحميلها من localStorage أو API */ }
async function saveAISettings() { alert('المفاتيح تُحفظ في .env يدوياً'); }
async function checkCloudStatus() {
  const res = await fetchAPI(`${API}/status`);
  const data = await res.json();
  document.getElementById('cloudStatus').innerText = data.connected ? '✅ متصل' : '❌ غير متصل';
}
async function syncWithCloud() {
  if (!confirm('رفع البيانات المحلية إلى السحابة؟')) return;
  await fetchAPI(`${API}/sync`, { method: 'POST' });
  alert('تمت المزامنة');
  checkCloudStatus();
}

window.switchTab = switchTab;
window.saveClient = saveClient;
window.deleteClient = deleteClient;
window.addInvoiceItem = addInvoiceItem;
window.createInvoice = createInvoice;
window.deleteInvoice = deleteInvoice;
window.exportPDF = exportPDF;
window.sendWhatsApp = sendWhatsApp;
window.savePricing = savePricing;
window.deletePricing = deletePricing;
window.saveAISettings = saveAISettings;
window.syncWithCloud = syncWithCloud;
window.logout = logout;
window.viewInvoices = viewInvoices;

// بدء التشغيل
switchTab('clients');
