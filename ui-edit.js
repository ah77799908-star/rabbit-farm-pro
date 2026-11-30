/* ui-edit.js — تعديل أي سجل اتكتب غلط (تزاوج، ولادة، بيع، دفعة، حقنة، دواء، تحصين، علف، نافق) */
(function (root) {
  'use strict';
  var Core = root.Core, Store = root.Store, UI = root.UI;
  var esc = Core.esc, fmt = Core.fmt, num = Core.num, today = Core.today, V = function (id) { return UI.V(id); };
  var S = function () { return Store.S; };
  function find(coll, id) { return (S()[coll] || []).find(function (x) { return x.id === id; }); }
  function doeOpts() {
    return (S().does || []).slice().sort(function (a, b) { return String(a.num).localeCompare(String(b.num), undefined, { numeric: true }); })
      .map(function (d) { return [d.id, d.num + (d.out ? ' (خارج الخدمة)' : '')]; });
  }
  function buckOpts() {
    var a = (S().bucks || []).map(function (b) { return [b.id, b.num + (b.out ? ' (خارج الخدمة)' : '')]; });
    return a.length ? a : [['', '—']];
  }
  function btns(fn, id) {
    return '<div class="acts"><button class="btn" onclick="UI.' + fn + '(\'' + id + '\')">حفظ التعديل</button>' +
      '<button class="btn s" onclick="UI.closeS()">إلغاء</button></div>';
  }
  function done() { Store.save(); UI.closeS(); UI.render(); UI.toast('تم التعديل'); }
  UI.editBtn = function (fn, id) {
    return '<button class="btn s sm" onclick="UI.' + fn + '(\'' + id + '\')">✏️</button> ';
  };

  /* تزاوج (وفيه نتيجة الجس) */
  UI.matingEdit = function (id) {
    var m = find('matings', id); if (!m) return;
    UI.sheet('✏️ تعديل التزاوج',
      UI.select('الأنثى', 'f1', doeOpts(), m.doe) +
      UI.select('الذكر', 'f2', buckOpts(), m.buck) +
      UI.field('التاريخ', 'f3', 'date', m.date) +
      UI.select('الحالة / نتيجة الجس', 'f4', [['pending', 'منتظرة'], ['pregnant', 'حامل (جس إيجابي)'], ['born', 'ولدت'], ['failed', 'فشلت / جس سلبي']], m.result) +
      btns('saveMatingEdit', id));
  };
  UI.saveMatingEdit = function (id) {
    var m = find('matings', id); if (!m || !V('f3')) return UI.toast('اختار التاريخ');
    m.doe = V('f1'); m.buck = V('f2'); m.date = V('f3'); m.result = V('f4'); done();
  };

  /* ولادة */
  UI.birthEdit = function (id) {
    var b = find('births', id); if (!b) return;
    UI.sheet('✏️ تعديل الولادة',
      UI.select('الأنثى', 'f1', doeOpts(), b.doe) +
      UI.field('تاريخ الولادة', 'f2', 'date', b.date) +
      UI.field('عدد الأحياء', 'f3', 'number', b.alive) +
      UI.field('عدد النافق', 'f4', 'number', b.dead || 0) +
      UI.field('ملاحظات', 'f5', 'text', b.note || '') +
      (b.weaned ? '<div class="m">الولادة دي اتفطمت، تعديل العدد مش بيغير دفعة الفطام. عدّل الدفعة من تبويب الدفعات.</div>' : '') +
      btns('saveBirthEdit', id));
  };
  UI.saveBirthEdit = function (id) {
    var b = find('births', id); if (!b || !V('f2')) return UI.toast('اختار التاريخ');
    var a = +V('f3') || 0, x = +V('f4') || 0;
    if (a + x === 0) return UI.toast('اكتب عدد الصغار');
    b.doe = V('f1'); b.date = V('f2'); b.alive = a; b.dead = x; b.note = V('f5'); done();
  };

  /* بيع */
  UI.saleEdit = function (id) {
    var x = find('sales', id); if (!x) return;
    var s = S(), custs = (s.custs || []).map(function (c) { return [c.id, c.name]; });
    UI.sheet('✏️ تعديل البيع',
      UI.field('التاريخ', 'f1', 'date', x.date) +
      UI.field('عدد الأرانب', 'f2', 'number', x.count) +
      UI.field('الوزن الإجمالي (كجم)', 'f6', 'number', x.weight || '', 'oninput="UI.calcSale()"') +
      UI.field('سعر الكيلو', 'f7', 'number', x.kilo || '', 'oninput="UI.calcSale()"') +
      UI.field('الإجمالي', 'f3', 'number', x.total) +
      UI.select('العميل', 'f4', [['', 'بيع نقدي / بدون عميل']].concat(custs), x.cust || '') +
      UI.select('الدفع', 'f5', [['1', 'مدفوع'], ['0', 'آجل']], x.paid === false ? '0' : '1') +
      '<div class="m">لو الإجمالي فاضي والوزن وسعر الكيلو مكتوبين يتحسب لوحده.</div>' +
      btns('saveSaleEdit', id));
  };
  UI.saveSaleEdit = function (id) {
    var x = find('sales', id); if (!x || !V('f1')) return UI.toast('اختار التاريخ');
    var c = +V('f2'); if (!c || c < 1) return UI.toast('اكتب عدد الأرانب');
    var w = +V('f6') || 0, k = +V('f7') || 0, total = +V('f3') || 0;
    if (!total && w && k) total = Math.round(w * k * 100) / 100;
    if (!total) return UI.toast('اكتب الإجمالي');
    if (x.batch) {
      var b = find('batches', x.batch);
      if (b) {
        var live = Core.batchLive(b) + (+x.count || 0);
        if (c > live) return UI.toast('الدفعة فيها ' + live + ' بس');
        b.sold = Math.max(0, (+b.sold || 0) - (+x.count || 0) + c);
        b.closed = Core.batchLive(b) === 0;
      }
    }
    x.date = V('f1'); x.count = c; x.weight = w; x.kilo = k; x.total = total;
    x.cust = V('f4'); x.paid = V('f5') === '1'; done();
  };

  /* دفعة عميل */
  UI.payEdit = function (id) {
    var p = find('payments', id); if (!p) return;
    UI.sheet('✏️ تعديل الدفعة',
      UI.field('التاريخ', 'f1', 'date', p.date) +
      UI.field('المبلغ', 'f2', 'number', p.amount) +
      UI.field('ملاحظات', 'f3', 'text', p.note || '') + btns('savePayEdit', id));
  };
  UI.savePayEdit = function (id) {
    var p = find('payments', id), a = +V('f2'); if (!p) return;
    if (!a || a <= 0) return UI.toast('اكتب المبلغ');
    p.date = V('f1') || p.date; p.amount = a; p.note = V('f3'); done();
  };

  /* حقنة */
  UI.injEdit = function (id) {
    var x = find('inj', id); if (!x) return;
    UI.sheet('✏️ تعديل الحقنة',
      UI.field('اسم الحقنة', 'f1', 'text', x.name) +
      UI.field('التاريخ', 'f3', 'date', x.date) +
      UI.field('الجرعة', 'f4', 'text', x.dose || '') +
      UI.field('موعد الجرعة الجاية', 'f5', 'date', x.next || '') +
      UI.field('ملاحظات', 'f6', 'text', x.note || '') +
      '<div class="m">الجهة (لمين) ثابتة. لو غلط احذفها وسجل من جديد.</div>' + btns('saveInjEdit', id));
  };
  UI.saveInjEdit = function (id) {
    var x = find('inj', id); if (!x) return;
    if (!V('f1')) return UI.toast('اكتب اسم الحقنة'); if (!V('f3')) return UI.toast('اختار التاريخ');
    x.name = V('f1'); x.date = V('f3'); x.dose = V('f4'); x.next = V('f5'); x.note = V('f6'); done();
  };

  /* دواء */
  UI.medEdit = function (id) {
    var x = find('meds', id); if (!x) return;
    var days = Core.medDays(x);
    UI.sheet('✏️ تعديل الدواء',
      UI.field('اسم الدواء', 'f1', 'text', x.name) +
      UI.field('تاريخ البدء', 'f3', 'date', x.date) +
      UI.field('الجرعة', 'f4', 'text', x.dose || '') +
      '<label>أيام الأسبوع</label><div class="chips wrap">' +
      Core.DAYS.map(function (d) {
        return '<label class="chk"><input type="checkbox" class="dk" value="' + d[0] + '"' + (days.indexOf(d[0]) >= 0 ? ' checked' : '') + '>' + d[1] + '</label>';
      }).join('') + '</div>' +
      UI.field('تاريخ الانتهاء', 'f5', 'date', x.end || '') +
      UI.field('ملاحظات', 'f6', 'text', x.note || '') + btns('saveMedEdit', id));
  };
  UI.saveMedEdit = function (id) {
    var x = find('meds', id); if (!x) return;
    if (!V('f1')) return UI.toast('اكتب اسم الدواء'); if (!V('f3')) return UI.toast('اختار التاريخ');
    var d = Array.prototype.slice.call(document.querySelectorAll('.dk:checked')).map(function (e) { return +e.value; });
    if (!d.length) return UI.toast('اختار يوم واحد على الأقل');
    x.name = V('f1'); x.date = V('f3'); x.dose = V('f4'); x.days = d; x.end = V('f5'); x.note = V('f6'); done();
  };

  /* تحصين تم */
  UI.vaxLogEdit = function (id) {
    var x = find('vaxLog', id); if (!x) return;
    UI.sheet('✏️ تعديل التحصين',
      UI.field('اسم التحصين', 'f2', 'text', x.name) +
      UI.field('التاريخ', 'f3', 'date', x.date) +
      UI.field('ملاحظات', 'f4', 'text', x.note || '') + btns('saveVaxLogEdit', id));
  };
  UI.saveVaxLogEdit = function (id) {
    var x = find('vaxLog', id); if (!x) return;
    if (!V('f2')) return UI.toast('اكتب اسم التحصين');
    x.name = V('f2'); x.date = V('f3') || x.date; x.note = V('f4'); done();
  };

  /* استهلاك علف */
  UI.feedLogEdit = function (id) {
    var x = find('feedLog', id); if (!x) return;
    UI.sheet('✏️ تعديل استهلاك العلف',
      UI.field('الكمية (كجم)', 'f2', 'number', x.kg) +
      UI.field('التاريخ', 'f3', 'date', x.date) +
      UI.field('ملاحظات', 'f4', 'text', x.note || '') +
      '<div class="m">لو غيرت الكمية، المخزون بيتظبط بالفرق.</div>' + btns('saveFeedLogEdit', id));
  };
  UI.saveFeedLogEdit = function (id) {
    var x = find('feedLog', id), kg = +V('f2'); if (!x) return;
    if (!kg || kg <= 0) return UI.toast('اكتب الكمية');
    var f = find('feed', x.feedId);
    if (f) {
      f.stockKg = Math.max(0, (+f.stockKg || 0) + (+x.kg || 0) - kg);
      x.cost = Math.round(kg * (+f.kgPrice || 0) * 100) / 100;
    }
    x.kg = kg; x.date = V('f3') || x.date; x.note = V('f4'); done();
  };

  /* نافق */
  UI.deathEdit = function (id) {
    var x = find('deaths', id); if (!x) return;
    UI.sheet('✏️ تعديل سجل النافق',
      UI.field('التاريخ', 'f1', 'date', x.date) +
      (x.kind === 'batch' ? UI.field('العدد', 'f2', 'number', x.count || 1) : '') +
      UI.field('السبب', 'f3', 'text', x.cause || '') + btns('saveDeathEdit', id));
  };
  UI.saveDeathEdit = function (id) {
    var x = find('deaths', id); if (!x) return;
    if (x.kind === 'batch') {
      var n = +V('f2'); if (!n || n < 1) return UI.toast('اكتب العدد');
      var b = find('batches', x.ref);
      if (b) {
        var diff = n - (+x.count || 1);
        if (diff > Core.batchLive(b)) return UI.toast('العدد أكبر من الموجود');
        b.dead = Math.max(0, (+b.dead || 0) + diff);
      }
      x.count = n;
    }
    x.date = V('f1') || x.date; x.cause = V('f3'); done();
  };
})(typeof window !== 'undefined' ? window : globalThis);
