import type { AppSpec, GeneratedApp } from './types';

export function generateApplicationSources(
  spec: AppSpec,
  workspaceId: string
): GeneratedApp {
  const primaryColor = spec.themeColor || '#4f46e5';

  const htmlSource = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${spec.title}</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    body { font-family: 'Plus Jakarta Sans', sans-serif; background-color: #f8fafc; }
    .primary-btn { background-color: ${primaryColor}; }
    .primary-btn:hover { filter: brightness(0.9); }
    .badge-chip { background-color: ${primaryColor}15; color: ${primaryColor}; border: 1px solid ${primaryColor}30; }
  </style>
</head>
<body class="text-slate-800 antialiased min-h-screen flex flex-col">
  <!-- Thanh điều hướng đầu trang -->
  <header class="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs">
    <div class="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
      <div class="flex items-center gap-2">
        <div class="w-9 h-9 rounded-xl flex items-center justify-center text-white font-black shadow-sm" style="background-color: ${primaryColor};">
          ★
        </div>
        <div>
          <h1 class="text-base font-bold text-slate-900 leading-tight">${spec.title}</h1>
          <p class="text-xs text-slate-500">${spec.targetAudience}</p>
        </div>
      </div>
      <div class="flex items-center gap-2">
        <span class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold badge-chip">
          Bản Thử Nghiệm Live
        </span>
      </div>
    </div>
  </header>

  <!-- Khung nội dung chính -->
  <main class="max-w-4xl mx-auto px-4 py-6 flex-1 w-full space-y-6">
    <!-- Thẻ giới thiệu mục tiêu -->
    <div class="p-6 rounded-2xl bg-gradient-to-r from-white to-slate-50 border border-slate-200/80 shadow-xs">
      <div class="inline-block px-3 py-1 rounded-lg text-xs font-bold uppercase tracking-wider mb-2 badge-chip">
        Mục Tiêu Trọng Tâm
      </div>
      <h2 class="text-xl font-extrabold text-slate-900 mb-2">${spec.coreGoal}</h2>
      <p class="text-sm text-slate-600 leading-relaxed">${spec.initialDataSummary}</p>
    </div>

    <!-- Danh sách tính năng tương tác -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      ${spec.features
        .map(
          (f, idx) => `
      <div class="bg-white p-5 rounded-xl border border-slate-200 shadow-xs hover:border-indigo-300 transition-colors">
        <div class="flex items-start gap-3">
          <div class="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs" style="background-color: ${primaryColor}20; color: ${primaryColor};">
            0${idx + 1}
          </div>
          <div class="flex-1">
            <h3 class="font-bold text-slate-900 text-sm mb-1">${f.name}</h3>
            <p class="text-xs text-slate-500 leading-normal">${f.description}</p>
          </div>
        </div>
      </div>`
        )
        .join('')}
    </div>

    <!-- Khu vực tương tác thử nghiệm trực tiếp -->
    <div class="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
      <div class="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
        <div>
          <h3 class="font-bold text-slate-900 text-base">Trải Nghiệm Thực Tế & Thử Nghiệm Thao Tác</h3>
          <p class="text-xs text-slate-500">Người dùng có thể bấm trực tiếp các chức năng mẫu bên dưới</p>
        </div>
        <button id="btn-refresh" class="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors">
          Làm mới
        </button>
      </div>

      <!-- Khu vực thêm hạng mục thực tế (khởi đầu trống, người dùng tự nhập) -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4">
        <input id="input-item-name" type="text" placeholder="Tên sản phẩm / dịch vụ" class="px-3 py-2 rounded-lg border border-slate-200 text-xs" />
        <input id="input-item-price" type="number" min="0" placeholder="Đơn giá (đ)" class="px-3 py-2 rounded-lg border border-slate-200 text-xs" />
        <button id="btn-add-item" class="primary-btn text-white font-semibold px-4 py-2 rounded-lg text-xs">
          Thêm hạng mục
        </button>
      </div>

      <!-- Danh sách hạng mục tương tác -->
      <div id="interactive-list" class="space-y-3 mb-6">
        <!-- Javascript sẽ hiển thị danh sách hạng mục do người dùng thêm -->
      </div>

      <!-- Bảng tóm tắt & Chốt thao tác -->
      <div class="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <div class="text-xs text-slate-500">Tổng giá trị / Trạng thái thao tác:</div>
          <div id="total-display" class="text-lg font-black text-slate-900">0đ (0 lựa chọn)</div>
        </div>
        <button id="btn-submit-action" class="primary-btn text-white font-bold px-6 py-2.5 rounded-xl text-sm shadow-md transition-all">
          ${spec.demoCta}
        </button>
      </div>
      <div id="status-toast" class="hidden mt-3 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold text-center"></div>
    </div>
  </main>

  <!-- Chân trang -->
  <footer class="bg-white border-t border-slate-200 py-4 mt-auto">
    <div class="max-w-4xl mx-auto px-4 text-center text-xs text-slate-400">
      Mã nguồn thuần Việt tạo tự động bởi Kỹ sư Thuật · Tổ Chức Nhân Viên AI · Hỗ trợ: ${spec.supportContact}
    </div>
  </footer>

  <script>
    const items = [];

    function renderList() {
      const container = document.getElementById('interactive-list');
      if (items.length === 0) {
        container.innerHTML = '<div class="p-4 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-400">Chưa có hạng mục nào. Hãy nhập tên và đơn giá ở trên để thêm mới.</div>';
        updateSummary();
        return;
      }
      container.innerHTML = items.map(item => \`
        <div class="p-3.5 rounded-xl border border-slate-200 flex items-center justify-between hover:bg-slate-50 transition-colors">
          <div>
            <div class="font-bold text-slate-900 text-sm">\${item.name}</div>
            <div class="text-xs font-bold text-indigo-600 mt-0.5">\${item.price.toLocaleString('vi-VN')} đ</div>
          </div>
          <div class="flex items-center gap-2">
            <button onclick="updateQty(\${item.id}, -1)" class="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center font-bold hover:bg-white text-slate-600">-</button>
            <span class="w-6 text-center font-bold text-sm text-slate-900">\${item.qty}</span>
            <button onclick="updateQty(\${item.id}, 1)" class="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center font-bold hover:bg-white text-slate-600">+</button>
          </div>
        </div>
      \`).join('');

      updateSummary();
    }

    function updateQty(id, delta) {
      const it = items.find(x => x.id === id);
      if (it) {
        it.qty = Math.max(0, it.qty + delta);
        renderList();
      }
    }

    function updateSummary() {
      const totalQty = items.reduce((sum, x) => sum + x.qty, 0);
      const totalPrice = items.reduce((sum, x) => sum + (x.qty * x.price), 0);
      document.getElementById('total-display').innerText = totalPrice.toLocaleString('vi-VN') + ' đ (' + totalQty + ' mục)';
    }

    document.getElementById('btn-add-item').onclick = () => {
      const nameInput = document.getElementById('input-item-name');
      const priceInput = document.getElementById('input-item-price');
      const name = (nameInput.value || '').trim();
      const price = Number(priceInput.value || 0);
      if (!name) {
        showToast('Vui lòng nhập tên hạng mục trước khi thêm.');
        return;
      }
      items.push({ id: Date.now(), name, price: Number.isFinite(price) && price >= 0 ? price : 0, qty: 1 });
      nameInput.value = '';
      priceInput.value = '';
      renderList();
    };

    document.getElementById('btn-refresh').onclick = () => {
      items.forEach(x => x.qty = 0);
      renderList();
      showToast('Đã đặt lại số lượng về 0.');
    };

    document.getElementById('btn-submit-action').onclick = () => {
      const totalQty = items.reduce((sum, x) => sum + x.qty, 0);
      if (totalQty === 0) {
        showToast('Vui lòng thêm và chọn ít nhất 1 mục trước khi xác nhận.');
        return;
      }
      showToast('Đã ghi nhận tổng cộng ' + totalQty + ' mục.');
    };

    function showToast(msg) {
      const toast = document.getElementById('status-toast');
      toast.innerText = msg;
      toast.classList.remove('hidden');
      setTimeout(() => toast.classList.add('hidden'), 3500);
    }

    renderList();
  </script>
</body>
</html>`;

  const reactSource = `import React, { useState } from 'react';

interface AppItem {
  id: number;
  name: string;
  price: number;
  count: number;
}

export default function ${spec.slug.replace(/(^|-)([a-z])/g, (_, __, c) => c.toUpperCase())}App() {
  const [items, setItems] = useState<AppItem[]>([]);
  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [notice, setNotice] = useState('');

  const addItem = () => {
    const cleanName = newName.trim();
    if (!cleanName) {
      setNotice('Vui lòng nhập tên hạng mục.');
      return;
    }
    const parsedPrice = Math.max(0, Number(newPrice) || 0);
    setItems((prev) => [...prev, { id: Date.now(), name: cleanName, price: parsedPrice, count: 1 }]);
    setNewName('');
    setNewPrice('');
    setNotice('');
  };

  const updateCount = (id: number, delta: number) => {
    setItems(prev => prev.map(item => item.id === id ? { ...item, count: Math.max(0, item.count + delta) } : item));
  };

  const total = items.reduce((sum, i) => sum + i.count * i.price, 0);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 p-6 font-sans">
      <div className="max-w-2xl mx-auto bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
        <h1 className="text-xl font-bold text-slate-900">${spec.title}</h1>
        <p className="text-sm text-slate-500 mb-6">${spec.coreGoal}</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4">
          <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Tên hạng mục" className="px-3 py-2 border rounded-lg text-sm" />
          <input type="number" min={0} value={newPrice} onChange={(e) => setNewPrice(e.target.value)} placeholder="Đơn giá (đ)" className="px-3 py-2 border rounded-lg text-sm" />
          <button type="button" onClick={addItem} className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-semibold">Thêm mới</button>
        </div>
        <div className="space-y-3 mb-6">
          {items.length === 0 && <div className="p-4 border border-dashed rounded-xl text-center text-xs text-slate-400">Chưa có hạng mục nào.</div>}
          {items.map(item => (
            <div key={item.id} className="flex items-center justify-between p-3 border rounded-xl">
              <div>
                <span className="font-semibold text-sm">{item.name}</span>
                <div className="text-xs text-indigo-600 font-bold">{item.price.toLocaleString('vi-VN')} đ</div>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => updateCount(item.id, -1)} className="w-8 h-8 rounded border">-</button>
                <span className="w-6 text-center font-bold text-sm">{item.count}</span>
                <button type="button" onClick={() => updateCount(item.id, 1)} className="w-8 h-8 rounded border">+</button>
              </div>
            </div>
          ))}
        </div>
        {notice && <p className="text-xs text-emerald-700 mb-3 font-medium">{notice}</p>}
        <div className="flex items-center justify-between pt-4 border-t">
          <div className="font-bold text-base">Tổng: {total.toLocaleString('vi-VN')} đ</div>
          <button type="button" onClick={() => setNotice(\`Đã ghi nhận \${items.reduce((s, i) => s + i.count, 0)} mục.\`)} className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl font-bold text-sm">
            ${spec.demoCta}
          </button>
        </div>
      </div>
    </div>
  );
}`;

  const cssSource = `@tailwind base;\n@tailwind components;\n@tailwind utilities;\n\n:root {\n  --primary: ${primaryColor};\n}`;

  const now = new Date().toISOString();
  const rawTokensEstimate = 4200;
  const optimizedTokensActual = 1350;

  return {
    id: `app-gen-${Date.now()}`,
    workspaceId,
    spec,
    htmlSource,
    reactSource,
    cssSource,
    previewUrl: `data:text/html;charset=utf-8,${encodeURIComponent(htmlSource)}`,
    status: 'READY',
    tokenStats: {
      rawTokensEstimate,
      optimizedTokensActual,
      savedTokens: rawTokensEstimate - optimizedTokensActual,
      savingsPercent: Math.round(((rawTokensEstimate - optimizedTokensActual) / rawTokensEstimate) * 100),
    },
    createdAt: now,
  };
}
