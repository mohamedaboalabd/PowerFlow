document.getElementById('showProfileBtn')?.addEventListener('click', () => {
  document.getElementById('profileDetails').classList.toggle('hidden');
});
document.getElementById('showStandardsBtn')?.addEventListener('click', () => {
  document.getElementById('standardsDetails').classList.toggle('hidden');
});

const serviceDetails = {
  electricity: 'تركيب نقاط كهرباء (سطح/جدران) - تمديد الأسلاك - ديكورات - أنظمة 12V/220V - فحص أعطال',
  water: 'تمديد شبكات المياه - تركيب خزانات - تركيب مضخات - كشف تسريبات',
  sewage: 'تنفيذ شبكات صرف صحي منزلية وخارجية - تركيب الإكسسوارات',
  cctv: 'تركيب أنظمة مراقبة داخلية وخارجية - إعداد سيرفرات وتخزين',
  heating: 'تنفيذ تدفئة مركزية مخفية وظاهرة - وفق المخططات الأوروبية',
  solar: 'تركيب أنظمة طاقة شمسية وهوائية - أنظمة تسخين مياه بالطاقة'
};
document.querySelectorAll('.service-card').forEach(card => {
  card.addEventListener('click', () => {
    const service = card.getAttribute('data-service');
    alert(serviceDetails[service] || 'تفاصيل الخدمة قريباً');
  });
});

async function sendAIMessage() {
  const msg = document.getElementById('aiMessage').value.trim();
  if (!msg) return;
  const out = document.getElementById('aiResponse');
  out.innerHTML = '⏳ جاري التفكير...';
  try {
    const token = localStorage.getItem('token') || '';
    const res = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: msg })
    });
    const data = await res.json();
    out.innerHTML = `<strong>🤖 المساعد:</strong> ${data.reply}`;
  } catch { out.innerHTML = '❌ خطأ في الاتصال.'; }
}

async function estimateProject() {
  const msg = document.getElementById('aiMessage').value.trim();
  if (!msg) return alert('صف مشروعك أولاً');
  const out = document.getElementById('aiResponse');
  out.innerHTML = '⏳ جاري حساب التكلفة...';
  try {
    const token = localStorage.getItem('token') || '';
    const res = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: `احسب تكلفة تقريبية بالدولار للمشروع: ${msg}. استخدم الأسعار النموذجية.` })
    });
    const data = await res.json();
    out.innerHTML = `<strong>📊 تقدير:</strong> ${data.reply}`;
  } catch { out.innerHTML = '❌ خطأ في الاتصال.'; }
}

document.getElementById('aiImageInput')?.addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async (ev) => {
    const out = document.getElementById('aiResponse');
    out.innerHTML = '🔬 جاري تحليل الصورة...';
    try {
      const token = localStorage.getItem('token') || '';
      const res = await fetch('/api/ai/analyze-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ imageBase64: ev.target.result, prompt: 'حلل هذه الصورة وقدم تشخيصاً هندسياً.' })
      });
      const data = await res.json();
      out.innerHTML = `<strong>🖼️ تحليل الصورة:</strong> ${data.result || data.error}`;
    } catch { out.innerHTML = '❌ فشل التحليل.'; }
  };
  reader.readAsDataURL(file);
});

function sendEmergency() {
  const name = document.getElementById('emergName').value || 'غير محدد';
  const phone = document.getElementById('emergPhone').value || '';
  const desc = document.getElementById('emergDesc').value || 'طوارئ';
  const text = `من: ${name}%0Aالرقم: ${phone}%0A%0Aإلى: PowerFlow%0Aوصف المشكلة:%0A${desc}%0A%0Aالتاريخ: ${new Date().toLocaleString('ar-SY')}`;
  window.open(`https://wa.me/963956150093?text=${text}`, '_blank');
}

window.sendAIMessage = sendAIMessage;
window.estimateProject = estimateProject;
window.sendEmergency = sendEmergency;
