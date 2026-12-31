const canvas = document.getElementById("canvas");
const svg = document.getElementById("connections");
const emptyHint = document.getElementById("emptyHint");
const statusText = document.getElementById("statusText");
const elementCount = document.getElementById("elementCount");
const propertiesEmpty = document.getElementById("propertiesEmpty");
const propertiesForm = document.getElementById("propertiesForm");
const nodeTextInput = document.getElementById("nodeText");
const nodeTypeInput = document.getElementById("nodeType");
const ioOptions = document.getElementById("ioOptions");
const ioTypeInput = document.getElementById("ioType");
const nodePreview = document.getElementById("nodePreview");
const conditionHint = document.getElementById("conditionHint");

let nodes = [];
let links = [];
let selectedId = null;
let selectedLinkId = null;
let nextId = 1;
let zoom = 1;
let drag = null;
let activeDropLink = null;
let draggedShapeType = null;
let execution = {
    running: false,
    currentId: null,
    nextId: null,
    variables: {},
    visited: new Set(),
    loops: {},
    timer: null
};
let connectMode = false;
let connectFrom = null;
let connectBranch = null;
let editingForNodeId = null;
let lastTap = null;

const typeNames = {
    start: "بداية / نهاية",
    process: "معالجة",
    input: "إدخال / إخراج",
    decision: "اختبار / شرط",
    for: "تكرار POUR"
};

// عناصر نافذة إعداد POUR
const forModal = document.getElementById("forModal");
const forVariableInput = document.getElementById("forVariable");
const forStartInput = document.getElementById("forStart");
const forEndInput = document.getElementById("forEnd");
const forStepInput = document.getElementById("forStep");

// خانات الحلقة تقبل أسماء المتغيرات: لوحة مفاتيح كاملة في الهاتف، حتى مع صفحة قديمة مخزنة
[forStartInput, forEndInput, forStepInput].forEach(input => {
    input.type = "text";
    input.inputMode = "text";
    input.dir = "ltr";
    input.autocomplete = "off";
    input.setAttribute("autocapitalize", "none");
    input.spellcheck = false;
});

function openForModal(node = null) {
    editingForNodeId = node ? node.id : null;

    forVariableInput.value = node?.variable || "i";
    forStartInput.value = node?.startValue ?? 1;
    forEndInput.value = node?.endValue ?? 10;
    forStepInput.value = node?.stepValue ?? 1;

    forModal.classList.remove("hidden");
}

function closeForModal() {
    forModal.classList.add("hidden");
    editingForNodeId = null;
}

document.getElementById("closeForModal")
    .addEventListener("click", closeForModal);

document.getElementById("cancelForBtn")
    .addEventListener("click", closeForModal);

document.getElementById("saveForBtn")
    .addEventListener("click", () => {

        const variable = forVariableInput.value.trim();
        const bound = input => {
            const text = input.value.trim().replace(/;+$/, "");
            return text !== "" && Number.isFinite(Number(text)) ? Number(text) : text;
        };
        const start = bound(forStartInput);
        const end = bound(forEndInput);
        const step = bound(forStepInput);

        if (!/^[a-zA-Z_\u0600-\u06FF][\w\u0600-\u06FF]*$/.test(variable)) {
            alert("اسم العداد غير صالح");
            return;
        }

        if (start === "" || end === "" || step === "") {
            alert("يرجى إدخال القيمة الابتدائية والنهائية والخطوة");
            return;
        }

        if (step === 0) {
            alert("قيمة الخطوة لا يمكن أن تكون صفراً");
            return;
        }

        let node = nodes.find(n => n.id === editingForNodeId);

        if (!node) {
            node = addNode(
                "for",
                220 + (nodes.length % 4) * 185,
                170 + (nodes.length % 5) * 115
            );
        }

        node.variable = variable;
        node.startValue = start;
        node.endValue = end;
        node.stepValue = step;

        node.text =
            `POUR ${variable} ← ${start} à ${end}\nPAS ${step}`;

        closeForModal();
        render();

        setStatus("تم إعداد تعليمة POUR بنجاح");
    });

function setStatus(message) { statusText.textContent = message; }

function nodeSize(node) {
    if (node.type === "decision") return { w: 120, h: 90 };
    if (node.type === "for") return { w: 160, h: 85 };
    return { w: 150, h: 62 };
}

// إذا كتب المستخدم القوسين بنفسه لا نكررهما
function withoutOuterParens(text) {
    const value = text.trim();
    if (!value.startsWith("(") || !value.endsWith(")")) return value;
    let depth = 0, quote = null;
    for (let i = 0; i < value.length; i++) {
        const c = value[i];
        if (quote) { if (c === quote) quote = null; }
        else if (c === '"' || c === "'") quote = c;
        else if (c === "(") depth++;
        else if (c === ")" && --depth === 0 && i < value.length - 1) return value;
    }
    return value.slice(1, -1).trim();
}

function getNodeContent(node) {
    if (typeof node.content === "string") {
        return withoutOuterParens(node.content);
    }

    const oldText = (node.text || "").trim();

    if (oldText === "إدخال / إخراج") {
        return "";
    }

    return withoutOuterParens(oldText.replace(/^(إقرأ|اقرأ|أقرأ|أكتب)\s*/i, ""));
}

function getDisplayText(node) {
    if (node.type === "for" && node.variable) {
        return `POUR ${node.variable} ← ${node.startValue} à ${node.endValue}\nPAS ${node.stepValue}`;
    }

    if (node.type !== "input") return node.text || "";

    const content = getNodeContent(node);
    const prefix = node.ioType === "output" ? "أكتب" : "إقرأ";

    // نعزل المحتوى حتى يُقرأ من اليسار إلى اليمين داخل القوسين
    const gap = content.length > 12 ? "\n" : " "; // المحتوى الطويل في سطر مستقل
    return content ? `${prefix}${gap}\u2066(${content})\u2069` : prefix;
}

function updateIONode(node) {
    if (node.type !== "input") return;

    const content = getNodeContent(node);
    const prefix = node.ioType === "output" ? "أكتب" : "إقرأ";

    node.text = content ? `${prefix} (${content})` : prefix;
}

function centerOf(node) {
    const s = nodeSize(node);
    return { x: node.x + s.w / 2, y: node.y + s.h / 2 };
}




function linkGeometry(link) {
    const a = nodes.find(n => n.id === link.from);
    const b = nodes.find(n => n.id === link.to);

    if (!a || !b) return null;

    const ac = centerOf(a);
    const bc = centerOf(b);
    const s = nodeSize(a);

    // سهم التكرار الفارغ: من أسفل POUR إلى يساره ثم يعود إلى أعلاه
    if (a === b) {
        const start = { x: a.x + 48, y: a.y + s.h };
        const end = { x: ac.x, y: a.y };
        const routeX = a.x - 46;
        return {
            start,
            end,
            routeX,
            routeY: a.y - 14,
            drop: start.y + 40,
            mid: { x: routeX, y: ac.y },
            returnRoute: true
        };
    }

    // مسار العودة إلى عنصر سابق في المخطط
    if (b.y < a.y) {
        const targetSize = nodeSize(b);

        const isDecisionBranch =
            a.type === "decision" && !!link.branch;

        const goLeft = isDecisionBranch
            ? link.branch === "نعم"
            : ac.x < bc.x;

        const start = isDecisionBranch
            ? {
                x: goLeft ? a.x : a.x + s.w,
                y: ac.y
            }
            : {
                x: ac.x,
                y: a.y + s.h
            };

        const end = {
            x: bc.x,
            y: b.y
        };

        // تمرير خط العودة خارج الشكلين
        const routeX = goLeft
            ? Math.min(a.x, b.x) - 50
            : Math.max(a.x + s.w, b.x + targetSize.w) + 50;

        const routeY = b.y - (b.type === "for" ? 14 : 30);

        return {
            start,
            end,
            routeX,
            routeY,
            // ننزل قليلاً قبل الانعطاف حتى لا يلتصق السهم بحافة الشكل
            drop: isDecisionBranch ? start.y : start.y + 24,
            mid: {
                x: routeX,
                y: (start.y + routeY) / 2
            },
            branchRoute: false,
            returnRoute: true
        };
    }

    // مخارج القرار: نعم يساراً ولا يميناً
    if (a.type === "decision" && link.branch) {
        const isLeft = link.branch === "نعم";

        const start = {
            x: isLeft ? a.x : a.x + s.w,
            y: ac.y
        };

        const end = { x: bc.x, y: b.y };
        const routeX = start.x + (isLeft ? -40 : 40);
        const routeY = Math.max(start.y + 35, end.y - 25);

        return {
            start,
            end,
            routeX,
            routeY,
            mid: {
                x: (routeX + end.x) / 2,
                y: routeY
            },
            branchRoute: true
        };
    }

    // مخارج POUR: كلاهما من الأسفل
    if (a.type === "for" && link.branch) {
        const isBody = link.branch === "جسم التكرار";

        const start = {
            x: a.x + (isBody ? 48 : 112),
            y: a.y + s.h
        };

        const end = {
            x: bc.x,
            y: b.y
        };

        const routeY = Math.max(
            start.y + 45,
            end.y - 30
        );

        return {
            start,
            end,
            routeX: start.x,
            routeY,
            mid: {
                x: (start.x + end.x) / 2,
                y: routeY
            },
            branchRoute: true
        };
    }

    // الروابط العادية: خروج من الأسفل ودخول من الأعلى
    const start = {
        x: ac.x,
        y: a.y + s.h
    };

    const end = {
        x: bc.x,
        y: b.y
    };

    const mid = {
        x: (start.x + end.x) / 2,
        y: (start.y + end.y) / 2
    };

    return { start, end, mid, branchRoute: false };
}




function drawDecisionBranches(node, edges) {
    if (edges.length !== 2) return false;

    // يجب أن يتجه الفرعان إلى نفس العنصر
    if (edges[0].to !== edges[1].to) return false;

    const target = nodes.find(n => n.id === edges[0].to);
    if (!target) return false;

    const s = nodeSize(node);
    const cx = node.x + s.w / 2;
    const cy = node.y + s.h / 2;

    // نقطتا الخروج من جانبي المعين
    const leftX = node.x - 42;
    const rightX = node.x + s.w + 42;

    const exitY = cy;

    // مستوى التقاء الفرعين
    const joinY = Math.max(
        cy + 42,
        target.y - 35
    );

    const targetX = target.x + nodeSize(target).w / 2;
    const targetY = target.y;

    const path = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "path"
    );

    path.setAttribute("d", `
        M ${node.x} ${exitY}
        L ${leftX} ${exitY}
        L ${leftX} ${joinY}
        L ${cx} ${joinY}
        L ${rightX} ${joinY}
        L ${rightX} ${exitY}
        L ${node.x + s.w} ${exitY}
        M ${cx} ${joinY}
        L ${cx} ${targetY}
        L ${targetX} ${targetY}
    `);

    path.setAttribute("class", "connection-line");
    path.setAttribute("marker-end", "url(#arrowhead)");
    svg.appendChild(path);

    // تسمية الفرعين
    const labels = [
        { text: "نعم", x: leftX, y: exitY - 8 },
        { text: "لا", x: rightX, y: exitY - 8 }
    ];

    labels.forEach(item => {
        const label = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "text"
        );

        label.setAttribute("x", item.x);
        label.setAttribute("y", item.y);
        label.setAttribute("text-anchor", "middle");
        label.setAttribute("class", "branch-label");
        label.textContent = item.text;

        svg.appendChild(label);
    });

    return true;
}

function createDefaultProject() {
    nodes = [
        { id: nextId++, type: "start", text: "بداية", x: 690, y: 100 },
        { id: nextId++, type: "start", text: "نهاية", x: 690, y: 470 }
    ];
    links = [{ id: 1, from: nodes[0].id, to: nodes[1].id }];
    selectedId = null;
    render();
    setStatus("مشروع جديد: اسحب شكلاً إلى نقطة الوصل لإدراجه");
}

function addNode(type, x, y) {
    const node = {
        id: nextId++,
        type,
        text:
            type === "start" ? "بداية / نهاية" :
                type === "process" ? "عملية" :
                    type === "input" ? "إدخال / إخراج" :
                        type === "decision" ? "هل الشرط محقق؟" :
                            type === "for" ? "POUR" : "",
        x,
        y
    };

    if (type === "for") {
        node.variable = "i";
        node.startValue = 1;
        node.endValue = 10;
        node.stepValue = 1;
    }

    nodes.push(node);
    if (type === "input") {
        node.ioType = "input";
        node.content = "";
        node.text = "إقرأ";
    }
    selectedId = node.id;

    return node;
}

// كل حلقة POUR لها سهم تكرار يخرج منها ويعود إليها ما دام جسمها فارغاً
function ensureLoops() {
    nodes.filter(n => n.type === "for").forEach(n => {
        if (!links.some(l => l.from === n.id && l.branch === "جسم التكرار")) {
            links.push({ id: Date.now() + Math.random(), from: n.id, to: n.id, branch: "جسم التكرار" });
        }
    });
}

const isSelfLoop = link => link.from === link.to;

function render() {
    ensureLoops();
    canvas.querySelectorAll(
        ".node, .insert-point, .decision-port, .for-port"
    ).forEach(el => el.remove());
    svg.innerHTML = `<defs><marker id="arrowhead" markerWidth="12" markerHeight="10" refX="11" refY="5" orient="auto" markerUnits="userSpaceOnUse"><polygon points="0 0, 12 5, 0 10" fill="#3b4a6b"></polygon></marker></defs>`;


    const processedDecisionLinks = new Set();


    links.forEach(link => {
        const g = linkGeometry(link);
        if (!g) return;

        const path = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "path"
        );

        if (g.returnRoute) {
            path.setAttribute("d", `
        M ${g.start.x} ${g.start.y}
        L ${g.start.x} ${g.drop}
        L ${g.routeX} ${g.drop}
        L ${g.routeX} ${g.routeY}
        L ${g.end.x} ${g.routeY}
        L ${g.end.x} ${g.end.y}
    `);
        } else if (g.branchRoute) {
            path.setAttribute("d", `
            M ${g.start.x} ${g.start.y}
            L ${g.routeX} ${g.start.y}
            L ${g.routeX} ${g.routeY}
            L ${g.end.x} ${g.routeY}
            L ${g.end.x} ${g.end.y}
        `);
        } else {
            path.setAttribute("d", `
            M ${g.start.x} ${g.start.y}
            L ${g.start.x} ${g.mid.y}
            L ${g.end.x} ${g.mid.y}
            L ${g.end.x} ${g.end.y}
        `);
        }

        path.setAttribute("class", "connection-line");
        path.setAttribute("marker-end", "url(#arrowhead)");

        // مسار شفاف عريض لتسهيل النقر على السهم
        const hit = path.cloneNode();
        hit.setAttribute("class", "connection-hit");
        hit.removeAttribute("marker-end");

        if (link.id === selectedLinkId) {
            path.classList.add("is-selected");
        }

        // تحديد السهم عند الضغط عليه
        hit.addEventListener("click", event => {
            event.stopPropagation();

            if (connectMode) return;

            selectedLinkId = link.id;
            selectedId = null;

            setStatus("تم تحديد السهم. اضغط على حذف العنصر المحدد.");

            render();
        });

        svg.appendChild(path);
        svg.appendChild(hit);

        // تسمية فرع القرار
        if (link.branch && nodes.find(n => n.id === link.from).type !== "for") {
            const label = document.createElementNS(
                "http://www.w3.org/2000/svg",
                "text"
            );

            label.setAttribute("x", String(g.mid.x));
            label.setAttribute("y", String(g.mid.y - 16));
            label.setAttribute("text-anchor", "middle");
            label.setAttribute("class", "branch-label");
            label.textContent = link.branch;

            svg.appendChild(label);
        }

        // نقطة إدراج شكل على الرابط
        const point = document.createElement("div");
        point.className = "insert-point";
        point.title = "اسحب شكلاً من القائمة لإدراجه هنا";
        point.style.left = `${g.mid.x}px`;
        point.style.top = `${g.mid.y}px`;
        point.dataset.linkId = link.id;

        point.addEventListener("dragover", event => {
            event.preventDefault();
            point.classList.add("drop-ready");
            activeDropLink = link.id;
        });

        point.addEventListener("dragleave", () => {
            point.classList.remove("drop-ready");
        });

        point.addEventListener("drop", event => {
            event.preventDefault();
            const type =
                event.dataTransfer.getData("shape-type") || draggedShapeType;

            if (type) insertNodeIntoLink(link.id, type);
        });

        point.addEventListener("click", () => {
            setStatus("اسحب شكلاً من القائمة الجانبية إلى هذه النقطة");
        });

        canvas.appendChild(point);
    });


    nodes.forEach(node => {
        const el = document.createElement("div");
        el.className = `node ${node.type}`;
        if (node.id === selectedId) el.classList.add("selected");
        if (node.id === execution.currentId) el.classList.add("executing");
        if (execution.visited.has(node.id)) el.classList.add("visited");
        if (connectFrom === node.id) el.classList.add("connect-first");
        el.dataset.id = node.id;
        el.textContent = getDisplayText(node);
        el.style.left = `${node.x}px`;
        el.style.top = `${node.y}px`;
        el.addEventListener("pointerdown", startDrag);
        el.addEventListener("click", event => {
            event.stopPropagation();
            selectedLinkId = null;

            if (connectMode) {

                if (connectFrom !== null && connectFrom !== node.id) {
                    const source = nodes.find(n => n.id === connectFrom);
                    const branch = connectBranch || "";

                    if (
                        source &&
                        (source.type === "decision" || source.type === "for") &&
                        !branch
                    ) {
                        setStatus("اختر نقطة الخروج المناسبة من الشكل أولاً.");
                        return;
                    }

                    if (source && branch && links.some(l =>
                        l.from === source.id && l.branch === branch && !isSelfLoop(l)
                    )) {
                        setStatus("هذا المخرج مرتبط بالفعل.");
                        return;
                    }


                    // حذف الرابط القديم غير المشروط عند ربط أحد فرعي القرار
                    if (source && source.type === "decision" && branch) {
                        links = links.filter(link =>
                            !(link.from === source.id && !link.branch)
                        );
                    }

                    // الربط الجديد بمخرج التكرار يعوّض سهم التكرار الفارغ
                    links = links.filter(link => !(
                        link.from === connectFrom && isSelfLoop(link) && link.branch === branch
                    ));

                    // إضافة الرابط الجديد
                    links.push({
                        id: Date.now() + Math.random(),
                        from: connectFrom,
                        to: node.id,
                        branch
                    });


                    connectMode = false;
                    connectFrom = null;
                    connectBranch = null;

                    document.getElementById("connectBtn")
                        .classList.remove("active");

                    setStatus("تم ربط العنصرين بنجاح");

                } else if (connectFrom === null) {

                    if (node.type === "decision" || node.type === "for") {
                        setStatus("اختر نقطة الخروج من الشكل.");
                        return;
                    }

                    connectFrom = node.id;
                    connectBranch = null;

                    setStatus("اختر الشكل الذي تريد ربطه بهذا العنصر.");
                }
            } else {
                selectedId = node.id;
                lastTap = { id: node.id, x: event.clientX, y: event.clientY, time: Date.now() };
                setStatus("انقر مرتين على الشكل للكتابة فيه");
            }

            selectedId = node.id;
            render();
        });

        canvas.appendChild(el);
    });


    // إنشاء مخرجي نعم ولا لكل شكل قرار
    nodes.filter(node => node.type === "decision").forEach(node => {

        const s = nodeSize(node);
        const centerY = node.y + s.h / 2;

        const ports = [
            {
                branch: "نعم",
                x: node.x - 12,
                color: "#16a34a"
            },
            {
                branch: "لا",
                x: node.x + s.w - 2,
                color: "#dc2626"
            }
        ];

        ports.forEach(port => {
            const wrapper = document.createElement("div");
            wrapper.className = "decision-port";
            wrapper.style.left = `${port.x}px`;
            wrapper.style.top = `${centerY - 12}px`;

            const dot = document.createElement("div");
            dot.className = "decision-port-dot";
            dot.style.borderColor = port.color;

            const label = document.createElement("span");
            label.className = "decision-port-label";
            label.textContent = port.branch;
            label.style.color = port.color;

            wrapper.appendChild(dot);
            wrapper.appendChild(label);

            wrapper.addEventListener("pointerdown", event => {
                event.stopPropagation();
            });

            wrapper.addEventListener("click", event => {
                event.stopPropagation();

                const existing = links.find(
                    link => link.from === node.id &&
                        link.branch === port.branch
                );

                if (existing) {
                    setStatus(
                        `مخرج ${port.branch} مرتبط بالفعل. احذف رابطه أولاً لتغييره.`
                    );
                    return;
                }

                connectFrom = node.id;
                connectBranch = port.branch;
                connectMode = true;

                document.getElementById("connectBtn")
                    .classList.add("active");

                setStatus(
                    `تم اختيار مخرج ${port.branch}. اضغط على الشكل المراد ربطه به.`
                );

                render();
            });

            canvas.appendChild(wrapper);
        });
    });

    // إنشاء مخرجي جسم التكرار والخروج لكل شكل POUR

    // إنشاء مخرجي POUR أسفل الشكل
    nodes.filter(node => node.type === "for").forEach(node => {

        const s = nodeSize(node);

        const ports = [
            {
                branch: "جسم التكرار",
                x: node.x + 34,
                color: "#16a34a"
            },
            {
                branch: "خروج",
                x: node.x + 108,
                color: "#dc2626"
            }
        ];

        ports.forEach(port => {
            const wrapper = document.createElement("div");

            wrapper.className = "for-port decision-port";
            wrapper.style.left = `${port.x}px`;
            wrapper.style.top = `${node.y + s.h - 8}px`;

            const dot = document.createElement("div");
            dot.className = "decision-port-dot";
            dot.style.borderColor = port.color;

            const label = document.createElement("span");
            label.className = "decision-port-label";
            label.textContent = port.branch;
            label.style.color = port.color;

            wrapper.appendChild(dot);
            wrapper.appendChild(label);

            wrapper.addEventListener("pointerdown", event => {
                event.stopPropagation();
            });

            wrapper.addEventListener("click", event => {
                event.stopPropagation();

                const existing = links.find(link =>
                    link.from === node.id &&
                    link.branch === port.branch &&
                    !isSelfLoop(link)
                );

                if (existing) {
                    setStatus(`مخرج ${port.branch} مرتبط بالفعل. احذف رابطه أولاً.`);
                    return;
                }

                connectFrom = node.id;
                connectBranch = port.branch;
                connectMode = true;

                document.getElementById("connectBtn")
                    .classList.add("active");

                setStatus(`تم اختيار مخرج ${port.branch}. اختر الشكل المراد ربطه به.`);

                render();
            });

            canvas.appendChild(wrapper);
        });
    });

    emptyHint.classList.toggle("hidden", nodes.length > 0);
    elementCount.textContent = `${nodes.length} عناصر · ${links.length} روابط`;
    updateProperties();
}




function insertNodeIntoLink(linkId, type) {
    const index = links.findIndex(l => l.id === linkId);
    if (index < 0) return;

    const old = links[index];
    const g = linkGeometry(old);

    if (!g) return;

    const size =
        type === "decision" ? { w: 120, h: 90 } :
            type === "for" ? { w: 160, h: 85 } :
                { w: 150, h: 62 };

    let x = g.mid.x - size.w / 2;
    let y = g.mid.y - size.h / 2;

    // داخل جسم الحلقة: الشكل الأول على يسار POUR، وما بعده أسفل سابقه
    const source = nodes.find(n => n.id === old.from);
    const target = nodes.find(n => n.id === old.to);
    if (isSelfLoop(old)) {
        x = Math.max(60, source.x - 190);
        y = source.y + 150;
    } else if (target.type === "for" && g.returnRoute) {
        x = source.x;
        y = source.y + nodeSize(source).h + 60;
    } else if (target.y > source.y) {
        // نفسح مكاناً للشكل الجديد بإنزال ما تحته
        y = Math.max(y, source.y + nodeSize(source).h + 45);
        const shift = y + size.h + 55 - target.y;
        if (shift > 0) {
            const limit = target.y;
            nodes.filter(n => n.y >= limit).forEach(n => n.y += shift);
        }
    }

    const node = addNode(type, x, y);

    // الاحتفاظ بفرع الرابط الأصلي في مدخل الشكل الجديد
    const incoming = {
        id: Date.now() + Math.random(),
        from: old.from,
        to: node.id,
        branch: old.branch || ""
    };

    // إذا كان الشكل الجديد POUR يصبح المسار القديم هو مسار الخروج
    const outgoingLink = {
        id: Date.now() + Math.random() + 1,
        from: node.id,
        to: old.to,
        branch: type === "for" ? "خروج" : ""
    };

    links.splice(index, 1, incoming, outgoingLink);

    render();

    if (type === "for") {
        openForModal(node);
        setStatus("تم إدراج POUR. اضبط قيم الحلقة، ثم اسحب الأشكال إلى + على سهم التكرار.");
    } else {
        setStatus(`تم إدراج ${typeNames[type]} في المسار`);
    }
}

function startDrag(event) {

    // تعطيل السحب أثناء استعمال أداة الربط
    if (connectMode) return;

    if (event.button !== 0 || drag) return;

    const id = Number(event.currentTarget.dataset.id);
    const node = nodes.find(n => n.id === id);

    if (!node) return;

    const rect = canvas.getBoundingClientRect();

    drag = {
        id,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        moved: false,

        offsetX:
            (event.clientX - rect.left) / zoom - node.x,

        offsetY:
            (event.clientY - rect.top) / zoom - node.y
    };

    selectedId = id;

    event.stopPropagation();
}


// تحريك الشكل
document.addEventListener("pointermove", event => {

    if (!drag || connectMode) return;

    if (event.pointerId !== drag.pointerId) return;

    const distance = Math.hypot(
        event.clientX - drag.startX,
        event.clientY - drag.startY
    );

    // التمييز بين النقر والسحب
    if (!drag.moved && distance < 5) return;

    drag.moved = true;

    event.preventDefault();

    const node = nodes.find(n => n.id === drag.id);

    if (!node) return;

    const rect = canvas.getBoundingClientRect();

    node.x = Math.max(
        0,
        (event.clientX - rect.left) / zoom - drag.offsetX
    );

    node.y = Math.max(
        0,
        (event.clientY - rect.top) / zoom - drag.offsetY
    );

    render();

}, { passive: false });


// إنهاء السحب
function endDrag(event) {

    if (!drag) return;

    if (event.pointerId !== drag.pointerId) return;

    const wasMoved = drag.moved;

    drag = null;

    // إعادة الرسم فقط إذا تحرك الشكل
    if (wasMoved) {
        render();
    }
}

document.addEventListener("pointerup", endDrag);
document.addEventListener("pointercancel", endDrag);

function editNode(id) {
    const node = nodes.find(n => n.id === id);
    if (!node) return;
    const value = prompt("اكتب النص الذي سيظهر داخل الشكل:", node.text);
    if (value !== null) {
        node.text = value.trim() || node.text;
        render();
    }
}

function updateProperties() {
    const node = nodes.find(n => n.id === selectedId);

    propertiesEmpty.classList.toggle("hidden", !!node);
    propertiesForm.classList.toggle("hidden", !node);

    // إظهار الملاحظة عند تحديد الشرط فقط
    conditionHint.classList.toggle(
        "hidden",
        !node || node.type !== "decision"
    );

    if (!node) return;

    nodeTypeInput.value = typeNames[node.type];

    if (node.type === "input") {
        // دعم المخططات القديمة
        if (!node.ioType) {
            node.ioType = /^\s*أكتب(?=\s|\(|$)/.test(node.text || "")
                ? "output"
                : "input";
        }

        if (node.content === undefined) node.content = getNodeContent(node);

        ioOptions.classList.remove("hidden");
        ioTypeInput.value = node.ioType;
        nodeTextInput.value = node.content;

        nodePreview.textContent = "معاينة: " + getDisplayText(node);
        nodePreview.classList.remove("hidden");

    } else {
        ioOptions.classList.add("hidden");
        nodePreview.classList.add("hidden");
        nodeTextInput.value = node.text;
    }
}

nodeTextInput.addEventListener("input", () => {
    const node = nodes.find(n => n.id === selectedId);
    if (!node) return;

    if (node.type === "input") {
        node.content = nodeTextInput.value.trim();
        updateIONode(node);

        nodePreview.textContent = "معاينة: " + getDisplayText(node);

        const el = canvas.querySelector(
            `.node[data-id="${node.id}"]`
        );

        if (el) el.textContent = getDisplayText(node);
    } else {
        node.text = nodeTextInput.value;

        const el = canvas.querySelector(
            `.node[data-id="${node.id}"]`
        );

        if (el) el.textContent = node.type === "for" ? getDisplayText(node) : node.text;
    }
});

ioTypeInput.addEventListener("change", () => {
    const node = nodes.find(n => n.id === selectedId);

    if (!node || node.type !== "input") return;

    node.ioType = ioTypeInput.value;
    updateIONode(node);

    nodePreview.textContent = "معاينة: " + getDisplayText(node);

    const el = canvas.querySelector(
        `.node[data-id="${node.id}"]`
    );

    if (el) el.textContent = getDisplayText(node);
});

document.querySelectorAll(".shape-button").forEach(button => {
    button.draggable = true;
    button.addEventListener("dragstart", event => {
        draggedShapeType = button.dataset.shape;
        event.dataTransfer.setData("shape-type", draggedShapeType);
        event.dataTransfer.effectAllowed = "copy";
        button.classList.add("dragging");
    });
    button.addEventListener("dragend", () => {
        draggedShapeType = null;
        button.classList.remove("dragging");
    });
    button.addEventListener("click", () => {
        const type = button.dataset.shape;

        const node = addNode(
            type,
            220 + (nodes.length % 4) * 185,
            170 + (nodes.length % 5) * 115
        );

        render();

        if (type === "for") {
            openForModal(node);
            setStatus("أدخل قيم حلقة POUR");
        } else {
            setStatus("أضيف شكل جديد. لإدراجه بين شكلين اسحبه إلى نقطة الوصل.");
        }
    });
});

document.getElementById("deleteBtn").addEventListener("click", () => {

    // حذف السهم المحدد فقط
    if (selectedLinkId !== null) {

        if (links.some(l => l.id === selectedLinkId && isSelfLoop(l))) {
            setStatus("سهم التكرار جزء من حلقة POUR ولا يُحذف");
            return;
        }

        links = links.filter(l => l.id !== selectedLinkId);

        selectedLinkId = null;

        render();
        setStatus("تم حذف السهم دون حذف الأشكال");

        return;
    }

    // حذف الشكل المحدد بالطريقة المعتادة
    if (selectedId === null) return;

    nodes = nodes.filter(n => n.id !== selectedId);

    links = links.filter(l =>
        l.from !== selectedId &&
        l.to !== selectedId
    );

    selectedId = null;

    render();
    setStatus("تم حذف العنصر المحدد");
});

document.getElementById("clearBtn").addEventListener("click", () => {
    if (!confirm("هل تريد مسح جميع العناصر والروابط؟")) return;
    stopExecution();
    nodes = []; links = []; selectedId = null;
    clearExecution();
    render(); setStatus("مساحة العمل فارغة");
});


// ---------------- محرك تنفيذ المخطط ----------------
// طرفية التنفيذ: نافذة عائمة داخل المتصفح
const terminal = document.createElement("div");
terminal.id = "fcTerminal";
terminal.className = "fc-hidden";
terminal.innerHTML = `<div id="fcHead"><span>Flowchart DZ — CMD</span>
<button id="fcClear" type="button">مسح</button><button id="fcClose" type="button">×</button></div>
<div id="fcOutput" role="log" aria-live="polite"></div>
<form id="fcInputForm" hidden><span id="fcPrompt"></span><input id="fcInput" autocomplete="off" aria-label="قيمة المتغير"></form>`;
document.body.appendChild(terminal);
const terminalOutput = document.getElementById("fcOutput");
const terminalForm = document.getElementById("fcInputForm");
const terminalInput = document.getElementById("fcInput");
const terminalPrompt = document.getElementById("fcPrompt");
const outputBox = document.getElementById("executionOutput");
// النتائج تظهر في الطرفية بدلاً من اللوحة السفلية
const oldResultsPanel = outputBox.closest(".results-panel");
if (oldResultsPanel) oldResultsPanel.style.display = "none";
function logOutput(message, kind = "") {
    const line = document.createElement("div");
    line.className = `output-line ${kind}`;
    line.textContent = message;
    outputBox.appendChild(line);
    const copy = line.cloneNode(true);
    terminalOutput.appendChild(copy);
    terminalOutput.scrollTop = terminalOutput.scrollHeight;
    outputBox.scrollTop = outputBox.scrollHeight;
}
function clearExecution() {
    generation++;
    cancelConsoleInput();
    if (execution.timer) {
        clearInterval(execution.timer);
    }

    execution = {
        running: false,
        currentId: null,
        nextId: null,
        variables: {},
        visited: new Set(),
        loops: {},
        timer: null
    };

    render();
}

function findStartNode() {
    return nodes.find(n => n.type === "start" && /بداية|début|start/i.test(n.text)) ||
        nodes.find(n => n.type === "start");
}
function outgoing(id) { return links.filter(l => l.from === id); }

function normalizeDecisionBranches() {
    nodes
        .filter(node => node.type === "decision")
        .forEach(node => {
            const edges = links.filter(link => link.from === node.id);

            if (edges.length >= 1 && !edges.some(e => e.branch === "نعم")) {
                edges[0].branch = "نعم";
            }

            if (edges.length >= 2 && !edges.some(e => e.branch === "لا")) {
                const second = edges.find(e => e.branch !== "نعم");
                if (second) second.branch = "لا";
            }
        });
}

// توحيد الكتابات القديمة (== و && و % و pow) مع رموز Algo DZ
function unifySymbols(text) {
    return String(text).trim().replace(/;+$/, "")
        .split(/("[^"]*"|'[^']*')/)
        .map((part, i) => i % 2 ? part : part
            .replace(/==/g, "=")
            .replace(/&&/g, " ET ")
            .replace(/\|\|/g, " OU ")
            .replace(/!(?!=)/g, " NON ")
            .replace(/%/g, " mod ")
            .replace(/\bAND\b/gi, "ET")
            .replace(/\bOR\b/gi, "OU")
            .replace(/\bNOT\b/gi, "NON")
            .replace(/\bfloor(?=\s*\()/gi, "ent")
            .replace(/\bMath\./g, ""))
        .join("");
}

// pow(a, b) تُكتب (a)^(b)
function withoutPow(text) {
    let match;
    while ((match = /\bpow\s*\(/i.exec(text))) {
        let depth = 1, comma = -1, i = match.index + match[0].length;
        const from = i;
        for (; i < text.length && depth; i++) {
            if (text[i] === "(") depth++;
            else if (text[i] === ")") depth--;
            else if (text[i] === "," && depth === 1) comma = i;
        }
        if (depth || comma < 0) break;
        text = text.slice(0, match.index) +
            `((${text.slice(from, comma)})^(${text.slice(comma + 1, i - 1)}))` + text.slice(i);
    }
    return text;
}

function evaluateExpression(expression) {
    return Algo.calculate(withoutPow(unifySymbols(expression)), execution.variables);
}

// أسماء المتغيرات لا تفرّق بين الأحرف الكبيرة والصغيرة، كما في Algo DZ
function setVariable(name, value) {
    const old = Object.keys(execution.variables).find(k => k.toLowerCase() === name.toLowerCase());
    execution.variables[old || name] = value;
}

function assignStatement(statement) {
    const match = statement.match(/^\s*([\p{L}_][\p{L}\p{M}\p{N}_]*)\s*(?:←|<-|:=|=)\s*(.+)$/u);
    if (!match) throw new Error("اكتب العملية بالشكل: B ← A * 2");
    const variable = match[1];
    const value = evaluateExpression(match[2]);
    setVariable(variable, value);
}

function isInputNode(node) {
    return node.type === "input" && node.ioType !== "output";
}

function isOutputNode(node) {
    return node.type === "input" && node.ioType === "output";
}

function isDecisionNode(node) {
    return node.type === "decision";
}

// تحليل أمر الإخراج

function evaluateOutput(text) {
    const items = [];
    let current = "";
    let quote = null;
    let depth = 0;

    for (const char of text) {
        if ((char === '"' || char === "'")) {
            if (quote === char) {
                quote = null;
            } else if (quote === null) {
                quote = char;
            }
            current += char;
        } else if ((char === "," || char === "،") && quote === null && depth === 0) {
            if (current.trim()) items.push(current.trim());
            current = "";
        } else {
            if (quote === null) depth += char === "(" ? 1 : char === ")" ? -1 : 0;
            current += char;
        }
    }

    if (current.trim()) items.push(current.trim());

    return items.map(item => {
        item = item.trim();

        if (/^("[^"]*"|'[^']*')$/.test(item)) return item.slice(1, -1);

        return Algo.format(evaluateExpression(item.replace(/;+$/, "")));
    }).join(" ");
}

function executeForNode(node) {

    const bodyLink = outgoing(node.id).find(
        link => link.branch === "جسم التكرار"
    );

    const exitLink = outgoing(node.id).find(
        link => link.branch === "خروج"
    );

    if (!bodyLink || !exitLink) {
        throw new Error(
            "حلقة POUR تحتاج إلى رابطين: جسم التكرار وخروج."
        );
    }

    const variable = node.variable;

    if (!variable) {
        throw new Error("اسم العداد غير محدد.");
    }

    // القيم أعداد أو تعابير مثل n أو n - 1، وتُحسب عند دخول الحلقة
    const bounds = execution.loops[node.id] || {
        start: Number(evaluateExpression(String(node.startValue))),
        end: Number(evaluateExpression(String(node.endValue))),
        step: Number(evaluateExpression(String(node.stepValue)))
    };
    const { start, end, step } = bounds;

    if (![start, end, step].every(Number.isInteger)) {
        throw new Error("قيم حلقة POUR يجب أن تكون أعداداً صحيحة.");
    }

    if (step === 0) {
        throw new Error("قيمة خطوة العداد لا يمكن أن تكون صفراً.");
    }

    // الحصول على حالة الحلقة أو إنشاؤها لأول مرة
    let loop = execution.loops[node.id];

    if (!loop) {
        loop = {
            start,
            end,
            step,
            value: start,
            iterations: 0,
            initialized: true
        };

        execution.loops[node.id] = loop;

    } else {
        // العودة من جسم التكرار: زيادة أو إنقاص العداد
        loop.value += step;
    }

    loop.iterations++;

    // حماية إضافية من التكرار غير المنتهي
    if (loop.iterations > 1000000) {
        delete execution.loops[node.id];

        throw new Error(
            "تجاوزت الحلقة الحد الأقصى المسموح به من التكرارات."
        );
    }

    const current = loop.value;

    // اختبار حدود الحلقة
    const epsilon = 1e-12;

    const condition = step > 0
        ? current <= end + epsilon
        : current >= end - epsilon;

    if (condition) {
        setVariable(variable, current);

        return bodyLink.to;
    }

    // انتهت الحلقة
    delete execution.loops[node.id];

    return exitLink.to;
}

// تنفيذ الشكل

async function executeNode(node) {
    execution.visited.add(node.id);
    execution.currentId = node.id;

    if (node.type === "start") {

        const nextLink = outgoing(node.id)[0];

        // شكل النهاية
        if (!nextLink) {

            const hasIncoming = links.some(
                link => link.to === node.id
            );

            if (hasIncoming) {
                return null;
            }

            throw new Error("شكل البداية غير مرتبط");
        }

        // شكل البداية
        return nextLink.to;
    }

    // الإدخال والإخراج بالشكل الموحد
    if (node.type === "input") {

        const content = getNodeContent(node);

        // أمر الإدخال
        if (isInputNode(node)) {

            const variables = content
                .split(/[,،]/)
                .map(v => v.trim())
                .filter(Boolean);

            if (variables.length === 0) {
                throw new Error("اكتب أسماء المتغيرات في خانة المحتوى");
            }

            for (const variable of variables) {

                if (!/^[\w\u0600-\u06FF]+$/.test(variable)) {
                    throw new Error(`اسم المتغير غير صالح: ${variable}`);
                }

                const value = await readConsole(variable);

                if (value === null) {
                    throw new Error("تم إلغاء الإدخال");
                }

                const typed = value.trim();
                const number = Number(typed.replace(",", "."));
                const word = typed.toLowerCase();

                setVariable(variable,
                    typed !== "" && Number.isFinite(number) ? number
                        : word === "vrai" ? true
                        : word === "faux" ? false
                        : value);
            }

            const nextLink = outgoing(node.id)[0];

            if (!nextLink) {
                throw new Error(
                    "شكل القراءة غير مرتبط بالعنصر الموالي"
                );
            }

            return nextLink.to;
        }

        // أمر الإخراج
        if (isOutputNode(node)) {

            if (!content) {
                throw new Error("اكتب المحتوى المراد عرضه");
            }

            const result = evaluateOutput(content);
            logOutput(result, "result");

            return outgoing(node.id)[0]?.to ?? null;
        }
    }

    // المعالجة
    if (node.type === "process") {
        assignStatement(node.text);
        return outgoing(node.id)[0]?.to ?? null;
    }

    // القرار
    // القرار
    if (node.type === "decision") {

        const condition = evaluateExpression(node.text);

        if (typeof condition !== "boolean") {
            throw new Error("الشرط يجب أن يكون منطقياً (مثل x > 0)");
        }

        const edges = outgoing(node.id);

        const yes = edges.find(
            e => e.branch === "نعم"
        );

        const no = edges.find(
            e => e.branch === "لا"
        );

        if (!yes || !no) {
            throw new Error(
                "يجب ربط مخرجي نعم ولا للشرط"
            );
        }

        return condition ? yes.to : no.to;
    }

    // تنفيذ حلقة POUR
    if (node.type === "for") {
        return executeForNode(node);
    }

    return outgoing(node.id)[0]?.to ?? null;
}


// نافذة الطرفية
let pendingInput = null;
let busy = false;
let generation = 0;

function showConsole() {
    terminal.classList.remove("fc-hidden");
}
function hideConsole() {
    terminal.classList.add("fc-hidden");
}
function readConsole(variable) {
    showConsole();
    return new Promise((resolve, reject) => {
        pendingInput = { resolve, reject };
        terminalPrompt.textContent = variable + " = ";
        terminalInput.value = "";
        terminalForm.hidden = false;
        terminalInput.focus();
    });
}
function cancelConsoleInput() {
    if (pendingInput) {
        const p = pendingInput;
        pendingInput = null;
        terminalForm.hidden = true;
        p.reject(new Error("تم إيقاف الإدخال"));
    }
}
terminalForm.addEventListener("submit", event => {
    event.preventDefault();
    if (!pendingInput) return;
    const p = pendingInput;
    const value = terminalInput.value;
    pendingInput = null;
    terminalForm.hidden = true;
    logOutput(terminalPrompt.textContent + value, "variable");
    p.resolve(value);
});
document.getElementById("fcClose").addEventListener("click", () => {
    stopExecution();
    hideConsole();
});
document.getElementById("fcClear").addEventListener("click", () => {
    terminalOutput.innerHTML = "";
    outputBox.innerHTML = "";
});

async function stepExecution() {
    if (busy) return false;
    busy = true;
    const token = generation;
    try {
        showConsole();
        if (execution.currentId === null && execution.nextId === null) {
            const start = findStartNode();
            if (!start) throw new Error("لا توجد نقطة بداية في المخطط");
            execution.nextId = start.id;
            outputBox.innerHTML = "";
            terminalOutput.innerHTML = "";
        }
        const id = execution.nextId;
        if (id === null) return false;
        const node = nodes.find(n => n.id === id);
        if (!node) throw new Error("تعذر العثور على العنصر التالي");
        const next = await executeNode(node);
        if (token !== generation) return false;
        execution.nextId = next;
        render();
        if (next === null) {
            // رسالة النهاية تظهر فقط إن لم تكن هناك نتائج
            if (!terminalOutput.children.length) logOutput("✓ انتهى تنفيذ المخطط بنجاح", "success");
            stopExecution();
            return false;
        }
        return true;
    } catch (error) {
        if (token === generation) {
            logOutput("خطأ: " + error.message, "error");
            stopExecution();
        }
        return false;
    } finally {
        busy = false;
    }
}

function stopExecution() {
    generation++;
    cancelConsoleInput();
    if (execution.timer) clearTimeout(execution.timer);
    execution.timer = null;
    execution.running = false;
    setStatus("تم إيقاف التنفيذ أو انتهى");
}

async function runExecution() {
    if (execution.running || busy) return;
    clearExecution();
    outputBox.innerHTML = "";
    terminalOutput.innerHTML = "";
    showConsole();
    execution.running = true;
    setStatus("جارٍ تنفيذ المخطط…");
    async function tick() {
        if (!execution.running) return;
        const more = await stepExecution();
        if (more && execution.running)
            execution.timer = setTimeout(tick, 700);
    }
    await tick();
}

document.getElementById("runBtn").addEventListener("click", runExecution);
document.getElementById("stepBtn").addEventListener("click", async () => {
    if (busy) return;
    if (execution.running) stopExecution();
    if (execution.nextId === null && execution.visited.size > 0) {
        clearExecution();
        outputBox.innerHTML = "";
        terminalOutput.innerHTML = "";
    }
    setStatus("تنفيذ خطوة واحدة");
    await stepExecution();
});
document.getElementById("stopBtn").addEventListener("click", stopExecution);
document.getElementById("clearOutputBtn").addEventListener("click", () => {
    outputBox.innerHTML = "";
    terminalOutput.innerHTML = "";
});
document.getElementById("connectBtn").addEventListener("click", () => {

    connectMode = !connectMode;
    connectFrom = null;
    connectBranch = null;

    document.getElementById("connectBtn")
        .classList.toggle("active", connectMode);

    setStatus(
        connectMode
            ? "اختر نقطة الخروج من القرار أو POUR، أو اختر شكلاً عادياً."
            : "تم إلغاء أداة الربط"
    );

    render();
});

function projectData() {
    return {
        version: 3,
        name: document.getElementById("projectName").value,
        nodes,
        links
    };
}
document.getElementById("saveBtn").addEventListener("click", () => {
    localStorage.setItem("flowchartDZ_project", JSON.stringify(projectData()));
    setStatus("تم حفظ المشروع على هذا الجهاز");
});
document.getElementById("newBtn").addEventListener("click", () => {
    if ((nodes.length > 2 || links.length > 1) && !confirm("إنشاء مشروع جديد؟ سيتم استبدال المخطط الحالي.")) return;
    stopExecution();
    nextId = 1;
    clearExecution();
    document.getElementById("projectName").value = "مخطط جديد";
    createDefaultProject();
});


document.getElementById("exportBtn").addEventListener("click", () => {

    const project = projectData();

    // أخذ اسم المشروع من الحقل
    let fileName = document.getElementById("projectName").value.trim();

    // اسم افتراضي إذا كان الحقل فارغاً
    if (!fileName) {
        fileName = "مخطط جديد";
    }

    // إزالة الرموز غير المسموح بها في أسماء الملفات
    fileName = fileName.replace(/[\\/:*?"<>|]/g, "_");

    const blob = new Blob(
        [JSON.stringify(project, null, 2)],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = fileName + ".json";
    a.click();

    URL.revokeObjectURL(url);

    setStatus("تم تصدير المشروع باسم: " + fileName);
});



// ---------------- استيراد مشروع JSON ----------------

// إنشاء زر الاستيراد بجانب زر التصدير
const importBtn = document.createElement("button");
importBtn.id = "importBtn";
importBtn.type = "button";
importBtn.textContent = "فتح مشروع";
importBtn.className = document.getElementById("exportBtn").className;

document.getElementById("exportBtn")
    .insertAdjacentElement("afterend", importBtn);

// إنشاء حقل اختيار الملف
const importFileInput = document.createElement("input");
importFileInput.type = "file";
importFileInput.accept = ".json,application/json";
importFileInput.hidden = true;

document.body.appendChild(importFileInput);

// عند الضغط على زر فتح مشروع
importBtn.addEventListener("click", () => {
    importFileInput.value = "";
    importFileInput.click();
});

// قراءة واستيراد المشروع
importFileInput.addEventListener("change", async () => {

    const file = importFileInput.files[0];
    if (!file) return;

    try {
        const text = await file.text();
        const data = JSON.parse(text);

        // التحقق من بنية الملف
        if (
            !data ||
            !Array.isArray(data.nodes) ||
            !Array.isArray(data.links)
        ) {
            throw new Error("ملف المشروع غير صالح");
        }

        // التحقق من العناصر
        const validNodes = data.nodes.every(node =>
            node &&
            node.id !== undefined &&
            typeof node.type === "string" &&
            Number.isFinite(Number(node.x)) &&
            Number.isFinite(Number(node.y))
        );

        if (!validNodes) {
            throw new Error("بيانات العناصر غير صحيحة");
        }

        // التحقق من الروابط
        const nodeIds = new Set(data.nodes.map(n => n.id));

        const validLinks = data.links.every(link =>
            link &&
            nodeIds.has(link.from) &&
            nodeIds.has(link.to)
        );

        if (!validLinks) {
            throw new Error("بعض الروابط تشير إلى عناصر غير موجودة");
        }

        if (
            nodes.length > 0 &&
            !confirm("سيتم استبدال المشروع الحالي بالمشروع المستورد. هل تريد المتابعة؟")
        ) {
            return;
        }

        // إيقاف التنفيذ السابق
        stopExecution();
        clearExecution();

        // تحميل بيانات المشروع
        nodes = data.nodes;
        links = data.links;

        selectedId = null;
        selectedLinkId = null;

        connectMode = false;
        connectFrom = null;
        connectBranch = null;

        document.getElementById("connectBtn")
            .classList.remove("active");

        // معالجة عناصر الإدخال والإخراج القديمة
        nodes.filter(node => node.type === "input").forEach(node => {

            const oldText = (node.text || "").trim();

            if (!node.ioType) {
                node.ioType = /^\s*أكتب(?=\s|\(|$)/.test(oldText)
                    ? "output"
                    : "input";
            }

            node.content = getNodeContent(node);
            updateIONode(node);
        });

        // معالجة فروع القرار
        normalizeDecisionBranches();
        

        // استعادة اسم المشروع
        document.getElementById("projectName").value =
            data.name || "مخططي";

        // تحديث العداد
        nextId = Math.max(
            0,
            ...nodes.map(node => Number(node.id) || 0)
        ) + 1;

        // حفظ المشروع المستورد محلياً
        localStorage.setItem(
            "flowchartDZ_project",
            JSON.stringify(projectData())
        );

        // عرض المخطط
        render();

        setStatus("تم استيراد المشروع وفتحه بنجاح");

    } catch (error) {
        alert("تعذر استيراد المشروع: " + error.message);
    }
});


function loadSavedProject() {
    const saved = localStorage.getItem("flowchartDZ_project");
    if (!saved) return;
    try {
        const data = JSON.parse(saved);
        nodes = Array.isArray(data.nodes) ? data.nodes : [];
        links = Array.isArray(data.links) ? data.links : [];

        nodes.filter(node => node.type === "input").forEach(node => {
            const oldText = (node.text || "").trim();

            if (!node.ioType) {
                node.ioType = /^\s*أكتب(?=\s|\(|$)/.test(oldText)
                    ? "output"
                    : "input";
            }

            node.content = getNodeContent(node);
            updateIONode(node);
        });
        normalizeDecisionBranches();
        
        document.getElementById("projectName").value = data.name || "مخططي";
        nextId = Math.max(0, ...nodes.map(n => n.id)) + 1;
    } catch { setStatus("تعذر قراءة المشروع المحفوظ"); }
}
function setZoom(value) {
    zoom = Math.min(1.5, Math.max(0.5, value));
    canvas.style.transform = `scale(${zoom})`;
    document.getElementById("zoomLabel").textContent = `${Math.round(zoom * 100)}%`;
}
document.getElementById("zoomInBtn").addEventListener("click", () => setZoom(zoom + 0.1));
document.getElementById("zoomOutBtn").addEventListener("click", () => setZoom(zoom - 0.1));
document.getElementById("fitBtn").addEventListener("click", () => setZoom(1));

loadSavedProject();
render();

// توسيط المخطط في الشاشة عند فتح البرنامج
function centerView() {
    const start = findStartNode();
    const view = document.getElementById("canvasViewport");
    const el = start && canvas.querySelector(`.node[data-id="${start.id}"]`);
    if (!el) return;
    const a = el.getBoundingClientRect();
    const b = view.getBoundingClientRect();
    view.scrollLeft += a.left + a.width / 2 - (b.left + b.width / 2);
    view.scrollTop += a.top - b.top - 40;
}
window.addEventListener("load", centerView);
document.getElementById("fitBtn").addEventListener("click", () => setTimeout(centerView, 220));

nodeTextInput.addEventListener("focus", function () {

    const node = nodes.find(n => n.id === selectedId);

    if (!node) return;

    const defaultTexts = [
        "عملية",
        "هل الشرط محقق؟"
    ];

    if (
        (node.type === "process" || node.type === "decision") &&
        defaultTexts.includes(node.text.trim())
    ) {

        node.text = "";
        nodeTextInput.value = "";

        nodeTextInput.placeholder =
            node.type === "process"
                ? "اكتب العملية مثل A = B + 5"
                : "اكتب الشرط مثل A > B";

        const el = canvas.querySelector(
            `.node[data-id="${node.id}"]`
        );

        if (el) el.textContent = "";
    }
});

// تسجيل Service Worker
if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
        navigator.serviceWorker.register("./service-worker.js")
            .then(registration => {
                console.log(
                    "تم تسجيل التطبيق بنجاح:",
                    registration.scope
                );
            })
            .catch(error => {
                console.error(
                    "فشل تسجيل Service Worker:",
                    error
                );
            });
    });
}

// الضغط على مساحة فارغة يلغي التحديد (فتختفي خصائص العنصر في الهاتف)
document.getElementById("canvasViewport").addEventListener("click", event => {
    if (event.target.closest(".node, .insert-point, .decision-port")) return;
    if (selectedId === null && selectedLinkId === null) return;

    nodeTextInput.blur();
    selectedId = null;
    selectedLinkId = null;
    render();
});

// بعد ظهور لوحة الخصائص نُبقي الشكل المحدد ظاهراً
canvas.addEventListener("click", event => {
    if (!event.target.closest(".node")) return;
    // ننتظر مهلة النقر المزدوج حتى لا يتحرك الشكل بين النقرتين
    setTimeout(() => {
        const el = canvas.querySelector(".node.selected");
        if (el) el.scrollIntoView({ block: "nearest", inline: "nearest" });
    }, 500);
}, true);

// توسيع مساحة الرسم للمخططات الكبيرة، وتوسيط المخطط بعد فتح ملف
function fitCanvas() {
    canvas.style.width = `${Math.max(2000, ...nodes.map(n => n.x + 400))}px`;
    canvas.style.height = `${Math.max(1600, ...nodes.map(n => n.y + 300))}px`;
}
new MutationObserver(fitCanvas).observe(canvas, { childList: true, subtree: true });
fitCanvas();
new MutationObserver(() => {
    if (document.getElementById("statusText").textContent.match(/استيراد|importé/)) centerView();
}).observe(document.getElementById("statusText"), { childList: true, characterData: true, subtree: true });

// أزرار الرموز نفسها المستعملة في Algo DZ
function addSymbolBar(target) {
    const bar = document.createElement("div");
    bar.className = "symbol-bar";
    ["←", "+", "-", "*", "/", "^", "Sqrt()", "()", "=", "<>", "<", ">", "<=", ">=", "ET", "OU", "NON", "div", "mod"]
        .forEach(symbol => {
            const b = document.createElement("button");
            b.type = "button";
            b.textContent = symbol === "Sqrt()" ? "√ Sqrt" : symbol;
            b.addEventListener("pointerdown", e => e.preventDefault());
            b.addEventListener("click", () => {
                const word = /^[A-Za-z]+$/.test(symbol) ? ` ${symbol} ` : symbol;
                const at = target.selectionStart;
                target.focus();
                target.setRangeText(word, at, target.selectionEnd, "end");
                if (word.endsWith("()")) target.selectionStart = target.selectionEnd = at + word.length - 1;
                target.dispatchEvent(new Event("input", { bubbles: true }));
                target.dispatchEvent(new Event("change", { bubbles: true }));
            });
            bar.appendChild(b);
        });
    target.insertAdjacentElement("afterend", bar);
}
addSymbolBar(nodeTextInput);

// محتوى شكل POUR يُعدَّل من نافذته (تفتح بالنقر المزدوج)
(function () {
    const label = propertiesForm.querySelector('label[for="nodeText"]');
    const bar = propertiesForm.querySelector(".symbol-bar");
    const update = updateProperties;
    updateProperties = function () {
        update();
        const node = nodes.find(n => n.id === selectedId);
        const isFor = node?.type === "for";
        [label, nodeTextInput, bar].forEach(el => el && el.classList.toggle("hidden", isFor));
        if (node && I18N.lang === "fr") {
            nodeTypeInput.value = I18N.tr(typeNames[node.type]);
            // النص الافتراضي لا يُعرض داخل خانة الكتابة
            if (I18N.text(nodeTextInput.value) !== nodeTextInput.value && !["start", "input"].includes(node.type))
                nodeTextInput.value = "";
        }
    };

    // عرض محتوى الأشكال بلغة البرنامج
    const display = getDisplayText;
    getDisplayText = node => I18N.text(display(node));
})();

// زر تغيير اللغة
(function () {
    const button = document.createElement("button");
    button.id = "langBtn";
    button.type = "button";
    button.className = "btn btn-light";
    button.textContent = I18N.lang === "fr" ? "العربية" : "Français";
    button.setAttribute("translate", "no");
    button.addEventListener("click", () => {
        try {
            localStorage.setItem("flowchartDZ_project", JSON.stringify(projectData()));
            localStorage.setItem("flowchartDZ_lang", I18N.lang === "fr" ? "ar" : "fr");
        } catch {
            alert("تعذر حفظ اللغة على هذا الجهاز");
            return;
        }
        location.reload();
    });
    document.querySelector(".top-actions").prepend(button);
    render();
})();

// ---------------- الكتابة في الأشكال بالنقر المزدوج ----------------
const editModal = document.createElement("div");
editModal.id = "editModal";
editModal.className = "modal-overlay hidden";
editModal.innerHTML = `<form class="modal-box">
  <div class="modal-header"><h2 id="editTitle"></h2><button type="button" class="modal-close" aria-label="إغلاق">×</button></div>
  <div class="modal-body">
    <div id="editIoBox"><label for="editIoType">نوع العملية</label>
      <select id="editIoType"><option value="input">إقرأ</option><option value="output">أكتب</option></select></div>
    <label for="editText">المحتوى</label>
    <textarea id="editText" rows="3" spellcheck="false"></textarea>
  </div>
  <div class="modal-actions">
    <button type="button" class="btn btn-light" id="editCancel">إلغاء</button>
    <button type="submit" class="btn btn-primary">تأكيد</button>
  </div></form>`;
document.body.appendChild(editModal);
const editText = document.getElementById("editText");
const editIoType = document.getElementById("editIoType");
addSymbolBar(editText);
let editingNodeId = null;

function editHint(node) {
    if (node.type === "process") return "مثلاً: S ← S + i";
    if (node.type === "decision") return "مثلاً: x > 0";
    if (node.type === "start") return "بداية / نهاية";
    return editIoType.value === "output" ? 'مثلاً: "S = ", S' : "مثلاً: a, b";
}

function openEditor(node) {
    if (node.type === "for") {
        openForModal(node);
        return;
    }
    editingNodeId = node.id;
    const isIO = node.type === "input";
    document.getElementById("editIoBox").classList.toggle("hidden", !isIO);
    document.getElementById("editTitle").textContent = I18N.tr(typeNames[node.type]);
    editIoType.value = node.ioType || "input";
    let value = isIO ? getNodeContent(node) : node.text;
    // النص الافتراضي لا نعرضه حتى يكتب المستخدم مباشرة
    if (node.type === "process" && value === "عملية" || node.type === "decision" && value === "هل الشرط محقق؟") value = "";
    editText.value = value;
    editText.placeholder = I18N.tr(editHint(node));
    editModal.classList.remove("hidden");
    editText.focus();
    editText.select();
}

function closeEditor() {
    editModal.classList.add("hidden");
    editingNodeId = null;
}

editModal.querySelector("form").addEventListener("submit", event => {
    event.preventDefault();
    const node = nodes.find(n => n.id === editingNodeId);
    if (node) {
        const value = editText.value.trim();
        if (node.type === "input") {
            node.ioType = editIoType.value;
            node.content = value;
            updateIONode(node);
        } else if (value) {
            node.text = value;
        }
    }
    closeEditor();
    render();
});
editIoType.addEventListener("change", () => {
    const node = nodes.find(n => n.id === editingNodeId);
    if (node) editText.placeholder = I18N.tr(editHint(node));
});
// Enter يؤكد، و Shift+Enter سطر جديد
editText.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        editModal.querySelector("form").requestSubmit();
    }
});
editModal.querySelector(".modal-close").addEventListener("click", closeEditor);
document.getElementById("editCancel").addEventListener("click", closeEditor);
document.addEventListener("keydown", event => { if (event.key === "Escape") closeEditor(); });

// النقرة الثانية في المكان نفسه تفتح نافذة الكتابة، حتى لو تحركت اللوحات بعد الأولى
document.addEventListener("click", event => {
    const tap = lastTap;
    if (!tap || connectMode || event.target.closest(".decision-port, .insert-point, .modal-overlay")) return;
    if (Date.now() - tap.time > 450 || Math.hypot(event.clientX - tap.x, event.clientY - tap.y) > 30) return;
    lastTap = null;
    const node = nodes.find(n => n.id === tap.id);
    if (!node) return;
    event.preventDefault();
    event.stopPropagation();
    selectedId = node.id;
    render();
    openEditor(node);
}, true);
