// ================= مفسّر الخوارزمية بالفرنسية =================
(function (root) {
"use strict";

class AlgoError extends Error {
    constructor(message, line) { super(message); this.line = line; }
}
const fail = (message, line) => { throw new AlgoError(message, line); };
// المقارنة دون حساسية لحالة الأحرف أو للحركات (é = e)
const norm = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

// ---------- 1. تقطيع النص ----------
const TOKEN = /(\s+)|(\/\/[^\n]*|\{[^}]*\})|(jusqu['’ ]?[aà](?![\p{L}\p{N}_]))|("[^"\n]*"|'[^'\n]*')|(\d+(?:\.\d+)?)|([\p{L}_][\p{L}\p{M}\p{N}_]*)|(←|<-|:=|<>|!=|<=|>=|≠|≤|≥|[-+*/^=<>(),:;×÷])/uiy;

function tokenize(source) {
    const tokens = [];
    let line = 1;
    TOKEN.lastIndex = 0;
    while (TOKEN.lastIndex < source.length) {
        const at = TOKEN.lastIndex;
        const m = TOKEN.exec(source);
        if (!m) fail(`رمز غير معروف: ${source[at]}`, line);
        const [text, space, comment, until, str, num, word, op] = m;
        if (until) tokens.push({ k: "word", v: "jusqua", text, line });
        else if (str) tokens.push({ k: "str", v: str.slice(1, -1), quote: str[0], text, line });
        else if (num) tokens.push({ k: "num", v: Number(num), real: num.includes("."), text, line });
        else if (word) tokens.push({ k: "word", v: norm(word), text, line });
        else if (op) {
            const map = { "<-": "←", ":=": "←", "!=": "<>", "≠": "<>", "≤": "<=", "≥": ">=", "×": "*", "÷": "/" };
            tokens.push({ k: "op", v: map[op] || op, text, line });
        }
        line += (text.match(/\n/g) || []).length;
    }
    tokens.push({ k: "end", v: "", text: "نهاية النص", line });
    return tokens;
}

// ---------- 2. التحليل والتحقق من الأنواع ----------
const RESERVED = new Set(("algorithme var variable variables const constante constantes debut fin si alors sinon sinonsi finsi fsi " +
    "pour faire finpour fpour tantque tant fintantque ftantque ftq repeter jusqua lire ecrire et ou non vrai faux mod div").split(" "));
const TYPE_NAMES = { E: "Entier", R: "Réel", C: "Caractère", S: "Chaîne de caractères", B: "Booléen" };
const isNum = t => t === "E" || t === "R";
const isText = t => t === "C" || t === "S";
const same = t => t, real = () => "R", integer = () => "E";
const FUNCTIONS = {
    sqrt: { fn: Math.sqrt, out: real }, abs: { fn: Math.abs, out: same },
    ent: { fn: Math.floor, out: integer }, round: { fn: Math.round, out: integer }, ceil: { fn: Math.ceil, out: integer },
    sin: { fn: Math.sin, out: real }, cos: { fn: Math.cos, out: real }, tan: { fn: Math.tan, out: real },
    asin: { fn: Math.asin, out: real }, acos: { fn: Math.acos, out: real }, atan: { fn: Math.atan, out: real },
    log: { fn: Math.log, out: real }, log10: { fn: Math.log10, out: real }, exp: { fn: Math.exp, out: real },
    min: { fn: Math.min, many: true }, max: { fn: Math.max, many: true }
};

// known: قيم المتغيرات عند حساب تعبير واحد (يستعملها برنامج المخططات)
function compile(source, known) {
    const tokens = tokenize(source);
    const symbols = new Map();
    let p = 0;
    const peek = (o = 0) => tokens[Math.min(p + o, tokens.length - 1)];
    const next = () => tokens[p++];
    const isWord = (w, o = 0) => peek(o).k === "word" && peek(o).v === w;
    const eatWord = w => isWord(w) && !!next();
    const eatOp = o => peek().k === "op" && peek().v === o && !!next();
    const expectWord = (w, shown) => { if (!eatWord(w)) fail(`ينتظر «${shown}» قبل «${peek().text}»`, peek().line); };
    const expectOp = (o, shown = o) => { if (!eatOp(o)) fail(`ينتظر «${shown}» قبل «${peek().text}»`, peek().line); };

    // كل تعليمة وكل تصريح ينتهي بفاصلة منقوطة
    function semicolon() {
        const line = tokens[p - 1].line;
        if (!eatOp(";")) fail(`ينقص «;» في آخر السطر ${line}`, line);
    }

    function name() {
        const t = next();
        if (t.k !== "word") fail(`ينتظر اسم متغير، وُجد «${t.text}»`, t.line);
        if (RESERVED.has(t.v)) fail(`«${t.text}» كلمة محجوزة، لا تصلح اسماً`, t.line);
        return t;
    }
    function lookup(t) {
        const s = symbols.get(t.text.toLowerCase());
        if (!s) fail(known ? `«${t.text}» لم تُعط له قيمة بعد` : `«${t.text}» غير مصرّح به (أضفه في Var أو Const)`, t.line);
        return s;
    }
    function declare(t, info) {
        const key = t.text.toLowerCase();
        if (symbols.has(key)) fail(`«${t.text}» مصرّح به مرتين`, t.line);
        symbols.set(key, { key, name: t.text, ...info });
    }

    // ----- التعابير -----
    const node = (kind, type, line, extra) => ({ kind, type, line, ...extra });
    const binaryLevel = (lower, pick, make) => () => {
        let left = lower();
        for (let op; (op = pick()); ) {
            const line = next().line;
            left = make(op, left, lower(), line);
        }
        return left;
    };
    const opIn = list => () => peek().k === "op" && list.includes(peek().v) ? peek().v
        : peek().k === "word" && list.includes(peek().v) ? peek().v : null;

    function logical(op, a, b, line) {
        if (a.type !== "B" || b.type !== "B") fail(`«${op.toUpperCase()}» تربط بين شرطين منطقيين فقط`, line);
        return node("bin", "B", line, { op, a, b });
    }
    function compare(op, a, b, line) {
        const ok = (isNum(a.type) && isNum(b.type)) || (isText(a.type) && isText(b.type)) ||
            (a.type === "B" && b.type === "B" && (op === "=" || op === "<>"));
        if (!ok) fail(`لا يمكن مقارنة ${TYPE_NAMES[a.type]} مع ${TYPE_NAMES[b.type]}`, line);
        return node("bin", "B", line, { op, a, b });
    }
    function arithmetic(op, a, b, line) {
        if (op === "+" && isText(a.type) && isText(b.type)) return node("bin", "S", line, { op, a, b });
        if (!isNum(a.type) || !isNum(b.type)) fail(`العملية «${op}» تحتاج إلى أعداد`, line);
        const ints = a.type === "E" && b.type === "E";
        if ((op === "div" || op === "mod") && !ints) fail(`«${op}» تعمل مع Entier فقط`, line);
        return node("bin", op !== "/" && ints ? "E" : "R", line, { op, a, b });
    }

    function primary() {
        const t = next();
        if (t.k === "num") return node("lit", t.real ? "R" : "E", t.line, { value: t.v });
        if (t.k === "str") return node("lit", t.v.length === 1 && t.quote === "'" ? "C" : "S", t.line, { value: t.v });
        if (t.k === "op" && t.v === "(") { const e = expression(); expectOp(")"); return e; }
        if (t.k === "word" && (t.v === "vrai" || t.v === "faux")) return node("lit", "B", t.line, { value: t.v === "vrai" });
        if (t.k === "word" && FUNCTIONS[t.v] && !symbols.has(t.text.toLowerCase()) && eatOp("(")) {
            const f = FUNCTIONS[t.v], args = [expression()];
            while (f.many && eatOp(",")) args.push(expression());
            expectOp(")");
            if (args.some(a => !isNum(a.type))) fail(`الدالة «${t.text}» تحتاج إلى عدد`, t.line);
            const type = f.many ? (args.every(a => a.type === "E") ? "E" : "R") : f.out(args[0].type);
            return node("call", type, t.line, { fn: t.v, args });
        }
        if (t.k === "word" && !RESERVED.has(t.v)) {
            const s = lookup(t);
            return node("var", s.type, t.line, { key: s.key, name: s.name });
        }
        fail(`تعبير غير صحيح عند «${t.text}»`, t.line);
    }
    function power() {
        const a = primary();
        if (!(peek().k === "op" && peek().v === "^")) return a;
        const line = next().line;
        return arithmetic("^", a, unary(), line);
    }
    function unary() {
        if (peek().k === "op" && (peek().v === "-" || peek().v === "+")) {
            const t = next(), a = unary();
            if (!isNum(a.type)) fail("الإشارة تسبق عدداً فقط", t.line);
            return t.v === "-" ? node("neg", a.type, t.line, { a }) : a;
        }
        return power();
    }
    const term = binaryLevel(unary, opIn(["*", "/", "div", "mod"]), arithmetic);
    const sum = binaryLevel(term, opIn(["+", "-"]), arithmetic);
    const comparison = binaryLevel(sum, opIn(["=", "<>", "<", ">", "<=", ">="]), compare);
    function negation() {
        if (!isWord("non")) return comparison();
        const line = next().line, a = negation();
        if (a.type !== "B") fail("«NON» تسبق شرطاً منطقياً فقط", line);
        return node("not", "B", line, { a });
    }
    const conjunction = binaryLevel(negation, opIn(["et"]), logical);
    const expression = binaryLevel(conjunction, opIn(["ou"]), logical);

    function condition() {
        const c = expression();
        if (c.type !== "B") fail("الشرط يجب أن يكون منطقياً (مثل x > 0)", c.line);
        return c;
    }
    function assignable(type, e, what, line) {
        const ok = type === e.type || (type === "R" && e.type === "E") || (type === "S" && e.type === "C") ||
            (type === "C" && e.kind === "lit" && e.type === "S" && e.value.length === 1);
        if (!ok) fail(`لا يمكن وضع ${TYPE_NAMES[e.type]} في ${what} من نوع ${TYPE_NAMES[type]}`, line);
    }

    // ----- نهايات الكتل -----
    function closer() {
        const w = peek().v;
        if (peek().k !== "word") return null;
        if (w === "finsi" || w === "fsi") return { kind: "si", n: 1 };
        if (w === "finpour" || w === "fpour") return { kind: "pour", n: 1 };
        if (w === "fintantque" || w === "ftantque" || w === "ftq") return { kind: "tantque", n: 1 };
        if (w !== "fin") return null;
        if (isWord("si", 1)) return { kind: "si", n: 2 };
        if (isWord("pour", 1)) return { kind: "pour", n: 2 };
        if (isWord("tantque", 1)) return { kind: "tantque", n: 2 };
        if (isWord("tant", 1) && isWord("que", 2)) return { kind: "tantque", n: 3 };
        return { kind: "fin", n: 1 };
    }
    function close(kind, shown, opening) {
        const c = closer();
        if (!c || c.kind !== kind) fail(`ينقص «${shown}» للكتلة التي بدأت في السطر ${opening}`, peek().line);
        p += c.n;
    }
    function block() {
        const list = [];
        while (peek().k !== "end" && !closer() && !isWord("sinon") && !isWord("sinonsi") && !isWord("jusqua"))
        {
            list.push(statement());
            semicolon();
        }
        return list;
    }

    // ----- التعليمات -----
    function statement() {
        const t = peek(), line = t.line;
        if (t.v === ";") fail("«;» زائدة هنا", line);
        if (eatWord("si")) {
            const branches = [];
            let otherwise = [];
            const branch = at => {
                const c = condition(); expectWord("alors", "Alors");
                branches.push({ cond: c, body: block(), line: at });
            };
            branch(line);
            for (;;) {
                const at = peek().line;
                if (eatWord("sinonsi")) { branch(at); continue; }
                if (!eatWord("sinon")) break;
                if (isWord("si") && peek().line === at) { next(); branch(at); continue; }
                otherwise = block();
                break;
            }
            close("si", "FinSi", line);
            return { kind: "if", line, branches, otherwise };
        }
        if (isWord("tantque") || (isWord("tant") && isWord("que", 1))) {
            p += isWord("tant") ? 2 : 1;
            const cond = condition(); expectWord("faire", "Faire");
            const body = block();
            close("tantque", "FinTantQue", line);
            return { kind: "while", line, cond, body };
        }
        if (eatWord("pour")) {
            const t2 = name(), v = lookup(t2);
            if (v.constant || v.type !== "E") fail("عدّاد Pour يجب أن يكون متغيراً من نوع Entier", line);
            if (!eatOp("←")) fail("في Pour تُسند القيمة الابتدائية بالسهم: Pour i ← 1 à n Faire", line);
            const from = expression();
            if (!eatWord("a") && !eatWord("jusqua")) fail("ينتظر «à» بعد القيمة الابتدائية", peek().line);
            const to = expression();
            let step = null;
            const bracket = eatOp("(");
            if (eatWord("pas")) { eatOp("="); step = expression(); }
            if (bracket) expectOp(")");
            if ([from, to, step].some(e => e && e.type !== "E")) fail("حدود Pour وخطوتها من نوع Entier", line);
            expectWord("faire", "Faire");
            const body = block();
            close("pour", "FinPour", line);
            return { kind: "for", line, key: v.key, from, to, step, body };
        }
        if (eatWord("repeter")) {
            const body = block();
            const untilLine = peek().line;
            expectWord("jusqua", "Jusqu'à");
            return { kind: "repeat", line, body, cond: condition(), untilLine };
        }
        if (eatWord("lire")) {
            expectOp("(");
            const targets = [];
            do {
                const v = lookup(name());
                if (v.constant) fail(`«${v.name}» ثابت، لا يمكن قراءته`, line);
                targets.push(v.key);
            } while (eatOp(","));
            expectOp(")");
            return { kind: "read", line, targets };
        }
        if (eatWord("ecrire")) {
            expectOp("(");
            const items = [];
            do { items.push(expression()); } while (eatOp(","));
            expectOp(")");
            return { kind: "write", line, items };
        }
        if (t.k === "word" && !RESERVED.has(t.v)) {
            const v = lookup(next());
            if (v.constant) fail(`«${v.name}» ثابت، لا يمكن تغيير قيمته`, line);
            if (!eatOp("←")) fail("للإسناد استعمل ← أو <- (الرمز = للمقارنة فقط)", line);
            const value = expression();
            assignable(v.type, value, "متغير", line);
            return { kind: "assign", line, key: v.key, value };
        }
        fail(`تعليمة غير معروفة: «${t.text}»`, line);
    }

    // ----- التصريحات -----
    function typeName() {
        const t = next();
        const simple = { entier: "E", entiers: "E", reel: "R", reels: "R", caractere: "C", caracteres: "C", booleen: "B", booleens: "B" };
        if (simple[t.v]) return simple[t.v];
        if (t.v === "chaine" || t.v === "chaines") {
            if (eatWord("de") && !eatWord("caractere") && !eatWord("caracteres")) fail("اكتب: Chaîne de caractères", t.line);
            return "S";
        }
        fail(`نوع غير معروف: «${t.text}» (الأنواع: Entier, Réel, Caractère, Chaîne de caractères, Booléen)`, t.line);
    }
    const constants = [];
    let title = "";
    if (known) {
        for (const [n, v] of Object.entries(known)) {
            const type = typeof v === "boolean" ? "B" : typeof v === "number" ? (Number.isInteger(v) ? "E" : "R") : v.length === 1 ? "C" : "S";
            symbols.set(n.toLowerCase(), { key: n.toLowerCase(), name: n, type });
        }
        const single = expression();
        if (peek().k !== "end") fail(`«${peek().text}» في غير موضعه`, peek().line);
        return single;
    }

    // اسم الخوارزمية: كلمة واحدة من حروف وأرقام و _ فقط
    if (!isWord("algorithme")) fail("تبدأ الخوارزمية بـ: Algorithme اسمها", peek().line);
    const headerLine = next().line;
    const sameLine = () => peek().k !== "end" && peek().line === headerLine;
    const badName = () => fail("اسم الخوارزمية كلمة واحدة تبدأ بحرف، بدون فراغ أو رموز (استعمل _ لوصل الكلمات)", headerLine);
    if (!sameLine() || peek().k !== "word") badName();
    title = next().text;
    if (sameLine()) eatOp(";");
    if (sameLine()) badName();
    let section = null;
    while (!isWord("debut")) {
        const t = peek();
        if (t.k === "end") fail("ينقص «Début»", t.line);
        if (["var", "variable", "variables"].includes(t.v)) { next(); eatOp(":"); section = "var"; }
        else if (["const", "constante", "constantes"].includes(t.v)) { next(); eatOp(":"); section = "const"; }
        else if (section === "var") {
            const names = [name()];
            while (eatOp(",")) names.push(name());
            expectOp(":");
            const type = typeName();
            names.forEach(n => declare(n, { type }));
            semicolon();
        } else if (section === "const") {
            const n = name();
            expectOp("=");
            const value = expression();
            declare(n, { type: value.type, constant: true });
            constants.push({ key: n.text.toLowerCase(), value, line: n.line });
            semicolon();
        } else fail("ينتظر Var أو Const أو Début", t.line);
    }
    next();
    const body = block();
    const end = closer();
    if (!end || end.kind !== "fin") fail(peek().k === "end" ? "ينقص «Fin» في آخر الخوارزمية" : `«${peek().text}» في غير موضعه`, peek().line);
    next();
    eatOp(";");
    if (peek().k !== "end") fail("لا يُكتب شيء بعد «Fin»", peek().line);
    return { title, symbols, constants, body };
}

// ---------- 3. التنفيذ ----------
function format(value) {
    if (typeof value === "boolean") return value ? "Vrai" : "Faux";
    if (typeof value === "number" && !Number.isInteger(value)) return String(Number(value.toPrecision(12)));
    return String(value);
}

function evaluate(e, values) {
    switch (e.kind) {
        case "lit": return e.value;
        case "var":
            if (!values.has(e.key)) fail(`«${e.name}» لم تُعط له قيمة بعد`, e.line);
            return values.get(e.key);
        case "neg": return -evaluate(e.a, values);
        case "not": return !evaluate(e.a, values);
        case "call": {
            const args = e.args.map(a => evaluate(a, values));
            if (e.fn === "sqrt" && args[0] < 0) fail("لا يوجد جذر تربيعي لعدد سالب", e.line);
            return number(FUNCTIONS[e.fn].fn(...args), e);
        }
    }
    const a = evaluate(e.a, values), b = evaluate(e.b, values);
    if ((e.op === "/" || e.op === "div" || e.op === "mod") && b === 0) fail("القسمة على صفر غير ممكنة", e.line);
    switch (e.op) {
        case "et": return a && b;
        case "ou": return a || b;
        case "=": return a === b;
        case "<>": return a !== b;
        case "<": return a < b;
        case ">": return a > b;
        case "<=": return a <= b;
        case ">=": return a >= b;
        case "+": return typeof a === "string" ? a + b : number(a + b, e);
        case "-": return number(a - b, e);
        case "*": return number(a * b, e);
        case "/": return number(a / b, e);
        case "div": return Math.trunc(a / b);
        case "mod": return a % b;
        case "^": return number(a ** b, e);
    }
}
function number(n, e) {
    if (!Number.isFinite(n)) fail("نتيجة حسابية غير معرّفة أو كبيرة جداً", e.line);
    return n;
}

function store(program, values, key, value, line) {
    const s = program.symbols.get(key);
    if (s.type === "E" && !Number.isSafeInteger(value)) fail(`«${s.name}» من نوع Entier ولا يقبل القيمة ${format(value)}`, line);
    values.set(key, value);
}

// يحوّل ما كتبه المستخدم إلى نوع المتغير، أو يعيد undefined
function parseInput(type, text) {
    const t = text.trim();
    if (type === "S") return text;
    if (type === "C") return [...text].length === 1 ? text : undefined;
    if (type === "B") return norm(t) === "vrai" ? true : norm(t) === "faux" ? false : undefined;
    const n = Number(t.replace(",", "."));
    if (t === "" || !Number.isFinite(n)) return undefined;
    return type === "E" && !Number.isSafeInteger(n) ? undefined : n;
}

// مولّد: يتوقف قبل كل تعليمة، وعند القراءة والكتابة
function* execute(program, values) {
    for (const c of program.constants) values.set(c.key, evaluate(c.value, values));
    function* run(list) {
        for (const s of list) {
            if (s.kind !== "for" && s.kind !== "while" && s.kind !== "repeat" && s.kind !== "if") yield { line: s.line };
            if (s.kind === "assign") store(program, values, s.key, evaluate(s.value, values), s.line);
            else if (s.kind === "write") yield { output: s.items.map(e => format(evaluate(e, values))).join(""), line: s.line };
            else if (s.kind === "read") {
                for (const key of s.targets) {
                    const v = program.symbols.get(key);
                    const value = yield { input: v, line: s.line };
                    store(program, values, key, value, s.line);
                }
            } else if (s.kind === "if") {
                let taken = false;
                for (const b of s.branches) {
                    yield { line: b.line };
                    if (evaluate(b.cond, values)) { taken = true; yield* run(b.body); break; }
                }
                if (!taken) yield* run(s.otherwise);
            } else if (s.kind === "while") {
                for (;;) {
                    yield { line: s.line };
                    if (!evaluate(s.cond, values)) break;
                    yield* run(s.body);
                }
            } else if (s.kind === "repeat") {
                do {
                    yield* run(s.body);
                    yield { line: s.untilLine };
                } while (!evaluate(s.cond, values));
            } else if (s.kind === "for") {
                yield { line: s.line };
                const from = evaluate(s.from, values), to = evaluate(s.to, values);
                const step = s.step ? evaluate(s.step, values) : 1;
                if (step === 0) fail("خطوة Pour لا يمكن أن تكون صفراً", s.line);
                for (let i = from; step > 0 ? i <= to : i >= to; i += step) {
                    values.set(s.key, i);
                    yield* run(s.body);
                    yield { line: s.line };
                }
            }
        }
    }
    yield* run(program.body);
}

// حساب تعبير واحد بقيم معطاة
function calculate(text, variables) {
    const tree = compile(text, variables);
    const values = new Map(Object.entries(variables).map(([n, v]) => [n.toLowerCase(), v]));
    return evaluate(tree, values);
}

root.Algo = { calculate, compile, execute, parseInput, format, norm, AlgoError, TYPE_NAMES };
})(typeof module === "object" ? module.exports : window);
