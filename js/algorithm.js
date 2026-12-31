// ---------------- ترجمة المخطط إلى خوارزمية بالفرنسية ----------------

// تحويل رموز التعبير، دون المساس بالنصوص المكتوبة بين علامتي التنصيص
function frExpression(text) {
    return withoutPow(String(text).trim().replace(/;+$/, ""))
        .split(/("[^"]*"|'[^']*')/)
        .map((part, i) => i % 2 ? part : part
            .replace(/<>|!=/g, "≠")
            .replace(/>=/g, "≥")
            .replace(/<=/g, "≤")
            .replace(/==/g, "=")
            .replace(/&&|\bAND\b/gi, "ET")
            .replace(/\|\||\bOR\b/gi, "OU")
            .replace(/!|\bNOT\b/gi, "NON ")
            .replace(/%/g, " mod ")
            .replace(/\bfloor(?=\s*\()/gi, "ent")
            .replace(/\bsqrt\b/gi, "Sqrt")
            .replace(/،/g, ",")
            .replace(/[ \t]+/g, " "))
        .join("");
}

function buildAlgorithm() {
    const byId = new Map(nodes.map(n => [n.id, n]));
    const first = findStartNode();
    if (!first) throw new Error("لا توجد نقطة بداية في المخطط");

    const fail = (message, node) => {
        throw new Error(node ? `${message} (الشكل: «${getDisplayText(node).replace(/\n/g, " ")}»)` : message);
    };
    const edges = id => links.filter(l => l.from === id && byId.has(l.to));
    const port = (node, name) => {
        const link = edges(node.id).find(l => l.branch === name);
        if (!link) fail(`اربط المخرج «${name}» أولاً`, node);
        return link.to;
    };
    const successors = id => edges(id).map(l => l.to);

    // العناصر التي يمكن الوصول إليها من البداية
    const reach = [];
    (function visit(id) {
        if (reach.includes(id)) return;
        reach.push(id);
        successors(id).forEach(visit);
    })(first.id);

    // حساب المسيطرات (dominators) في اتجاه معيّن
    const EXIT = "exit";
    function dominators(all, root, previous) {
        const dom = new Map(all.map(id => [id, new Set(id === root ? [root] : all)]));
        let changed = true;
        while (changed) {
            changed = false;
            all.forEach(id => {
                if (id === root) return;
                const sets = previous(id).map(p => dom.get(p));
                const next = new Set(sets.length
                    ? [...sets[0]].filter(x => sets.every(s => s.has(x)))
                    : []);
                next.add(id);
                if (next.size !== dom.get(id).size) { dom.set(id, next); changed = true; }
            });
        }
        return dom;
    }

    const preds = id => reach.filter(p => successors(p).includes(id));
    const dom = dominators(reach, first.id, preds);
    const post = dominators([...reach, EXIT], EXIT,
        id => successors(id).length ? successors(id) : [EXIT]);

    // أقرب نقطة يلتقي فيها فرعا الشرط
    function joinOf(id) {
        const others = [...post.get(id)].filter(x => x !== id);
        const near = others.find(x => post.get(x).size === others.length);
        return near === EXIT ? null : near;
    }

    // الحلقات: كل سهم يعود إلى عنصر يسيطر عليه
    const loops = new Map();
    reach.forEach(u => successors(u).forEach(h => {
        if (!dom.get(u).has(h) || byId.get(h).type === "for") return;
        const loop = loops.get(h) || { body: new Set([h]), latches: [] };
        loop.latches.push(u);
        const stack = [u];
        while (stack.length) {
            const x = stack.pop();
            if (loop.body.has(x)) continue;
            loop.body.add(x);
            stack.push(...preds(x));
        }
        loops.set(h, loop);
    }));

    const lines = [];
    const variables = new Map();
    const done = new Set();
    const declare = (name, type) => {
        if (!variables.has(name) || type !== "Réel") variables.set(name, type);
    };
    const write = (depth, text) => lines.push("    ".repeat(depth) + text);
    const negate = c => `NON (${c})`;
    // العملية % (mod) تعمل مع Entier فقط
    const integersIn = text => {
        if (!/%|\bmod\b|\bdiv\b/i.test(text)) return;
        (text.replace(/"[^"]*"|'[^']*'/g, "").match(/[A-Za-z_\u0600-\u06FF][\w\u0600-\u06FF]*/g) || [])
            .filter(v => !/^(and|or|not|mod|div|et|ou|non)$/i.test(v))
            .forEach(v => declare(v, "Entier"));
    };

    function condition(node) {
        const text = node.text.trim();
        if (!text || text === "هل الشرط محقق؟") fail("اكتب الشرط داخل الشكل", node);
        integersIn(text);
        return frExpression(text);
    }

    function once(node) {
        if (done.has(node.id)) fail("المخطط غير مهيكل: تتقاطع فيه المسارات أو الحلقات", node);
        done.add(node.id);
    }

    function emit(id, stops, depth) {
        while (id !== null && id !== undefined && !stops.has(id)) {
            const node = byId.get(id);
            const loop = loops.get(id);

            if (loop && !done.has(id)) {
                const inside = successors(id).filter(x => loop.body.has(x));

                // حلقة «ما دام»: الشرط في بداية الحلقة
                if (node.type === "decision" && inside.length === 1) {
                    once(node);
                    const yes = port(node, "نعم"), no = port(node, "لا");
                    const stay = loop.body.has(yes);
                    write(depth, `Tantque ${stay ? condition(node) : negate(condition(node))} Faire`);
                    emit(stay ? yes : no, new Set([...stops, id]), depth + 1);
                    write(depth, "FinTantque;");
                    id = stay ? no : yes;
                    continue;
                }

                // حلقة «كرر ... حتى»: الشرط في نهاية الحلقة
                const latch = byId.get(loop.latches[0]);
                if (loop.latches.length === 1 && latch.type === "decision") {
                    const yes = port(latch, "نعم"), no = port(latch, "لا");
                    if (yes === id || no === id) {
                        write(depth, "Répéter");
                        loops.delete(id);
                        emit(id, new Set([...stops, latch.id]), depth + 1);
                        once(latch);
                        const c = condition(latch);
                        write(depth, `Jusqu'à ${yes === id ? negate(c) : c};`);
                        id = yes === id ? no : yes;
                        continue;
                    }
                }
                fail("تعذر التعرف على نوع الحلقة", node);
            }

            once(node);

            if (node.type === "decision") {
                const yes = port(node, "نعم"), no = port(node, "لا");
                const join = joinOf(id);
                const inner = new Set(stops);
                if (join !== null && join !== undefined) inner.add(join);
                let c = condition(node), a = yes, b = no;
                if (inner.has(a) && !inner.has(b)) { [a, b] = [b, a]; c = negate(c); }
                write(depth, `Si ${c} Alors`);
                emit(a, inner, depth + 1);
                if (!inner.has(b)) {
                    write(depth, "Sinon");
                    emit(b, inner, depth + 1);
                }
                write(depth, "FinSi;");
                id = join;
                continue;
            }

            if (node.type === "for") {
                const body = port(node, "جسم التكرار"), exit = port(node, "خروج");
                const step = Number(node.stepValue);
                declare(node.variable, "Entier");
                // المتغيرات المستعملة في حدود الحلقة صحيحة أيضاً
                (`${node.startValue} ${node.endValue} ${node.stepValue}`.match(/[A-Za-z_\u0600-\u06FF][\w\u0600-\u06FF]*/g) || [])
                    .filter(v => !/^(sqrt|ent|mod|div)$/i.test(v))
                    .forEach(v => declare(v, "Entier"));
                write(depth, `Pour ${node.variable} ← ${node.startValue} à ${node.endValue}` +
                    `${step === 1 ? "" : ` (pas = ${step})`} Faire`);
                emit(body, new Set([...stops, id]), depth + 1);
                write(depth, "FinPour;");
                id = exit;
                continue;
            }

            if (node.type === "input") {
                const content = getNodeContent(node);
                if (!content) fail("أكمل محتوى الإدخال أو الإخراج", node);
                if (node.ioType === "output") {
                    write(depth, `Écrire(${frExpression(content)});`);
                } else {
                    const names = content.split(/[,،]/).map(v => v.trim()).filter(Boolean);
                    names.forEach(n => declare(n, "Réel"));
                    write(depth, `Lire(${names.join(", ")});`);
                }
            } else if (node.type === "process") {
                const match = node.text.match(/^\s*([\w\u0600-\u06FF]+)\s*(?:←|<-|:=|=)\s*(.+?);*\s*$/);
                if (!match) fail("اكتب العملية بالشكل: B = A * 2", node);
                declare(match[1], /^["']/.test(match[2].trim()) ? "Chaîne de caractères" : "Réel");
                integersIn(match[2]);
                write(depth, `${match[1]} ← ${frExpression(match[2])};`);
            }

            id = successors(id)[0] ?? null;
        }
    }

    emit(first.id, new Set(), 1);

    const title = document.getElementById("projectName").value.trim();
    // نفس قاعدة Algo DZ: حروف وأرقام و _ فقط، ويبدأ بحرف
    const clean = title.replace(/\s+/g, "_").replace(/[^\p{L}\p{M}\p{N}_]/gu, "");
    const name = /^[\p{L}_]/u.test(clean) ? clean : "Exercice";

    const groups = {};
    variables.forEach((type, v) => (groups[type] = groups[type] || []).push(v));
    const declarations = Object.entries(groups).map(([type, list]) => `    ${list.join(", ")} : ${type};`);

    return [
        `Algorithme ${name}`,
        ...(declarations.length ? ["Variable", ...declarations] : []),
        "Début",
        ...lines,
        "Fin"
    ].join("\n");
}

// زر الترجمة ونافذة عرض الخوارزمية
(function () {
    const button = document.createElement("button");
    button.id = "algoBtn";
    button.type = "button";
    button.className = "btn";
    button.textContent = "ترجمة إلى خوارزمية";
    document.getElementById("newBtn").insertAdjacentElement("beforebegin", button);

    const modal = document.createElement("div");
    modal.id = "algoModal";
    modal.className = "modal-overlay hidden";
    modal.innerHTML = `<div class="modal-box">
      <div class="modal-header"><h2>الخوارزمية بالفرنسية</h2><button type="button" class="modal-close" aria-label="إغلاق">×</button></div>
      <div class="modal-body">
        <p id="algoError" role="alert"></p>
        <textarea id="algoText" spellcheck="false" aria-label="الخوارزمية"></textarea>
        <p class="property-help" id="algoNote">يمكنك تعديل النص قبل نسخه. راجع أنواع المتغيرات (Entier / Réel).</p>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-light" id="algoDownload">تنزيل ملف نصي</button>
        <button type="button" class="btn btn-primary" id="algoCopy">نسخ</button>
      </div></div>`;
    document.body.appendChild(modal);

    const output = modal.querySelector("#algoText");
    const error = modal.querySelector("#algoError");
    const close = () => modal.classList.add("hidden");

    button.addEventListener("click", () => {
        let text = "", message = "";
        try { text = buildAlgorithm(); }
        catch (e) { message = "تعذرت الترجمة: " + e.message; }
        output.value = text;
        output.rows = Math.min(20, Math.max(8, text.split("\n").length));
        error.textContent = message;
        [output, modal.querySelector("#algoNote"), modal.querySelector(".modal-actions")]
            .forEach(el => el.classList.toggle("hidden", !!message));
        modal.classList.remove("hidden");
    });
    modal.querySelector(".modal-close").addEventListener("click", close);
    modal.addEventListener("click", e => { if (e.target === modal) close(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape") close(); });

    modal.querySelector("#algoCopy").addEventListener("click", async () => {
        try { await navigator.clipboard.writeText(output.value); }
        catch { output.select(); document.execCommand("copy"); }
        setStatus("تم نسخ الخوارزمية");
        close();
    });
    modal.querySelector("#algoDownload").addEventListener("click", () => {
        const url = URL.createObjectURL(new Blob(["\ufeff" + output.value], { type: "text/plain;charset=utf-8" }));
        const a = document.createElement("a");
        a.href = url;
        a.download = (document.getElementById("projectName").value.trim() || "algorithme").replace(/[\\/:*?"<>|]/g, "_") + ".txt";
        a.click();
        URL.revokeObjectURL(url);
    });
})();
